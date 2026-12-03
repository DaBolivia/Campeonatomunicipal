import * as db from "./data.js";
import {
  standings,
  playerStats,
  kinds,
  esc,
  safeURL,
  when,
  day,
} from "./domain.js";
import {
  icon,
  state as s,
  badge,
  crest,
  face,
  action,
  empty,
  show,
  toast,
} from "./ui.js";
import { adminPage, adminAction, loginDialog } from "./admin.js";
const nav = {
  "Visão geral": "LayoutDashboard",
  Jogos: "CalendarDays",
  Classificação: "Trophy",
  Estatísticas: "ChartNoAxesColumnIncreasing",
  Times: "Shield",
  Mural: "Megaphone",
};
const team = (id) => db.data.teams.find((t) => t.id === id);
const clubs = () => db.data.teams.filter((t) => t.series === s.series);
const games = () =>
  db.data.matches
    .filter((m) => team(m.home_id)?.series === s.series)
    .sort((a, b) => new Date(a.kickoff) - new Date(b.kickoff));
const active = (t) => db.data.banners.filter((b) => b.active && b.tier === t);
const title = (ic, t, extra = "") =>
  '<div class="panel-title"><h2>' +
  icon(ic, 22) +
  t +
  "</h2>" +
  extra +
  "</div>";
const link = (page, label) =>
  action("nav", page, label + icon("ChevronRight", 15), "link");
const brand =
  '<img src="assets/logo.svg" width="40" height="46" alt=""><span class="wordmark">ARENA <b>MUNICIPAL</b></span>';
function header() {
  return (
    '<div class="mast"><div class="wrap mast-inner">' +
    action("nav", "Visão geral", brand, "brand") +
    '<div class="header-right"><div class="switch" aria-label="Série ativa">' +
    ["A", "B"]
      .map((x) =>
        action("series", x, "Série " + x, x === s.series ? "selected" : ""),
      )
      .join("") +
    "</div>" +
    action(
      "admin",
      "",
      icon("LockKeyhole", 16) + "<span>Organizador</span>",
      "admin-btn",
    ) +
    '</div></div></div><nav><div class="wrap nav-inner">' +
    Object.entries(nav)
      .map(([p, i]) =>
        action("nav", p, icon(i, 17) + p, p === s.page ? "current" : ""),
      )
      .join("") +
    "</div></nav>"
  );
}
function sponsor(b, cls, inner) {
  return (
    '<a class="' +
    cls +
    '" href="' +
    safeURL(b.url) +
    '" target="_blank" rel="noopener sponsored" aria-label="Patrocinador ' +
    esc(b.name) +
    '">' +
    inner +
    "</a>"
  );
}
const blank = () => empty("Anuncie sua marca aqui — Fale com a organização");
function hero() {
  const aa = active("Master");
  if (!aa.length) return blank();
  s.slide = s.slide % aa.length;
  return (
    '<div class="hero">' +
    aa
      .map(
        (b, i) =>
          '<div class="hero-slide ' +
          (i === s.slide ? "visible" : "") +
          '" ' +
          (i === s.slide ? "" : "inert") +
          ">" +
          sponsor(
            b,
            "hero-ad",
            '<img class="ad-bg" alt="' +
              esc(b.name) +
              '" src="' +
              safeURL(b.image, true) +
              '">' +
              (b.image === "assets/hero.jpg"
                ? '<div class="hero-shade"></div><div class="hero-copy"><div class="ad-tag"><span></span> PATROCÍNIO MASTER</div><strong>O JOGO É <em>NOSSO.</em></strong><p>Valorizando o futebol da nossa terra.</p><div class="partner"><i>❯❯</i> ' +
                  esc(b.name.toUpperCase()) +
                  "</div></div>"
                : ""),
          ) +
          "</div>",
      )
      .join("") +
    (aa.length > 1
      ? '<div class="hero-controls">' +
        action("slide", "-1", icon("ChevronLeft", 16), "round-btn") +
        action("slide", "1", icon("ChevronRight", 16), "round-btn") +
        '</div><div class="dots">' +
        aa
          .map((_, i) => '<i class="' + (i === s.slide ? "on" : "") + '"></i>')
          .join("") +
        "</div>"
      : "") +
    "</div>"
  );
}
function smallSponsor(t) {
  const aa = active(t);
  if (!aa.length) return blank();
  return (
    '<div class="' +
    (t === "Apoio" ? "sponsor-grid" : "silver-list") +
    '">' +
    aa
      .map((b) =>
        sponsor(
          b,
          t === "Apoio" ? "bronze" : "silver",
          '<img class="ad-bg" src="' +
            safeURL(b.image, true) +
            '" alt="' +
            esc(b.name) +
            '">' +
            (b.image === "assets/silver.jpg"
              ? '<div class="silver-copy"><small>COTA PRATA</small><strong>ESTAÇÃO ESPORTIVA</strong><span>Equipamento para quem vive o jogo.</span></div>'
              : ""),
        ),
      )
      .join("") +
    "</div>"
  );
}
function matchCard(m) {
  const h = team(m.home_id),
    a = team(m.away_id),
    scheduled = m.status === "Agendado";
  return (
    '<button class="match-card" data-act="match" data-id="' +
    m.id +
    '"><div class="match-meta">' +
    badge(m.status) +
    "<span>" +
    when(m.kickoff, { day: "2-digit", month: "2-digit" }) +
    " · " +
    when(m.kickoff, { hour: "2-digit", minute: "2-digit" }) +
    '</span></div><div class="scoreline"><div>' +
    crest(h, 46) +
    "<b>" +
    esc(h.name) +
    "</b></div><strong>" +
    (scheduled ? "×" : m.home_score + " <i>:</i> " + m.away_score) +
    "</strong><div>" +
    crest(a, 46) +
    "<b>" +
    esc(a.name) +
    '</b></div></div><div class="venue">' +
    icon("MapPin", 14) +
    esc(m.venue) +
    "</div></button>"
  );
}
function matches() {
  const all = games(),
    rounds = [...new Set(all.map((m) => m.round))].sort((a, b) => a - b);
  s.round ??=
    rounds.find((r) =>
      all.some((m) => m.round === r && m.status === "Ao Vivo"),
    ) ?? rounds.at(-1);
  const subset = s.today
    ? all.filter((m) => day(m.kickoff) === day(Date.now()))
    : all.filter((m) => m.round === s.round);
  return (
    '<section class="panel">' +
    title(
      "CalendarDays",
      "Jogos da rodada",
      '<select aria-label="Filtrar rodada" id="round">' +
        rounds
          .map(
            (r) =>
              "<option " +
              (r === s.round ? "selected" : "") +
              ' value="' +
              r +
              '">Rodada ' +
              r +
              "</option>",
          )
          .join("") +
        "</select>",
    ) +
    '<div class="match-filters">' +
    action("today", "no", "Toda a rodada", !s.today ? "active" : "") +
    action(
      "today",
      "yes",
      icon("Radio", 14) + "Jogos do dia",
      s.today ? "active" : "",
    ) +
    '</div><div class="match-grid">' +
    (subset.map(matchCard).join("") || empty("Nenhum jogo neste período.")) +
    "</div></section>"
  );
}
function table(full = false) {
  const rows = standings(db.data, s.series),
    cols = full
      ? ["P", "J", "V", "E", "D", "GP", "GC", "SG", "AP"]
      : ["P", "J", "SG"];
  return (
    '<section class="panel table-panel">' +
    title(
      "Trophy",
      "Classificação",
      full ? "" : '<span class="series-tag">Série ' + s.series + "</span>",
    ) +
    '<div class="table-scroll"><table><thead><tr><th>#</th><th>Time</th>' +
    cols.map((c) => "<th>" + (c === "AP" ? "Aprov." : c) + "</th>").join("") +
    "</tr></thead><tbody>" +
    rows
      .map(
        (t, i) =>
          '<tr class="' +
          (i < 2 ? "qual" : i === rows.length - 1 ? "rel" : "") +
          '"><td>' +
          (i + 1) +
          "</td><td>" +
          action("team", t.id, crest(t, 25) + esc(t.name), "team-cell") +
          "</td>" +
          cols
            .map((c) => "<td>" + t[c] + (c === "AP" ? "%" : "") + "</td>")
            .join("") +
          "</tr>",
      )
      .join("") +
    '</tbody></table></div><div class="legend"><span>Classificação</span><span>Rebaixamento</span></div>' +
    (!full
      ? '<div class="panel-bottom">' +
        link("Classificação", "Tabela completa") +
        "</div>"
      : "") +
    "</section>"
  );
}
const ranks = [
  "Artilharia",
  "Assistências",
  "Disciplina e faltas",
  "Defesa menos vazada",
];
function stats(compact = false) {
  const mode = compact ? "Artilharia" : s.rank,
    def = mode === ranks[3],
    discip = mode === ranks[2],
    k = mode === "Assistências" ? "Assistência" : "Gol";
  let rows = def
    ? standings(db.data, s.series).sort((a, b) => a.GC - b.GC)
    : playerStats(db.data, s.series).sort((a, b) =>
        discip
          ? b["Cartão Vermelho"] - a["Cartão Vermelho"] ||
            b["Cartão Amarelo"] - a["Cartão Amarelo"] ||
            b.Falta - a.Falta
          : b[k] - a[k],
      );
  return (
    '<section class="panel">' +
    title(
      "Target",
      compact ? "Artilharia" : "Rankings da série",
      compact ? link("Estatísticas", "Ver todos") : "",
    ) +
    (!compact
      ? '<div class="tabs">' +
        ranks
          .map((r) => action("rank", r, r, mode === r ? "active" : ""))
          .join("") +
        "</div>"
      : "") +
    '<div class="rank-list">' +
    (compact ? rows.slice(0, 3) : rows)
      .map((p, i) =>
        action(
          def ? "team" : "player",
          p.id,
          '<span class="place">' +
            (i + 1) +
            "</span>" +
            (def ? crest(p) : face(p)) +
            '<span class="person"><b>' +
            esc(p.name) +
            "</b><small>" +
            esc(def ? "Série " + s.series : team(p.team_id).name) +
            '</small></span><span class="metric">' +
            (def
              ? p.GC + " GC"
              : discip
                ? p["Cartão Amarelo"] +
                  " CA · " +
                  p["Cartão Vermelho"] +
                  " CV · " +
                  p.Falta +
                  " faltas"
                : p[k] +
                  " <small>" +
                  (k === "Gol" ? "gols" : "assist.") +
                  "</small>") +
            "</span>",
          "rank-row",
        ),
      )
      .join("") +
    "</div></section>"
  );
}
function mural() {
  return (
    '<section class="panel">' +
    title("Megaphone", "Mural de avisos") +
    db.data.notices
      .map(
        (n) =>
          '<article class="notice"><h3>' +
          esc(n.title) +
          "</h3><p>" +
          esc(n.body) +
          "</p>" +
          (safeURL(n.url, true)
            ? '<a target="_blank" rel="noopener" href="' +
              safeURL(n.url, true) +
              '">' +
              icon("ExternalLink", 15) +
              " Abrir documento</a>"
            : "") +
          "</article>",
      )
      .join("") +
    "</section>"
  );
}
const search =
  '<div class="search">' +
  icon("Search", 18) +
  '<input id="search" autocomplete="off" placeholder="Buscar jogador..." aria-label="Buscar jogador"><div id="results"></div></div>';
function page() {
  const home = s.page === "Visão geral",
    titles = {
      "Visão geral": "Central do campeonato",
      Jogos: "Central de jogos",
      Estatísticas: "Estatísticas",
      Times: "Times e elencos",
      Mural: "Mural e regulamento",
      Classificação: "Tabela de classificação",
    };
  if (s.page === "Admin") return adminPage();
  let body = home
    ? '<div class="dashboard"><div>' +
      matches() +
      smallSponsor("Intermediário") +
      "</div><aside>" +
      table() +
      stats(true) +
      "</aside></div>"
    : s.page === "Jogos"
      ? matches()
      : s.page === "Classificação"
        ? table(true)
        : s.page === "Estatísticas"
          ? stats()
          : s.page === "Mural"
            ? mural()
            : '<div class="clubs">' +
              clubs()
                .map((t) =>
                  action(
                    "team",
                    t.id,
                    crest(t, 64) +
                      "<h2>" +
                      esc(t.name) +
                      "</h2><small>Ver elenco</small>",
                    "panel club",
                  ),
                )
                .join("") +
              "</div>";
  return (
    (home ? hero() : "") +
    '<div class="page-heading"><div><div class="eyebrow"><i></i> TEMPORADA 2026 <span>/</span> SÉRIE ' +
    s.series +
    "</div><h1>" +
    titles[s.page] +
    "</h1></div>" +
    search +
    "</div>" +
    body
  );
}
export function render() {
  document.querySelector("#header").innerHTML = header();
  document.querySelector("#main").innerHTML = page();
  document.querySelector("#footer").innerHTML =
    '<div class="wrap"><h3>Patrocinadores de apoio</h3>' +
    smallSponsor("Apoio") +
    '<div class="footline"><span>Arena Municipal · Futebol amador</span><span>Temporada 2026</span></div></div>';
  document.querySelector('[data-act="admin"]').ariaLabel =
    "Área do organizador";
  document
    .querySelectorAll(".hero-controls button")
    .forEach(
      (b, i) =>
        (b.ariaLabel = i ? "Próximo patrocinador" : "Patrocinador anterior"),
    );
}
function match(id) {
  const m = db.data.matches.find((v) => v.id === id);
  const ev = db.data.events
    .filter((e) => e.match_id === id)
    .sort((a, b) => a.minute - b.minute);
  show(
    "Súmula da partida",
    '<div class="detail-meta">' +
      badge(m.status) +
      " Rodada " +
      m.round +
      " · " +
      when(m.kickoff, { dateStyle: "short", timeStyle: "short" }) +
      "</div>" +
      matchCard(m) +
      "<h3>Eventos da partida</h3>" +
      (ev
        .map((e) => {
          let p = db.data.players.find((p) => p.id === e.player_id);
          return (
            '<div class="event"><b>' +
            e.minute +
            "′</b>" +
            icon(e.kind === "Gol" ? "Volleyball" : "Flag", 17) +
            "<span>" +
            esc(e.kind) +
            " · " +
            esc(p.name) +
            "<small>" +
            esc(team(p.team_id).name) +
            "</small></span></div>"
          );
        })
        .join("") || empty("Nenhum evento lançado.")),
  );
}
function player(id) {
  let p = playerStats(db.data, s.series).find((t) => t.id === id);
  if (!p) return;
  show(
    p.name,
    '<div class="profile">' +
      face(p) +
      "<div><b>" +
      esc(team(p.team_id).name) +
      "</b><p>" +
      esc(p.position) +
      " · Camisa " +
      p.shirt +
      '</p></div></div><div class="stat-tiles">' +
      kinds
        .map(
          (k) =>
            "<div><strong>" + p[k] + "</strong><span>" + k + "</span></div>",
        )
        .join("") +
      "</div>",
  );
}
function roster(id) {
  let t = team(id);
  show(
    t.name,
    '<div class="profile">' +
      crest(t, 60) +
      "<b>Elenco · Série " +
      t.series +
      "</b></div>" +
      playerStats(db.data, s.series)
        .filter((p) => p.team_id === id)
        .map((p) =>
          action(
            "player",
            p.id,
            face(p) +
              '<span class="person"><b>' +
              esc(p.name) +
              "</b><small>" +
              esc(p.position) +
              " · Camisa " +
              p.shirt +
              "</small><small>" +
              p.Gol +
              " gols · " +
              p["Assistência"] +
              " assist. · " +
              p["Cartão Amarelo"] +
              " CA · " +
              p["Cartão Vermelho"] +
              " CV · " +
              p.Falta +
              " faltas</small></span>" +
              icon("ChevronRight"),
            "rank-row",
          ),
        )
        .join(""),
  );
}
function slide(n) {
  let aa = active("Master");
  if (!aa.length) return;
  s.slide = (s.slide + n + aa.length) % aa.length;
  document.querySelectorAll(".hero-slide").forEach((el, i) => {
    el.classList.toggle("visible", i === s.slide);
    el.inert = i !== s.slide;
  });
  document
    .querySelectorAll(".dots i")
    .forEach((el, i) => el.classList.toggle("on", i === s.slide));
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-act]");
  if (!b) {
    if (!e.target.closest(".search"))
      document.querySelector("#results")?.replaceChildren();
    return;
  }
  const a = b.dataset.act,
    id = b.dataset.id;
  try {
    if (a === "close") {
      document.querySelector("dialog").close();
      return;
    }
    if (a === "slide") {
      slide(+id);
      return;
    }
    if (a === "match") {
      match(id);
      return;
    }
    if (a === "team") {
      roster(id);
      return;
    }
    if (a === "player") {
      player(id);
      return;
    }
    if (a === "admin") {
      if (!db.organizer) {
        loginDialog();
        return;
      }
      s.page = "Admin";
    } else if (a === "nav") {
      s.page = id;
      window.scrollTo(0, 0);
    } else if (a === "series") {
      s.series = id;
      s.round = null;
      s.today = false;
    } else if (a === "today") s.today = id === "yes";
    else if (a === "rank") s.rank = id;
    else {
      await adminAction(a, id, render);
      return;
    }
    render();
  } catch (err) {
    toast(err.message);
  }
});
document.addEventListener("change", (e) => {
  if (e.target.id === "round") {
    s.round = Number(e.target.value);
    s.today = false;
    render();
  }
});
document.addEventListener("input", (e) => {
  if (e.target.id !== "search") return;
  let norm = (t) =>
    t
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
  let q = norm(e.target.value.trim());
  let ps = playerStats(db.data, s.series).filter((p) =>
    norm(p.name).includes(q),
  );
  document.querySelector("#results").innerHTML = q
    ? ps
        .slice(0, 10)
        .map((p) =>
          action(
            "player",
            p.id,
            face(p) +
              "<span>" +
              esc(p.name) +
              "<small>" +
              esc(team(p.team_id).name) +
              "</small></span>",
            "result",
          ),
        )
        .join("") || empty("Nenhum atleta encontrado.")
    : "";
});
document.querySelector("dialog").addEventListener("click", (e) => {
  if (e.target === e.currentTarget) e.currentTarget.close();
});
setInterval(() => {
  if (
    document.querySelector(".hero") &&
    !document.hidden &&
    !document.querySelector(".hero:hover,.hero:focus-within") &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    slide(1);
}, 8500);
try {
  await db.load();
  render();
} catch (err) {
  document.querySelector("#main").textContent =
    "Não foi possível carregar o campeonato. " + err.message;
}
if (!db.demo)
  setInterval(async () => {
    if (
      !document.hidden &&
      s.page !== "Admin" &&
      !document.querySelector("dialog").open &&
      !document.querySelector("#search:focus")
    )
      try {
        await db.load();
        render();
      } catch {}
  }, 60000);
