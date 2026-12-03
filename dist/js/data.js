import { SUPABASE_URL as url, SUPABASE_KEY as key } from "../config.js";
export const demo = !url && !key;
const cache = "arena-municipal-demo-v1";
export let data,
  organizer = false;
let session = null;
function tokenHeaders() {
  const headers = { apikey: key };
  const jwt = session?.access_token || (key.startsWith("eyJ") ? key : null);
  if (jwt) headers.Authorization = "Bearer " + jwt;
  return headers;
}
let refreshing;
async function refresh() {
  if (!session?.refresh_token || session.expires_at * 1000 > Date.now() + 45000)
    return;
  refreshing ??= request("/auth/v1/token?grant_type=refresh_token", {
    method: "POST",
    body: JSON.stringify({ refresh_token: session.refresh_token }),
  })
    .then((next) => {
      session = next;
    })
    .finally(() => {
      refreshing = null;
    });
  await refreshing;
}
async function request(path, opts = {}) {
  if (!path.startsWith("/auth/")) await refresh();
  const res = await fetch(url.replace(/\/$/, "") + path, {
    ...opts,
    headers: {
      ...tokenHeaders(),
      "Content-Type": "application/json",
      ...opts.headers,
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw Error(
      err.message ||
        err.msg ||
        err.error_description ||
        "Operação indisponível.",
    );
  }
  const body = await res.text();
  return body ? JSON.parse(body) : null;
}
export async function load() {
  if (demo) {
    const stored = localStorage.getItem(cache);
    data = stored
      ? JSON.parse(stored)
      : await fetch("./seed.json").then((r) => r.json());
  } else {
    if (!url || !key) throw Error("Complete a configuração do Supabase.");
    data = await request("/rest/v1/rpc/league_data", {
      method: "POST",
      body: "{}",
    });
  }
}
export async function login(email, password) {
  if (!demo) {
    session = await request("/auth/v1/token?grant_type=password", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    if (session.user?.app_metadata?.role !== "organizer") {
      session = null;
      throw Error("Esta conta não tem acesso de organizador.");
    }
  }
  organizer = true;
  await load();
}
export async function logout() {
  try {
    if (session) await request("/auth/v1/logout", { method: "POST" });
  } finally {
    session = null;
    organizer = false;
    await load();
  }
}
function requireAccess() {
  if (!organizer) throw Error("Entre como organizador.");
}
function persist(d) {
  localStorage.setItem(cache, JSON.stringify(d));
  data = d;
}
export async function saveRecord(table, row, remove = false) {
  requireAccess();
  if (!["teams", "players", "banners", "notices"].includes(table))
    throw Error("Cadastro inválido.");
  const old = data[table].find((t) => t.id === row.id);
  if (demo) {
    if (
      table === "teams" &&
      ((remove && data.players.some((p) => p.team_id === row.id)) ||
        ((remove || old?.series !== row.series) &&
          data.matches.some((m) => [m.home_id, m.away_id].includes(row.id))))
    )
      throw Error("Este clube está vinculado a atletas ou partidas.");
    if (
      table === "players" &&
      (remove || old?.team_id !== row.team_id) &&
      data.events.some((e) => e.player_id === row.id)
    )
      throw Error("Este atleta já tem eventos registrados.");
    if (
      !remove &&
      data[table].some(
        (t) =>
          t.id !== row.id &&
          ((table === "teams" &&
            t.series === row.series &&
            t.name === row.name) ||
            (table === "players" &&
              t.team_id === row.team_id &&
              t.shirt === row.shirt)),
      )
    )
      throw Error("Nome de clube ou camisa já cadastrado.");
    const d = structuredClone(data);
    d[table] = d[table].filter((r) => r.id !== row.id);
    if (!remove) d[table].push(row);
    persist(d);
  } else {
    await request("/rest/v1/" + table + (old ? "?id=eq." + row.id : ""), {
      method: remove ? "DELETE" : old ? "PATCH" : "POST",
      body: remove ? undefined : JSON.stringify(row),
    });
    await load();
  }
}
export async function saveSheet(game, plays, version) {
  requireAccess();
  if (game.home_id === game.away_id)
    throw Error("Escolha dois clubes diferentes.");
  if (
    data.teams.find((t) => t.id === game.home_id)?.series !==
    data.teams.find((t) => t.id === game.away_id)?.series
  )
    throw Error("Selecione clubes da mesma série.");
  if (
    plays.some(
      (e) =>
        ![game.home_id, game.away_id].includes(
          data.players.find((p) => p.id === e.player_id)?.team_id,
        ),
    )
  )
    throw Error("Atleta fora da partida.");
  if (
    game.status === "Agendado" &&
    (plays.length || game.home_score || game.away_score)
  )
    throw Error("Zere o placar e os eventos para agendar.");
  if (demo) {
    const d = structuredClone(data);
    d.matches = d.matches.filter((m) => m.id !== game.id);
    d.matches.push({ ...game, version: version + 1 });
    d.events = d.events
      .filter((e) => e.match_id !== game.id)
      .concat(
        plays.map((e) => ({
          ...e,
          id: crypto.randomUUID(),
          match_id: game.id,
        })),
      );
    persist(d);
  } else {
    await request("/rest/v1/rpc/save_sheet", {
      method: "POST",
      body: JSON.stringify({ game, plays, expected_version: version }),
    });
    await load();
  }
}
export async function upload(file) {
  requireAccess();
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 3145728
  )
    throw Error("Envie PNG, JPEG ou WebP de até 3 MB.");
  if (demo)
    return await new Promise((ok, fail) => {
      const rd = new FileReader();
      rd.onload = () => ok(rd.result);
      rd.onerror = fail;
      rd.readAsDataURL(file);
    });
  const path = crypto.randomUUID() + "." + file.type.split("/")[1];
  await request("/storage/v1/object/league-media/" + path, {
    method: "POST",
    body: file,
    headers: { "Content-Type": file.type },
  });
  return url + "/storage/v1/object/public/league-media/" + path;
}
