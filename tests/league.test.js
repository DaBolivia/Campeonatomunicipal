import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { standings, playerStats, safeURL } from "../dist/js/domain.js";
const seed = JSON.parse(
  readFileSync(new URL("../dist/seed.json", import.meta.url)),
);
test("seed com quatro clubes por série e arquivos locais válidos", () => {
  for (const series of ["A", "B"])
    assert.equal(standings(seed, series).length, 4);
  for (const p of [...seed.teams, ...seed.players, ...seed.banners])
    assert.ok(existsSync(new URL("../dist/" + p.image, import.meta.url)));
});
test("placar ao vivo não altera pontos antes de encerrar", () => {
  const d = structuredClone(seed),
    team = d.teams[0],
    leader = () => standings(d, "A").find((t) => t.id === team.id);
  assert.equal(leader().P, 6);
  const m = d.matches.find(
    (m) => m.home_id === team.id && m.status === "Ao Vivo",
  );
  m.status = "Encerrado";
  assert.equal(leader().P, 9);
  assert.equal(leader().J, 3);
  m.home_score = 0;
  assert.equal(leader().P, 6);
  assert.equal(leader().D, 1);
  m.home_score = m.away_score;
  assert.equal(leader().P, 7);
  assert.equal(leader().E, 1);
});
test("regras de desempate e aproveitamento", () => {
  const rows = standings(seed, "A");
  assert.deepEqual(
    rows.map((t) => t.P),
    [6, 4, 1, 0],
  );
  assert.equal(rows[1].AP, 67);
  assert.equal(
    rows.reduce((n, t) => n + t.SG, 0),
    0,
  );
});
test("cartões de outras partidas e séries, correção de súmula e suspensões", () => {
  const d = structuredClone(seed),
    p = d.players[0],
    match = d.matches[0],
    stats = () => playerStats(d, "A").find((x) => x.id === p.id);
  assert.equal(stats().suspended, false);
  const event = {
    match_id: match.id,
    player_id: p.id,
    kind: "Cartão Amarelo",
    minute: 80,
  };
  d.events.push(event, event);
  assert.equal(stats().suspended, false);
  d.events.push(event);
  assert.equal(stats().suspended, true);
  d.events = d.events.filter((e) => e !== event);
  assert.equal(stats().suspended, false);
  d.events.push({ ...event, kind: "Cartão Vermelho" });
  assert.equal(stats().suspended, true);
  match.status = "Ao Vivo";
  assert.equal(stats().suspended, false);
  assert.equal(
    playerStats(d, "B").some((x) => x.id === p.id),
    false,
  );
});
test("links de banners aceitam apenas destinos web", () => {
  assert.equal(safeURL("javascript:void(0)"), "");
  assert.equal(
    safeURL("https://wa.me/5511000000000"),
    "https://wa.me/5511000000000",
  );
});
