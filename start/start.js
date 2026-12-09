// 🌐 My Life start page (Jacek 2026-12-09) — on the web, so it works as the
// Chrome new tab on the Mac (the clipper sends there) and as the 🏠 home page
// on the phone. Signed in with the My Life account (Supabase); the layout
// (links, groups, hidden tiles) lives in user_settings.start_page and is
// edited here (✎ Edytuj).
import { SUPABASE_KEY, SUPABASE_URL } from "./config.js";

const FN = `${SUPABASE_URL}/functions/v1/google-drive`;
const $ = (id) => document.getElementById(id);
const pad = (n) => String(n).padStart(2, "0");

// ── sign-in ────────────────────────────────────────────────────────────────
const SESSION = "ml-start-session";
let session = null;
try { session = JSON.parse(localStorage.getItem(SESSION) ?? "null"); } catch { /* */ }
const keepSession = (s) => {
  session = s ? { access: s.access_token, refresh: s.refresh_token, until: Date.now() + (s.expires_in ?? 3600) * 1000 } : null;
  if (session) localStorage.setItem(SESSION, JSON.stringify(session));
  else localStorage.removeItem(SESSION);
};

async function auth(grant, body) {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=${grant}`, {
    method: "POST",
    headers: { "content-type": "application/json", apikey: SUPABASE_KEY },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error_description || j.msg || `błąd ${r.status}`);
  return j;
}

let refreshing = null;
async function token(force = false) {
  if (!session) throw new Error("login");
  if (force || Date.now() > session.until - 60_000) {
    refreshing ??= auth("refresh_token", { refresh_token: session.refresh })
      .then(keepSession)
      .catch((e) => { keepSession(null); throw e; })
      .finally(() => { refreshing = null; });
    await refreshing;
  }
  return session.access;
}

async function call(route, body = {}, retry = true) {
  let r;
  try {
    r = await fetch(`${FN}/${route}`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${await token()}` },
      body: JSON.stringify(body),
    });
  } catch (e) {
    if (e.message === "login") { showLogin(); throw e; }
    throw new Error("brak połączenia");
  }
  if (r.status === 401 && retry) {
    try { await token(true); } catch { showLogin(); throw new Error("login"); }
    return call(route, body, false);
  }
  if (!r.ok) throw new Error(`błąd ${r.status}`);
  return r.json();
}

function showLogin() {
  $("app").hidden = true;
  $("login").hidden = false;
  $("email").focus();
}
$("login").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("loginErr").textContent = "Loguję…";
  try {
    keepSession(await auth("password", { email: $("email").value.trim(), password: $("password").value }));
    $("password").value = "";
    $("loginErr").textContent = "";
    start();
  } catch (err) {
    $("loginErr").textContent = /invalid/i.test(err.message) ? "Zły e-mail albo hasło" : err.message;
  }
});
$("logout").addEventListener("click", (e) => {
  e.preventDefault();
  keepSession(null);
  showLogin();
});

// ── helpers ────────────────────────────────────────────────────────────────
function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") e.className = v;
    else if (k === "text") e.textContent = v;
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? "" : v);
  }
  for (const k of kids) if (k != null) e.append(k);
  return e;
}
const uid = () => Math.random().toString(36).slice(2, 12);
const safeUrl = (u) => (/^\s*javascript:/i.test(u) ? "#" : u);

// thin line icons (viewBox 24)
const ICONS = {
  link: '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/>',
  mail: '<rect x="3" y="5.5" width="18" height="13"/><path d="M3 6l9 7 9-7"/>',
  hub: '<circle cx="12" cy="12" r="2.5"/><circle cx="5" cy="6" r="1.8"/><circle cx="19" cy="6" r="1.8"/><circle cx="5" cy="18" r="1.8"/><circle cx="19" cy="18" r="1.8"/><path d="M6.4 7.2l3.6 3M17.6 7.2l-3.6 3M6.4 16.8l3.6-3M17.6 16.8l-3.6-3"/>',
  box: '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>',
  slack: '<path d="M9 4v9M15 11v9M4 15h9M11 9h9"/>',
  folder: '<path d="M3.5 6.5h6l2 2h9v10h-17z"/><path d="M8 13.5h8"/>',
  image: '<rect x="3.5" y="5" width="17" height="14"/><circle cx="9" cy="10" r="1.6"/><path d="M4 17l5-4 4 3 3-2 4 3"/>',
  table: '<rect x="4" y="4" width="16" height="16"/><path d="M4 9h16M4 14h16M10 4v16"/>',
  doc: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4M10 12h5M10 16h5"/>',
  planet: '<circle cx="12" cy="12" r="4"/><ellipse cx="12" cy="12" rx="9.5" ry="3.5" transform="rotate(-20 12 12)"/>',
  drive: '<path d="M8.5 4h7l5.5 9.5-3.5 6H6.5L3 13.5z"/><path d="M8.5 4l5.5 9.5H21M15.5 4L10 13.5 6.5 19.5"/>',
  wallet: '<path d="M4 7h14a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a1 1 0 0 1-1-1V7z"/><path d="M4 7l11-3v3"/><circle cx="16" cy="13.5" r="1.2"/>',
  heart: '<path d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.6 4.2 4.2 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/><path d="M5 12h3.5l1.5-2.5 2.5 5 1.5-2.5H19"/>',
  home: '<path d="M3.5 11.5L12 4l8.5 7.5"/><path d="M5.5 10v10h13V10"/><path d="M10 20v-5h4v5"/>',
  spark: '<path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4"/>',
  canva: '<circle cx="12" cy="12" r="8.5"/><path d="M15.5 9.5a4 4 0 1 0 0 5"/>',
  briefcase: '<rect x="3.5" y="7.5" width="17" height="12"/><path d="M9 7.5V5h6v2.5M3.5 12.5h17"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3.5 19c.5-3.2 2.7-5 5.5-5s5 1.8 5.5 5"/><circle cx="17" cy="9" r="2.3"/><path d="M15.5 14.3c2.6-.4 4.6 1.2 5 4.2"/>',
  camera: '<rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="12" cy="12" r="3.8"/>',
  music: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>',
  video: '<rect x="3" y="6" width="13" height="12"/><path d="M16 10l5-3v10l-5-3"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A16 16 0 0 1 4 5a1 1 0 0 1 1-1z"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  cart: '<path d="M3 4h2l2.5 11h11L21 7H6.5"/><circle cx="9" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>',
  bank: '<path d="M3 9l9-5 9 5M5 9v9M10 9v9M14 9v9M19 9v9M3 20h18"/>',
  map: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  code: '<path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 5l-3 14"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 21V5M8 7h7"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  headphones: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="7" rx="1"/><rect x="17" y="14" width="4" height="7" rx="1"/>',
  thermo: '<path d="M10 4a2 2 0 0 1 4 0v10a4 4 0 1 1-4 0z"/><path d="M12 9v7"/>',
};
const svg = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] ?? ICONS.link}</svg>`;
const PALETTE = [
  "#a4c400", "#60a917", "#008a00", "#00aba9", "#1ba1e2", "#0050ef", "#6a00ff", "#aa00ff",
  "#f472d0", "#d80073", "#a20025", "#e51400", "#fa6800", "#f0a30a", "#e3c800", "#825a2c",
  "#6d8764", "#647687", "#76608a", "#87794e", "#00897b", "#1b8ec2", "#5a6acf", "#3b2a6e",
  "#2e7d6b", "#c96442", "#1877f2", "#0a66c2", "#c13584", "#343c4a",
];
const SIZES = [["s", "1:1"], ["w", "2:1"], ["m", "2:2"]];

const WX = {
  sunny: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  "clear-night": '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  partlycloudy: '<circle cx="8" cy="8" r="3"/><path d="M8 2.5v1M2.5 8h1M4.1 4.1l.7.7M11.9 4.1l-.7.7"/><path d="M9 19h9a3.5 3.5 0 0 0 .3-7 5 5 0 0 0-9.6 1.4A2.8 2.8 0 0 0 9 19z"/>',
  cloudy: '<path d="M7 19h11a4 4 0 0 0 .4-8 6 6 0 0 0-11.5 1.6A3.3 3.3 0 0 0 7 19z"/>',
  rainy: '<path d="M7 15h11a4 4 0 0 0 .4-8 6 6 0 0 0-11.5 1.6A3.3 3.3 0 0 0 7 15z"/><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3"/>',
  snowy: '<path d="M7 15h11a4 4 0 0 0 .4-8 6 6 0 0 0-11.5 1.6A3.3 3.3 0 0 0 7 15z"/><path d="M8 19h.01M12 20h.01M16 19h.01"/>',
  fog: '<path d="M4 9h16M6 13h12M4 17h16"/>',
  lightning: '<path d="M7 14h11a4 4 0 0 0 .4-8 6 6 0 0 0-11.5 1.6A3.3 3.3 0 0 0 7 14z"/><path d="M12 15l-2 4h3l-2 4"/>',
};
const WX_PL = {
  sunny: "słonecznie", "clear-night": "bezchmurnie", partlycloudy: "częściowe zachmurzenie",
  cloudy: "pochmurno", rainy: "deszcz", pouring: "ulewa", snowy: "śnieg", "snowy-rainy": "deszcz ze śniegiem",
  fog: "mgła", lightning: "burza", "lightning-rainy": "burza", windy: "wietrznie", hail: "grad",
};
const wxIcon = (c) =>
  WX[c] ?? (/rain|pour/.test(c ?? "") ? WX.rainy : /snow/.test(c ?? "") ? WX.snowy : /light/.test(c ?? "") ? WX.lightning : WX.cloudy);
const num = (v) => (v == null ? "–" : Number(v).toLocaleString("pl-PL", { maximumFractionDigits: 1 }));
function agoText(iso) {
  const min = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (min < 60) return `${Math.max(min, 1)} min`;
  if (min < 24 * 60) return `${Math.round(min / 60)} h`;
  return `${Math.round(min / 1440)} d`;
}

// ── clock ──────────────────────────────────────────────────────────────────
function tick() {
  const d = new Date();
  $("time").textContent = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  $("date").textContent = d.toLocaleDateString("pl-PL", { weekday: "long", day: "numeric", month: "long" });
}
tick();
setInterval(tick, 5000);

// ── state ──────────────────────────────────────────────────────────────────
let data = null;
let lastOk = null;
let layout = JSON.parse(localStorage.getItem("ml-start-layout") ?? "null") ?? { groups: [], copy: [], hidden: [] };
let editing = false;
let draft = null;
const L = () => (editing ? draft : layout);

// ── link groups ────────────────────────────────────────────────────────────
let dragSrc = null; // {g, i}

function moveLink(src, g, i) {
  const from = draft.groups[src.g].links;
  const [link] = from.splice(src.i, 1);
  if (src.g === g && src.i < i) i--;
  draft.groups[g].links.splice(i, 0, link);
  renderGroups();
}

function linkTile(link, g, i) {
  const a = el("a", {
    class: `tile gt t-${link.size ?? "s"}`,
    href: editing ? null : safeUrl(link.url),
    title: link.title,
    draggable: editing ? "true" : null,
  });
  a.style.background = link.color ?? "#343c4a";
  a.innerHTML = svg(link.icon);
  a.append(el("span", { text: link.title }));
  if (editing) {
    a.append(el("button", {
      class: "x", type: "button", title: "Usuń", text: "✕",
      onclick: (e) => { e.stopPropagation(); draft.groups[g].links.splice(i, 1); renderGroups(); },
    }));
    a.addEventListener("click", () => linkDialog(g, i));
    a.addEventListener("dragstart", (e) => { dragSrc = { g, i }; a.classList.add("drag"); e.dataTransfer.effectAllowed = "move"; });
    a.addEventListener("dragend", () => { a.classList.remove("drag"); dragSrc = null; });
    a.addEventListener("dragover", (e) => { if (dragSrc) { e.preventDefault(); a.classList.add("over"); } });
    a.addEventListener("dragleave", () => a.classList.remove("over"));
    a.addEventListener("drop", (e) => { e.preventDefault(); e.stopPropagation(); if (dragSrc) moveLink(dragSrc, g, i); });
  }
  return a;
}

function renderGroups() {
  const host = $("groups");
  host.innerHTML = "";
  L().groups.forEach((group, g) => {
    const grid = el("div", { class: "grid" });
    group.links.forEach((link, i) => grid.append(linkTile(link, g, i)));
    let head;
    if (editing) {
      grid.append(el("button", { class: "tile t-s add-tile", type: "button", text: "＋ Dodaj link", onclick: () => linkDialog(g, null) }));
      grid.addEventListener("dragover", (e) => { if (dragSrc) e.preventDefault(); });
      grid.addEventListener("drop", (e) => { e.preventDefault(); if (dragSrc) moveLink(dragSrc, g, draft.groups[g].links.length); });
      const swap = (d) => {
        const j = g + d;
        if (j < 0 || j >= draft.groups.length) return;
        [draft.groups[g], draft.groups[j]] = [draft.groups[j], draft.groups[g]];
        renderGroups();
      };
      head = el("div", { class: "gh" },
        el("input", { value: group.title, "aria-label": "Nazwa grupy", oninput: (e) => { group.title = e.target.value; } }),
        el("button", { type: "button", title: "W lewo", text: "←", onclick: () => swap(-1) }),
        el("button", { type: "button", title: "W prawo", text: "→", onclick: () => swap(1) }),
        el("button", {
          class: "del", type: "button", title: "Usuń grupę", text: "✕",
          onclick: () => {
            if (group.links.length && !confirm(`Usunąć grupę „${group.title}” razem z ${group.links.length} linkami?`)) return;
            draft.groups.splice(g, 1);
            renderGroups();
          },
        }));
    } else {
      head = el("h2", { text: group.title });
    }
    host.append(el("section", { class: `col${group.links.length ? "" : " empty-drop"}` }, head, grid));
  });
}

// ── dialogs ────────────────────────────────────────────────────────────────
const dlg = $("dlg");

function linkDialog(g, i) {
  const old = i == null ? null : draft.groups[g].links[i];
  const v = old ? { ...old } : { id: uid(), title: "", url: "https://", icon: "link", color: "#1ba1e2", size: "s" };
  dlg.innerHTML = "";
  const title = el("input", { class: "field", value: v.title, placeholder: "np. Rentman" });
  const url = el("input", { class: "field", value: v.url, placeholder: "https://…" });
  const icons = el("div", { class: "icons" });
  const colors = el("div", { class: "colors" });
  const sizes = el("div", { class: "sizes" });
  const paint = () => {
    icons.innerHTML = "";
    for (const k of Object.keys(ICONS)) {
      if (k === "thermo") continue;
      const b = el("button", { type: "button", class: k === v.icon ? "on" : "", title: k, onclick: () => { v.icon = k; paint(); } });
      b.innerHTML = svg(k);
      icons.append(b);
    }
    colors.innerHTML = "";
    for (const c of PALETTE) {
      const b = el("button", { type: "button", class: c === v.color ? "on" : "", title: c, onclick: () => { v.color = c; paint(); } });
      b.style.background = c;
      colors.append(b);
    }
    sizes.innerHTML = "";
    for (const [k, label] of SIZES) {
      sizes.append(el("button", { type: "button", class: k === v.size ? "on" : "", text: label, onclick: () => { v.size = k; paint(); } }));
    }
  };
  paint();
  const save = () => {
    v.title = title.value.trim() || "Link";
    v.url = url.value.trim();
    if (!v.url || v.url === "https://") { url.focus(); return; }
    if (old) draft.groups[g].links[i] = v;
    else draft.groups[g].links.push(v);
    dlg.close();
    renderGroups();
  };
  dlg.append(
    el("h3", { text: old ? "Zmień link" : "Nowy link" }),
    el("label", { text: "Nazwa" }), title,
    el("label", { text: "Adres" }), url,
    el("label", { text: "Ikona" }), icons,
    el("label", { text: "Kolor" }), colors,
    el("label", { text: "Wielkość" }), sizes,
    el("div", { class: "actions" },
      old ? el("button", { class: "btn danger", type: "button", text: "Usuń", onclick: () => { draft.groups[g].links.splice(i, 1); dlg.close(); renderGroups(); } }) : null,
      el("span", { class: "spacer" }),
      el("button", { class: "btn", type: "button", text: "Anuluj", onclick: () => dlg.close() }),
      el("button", { class: "btn primary", type: "button", text: "Zapisz", onclick: save })),
  );
  for (const f of [title, url]) f.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); save(); } });
  dlg.showModal();
  (old ? title : url).focus();
}

function copyDialog() {
  const rows = draft.copy.map((c) => ({ ...c }));
  dlg.innerHTML = "";
  const list = el("div", { class: "rows" });
  const paint = () => {
    list.innerHTML = "";
    rows.forEach((r, i) => {
      list.append(el("div", { class: "row" },
        el("input", { class: "field", value: r.bold, placeholder: "Pogrubione", oninput: (e) => { r.bold = e.target.value; } }),
        el("input", { class: "field", value: r.rest, placeholder: "dopisek", oninput: (e) => { r.rest = e.target.value; } }),
        el("input", { class: "field", value: r.url, placeholder: "https://…", oninput: (e) => { r.url = e.target.value; } }),
        el("button", { type: "button", title: "Usuń", text: "✕", onclick: () => { rows.splice(i, 1); paint(); } })));
    });
  };
  paint();
  dlg.append(
    el("h3", { text: "Linki do skopiowania" }),
    el("p", { class: "muted", text: "Klik w kafelek kopiuje link do schowka (np. oferty, portfolio)." }),
    list,
    el("div", { class: "actions" },
      el("button", { class: "btn", type: "button", text: "＋ Dodaj", onclick: () => { rows.push({ bold: "", rest: "", url: "https://" }); paint(); } }),
      el("span", { class: "spacer" }),
      el("button", { class: "btn", type: "button", text: "Anuluj", onclick: () => dlg.close() }),
      el("button", {
        class: "btn primary", type: "button", text: "Zapisz",
        onclick: () => { draft.copy = rows.filter((r) => r.url.trim() && r.url.trim() !== "https://"); dlg.close(); renderCopy(); },
      })),
  );
  dlg.showModal();
}

// ── My Life tiles ──────────────────────────────────────────────────────────
function renderHidden() {
  const hidden = new Set(L().hidden ?? []);
  for (const t of document.querySelectorAll(".today [data-k]")) {
    const off = hidden.has(t.dataset.k);
    t.classList.toggle("off", off);
    t.hidden = off && !editing;
    t.querySelector(".eye")?.remove();
    if (editing) {
      t.append(el("button", {
        class: "eye", type: "button", text: off ? "Pokaż" : "Ukryj",
        onclick: (e) => {
          e.preventDefault();
          e.stopPropagation();
          const h = new Set(draft.hidden ?? []);
          if (h.has(t.dataset.k)) h.delete(t.dataset.k); else h.add(t.dataset.k);
          draft.hidden = [...h];
          renderHidden();
        },
      }));
    }
  }
}

function renderCopy() {
  const box = $("copy");
  box.innerHTML = "";
  for (const c of L().copy ?? []) {
    const b = el("button", { type: "button", title: editing ? "Zmień linki" : `Kopiuj link: ${c.url}` });
    const show = () => { b.innerHTML = ""; b.append(el("b", { text: c.bold }), ` ${c.rest}`); };
    show();
    b.addEventListener("click", async () => {
      if (editing) return copyDialog();
      try { await navigator.clipboard.writeText(c.url); b.textContent = "✓ Skopiowano link"; b.classList.add("ok"); }
      catch { b.textContent = "Nie skopiowano"; }
      setTimeout(() => { show(); b.classList.remove("ok"); }, 1600);
    });
    box.append(b);
  }
  if (editing && !(L().copy ?? []).length) box.append(el("button", { type: "button", text: "＋ Linki do skopiowania", onclick: copyDialog }));
  renderHidden();
}

function renderWeather(w) {
  if (!w) { $("wx").hidden = true; $("kala").hidden = true; return; }
  $("wx").hidden = false;
  $("wx").innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${wxIcon(w.condition)}</svg>`;
  $("wx").append(el("div", {},
    el("div", { class: "val", text: `${num(w.temp)}°` }),
    el("div", { class: "lbl", text: `${WX_PL[w.condition] ?? w.condition ?? ""} · ${num(w.max)}° / ${num(w.min)}°` })));
  $("wx").title = "Pogoda z Home Assistant";
  if (w.kala != null) {
    $("kala").hidden = false;
    $("kala").innerHTML = svg("thermo");
    $("kala").append(el("div", {},
      el("div", { class: "val", text: `${num(w.kala)}°` }),
      el("div", { class: "lbl", text: "Biuro Kala" })));
  }
}

function renderPlan(plan) {
  const list = $("planList");
  list.innerHTML = "";
  if (!plan) { list.append(el("li", { class: "muted", text: "Plan niedostępny" })); return; }
  const now = `${pad(new Date().getHours())}:${pad(new Date().getMinutes())}`;
  const items = plan.items.filter((i) => !i.done && !(i.kind === "event" && i.time && (i.end ?? i.time) < now));
  const done = plan.items.filter((i) => i.done).length;
  $("planSub").textContent = `do zrobienia: ${plan.open}${done ? ` · ✓ ${done}` : ""}`;
  if (!items.length) { list.append(el("li", { class: "muted", text: "Na dziś nic więcej ✓" })); return; }
  let marked = false;
  const most = 8;
  for (const i of items.slice(0, most)) {
    const li = el("li");
    if (!marked && i.time && i.time >= now) { li.classList.add("now"); marked = true; }
    li.append(el("time", { text: i.time ?? "dzień" }));
    if (i.kind === "task" && i.termId) {
      li.append(el("button", {
        class: "box", type: "button", title: "Odhacz",
        onclick: async () => {
          li.classList.add("done");
          try { await call("start-done", { termId: i.termId, done: true }); }
          catch { li.classList.remove("done"); }
          setTimeout(load, 800);
        },
      }));
    } else {
      const d = el("span", { class: "dot" });
      d.style.background = i.color ?? "#fff";
      li.append(d);
    }
    li.append(i.noteId
      ? el("a", { href: `mylife://note/${i.noteId}`, text: i.title })
      : el("span", { class: "t", text: i.title }));
    list.append(li);
  }
  if (items.length > most) list.append(el("li", { class: "more", text: `+${items.length - most} więcej` }));
}

function renderInbox(inbox) {
  $("inboxCount").textContent = inbox.count;
  const ul = $("inboxList");
  ul.innerHTML = "";
  for (const n of inbox.items.slice(0, 4)) {
    ul.append(el("li", {},
      el("a", { href: `mylife://note/${n.id}`, text: n.title || "(bez tytułu)" }),
      el("span", { class: "ag", text: agoText(n.created_at) })));
  }
  if (!inbox.items.length) ul.append(el("li", { class: "muted", text: "Inbox pusty ✓" }));
  renderHidden();
}

function renderPomodoro() {
  const p = data?.pomodoro;
  if (!p) return;
  const modes = { focus: ["Skupienie", 1500], short: ["Krótka przerwa", 300], long: ["Długa przerwa", 900] };
  const [label, full] = modes[p.mode] ?? modes.focus;
  let left = p.left_seconds ?? full;
  const running = p.end_at != null && Date.parse(p.end_at) > Date.now();
  if (running) left = Math.max(0, Math.round((Date.parse(p.end_at) - Date.now()) / 1000));
  const idle = !running && left >= full;
  const tile = $("pomo");
  tile.classList.toggle("brk", p.mode !== "focus");
  tile.classList.toggle("idle", idle);
  $("pomoTime").textContent = `${Math.floor(left / 60)}:${pad(left % 60)}`;
  const today = new Date().toLocaleDateString("sv-SE");
  $("pomoMode").textContent = idle ? `dziś: ${p.day === today ? p.done : 0}` : running ? label : `${label} · pauza`;
}
setInterval(renderPomodoro, 1000);

async function load() {
  if (!session) return;
  try {
    data = await call("start-data");
    lastOk = new Date();
    if (data.layout && !editing) {
      layout = data.layout;
      localStorage.setItem("ml-start-layout", JSON.stringify(layout));
      renderGroups();
      renderCopy();
    }
    renderWeather(data.weather);
    renderPlan(data.plan);
    renderInbox(data.inbox);
    renderPomodoro();
    $("status").textContent = `My Life · odświeżone ${pad(lastOk.getHours())}:${pad(lastOk.getMinutes())}`;
  } catch (e) {
    if (e.message === "login") return;
    $("status").textContent = `My Life: ${e.message}${lastOk ? " — pokazuję ostatnie dane" : ""}`;
    if (!lastOk) $("planList").innerHTML = '<li class="muted">Brak połączenia z My Life</li>';
  }
}

// ── edit mode ──────────────────────────────────────────────────────────────
function setEditing(on) {
  editing = on;
  document.body.classList.toggle("editing", on);
  $("editTools").hidden = !on;
  $("edit").hidden = on;
  renderGroups();
  renderCopy();
}
$("edit").addEventListener("click", () => {
  draft = structuredClone(layout);
  draft.copy ??= [];
  draft.hidden ??= [];
  setEditing(true);
});
$("cancelEdit").addEventListener("click", () => setEditing(false));
$("addGroup").addEventListener("click", () => {
  draft.groups.push({ id: uid(), title: "Nowa grupa", links: [] });
  renderGroups();
  const inputs = document.querySelectorAll(".gh input");
  inputs[inputs.length - 1]?.select();
});
$("doneEdit").addEventListener("click", async () => {
  $("doneEdit").textContent = "Zapisuję…";
  try {
    await call("start-save", { layout: draft });
    layout = draft;
    localStorage.setItem("ml-start-layout", JSON.stringify(layout));
    setEditing(false);
  } catch (e) {
    alert(`Nie zapisano: ${e.message}`);
  } finally {
    $("doneEdit").textContent = "Gotowe";
  }
});

// ── search ─────────────────────────────────────────────────────────────────
const q = $("q");
let results = [];
let sel = -1;
let timer = null;
let asked = "";

const google = () => {
  const t = q.value.trim();
  location.href = t ? `https://www.google.com/search?q=${encodeURIComponent(t)}` : "https://www.google.com/";
};
const claude = () => {
  const t = q.value.trim();
  location.href = t ? `https://claude.ai/new?q=${encodeURIComponent(t)}` : "https://claude.ai/new";
};
function showResults() {
  const ul = $("results");
  ul.innerHTML = "";
  if (!q.value.trim()) { ul.hidden = true; return; }
  ul.hidden = false;
  if (!results.length) { ul.append(el("li", { class: "muted", text: "My Life: brak wyników · Enter = Google" })); return; }
  results.forEach((r, i) => {
    ul.append(el("li", { class: i === sel ? "sel" : "" },
      el("a", { href: `mylife://note/${r.id}` },
        el("span", { text: `${r.status === "inbox" ? "📥 " : "📄 "}${r.title || "(bez tytułu)"}` }),
        el("span", { class: "when", text: agoText(r.updated_at) }))));
  });
}
async function searchMl() {
  const t = q.value.trim();
  asked = t;
  if (!t) { results = []; showResults(); return; }
  try {
    const r = await call("start-search", { q: t });
    if (asked !== t) return;
    results = r.items ?? [];
    sel = -1;
    showResults();
  } catch { /* keep the old list */ }
}
q.addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(searchMl, 250); });
q.addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown" && results.length) { sel = Math.min(sel + 1, results.length - 1); showResults(); e.preventDefault(); }
  else if (e.key === "ArrowUp" && results.length) { sel = Math.max(sel - 1, -1); showResults(); e.preventDefault(); }
  else if (e.key === "Escape") { q.value = ""; results = []; showResults(); }
  else if (e.key === "Enter") {
    e.preventDefault();
    if (e.altKey) claude();
    else if (sel >= 0) location.href = `mylife://note/${results[sel].id}`;
    else google();
  }
});
$("search").addEventListener("submit", (e) => { e.preventDefault(); google(); });
$("goC").addEventListener("click", claude);
$("goMl").addEventListener("click", () => { q.focus(); searchMl(); });
document.addEventListener("click", (e) => { if (!$("search").contains(e.target)) $("results").hidden = true; });
q.addEventListener("focus", () => { if (q.value.trim()) showResults(); });

// ── quick note → Inbox ─────────────────────────────────────────────────────
const nt = $("noteTitle"), nb = $("noteBody"), msg = $("noteMsg");
try { const d = JSON.parse(localStorage.getItem("start-note") ?? "{}"); nt.value = d.t ?? ""; nb.value = d.b ?? ""; } catch { /* */ }
const keep = () => localStorage.setItem("start-note", JSON.stringify({ t: nt.value, b: nb.value }));
nt.addEventListener("input", () => { keep(); msg.textContent = ""; });
nb.addEventListener("input", keep);
async function saveNote(e) {
  e?.preventDefault();
  if (editing) return;
  const title = nt.value.trim();
  if (!title) { msg.textContent = "Wpisz tytuł"; nt.focus(); return; }
  msg.textContent = "Zapisuję…";
  try {
    await call("start-note", { title, text: nb.value.trim() });
    nt.value = ""; nb.value = ""; keep();
    msg.textContent = "✓ Dodano do Inboxu";
    setTimeout(load, 500);
  } catch (err) {
    msg.textContent = err.message;
  }
}
$("note").addEventListener("submit", saveNote);
for (const f of [nt, nb]) {
  f.addEventListener("keydown", (e) => { if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) saveNote(e); });
}

// ── start ──────────────────────────────────────────────────────────────────
let started = false;
function start() {
  $("login").hidden = true;
  $("app").hidden = false;
  renderGroups();
  renderCopy();
  load();
  if (!started) {
    started = true;
    setInterval(load, 60 * 1000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden && !editing) load(); });
  }
  if (matchMedia("(min-width: 701px)").matches) q.focus();
}
if (session) start(); else showLogin();
