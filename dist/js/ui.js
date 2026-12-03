import { esc, safeURL } from "./domain.js";
export const icon = (n, s = 18) =>
  '<svg aria-hidden="true" class="ico" width="' +
  s +
  '" height="' +
  s +
  '" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><use href="assets/icons.svg#' +
  n +
  '"/></svg>';
export const state = {
  series: "A",
  page: "Visão geral",
  round: null,
  rank: "Artilharia",
  today: false,
  admin: "Resumo",
  slide: 0,
};
export const badge = (s) =>
  '<span class="status ' +
  (s === "Ao Vivo" ? "live" : s === "Agendado" ? "scheduled" : "ended") +
  '">' +
  (s === "Ao Vivo" ? "<i></i>" : "") +
  esc(s) +
  "</span>";
export const crest = (t, size = 38) =>
  safeURL(t?.image, true)
    ? '<img class="crest" width="' +
      size +
      '" height="' +
      size +
      '" src="' +
      safeURL(t.image, true) +
      '" alt="">'
    : icon("Shield", size);
export const face = (p) =>
  safeURL(p.image, true)
    ? '<img class="face" src="' + safeURL(p.image, true) + '" alt="">'
    : icon("CircleUserRound", 38);
export const action = (a, id, label, cls = "") =>
  '<button class="' +
  cls +
  '" data-act="' +
  a +
  '" data-id="' +
  esc(id) +
  '">' +
  label +
  "</button>";
export const empty = (t) => '<div class="empty">' + esc(t) + "</div>";
export function show(title, html) {
  const d = document.querySelector("dialog");
  document.querySelector("#inside").innerHTML =
    '<div class="dialog-head"><h2>' +
    esc(title) +
    "</h2>" +
    action("close", "", "×", "cross") +
    "</div>" +
    html;
  if (!d.open) d.showModal();
  d.scrollTop = 0;
}
export function toast(t) {
  const el = document.querySelector("#feedback");
  el.textContent = t;
  el.classList.add("on");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("on"), 4200);
}
