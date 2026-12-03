/* Inventario CONALEP · interfaz (versión 2). Los datos y la sincronización viven en core.js. */
(() => {
"use strict";
const C = window.Core, FX = window.FX, S = C.S, K = C.K;
const $ = (id) => document.getElementById(id);
/* v10: tono fuerte de «¡correcto!» solo cuando un artículo pasa a presente */
let lastFrame = 0;
{
  const raw = C.markTo; let lastP = 0;
  C.markTo = function (name, tok, e, patch, quiet) {
    const was = e === "si" && !quiet ? C.getMark(name, tok)?.e : "si";
    const r = raw.apply(this, arguments);
    if (e === "si" && !quiet && was !== "si" && Date.now() - lastP > 250) {
      lastP = Date.now();
      const wait = Math.max(0, lastFrame + 300 - Date.now());
      FX.quietUntil = performance.now() + wait + 500;
      setTimeout(() => FX.scan("present"), wait);
    }
    return r;
  };
}
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const cell = C.cell;
const fmtN = (n) => Number(n || 0).toLocaleString("es-MX");
const pct = (a, b) => (!b ? 0 : a >= b ? 100 : a <= 0 ? 0 : Math.min(99, Math.max(1, Math.round((a / b) * 100)))); // nunca 100% si falta algo
const rj = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
const wj = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

/* ---------- ajustes ---------- */
const SET = Object.assign({ theme: "auto", sound: true, vib: true, auto: true, less: false, sort: "az", group: false, text: 0, tips: true, sign: true, voice: false, scanTones: true, tonePack: "esc_grave", ia: true, wm: true }, rj("cnlp_set", {}));
const mqReduce = matchMedia("(prefers-reduced-motion: reduce)"), mqDark = matchMedia("(prefers-color-scheme: dark)");
function applySet() {
  FX.sound = SET.sound; FX.vib = SET.vib; FX.scanTones = SET.scanTones !== false; FX.pack = FX.PACKS && FX.PACKS.includes(SET.tonePack) ? SET.tonePack : "esc_grave"; FX.calm = !!SET.calm; FX.motion = !SET.less && !SET.calm && !mqReduce.matches;
  const de = document.documentElement; de.classList.toggle("lessmo", !!SET.less || !!SET.calm); de.classList.toggle("calm", !!SET.calm); de.style.fontSize = ["100%", "112%", "125%"][SET.text || 0] || "100%"; de.dataset.text = String(SET.text || 0);
  if (SET.theme === "auto") de.removeAttribute("data-theme"); else de.setAttribute("data-theme", SET.theme);
  metaTheme();
}
function saveSet() { wj("cnlp_set", SET); applySet(); }
const isDark = () => SET.theme === "dark" || (SET.theme === "auto" && mqDark.matches);
function metaTheme(c) {
  const m = document.querySelector('meta[name="theme-color"]'); if (!m) return;
  m.content = c || (!$("scan")?.hidden ? "#000000" : !$("login")?.hidden ? "#004536" : isDark() ? "#07120E" : "#EAF0EC");
}
mqDark.addEventListener?.("change", () => metaTheme());

/* ---------- iconos ---------- */
const P = {
  home: '<path d="M3.5 10.5 12 3.5l8.5 7"/><path d="M5.5 9v11.5h13V9"/><path d="M10 20.5v-6h4v6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6"/>',
  scan: '<path d="M3.5 8V5.5a2 2 0 0 1 2-2H8M16 3.5h2.5a2 2 0 0 1 2 2V8M20.5 16v2.5a2 2 0 0 1-2 2H16M8 20.5H5.5a2 2 0 0 1-2-2V16"/><rect x="7.5" y="7.5" width="3.5" height="3.5" rx=".6"/><rect x="13" y="7.5" width="3.5" height="3.5" rx=".6"/><rect x="7.5" y="13" width="3.5" height="3.5" rx=".6"/><path d="M13 13h1.5M16.5 13v1.5M13 16.5h3.5"/>',
  act: '<path d="M3 12h4l2.5-6.5 5 13L17 12h4"/>',
  more: '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/>',
  back: '<path d="m14.5 18-6-6 6-6"/>', chev: '<path d="m9.5 18 6-6-6-6"/>', chevd: '<path d="m6 9.5 6 6 6-6"/>',
  check: '<path d="M5 12.5 9.5 17 19 7.5"/>', x: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
  camera: '<path d="M4 8h3l1.8-2.6h6.4L17 8h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.6"/>',
  kbd: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6.5 10h.01M10 10h.01M14 10h.01M17.5 10h.01M7.5 14h9"/>',
  torch: '<path d="M8 2.5h8v3.5l-2 4v11.5h-4V10L8 6z"/><path d="M12 13.5v2"/>',
  zoom: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.6-3.6M8 11h6M11 8v6"/>',
  cloud: '<path d="M7 18.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 10a4.25 4.25 0 0 1-.5 8.5z"/>',
  cloudok: '<path d="M7 18.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 10a4.25 4.25 0 0 1-.5 8.5z"/><path d="m9.5 14 2 2 3.5-3.5"/>',
  cloudoff: '<path d="M7 18.5a4.5 4.5 0 0 1-.6-8.96 6 6 0 0 1 1.4-2.3M10.8 5.1A6 6 0 0 1 18 10a4.25 4.25 0 0 1 2.4 7.4M3 3l18 18"/>',
  sync: '<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8M4 4v4h4M4 13a8 8 0 0 0 14.3 4.9L20 16M20 20v-4h-4"/>',
  pulse: '<path d="M3 12h4l2.5-6 4 12 2.5-6H21"/>', warn: '<path d="M12 3.5 2.8 19.5h18.4z"/><path d="M12 10v4.5M12 17.2v.1"/>',
  share: '<path d="M12 3.5v11M8 7.5l4-4 4 4"/><path d="M5 12v6.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V12"/>',
  print: '<path d="M7 9V3.5h10V9"/><rect x="3" y="9" width="18" height="8" rx="2"/><path d="M7 14h10v6.5H7z"/>',
  file: '<path d="M14 3H6.5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2V8.5z"/><path d="M14 3v5.5h5.5M8.5 13h7M8.5 17h4.5"/>',
  copy: '<rect x="8" y="8" width="12.5" height="12.5" rx="2"/><path d="M16 8V5.5a2 2 0 0 0-2-2H5.5a2 2 0 0 0-2 2V14a2 2 0 0 0 2 2H8"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
  swap: '<path d="M4 8h15l-4-4M20 16H5l4 4"/>',
  box: '<path d="M20.5 8 12 3.5 3.5 8v8l8.5 4.5 8.5-4.5z"/><path d="M3.5 8 12 12.5 20.5 8M12 12.5v8"/>',
  alert: '<path d="M12 3.5 2.5 20h19z"/><path d="M12 10v4.5M12 17.2h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.8h.01"/>',
  trash: '<path d="M4 7h16M9.5 7V4.5h5V7M6 7l1 13.5h10L18 7"/>',
  brain: '<circle cx="12" cy="12" r="2.4"/><circle cx="5" cy="6" r="1.6"/><circle cx="19" cy="7" r="1.6"/><circle cx="6" cy="18" r="1.6"/><circle cx="18" cy="18" r="1.6"/><path d="M10.2 10.4 6.2 7.2M13.8 10.6l3.8-2.6M10.3 13.8l-3 2.9M13.7 13.8l3 2.9"/>',
  archive: '<rect x="3" y="4" width="18" height="4.5" rx="1.2"/><path d="M5 8.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V8.5M10 12.5h4"/>',
  logout: '<path d="M15 3.5h3a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-3M10 16.5l4.5-4.5L10 7.5M14.5 12H3.5"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M2.5 12h2M19.5 12h2M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
  auto: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" stroke="none"/>',
  sound: '<path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>',
  vib: '<rect x="7.5" y="3.5" width="9" height="17" rx="2"/><path d="M4 9v6M20 9v6"/>',
  bolt: '<path d="M13 2.5 4.5 14H11l-1 7.5L18.5 10H12z"/>',
  spark: '<path d="M12 3.5l1.7 4.6 4.6 1.7-4.6 1.7L12 16.1l-1.7-4.6-4.6-1.7 4.6-1.7z"/><path d="M18.5 15l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z"/>',
  book: '<path d="M4 4.5h5.5A2.5 2.5 0 0 1 12 7v13a2 2 0 0 0-2-2H4z"/><path d="M20 4.5h-5.5A2.5 2.5 0 0 0 12 7v13a2 2 0 0 1 2-2h6z"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  flag: '<path d="M5.5 21V4M5.5 4h11l-2.2 4.2 2.2 4.3h-11"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
  layers: '<path d="m12 3.5 8.5 4.5L12 12.5 3.5 8z"/><path d="m3.5 12.5 8.5 4.5 8.5-4.5"/>',
  sort: '<path d="M7 4v16M3.5 16.5 7 20l3.5-3.5M17 20V4M13.5 7.5 17 4l3.5 3.5"/>',
  map: '<path d="M9 4 3 6.5v13.5l6-2.5 6 2.5 6-2.5V4l-6 2.5L9 4ZM9 4v13.5M15 6.5V20"/>',
  pin: '<path d="M12 21s-7-6.1-7-11.5a7 7 0 0 1 14 0C19 14.9 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  money: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v5M18 9.5v5"/>',
  mic: '<path d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-5a3.5 3.5 0 1 0-7 0v5A3.5 3.5 0 0 0 12 15zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
  pen: '<path d="M4 20.5l1-4.2L16.6 4.7a2 2 0 0 1 2.8 0l-.1.1a2 2 0 0 1 0 2.8L7.7 19.4z"/><path d="m14.5 6.8 2.7 2.7M12 20.5h8"/>',
  note: '<path d="M4 5h16v11.5H8.5L4 20.5z"/><path d="M8 9.5h8M8 12.5h5"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M2.5 12S6 5.5 12 5.5c1.6 0 3 .4 4.2 1M21.5 12s-1.2 2.3-3.5 4.1M12 18.5c-6 0-9.5-6.5-9.5-6.5M3.5 3.5l17 17"/>',
  install: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M12 8v6M9 11.5l3 3 3-3"/>',
  list: '<path d="M8.5 6h12M8.5 12h12M8.5 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  tag: '<path d="M3.5 12V4.5a1 1 0 0 1 1-1H12l8.5 8.5-8.5 8.5z"/><circle cx="8" cy="8" r="1.5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.4 9.4a2.7 2.7 0 0 1 5.2.9c0 1.8-2.6 2.2-2.6 4M12 17.3h.01"/>',
  bulb: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z"/>',
  send: '<path d="M21 3 10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5z"/>',
  text: '<path d="M3.5 19 9 5l5.5 14M5.7 14h6.6M16.5 19l2.5-6 2.5 6M17.4 17.2h3.2"/>',
  pause: '<path d="M9 5v14M15 5v14"/>',
  skip: '<path d="M5 5.5v13l9-6.5zM18 5.5v13"/>',
  dots: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.2"/>',
  phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
};
const ic = (n, cls = "") => `<svg class="ic ${cls}" viewBox="0 0 24 24" aria-hidden="true">${P[n] || ""}</svg>`;
const MARKP = "M398.4 51.6L233.8 145.8L211.8 156.8L197.2 158.0L190.0 156.6L178.5 151.8L172.4 147.4L166.4 140.5L159.6 126.5L90.2 168.0L103.2 190.6L118.2 207.4L132.6 218.6L151.6 228.6L166.0 233.8L184.8 237.9L211.6 237.9L240.8 230.6L264.8 218.6L378.6 151.9ZM308.8 69.5L297.9 51.1L281.8 32.5L263.1 18.1L240.0 6.5L215.9 0.6L189.5 0.0L180.0 1.1L155.6 8.2L131.6 20.2L20.0 84.0L0.0 186.8L186.6 80.1L200.9 77.9L208.4 79.0L217.1 82.4L223.9 87.0L232.1 96.1L236.8 104.2L239.1 112.0L307.8 72.1Z";
const MARK = (cls = "") => `<svg class="${cls}" viewBox="0 0 398 238" aria-hidden="true"><path fill="currentColor" d="${MARKP}"/></svg>`;

/* ---------- formato ---------- */
const LOWW = new Set(["de", "del", "la", "las", "los", "y", "e", "da", "van", "von", "el"]);
// nombre corto para la cabecera: primer nombre y primer apellido (el nombre completo se ve en la tarjeta de abajo)
const hname = (n) => {
  const base = tcase(String(n || "").split(":")[0].trim()), w = base.split(" ").filter(Boolean), keep = w.filter((x) => !LOWW.has(x.toLowerCase()));
  if (keep.length >= 4) return keep[0] + " " + keep[keep.length - 2];
  if (keep.length === 3 && w.length > 3) return keep[0] + " " + keep[1];
  return base;
};
const tcase = (s) => (!s || s === C.SIN ? s || "" : s.toLowerCase().split(" ").map((w, i) => (i > 0 && LOWW.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(" "));
const ACR = new Set(["CPU", "LCD", "LED", "HP", "USB", "PC", "TV", "DVD", "UPS", "CD", "VGA", "HDMI", "PVC", "MDF", "AC", "A/C", "IBM", "LG", "IP", "GB", "TB", "MB", "RAM", "SSD", "HD", "DC", "CCTV", "DVR", "NVR", "RCA", "ABS", "AM", "FM", "UV", "LAN", "PBX", "MIG", "TIG", "CNC", "PLC", "OBD", "SRS", "ABC", "CO2"]);
function scase(s) {
  if (!s) return ""; if (s !== s.toUpperCase()) return s;
  // 1) minúsculas salvo siglas y medidas · 2) acentos y números romanos con el contexto de toda la frase
  const lc = s.split(/(\s+)/).map((x) => {
    if (!x.trim()) return x;
    const bare = x.replace(/[.,;:()"]/g, "");
    return ACR.has(bare) || (/\d/.test(x) && /[A-Z]/.test(x) && x.length <= 10) ? x : x.toLowerCase();
  }).join("");
  const out = C.accent(lc);
  return out.charAt(0).toUpperCase() + out.slice(1);
}
const HUES = [160, 196, 142, 28, 212, 340, 48, 266, 12, 178, 98, 300];
const hue = (s) => { let h = 7; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return HUES[h % HUES.length]; };
function initials(n) {
  if (!n || n === C.SIN) return "—";
  const w = n.split(" ").filter((x) => x && !LOWW.has(x.toLowerCase())); return ((w[0]?.[0] || "") + (w[1]?.[0] || "")).toUpperCase();
}
const av = (n, cls = "") => `<span class="av ${cls}" style="--h:${hue(n)}">${esc(initials(n))}</span>`;
const first = (u) => String(u || "").split(" ")[0] || "";
const two = (n) => String(n).padStart(2, "0");
const ftime = (t) => { const d = new Date(t); return two(d.getHours()) + ":" + two(d.getMinutes()); };
const fdate = (t) => new Date(t).toLocaleDateString("es-MX", { day: "2-digit", month: "2-digit", year: "numeric" });
const fdt = (t) => (t ? fdate(t) + " " + ftime(t) : "");
const fshort = (t) => { if (!t) return ""; const d = new Date(t); return two(d.getDate()) + "/" + two(d.getMonth() + 1) + " " + ftime(t); };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const dayKey = (t) => { const d = new Date(t); return d.getFullYear() + "-" + d.getMonth() + "-" + d.getDate(); };
function fday(t) {
  const n = C.now(); if (dayKey(t) === dayKey(n)) return "Hoy"; if (dayKey(t) === dayKey(n - 864e5)) return "Ayer";
  return cap(new Date(t).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" }));
}
const longDate = () => cap(new Date().toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" }));
const greeting = () => { const h = new Date().getHours(); return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches"; };
const money = (n) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });
const TONEN = { escaner: "Escáner real", esc_grave: "Escáner grave", esc_agudo: "Escáner agudo", esc_suave: "Escáner suave", esc_industrial: "Escáner industrial", esc_rapido: "Escáner rápido", cristal: "Cristal", marimba: "Marimba", aviso: "Campanilla de aviso", digital: "Digital minimalista", sonar: "Sonar", campana: "Campana elegante", lector: "Lector de almacén", sistema: "Aviso de celular", caja: "Punto de venta", terminal: "Terminal (versión anterior)" };
const TONED = { escaner: "Pitido de lector · zumbido de error · doble pitido", esc_grave: "Pitido grave · zumbido largo · un pitido largo", esc_agudo: "Pitido agudo · tres zumbidos cortos · doble pitido", esc_suave: "Pitido redondo · zumbido suave · doble pitido", esc_industrial: "Pitido áspero · zumbido que tiembla · pitido que sube", esc_rapido: "Pitido corto · dos zumbidos · tres pitidos veloces", cristal: "«Ting» de copa · golpe sordo · dos copas que suben", marimba: "Nota de madera · dos notas graves · tres notas que suben", aviso: "Una campanilla · «ding-dong» que baja · «ding-dong» que sube", digital: "Clic nítido · zumbido corto · clic y tono limpio", sonar: "«Ping» con eco · ping grave · doble ping brillante", campana: "Campana clara · dos golpes de madera · acorde de campanas", lector: "Pitido agudo · zumbido grave · doble pitido", sistema: "«Tic» que sube · dos notas que bajan · dos notas que suben", caja: "«Bip» seco · tres bips graves · tono largo de aceptado", terminal: "Pitido de 2.7 kHz · dos tonos graves · dos tonos que suben" };
const CONDN = { B: "Bueno", R: "Regular", M: "Malo" };
const isNA = (x) => !x || /^(s\/?[mn]|sin (modelo|marca|serie)|n\/?a|-+|no aplica)$/i.test(x);
const mbOf = (tok) => cell(C.row(tok), K.MB) || tok.slice(1);
const descOf = (tok) => scase(cell(C.row(tok), K.DS));
const metaOf = (tok) => { const r = C.row(tok); return [cell(r, K.MA), cell(r, K.MO), cell(r, K.SE) ? "Serie " + cell(r, K.SE) : ""].filter((x) => !isNA(x) && x !== "Serie S/N").join(" · "); };
const areaOf = (tok) => cell(C.row(tok), K.AR);

/* ---------- capas (botón atrás de Android) ----------
   v11: la X cierra AL INSTANTE (no espera al navegador) y luego se consume en silencio la entrada del historial.
   Así nunca se queda trabada aunque el teléfono tarde en avisar, se toque dos veces o el historial esté desfasado. */
const L = []; let eat = [];
function pushLayer(id, close) {
  const had = L.find((x) => x.id === id && id !== "view"); if (had) { had.close = close; return; } // doble toque: no se apila dos veces
  L.push({ id, close }); try { history.pushState({ l: L.length }, ""); } catch (e) {}
}
// la capa se cerró por su cuenta (no con la X ni Atrás): se quita de la lista para que Atrás no se gaste en nada
function dropLayer(id) { for (let k = L.length - 1; k >= 0; k--) if (L[k].id === id) { L.splice(k, 1); eatHistory(); return; } }
function runClose(l) { try { l.close(); } catch (e) { console.error(e); } }
function eatHistory() { eat.push(Date.now()); try { history.back(); } catch (e) { eat.pop(); } }
function closeLayer(id) {
  let i = -1; for (let k = L.length - 1; k >= 0; k--) if (L[k].id === id) { i = k; break; }
  if (i < 0) return false;
  const [l] = L.splice(i, 1); eatHistory(); runClose(l); return true;
}
function closeThen(id, fn) { closeLayer(id); setTimeout(fn, 30); }
window.addEventListener("popstate", () => {
  const now = Date.now(); eat = eat.filter((t) => now - t < 3000);
  if (eat.length) { eat.shift(); return; } // era la entrada de una X que ya cerró su capa
  const l = L.pop(); if (l) runClose(l);
});

/* ---------- avisos ---------- */
// lo que debe verse encima de la hoja inferior (que está en la capa superior del navegador) usa "popover"
const HASPOP = typeof HTMLElement !== "undefined" && "popover" in HTMLElement.prototype;
function topLayer(el) { if (HASPOP) el.popover = "manual"; document.body.appendChild(el); if (HASPOP) { try { el.showPopover(); } catch (e) {} } }
let snT = 0;
function snack(msg, opt = {}) {
  document.querySelectorAll(".snack").forEach((x) => x.remove());
  const s = document.createElement("div"); s.className = "snack" + (opt.bad ? " bad" : "") + (!$("scan").hidden ? " top" : (!$("tabs").classList.contains("away") || !$("ctx").hidden) ? "" : " low");
  s.setAttribute("role", "status");
  s.innerHTML = (opt.icon ? ic(opt.icon) : "") + `<span class="t">${esc(msg)}</span>` + (opt.action ? `<button type="button">${esc(opt.action)}</button>` : "");
  if (opt.action) s.querySelector("button").onclick = () => { hide(); opt.onAction && opt.onAction(); };
  topLayer(s);
  const hide = () => { if (!s.isConnected) return; s.classList.add("out"); setTimeout(() => s.remove(), 260); };
  clearTimeout(snT); snT = setTimeout(hide, opt.ms || (opt.action ? 5000 : 2800));
}

/* ---------- hoja inferior ---------- */
const sheet = {
  build: null, onclose: null, closeT: 0,
  open(build, opt = {}) {
    const d = $("sheet"), box = $("shin");
    const closing = d.classList.contains("closing"); if (closing) { clearTimeout(this.closeT); d.classList.remove("closing"); }
    const swap = d.open && !closing;
    if (swap && this.onclose) { const f = this.onclose; this.onclose = null; try { f(); } catch (e) {} }
    this.build = build; this.onclose = opt.onclose || null;
    box.replaceChildren(); box.scrollTop = 0;
    try { build(box); } catch (e) { console.error(e); box.innerHTML = `<p class="err">No se pudo mostrar: ${esc(e.message)}</p>`; }
    if (swap) { box.classList.remove("swap"); void box.offsetWidth; box.classList.add("swap"); }
    else { if (!d.open) d.showModal(); pushLayer("sheet", () => this._close()); }
  },
  redraw() { if (!$("sheet").open || !this.build) return; const box = $("shin"), y = box.scrollTop; box.replaceChildren(); this.build(box); box.scrollTop = y; },
  close() { closeLayer("sheet"); },
  _close() {
    dropLayer("sheet");
    const d = $("sheet"); if (!d.open) return;
    const f = this.onclose; this.onclose = null; try { f && f(); } catch (e) {}
    d.classList.add("closing");
    this.closeT = setTimeout(() => { d.classList.remove("closing"); d.style.transform = ""; if (d.open) d.close(); this.build = null; refresh(); }, FX.motion ? 270 : 0);
  },
};
$("sheet").addEventListener("cancel", (e) => { e.preventDefault(); sheet.close(); });
$("sheet").addEventListener("click", (e) => { if (e.target === $("sheet")) sheet.close(); });
(() => { // arrastrar hacia abajo para cerrar
  const d = $("sheet"); let st = null;
  d.querySelector(".grab").addEventListener("pointerdown", (e) => { st = { y: e.clientY, t: performance.now(), dy: 0 }; e.target.setPointerCapture(e.pointerId); d.style.transition = "none"; });
  d.querySelector(".grab").addEventListener("pointermove", (e) => { if (!st) return; st.dy = Math.max(0, e.clientY - st.y); d.style.transform = `translateY(${st.dy}px)`; });
  const up = () => { if (!st) return; const v = st.dy / (performance.now() - st.t); d.style.transition = "transform .3s cubic-bezier(.16,1,.3,1)"; if (st.dy > 110 || v > 0.6) { sheet.close(); } else d.style.transform = ""; setTimeout(() => (d.style.transition = ""), 320); st = null; };
  d.querySelector(".grab").addEventListener("pointerup", up); d.querySelector(".grab").addEventListener("pointercancel", up);
})();

/* ---------- estado de la interfaz ---------- */
const U = { rq: "", rf: "all", mq: "", mf: "pend", view: "home", cur: "", hq: "", hf: "all", pq: "", pf: "all", gq: "", collapsed: new Set(), cel: new Set(), scroll: {}, last: rj("cnlp_last", "") };
const stack = [];
let V = null, booted = false;
const VIEWS = {};

function mountView(dir) {
  const v = VIEWS[U.view]; V = v;
  const pg = document.createElement("div"); pg.className = "pg" + (dir && FX.motion ? " in-" + dir : "");
  $("view").replaceChildren(pg);
  header(true); bars();
  try { v.mount(pg); } catch (e) { console.error(e); pg.innerHTML = `<div class="empty">${ic("alert")}<b>No se pudo mostrar esta pantalla</b><span>${esc(e.message)}</span></div>`; }
  FX.fill(pg); FX.countAll(pg);
}
function header(anim) {
  const h = V?.head ? V.head() : { t: "Inventario" };
  $("hb").hidden = !h.back; $("hlogo").hidden = !!h.back;
  const t = $("htit"); t.querySelector("b").textContent = h.t || ""; t.querySelector("small").textContent = h.s || "";
  $("hhelp").hidden = !S.inv || U.view === "help";
  if (anim && FX.motion) { t.classList.remove("anim"); void t.offsetWidth; t.classList.add("anim"); }
}
function bars() {
  const root = !!V?.root;
  $("tabs").classList.toggle("away", !root || !S.inv);
  if (root) moveInd();
  const ctx = $("ctx");
  if (!root && V?.ctx && S.inv) {
    ctx.innerHTML = V.ctx().map((b) => `<button type="button" class="cbtn${b.main ? " main" : ""}" data-act="${b.act}">${ic(b.icon)}<span>${esc(b.label)}</span></button>`).join("");
    ctx.hidden = false;
  } else ctx.hidden = true;
}
function moveInd() {
  const t = document.querySelector(`.tab[data-tab="${U.view}"]`), ind = $("tind");
  document.querySelectorAll(".tab").forEach((x) => { x.classList.toggle("on", x === t); x.setAttribute("aria-current", x === t ? "page" : "false"); });
  if (!t) { ind.style.opacity = "0"; return; }
  ind.style.opacity = "1"; ind.style.width = t.offsetWidth + "px"; ind.style.transform = `translateX(${t.offsetLeft}px)`;
}
function go(view, cur) {
  stack.push({ view: U.view, cur: U.cur, top: $("view").scrollTop });
  U.view = view; if (cur !== undefined) U.cur = cur;
  if (view === "per") { U.pq = ""; U.pf = "all"; U.last = U.cur; wj("cnlp_last", U.cur); wj("cnlp_opened", 1); }
  pushLayer("view", () => { const p = stack.pop(); if (!p) return; U.view = p.view; U.cur = p.cur; mountView("b"); $("view").scrollTop = p.top; });
  mountView("f"); $("view").scrollTop = 0;
}
function tab(t) {
  FX.hit("tap");
  if (U.view === t) { $("view").scrollTo({ top: 0, behavior: FX.motion ? "smooth" : "auto" }); return; }
  U.scroll[U.view] = $("view").scrollTop; U.view = t; mountView("t"); $("view").scrollTop = U.scroll[t] || 0;
}
function refresh() {
  netPill(); offlineBar();
  if (!S.inv) { showBoot(); return; }
  if (!booted) { booted = true; mountView("t"); maybeOnboard(); return; }
  try { V?.update && V.update(); } catch (e) { console.error(e); }
  if (V && !V.root) header(false);
  if (!$("scan").hidden) scanProg();
  if (G.on) gdraw(false);
}
function showBoot() {
  booted = false; $("tabs").classList.add("away"); $("ctx").hidden = true; $("hb").hidden = true; $("hlogo").hidden = false;
  const t = $("htit"); t.querySelector("b").textContent = "Inventario"; t.querySelector("small").textContent = ""; $("hhelp").hidden = true;
  const msg = S.err || (navigator.onLine ? "Descargando el inventario…" : "Sin internet y todavía no hay datos en este teléfono. Conéctate una vez para descargar el inventario.");
  $("view").innerHTML = `<div class="pg"><div class="boot">${MARK("m")}<b>${esc(msg)}</b>${S.err ? `<button class="btn pri" data-act="retryboot">${ic("sync")}Intentar de nuevo</button>` : ""}</div>${S.err ? "" : '<div class="skel"></div><div class="skel"></div><div class="skel"></div>'}</div>`;
}

/* ---------- estado de envío ---------- */
let lastPill = "";
function netPill() {
  const p = $("net"), n = S.ops.length, bad = S.ops.filter((o) => o.hold || o.err).length;
  let cls, txt;
  if (S.syncing) { cls = "busy"; txt = "Enviando…"; }
  else if (!navigator.onLine) { cls = "off"; txt = n ? n + " por enviar" : "Sin internet"; }
  else if (S.authLost) { cls = "bad"; txt = "Entrar de nuevo"; }
  else if (bad) { cls = "bad"; txt = "Revisar " + bad; }
  else if (n) { cls = "off"; txt = n + " por enviar"; }
  else { cls = "ok"; txt = "Todo enviado"; }
  const k = cls + txt; if (k === lastPill) return; const was = lastPill; lastPill = k;
  p.className = "pill " + cls; p.innerHTML = `<i class="dot"></i><span class="pl">${esc(txt)}</span>${cls === "ok" ? '<span class="ps" aria-hidden="true">Al día</span>' : ""}`; p.setAttribute("aria-label", txt);
  if (was && FX.motion) { p.classList.remove("bump"); void p.offsetWidth; p.classList.add("bump"); }
}
function offlineBar() {
  const o = $("offline"), show = !navigator.onLine && !!S.inv;
  if (show && o.hidden) { o.innerHTML = ic("cloudoff") + "<span>Sin internet. Todo lo que hagas se guarda en el teléfono y se envía solo después.</span>"; o.hidden = false; }
  else if (!show) o.hidden = true;
}

/* ---------- piezas visuales ---------- */
const ring = (p, cls = "", inner) => `<span class="ring ${cls}${p ? "" : " zero"}"><svg viewBox="0 0 36 36"><circle class="bg" cx="18" cy="18" r="15.5"/><circle class="fg" cx="18" cy="18" r="15.5" pathLength="100" data-p="${p}"/></svg><span class="tx">${inner ?? p}</span></span>`;
function setRing(el, p, inner) { if (!el) return; el.classList.toggle("zero", !p); const fg = el.querySelector(".fg"); if (fg.hasAttribute("data-p")) fg.dataset.p = p; else fg.style.strokeDashoffset = String(100 - p); el.querySelector(".tx").innerHTML = inner ?? p; }
function qrDeco() {
  let s = 13, r = ""; const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  const fin = (x, y) => `<rect x="${x}" y="${y}" width="7" height="7" fill="none" stroke="currentColor" stroke-width="1"/><rect x="${x + 2}" y="${y + 2}" width="3" height="3"/>`;
  for (let y = 0; y < 21; y++) for (let x = 0; x < 21; x++) { if ((x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12)) continue; if (rnd() > 0.52) r += `<rect x="${x}" y="${y}" width="1" height="1"/>`; }
  return `<svg class="qr" viewBox="-.5 -.5 22 22" fill="currentColor" aria-hidden="true">${fin(0, 0)}${fin(14, 0)}${fin(0, 14)}${r}</svg>`;
}
function keyed(box, keys, make, fill) {
  const have = new Map(); for (const n of box.children) if (n.dataset.key != null && !n.dataset.leaving) have.set(n.dataset.key, n);
  const want = new Set(keys); const out = [...have.keys()].filter((k) => !want.has(k));
  const bulk = out.length > 16 || !box.isConnected;
  for (const k of out) leave(have.get(k), bulk);
  const miss = keys.filter((k) => !have.has(k));
  const news = [];
  if (miss.length) { const t = document.createElement("template"); t.innerHTML = miss.map(make).join(""); const ns = [...t.content.children]; ns.forEach((n, i) => { have.set(miss[i], n); n._new = true; news.push(n); }); }
  let ref = box.firstElementChild;
  for (const k of keys) {
    const n = have.get(k);
    while (ref && ref.dataset.leaving) ref = ref.nextElementSibling;
    if (n !== ref) box.insertBefore(n, ref); else ref = ref.nextElementSibling;
    const isNew = !!n._new; n._new = false; fill(n, k, isNew);
  }
  return news;
}
function leave(n, now) {
  if (now || !FX.motion) { n.remove(); return; }
  n.dataset.leaving = "1"; n.style.height = n.offsetHeight + "px";
  requestAnimationFrame(() => { n.classList.add("leaving"); n.style.height = "0px"; n.style.marginBottom = "-8px"; });
  setTimeout(() => n.remove(), 460);
}
function stagger(box, max = 14) { if (!FX.motion) return; let i = 0; for (const n of box.children) { if (i >= max) break; n.classList.add("enter"); n.style.animationDelay = i * 28 + "ms"; i++; } }

/* =================== INICIO =================== */
function groupState(g) { return g.fin ? "fin" : g.rev === 0 ? "new" : g.rev >= g.total ? "done" : "prog"; }
VIEWS.home = {
  root: true,
  head: () => ({ t: "Inventario", s: S.inv?.at ? "Datos al " + fshort(S.inv.at) : "CONALEP Chetumal" }),
  mount(pg) {
    pg.innerHTML = `
      <div class="greet"><h1>${esc(greeting())}, ${esc(first(S.user))}</h1><p>${esc(longDate())}</p></div>
      <div id="hCont"></div><div id="hStart"></div>
      <section class="hero" aria-label="Avance del inventario">${qrDeco()}
        <div class="hero-l">Avance del inventario</div>
        <div class="hero-k"><b class="disp" id="hRev">0</b><span>de <span id="hTot"></span> revisados</span></div>
        <div class="seg"><i class="si" id="hSi"></i><i class="no" id="hNo"></i></div>
        <div class="legend"><span><i style="background:#9BE3C8"></i>Presentes <b id="hSiN"></b></span><span><i style="background:#FF9C8F"></i>No están <b id="hNoN"></b></span><span><i style="background:rgba(255,255,255,.35)"></i>Pendientes <b id="hPeN"></b></span></div>
        <div class="hero-f"><span>Resguardantes finalizados</span><b id="hFin"></b></div>
      </section>
      <div class="qa"><button type="button" class="qa-b wide" data-act="rooms">${ic("pin")}<span><b>Revisar por salón</b><small>Estás en un lugar: ve todos sus bienes, de quien sean, y márcalos</small></span></button><button type="button" class="qa-b" data-act="scanlook">${ic("scan")}<span><b>Escanear un bien</b><small>Ver de quién es</small></span></button><button type="button" class="qa-b" data-act="bajas">${ic("archive")}<span><b>Bajas</b><small>Listas con fecha</small></span></button><button type="button" class="qa-b" data-act="fotos">${ic("camera")}<span><b>Fotos</b><small>Por fecha y tipo</small></span></button><button type="button" class="qa-b cbq" data-act="cerebro">${ic("brain")}<span><b>Cerebro</b><small>Todo conectado</small></span></button><button type="button" class="qa-b mpq" data-act="mapa">${ic("map")}<span><b>Mapa 3D</b><small>La escuela y su gente</small></span></button><button type="button" class="qa-b" data-act="fechas">${ic("clock")}<span><b>Fechas</b><small>Qué se hizo y cuándo</small></span></button><button type="button" class="qa-b" data-act="vachat">${ic("spark")}<span><b>Lumen</b><small>Habla o escríbele</small></span></button><button type="button" class="qa-b" data-act="help">${ic("help")}<span><b>Ayuda y guía</b><small>Cómo funciona todo</small></span></button></div>
      <div id="hInst"></div>
      <div class="sec"><h2>Elige a quién vas a revisar</h2><span class="tiny" id="hCount"></span></div>
      <p class="tiny sub">Resguardante = la persona responsable de esos bienes. Toca a una para ver y revisar los suyos.</p>
      <div class="srch">${ic("search")}<input id="hq" type="search" placeholder="Buscar resguardante" autocomplete="off" enterkeyhint="search" aria-label="Buscar resguardante"><button class="clr" type="button" data-act="hclr" aria-label="Borrar" hidden>${ic("x")}</button></div>
      <div class="chips" id="hChips"></div>
      <div class="plist" id="hList"></div>`;
    const q = $("hq"); q.value = U.hq;
    q.oninput = () => { U.hq = q.value; this.update(); };
    this.mounted = true; this.update(true);
  },
  update(firstTime) {
    const gs = C.groups(); const t = { total: 0, si: 0, no: 0, fin: 0 };
    for (const g of gs) { t.total += g.total; t.si += g.si; t.no += g.no; if (g.fin) t.fin++; }
    const rev = t.si + t.no;
    FX.count($("hRev"), rev); $("hTot").textContent = fmtN(t.total);
    const w = (a) => (t.total ? (a / t.total) * 100 : 0).toFixed(2);
    const si = $("hSi"), no = $("hNo");
    if (firstTime) { si.dataset.w = w(t.si); no.dataset.w = w(t.no); } else { si.style.width = w(t.si) + "%"; no.style.width = w(t.no) + "%"; }
    $("hSiN").textContent = fmtN(t.si); $("hNoN").textContent = fmtN(t.no); $("hPeN").textContent = fmtN(t.total - rev);
    $("hFin").textContent = t.fin + " de " + gs.length;
    // continuar donde se quedó
    const lg = U.last && gs.find((g) => g.name === U.last);
    $("hCont").innerHTML = lg && groupState(lg) !== "fin" ? `<button class="cont" type="button" data-act="per" data-key="${esc(lg.name)}">${av(lg.name)}<span class="t"><small>Continuar donde te quedaste</small><b>${esc(tcase(lg.name))}</b><small>${lg.rev} de ${lg.total} revisados</small></span><span class="go">${ic("arrow")}</span></button>` : "";
    $("hInst").innerHTML = installHTML();
    startCard();
    // filtros
    const cnt = { all: gs.length, prog: 0, new: 0, done: 0 };
    for (const g of gs) { const s = groupState(g); if (s === "prog") cnt.prog++; else if (s === "new") cnt.new++; else cnt.done++; }
    const SORTS = { az: "A–Z", low: "Menos avance", high: "Más avance", big: "Más artículos" };
    $("hChips").innerHTML = [["all", "Todos"], ["prog", "En curso"], ["new", "Sin empezar"], ["done", "Completos"]].map(([k, l]) => `<button type="button" class="chip${U.hf === k ? " on" : ""}" data-act="hf" data-f="${k}">${l}<em>${fmtN(cnt[k])}</em></button>`).join("") + `<button type="button" class="chip" data-act="hsort">${ic("sort")}${SORTS[SET.sort] || "A–Z"}</button>`;
    // lista
    const q = C.norm(U.hq.trim());
    document.querySelector('[data-act="hclr"]').hidden = !U.hq;
    let list = gs.filter((g) => (!q || C.norm(g.name).includes(q)) && (U.hf === "all" || (U.hf === "done" ? ["fin", "done"].includes(groupState(g)) : groupState(g) === U.hf)));
    const P2 = (g) => g.rev / (g.total || 1);
    if (SET.sort === "low") list.sort((a, b) => P2(a) - P2(b)); else if (SET.sort === "high") list.sort((a, b) => P2(b) - P2(a)); else if (SET.sort === "big") list.sort((a, b) => b.total - a.total);
    $("hCount").textContent = list.length === gs.length ? gs.length + " personas" : list.length + " de " + gs.length;
    const box = $("hList"); const map = new Map(list.map((g) => [g.name, g]));
    keyed(box, list.map((g) => g.name), pcHTML, (el, k, isNew) => pcFill(el, map.get(k), isNew));
    if (firstTime) stagger(box);
    let em = box.parentElement.querySelector(".empty.hl");
    if (!list.length) { if (!em) { box.insertAdjacentHTML("afterend", `<div class="empty hl">${ic("user")}<b>Nadie coincide</b><span>Prueba con otro nombre o quita el filtro.</span></div>`); } } else if (em) em.remove();
  },
};
const pcHTML = (name) => `<button type="button" class="pc" data-act="per" data-key="${esc(name)}">${av(name)}<span class="t"><span class="nm">${esc(tcase(name))}</span><span class="mt"></span><span class="bar"><i class="si"></i><i class="no"></i></span><span class="bd"></span></span>${ring(0)}</button>`;
function pcFill(el, g, isNew) {
  const st = groupState(g), p = pct(g.rev, g.total);
  const sig = [g.si, g.no, g.total, st].join("|"); if (el.dataset.sig === sig) return; el.dataset.sig = sig;
  el.classList.toggle("fin", st === "fin");
  el.querySelector(".mt").textContent = fmtN(g.rev) + " de " + fmtN(g.total) + " revisados" + (g.no ? " · " + g.no + (g.no === 1 ? " no está" : " no están") : "");
  const [a, b] = el.querySelectorAll(".bar i"); const ws = (g.si / g.total) * 100, wn = (g.no / g.total) * 100;
  if (isNew) { a.dataset.w = ws.toFixed(2); b.dataset.w = wn.toFixed(2); FX.fill(el); } else { a.style.width = ws + "%"; b.style.width = wn + "%"; }
  el.querySelector(".bd").innerHTML = st === "fin" ? `<span class="badge b-fin">${ic("check")}Finalizado ${esc(fdate(g.fin.t || g.fin.at))}</span>` : st === "done" ? `<span class="badge b-ready">${ic("flag")}Listo para finalizar</span>` : "";
  const r = el.querySelector(".ring"); r.classList.toggle("done", p === 100);
  if (isNew) { r.classList.toggle("zero", !p); r.querySelector(".fg").dataset.p = p; r.querySelector(".tx").textContent = p; FX.fill(el); } else setRing(r, p, st === "fin" ? ic("check") : p);
  if (isNew && st === "fin") r.querySelector(".tx").innerHTML = ic("check");
}
let deferredInstall = null;
window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferredInstall = e; if (V === VIEWS.home && $("hInst")) $("hInst").innerHTML = installHTML(); });
const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone;
function installHTML() {
  if (standalone() || rj("cnlp_hint", 0) === 1) return "";
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  return `<div class="card inst">${ic("install", "big")}<div style="flex:1;min-width:0"><b>Instala la app en tu teléfono</b><div class="tiny" style="margin:3px 0 10px">${ios ? "En Safari toca Compartir y luego «Agregar a pantalla de inicio»." : deferredInstall ? "Queda en tu pantalla de inicio y abre sin internet." : "Abre el menú del navegador (⋮) y toca «Instalar app»."}</div><div class="row">${deferredInstall ? `<button class="btn pri sm" data-act="install">Instalar</button>` : ""}<button class="btn sm" data-act="hidehint">Ahora no</button></div></div></div>`;
}

/* =================== RESGUARDANTE =================== */
VIEWS.per = {
  root: false,
  head() { const sm = this.sm && this.sm.name === U.cur ? this.sm : C.summaryOf(U.cur); return { t: hname(U.cur), s: sm.fin ? "Finalizado" : sm.pend.length ? fmtN(sm.pend.length) + " por revisar" : "Todo revisado", back: true }; },
  ctx: () => [{ act: "key", icon: "kbd", label: "Teclear" }, { act: "scaninv", icon: "scan", label: "Escanear", main: true }, { act: "sum", icon: "flag", label: "Terminar" }],
  mount(pg) {
    const name = U.cur; this.sm = C.summaryOf(name); this.lastPend = null;
    pg.innerHTML = `
      <div class="phero">${av(name, "lg")}<div class="t"><h1 class="${name.length > 30 ? "xl" : name.length > 22 ? "l" : ""}">${esc(tcase(name))}</h1><p id="pSub"></p></div><span id="pRing"></span></div>
      <div id="pCta"></div>
      <div id="pTip">${tipHTML("per1", "bulb", "Toca <b>✓ Está</b> o <b>✗ No está</b> en cada bien. También puedes <b>deslizar</b> la fila: a la derecha = está, a la izquierda = no está. Toca el bien para ver su ficha.")}</div>
      <div class="st4" id="pStats"></div>
      <div class="segc" id="pSeg"></div>
      <div class="tools"><div class="srch">${ic("search")}<input id="pq" type="search" placeholder="Buscar un bien" autocomplete="off" enterkeyhint="search" aria-label="Buscar en este resguardo"><button class="clr" type="button" data-act="pclr" aria-label="Borrar" hidden>${ic("x")}</button></div><button type="button" class="ibtn${SET.group ? " on" : ""}" data-act="group" aria-label="Agrupar por área" title="Agrupar por área">${ic("layers")}</button><button type="button" class="ibtn" data-act="permenu" aria-label="Más acciones" title="Más acciones">${ic("dots")}</button></div>
      <div class="ilist" id="pList"></div><div id="pEmpty"></div>`;
    const q = $("pq"); q.value = U.pq;
    q.oninput = () => { U.pq = q.value; this.update(); };
    swipeable($("pList"));
    this.update(true);
  },
  update(firstTime) {
    const name = U.cur, sm = (this.sm = C.summaryOf(name)), tot = sm.own.length, rev = sm.si.length + sm.no.length, p = pct(rev, tot);
    $("pSub").textContent = fmtN(rev) + " de " + fmtN(tot) + " revisados" + (sm.fin ? " · finalizado " + fdate(sm.fin.t || sm.fin.at) : etaTxt(name, sm.pend.length));
    if (firstTime) $("pRing").innerHTML = ring(p, "big", `${p}<small>%</small>`); else setRing($("pRing").firstElementChild, p, `${p}<small>%</small>`);
    const stats = [["si", sm.si.length, "Presentes"], ["no", sm.no.length, "No están"], ["pend", sm.pend.length, "Pendientes"], ["mv", sm.gone.length, "Trasladados"]];
    if (firstTime) $("pStats").innerHTML = stats.map(([k, n, l]) => `<button type="button" class="st ${k}" data-act="pf" data-f="${k}"><b data-v="0" data-count="${n}">0</b><span>${l}</span></button>`).join("");
    else stats.forEach(([k, n]) => FX.count($("pStats").querySelector(`.st.${k} b`), n));
    $("pStats").querySelectorAll(".st").forEach((b) => b.classList.toggle("on", b.dataset.f === U.pf));
    const segs = [["all", "Todos", tot + sm.gone.length], ["pend", "Pendientes", sm.pend.length], ["si", "Presentes", sm.si.length], ["no", "No están", sm.no.length]];
    if (sm.gone.length || U.pf === "mv") segs.push(["mv", "Trasladados", sm.gone.length]);
    const seg = $("pSeg");
    if (seg.dataset.n !== String(segs.length)) { seg.dataset.n = segs.length; seg.innerHTML = `<i class="ind"></i>` + segs.map(([k, l]) => `<button type="button" data-act="pf" data-f="${k}">${l}<em></em></button>`).join(""); }
    segs.forEach(([k, , n]) => { const b = seg.querySelector(`[data-f="${k}"]`); b.querySelector("em").textContent = fmtN(n); b.classList.toggle("on", k === U.pf); });
    segInd(seg);
    document.querySelector('[data-act="pclr"]').hidden = !U.pq;
    // lista
    const q = C.norm(U.pq.trim()).split(" ").filter(Boolean);
    const set = { all: sm.own.concat(sm.gone), pend: sm.pend, si: sm.si, no: sm.no, mv: sm.gone }[U.pf] || sm.own;
    const match = (t) => { if (!q.length) return true; const r = C.row(t); const s = C.norm([cell(r, K.MB), cell(r, K.DS), cell(r, K.SE), cell(r, K.MA), cell(r, K.MO), cell(r, K.AR)].join(" ")); return q.every((w) => s.includes(w)); };
    let toks = set.filter(match), keys = toks;
    const box = $("pList");
    if (box.dataset.g !== String(!!SET.group)) { box.replaceChildren(); box.dataset.g = String(!!SET.group); }
    if (SET.group) {
      const by = new Map(); for (const t of toks) { const a = areaOf(t) || "Sin área"; if (!by.has(a)) by.set(a, []); by.get(a).push(t); }
      const areas = [...by.keys()].sort((a, b) => a.localeCompare(b, "es"));
      this.areas = by; keys = [];
      const as = (this.astats = new Map());
      for (const t of sm.own) { const a = areaOf(t) || "Sin área"; let x = as.get(a); if (!x) as.set(a, (x = { si: 0, no: 0, n: 0 })); x.n++; const m = C.getMark(name, t); if (m?.e === "si") x.si++; else if (m?.e === "no") x.no++; }
      for (const a of areas) { keys.push("\u0001" + a); if (!U.collapsed.has(a)) keys.push(...by.get(a)); }
    }
    const news = keyed(box, keys, (k) => (k[0] === "\u0001" ? aheadHTML(k.slice(1)) : itHTML(k)), (el, k, isNew) => (k[0] === "\u0001" ? aheadFill(el, k.slice(1), name) : itFill(el, k, name, isNew)));
    if (firstTime) stagger(box, 10); else if (news.length && news.length < 8 && FX.motion) news.forEach((n) => n.classList.add("enter"));
    const empty = !toks.length;
    $("pEmpty").innerHTML = empty ? (U.pq ? `<div class="empty">${ic("search")}<b>Sin resultados</b><span>Ningún artículo coincide con «${esc(U.pq)}».</span></div>`
      : U.pf === "pend" ? `<div class="empty">${ic("check")}<b>No queda nada por revisar</b><span>Revisa el resumen para finalizar.</span><button class="btn pri" data-act="sum">${ic("flag")}Ver resumen</button></div>`
      : `<div class="empty">${ic("box")}<b>No hay artículos en esta vista</b></div>`) : "";
    // botón principal: revisar uno por uno / ver resumen
    const cta = $("pCta"), csig = sm.pend.length + "|" + tot + "|" + (sm.fin ? 1 : 0);
    if (cta.dataset.sig !== csig) {
      cta.dataset.sig = csig;
      cta.innerHTML = !tot ? "" : sm.pend.length ? `<button type="button" class="gcta" data-act="guided"><span class="gi">${ic("list")}</span><span class="t"><b>Revisar uno por uno</b><small>${sm.pend.length === 1 ? "Queda 1 bien" : "Quedan " + fmtN(sm.pend.length) + " bienes"} · uno a la vez, con botones grandes</small></span>${ic("arrow")}</button>` + `<button type="button" class="gcta voz" data-act="vavoice"><span class="gi">${ic("mic")}</span><span class="t"><b>Revisión por voz</b><small>Te pregunto «¿se encuentra?» y marco según lo que respondas</small></span>${ic("arrow")}</button>`
        : `<button type="button" class="gcta ok" data-act="sum"><span class="gi">${ic("flag")}</span><span class="t"><b>${sm.fin ? "Inventario finalizado" : "Todo revisado"}</b><small>${sm.fin ? "Ver el resumen y compartirlo" : "Ve el resumen y finaliza"}</small></span>${ic("arrow")}</button>`;
    }
    // celebración
    if (this.lastPend != null && this.lastPend > 0 && sm.pend.length === 0 && tot > 0 && $("scan").hidden && !VA.on && !U.cel.has(name)) { U.cel.add(name); celebrate(name, sm); }
    this.lastPend = sm.pend.length;
  },
};
function segInd(seg) {
  const on = seg.querySelector("button.on"), ind = seg.querySelector(".ind"); if (!on || !ind) return;
  requestAnimationFrame(() => { ind.style.width = on.offsetWidth + "px"; ind.style.transform = `translateX(${on.offsetLeft}px)`; });
}
const aheadHTML = (a) => `<button type="button" class="ahead" data-key="\u0001${esc(a)}" data-act="area"><span class="t"><b>${esc(scase(a))}</b><small></small><span class="pbar"><i class="si"></i><i class="no"></i></span></span>${ic("chevd", "ch")}</button>`;
function aheadFill(el, a, name) {
  const toks = VIEWS.per.areas?.get(a) || []; const st = VIEWS.per.astats?.get(a) || { si: 0, no: 0, n: toks.length };
  el.classList.toggle("closed", U.collapsed.has(a));
  el.querySelector("small").textContent = fmtN(st.si + st.no) + " de " + fmtN(st.n) + " revisados" + (toks.length !== st.n ? " · " + fmtN(toks.length) + " en esta vista" : "");
  const [x, y] = el.querySelectorAll(".pbar i"); x.style.width = (st.si / (st.n || 1)) * 100 + "%"; y.style.width = (st.no / (st.n || 1)) * 100 + "%";
}
const itHTML = (tok) => `<div class="it" data-key="${esc(tok)}"><div class="it-bg"><span class="l2">${ic("check")}Presente</span><span class="r2">No está${ic("x")}</span></div><div class="it-c"><button type="button" class="it-i" data-act="item"><span class="it-top"><span class="mb"></span><span class="sp"></span></span><span class="it-d"></span><span class="it-m"></span><span class="it-tags"></span></button><div class="it-a"><button type="button" class="mk si" data-act="si" aria-label="Presente">${ic("check")}<em>Está</em></button><button type="button" class="mk no" data-act="no" aria-label="No está">${ic("x")}<em>No está</em></button></div></div></div>`;
function itFill(el, tok, name, isNew, room) {
  const m = C.getMark(name, tok), own = C.owner(tok), moved = own !== name;
  const st = moved ? "mv" : m?.e || "";
  const inn = S.moves.inn[name]?.[tok];
  const ph = C.photoCount(tok);
  const sig = [st, m?.c || "", m?.n ? 1 : 0, m?.pending ? 1 : 0, own, ph, inn ? 1 : 0].join("|");
  if (el.dataset.sig === sig) return;
  const prev = el.dataset.st; el.dataset.sig = sig; el.dataset.st = st;
  el.className = "it" + (st ? " " + st : "");
  if (isNew) {
    el.querySelector(".mb").textContent = mbOf(tok);
    el.querySelector(".it-d").textContent = descOf(tok);
    const meta = metaOf(tok), ar = SET.group || room ? "" : areaOf(tok);
    el.querySelector(".it-m").textContent = [meta, ar ? scase(ar) : "", room ? tcase(C.owner(tok)) : ""].filter(Boolean).join(" · ");
  }
  el.querySelector(".sp").innerHTML = st === "si" ? `<span class="stamp si">Presente</span>${m.c === "R" ? '<span class="stamp c-r">Regular</span>' : m.c === "M" ? '<span class="stamp c-m">Malo</span>' : ""}` : st === "no" ? `<span class="stamp no">No está</span>` : "";
  const tags = [];
  if (moved) tags.push(`<span class="tg w">${ic("swap")}Trasladado a ${esc(tcase(own))}</span>`);
  else if (inn) tags.push(`<span class="tg g">${ic("swap")}Recibido de ${esc(tcase(inn.from))}</span>`);
  if (m?.pending) tags.push(`<span class="tg w">${ic("cloud")}Por enviar</span>`);
  if (ph) tags.push(`<span class="tg b">${ic("camera")}${ph}</span>`);
  if (m?.n) tags.push(`<span class="tg">${ic("note")}Nota</span>`);
  el.querySelector(".it-tags").innerHTML = tags.join("");
  el.querySelector(".it-tags").hidden = !tags.length;
  const [a, b] = el.querySelectorAll(".mk");
  a.classList.toggle("on", st === "si"); b.classList.toggle("on", st === "no"); a.disabled = b.disabled = moved;
  a.setAttribute("aria-pressed", st === "si"); b.setAttribute("aria-pressed", st === "no");
  if (!isNew && prev !== st && (st === "si" || st === "no") && FX.motion) {
    const s = el.querySelector(".stamp"); s && s.classList.add("thump");
    el.classList.remove("pop"); void el.offsetWidth; el.classList.add("pop");
    if (s) setTimeout(() => { const r = s.getBoundingClientRect(); if (r.width) FX.burst(r.left + r.width / 2, r.top + r.height / 2, st === "si" ? "var(--g)" : "var(--red)"); }, 260);
  }
}
/* deslizar para marcar */
let swiped = 0;
function swipeable(list) {
  let st = null; const TH = 84;
  list.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const it = e.target.closest(".it"); if (!it || !list.contains(it) || e.target.closest(".mk")) return;
    const c = it.querySelector(".it-c"); if (!c || it.classList.contains("mv")) return;
    st = { c, it, x: e.clientX, y: e.clientY, dx: 0, on: false, id: e.pointerId, t: performance.now() };
  });
  list.addEventListener("pointermove", (e) => {
    if (!st || e.pointerId !== st.id) return;
    const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if (!st.on) {
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { st = null; return; }
      if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
      st.on = true; try { st.c.setPointerCapture(e.pointerId); } catch (er) {} st.c.classList.add("drag"); st.it.classList.add("sw");
    }
    st.dx = dx; const w = st.c.offsetWidth * 0.55, ax = Math.abs(dx), d = ax < w ? dx : Math.sign(dx) * (w + (ax - w) * 0.25);
    st.it.classList.toggle("sw-r", dx > 0); st.it.classList.toggle("sw-l", dx < 0);
    st.c.style.transform = `translateX(${d}px)`;
    const armed = ax > TH; if (armed !== !!st.armed) { st.armed = armed; if (armed) FX.buzz(8); st.it.querySelectorAll(".it-bg .ic").forEach((i) => (i.style.transform = armed ? "scale(1.25)" : "")); }
  });
  const end = (e) => {
    if (!st || e.pointerId !== st.id) return; const s = st; st = null; if (!s.on) return;
    swiped = Date.now();
    s.c.classList.remove("drag"); s.c.style.transform = "";
    setTimeout(() => s.it.classList.remove("sw", "sw-r", "sw-l"), 320);
    const fast = Math.abs(s.dx) / (performance.now() - s.t) > 0.7;
    if (Math.abs(s.dx) > TH || (Math.abs(s.dx) > 46 && fast)) doMark(s.it.dataset.key, s.dx > 0 ? "si" : "no", "set", mnOf(s.it.dataset.key));
  };
  list.addEventListener("pointerup", end); list.addEventListener("pointercancel", end);
}
// marcar desde la lista o la ficha: "toggle" (botones) o "set" (deslizar)
const mnOf = (tok) => (U.view === "room" ? C.owner(tok) : U.cur);
function doMark(tok, e, how, name = mnOf(tok)) {
  const prev = C.getMark(name, tok); const mb = mbOf(tok);
  if (how === "set" && prev?.e === e) { FX.hit("soft"); snack(mb + (e === "si" ? " ya estaba presente" : " ya estaba como no está")); return; }
  const to = how === "set" ? e : prev?.e === e ? null : e;
  C.markTo(name, tok, to);
  FX.hit(to ? "stamp" : "undo");
  snack(to === "si" ? "✓ " + mb + " presente" : to === "no" ? "✗ " + mb + " no está" : "Marca quitada · " + mb, { action: "Deshacer", onAction: () => undoMark(name, tok, prev) });
}
function undoMark(name, tok, prev) { C.logPop(); C.markTo(name, tok, prev?.e || null, prev ? { c: prev.c || "", n: prev.n || "" } : {}, true); FX.hit("undo"); }

/* =================== RESUMEN =================== */
VIEWS.sum = {
  root: false,
  head: () => ({ t: "Resumen", s: hname(U.cur), back: true }),
  mount(pg) { this.open = new Set(["no", "pend"]); this.render(pg, true); },
  update() { const pg = $("view").firstElementChild; if (!pg) return; pg.querySelectorAll("details.acc").forEach((d) => (d.open ? this.open.add(d.dataset.k) : this.open.delete(d.dataset.k))); const y = $("view").scrollTop; this.render(pg, false); $("view").scrollTop = y; },
  render(pg, anim) {
    const name = U.cur, sm = C.summaryOf(name), tot = sm.own.length, rev = sm.si.length + sm.no.length, p = pct(rev, tot);
    const fs = (n) => ((n / (tot || 1)) * 100).toFixed(2);
    const da = (a, off) => `${fs(a)} ${100 - Number(fs(a))}`;
    const siA = fs(sm.si.length), noA = fs(sm.no.length);
    const fin = sm.fin;
    const li = (t, extra) => `<button type="button" class="li" data-act="item" data-key="${esc(t)}"><span class="mb">${esc(mbOf(t))}</span><span class="t"><span>${esc(descOf(t))}</span><small>${esc(extra ?? metaOf(t))}</small></span></button>`;
    const acc = (k, title, toks, icn, f, def) => toks.length ? `<details class="acc" data-k="${k}"${this.open.has(k) || def ? " open" : ""}><summary>${icn}<span>${title}</span><span class="n">${fmtN(toks.length)}</span>${ic("chev", "ch")}</summary><div class="lst">${toks.slice(0, 400).map((t) => li(t, f ? f(t) : undefined)).join("")}${toks.length > 400 ? `<p class="tiny">y ${toks.length - 400} más</p>` : ""}</div></details>` : "";
    const ex = Object.entries(sm.extras);
    pg.innerHTML = `
      <div class="sumtop">
        <div class="donut"><svg viewBox="0 0 36 36"><circle class="bg" cx="18" cy="18" r="15.5" pathLength="100"/><circle class="si" cx="18" cy="18" r="15.5" pathLength="100" ${anim ? `data-da="${siA} ${100 - siA}"` : `style="stroke-dasharray:${siA} ${100 - siA}"`}/><circle class="no" cx="18" cy="18" r="15.5" pathLength="100" style="stroke-dashoffset:-${siA}${anim ? "" : `;stroke-dasharray:${noA} ${100 - noA}`}" ${anim ? `data-da="${noA} ${100 - noA}"` : ""}/></svg><div class="c"><b ${anim ? `data-v="0" data-count="${p}"` : ""}>${anim ? 0 : p}</b><small>% revisado</small></div></div>
        <div class="lgd"><div><i style="background:var(--g)"></i>Presentes<b>${fmtN(sm.si.length)}</b></div><div><i style="background:var(--red)"></i>No están<b>${fmtN(sm.no.length)}</b></div><div><i style="background:var(--line)"></i>Pendientes<b>${fmtN(sm.pend.length)}</b></div><div class="tiny">${rev} de ${tot} revisados${sm.gone.length ? " · " + sm.gone.length + " trasladados" : ""}</div></div>
      </div>
      ${tipHTML("sum1", "bulb", "<b>Finalizar</b> quiere decir: «ya terminé de revisar a esta persona». En el portal queda como INVENTARIADO. Puedes finalizar aunque falten bienes y volver a hacerlo si después cambias algo.")}
      ${sm.pend.length && !fin ? `<div class="card pendc"><b>${sm.pend.length === 1 ? "Queda 1 bien sin revisar" : "Quedan " + fmtN(sm.pend.length) + " bienes sin revisar"}</b><small>¿Qué quieres hacer con ${sm.pend.length === 1 ? "él" : "ellos"}?</small><div class="col"><button class="btn pri" type="button" data-act="backrev">${ic("list")}Seguir revisando</button><button class="btn dan" type="button" data-act="bulkno">${ic("x")}Marcar como «No están»</button><button class="btn" type="button" data-act="bulksi">${ic("check")}Marcar como presentes</button></div></div>` : ""}
      ${fin ? `<div class="bigstamp${this.justFin ? " thump" : ""}"><b>Inventariado</b><small>${esc(fdate(fin.t || fin.at))}${fin.by ? " · " + esc(first(fin.by)) : ""}${fin.pending ? " · por enviar" : ""}</small></div>` : ""}
      ${sm.valNo > 0 ? `<div class="card money">${ic("money")}<div><b>${esc(money(sm.valNo))}</b><small>Valor de lo que no está (de ${esc(money(sm.valTot))} en el resguardo)</small></div></div>` : ""}
      ${sm.reg.length || sm.mal.length ? `<div class="card money">${ic("alert")}<div><b>${fmtN(sm.reg.length)} regular · ${fmtN(sm.mal.length)} malo</b><small>Estado físico anotado en la revisión</small></div></div>` : ""}
      ${acc("no", "No están", sm.no, `<span class="stamp no" style="transform:none">✗</span>`)}
      ${acc("pend", "Pendientes de revisar", sm.pend, ic("clock"))}
      ${acc("mal", "En mal estado o regular", sm.mal.concat(sm.reg), ic("alert"), (t) => CONDN[C.getMark(name, t)?.c] + (C.getMark(name, t)?.n ? " · " + C.getMark(name, t).n : ""))}
      ${acc("notes", "Con observaciones", sm.notes, ic("note"), (t) => C.getMark(name, t)?.n || "")}
      ${acc("gone", "Trasladados a otra persona", sm.gone, ic("swap"), (t) => "Ahora a nombre de " + tcase(C.owner(t)))}
      ${acc("rec", "Recibidos de otra persona", sm.rec, ic("swap"), (t) => "Venía de " + tcase(S.moves.inn[name][t].from))}
      ${ex.length ? `<details class="acc" data-k="ex"${this.open.has("ex") ? " open" : ""}><summary>${ic("tag")}<span>Sobrantes (no están en la lista)</span><span class="n">${fmtN(ex.length)}</span>${ic("chev", "ch")}</summary><div class="lst">${ex.map(([t, x]) => `<div class="li"><span class="mb">${esc(t.slice(1))}</span><span class="t"><span>${esc(x.n || "")}</span><small>${x.pending ? "Por enviar" : fdt(x.at || x.t)}</small></span></div>`).join("")}</div></details>` : ""}
      ${acc("si", "Presentes", sm.si, `<span class="stamp si" style="transform:none">✓</span>`)}
      <div class="acts"><button class="btn" data-act="share">${ic("share")}Compartir</button><button class="btn" data-act="acta">${ic("print")}Acta / PDF</button><button class="btn" data-act="csv">${ic("file")}Excel (CSV)</button></div>
      <div id="sSlide"></div>
      <p class="tiny" style="text-align:center;margin-top:10px">${fin ? "Ya está finalizado. Puedes finalizar de nuevo si hiciste cambios." : sm.pend.length ? "Quedan " + fmtN(sm.pend.length) + " pendientes. Puedes finalizar de todos modos." : "Todo revisado."}</p>`;
    this.justFin = false;
    const doFin = (sig) => {
      C.finish(name, sig); this.justFin = true; FX.hit("done"); FX.confetti({ y: innerHeight * 0.3 });
      snack((sig ? "Inventario finalizado y firmado. " : "Inventario finalizado. ") + "Se envía al portal " + (navigator.onLine ? "ahora." : "cuando haya internet."), { icon: "check" });
    };
    slider($("sSlide"), fin ? "Desliza para finalizar otra vez" : "Desliza para finalizar", () => {
      if (SET.sign === false) doFin(null); else signSheet(name, doFin);
    }, sm.pend.length && !fin ? "" : "");
    if (anim) { FX.fill(pg); FX.countAll(pg); }
  },
};
function slider(el, label, onDone, cls) {
  el.className = "slide " + (cls || "");
  el.innerHTML = `<div class="slide-f"></div><div class="slide-t"><span>${esc(label)}</span></div><div class="slide-k" role="button" tabindex="0" aria-label="${esc(label)}">${ic("arrow")}</div>`;
  const k = el.querySelector(".slide-k"), f = el.querySelector(".slide-f"); let st = null, done = false;
  const fire = () => { if (done) return; done = true; el.classList.add("done"); el.querySelector(".slide-t span").textContent = "Listo"; k.innerHTML = ic("check"); FX.buzz(30); setTimeout(onDone, 120); };
  k.addEventListener("pointerdown", (e) => { if (done) return; st = { x: e.clientX, max: el.offsetWidth - k.offsetWidth - 10, d: 0 }; k.setPointerCapture(e.pointerId); k.classList.add("drag"); f.style.transition = "none"; });
  k.addEventListener("pointermove", (e) => { if (!st) return; st.d = Math.max(0, Math.min(st.max, e.clientX - st.x)); k.style.transform = `translateX(${st.d}px)`; f.style.width = st.d + 64 + "px"; });
  const up = () => { if (!st) return; const s = st; st = null; k.classList.remove("drag"); f.style.transition = "width .45s var(--spring)"; if (s.d >= s.max * 0.88) { k.style.transform = `translateX(${s.max}px)`; f.style.width = "100%"; fire(); } else { k.style.transform = ""; f.style.width = ""; if (s.d < 6) snack("Desliza el botón hasta el final para confirmar."); } };
  k.addEventListener("pointerup", up); k.addEventListener("pointercancel", up);
  k.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); if (k.dataset.arm) fire(); else { k.dataset.arm = "1"; snack("Presiona otra vez para confirmar."); setTimeout(() => delete k.dataset.arm, 3000); } } });
}
/* ---- firma con el dedo: se guarda como trazos de enteros en una cuadrícula de 600×240 (≈2–4 KB) ---- */
const SIG_W = 600, SIG_H = 240;
function sigPack(strokes) {
  const thin = (q) => { const o = []; for (let i = 0; i < q.length; i += 4) o.push(q[i], q[i + 1]); if (o[o.length - 2] !== q[q.length - 2] || o[o.length - 1] !== q[q.length - 1]) o.push(q[q.length - 2], q[q.length - 1]); return o; };
  let st = strokes.map((q) => q.slice()).filter((q) => q.length >= 2);
  for (let i = 0; i < 6 && st.reduce((a, q) => a + q.length, 0) > 3000; i++) st = st.map((q) => (q.length > 8 ? thin(q) : q));
  return { w: SIG_W, h: SIG_H, s: st };
}
function signSheet(name, done) {
  const strokes = []; let cur = null, fired = false;
  sheet.open((box) => {
    box.innerHTML = `<div class="sh-head"><div class="t"><div class="sh-d">Firma de conformidad</div><div class="sh-mb"><span class="disp" style="font-size:1.25rem">${esc(tcase(name))}</span></div></div><button type="button" class="sh-x" data-act="close" aria-label="Cerrar">${ic("x")}</button></div>
      <p class="muted">La persona firma con el dedo dentro del recuadro. La firma se guarda con la revisión y sale en el acta del portal.</p>
      <div class="sigpad"><canvas id="sigC" width="${SIG_W}" height="${SIG_H}" role="img" aria-label="Espacio para firmar con el dedo"></canvas><span class="sigline">Firma</span></div>
      <div class="col"><button class="btn pri" type="button" id="sigOk" disabled>${ic("check")}Firmar y finalizar</button><button class="btn" type="button" id="sigClr" disabled>Borrar y empezar de nuevo</button><button class="btn" type="button" id="sigSkip">Finalizar sin firma</button></div>`;
    const cv = box.querySelector("#sigC"), g = cv.getContext("2d");
    g.lineWidth = 3.2; g.lineCap = "round"; g.lineJoin = "round"; g.strokeStyle = "#0b1d17";
    const upd = () => { box.querySelector("#sigOk").disabled = !strokes.length; box.querySelector("#sigClr").disabled = !strokes.length; };
    const pt = (e) => { const r = cv.getBoundingClientRect(); return [Math.max(0, Math.min(SIG_W, Math.round(((e.clientX - r.left) / r.width) * SIG_W))), Math.max(0, Math.min(SIG_H, Math.round(((e.clientY - r.top) / r.height) * SIG_H)))]; };
    cv.addEventListener("pointerdown", (e) => { e.preventDefault(); cv.setPointerCapture(e.pointerId); const [x, y] = pt(e); cur = [x, y]; strokes.push(cur); g.beginPath(); g.arc(x, y, 1.4, 0, 6.3); g.fillStyle = "#0b1d17"; g.fill(); g.beginPath(); g.moveTo(x, y); });
    cv.addEventListener("pointermove", (e) => { if (!cur) return; const [x, y] = pt(e), lx = cur[cur.length - 2], ly = cur[cur.length - 1]; if (Math.abs(x - lx) + Math.abs(y - ly) < 3) return; cur.push(x, y); g.lineTo(x, y); g.stroke(); });
    const end = () => { if (!cur) return; if (cur.length === 2) cur.push(cur[0] + 1, cur[1]); cur = null; upd(); };
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
    box.querySelector("#sigClr").onclick = () => { strokes.length = 0; g.clearRect(0, 0, SIG_W, SIG_H); upd(); FX.hit("undo"); };
    box.querySelector("#sigSkip").onclick = () => { fired = true; sheet.close(); setTimeout(() => done(null), 300); };
    box.querySelector("#sigOk").onclick = () => { if (!strokes.length) return; fired = true; const sig = sigPack(strokes); sheet.close(); setTimeout(() => done(C.validSig(sig) ? sig : null), 300); };
  }, { onclose: () => { if (!fired) snack("No se finalizó. Desliza otra vez cuando quieras terminar.", { icon: "info" }); } });
}
function summaryText(name) {
  const sm = C.summaryOf(name);
  const L2 = [`INVENTARIO · ${name}`, `Fecha: ${fdt(C.now())} · Revisó: ${S.user}`, `Presentes: ${fmtN(sm.si.length)} · No están: ${fmtN(sm.no.length)} · Pendientes: ${fmtN(sm.pend.length)} · Total: ${fmtN(sm.own.length)}`];
  if (sm.valNo) L2.push(`Valor de lo que no está: ${money(sm.valNo)}`);
  const add = (t, toks, f) => { if (toks.length) { L2.push("", t + ":"); toks.forEach((x) => L2.push(" - " + f(x))); } };
  const d = (t) => mbOf(t) + " " + cell(C.row(t), K.DS);
  add("NO ESTÁN", sm.no, d); add("PENDIENTES", sm.pend, d); add("TRASLADADOS", sm.gone, (t) => d(t) + " → " + C.owner(t));
  add("ESTADO REGULAR O MALO", sm.reg.concat(sm.mal), (t) => d(t) + " · " + CONDN[C.getMark(name, t).c]);
  add("OBSERVACIONES", sm.notes, (t) => d(t) + " · " + C.getMark(name, t).n);
  const ex = Object.entries(sm.extras); if (ex.length) add("SOBRANTES", ex.map((x) => x[0]), (t) => t.slice(1) + " · " + (sm.extras[t].n || ""));
  return L2.join("\n");
}
async function shareSummary(name) {
  const txt = summaryText(name), title = "Inventario · " + name;
  if (navigator.share) {
    try { // texto + archivo (Excel/CSV) en un solo envío, si el teléfono lo permite (WhatsApp, correo…)
      const file = new File([new Blob([csvFor(name)], { type: "text/csv" })], "inventario_" + name.replace(/[^\wÁÉÍÓÚÑáéíóúñ]+/g, "_").slice(0, 60) + ".csv", { type: "text/csv" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ title, text: txt, files: [file] }); return; }
    } catch (e) { if (e.name === "AbortError") return; }
    try { await navigator.share({ title, text: txt }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  try { await navigator.clipboard.writeText(txt); snack("Resumen copiado. Pégalo en WhatsApp o en un correo.", { icon: "copy" }); } catch (e) { snack("No se pudo copiar el resumen.", { bad: true }); }
}
function csvFor(name) {
  const sm = C.summaryOf(name);
  const q = (v) => '"' + String(v ?? "").replace(/"/g, '""') + '"';
  const rows = [["Marbete", "Descripción", "Marca", "Modelo", "Serie", "Área", "Importe", "Revisión", "Estado físico", "Observaciones", "Revisado por", "Fecha"]];
  const push = (t, est) => { const r = C.row(t), m = C.getMark(name, t); rows.push([mbOf(t), cell(r, K.DS), cell(r, K.MA), cell(r, K.MO), cell(r, K.SE), cell(r, K.AR), cell(r, K.IM), est, m?.e === "si" ? CONDN[m.c] || "" : "", m?.n || "", m?.by || "", m?.at ? fdt(m.at) : ""]); };
  for (const t of sm.own) { const m = C.getMark(name, t); push(t, m?.e === "si" ? "Presente" : m?.e === "no" ? "No está" : "Pendiente"); }
  for (const t of sm.gone) push(t, "Trasladado a " + C.owner(t));
  for (const [t, x] of Object.entries(sm.extras)) rows.push([t.slice(1), x.n || "Sobrante", "", "", "", "", "", "Sobrante", "", "", x.by || "", fdt(x.at || x.t)]);
  return "﻿" + rows.map((r) => r.map(q).join(",")).join("\r\n");
}
async function downloadCSV(name) {
  const fn = "inventario_" + name.replace(/[^\wÁÉÍÓÚÑáéíóúñ]+/g, "_").slice(0, 60) + ".csv";
  const blob = new Blob([csvFor(name)], { type: "text/csv;charset=utf-8" });
  try { const file = new File([blob], fn, { type: "text/csv" }); if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: fn }); return; } } catch (e) { if (e.name === "AbortError") return; }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = fn; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  snack("Archivo descargado: " + fn, { icon: "file" });
}
function sigSvg(g) {
  if (!C.validSig(g)) return "";
  const d = g.s.map((q) => { let o = "M" + q[0] + " " + q[1]; for (let i = 2; i + 1 < q.length; i += 2) o += "L" + q[i] + " " + q[i + 1]; return o; }).join("");
  return `<svg class="sigi" viewBox="0 0 ${g.w} ${g.h}" aria-label="Firma"><path d="${d}" fill="none" stroke="#000" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
function printActa(name) {
  const sm = C.summaryOf(name);
  const tr = (t, est) => { const r = C.row(t), m = C.getMark(name, t); return `<tr><td>${esc(mbOf(t))}</td><td>${esc(cell(r, K.DS))}</td><td>${esc([cell(r, K.MA), cell(r, K.MO), cell(r, K.SE)].filter((x) => !isNA(x)).join(" · "))}</td><td>${esc(est)}</td><td>${esc(m?.e === "si" ? CONDN[m.c] || "" : "")}</td><td>${esc(m?.n || "")}</td></tr>`; };
  const tbl = (title, toks, est) => toks.length ? `<h2>${esc(title)} (${fmtN(toks.length)})</h2><table><thead><tr><th>Marbete</th><th>Descripción</th><th>Marca · modelo · serie</th><th>Revisión</th><th>Estado físico</th><th>Observaciones</th></tr></thead><tbody>${toks.map((t) => tr(t, typeof est === "function" ? est(t) : est)).join("")}</tbody></table>` : "";
  $("print").innerHTML = `<div class="hd">${MARK()}<div><h1>Acta de revisión de inventario</h1><div>CONALEP Chetumal · Servicios Administrativos</div></div></div>
    <p><b>Resguardante:</b> ${esc(name)}<br><b>Fecha de impresión:</b> ${esc(fdt(C.now()))}${sm.fin ? `<br><b>Finalizado:</b> ${esc(fdt(sm.fin.t || sm.fin.at))}` : ""}<br><b>Revisó:</b> ${esc(S.user)}</p>
    <div class="kp"><div><b>${fmtN(sm.own.length)}</b>Artículos</div><div><b>${fmtN(sm.si.length)}</b>Presentes</div><div><b>${fmtN(sm.no.length)}</b>No están</div><div><b>${fmtN(sm.pend.length)}</b>Pendientes</div>${sm.valNo ? `<div><b>${esc(money(sm.valNo))}</b>Valor de lo que no está</div>` : ""}</div>
    ${tbl("No están", sm.no, "No está")}${tbl("Pendientes de revisar", sm.pend, "Pendiente")}${tbl("Trasladados", sm.gone, (t) => "Trasladado a " + C.owner(t))}${tbl("Presentes", sm.si, "Presente")}
    <div class="firmas"><div>${sm.fin && sm.fin.sig ? sigSvg(sm.fin.sig) : ""}${esc(name)}<br>Resguardante</div><div>${esc(S.user)}<br>Revisó</div><div>Vo. Bo.<br>Servicios Administrativos</div></div>`;
  setTimeout(() => window.print(), 60);
}

/* =================== POR SALÓN =================== */
const roomState = (a) => (a.rev === 0 ? "new" : a.rev >= a.total ? "done" : "prog");
VIEWS.rooms = {
  root: false,
  head: () => ({ t: "Revisar por salón", s: "Elige dónde estás", back: true }),
  mount(pg) {
    pg.innerHTML = `<div class="greet"><h1>¿En qué salón estás?</h1><p>Ves todos los bienes de un lugar, sin importar de quién sean, y los marcas conforme los encuentras. Cada marca queda en el resguardo de su dueño.</p></div>
      <div class="srch">${ic("search")}<input id="rq" type="search" placeholder="Buscar salón, oficina o edificio" autocomplete="off" enterkeyhint="search" aria-label="Buscar salón"><button class="clr" type="button" data-act="rqclr" aria-label="Borrar" hidden>${ic("x")}</button></div>
      <div class="chips" id="rChips"></div><div class="plist" id="rList"></div><div id="rEmpty"></div>`;
    const q = $("rq"); q.value = U.rq; q.oninput = () => { U.rq = q.value; this.update(); };
    this.update(true);
  },
  update(first) {
    const all = C.areas(), qw = C.norm(U.rq.trim()).split(" ").filter(Boolean);
    const cnt = { all: all.length, prog: 0, new: 0, done: 0 }; for (const a of all) cnt[roomState(a)]++;
    $("rChips").innerHTML = [["all", "Todos"], ["prog", "En curso"], ["new", "Sin empezar"], ["done", "Completos"]].map(([k, l]) => `<button type="button" class="chip${U.rf === k ? " on" : ""}" data-act="rf" data-f="${k}">${l}<em>${fmtN(cnt[k])}</em></button>`).join("");
    document.querySelector('[data-act="rqclr"]').hidden = !U.rq;
    const rows = all.filter((a) => (U.rf === "all" || roomState(a) === U.rf) && (!qw.length || qw.every((w) => C.norm(a.name).includes(w))));
    const by = new Map(rows.map((a) => [a.name, a]));
    const box = $("rList");
    keyed(box, rows.map((a) => a.name), (k) => `<button type="button" class="pc room" data-act="room" data-key="${esc(k)}"><span class="av rm">${ic("pin")}</span><span class="t"><span class="nm"></span><span class="mt"></span><span class="bar"><i class="si"></i><i class="no"></i></span></span>${ring(0)}</button>`, (el, k, isNew) => {
      const a = by.get(k), st = roomState(a), p = pct(a.rev, a.total), sig = [a.si, a.no, a.total, a.people, a.last].join("|");
      if (el.dataset.sig === sig) return; el.dataset.sig = sig;
      el.classList.toggle("fin", st === "done");
      el.querySelector(".nm").textContent = scase(a.name);
      el.querySelector(".mt").textContent = fmtN(a.rev) + " de " + fmtN(a.total) + " revisados · " + (a.people === 1 ? "1 persona" : a.people + " personas") + (a.no ? " · " + a.no + (a.no === 1 ? " no está" : " no están") : "") + (a.rev >= a.total && a.last ? " · terminado el " + fdate(a.last) : a.last ? " · último avance " + fdate(a.last) : "");
      const [x, y] = el.querySelectorAll(".bar i"), ws = (a.si / a.total) * 100, wn = (a.no / a.total) * 100;
      if (isNew) { x.dataset.w = ws.toFixed(2); y.dataset.w = wn.toFixed(2); FX.fill(el); } else { x.style.width = ws + "%"; y.style.width = wn + "%"; }
      const r = el.querySelector(".ring"); r.classList.toggle("done", p === 100);
      if (isNew) { r.classList.toggle("zero", !p); r.querySelector(".fg").dataset.p = p; r.querySelector(".tx").textContent = p; FX.fill(el); } else setRing(r, p, p);
    });
    if (first) stagger(box, 10);
    $("rEmpty").innerHTML = rows.length ? "" : `<div class="empty">${ic("pin")}<b>Sin resultados</b><span>${U.rq ? "Ningún lugar coincide con «" + esc(U.rq) + "»." : "No hay lugares en esta vista."}</span></div>`;
  },
};
VIEWS.room = {
  root: false,
  head() { const sm = C.areaSummary(U.cur); return { t: scase(U.cur), s: sm.own.length + " bienes · " + (sm.people === 1 ? "1 persona" : sm.people + " personas"), back: true }; },
  ctx: () => [{ act: "key", icon: "kbd", label: "Teclear" }, { act: "scanroom", icon: "scan", label: "Escanear", main: true }, { act: "vavoice", icon: "mic", label: "Por voz" }],
  mount(pg) {
    pg.innerHTML = `<div class="phero"><span class="av lg rm">${ic("pin")}</span><div class="t"><h1 class="${U.cur.length > 30 ? "xl" : U.cur.length > 22 ? "l" : ""}">${esc(scase(U.cur))}</h1><p id="mSub"></p></div><span id="mRing"></span></div>
      <div class="st4" id="mStats"></div>
      <div class="segc" id="mSeg"></div>
      <div class="tools"><div class="srch">${ic("search")}<input id="mq" type="search" placeholder="Buscar un bien" autocomplete="off" enterkeyhint="search" aria-label="Buscar en este salón"><button class="clr" type="button" data-act="rmclr" aria-label="Borrar" hidden>${ic("x")}</button></div></div>
      <div class="ilist" id="mList"></div><div id="mEmpty"></div>`;
    U.mf = "pend"; U.mq = "";
    const q = $("mq"); q.value = ""; q.oninput = () => { U.mq = q.value; this.update(); };
    swipeable($("mList"));
    this.update(true);
  },
  update(first) {
    const area = U.cur, sm = (this.sm = C.areaSummary(area)), tot = sm.own.length, rev = sm.si.length + sm.no.length, p = pct(rev, tot);
    $("mSub").textContent = fmtN(rev) + " de " + fmtN(tot) + " revisados";
    if (first) $("mRing").innerHTML = ring(p, "big", `${p}<small>%</small>`); else setRing($("mRing").firstElementChild, p, `${p}<small>%</small>`);
    const stats = [["si", sm.si.length, "Presentes"], ["no", sm.no.length, "No están"], ["pend", sm.pend.length, "Pendientes"], ["pp", sm.people, "Personas"]];
    if (first) $("mStats").innerHTML = stats.map(([k, n, l]) => `<div class="st ${k === "pp" ? "" : k}"><b data-v="0" data-count="${n}">0</b><span>${l}</span></div>`).join("");
    else stats.forEach(([k, n], i) => FX.count($("mStats").children[i].querySelector("b"), n));
    const segs = [["pend", "Pendientes", sm.pend.length], ["si", "Presentes", sm.si.length], ["no", "No están", sm.no.length], ["all", "Todos", tot]];
    const seg = $("mSeg");
    if (!seg.dataset.n) { seg.dataset.n = "1"; seg.innerHTML = `<i class="ind"></i>` + segs.map(([k, l]) => `<button type="button" data-act="rmf" data-f="${k}">${l}<em></em></button>`).join(""); }
    segs.forEach(([k, , n]) => { const b = seg.querySelector(`[data-f="${k}"]`); b.querySelector("em").textContent = fmtN(n); b.classList.toggle("on", k === U.mf); });
    segInd(seg);
    document.querySelector('[data-act="rmclr"]').hidden = !U.mq;
    const qw = C.norm(U.mq.trim()).split(" ").filter(Boolean);
    const set = { all: sm.own, pend: sm.pend, si: sm.si, no: sm.no }[U.mf] || sm.own;
    const match = (t) => { if (!qw.length) return true; const r = C.row(t); return qw.every((w) => C.norm([cell(r, K.MB), cell(r, K.DS), cell(r, K.SE), cell(r, K.MA), cell(r, K.MO), C.owner(t)].join(" ")).includes(w)); };
    const toks = set.filter(match);
    const box = $("mList");
    keyed(box, toks, itHTML, (el, k, isNew) => itFill(el, k, C.owner(k), isNew, true));
    if (first) stagger(box, 10);
    $("mEmpty").innerHTML = toks.length ? "" : (U.mq ? `<div class="empty">${ic("search")}<b>Sin resultados</b><span>Ningún bien coincide con «${esc(U.mq)}».</span></div>`
      : U.mf === "pend" ? `<div class="empty">${ic("check")}<b>${tot ? "Este salón ya está revisado" : "No hay bienes aquí"}</b><span>${tot ? "No queda nada pendiente. Lo que no está se ve en «No están»." : ""}</span></div>` : `<div class="empty">${ic("box")}<b>No hay bienes en esta vista</b></div>`);
    if (this.lastPend != null && this.lastPend > 0 && sm.pend.length === 0 && tot > 0 && $("scan").hidden) { FX.confetti({ y: innerHeight * 0.3 }); FX.hit("done"); snack("¡Salón completo! " + scase(area) + " ya está revisado.", { icon: "check" }); }
    this.lastPend = sm.pend.length;
  },
};

/* =================== BUSCAR =================== */
VIEWS.search = {
  root: true,
  head: () => ({ t: "Buscar", s: fmtN(Object.keys(S.inv?.i || {}).length) + " artículos" }),
  mount(pg) {
    pg.innerHTML = `<div class="greet"><h1>Buscar un bien</h1><p>Por marbete, descripción, serie, marca, área o resguardante.</p></div>
      <div class="tools"><div class="srch">${ic("search")}<input id="gq" type="search" placeholder="Ej. 734821 o monitor lenovo" autocomplete="off" enterkeyhint="search" aria-label="Buscar en todo el inventario"><button class="clr" type="button" data-act="gclr" aria-label="Borrar" hidden>${ic("x")}</button></div><button type="button" class="ibtn" data-act="scanlook" aria-label="Escanear para consultar">${ic("scan")}</button><button type="button" class="ibtn" data-act="vachat" aria-label="Hablar con Lumen">${ic("spark")}</button></div>
      <div id="gRec"></div><div class="tiny" id="gInfo" style="margin:4px 2px 8px"></div><div class="ilist" id="gRes"></div>`;
    const q = $("gq"); q.value = U.gq; let t = 0;
    q.oninput = () => { U.gq = q.value; clearTimeout(t); t = setTimeout(() => this.update(), 120); };
    q.onkeydown = (e) => { if (e.key === "Enter") { remember(q.value); q.blur(); } };
    this.update(true);
    if (!U.gq) setTimeout(() => { if (V === this && matchMedia("(pointer:fine)").matches) q.focus(); }, 300);
  },
  update(firstTime) {
    const clr = document.querySelector('[data-act="gclr"]'); if (!clr) return; // el temporizador del buscador pudo dispararse tras salir de la pestaña
    const q = U.gq.trim(); clr.hidden = !q;
    const rec = rj("cnlp_rs", []);
    $("gRec").innerHTML = !q && rec.length ? `<div class="sec" style="margin-top:6px"><h2>Búsquedas recientes</h2></div><div class="chips">${rec.map((r) => `<button type="button" class="chip" data-act="grec" data-q="${esc(r)}">${ic("clock")}${esc(r)}</button>`).join("")}</div>` : "";
    if (!q) { $("gInfo").textContent = ""; $("gRes").replaceChildren(); if (!rec.length) $("gRes").innerHTML = `<div class="empty">${ic("search")}<b>Escribe para buscar</b><span>Encuentra cualquier artículo aunque no sepas de quién es.</span></div>`; return; }
    const r = C.search(q, 80);
    $("gInfo").textContent = r.total ? (r.total === 1 ? "1 resultado" : fmtN(r.total) + " resultados") + (r.more ? " · se muestran los primeros " + r.list.length : "") : "";
    if (!r.list.length) { $("gRes").innerHTML = `<div class="empty">${ic("box")}<b>Sin resultados</b><span>Revisa el número o prueba con otra palabra.</span></div>`; return; }
    if ($("gRes").querySelector(".empty")) $("gRes").replaceChildren();
    keyed($("gRes"), r.list, srHTML, srFill);
    if (firstTime) stagger($("gRes"), 10);
  },
};
function remember(q) { q = q.trim(); if (q.length < 2) return; const r = rj("cnlp_rs", []).filter((x) => x !== q); r.unshift(q); wj("cnlp_rs", r.slice(0, 6)); }
const srHTML = (tok) => `<div class="it sr" data-key="${esc(tok)}"><div class="it-c" role="button" tabindex="0" data-act="item"><span class="it-i"><span class="it-top"><span class="mb"></span><span class="sp"></span></span><span class="it-d"></span><span class="it-m"></span></span></div></div>`;
function srFill(el, tok) {
  const own = C.owner(tok), m = C.getMark(own, tok); const st = m?.e || "";
  const sig = st + own; if (el.dataset.sig === sig) return; el.dataset.sig = sig;
  el.className = "it sr" + (st ? " " + st : "");
  el.querySelector(".mb").textContent = mbOf(tok); el.querySelector(".it-d").textContent = descOf(tok);
  el.querySelector(".it-m").innerHTML = ic("user") + " " + esc(tcase(own)) + (areaOf(tok) ? " · " + esc(scase(areaOf(tok))) : "");
  el.querySelector(".sp").innerHTML = st === "si" ? '<span class="stamp si">Presente</span>' : st === "no" ? '<span class="stamp no">No está</span>' : "";
}

/* =================== ACTIVIDAD =================== */
const EV = { bulk: ["list", "Marcados en grupo"], si: ["check", "Presente"], no: ["x", "No está"], un: ["undo", "Marca quitada"], mv: ["swap", "Traslado"], ex: ["tag", "Sobrante anotado"], fin: ["flag", "Inventario finalizado"], ft: ["camera", "Foto agregada"], bj: ["archive", "Lista de bajas"], c: ["note", "Estado u observaciones"] };
VIEWS.act = {
  root: true,
  head: () => ({ t: "Actividad", s: "Hecho en este teléfono" }),
  mount(pg) { this.pg = pg; this.render(true); },
  update() { this.render(false); },
  render(anim) {
    const log = S.log.slice().reverse(); const today = dayKey(C.now());
    const tl = S.log.filter((e) => dayKey(e.t) === today);
    const rev = tl.filter((e) => e.k === "si" || e.k === "no" || e.k === "bulk");
    const nOf = (e) => (e.k === "bulk" ? e.n || 0 : 1), revN = rev.reduce((a, e) => a + nOf(e), 0);
    const cc = (k) => tl.filter((e) => e.k === k || (e.k === "bulk" && e.e === k)).reduce((a, e) => a + nOf(e), 0);
    const c = (k) => tl.filter((e) => e.k === k).length;
    let rate = "";
    if (revN >= 3 && rev.length >= 2) { const span = (rev[rev.length - 1].t - rev[0].t) / 36e5; if (span > 0.05) rate = Math.round(revN / span) + " por hora"; }
    const hours = []; for (let h = 7; h <= 20; h++) hours.push({ h, n: rev.filter((e) => new Date(e.t).getHours() === h).reduce((a, e) => a + nOf(e), 0) });
    const mx = Math.max(1, ...hours.map((x) => x.n));
    let lastDay = "", items = "";
    for (const e of log.slice(0, 160)) {
      const d = fday(e.t); if (d !== lastDay) { items += `<li class="tl-day">${esc(d)}</li>`; lastDay = d; }
      const [icn, lbl] = EV[e.k] || ["info", e.k];
      const sub = e.tok && C.row(e.tok) ? mbOf(e.tok) + " · " + descOf(e.tok) : e.tok ? e.tok.slice(1) : "";
      const who = e.k === "mv" ? tcase(e.name) + " → " + tcase(e.to) : e.k === "bj" ? String(e.name || "") : tcase(e.name || "");
      const bl = e.k === "bulk" ? (e.n || 0) + (e.e === "si" ? " como presentes" : e.e === "no" ? " como «No están»" : " con la marca quitada") : "";
      items += `<li><button type="button" class="tl-i" ${e.tok && C.row(e.tok) ? `data-act="item" data-key="${esc(e.tok)}"` : ""}><span class="tl-ic ${e.k}">${ic(icn)}</span><span class="t"><b>${esc(lbl)}${e.k === "c" && e.c ? " · " + esc(CONDN[e.c] || "") : ""}</b><small>${esc(bl || sub)}</small><small>${esc(who)}</small></span><time>${ftime(e.t)}</time></button></li>`;
    }
    this.pg.innerHTML = `<div class="greet"><h1>Tu actividad</h1><p>${esc(longDate())}</p></div>
      <div class="today"><div class="card"><b ${anim ? `data-v="0" data-count="${revN}"` : ""}>${anim ? 0 : revN}</b><small>artículos revisados hoy${rate ? "<br>Ritmo: " + rate : ""}</small></div>
        <div class="mini"><div class="card"><b style="color:var(--g)">${cc("si")}</b><small>Presentes</small></div><div class="card"><b style="color:var(--red)">${cc("no")}</b><small>No están</small></div><div class="card"><b>${c("mv")}</b><small>Traslados</small></div><div class="card"><b>${c("ft")}</b><small>Fotos</small></div></div></div>
      <div class="bars${revN ? "" : " quiet"}" aria-label="Revisiones por hora">${hours.map((x) => `<div><i class="${x.n ? "" : "z"}" ${anim ? `data-h="${(x.n / mx) * 100}"` : `style="height:${(x.n / mx) * 100}%"`} title="${x.n}"></i><span>${x.h}</span></div>`).join("")}</div>
      <div class="sec"><h2>Historial</h2><span class="tiny">${fmtN(S.log.length)} acciones</span></div>
      ${items ? `<ul class="tl">${items}</ul>` : `<div class="empty">${ic("act")}<b>Todavía no hay actividad</b><span>Cuando marques, traslades o tomes fotos, aparecerá aquí.</span></div>`}`;
    if (anim) { FX.fill(this.pg); FX.countAll(this.pg); }
  },
};

/* =================== AJUSTES =================== */
VIEWS.more = {
  root: true,
  head: () => ({ t: "Más", s: "Ajustes y cuenta" }),
  mount(pg) { this.pg = pg; this.render(); },
  update() { this.render(); },
  render() {
    const n = S.ops.length, fsent = S.fidx.filter((f) => f.sent).length;
    const sw = (k, on) => `<span class="sw" role="switch" aria-checked="${!!on}" data-sw="${k}"></span>`;
    const th = (k, l, i) => `<button type="button" class="${SET.theme === k ? "on" : ""}" data-act="theme" data-t="${k}">${ic(i)}${l}</button>`;
    this.pg.innerHTML = `<div class="prof">${av(S.user, "")}<div><b>${esc(S.user)}</b><small>Sesión iniciada en este teléfono</small></div></div>
      <div class="set-g"><button type="button" class="set-r hl" data-act="sw" data-k="calm">${ic("eye")}<span class="t">Modo tranquilo<small>Apaga animaciones, confeti, adornos y atajos extra. Deja solo lo necesario, limpio y ordenado</small></span>${sw("calm", SET.calm)}</button></div>
      <div class="set-g"><button type="button" class="set-r" data-act="fotos">${ic("camera")}<span class="t">Fotos<small>Todas las fotos por fecha, por tipo y las que faltan</small></span>${ic("chev")}</button>
        <button type="button" class="set-r" data-act="bajas">${ic("archive")}<span class="t">Bajas<small>Tus listas de baja con fecha, folio y fotos</small></span>${ic("chev")}</button>
        <button type="button" class="set-r" data-act="mapa">${ic("map")}<span class="t">Mapa 3D de la escuela<small>Edificios, salones, resguardantes y artículos en una maqueta que giras con el dedo</small></span>${ic("chev")}</button>
        <button type="button" class="set-r" data-act="cerebro">${ic("brain")}<span class="t">Cerebro<small>Toda la información como una red morada que puedes explorar</small></span>${ic("chev")}</button>
        <button type="button" class="set-r" data-act="fechas">${ic("clock")}<span class="t">Fechas<small>Cuándo se terminó cada inventario, cada baja y cada foto</small></span>${ic("chev")}</button></div>
      <div class="set-h">Herramientas</div>
      <div class="set-g"><button type="button" class="set-r" data-act="tplan">${ic("flag")}<span class="t">Plan para terminar<small>Pon la fecha de entrega: te dice cuántos revisar por día y si vas a tiempo</small></span>${ic("chev")}</button>
        <button type="button" class="set-r" data-act="tcount">${ic("pin")}<span class="t">Conteo físico de un salón<small>Cuenta sillas, mesas o equipos y compáralos con lo registrado</small></span>${ic("chev")}</button>
        <button type="button" class="set-r" data-act="tfalta">${ic("search")}<span class="t">Buscar lo que no está<small>Ruta en el mapa por los lugares con artículos marcados «No está»</small></span>${ic("chev")}</button></div>
      <div class="set-g"><button type="button" class="set-r hl" data-act="help">${ic("help")}<span class="t">Ayuda y guía<small>Cómo funciona todo, paso a paso, y preguntas frecuentes</small></span>${ic("chev")}</button></div>
      <div class="set-g"><button type="button" class="set-r" data-act="queue">${ic(n ? "cloud" : "cloudok")}<span class="t">Envíos al portal<small>${n ? (n === 1 ? "1 cambio esperando" : n + " cambios esperando") : "Todo está en el portal"}${S.lastSync ? " · último envío " + esc(fdt(S.lastSync)) : ""}</small></span>${n ? `<span class="cnt">${n}</span>` : ""}${ic("chev")}</button>
        <button type="button" class="set-r" data-act="refreshinv">${ic("sync")}<span class="t">Actualizar inventario<small>Descarga los cambios que hicieron otros${S.inv?.at ? " · datos al " + esc(fdt(S.inv.at)) : ""}</small></span></button>
        <a class="set-r" href="/" target="_blank" rel="noopener">${ic("globe")}<span class="t">Abrir el portal web<small>Lista maestra, historial y fotos</small></span>${ic("chev")}</a></div>
      <div class="set-h">Apariencia</div>
      <div class="set-g"><div class="set-r col"><div class="hd">${ic("text")}<span class="t">Tamaño del texto<small>Hazlo más grande si se te dificulta leer</small></span></div><div class="segm wide">${[["Normal", 0], ["Grande", 1], ["Muy grande", 2]].map(([l, k]) => `<button type="button" class="${(SET.text || 0) === k ? "on" : ""}" data-act="textsz" data-k="${k}">${l}</button>`).join("")}</div></div>
        <div class="set-r col"><div class="hd">${ic(isDark() ? "moon" : "sun")}<span class="t">Tema</span></div><div class="segm wide">${th("auto", "Auto", "auto")}${th("light", "Claro", "sun")}${th("dark", "Oscuro", "moon")}</div></div>
        <button type="button" class="set-r" data-act="sw" data-k="less">${ic("spark")}<span class="t">Menos animaciones<small>Útil si el teléfono es lento</small></span>${sw("less", SET.less)}</button></div>
      <div class="set-h">Al revisar</div>
      <div class="set-g"><button type="button" class="set-r" data-act="sw" data-k="auto">${ic("bolt")}<span class="t">Marcar presente al escanear<small>Si lo apagas, la app pregunta cada vez</small></span>${sw("auto", SET.auto)}</button>
        <button type="button" class="set-r" data-act="sw" data-k="sound">${ic("sound")}<span class="t">Sonidos</span>${sw("sound", SET.sound)}</button>
        <button type="button" class="set-r" data-act="sw" data-k="scanTones">${ic("scan")}<span class="t">Tonos del escáner<small>A todo volumen: QR bien puesto, QR fuera del recuadro y artículo presente</small></span>${sw("scanTones", SET.scanTones !== false)}</button>
        <button type="button" class="set-r" data-act="tonepick">${ic("sound")}<span class="t">Elegir los tonos<small>${esc(TONEN[SET.tonePack] || TONEN.escaner)} · toca para escuchar y cambiar</small></span>${ic("chev")}</button>
        <button type="button" class="set-r" data-act="vachat">${ic("spark")}<span class="t">Hablar con Lumen<small>Tu asistente: pregúntale lo que quieras, por voz o escribiendo</small></span>${ic("chev")}</button>
        <button type="button" class="set-r" data-act="sw" data-k="ia">${ic("mic")}<span class="t">Voz con inteligencia artificial<small>Entiende frases libres y contesta preguntas. Manda a la IA el texto de lo que dices (no tu voz) y gasta créditos de Netlify</small></span>${sw("ia", SET.ia !== false)}</button>
        <button type="button" class="set-r" data-act="sw" data-k="vib">${ic("vib")}<span class="t">Vibración<small>En Android</small></span>${sw("vib", SET.vib)}</button>
        <button type="button" class="set-r" data-act="sw" data-k="wm">${ic("camera")}<span class="t">Sello en las fotos<small>Escribe el marbete, la fecha y la hora al pie de cada foto nueva</small></span>${sw("wm", SET.wm !== false)}</button>
        <button type="button" class="set-r" data-act="sw" data-k="sign">${ic("pen")}<span class="t">Pedir firma al finalizar<small>La persona firma con el dedo y sale en el acta del portal</small></span>${sw("sign", SET.sign !== false)}</button>
        <button type="button" class="set-r" data-act="sw" data-k="tips">${ic("bulb")}<span class="t">Consejos en pantalla<small>Avisos cortos que explican cada pantalla la primera vez</small></span>${sw("tips", SET.tips !== false)}</button>
        <button type="button" class="set-r" data-act="sw" data-k="group">${ic("layers")}<span class="t">Agrupar artículos por área<small>Para revisar salón por salón</small></span>${sw("group", SET.group)}</button></div>
      <div class="set-h">Teléfono</div>
      <div class="set-g">${standalone() ? "" : `<button type="button" class="set-r" data-act="install2">${ic("install")}<span class="t">Instalar la app<small>Para abrirla sin internet desde la pantalla de inicio</small></span>${ic("chev")}</button>`}
        <button type="button" class="set-r" data-act="free">${ic("image")}<span class="t">Liberar espacio de fotos<small>${fmtN(S.fidx.length)} fotos guardadas en el teléfono · ${fsent} ya están en el portal</small></span></button>
        <button type="button" class="set-r" data-act="onb">${ic("book")}<span class="t">Ver la presentación inicial</span>${ic("chev")}</button>
        <button type="button" class="set-r" data-act="diag">${ic("pulse")}<span class="t">Estado de la app<small>Versión, almacenamiento y errores · para pedir ayuda</small></span>${ic("chev")}</button></div>
      <div class="set-g"><button type="button" class="set-r dan" data-act="logout">${ic("logout")}<span class="t">Cerrar sesión<small>Borra del teléfono los datos del inventario</small></span></button></div>
      <div class="foot">${MARK()}Inventario CONALEP · versión ${C.VERSION}<br>Lector USB o Bluetooth: escanea con la app abierta.</div>`;
  },
};


/* =================== BAJAS =================== */
// Una «propuesta de baja» se guarda en la observación del artículo («BAJA · motivo: detalle»), así viaja sola al portal
// con el resto de la revisión y se ve en cualquier teléfono. Los que ya dicen «BAJA» en el área o en el resguardante
// de la lista maestra aparecen aparte, como «Ya en baja».
const BAJA_MOT = [["dano", "Dañado sin reparación", "si", "M"], ["obsoleto", "Obsoleto, ya no sirve", "si", "M"], ["desecho", "Desecho o inservible", "si", "M"], ["robo", "Robo o extravío", "no", ""], ["donacion", "Donación o entrega", "si", ""], ["otro", "Otro motivo", "si", ""]];
const bajaParse = (n) => { const m = /^BAJA · ([^:|]+?)(?:: ([^|]*?))?(?: \| (.*))?$/.exec(String(n || "").trim()); return m ? { mot: m[1].trim(), det: (m[2] || "").trim(), rest: (m[3] || "").trim() } : null; };
const bajaNote = (mot, det, rest) => "BAJA · " + mot + (det ? ": " + String(det).replace(/[|]/g, " ").trim() : "") + (rest ? " | " + rest : "");
function bajasData() {
  const rows = vaRows(), prop = [], sug = [], ya = [], by = new Map();
  for (const x of rows) {
    by.set(x.tok, x);
    const b = bajaParse(x.nota);
    if (b) { x.b = b; prop.push(x); }
    else if (/\bbaja\b/i.test(x.ar + " " + cell(C.row(x.tok), K.RC))) ya.push(x);
    else if (x.cond === "M" || x.rev === "no_esta") sug.push(x);
  }
  const num = (a, b) => (+a.mb || 0) - (+b.mb || 0);
  prop.sort(num); sug.sort(num); ya.sort(num);
  return { rows, prop, sug, ya, by, valProp: vzSum(prop), valYa: vzSum(ya), valSug: vzSum(sug) };
}
// aplica o cambia la propuesta de baja de un artículo; devuelve { ok, msg }
function bajaSet(tok, motId, det) {
  const mo = BAJA_MOT.find((m) => m[0] === motId); if (!mo) return { ok: false, msg: "Elige un motivo." };
  if (!C.row(tok)) return { ok: false, msg: "Ese artículo no existe." };
  const own = C.owner(tok), cur = C.getMark(own, tok), pb = bajaParse(cur?.n || "");
  const rest = pb ? pb.rest : cur?.n || "";
  let e = cur?.e || "";
  if (mo[2] === "no") e = "no";
  else if (!e) e = "si";
  else if (e === "no") return { ok: false, msg: "Está marcado como «No está». Usa «Robo o extravío» o quita esa marca primero." };
  const c = e === "si" ? mo[3] || cur?.c || "" : "";
  C.markTo(own, tok, e, { c, n: bajaNote(mo[1], det, rest) });
  return { ok: true, e, mot: mo[1] };
}
function bajaQuita(tok) {
  const own = C.owner(tok), cur = C.getMark(own, tok), pb = bajaParse(cur?.n || ""); if (!pb) return false;
  C.markTo(own, tok, cur.e, { n: pb.rest }); return true;
}
const bajaTxt = (data) => {
  const L = data.prop; const f = new Date().toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
  return ["PROPUESTA DE BAJAS · Inventario CONALEP Chetumal", "Fecha: " + f + " · Registró: " + S.user, L.length + (L.length === 1 ? " artículo" : " artículos") + " · " + pesos(data.valProp), ""]
    .concat(L.map((x, i) => `${i + 1}. Marbete ${x.mb} · ${scase(x.ds)} · ${x.own === C.SIN ? "sin resguardante" : tcase(x.own)} · ${scase(x.ar) || "sin área"} · ${pesos(x.im)} · ${x.b.mot}${x.b.det ? " (" + x.b.det + ")" : ""}`)).join("\n");
};
const pesos = (n) => "$" + Math.round(n || 0).toLocaleString("es-MX");
function bajaCSV(data) {
  const q = (v) => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
  const rows = [["Marbete", "Descripción", "Marca", "Modelo", "Serie", "Resguardante", "Área", "Valor", "Motivo", "Detalle", "Revisión", "Estado físico"]]
    .concat(data.prop.map((x) => [x.mb, x.ds, x.ma, x.mo, x.se, x.own === C.SIN ? "" : x.own, x.ar, Math.round(x.im), x.b.mot, x.b.det, x.rev, x.cond]));
  return "﻿" + rows.map((r) => r.map(q).join(",")).join("\r\n");
}
const BJ = { tok: "", mot: "", lid: "", f: "" };
const BEST = (k) => (C.BAJA_ESTADOS.find((e) => e[0] === k) || ["", k])[1];
const motName = (id) => (BAJA_MOT.find((m) => m[0] === id) || [0, "Otro motivo"])[1];
const motId = (name) => (BAJA_MOT.find((m) => m[1] === name || m[0] === name) || ["otro"])[0];
const fISO = (iso) => { if (!iso) return ""; const [y, m, d] = iso.split("-"); return d + "/" + m + "/" + y; };
const fLong = (iso) => { if (!iso) return ""; const [y, m, d] = iso.split("-").map(Number); return new Date(y, m - 1, d).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" }); };
const lAll = () => C.bajaList();
const lRows = (l) => { const by = new Map(vaRows().map((x) => [x.tok, x])); return Object.keys(l.items || {}).filter((t) => by.has(t)).map((t) => ({ x: by.get(t), it: l.items[t] })).sort((a, b) => (+a.x.mb || 0) - (+b.x.mb || 0)); };
const lVal = (l) => lRows(l).reduce((a, r) => a + (r.x.im || 0), 0);
const lPhotos = (l) => lRows(l).filter((r) => C.photoCount(r.x.tok) > 0).length;
// pone o actualiza un bien en una lista y deja también la nota «BAJA · …» en su revisión (así sigue viajando al portal)
async function bajaPut(lid, tok, m, d, f) {
  await C.bajaAdd(lid, tok, m, d, f);
  const it = C.S.bajasEff[lid]?.items?.[tok] || {};
  bajaSet(tok, it.m || m || "otro", d !== undefined ? d : it.d || "");
}
async function bajaOut(lid, tok) { await C.bajaRm(lid, tok); bajaQuita(tok); }
function dlFile(txt, name, type) {
  try { const b = new Blob([txt], { type }), a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); snack("Archivo descargado", { icon: "file" }); } catch (e) { snack("No se pudo crear el archivo.", { bad: true }); }
}
function listaTxt(l) {
  const R = lRows(l);
  return ["RELACIÓN DE BAJAS · " + l.nombre, "Inventario CONALEP Chetumal · Servicios Administrativos",
    "Estado: " + BEST(l.estado) + (l.fecha ? " · Fecha de baja: " + fLong(l.fecha) : "") + (l.folio ? " · Folio: " + l.folio : "") + (l.resp ? " · Responsable: " + l.resp : ""),
    R.length + (R.length === 1 ? " artículo" : " artículos") + " · " + pesos(lVal(l)), ""]
    .concat(R.map((r, i) => `${i + 1}. Marbete ${r.x.mb} · ${scase(r.x.ds)} · ${r.x.own === C.SIN ? "sin resguardante" : tcase(r.x.own)} · ${scase(r.x.ar) || "sin área"} · ${pesos(r.x.im)} · ${motName(r.it.m)}${r.it.d ? " (" + r.it.d + ")" : ""}${r.it.f ? " · baja " + fISO(r.it.f) : ""}`))
    .concat(l.notas ? ["", "Notas: " + l.notas] : []).join("\n");
}
function listaCSV(l) {
  const q = (v) => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
  const rows = [["Lista", "Estado", "Fecha de baja de la lista", "Folio", "Marbete", "Descripción", "Marca", "Modelo", "Serie", "Resguardante", "Área", "Valor", "Motivo", "Detalle", "Fecha de baja del bien", "Fotos"]]
    .concat(lRows(l).map((r) => [l.nombre, BEST(l.estado), l.fecha, l.folio, r.x.mb, r.x.ds, r.x.ma, r.x.mo, r.x.se, r.x.own === C.SIN ? "" : r.x.own, r.x.ar, Math.round(r.x.im), motName(r.it.m), r.it.d, r.it.f, C.photoCount(r.x.tok)]));
  return "﻿" + rows.map((r) => r.map(q).join(",")).join("\r\n");
}
function printLista(l, fotos) {
  const R = lRows(l);
  $("print").innerHTML = `<div class="hd">${MARK()}<div><h1>Relación de bajas</h1><div>CONALEP Chetumal · Servicios Administrativos</div></div></div>
    <p><b>Lista:</b> ${esc(l.nombre)}<br><b>Estado:</b> ${esc(BEST(l.estado))}${l.fecha ? `<br><b>Fecha de baja:</b> ${esc(fLong(l.fecha))}` : ""}${l.folio ? `<br><b>Folio:</b> ${esc(l.folio)}` : ""}${l.resp ? `<br><b>Responsable:</b> ${esc(l.resp)}` : ""}<br><b>Impresa:</b> ${esc(fdt(C.now()))} · ${esc(S.user)}</p>
    <div class="kp"><div><b>${fmtN(R.length)}</b>Artículos</div><div><b>${esc(pesos(lVal(l)))}</b>Valor</div><div><b>${fmtN(lPhotos(l))}</b>Con foto</div></div>
    <table><thead><tr><th>#</th><th>Marbete</th><th>Descripción</th><th>Marca · modelo · serie</th><th>Resguardante · área</th><th>Valor</th><th>Motivo</th><th>Baja</th></tr></thead><tbody>${R.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.x.mb)}</td><td>${esc(r.x.ds)}</td><td>${esc([r.x.ma, r.x.mo, r.x.se].filter((v) => !isNA(v)).join(" · "))}</td><td>${esc((r.x.own === C.SIN ? "" : r.x.own) + (r.x.ar ? " · " + r.x.ar : ""))}</td><td>${esc(pesos(r.x.im))}</td><td>${esc(motName(r.it.m) + (r.it.d ? ": " + r.it.d : ""))}</td><td>${esc(fISO(r.it.f))}</td></tr>`).join("")}</tbody></table>
    ${l.notas ? `<p><b>Notas:</b> ${esc(l.notas)}</p>` : ""}
    <div class="firmas"><div><br>Responsable<br>${esc(l.resp || "")}</div><div>${esc(S.user)}<br>Elaboró</div><div>Vo. Bo.<br>Servicios Administrativos</div></div>`;
  setTimeout(() => window.print(), 60);
}
function takePhoto(tok, tipo, done) {
  const f = document.createElement("input"); f.type = "file"; f.accept = "image/*"; f.setAttribute("capture", "environment");
  f.onchange = async () => { const x = f.files[0]; if (!x) return; try { await C.addPhoto(tok, x, { tipo, wm: SET.wm !== false }); FX.hit("ok"); snack("Foto guardada · " + mbOf(tok), { icon: "camera" }); done && done(true); } catch (e) { snack("No se pudo guardar la foto.", { bad: true }); done && done(false); } };
  f.click();
}
const bjRow = (x, extra) => {
  const st = x.b ? `<span class="stamp no">${esc(x.b.mot)}</span>` : x.rev === "no_esta" ? '<span class="stamp no">No está</span>' : x.cond === "M" ? '<span class="stamp no">Estado malo</span>' : "";
  const l = C.bajaOf(x.tok);
  return `<div class="it${x.rev === "no_esta" ? " no" : ""}"><div class="it-c" role="button" tabindex="0" data-act="bjitem" data-tok="${esc(x.tok)}"><span class="it-i"><span class="it-top"><span class="mb">${esc(x.mb)}</span><span class="sp">${st}</span></span><span class="it-d">${esc(descOf(x.tok))}</span><span class="it-m">${ic("user")} ${esc(x.own === C.SIN ? "Sin resguardante" : tcase(x.own))}${x.ar ? " · " + esc(scase(x.ar)) : ""}${x.im ? " · " + esc(pesos(x.im)) : ""}</span>${x.b && x.b.det ? `<span class="it-m">${ic("note")} ${esc(x.b.det)}</span>` : ""}${l ? `<span class="it-m">${ic("archive")} ${esc(l.nombre)}</span>` : ""}${extra || ""}</span></div></div>`;
};
const listaCard = (l) => {
  const n = Object.keys(l.items || {}).length;
  return `<button type="button" class="bj-lc" data-act="bjlista" data-id="${esc(l.id)}"><span class="t"><b>${esc(l.nombre)}</b><small>${n} ${n === 1 ? "bien" : "bienes"} · ${esc(pesos(lVal(l)))}${l.folio ? " · folio " + esc(l.folio) : ""}</small><small>${l.fecha ? ic("clock") + " Baja " + esc(fISO(l.fecha)) : "Sin fecha de baja"}${n ? " · " + lPhotos(l) + " con foto" : ""}${l.pending ? " · por enviar" : ""}</small></span><span class="stamp ${l.estado === "ejecutada" ? "si" : l.estado === "cancelada" ? "" : "no"}">${esc(BEST(l.estado))}</span></button>`;
};
VIEWS.bajas = {
  root: false,
  head: () => ({ t: "Bajas", s: "Listas de baja de bienes", back: true }),
  mount(pg) {
    this.pg = pg; if (!U.bt || U.bt === "prop") U.bt = U.bt === "prop" ? "sin" : "res";
    pg.innerHTML = `<div class="greet"><h1>Bajas de bienes</h1><p>Arma tus propias listas de baja con nombre, fecha y folio. Cada bien lleva su motivo, su fecha y sus fotos de evidencia.</p></div>
      <div class="chips" id="bjTabs" role="tablist"></div><div id="bjBody"></div>`;
    this.draw(true);
  },
  update() { if (this.pg && this.pg.isConnected) this.draw(false); },
  draw(first) {
    if (U.bt === "prop") U.bt = "sin";
    const d = (this.d = bajasData()), L = lAll();
    d.sin = d.prop.filter((x) => !C.bajaOf(x.tok));
    const inL = L.reduce((a, l) => a + Object.keys(l.items || {}).length, 0);
    const tabs = [["res", "Resumen", ""], ["listas", "Listas", L.length], ["sin", "Sin lista", d.sin.length], ["sug", "Sugeridas", d.sug.length], ["ya", "Ya en baja", d.ya.length], ["bus", "Buscar", ""]];
    $("bjTabs").innerHTML = tabs.map(([k, l, n]) => `<button type="button" role="tab" aria-selected="${U.bt === k}" class="chip${U.bt === k ? " on" : ""}" data-act="bjtab" data-k="${k}">${l}${n !== "" ? `<em>${fmtN(n)}</em>` : ""}</button>`).join("");
    const box = $("bjBody"), t = U.bt, keepQ = box.querySelector("#bjq") ? $("bjq").value : U.bq || "";
    if (t === "res") {
      const por = new Map(), ar = new Map(), est = new Map();
      for (const l of L) { est.set(l.estado, (est.get(l.estado) || 0) + 1); for (const r of lRows(l)) { const m = motName(r.it.m); por.set(m, (por.get(m) || 0) + 1); const k = scase(r.x.ar || "sin área"); ar.set(k, (ar.get(k) || 0) + 1); } }
      const ej = L.filter((l) => l.estado === "ejecutada"), vEj = ej.reduce((a, l) => a + lVal(l), 0), vL = L.filter((l) => l.estado !== "cancelada").reduce((a, l) => a + lVal(l), 0);
      const bars = (m) => { const mx = Math.max(1, ...m.values()); return `<div class="bj-bars">${[...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `<div class="bj-b"><span>${esc(k)}</span><i style="width:${Math.round((n / mx) * 100)}%"></i><b>${n}</b></div>`).join("")}</div>`; };
      box.innerHTML = `<div class="bj-st"><div><b class="disp">${fmtN(L.length)}</b><span>Listas</span><small>${fmtN(inL)} bienes</small></div><div><b class="disp">${fmtN(ej.length)}</b><span>Dadas de baja</span><small>${esc(pesos(vEj))}</small></div><div><b class="disp">${fmtN(d.sin.length + d.sug.length)}</b><span>Por atender</span><small>${fmtN(d.sin.length)} sin lista</small></div></div>
        <button type="button" class="btn pri blk" style="margin:10px 0" data-act="bjnew">${ic("plus")}Nueva lista de bajas</button>
        ${L.length ? `<div class="sec"><h2>Mis listas</h2><span class="tiny">${esc(pesos(vL))} en total</span></div><div class="bj-ls">${L.slice(0, 4).map(listaCard).join("")}</div>${L.length > 4 ? `<button type="button" class="btn blk" data-act="bjtab" data-k="listas" style="margin-top:8px">Ver las ${L.length} listas</button>` : ""}
        <div class="sec"><h2>Por motivo</h2></div>${bars(por)}<div class="sec"><h2>Por área</h2></div>${bars(ar)}`
          : `<div class="empty">${ic("archive")}<b>Aún no tienes listas</b><span>Crea una lista (por ejemplo «Bajas noviembre 2026») y agrégale bienes. También puedes proponer una baja desde la ficha de cualquier bien.</span></div>`}
        ${d.sin.length ? `<div class="card" style="margin-top:12px"><b>${fmtN(d.sin.length)} ${d.sin.length === 1 ? "bien tiene" : "bienes tienen"} baja propuesta sin lista</b><div class="tiny" style="margin:3px 0 8px">Son propuestas anteriores. Ponlos en una lista para darles fecha y folio.</div><button type="button" class="btn sm" data-act="bjtab" data-k="sin">Verlos</button></div>` : ""}`;
    } else if (t === "listas") {
      box.innerHTML = `<button type="button" class="btn pri blk" style="margin:4px 0 10px" data-act="bjnew">${ic("plus")}Nueva lista de bajas</button>` + (L.length ? `<div class="bj-ls">${L.map(listaCard).join("")}</div>` : `<div class="empty">${ic("archive")}<b>Sin listas todavía</b><span>Toca «Nueva lista de bajas» para empezar.</span></div>`);
    } else if (t === "bus") {
      if (first || !box.querySelector("#bjq")) {
        box.innerHTML = `<div class="srch">${ic("search")}<input id="bjq" type="search" placeholder="Marbete, descripción o persona" autocomplete="off" enterkeyhint="search" aria-label="Buscar un artículo para dar de baja"></div><div class="tiny" id="bjInfo" style="margin:6px 2px"></div><div class="ilist" id="bjRes"></div>`;
        const q = $("bjq"); q.value = keepQ; let tm = 0; q.oninput = () => { U.bq = q.value; clearTimeout(tm); tm = setTimeout(() => this.draw(false), 120); };
      }
      const q = $("bjq").value.trim(), r = q ? C.search(q, 40) : { list: [], total: 0 };
      $("bjInfo").textContent = q && r.total ? fmtN(r.total) + (r.total === 1 ? " resultado" : " resultados") + (r.more ? " · primeros " + r.list.length : "") : "";
      $("bjRes").innerHTML = !q ? `<div class="empty">${ic("search")}<b>Busca el artículo</b><span>Escribe el marbete o qué es. Al tocarlo eliges el motivo y la lista.</span></div>` : r.list.length ? r.list.map((tk) => bjRow(d.by.get(tk))).join("") : `<div class="empty">${ic("box")}<b>Sin resultados</b><span>Revisa el número o prueba otra palabra.</span></div>`;
    } else {
      const Ls = t === "sin" ? d.sin : t === "sug" ? d.sug : d.ya;
      const msg = { sin: ["Todo está en una lista", "Las propuestas de baja que hagas aparecerán aquí hasta que las pongas en una lista."], sug: ["Nada que sugerir", "No hay bienes en mal estado ni que falten."], ya: ["Nada señalado", "Ningún bien de la lista maestra dice «BAJA» en su área o resguardante."] }[t];
      const intro = { sin: "Bienes con baja propuesta que todavía no están en ninguna lista. Tócalos para elegir la lista.", sug: "Marcados como estado Malo o «No está» que todavía no tienen baja propuesta.", ya: "Ya vienen como baja en la lista maestra (su área o resguardante dice «BAJA»). Solo se consultan." }[t];
      box.innerHTML = `<p class="tiny sub">${intro}</p>` + (Ls.length ? `<div class="ilist" id="bjL">${Ls.slice(0, 150).map((x) => bjRow(x)).join("")}</div>${Ls.length > 150 ? `<p class="tiny" style="margin:8px 2px">Se muestran los primeros 150 de ${fmtN(Ls.length)}. Usa «Buscar» para encontrar uno en especial.</p>` : ""}` : `<div class="empty">${ic("archive")}<b>${msg[0]}</b><span>${msg[1]}</span></div>`);
    }
    if (first && FX.motion) stagger(box.querySelector(".ilist") || box, 10);
  },
};
/* ---- detalle de una lista ---- */
VIEWS.bajalista = {
  root: false,
  head: () => { const l = C.S.bajasEff[U.cur]; return { t: l ? l.nombre : "Lista de bajas", s: l ? BEST(l.estado) + (l.fecha ? " · baja " + fISO(l.fecha) : "") : "", back: true }; },
  mount(pg) { this.pg = pg; this.render(); },
  update() { if (this.pg && this.pg.isConnected) this.render(); },
  render() {
    const l = C.S.bajasEff[U.cur];
    if (!l) { this.pg.innerHTML = `<div class="empty">${ic("archive")}<b>Esta lista ya no existe</b><span>Alguien la borró o aún no llega a este teléfono.</span><button type="button" class="btn" data-act="back">Volver</button></div>`; return; }
    const R = lRows(l), v = lVal(l), conF = lPhotos(l), sinF = R.length - conF;
    this.pg.innerHTML = `<div class="bj-hd"><span class="stamp ${l.estado === "ejecutada" ? "si" : l.estado === "cancelada" ? "" : "no"}">${esc(BEST(l.estado))}</span>
        <dl class="kv"><dt>Fecha de baja</dt><dd>${l.fecha ? esc(fLong(l.fecha)) : "Sin definir"}</dd>${l.folio ? `<dt>Folio</dt><dd>${esc(l.folio)}</dd>` : ""}${l.resp ? `<dt>Responsable</dt><dd>${esc(l.resp)}</dd>` : ""}<dt>Creada</dt><dd>${esc(fdate(l.creada || C.now()))}${l.by ? " · " + esc(first(l.by)) : ""}</dd>${l.notas ? `<dt>Notas</dt><dd>${esc(l.notas)}</dd>` : ""}</dl>
        <div class="bj-st"><div><b class="disp">${fmtN(R.length)}</b><span>Bienes</span></div><div><b class="disp">${esc(pesos(v))}</b><span>Valor</span></div><div><b class="disp">${conF}/${R.length}</b><span>Con foto</span></div></div>
        <div class="row"><button type="button" class="btn sm" data-act="bjmeta">${ic("pen")}Editar datos</button><button type="button" class="btn pri sm" data-act="bjaddsh">${ic("plus")}Agregar bienes</button></div></div>
      ${sinF ? `<button type="button" class="qa-b wide" style="margin:10px 0" data-act="bjburst"><span class="gi">${ic("camera")}</span><span><b>Fotografiar los que faltan</b><small>${sinF} ${sinF === 1 ? "bien sin foto" : "bienes sin foto"} · uno por uno, rápido</small></span></button>` : ""}
      <div class="sec"><h2>Bienes de la lista</h2><span class="tiny">${fmtN(R.length)}</span></div>
      ${R.length ? `<div class="ilist">${R.map((r) => { const n = C.photoCount(r.x.tok); return `<div class="it"><div class="it-c" role="button" tabindex="0" data-act="bjitem" data-tok="${esc(r.x.tok)}"><span class="it-i"><span class="it-top"><span class="mb">${esc(r.x.mb)}</span><span class="sp"><span class="stamp no">${esc(motName(r.it.m))}</span></span></span><span class="it-d">${esc(descOf(r.x.tok))}</span><span class="it-m">${ic("user")} ${esc(r.x.own === C.SIN ? "Sin resguardante" : tcase(r.x.own))}${r.x.im ? " · " + esc(pesos(r.x.im)) : ""}</span><span class="it-m">${ic("camera")} ${n ? n + (n === 1 ? " foto" : " fotos") : "Sin foto"}${r.it.f ? " · " + ic("clock") + " baja " + esc(fISO(r.it.f)) : ""}${r.it.d ? " · " + esc(r.it.d) : ""}</span></span></div></div>`; }).join("")}</div>` : `<div class="empty">${ic("box")}<b>La lista está vacía</b><span>Toca «Agregar bienes» y busca por marbete o descripción.</span></div>`}
      <div class="sec"><h2>Llevar la lista</h2></div><div class="set-g"><button type="button" class="set-r" data-act="bjprint">${ic("print")}<span class="t">Imprimir la relación de bajas<small>Hoja con firmas para el oficio</small></span></button><button type="button" class="set-r" data-act="bjcopy">${ic("copy")}<span class="t">Copiar la lista<small>Para pegarla en un mensaje o en un oficio</small></span></button><button type="button" class="set-r" data-act="bjshare">${ic("share")}<span class="t">Compartir la lista<small>WhatsApp, correo y más</small></span></button><button type="button" class="set-r" data-act="bjcsv">${ic("file")}<span class="t">Descargar para Excel<small>Archivo CSV con todos los datos del bien</small></span></button></div>
      <div class="set-g"><button type="button" class="set-r dan" data-act="bjdel">${ic("trash")}<span class="t">Borrar la lista<small>Los bienes quedan como estaban; solo se quita la lista</small></span></button></div>`;
  },
};
/* ---- hojas ---- */
function bajaMetaSheet(lid) {
  const cur = lid ? C.S.bajasEff[lid] : null; BJ.lid = lid || ""; BJ.est = cur ? cur.estado : "borrador";
  sheet.open((box) => {
    box.innerHTML = `<div class="sh-head"><div class="t"><div class="sh-d">${cur ? "Datos de la lista" : "Nueva lista de bajas"}</div></div><button type="button" class="sh-x" data-act="close" aria-label="Cerrar">${ic("x")}</button></div>
      <span class="lbl">Nombre de la lista</span><input class="inp" id="blN" maxlength="120" placeholder="Ej. Bajas de cómputo · noviembre 2026" value="${esc(cur ? cur.nombre : "")}">
      ${cur ? `<span class="lbl">Estado</span><div class="bj-mot" id="blE">${C.BAJA_ESTADOS.map(([k, n]) => `<button type="button" class="${BJ.est === k ? "on" : ""}" data-act="bjest" data-k="${k}">${n}</button>`).join("")}</div>` : ""}
      <span class="lbl">Fecha de baja</span><input class="inp" id="blF" type="date" value="${esc(cur ? cur.fecha : "")}">
      <span class="lbl">Folio u oficio (opcional)</span><input class="inp" id="blO" maxlength="60" placeholder="Ej. OF-2026/118" value="${esc(cur ? cur.folio : "")}">
      <span class="lbl">Responsable (opcional)</span><input class="inp" id="blR" maxlength="80" placeholder="Quién da la baja" value="${esc(cur ? cur.resp : S.user)}">
      <span class="lbl">Notas (opcional)</span><textarea class="note" id="blT" maxlength="600" placeholder="Acuerdo, comité, observaciones…">${esc(cur ? cur.notas : "")}</textarea>
      <button type="button" class="btn pri blk" style="margin-top:12px" data-act="bjmetago">${ic("check")}${cur ? "Guardar cambios" : "Crear lista"}</button>`;
  });
}
function bajaAddSheet(lid) {
  BJ.lid = lid; if (!BJ.am) BJ.am = "otro";
  sheet.open((box) => {
    const l = C.S.bajasEff[lid]; if (!l) { box.innerHTML = `<p class="err">La lista ya no existe.</p>`; return; }
    const d = bajasData(), q = ($("baq") || {}).value || "";
    const sug = d.sug.filter((x) => !l.items[x.tok]);
    box.innerHTML = `<div class="sh-head"><div class="t"><div class="sh-d">Agregar a «${esc(l.nombre)}»</div></div><button type="button" class="sh-x" data-act="close" aria-label="Cerrar">${ic("x")}</button></div>
      <span class="lbl">Motivo para lo que agregues</span><div class="bj-mot" id="baM">${BAJA_MOT.map((m) => `<button type="button" class="${BJ.am === m[0] ? "on" : ""}" data-act="bjam" data-m="${m[0]}">${esc(m[1])}</button>`).join("")}</div>
      ${sug.length ? `<button type="button" class="btn blk" style="margin-top:10px" data-act="bjaddsug">${ic("bolt")}Agregar las ${fmtN(sug.length)} sugeridas (estado malo o «No está»)</button>` : ""}
      <span class="lbl">Buscar un bien</span><div class="srch">${ic("search")}<input id="baq" type="search" placeholder="Marbete, descripción o persona" autocomplete="off" aria-label="Buscar bien" value="${esc(q)}"></div><div class="ilist" id="baR" style="margin-top:8px"></div>`;
    const draw = () => {
      const t = $("baq").value.trim(), r = t ? C.search(t, 30) : { list: [] };
      $("baR").innerHTML = !t ? `<div class="tiny" style="margin:6px 2px">Escribe para buscar.</div>` : r.list.length ? r.list.map((tk) => { const x = d.by.get(tk), en = C.bajaOf(tk), aqui = en && en.id === lid; return `<div class="it"><div class="it-c" role="button" tabindex="0" data-act="${aqui ? "bjaddrm" : "bjaddone"}" data-tok="${esc(tk)}"><span class="it-i"><span class="it-top"><span class="mb">${esc(x.mb)}</span><span class="sp">${aqui ? '<span class="stamp si">En la lista</span>' : en ? `<span class="stamp no">En «${esc(en.nombre)}»</span>` : ""}</span></span><span class="it-d">${esc(descOf(tk))}</span><span class="it-m">${ic("user")} ${esc(x.own === C.SIN ? "Sin resguardante" : tcase(x.own))}${x.im ? " · " + esc(pesos(x.im)) : ""}</span></span></div></div>`; }).join("") : `<div class="tiny" style="margin:6px 2px">Sin resultados.</div>`;
    };
    let tm = 0; $("baq").oninput = () => { clearTimeout(tm); tm = setTimeout(draw, 120); }; draw();
  });
}
function bajaSheet(tok) {
  BJ.tok = tok; BJ.mot = ""; U.lastItem = { tok, t: Date.now() };
  sheet.open((box) => {
    const d = bajasData(), x = d.by.get(tok); if (!x) { box.innerHTML = `<p class="err">No se encontró el artículo.</p>`; return; }
    const lst = C.bajaOf(tok), it = lst ? lst.items[tok] : null;
    const ya = !x.b && !lst && /\bbaja\b/i.test(x.ar + " " + cell(C.row(tok), K.RC));
    const est = x.rev === "presente" ? "Presente" + (x.cond ? " · " + CONDN[x.cond] : "") : x.rev === "no_esta" ? "No está" : "Sin revisar";
    const nf = C.photoCount(tok), all = lAll();
    if (!BJ.lid || !C.S.bajasEff[BJ.lid]) BJ.lid = lst ? lst.id : U.lastLista && C.S.bajasEff[U.lastLista] ? U.lastLista : all[0] ? all[0].id : "";
    let h = `<div class="sh-head"><div class="t"><div class="sh-mb"><span class="disp">${esc(x.mb)}</span>${lst ? '<span class="stamp no">En lista de bajas</span>' : x.b ? '<span class="stamp no">Baja propuesta</span>' : ya ? '<span class="stamp no">En baja</span>' : ""}</div><div class="sh-d">${esc(descOf(tok))}</div></div><button type="button" class="sh-x" data-act="close" aria-label="Cerrar">${ic("x")}</button></div>
      <div class="who-row">${av(x.own)}<span class="t"><small>Resguardante</small><b>${esc(x.own === C.SIN ? "Sin resguardante" : tcase(x.own))}</b>${x.ar ? `<small style="margin-top:3px">${ic("pin")} ${esc(scase(x.ar))}</small>` : ""}</span></div>
      <dl class="kv"><dt>Revisión</dt><dd>${esc(est)}</dd>${x.im ? `<dt>Valor</dt><dd>${esc(pesos(x.im))}</dd>` : ""}${x.ma ? `<dt>Marca</dt><dd>${esc(x.ma)}</dd>` : ""}${x.se ? `<dt>Serie</dt><dd>${esc(x.se)}</dd>` : ""}${lst ? `<dt>Lista</dt><dd>${esc(lst.nombre)}${lst.fecha ? " · baja " + esc(fISO(lst.fecha)) : ""}</dd>` : ""}</dl>`;
    if (ya) h += `<div class="card" style="background:var(--mansoft);border-color:transparent;color:var(--man);margin-top:10px"><b>Ya está señalado como baja en la lista maestra</b><div style="font-size:.88rem;margin-top:2px">Su área o resguardante dice «BAJA». Aquí solo se consulta.</div></div>`;
    else {
      h += `<span class="lbl">Motivo de la baja</span><div class="bj-mot">${BAJA_MOT.map((m) => `<button type="button" class="${(it ? it.m === m[0] : x.b && x.b.mot === m[1]) ? "on" : ""}" data-act="bjmot" data-m="${m[0]}">${esc(m[1])}</button>`).join("")}</div>
        <span class="lbl">Detalle (opcional)</span><textarea class="note" id="bjDet" maxlength="200" placeholder="Ej. el compresor ya no enciende, se dañó con la lluvia…">${esc(it ? it.d : x.b ? x.b.det : "")}</textarea>
        <span class="lbl">Fecha de baja de este bien</span><input class="inp" id="bjFec" type="date" value="${esc(it ? it.f : "")}">
        ${lst ? "" : `<span class="lbl">Lista de bajas</span><div class="bj-mot" id="bjLs">${all.map((l) => `<button type="button" class="${BJ.lid === l.id ? "on" : ""}" data-act="bjpick" data-id="${esc(l.id)}">${esc(l.nombre)}</button>`).join("")}<button type="button" data-act="bjpick" data-id="">${ic("plus")} Nueva lista</button></div>`}
        <button type="button" class="btn pri blk" style="margin-top:12px" data-act="bjgo">${ic("archive")}${lst ? "Guardar cambios" : x.b ? "Poner en la lista" : "Proponer baja"}</button>`;
      if (lst) h += `<span class="lbl">Cambiar de lista</span><div class="bj-mot">${all.filter((l) => l.id !== lst.id).map((l) => `<button type="button" data-act="bjmove" data-id="${esc(l.id)}">${esc(l.nombre)}</button>`).join("") || '<span class="tiny">No hay otras listas.</span>'}</div>`;
      if (lst || x.b) h += `<button type="button" class="btn blk" style="margin-top:8px" data-act="bjrm">${ic("undo")}${lst ? "Quitar de la lista" : "Quitar de bajas"}</button>`;
      h += `<span class="lbl">Fotos de evidencia${nf ? " (" + nf + ")" : ""}</span><div class="photos" id="shPh"><button type="button" class="ph-add" data-act="bjph">${ic("camera")}Tomar foto</button></div>`;
    }
    h += `<button type="button" class="btn blk" style="margin-top:8px" data-act="bjfull">${ic("box")}Ver la ficha completa</button>`;
    box.innerHTML = h; box.dataset.tok = tok;
    if (!ya) fillPhotos(box.querySelector("#shPh"), tok);
    if (it) BJ.mot = it.m; else if (x.b) BJ.mot = motId(x.b.mot);
  });
}
/* ---- fotografiar los que faltan ---- */
const BR = { lid: "", q: [], i: 0, n: 0 };
function burstStart(lid) {
  const l = C.S.bajasEff[lid]; if (!l) return;
  BR.lid = lid; BR.q = lRows(l).filter((r) => C.photoCount(r.x.tok) === 0).map((r) => r.x.tok); BR.i = 0; BR.n = 0;
  if (!BR.q.length) { snack("Todos los bienes ya tienen foto.", { icon: "camera" }); return; }
  burstSheet();
}
function burstSheet() {
  sheet.open((box) => {
    const tok = BR.q[BR.i];
    if (!tok) { box.innerHTML = `<div class="sh-head"><div class="t"><div class="sh-d">Listo</div></div><button type="button" class="sh-x" data-act="close" aria-label="Cerrar">${ic("x")}</button></div><div class="empty">${ic("camera")}<b>${BR.n} ${BR.n === 1 ? "foto tomada" : "fotos tomadas"}</b><span>Se suben al portal cuando haya internet.</span></div><button type="button" class="btn pri blk" data-act="close">Terminar</button>`; return; }
    const x = bajasData().by.get(tok);
    box.innerHTML = `<div class="sh-head"><div class="t"><div class="sh-d">Foto ${BR.i + 1} de ${BR.q.length}</div></div><button type="button" class="sh-x" data-act="close" aria-label="Cerrar">${ic("x")}</button></div>
      <div class="sh-mb"><span class="disp">${esc(x.mb)}</span></div><div class="sh-d">${esc(descOf(tok))}</div><div class="tiny" style="margin:4px 0 12px">${esc(x.own === C.SIN ? "Sin resguardante" : tcase(x.own))}${x.ar ? " · " + esc(scase(x.ar)) : ""}</div>
      <button type="button" class="btn pri blk" data-act="brshot">${ic("camera")}Tomar foto</button>
      <div class="row" style="margin-top:8px"><button type="button" class="btn" data-act="brskip">${ic("skip")}Saltar</button><button type="button" class="btn" data-act="close">Terminar</button></div>`;
  });
}
/* =================== ENVÍOS =================== */
VIEWS.queue = {
  root: false,
  head: () => ({ t: "Envíos al portal", s: S.lastSync ? "Último envío " + fshort(S.lastSync) : "", back: true }),
  mount(pg) { this.pg = pg; this.render(); },
  update() { this.render(); },
  render() {
    const n = S.ops.length, bad = S.ops.filter((o) => o.hold || o.err).length;
    const st = S.syncing ? ["busy", "sync", "Enviando…", "Mandando tus cambios al portal."] : !navigator.onLine ? ["off", "cloudoff", "Sin internet", n ? (n === 1 ? "1 cambio guardado" : n + " cambios guardados") + " en el teléfono. Se envían solos al volver la señal." : "Puedes seguir trabajando: todo se guarda en el teléfono."] : S.authLost ? ["bad", "alert", "Entra de nuevo", "Tu sesión venció. Lo pendiente sigue guardado."] : bad ? ["bad", "alert", "Hay " + bad + " por revisar", "Alguien cambió algo antes que tú. Decide qué hacer abajo."] : n ? ["off", "cloud", n + " por enviar", "Se envían en unos segundos."] : ["ok", "cloudok", "Todo está en el portal", "No hay nada pendiente en este teléfono."];
    const d = (t) => (C.row(t) ? mbOf(t) + " · " + descOf(t) : t.slice(1));
    const it = (o) => {
      const [icn, lbl] = o.type === "mark" ? (o.e === "si" ? ["check", "Presente"] : o.e === "no" ? ["x", "No está"] : ["undo", "Quitar marca"]) : o.type === "move" ? ["swap", "Traslado"] : o.type === "extra" ? ["tag", "Sobrante"] : o.type === "fin" ? ["flag", "Finalizar inventario"] : o.type === "baja" ? ["archive", { new: "Lista de bajas nueva", meta: "Datos de lista de bajas", add: "Bien a lista de bajas", item: "Cambio en lista de bajas", rm: "Bien quitado de lista de bajas", del: "Lista de bajas borrada" }[o.act] || "Lista de bajas"] : ["camera", "Foto"];
      const k = o.type === "mark" ? (o.e || "un") : o.type === "move" ? "mv" : o.type === "extra" ? "ex" : o.type === "fin" ? "fin" : o.type === "baja" ? "bj" : "ft";
      const sub = o.type === "move" ? d(o.tok) + " · " + tcase(C.nm(o.from)) + " → " + tcase(o.to) : o.type === "fin" ? tcase(o.name) : o.type === "foto" ? d(o.tok) : o.type === "baja" ? (o.tok ? d(o.tok) + " · " : "") + ((C.S.bajasEff[o.lid] || {}).nombre || (o.meta && o.meta.nombre) || "Lista") : d(o.tok) + " · " + tcase(o.name);
      let extra = "";
      if (o.hold === "conflict") extra = `<div class="er">Ese marbete ahora aparece a nombre de «${esc(tcase(C.nm(o.now)))}», no de «${esc(tcase(C.nm(o.from)))}». Alguien lo cambió antes.</div><div class="row"><button class="btn pri sm" data-act="qforce" data-id="${o.id}">Trasladar a ${esc(tcase(o.to))} de todos modos</button><button class="btn dan sm" data-act="qdel" data-id="${o.id}">Descartar</button></div>`;
      else if (o.hold === "missing") extra = `<div class="er">Ese marbete ya no existe en la lista.</div><div class="row"><button class="btn dan sm" data-act="qdel" data-id="${o.id}">Descartar</button></div>`;
      else if (o.err) extra = `<div class="er">${esc(o.err)}</div><div class="row"><button class="btn pri sm" data-act="qretry" data-id="${o.id}">Reintentar</button><button class="btn dan sm" data-act="qdel" data-id="${o.id}">Descartar</button></div>`;
      return `<div class="qi"><span class="tl-ic ${k}">${ic(icn)}</span><span class="t"><b>${lbl}</b><small>${esc(sub)}</small><small>${fdt(o.t)}</small>${extra}</span></div>`;
    };
    this.pg.innerHTML = `<div class="synch"><span class="cloud ${st[0]}">${ic(st[1])}</span><b>${esc(st[2])}</b><p>${esc(st[3])}</p></div>
      <div class="row" style="margin-bottom:8px"><button class="btn pri" data-act="syncnow" ${S.syncing ? "disabled" : ""}>${ic("sync")}Enviar ahora</button><button class="btn" data-act="refreshinv">${ic("cloud")}Actualizar datos</button></div>
      ${S.err ? `<div class="card" style="color:var(--red);margin-top:8px">${esc(S.err)}</div>` : ""}
      ${n ? `<div class="sec"><h2>Por enviar</h2><span class="tiny">${n}</span></div>` + S.ops.slice().sort((a, b) => (b.hold || b.err ? 1 : 0) - (a.hold || a.err ? 1 : 0)).map(it).join("") : ""}`;
  },
};

/* =================== FICHA DE UN ARTÍCULO =================== */
function openItem(tok, ctxName) {
  if (!C.row(tok)) return;
  U.lastItem = { tok, t: Date.now() };
  if (!$("scan").hidden) pauseScan();
  let noteEl = null, markName = null;
  const saveNote = () => {
    if (!noteEl || !markName) return; const m = C.getMark(markName, tok); if (!m) return;
    const v = C.clean(noteEl.value); if (v !== (m.n || "")) { C.markTo(markName, tok, m.e, { n: v }); snack("Observación guardada", { icon: "note" }); }
  };
  sheet.open((box) => {
    const r = C.row(tok), own = C.owner(tok), ctx = ctxName || "";
    markName = !ctx || ctx === own ? own : null;
    const m = markName ? C.getMark(markName, tok) : null;
    const ph = C.photoCount(tok);
    let h = `<div class="sh-head"><div class="t"><div class="sh-mb"><span class="disp">${esc(mbOf(tok))}</span>${m?.e === "si" ? '<span class="stamp si">Presente</span>' : m?.e === "no" ? '<span class="stamp no">No está</span>' : ""}</div><div class="sh-d">${esc(descOf(tok))}</div></div><button type="button" class="sh-x" data-act="close" aria-label="Cerrar">${ic("x")}</button></div>
      <div class="who-row">${av(own)}<span class="t"><small>Resguardante</small><b>${esc(tcase(own))}</b>${areaOf(tok) ? `<small style="margin-top:3px">${ic("pin")} ${esc(scase(areaOf(tok)))}</small>` : ""}</span></div>`;
    const PL = mpPlace(tok);
    if (PL) h += `<span class="lbl">Dónde debe estar</span><div class="card" style="margin-top:6px"><div style="font-weight:700">${esc(scase(areaOf(tok) || "Sin área"))}</div>${PL.lugar ? `<div class="tiny" style="margin-top:2px">${esc(PL.lugar)}</div>` : `<div class="tiny" style="margin-top:2px">Su área todavía no está ubicada en el mapa</div>`}${PL.q ? `<div style="margin-top:8px;color:var(--ok, #1f9d6b);font-weight:600">📌 Lugar exacto${PL.q.n ? ": " + esc(PL.q.n) : " marcado en el mapa"}</div>` : `<div class="tiny" style="margin-top:8px">Sin lugar exacto todavía. Márcalo una vez y cualquiera lo encuentra directo.</div>`}<div class="row" style="margin-top:10px;display:flex;gap:8px;flex-wrap:wrap">${PL.q || PL.lugar ? `<button type="button" class="btn sm pri" data-act="igo" data-key="${esc(tok)}">${ic("map")}Cómo llegar</button>` : ""}<button type="button" class="btn sm" data-act="ipin" data-key="${esc(tok)}">📌 ${PL.q ? "Cambiar lugar" : "Marcar lugar exacto"}</button></div></div>`;
    if (markName) {
      h += `<span class="lbl">Revisión${ctx ? "" : " · inventario de " + esc(tcase(own))}</span>
        <div class="mkbig"><button type="button" class="si${m?.e === "si" ? " on" : ""}" data-act="msi">${ic("check")}Presente</button><button type="button" class="no${m?.e === "no" ? " on" : ""}" data-act="mno">${ic("x")}No está</button></div>`;
      if (m?.e === "si") h += `<span class="lbl">Estado físico</span><div class="cond">${["B", "R", "M"].map((c) => `<button type="button" class="${c}${m.c === c ? " on" : ""}" data-act="cond" data-c="${c}"><i></i>${CONDN[c]}</button>`).join("")}</div>`;
      h += `<span class="lbl">Observaciones</span><textarea class="note" id="shNote" maxlength="400" placeholder="${m ? "Ej. le falta una pata, está en la bodega…" : "Primero marca si está o no está"}" ${m ? "" : "disabled"}>${esc(m?.n || "")}</textarea>`;
      if (m) h += `<div class="tiny" style="margin-top:6px">${m.pending ? "Por enviar · " : ""}Marcado ${m.by ? "por " + esc(m.by) + " " : ""}${m.at ? "el " + esc(fdt(m.at)) : ""}</div>`;
    } else {
      h += `<div class="card" style="background:var(--mansoft);border-color:transparent;color:var(--man);margin-top:10px"><b>No está en el resguardo de ${esc(tcase(ctx))}</b><div style="font-size:.88rem;margin-top:2px">En la lista maestra aparece a nombre de ${esc(tcase(own))}.</div></div>
        <button type="button" class="btn pri blk" style="margin-top:10px" data-act="takeit">${ic("swap")}Trasladar a ${esc(tcase(ctx))} y marcar ✓</button>`;
    }
    h += `<button type="button" class="btn blk" style="margin-top:12px" data-act="bjfrom">${ic("archive")}Proponer baja de este bien</button>`;
    h += `<span class="lbl">Fotos${ph ? " (" + ph + ")" : ""}</span><div class="bj-mot ph-tipo">${C.FOTO_TIPOS.map((t) => `<button type="button" class="${(U.phTipo || "general") === t[0] ? "on" : ""}" data-act="phtipo" data-k="${t[0]}">${t[1]}</button>`).join("")}</div><div class="photos" id="shPh" style="margin-top:8px"><button type="button" class="ph-add" data-act="addph">${ic("camera")}Tomar foto</button></div><input type="file" accept="image/*" capture="environment" id="shFile" hidden>`;
    const kv = S.inv.h.map((hd, j) => (j === K.MB || j === K.DS || j === K.RC || !cell(r, j) ? "" : `<dt>${esc(cap(hd.toLowerCase()))}</dt><dd>${esc(cell(r, j))}</dd>`)).join("");
    h += `<span class="lbl">Datos del bien</span><dl class="kv">${kv}</dl>`;
    const out = Object.entries(S.moves.out).filter(([, o]) => o[tok]).map(([from, o]) => ({ from, to: o[tok].to, t: o[tok].t }));
    if (out.length) h += `<span class="lbl">Traslados hechos en este teléfono</span><ul class="hist">${out.map((x) => `<li>${ic("swap")}<span>${esc(tcase(x.from))} → ${esc(tcase(x.to))} · ${esc(fdt(x.t))}</span></li>`).join("")}</ul>`;
    h += `<button type="button" class="btn blk" style="margin-top:14px" data-act="trf">${ic("swap")}Trasladar a otro resguardante</button><div id="shTrf"></div>`;
    box.innerHTML = h;
    noteEl = box.querySelector("#shNote");
    if (noteEl) noteEl.addEventListener("change", saveNote);
    fillPhotos(box.querySelector("#shPh"), tok);
    box.querySelector("#shFile").onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return; e.target.value = "";
      try { await C.addPhoto(tok, f, { tipo: U.phTipo || "general", wm: SET.wm !== false }); FX.hit("ok"); snack("Foto guardada" + (navigator.onLine ? ". Se sube al portal." : ". Se sube cuando haya internet."), { icon: "camera" }); sheet.redraw(); }
      catch (er) { snack("No se pudo guardar la foto.", { bad: true }); }
    };
    box.dataset.tok = tok; box.dataset.ctx = ctx; box.dataset.mn = markName || "";
  }, { onclose: () => { saveNote(); resumeScanSoon(); } });
}
async function fillPhotos(el, tok) {
  if (!el) return;
  const locals = await C.localPhotos(tok); const seen = new Set();
  const urls = [];
  for (const f of locals) { seen.add(f.fid); urls.push({ src: f.data, pend: !f.sent, tipo: f.tipo }); }
  const srv = (S.fotos[tok]?.list || []).filter((f) => !seen.has(f.id));
  for (const f of srv) urls.push({ id: f.id, tipo: f.tipo });
  if (!el.isConnected) return;
  urls.forEach((u, i) => {
    const d = document.createElement("button"); d.type = "button"; d.className = "ph"; d.style.animationDelay = i * 50 + "ms";
    const im = document.createElement("img"); im.alt = "Foto " + (i + 1); d.append(im);
    if (u.pend) d.insertAdjacentHTML("beforeend", "<em>Por enviar</em>"); else if (u.tipo && u.tipo !== "general") d.insertAdjacentHTML("beforeend", "<em>" + esc((C.FOTO_TIPOS.find((t) => t[0] === u.tipo) || [0, ""])[1]) + "</em>");
    if (u.src) im.src = u.src; else if (navigator.onLine) C.serverPhoto(tok, u.id).then((x) => { im.src = x; u.src = x; }).catch(() => {}); else d.insertAdjacentHTML("beforeend", "<em>Sin internet</em>");
    d.onclick = () => lightbox(urls, i);
    el.append(d);
  });
}
function lightbox(urls, i) {
  const lb = document.createElement("div"); lb.className = "lb";
  const draw = () => { lb.innerHTML = `<img alt="" src="${esc(urls[i].src || "")}"><button class="x" type="button" aria-label="Cerrar">${ic("x")}</button><div class="n">${i + 1} de ${urls.length}${urls.length > 1 ? " · desliza para ver más" : ""}</div>`; lb.querySelector(".x").onclick = () => closeLayer("lb"); };
  draw(); topLayer(lb);
  let x0 = null;
  lb.addEventListener("pointerdown", (e) => (x0 = e.clientX));
  lb.addEventListener("pointerup", (e) => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; if (Math.abs(dx) > 50 && urls.length > 1) { i = (i + (dx < 0 ? 1 : -1) + urls.length) % urls.length; draw(); } else if (e.target === lb) closeLayer("lb"); });
  pushLayer("lb", () => lb.remove());
}
function transferPanel(tok, ctx) {
  const box = $("shTrf"); if (!box) return;
  const names = C.resNames(); const cur = C.rawOwner(tok);
  box.innerHTML = `<div class="trf"><div class="srch">${ic("search")}<input id="tq" placeholder="Busca o escribe el nombre" autocomplete="off" aria-label="Nuevo resguardante"></div><div class="plm" id="tlst"></div><div id="tconf"></div></div>`;
  const q = box.querySelector("#tq"), lst = box.querySelector("#tlst"), conf = box.querySelector("#tconf");
  const pick = (nv) => {
    if (nv === cur) { conf.innerHTML = `<p class="err">Ya está en el resguardo de esa persona.</p>`; return; }
    lst.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.n === nv));
    conf.innerHTML = `<div class="trc"><span class="a">${esc(tcase(C.nm(cur)))}</span>${ic("arrow")}<span class="a">${esc(tcase(nv))}</span></div>${names.includes(nv) ? "" : `<p class="tiny">«${esc(nv)}» no está en la lista: se agregará como nuevo resguardante.</p>`}<div class="row"><button class="btn pri" type="button" id="tgo">${ic("swap")}Trasladar marbete ${esc(mbOf(tok))}</button></div>`;
    conf.querySelector("#tgo").onclick = () => { C.move(tok, nv, ctx || C.nm(cur)); FX.hit("whoosh"); snack("Marbete " + mbOf(tok) + " trasladado a " + tcase(nv), { icon: "swap" }); sheet.redraw(); };
    conf.scrollIntoView({ behavior: FX.motion ? "smooth" : "auto", block: "nearest" });
  };
  const draw = () => {
    const t = C.norm(q.value.trim());
    const list = names.filter((n) => n !== cur && (!t || C.norm(n).includes(t))).slice(0, 60);
    const typed = C.clean(q.value).toUpperCase();
    lst.innerHTML = list.map((n) => `<button type="button" data-n="${esc(n)}">${av(n)}<span>${esc(tcase(n))}</span></button>`).join("") + (typed && !list.length && typed.length > 3 ? `<button type="button" data-n="${esc(typed)}">${ic("plus")}<span>Usar «${esc(typed)}»</span></button>` : "");
    lst.querySelectorAll("button").forEach((b) => (b.onclick = () => pick(b.dataset.n)));
  };
  q.oninput = draw; draw(); setTimeout(() => q.focus(), 80);
  box.scrollIntoView({ behavior: FX.motion ? "smooth" : "auto", block: "start" });
}
function keyEntry() {
  const inScan = !$("scan").hidden; if (inScan) pauseScan();
  sheet.open((box) => {
    box.innerHTML = `<div class="sh-head"><div class="t"><div class="sh-d" style="font-size:1.25rem">Teclear el número de marbete</div><div class="tiny">${U.view === "per" || (inScan && SC.mode === "inv") ? "Se marca presente en el inventario de " + esc(tcase(inScan ? SC.name : U.cur)) : "Para consultar un artículo"}</div></div><button type="button" class="sh-x" data-act="close" aria-label="Cerrar">${ic("x")}</button></div>
      <form class="keyin" id="kf"><input id="kin" inputmode="numeric" autocomplete="off" placeholder="730065" aria-label="Número de marbete"><button class="btn pri" type="submit">${ic("arrow")}</button></form><div class="err" id="kerr"></div>`;
    const f = box.querySelector("#kf"), inp = box.querySelector("#kin");
    f.onsubmit = (e) => {
      e.preventDefault(); const code = C.parseCode(inp.value) || C.clean(inp.value);
      if (!code) { box.querySelector("#kerr").textContent = "Escribe un número de marbete."; return; }
      const tok = C.findTok(code);
      if (!tok && !(inScan ? SC.mode === "inv" : U.view === "per")) { box.querySelector("#kerr").textContent = "El marbete " + code + " no está en la lista maestra."; FX.hit("err"); inp.select(); return; }
      closeThen("sheet", () => processCode(code, inScan ? "scan" : "manual"));
    };
    setTimeout(() => inp.focus(), 120);
  }, { onclose: resumeScanSoon });
}

/* =================== PROCESAR UN CÓDIGO =================== */
function processCode(code, src) {
  if (G.on && $("scan").hidden) return guidedCode(code);
  const inScan = !$("scan").hidden;
  let tok = C.findTok(code), via = false;
  const roomMode = inScan ? SC.mode === "room" : U.view === "room";
  const roomName = roomMode ? (inScan ? SC.name : U.cur) : "";
  let ctx = roomMode ? "" : inScan ? (SC.mode === "inv" ? SC.name : "") : U.view === "per" || U.view === "sum" ? U.cur : "";
  if (!tok) {                                           // ¿será un número de serie?
    const ser = C.findBySerial(code);
    if (ser.length) {
      const own = ctx ? ser.filter((t) => C.owner(t) === ctx) : [];
      if (ser.length === 1) { tok = ser[0]; via = true; }
      else if (own.length === 1) { tok = own[0]; via = true; }
      else { serialPick(code, ser, ctx, src); return { k: "multi" }; }
    }
  }
  let r, away = "";
  if (roomMode && tok) { if (C.areaKey(tok) === roomName) ctx = C.owner(tok); else away = C.areaKey(tok); }
  if (!tok) r = { k: "unknown", code };
  else if (away) r = { k: "look", tok, own: C.owner(tok), away };
  else {
    const own = C.owner(tok);
    if (!ctx) r = { k: "look", tok, own };
    else if (own !== ctx) r = { k: "other", tok, own };
    else {
      const m = C.getMark(ctx, tok);
      if (m?.e === "si") r = { k: "already", tok };
      else if (SET.auto || src === "manual") { C.markTo(ctx, tok, "si"); r = { k: "marked", tok, prev: m }; }
      else r = { k: "confirm", tok };
    }
  }
  r.ctx = ctx; r.src = src; if (via) r.via = true; if (roomMode) r.room = roomName;
  FX.hit({ marked: "ok", already: "soft", confirm: "soft", look: "soft", other: "warn", unknown: "err" }[r.k]);
  if (inScan) scanResult(r); else appResult(r);
  return r;
}
function serialPick(code, toks, ctx, src) {
  FX.hit("warn"); if (!$("scan").hidden) pauseScan();
  const own = ctx ? toks.filter((t) => C.owner(t) === ctx) : [];
  const pend = own.filter((t) => !C.getMark(ctx, t));
  const list = (own.length ? (pend.length ? pend : own) : toks).slice(0, 12);
  const ttl = own.length ? `${fmtN(own.length)} bienes de esta persona tienen esa serie` : `${fmtN(toks.length)} bienes tienen esa serie`;
  SC.pickSrc = src;
  sheet.open((box) => {
    box.innerHTML = `<div class="sh-head"><div class="t"><div class="sh-mb"><span class="disp">${esc(code)}</span></div><div class="sh-d">${ttl}</div></div><button type="button" class="sh-x" data-act="close" aria-label="Cerrar">${ic("x")}</button></div>
      <p class="muted">Elige cuál es. ${own.length ? (pend.length ? "Solo se muestran los que aún no revisas." : "") : "Ninguno es de esta persona: se muestran con su resguardante."}${toks.length > list.length ? " Se muestran los primeros " + list.length + "." : ""}</p>
      <div class="serpick">${list.map((t) => { const m = ctx ? C.getMark(ctx, t) : null; return `<button type="button" class="li" data-act="pickser" data-key="${esc(t)}"><span class="mb">${esc(mbOf(t))}</span><span class="t"><span>${esc(descOf(t))}</span><small>${esc(tcase(C.owner(t)))}${m?.e === "si" ? " · ya presente" : m?.e === "no" ? " · no está" : ""}</small></span>${ic("chev")}</button>`; }).join("")}</div>`;
  }, { onclose: () => { if (!$("scan").hidden) resumeScanSoon(); } });
}
function appResult(r) {
  if (r.k === "marked") {
    snack("✓ " + mbOf(r.tok) + " presente" + (r.via ? " · por serie" : ""), { action: "Deshacer", onAction: () => undoMark(r.ctx, r.tok, r.prev) });
    const el = document.querySelector(`.it[data-key="${CSS.escape(r.tok)}"]`);
    if (el) { el.scrollIntoView({ behavior: FX.motion ? "smooth" : "auto", block: "center" }); el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash"); }
  } else if (r.k === "already") snack(mbOf(r.tok) + " ya estaba registrado ✓", { icon: "check" });
  else if (r.k === "unknown") unknownSheet(r.code, r.ctx);
  else { openItem(r.tok, r.ctx || r.own); if (r.via) setTimeout(() => snack("Encontrado por su número de serie", { icon: "scan", ms: 2200 }), 400); }
}
function unknownSheet(code, ctx) {
  sheet.open((box) => {
    box.innerHTML = `<div class="sh-head"><div class="t"><div class="sh-mb"><span class="disp">${esc(code)}</span></div><div class="sh-d">Este código no está en la lista maestra</div></div><button type="button" class="sh-x" data-act="close" aria-label="Cerrar">${ic("x")}</button></div>
      <p class="muted">${ctx ? "Puedes anotarlo como sobrante en el inventario de " + esc(tcase(ctx)) + " para revisarlo después en el portal." : "Revisa que el número esté bien escrito."}</p>
      <div class="row">${ctx ? `<button class="btn warn" type="button" data-act="extra" data-code="${esc(code)}">${ic("tag")}Anotar como sobrante</button>` : ""}<button class="btn" type="button" data-act="close">Cerrar</button></div>`;
  });
}

/* =================== ESCÁNER =================== */
const SC = { mode: "inv", name: "", stream: null, det: null, timer: 0, last: { k: "", at: 0 }, hist: [], n: 0, torch: false, zoom: 1, wake: null, run: false, paused: false, cv: null, cx: null, r: null };
async function openScan(mode) {
  if (!$("scan").hidden) return;
  FX.unlock();
  SC.mode = mode; SC.name = mode === "inv" || mode === "room" ? U.cur : ""; SC.last = { k: "", at: 0 }; SC.hist = []; SC.n = 0; SC.t0 = Date.now(); SC.paused = false; SC.r = null;
  const sc = $("scan"); sc.hidden = false; sc.classList.remove("lock", "w", "e", "flash"); metaTheme("#000000");
  pushLayer("scan", closeScan);
  $("st").textContent = mode === "room" ? scase(SC.name) : mode === "inv" ? tcase(SC.name) : "Consultar un marbete";
  $("ss").textContent = mode === "room" ? "Escanea los marbetes de este salón, sean de quien sean" : mode === "inv" ? "Escanea los marbetes de este resguardo" : "Escanea para ver de quién es";
  $("shist").hidden = true; $("shist").innerHTML = ""; $("spend").hidden = true; $("spend").innerHTML = ""; SC.seen = new Map(); SC.aimN = 0;
  scanProg(); scanHint();
  try { SC.wake = await navigator.wakeLock?.request("screen"); } catch (e) { SC.wake = null; }
  if (!navigator.mediaDevices?.getUserMedia) { scanFail("Este navegador no permite usar la cámara."); return; }
  try {
    // más resolución = más detalle en marbetes chicos o lejanos (el lector solo usa la parte del recuadro)
    SC.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 }, frameRate: { ideal: 30 } }, audio: false });
  } catch (e) { scanFail(e.name === "NotAllowedError" ? "No hay permiso para usar la cámara. Actívalo en los ajustes del navegador." : "No se pudo abrir la cámara (" + (e.message || e.name) + ")."); return; }
  if ($("scan").hidden) { SC.stream.getTracks().forEach((t) => t.stop()); SC.stream = null; return; }
  const vid = $("vid"); vid.srcObject = SC.stream; try { await vid.play(); } catch (e) {}
  const tr = SC.stream.getVideoTracks()[0]; const caps = tr.getCapabilities ? tr.getCapabilities() : {};
  $("storch").hidden = !caps.torch; SC.torch = false; $("storch").classList.remove("on");
  try { const adv = {}; if ((caps.focusMode || []).includes("continuous")) adv.focusMode = "continuous"; if ((caps.exposureMode || []).includes("continuous")) adv.exposureMode = "continuous"; if (Object.keys(adv).length) await tr.applyConstraints({ advanced: [adv] }); } catch (e) {}
  SC.dark = 0; SC.pi = 0; SC.wbusy = false; scanWorker();
  SC.zoomMax = caps.zoom ? Math.min(caps.zoom.max, 3) : 1; SC.zoom = 1; $("szoom").hidden = !(SC.zoomMax > 1.4); $("szoom").textContent = "1×";
  if (!SC.det && "BarcodeDetector" in window) { try { const f = await BarcodeDetector.getSupportedFormats(); if (f.includes("qr_code")) { const want = ["qr_code", "code_128", "code_39", "code_93", "ean_13", "ean_8", "upc_a", "upc_e", "itf", "codabar", "data_matrix", "pdf417"].filter((x) => f.includes(x)); SC.det = new BarcodeDetector({ formats: want }); } } catch (e) {} }
  SC.run = true; tick();
}
function closeScan() {
  dropLayer("scan");
  SC.run = false; clearTimeout(SC.timer);
  if (SC.stream) { SC.stream.getTracks().forEach((t) => t.stop()); SC.stream = null; }
  try { SC.wake && SC.wake.release(); } catch (e) {} SC.wake = null;
  $("vid").srcObject = null; $("scan").hidden = true; metaTheme();
  if (SC.n && (SC.mode === "inv" || SC.mode === "room")) {
    let falta = -1; try { const sm = SC.mode === "room" ? C.areaSummary(SC.name) : C.summaryOf(SC.name); falta = sm.pend.length; } catch (e) {}
    const min = (Date.now() - (SC.t0 || Date.now())) / 60000, rate = min >= 1 && SC.n >= 5 ? Math.round(SC.n / min) : 0;
    snack(SC.n + (SC.n === 1 ? " marbete registrado" : " marbetes registrados") + (rate ? ` (${rate} por minuto)` : "") + (falta > 0 ? ` · faltan ${fmtN(falta)}${rate ? `, unos ${Math.max(1, Math.round(falta / rate))} min más` : ""}` : falta === 0 ? " · ¡ya no falta nada!" : ""), { icon: "check" });
  }
  refresh();
}
function pauseScan() { SC.paused = true; }
let resT = 0;
function resumeScanSoon() { clearTimeout(resT); resT = setTimeout(() => { SC.paused = false; if (!$("scan").hidden) scanProg(); }, 350); }
$("sx").onclick = () => closeLayer("scan");
$("skey").onclick = () => keyEntry();
$("sphoto").onclick = () => takeScanPhoto();
$("sprog").onclick = () => scanPending("");
$("sprog").onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); scanPending(""); } };
/* pellizcar para acercar y doble toque para 2× (si la cámara tiene zoom) */
(() => {
  const el = $("scan"), pts = new Map(); let d0 = 0, z0 = 1, lastTap = 0, pend = 0;
  const skip = (t) => t.closest("button, .sc-card, .sc-pend, .sc-top, input");
  el.addEventListener("pointerdown", (e) => { if (skip(e.target)) return; pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()]; d0 = Math.hypot(a[0] - b[0], a[1] - b[1]); z0 = SC.zoom || 1; } });
  el.addEventListener("pointermove", (e) => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2 && d0 && SC.zoomMax > 1.05) { const [a, b] = [...pts.values()], z = z0 * (Math.hypot(a[0] - b[0], a[1] - b[1]) / d0); clearTimeout(pend); pend = setTimeout(() => setZoom(z), 40); } });
  const up = (e) => { if (!pts.has(e.pointerId)) return; const was = pts.size; pts.delete(e.pointerId); if (was === 1 && !d0) { const n = Date.now(); if (n - lastTap < 320 && SC.zoomMax > 1.05) { setZoom(SC.zoom > 1.05 ? 1 : Math.min(2, SC.zoomMax)); FX.hit("tap"); lastTap = 0; } else lastTap = n; } if (!pts.size) d0 = 0; };
  el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up);
})();
$("storch").onclick = async () => { try { SC.torch = !SC.torch; if (!SC.torch) SC.torchOff = true; await SC.stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: SC.torch }] }); $("storch").classList.toggle("on", SC.torch); FX.hit("tap"); } catch (e) {} };
$("szoom").onclick = () => { setZoom(SC.zoom > 1.05 ? 1 : Math.min(2, SC.zoomMax)); FX.hit("tap"); };
document.addEventListener("visibilitychange", async () => {
  if ($("scan").hidden) return;
  if (document.hidden) { SC.run = false; clearTimeout(SC.timer); }
  else { if (SC.stream && !SC.run) { SC.run = true; tick(); } try { SC.wake = await navigator.wakeLock?.request("screen"); } catch (e) {} }
});
/* v10: ¿el QR quedó dentro del recuadro? Se traduce de píxeles del video a la pantalla (el video llena la pantalla recortado) */
function vidMap() {
  const vid = $("vid"), vw = vid.videoWidth, vh = vid.videoHeight, r = vid.getBoundingClientRect(); if (!vw || !r.width) return null;
  const s = Math.max(r.width / vw, r.height / vh); return { s, ox: r.left + (r.width - vw * s) / 2, oy: r.top + (r.height - vh * s) / 2, vw, vh };
}
/* v22: el lector trabaja en segundo plano y alterna tres vistas del cuadro:
   c = el recuadro y su orilla a buena resolución · z = solo el recuadro, sin reducir (marbetes lejanos) · f = toda la imagen (por si el QR quedó fuera) */
const SCAN_PASSES = ["c", "z", "c", "f"];
function scanWorker() {
  if (SC.wk !== undefined) return;
  try { SC.wk = new Worker("qrworker.js"); SC.wk.onmessage = (e) => scanGot(e.data); SC.wk.onerror = () => { SC.wk = null; SC.wbusy = false; }; } catch (e) { SC.wk = null; }
}
function grab(pass) {
  const vid = $("vid"), vw = vid.videoWidth, vh = vid.videoHeight; if (!vw) return null;
  let sx = 0, sy = 0, sw = vw, sh = vh, k = Math.min(1, 960 / Math.max(vw, vh));
  if (pass !== "f") {
    const m = vidMap(), fr = document.querySelector(".sc-frame")?.getBoundingClientRect();
    if (m && fr && fr.width) {
      const cx = (fr.left + fr.width / 2 - m.ox) / m.s, cy = (fr.top + fr.height / 2 - m.oy) / m.s;
      const side = Math.min(vw, vh, (fr.width / m.s) * (pass === "z" ? 1.05 : 1.7));
      sx = Math.max(0, Math.min(vw - side, cx - side / 2)); sy = Math.max(0, Math.min(vh - side, cy - side / 2)); sw = sh = side;
      k = Math.min(1, (pass === "z" ? 760 : 680) / side);
    }
  }
  const w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
  if (!SC.cv) { SC.cv = document.createElement("canvas"); SC.cx = SC.cv.getContext("2d", { willReadFrequently: true }); }
  if (SC.cv.width !== w || SC.cv.height !== h) { SC.cv.width = w; SC.cv.height = h; }
  SC.cx.drawImage(vid, sx, sy, sw, sh, 0, 0, w, h);
  const img = SC.cx.getImageData(0, 0, w, h);
  if (pass === "c") { const d = img.data; let t = 0, n = 0; for (let i = 0; i < d.length; i += 4 * 97) { t += d[i] + d[i + 1] + d[i + 2]; n++; } scanLight(t / (n * 3)); }
  return { img, ox: sx, oy: sy, k, pass };
}
// el lector ve un QR pero no lo descifra: se dice qué hacer (o se acerca solo si la cámara tiene zoom)
function scanAim(d) {
  if (!d || !d.seen) { SC.aimN = Math.max(0, (SC.aimN || 0) - 1); return; }
  SC.aimN = (SC.aimN || 0) + 1; if (SC.aimN < 7 || Date.now() - (SC.aimAt || 0) < 3200) return;
  const t = $("stip"); if (!t || !t.hidden) return;
  let msg;
  if (d.span > 0.8) msg = "Aléjate un poco: el código no cabe completo";
  else if (d.ms < 3.2) { if (SC.zoomMax > 1.4 && SC.zoom < 2) { setZoom(Math.min(2, SC.zoomMax)); msg = "Acerqué la imagen para leer mejor"; } else msg = "Acércate un poco al marbete"; }
  else msg = (SC.aimK = (SC.aimK || 0) + 1) % 2 ? "Mantén el celular quieto un momento" : "Si brilla, inclina un poco el celular";
  SC.aimAt = Date.now(); SC.aimN = 0; t.textContent = msg; t.hidden = false; clearTimeout(t._h); t._h = setTimeout(() => { t.hidden = true; t.textContent = "Acomoda el QR dentro del recuadro"; }, 2400);
}
async function setZoom(z) {
  if (!SC.stream) return; z = Math.max(1, Math.min(SC.zoomMax || 1, z)); SC.zoom = z;
  try { await SC.stream.getVideoTracks()[0].applyConstraints({ advanced: [{ zoom: z }] }); } catch (e) {}
  $("szoom").textContent = (Math.round(z * 10) / 10) + "×"; $("szoom").classList.toggle("on", z > 1.05);
}
/* foto nítida: la cámara del celular toma la foto a máxima resolución y se busca el QR en varias partes de la imagen */
let photoW = null;
function photoJob(img, sx, sy, sw, sh, max) {
  return new Promise((ok) => {
    const k = Math.min(1, max / Math.max(sw, sh)), w = Math.max(1, Math.round(sw * k)), h = Math.max(1, Math.round(sh * k));
    const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
    const d = g.getImageData(0, 0, w, h);
    if (!photoW) { try { photoW = new Worker("qrworker.js"); } catch (e) { photoW = false; } }
    if (!photoW) { ok(window.QRDec ? window.QRDec.decode(d) : null); return; }
    const id = Math.random(); const on = (e) => { if (e.data.id !== id) return; photoW.removeEventListener("message", on); ok(e.data.txt); };
    photoW.addEventListener("message", on); photoW.postMessage({ id, w, h, buf: d.data.buffer, ox: 0, oy: 0, k: 1 }, [d.data.buffer]);
  });
}
async function scanFromPhoto(file) {
  $("sres").innerHTML = `<div class="sc-res r-info"><div class="sc-busy"><i></i><span><b>Buscando el QR en la foto…</b><br><small>Esto tarda unos segundos</small></span></div></div>`;
  let img;
  try { img = await createImageBitmap(file); } catch (e) { img = await new Promise((ok, bad) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => ok(im); im.onerror = bad; im.src = u; }).catch(() => null); }
  if (!img) { scanPhotoFail(); return; }
  const W = img.width, H = img.height, m = Math.min(W, H), jobs = [[W / 2 - m * 0.3, H / 2 - m * 0.3, m * 0.6, m * 0.6, 1100], [W / 2 - m * 0.45, H / 2 - m * 0.45, m * 0.9, m * 0.9, 1400], [0, 0, W, H, 1600], [W / 2 - m * 0.18, H / 2 - m * 0.18, m * 0.36, m * 0.36, 900]];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) jobs.push([(W * i) / 4, (H * j) / 4, W / 2, H / 2, 1200]);
  for (const [sx, sy, sw, sh, mx] of jobs) {
    const txt = await photoJob(img, Math.max(0, sx), Math.max(0, sy), Math.min(sw, W), Math.min(sh, H), mx);
    if (txt && C.parseCode(txt)) { SC.seen && SC.seen.delete(C.findTok(C.parseCode(txt)) || "x" + C.parseCode(txt)); FX.hit("ok"); onCode(txt, "qr_code", true); resumeScanSoon(); return; }
  }
  scanPhotoFail();
}
function scanPhotoFail() {
  $("sres").innerHTML = `<div class="sc-res r-err"><div class="rhead"><span class="rico">${ic("x")}</span><span class="t"><b>No encontré un QR en la foto</b><small>Acércate para que el marbete ocupe buena parte de la foto y que no tenga reflejo.</small></span></div><div class="row"><button class="btn pri" type="button" data-act="sphoto">${ic("camera")}Otra foto</button><button class="btn" type="button" data-act="key">${ic("kbd")}Teclear número</button></div></div>`;
  resumeScanSoon();
}
function takeScanPhoto() {
  const f = document.createElement("input"); f.type = "file"; f.accept = "image/*"; f.setAttribute("capture", "environment");
  pauseScan(); f.onchange = () => { const x = f.files && f.files[0]; if (x) scanFromPhoto(x); else resumeScanSoon(); };
  window.addEventListener("focus", () => { if (!f.files || !f.files.length) resumeScanSoon(); }, { once: true }); f.click();
}
/* lo que falta por revisar, sin salir del escáner */
function scanPending(q) {
  const p = $("spend"); if ((SC.mode !== "inv" && SC.mode !== "room") || !S.inv) return;
  const sm = SC.mode === "room" ? C.areaSummary(SC.name) : C.summaryOf(SC.name), nz = (x) => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const qq = nz(q || ""), list = sm.pend.filter((t) => !qq || nz(mbOf(t) + " " + descOf(t)).includes(qq)).slice(0, 150);
  if (p.hidden) { p.innerHTML = `<div class="ph"><b>Faltan ${fmtN(sm.pend.length)}</b><button type="button" data-act="spendx" aria-label="Cerrar lista">${ic("x")}</button></div><input type="search" id="spq" placeholder="Buscar en lo que falta" autocomplete="off"><div class="pl"></div>`; p.hidden = false; pauseScan(); p.querySelector("#spq").oninput = (e) => scanPending(e.target.value); }
  p.querySelector(".ph b").textContent = sm.pend.length ? "Faltan " + fmtN(sm.pend.length) : "¡No falta nada!";
  p.querySelector(".pl").innerHTML = list.map((t) => `<button type="button" data-act="sitem" data-key="${esc(t)}"><span class="mb">${esc(mbOf(t))}</span><span>${esc(descOf(t))}${SC.mode === "room" ? `<small>${esc(tcase(C.owner(t) || ""))}</small>` : metaOf(t) ? `<small>${esc(metaOf(t))}</small>` : ""}</span></button>`).join("") || `<p style="padding:14px;opacity:.75">${sm.pend.length ? "Nada coincide con la búsqueda." : "Todo está revisado."}</p>`;
}
// poca luz: si hay linterna, se sugiere prenderla
function scanLight(avg) {
  SC.dark = avg < 55 ? (SC.dark || 0) + 1 : 0;
  const t = $("stip"); if (!t || $("storch").hidden || SC.torch) return;
  if (SC.dark === 25 && !SC.torchOff) { SC.torch = true; SC.stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: true }] }).then(() => { $("storch").classList.add("on"); t.textContent = "Prendí la linterna porque hay poca luz"; t.hidden = false; clearTimeout(t._h); t._h = setTimeout(() => { t.hidden = true; t.textContent = "Acomoda el QR dentro del recuadro"; }, 3000); }).catch(() => { SC.torch = false; }); return; }
  if (SC.dark === 25) { t.textContent = "Hay poca luz: prende la linterna"; t.hidden = false; clearTimeout(t._h); t._h = setTimeout(() => { t.hidden = true; t.textContent = "Acomoda el QR dentro del recuadro"; }, 3500); }
}
function scanJs() {
  if (SC.wbusy || SC.paused || !SC.run) return;
  const vid = $("vid"); if (vid.readyState < 2) return;
  const g = grab(SCAN_PASSES[SC.pi++ % SCAN_PASSES.length]); if (!g) return;
  if (SC.wk) {
    SC.wbusy = true; SC.wpass = g.pass; const id = (SC.wid = (SC.wid || 0) + 1);
    clearTimeout(SC.wt); SC.wt = setTimeout(() => { SC.wbusy = false; }, 2000);
    try { SC.wk.postMessage({ id, w: g.img.width, h: g.img.height, buf: g.img.data.buffer, ox: g.ox, oy: g.oy, k: g.k }, [g.img.data.buffer]); } catch (e) { SC.wbusy = false; SC.wk = null; }
  } else if (window.QRDec) {
    const txt = window.QRDec.decode(g.img), l = txt && window.QRDec.loc ? window.QRDec.loc() : null;
    scanGot({ txt, loc: l ? { x: g.ox + l.x / g.k, y: g.oy + l.y / g.k } : null, sync: true });
  }
}
function scanGot(r) {
  if (!r.sync) { clearTimeout(SC.wt); SC.wbusy = false; }
  if (!SC.run || SC.paused) return;
  if (r.txt) { const where = framePos(r.loc ? [r.loc] : null); if (where === "out") misframed(r.txt); else onCode(r.txt, "qr_code", true); }
  else scanAim(r.diag);
  if (!r.sync) scanJs(); // en cuanto termina uno, ya va por el siguiente cuadro
}
// bien puesto = el centro del QR cae dentro del recuadro (con un poco de holgura)
function framePos(pts) {
  const m = vidMap(), fr = document.querySelector(".sc-frame")?.getBoundingClientRect(); if (!m || !fr || !pts || !pts.length) return null;
  const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length, cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
  const x = m.ox + cx * m.s, y = m.oy + cy * m.s, tol = fr.width * 0.18;
  return x >= fr.left - tol && x <= fr.right + tol && y >= fr.top - tol && y <= fr.bottom + tol ? "in" : "out";
}
// QR legible pero fuera del recuadro: alerta fuerte (sin repetirse a cada instante) y no se registra
let lastMis = 0;
function misframed(txt) {
  const code = C.parseCode(txt); if (!code) return;
  const key = C.findTok(code) || "x" + code;
  if (SC.last.k === key && Date.now() - SC.last.at < 3000) return; // recién leído: moverlo después no molesta
  if (Date.now() - lastMis < 1300) return; lastMis = Date.now();
  FX.scan("misframe");
  const sc = $("scan"); sc.classList.remove("mis"); void sc.offsetWidth; sc.classList.add("mis");
  const t = $("stip"); if (t) { t.hidden = false; clearTimeout(t._h); t._h = setTimeout(() => { t.hidden = true; sc.classList.remove("mis"); }, 1500); }
}
async function tick() {
  if (!SC.run) return;
  try {
    const vid = $("vid");
    if (!SC.paused && vid.readyState >= 2) {
      let txt = null, fmt = "qr_code", where = null;
      if (SC.det && (SC.mode === "inv" || SC.mode === "room")) { try { const all = (await SC.det.detect(vid)).filter((x) => x.format === "qr_code"); const inn = all.filter((q) => { const b = q.boundingBox; return framePos(q.cornerPoints && q.cornerPoints.length ? q.cornerPoints : b ? [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] : null) !== "out"; }); if (inn.length > 1) { for (const q of inn.slice(0, 8)) onCode(q.rawValue, "qr_code", true); SC.timer = setTimeout(tick, 70); return; } } catch (e) {} }
      if (SC.det) { try { const r = await SC.det.detect(vid); const q = r.find((x) => x.format === "qr_code") || r.find((x) => C.findTok(x.rawValue) || C.findBySerial(x.rawValue).length); if (q) { txt = q.rawValue; fmt = q.format || "qr_code"; if (fmt === "qr_code") { const b = q.boundingBox; where = framePos(q.cornerPoints && q.cornerPoints.length ? q.cornerPoints : b ? [{ x: b.x, y: b.y }, { x: b.x + b.width, y: b.y }, { x: b.x + b.width, y: b.y + b.height }, { x: b.x, y: b.y + b.height }] : null); } } } catch (e) {} }
      if (txt) { if (where === "out") misframed(txt); else onCode(txt, fmt, true); }
      else scanJs(); // el lector propio corre aparte y no espera al siguiente turno
    }
  } catch (e) { console.error(e); }
  SC.timer = setTimeout(tick, SC.det ? 70 : 40);
}
function onCode(txt, fmt, framed) {
  const pl = /#\/mapa\?([^#\s]+)/.exec(String(txt || "")); // letrero QR de una puerta: «estás aquí»
  if (pl && window.Mapa) { const q = new URLSearchParams(pl[1]), k = q.get("k"), v = q.get("v") || ""; if (k && Date.now() - (SC.plAt || 0) > 4000) { SC.plAt = Date.now(); FX.scan("frame"); closeScan(); setTimeout(() => { MP.pending = { kind: k, key: v, here: true }; if (U.view === "mapa" && MP.ctl) { MP.ctl.here(k, v); MP.ctl.focus(k, v); MP.pending = null; } else goView("mapa"); }, 150); } return; }
  if (fmt && fmt !== "qr_code") { const raw = String(txt || "").trim(); if (!C.findTok(raw) && !C.findBySerial(raw).length) return; txt = raw; } // códigos de barras ajenos al inventario se ignoran sin molestar
  const code = fmt && fmt !== "qr_code" ? String(txt) : C.parseCode(txt); if (!code) return;
  const key = C.findTok(code) || "x" + code, now = Date.now();
  SC.seen = SC.seen || new Map(); const t0 = SC.seen.get(key);
  if (t0 && now - t0 < 3000) { SC.seen.set(key, now); SC.last = { k: key, at: now }; return; } // el mismo marbete sigue frente a la cámara
  SC.seen.set(key, now); if (SC.seen.size > 300) SC.seen = new Map([...SC.seen].slice(-150));
  SC.last = { k: key, at: now }; SC.aimN = 0;
  if (framed && (!fmt || fmt === "qr_code")) { FX.scan("frame"); lastFrame = Date.now(); const sc = $("scan"); sc.classList.remove("mis"); $("stip") && ($("stip").hidden = true); }
  processCode(code, "scan");
}
function scanProg() {
  const p = $("sprog"); if (!p) return;
  if ((SC.mode !== "inv" && SC.mode !== "room") || !S.inv) { p.hidden = true; return; }
  const sm = SC.mode === "room" ? C.areaSummary(SC.name) : C.summaryOf(SC.name), tot = sm.own.length, rev = sm.si.length + sm.no.length, pc = pct(rev, tot);
  if (p.hidden || !p.firstElementChild) { p.innerHTML = ring(pc, "", "") + `<span><b>${fmtN(rev)}</b> de ${fmtN(tot)} <em>· ver lo que falta</em></span>`; p.hidden = false; FX.fill(p); }
  else { setRing(p.querySelector(".ring"), pc, ""); p.querySelector("b").textContent = fmtN(rev); }
  return sm;
}
function scanHint() {
  $("sres").innerHTML = `<div class="sc-hint sc-res"><span class="qrani">${ic("scan")}</span><span><b>Apunta al código QR del marbete</b><small>${SC.mode === "inv" || SC.mode === "room" ? "Cada marbete leído se marca presente." : "Verás de quién es y si ya se revisó."}</small></span></div>`;
}
function scanFail(msg) {
  $("sres").innerHTML = `<div class="sc-fail sc-res">${ic("camera")}<p>${esc(msg)}</p><button class="btn pri blk" type="button" data-act="key">${ic("kbd")}Teclear el número de marbete</button></div>`;
}
function lockFx(kind) {
  const sc = $("scan"); sc.classList.remove("lock", "w", "e", "flash"); void sc.offsetWidth;
  sc.classList.add("lock"); if (kind === "w") sc.classList.add("w"); if (kind === "e") sc.classList.add("e"); if (kind === "ok") sc.classList.add("flash");
  clearTimeout(lockFx.t); lockFx.t = setTimeout(() => sc.classList.remove("lock", "w", "e", "flash"), 900);
}
function scanHist(tok, cls) {
  SC.hist = SC.hist.filter((h) => h.tok !== tok); SC.hist.unshift({ tok, cls }); SC.hist = SC.hist.slice(0, 10);
  const h = $("shist"); h.hidden = false;
  h.innerHTML = SC.hist.map((x) => `<button type="button" class="${x.cls}" data-act="sitem" data-key="${esc(x.tok)}"><i></i>${esc(x.tok[0] === "x" ? x.tok.slice(1) : mbOf(x.tok))}</button>`).join("");
}
function scanResult(r) {
  SC.r = r;
  const body = (tok) => { const meta = metaOf(tok); return `<div class="rbody"><span class="t"><span class="mb">${esc(mbOf(tok))}</span><span>${esc(descOf(tok))}</span>${meta ? `<small>${esc(meta)}</small>` : ""}${r.via ? `<small class="via">${ic("scan")}Encontrado por su número de serie</small>` : ""}${SC.mode === "look" || r.away || r.k === "other" ? (() => { const PL = mpPlace(tok); return PL && PL.txt ? `<small class="via">${ic("pin")}Va en: ${esc(PL.txt)}</small>` : ""; })() : ""}</span></div>`; };
  const head = (cls, icn, t, s) => `<div class="rhead"><span class="rico">${ic(icn, icn === "check" || icn === "x" ? "draw" : "")}</span><span class="t"><b>${t}</b><small>${s || ""}</small></span></div>`;
  let h = "";
  if (r.k === "marked" || r.k === "already" || r.k === "confirm") {
    const sm = scanProg(); const rem = sm ? sm.pend.length : 0;
    if (r.k === "marked") { SC.n++; lockFx("ok"); scanHist(r.tok, "si"); }
    else { lockFx(); scanHist(r.tok, r.k === "already" ? "si" : ""); }
    const m = C.getMark(r.ctx, r.tok);
    const cnd = m?.e === "si" ? `<div class="cond" style="margin-top:10px">${["B", "R", "M"].map((c) => `<button type="button" class="${c}${m.c === c ? " on" : ""}" data-act="scond" data-c="${c}"><i></i>${CONDN[c]}</button>`).join("")}</div>` : "";
    if (r.k === "marked") h = `<div class="sc-res r-ok">${head("ok", "check", "Presente", SC.n + " en esta sesión · " + (rem ? fmtN(rem) + " por revisar" : "¡todo revisado!"))}${body(r.tok)}${cnd}<div class="row"><button class="btn sm" type="button" data-act="sundo">${ic("undo")}Deshacer</button><button class="btn sm dan" type="button" data-act="sno">${ic("x")}No está</button><button class="btn sm" type="button" data-act="sphoto">${ic("camera")}Foto</button><button class="btn sm" type="button" data-act="sitem" data-key="${esc(r.tok)}">${ic("info")}Ficha</button></div></div>`;
    else if (r.k === "already") h = `<div class="sc-res r-info">${head("info", "check", "Ya estaba registrado ✓", m?.by ? "Por " + esc(m.by) + (m.at ? " · " + esc(fdt(m.at)) : "") : "")}${body(r.tok)}${cnd}<div class="row"><button class="btn sm" type="button" data-act="sunmark">${ic("undo")}Quitar ✓</button><button class="btn sm" type="button" data-act="sphoto">${ic("camera")}Foto</button><button class="btn sm" type="button" data-act="sitem" data-key="${esc(r.tok)}">${ic("info")}Ficha</button></div></div>`;
    else h = `<div class="sc-res r-info">${head("info", "scan", "¿Está aquí?", "Confirma la revisión")}${body(r.tok)}<div class="row"><button class="btn pri" type="button" data-act="ssi">${ic("check")}Presente</button><button class="btn dan" type="button" data-act="sno">${ic("x")}No está</button></div></div>`;
    if (r.k === "marked" && rem === 0 && sm.own.length && !U.cel.has(r.ctx)) { U.cel.add(r.ctx); setTimeout(() => { FX.confetti({ y: innerHeight * 0.35 }); FX.hit("done"); }, 250); }
  } else if (r.k === "other") {
    lockFx("w"); scanHist(r.tok, "w");
    h = `<div class="sc-res r-warn">${head("warn", "alert", "Está a nombre de otra persona", "Lista maestra: " + esc(tcase(r.own)) + " · puedes pasarlo a " + esc(tcase(r.ctx)))}${body(r.tok)}<div class="row"><button class="btn pri" type="button" data-act="stake">${ic("swap")}Trasladar aquí y marcar ✓</button><button class="btn" type="button" data-act="shint">Omitir</button><button class="btn" type="button" data-act="sitem" data-key="${esc(r.tok)}">Ficha</button></div></div>`;
  } else if (r.k === "unknown") {
    lockFx("e"); scanHist("x" + r.code, "no");
    h = `<div class="sc-res r-err">${head("err", "x", "El marbete " + esc(r.code) + " no está en la lista maestra", r.ctx ? "Puedes anotarlo como sobrante para revisarlo después." : "Revisa que sea un marbete de CONALEP.")}<div class="row">${r.ctx ? `<button class="btn warn" type="button" data-act="extra" data-code="${esc(r.code)}">${ic("tag")}Anotar como sobrante</button>` : ""}<button class="btn" type="button" data-act="shint">Ignorar</button></div></div>`;
  } else {
    lockFx(); const m = C.getMark(r.own, r.tok); scanHist(r.tok, m?.e === "si" ? "si" : m?.e === "no" ? "no" : "");
    h = `<div class="sc-res r-info">${head("info", "user", esc(tcase(r.own)), r.away ? "Registrado en otra área: " + esc(scase(r.away)) : m?.e === "si" ? "Revisado: presente" + (m.at ? " · " + esc(fdt(m.at)) : "") : m?.e === "no" ? "Revisado: no está" : "Todavía sin revisar")}${body(r.tok)}<div class="row">${m?.e !== "si" ? `<button class="btn pri" type="button" data-act="slooksi">${ic("check")}Marcar presente</button>` : ""}<button class="btn" type="button" data-act="sitem" data-key="${esc(r.tok)}">${ic("info")}Ficha, foto o traslado</button>${window.Mapa ? `<button class="btn" type="button" data-act="smap" data-key="${esc(r.tok)}">${ic("map")}Ver en el mapa</button>` : ""}</div></div>`;
  }
  $("sres").innerHTML = h;
}
function scanPhoto(tok) {
  const f = document.createElement("input"); f.type = "file"; f.accept = "image/*"; f.setAttribute("capture", "environment");
  pauseScan();
  f.onchange = async () => { const x = f.files[0]; if (x) { try { await C.addPhoto(tok, x, { tipo: "general", wm: SET.wm !== false }); FX.hit("ok"); snack("Foto guardada · " + mbOf(tok), { icon: "camera" }); } catch (e) { snack("No se pudo guardar la foto.", { bad: true }); } } resumeScanSoon(); };
  window.addEventListener("focus", () => resumeScanSoon(), { once: true });
  f.click();
}

/* =================== CELEBRACIÓN =================== */
function celebrate(name, sm) {
  FX.confetti(); FX.hit("done");
  sheet.open((box) => {
    box.innerHTML = `<div class="sh-head" style="justify-content:flex-end;margin-bottom:-36px;border:0"><button type="button" class="sh-x" data-act="close" aria-label="Cerrar">${ic("x")}</button></div><div style="text-align:center;padding:10px 0 4px">${ring(100, "big", "100<small>%</small>")}<h2 style="margin:16px 0 6px;font-size:1.5rem;letter-spacing:-.02em">¡Revisaste todo!</h2><p class="muted" style="margin:0 auto 16px;max-width:30ch">Los ${fmtN(sm.own.length)} artículos de ${esc(tcase(name))} ya tienen revisión: ${fmtN(sm.si.length)} presentes y ${fmtN(sm.no.length)} que no están.</p></div>
      <button class="btn pri blk" type="button" data-act="celsum">${ic("flag")}Ver resumen y finalizar</button><button class="btn ghost blk" type="button" data-act="close" style="margin-top:6px">Seguir aquí</button>`;
    FX.fill(box);
  });
}

/* =================== ACCIONES (un solo escucha para todo) =================== */
const ctxTok = (el) => el.closest("[data-key]")?.dataset.key;
const A = {
  per: (el) => go("per", el.closest("[data-key]").dataset.key),
  hf: (el) => { U.hf = el.dataset.f; FX.hit("tap"); V.update(); },
  hsort: () => { const o = ["az", "low", "high", "big"]; SET.sort = o[(o.indexOf(SET.sort) + 1) % o.length]; saveSet(); FX.hit("tap"); V.update(); },
  hclr: () => { U.hq = ""; $("hq").value = ""; V.update(); $("hq").focus(); },
  pclr: () => { U.pq = ""; $("pq").value = ""; V.update(); $("pq").focus(); },
  gclr: () => { U.gq = ""; $("gq").value = ""; V.update(); $("gq").focus(); },
  grec: (el) => { U.gq = el.dataset.q; $("gq").value = U.gq; V.update(); },
  install: async () => { if (!deferredInstall) return; deferredInstall.prompt(); try { await deferredInstall.userChoice; } catch (e) {} deferredInstall = null; V.update(); },
  install2: () => { if (deferredInstall) return A.install(); const ios = /iphone|ipad|ipod/i.test(navigator.userAgent); snack(ios ? "En Safari: Compartir → «Agregar a pantalla de inicio»." : "Abre el menú del navegador (⋮) → «Instalar app».", { ms: 5000 }); },
  hidehint: () => { wj("cnlp_hint", 1); $("hInst").innerHTML = ""; },
  pf: (el) => { U.pf = U.pf === el.dataset.f && el.classList.contains("st") ? "all" : el.dataset.f; FX.hit("tap"); V.update(); },
  group: () => { SET.group = !SET.group; saveSet(); FX.hit("tap"); document.querySelector('[data-act="group"]').classList.toggle("on", SET.group); V.update(); snack(SET.group ? "Agrupado por área" : "Lista sin agrupar", { icon: "layers", ms: 1600 }); },
  area: (el) => { const a = el.dataset.key.slice(1); U.collapsed.has(a) ? U.collapsed.delete(a) : U.collapsed.add(a); FX.hit("tap"); V.update(); },
  si: (el) => doMark(ctxTok(el), "si", "toggle", mnOf(ctxTok(el))),
  no: (el) => doMark(ctxTok(el), "no", "toggle", mnOf(ctxTok(el))),
  item: (el) => { if (Date.now() - swiped < 350) return; openItem(ctxTok(el), U.view === "per" || U.view === "sum" ? U.cur : ""); },
  key: () => keyEntry(),
  scaninv: () => openScan("inv"),
  scanroom: () => openScan("room"),
  rooms: () => go("rooms"),
  room: (el) => go("room", el.closest("[data-key]").dataset.key),
  rqclr: () => { U.rq = ""; $("rq").value = ""; V.update(); $("rq").focus(); },
  rf: (el) => { U.rf = el.dataset.f; FX.hit("tap"); V.update(); },
  rmclr: () => { U.mq = ""; $("mq").value = ""; V.update(); $("mq").focus(); },
  rmf: (el) => { U.mf = el.dataset.f; FX.hit("tap"); V.update(); },
  scanlook: () => openScan("look"),
  sum: () => go("sum"),
  queue: () => go("queue"),
  share: () => shareSummary(U.cur),
  acta: () => printActa(U.cur),
  csv: () => downloadCSV(U.cur),
  close: () => sheet.close(),
  celsum: () => closeThen("sheet", () => go("sum")),
  retryboot: () => C.start(),
  // ficha
  msi: () => sheetMark("si"), mno: () => sheetMark("no"),
  cond: (el) => { const b = $("shin"), tok = b.dataset.tok, mn = b.dataset.mn, m = C.getMark(mn, tok); if (!m) return; const c = m.c === el.dataset.c ? "" : el.dataset.c; C.markTo(mn, tok, m.e, { c }); FX.hit("tap"); sheet.redraw(); },
  addph: () => $("shFile").click(),
  trf: (el) => { el.hidden = true; transferPanel($("shin").dataset.tok, $("shin").dataset.ctx); },
  takeit: () => { const b = $("shin"), tok = b.dataset.tok, ctx = b.dataset.ctx; C.move(tok, ctx, ctx); C.markTo(ctx, tok, "si"); FX.hit("stamp"); snack("Trasladado a " + tcase(ctx) + " y marcado ✓", { icon: "swap" }); sheet.redraw(); },
  extra: (el) => { const ctx = !$("scan").hidden ? SC.name : U.cur; C.addExtra(ctx, el.dataset.code); FX.hit("ok"); if (!$("scan").hidden && !$("sheet").open) { $("sres").innerHTML = `<div class="sc-res r-ok"><div class="rhead"><span class="rico">${ic("tag", "draw")}</span><span class="t"><b>Anotado como sobrante</b><small>Marbete ${esc(el.dataset.code)}</small></span></div></div>`; } else { sheet.close(); snack("Sobrante anotado: " + el.dataset.code, { icon: "tag" }); } },
  // escáner
  sphoto: () => takeScanPhoto(),
  spendx: () => { $("spend").hidden = true; $("spend").innerHTML = ""; resumeScanSoon(); },
  igo: (el) => { const tok = el.dataset.key; sheet.close(); if (!$("scan").hidden) closeScan(); setTimeout(() => mpOpen("item", tok, true), 150); },
  ipin: (el) => { const tok = el.dataset.key; sheet.close(); if (!$("scan").hidden) closeScan(); setTimeout(() => mpOpen("itempin", tok, true), 150); },
  smap: (el) => { const tok = el.dataset.key; closeScan(); setTimeout(() => mpOpen("item", tok, false), 120); },
  sundo: () => { const r = SC.r; if (!r) return; undoMark(r.ctx, r.tok, r.prev); SC.n = Math.max(0, SC.n - 1); SC.hist = SC.hist.filter((h) => h.tok !== r.tok); $("sres").innerHTML = ""; scanHint(); scanProg(); SC.last = { k: "", at: 0 }; },
  sunmark: () => { const r = SC.r; if (!r) return; const prev = C.getMark(r.ctx, r.tok); C.markTo(r.ctx, r.tok, null); FX.hit("undo"); scanHint(); scanProg(); snack("Marca quitada · " + mbOf(r.tok), { action: "Deshacer", onAction: () => undoMark(r.ctx, r.tok, prev) }); },
  sno: () => { const r = SC.r; if (!r) return; C.markTo(r.ctx, r.tok, "no"); if (r.k === "marked") SC.n = Math.max(0, SC.n - 1); FX.hit("stamp"); scanHist(r.tok, "no"); scanProg(); $("sres").innerHTML = `<div class="sc-res r-err"><div class="rhead"><span class="rico">${ic("x", "draw")}</span><span class="t"><b>Marcado: no está</b><small>${esc(mbOf(r.tok))} · ${esc(descOf(r.tok))}</small></span></div></div>`; },
  ssi: () => { const r = SC.r; if (!r) return; const prev = C.getMark(r.ctx, r.tok); C.markTo(r.ctx, r.tok, "si"); scanResult({ ...r, k: "marked", prev }); FX.hit("ok"); },
  scond: (el) => { const r = SC.r; if (!r) return; const m = C.getMark(r.ctx, r.tok); if (!m) return; const c = m.c === el.dataset.c ? "" : el.dataset.c; C.markTo(r.ctx, r.tok, m.e, { c }); FX.hit("tap"); el.parentElement.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.c === c)); },
  sphoto: () => { const r = SC.r; if (r?.tok) scanPhoto(r.tok); },
  sitem: (el) => { const tok = el.dataset.key || SC.r?.tok; if (!tok || tok[0] === "x") return; openItem(tok, SC.mode === "inv" ? SC.name : ""); },
  stake: async () => { const r = SC.r; if (!r) return; await C.move(r.tok, r.ctx, r.ctx); await C.markTo(r.ctx, r.tok, "si"); SC.n++; FX.hit("ok"); lockFx("ok"); scanHist(r.tok, "si"); scanProg(); $("sres").innerHTML = `<div class="sc-res r-ok"><div class="rhead"><span class="rico">${ic("check", "draw")}</span><span class="t"><b>Trasladado a ${esc(tcase(r.ctx))} y marcado ✓</b><small>${esc(mbOf(r.tok))} · ${esc(descOf(r.tok))}</small></span></div></div>`; },
  shint: () => { scanHint(); SC.last = { k: "", at: 0 }; },
  slooksi: () => { const r = SC.r; if (!r) return; C.markTo(r.own, r.tok, "si"); FX.hit("stamp"); scanResult(r); },
  // ajustes
  theme: (el, e) => setTheme(el.dataset.t, e),
  sw: (el) => { const k = el.dataset.k; SET[k] = k === "scanTones" || k === "wm" ? SET[k] === false : !SET[k]; saveSet(); FX.hit("tap"); V.update(); },
  tonepick: () => sheet.open((box) => {
    const row = (k) => `<button type="button" class="li tone${SET.tonePack === k ? " on" : ""}" data-act="toneset" data-k="${k}"><span class="t"><b>${esc(TONEN[k])}</b><small>${esc(TONED[k])}</small></span>${SET.tonePack === k ? ic("check") : ic("sound")}</button>`;
    box.innerHTML = `<div class="sh-head"><div class="t"><div class="sh-d" style="font-size:1.25rem">Tonos del escáner</div><div class="tiny">Toca uno para escucharlo; queda elegido. Suenan: bien puesto, fuera del recuadro y presente.</div></div><button type="button" class="sh-x" data-act="close" aria-label="Cerrar">${ic("x")}</button></div><div class="tones">${FX.PACKS.map(row).join("")}</div>`;
  }),
  toneset: (el) => { SET.tonePack = el.dataset.k; saveSet(); A.tonetest(); sheet.redraw(); },
  tonetest: () => { FX.unlock(); const was = FX.scanTones; FX.scanTones = true; FX.scan("frame"); setTimeout(() => FX.scan("misframe"), 900); setTimeout(() => { FX.scan("present"); FX.scanTones = was; }, 1900); snack("Bien puesto · fuera del recuadro · presente", { icon: "scan" }); },
  refreshinv: async () => { if (!navigator.onLine) return snack("Sin internet. Conéctate para actualizar.", { bad: true }); snack("Actualizando…", { icon: "sync", ms: 8000 }); try { if (S.ops.length) await C.sync(); else await C.pull(); snack("Inventario actualizado", { icon: "check" }); } catch (e) { snack(e.message || "No se pudo actualizar", { bad: true }); } refresh(); },
  syncnow: () => { if (!navigator.onLine) return snack("Sin internet. Se enviará al volver la señal.", { bad: true }); C.sync(); },
  qforce: (el) => { const o = S.ops.find((x) => x.id === el.dataset.id); if (o) C.forceMove(o); },
  qretry: (el) => { const o = S.ops.find((x) => x.id === el.dataset.id); if (o) C.retry(o); },
  qdel: (el) => { const o = S.ops.find((x) => x.id === el.dataset.id); if (o) { C.discard(o); snack("Descartado", { icon: "trash" }); } },
  free: async () => { const n = await C.freeSent(); snack(n ? n + " fotos borradas del teléfono (siguen en el portal)" : "No hay fotos que liberar", { icon: "image" }); V.update(); },
  onb: () => showOnb(true),
  logout: () => logoutSheet(),
};
document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]"); if (!el || el.disabled) return;
  const f = A[el.dataset.act]; if (!f) return;
  if (el.tagName === "A") return;
  e.preventDefault(); FX.unlock();
  try { f(el, e); } catch (er) { console.error(er); snack("Algo falló: " + er.message, { bad: true }); }
});
document.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.matches('[role="button"][data-act]')) { e.preventDefault(); e.target.click(); } });
function sheetMark(e) {
  const b = $("shin"), tok = b.dataset.tok, mn = b.dataset.mn; if (!mn) return;
  const prev = C.getMark(mn, tok); const to = prev?.e === e ? null : e;
  const note = $("shNote") && C.clean($("shNote").value);
  C.markTo(mn, tok, to, to && note !== undefined && note !== (prev?.n || "") ? { n: note } : {});
  FX.hit(to ? "stamp" : "undo");
  sheet.redraw();
  const st = $("shin").querySelector(".sh-mb .stamp"); if (st && FX.motion) st.classList.add("thump");
  if (!$("scan").hidden) { scanProg(); if (SC.r?.tok === tok) scanResult({ ...SC.r, k: to === "si" ? "already" : SC.r.k }); }
}
$("tabs").addEventListener("click", (e) => { const t = e.target.closest(".tab"); if (t) tab(t.dataset.tab); });
$("fab").onclick = () => openScan("look");
$("hb").onclick = () => {
  FX.hit("tap");
  if (closeLayer("view")) return;
  const p = stack.pop(); if (p) { U.view = p.view; U.cur = p.cur; mountView("b"); }
};
$("net").onclick = () => { if (S.authLost) showLogin(""); else if (U.view !== "queue") go("queue"); };
$("view").addEventListener("scroll", () => $("hdr").classList.toggle("scrolled", $("view").scrollTop > 4), { passive: true });
/* jalar hacia abajo para actualizar */
(() => {
  const v = $("view"); let y0 = null, d = 0, el = null;
  const okView = () => V === VIEWS.home || V === VIEWS.per || V === VIEWS.queue || V === VIEWS.act || V === VIEWS.sum || V === VIEWS.room || V === VIEWS.rooms;
  v.addEventListener("touchstart", (e) => { y0 = v.scrollTop <= 0 && okView() && e.touches.length === 1 && !e.target.closest(".it-c") ? e.touches[0].clientY : null; d = 0; }, { passive: true });
  v.addEventListener("touchmove", (e) => {
    if (y0 == null) return; d = e.touches[0].clientY - y0;
    if (d <= 0 || v.scrollTop > 0) { if (el) el.style.opacity = "0"; return; }
    if (!el) { el = document.createElement("div"); el.className = "ptr"; el.innerHTML = ic("sync"); v.prepend(el); }
    el.style.opacity = String(Math.min(1, d / 90)); el.style.transform = `translate(-50%, ${Math.min(d * 0.5, 64)}px) rotate(${d * 2}deg)`;
    const arm = d > 90; if (arm !== el.classList.contains("arm")) { el.classList.toggle("arm", arm); if (arm) FX.buzz(8); }
  }, { passive: true });
  v.addEventListener("touchend", async () => {
    if (y0 == null) return; y0 = null; const e2 = el; el = null; if (!e2) return;
    if (d > 90) { e2.classList.add("spin"); await A.refreshinv(); }
    e2.style.opacity = "0"; setTimeout(() => e2.remove(), 300);
  }, { passive: true });
})();
window.addEventListener("resize", () => { if (V?.root) moveInd(); const s = document.querySelector(".segc"); if (s) segInd(s); });

/* lector de códigos USB o Bluetooth (escribe como teclado y termina con Enter) */
const KB = { buf: "", t: 0 };
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.closest && e.target.closest("input,textarea,select,[contenteditable]")) return;
  if (!S.inv || !$("login").hidden || !$("onb").hidden) return;
  const now = performance.now(); if (now - KB.t > 120) KB.buf = ""; KB.t = now;
  if (e.key === "Enter") { if (KB.buf.length >= 3) { const code = C.parseCode(KB.buf) || C.parseCode(KB.buf.replace(/[^A-Za-z0-9]/g, "")); KB.buf = ""; if (code) { e.preventDefault(); if ($("sheet").open && $("scan").hidden) closeThen("sheet", () => processCode(code, "hid")); else processCode(code, $("scan").hidden ? "hid" : "scan"); } } return; }
  if (e.key.length === 1) KB.buf += e.key;
});

/* tema con transición circular */
function setTheme(t, e) {
  if (SET.theme === t) return;
  const apply = () => { SET.theme = t; saveSet(); if (V === VIEWS.more) V.update(); };
  if (!document.startViewTransition || !FX.motion) { apply(); return; }
  const x = e?.clientX ?? innerWidth / 2, y = e?.clientY ?? innerHeight / 2, r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const vt = document.startViewTransition(apply);
  vt.ready.then(() => document.documentElement.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] }, { duration: 520, easing: "cubic-bezier(.65,0,.35,1)", pseudoElement: "::view-transition-new(root)" })).catch(() => {});
}

/* =================== CERRAR SESIÓN =================== */
function logoutSheet() {
  const n = S.ops.length;
  sheet.open((box) => {
    box.innerHTML = `<div class="sh-head"><div class="t"><div class="sh-d" style="font-size:1.25rem">¿Cerrar sesión?</div></div><button type="button" class="sh-x" data-act="close" aria-label="Cerrar">${ic("x")}</button></div>
      <p class="muted">Se borran del teléfono el inventario, las fotos guardadas y la actividad. Lo que ya se envió sigue en el portal.</p>
      ${n ? `<div class="card" style="background:var(--redsoft);color:var(--red);border-color:transparent"><b>Hay ${n} cambios sin enviar.</b> Si cierras sesión ahora se pierden. Mejor conéctate a internet y espera a que diga «Todo enviado».</div>` : ""}
      <div id="loSl"></div>`;
    slider(box.querySelector("#loSl"), n ? "Desliza para salir y perder " + n : "Desliza para cerrar sesión", async () => { closeThen("sheet", async () => { await C.logout(); }); }, "dan");
  });
}

/* =================== ACCESO =================== */
function showLogin(msg) {
  const lg = $("login"); lg.hidden = false; metaTheme("#004536");
  $("lerr").textContent = ""; const n = $("lnote"); n.hidden = !msg; n.textContent = msg || "";
  const last = rj("cnlp_lastu", ""); if (last) { const r = document.querySelector(`input[name="lu"][value="${CSS.escape(last)}"]`); if (r) r.checked = true; }
  if (S.user) { const r = document.querySelector(`input[name="lu"][value="${CSS.escape(S.user)}"]`); if (r) r.checked = true; }
  setTimeout(() => { if (matchMedia("(pointer:fine)").matches) $("lp").focus(); }, 300);
}
$("lcard").onsubmit = async (ev) => {
  ev.preventDefault(); FX.unlock();
  const b = $("lb"), user = document.querySelector('input[name="lu"]:checked')?.value || "Juan Moreno";
  if (!$("lp").value) { $("lerr").textContent = "Escribe tu contraseña."; shake(); return; }
  b.disabled = true; b.querySelector("span").textContent = "Entrando…"; $("lerr").textContent = "";
  try {
    await C.login(user, $("lp").value);
    wj("cnlp_lastu", user); $("lp").value = "";
    FX.hit("ok");
    $("login").animate([{ opacity: 1 }, { opacity: 0, transform: "scale(1.04)" }], { duration: FX.motion ? 380 : 1, easing: "ease-in" }).onfinish = () => { $("login").hidden = true; metaTheme(); };
  } catch (e) { $("lerr").textContent = e.net ? "Sin internet: para entrar la primera vez necesitas conexión." : e.message || "No se pudo entrar."; shake(); FX.hit("err"); }
  b.disabled = false; b.querySelector("span").textContent = "Entrar";
};
function shake() { const c = $("lcard"); c.classList.remove("shake"); void c.offsetWidth; c.classList.add("shake"); }
$("leye").onclick = () => { const p = $("lp"); const show = p.type === "password"; p.type = show ? "text" : "password"; $("leye").innerHTML = ic(show ? "eyeoff" : "eye"); $("leye").setAttribute("aria-label", show ? "Ocultar contraseña" : "Mostrar contraseña"); };

/* =================== GUÍA INICIAL =================== */
function maybeOnboard() { if (rj("cnlp_onb2", 0) !== 1) setTimeout(() => showOnb(false), 500); }
function showOnb(again) {
  const o = $("onb"); let i = 0;
  const slides = [
    { h: "Revisa el inventario persona por persona", p: "Cada bien está a nombre de un resguardante. Elige a uno y revisa uno por uno sus bienes: ✓ si está, ✗ si no está.", ill: `<div class="ill-flow"><span><i>1</i>Elige a la persona</span><span><i>2</i>Marca cada bien</span><span><i>3</i>Revisa el resumen</span><span><i>4</i>Finaliza</span></div>` },
    { h: "Marca con un toque o deslizando", p: "Toca ✓ Está o ✗ No está. O desliza la fila: a la derecha está, a la izquierda no está. Con «Revisar uno por uno» ves un bien a la vez, con botones grandes.", ill: `<div class="ill-card"><div class="bgc"><span>✓</span><span>✗</span></div><div class="fc"><span class="mb">734821</span><span>Escritorio metálico</span></div></div>` },
    { h: "Escanea el QR del marbete", p: "Dentro del resguardo toca Escanear. Cada marbete que lea la cámara queda como presente, con sonido y vibración. Si no lee, puedes teclear el número.", ill: `<div class="ill-phone"><svg class="q" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">${P.scan}</svg><i class="ln"></i></div>` },
    { h: "Sin internet no pasa nada", p: "Todo se guarda en el teléfono y se envía solo al portal cuando vuelve la señal. Arriba ves si ya está «Todo enviado» (o «Al día»). ¿Dudas? Toca la «?» de arriba en cualquier pantalla.", ill: `<div class="ill-cloud"><div class="ph2"><i class="dt"></i><i class="dt"></i><i class="dt"></i></div><svg class="cl" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6">${P.cloudok}</svg></div>` },
  ];
  o.innerHTML = `<button class="onb-skip" type="button" data-o="skip">Saltar</button><div class="onb-track">${slides.map((s) => `<section class="onb-s"><div class="ill">${s.ill}</div><h2>${s.h}</h2><p>${s.p}</p></section>`).join("")}</div><div class="onb-dots">${slides.map(() => "<i></i>").join("")}</div><button class="btn pri blk" type="button" data-o="next"></button><button class="btn ghost blk onb-g" type="button" data-o="guide">${ic("help")}Ver la guía completa</button>`;
  o.hidden = false;
  const draw = () => { o.querySelectorAll(".onb-s").forEach((s) => (s.style.transform = `translateX(${-i * 100}%)`)); o.querySelectorAll(".onb-dots i").forEach((d, k) => d.classList.toggle("on", k === i)); o.querySelector('[data-o="next"]').innerHTML = i < slides.length - 1 ? "Siguiente " + ic("arrow") : "Empezar " + ic("check"); o.querySelector(".onb-g").hidden = i < slides.length - 1; };
  const shut = () => { wj("cnlp_onb2", 1); o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FX.motion ? 300 : 1 }).onfinish = () => { o.hidden = true; o.innerHTML = ""; }; };
  pushLayer("onb", shut); // el botón Atrás del celular cierra la presentación en vez de salir de la app
  const done = () => { dropLayer("onb"); wj("cnlp_onb2", 1); o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FX.motion ? 300 : 1 }).onfinish = () => { o.hidden = true; o.innerHTML = ""; }; };
  o.onclick = (e) => { const b = e.target.closest("[data-o]"); if (!b) return; FX.hit("tap"); if (b.dataset.o === "skip") done(); else if (b.dataset.o === "guide") { done(); setTimeout(() => go("help"), 320); } else if (i < slides.length - 1) { i++; draw(); } else done(); };
  let x0 = null; const tr = o.querySelector(".onb-track");
  tr.onpointerdown = (e) => (x0 = e.clientX);
  tr.onpointerup = (e) => { if (x0 == null) return; const dx = e.clientX - x0; x0 = null; if (dx < -40 && i < slides.length - 1) i++; else if (dx > 40 && i > 0) i--; draw(); };
  draw();
}

/* =================== v5: CONSEJOS, AYUDA, REVISIÓN GUIADA Y ACCIONES EN GRUPO =================== */
const TIPS = rj("cnlp_tips", {});
const tipOn = (id) => SET.tips !== false && !TIPS[id];
const tipHTML = (id, icn, html) => (tipOn(id) ? `<div class="tipbar" data-tipid="${id}">${ic(icn || "bulb")}<div class="t">${html}</div><button type="button" data-act="tipx" data-id="${id}">Entendido</button></div>` : "");
const hx = (t) => String(t || "").replace(/<[^>]+>/g, " ");

/* tarjeta «Empieza aquí» de la pantalla de inicio */
function startState() {
  const lg = S.log;
  return [!!rj("cnlp_opened", 0), lg.some((e) => ["si", "no", "bulk", "mv"].includes(e.k)), lg.some((e) => e.k === "fin")];
}
function startCard() {
  const box = $("hStart"); if (!box) return;
  if (rj("cnlp_start", 0) === 1) { box.innerHTML = ""; return; }
  const st = startState(), done = st.filter(Boolean).length;
  if (done === 3) { wj("cnlp_start", 1); box.innerHTML = ""; return; }
  const sig = st.join("");
  if (box.dataset.sig === sig && box.firstElementChild) return; box.dataset.sig = sig;
  const rows = [["Abre a una persona", "Toca su nombre en la lista de abajo."], ["Marca tu primer bien", "✓ Está o ✗ No está. O escanea su QR."], ["Termina y finaliza", "Con «Terminar» ves el resumen y finalizas."]];
  box.innerHTML = `<section class="start"><div class="start-h"><div><b>Empieza aquí</b><small>${done} de 3 pasos</small></div><button type="button" class="start-x" data-act="startx" aria-label="Ocultar">${ic("x")}</button></div>
    <ol>${rows.map(([t, d], i) => `<li class="${st[i] ? "ok" : i === st.indexOf(false) ? "now" : ""}"><span class="n">${st[i] ? ic("check") : i + 1}</span><span class="t"><b>${t}</b><small>${d}</small></span></li>`).join("")}</ol>
    <button type="button" class="btn sm blk" data-act="help">${ic("help")}Ver cómo funciona todo</button></section>`;
}

/* ---------- pantalla de ayuda ---------- */
VIEWS.help = {
  root: false,
  head: () => ({ t: "Ayuda y guía", s: "Cómo funciona todo", back: true }),
  mount(pg) {
    const AY = window.AYUDA || { flujo: [], app: [], faq: [], glosario: [] };
    this.q = "";
    pg.innerHTML = `<section class="hhero"><h1>¿Cómo funciona?</h1><p>Revisar el inventario son 4 pasos. Abajo hay un tema para cada cosa que puedes hacer.</p>
      <ol class="flow">${AY.flujo.map((f) => `<li><span class="n">${f.n}</span><div><b>${f.t}</b><p>${f.d}</p></div></li>`).join("")}</ol></section>
      <section class="anat"><h2>Así se ve un bien</h2><div class="anat-d"><div class="it"><div class="it-c"><span class="it-i"><span class="it-top"><span class="mb disp">731962</span></span><span class="it-d">Mesa para computadora</span><span class="it-m">Subjefatura de informática</span></span><div class="it-a"><span class="mk si">${ic("check")}<em>Está</em></span><span class="mk no">${ic("x")}<em>No está</em></span></div></div></div><i class="pt p1">1</i><i class="pt p2">2</i><i class="pt p3">3</i></div>
        <ol class="leg"><li><b class="k">1</b><span>El <b>número de marbete</b>: es el de la etiqueta pegada al bien.</span></li><li><b class="k">2</b><span>Qué es el bien y en qué área está. <b>Tócalo</b> para ver su ficha.</span></li><li><b class="k">3</b><span>Toca <b>Está</b> o <b>No está</b>. También puedes <b>deslizar la fila</b>.</span></li></ol></section>
      <div class="srch hs">${ic("search")}<input id="hsq" type="search" placeholder="Busca: escanear, foto, enviar…" autocomplete="off" aria-label="Buscar en la ayuda"><button class="clr" type="button" data-act="hsclr" aria-label="Borrar" hidden>${ic("x")}</button></div>
      <div id="hsBody"></div>`;
    const q = $("hsq"); q.oninput = () => { this.q = q.value; this.body(false); };
    this.pg = pg; this.body(true);
    if (U.topic) { const id = U.topic; U.topic = ""; setTimeout(() => { const d = pg.querySelector(`details[data-id="${id}"]`); if (d) { d.open = true; d.scrollIntoView({ behavior: FX.motion ? "smooth" : "auto", block: "start" }); } }, 380); }
  },
  update() {},
  body(first) {
    const AY = window.AYUDA, q = C.norm(this.q.trim()).split(" ").filter(Boolean);
    const hit = (txt) => { if (!q.length) return true; const n = C.norm(hx(txt)); return q.every((w) => n.includes(w)); };
    document.querySelector('[data-act="hsclr"]').hidden = !this.q;
    const topics = AY.app.filter((t) => hit([t.t, t.q, t.kw, ...(t.pasos || []), ...(t.tips || [])].join(" ")));
    const faq = AY.faq.filter((f) => f.w !== "portal" && hit(f.q + " " + f.a));
    const glo = AY.glosario.filter(([a, b]) => hit(a + " " + b));
    const open = this.opened || (this.opened = new Set());
    const keep = new Set([...document.querySelectorAll("#hsBody details[open]")].map((d) => d.dataset.id));
    let h = "";
    if (topics.length) h += `<div class="sec"><h2>Temas</h2><span class="tiny">${topics.length}</span></div>` + topics.map((t) => `<details class="acc hacc" data-id="${t.id}"${(q.length && topics.length <= 3) || keep.has(t.id) ? " open" : ""}><summary><span class="hi">${ic(t.i)}</span><span class="tt"><b>${t.t}</b><small>${t.q}</small></span>${ic("chev", "ch")}</summary><div class="hb"><ol>${(t.pasos || []).map((p) => `<li>${p}</li>`).join("")}</ol>${t.tips && t.tips.length ? `<div class="hb-tips">${ic("bulb")}<ul>${t.tips.map((p) => `<li>${p}</li>`).join("")}</ul></div>` : ""}</div></details>`).join("");
    if (faq.length) h += `<div class="sec"><h2>Preguntas frecuentes</h2><span class="tiny">${faq.length}</span></div>` + faq.map((f, i) => `<details class="acc hacc faq" data-id="f${i}"${q.length && faq.length <= 3 ? " open" : ""}><summary><span class="hi q">?</span><span class="tt"><b>${f.q}</b></span>${ic("chev", "ch")}</summary><div class="hb"><p>${f.a}</p></div></details>`).join("");
    if (glo.length) h += `<div class="sec"><h2>Palabras que verás</h2></div><dl class="glo">${glo.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join("")}</dl>`;
    if (!topics.length && !faq.length && !glo.length) h = `<div class="empty">${ic("search")}<b>No encontré «${esc(this.q)}»</b><span>Prueba con otra palabra, por ejemplo: marcar, escanear, foto, enviar, finalizar.</span></div>`;
    if (!q.length) h += `<div class="sec"><h2>Más ayuda</h2></div><div class="set-g"><button type="button" class="set-r" data-act="onb">${ic("book")}<span class="t">Ver la presentación inicial<small>Los 4 pasos en pantallas cortas</small></span>${ic("chev")}</button><button type="button" class="set-r" data-act="tipsreset">${ic("bulb")}<span class="t">Volver a ver los consejos<small>Los avisos azules que explican cada pantalla</small></span></button><a class="set-r" href="/#/ayuda" target="_blank" rel="noopener">${ic("globe")}<span class="t">Ayuda del portal web<small>Para trabajar desde la computadora</small></span>${ic("chev")}</a></div>
      <div class="foot">${MARK()}Inventario CONALEP · versión ${C.VERSION}<br>¿Algo no funciona? Avisa a quien administra el sistema.</div>`;
    $("hsBody").innerHTML = h;
  },
};
/* ayuda corta de la pantalla donde estás */
function helpSheet() {
  const AY = window.AYUDA, p = AY.pantallaApp[U.view] || AY.pantallaApp.home;
  sheet.open((box) => {
    box.innerHTML = `<div class="sh-head"><div class="t"><div class="sh-d" style="font-size:1.25rem">${ic("help")} Ayuda · ${esc(p.t)}</div><div class="tiny">Lo que puedes hacer en esta pantalla</div></div><button type="button" class="sh-x" data-act="close" aria-label="Cerrar">${ic("x")}</button></div>
      <ul class="hl-list">${p.l.map((x) => `<li>${ic("check")}<span>${x}</span></li>`).join("")}</ul>
      <div class="col" style="margin-top:14px"><button type="button" class="btn pri blk" data-act="helptopic" data-id="${p.topic}">${ic("book")}Ver este tema completo</button><button type="button" class="btn blk" data-act="helpfull">${ic("help")}Abrir la guía y las preguntas frecuentes</button></div>`;
  });
}

/* ---------- acciones en grupo (pendientes) ---------- */
function bulkSheet(name, kind) {
  const sm = C.summaryOf(name), n = sm.pend.length;
  if (!n) { snack("No hay bienes pendientes.", { icon: "check" }); return; }
  const si = kind === "si";
  sheet.open((box) => {
    box.innerHTML = `<div class="sh-head"><div class="t"><div class="sh-d" style="font-size:1.25rem">¿Marcar ${n === 1 ? "el bien pendiente" : "los " + n + " pendientes"} como ${si ? "presentes" : "«No están»"}?</div><div class="tiny">${esc(tcase(name))}</div></div><button type="button" class="sh-x" data-act="close" aria-label="Cerrar">${ic("x")}</button></div>
      <p class="muted" style="margin:8px 0 14px">${si ? "Úsalo solo si de verdad viste que todo está en su lugar." : "Úsalo cuando ya revisaste y lo que falta es porque no estaba."} Se puede deshacer con el botón que aparece abajo.</p>
      <div class="row"><button type="button" class="btn ${si ? "pri" : "dan"}" data-act="bulkgo" data-k="${kind}">${ic(si ? "check" : "x")}Sí, marcar ${n}</button><button type="button" class="btn" data-act="close">Cancelar</button></div>`;
  });
}
async function bulkDo(name, kind) {
  const toks = C.summaryOf(name).pend; if (!toks.length) return;
  const prevs = await C.markMany(name, toks, kind);
  FX.hit("stamp"); FX.buzz && FX.buzz(20);
  snack(toks.length + (kind === "si" ? " marcados como presentes" : " marcados como «No están»"), { icon: kind === "si" ? "check" : "x", action: "Deshacer", onAction: async () => { await C.restoreMany(name, prevs); FX.hit("undo"); }, ms: 7000 });
}
function perMenu() {
  const name = U.cur, sm = C.summaryOf(name), n = sm.pend.length;
  sheet.open((box) => {
    box.innerHTML = `<div class="sh-head"><div class="t"><div class="sh-d" style="font-size:1.25rem">Más acciones</div><div class="tiny">${esc(tcase(name))}</div></div><button type="button" class="sh-x" data-act="close" aria-label="Cerrar">${ic("x")}</button></div>
      <div class="set-g" style="margin-top:8px">
        <button type="button" class="set-r" data-act="menugo" data-g="guided"${n ? "" : " disabled"}>${ic("list")}<span class="t">Revisar uno por uno<small>${n ? "Un bien a la vez, con botones grandes" : "No queda nada pendiente"}</small></span>${ic("chev")}</button>
        <button type="button" class="set-r" data-act="menugo" data-g="bulksi"${n ? "" : " disabled"}>${ic("check")}<span class="t">Marcar los pendientes como presentes<small>${n ? n + " bienes · con confirmación" : "No queda nada pendiente"}</small></span></button>
        <button type="button" class="set-r" data-act="menugo" data-g="bulkno"${n ? "" : " disabled"}>${ic("x")}<span class="t">Marcar los pendientes como «No están»<small>${n ? n + " bienes · con confirmación" : "No queda nada pendiente"}</small></span></button>
        <button type="button" class="set-r" data-act="menugo" data-g="group">${ic("layers")}<span class="t">${SET.group ? "Quitar agrupación por área" : "Agrupar los bienes por área"}<small>Para revisar salón por salón</small></span></button>
        <button type="button" class="set-r" data-act="menugo" data-g="share">${ic("share")}<span class="t">Compartir el resumen<small>Por WhatsApp o correo</small></span></button>
        <button type="button" class="set-r" data-act="menugo" data-g="helpscr">${ic("help")}<span class="t">Ayuda de esta pantalla</span>${ic("chev")}</button>
      </div>`;
  });
}

/* =================== REVISIÓN GUIADA (un bien a la vez) =================== */
const G = { on: false, name: "", list: [], i: 0, sticky: false, lock: false, sig: "" };
const SRC = window.SpeechRecognition || window.webkitSpeechRecognition;
const VO = { on: false, rec: null, listening: false, speaking: false, quiet: 0, bad: 0, fail: 0, pre: "", heard: "", gen: 0, sayId: 0, wake: null, timer: 0, area: "", said: 0 };
function guidedOpen(name) {
  const sm = C.summaryOf(name);
  if (!sm.own.length) { snack("Esta persona no tiene bienes.", { bad: true }); return; }
  if (!sm.pend.length) { snack("No queda nada pendiente. Mira el resumen.", { icon: "flag" }); return; }
  G.name = name; G.i = 0; G.sticky = false; G.lock = false; G.sig = "";
  G.list = sm.pend.slice().sort((a, b) => (areaOf(a) || "").localeCompare(areaOf(b) || "", "es") || mbOf(a).localeCompare(mbOf(b), "es", { numeric: true }));
  G.on = true; FX.unlock(); FX.hit("whoosh");
  const el = $("guide"); el.hidden = false; el.classList.remove("out");
  el.innerHTML = `<div class="g-top"><button class="gb" type="button" data-act="gclose" aria-label="Cerrar la revisión guiada">${ic("x")}</button><div class="g-t"><b>${esc(hname(name))}</b><small>Revisión uno por uno</small></div>${SRC ? `<button class="gb gvoice" type="button" data-act="gvoice" aria-pressed="false" aria-label="Revisar con la voz, manos libres">${ic("mic")}</button>` : ""}<button class="gb" type="button" data-act="ghelp" aria-label="Ayuda">${ic("help")}</button></div>
    <div class="g-prog"><div class="g-bar"><i></i></div><div class="g-pn" id="gPn"></div></div>
    <div class="g-stage" id="gStage"></div>
    <div class="g-voice" id="gVoice" role="status" aria-live="polite" hidden></div>
    <div class="g-btns" id="gBtns"><button type="button" class="gno" data-act="gno">${ic("x")}<span>No está</span></button><button type="button" class="gsi" data-act="gsi">${ic("check")}<span>Está</span></button></div>
    <div class="g-sec" id="gSec"></div><div class="g-key tiny" id="gKey">Teclado: → está · ← no está · espacio salta</div>`;
  pushLayer("guide", guidedClose);
  gdraw(true);
  if (SET.voice && SRC) voiceStart(true);
}
function guidedClose() { dropLayer("guide"); voiceOff(null, true); G.on = false; const el = $("guide"); el.hidden = true; el.innerHTML = ""; refresh(); }
function gAdvance() {
  const L = G.list, ok = (t) => !C.getMark(G.name, t);
  let j = -1;
  for (let k = G.i + 1; k < L.length; k++) if (ok(L[k])) { j = k; break; }
  if (j < 0) for (let k = 0; k < G.i; k++) if (ok(L[k])) { j = k; break; }
  G.i = j < 0 ? L.length : j; G.sticky = false;
}
// muestra u oculta los controles de la revisión guiada; si ya se cerró, no hace nada
const gShow = (on, key) => { const set = (id, v) => { const e = $(id); if (e) e.hidden = !v; }; set("gBtns", on); set("gSec", on); set("gKey", on && key); };
function gdraw(first) {
  if (!G.on) return;
  const name = G.name, sm = C.summaryOf(name), tot = sm.own.length, rev = sm.si.length + sm.no.length;
  let tok = G.list[G.i];
  if (tok && !G.sticky && !G.lock && C.getMark(name, tok)) { gAdvance(); tok = G.list[G.i]; }
  const m = tok ? C.getMark(name, tok) : null;
  const sig = [tok || "fin", m?.e || "", m?.c || "", rev, tot].join("|");
  const pc = pct(rev, tot);
  $("gPn").innerHTML = `<b>${fmtN(rev)}</b> de ${fmtN(tot)} revisados · ${sm.pend.length ? (sm.pend.length === 1 ? "queda 1" : "quedan " + fmtN(sm.pend.length)) : "¡todo revisado!"}`;
  document.querySelector(".g-bar i").style.width = pc + "%";
  if (sig === G.sig && !first) return;
  if (G.lock && !first) return;
  const was = G.sig.split("|")[0]; G.sig = sig;
  const stage = $("gStage");
  if (!tok) { // terminó
    gShow(false, false);
    stage.innerHTML = `<div class="g-done"><div class="g-ring">${ring(100, "big", "100<small>%</small>")}</div><h2>${sm.pend.length ? "Lista esta ronda" : "¡Revisaste todo!"}</h2><p class="muted">${sm.pend.length ? "Quedan " + fmtN(sm.pend.length) + " pendientes." : "Los " + fmtN(tot) + " bienes de " + esc(tcase(name)) + " ya tienen revisión: " + sm.si.length + " presentes y " + sm.no.length + " que no están."}</p>
      <button type="button" class="btn pri blk" data-act="gsum">${ic("flag")}Ver resumen y finalizar</button><button type="button" class="btn ghost blk" data-act="gclose" style="margin-top:6px">Cerrar</button></div>`;
    FX.fill(stage); if (was !== "fin") { FX.confetti(); FX.hit("done"); if (!first && VO.on) voiceAnnounce(null); }
    return;
  }
  gShow(true, matchMedia("(pointer:fine)").matches);
  const r = C.row(tok), meta = metaOf(tok), ar = areaOf(tok), imp = cell(r, K.IM);
  const idx = G.list.indexOf(tok) + 1;
  const stampH = m?.e === "si" ? `<span class="stamp si">Presente</span>${m.c === "R" ? '<span class="stamp c-r">Regular</span>' : m.c === "M" ? '<span class="stamp c-m">Malo</span>' : ""}` : m?.e === "no" ? '<span class="stamp no">No está</span>' : "";
  const html = `<div class="g-card${m ? " " + m.e : ""}" id="gCard"><div class="g-area">${ic("pin")}<span>${ar ? esc(scase(ar)) : "Sin área"}</span></div>
    <div class="g-mbl">Marbete</div><div class="g-mb disp">${esc(mbOf(tok))}</div><div class="g-d">${esc(descOf(tok))}</div>${meta ? `<div class="g-m">${esc(meta)}</div>` : ""}
    <div class="g-st">${stampH}</div>${m?.e === "si" ? `<div class="cond g-cond">${["B", "R", "M"].map((c) => `<button type="button" class="${c}${m.c === c ? " on" : ""}" data-act="gcond" data-c="${c}"><i></i>${CONDN[c]}</button>`).join("")}</div>` : ""}
    <div class="g-n tiny">Bien ${idx} de ${fmtN(G.list.length)}${C.photoCount(tok) ? " · " + ic("camera") + " " + C.photoCount(tok) : ""}${m?.n ? " · " + ic("note") + " con nota" : ""}</div></div>`;
  const prevCard = $("gCard");
  const put = () => { stage.innerHTML = html; const c = $("gCard"); if (c && FX.motion && !first) c.animate([{ transform: "translateX(36px) scale(.95)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 300, easing: "cubic-bezier(.16,1,.3,1)" }); gswipe(); };
  if (prevCard && !first && G.dir && FX.motion) { const d = G.dir; G.dir = 0; prevCard.animate([{ transform: "translateX(0)", opacity: 1 }, { transform: `translateX(${d * 120}%) rotate(${d * 9}deg)`, opacity: 0 }], { duration: 230, easing: "ease-in" }).finished.then(put).catch(put); } else put();
  if (!first && VO.on && was !== tok) voiceAnnounce(tok);
  const sec = $("gSec");
  sec.innerHTML = `<button type="button" data-act="gprev"${G.i === 0 ? " disabled" : ""}>${ic("back")}<span>Anterior</span></button>${m ? `<button type="button" data-act="gclear">${ic("undo")}<span>Quitar marca</span></button>` : `<button type="button" data-act="gskip">${ic("skip")}<span>Saltar</span></button>`}<button type="button" data-act="gscan">${ic("scan")}<span>Escanear</span></button><button type="button" data-act="gphoto">${ic("camera")}<span>Foto</span></button><button type="button" data-act="gitem">${ic("note")}<span>Ficha</span></button>`;
  const bs = $("gBtns"); bs.querySelector(".gsi").classList.toggle("on", m?.e === "si"); bs.querySelector(".gno").classList.toggle("on", m?.e === "no");
}
function gswipe() {
  const c = $("gCard"); if (!c) return; let st = null;
  c.addEventListener("pointerdown", (e) => { if (G.lock || e.target.closest("button")) return; st = { x: e.clientX, y: e.clientY, id: e.pointerId, dx: 0, on: false }; });
  c.addEventListener("pointermove", (e) => {
    if (!st || e.pointerId !== st.id) return; const dx = e.clientX - st.x, dy = e.clientY - st.y;
    if (!st.on) { if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { st = null; return; } if (Math.abs(dx) < 10) return; st.on = true; try { c.setPointerCapture(e.pointerId); } catch (er) {} }
    st.dx = dx; c.style.transform = `translateX(${dx}px) rotate(${dx / 22}deg)`; c.classList.toggle("sw-r", dx > 0); c.classList.toggle("sw-l", dx < 0);
    const armed = Math.abs(dx) > 90; if (armed !== !!st.armed) { st.armed = armed; if (armed) FX.buzz(8); }
  });
  const end = (e) => { if (!st || e.pointerId !== st.id) return; const s = st; st = null; if (!s.on) return; c.style.transform = ""; c.classList.remove("sw-r", "sw-l"); if (Math.abs(s.dx) > 90) gmark(s.dx > 0 ? "si" : "no"); };
  c.addEventListener("pointerup", end); c.addEventListener("pointercancel", end);
}
function gmark(e, cn) {
  if (!G.on || G.lock) return; const tok = G.list[G.i]; if (!tok) return;
  const cur = C.getMark(G.name, tok);
  if (e === "si" && cn) { if (cur?.e !== "si" || cur.c !== cn) C.markTo(G.name, tok, "si", { c: cn }); }
  else if (cur?.e !== e) C.markTo(G.name, tok, e);
  FX.hit("stamp"); G.lock = true; G.dir = e === "si" ? 1 : -1;
  const c = $("gCard"); if (c && FX.motion) { c.classList.add(e === "si" ? "pop-si" : "pop-no"); }
  const go2 = () => { gAdvance(); G.sig = ""; G.lock = false; gdraw(false); };
  setTimeout(go2, FX.motion ? 380 : 0);
}
function gskip() {
  const L = G.list, ok = (t) => !C.getMark(G.name, t), cur = L[G.i];
  const others = L.filter((t) => t !== cur && ok(t));
  if (!others.length) { snack("Es el único que queda. Márcalo o cierra.", { icon: "info" }); return; }
  G.dir = -1; gAdvance(); G.sig = ""; gdraw(false);
}
function guidedCode(code) {
  const tok = C.findTok(code);
  if (!tok) { FX.hit("err"); snack("El marbete " + code + " no está en la lista maestra.", { bad: true }); return; }
  if (C.owner(tok) !== G.name) { FX.hit("warn"); snack(mbOf(tok) + " es de " + tcase(C.owner(tok)) + ", no de esta persona.", { icon: "alert" }); return; }
  if (!G.list.includes(tok)) G.list.push(tok);
  G.i = G.list.indexOf(tok); G.sticky = true;
  C.markTo(G.name, tok, "si"); FX.hit("ok"); G.dir = 1; G.sig = ""; setTimeout(() => { gAdvance(); G.sig = ""; gdraw(false); }, FX.motion ? 450 : 0); gdraw(false);
  snack("✓ " + mbOf(tok) + " presente", { action: "Deshacer", onAction: () => { C.markTo(G.name, tok, null); G.i = G.list.indexOf(tok); G.sticky = true; G.sig = ""; gdraw(false); } });
}

/* =================== v8: revisión con la voz, manos libres =================== */
// Lee en voz alta cada bien y escucha «está», «no está», «siguiente», «anterior», «repite», «malo», «regular»…
// Solo funciona donde el navegador sabe escuchar (Chrome en Android y en computadora). Si no, el botón no aparece.
const vnorm = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9ñ ]+/g, " ").replace(/\s+/g, " ").trim();
function voiceParse(txt) {
  const w = vnorm(txt).split(" ").filter(Boolean), has = (...a) => a.some((x) => w.includes(x)), ph = " " + w.join(" ") + " ";
  if (!w.length) return null;
  if (has("pausa", "detente", "deten", "detener", "silencio", "basta", "parar", "apagar")) return { k: "stop" };
  if (has("repite", "repetir", "repitelo", "repiteme") || ph.includes(" otra vez ") || ph.includes(" de nuevo ")) return { k: "repeat" };
  const c = has("malo", "mala", "danado", "dañado", "roto", "rota", "descompuesto", "deteriorado") ? "M" : has("regular", "maso") ? "R" : has("bueno", "buena", "buen") ? "B" : "";
  const no = has("falta", "faltante", "ausente", "perdido", "extraviado", "negativo", "tampoco") || (has("no") && !ph.includes(" no se "));
  if (no) return { k: "mark", e: "no" };
  const si = has("esta", "presente", "si", "aqui", "ok", "okay", "listo", "correcto", "afirmativo", "existe", "claro", "exacto");
  if (si || c) return { k: "mark", e: "si", c };
  if (has("anterior", "atras", "regresa", "regresar", "retrocede", "vuelve")) return { k: "prev" };
  if (has("siguiente", "salta", "saltar", "omitir", "omite", "despues", "luego", "adelante")) return { k: "skip" };
  return null;
}
function voiceBusy() { return !G.on || ($("sheet") && $("sheet").open) || !$("scan").hidden; }
function voiceUI(state) {
  const b = document.querySelector(".gvoice"), st = $("gVoice"); if (!st) return;
  if (b) { b.classList.toggle("on", VO.on); b.setAttribute("aria-pressed", VO.on ? "true" : "false"); }
  if (!VO.on) { st.hidden = true; st.innerHTML = ""; return; }
  st.hidden = false; st.dataset.s = state;
  const main = state === "say" ? "Leyendo…" : state === "think" ? "Entendido" : "Escuchando…";
  st.innerHTML = `<i class="vp" aria-hidden="true"></i><div><b>${main}</b><span>${state === "say" ? "Espera a que termine" : "Di «está», «no está» o «siguiente»"}</span>${VO.heard ? `<small>Escuché: «${esc(VO.heard)}»</small>` : ""}</div>`;
}
function voiceStopRec() { const r = VO.rec; VO.rec = null; VO.listening = false; if (r) { r.onend = null; r.onresult = null; r.onerror = null; try { r.abort(); } catch (e) {} } }
function voiceSay(txt, done) {
  const ss = window.speechSynthesis, my = ++VO.sayId; let fin = () => {};
  if (!ss || typeof SpeechSynthesisUtterance === "undefined") { VO.speaking = false; done && done(); return; }
  try {
    ss.cancel(); VO.speaking = true; voiceUI("say"); VO.said++;
    const u = new SpeechSynthesisUtterance(txt); u.lang = "es-MX"; u.rate = 1.05;
    try { const vs = ss.getVoices(); const v = vs.find((x) => /^es[-_]MX/i.test(x.lang)) || vs.find((x) => /^es/i.test(x.lang)); if (v) u.voice = v; } catch (e) {}
    let tm = 0, fired = false;
    fin = () => { if (fired) return; fired = true; clearTimeout(tm); if (my !== VO.sayId) return; VO.speaking = false; if (VO.on) voiceUI("listen"); done && done(); };
    u.onend = fin; u.onerror = fin; tm = setTimeout(fin, Math.min(14000, 1800 + txt.length * 85));
    ss.speak(u);
  } catch (e) { VO.speaking = false; done && done(); }
}
function voiceLine(tok) {
  const mb = String(mbOf(tok)), dig = /^\d+$/.test(mb) ? mb.split("").join(", ") : mb.split("").join(" ");
  const d = String(descOf(tok) || "").toLowerCase().replace(/\s+/g, " ").slice(0, 80), ar = areaOf(tok) || "";
  const a = ar && ar !== VO.area ? "Área: " + scase(ar).toLowerCase() + ". " : ""; VO.area = ar;
  return a + "Marbete " + dig + ". " + d + ".";
}
function voiceAnnounce(tok) {
  if (!VO.on) return;
  clearTimeout(VO.timer); voiceStopRec();
  const pre = VO.pre ? VO.pre + " " : ""; VO.pre = "";
  if (!tok) { const sm = C.summaryOf(G.name); voiceSay(pre + (sm.pend.length ? "Terminó esta ronda. Quedan " + sm.pend.length + " pendientes." : "Revisaste todo. Cierra con la firma para finalizar."), () => voiceOff(null, true)); return; }
  voiceSay(pre + voiceLine(tok), () => voiceListen());
}
function voiceListen() {
  if (!VO.on || VO.listening || VO.speaking) return;
  if (!G.on) { voiceOff(null, true); return; }
  clearTimeout(VO.timer);
  if (voiceBusy()) { VO.timer = setTimeout(voiceListen, 700); return; }
  const gen = VO.gen; let rec, got = false, err = "";
  try { rec = new SRC(); } catch (e) { voiceOff("No se pudo iniciar el micrófono en este navegador."); return; }
  rec.lang = "es-MX"; rec.continuous = false; rec.interimResults = false; rec.maxAlternatives = 3;
  rec.onresult = (ev) => { if (gen !== VO.gen) return; got = true; const r = ev.results[ev.results.length - 1], alts = []; for (let i = 0; i < r.length; i++) alts.push(r[i].transcript); VO.quiet = 0; voiceHear(alts); };
  rec.onerror = (ev) => { err = (ev && ev.error) || "error"; };
  rec.onend = () => {
    if (VO.rec === rec) { VO.rec = null; VO.listening = false; }
    if (gen !== VO.gen || !VO.on || got) return;
    if (err === "not-allowed" || err === "service-not-allowed") { voiceOff("Permite el micrófono para usar la voz: toca el candado de la barra del navegador.", false, true); return; }
    if (err === "audio-capture") { voiceOff("No encontré micrófono en este teléfono.", false, true); return; }
    if (err === "network") { voiceOff("En este navegador la voz necesita internet. Sigue con los botones.", false, true); return; }
    if (++VO.quiet >= 6) { voiceOff("Dejé de escuchar porque no hablaste. Toca el micrófono para seguir.", true); return; }
    VO.timer = setTimeout(voiceListen, 250);
  };
  VO.rec = rec; VO.listening = true; voiceUI("listen");
  try { rec.start(); } catch (e) { VO.rec = null; VO.listening = false; if (++VO.fail > 5) { voiceOff("No se pudo usar el micrófono ahora. Sigue con los botones.", false, true); return; } VO.timer = setTimeout(voiceListen, 600); }
}
function voiceHear(alts) {
  VO.heard = (alts[0] || "").slice(0, 60);
  if (voiceBusy()) { VO.timer = setTimeout(voiceListen, 400); return; }
  let cmd = null; for (const a of alts) { cmd = voiceParse(a); if (cmd) break; }
  if (!cmd) {
    FX.hit("warn"); voiceUI("listen");
    if (++VO.bad % 3 === 0) { voiceSay("No te entendí. Di está, no está o siguiente.", () => voiceListen()); return; }
    VO.timer = setTimeout(voiceListen, 200); return;
  }
  VO.bad = 0; VO.fail = 0; voiceUI("think");
  const tok = G.list[G.i];
  if (cmd.k === "stop") { voiceSay("Pausa.", () => voiceOff(null, true)); return; }
  if (cmd.k === "repeat") { VO.area = ""; voiceAnnounce(tok); return; }
  if (cmd.k === "prev") { if (G.i > 0) A.gprev(); else voiceSay("Es el primero.", () => voiceListen()); VO.timer = setTimeout(() => { if (VO.on && !VO.listening && !VO.speaking) voiceListen(); }, 2600); return; }
  if (cmd.k === "skip") { const others = G.list.filter((t) => t !== tok && !C.getMark(G.name, t)); if (!others.length) { voiceSay("Es el único que queda.", () => voiceListen()); return; } gskip(); VO.timer = setTimeout(() => { if (VO.on && !VO.listening && !VO.speaking) voiceListen(); }, 2600); return; }
  if (!tok) { voiceListen(); return; }
  VO.pre = cmd.e === "no" ? "No está." : "Presente" + (cmd.c ? ", " + CONDN[cmd.c].toLowerCase() : "") + ".";
  gmark(cmd.e, cmd.c);
  VO.timer = setTimeout(() => { if (VO.on && !VO.listening && !VO.speaking) voiceListen(); }, 2600);
}
async function voiceStart(auto) {
  if (!SRC) { snack("Este navegador no sabe escuchar. Usa Chrome en Android.", { icon: "info" }); return; }
  if (VO.on) return;
  VO.on = true; VO.gen++; VO.quiet = VO.bad = VO.fail = 0; VO.area = ""; VO.heard = ""; FX.unlock();
  try { VO.wake = await navigator.wakeLock?.request("screen"); } catch (e) { VO.wake = null; }
  if (!VO.on) { try { VO.wake && VO.wake.release(); } catch (e) {} VO.wake = null; return; }
  VO.pre = auto ? "" : "Voz activada. Di está, no está o siguiente.";
  voiceUI("listen"); voiceAnnounce(G.list[G.i]);
}
function voiceOff(msg, keep, forget) {
  const was = VO.on; VO.on = false; VO.gen++; clearTimeout(VO.timer); voiceStopRec(); VO.speaking = false; VO.pre = ""; VO.sayId++;
  try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {}
  try { VO.wake && VO.wake.release(); } catch (e) {} VO.wake = null;
  if (forget || (!keep && was)) { SET.voice = false; saveSet(); }
  voiceUI("off");
  if (msg && was) snack(msg, { icon: "mic" });
}
document.addEventListener("visibilitychange", () => { if (document.hidden && VO.on) voiceOff(null, true); });
document.addEventListener("keydown", (e) => {
  if (!G.on || !$("sheet").hidden && $("sheet").open || !$("scan").hidden) return;
  if (e.target.closest && e.target.closest("input,textarea,select")) return;
  const k = e.key;
  if (k === "ArrowRight" || k === "Enter") { e.preventDefault(); gmark("si"); }
  else if (k === "ArrowLeft") { e.preventDefault(); gmark("no"); }
  else if (k === " " || k === "ArrowDown") { e.preventDefault(); gskip(); }
  else if (k === "ArrowUp" || k === "Backspace") { e.preventDefault(); A.gprev(); }
  else if (k === "Escape") closeLayer("guide");
}, true);

/* =================== v11: asistente de voz — te pregunta artículo por artículo =================== */
// La app pregunta en voz alta «Artículo 730, 390: silla de paleta. ¿Se encuentra?» y marca según lo que respondas.
// Entiende respuestas naturales: «sí, aquí está», «no lo encuentro», «está pero roto», «luego lo busco», «¿dónde está?»,
// «repite», «el anterior», «deshaz», «ve al 730390», «nota: le falta una pata», «¿cuántos faltan?», «pausa», «termina».
const VA = { on: false, kind: "per", ctx: "", list: [], i: 0, rec: null, listening: false, speaking: false, paused: false, gen: 0, sayId: 0, quiet: 0, bad: 0, log: [], area: "", wake: null, timer: 0, heard: "", got: "", done: 0 };
const vaName = (tok) => (VA.kind === "room" ? C.owner(tok) : VA.ctx);
const vaPend = () => VA.list.filter((t) => !C.getMark(vaName(t), t));
const vaTok = () => VA.list[VA.i];
function vaSpokenMb(tok) {
  const mb = String(mbOf(tok));
  if (/^\d{6}$/.test(mb)) return mb.slice(0, 3) + ", " + mb.slice(3);
  if (/^\d+$/.test(mb)) return mb.length > 4 ? mb.replace(/(\d{3})(?=\d)/g, "$1, ") : mb;
  return mb.split("").join(" ");
}
function vaDesc(tok) { let d = String(descOf(tok) || "").replace(/\s+/g, " ").trim(); if (d.length > 70) d = d.slice(0, 70).replace(/\s+\S*$/, ""); return d.toLowerCase(); }
/* @@VZ-BEGIN */
// v13: lenguaje natural para la revisión por voz. Entiende números dictados («siete tres cero… » = 730…),
// cientos de formas de decir sí, no y el estado del artículo, tolera errores del reconocedor («encontre» ~ «encontré»)
// y recuerda lo último que se respondió («lo mismo», «el mismo estado»). Es una función pura: no toca la pantalla.
const VZ_DIG = { cero: "0", uno: "1", dos: "2", tres: "3", cuatro: "4", cinco: "5", seis: "6", siete: "7", ocho: "8", nueve: "9" };
const VZ_STOP = new Set("el la los las un una unos unas de del al a en y o que por para con su sus mi me se lo le les es hay ya no si aqui ahi esta este esa ese lista articulo articulos bien bienes".split(" "));
const VZ_QSTOP = new Set([...VZ_STOP, "cuantos", "cuantas", "cuanto", "cuanta", "faltan", "falta", "quedan", "queda", "llevo", "llevamos", "tengo", "tienen", "tiene", "son", "por", "revisar", "revisado", "revisados", "pendientes", "pendiente", "dime", "dame", "cuales", "cual", "muestrame", "busca", "buscar", "encuentra"]);
function vzLev(a, b) { // distancia de edición (0 = igual, 1 = una letra de diferencia)
  if (a === b) return 0; if (Math.abs(a.length - b.length) > 1) return 2;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) { const cur = [i]; for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
  return prev[b.length];
}
// ¿la frase normalizada trae x? Una palabra suelta de 5 letras o más tolera una letra de error.
function vzHas(T, ws, x) {
  if (x.includes(" ")) return (" " + T + " ").includes(" " + x + " ");
  if (ws.includes(x)) return true;
  return x.length >= 5 && ws.some((z) => z.length >= 5 && vzLev(z, x) <= 1);
}
// ¿el texto del artículo (hay) incluye las palabras de q? (el orden no importa; «silla» ~ «sillas»)
function vzMatch(hay, q) {
  const hw = String(hay || "").split(" ");
  return String(q || "").split(" ").filter((x) => x.length > 1 && !VZ_STOP.has(x)).every((x) => hw.some((h) => h === x || h.startsWith(x) || (x.length >= 5 && h.length >= 5 && vzLev(h, x) <= 1)));
}
const VZ_BAD = ["malo", "mala", "malos", "malas", "roto", "rota", "rotos", "rotas", "danado", "danada", "danados", "danadas", "descompuesto", "descompuesta", "no sirve", "no sirven", "no funciona", "no funcionan", "no prende", "no enciende", "deteriorado", "deteriorada", "quebrado", "quebrada", "estropeado", "estropeada", "averiado", "averiada", "cojo", "cojea", "sin pata", "sin patas", "rayado", "rayada", "abollado", "abollada", "oxidado", "oxidada", "sucio", "sucia", "pesimo", "pesima", "fatal", "terrible", "hecho pedazos", "se rompio", "partido", "partida", "muerto", "muerta", "pedazos", "se cayo", "tirado", "tirada", "no jala", "no sirve nada"];
const VZ_REG = ["regular", "regulares", "mas o menos", "maso", "desgastado", "desgastada", "gastado", "gastada", "viejo", "vieja", "usado", "usada", "algo gastado", "bastante usado", "con detalles", "a medias", "medio", "funciona a medias", "le falla un poco", "algo roto"];
const VZ_GOOD = ["bueno", "buena", "buenos", "buenas", "buen estado", "perfecto", "perfecta", "excelente", "nuevo", "nueva", "nuevos", "limpio", "limpia", "como nuevo", "funciona", "funciona bien", "en orden", "buenas condiciones", "sirve", "bien conservado", "conservado", "impecable", "muy bien", "bien", "en buen estado", "esta bien"];
const VZ_ABSENT = ["no esta", "no se encuentra", "no se encontro", "no se ve", "no lo veo", "no la veo", "no lo encuentro", "no la encuentro", "no lo encontre", "no la encontre", "no hay", "no aparece", "no existe", "falta", "faltante", "ausente", "perdido", "perdida", "extraviado", "extraviada", "robado", "robada", "se lo llevaron", "se la llevaron", "no esta aqui", "no esta ahi", "ya no esta", "se perdio", "no lo tengo", "no la tengo", "no tenemos", "no tengo", "tampoco", "nop", "nel", "negativo", "no aparecio", "no sale", "no se halla", "no lo hallo", "no la hallo", "desaparecido", "desaparecida", "no esta en su lugar"];
const VZ_YES = ["si", "sii", "siii", "aja", "ajá", "afirmativo", "correcto", "exacto", "claro", "simon", "ok", "okay", "listo", "lista", "ya", "aqui", "ahi", "presente", "esta", "lo tengo", "la tengo", "lo veo", "la veo", "se encuentra", "encontrado", "encontrada", "existe", "aparece", "lo encontre", "la encontre", "aqui esta", "ahi esta", "si esta", "si aparece", "perfecto", "yep", "sip", "asi es", "por supuesto", "confirmo", "confirmado", "de acuerdo", "va", "vale", "sale", "dale", "yes", "si hay", "hay", "aqui lo tengo", "aqui la tengo", "ya lo vi", "ya la vi", "esta aqui", "esta ahi", "si lo tengo", "si la tengo", "si se encuentra", "lo encontre aqui", "encontre", "hallado", "hallada", "lo hallo", "la hallo", "aparecio", "lo encuentro aqui", "si lo encuentro", "aqui esta lo encontre"];
function vaParse(txt, ctx) {
  ctx = ctx || {};
  const base = vnorm(txt); if (!base) return null;
  // «doble cero», «triple tres» → dígitos repetidos; dígitos dictados → «7 3 0»
  const src = base.split(" "), toks = [];
  for (let i = 0; i < src.length; i++) {
    const x = src[i];
    if ((x === "doble" || x === "triple") && VZ_DIG[src[i + 1]] !== undefined) { const d = VZ_DIG[src[i + 1]]; for (let k = 0; k < (x === "doble" ? 2 : 3); k++) toks.push(d); i++; continue; }
    toks.push(VZ_DIG[x] !== undefined ? VZ_DIG[x] : x);
  }
  const T = toks.join(" "), w = toks, has = (...a) => a.some((x) => vzHas(T, w, x)), ph = " " + T + " ";
  // número: la racha de dígitos más larga (4 a 8) es un marbete
  let best = "", cur = "";
  for (const x of toks) { if (/^\d+$/.test(x)) { cur += x; if (cur.length > best.length) best = cur; } else cur = ""; }
  const onlyDigits = /^\d+$/.test(T.replace(/ /g, ""));
  if (best.length >= 4 && best.length <= 8 && (onlyDigits || has("ve", "ir", "busca", "marbete", "brinca", "salta", "vamos", "numero", "al", "el", "dame", "muestra", "ponte", "pasa"))) return { k: "goto", mb: best };
  // notas dictadas
  const nm = txt.match(/^\s*(?:nota|notas|anota|anotar|apunta|apuntar|observacion|observaciones|escribe|escribir|anota que|nota que)\s*:?\s+(?:que\s+)?(.+)$/i);
  if (nm) return { k: "note", note: nm[1].trim() };
  if (has("ayuda", "ayudame", "que puedo decir", "que puedo decirte", "opciones", "comandos", "como funciona", "que entiendes", "que sabes", "instrucciones", "que dices", "que se decir", "como te hablo")) return { k: "help" };
  if (has("pausa", "pausar", "detente", "alto", "espera", "esperate", "silencio", "callate", "para ya", "un momento", "momento")) return { k: "pause" };
  if (has("termina", "terminar", "terminamos", "finaliza", "finalizar", "ya acabe", "ya termine", "ya termine todo", "salir", "cierra", "cerrar", "ya es todo", "eso es todo", "hasta aqui", "basta", "fin", "ya casi acabo")) return { k: "end" };
  if (has("deshaz", "deshacer", "corrige", "corregir", "me equivoque", "equivocacion", "borra", "quita la marca", "no era", "regresalo", "quitalo", "cancela", "cancelar")) return { k: "undo" };
  // buscar por palabras dentro de la lista: «busca la silla», «encuentra monitor»
  const fm = T.match(/^(?:busca|buscar|buscame|encuentra|encuentrame|localiza|localizar|ve a buscar|quiero buscar|donde esta la|donde esta el)\s+(.+)$/);
  if (fm) { const q = fm[1].split(" ").filter((x) => !VZ_QSTOP.has(x) || x.length > 3).join(" ").trim(); if (q) return { k: "find", q }; }
  // ir a un área: «ve al área de sistemas», «estamos en biblioteca», «pasa a la oficina de finanzas»
  const am = T.match(/^(?:ve|vamos|pasa|pasar|cambia|cambiate|ir|estamos|estoy|pasemos|llevame|llevame a|ve a)\s+(?:al |a la |a las |a los |a el |a |en el |en la |en )?(?:area|areas|salon|oficina|edificio|bodega|taller|laboratorio|aula|sala|departamento)?\s*(?:de |del |de la |de los |la |el )?(.+)$/);
  if (am && am[1] && !/^\d/.test(am[1])) { const q = am[1].replace(/\b(por favor|porfa|ya)\b/g, "").trim(); if (q) return { k: "area", q }; }
  // cuánto vale (antes que «cuántos»)
  if (has("cuanto vale", "cuanto cuesta", "cuanto costo", "cuanto costo", "de cuanto es", "precio", "importe", "valor", "cuanto es", "cuanto valor")) return { k: "value" };
  // cuántos/cuántas: con palabras es conteo («cuántas sillas»), sin ellas es avance
  if (has("cuantos", "cuantas", "cuanto", "cuanta", "cuantas faltan", "cuantos faltan")) {
    const q = T.split(" ").filter((x) => !VZ_QSTOP.has(x) && !/^\d+$/.test(x)).join(" ").trim();
    if (q && !has("llevo", "llevamos", "avance", "progreso", "vamos")) return { k: "count", q };
    return { k: "progress" };
  }
  if (has("como vamos", "como voy", "como llevamos", "avance", "progreso", "llevo", "llevamos", "cuanto falta", "que tanto falta")) return { k: "progress" };
  if (has("cuales faltan", "cuales quedan", "que falta", "que faltan", "que me falta", "lista de pendientes", "lista pendientes", "dime los que faltan", "los que faltan", "los pendientes", "pendientes", "que sigue", "que queda")) return { k: "pendlist" };
  if (has("donde", "que area", "en que area", "en que lugar", "ubicacion", "en que salon", "en donde", "de que area", "que salon", "en que parte", "por donde")) return { k: "where" };
  if (has("detalles", "detalle", "descripcion", "que es", "mas informacion", "mas info", "datos", "marca", "modelo", "serie", "describe", "describelo", "dime que es", "que tiene", "como es", "que articulo", "cual es", "cual es el")) return { k: "details" };
  if (has("repite", "repetir", "repitelo", "otra vez", "de nuevo", "no escuche", "no te escuche", "no te oi", "no oi", "no entendi", "como dijiste", "mande", "perdon", "que dijiste", "cual", "repitemelo", "dilo otra vez", "no escuché")) return { k: "repeat" };
  if (has("anterior", "atras", "regresa", "regresar", "el de antes", "vuelve", "retrocede", "el pasado", "el previo", "al anterior", "vuelve al anterior", "el que vimos")) return { k: "prev" };
  if (has("lo mismo", "igual que", "el mismo", "como el anterior", "igual que el anterior", "misma condicion", "mismo estado", "lo mismo que", "igual", "lo mismo de antes")) return ctx.last ? { k: "mark", e: "si", c: ctx.last } : { k: "sameNone" };
  if (!has("no se encuentra", "no se encontro", "no se ve") && has("no se", "no lo se", "luego", "luego lo busco", "lo busco", "despues", "siguiente", "salta", "saltar", "saltalo", "saltate", "otro", "otra", "pasa", "pasale", "omite", "omitir", "mas tarde", "ahorita no", "al siguiente", "dejalo", "ahorita", "en otro momento", "al rato", "no ahorita")) return { k: "skip" };
  // estado del artículo
  const cBad = VZ_BAD.some((x) => vzHas(T, w, x)), cReg = VZ_REG.some((x) => vzHas(T, w, x)), cGood = VZ_GOOD.some((x) => vzHas(T, w, x));
  const c = cBad ? "M" : cReg ? "R" : cGood ? "B" : "";
  const absent = VZ_ABSENT.some((x) => vzHas(T, w, x)) || (w[0] === "no" && !c);
  if (absent) return { k: "mark", e: "no" };
  if (c || VZ_YES.some((x) => vzHas(T, w, x))) return { k: "mark", e: "si", c };
  return null;
}
/* @@VZ-END */
/* ---------- habla y escucha ---------- */
function vaSay(txt, done) {
  const ss = window.speechSynthesis, my = ++VA.sayId, clean = vzClean(txt); VA.said = vnorm(clean);
  vaStopRec(); vaUI();
  if (!ss || typeof SpeechSynthesisUtterance === "undefined" || !clean) { VA.speaking = false; done && setTimeout(done, 300); return; }
  try {
    ss.cancel(); VA.speaking = true; vaUI();
    const parts = vzChunks(clean), voice = vzPickVoice(); let i = 0, fired = false;
    const fin = () => { if (fired) return; fired = true; clearTimeout(tm); if (my !== VA.sayId) return; VA.speaking = false; vaUI(); done && done(); };
    const tm = setTimeout(fin, Math.min(70000, 3000 + clean.length * 100));
    const next = () => {
      if (my !== VA.sayId || fired) return;
      if (i >= parts.length) { fin(); return; }
      const piece = parts[i++], u = new SpeechSynthesisUtterance(piece); u.lang = "es-MX"; u.rate = 1; u.pitch = 1; if (voice) u.voice = voice;
      let ended = false; const ok = () => { if (ended) return; ended = true; clearTimeout(wd); next(); };
      const wd = setTimeout(ok, Math.min(16000, 1800 + piece.length * 110));
      u.onend = ok; u.onerror = ok; ss.speak(u);
    };
    next();
  } catch (e) { VA.speaking = false; done && done(); }
}
function vaStopRec() { const r = VA.rec; VA.rec = null; VA.listening = false; if (r) { r.onend = null; r.onresult = null; r.onerror = null; try { r.abort(); } catch (e) {} } }
function vaListen() {
  clearTimeout(VA.timer);
  if (!VA.on || VA.paused || VA.listening || VA.speaking || VA.typing || !SRC) { vaUI(); return; }
  if (($("sheet") && $("sheet").open && !$("sheet").classList.contains("closing")) || !$("scan").hidden) { VA.timer = setTimeout(vaListen, 300); return; }
  const gen = VA.gen; let rec, got = false, err = "";
  try { rec = new SRC(); } catch (e) { vaNoMic("Este navegador no deja usar el micrófono. Responde con los botones."); return; }
  rec.lang = "es-MX"; rec.continuous = false; rec.interimResults = true; rec.maxAlternatives = 4;
  let sil = 0, lastAlts = null; const fin = (alts) => { clearTimeout(sil); if (gen !== VA.gen || got) return; got = true; VA.quiet = 0; try { rec.stop(); } catch (e) {} vaHear(alts); };
  // si el motor tarda en cerrar, a ~1 s de silencio se da por buena la última frase oída (Lumen responde antes)
  rec.onresult = (ev) => { if (gen !== VA.gen || got) return; const r = ev.results[ev.results.length - 1], alts = []; for (let i = 0; i < r.length; i++) alts.push(r[i].transcript); clearTimeout(sil); if (r.isFinal !== false) { fin(alts); return; } if ((alts[0] || "").trim().length >= 2) { lastAlts = alts; sil = setTimeout(() => fin(alts), 1000); } };
  rec.onerror = (ev) => { err = (ev && ev.error) || "error"; };
  rec.onend = () => {
    clearTimeout(sil);
    if (!got && lastAlts && gen === VA.gen && VA.on && !VA.paused) { if (VA.rec === rec) { VA.rec = null; VA.listening = false; } fin(lastAlts); return; } // el motor cerró sin frase final: vale lo último oído
    if (VA.rec === rec) { VA.rec = null; VA.listening = false; }
    if (gen !== VA.gen || !VA.on || got || VA.paused) { vaUI(); return; }
    if (err === "not-allowed" || err === "service-not-allowed") { vaNoMic(IOS ? "En iPhone: Ajustes → General → Teclado → activa «Dictado», y en Ajustes → Safari permite el micrófono. Mientras, " + (VA.kind === "chat" ? "escribe tu pregunta abajo." : "responde con los botones.") : "Permite el micrófono para que te escuche (candado de la barra del navegador). Mientras, " + (VA.kind === "chat" ? "escribe tu pregunta abajo." : "responde con los botones.")); return; }
    if (err === "audio-capture") { vaNoMic("No encontré micrófono. " + (VA.kind === "chat" ? "Escribe tu pregunta abajo." : "Responde con los botones.")); return; }
    if (err === "network") { vaNoMic("Para escucharte, este navegador necesita internet. " + (VA.kind === "chat" ? "Escribe tu pregunta abajo." : "Responde con los botones.")); return; }
    VA.quiet++;
    if (VA.quiet === 4) { const tok = vaTok(); vaSay("¿Sigues ahí? " + (tok ? "¿El artículo " + vaSpokenMb(tok) + " se encuentra?" : ""), vaListen); return; }
    if (VA.quiet >= 9) { vaPause("Pausé porque no escuché respuesta. Toca «Seguir» cuando quieras."); return; }
    VA.timer = setTimeout(vaListen, 120);
  };
  VA.rec = rec; VA.listening = true; vaUI();
  try { rec.start(); } catch (e) { VA.rec = null; VA.listening = false; VA.timer = setTimeout(vaListen, 700); }
}
function vaNoMic(msg) { VA.mic = false; vaStopRec(); vaUI(msg); }
/* ---------- preguntar y responder ---------- */
function vaQuestion(tok) {
  const ar = areaOf(tok) || "", pre = ar && ar !== VA.area ? "En " + scase(ar).toLowerCase() + ". " : ""; VA.area = ar;
  const d = vaDesc(tok);
  return pre + "Artículo " + vaSpokenMb(tok) + (d ? ": " + d : "") + ". ¿Se encuentra?";
}
function vaAsk(lead) {
  if (!VA.on) return;
  const tok = vaNext();
  if (!tok) { vaFinish(lead); return; }
  VA.bad = 0; vaUI();
  vaSay((lead ? lead + " " : "") + vaQuestion(tok), vaListen);
}
// el actual si sigue pendiente; si no, el siguiente pendiente (dando la vuelta)
function vaNext() {
  if (!VA.list.length) return null;
  for (let k = 0; k < VA.list.length; k++) { const j = (VA.i + k) % VA.list.length, t = VA.list[j]; if (!C.getMark(vaName(t), t)) { VA.i = j; return t; } }
  return null;
}
function vaMark(e, c, how) {
  const tok = vaTok(); if (!tok) return;
  const name = vaName(tok), prev = C.getMark(name, tok);
  C.markTo(name, tok, e, c ? { c } : {});
  if (e === "no") FX.hit("stamp");
  VA.log.unshift({ tok, name, prev: prev ? { e: prev.e, c: prev.c || "", n: prev.n || "" } : null, e, c, how, at: Date.now() }); VA.log = VA.log.slice(0, 30);
  VA.done++; VA.i = (VA.i + 1) % Math.max(1, VA.list.length);
  const said = e === "no" ? "No está." : "Presente" + (c ? ", " + CONDN[c].toLowerCase() : "") + ".";
  VA.got = said;
  setTimeout(() => vaAsk(said), e === "si" ? 380 : 120); // deja sonar el tono de presente antes de hablar
}
function vaUndo() {
  const l = VA.log.shift(); if (!l) { vaSay("No hay nada que deshacer.", vaListen); return; }
  C.markTo(l.name, l.tok, l.prev ? l.prev.e : null, l.prev ? { c: l.prev.c, n: l.prev.n } : {}, true);
  VA.i = Math.max(0, VA.list.indexOf(l.tok)); VA.done = Math.max(0, VA.done - 1); VA.area = "";
  VA.got = "Deshecho"; FX.hit("undo"); vaAsk("Deshecho.");
}
function vaMatchTok(t2, q) { return vzMatch(vnorm(vaDesc(t2) + " " + (areaOf(t2) || "") + " " + (metaOf(t2) || "") + " " + String(mbOf(t2))), q); }
function vaHear(alts) {
  VA.heard = (alts[0] || "").slice(0, 80);
  const nt = vnorm(alts[0] || ""), now = Date.now();
  // el micrófono a veces capta la voz del propio celular o repite el mismo resultado: se ignora
  if (nt && ((nt.length >= 14 && VA.said && VA.said.includes(nt)) || (/\barticulo\b/.test(nt) && /\bse encuentra\b/.test(nt) && nt.split(" ").length >= 7) || (VA.lastT === nt && now - VA.lastAt < 400))) { VA.heard = ""; vaUI(); VA.timer = setTimeout(vaListen, 200); return; }
  VA.lastT = nt; VA.lastAt = now;
  if (VA.kind === "chat") { vaChatHear(alts[0] || ""); return; }
  let cmd = null; const cx = { last: VA.log[0] ? VA.log[0].c || "" : "" }; for (const a of alts) { cmd = vaParse(a, cx); if (cmd) break; }
  if (VA.confirm) { // la IA preguntó «¿es correcto?»
    const pend = VA.confirm; VA.confirm = null;
    if (cmd && cmd.k === "mark" && !cmd.c && cmd.e === "si") { VA.got = "Confirmado"; vaRun(pend); return; }
    if (cmd && cmd.k === "mark" && !cmd.c && cmd.e === "no") { VA.got = "No lo marqué"; vaSay("Está bien, no lo marco. ¿Se encuentra?", vaListen); return; }
  }
  if (vaUseAI() && vaComplex(alts[0] || "", cmd)) { vaThink(alts[0] || "", cmd); return; }
  if (!cmd) { vaUnknown(); return; }
  vaRun(cmd);
}
function vaUnknown() {
  VA.bad++; VA.got = ""; vaUI();
  if (VA.bad >= 2) { VA.bad = 0; vaSay("No te entendí. Responde sí, no, o siguiente.", vaListen); } else VA.timer = setTimeout(vaListen, 150);
}

/* ---------- v15: la IA consulta TODO el inventario (la app ejecuta y devuelve un resumen) ---------- */
const VZ_SIN = [["silla", "sillas", "asiento", "asientos", "butaca", "butacas", "banco", "bancos"], ["computadora", "computadoras", "compu", "pc", "cpu", "laptop", "laptops", "portatil", "desktop"], ["monitor", "monitores", "pantalla", "pantallas"], ["television", "televisor", "televisiones", "tv", "tele"], ["impresora", "impresoras", "multifuncional"], ["proyector", "proyectores", "videoproyector"], ["aire", "aires", "minisplit", "clima", "climas", "acondicionado"], ["ventilador", "ventiladores", "abanico", "abanicos"], ["archivero", "archiveros", "gabinete", "gabinetes"], ["pizarron", "pizarrones", "pintarron", "pintarrones", "pizarra"], ["nobreak", "ups", "regulador", "reguladores"], ["mesa", "mesas", "escritorio", "escritorios"], ["bocina", "bocinas", "altavoz", "altavoces"], ["refrigerador", "refrigeradores", "frigobar", "refri"]];
const vzSyn = (w) => { for (const g of VZ_SIN) if (g.includes(w)) return g; return [w]; };
const vzSing = (w) => (w.length > 5 && w.endsWith("es") ? w.slice(0, -2) : w.length > 4 && w.endsWith("s") ? w.slice(0, -1) : w);
const vzTextOk = (hw, q) => String(q || "").split(" ").filter((x) => x.length > 1 && !VZ_STOP.has(x)).every((x) => vzSyn(x).some((a) => hw.some((h) => h === a || h.startsWith(a) || (a.length >= 5 && h.length >= 5 && vzLev(h, a) <= 1))));
// fecha de factura «dd/mm/aaaa», «aaaa-mm-dd» o número de Excel → milisegundos
function vzTs(v) { v = String(v || "").trim(); let m; if ((m = v.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})/))) { let y = +m[3]; if (y < 100) y += y > 50 ? 1900 : 2000; const t = Date.UTC(y, +m[2] - 1, +m[1]); return y > 1950 && y < 2100 ? t : 0; } if ((m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return Date.UTC(+m[1], +m[2] - 1, +m[3]); if (/^\d{5}$/.test(v)) return Math.round((+v - 25569) * 864e5); return 0; }
function vaRows() { // todo el inventario, ya con su estado de revisión (incluye lo pendiente de enviar)
  const out = [];
  for (const tok in C.S.inv.i) {
    const r = C.row(tok), own = C.owner(tok), m = C.getMark(own, tok);
    const ds = cell(r, K.DS), ma = cell(r, K.MA), mo = cell(r, K.MO), se = cell(r, K.SE), ar = cell(r, K.AR), im = C.money(cell(r, K.IM));
    const pr = cell(r, K.PR), cu = cell(r, K.CU), fa = cell(r, K.FA), fe = cell(r, K.FE), ts = vzTs(fe);
    out.push({ tok, mb: String(mbOf(tok)), ds, ma, mo, se, ar, own, im, pr, cu, fa, fe, ts, yr: ts ? new Date(ts).getFullYear() : 0, npr: vnorm(pr), rev: m ? (m.e === "si" ? "presente" : "no_esta") : "pendiente", cond: m && m.e === "si" ? m.c || "B" : "", nota: m && m.n ? m.n : "", hw: vnorm(ds + " " + ma + " " + mo + " " + se + " " + mbOf(tok)).split(" "), nown: vnorm(own === C.SIN ? "" : own), nar: vnorm(ar) });
  }
  return out;
}
const vzBlank = (v) => !v || /^(s\s*\/?\s*n|s\s*\/?\s*m|n\s*\/?\s*a|sin\b.*|no\s+aplica|ninguno|ninguna|desconocid[oa])$/i.test(String(v).trim());
function vaFiltra(rows, f) {
  f = f || {};
  return rows.filter((x) => {
    if (f.marbete && x.mb.replace(/\D/g, "") !== String(f.marbete).replace(/\D/g, "")) return false;
    if (f.texto && !vzTextOk(x.hw, vnorm(f.texto))) return false;
    if (f.area && !vzMatch(x.nar, vnorm(f.area))) return false;
    if (f.resguardante && !vzMatch(x.nown, vnorm(f.resguardante))) return false;
    if (f.revision === "revisado" ? x.rev === "pendiente" : f.revision && x.rev !== f.revision) return false;
    if (f.condicion && x.cond !== f.condicion) return false;
    if (f.valor_min != null && !(x.im >= f.valor_min)) return false;
    if (f.valor_max != null && !(x.im > 0 && x.im <= f.valor_max)) return false;
    if (f.sin_serie && !vzBlank(x.se) === true) return false;
    if (f.sin_marca && !vzBlank(x.ma) === true) return false;
    if (f.sin_resguardante && x.own !== C.SIN) return false;
    if (f.proveedor && !vzMatch(x.npr, vnorm(f.proveedor))) return false;
    if (f.marca && !vzMatch(vnorm(x.ma), vnorm(f.marca))) return false;
    if (f.cuenta && !String(x.cu).replace(/\s/g, "").includes(String(f.cuenta).replace(/\s/g, ""))) return false;
    if (f.factura && String(x.fa).replace(/\s/g, "").toUpperCase() !== String(f.factura).replace(/\s/g, "").toUpperCase()) return false;
    if (f.anio_desde && !(x.yr && x.yr >= +f.anio_desde)) return false;
    if (f.anio_hasta && !(x.yr && x.yr <= +f.anio_hasta)) return false;
    if (f.sin_fecha && x.ts) return false;
    if (f.sin_importe && x.im > 0) return false;
    return true;
  });
}
const vzSum = (l) => l.reduce((a, x) => a + x.im, 0);
const vzStats = (l) => ({ total: l.length, valor_total: Math.round(vzSum(l)), presentes: l.filter((x) => x.rev === "presente").length, no_esta: l.filter((x) => x.rev === "no_esta").length, pendientes: l.filter((x) => x.rev === "pendiente").length, en_mal_estado: l.filter((x) => x.cond === "M").length, en_estado_regular: l.filter((x) => x.cond === "R").length });
const vzFila = (x) => ({ marbete: x.mb, descripcion: scase(x.ds).slice(0, 60), area: scase(x.ar).slice(0, 40), resguardante: x.own === C.SIN ? "sin resguardante" : tcase(x.own), valor: Math.round(x.im), revision: x.rev, ...(x.fe ? { fecha_factura: x.fe } : {}), ...(x.pr ? { proveedor: scase(x.pr).slice(0, 40) } : {}), ...(x.cond ? { condicion: x.cond } : {}), ...(x.nota ? { nota: x.nota.slice(0, 80) } : {}) });
function vaTool(q) {
  q = q || {}; const rows = vaRows(), lim = Math.min(15, Math.max(1, +q.limite || 8));
  let out;
  if (q.operacion === "resumen") out = { ...vzStats(rows), personas: new Set(rows.map((x) => x.own)).size, areas: new Set(rows.map((x) => x.ar)).size };
  else if (q.operacion === "nombres") {
    const kind = q.tipo_nombre === "area" ? "ar" : "own", nq = vnorm(q.texto_nombre || ""), g = new Map();
    for (const x of rows) { const k = kind === "ar" ? x.ar || "Sin área" : x.own; const c = g.get(k) || { n: 0, nn: vnorm(k === C.SIN ? "" : k) }; c.n++; g.set(k, c); }
    const hit = [...g.entries()].filter(([, c]) => c.nn && vzMatch(c.nn, nq)).sort((a, b) => b[1].n - a[1].n).slice(0, lim);
    out = { nombres: hit.map(([k, c]) => ({ nombre: kind === "ar" ? scase(k) : tcase(k), articulos: c.n })) };
  } else if (q.operacion === "bajas") {
    const f = q.filtros || {}, nq = vnorm(f.texto || ""), L = C.bajaList().filter((l) => (!nq || vnorm(l.nombre + " " + l.folio).includes(nq)) && (!f.marbete || l.items[C.findTok(String(f.marbete))]));
    const by = new Map(rows.map((x) => [x.tok, x]));
    out = { listas_en_total: C.bajaList().length, listas: L.slice(0, lim).map((l) => { const its = Object.entries(l.items || {}), mot = {}; let v = 0; for (const [t, it] of its) { mot[motName(it.m)] = (mot[motName(it.m)] || 0) + 1; v += by.get(t)?.im || 0; } return { nombre: l.nombre, estado: BEST(l.estado), fecha_baja: l.fecha || "sin fecha", folio: l.folio, responsable: l.resp, bienes: its.length, valor: Math.round(v), motivos: mot, creada: fdate(l.creada || 0) }; }), sin_lista: bajasData().prop.filter((x) => !C.bajaOf(x.tok)).length };
    if (f.marbete) { const b = C.bajaOf(C.findTok(String(f.marbete))); out.en_lista = b ? b.nombre : "ninguna"; }
  } else if (q.operacion === "fechas") {
    const f = q.filtros || {}, nr = vnorm(f.resguardante || ""), na = vnorm(f.area || "");
    const per = C.groups().filter((g) => g.fin && (!nr || vzMatch(vnorm(g.name), nr))).sort((a, b) => (b.fin.t || b.fin.at) - (a.fin.t || a.fin.at));
    const ar = C.areas().filter((a) => a.total && a.rev >= a.total && (!na || vzMatch(vnorm(a.name), na))).sort((a, b) => b.last - a.last);
    const sin = C.groups().filter((g) => !g.fin && (!nr || vzMatch(vnorm(g.name), nr)));
    out = { inventarios_terminados: C.groups().filter((g) => g.fin).length, personas_en_total: C.groups().length, terminados: per.slice(0, lim).map((g) => ({ persona: tcase(g.name), terminado: fdate(g.fin.t || g.fin.at), empezo: C.inicioOf(g.name) ? fdate(C.inicioOf(g.name)) : "", bienes: g.total })), areas_completas: ar.slice(0, lim).map((a) => ({ area: scase(a.name), completada: fdate(a.last), bienes: a.total })), sin_terminar: nr ? sin.slice(0, lim).map((g) => ({ persona: tcase(g.name), revisados: g.rev, de: g.total })) : sin.length };
  } else if (q.operacion === "fotos") {
    const f = q.filtros || {}, all = C.allPhotos(), tok = f.marbete ? C.findTok(String(f.marbete)) : "", L = tok ? all.filter((p) => p.tok === tok) : all;
    const tipo = {}, dia = {}; for (const p of L) { tipo[tipoName(p.tipo)] = (tipo[tipoName(p.tipo)] || 0) + 1; const k = fdate(p.at); dia[k] = (dia[k] || 0) + 1; }
    out = { fotos: L.length, bienes_con_foto: new Set(all.map((p) => p.tok)).size, por_tipo: tipo, por_dia: Object.fromEntries(Object.entries(dia).slice(0, lim)), faltan_foto: fotosData().falta.length, por_enviar: all.filter((p) => p.local).length, ...(tok ? { notas: L.filter((p) => p.nota).map((p) => p.nota).slice(0, 5) } : {}) };
  } else {
    const l = vaFiltra(rows, q.filtros);
    if (q.operacion === "contar") out = vzStats(l);
    else if (q.operacion === "articulo") { const x = l[0]; out = x ? { ...vzFila(x), marca: x.ma, modelo: x.mo, serie: x.se, ...(x.cu ? { cuenta_contable: x.cu } : {}), ...(x.fa ? { factura: x.fa } : {}), ...(x.ts ? { antiguedad_anios: Math.round((Date.now() - x.ts) / 31557600000 * 10) / 10 } : {}) } : { total: 0 }; }
    else if (q.operacion === "listar") {
      const ord = q.ordenar; const s2 = l.slice();
      if (ord === "valor_desc") s2.sort((a, b) => b.im - a.im); else if (ord === "valor_asc") s2.sort((a, b) => (a.im || 1e12) - (b.im || 1e12)); else if (ord === "fecha_asc") s2.sort((a, b) => (a.ts || 9e15) - (b.ts || 9e15)); else if (ord === "fecha_desc") s2.sort((a, b) => (b.ts || 0) - (a.ts || 0)); else s2.sort((a, b) => (+a.mb || 0) - (+b.mb || 0));
      out = { total: l.length, mostrando: Math.min(lim, l.length), filas: s2.slice(0, lim).map(vzFila) };
    } else if (q.operacion === "agrupar") {
      const key = { area: (x) => scase(x.ar || "sin área"), resguardante: (x) => (x.own === C.SIN ? "sin resguardante" : tcase(x.own)), tipo: (x) => { const w = x.hw.filter((h) => h.length > 2 && !VZ_STOP.has(h) && !/^\d/.test(h))[0] || "otro"; return vzSyn(vzSing(w))[0]; }, marca: (x) => (vzBlank(x.ma) ? "sin marca" : scase(x.ma)), proveedor: (x) => (x.pr ? scase(x.pr).slice(0, 60) : "sin proveedor"), cuenta: (x) => x.cu || "sin cuenta", anio: (x) => (x.yr ? String(x.yr) : "sin fecha"), revision: (x) => x.rev, condicion: (x) => ({ B: "bueno", R: "regular", M: "malo" }[x.cond] || "sin revisar") }[q.agrupar_por];
      if (!key) out = { error: "agrupar_por no válido" };
      else {
        const g = new Map(); for (const x of l) { const k = key(x), c = g.get(k) || { clave: k, n: 0, valor: 0 }; c.n++; c.valor += x.im; g.set(k, c); }
        const all = [...g.values()].sort((a, b) => (q.ordenar === "valor_desc" ? b.valor - a.valor : b.n - a.n)), top = all.slice(0, lim), rest = all.slice(lim);
        out = { total: l.length, grupos_en_total: all.length, grupos: top.map((c) => ({ clave: c.clave, n: c.n, valor: Math.round(c.valor) })), ...(rest.length ? { otros: { grupos: rest.length, n: rest.reduce((a, c) => a + c.n, 0), valor: Math.round(rest.reduce((a, c) => a + c.valor, 0)) } } : {}) };
      }
    } else if (q.operacion === "estadisticas") {
      const v = l.filter((x) => x.im > 0).map((x) => x.im).sort((a, b) => a - b), d = l.filter((x) => x.ts).sort((a, b) => a.ts - b.ts), by = l.slice().filter((x) => x.im > 0).sort((a, b) => b.im - a.im);
      const anios = {}; for (const x of d) anios[x.yr] = (anios[x.yr] || 0) + 1;
      out = { ...vzStats(l), con_importe: v.length, sin_importe: l.length - v.length, promedio: v.length ? Math.round(vzSum(l) / v.length) : 0, mediana: v.length ? Math.round(v[Math.floor(v.length / 2)]) : 0,
        mas_caro: by[0] ? vzFila(by[0]) : null, mas_barato: by.length ? vzFila(by[by.length - 1]) : null, mas_antiguo: d[0] ? vzFila(d[0]) : null, mas_reciente: d.length ? vzFila(d[d.length - 1]) : null,
        sin_fecha: l.length - d.length, edad_promedio_anios: d.length ? Math.round((d.reduce((a, x) => a + (Date.now() - x.ts), 0) / d.length / 31557600000) * 10) / 10 : null, por_anio: Object.fromEntries(Object.entries(anios).sort((a, b) => b[0] - a[0]).slice(0, 12)) };
    } else if (q.operacion === "duplicados") {
      const g = new Map(); for (const x of l) { if (vzBlank(x.se) || String(x.se).replace(/\W/g, "").length < 4) continue; const k = String(x.se).replace(/\W/g, "").toUpperCase(); (g.get(k) || g.set(k, []).get(k)).push(x); }
      const rep = [...g.entries()].filter(([, a]) => a.length > 1).sort((a, b) => b[1].length - a[1].length);
      out = { series_repetidas: rep.length, bienes_afectados: rep.reduce((a, [, x]) => a + x.length, 0), ejemplos: rep.slice(0, lim).map(([k, a]) => ({ serie: k, marbetes: a.slice(0, 5).map((x) => x.mb), descripcion: scase(a[0].ds).slice(0, 50) })) };
    } else out = { error: "operación no válida" };
  }
  let txt = JSON.stringify(out);
  while (txt.length > 3500 && out.filas && out.filas.length > 1) { out.filas.pop(); out.mostrando = out.filas.length; txt = JSON.stringify(out); }
  return txt.slice(0, 3500);
}
/* ---------- v14: la IA entiende lo que las reglas no ---------- */
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
// elige la mejor voz en español que tenga el teléfono (las «premium», «mejoradas» o de Google suenan mucho más naturales)
let VZ_VOICE = null, VZ_VOICE_N = -1;
function vzPickVoice() {
  const ss = window.speechSynthesis; if (!ss) return null;
  let vs = []; try { vs = ss.getVoices() || []; } catch (e) {}
  if (VZ_VOICE && VZ_VOICE_N === vs.length) return VZ_VOICE;
  const sc = (v) => {
    const n = v.name || "", l = v.lang || ""; let k = 0;
    if (/^es[-_]MX/i.test(l)) k += 50; else if (/^es[-_](US|419)/i.test(l)) k += 38; else if (/^es[-_]ES/i.test(l)) k += 12; else k += 18;
    if (/premium|enhanced|mejorad|natural|neural|online/i.test(n)) k += 40;
    if (/google/i.test(n)) k += 25;
    if (/paulina|ang[eé]lica|m[oó]nica|juan|jorge|sabina|dalia|marisol|diego|siri/i.test(n)) k += 15;
    if (/compact|eloquence|novelty|whisper|bells|boing|organ|zarvox|trinoids|cellos/i.test(n)) k -= 60;
    if (v.localService === false) k += 5;
    return k;
  };
  const es = vs.filter((v) => /^es([-_]|$)/i.test(v.lang || "")).sort((a, b) => sc(b) - sc(a));
  VZ_VOICE = es[0] || null; VZ_VOICE_N = vs.length; return VZ_VOICE;
}
try { window.speechSynthesis && (window.speechSynthesis.onvoiceschanged = () => { VZ_VOICE_N = -1; }); } catch (e) {}
// texto listo para hablar: sin símbolos de formato ni emojis; en trozos de frase para que arranque rápido y suene natural
const vzClean = (t) => String(t || "").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[*_`#>~|]/g, " ").replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu, "").replace(/\s+/g, " ").trim();
function vzChunks(t) {
  const m = String(t).match(/[^.!?…\n]+[.!?…]*\s*/g) || [String(t)], out = []; let cur = "";
  for (const x of m) { if (!cur || (cur + x).length < 90) cur += x; else { out.push(cur.trim()); cur = x; } }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
const vaUseAI = () => SET.ia !== false && !VA.aiOff && navigator.onLine !== false && !!(C.S && C.S.tok);
// frases que las reglas no entienden, o largas / con dudas, donde un «sí» o «no» suelto puede equivocarse
function vaComplex(text, cmd) {
  if (!cmd) return true;
  if (cmd.k !== "mark" && cmd.k !== "skip") return false;
  const t = vnorm(text), n = t ? t.split(" ").length : 0;
  return n >= 9 || (n >= 5 && /\b(pero|aunque|excepto|salvo|menos|porque|creo|quiza|quizas|supongo|parece|depende|talvez|o sea|en lugar|en vez|otro salon|otra area|otra oficina|prestado|prestada|reparacion|baja)\b/.test(t));
}
function vaCtx() {
  if (VA.kind === "chat") {
    const t = C.totals(), li = U.lastItem && Date.now() - U.lastItem.t < 15 * 60000 && C.row(U.lastItem.tok) ? U.lastItem.tok : "";
    const bj = bajasData();
    return { modo: "conversación libre", usuario: first(S.user), pantalla_actual: U.view, hora: new Date().toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit" }),
      inventario: { articulos: t.total, presentes: t.si, no_estan: t.no, revisados: t.rev, personas: t.people, bajas_propuestas: bj.prop.length, bajas_sugeridas: bj.sug.length, ya_en_baja: bj.ya.length },
      articulo_abierto: li ? { marbete: String(mbOf(li)), descripcion: vaDesc(li), resguardante: tcase(C.owner(li)), area: scase(areaOf(li) || "") } : null,
      conversacion_previa: (VA.chat && VA.chat.hist ? VA.chat.hist : []).slice(-4) };
  }
  const tok = vaTok(), pend = vaPend(), tot = VA.list.length;
  const it = (t) => ({ marbete: String(mbOf(t)), descripcion: vaDesc(t), area: scase(areaOf(t) || ""), datos: metaOf(t) || "", valor: cell(C.row(t), K.IM) || "" });
  const tipos = {}, areas = {};
  for (const t of VA.list) {
    const w = vnorm(vaDesc(t)).split(" ").filter((x) => x.length > 2 && !VZ_STOP.has(x))[0]; if (w) tipos[w] = (tipos[w] || 0) + 1;
    const a = scase(areaOf(t) || "sin área"), r = areas[a] || (areas[a] = [0, 0]); r[0]++; if (!C.getMark(vaName(t), t)) r[1]++;
  }
  const top = (o, n) => Object.fromEntries(Object.entries(o).sort((x, y) => (Array.isArray(y[1]) ? y[1][0] - x[1][0] : y[1] - x[1])).slice(0, n));
  return { lista: VA.kind === "room" ? "un salón" : "una persona", actual: tok ? it(tok) : null, avance: { revisados: tot - pend.length, total: tot, faltan: pend.length }, siguientes: pend.slice(0, 8).map(it), tipos_en_la_lista: top(tipos, 20), areas_total_pendientes: top(areas, 12), ultimas: VA.log.slice(0, 3).map((l) => ({ marbete: String(mbOf(l.tok)), estado: l.e, condicion: l.c || "" })) };
}
async function vaPostIA(body) {
  const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), VA.kind === "chat" ? 24000 : 9000);
  try {
    const r = await fetch("/ia/voz", { method: "POST", signal: ctl.signal, headers: { "content-type": "application/json", authorization: "Bearer " + C.S.tok }, body: JSON.stringify(body) });
    VA.aiWhy = r.status;
    if (r.status === 503) { VA.aiOff = true; return null; }
    if (r.status === 429) { VA.aiOff = true; vaUI("Se llegó al límite diario de la IA. Sigo con lo básico."); return null; }
    if (r.status === 401) { VA.aiWhy = 401; return null; }
    if (r.status === 404 || r.status === 405) { VA.aiOff = true; return null; }
    if (!r.ok) { if (++VA.aiFail >= 3) VA.aiOff = true; return null; }
    VA.aiFail = 0;
    return await r.json();
  } catch (e) { VA.aiWhy = e && e.name === "AbortError" ? "lento" : "red"; if (++VA.aiFail >= 3) VA.aiOff = true; return null; } finally { clearTimeout(tm); }
}
// pregunta a la IA; si necesita datos, pide consultas, las ejecutamos aquí con TODO el inventario y se las devolvemos
async function vaAskAI(text) {
  const modo = VA.kind === "chat" ? "libre" : "revision", gen = VA.gen, t0 = Date.now();
  let body = { texto: text, modo, ctx: vaCtx() };
  for (let ronda = 0; ronda < 6; ronda++) {
    if (gen !== VA.gen || Date.now() - t0 > 45000) return null;
    const res = await vaPostIA(body);
    if (!res) return null;
    if (res.tipo === "accion" || !res.llamadas) return res;
    VA.got = "Consultando…"; vaUI();
    const resultados = res.llamadas.map((l) => { try { return { id: l.id, contenido: vaTool(l.entrada) }; } catch (e) { return { id: l.id, contenido: "Error al consultar: " + ((e && e.message) || "desconocido"), error: true }; } });
    body = { hilo: res.hilo, resultados, modo };
  }
  return null;
}
function vaAiWhy() {
  const w = VA.aiWhy;
  if (w === 503 || w === 404 || w === 405) return "Tengo internet, pero la IA todavía no está activa en el sitio. Hay que subir ia.mjs y package.json y publicar una vez en Netlify.";
  if (w === 401) return "Tu sesión venció. Cierra sesión y entra de nuevo.";
  if (w === 429) return "Ya se llegó al límite diario de la IA. Mañana vuelve a funcionar.";
  if (w === "lento") return "La IA tardó demasiado en responder. Inténtalo otra vez.";
  if (navigator.onLine === false) return "No hay internet en este momento.";
  return "No pude conectar con la IA. Inténtalo otra vez en un momento.";
}
async function vaThink(text, local) {
  const gen = VA.gen; VA.thinking = true; VA.got = "";
  if (VA.kind === "chat") { VA.chat.q = text.slice(0, 200); VA.chat.a = ""; }
  vaUI();
  let res = null; try { res = await vaAskAI(text); } catch (e) { res = null; }
  VA.thinking = false;
  if (gen !== VA.gen || !VA.on || VA.paused) return; // mientras pensaba tocaste un botón, pausaste o cerraste
  if (!res) {
    if (VA.kind === "chat") { const t = vaAiWhy(); VA.chat.a = t; vaUI(); vaSay(t, vaListen); return; }
    if (local) vaRun(local); else vaUnknown();
    return;
  }
  vaRunAI(res, local);
}
const VZ_ACC = { siguiente: "skip", repetir: "repeat", anterior: "prev", deshacer: "undo", donde: "where", detalles: "details", valor: "value", avance: "progress", pendientes: "pendlist", ayuda: "help", pausa: "pause", terminar: "end" };
function vaRunAI(r, local) {
  if (VA.kind === "chat") { vaRunChat(r); return; }
  const S2 = (txt) => vaSay(txt, vaListen);
  const preg = (d) => (/[?¿]\s*$/.test(d) ? d : d + " ¿Se encuentra el actual?");
  if (r.accion === "marcar") {
    const cmd = { k: "mark", e: r.estado, c: r.estado === "si" ? r.condicion || "" : "" };
    if (r.nota) VA.note = r.nota;
    if (r.seguro === false) {
      VA.confirm = cmd; VA.got = "¿Es correcto?";
      S2("Entendí que " + (cmd.e === "si" ? "sí está" : "no está") + (cmd.c ? ", " + CONDN[cmd.c].toLowerCase() : "") + ". ¿Es correcto?"); return;
    }
    VA.got = "IA: " + (cmd.e === "si" ? "presente" : "no está"); vaRun(cmd); return;
  }
  if (VZ_ACC[r.accion]) {
    if ((r.accion === "terminar" || r.accion === "pausa") && r.seguro === false) { S2(preg(r.decir || "No estoy seguro de haber entendido.")); return; }
    VA.got = "IA"; vaRun({ k: VZ_ACC[r.accion] }); return;
  }
  if (r.accion === "ir_marbete") { VA.got = "IA"; vaRun({ k: "goto", mb: r.marbete }); return; }
  if (r.accion === "buscar") { VA.got = "IA"; vaRun({ k: "find", q: vnorm(r.texto) }); return; }
  if (r.accion === "ir_area") { VA.got = "IA"; vaRun({ k: "area", q: vnorm(r.texto) }); return; }
  if (r.accion === "contar") { VA.got = "IA"; vaRun({ k: "count", q: vnorm(r.texto || "") }); return; }
  if (r.accion === "nota") { VA.got = "IA"; vaRun({ k: "note", note: r.nota }); return; }
  VA.got = "IA"; S2(preg(r.decir || "No te entendí bien. ¿Me lo repites?"));
}
function vaRun(cmd) {
  const tok = vaTok();
  VA.bad = 0;
  const S2 = (txt) => vaSay(txt, vaListen);
  switch (cmd.k) {
    case "mark": vaMark(cmd.e, cmd.c, "voz"); return;
    case "skip": { const left = vaPend().length; if (left <= 1) { VA.got = ""; S2("Es el último que queda. ¿Se encuentra?"); return; } VA.i = (VA.i + 1) % VA.list.length; VA.got = "Para después"; vaAsk("Lo dejo para después."); return; }
    case "repeat": VA.area = ""; VA.got = ""; vaAsk(""); return;
    case "prev": { const l = VA.log[0]; if (!l) { S2("Todavía no hay uno anterior. ¿Se encuentra este?"); return; } VA.got = "Anterior"; vaUndo(); return; }
    case "undo": vaUndo(); return;
    case "where": { const ar = tok ? areaOf(tok) : ""; VA.got = ""; S2(ar ? "Está registrado en " + scase(ar).toLowerCase() + ". ¿Se encuentra?" : "No tiene área registrada. ¿Se encuentra?"); return; }
    case "details": { if (!tok) return; const m = metaOf(tok), r = C.row(tok), imp = cell(r, K.IM); VA.got = ""; S2(vaDesc(tok) + ". " + (m ? m.replace(/·/g, ",") + ". " : "Sin marca ni serie registradas. ") + (imp ? "Valor " + money0(imp) + ". " : "") + "¿Se encuentra?"); return; }
    case "progress": { const p = vaPend().length, tot = VA.list.length; VA.got = ""; S2("Llevas " + (tot - p) + " de " + tot + ". Faltan " + p + ". ¿Se encuentra este?"); return; }
    case "help": VA.got = ""; S2("Puedes decir: sí, no, o siguiente. Estado: bueno, regular, malo, o está roto. Busca: busca silla. Lugar: ve al área de sistemas, o ve al 730390. Dudas: ¿cuántas sillas faltan?, ¿qué faltan?, ¿cuánto vale?, ¿dónde está?, detalles, repite. Otras: lo mismo, anterior, deshaz, nota, pausa o termina. ¿Se encuentra?"); return;
    case "pause": vaPause(); return;
    case "end": vaFinish("Terminamos por ahora."); return;
    case "goto": { const j = VA.list.findIndex((t) => String(mbOf(t)) === cmd.mb); if (j < 0) { VA.got = ""; S2("El marbete " + cmd.mb.split("").join(" ") + " no está en esta lista. ¿Se encuentra el actual?"); return; } VA.i = j; VA.area = ""; VA.got = "Ir al " + cmd.mb; const t2 = VA.list[j]; if (C.getMark(vaName(t2), t2)) { S2("Ese ya está revisado como " + (C.getMark(vaName(t2), t2).e === "si" ? "presente" : "no está") + ". Sigo con los pendientes."); VA.i = (j + 1) % VA.list.length; return; } vaAsk(""); return; }
    case "find": { const n = VA.list.length; let found = -1; for (let k = 0; k < n && found < 0; k++) { const j = (VA.i + 1 + k) % n, t2 = VA.list[j]; if (!C.getMark(vaName(t2), t2) && vaMatchTok(t2, cmd.q)) found = j; } for (let k = 0; k < n && found < 0; k++) if (vaMatchTok(VA.list[k], cmd.q)) found = k; if (found < 0) { VA.got = ""; S2("No encontré «" + cmd.q + "» en esta lista. ¿Se encuentra el actual?"); return; } VA.i = found; VA.area = ""; VA.got = "Encontrado"; S2("Lo encontré. " + vaQuestion(VA.list[found])); return; }
    case "area": { const n = VA.list.length; let found = -1; for (let k = 0; k < n && found < 0; k++) { const j = (VA.i + k) % n, t2 = VA.list[j]; if (!C.getMark(vaName(t2), t2) && vzMatch(vnorm(areaOf(t2) || ""), cmd.q)) found = j; } if (found < 0) { VA.got = ""; S2("No quedan pendientes en " + cmd.q + ". ¿Se encuentra el actual?"); return; } VA.i = found; VA.area = ""; VA.got = "Área"; vaAsk("Vamos a esa área."); return; }
    case "count": { const all = VA.list.filter((t2) => vaMatchTok(t2, cmd.q)), pend = all.filter((t2) => !C.getMark(vaName(t2), t2)).length; VA.got = ""; S2("Hay " + all.length + " de «" + cmd.q + "» en esta lista, y faltan " + pend + " por revisar. ¿Se encuentra el actual?"); return; }
    case "pendlist": { const pl = vaPend(), n = pl.length; VA.got = ""; if (!n) { S2("No queda ninguno pendiente. ¿Se encuentra el actual?"); return; } S2("Faltan " + n + ". Los primeros son " + pl.slice(0, 3).map((t2) => vaSpokenMb(t2)).join(", ") + (n > 3 ? ", y " + (n - 3) + " más" : "") + ". ¿Se encuentra el actual?"); return; }
    case "value": { if (!tok) return; const imp = cell(C.row(tok), K.IM); VA.got = ""; S2(imp ? "Vale " + money0(imp) + ". ¿Se encuentra?" : "No tiene importe registrado. ¿Se encuentra?"); return; }
    case "sameNone": VA.got = ""; S2("Todavía no hay una marca anterior. ¿Cuál es el estado?"); return;
    case "note": { if (!tok) return; const name = vaName(tok), m = C.getMark(name, tok), n = (cmd.note.charAt(0).toUpperCase() + cmd.note.slice(1)).slice(0, 300); if (m) C.markTo(name, tok, m.e, { n }); else VA.note = n; VA.got = "Nota guardada"; S2("Anotado. ¿Se encuentra?"); return; }
  }
}
const money0 = (v) => { const n = Number(String(v).replace(/[^0-9.]/g, "")); return n ? Math.round(n).toLocaleString("es-MX") + " pesos" : String(v); };
// si se dictó una nota antes de marcar, se guarda con la marca
{ const raw2 = C.markTo; C.markTo = function (name, tok, e, patch, quiet) { if (VA.on && VA.note && e && tok === vaTok()) { patch = Object.assign({}, patch || {}, { n: VA.note }); VA.note = ""; return raw2.call(this, name, tok, e, patch, quiet); } return raw2.apply(this, arguments); }; }
function vaPause(msg) {
  VA.paused = true; VA.gen++; clearTimeout(VA.timer); vaStopRec(); VA.sayId++;
  try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {}
  VA.speaking = false; vaUI(msg || "En pausa.");
}
function vaResume() { if (!VA.on) return; if (VA.kind === "chat") { VA.paused = false; VA.quiet = 0; VA.confirm = null; VA.thinking = false; FX.unlock(); vaUI(); vaSay("Te escucho.", vaListen); return; } VA.paused = false; VA.quiet = 0; VA.area = ""; VA.confirm = null; VA.thinking = false; FX.unlock(); (async () => { try { if (!VA.wake || VA.wake.released) VA.wake = await navigator.wakeLock?.request("screen"); } catch (e) { VA.wake = null; } })(); vaAsk(""); }
function vaFinish(lead) {
  vaPause(); VA.finished = true;
  const p = vaPend().length, tot = VA.list.length, si = VA.list.filter((t) => C.getMark(vaName(t), t)?.e === "si").length, no = VA.list.filter((t) => C.getMark(vaName(t), t)?.e === "no").length;
  const txt = (lead ? lead + " " : "") + (p ? "Revisaste " + (tot - p) + " de " + tot + ". Quedan " + p + " pendientes." : "¡Listo! Revisaste todo: " + si + (si === 1 ? " presente" : " presentes") + " y " + no + (no === 1 ? " que no está." : " que no están."));
  vaUI(txt); vaSayOnly(txt);
}
function vaSayOnly(txt) { const p = VA.paused; VA.paused = true; vaSay(txt, () => { VA.paused = p; vaUI(); }); }
/* ---------- pantalla ---------- */
function vaOpen(kind, ctx) {
  if (VA.on) return;
  const list = kind === "room" ? C.areaSummary(ctx).pend.slice() : C.summaryOf(ctx).pend.slice();
  if (!list.length) { snack("No hay pendientes aquí.", { icon: "check" }); return; }
  list.sort((a, b) => (areaOf(a) || "").localeCompare(areaOf(b) || "", "es") || String(mbOf(a)).localeCompare(String(mbOf(b)), "es", { numeric: true }));
  Object.assign(VA, { on: true, kind, ctx, list, i: 0, paused: false, finished: false, quiet: 0, bad: 0, log: [], area: "", heard: "", got: "", done: 0, note: "", mic: !!SRC, thinking: false, confirm: null, aiFail: 0, lastT: "", lastAt: 0, said: "" });
  VA.gen++;
  let el = $("asst"); if (!el) { el = document.createElement("div"); el.id = "asst"; el.className = "asst"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Revisión por voz"); document.body.appendChild(el); }
  el.hidden = false;
  el.innerHTML = `<div class="va-top"><button class="gb" type="button" data-act="vaclose" aria-label="Cerrar la revisión por voz">${ic("x")}</button><div class="g-t"><b>${esc(kind === "room" ? scase(ctx) : hname(ctx))}</b><small>Revisión por voz</small></div><button class="gb" type="button" data-act="vahelp" aria-label="Qué puedo decir">${ic("help")}</button></div>
    <div class="g-prog"><div class="g-bar"><i id="vaBar"></i></div><div class="g-pn" id="vaPn"></div></div>
    <div class="va-stage"><div class="va-card" id="vaCard"></div><div class="va-ear" id="vaEar" aria-live="polite"></div></div>
    <div class="va-btns"><button type="button" class="btn dan" data-act="vano">${ic("x")}No está</button><button type="button" class="btn pri" data-act="vasi">${ic("check")}Sí, está</button></div>
    <div class="va-sec"><button type="button" data-act="vaskip">${ic("skip")}<span>Después</span></button><button type="button" data-act="varep">${ic("sound")}<span>Repetir</span></button><button type="button" data-act="vaundo">${ic("undo")}<span>Deshacer</span></button><button type="button" data-act="vapause" id="vaPz">${ic("mic")}<span>Pausa</span></button></div>`;
  pushLayer("asst", vaClose);
  FX.unlock(); FX.hit("whoosh");
  (async () => { try { VA.wake = await navigator.wakeLock?.request("screen"); } catch (e) { VA.wake = null; } })();
  const intro = "Revisión por voz" + (kind === "room" ? " de " + scase(ctx).toLowerCase() : " de " + hname(ctx)) + ". Son " + list.length + (list.length === 1 ? " pendiente" : " pendientes") + ". " + (SRC ? "Respóndeme sí, no, o siguiente." : "Responde con los botones.");
  vaAsk(intro);
}

/* ---------- v15: conversación libre por voz (pregúntale lo que quieras al inventario) ---------- */
function vaChatUI(msg) {
  const card = $("vaCard"); if (!card) return;
  const c = VA.chat || { q: "", a: "" };
  card.dataset.tok = "";
  card.innerHTML = c.q || c.a || VA.thinking
    ? `<div class="va-chat">${c.q ? `<div class="va-you">${esc(c.q)}</div>` : ""}${VA.thinking ? `<div class="va-ai think">${ic("spark")}<span>${esc(VA.got || "Pensando…")}</span></div>` : c.a ? `<div class="va-ai">${esc(vzClean(c.a))}</div>` : ""}</div>`
    : `<div class="va-chat"><div class="va-ai">Soy Lumen. Pregúntame lo que quieras.</div><div class="va-ex">Por ejemplo: «¿cuántas sillas hay?», «marca que el 730390 no está», «propón la baja de ese monitor», «¿cómo finalizo un inventario?» o cuéntame un chiste.</div></div>`;
  vaEar(msg);
}
function vaChatType(v) { // pregunta escrita: calla a Lumen y se procesa igual que una dicha
  VA.sayId++; try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {} VA.speaking = false; vaStopRec(); VA.heard = ""; VA.lastT = "";
  vaChatHear(v);
}
function vaChatStop() { // «Callar»: deja de hablar y se pone a escuchar
  if (VA.thinking) return;
  VA.sayId++; try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {} VA.speaking = false; vaUI(); if (!VA.typing) vaListen();
}
function vaChatSay(txt) { VA.chat.a = txt; (VA.chat.hist = VA.chat.hist || []).push({ persona: String(VA.chat.q || "").slice(0, 200), tu: String(txt || "").slice(0, 500) }); VA.chat.hist = VA.chat.hist.slice(-6); vaUI(); vaSay(txt, vaListen); }

/* ---------- v21: reflejos de Lumen: lo común se contesta aquí, al instante y sin internet ---------- */
const VR_SEC = [[/\b(inicio|principal|home)\b/, "inicio"], [/\b(buscar|busqueda|buscador)\b/, "buscar"], [/\b(actividad|bitacora|historial)\b/, "actividad"], [/\b(configuracion|ajustes|opciones|mas)\b/, "mas"], [/\b(salones|salon|areas)\b/, "salones"], [/\b(escanear|escaner|camara|escaneo)\b/, "escanear"], [/\bbajas?\b/, "bajas"], [/\bfotos?\b/, "fotos"], [/\bfechas?\b/, "fechas"], [/\bcerebro\b/, "cerebro"], [/\b(mapa|maqueta|plano)\b/, "mapa"], [/\bayuda\b/, "ayuda"]];
const VR_STOP = new Set("cuantos cuantas cuanto hay tengo tengan tienen tiene tenemos en total el la los las de del bienes bien articulos articulo cosas que existen quedan por favor me dices puedes decir dime inventario aqui registrados registradas hemos un una y para a con".split(" "));
const vrNum = (n) => Math.round(n).toLocaleString("es-MX");
function vaReflex(text, t) {
  const say = (x) => vaChatSay(x), n = t ? t.split(" ").length : 0;
  if (!t || n > 14) return false;
  // «¿dónde hay proyectores?» → el mapa pinta los lugares donde hay
  const dh = t.match(/^(?:oye |lumen )?(?:donde hay|en (?:que|cuales) (?:salones|lugares|edificios) hay|muestrame donde hay)\s+(?:un |una |unos |unas )?(.+?)$/);
  if (dh && window.Mapa) { const q = dh[1].replace(/(es|s)$/, (m) => (dh[1].length > 5 ? "" : m)); let n = 0; const nq = mpNz(q); for (const tok of Object.keys(C.S.inv.i)) if (mpNz(descOf(tok)).includes(nq)) n++; if (n) { say(`Hay ${fmtN(n)} en el inventario. Te muestro en el mapa en qué lugares.`); setTimeout(() => { MP.pending = { kind: "filt", key: q }; if (U.view === "mapa" && MP.ctl) { MP.ctl.filter(q); MP.pending = null; } else goView("mapa"); }, 350); return true; } }
  // «¿qué está abierto?» → lugares con horario abiertos ahora
  if (window.Mapa && /^(?:oye |lumen )?(?:que (?:lugares |oficinas |areas )?(?:esta|estan) abiert[oa]s?(?: ahorita| ahora)?|que hay abierto(?: ahorita| ahora)?)$/.test(t)) { say("Te muestro en el mapa qué está abierto ahorita (de los lugares que tienen su horario)."); setTimeout(() => { MP.pending = { kind: "search", key: "abierto" }; if (U.view === "mapa" && MP.ctl) { MP.ctl.focus("search", "abierto"); MP.pending = null; } else goView("mapa"); }, 350); return true; }
  // lugares del plantel: «¿dónde está la biblioteca?», «cómo llego al laboratorio…», «llévame a los baños»
  // herramientas por voz
  if (/^(?:oye |lumen )?(?:cuantos (?:debo|tengo que|hay que) revisar(?: por| al) dia|voy a tiempo|plan para terminar|cuando (?:termino|terminamos|acabamos))/.test(t)) { say("Te abro el plan para terminar."); setTimeout(() => planSheet(), 300); return true; }
  if (/^(?:oye |lumen )?(?:conteo fisico|quiero contar|contar (?:las |los )?(?:sillas|mesas|cosas|articulos)(?: del salon)?)$/.test(t)) { say("Va. Elige el salón que vas a contar."); setTimeout(() => countSheetPick(), 300); return true; }
  if (window.Mapa && /^(?:oye |lumen )?(?:buscar|busca|ruta para buscar|donde busco) (?:lo que no esta|los faltantes|lo perdido)$/.test(t)) { say("Te armo la ruta por los lugares con artículos marcados «No está»."); setTimeout(() => mpOpen("missing", "", false), 350); return true; }
  // «¿dónde va el 735293?» → dónde debe estar ese artículo, con su lugar exacto
  const mbw = t.match(/^(?:oye |lumen )?(?:donde (?:esta|va|debe estar|queda|se pone|lo pongo)|llevame al?|ubica(?:me)?(?: el)?)\s+(?:el |la )?(?:marbete |numero |articulo |bien )?(\d{4,8})$/);
  if (mbw && window.Mapa) { const tok = C.findTok(mbw[1]); if (tok) { const PL = mpPlace(tok) || {}; say(`El ${mbw[1]} (${descOf(tok).split(/[,.;]/)[0].toLowerCase()}) va en ${PL.lugar ? PL.lugar.replace(" · ", " del ") : scase(areaOf(tok) || "un área sin nombre")}${PL.q ? (PL.q.n ? ". Lugar exacto: " + PL.q.n : ". Tiene su lugar exacto marcado") : ""}. Te lo muestro en el mapa.`); setTimeout(() => mpOpen("item", tok, !!(PL.q || PL.lugar)), 350); return true; } }
  const plq = t.match(/^(?:oye |lumen )?(?:donde (?:esta|estan|queda|quedan|se encuentra|se encuentran|encuentro)|como (?:llego|le hago para llegar|voy|me voy)(?: a| al| hasta)?|llevame(?: a| al| hasta)|guiame(?: a| al| hasta)|ubicame|ubica|en que edificio (?:esta|queda))\s+(.+?)$/);
  if (plq && window.Mapa && !/\b(marbete|numero)\b/.test(plq[1]) && !/\d{5,}/.test(plq[1]) && !(/^(llevame|guiame)/.test(t) && VR_SEC.some(([re]) => re.test(plq[1])))) {
    const hit = mpFind(plq[1]);
    if (hit) {
      const w = mpWhere(hit.kind, hit.key) || {}, nm = hit.kind === "room" ? hit.name : hit.name;
      const go = /^(como|llevame|guiame)/.test(t.replace(/^(oye|lumen) /, ""));
      if (w.none) say(nm + " todavía no está ubicado en el mapa. Te lo muestro para que alguien le asigne su edificio.");
      else if (hit.kind === "room" || hit.kind === "sec") say(nm + " está en " + (w.sec && w.sec !== nm ? w.sec + ", " : "") + (w.bld || "el plantel") + (w.alta ? ", planta alta" : "") + "." + (w.ref ? " " + w.ref + "." : "") + " Te abro la ruta.");
      else if (hit.kind === "poi") say("Te abro la ruta a " + nm + "." + (w.ref ? " " + w.ref + "." : ""));
      else say("Te abro la ruta a " + (w.bld || nm) + ".");
      setTimeout(() => mpOpen(hit.kind, hit.key, go || !w.none), 350);
      return true;
    }
  }
  // navegación
  const nav = t.match(/^(por favor )?(abre|abrir|abreme|ve a|ir a|vamos a|llevame a|llevame|muestrame|ensename|quiero ver|ponme|pon)( la| el| las| los)?( pantalla| seccion| pestana| apartado)?( de| del)? (.+)$/);
  if (nav && !/\d{3}/.test(nav[6])) {
    const hit = VR_SEC.find(([re]) => re.test(nav[6]));
    const sub = hit && hit[1] === "bajas" ? (/sugerid/.test(nav[6]) ? "sugeridas" : /propuest/.test(nav[6]) ? "propuestas" : /\blistas?\b/.test(nav[6]) ? "listas" : /\bya\b/.test(nav[6]) ? "ya_en_baja" : /resumen/.test(nav[6]) ? "resumen" : "") : "";
    if (hit && nav[6].split(" ").length <= 4) { vaRunChat({ accion: "abrir_seccion", seccion: hit[1], ...(sub ? { subseccion: sub } : {}), decir: "Va." }); return true; }
  }
  // un marbete: dónde está, quién lo tiene, qué es, ábrelo
  const mbq = t.match(/\b(donde esta|donde queda|quien tiene|de quien es|que es|dime|busca|abre|abrir|ensename|muestrame|cual es|a quien pertenece)\b.*?\b(?:marbete|numero|articulo|el)?\s*((?:\d[\s,.-]?){5,7}\d?)\s*$/);
  if (mbq) {
    const dig = mbq[2].replace(/\D/g, "");
    if (dig.length >= 5 && dig.length <= 7) {
      const tok = Object.keys(C.S.inv.i).find((k) => String(mbOf(k)).replace(/\D/g, "") === dig);
      if (!tok) { say("No encontré el marbete " + dig.split("").join(" ") + ". ¿Me lo dices otra vez?"); return true; }
      if (/^(abre|abrir|ensename|muestrame)\b/.test(mbq[1])) { vaRunChat({ accion: "abrir_articulo", marbete: dig }); return true; }
      const own = C.owner(tok), ar = areaOf(tok), m = C.getMark(own, tok);
      say("El " + vaSpokenMb(tok) + " es " + (vaDesc(tok) || "un bien") + (own !== C.SIN ? ", de " + tcase(own) : ", sin resguardante") + (ar ? ", en " + scase(ar) : "") + (m ? (m.e === "si" ? ". Ya está marcado como presente." : ". Está marcado como que no está.") : ". Todavía no se revisa."));
      return true;
    }
  }
  // avance
  if (/\b(cuanto llevo|cuanto llevamos|como voy|como vamos|que tal voy|cuanto falta|cuantos faltan|cuanto me falta|mi avance|el avance|avance general)\b/.test(t) && n <= 8) {
    const x = C.totals(), pend = x.total - x.rev;
    say("Van " + vrNum(x.rev) + " de " + vrNum(x.total) + " bienes revisados, faltan " + vrNum(pend) + ". " + vrNum(x.si) + " presentes y " + vrNum(x.no) + " que no están."); return true;
  }
  // cuántos…
  if (/^(cuantos|cuantas)\b/.test(t) || /\b(cuantos|cuantas)\b.*\b(hay|tiene|tienen|tengo|tenemos|quedan)\b/.test(t)) {
    const rows = vaRows(), words = t.split(" "), per = t.match(/\b(?:tiene|tienen|tiene a cargo|le tocan a|de)\s+(.+)$/);
    let f = {}, label = "";
    const pm = per && per[1] && !/^(el|la|los|las|un|una)\b/.test(per[1]) ? vaFindName(per[1], "persona") : null;
    if (pm && pm.name) { f.resguardante = pm.name; label = "a cargo de " + hname(pm.name); }
    else {
      const em = t.match(/\ben\s+(?:el |la |los |las )?(.+?)$/), am = em ? vaFindName(em[1].replace(/^(salon|area|oficina)\s+/, ""), "area") : null;
      const core = words.filter((w) => !VR_STOP.has(w) && w.length > 1).join(" ");
      if (am && am.name) { f.area = am.name; label = "en " + scase(am.name); const c2 = core.replace(new RegExp(vnorm(em[1]).split(" ").join("|"), "g"), "").replace(/\b(salon|area|oficina)\b/g, "").replace(/\s+/g, " ").trim(); if (c2) f.texto = c2; }
      else if (/\b(faltan|pendientes|sin revisar|por revisar)\b/.test(t)) f.revision = "pendiente";
      else if (/\bno estan\b|\bfaltantes\b/.test(t)) f.revision = "no_esta";
      else if (core) f.texto = core;
    }
    if (f.revision && f.texto) delete f.texto;
    const l = vaFiltra(rows, f);
    if (!l.length && f.texto) return false; // no entendí el tipo de bien: que lo resuelva la IA
    const st = vzStats(l), what = f.revision === "pendiente" ? "bienes pendientes de revisar" : f.revision === "no_esta" ? "bienes marcados como que no están" : f.texto ? f.texto : "bienes";
    say("Hay " + vrNum(st.total) + " " + what + (label ? " " + label : "") + (f.revision ? "" : ": " + vrNum(st.presentes) + " presentes, " + vrNum(st.no_esta) + " que no están y " + vrNum(st.pendientes) + " pendientes") + ".");
    return true;
  }
  if (/\b(cuanto vale|cuanto valen|valor total|cuanto cuesta)\b.*\b(todo|inventario|total)\b/.test(t)) { const st = vzStats(vaRows()); say("El inventario completo vale unos " + vrNum(st.valor_total) + " pesos."); return true; }
  return false;
}

/* ---------- v21: Lumen sabe lo que dice la guía de ayuda (app, portal, glosario y preguntas frecuentes), sin internet ---------- */
const vsPlain = (h) => String(h || "").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const VS_STOP = new Set("cuentame hablame platicame cuentanos dinos ensename muestrame quien quienes cuando fue fueron invento creo doy das da pongo pones tengo tienes quiero necesito saber hacer como que es el la los las de del un una y o para por se me mi mis tu con en a al lo le puedo puedes hago hacer quiero dime explicame explica sirve sirven cual cuales donde esta estan hay".split(" "));
let VS_IDX = null;
function vsIndex() {
  if (VS_IDX) return VS_IDX; const AY = window.AYUDA || {}, out = [];
  const words = (x) => vnorm(x || "").split(" ").filter((y) => (y.length > 2 || y === "qr") && !VS_STOP.has(y));
  const add = (kind, key, ans, extra, low) => { const w = words(key + " " + (extra || "")); if (w.length && ans) out.push({ kind, w: new Set(w), lw: new Set(words(low).filter((y) => !w.includes(y))), tw: new Set(vnorm(key).split(" ").filter((x) => x.length > 2 && !VS_STOP.has(x)).map(vsSt)), key: vnorm(key), ans }); };
  for (const g of AY.glosario || []) add("def", g[0], g[0] + ": " + vsPlain(g[1]));
  for (const f of AY.faq || []) add("faq", f.q, vsPlain(f.a), "");
  for (const b of window.BIBLIOTECA || []) add("lib", b.t, vsPlain(b.x), b.kw, b.x);
  for (const grp of [AY.app || [], AY.portal || []]) for (const t of grp) add("tema", t.t, vsPlain(t.q) + " " + (t.pasos || []).slice(0, 3).map((x, i) => (i + 1) + ". " + vsPlain(x)).join(" "), (t.kw || "") + " " + (t.q || ""), vsPlain((t.pasos || []).join(" ")));
  return (VS_IDX = out);
}
const VS_SYN = { letra: "texto", letras: "texto", tamano: "tamano", oscuro: "tema", foto: "fotos", fotografia: "fotos", codigo: "qr", camara: "escanear", escaneo: "escanear", propongo: "proponer", finalizo: "finalizar", etiqueta: "etiquetas", celular: "app", telefono: "app", contrasena: "sesion", clave: "sesion" };
const vsSt = (w) => (w.length > 4 ? w.replace(/(es|s)$/, "") : w).slice(0, 5);
const vsSame = (a, b) => !!a && !!b && vsSt(a.key.split(" ").find((w) => w.length > 3 && !VS_STOP.has(w)) || "") === vsSt(b.key.split(" ").find((w) => w.length > 3 && !VS_STOP.has(w)) || "");
let VS_DF = null;
function vsDf(idx) { if (VS_DF) return VS_DF; const m = new Map(); for (const e of idx) { const seen = new Set(); for (const w of e.w) { for (const k of [w, vsSt(w)]) if (!seen.has(k)) { seen.add(k); m.set(k, (m.get(k) || 0) + 1); } } } return (VS_DF = m); }
function vaSaber(text, t) {
  if (!/^(quien|quienes|cuando|cuentame|hablame|platicame|explicame|historia|origen|de donde|que paso|en que consiste|que tipos|cuales son|como|que pasa|que es|que son|para que|donde (se|puedo|esta la)|se puede|puedo|explicame|ayuda|que hago|por que|cual es la diferencia|que significa|a que se refiere|que quiere decir|como se|como le|me puedes explicar|dime como)\b/.test(t) && !/\b(como (se|puedo|hago|le hago)|que significa|para que sirve|que es un|que es una)\b/.test(t)) return false;
  const q = t.split(" ").filter((x) => (x.length > 2 || x === "qr") && !VS_STOP.has(x)).map((x) => VS_SYN[x] || x); if (!q.length) return false;
  const idx = vsIndex(), N = idx.length, df = vsDf(idx), whatIs = /^(que es|que son|que significa|a que se refiere|que quiere decir)\b/.test(t), how = /^(como|puedo|se puede|que hago|dime como|me puedes explicar)\b/.test(t);
  const p5 = vsSt;
  let best = null, bs = 0, second = 0, loose = null, ls = 0;
  for (const e of idx) {
    let sc = 0, hit = 0, th = false;
    for (const x of q) {
      let m = 0, y0 = x;
      if (e.w.has(x)) m = 1; else if (x.length >= 4) for (const y of e.w) if (y.length >= 4 && p5(y) === p5(x)) { m = 0.8; y0 = y; break; }
      if (!m && e.lw.size) { if (e.lw.has(x)) m = 0.45; else if (x.length >= 4) for (const y of e.lw) if (y.length >= 4 && p5(y) === p5(x)) { m = 0.35; y0 = y; break; } }
      if (m) { hit++; if (e.tw.has(vsSt(x))) th = true; sc += m * Math.log(1 + N / (df.get(y0) || df.get(p5(y0)) || 1)) * (e.tw.has(vsSt(x)) ? 2 : 1); }
    }
    if (!hit) continue;
    const cov = hit / q.length; let f = sc * (0.4 + cov);
    if (e.kind === "def") { if (whatIs && e.key && t.includes(e.key)) f += 4; else if (how) f *= 0.4; }
    if (e.kind === "tema" && how) f *= 1.15;
    if (f > ls && cov >= 0.25) { ls = f; loose = e; }
    if (!th || cov < 0.34) continue;
    if (e.kind === "lib" && how) f *= 0.75;
    if (f > bs) { if (!best || !vsSame(best, e)) second = bs; bs = f; best = e; } else if (f > second && !vsSame(best, e)) second = f;
  }
  // solo contesta sola si está segura; si hay duda y hay IA, que la IA razone (ya tiene el manual completo)
  const sure = best && bs >= 2.5 && bs >= second * 1.05;
  if (!sure) { if (vaUseAI() || !loose || ls < 2) return false; best = loose; bs = ls; vaChatSay((navigator.onLine === false ? "Sin internet, lo más parecido" : "Lo más parecido") + " que tengo es esto: " + (loose.ans.length > 380 ? loose.ans.slice(0, 380).replace(/\s+\S*$/, "") + "…" : loose.ans)); return true; }
  if (!best || bs < 2.5) return false;
  vaChatSay(best.ans.length > 420 ? best.ans.slice(0, 420).replace(/\s+\S*$/, "") + "… Para ver todo, abre la Ayuda en Más." : best.ans);
  return true;
}

/* ---------- v21: cuentas, fecha y hora, lo más caro y lo más antiguo: al instante y sin internet ---------- */
function vaCalc(t) {
  let m = t.match(/^(?:cuanto es|cuanto da|calcula|calculame|cuanto son|cuanto seria|dime cuanto es)\s+(.+)$/); if (!m) return null;
  let e = " " + m[1].replace(/\$/g, "").replace(/\bpesos\b/g, "") + " "; const num = (x) => x.replace(/(\d),(?=\d{3}\b)/g, "$1");
  e = num(e);
  let r;
  if ((r = e.match(/^\s*(\d+(?:\.\d+)?)\s*(?:por ciento|porciento|%)\s+de\s+(\d+(?:\.\d+)?)\s*$/))) return [+r[1] * +r[2] / 100, r[1] + " por ciento de " + r[2]];
  if ((r = e.match(/^\s*(\d+(?:\.\d+)?)\s+(mas|con|sin)\s+iva\s*$/))) { const b = +r[1]; return r[2] === "sin" ? [b / 1.16, r[1] + " sin IVA"] : [b * 1.16, r[1] + " más IVA"]; }
  if ((r = e.match(/^\s*(?:el\s+)?iva\s+de\s+(\d+(?:\.\d+)?)\s*$/))) return [+r[1] * 0.16, "el IVA de " + r[1]];
  if ((r = e.match(/^\s*(?:la\s+)?raiz(?: cuadrada)? de\s+(\d+(?:\.\d+)?)\s*$/))) return [Math.sqrt(+r[1]), "la raíz de " + r[1]];
  const ex = e.replace(/\bmultiplicado por\b|\bpor\b|\bx\b/g, "*").replace(/\bdividido entre\b|\bdividido por\b|\bentre\b/g, "/").replace(/\bmas\b/g, "+").replace(/\bmenos\b/g, "-").replace(/\bal cuadrado\b/g, "**2").replace(/\s+/g, "");
  if (!/^[\d.+\-*/()]+$/.test(ex) || !/\d[+\-*/]/.test(ex) || ex.length > 60) return null;
  const v = vaArith(ex); return Number.isFinite(v) ? [v, null] : null;
}
// evaluador pequeño de + - * / ** y paréntesis (sin eval: la política de seguridad de la app lo prohíbe)
function vaArith(src) {
  let i = 0; const peek = () => src[i], num = () => { const m = src.slice(i).match(/^\d+(\.\d+)?/); if (!m) throw 0; i += m[0].length; return +m[0]; };
  const atom = () => { if (peek() === "(") { i++; const v = add(); if (src[i++] !== ")") throw 0; return v; } if (peek() === "-") { i++; return -atom(); } return num(); };
  const pow = () => { const b = atom(); if (src.slice(i, i + 2) === "**") { i += 2; return Math.pow(b, pow()); } return b; };
  const mul = () => { let v = pow(); while (peek() === "*" || peek() === "/") { const o = src[i++]; const r = pow(); v = o === "*" ? v * r : v / r; } return v; };
  const add = () => { let v = mul(); while (peek() === "+" || peek() === "-") { const o = src[i++]; const r = mul(); v = o === "+" ? v + r : v - r; } return v; };
  try { const v = add(); return i === src.length ? v : NaN; } catch (e) { return NaN; }
}
const vaNumTxt = (v) => { const a = Math.abs(v), d = a >= 100 || Number.isInteger(v) ? 0 : 2; return v.toLocaleString("es-MX", { maximumFractionDigits: d }); };
function vaExtra(text, t) {
  const say = (x) => vaChatSay(x);
  const tc = String(text || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[¿?¡!]/g, " ").replace(/\s+/g, " ").trim(), c = vaCalc(tc); if (c) { say((c[1] ? c[1].replace(/\b(\d{4,})\b/g, (x) => (+x).toLocaleString("es-MX")) + " es " : "Da ") + vaNumTxt(c[0]) + "."); return true; }
  if (/^(que hora es|que horas son|me dices la hora|dime la hora)\b/.test(t)) { say("Son las " + new Date().toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" }) + "."); return true; }
  if (/^(que dia es hoy|que fecha es hoy|a que estamos|que dia es|en que fecha estamos)\b/.test(t)) { say("Hoy es " + new Date().toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) + "."); return true; }
  const sup = t.match(/^(?:cual es |que es |cual es el |dime )?(?:el |la |lo )?(?:bien |articulo |cosa )?(mas caro|mas cara|de mas valor|mas barato|mas barata|mas antiguo|mas antigua|mas viejo|mas vieja|mas nuevo|mas nueva|mas reciente)(?: (?:del|de la|de|en el|en la|en) (.+))?$/);
  if (sup) {
    const k = sup[1], rows = vaRows(), f = {}; let lab = "";
    if (sup[2] && !/^(inventario|todo|plantel|conalep|escuela)$/.test(sup[2])) { const am = vaFindName(sup[2], "area"), pm = am && am.name ? null : vaFindName(sup[2], "persona"); if (am && am.name) { f.area = am.name; lab = " en " + scase(am.name); } else if (pm && pm.name) { f.resguardante = pm.name; lab = " de " + hname(pm.name); } else return false; }
    const l = vaFiltra(rows, f); let x;
    if (/car|valor/.test(k)) x = l.filter((y) => y.im > 0).sort((a, b) => b.im - a.im)[0];
    else if (/barat/.test(k)) x = l.filter((y) => y.im > 0).sort((a, b) => a.im - b.im)[0];
    else if (/antigu|viej/.test(k)) x = l.filter((y) => y.ts).sort((a, b) => a.ts - b.ts)[0];
    else x = l.filter((y) => y.ts).sort((a, b) => b.ts - a.ts)[0];
    if (!x) { say("No tengo datos suficientes para saberlo" + lab + "."); return true; }
    say("Lo " + k.replace(/a$/, "o") + lab + " es " + (vaDesc(x.tok) || "un bien") + ", marbete " + vaSpokenMb(x.tok) + (x.im ? ", vale " + vrNum(x.im) + " pesos" : "") + (x.fe ? ", factura del " + x.fe : "") + (x.own !== C.SIN ? ", lo tiene " + tcase(x.own) : "") + ".");
    return true;
  }
  return false;
}
function vaChatHear(text) {
  const t = vnorm(text), n = t ? t.split(" ").length : 0;
  VA.got = "";
  if (n <= 5 && /\b(adios|gracias|ya termine|terminar|termina|salir|cerrar|cierra|hasta luego|ya es todo|eso es todo|nada mas)\b/.test(t)) { vaSay("Listo, aquí estoy cuando me necesites.", () => closeLayer("asst")); return; }
  if (n <= 3 && /\b(pausa|espera|alto|silencio|callate)\b/.test(t)) { vaPause(); return; }
  if (n <= 4 && /\b(repite|repitelo|otra vez|de nuevo|que dijiste|no escuche)\b/.test(t) && VA.chat.a) { vaSay(VA.chat.a, vaListen); return; }
  if (VA.chat.pend) { // esperando un «sí» o un «no» antes de hacer un cambio
    const p = VA.chat.pend; VA.chat.pend = null; VA.chat.q = text.slice(0, 200);
    if (/\b(si|sip|claro|dale|hazlo|confirmo|confirmado|correcto|exacto|ok|okey|va|adelante|por favor)\b/.test(t) && !/\b(no|nel|nunca)\b/.test(t)) { p(); return; }
    if (/\b(no|nel|cancela|cancelalo|mejor no|olvidalo|detente)\b/.test(t)) { vaChatSay("Va, no hago nada."); return; }
  }
  if (vaReflex(text, t) || vaExtra(text, t) || vaSaber(text, t)) return;
  if (!vaUseAI()) { vaChatSay(SET.ia === false ? "Activa «Voz con inteligencia artificial» en Más para que pueda contestar." : VA.aiOff ? vaAiWhy() : "No hay internet en este momento."); return; }
  vaThink(text, null);
}
// nombre exacto (persona o salón) a partir de lo que dijo la IA; si hay varios parecidos, se pregunta
function vaFindName(txt, kind) {
  const nq = vnorm(txt || ""); if (!nq) return null;
  const names = kind === "area" ? C.areas().map((a) => a.name) : C.groups().map((g) => g.name).filter((n) => n !== C.SIN);
  const ex = names.filter((n) => vnorm(n) === nq); if (ex.length === 1) return { name: ex[0] };
  const c = names.filter((n) => vzMatch(vnorm(n), nq));
  return c.length === 1 ? { name: c[0] } : c.length > 1 ? { amb: c.slice(0, 4) } : null;
}
function vaRunChat(r) {
  const say = (t) => vaChatSay(t);
  const nav = (kind, fn) => {
    const f = vaFindName(r.texto, kind);
    if (!f) { say("No encontré «" + r.texto + "». ¿Me dices el nombre otra vez?"); return; }
    if (f.amb) { say("Encontré varios: " + f.amb.map((n) => (kind === "area" ? scase(n) : hname(n))).join(", ") + ". ¿Cuál?"); return; }
    VA.chat.a = r.decir || ""; closeThen("asst", () => fn(f.name));
  };
  switch (r.accion) {
    case "responder": say(r.decir || "No te entendí bien. ¿Me lo repites?"); return;
    case "repetir": say(VA.chat.a || "Todavía no he dicho nada."); return;
    case "ayuda": say("Pregúntame lo que quieras: cuántos hay, quién los tiene, dónde están, cuánto valen o cómo se usa la app. También puedo marcar un artículo, proponer una baja, abrir una pantalla o empezar la revisión de una persona."); return;
    case "terminar": vaSay(r.decir || "Listo.", () => closeLayer("asst")); return;
    case "pausa": vaPause(); return;
    case "ir_persona": nav("persona", (n) => go("per", n)); return;
    case "revisar_persona": nav("persona", (n) => { go("per", n); setTimeout(() => vaOpen("per", n), 450); }); return;
    case "ir_area": nav("area", (n) => go("room", n)); return;
    case "marcar_articulo": case "proponer_baja": case "quitar_baja": { vaChatWrite(r); return; }
    case "deshacer": {
      const u = VA.chat.undo; if (!u) { say("No tengo nada reciente que deshacer."); return; }
      VA.chat.undo = null; u.fn(); say("Listo, lo dejé como estaba."); return;
    }
    case "abrir_seccion": {
      const sec = r.seccion, sub = { resumen: "res", listas: "listas", propuestas: "sin", sugeridas: "sug", ya_en_baja: "ya", buscar: "bus" }[r.subseccion];
      const go1 = { inicio: () => tab("home"), buscar: () => tab("search"), actividad: () => tab("act"), mas: () => tab("more"), salones: () => A.rooms(), escanear: () => A.scanlook(), bajas: () => { if (sub) U.bt = sub; if (U.view !== "bajas") go("bajas"); else VIEWS.bajas.draw(true); }, fotos: () => A.fotos(), fechas: () => A.fechas(), cerebro: () => A.cerebro(), mapa: () => A.mapa(), ayuda: () => { if (U.view !== "help") go("help"); } }[sec];
      if (!go1) { say(r.decir || "No sé abrir esa pantalla."); return; }
      VA.chat.a = r.decir || ""; vaSay(r.decir || "Va.", () => closeLayer("asst")); setTimeout(() => { try { go1(); } catch (e) { console.error(e); } }, 420); return;
    }
    case "abrir_articulo": {
      const mb = String(r.marbete || ""), tok = Object.keys(C.S.inv.i).find((t) => String(mbOf(t)).replace(/\D/g, "") === mb);
      if (!tok) { say("No encontré el marbete " + (/^\d{6}$/.test(mb) ? mb.slice(0, 3) + ", " + mb.slice(3) : mb.split("").join(" ")) + "."); return; }
      closeThen("asst", () => openItem(tok, C.owner(tok))); return;
    }
  }
  say(r.decir || "No te entendí bien. ¿Me lo repites?");
}

// cambios reales hechos por la asistente: se valida todo aquí (el artículo debe existir) y siempre se puede deshacer
function vaChatWrite(r) {
  const say = (t) => vaChatSay(t);
  const mb = String(r.marbete || "").replace(/\D/g, ""), tok = Object.keys(C.S.inv.i).find((t) => String(mbOf(t)).replace(/\D/g, "") === mb);
  if (!tok) { say("No encontré el marbete " + (/^\d{6}$/.test(mb) ? mb.slice(0, 3) + ", " + mb.slice(3) : mb.split("").join(" ")) + " en el inventario."); return; }
  const own = C.owner(tok), prev = C.getMark(own, tok), keep = prev ? { e: prev.e, c: prev.c || "", n: prev.n || "" } : null;
  const back = () => { C.markTo(own, tok, keep ? keep.e : null, keep ? { c: keep.c, n: keep.n } : {}); };
  const spoken = vaSpokenMb(tok) + ", " + vaDesc(tok);
  let fn, ask;
  if (r.accion === "marcar_articulo") {
    if (prev && prev.e === r.estado && !r.nota && (r.estado === "no" || !r.condicion || prev.c === r.condicion)) { say("El " + spoken + " ya estaba marcado así."); return; }
    ask = r.decir || "¿Marco el " + spoken + " como " + (r.estado === "si" ? "presente" : "que no está") + "?";
    fn = () => {
      const patch = {}; if (r.estado === "si" && r.condicion) patch.c = r.condicion; if (r.estado === "no") patch.c = "";
      if (r.nota) patch.n = prev && prev.n ? (prev.n + " | " + r.nota).slice(0, 400) : r.nota;
      C.markTo(own, tok, r.estado, patch); FX.hit(r.estado === "si" ? "ok" : "err");
      VA.chat.undo = { fn: back }; U.lastItem = { tok, t: Date.now() };
      vaChatSay(r.decir || "Listo, el " + spoken + " quedó como " + (r.estado === "si" ? "presente" : "no está") + ". Si te equivoqué, dime «deshaz».");
    };
  } else if (r.accion === "proponer_baja") {
    ask = r.decir || "¿Propongo la baja del " + spoken + "?";
    fn = () => {
      const res = bajaSet(tok, r.motivo, r.nota || "");
      if (!res.ok) { say(res.msg); return; }
      bajaAuto(tok, r.motivo, r.nota || "", r.lista);
      FX.hit("stamp"); VA.chat.undo = { fn: back }; U.lastItem = { tok, t: Date.now() };
      vaChatSay(r.decir || "Listo, propuse la baja del " + spoken + " por " + res.mot.toLowerCase() + ". Di «deshaz» si fue error.");
    };
  } else {
    if (!bajaParse(prev && prev.n)) { say("El " + spoken + " no tiene baja propuesta."); return; }
    ask = r.decir || "¿Quito la propuesta de baja del " + spoken + "?";
    fn = () => { bajaQuita(tok); VA.chat.undo = { fn: back }; vaChatSay(r.decir || "Listo, quité la propuesta de baja del " + spoken + "."); };
  }
  if (r.seguro === false) { VA.chat.pend = fn; say(ask); return; }
  fn();
}
// pone el bien en la lista que dijo la persona (o en la última usada, o crea una)
async function bajaAuto(tok, mot, det, nombre) {
  try {
    let lid = "";
    const nq = vnorm(nombre || ""), L = C.bajaList();
    if (nq) { const h = L.find((l) => vnorm(l.nombre) === nq) || L.find((l) => vnorm(l.nombre).includes(nq) || nq.includes(vnorm(l.nombre))); lid = h ? h.id : await C.bajaNew({ nombre: C.clean(nombre).slice(0, 120), resp: S.user }); }
    else lid = U.lastLista && C.S.bajasEff[U.lastLista] ? U.lastLista : L[0] ? L[0].id : await C.bajaNew({ nombre: "Bajas " + new Date(C.now()).toLocaleDateString("es-MX", { month: "long", year: "numeric" }), resp: S.user });
    U.lastLista = lid; await bajaPut(lid, tok, mot, det, "");
  } catch (e) { console.error(e); }
}
function vaGreet() {
  const t = C.totals(), bj = bajasData(), n = first(S.user), pen = t.total - t.rev;
  const bits = [];
  if (pen > 0) bits.push("llevamos " + fmtN(t.rev) + " revisados y faltan " + fmtN(pen)); else bits.push("ya está todo revisado");
  if (bj.prop.length) bits.push("hay " + bj.prop.length + (bj.prop.length === 1 ? " baja propuesta" : " bajas propuestas"));
  return "Hola " + n + ", soy Lumen. " + (bits.length ? "Por cierto, " + bits.join(" y ") + ". " : "") + "¿En qué te ayudo?";
}
function vaChatOpen() {
  if (VA.on) return;
  if (!vaUseAI()) { snack(navigator.onLine === false ? "Sin internet no puedo conversar. Intenta cuando tengas señal." : "Activa «Voz con inteligencia artificial» en Más.", { icon: "mic" }); return; }
  Object.assign(VA, { on: true, kind: "chat", ctx: "", list: [], i: 0, paused: false, finished: false, quiet: 0, bad: 0, log: [], area: "", heard: "", got: "", done: 0, note: "", mic: !!SRC, typing: false, thinking: false, confirm: null, aiFail: 0, aiOff: false, aiWhy: 0, lastT: "", lastAt: 0, said: "", chat: { q: "", a: "" } });
  VA.gen++;
  let el = $("asst"); if (!el) { el = document.createElement("div"); el.id = "asst"; el.className = "asst"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Asistente Lumen"); document.body.appendChild(el); }
  el.hidden = false;
  el.innerHTML = `<div class="va-top"><button class="gb" type="button" data-act="vaclose" aria-label="Cerrar la conversación">${ic("x")}</button><div class="g-t"><b>Lumen</b><small>Tu asistente del inventario</small></div><span class="gb ghost" aria-hidden="true"></span></div>
    <div class="va-stage"><div class="va-card chat" id="vaCard"></div><div class="va-ear" id="vaEar" aria-live="polite"></div></div>
    <form class="va-form" id="vaForm" autocomplete="off"><input id="vaTxt" type="text" enterkeyhint="send" autocapitalize="sentences" placeholder="Escribe tu pregunta…" aria-label="Escribe tu pregunta para Lumen" maxlength="400"><button type="submit" class="va-send" aria-label="Enviar">${ic("arrow")}</button></form>
    <div class="va-sec"><button type="button" data-act="varep">${ic("sound")}<span>Repetir</span></button><button type="button" data-act="vastop">${ic("x")}<span>Callar</span></button>${SRC ? `<button type="button" data-act="vapause" id="vaPz">${ic("mic")}<span>Pausa</span></button>` : ""}</div>`;
  const tx = el.querySelector("#vaTxt");
  el.querySelector("#vaForm").onsubmit = (e) => { e.preventDefault(); const v = tx.value.trim(); if (!v || VA.thinking) return; tx.value = ""; vaChatType(v); };
  tx.onfocus = () => { VA.typing = true; vaStopRec(); vaUI(); };
  tx.onblur = () => { VA.typing = false; setTimeout(() => { if (VA.on && VA.kind === "chat" && !VA.thinking && !VA.speaking && !VA.paused) vaListen(); }, 350); };
  pushLayer("asst", vaClose);
  FX.unlock(); FX.hit("whoosh");
  (async () => { try { VA.wake = await navigator.wakeLock?.request("screen"); } catch (e) { VA.wake = null; } })();
  vaUI();
  let g = vaGreet(); if (!SRC) { g += " Aquí no puedo escucharte, así que escríbeme abajo."; VA.note = IOS && standalone() ? "En iPhone, la app instalada no deja usar el micrófono. Ábrela desde Safari para hablar; aquí puedes escribir." : ""; } VA.chat.a = g; vaUI(VA.note || ""); vaSay(g, vaListen);
}
function vaClose() {
  dropLayer("asst");
  VA.on = false; VA.gen++; clearTimeout(VA.timer); vaStopRec(); VA.sayId++; VA.speaking = false;
  try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {}
  try { VA.wake && VA.wake.release(); } catch (e) {} VA.wake = null;
  const el = $("asst"); if (el) { el.hidden = true; el.innerHTML = ""; }
  if (VA.done) snack(VA.done + (VA.done === 1 ? " artículo revisado" : " artículos revisados") + " por voz", { icon: "mic" });
  refresh();
}
function vaEar(msg) {
  const ear = $("vaEar");
  const state = VA.paused ? "pause" : VA.speaking ? "say" : VA.listening ? "listen" : "wait";
  const label = { pause: "En pausa", say: "Preguntando…", listen: "Te escucho", wait: VA.thinking ? "Pensando…" : VA.mic === false ? (VA.kind === "chat" ? "Escribe tu pregunta" : "Responde con los botones") : "Un momento…" }[state];
  ear.className = "va-ear " + state;
  ear.innerHTML = `<i class="vp" aria-hidden="true"></i><div><b>${label}</b>${VA.heard ? `<span>Escuché: «${esc(VA.heard)}»${VA.got ? " → <strong>" + esc(VA.got) + "</strong>" : ""}</span>` : `<span>${VA.mic === false ? (VA.kind === "chat" ? "Escribe abajo y te contesto en voz alta." : "Esta pantalla también funciona sin voz.") : (VA.kind === "chat" ? "Pregunta lo que quieras" : "Di «sí», «no» o «siguiente»")}</span>`}${msg ? `<span class="va-msg">${esc(msg)}</span>` : ""}</div>`;
  const pz = $("vaPz"); if (pz) { pz.innerHTML = VA.paused ? ic("mic") + "<span>Seguir</span>" : ic("pause") + "<span>Pausa</span>"; pz.dataset.act = VA.paused ? "varesume" : "vapause"; }
}
function vaUI(msg) {
  const el = $("asst"); if (!el || el.hidden || !VA.on) return;
  if (VA.kind === "chat") { vaChatUI(msg); return; }
  const tot = VA.list.length, pend = vaPend().length, rev = tot - pend, tok = VA.finished ? null : vaTok();
  $("vaBar").style.width = pct(rev, tot) + "%";
  $("vaPn").innerHTML = `<b>${fmtN(rev)}</b> de ${fmtN(tot)} revisados · ${pend ? (pend === 1 ? "queda 1" : "quedan " + fmtN(pend)) : "¡todo revisado!"}`;
  const card = $("vaCard");
  if (tok && !C.getMark(vaName(tok), tok)) {
    const sig = tok; if (card.dataset.tok !== sig) {
      card.dataset.tok = sig; const ar = areaOf(tok);
      card.innerHTML = `${ar ? `<span class="tg w">${ic("pin")}${esc(scase(ar))}</span>` : ""}<div class="va-q">¿Se encuentra?</div><div class="g-mb disp">${esc(mbOf(tok))}</div><div class="g-d">${esc(descOf(tok))}</div><div class="g-m">${esc(metaOf(tok))}</div>${VA.kind === "room" ? `<div class="g-m">${ic("user")} ${esc(tcase(C.owner(tok)))}</div>` : ""}`;
      if (FX.motion) { card.classList.remove("in"); void card.offsetWidth; card.classList.add("in"); }
    }
  } else {
    card.dataset.tok = "";
    card.innerHTML = `<div class="va-fin">${ring(pct(rev, tot), "big", pct(rev, tot) + "<small>%</small>")}<h2>${pend ? "En pausa" : "¡Revisaste todo!"}</h2><p class="muted">${pend ? fmtN(pend) + " pendientes por revisar." : "Ve el resumen para finalizar."}</p><button type="button" class="btn pri blk" data-act="vasum">${ic("flag")}Ver resumen</button>${pend ? `<button type="button" class="btn blk" data-act="varesume" style="margin-top:8px">${ic("mic")}Seguir preguntando</button>` : ""}</div>`;
    FX.fill(card);
  }
  vaEar(msg);
  el.querySelectorAll(".va-btns button,[data-act=vaskip],[data-act=varep]").forEach((b) => (b.disabled = !tok || VA.finished));
}
function vaTap(fn) { VA.paused = false; VA.finished = false; VA.gen++; vaStopRec(); VA.sayId++; try { window.speechSynthesis && window.speechSynthesis.cancel(); } catch (e) {} VA.speaking = false; VA.heard = ""; FX.unlock(); fn(); }
document.addEventListener("visibilitychange", () => { if (document.hidden && VA.on && !VA.paused) vaPause("Pausé porque saliste de la app."); });
Object.assign(A, {
  vavoice: () => vaOpen(U.view === "room" ? "room" : "per", U.cur),
  vaclose: () => closeLayer("asst"),
  vasi: () => vaTap(() => vaMark("si", "", "toque")),
  vano: () => vaTap(() => vaMark("no", "", "toque")),
  vaskip: () => vaTap(() => { if (vaPend().length > 1) { VA.i = (VA.i + 1) % VA.list.length; VA.got = "Para después"; vaAsk("Lo dejo para después."); } else vaAsk(""); }),
  varep: () => vaTap(() => { if (VA.kind === "chat") { vaSay(VA.chat.a || "Todavía no he dicho nada.", vaListen); return; } VA.area = ""; vaAsk(""); }),
  vachat: () => vaChatOpen(),
  vastop: () => vaChatStop(),
  bajas: () => { const f = () => { if (U.view !== "bajas") go("bajas"); }; if ($("sheet").open) closeThen("sheet", f); else f(); },
  bjtab: (el) => { U.bt = el.dataset.k; FX.hit("tap"); VIEWS.bajas.draw(true); },
  bjitem: (el) => bajaSheet(el.dataset.tok),
  bjfrom: () => { const t = $("shin").dataset.tok; bajaSheet(t); },
  bjmot: (el) => { BJ.mot = el.dataset.m; FX.hit("tap"); document.querySelectorAll("#shin .bj-mot button").forEach((b) => b.classList.toggle("on", b === el)); },
  bjgo: () => {
    if (!BJ.mot) { snack("Elige primero el motivo de la baja.", { bad: true }); FX.hit("err"); return; }
    const det = C.clean(($("bjDet") || {}).value || ""), r = bajaSet(BJ.tok, BJ.mot, det);
    if (!r.ok) { snack(r.msg, { bad: true }); FX.hit("err"); return; }
    FX.hit("stamp"); snack("Baja propuesta · " + r.mot, { icon: "archive" }); closeThen("sheet", () => V && V.update && V.update());
  },
  bjrm: () => { if (bajaQuita(BJ.tok)) { FX.hit("tap"); snack("Propuesta de baja quitada", { icon: "undo" }); } closeThen("sheet", () => V && V.update && V.update()); },
  bjfull: () => { const t = BJ.tok; closeThen("sheet", () => openItem(t, "")); },
  bjcopy: async () => { const t = bajaTxt(bajasData()); try { await navigator.clipboard.writeText(t); snack("Lista copiada", { icon: "copy" }); } catch (e) { snack("No se pudo copiar. Prueba «Compartir».", { bad: true }); } },
  bjshare: async () => { const t = bajaTxt(bajasData()); try { if (navigator.share) await navigator.share({ title: "Propuesta de bajas", text: t }); else { await navigator.clipboard.writeText(t); snack("Lista copiada", { icon: "copy" }); } } catch (e) { if (e && e.name !== "AbortError") snack("No se pudo compartir.", { bad: true }); } },
  bjcsv: () => { try { const b = new Blob([bajaCSV(bajasData())], { type: "text/csv;charset=utf-8" }), a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "bajas-" + new Date().toISOString().slice(0, 10) + ".csv"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); snack("Archivo descargado", { icon: "file" }); } catch (e) { snack("No se pudo crear el archivo.", { bad: true }); } },
  vaundo: () => vaTap(vaUndo),
  vapause: () => vaPause(),
  varesume: () => { VA.finished = false; vaResume(); },
  vasum: () => { const ctx = VA.ctx, kind = VA.kind; closeThen("asst", () => { if (kind === "per") { U.cur = ctx; go("sum"); } }); },
  vahelp: () => { vaPause(); sheet.open((box) => { box.innerHTML = `<div class="sh-head"><div class="t"><div class="sh-d" style="font-size:1.25rem">${ic("mic")} Qué puedo decir</div></div><button type="button" class="sh-x" data-act="close" aria-label="Cerrar">${ic("x")}</button></div>
    <ul class="hl-list">${[["«Sí», «aquí está», «lo tengo»", "lo marca presente"], ["«No», «no lo encuentro», «falta»", "lo marca que no está"], ["«Está pero roto» / «regular»", "presente con su estado"], ["«Siguiente», «luego lo busco»", "lo deja para después"], ["«Repite», «¿cuál?»", "vuelve a preguntar"], ["«¿Dónde está?»", "te dice su área"], ["«Detalles»", "marca, modelo, serie y valor"], ["«Deshaz», «el anterior»", "corrige la última respuesta"], ["«Ve al 730390»", "salta a ese marbete"], ["«Nota: le falta una pata»", "guarda una observación"], ["«¿Cuántos faltan?»", "te dice el avance"], ["«Pausa», «termina»", "se detiene"]].map(([a, b]) => `<li>${ic("check")}<span><b>${a}</b> ${b}</span></li>`).join("")}</ul>
    <p class="tiny" style="margin-top:10px">Funciona mejor en Chrome de Android, con buena señal. Si no te escucha, usa los botones: la app sigue preguntando en voz alta.</p>`; }, { onclose: () => { if (VA.on && !VA.finished) vaResume(); } }); },
});

Object.assign(A, {
  help: () => { const f = () => { if (U.view !== "help") go("help"); }; if ($("sheet").open) closeThen("sheet", f); else f(); },
  helpfull: () => closeThen("sheet", () => { if (U.view !== "help") go("help"); }),
  helptopic: (el) => { const id = el.dataset.id; closeThen("sheet", () => { U.topic = id; if (U.view !== "help") go("help"); else VIEWS.help.mount($("view").firstElementChild); }); },
  hsclr: () => { VIEWS.help.q = ""; $("hsq").value = ""; VIEWS.help.body(false); $("hsq").focus(); },
  tipx: (el) => { TIPS[el.dataset.id] = 1; wj("cnlp_tips", TIPS); const b = el.closest(".tipbar"); if (!b) return; FX.hit("tap"); if (!FX.motion) { b.remove(); return; } b.style.height = b.offsetHeight + "px"; requestAnimationFrame(() => { b.classList.add("gone"); b.style.height = "0px"; }); setTimeout(() => b.remove(), 380); },
  tipsreset: () => { for (const k of Object.keys(TIPS)) delete TIPS[k]; wj("cnlp_tips", TIPS); wj("cnlp_start", 0); SET.tips = true; saveSet(); FX.hit("ok"); snack("Listo: los consejos volverán a aparecer.", { icon: "bulb" }); },
  startx: () => { wj("cnlp_start", 1); const b = $("hStart"); b.innerHTML = ""; FX.hit("tap"); snack("Puedes volver a verlo en Más → Ayuda y guía.", { icon: "help" }); },
  textsz: (el) => { SET.text = +el.dataset.k; saveSet(); FX.hit("tap"); V.update(); },
  permenu: () => perMenu(),
  menugo: (el) => { const g = el.dataset.g; closeThen("sheet", () => { if (g === "guided") guidedOpen(U.cur); else if (g === "bulksi" || g === "bulkno") bulkSheet(U.cur, g === "bulksi" ? "si" : "no"); else if (g === "group") A.group(document.querySelector('[data-act="group"]') || el); else if (g === "share") shareSummary(U.cur); else if (g === "helpscr") helpSheet(); }); },
  backrev: () => { U.pf = "pend"; closeLayer("view"); },
  bulksi: () => bulkSheet(U.cur, "si"), bulkno: () => bulkSheet(U.cur, "no"),
  bulkgo: (el) => { const k = el.dataset.k; closeThen("sheet", () => bulkDo(U.cur, k)); },
  guided: () => guidedOpen(U.cur),
  gclose: () => closeLayer("guide"),
  ghelp: () => { sheet.open((box) => { box.innerHTML = `<div class="sh-head"><div class="t"><div class="sh-d" style="font-size:1.25rem">${ic("help")} Revisión uno por uno</div></div><button type="button" class="sh-x" data-act="close" aria-label="Cerrar">${ic("x")}</button></div><ul class="hl-list">${["Verás un bien a la vez, en grande.", "Toca <b>✓ Está</b> o <b>✗ No está</b>: pasa solo al siguiente.", "También puedes <b>arrastrar la tarjeta</b> a la derecha (está) o a la izquierda (no está).", "<b>Saltar</b> deja el bien pendiente; vuelve al final.", "<b>Anterior</b> regresa al bien de antes para corregirlo.", "<b>Foto</b> y <b>Ficha</b> sirven para evidencia y observaciones.", ...(SRC ? ["<b>Micrófono</b> (arriba): manos libres. Te leo cada bien y dices <b>«está»</b>, <b>«no está»</b>, <b>«siguiente»</b>, <b>«anterior»</b>, <b>«repite»</b>, <b>«malo»</b> o <b>«regular»</b>. Di <b>«pausa»</b> para parar."] : [])].map((x) => `<li>${ic("check")}<span>${x}</span></li>`).join("")}</ul>`; }); },
  gsi: () => gmark("si"), gno: () => gmark("no"), gskip: () => gskip(),
  gvoice: () => { if (VO.on) { voiceOff("Voz apagada.", false); FX.hit("tap"); } else { SET.voice = true; saveSet(); FX.hit("tap"); voiceStart(false); } },
  gprev: () => { if (G.i > 0) { G.i--; G.sticky = true; G.dir = 0; G.sig = ""; gdraw(false); FX.hit("tap"); } },
  gclear: () => { const tok = G.list[G.i]; if (!tok) return; C.markTo(G.name, tok, null); G.sticky = true; G.sig = ""; FX.hit("undo"); gdraw(false); },
  gcond: (el) => { const tok = G.list[G.i], m = tok && C.getMark(G.name, tok); if (!m) return; const c = m.c === el.dataset.c ? "" : el.dataset.c; C.markTo(G.name, tok, m.e, { c }); FX.hit("tap"); G.sticky = true; G.sig = ""; gdraw(false); },
  gscan: () => { U.cur = G.name; openScan("inv"); },
  gphoto: () => { const tok = G.list[G.i]; if (tok) scanPhoto(tok); },
  gitem: () => { const tok = G.list[G.i]; if (tok) { G.sticky = true; openItem(tok, G.name); } },
  gsum: () => { closeThen("guide", () => go("sum")); },
});
$("hhelp").onclick = () => { FX.hit("tap"); helpSheet(); };

/* =================== v6: almacenamiento protegido, errores y estado de la app =================== */
const DIAG = { errs: [], persisted: null, quota: null, usage: null, lastSnack: 0 };
async function storageInfo() {
  try {
    if (navigator.storage?.persisted) { DIAG.persisted = await navigator.storage.persisted(); if (!DIAG.persisted && navigator.storage.persist) DIAG.persisted = await navigator.storage.persist(); }
    if (navigator.storage?.estimate) { const e = await navigator.storage.estimate(); DIAG.quota = e.quota || null; DIAG.usage = e.usage || null; }
  } catch (e) {}
  return DIAG;
}
function noteErr(msg, where) {
  msg = String(msg || "").slice(0, 240);
  if (!msg || /^Script error|ResizeObserver|AbortError|The operation was aborted|Load failed|Failed to fetch|NetworkError/i.test(msg)) return;
  DIAG.errs.push({ t: Date.now(), m: msg, w: where || "" }); if (DIAG.errs.length > 20) DIAG.errs.shift();
  if (Date.now() - DIAG.lastSnack > 20000) { DIAG.lastSnack = Date.now(); snack("Algo no salió como debía. Tus marcas están guardadas.", { icon: "warn", action: "Ver detalles", onAction: () => A.diag() }); }
}
window.addEventListener("error", (e) => noteErr(e.message, (e.filename || "").split("/").pop() + ":" + (e.lineno || "")));
window.addEventListener("unhandledrejection", (e) => { const r = e.reason; if (r && (r.net || r.auth)) return; noteErr(r?.message || r, "promesa"); });
/* tiempo que falta a tu ritmo actual (solo si llevas marcando de corrido: ≥5 marcas en la última hora y la última hace menos de 10 min) */
function etaMins(name, left, at) {
  if (!left) return 0;
  const nowT = at || C.now(), ev = S.log.filter((e) => e.name === name && (e.k === "si" || e.k === "no") && e.t >= nowT - 60 * 60000 && e.t <= nowT + 6e4);
  if (ev.length < 5 || nowT - ev[ev.length - 1].t > 10 * 60000) return 0;
  const span = Math.max(2, (nowT - ev[0].t) / 60000);
  const m = left / (ev.length / span);
  return m > 12 * 60 ? 0 : Math.max(1, Math.ceil(m));
}
function etaTxt(name, left) {
  const m = etaMins(name, left); if (!m) return "";
  return " · a tu ritmo faltan ≈ " + (m < 60 ? m + " min" : Math.floor(m / 60) + " h " + (m % 60 ? (m % 60) + " min" : "")).trim();
}
function skewTxt(ms) { const a = Math.abs(ms || 0), m = Math.round(a / 60000); const d = m >= 1440 ? Math.round(m / 1440) + " día(s)" : m >= 60 ? Math.floor(m / 60) + " h " + (m % 60) + " min" : m >= 1 ? m + " min" : Math.round(a / 1000) + " s"; return (ms < 0 ? "atrasada " : "adelantada ") + d; }
let skewWarned = false;
function skewCheck() { if (skewWarned || !S.skewSet || Math.abs(S.skew) < 5 * 60000) return; skewWarned = true; snack("La hora de tu teléfono está " + skewTxt(S.skew) + ". La app la corrige, pero activa la «hora automática» en Ajustes del teléfono.", { icon: "clock", ms: 9000 }); }
function mbytes(n) { return n == null ? "—" : n >= 1e9 ? (n / 1e9).toFixed(1) + " GB" : Math.max(0.1, n / 1e6).toFixed(n < 1e7 ? 1 : 0) + " MB"; }
function diagLines() {
  const ua = navigator.userAgent, br = /Edg\//.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Chrome\//.test(ua) ? "Chrome" : /Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "Otro";
  const so = (ua.match(/Android [\d.]+|iPhone OS [\d_]+|Windows NT [\d.]+|Mac OS X [\d_.]+/) || [""])[0].replace(/_/g, ".");
  return [
    ["Versión de la app", C.VERSION],
    ["Usuario", S.user || "—"],
    ["Conexión", navigator.onLine ? "Con internet" : "Sin internet"],
    ["Cambios por enviar", String(S.ops.length)],
    ["Último envío", S.lastSync ? fdt(S.lastSync) : "—"],
    ["Hora del teléfono", Math.abs(S.skew || 0) < 5000 ? "Correcta" : "Desfasada " + skewTxt(S.skew) + " (la app la corrige al marcar)"],
    ["Inventario descargado", S.inv?.at ? fdt(S.inv.at) + " · " + Object.keys(S.inv.i || {}).length + " artículos" : "—"],
    ["Fotos en el teléfono", String(S.fidx.length)],
    ["Almacenamiento protegido", DIAG.persisted == null ? "No se sabe" : DIAG.persisted ? "Sí" : "No (el navegador podría borrarlo si falta espacio)"],
    ["Espacio usado", DIAG.usage != null ? mbytes(DIAG.usage) + (DIAG.quota ? " de " + mbytes(DIAG.quota) : "") : "—"],
    ["App instalada", standalone() ? "Sí" : "No (se usa desde el navegador)"],
    ["Navegador", br + (so ? " · " + so : "")],
    ["Pantalla", innerWidth + "×" + innerHeight + " px"],
  ];
}
async function diagSheet() {
  await storageInfo();
  const lines = diagLines();
  sheet.open((box) => {
    box.innerHTML = `<div class="sh-head"><div class="t"><div class="sh-d" style="font-size:1.25rem">Estado de la app</div><div class="tiny">Sirve para saber si todo está bien o para pedir ayuda.</div></div><button type="button" class="sh-x" data-act="close" aria-label="Cerrar">${ic("x")}</button></div>
      <dl class="diag">${lines.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
      ${DIAG.persisted === false ? `<p class="tiny" style="margin:8px 0">Consejo: instala la app en la pantalla de inicio (Más → Instalar la app). Así el teléfono no borra tus datos sin avisar.</p>` : ""}
      <div class="sec" style="margin-top:12px"><h2>Errores recientes</h2></div>
      ${DIAG.errs.length ? `<ul class="diag-e">${DIAG.errs.slice().reverse().map((e) => `<li><b>${esc(fdt(e.t))}</b> ${esc(e.m)}${e.w ? ` <small>(${esc(e.w)})</small>` : ""}</li>`).join("")}</ul>` : `<p class="muted">Ninguno. Todo en orden.</p>`}
      <div class="row" style="margin-top:14px"><button type="button" class="btn pri" data-act="diagcopy">${ic("share")}Copiar esta información</button><button type="button" class="btn" data-act="close">Cerrar</button></div>`;
  });
}
async function diagCopy() {
  const txt = "Inventario CONALEP · estado de la app\n" + diagLines().map(([k, v]) => k + ": " + v).join("\n") + (DIAG.errs.length ? "\n\nErrores recientes:\n" + DIAG.errs.map((e) => fdt(e.t) + " · " + e.m + (e.w ? " (" + e.w + ")" : "")).join("\n") : "");
  try { await navigator.clipboard.writeText(txt); snack("Información copiada. Pégala en un mensaje.", { icon: "check" }); }
  catch (e) { if (navigator.share) { try { await navigator.share({ text: txt }); } catch (er) {} } else snack("No se pudo copiar en este navegador.", { bad: true }); }
}
Object.assign(A, { pickser: (el) => { const tok = el.dataset.key, src = SC.pickSrc || "manual"; closeThen("sheet", () => { SC.last = { k: tok, at: Date.now() }; processCode(mbOf(tok), src === "scan" ? "scan" : "manual"); }); }, diag: () => { if ($("sheet").open) closeThen("sheet", diagSheet); else diagSheet(); }, diagcopy: diagCopy });

/* =================== ARRANQUE =================== */
C.on((k) => {
  if (k === "auth") { showLogin("Tu sesión venció. Entra de nuevo: lo pendiente sigue guardado y se enviará al entrar."); netPill(); return; }
  if (k === "login") { booted = false; stack.length = 0; L.length = 0; U.view = "home"; U.cur = ""; if ($("sheet").open) $("sheet").close(); if (!$("scan").hidden) closeScan(); showBoot(); showLogin(""); return; }
  if (k === "net" && navigator.onLine && S.tok && !S.inv) C.start();
  if (k === "sync") skewCheck();
  if (k === "sync" || k === "net") { netPill(); offlineBar(); if (V === VIEWS.queue || V === VIEWS.more) V.update(); if (k === "net" && booted) V?.update?.(); return; }
  refresh();
});
$("lmark").innerHTML = MARK(); $("hlogo").innerHTML = MARK();
/* pistas de desplazamiento: difumina el borde donde todavía hay más por ver */
let fadeRaf = 0;
const fadeOne = (el) => { const max = el.scrollWidth - el.clientWidth; el.classList.toggle("fade-r", max > 4 && el.scrollLeft < max - 4); el.classList.toggle("fade-l", max > 4 && el.scrollLeft > 4); };
const fadesSoon = () => { if (!fadeRaf) fadeRaf = requestAnimationFrame(() => { fadeRaf = 0; document.querySelectorAll(".segc,.chips").forEach(fadeOne); }); };
new MutationObserver(fadesSoon).observe($("view"), { childList: true, subtree: true });
document.addEventListener("scroll", (e) => { const t = e.target; if (t && t.classList && (t.classList.contains("segc") || t.classList.contains("chips"))) fadeOne(t); }, true);
addEventListener("resize", fadesSoon);
$("hb").innerHTML = ic("back"); $("leye").innerHTML = ic("eye"); $("hhelp").innerHTML = ic("help");
$("sx").innerHTML = ic("x"); $("skey").innerHTML = ic("kbd"); $("sphoto").innerHTML = ic("camera"); $("storch").innerHTML = ic("torch");
$("fab").innerHTML = ic("scan");
document.querySelectorAll(".tab").forEach((t) => { t.insertAdjacentHTML("afterbegin", ic(t.dataset.ic)); });
document.querySelectorAll("#login .who label").forEach((l) => { l.insertAdjacentHTML("afterbegin", av(l.dataset.n)); });
$("lb").insertAdjacentHTML("beforeend", ic("arrow"));
applySet();
try { history.replaceState({ l: 0 }, ""); } catch (e) {}
(async () => {
  netPill();
  const r = await C.boot();
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  if (r.needLogin) { showBoot(); showLogin(""); return; }
  if (S.inv) refresh(); else showBoot();
  const wantScan = /[?&]scan=1/.test(location.search);
  if (wantScan) { try { history.replaceState({ l: 0 }, "", location.pathname); } catch (e) {} }
  storageInfo();
  await C.start();
  if (wantScan && S.inv) setTimeout(() => openScan("look"), 400);
})();
/* =================== FOTOS =================== */
const FT_PAGE = 48;
const tipoName = (k) => (C.FOTO_TIPOS.find((t) => t[0] === k) || [0, "General"])[1];
const dayLabel = (t) => {
  const d = new Date(t), h = new Date(C.now()), y = new Date(C.now() - 864e5);
  if (dayKey(t) === dayKey(h.getTime())) return "Hoy";
  if (dayKey(t) === dayKey(y.getTime())) return "Ayer";
  return cap(d.toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" })) + (d.getFullYear() !== h.getFullYear() ? " " + d.getFullYear() : "");
};
function fotosData() {
  const all = C.allPhotos(), today = dayKey(C.now()), con = new Set(all.map((p) => p.tok));
  const rows = vaRows(), by = new Map(rows.map((x) => [x.tok, x]));
  const inBaja = new Set(); for (const l of C.bajaList()) for (const t of Object.keys(l.items || {})) inBaja.add(t);
  // sin foto: primero lo que va a baja, luego lo que no está o está en mal estado
  const falta = rows.filter((x) => !con.has(x.tok) && (inBaja.has(x.tok) || x.rev === "no_esta" || x.cond === "M" || x.b)).sort((a, b) => (inBaja.has(b.tok) - inBaja.has(a.tok)) || ((+a.mb || 0) - (+b.mb || 0)));
  return { all, by, falta, inBaja, hoy: all.filter((p) => dayKey(p.at) === today).length, pend: all.filter((p) => p.local && !(S.fotos[p.tok]?.list || []).some((x) => x.id === p.id)).length, arts: con.size, total: rows.length };
}
VIEWS.fotos = {
  root: false,
  head: () => ({ t: "Fotos", s: "Evidencia de los bienes", back: true }),
  mount(pg) {
    this.pg = pg; U.ft = U.ft || "all"; U.fq = U.fq || ""; this.n = FT_PAGE;
    pg.innerHTML = `<div class="greet"><h1>Fotos del inventario</h1><p>Todas las fotos en un solo lugar, ordenadas por fecha. Cada una dice de qué es y a qué bien pertenece.</p></div>
      <div id="ftSt"></div><div class="srch">${ic("search")}<input id="ftq" type="search" placeholder="Marbete, descripción, persona o nota" autocomplete="off" enterkeyhint="search" aria-label="Buscar fotos"></div>
      <div class="chips" id="ftCh"></div><div id="ftBody"></div>`;
    const q = $("ftq"); q.value = U.fq; let tm = 0; q.oninput = () => { U.fq = q.value; this.n = FT_PAGE; clearTimeout(tm); tm = setTimeout(() => this.draw(), 140); };
    this.draw();
  },
  update() { if (this.pg && this.pg.isConnected) this.draw(); },
  draw() {
    const d = (this.d = fotosData()), f = U.ft, q = vnorm((U.fq || "").trim());
    const cnt = { all: d.all.length, hoy: d.hoy, pend: d.pend, falta: d.falta.length };
    for (const t of C.FOTO_TIPOS) cnt[t[0]] = d.all.filter((p) => p.tipo === t[0]).length;
    const chips = [["all", "Todas"], ["hoy", "Hoy"], ["pend", "Por enviar"], ["falta", "Faltan"]].concat(C.FOTO_TIPOS.filter((t) => cnt[t[0]]).map((t) => [t[0], t[1]]));
    const cov = d.total ? Math.round((d.arts / d.total) * 100) : 0;
    $("ftSt").innerHTML = `<div class="bj-st"><div><b class="disp">${fmtN(d.all.length)}</b><span>Fotos</span><small>${fmtN(d.hoy)} de hoy</small></div><div><b class="disp">${fmtN(d.arts)}</b><span>Bienes con foto</span><small>${cov}% del inventario</small></div><div><b class="disp">${fmtN(d.falta.length)}</b><span>Faltan</span><small>bajas, no están y dañados</small></div></div>`;
    $("ftCh").innerHTML = chips.map(([k, l]) => `<button type="button" class="chip${f === k ? " on" : ""}" data-act="ftf" data-k="${k}">${l}<em>${fmtN(cnt[k] || 0)}</em></button>`).join("");
    const box = $("ftBody");
    if (f === "falta") {
      const L = d.falta.filter((x) => !q || vzTextOk(x.hw, q) || x.mb.includes(q));
      box.innerHTML = `<p class="tiny sub">Bienes que van a baja, que no están o están en mal estado y todavía no tienen ninguna foto. Toca la cámara para fotografiarlos.</p>` + (L.length ? `<div class="ilist">${L.slice(0, this.n).map((x) => `<div class="it"><div class="it-c"><span class="it-i"><span class="it-top"><span class="mb">${esc(x.mb)}</span><span class="sp">${d.inBaja.has(x.tok) ? '<span class="stamp no">En baja</span>' : x.rev === "no_esta" ? '<span class="stamp no">No está</span>' : ""}</span></span><span class="it-d">${esc(descOf(x.tok))}</span><span class="it-m">${ic("user")} ${esc(x.own === C.SIN ? "Sin resguardante" : tcase(x.own))}${x.ar ? " · " + esc(scase(x.ar)) : ""}</span></span><button type="button" class="btn pri sm" data-act="ftshot" data-tok="${esc(x.tok)}">${ic("camera")}Foto</button></div></div>`).join("")}</div>${L.length > this.n ? `<button type="button" class="btn blk" style="margin-top:10px" data-act="ftmore">Ver más</button>` : ""}` : `<div class="empty">${ic("camera")}<b>No falta ninguna</b><span>Todos los bienes importantes ya tienen foto.</span></div>`);
      return;
    }
    let L = d.all;
    if (f === "hoy") L = L.filter((p) => dayKey(p.at) === dayKey(C.now()));
    else if (f === "pend") L = L.filter((p) => p.local && !(S.fotos[p.tok]?.list || []).some((x) => x.id === p.id));
    else if (f !== "all") L = L.filter((p) => p.tipo === f);
    if (q) L = L.filter((p) => { const x = d.by.get(p.tok); return x && (vzTextOk(x.hw, q) || x.mb.includes(q) || vnorm(p.nota).includes(q) || vnorm(tipoName(p.tipo)).includes(q) || vnorm(p.by).includes(q)); });
    this.list = L;
    if (!L.length) { box.innerHTML = `<div class="empty">${ic("camera")}<b>${d.all.length ? "Sin fotos con ese filtro" : "Aún no hay fotos"}</b><span>${d.all.length ? "Prueba con otro filtro o borra la búsqueda." : "Toma fotos desde la ficha de un bien o con el botón de abajo."}</span></div>`; return; }
    const vis = L.slice(0, this.n); let h = "", cur = "";
    vis.forEach((p, i) => { const k = dayKey(p.at); if (k !== cur) { cur = k; const nDay = L.filter((z) => dayKey(z.at) === k).length; h += `${i ? "</div>" : ""}<div class="sec"><h2>${esc(dayLabel(p.at))}</h2><span class="tiny">${nDay}</span></div><div class="ftg">`; }
      const x = d.by.get(p.tok);
      h += `<button type="button" class="ftc" data-act="ftopen" data-i="${i}" aria-label="Foto del marbete ${esc(x ? x.mb : "")}"><img alt="" data-p="${i}"><span class="mbt">${esc(x ? x.mb : "")}</span>${p.tipo !== "general" ? `<em>${esc(tipoName(p.tipo))}</em>` : ""}${p.local ? '<i class="pd" title="Por enviar"></i>' : ""}</button>`; });
    box.innerHTML = h + `</div>` + (L.length > this.n ? `<button type="button" class="btn blk" style="margin-top:10px" data-act="ftmore">Ver más (${fmtN(L.length - this.n)})</button>` : "");
    const io = "IntersectionObserver" in window ? new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { io.unobserve(e.target); load(e.target); } }, { rootMargin: "200px" }) : null;
    const load = (im) => { const p = vis[+im.dataset.p]; if (!p || im.src) return; if (!p.local && !navigator.onLine) return; C.photoThumb(p).then((u) => { if (u) im.src = u; }).catch(() => {}); };
    box.querySelectorAll("img[data-p]").forEach((im) => (io ? io.observe(im) : load(im)));
  },
};
function photoViewer(i) {
  const L = VIEWS.fotos.list || []; if (!L[i]) return;
  sheet.open((box) => {
    const p = L[i], x = bajasData().by.get(p.tok); if (!x) { box.innerHTML = `<p class="err">No se encontró el bien.</p>`; return; }
    const lst = C.bajaOf(p.tok);
    box.innerHTML = `<div class="sh-head"><div class="t"><div class="sh-mb"><span class="disp">${esc(x.mb)}</span>${lst ? '<span class="stamp no">En baja</span>' : ""}</div><div class="sh-d">${esc(descOf(p.tok))}</div></div><button type="button" class="sh-x" data-act="close" aria-label="Cerrar">${ic("x")}</button></div>
      <div class="ftv"><img alt="Foto del bien" id="ftvI"><button type="button" class="pv" data-act="ftnav" data-d="-1" aria-label="Foto anterior"${i === 0 ? " disabled" : ""}>${ic("back")}</button><button type="button" class="nx" data-act="ftnav" data-d="1" aria-label="Foto siguiente"${i >= L.length - 1 ? " disabled" : ""}>${ic("chev")}</button><span class="n">${i + 1} de ${L.length}</span></div>
      <dl class="kv"><dt>Tomada</dt><dd>${esc(fdt(p.at))}${p.by ? " · " + esc(first(p.by)) : ""}${p.local ? " · por enviar" : ""}</dd><dt>Resguardante</dt><dd>${esc(x.own === C.SIN ? "Sin resguardante" : tcase(x.own))}</dd>${x.ar ? `<dt>Área</dt><dd>${esc(scase(x.ar))}</dd>` : ""}${lst ? `<dt>Lista de bajas</dt><dd>${esc(lst.nombre)}</dd>` : ""}</dl>
      <span class="lbl">Qué muestra la foto</span><div class="bj-mot" id="ftvT">${C.FOTO_TIPOS.map((t) => `<button type="button" class="${p.tipo === t[0] ? "on" : ""}" data-act="fttipo" data-k="${t[0]}" data-i="${i}">${t[1]}</button>`).join("")}</div>
      <span class="lbl">Nota (opcional)</span><input class="inp" id="ftvN" maxlength="120" placeholder="Ej. etiqueta rota, pantalla estrellada…" value="${esc(p.nota)}" data-i="${i}">
      <div class="row" style="margin-top:12px"><button type="button" class="btn" data-act="ftficha" data-i="${i}">${ic("info")}Ver la ficha</button><button type="button" class="btn" data-act="ftnew" data-i="${i}">${ic("camera")}Otra foto</button></div>`;
    C.photoThumb(p).then((u) => { const im = box.querySelector("#ftvI"); if (im && u) im.src = u; }).catch(() => {});
    const nt = box.querySelector("#ftvN"); nt.onchange = async () => { try { await C.photoEdit(p, { nota: nt.value }); p.nota = C.clean(nt.value); snack("Nota guardada", { icon: "note" }); } catch (e) { snack(e.net ? "Sin internet: la nota se puede cambiar cuando haya señal." : "No se pudo guardar la nota.", { bad: true }); } };
  });
}

/* =================== FECHAS (línea de tiempo) =================== */
VIEWS.linea = {
  root: false,
  head: () => ({ t: "Fechas", s: "Qué se hizo y cuándo", back: true }),
  mount(pg) { this.pg = pg; U.lf = U.lf || "all"; pg.innerHTML = `<div class="greet"><h1>Todo por fechas</h1><p>Cuándo se terminó cada inventario, cuándo se dieron de baja los bienes y cuándo se tomaron las fotos.</p></div><div id="lnSt"></div><div class="chips" id="lnCh"></div><div id="lnBody"></div>`; this.draw(); },
  update() { if (this.pg && this.pg.isConnected) this.draw(); },
  draw() {
    const gs = C.groups(), ev = [];
    for (const g of gs) {
      if (g.fin) ev.push({ t: g.fin.t || g.fin.at, k: "inv", ic: "flag", b: "Inventario terminado · " + tcase(g.name), s: `${fmtN(g.si)} presentes · ${fmtN(g.no)} no están · ${fmtN(g.total)} bienes` + (C.inicioOf(g.name) ? " · empezó " + fdate(C.inicioOf(g.name)) : ""), a: "per", key: g.name });
    }
    for (const a of C.areas()) if (a.total && a.rev >= a.total && a.last) ev.push({ t: a.last, k: "inv", ic: "pin", b: "Área revisada completa · " + scase(a.name), s: `${fmtN(a.si)} presentes · ${fmtN(a.no)} no están · ${fmtN(a.total)} bienes`, a: "room", key: a.name });
    for (const l of C.bajaList()) {
      const n = Object.keys(l.items || {}).length;
      if (l.fecha) { const [y, m, dd] = l.fecha.split("-").map(Number); ev.push({ t: new Date(y, m - 1, dd, 12).getTime(), k: "baj", ic: "archive", b: (l.estado === "ejecutada" ? "Baja realizada · " : "Fecha de baja · ") + l.nombre, s: `${BEST(l.estado)} · ${n} bienes · ${pesos(lVal(l))}`, a: "lista", key: l.id }); }
      else ev.push({ t: l.creada || 0, k: "baj", ic: "archive", b: "Lista creada · " + l.nombre, s: `${BEST(l.estado)} · ${n} bienes`, a: "lista", key: l.id });
    }
    const pd = new Map(); for (const p of C.allPhotos()) { const k = dayKey(p.at); (pd.get(k) || pd.set(k, []).get(k)).push(p); }
    for (const L of pd.values()) ev.push({ t: L[0].at, k: "fot", ic: "camera", b: L.length + (L.length === 1 ? " foto tomada" : " fotos tomadas"), s: [...new Set(L.map((p) => tipoName(p.tipo)))].join(", "), a: "fotos", key: "" });
    ev.sort((a, b) => b.t - a.t);
    const f = U.lf, L = f === "all" ? ev : ev.filter((e) => e.k === f);
    const fins = gs.filter((g) => g.fin).sort((a, b) => (b.fin.t || b.fin.at) - (a.fin.t || a.fin.at)), last = fins[0];
    $("lnSt").innerHTML = `<div class="bj-st"><div><b class="disp">${fins.length}/${gs.length}</b><span>Inventarios</span><small>terminados</small></div><div><b class="disp">${last ? esc(fshortD(last.fin.t || last.fin.at)) : "—"}</b><span>Último cierre</span><small>${last ? esc(tcase(last.name)) : "ninguno aún"}</small></div><div><b class="disp">${C.bajaList().filter((l) => l.estado === "ejecutada").length}</b><span>Bajas hechas</span><small>${C.bajaList().length} listas</small></div></div>`;
    $("lnCh").innerHTML = [["all", "Todo"], ["inv", "Inventarios"], ["baj", "Bajas"], ["fot", "Fotos"]].map(([k, l]) => `<button type="button" class="chip${f === k ? " on" : ""}" data-act="lnf" data-k="${k}">${l}<em>${k === "all" ? ev.length : ev.filter((e) => e.k === k).length}</em></button>`).join("");
    let h = "", mes = "";
    for (const e of L.slice(0, 200)) {
      const m = cap(new Date(e.t).toLocaleDateString("es-MX", { month: "long", year: "numeric" }));
      if (m !== mes) { mes = m; h += `<div class="sec"><h2>${esc(m)}</h2></div>`; }
      h += `<button type="button" class="ln" data-act="lnopen" data-a="${e.a}" data-key="${esc(e.key)}"><span class="ld"><b>${new Date(e.t).getDate()}</b><small>${esc(new Date(e.t).toLocaleDateString("es-MX", { weekday: "short" }).replace(".", ""))}</small></span><span class="tl-ic ${e.k}">${ic(e.ic)}</span><span class="t"><b>${esc(e.b)}</b><small>${esc(e.s)}</small></span></button>`;
    }
    $("lnBody").innerHTML = h || `<div class="empty">${ic("clock")}<b>Todavía no hay nada con fecha</b><span>Cuando termines un inventario, crees una lista de bajas o tomes fotos, aparecerá aquí.</span></div>`;
  },
};
const fshortD = (t) => { const d = new Date(t); return two(d.getDate()) + "/" + two(d.getMonth() + 1); };

/* =================== acciones v17 =================== */
const goView = (v, cur) => { const f = () => { if (U.view !== v || (cur !== undefined && U.cur !== cur)) go(v, cur); }; if ($("sheet").open) closeThen("sheet", f); else f(); };
Object.assign(A, {
  fotos: () => goView("fotos"),
  fechas: () => goView("linea"),
  ftf: (el) => { U.ft = el.dataset.k; VIEWS.fotos.n = FT_PAGE; FX.hit("tap"); VIEWS.fotos.draw(); },
  ftmore: () => { VIEWS.fotos.n += FT_PAGE; VIEWS.fotos.draw(); },
  ftopen: (el) => photoViewer(+el.dataset.i),
  ftnav: (el) => { const i = +$("ftvN").dataset.i + +el.dataset.d; photoViewer(i); },
  fttipo: async (el) => { const L = VIEWS.fotos.list, p = L[+el.dataset.i]; try { await C.photoEdit(p, { tipo: el.dataset.k }); p.tipo = el.dataset.k; document.querySelectorAll("#ftvT button").forEach((b) => b.classList.toggle("on", b === el)); FX.hit("tap"); } catch (e) { snack(e.net ? "Sin internet: el tipo se puede cambiar cuando haya señal." : "No se pudo cambiar.", { bad: true }); } },
  ftficha: (el) => { const p = VIEWS.fotos.list[+el.dataset.i]; closeThen("sheet", () => openItem(p.tok, "")); },
  ftnew: (el) => { const p = VIEWS.fotos.list[+el.dataset.i]; takePhoto(p.tok, "general", () => {}); },
  ftshot: (el) => takePhoto(el.dataset.tok, "general", () => VIEWS.fotos.draw()),
  lnf: (el) => { U.lf = el.dataset.k; FX.hit("tap"); VIEWS.linea.draw(); },
  lnopen: (el) => { const a = el.dataset.a, k = el.dataset.key; if (a === "per") go("per", k); else if (a === "room") A.room(el); else if (a === "lista") go("bajalista", k); else if (a === "fotos") go("fotos"); },
  phtipo: (el) => { U.phTipo = el.dataset.k; FX.hit("tap"); document.querySelectorAll("#shin .ph-tipo button").forEach((b) => b.classList.toggle("on", b === el)); },
  bjnew: () => bajaMetaSheet(""),
  bjmeta: () => bajaMetaSheet(U.cur),
  bjest: (el) => { BJ.est = el.dataset.k; FX.hit("tap"); document.querySelectorAll("#blE button").forEach((b) => b.classList.toggle("on", b === el)); },
  bjmetago: async () => {
    const nombre = C.clean($("blN").value), fecha = $("blF").value, folio = $("blO").value, resp = $("blR").value, notas = $("blT").value;
    if (!nombre) { snack("Ponle nombre a la lista.", { bad: true }); FX.hit("err"); return; }
    if (BJ.lid) { await C.bajaMeta(BJ.lid, { nombre, fecha, folio, resp, notas, estado: BJ.est }); snack("Lista actualizada", { icon: "archive" }); closeThen("sheet", () => V && V.update && V.update()); }
    else { const id = await C.bajaNew({ nombre, fecha, folio, resp, notas }); U.lastLista = id; FX.hit("stamp"); closeThen("sheet", () => go("bajalista", id)); }
  },
  bjlista: (el) => go("bajalista", el.dataset.id),
  bjaddsh: () => bajaAddSheet(U.cur),
  bjam: (el) => { BJ.am = el.dataset.m; FX.hit("tap"); document.querySelectorAll("#baM button").forEach((b) => b.classList.toggle("on", b === el)); },
  bjaddone: async (el) => { await bajaPut(BJ.lid, el.dataset.tok, BJ.am, "", ""); U.lastLista = BJ.lid; FX.hit("ok"); sheet.redraw(); },
  bjaddrm: async (el) => { await bajaOut(BJ.lid, el.dataset.tok); FX.hit("tap"); sheet.redraw(); },
  bjaddsug: async () => { const l = C.S.bajasEff[BJ.lid]; const L = bajasData().sug.filter((x) => !l.items[x.tok]); for (const x of L) await bajaPut(BJ.lid, x.tok, x.rev === "no_esta" ? "robo" : "dano", "", ""); FX.hit("done"); snack(L.length + " bienes agregados", { icon: "archive" }); sheet.redraw(); },
  bjburst: () => burstStart(U.cur),
  brshot: () => { const tok = BR.q[BR.i]; takePhoto(tok, "baja", (ok) => { if (ok) { BR.n++; BR.i++; burstSheet(); } }); },
  brskip: () => { BR.i++; burstSheet(); },
  bjpick: (el) => {
    BJ.lid = el.dataset.id; FX.hit("tap");
    if (!BJ.lid) { const keep = { tok: BJ.tok }; closeThen("sheet", () => { bajaMetaSheet(""); BJ.after = keep.tok; }); return; }
    document.querySelectorAll("#bjLs button").forEach((b) => b.classList.toggle("on", b === el));
  },
  bjmove: async (el) => { const tok = BJ.tok, to = el.dataset.id; const cur = C.bajaOf(tok), it = cur ? cur.items[tok] : {}; await bajaPut(to, tok, it.m, it.d, it.f); U.lastLista = to; FX.hit("ok"); snack("Movido a «" + C.S.bajasEff[to].nombre + "»", { icon: "archive" }); sheet.redraw(); },
  bjph: () => takePhoto(BJ.tok, "baja", () => sheet.redraw()),
  bjprint: () => { const l = C.S.bajasEff[U.cur]; if (l) printLista(l); },
  bjdel: () => {
    const l = C.S.bajasEff[U.cur]; if (!l) return;
    sheet.open((box) => { box.innerHTML = `<div class="sh-head"><div class="t"><div class="sh-d">¿Borrar «${esc(l.nombre)}»?</div></div><button type="button" class="sh-x" data-act="close" aria-label="Cerrar">${ic("x")}</button></div><p class="tiny">Se quita la lista con sus ${Object.keys(l.items).length} bienes. Los bienes no se borran del inventario.${["autorizada", "ejecutada"].includes(l.estado) ? " Una lista autorizada o ya dada de baja solo puede borrarla el administrador." : ""}</p><button type="button" class="btn dan blk" style="margin-top:10px" data-act="bjdelgo">${ic("trash")}Sí, borrar la lista</button><button type="button" class="btn blk" style="margin-top:8px" data-act="close">Cancelar</button>`; });
  },
  bjdelgo: async () => { const l = C.S.bajasEff[U.cur]; if (!l) return; for (const t of Object.keys(l.items)) bajaQuita(t); await C.bajaDel(l.id); FX.hit("tap"); snack("Lista borrada", { icon: "trash" }); closeThen("sheet", () => closeLayer("view")); },
  bjmot: (el) => { BJ.mot = el.dataset.m; FX.hit("tap"); document.querySelectorAll("#shin .bj-mot button[data-act=bjmot]").forEach((b) => b.classList.toggle("on", b === el)); },
  bjgo: async () => {
    if (!BJ.mot) { snack("Elige primero el motivo de la baja.", { bad: true }); FX.hit("err"); return; }
    const det = C.clean(($("bjDet") || {}).value || ""), fec = ($("bjFec") || {}).value || "", cur = C.bajaOf(BJ.tok);
    let lid = cur ? cur.id : BJ.lid;
    if (!lid || !C.S.bajasEff[lid]) lid = await C.bajaNew({ nombre: "Bajas " + new Date(C.now()).toLocaleDateString("es-MX", { month: "long", year: "numeric" }), resp: S.user });
    const r = bajaSet(BJ.tok, BJ.mot, det);
    if (!r.ok) { snack(r.msg, { bad: true }); FX.hit("err"); return; }
    await bajaPut(lid, BJ.tok, BJ.mot, det, fec); U.lastLista = lid;
    FX.hit("stamp"); snack("Baja propuesta · " + r.mot, { icon: "archive" }); closeThen("sheet", () => V && V.update && V.update());
  },
  bjrm: async () => { const cur = C.bajaOf(BJ.tok); if (cur) await bajaOut(cur.id, BJ.tok); else bajaQuita(BJ.tok); FX.hit("tap"); snack("Quitado de bajas", { icon: "undo" }); closeThen("sheet", () => V && V.update && V.update()); },
  bjcopy: async () => { const l = C.S.bajasEff[U.cur], t = l ? listaTxt(l) : bajaTxt(bajasData()); try { await navigator.clipboard.writeText(t); snack("Lista copiada", { icon: "copy" }); } catch (e) { snack("No se pudo copiar. Prueba «Compartir».", { bad: true }); } },
  bjshare: async () => { const l = C.S.bajasEff[U.cur], t = l ? listaTxt(l) : bajaTxt(bajasData()); try { if (navigator.share) await navigator.share({ title: l ? l.nombre : "Propuesta de bajas", text: t }); else { await navigator.clipboard.writeText(t); snack("Lista copiada", { icon: "copy" }); } } catch (e) { if (e && e.name !== "AbortError") snack("No se pudo compartir.", { bad: true }); } },
  bjcsv: () => { const l = C.S.bajasEff[U.cur]; dlFile(l ? listaCSV(l) : bajaCSV(bajasData()), "bajas-" + (l ? C.clean(l.nombre).replace(/[^A-Za-z0-9]+/g, "-").slice(0, 30) + "-" : "") + new Date().toISOString().slice(0, 10) + ".csv", "text/csv;charset=utf-8"); },
});

/* =================== CEREBRO =================== */
// La constelación vive en cerebro.js (motor compartido con el portal). Aquí solo se le dan los datos.
const cbFin = (n) => { try { return !!(C.finOf ? C.finOf(n) : (C.summaryOf(n) || {}).fin); } catch (e) { return false; } };
function cbSig() { const g = C.groups(); return [g.reduce((a, x) => a + x.si + x.no, 0), C.bajaList().length, C.bajaList().reduce((a, l) => a + Object.keys(l.items || {}).length, 0), C.allPhotos().length].join("|"); }
function cbData() { // ligero: solo lo que el mapa y el cerebro necesitan (abre más rápido que armar todas las filas)
  const pl = {}, al = {}, fin = {}, ph = new Set(C.allPhotos().map((f) => f.tok)), items = [];
  for (const tok in C.S.inv.i) {
    const own = C.owner(tok), m = C.getMark(own, tok), ak = C.areaKey(tok);
    if (!(own in pl)) { pl[own] = own === C.SIN ? "Sin resguardante" : tcase(own); fin[own] = cbFin(own); } if (!(ak in al)) al[ak] = scase(ak);
    items.push({ k: tok, mb: String(mbOf(tok)), ds: descOf(tok), p: own, a: ak, s: m ? (m.e === "si" ? 1 : 2) : 0, baja: !!C.bajaOf(tok) || /^BAJA\b/.test((m && m.n) || ""), foto: ph.has(tok) });
  }
  return { items, pl, al, fin, listas: C.bajaList().map((l) => ({ id: l.id, name: l.nombre, toks: Object.keys(l.items || {}) })) };
}
const CB = { ctl: null, sig: "" };
VIEWS.cerebro = {
  root: false,
  head: () => ({ t: "Cerebro", s: "Todo el inventario conectado", back: true }),
  mount(pg) {
    this.pg = pg; pg.classList.add("cb-pg");
    if (!window.Cerebro) { pg.innerHTML = `<div class="empty">No se pudo cargar el Cerebro. Cierra y abre la app con internet.</div>`; return; }
    try {
      CB.ctl = Cerebro.mount(pg, cbData(), {
        st: [{ l: "Sin revisar", c: "#c8b4ff" }, { l: "Presentes", c: "#4df0c8" }, { l: "No están", c: "#ff6b9a" }], motion: FX.motion, nf: fmtN,
        onOpen: (kind, key) => { if (kind === "per") go("per", key); else if (kind === "area") go("room", key); else if (kind === "lista") go("bajalista", key); else if (kind === "item") openItem(key, ""); },
      }); CB.sig = cbSig();
    } catch (e) { console.error(e); pg.innerHTML = `<div class="empty">No se pudo armar el Cerebro.</div>`; }
  },
  update() {
    if (!CB.ctl) return; const s = cbSig(); if (s === CB.sig || Date.now() - (CB.ub || 0) < 8000) return; CB.ub = Date.now(); CB.sig = s; try { CB.ctl.setData(cbData()); } catch (e) {}
  },
};

/* =================== MAPA 3D =================== */
// La maqueta vive en mapa.js (motor compartido con el portal). Usa los mismos datos que el Cerebro.
const MP = { ctl: null, sig: "" };
const mpPlan = () => { try { const raw = localStorage.getItem("cnlp_mapa_plan") || "null"; if (MP.pc && MP.pc.raw === raw) return MP.pc.v; const v = JSON.parse(raw); MP.pc = { raw, v }; return v; } catch (e) { return null; } };
// el plano (con el lugar exacto de cada artículo) se baja una vez por sesión aunque no se abra el mapa
function mpPlanSync() { if (MP.synced || !navigator.onLine) return; MP.synced = true; C.api("db", { op: "get", path: "mapa/plano" }).then((r) => { if (r && r.exists && r.data) { try { localStorage.setItem("cnlp_mapa_plan", JSON.stringify(r.data)); } catch (e) {} } }).catch(() => { MP.synced = false; }); }
// dónde debe estar un artículo: su salón en el mapa y, si ya lo marcaron, su lugar exacto
function mpPlace(tok) {
  if (!window.Mapa) return null; mpPlanSync();
  let w = {}; try { w = mpWhere("room", C.areaKey(tok)) || {}; } catch (e) {}
  const q = ((mpPlan() || {}).itp || {})[tok] || null;
  const lugar = w.none ? "" : [w.sec, w.bld].filter(Boolean).join(" · ") + (w.alta || (q && q.p === 1) ? " · planta alta" : "");
  return { w, q, lugar, txt: (lugar || "") + (q ? (lugar ? " — " : "") + "📌 " + (q.n || "lugar exacto marcado en el mapa") : "") };
}
const mpFid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
let mpSaveT = 0;
function mpSave(p) {
  const prev = mpPlan(); if (prev && prev.itp) for (const k in prev.itp) if (!(p.itp && k in p.itp)) (MP.itpDel = MP.itpDel || new Set()).add(k);
  try { localStorage.setItem("cnlp_mapa_plan", JSON.stringify(p)); } catch (e) {}
  clearTimeout(mpSaveT); mpSaveT = setTimeout(async () => {
    // lugares exactos que otro celular marcó mientras tanto: se juntan para no borrarlos
    try { const r = await C.api("db", { op: "get", path: "mapa/plano" }); const sv = r && r.exists && r.data && r.data.itp; if (sv) { p.itp = p.itp || {}; for (const k in sv) { if (MP.itpDel && MP.itpDel.has(k)) continue; if (!p.itp[k] || (sv[k].t || 0) > (p.itp[k].t || 0)) p.itp[k] = sv[k]; } try { localStorage.setItem("cnlp_mapa_plan", JSON.stringify(p)); } catch (e) {} } } catch (e) {}
    C.api("db", { op: "set", path: "mapa/plano", data: p }).catch(() => snack("No se pudo guardar el plano en el servidor. Revisa tu internet y vuelve a intentarlo.", { bad: true })); }, 400);
}
/* ¿dónde está un lugar? (lo usan Lumen y el escáner) */
const mpNz = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9ñ ]+/g, " ").replace(/\s+/g, " ").trim();
const MP_STOP = new Set(["el", "la", "los", "las", "de", "del", "al", "a", "en", "un", "una", "que", "por", "favor", "esta", "queda", "y"]);
function mpFind(q) {
  if (!window.Mapa) return null;
  const plan = mpPlan() || {}, words = mpNz(q).split(" ").filter((w) => w && !MP_STOP.has(w)); if (!words.length) return null;
  const cands = [], seen = new Set();
  for (const tok of Object.keys(C.S.inv.i)) { const k = C.areaKey(tok); if (seen.has(k)) continue; seen.add(k); cands.push({ kind: "room", key: k, name: scase(k) }); }
  for (const [o, B] of Object.entries(Mapa.OFICIAL)) { for (const x of B.s) cands.push({ kind: "sec", key: x[0], name: x[1], extra: B.n }); }
  for (const f of Mapa.CAMPUS.edificios) { const o = Object.keys(Mapa.OFICIAL).find((k) => ((plan.bmap && k in plan.bmap) ? plan.bmap[k] : Mapa.OFICIAL[k].fp) === f.id); cands.push({ kind: "fp", key: f.id, name: (plan.names && plan.names[f.id]) || (o ? Mapa.OFICIAL[o].n : f.n), extra: o ? Mapa.OFICIAL[o].sub : "" }); }
  for (const [fid, zs] of Object.entries(plan.asg || {})) for (const z of zs || []) cands.push({ kind: "fp", key: fid, name: Mapa.zonaNombre(z) });
  for (const p of plan.poi || []) { const ty = Mapa.POI[p.t] || Mapa.POI.otro; cands.push({ kind: "poi", key: p.id, name: p.n || ty.n, extra: ty.n }); }
  let best = null;
  for (const c of cands) {
    const cw = mpNz(c.name + " " + (c.extra || "")).split(" "); let hit = 0;
    for (const w of words) if (cw.some((x) => x === w || (w.length >= 4 && (x.startsWith(w) || w.startsWith(x) && x.length >= 4)))) hit++;
    if (hit < Math.max(1, Math.ceil(words.length * 0.75))) continue;
    const sc = hit * 10 - cw.length * 0.3 + (mpNz(c.name) === words.join(" ") ? 20 : 0) + (c.kind === "poi" ? 2 : 0) + (c.kind === "sec" ? 3 : 0);
    if (!best || sc > best.sc) best = Object.assign({ sc }, c);
  }
  return best;
}
function mpWhere(kind, key) {
  const plan = mpPlan() || {}, nm = (id) => { if (plan.names && plan.names[id]) return plan.names[id]; const o = Object.keys(Mapa.OFICIAL).find((k) => ((plan.bmap && k in plan.bmap) ? plan.bmap[k] : Mapa.OFICIAL[k].fp) === id); return o ? Mapa.OFICIAL[o].n : (Mapa.CAMPUS.edificios.find((f) => f.id === id) || {}).n || ""; };
  const secInfo = (sid) => { for (const B of Object.values(Mapa.OFICIAL)) { const x = B.s.find((y) => y[0] === sid); if (x) { const inf = (plan.info && plan.info["s:" + sid]) || {}; return { sec: x[1], bld: B.n, alta: inf.p === 1, ref: inf.ref || "" }; } } return null; };
  if (kind === "sec") return secInfo(key);
  if (kind === "fp") return { bld: nm(key) };
  if (kind === "poi") { const p = (plan.poi || []).find((x) => x.id === key); return p ? { ref: p.nota || "" } : null; }
  const ln = plan.sec && key in plan.sec ? plan.sec[key] : Mapa.secOf(key);
  if (ln && !ln.startsWith("f:")) { const si = secInfo(ln); if (si) { const inf = (plan.info && plan.info[key]) || {}; return Object.assign(si, { ref: inf.ref || si.ref, alta: inf.p === 1 || si.alta }); } }
  let fid = (ln && ln.startsWith("f:") && ln.slice(2)) || (plan.room && plan.room[key]); if (!fid) { const z = Mapa.zonaDe(key); for (const [id, zs] of Object.entries(plan.asg || {})) if ((zs || []).includes(z)) fid = id; }
  const inf = (plan.info && plan.info[key]) || {};
  return fid ? { bld: nm(fid), alta: inf.p === 1, ref: inf.ref || "" } : { none: true };
}
function mpOpen(kind, key, goRoute) {
  MP.pending = { kind, key, go: !!goRoute };
  if (U.view === "mapa" && MP.ctl) { const p = MP.pending; MP.pending = null; if (p.go) MP.ctl.navigate(p.kind, p.key) || MP.ctl.focus(p.kind, p.key); else MP.ctl.focus(p.kind, p.key); }
  else goView("mapa");
}
VIEWS.mapa = {
  root: false,
  head: () => ({ t: "Mapa 3D", s: "La escuela, sus salones y su gente", back: true }),
  mount(pg) {
    this.pg = pg; pg.classList.add("mp-pg");
    if (!window.Mapa) { pg.innerHTML = `<div class="empty">No se pudo cargar el mapa. Cierra y abre la app con internet.</div>`; return; }
    try {
      MP.ctl = Mapa.mount(pg, cbData(), {
        start: MP.pending, no: [2], motion: FX.motion, nf: fmtN, plan: mpPlan(), onPlan: mpSave,
        user: typeof S.user === "string" ? S.user : "",
        scan: (key) => { go("room", key); setTimeout(() => openScan("room"), 380); }, link: (kind, key) => location.origin + "/#/mapa?" + new URLSearchParams({ k: kind, v: key }).toString(),
        fotoGet: async (bid, id) => URL.createObjectURL(await (await C.api("mapa-foto-get", { bid, id })).blob()),
        fotoPut: async (bid, data) => { const id = mpFid(); await C.api("mapa-foto-put", { bid, id, data }); return id; },
        onOpen: (kind, key) => { if (kind === "per") go("per", key); else if (kind === "area") go("room", key); else if (kind === "item") openItem(key, ""); },
      }); MP.sig = cbSig(); MP.pending = null;
      C.api("db", { op: "get", path: "mapa/plano" }).then((r) => { if (r && r.exists && r.data && MP.ctl) { try { localStorage.setItem("cnlp_mapa_plan", JSON.stringify(r.data)); } catch (e) {} MP.ctl.setPlan(r.data); } }).catch(() => {});
    } catch (e) { console.error(e); pg.innerHTML = `<div class="empty">No se pudo armar el mapa.</div>`; }
  },
  update() {
    if (!MP.ctl) return; const s = cbSig(); if (s === MP.sig || Date.now() - (MP.ub || 0) < 8000) return; MP.ub = Date.now(); MP.sig = s; try { MP.ctl.setData(cbData()); } catch (e) {}
  },
};

Object.assign(A, {
  cerebro: () => goView("cerebro"),
  mapa: () => goView("mapa"),
});

/* =================== HERRAMIENTAS =================== */
// días hábiles (lunes a viernes) desde hoy hasta la fecha, contando hoy si todavía es horario de trabajo
function habiles(hasta) {
  const d = new Date(), end = new Date(hasta + "T23:59:59"); let n = 0; if (d.getHours() >= 15) d.setDate(d.getDate() + 1); d.setHours(12, 0, 0, 0);
  while (d <= end && n < 400) { const w = d.getDay(); if (w && w < 6) n++; d.setDate(d.getDate() + 1); } return n;
}
function marksByDay(days) { // cuántos artículos se revisaron cada día (todos los resguardantes)
  const out = {}, k0 = Date.now() - days * 864e5, add = (t) => { const ms = typeof t === "number" ? t : Date.parse(t); if (!ms || ms < k0) return; const k = new Date(ms).toISOString().slice(0, 10); out[k] = (out[k] || 0) + 1; };
  for (const d of Object.values(S.marks || {})) for (const m of Object.values((d && d.marks) || {})) if (m && m.e && m.at) add(m.at);
  for (const o of (S.pm && S.pm.values ? S.pm.values() : [])) if (o && o.e && o.t) add(o.t);
  return out;
}
const fmtDia = (ms) => new Date(ms).toLocaleDateString("es-MX", Object.assign({ weekday: "long", day: "numeric", month: "long" }, new Date(ms).getFullYear() !== new Date().getFullYear() ? { year: "numeric" } : {}));
function planSheet() {
  sheet.open((box) => {
    const g = C.groups(), tot = g.reduce((a, x) => a + x.total, 0), done = g.reduce((a, x) => a + x.si + x.no, 0), pend = Math.max(0, tot - done);
    const meta = rj("cnlp_meta", ""), byDay = marksByDay(14), dias = Object.keys(byDay).sort(), last7 = dias.filter((k) => Date.parse(k) > Date.now() - 7 * 864e5);
    const act = last7.length, rate = act ? Math.round(last7.reduce((a, k) => a + byDay[k], 0) / act) : 0;
    const hab = meta ? habiles(meta) : 0, need = hab ? Math.ceil(pend / hab) : 0;
    let msg = "", tone = "";
    if (!pend) { msg = "¡Ya está todo revisado!"; tone = "ok"; }
    else if (meta && !hab) { msg = "La fecha de entrega ya pasó. Pon una nueva para recalcular."; tone = "bad"; }
    else if (meta && rate) { tone = rate >= need ? "ok" : "bad"; msg = rate >= need ? `Vas bien: revisas unos ${fmtN(rate)} por día y necesitas ${fmtN(need)}.` : `Necesitas ${fmtN(need)} por día y vas a unos ${fmtN(rate)}. Te faltan ${fmtN(need - rate)} más por día.`; }
    else if (meta) msg = `Necesitas revisar ${fmtN(need)} por día hábil.`;
    let proy = ""; if (pend && rate) { let n = Math.ceil(pend / rate); const d = new Date(); while (n > 0) { d.setDate(d.getDate() + 1); const w = d.getDay(); if (w && w < 6) n--; } proy = fmtDia(d.getTime()); }
    const top = g.map((x) => ({ n: x.name, p: x.total - x.si - x.no })).filter((x) => x.p > 0).sort((a, b) => b.p - a.p).slice(0, 5);
    const mx = Math.max(1, ...dias.map((k) => byDay[k]));
    box.innerHTML = `<div class="sh-head"><div class="t"><div class="sh-d">Plan para terminar</div><div class="sh-mb"><span class="disp" style="font-size:1.25rem">${fmtN(pend)} por revisar</span></div></div><button type="button" class="sh-x" data-act="close" aria-label="Cerrar">${ic("x")}</button></div>
      <div class="card" style="margin-top:10px"><label style="display:flex;align-items:center;gap:10px;justify-content:space-between;font-weight:600">Fecha de entrega<input type="date" id="plMeta" value="${esc(meta)}" style="font:inherit;padding:8px 10px;border-radius:10px;border:1px solid var(--line2);background:var(--bg2, transparent);color:inherit"></label>
        ${meta ? `<div class="tiny" style="margin-top:6px">${fmtN(hab)} día${hab === 1 ? "" : "s"} hábil${hab === 1 ? "" : "es"} (lunes a viernes) hasta el ${esc(fmtDia(Date.parse(meta + "T12:00:00")))}</div>` : `<div class="tiny" style="margin-top:6px">Ponla para saber cuántos revisar por día.</div>`}</div>
      ${msg ? `<div class="card" style="margin-top:10px;border-color:${tone === "ok" ? "var(--ok, #1f9d6b)" : tone === "bad" ? "var(--bad, #d64545)" : "var(--line2)"}"><b>${esc(msg)}</b></div>` : ""}
      <dl class="kv"><dt>Revisados</dt><dd>${fmtN(done)} de ${fmtN(tot)} (${tot ? Math.round((done / tot) * 100) : 0}%)</dd><dt>Ritmo</dt><dd>${rate ? `unos ${fmtN(rate)} por día (promedio de los días con revisión de la última semana)` : "todavía no hay revisiones esta semana"}</dd>${proy ? `<dt>A este ritmo terminas</dt><dd>el ${esc(proy)}</dd>` : ""}</dl>
      ${dias.length ? `<span class="lbl">Revisados por día (2 semanas)</span><div style="display:flex;align-items:flex-end;gap:4px;height:70px;margin-top:6px" role="img" aria-label="Revisados por día">${dias.map((k) => `<div title="${esc(k)}: ${byDay[k]}" style="flex:1;min-width:6px;border-radius:4px 4px 0 0;background:var(--g);height:${Math.max(6, Math.round((byDay[k] / mx) * 70))}px"></div>`).join("")}</div>` : ""}
      ${top.length ? `<span class="lbl">A quién le falta más</span><ul class="hist">${top.map((x) => `<li><span>${esc(tcase(x.n))}: <b>${fmtN(x.p)}</b> por revisar</span></li>`).join("")}</ul>` : ""}`;
    box.querySelector("#plMeta").onchange = (e) => { wj("cnlp_meta", e.target.value || ""); sheet.redraw(); };
  });
}
// conteo físico: lo que hay en el salón contra lo registrado, por tipo de artículo
const CNT_STOP = new Set(["DE", "DEL", "LA", "EL", "CON", "PARA", "Y", "EN", "A", "LOS", "LAS"]);
const tipoLbl = (ds) => { const w = C.clean(ds).replace(/[^\p{L}\p{N} ]+/gu, " ").split(" ").filter((x) => x && !CNT_STOP.has(x.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""))); const t = w.slice(0, 2).join(" ").toLowerCase(); return t ? cap(t) : "Otros"; };
const tipoDe = (tok) => { const w = C.clean(descOf(tok)).toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Z0-9Ñ ]+/g, " ").split(" ").filter((x) => x && !CNT_STOP.has(x)); return w.slice(0, 2).join(" ") || "OTROS"; };
function countSheetPick() {
  sheet.open((box) => {
    const areas = C.areas().filter((a) => a.total).sort((a, b) => a.name.localeCompare(b.name, "es", { numeric: true }));
    box.innerHTML = `<div class="sh-head"><div class="t"><div class="sh-d">Conteo físico</div><div class="sh-mb"><span class="disp" style="font-size:1.2rem">¿Qué salón vas a contar?</span></div></div><button type="button" class="sh-x" data-act="close" aria-label="Cerrar">${ic("x")}</button></div>
      <div class="srch" style="margin-top:10px">${ic("search")}<input id="cpq" type="search" placeholder="Buscar salón o área" autocomplete="off" aria-label="Buscar salón o área"></div><div id="cpl" style="margin-top:8px"></div>`;
    const draw = (q) => { const nq = mpNz(q); box.querySelector("#cpl").innerHTML = areas.filter((a) => !nq || mpNz(a.name).includes(nq)).slice(0, 80).map((a) => `<button type="button" class="set-r" data-act="tcountgo" data-key="${esc(a.name)}">${ic("pin")}<span class="t">${esc(scase(a.name))}<small>${fmtN(a.total)} registrados</small></span>${ic("chev")}</button>`).join("") || `<p class="tiny">Nada con «${esc(q)}».</p>`; };
    draw(""); box.querySelector("#cpq").oninput = (e) => draw(e.target.value);
  });
}
VIEWS.conteo = {
  root: false,
  head: () => ({ t: "Conteo físico", s: scase(U.cur || ""), back: true }),
  mount(pg) { this.pg = pg; this.render(); },
  update() { },
  data() {
    const toks = Object.keys(C.S.inv.i).filter((t) => C.areaKey(t) === U.cur), g = new Map();
    for (const t of toks) { const k = tipoDe(t); let x = g.get(k); if (!x) g.set(k, (x = { k, reg: 0, lbl: tipoLbl(descOf(t)) })); x.reg++; }
    const cnt = (rj("cnlp_conteo", {}) || {})[U.cur] || {};
    return { list: [...g.values()].sort((a, b) => b.reg - a.reg), cnt, toks };
  },
  render() {
    const { list, cnt } = this.data(), reg = list.reduce((a, x) => a + x.reg, 0), done = list.filter((x) => x.k in cnt), con = done.reduce((a, x) => a + cnt[x.k], 0), regC = done.reduce((a, x) => a + x.reg, 0);
    const touched = done.length;
    const row = (x) => { const c = cnt[x.k] || 0, d = c - x.reg, has = x.k in cnt; return `<div class="card" style="display:flex;align-items:center;gap:10px;padding:10px 12px;margin-top:8px"><div style="flex:1;min-width:0"><b style="display:block">${esc(x.lbl)}</b><small class="tiny" style="display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">Registrados: ${fmtN(x.reg)}${has ? ` · <b style="color:${d === 0 ? "var(--ok, #1f9d6b)" : "var(--bad, #d64545)"}">${d === 0 ? "cuadra" : d > 0 ? "sobran " + fmtN(d) : "faltan " + fmtN(-d)}</b>` : ""}</small></div>
      <button type="button" class="btn sm" data-act="cnt" data-k="${esc(x.k)}" data-d="-1" aria-label="Uno menos de ${esc(x.lbl)}" style="min-width:46px;font-size:1.35rem;font-weight:700">−</button><b style="min-width:2.4ch;text-align:center;font-size:1.25rem" aria-live="polite">${has ? fmtN(c) : "–"}</b><button type="button" class="btn sm pri" data-act="cnt" data-k="${esc(x.k)}" data-d="1" aria-label="Uno más de ${esc(x.lbl)}" style="min-width:46px;font-size:1.35rem;font-weight:700">+</button></div>`; };
    this.pg.innerHTML = `<div class="greet"><h1>Cuenta lo que hay</h1><p>Toca <b>+</b> por cada cosa que veas en el salón. La app la compara con lo registrado en el inventario.</p></div>
      <div class="card" style="display:flex;justify-content:space-around;text-align:center;margin-top:6px"><div><b style="font-size:1.4rem">${fmtN(reg)}</b><small class="tiny" style="display:block">registrados</small></div><div><b style="font-size:1.4rem">${touched ? fmtN(con) : "–"}</b><small class="tiny" style="display:block">contados${touched ? ` (${touched} de ${list.length} tipos)` : ""}</small></div><div><b style="font-size:1.4rem;color:${!touched ? "inherit" : con === regC ? "var(--ok, #1f9d6b)" : "var(--bad, #d64545)"}">${touched ? (con - regC > 0 ? "+" : "") + fmtN(con - regC) : "–"}</b><small class="tiny" style="display:block">diferencia en lo contado</small></div></div>
      ${list.map(row).join("") || `<div class="empty">Este salón no tiene artículos registrados.</div>`}
      <div class="row" style="display:flex;gap:8px;flex-wrap:wrap;margin:14px 0 90px"><button type="button" class="btn pri" data-act="cntshare">${ic("share")}Compartir resultado</button><button type="button" class="btn" data-act="cntreset">${ic("undo")}Empezar de nuevo</button></div>`;
  },
};
function cntText() {
  const v = VIEWS.conteo, { list, cnt } = v.data(); const L2 = [`Conteo físico · ${scase(U.cur)} · ${new Date().toLocaleDateString("es-MX")}`, ""];
  for (const x of list) { const c = cnt[x.k]; L2.push(`${x.lbl}: registrados ${x.reg}, contados ${c == null ? "sin contar" : c}${c == null ? "" : c === x.reg ? " ✓" : c > x.reg ? ` (sobran ${c - x.reg})` : ` (faltan ${x.reg - c})`}`); }
  L2.push("", `Contó: ${S.user || ""}`); return L2.join("\n");
}
Object.assign(A, {
  tplan: () => planSheet(),
  tcount: () => countSheetPick(),
  tcountgo: (el) => { const k = el.dataset.key; closeThen("sheet", () => go("conteo", k)); },
  tfalta: () => { if (!window.Mapa) { snack("El mapa no se pudo cargar.", { bad: true }); return; } mpOpen("missing", "", false); },
  cnt: (el) => { const all = rj("cnlp_conteo", {}) || {}, m = (all[U.cur] = all[U.cur] || {}), k = el.dataset.k; m[k] = Math.max(0, (m[k] || 0) + Number(el.dataset.d)); wj("cnlp_conteo", all); FX.hit("tap"); const y = $("view").scrollTop; VIEWS.conteo.render(); $("view").scrollTop = y; },
  cntreset: () => { const all = rj("cnlp_conteo", {}) || {}; delete all[U.cur]; wj("cnlp_conteo", all); VIEWS.conteo.render(); snack("Conteo borrado", { icon: "undo" }); },
  cntshare: async () => { const txt = cntText(); if (navigator.share) { try { await navigator.share({ title: "Conteo físico", text: txt }); return; } catch (e) { if (e.name === "AbortError") return; } } try { await navigator.clipboard.writeText(txt); snack("Resultado copiado. Pégalo en WhatsApp o en un correo.", { icon: "copy" }); } catch (e) { snack("No se pudo copiar.", { bad: true }); } },
});

window.__app = { MP, openItem, mpPlace, vaReflex, mpFind, mpWhere, CB, bajaAuto, listaTxt, listaCSV, fotosData, burstStart, bajaPut, bajaOut, vzClean, vzChunks, vzPickVoice, IOS, vaChatType, bajaTxt, bajaCSV, vaTool, vaRows, VA, vaFindName, bajasData, bajaSet, bajaQuita, bajaParse, vaChatOpen, vaChatHear, vaGreet, tab, VIEWS, A, layers: () => L.map((x) => x.id), sheet, etaMins, etaTxt, DIAG, S, C, sync: C.sync, pull: C.pull, addOp: C.addOp, listFor: C.listFor, U, SET, processCode, go, G };
})();
