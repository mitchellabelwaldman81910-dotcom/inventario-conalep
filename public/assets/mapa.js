/* Mapa 3D · CONALEP Chetumal como maqueta real: terreno, edificios, salones, resguardantes y artículos (app y portal).
   Motor propio en canvas 2D (proyección isométrica con giro libre), sin librerías.
   El terreno y los edificios están calcados de la vista satelital del plantel; qué hay en cada edificio lo decide
   el equipo desde el propio mapa y se guarda compartido (plan).
   Mapa.mount(el, datos, opciones) → { setData, setPlan, focus(kind,key), stats, destroy }
   datos = { items:[{k, mb, ds, p, a, s, baja}], pl:{personaKey:nombre}, al:{areaKey:nombre} }
     s = 0 sin revisar · si el índice está en opciones.no → «no está» · cualquier otro → presente
   plan  = { asg:{edificio:[zona]}, room:{areaKey:edificio}, names:{edificio:nombre}, geo:{pts:[{lat,lon,x,y,acc}]}, fotos:{edificio:[{id,at,by}]} }
   opciones = { no:[2], plan, onPlan(plan), motion, nf(n), onOpen(kind,key), fotoGet(bid,id)→Promise<url>, fotoPut(bid,dataUrl)→Promise<id> } */
(() => {
"use strict";
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const norm = (s) => String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgb = (c, k) => { k = k == null ? 1 : k; return `rgb(${clamp(Math.round(c[0] * k), 0, 255)},${clamp(Math.round(c[1] * k), 0, 255)},${clamp(Math.round(c[2] * k), 0, 255)})`; };
const hue = (s) => { let h = 7; s = String(s); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h % 360; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

/* ---------- el plantel (calcado de la vista satelital; 1 m ≈ 4 unidades, norte arriba) ---------- */
const PXU = 0.68, OX = 100, OY = 430, UPM = 4;
const W = (x, y) => [(x - OX) * PXU, (y - OY) * PXU];
const R = (x0, y0, x1, y1) => { const a = W(x0, y0), b = W(x1, y1); return { x0: a[0], y0: a[1], x1: b[0], y1: b[1] }; };
const CAMPUS = {
  lote: [[100, 478], [110, 440], [818, 428], [818, 600], [765, 820], [722, 1000], [724, 1578], [600, 1600], [160, 1622], [105, 1200]].map((p) => W(p[0], p[1])),
  suelo: [
    { r: R(110, 442, 380, 560), c: "#2c3436", t: "Estacionamiento" },
    { r: R(285, 655, 460, 880), c: "#5d6158", t: "Plaza" },
    { r: R(175, 715, 285, 865), c: "#3f5560", t: "Cancha", lines: true },
    { r: R(150, 1380, 712, 1600), c: "#4a4a2e", t: "Campo" },
  ],
  calles: [
    { r: R(0, 300, 920, 420), t: "Avenida", v: false },
    { r: R(770, 620, 812, 1700), t: "Calle Flor de Mayo", v: true },
  ],
  edificios: [
    { id: "e1", n: "Nave de lámina", r: R(165, 570, 405, 650), c: "#9aa3a6", h: 22 },
    { id: "e2", n: "Entrada", r: R(385, 505, 470, 565), c: "#d6d6cc", h: 14 },
    { id: "e3", n: "Cafetería", r: R(475, 580, 722, 660), c: "#5a3a34", h: 16 },
    { id: "e4", n: "Edificio techo rojo norte", r: R(458, 698, 715, 780), c: "#a8473a", h: 18 },
    { id: "e5", n: "Edificio techo rojo poniente", r: R(180, 905, 435, 998), c: "#a8473a", h: 18 },
    { id: "e6", n: "Edificio oriente 1", r: R(488, 893, 680, 985), c: "#5a3a34", h: 16 },
    { id: "e7", n: "Edificio oriente 2", r: R(490, 1030, 690, 1098), c: "#5a3a34", h: 16 },
    { id: "e8", n: "Edificio oriente 3", r: R(492, 1135, 715, 1222), c: "#5a3a34", h: 16 },
    { id: "e9", n: "Domo (cancha techada)", r: R(222, 1065, 390, 1275), c: "#a9c4cf", h: 30 },
    { id: "e10", n: "Edificio techo rojo sur", r: R(490, 1265, 668, 1365), c: "#a8473a", h: 18 },
    { id: "e11", n: "Edificio blanco", r: R(318, 1298, 440, 1368), c: "#d6d6cc", h: 14 },
    { id: "e12", n: "Caseta", r: R(343, 1372, 390, 1418), c: "#8c9496", h: 10 },
  ],
  arboles: [[365, 660, 34], [590, 525, 30], [300, 1030, 34], [380, 1020, 30], [560, 1010, 34], [580, 1110, 34], [420, 1225, 34], [650, 1400, 28], [160, 1060, 38], [150, 1500, 28], [660, 1525, 24], [650, 860, 28], [450, 840, 24], [320, 880, 20], [600, 1240, 22], [680, 1230, 20], [140, 900, 28], [500, 800, 22], [130, 640, 26], [700, 690, 20], [250, 1010, 26], [120, 1350, 26]].map((t) => { const p = W(t[0], t[1]); return [p[0], p[1], t[2] * PXU]; }),
};

/* ---------- grupos de áreas (para ubicarlas de golpe) ---------- */
const ZONAS = {
  admin: { n: "Oficinas administrativas", o: 0 }, talleres: { n: "Talleres y laboratorios", o: 20 }, aulas: { n: "Aulas didácticas", o: 21 },
  biblio: { n: "Biblioteca y audiovisual", o: 22 }, patio: { n: "Patios y exteriores", o: 30 }, bajas: { n: "Bajas y por localizar", o: 40 },
  fuera: { n: "Fuera del plantel", o: 41 }, otros: { n: "Otras áreas", o: 42 },
};
function zonaDe(area) {
  const a = norm(area);
  if (!a || a === "SIN AREA") return "otros";
  if (/\bBAJA\b|\bBAJAS\b|CHECAR PARA BAJA|LOCALIZAR|NO DE UTILIDAD|NO UTILIDAD/.test(a)) return "bajas";
  if (/EXTENSION|TRANSFERENCIA|DELEGACION|RIO HONDO/.test(a)) return "fuera";
  const e = a.match(/\bEDIFI?CIO\s*-?\s*([A-H])\b/) || a.match(/^AULA\s*([A-H])\s*\d/) || a.match(/\bEDIFICIO([A-H])\b/);
  if (e) return "ed:" + e[1];
  if (/^AULAG\d/.test(a)) return "ed:G";
  if (/PATIO|CANCHA|ESTACIONAMIENTO|EXPLANADA|JARDIN/.test(a)) return "patio";
  if (/BIBLIOTECA|AUDIOVISUAL/.test(a)) return "biblio";
  if (/AULAS? DIDACTICA/.test(a)) return "aulas";
  if (/\bLAB\b|LABORATORIO|TALLER|AUTOAPRENDIZAJE|AUTOTRONICA|HOSPITALIDAD|ENFERMERIA/.test(a)) return "talleres";
  if (/JEFATURA|SUBJEFATURA|DIRECCION|COORDINACION|SECRETARIA|RECURSOS|ORIENTACION|PREFECTURA|INVENTARIO|SINDICATO|MAESTROS|ALMACEN|BODEGA|OFICINA|AREAS|PROMOCION|SERVICIOS|CAPACITACION|FORMACION|INFORMATICA|GENERAL/.test(a)) return "admin";
  return "otros";
}
const zonaNombre = (z) => (z.startsWith("ed:") ? "Edificio " + z.slice(3) : ZONAS[z].n);
const zonaOrden = (z) => (z.startsWith("ed:") ? 1 + z.charCodeAt(3) - 65 : 2 + ZONAS[z].o);
function corto(nombre) {
  let s = String(nombre || "").replace(/\bEDIFI?CIO\s*-?\s*[A-H]\b\s*[-:]?\s*/i, "").replace(/^\s*[-:]\s*/, "").replace(/\s+/g, " ").trim();
  s = s.replace(/^JEFATURA DE PROYECTO DE /i, "Jef. ").replace(/^SUBJEFATURA DE /i, "Subjef. ").replace(/^LABORATORIO DE /i, "Lab. ").replace(/^LABORATORIO /i, "Lab. ").replace(/^TALLER DE /i, "Taller ");
  return s || String(nombre || "");
}
const sc = (s) => { s = String(s || ""); if (s !== s.toUpperCase()) return s; return s.toLowerCase().replace(/(^|[\s\-:(/])([a-záéíóúñü])/g, (m, a, b) => a + b.toUpperCase()); };

/* ---------- GPS → plano ---------- */
const enu = (lat, lon, o) => [(lon - o.lon) * 111320 * Math.cos((o.lat * Math.PI) / 180), -(lat - o.lat) * 110574];
function geoFit(pts) {
  if (!pts || !pts.length) return null;
  const o = { lat: pts[0].lat, lon: pts[0].lon }, G = pts.map((p) => enu(p.lat, p.lon, o)), Wp = pts.map((p) => [p.x, p.y]);
  const n = pts.length, gm = [0, 0], wm = [0, 0];
  for (let i = 0; i < n; i++) { gm[0] += G[i][0] / n; gm[1] += G[i][1] / n; wm[0] += Wp[i][0] / n; wm[1] += Wp[i][1] / n; }
  let nr = 0, ni = 0, den = 0, spread = 0;
  for (let i = 0; i < n; i++) {
    const gx = G[i][0] - gm[0], gy = G[i][1] - gm[1], wx = Wp[i][0] - wm[0], wy = Wp[i][1] - wm[1];
    nr += wx * gx + wy * gy; ni += wy * gx - wx * gy; den += gx * gx + gy * gy; spread = Math.max(spread, Math.hypot(gx, gy));
  }
  let a = [UPM, 0];
  if (n >= 2 && spread >= 12 && den > 0) {
    a = [nr / den, ni / den]; const m = Math.hypot(a[0], a[1]);
    if (m < UPM * 0.6 || m > UPM * 1.6) { const k = Math.hypot(nr, ni) || 1; a = [(UPM * nr) / k, (UPM * ni) / k]; }
  }
  const b = [wm[0] - (a[0] * gm[0] - a[1] * gm[1]), wm[1] - (a[0] * gm[1] + a[1] * gm[0])];
  return { o, a, b, n, scale: Math.hypot(a[0], a[1]) / UPM };
}
const geoTo = (f, lat, lon) => { const g = enu(lat, lon, f.o); return [f.a[0] * g[0] - f.a[1] * g[1] + f.b[0], f.a[0] * g[1] + f.a[1] * g[0] + f.b[1]]; };

/* ---------- estilos ---------- */
const CSS = `
.mpx{position:absolute;inset:0;overflow:hidden;background:radial-gradient(120% 90% at 50% 0%,#12302c 0%,#0a1a19 55%,#061110 100%);touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;color:#e8f4ef;font-family:inherit}
.mpx canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;outline:none}
.mpx button,.mpx input,.mpx select{font:inherit;color:inherit;-webkit-tap-highlight-color:transparent}
.mpx button{background:none;border:0;cursor:pointer}
.mpx button:disabled{opacity:.45;cursor:default}
.mpx-top{position:absolute;left:10px;right:10px;top:10px;display:flex;flex-direction:column;gap:6px;pointer-events:none;max-width:560px}
.mpx-top>*{pointer-events:auto}
.mpx-find{display:flex;align-items:center;gap:8px;padding:0 6px 0 14px;height:46px;border-radius:14px;background:rgba(8,26,24,.8);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border:1px solid rgba(120,230,190,.22)}
.mpx-find input{flex:1;min-width:0;background:none;border:0;outline:0;font-size:16px;color:#f1fbf7;height:44px}
.mpx-find input::placeholder{color:rgba(200,235,222,.55)}
.mpx-find button{width:40px;height:40px;border-radius:10px;color:rgba(200,235,222,.8);font-size:18px}
.mpx-res{border-radius:14px;background:rgba(8,26,24,.95);border:1px solid rgba(120,230,190,.22);max-height:44vh;overflow:auto;-webkit-overflow-scrolling:touch}
.mpx-res[hidden]{display:none}
.mpx-res button{display:flex;gap:10px;align-items:center;width:100%;text-align:left;min-height:48px;padding:6px 14px;border-bottom:1px solid rgba(120,230,190,.1)}
.mpx-res button:last-child{border-bottom:0}
.mpx-res b{display:block;font-size:14px;line-height:1.25;font-weight:600;overflow-wrap:anywhere}
.mpx-res small{display:block;font-size:12px;color:rgba(200,235,222,.7);line-height:1.3}
.mpx-res i{flex:none;width:30px;height:30px;border-radius:9px;display:grid;place-items:center;font-style:normal;font-size:12px;font-weight:700;background:rgba(120,230,190,.14);color:#8ff0c8}
.mpx-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.mpx-modes{display:flex;gap:4px;padding:4px;border-radius:999px;background:rgba(8,26,24,.8);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border:1px solid rgba(120,230,190,.22)}
.mpx-modes button{min-height:36px;padding:0 13px;border-radius:999px;font-size:13.5px;color:rgba(214,240,230,.85)}
.mpx-modes button[aria-pressed=true]{background:#1fbf84;color:#04231a;font-weight:700}
.mpx-chip{min-height:36px;padding:0 13px;border-radius:999px;font-size:13px;font-weight:600;background:#2a6fdb;color:#fff;box-shadow:0 4px 18px rgba(42,111,219,.45)}
.mpx-chip[hidden]{display:none}
.mpx-hint{font-size:13px;line-height:1.35;padding:9px 12px;border-radius:12px;background:rgba(241,192,75,.95);color:#2a1d00;display:flex;gap:8px;align-items:flex-start}
.mpx-hint[hidden]{display:none}
.mpx-hint span{flex:1}.mpx-hint button{flex:none;font-weight:700;padding:0 4px;min-height:24px}
.mpx-z{position:absolute;right:10px;bottom:calc(14px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:6px}
.mpx-z button{width:44px;height:44px;border-radius:50%;font-size:22px;line-height:1;background:rgba(8,26,24,.8);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border:1px solid rgba(120,230,190,.25);display:grid;place-items:center}
.mpx-z button[aria-pressed=true]{background:#1fbf84;color:#04231a}
.mpx-z button.gps[aria-pressed=true]{background:#2a6fdb;color:#fff}
.mpx-z button svg{width:21px;height:21px}
.mpx-leg{position:absolute;left:10px;bottom:calc(14px + env(safe-area-inset-bottom,0px));display:flex;flex-direction:column;gap:3px;font-size:12px;color:rgba(214,240,230,.85);padding:8px 10px;border-radius:12px;background:rgba(8,26,24,.72);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border:1px solid rgba(120,230,190,.16);pointer-events:none}
.mpx-leg span{display:flex;align-items:center;gap:7px}.mpx-leg u{width:11px;height:11px;border-radius:3px;display:inline-block}
.mpx-card{position:absolute;left:10px;right:66px;bottom:calc(14px + env(safe-area-inset-bottom,0px));max-width:520px;max-height:58%;display:flex;flex-direction:column;border-radius:18px;background:rgba(7,22,21,.95);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);border:1px solid rgba(120,230,190,.3);box-shadow:0 12px 40px rgba(0,0,0,.5)}
.mpx-card[hidden]{display:none}
.mpx-ch{display:flex;align-items:flex-start;gap:8px;padding:12px 8px 8px 14px}
.mpx-ch div{flex:1;min-width:0}.mpx-ch b{display:block;font-size:16px;line-height:1.25;overflow-wrap:anywhere}.mpx-ch small{display:block;font-size:12.5px;color:rgba(200,235,222,.72);margin-top:2px}
.mpx-ch button{width:40px;height:40px;border-radius:50%;font-size:18px;color:rgba(214,240,230,.8)}
.mpx-st{display:flex;gap:6px;padding:0 14px 8px;flex-wrap:wrap}
.mpx-st span{font-size:12.5px;padding:4px 9px;border-radius:999px;background:rgba(120,230,190,.12)}
.mpx-st .ok{background:rgba(47,207,138,.2);color:#7ff0bd}.mpx-st .no{background:rgba(255,106,106,.2);color:#ff9d9d}
.mpx-bd{overflow:auto;-webkit-overflow-scrolling:touch;padding:0 8px 8px;border-top:1px solid rgba(120,230,190,.12)}
.mpx-bd h4{margin:10px 6px 4px;font-size:12px;font-weight:600;letter-spacing:.02em;color:rgba(200,235,222,.7)}
.mpx-bd p{margin:8px 6px;font-size:13.5px;line-height:1.45;color:rgba(222,244,235,.88)}
.mpx-bd ol{margin:6px 0 6px 4px;padding-left:20px;font-size:13.5px;line-height:1.5;color:rgba(222,244,235,.9)}
.mpx-bd .it{display:flex;align-items:center;gap:10px;width:100%;text-align:left;min-height:44px;padding:5px 8px;border-radius:10px}
.mpx-bd .it:active,.mpx-bd .it:hover{background:rgba(120,230,190,.1)}
.mpx-bd .it em{flex:none;width:12px;height:12px;border-radius:50%}
.mpx-bd .it span{flex:1;min-width:0;font-size:14px;line-height:1.3;overflow-wrap:anywhere}
.mpx-bd .it small{flex:none;font-size:12px;color:rgba(200,235,222,.65)}
.mpx-bd label.it{cursor:pointer}.mpx-bd label.it input{width:20px;height:20px;accent-color:#1fbf84;flex:none}
.mpx-bd .fld{display:flex;flex-direction:column;gap:4px;margin:8px 6px}
.mpx-bd .fld span{font-size:12px;color:rgba(200,235,222,.7)}
.mpx-bd .fld input,.mpx-bd .fld select{height:42px;border-radius:10px;border:1px solid rgba(120,230,190,.28);background:rgba(255,255,255,.06);padding:0 10px;font-size:16px;color:#f1fbf7}
.mpx-bd .fld select option{color:#0b1a18}
.mpx-ph{display:flex;gap:8px;overflow-x:auto;padding:4px 6px 8px;-webkit-overflow-scrolling:touch}
.mpx-ph button{flex:none;width:84px;height:84px;border-radius:12px;overflow:hidden;background:rgba(120,230,190,.1);border:1px dashed rgba(120,230,190,.35);display:grid;place-items:center;font-size:12.5px;color:#bff3dd;text-align:center;line-height:1.2;padding:4px}
.mpx-ph button.th{border:0;padding:0}.mpx-ph img{width:100%;height:100%;object-fit:cover;display:block}
.mpx-act{display:flex;gap:8px;padding:8px 14px 12px;flex-wrap:wrap}
.mpx-act button{flex:1;min-height:42px;border-radius:12px;font-size:14px;font-weight:600;background:#1fbf84;color:#04231a;padding:0 10px}
.mpx-act button.sec{background:rgba(120,230,190,.14);color:#d9f6ea}
.mpx-act button.blue{background:#2a6fdb;color:#fff}
.mpx-tip{position:absolute;pointer-events:none;padding:4px 9px;border-radius:8px;background:rgba(5,16,15,.92);border:1px solid rgba(120,230,190,.3);font-size:12.5px;white-space:nowrap;transform:translate(-50%,-130%)}
.mpx-tip[hidden]{display:none}
.mpx-view{position:absolute;inset:0;background:rgba(0,0,0,.92);display:grid;place-items:center;z-index:3}
.mpx-view[hidden]{display:none}
.mpx-view img{max-width:100%;max-height:100%;object-fit:contain}
.mpx-view button{position:absolute;top:calc(10px + env(safe-area-inset-top,0px));right:10px;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.14);font-size:20px}
@media (max-width:520px){.mpx-card{right:10px;bottom:calc(66px + env(safe-area-inset-bottom,0px))}.mpx-leg{display:none}}
`;
let cssOn = false;
const injectCss = () => { if (cssOn) return; cssOn = true; const s = document.createElement("style"); s.textContent = CSS; document.head.appendChild(s); };

const C_PEND = hex("#5f7684"), C_OK = hex("#2fcf8a"), C_NO = hex("#ff6a6a"), C_LOW = hex("#2f9aa6"), C_HI = hex("#ffb347"), C_BAJA = hex("#f1c04b");
const CW = 46, CD = 38, GAP = 5, PAD = 9, PLATE = 3, IPAD = 3, IGAP = 2;
const roomH = (n) => 9 + Math.min(64, 8.5 * Math.log2(1 + n));
const IC_ROT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/></svg>';
const IC_GPS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg>';

function mount(el, data, opts) {
  injectCss(); opts = opts || {};
  const nf = opts.nf || ((n) => Number(n || 0).toLocaleString("es-MX"));
  const NO = new Set(opts.no || [2]);
  const motion = opts.motion !== false;
  el.innerHTML = "";
  const root = document.createElement("div"); root.className = "mpx";
  root.innerHTML = `<canvas tabindex="0" role="img" aria-label="Mapa 3D del plantel con sus edificios, salones, resguardantes y artículos. Arrastra para girar, pellizca para acercar, toca un edificio o salón para ver qué tiene."></canvas>
    <div class="mpx-top"><div class="mpx-find"><input type="search" enterkeyhint="search" autocomplete="off" placeholder="Buscar salón, persona o marbete" aria-label="Buscar en el mapa"><button type="button" data-a="clr" aria-label="Borrar búsqueda" hidden>✕</button></div><div class="mpx-res" hidden></div>
      <div class="mpx-row"><div class="mpx-modes" role="group" aria-label="Colorear por"><button type="button" data-m="rev" aria-pressed="true">Revisión</button><button type="button" data-m="cant" aria-pressed="false">Cantidad</button><button type="button" data-m="baja" aria-pressed="false">Bajas</button></div><button type="button" class="mpx-chip" data-a="here" hidden></button></div>
      <div class="mpx-hint" hidden><span></span><button type="button" data-a="hint" aria-label="Cerrar aviso">✕</button></div></div>
    <div class="mpx-tip" hidden></div>
    <div class="mpx-leg"></div>
    <div class="mpx-z"><button type="button" data-a="zi" aria-label="Acercar">+</button><button type="button" data-a="zo" aria-label="Alejar">−</button><button type="button" data-a="spin" aria-label="Girar solo" aria-pressed="false">${IC_ROT}</button><button type="button" class="gps" data-a="gps" aria-label="Mi ubicación" aria-pressed="false">${IC_GPS}</button><button type="button" data-a="fit" aria-label="Ver todo el plantel">⌖</button></div>
    <div class="mpx-card" hidden></div>
    <div class="mpx-view" hidden><img alt="Foto del edificio"><button type="button" data-a="vclose" aria-label="Cerrar foto">✕</button></div>
    <input type="file" accept="image/*" capture="environment" hidden>`;
  el.appendChild(root);
  const cv = root.querySelector("canvas"), ctx = cv.getContext("2d"), $q = (s) => root.querySelector(s);
  const inp = $q(".mpx-find input"), res = $q(".mpx-res"), card = $q(".mpx-card"), tip = $q(".mpx-tip"), leg = $q(".mpx-leg"), clr = $q('[data-a="clr"]'), hint = $q(".mpx-hint"), chip = $q(".mpx-chip"), viewer = $q(".mpx-view"), fileIn = $q('input[type="file"]');

  const S = { w: 0, h: 0, dpr: 1 };
  const defYaw = () => (S.w && S.h / S.w > 1.25 ? 0 : -0.5);
  const cam = { yaw: -0.5, pitch: 0.9, scale: 1, tx: 0, ty: 0, anim: null };
  const st = { mode: "rev", sel: null, selB: null, hl: new Set(), hlPer: null, spin: false, dirty: true, t0: performance.now(), hover: null, cal: null, me: null, watch: null, cardKind: "" };
  let M = null, polys = [], raf = 0, dead = false, D0 = data;
  let plan = normPlan(opts.plan);
  let fit = geoFit(plan.geo.pts);
  const thumbs = new Map();

  function normPlan(p) {
    p = p && typeof p === "object" ? JSON.parse(JSON.stringify(p)) : {};
    for (const k of ["asg", "room", "names", "fotos"]) if (!p[k] || typeof p[k] !== "object" || Array.isArray(p[k])) p[k] = {};
    if (!p.geo || typeof p.geo !== "object") p.geo = {}; if (!Array.isArray(p.geo.pts)) p.geo.pts = [];
    return p;
  }
  function savePlan() { fit = geoFit(plan.geo.pts); if (opts.onPlan) { try { opts.onPlan(JSON.parse(JSON.stringify(plan))); } catch (e) {} } }
  const fpById = new Map(CAMPUS.edificios.map((f) => [f.id, f]));
  const fpName = (id) => (plan.names[id] || (fpById.get(id) || {}).n || id);

  /* ---------- modelo ---------- */
  function build(d) {
    const rooms = new Map();
    for (const it of d.items) {
      const ak = it.a == null ? "" : it.a;
      let r = rooms.get(ak);
      if (!r) { r = { key: ak, name: (d.al && d.al[ak]) || sc(ak) || "Sin área", n: 0, si: 0, no: 0, baja: 0, ppl: new Map(), items: [], z: zonaDe(ak) }; rooms.set(ak, r); }
      r.n++; r.items.push(it);
      if (it.s && NO.has(it.s)) r.no++; else if (it.s) r.si++;
      if (it.baja) r.baja++;
      r.ppl.set(it.p, (r.ppl.get(it.p) || 0) + 1);
    }
    const zFp = {}; for (const [fid, zs] of Object.entries(plan.asg)) if (fpById.has(fid) && Array.isArray(zs)) for (const z of zs) zFp[z] = fid;
    const fps = CAMPUS.edificios.map((f) => ({ id: f.id, f, rooms: [], n: 0, zonas: new Set() })), fpMap = new Map(fps.map((x) => [x.id, x]));
    const stage = new Map();
    for (const r of rooms.values()) {
      const fid = (plan.room[r.key] && fpMap.has(plan.room[r.key]) && plan.room[r.key]) || zFp[r.z] || null;
      if (fid) { const b = fpMap.get(fid); b.rooms.push(r); b.n += r.n; b.zonas.add(r.z); r.fp = b; r.st = null; }
      else { let b = stage.get(r.z); if (!b) stage.set(r.z, (b = { z: r.z, name: zonaNombre(r.z), rooms: [], n: 0 })); b.rooms.push(r); b.n += r.n; r.fp = null; r.st = b; }
    }
    /* salones dentro del edificio real */
    for (const b of fps) {
      if (!b.rooms.length) continue; b.rooms.sort((a, c) => c.n - a.n);
      const fr = b.f.r, Wd = fr.x1 - fr.x0 - IPAD * 2, Dd = fr.y1 - fr.y0 - IPAD * 2, n = b.rooms.length;
      let best = null; for (let cols = 1; cols <= n; cols++) { const rows = Math.ceil(n / cols), cw = (Wd - (cols - 1) * IGAP) / cols, cd = (Dd - (rows - 1) * IGAP) / rows; if (cw <= 0 || cd <= 0) continue; const sq = Math.min(cw, cd) / Math.max(cw, cd), sc2 = sq * Math.min(cw, cd); if (!best || sc2 > best.s) best = { cols, rows, cw, cd, s: sc2 }; }
      b.rooms.forEach((r, i) => { const cx = i % best.cols, cy = Math.floor(i / best.cols); r.box = { x0: fr.x0 + IPAD + cx * (best.cw + IGAP), y0: fr.y0 + IPAD + cy * (best.cd + IGAP) }; r.box.x1 = r.box.x0 + best.cw; r.box.y1 = r.box.y0 + best.cd; r.box.z0 = PLATE; r.box.z1 = PLATE + Math.min(roomH(r.n), 1.6 * Math.min(best.cw, best.cd) + 8); });
    }
    /* lo que aún no tiene edificio espera abajo del plantel */
    const lot = bboxPts(CAMPUS.lote), sl = [...stage.values()].sort((a, b) => zonaOrden(a.z) - zonaOrden(b.z));
    for (const b of sl) {
      b.rooms.sort((a, c) => c.n - a.n);
      const cols = Math.max(1, Math.ceil(Math.sqrt(b.rooms.length * 1.25))), rows = Math.ceil(b.rooms.length / cols);
      b.w = Math.max(150, cols * (CW + GAP) - GAP + PAD * 2); b.d = rows * (CD + GAP) - GAP + PAD * 2;
    }
    let x = lot.x0, y = lot.y1 + 110, rowD = 0; const maxW = Math.max(420, lot.x1 - lot.x0);
    for (const b of sl) {
      if (x > lot.x0 && x + b.w > lot.x0 + maxW) { x = lot.x0; y += rowD + 50; rowD = 0; }
      b.x = x; b.y = y; x += b.w + 46; rowD = Math.max(rowD, b.d);
      b.rooms.forEach((r, i) => { const cols = Math.max(1, Math.ceil(Math.sqrt(b.rooms.length * 1.25))), cx = i % cols, cy = Math.floor(i / cols); const x0 = b.x + PAD + cx * (CW + GAP), y0 = b.y + PAD + cy * (CD + GAP); r.box = { x0, y0, x1: x0 + CW, y1: y0 + CD, z0: PLATE, z1: PLATE + roomH(r.n) }; });
    }
    const max = Math.max(1, ...[...rooms.values()].map((r) => r.n));
    const people = new Map(); for (const r of rooms.values()) for (const [p, c] of r.ppl) { let q = people.get(p); if (!q) people.set(p, (q = { k: p, n: 0, rooms: [] })); q.n += c; q.rooms.push([r, c]); }
    const byTok = new Map(); for (const it of d.items) byTok.set(it.k, it);
    const zonas = new Map(); for (const r of rooms.values()) { let z = zonas.get(r.z); if (!z) zonas.set(r.z, (z = { z: r.z, name: zonaNombre(r.z), n: 0, rooms: 0 })); z.n += r.n; z.rooms++; }
    return { rooms, fps, fpMap, stage: sl, max, people, byTok, d, zonas, zFp, stageBox: sl.length ? { x0: lot.x0, y0: lot.y1 + 80, x1: lot.x0 + maxW, y1: y + rowD + 20 } : null };
  }
  function bboxPts(P) { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const p of P) { a = Math.min(a, p[0]); b = Math.min(b, p[1]); c = Math.max(c, p[0]); d = Math.max(d, p[1]); } return { x0: a, y0: b, x1: c, y1: d }; }
  const lotBox = bboxPts(CAMPUS.lote);
  function allBox() { const b = Object.assign({}, lotBox); if (M && M.stageBox) { b.y1 = Math.max(b.y1, M.stageBox.y1); b.x1 = Math.max(b.x1, M.stageBox.x1); } return b; }

  /* ---------- cámara ---------- */
  const ccx = (lotBox.x0 + lotBox.x1) / 2, ccy = (lotBox.y0 + lotBox.y1) / 2;
  const cs = () => ({ c: Math.cos(cam.yaw), s: Math.sin(cam.yaw), sp: Math.sin(cam.pitch), cp: Math.cos(cam.pitch) });
  function proj(x, y, z, K) {
    K = K || cs(); const dx = x - ccx, dy = y - ccy;
    const xr = dx * K.c - dy * K.s, yr = dx * K.s + dy * K.c;
    return [S.w / 2 + cam.tx + xr * cam.scale, S.h / 2 + cam.ty + (yr * K.sp - z * K.cp) * cam.scale, yr];
  }
  function unproj(sx, sy) {
    const K = cs(), xr = (sx - S.w / 2 - cam.tx) / cam.scale, yr = (sy - S.h / 2 - cam.ty) / (cam.scale * K.sp);
    return [ccx + xr * K.c + yr * K.s, ccy - xr * K.s + yr * K.c];
  }
  function fitTo(bd, yaw, pitch) {
    const K = { c: Math.cos(yaw), s: Math.sin(yaw), sp: Math.sin(pitch), cp: Math.cos(pitch) };
    let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
    for (const [x, y, z] of [[bd.x0, bd.y0, 0], [bd.x1, bd.y0, 0], [bd.x1, bd.y1, 0], [bd.x0, bd.y1, 0], [bd.x0, bd.y0, 40], [bd.x1, bd.y1, 40], [bd.x1, bd.y0, 40], [bd.x0, bd.y1, 40]]) {
      const dx = x - ccx, dy = y - ccy, xr = dx * K.c - dy * K.s, yr = dx * K.s + dy * K.c, sy = yr * K.sp - z * K.cp;
      mnx = Math.min(mnx, xr); mxx = Math.max(mxx, xr); mny = Math.min(mny, sy); mxy = Math.max(mxy, sy);
    }
    const topPad = 150, botPad = 70, s2 = clamp(Math.min((S.w - 30) / Math.max(60, mxx - mnx), (S.h - topPad - botPad) / Math.max(60, mxy - mny)), 0.15, 8);
    return { yaw, pitch, scale: s2, tx: -((mnx + mxx) / 2) * s2, ty: -((mny + mxy) / 2) * s2 + (topPad - botPad) / 2 };
  }
  function fitView(animate, bd) { const to = fitTo(bd || lotBox, defYaw(), 0.9); if (animate && motion) fly(to, 600); else { Object.assign(cam, to); need(); } }
  function fly(to, ms) { cam.anim = { from: { yaw: cam.yaw, pitch: cam.pitch, scale: cam.scale, tx: cam.tx, ty: cam.ty }, to: Object.assign({ yaw: cam.yaw, pitch: cam.pitch }, to), t0: performance.now(), ms: ms || 600 }; loop(); }
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function stepAnim(now) { const a = cam.anim; if (!a) return; const t = clamp((now - a.t0) / a.ms, 0, 1), e = ease(t); for (const k of ["yaw", "pitch", "scale", "tx", "ty"]) cam[k] = a.from[k] + (a.to[k] - a.from[k]) * e; if (t >= 1) cam.anim = null; }
  function lookAt(x, y, z, scale) {
    const K = cs(), dx = x - ccx, dy = y - ccy, xr = dx * K.c - dy * K.s, yr = dx * K.s + dy * K.c, sc2 = scale || cam.scale;
    const up = (S.w <= 560 ? 0.3 : 0.42) * S.h - S.h / 2;
    const to = { scale: sc2, tx: -xr * sc2, ty: -(yr * K.sp - z * K.cp) * sc2 + up };
    if (motion) fly(to, 650); else { Object.assign(cam, to); need(); }
  }

  /* ---------- color ---------- */
  function colorOf(r) {
    if (st.mode === "cant") return mix(C_LOW, C_HI, Math.log2(1 + r.n) / Math.log2(1 + M.max));
    if (st.mode === "baja") return r.baja ? mix(hex("#7f7a63"), C_BAJA, Math.min(1, (r.baja / r.n) * 1.4)) : hex("#4b6b66");
    if (!r.n) return C_PEND;
    let c = mix(C_PEND, C_OK, r.si / r.n);
    if (r.no) c = mix(c, C_NO, Math.min(0.95, 0.35 + (r.no / r.n) * 2));
    return c;
  }
  function legend() {
    const L = st.mode === "cant" ? [[C_LOW, "Pocos artículos"], [C_HI, "Muchos artículos"]]
      : st.mode === "baja" ? [[C_BAJA, "Con bienes propuestos a baja"], [hex("#4b6b66"), "Sin bajas"]]
        : [[C_OK, "Presentes"], [C_NO, "Faltan o no están"], [C_PEND, "Sin revisar"]];
    leg.innerHTML = L.map(([c, t]) => `<span><u style="background:${rgb(c)}"></u>${esc(t)}</span>`).join("");
  }

  /* ---------- dibujo ---------- */
  function poly(pts, fill, stroke, lw) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); } }
  const rectPts = (r, z, K) => [proj(r.x0, r.y0, z, K), proj(r.x1, r.y0, z, K), proj(r.x1, r.y1, z, K), proj(r.x0, r.y1, z, K)];
  function box(b, col, K, tag, edge, topCol) {
    const { x0, y0, x1, y1, z0, z1 } = b, out = [];
    const sides = [[0, 1, x0, y1, x1, y1], [0, -1, x1, y0, x0, y0], [1, 0, x1, y1, x1, y0], [-1, 0, x0, y0, x0, y1]];
    for (const [nx, ny, ax, ay, bx, by] of sides) {
      if (nx * K.s + ny * K.c <= 0.02) continue;
      const shade = 0.58 + 0.11 * (nx * K.c - ny * K.s) + 0.12 * Math.abs(ny * K.c + nx * K.s);
      const pts = [proj(ax, ay, z0, K), proj(bx, by, z0, K), proj(bx, by, z1, K), proj(ax, ay, z1, K)];
      poly(pts, rgb(col, shade), "rgba(3,14,12,.55)"); out.push(pts);
    }
    const top = rectPts(b, z1, K);
    poly(top, topCol || rgb(mix(col, [255, 255, 255], 0.14), 1), edge || "rgba(3,14,12,.6)", edge && edge !== "rgba(3,14,12,.6)" ? 1.6 : 1);
    if (tag) polys.push({ tag, pts: top, side: out });
    return top;
  }
  function bboxW(p) { let a = 1e9, b = -1e9; for (const q of p) { a = Math.min(a, q[0]); b = Math.max(b, q[0]); } return b - a; }
  function fitText(t, maxw) { if (ctx.measureText(t).width <= maxw) return t; while (t.length > 3 && ctx.measureText(t + "…").width > maxw) t = t.slice(0, -1); return t + "…"; }
  function halo(t, x, y, fill) { ctx.lineWidth = 3; ctx.strokeStyle = "rgba(3,14,12,.85)"; ctx.strokeText(t, x, y); ctx.fillStyle = fill; ctx.fillText(t, x, y); }
  const ctr = (r) => [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2];

  function drawRooms(list, K, labels, pins) {
    const rs = list.slice().sort((a, c) => proj(...ctr(a.box), 0, K)[2] - proj(...ctr(c.box), 0, K)[2]);
    for (const r of rs) {
      const on = st.sel === r, hl = st.hl.has(r.key), col = colorOf(r);
      const top = box(r.box, on || hl ? mix(col, [255, 255, 255], 0.22) : col, K, { kind: "room", r }, on ? "#ffffff" : hl ? "#fff3a0" : null);
      const w = bboxW(top), cx = (top[0][0] + top[2][0]) / 2, cy = (top[0][1] + top[2][1]) / 2;
      if (w > 42) labels.push([cx, cy, corto(r.name), w, 1]);
      if (w > 30) pins.push([r, cx, cy, w]);
    }
  }
  function draw(now) {
    const K = cs(); polys = [];
    ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); ctx.clearRect(0, 0, S.w, S.h);
    const t = (now - st.t0) / 1000;
    /* calles */
    for (const c of CAMPUS.calles) {
      poly(rectPts(c.r, 0, K), "#1b2324", "rgba(255,255,255,.05)");
      ctx.setLineDash([8, 10]); ctx.strokeStyle = "rgba(240,220,140,.35)"; ctx.lineWidth = 1.5; ctx.beginPath();
      const a = c.v ? proj((c.r.x0 + c.r.x1) / 2, c.r.y0, 0, K) : proj(c.r.x0, (c.r.y0 + c.r.y1) / 2, 0, K), b = c.v ? proj((c.r.x0 + c.r.x1) / 2, c.r.y1, 0, K) : proj(c.r.x1, (c.r.y0 + c.r.y1) / 2, 0, K);
      ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.setLineDash([]);
    }
    /* terreno del plantel */
    poly(CAMPUS.lote.map((p) => proj(p[0], p[1], 0, K)), "#1f3a2c", "rgba(255,110,90,.55)", 2);
    for (const s of CAMPUS.suelo) {
      poly(rectPts(s.r, 0, K), s.c, "rgba(255,255,255,.08)");
      if (s.lines) { const m = ctr(s.r); poly(rectPts({ x0: s.r.x0 + 4, y0: s.r.y0 + 4, x1: s.r.x1 - 4, y1: s.r.y1 - 4 }, 0, K), null, "rgba(255,255,255,.35)"); const a = proj(s.r.x0 + 4, m[1], 0, K), b = proj(s.r.x1 - 4, m[1], 0, K); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    }
    /* zona de espera */
    if (M.stageBox) { const sb = M.stageBox; poly(rectPts(sb, 0, K), "rgba(241,192,75,.06)", "rgba(241,192,75,.35)"); const c = proj((sb.x0 + sb.x1) / 2, sb.y0 + 12, 0, K); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "700 12px system-ui,sans-serif"; halo("Por ubicar: todavía sin edificio", c[0], c[1], "#ffd98a"); }
    const labels = [], pins = [], ground = [];
    /* todo lo que tiene altura, de atrás hacia adelante */
    const items = [];
    for (const b of M.fps) items.push([proj(...ctr(b.f.r), 0, K)[2], "fp", b]);
    for (const b of M.stage) items.push([proj(b.x + b.w / 2, b.y + b.d / 2, 0, K)[2], "st", b]);
    for (const tr of CAMPUS.arboles) items.push([proj(tr[0], tr[1], 0, K)[2], "tr", tr]);
    items.sort((a, b) => a[0] - b[0]);
    for (const [, kind, b] of items) {
      if (kind === "tr") {
        const g = proj(b[0], b[1], 0, K), top = proj(b[0], b[1], 14, K), r = b[2] * 0.5 * cam.scale;
        ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(g[0], g[1], r, r * K.sp, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = "#4a3a28"; ctx.lineWidth = Math.max(1, cam.scale * 1.2); ctx.beginPath(); ctx.moveTo(g[0], g[1]); ctx.lineTo(top[0], top[1]); ctx.stroke();
        const gr = ctx.createRadialGradient(top[0] - r * 0.3, top[1] - r * 0.35, r * 0.1, top[0], top[1], r); gr.addColorStop(0, "#4f9a4a"); gr.addColorStop(1, "#1f5a2c");
        ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(top[0], top[1], r, 0, TAU); ctx.fill();
        continue;
      }
      if (kind === "fp") {
        const f = b.f, on = st.selB === f.id, roof = hex(f.c);
        if (!b.rooms.length) {
          box({ x0: f.r.x0, y0: f.r.y0, x1: f.r.x1, y1: f.r.y1, z0: 0, z1: f.h }, mix(roof, [40, 50, 50], 0.25), K, { kind: "fp", b }, on ? "#ffffff" : "rgba(3,14,12,.7)");
          const c = proj(...ctr(f.r), f.h, K); labels.push([c[0], c[1], fpName(f.id), 0, 3]);
        } else {
          box({ x0: f.r.x0, y0: f.r.y0, x1: f.r.x1, y1: f.r.y1, z0: 0, z1: PLATE }, mix(roof, [20, 40, 36], 0.45), K, { kind: "fp", b }, on ? "#ffffff" : "rgba(120,230,190,.4)");
          drawRooms(b.rooms, K, labels, pins);
          const fr = proj((f.r.x0 + f.r.x1) / 2, f.r.y1, 0, K), bk = proj((f.r.x0 + f.r.x1) / 2, f.r.y0, 0, K), front = fr[2] >= bk[2] ? fr : bk;
          labels.push([front[0], front[1] + (front === fr ? 13 : -9), fpName(f.id) + (cam.scale >= 0.9 ? "  ·  " + nf(b.n) : ""), 0, 2]);
        }
      } else {
        box({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.d, z0: 0, z1: PLATE }, hex("#4a4128"), K, { kind: "st", b }, "rgba(241,192,75,.6)");
        drawRooms(b.rooms, K, labels, pins);
        const fr = proj(b.x + b.w / 2, b.y + b.d, 0, K);
        labels.push([fr[0], fr[1] + 13, b.name + (cam.scale >= 0.9 ? "  ·  " + nf(b.n) : ""), 0, 4]);
      }
    }
    /* resguardantes: una chinche por persona sobre su salón */
    for (const [r, cx, cy, w] of pins) {
      const ppl = [...r.ppl.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4), n = ppl.length, step = Math.min(14, w / (n + 1));
      ppl.forEach(([p], i) => {
        const px = cx + (i - (n - 1) / 2) * step, py = cy - 3, isHl = st.hlPer === p;
        ctx.strokeStyle = "rgba(3,14,12,.6)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - 7); ctx.stroke();
        ctx.beginPath(); ctx.arc(px, py - 9, isHl ? 5.5 : 3.8, 0, TAU); ctx.fillStyle = `hsl(${hue(p)} 80% ${isHl ? 78 : 62}%)`; ctx.fill(); ctx.strokeStyle = isHl ? "#fff" : "rgba(3,14,12,.7)"; ctx.lineWidth = isHl ? 2 : 1; ctx.stroke();
      });
    }
    /* rótulos */
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const s of CAMPUS.suelo) { if (cam.scale < 0.7) break; const c = proj(...ctr(s.r), 0, K); ctx.font = "600 10px system-ui,sans-serif"; halo(s.t, c[0], c[1], "rgba(230,240,235,.65)"); }
    for (const c of CAMPUS.calles) { const p = c.v ? proj((c.r.x0 + c.r.x1) / 2, lotBox.y0 + (lotBox.y1 - lotBox.y0) * 0.55, 0, K) : proj(lotBox.x0 + (lotBox.x1 - lotBox.x0) * 0.4, (c.r.y0 + c.r.y1) / 2, 0, K); ctx.font = "600 11px system-ui,sans-serif"; halo(c.t, p[0], p[1], "rgba(240,220,140,.8)"); }
    for (const [x, y, txt, w, k] of labels) {
      if (k === 1) { ctx.font = "600 10.5px system-ui,sans-serif"; halo(fitText(txt, w - 6), x, y + 6, "#f4fffa"); }
      else if (k === 3) { if (cam.scale < 0.55) continue; ctx.font = "600 11px system-ui,sans-serif"; halo(txt, x, y, "#e9efe9"); }
      else if (k === 4) { ctx.font = "700 11.5px system-ui,sans-serif"; halo(cam.scale < 0.5 ? txt.split("  ·  ")[0] : txt, x, y, "#ffd98a"); }
      else { ctx.font = "700 11.5px system-ui,sans-serif"; halo(txt, x, y, "#9ff3d2"); }
    }
    /* balizas de búsqueda */
    if (st.hl.size) {
      const k = (Math.sin(t * 3.2) + 1) / 2;
      for (const key of st.hl) {
        const r = M.rooms.get(key); if (!r || !r.box) continue; const bx = r.box, m = ctr(bx), c = proj(m[0], m[1], bx.z1, K), g = proj(m[0], m[1], 0, K);
        ctx.strokeStyle = `rgba(255,243,160,${0.9 - k * 0.7})`; ctx.lineWidth = 3; ctx.beginPath(); const rr = Math.min((CW * 0.6 + k * 20) * cam.scale * 0.8, 34 + k * 10); ctx.ellipse(g[0], g[1], rr, rr * K.sp, 0, 0, TAU); ctx.stroke();
        const by = c[1] - 26 - k * 6; ctx.fillStyle = "#ffe066"; ctx.strokeStyle = "#2a1d00"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(c[0], c[1] - 4); ctx.bezierCurveTo(c[0] - 13, by + 6, c[0] - 11, by - 12, c[0], by - 12); ctx.bezierCurveTo(c[0] + 11, by - 12, c[0] + 13, by + 6, c[0], c[1] - 4); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#2a1d00"; ctx.beginPath(); ctx.arc(c[0], by - 3, 3.5, 0, TAU); ctx.fill();
      }
    }
    /* puntos de calibración guardados */
    if (st.cal || st.cardKind === "gps") for (const p of plan.geo.pts) { const g = proj(p.x, p.y, 0, K); ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#2a6fdb"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(g[0], g[1], 5, 0, TAU); ctx.fill(); ctx.stroke(); }
    /* punto que se está fijando */
    if (st.cal && st.cal.pt) {
      const g = proj(st.cal.pt[0], st.cal.pt[1], 0, K), k = (Math.sin(t * 4) + 1) / 2;
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(g[0] - 14, g[1]); ctx.lineTo(g[0] + 14, g[1]); ctx.moveTo(g[0], g[1] - 14); ctx.lineTo(g[0], g[1] + 14); ctx.stroke();
      ctx.strokeStyle = `rgba(42,111,219,${1 - k * 0.6})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(g[0], g[1], 10 + k * 8, (10 + k * 8) * K.sp, 0, 0, TAU); ctx.stroke();
    }
    /* tú */
    if (st.me) {
      const g = proj(st.me.x, st.me.y, 0, K), ra = Math.max(8, st.me.acc * UPM * (fit ? fit.scale : 1) * cam.scale), k = (Math.sin(t * 2.5) + 1) / 2;
      ctx.fillStyle = "rgba(42,111,219,.16)"; ctx.strokeStyle = "rgba(42,111,219,.55)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(g[0], g[1], ra, ra * K.sp, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(g[0], g[1], 9 + k * 1.5, 0, TAU); ctx.fill();
      ctx.fillStyle = "#2a6fdb"; ctx.beginPath(); ctx.arc(g[0], g[1], 6.5, 0, TAU); ctx.fill();
    }
  }
  const need = () => { st.dirty = true; loop(); };
  function loop() { if (!raf && !dead) raf = requestAnimationFrame(frame); }
  const live = () => cam.anim || st.hl.size || (st.spin && motion) || st.me || (st.cal && st.cal.pt);
  function frame(now) {
    raf = 0; if (dead) return;
    if (cam.anim) stepAnim(now);
    if (st.spin && motion && !drag) { cam.yaw += 0.0035; st.dirty = true; }
    if (st.dirty || live()) { st.dirty = false; draw(now); }
    if (live()) raf = requestAnimationFrame(frame);
  }

  /* ---------- selección ---------- */
  function hit(x, y) {
    for (let i = polys.length - 1; i >= 0; i--) { const p = polys[i]; for (const pts of [p.pts].concat(p.side)) if (inPoly(x, y, pts)) return p.tag; }
    return null;
  }
  function inPoly(x, y, pts) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
  const show = (kind, html) => { st.cardKind = kind; card.innerHTML = html; card.hidden = false; const bd = card.querySelector(".mpx-bd"); if (bd) bd.scrollTop = 0; };
  const where = (r) => (r.fp ? fpName(r.fp.id) : "Por ubicar · " + zonaNombre(r.z));
  const fpOptions = (cur) => `<option value="">— Sin edificio (por ubicar) —</option>` + CAMPUS.edificios.map((f) => `<option value="${f.id}"${cur === f.id ? " selected" : ""}>${esc(fpName(f.id))}</option>`).join("");

  function openRoom(r, fly2) {
    st.sel = r; st.selB = null; need();
    if (fly2 !== false && r.box) { const m = ctr(r.box); lookAt(m[0], m[1], r.box.z1, Math.max(cam.scale, r.fp ? 3 : 2.2)); }
    const ppl = [...r.ppl.entries()].sort((a, b) => b[1] - a[1]);
    const grp = new Map(); for (const it of r.items) { const k = (it.ds || "Sin descripción").trim(); let g = grp.get(k); if (!g) grp.set(k, (g = { ds: k, n: 0, first: it })); g.n++; }
    const gl = [...grp.values()].sort((a, b) => b.n - a.n).slice(0, 40);
    show("room", `<div class="mpx-ch"><div><b>${esc(r.name)}</b><small>${esc(where(r))} · ${nf(r.n)} artículos · ${nf(r.ppl.size)} resguardante${r.ppl.size === 1 ? "" : "s"}</small></div><button type="button" data-a="close" aria-label="Cerrar">✕</button></div>
      <div class="mpx-st"><span class="ok">${nf(r.si)} presentes</span>${r.no ? `<span class="no">${nf(r.no)} no están</span>` : ""}<span>${nf(r.n - r.si - r.no)} sin revisar</span>${r.baja ? `<span>${nf(r.baja)} en bajas</span>` : ""}</div>
      <div class="mpx-bd"><h4>Resguardantes en este lugar</h4>${ppl.slice(0, 30).map(([p, c]) => `<button type="button" class="it" data-per="${esc(p)}"><em style="background:hsl(${hue(p)} 80% 62%)"></em><span>${esc((M.d.pl && M.d.pl[p]) || p)}</span><small>${nf(c)}</small></button>`).join("")}${ppl.length > 30 ? `<h4>y ${ppl.length - 30} más…</h4>` : ""}
        <h4>Artículos${grp.size > gl.length ? " (los " + gl.length + " más numerosos)" : ""}</h4>${gl.map((g) => `<button type="button" class="it" data-it="${esc(g.first.k)}"><span>${esc(g.ds)}</span><small>${g.n > 1 ? "× " + nf(g.n) : "Mb. " + esc(g.first.mb || "")}</small></button>`).join("")}
        <label class="fld"><span>¿En qué edificio está este lugar?</span><select data-roomfp="${esc(r.key)}">${fpOptions(r.fp ? r.fp.id : "")}</select></label></div>
      <div class="mpx-act"><button type="button" data-a="area">Abrir el área</button></div>`);
    card.dataset.key = r.key;
  }
  function closeCard() { st.sel = null; st.selB = null; st.cardKind = ""; card.hidden = true; need(); }

  function openFp(id, editing) {
    const b = M.fpMap.get(id); if (!b) return; st.selB = id; st.sel = null; need();
    const f = b.f, zs = [...b.zonas].map((z) => M.zonas.get(z)).filter(Boolean), fotos = plan.fotos[id] || [];
    if (!editing) {
      show("fp", `<div class="mpx-ch"><div><b>${esc(fpName(id))}</b><small>${b.rooms.length ? `${nf(b.n)} artículos en ${nf(b.rooms.length)} lugar${b.rooms.length === 1 ? "" : "es"}` : "Todavía no dices qué hay aquí"}</small></div><button type="button" data-a="close" aria-label="Cerrar">✕</button></div>
        <div class="mpx-bd"><h4>Fotos</h4><div class="mpx-ph">${opts.fotoPut ? `<button type="button" data-a="foto">+ Agregar foto</button>` : ""}${fotos.slice().reverse().map((p) => `<button type="button" class="th" data-ph="${esc(p.id)}"><img alt="Foto de ${esc(fpName(id))}" data-src="${esc(p.id)}"></button>`).join("")}</div>
          ${b.rooms.length ? `<h4>Lugares en este edificio</h4>${b.rooms.map((r) => `<button type="button" class="it" data-room="${esc(r.key)}"><em style="background:${rgb(colorOf(r))}"></em><span>${esc(r.name)}</span><small>${nf(r.n)}</small></button>`).join("")}` : `<p>Toca «Decir qué hay aquí» y marca los grupos de áreas que están en este edificio (por ejemplo «Edificio B» o «Talleres y laboratorios»). Después puedes mover un salón suelto desde su ficha.</p>`}</div>
        <div class="mpx-act"><button type="button" data-a="fpedit">${b.rooms.length ? "Cambiar qué hay aquí" : "Decir qué hay aquí"}</button></div>`);
      card.dataset.fp = id; loadThumbs(id);
    } else {
      const all = [...M.zonas.values()].sort((a, c) => zonaOrden(a.z) - zonaOrden(c.z)), mine = new Set(plan.asg[id] || []);
      show("fpedit", `<div class="mpx-ch"><div><b>¿Qué hay en este edificio?</b><small>${esc((fpById.get(id) || {}).n || "")}</small></div><button type="button" data-a="close" aria-label="Cerrar">✕</button></div>
        <div class="mpx-bd"><label class="fld"><span>Nombre del edificio</span><input type="text" maxlength="40" data-fpname value="${esc(plan.names[id] || "")}" placeholder="${esc(f.n)}"></label>
          <h4>Marca lo que está aquí</h4>${all.map((z) => { const other = M.zFp[z.z] && M.zFp[z.z] !== id ? M.zFp[z.z] : ""; return `<label class="it"><input type="checkbox" data-z="${esc(z.z)}"${mine.has(z.z) ? " checked" : ""}><span>${esc(z.name)}${other ? `<br><small>ahora en ${esc(fpName(other))}</small>` : ""}</span><small>${nf(z.n)}</small></label>`; }).join("")}</div>
        <div class="mpx-act"><button type="button" class="sec" data-a="fpcancel">Cancelar</button><button type="button" data-a="fpsave">Guardar</button></div>`);
      card.dataset.fp = id;
    }
    const m = ctr(f.r); lookAt(m[0], m[1], 0, Math.max(cam.scale, 2.2));
  }
  function saveFp(id) {
    const name = (card.querySelector("[data-fpname]") || {}).value || "", zs = [...card.querySelectorAll("[data-z]")].filter((x) => x.checked).map((x) => x.dataset.z);
    for (const k of Object.keys(plan.asg)) plan.asg[k] = (plan.asg[k] || []).filter((z) => !zs.includes(z));
    plan.asg[id] = zs; for (const k of Object.keys(plan.asg)) if (!plan.asg[k].length) delete plan.asg[k];
    const nm = name.trim().slice(0, 40); if (nm) plan.names[id] = nm; else delete plan.names[id];
    savePlan(); rebuild(); openFp(id); updHint();
  }
  function openStage(b) {
    st.sel = null; st.selB = null; need();
    show("st", `<div class="mpx-ch"><div><b>${esc(b.name)}</b><small>Por ubicar · ${nf(b.n)} artículos en ${nf(b.rooms.length)} lugar${b.rooms.length === 1 ? "" : "es"}</small></div><button type="button" data-a="close" aria-label="Cerrar">✕</button></div>
      <div class="mpx-bd"><label class="fld"><span>Llevar todo este grupo a</span><select data-stagez="${esc(b.z)}">${fpOptions("")}</select></label><h4>Lugares</h4>${b.rooms.map((r) => `<button type="button" class="it" data-room="${esc(r.key)}"><em style="background:${rgb(colorOf(r))}"></em><span>${esc(r.name)}</span><small>${nf(r.n)}</small></button>`).join("")}</div>`);
  }
  function personCard(pk) {
    const q = M.people.get(pk); if (!q) return;
    st.hlPer = pk; st.hl = new Set(q.rooms.map(([r]) => r.key)); st.sel = null; st.selB = null;
    const rs = q.rooms.slice().sort((a, b) => b[1] - a[1]);
    show("per", `<div class="mpx-ch"><div><b>${esc((M.d.pl && M.d.pl[pk]) || pk)}</b><small>${nf(q.n)} artículos en ${rs.length} lugar${rs.length === 1 ? "" : "es"} (marcados en amarillo)</small></div><button type="button" data-a="close" aria-label="Cerrar">✕</button></div>
      <div class="mpx-bd"><h4>Dónde está lo que resguarda</h4>${rs.map(([r, c]) => `<button type="button" class="it" data-room="${esc(r.key)}"><em style="background:${rgb(colorOf(r))}"></em><span>${esc(r.name)}<br><small>${esc(where(r))}</small></span><small>${nf(c)}</small></button>`).join("")}</div>
      <div class="mpx-act"><button type="button" data-a="per" class="sec">Ver resguardante</button></div>`);
    card.dataset.per = pk;
    if (rs.length > 3) fitView(true, allBox()); else if (rs.length && rs[0][0].box) { const m = ctr(rs[0][0].box); lookAt(m[0], m[1], rs[0][0].box.z1, Math.max(1.1, Math.min(cam.scale, 1.6))); }
    need();
  }
  function itemCard(tok) {
    const it = M.byTok.get(tok); if (!it) return; const r = M.rooms.get(it.a == null ? "" : it.a); if (!r) return;
    st.hl = new Set([r.key]); st.hlPer = it.p; openRoom(r);
    card.querySelector(".mpx-ch small").textContent = `Marbete ${it.mb || ""} · ${it.ds || ""} · con ${(M.d.pl && M.d.pl[it.p]) || it.p} · ${where(r)}`;
  }

  /* ---------- fotos de edificios ---------- */
  async function loadThumbs(id) {
    if (!opts.fotoGet) return;
    for (const img of card.querySelectorAll("img[data-src]")) {
      const fid = img.dataset.src, k = id + "/" + fid;
      try { if (!thumbs.has(k)) thumbs.set(k, opts.fotoGet(id, fid)); img.src = await thumbs.get(k); } catch (e) { thumbs.delete(k); img.alt = "No se pudo cargar"; }
    }
  }
  function shrink(file) {
    return new Promise((ok, bad) => {
      const u = URL.createObjectURL(file), im = new Image();
      im.onload = () => { const k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); let q = 0.8, d = c.toDataURL("image/jpeg", q); while (d.length > 2_000_000 && q > 0.4) { q -= 0.1; d = c.toDataURL("image/jpeg", q); } ok(d); };
      im.onerror = () => { URL.revokeObjectURL(u); bad(new Error("img")); }; im.src = u;
    });
  }
  fileIn.addEventListener("change", async () => {
    const f = fileIn.files && fileIn.files[0], id = card.dataset.fp; fileIn.value = ""; if (!f || !id || !opts.fotoPut) return;
    const btn = card.querySelector('[data-a="foto"]'); if (btn) { btn.disabled = true; btn.textContent = "Subiendo…"; }
    try {
      const d = await shrink(f), fid = await opts.fotoPut(id, d);
      (plan.fotos[id] = plan.fotos[id] || []).push({ id: fid, at: Date.now() }); if (plan.fotos[id].length > 60) plan.fotos[id] = plan.fotos[id].slice(-60);
      thumbs.set(id + "/" + fid, Promise.resolve(d)); savePlan(); if (st.cardKind === "fp" && card.dataset.fp === id) openFp(id);
    } catch (e) { if (btn) { btn.disabled = false; btn.textContent = "No se pudo. Reintentar"; } }
  });

  /* ---------- GPS ---------- */
  const geoOk = () => typeof navigator !== "undefined" && navigator.geolocation;
  function gpsCard(msg) {
    const n = plan.geo.pts.length;
    const steps = `<ol><li>Párate en un lugar que reconozcas en el plano: la puerta de entrada, la esquina de un edificio, el centro de la cancha.</li><li>Toca ese mismo lugar en el mapa (aparece una cruz).</li><li>Toca «Estoy aquí» y espera unos segundos quieto.</li><li>Repite en otro punto lejano (por ejemplo al fondo, junto al campo). Con 2 o 3 puntos queda bien.</li></ol>`;
    show("gps", `<div class="mpx-ch"><div><b>${fit ? "Tu ubicación en el plantel" : "Ubicarte en el plano"}</b><small>${n ? `${n} punto${n === 1 ? "" : "s"} de referencia guardado${n === 1 ? "" : "s"}${n === 1 ? " · agrega otro lejano para más precisión" : ""}` : "Primero hay que enseñarle al mapa dónde está la escuela"}</small></div><button type="button" data-a="close" aria-label="Cerrar">✕</button></div>
      <div class="mpx-bd">${msg ? `<p><b>${esc(msg)}</b></p>` : ""}${st.cal ? `<p>${st.cal.pt ? "Si la cruz está donde estás parado, toca «Estoy aquí». Si no, toca otra vez en el mapa." : "Toca en el mapa el lugar exacto donde estás parado."}</p>` : fit ? `<p>El punto azul eres tú. Afuera el celular se equivoca unos 5 a 15 metros; dentro de los edificios puede ser más.</p>${plan.geo.pts.length < 2 ? steps : ""}` : steps}</div>
      <div class="mpx-act">${st.cal ? `<button type="button" class="blue" data-a="calhere"${st.cal.pt ? "" : " disabled"}>${st.cal.pt ? "Estoy aquí" : "Toca tu lugar en el mapa"}</button><button type="button" class="sec" data-a="calend">Listo</button>` : `<button type="button" class="blue" data-a="calstart">${n ? "Agregar punto de referencia" : "Empezar"}</button>${n ? `<button type="button" class="sec" data-a="calclear">Borrar puntos</button>` : ""}`}</div>`);
    need();
  }
  function sample(ms) {
    return new Promise((ok, bad) => {
      const got = []; let id = null, done = false;
      const end = () => { if (done) return; done = true; if (id != null) navigator.geolocation.clearWatch(id); clearTimeout(tm);
        if (!got.length) return bad(new Error("sin señal"));
        got.sort((a, b) => a.acc - b.acc); const best = got.slice(0, Math.max(1, Math.ceil(got.length / 2)));
        let w = 0, la = 0, lo = 0; for (const g of best) { const k = 1 / Math.max(1, g.acc * g.acc); w += k; la += g.lat * k; lo += g.lon * k; }
        ok({ lat: la / w, lon: lo / w, acc: best[0].acc }); };
      const tm = setTimeout(end, ms), t0 = Date.now();
      const chk = setInterval(() => { if (done) return clearInterval(chk); if (Date.now() - t0 >= 3500 && got.some((g) => g.acc <= 12)) { clearInterval(chk); end(); } }, 500);
      id = navigator.geolocation.watchPosition((p) => { got.push({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy || 50 }); if (got.filter((g) => g.acc <= 10).length >= 3) end(); },
        (e) => { if (!got.length) { done = true; clearTimeout(tm); if (id != null) navigator.geolocation.clearWatch(id); bad(e); } }, { enableHighAccuracy: true, maximumAge: 0, timeout: ms });
    });
  }
  const geoErr = (e) => (e && e.code === 1 ? "El celular no dio permiso de ubicación. Actívalo para este sitio en los ajustes del navegador." : "No llegó la señal de ubicación. Sal a un lugar abierto y vuelve a intentar.");
  function startTrack() {
    if (!geoOk() || st.watch != null || !fit) return;
    st.watch = navigator.geolocation.watchPosition((p) => {
      const w = geoTo(fit, p.coords.latitude, p.coords.longitude); st.me = { x: w[0], y: w[1], acc: p.coords.accuracy || 30 }; nearest(); need();
    }, (e) => { stopTrack(); gpsCard(geoErr(e)); }, { enableHighAccuracy: true, maximumAge: 3000, timeout: 30000 });
    $q('[data-a="gps"]').setAttribute("aria-pressed", "true");
  }
  function stopTrack() { if (st.watch != null && geoOk()) navigator.geolocation.clearWatch(st.watch); st.watch = null; st.me = null; chip.hidden = true; $q('[data-a="gps"]').setAttribute("aria-pressed", "false"); need(); }
  function nearest() {
    if (!st.me) return; let best = null;
    for (const f of CAMPUS.edificios) { const dx = Math.max(f.r.x0 - st.me.x, 0, st.me.x - f.r.x1), dy = Math.max(f.r.y0 - st.me.y, 0, st.me.y - f.r.y1), d = Math.hypot(dx, dy) / UPM; if (!best || d < best.d) best = { f, d }; }
    if (!best || best.d > 40) { chip.textContent = "Estás fuera del plantel"; chip.dataset.fp = ""; }
    else { chip.textContent = (best.d < 3 ? "Estás en " : "Cerca de ") + fpName(best.f.id); chip.dataset.fp = best.f.id; }
    chip.hidden = false;
  }

  /* ---------- búsqueda ---------- */
  function search(q) {
    q = norm(q); res.innerHTML = ""; clr.hidden = !q; if (q.length < 2) { res.hidden = true; return; }
    const out = [];
    for (const f of CAMPUS.edificios) if (norm(fpName(f.id)).includes(q)) out.push({ k: "fp", id: f.id, t: fpName(f.id), s: "Edificio del plantel", i: "⌂", w: 0 });
    for (const r of M.rooms.values()) if (norm(r.name).includes(q) || norm(r.key).includes(q)) out.push({ k: "room", id: r.key, t: r.name, s: where(r) + " · " + nf(r.n) + " artículos", i: "▦", w: 1 });
    for (const [pk, p] of M.people) { const nm = (M.d.pl && M.d.pl[pk]) || pk; if (norm(nm).includes(q)) out.push({ k: "per", id: pk, t: nm, s: nf(p.n) + " artículos en " + p.rooms.length + " lugar(es)", i: "●", w: 2 }); }
    if (/\d/.test(q) || q.length > 3) { let n = 0; for (const it of M.d.items) { if (n >= 8) break; if (String(it.mb || "").toUpperCase() === q || norm(it.mb).startsWith(q) || norm(it.ds).includes(q)) { const r = M.rooms.get(it.a == null ? "" : it.a); out.push({ k: "item", id: it.k, t: it.ds || "Artículo", s: "Marbete " + (it.mb || "") + (r ? " · " + r.name : ""), i: "#", w: 3 }); n++; } } }
    out.sort((a, b) => a.w - b.w);
    res.innerHTML = out.slice(0, 14).map((o, i) => `<button type="button" data-i="${i}"><i>${o.i}</i><span><b>${esc(o.t)}</b><small>${esc(o.s)}</small></span></button>`).join("") || `<button type="button" disabled><span><b>Nada con «${esc(q.toLowerCase())}»</b><small>Prueba con otra palabra o el número de marbete</small></span></button>`;
    res._o = out.slice(0, 14); res.hidden = false;
  }
  function choose(o) {
    res.hidden = true; inp.blur(); st.hl = new Set(); st.hlPer = null;
    if (o.k === "fp") openFp(o.id);
    else if (o.k === "room") { st.hl = new Set([o.id]); const r = M.rooms.get(o.id); if (r) openRoom(r); }
    else if (o.k === "per") personCard(o.id); else itemCard(o.id);
  }

  /* ---------- gestos ---------- */
  const ptr = new Map(); let drag = null, tap = null, pinch = null;
  function pos(e) { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  cv.addEventListener("pointerdown", (e) => {
    try { cv.setPointerCapture(e.pointerId); } catch (x) {} ptr.set(e.pointerId, pos(e)); cam.anim = null; res.hidden = true;
    if (ptr.size === 1) { const [x, y] = pos(e); tap = { x, y, t: performance.now(), moved: false }; drag = { x, y }; }
    else if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: cam.scale, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2, tx: cam.tx, ty: cam.ty }; drag = null; if (tap) tap.moved = true; }
  });
  cv.addEventListener("pointermove", (e) => {
    const p = pos(e);
    if (!ptr.has(e.pointerId)) { hover(p[0], p[1]); return; }
    ptr.set(e.pointerId, p);
    if (ptr.size === 2 && pinch) {
      const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), k = clamp(pinch.s * (d / pinch.d), 0.15, 12);
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, r = k / pinch.s;
      cam.scale = k; cam.tx = (mx - S.w / 2) - (pinch.mx - S.w / 2 - pinch.tx) * r; cam.ty = (my - S.h / 2) - (pinch.my - S.h / 2 - pinch.ty) * r; need(); return;
    }
    if (!drag) return;
    const dx = p[0] - drag.x, dy = p[1] - drag.y;
    if (tap && Math.hypot(p[0] - tap.x, p[1] - tap.y) > 6) tap.moved = true;
    if (!tap || tap.moved) { cam.yaw -= dx * 0.0085; cam.pitch = clamp(cam.pitch + dy * 0.0055, 0.38, 1.35); drag.x = p[0]; drag.y = p[1]; need(); }
  });
  const up = (e) => {
    const was = ptr.has(e.pointerId); ptr.delete(e.pointerId); if (!was) return;
    if (ptr.size < 2) pinch = null;
    if (ptr.size === 0) {
      if (tap && !tap.moved && performance.now() - tap.t < 500) onTap(tap.x, tap.y);
      drag = null; tap = null;
    }
  };
  function onTap(x, y) {
    if (st.cal) { st.cal.pt = unproj(x, y); gpsCard(); return; }
    const h = hit(x, y); st.hl = new Set(); st.hlPer = null;
    if (h && h.kind === "room") openRoom(h.r);
    else if (h && h.kind === "fp") openFp(h.b.id);
    else if (h && h.kind === "st") openStage(h.b);
    else if (!card.hidden && st.cardKind !== "gps") closeCard(); else need();
  }
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  cv.addEventListener("wheel", (e) => { e.preventDefault(); const p = pos(e), k = clamp(cam.scale * Math.exp(-e.deltaY * 0.0015), 0.15, 12), r = k / cam.scale; cam.tx = (p[0] - S.w / 2) - (p[0] - S.w / 2 - cam.tx) * r; cam.ty = (p[1] - S.h / 2) - (p[1] - S.h / 2 - cam.ty) * r; cam.scale = k; need(); }, { passive: false });
  cv.addEventListener("keydown", (e) => {
    const k = e.key; let used = true;
    if (k === "ArrowLeft") cam.yaw += 0.12; else if (k === "ArrowRight") cam.yaw -= 0.12; else if (k === "ArrowUp") cam.pitch = clamp(cam.pitch - 0.08, 0.38, 1.35); else if (k === "ArrowDown") cam.pitch = clamp(cam.pitch + 0.08, 0.38, 1.35);
    else if (k === "+" || k === "=") zoom(1.25); else if (k === "-") zoom(0.8); else if (k === "Escape") closeCard(); else used = false;
    if (used) { e.preventDefault(); need(); }
  });
  function zoom(f) { const k = clamp(cam.scale * f, 0.15, 12), r = k / cam.scale; cam.tx *= r; cam.ty *= r; cam.scale = k; need(); }
  function hover(x, y) {
    const h = hit(x, y), key = h ? (h.kind === "room" ? h.r : h.kind === "fp" ? h.b : h.b) : null;
    if (key === st.hover) return; st.hover = key; cv.style.cursor = h ? "pointer" : "grab";
    if (!h) { tip.hidden = true; return; }
    tip.textContent = h.kind === "room" ? `${h.r.name} · ${nf(h.r.n)}` : h.kind === "fp" ? `${fpName(h.b.id)}${h.b.n ? " · " + nf(h.b.n) : ""}` : `Por ubicar: ${h.b.name}`;
    tip.style.left = x + "px"; tip.style.top = y + "px"; tip.hidden = false;
  }

  /* ---------- controles ---------- */
  root.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b || !root.contains(b) || b.disabled) return;
    const a = b.dataset.a, m = b.dataset.m;
    if (m) { st.mode = m; root.querySelectorAll("[data-m]").forEach((x) => x.setAttribute("aria-pressed", x.dataset.m === m ? "true" : "false")); legend(); need(); return; }
    if (b.dataset.i != null && res._o) { choose(res._o[+b.dataset.i]); return; }
    if (b.dataset.per) { personCard(b.dataset.per); return; }
    if (b.dataset.it) { if (opts.onOpen) opts.onOpen("item", b.dataset.it); return; }
    if (b.dataset.room) { const r = M.rooms.get(b.dataset.room); if (r) { st.hl = new Set([r.key]); openRoom(r); } return; }
    if (b.dataset.ph) { const k = card.dataset.fp + "/" + b.dataset.ph; try { viewer.querySelector("img").src = await (thumbs.get(k) || opts.fotoGet(card.dataset.fp, b.dataset.ph)); viewer.hidden = false; } catch (x) {} return; }
    if (a === "close") { st.hl = new Set(); st.hlPer = null; if (st.cal) st.cal = null; closeCard(); }
    else if (a === "area") { if (opts.onOpen && card.dataset.key != null) opts.onOpen("area", card.dataset.key); }
    else if (a === "per") { if (opts.onOpen && card.dataset.per) opts.onOpen("per", card.dataset.per); }
    else if (a === "fpedit") openFp(card.dataset.fp, true);
    else if (a === "fpcancel") openFp(card.dataset.fp);
    else if (a === "fpsave") saveFp(card.dataset.fp);
    else if (a === "foto") fileIn.click();
    else if (a === "vclose") viewer.hidden = true;
    else if (a === "zi") zoom(1.3); else if (a === "zo") zoom(0.77);
    else if (a === "fit") { st.hl = new Set(); st.hlPer = null; fitView(true, lotBox); }
    else if (a === "spin") { st.spin = !st.spin; b.setAttribute("aria-pressed", st.spin ? "true" : "false"); need(); }
    else if (a === "gps") { if (!geoOk()) { gpsCard("Este navegador no puede dar la ubicación."); return; } if (st.watch != null) { stopTrack(); closeCard(); return; } if (fit) { startTrack(); gpsCard(); } else gpsCard(); }
    else if (a === "calstart") { st.cal = { pt: null }; gpsCard(); }
    else if (a === "calend") { st.cal = null; if (fit) startTrack(); gpsCard(); }
    else if (a === "calclear") { plan.geo.pts = []; savePlan(); stopTrack(); gpsCard("Puntos borrados. Empieza de nuevo."); }
    else if (a === "calhere") {
      if (!st.cal || !st.cal.pt) return; b.disabled = true; b.textContent = "Leyendo el GPS…";
      try { const g = await sample(12000); plan.geo.pts.push({ lat: +g.lat.toFixed(7), lon: +g.lon.toFixed(7), x: Math.round(st.cal.pt[0] * 10) / 10, y: Math.round(st.cal.pt[1] * 10) / 10, acc: Math.round(g.acc), at: Date.now() }); if (plan.geo.pts.length > 8) plan.geo.pts = plan.geo.pts.slice(-8); savePlan(); st.cal = { pt: null }; startTrack(); gpsCard(`Punto guardado (precisión ±${Math.round(g.acc)} m).` + (plan.geo.pts.length === 1 ? " Ve a otro punto lejano y agrégalo." : "")); }
      catch (x) { gpsCard(geoErr(x)); }
    }
    else if (a === "here") { if (chip.dataset.fp) openFp(chip.dataset.fp); }
    else if (a === "hint") { hint.hidden = true; st.hintOff = true; }
    else if (a === "clr") { inp.value = ""; search(""); st.hl = new Set(); st.hlPer = null; need(); inp.focus(); }
  });
  root.addEventListener("change", (e) => {
    const t = e.target;
    if (t.dataset.roomfp != null) { const k = t.dataset.roomfp; if (t.value) plan.room[k] = t.value; else { delete plan.room[k]; } savePlan(); rebuild(); const r = M.rooms.get(k); if (r) openRoom(r); updHint(); }
    else if (t.dataset.stagez) { if (!t.value) return; const z = t.dataset.stagez; for (const k of Object.keys(plan.asg)) plan.asg[k] = plan.asg[k].filter((x) => x !== z); (plan.asg[t.value] = plan.asg[t.value] || []).push(z); savePlan(); rebuild(); openFp(t.value); updHint(); }
  });
  let qt = 0; inp.addEventListener("input", () => { clearTimeout(qt); qt = setTimeout(() => search(inp.value), 120); });
  inp.addEventListener("keydown", (e) => { if (e.key === "Enter" && res._o && res._o[0]) { e.preventDefault(); choose(res._o[0]); } });

  function updHint() {
    if (st.hintOff || !M) { hint.hidden = true; return; }
    const placed = M.fps.reduce((s, b) => s + b.rooms.length, 0);
    if (placed) { hint.hidden = true; return; }
    hint.querySelector("span").textContent = "Este es el plantel real. Toca un edificio y elige qué hay en él; lo que falta ubicar espera abajo, en amarillo.";
    hint.hidden = false;
  }

  /* ---------- tamaño y datos ---------- */
  function size() {
    const r = el.getBoundingClientRect(), w = Math.max(200, Math.round(r.width)), h = Math.max(200, Math.round(r.height)), dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w === S.w && h === S.h && dpr === S.dpr) return; const first = !S.w; S.w = w; S.h = h; S.dpr = dpr; cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    if (first && M) fitView(false); need();
  }
  const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(size) : null; if (ro) ro.observe(el); window.addEventListener("resize", size);
  function rebuild() {
    const sel = st.sel && st.sel.key; M = build(D0);
    st.sel = sel != null ? M.rooms.get(sel) || null : null; st.hl = new Set([...st.hl].filter((k) => M.rooms.has(k))); need();
  }
  function setData(d) { D0 = d; const first = !M; rebuild(); legend(); if (first) { size(); fitView(false); } else if (!st.sel && st.cardKind === "room") closeCard(); updHint(); }
  size(); setData(data); fitView(false); updHint();
  if (data.items.length === 0) { const e2 = document.createElement("div"); e2.style.cssText = "position:absolute;left:0;right:0;bottom:90px;text-align:center;color:rgba(214,240,230,.8);font-size:14px;padding:0 24px;pointer-events:none"; e2.textContent = "Todavía no hay artículos para colocar en el mapa."; root.appendChild(e2); }
  return {
    setData,
    setPlan(p) { if (st.cardKind === "fpedit") return; plan = normPlan(p); fit = geoFit(plan.geo.pts); rebuild(); updHint(); if (st.cardKind === "fp" && card.dataset.fp) openFp(card.dataset.fp); },
    focus(kind, key) { if (kind === "room") { const r = M.rooms.get(key); if (r) { st.hl = new Set([key]); openRoom(r); } } else if (kind === "per") personCard(key); else if (kind === "item") itemCard(key); else if (kind === "fp") openFp(key); },
    stats() { return { rooms: M.rooms.size, placed: M.fps.map((b) => ({ id: b.id, name: fpName(b.id), rooms: b.rooms.length, n: b.n })), stage: M.stage.map((b) => ({ z: b.z, rooms: b.rooms.length, n: b.n })), geo: fit ? { n: fit.n, scale: fit.scale } : null }; },
    destroy() { dead = true; if (raf) cancelAnimationFrame(raf); stopTrack(); if (ro) ro.disconnect(); window.removeEventListener("resize", size); el.innerHTML = ""; },
  };
}
window.Mapa = { mount, zonaDe, zonaNombre, geoFit, geoTo, CAMPUS };
})();
