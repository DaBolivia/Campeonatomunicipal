export const kinds = [
  "Gol",
  "Assistência",
  "Cartão Amarelo",
  "Cartão Vermelho",
  "Falta",
];
export function standings(data, series) {
  const rows = data.teams
    .filter((t) => t.series === series)
    .map((t) => ({
      ...t,
      P: 0,
      J: 0,
      V: 0,
      E: 0,
      D: 0,
      GP: 0,
      GC: 0,
      SG: 0,
      AP: 0,
    }));
  for (const r of rows) {
    for (const m of data.matches.filter(
      (m) =>
        m.status === "Encerrado" && (m.home_id === r.id || m.away_id === r.id),
    )) {
      const [a, b] =
        m.home_id === r.id
          ? [m.home_score, m.away_score]
          : [m.away_score, m.home_score];
      r.J++;
      r.GP += a;
      r.GC += b;
      if (a > b) r.V++;
      else if (a === b) r.E++;
      else r.D++;
    }
    r.P = r.V * 3 + r.E;
    r.SG = r.GP - r.GC;
    r.AP = r.J ? Math.round((r.P * 100) / (3 * r.J)) : 0;
  }
  return rows.sort(
    (a, b) =>
      b.P - a.P ||
      b.V - a.V ||
      b.SG - a.SG ||
      b.GP - a.GP ||
      a.name.localeCompare(b.name, "pt-BR"),
  );
}
export function playerStats(data, series) {
  const clubs = new Set(
    data.teams.filter((t) => t.series === series).map((t) => t.id),
  );
  const finals = new Set(
    data.matches.filter((m) => m.status === "Encerrado").map((m) => m.id),
  );
  const rows = data.players
    .filter((p) => clubs.has(p.team_id))
    .map((p) => ({ ...p, ...Object.fromEntries(kinds.map((k) => [k, 0])) }));
  const lookup = new Map(rows.map((p) => [p.id, p]));
  for (const e of data.events)
    if (finals.has(e.match_id) && lookup.has(e.player_id))
      lookup.get(e.player_id)[e.kind]++;
  return rows.map((p) => ({
    ...p,
    suspended: p["Cartão Amarelo"] >= 3 || p["Cartão Vermelho"] >= 1,
  }));
}
export const esc = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function safeURL(s, local = false) {
  if (!s) return "";
  if (
    local &&
    (/^assets\/[\w./-]+$/.test(s) ||
      s === "regulamento.html" ||
      /^data:image\/(png|jpeg|webp);base64,[a-z\d+/=]+$/i.test(s))
  )
    return esc(s);
  try {
    let u = new URL(s);
    return ["https:", "http:"].includes(u.protocol) ? esc(u.href) : "";
  } catch {
    return "";
  }
}
export const when = (d, opts) =>
  new Intl.DateTimeFormat("pt-BR", {
    timeZone: "America/Sao_Paulo",
    ...opts,
  }).format(new Date(d));
export const day = (d) =>
  when(d, { year: "numeric", month: "2-digit", day: "2-digit" });
