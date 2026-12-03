import * as db from "./data.js";
import { state as s, show, action, icon, empty, toast } from "./ui.js";
import { esc, playerStats, kinds, when } from "./domain.js";
const sections = [
  "Resumo",
  "Times",
  "Atletas",
  "Partidas",
  "Banners",
  "Avisos",
];
const tables = {
  Times: "teams",
  Atletas: "players",
  Partidas: "matches",
  Banners: "banners",
  Avisos: "notices",
};
const team = (id) => db.data.teams.find((t) => t.id === id);
const listClubs = () => db.data.teams.filter((t) => t.series === s.series);
const listGames = () =>
  db.data.matches.filter((m) => team(m.home_id)?.series === s.series);
const field = (label, html) => "<label>" + label + html + "</label>";
const input = (name, value = "", type = "text", extra = "required") =>
  '<input name="' +
  name +
  '" type="' +
  type +
  '" value="' +
  esc(value) +
  '" ' +
  extra +
  ">";
const opt = (v, t, sel) =>
  '<option value="' +
  esc(v) +
  '" ' +
  (v === sel ? "selected" : "") +
  ">" +
  esc(t) +
  "</option>";
const sel = (name, items, selected) =>
  '<select name="' +
  name +
  '" required>' +
  items
    .map((i) =>
      Array.isArray(i) ? opt(i[0], i[1], selected) : opt(i, i, selected),
    )
    .join("") +
  "</select>";
const clubOptions = () => listClubs().map((t) => [t.id, t.name]);
const btn = (label) =>
  '<button type="submit" class="primary">' + label + "</button>";
const form = (html, label) =>
  '<form id="editor">' +
  html +
  '<div class="form-error" role="alert"></div>' +
  btn(label) +
  "</form>";
function bindSave(fn, render) {
  let f = document.querySelector("#editor");
  f.onsubmit = async (e) => {
    e.preventDefault();
    const submit = f.querySelector("[type=submit]");
    submit.disabled = true;
    try {
      await fn(Object.fromEntries(new FormData(f)), f);
      document.querySelector("dialog").close();
      render();
      toast("Operação concluída.");
    } catch (err) {
      f.querySelector(".form-error").textContent = err.message;
    } finally {
      submit.disabled = false;
    }
  };
}
export function loginDialog() {
  show(
    "Área do organizador",
    form(
      db.demo
        ? "<p>Explore o painel com os dados de exemplo. As alterações ficam salvas neste navegador.</p>"
        : field(
            "E-mail",
            input("email", "", "email", 'required autocomplete="username"'),
          ) +
            field(
              "Senha",
              input(
                "password",
                "",
                "password",
                'required autocomplete="current-password"',
              ),
            ),
      db.demo ? "Abrir painel de demonstração" : "Entrar",
    ),
  );
  bindSave(
    async (v) => {
      await db.login(v.email, v.password);
      s.page = "Admin";
      s.admin = "Resumo";
    },
    () => import("./app.js").then((m) => m.render()),
  );
}
function tableRows() {
  if (s.admin === "Times") return listClubs();
  if (s.admin === "Atletas")
    return db.data.players.filter((p) => team(p.team_id)?.series === s.series);
  if (s.admin === "Partidas")
    return listGames().sort(
      (a, b) => new Date(b.kickoff) - new Date(a.kickoff),
    );
  return db.data[tables[s.admin]];
}
export function adminPage() {
  const ps = playerStats(db.data, s.series),
    susp = ps.filter((p) => p.suspended);
  const overview =
    '<div class="stat-tiles">' +
    [
      [listClubs().length, "Times"],
      [
        listGames().filter((m) => m.status === "Encerrado").length,
        "Jogos realizados",
      ],
      [db.data.banners.filter((b) => b.active).length, "Banners ativos"],
      [susp.length, "Alertas de suspensão"],
    ]
      .map(
        ([n, l]) =>
          "<div><strong>" + n + "</strong><span>" + l + "</span></div>",
      )
      .join("") +
    "</div><h3>Alertas de suspensão</h3>" +
    (susp.length
      ? susp
          .map(
            (p) =>
              '<div class="admin-row"><b>' +
              esc(p.name) +
              '</b><span class="status live">SUSPENSO</span></div>',
          )
          .join("")
      : empty("Nenhum atleta atingiu o limite de cartões nesta série."));
  const rows =
    s.admin === "Resumo"
      ? ""
      : tableRows()
          .map(
            (r) =>
              '<div class="admin-row"><div><b>' +
              esc(
                r.name ||
                  r.title ||
                  team(r.home_id)?.name + " × " + team(r.away_id)?.name,
              ) +
              "</b><small>" +
              esc(
                r.tier ||
                  r.position ||
                  r.status ||
                  r.body ||
                  (r.series ? "Série " + r.series : ""),
              ) +
              "</small></div><div>" +
              (s.admin === "Atletas" && susp.some((p) => p.id === r.id)
                ? '<span class="status live">SUSPENSO</span>'
                : "") +
              (s.admin === "Banners"
                ? action("toggle", r.id, r.active ? "Ativo" : "Inativo", "chip")
                : "") +
              action("edit", r.id, icon("Pencil", 16) + " Editar", "subtle") +
              (s.admin !== "Partidas"
                ? action(
                    "delete",
                    r.id,
                    icon("Trash2", 15) + " Excluir",
                    "subtle",
                  )
                : "") +
              "</div></div>",
          )
          .join("");
  return (
    '<div class="page-heading"><div><div class="eyebrow">ORGANIZAÇÃO · SÉRIE ' +
    s.series +
    "</div><h1>Painel do campeonato</h1></div>" +
    action("logout", "", icon("LogOut") + " Sair", "subtle") +
    "</div>" +
    (db.demo
      ? '<p class="demo-note">Demonstração local · Alterações salvas neste navegador.</p>'
      : "") +
    '<div class="tabs">' +
    sections
      .map((x) => action("section", x, x, x === s.admin ? "active" : ""))
      .join("") +
    '</div><section class="panel admin-panel">' +
    (s.admin === "Resumo"
      ? overview
      : '<div class="panel-title"><h2>' +
        s.admin +
        "</h2>" +
        action("edit", "", icon("Plus", 16) + " Novo cadastro", "primary") +
        "</div>" +
        (rows || empty("Nenhum cadastro."))) +
    "</section>"
  );
}
function recordEditor(table, r, render) {
  const file = field(
    "Imagem (PNG, JPEG ou WebP, até 3 MB)",
    input("upload", "", "file", 'accept="image/png,image/jpeg,image/webp"'),
  );
  let html =
    table === "notices"
      ? field("Título", input("title", r.title)) +
        field(
          "Comunicado",
          '<textarea required name="body">' + esc(r.body) + "</textarea>",
        ) +
        field("Link do documento", input("url", r.url, "text", ""))
      : field("Nome", input("name", r.name));
  if (table === "teams")
    html +=
      field("Série", sel("series", ["A", "B"], r.series || s.series)) + file;
  if (table === "players")
    html +=
      field("Clube", sel("team_id", clubOptions(), r.team_id)) +
      field(
        "Posição",
        sel(
          "position",
          ["Goleiro", "Zagueiro", "Lateral", "Volante", "Meia", "Atacante"],
          r.position,
        ),
      ) +
      field(
        "Camisa",
        input("shirt", r.shirt || 1, "number", 'min="1" max="99" required'),
      ) +
      file;
  if (table === "banners")
    html +=
      field("Cota", sel("tier", ["Master", "Intermediário", "Apoio"], r.tier)) +
      field(
        "Link de destino",
        input("url", r.url, "url", 'required pattern="https?://.+"'),
      ) +
      file +
      field(
        "Exibição",
        sel(
          "active",
          [
            ["yes", "Ativo"],
            ["no", "Inativo"],
          ],
          r.active === false ? "no" : "yes",
        ),
      );
  show(
    r.id ? "Editar cadastro" : "Novo cadastro",
    form(html, "Salvar cadastro"),
  );
  bindSave(async (v) => {
    const { upload, ...values } = v;
    const out = { ...r, ...values, id: r.id || crypto.randomUUID() };
    if (
      table === "notices" &&
      out.url &&
      out.url !== "regulamento.html" &&
      !/^https?:\/\//i.test(out.url)
    )
      throw Error("Informe um endereço HTTP ou HTTPS.");
    if ("name" in out) {
      out.name = out.name.trim();
      if (!out.name) throw Error("Informe o nome.");
    }
    if (table !== "notices")
      out.image = upload?.size ? await db.upload(upload) : r.image || "";
    if (table === "players") out.shirt = Number(out.shirt);
    if (table === "banners") {
      out.active = v.active === "yes";
      if (!out.image) throw Error("Envie a imagem do patrocinador.");
    }
    await db.saveRecord(table, out);
  }, render);
}
function matchEditor(r, render) {
  const cs = clubOptions();
  if (cs.length < 2) {
    toast("Cadastre pelo menos dois clubes nesta série.");
    return;
  }
  const localTime = (d) => {
    let fmt = when(d, { day: "2-digit", month: "2-digit", year: "numeric" })
      .split("/")
      .reverse()
      .join("-");
    return (
      fmt +
      "T" +
      when(d, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    );
  };
  const number = (n, v, min, max) =>
    input(n, v, "number", 'min="' + min + '" max="' + max + '" required');
  let ev = db.data.events
    .filter((e) => r.id && e.match_id === r.id)
    .map((e) => ({ ...e }));
  const html =
    '<div class="form-grid">' +
    field("Mandante", sel("home_id", cs, r.home_id || cs[0][0])) +
    field("Visitante", sel("away_id", cs, r.away_id || cs[1][0])) +
    field("Rodada", number("round", r.round || 1, 1, 999)) +
    field(
      "Data e hora (Brasília)",
      input("kickoff", localTime(r.kickoff || Date.now()), "datetime-local"),
    ) +
    field("Campo", input("venue", r.venue)) +
    field(
      "Status",
      sel("status", ["Agendado", "Ao Vivo", "Encerrado"], r.status),
    ) +
    field("Gols do mandante", number("home_score", r.home_score || 0, 0, 99)) +
    field("Gols do visitante", number("away_score", r.away_score || 0, 0, 99)) +
    '</div><h3>Eventos da partida</h3><div id="plays"></div><button type="button" class="subtle" id="add-play">+ Adicionar evento</button>';
  show(
    r.id ? "Editar partida e súmula" : "Cadastrar partida",
    form(html, "Salvar partida"),
  );
  const f = document.querySelector("#editor"),
    box = f.querySelector("#plays");
  function options() {
    return db.data.players
      .filter((p) => [f.home_id.value, f.away_id.value].includes(p.team_id))
      .map((p) => [p.id, p.name + " · " + team(p.team_id).name]);
  }
  function draw() {
    box.innerHTML = ev
      .map(
        (e, i) =>
          '<div class="play" data-i="' +
          i +
          '">' +
          field("Atleta", sel("player_id", options(), e.player_id)) +
          field("Evento", sel("kind", kinds, e.kind)) +
          field("Minuto", number("minute", e.minute, 0, 150)) +
          '<button class="subtle" type="button" data-remove="' +
          i +
          '">Remover</button></div>',
      )
      .join("");
  }
  function collect() {
    return [...box.querySelectorAll(".play")].map((e) => ({
      player_id: e.querySelector("[name=player_id]").value,
      kind: e.querySelector("[name=kind]").value,
      minute: Number(e.querySelector("[name=minute]").value),
    }));
  }
  draw();
  f.querySelector("#add-play").onclick = () => {
    if (!options().length) {
      toast("Cadastre os atletas dos clubes primeiro.");
      return;
    }
    ev = collect();
    ev.push({ player_id: options()[0][0], kind: "Gol", minute: 0 });
    draw();
  };
  box.onclick = (e) => {
    if (e.target.dataset.remove !== undefined) {
      ev = collect();
      ev.splice(+e.target.dataset.remove, 1);
      draw();
    }
  };
  for (const el of [f.home_id, f.away_id])
    el.onchange = () => {
      ev = collect().filter((e) =>
        options().some(([id]) => id === e.player_id),
      );
      draw();
    };
  bindSave(async (v) => {
    const game = {
      id: r.id || crypto.randomUUID(),
      home_id: v.home_id,
      away_id: v.away_id,
      venue: v.venue.trim(),
      round: +v.round,
      kickoff: v.kickoff + ":00-03:00",
      status: v.status,
      home_score: +v.home_score,
      away_score: +v.away_score,
    };
    if (!game.venue) throw Error("Informe o campo.");
    await db.saveSheet(game, collect(), r.version || 0);
  }, render);
}
export async function adminAction(a, id, render) {
  if (!db.organizer) return;
  if (a === "logout") {
    await db.logout();
    s.page = "Visão geral";
    render();
    return;
  }
  if (a === "section") {
    s.admin = id;
    render();
    return;
  }
  const table = tables[s.admin],
    r = db.data[table]?.find((x) => x.id === id) || {};
  if (a === "edit") {
    if (table === "matches") matchEditor(r, render);
    else recordEditor(table, r, render);
  }
  if (a === "toggle") {
    await db.saveRecord("banners", { ...r, active: !r.active });
    render();
  }
  if (a === "delete") {
    show(
      "Excluir cadastro",
      form(
        "<p>Excluir <b>" + esc(r.name || r.title) + "</b>?</p>",
        "Confirmar exclusão",
      ),
    );
    bindSave(() => db.saveRecord(table, r, true), render);
  }
}
