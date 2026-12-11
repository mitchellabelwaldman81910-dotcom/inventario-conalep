/* Mapa 3D · CONALEP Chetumal como maqueta real (app del celular y portal).
   Sirve para que cualquiera —sobre todo quien llega nuevo, como los chavos de servicio social— encuentre cada área:
   directorio de lugares, «cómo llegar» con ruta dibujada e indicaciones, planta baja/alta, referencias y fotos,
   puntos útiles (baños, salidas…), brújula, ubicación por GPS, ruta de revisión y compartir un lugar.
   Motor propio en canvas 2D (proyección isométrica con giro libre), sin librerías.
   Mapa.mount(el, datos, opciones) → { setData, setPlan, focus(kind,key), stats, destroy }
   datos = { items:[{k, mb, ds, p, a, s, baja}], pl:{personaKey:nombre}, al:{areaKey:nombre} }
     s = 0 sin revisar · si el índice está en opciones.no → «no está» · cualquier otro → presente
   plan  = { asg:{edificio:[zona]}, room:{areaKey:edificio}, names:{edificio:nombre}, geo:{pts:[…]}, fotos:{id:[{id,at}]},
             info:{areaKey:{p:0|1, ref:""}}, poi:[{id,t,n,nota,x,y}] }
   opciones = { no:[2], plan, onPlan(plan), motion, nf(n), onOpen(kind,key), fotoGet(bid,id)→Promise<url>,
                fotoPut(bid,dataUrl)→Promise<id>, link(kind,key)→url, start:{kind,key} } */
(() => {
"use strict";
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const norm = (s) => String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
const nds = (it) => (it._nd != null ? it._nd : (it._nd = norm(it.ds))), nmb = (it) => (it._nm != null ? it._nm : (it._nm = norm(it.mb)));
const hex = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const rgb = (c, k) => { k = k == null ? 1 : k; return `rgb(${clamp(Math.round(c[0] * k), 0, 255)},${clamp(Math.round(c[1] * k), 0, 255)},${clamp(Math.round(c[2] * k), 0, 255)})`; };
const hue = (s) => { let h = 7; s = String(s); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h % 360; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
const rid = (key) => { let h = 2166136261; key = String(key); for (let i = 0; i < key.length; i++) { h ^= key.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return "r" + h.toString(36); };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

/* ---------- el plantel (calcado de la vista satelital; 1 m ≈ 4 unidades, norte arriba) ---------- */
const PXU = 0.68, OX = 100, OY = 430, UPM = 4;
const W = (x, y) => [(x - OX) * PXU, (y - OY) * PXU];
const R = (x0, y0, x1, y1) => { const a = W(x0, y0), b = W(x1, y1); return { x0: a[0], y0: a[1], x1: b[0], y1: b[1] }; };
const CAMPUS = {
  lote: [[100, 478], [110, 440], [818, 428], [818, 600], [765, 820], [722, 1000], [724, 1578], [600, 1600], [160, 1622], [105, 1200]].map((p) => W(p[0], p[1])),
  suelo: [
    { r: R(110, 442, 380, 560), c: "#2c3436", t: "Estacionamiento" },
    { r: R(560, 440, 815, 572), c: "#2c3436", t: "Estacionamiento de maestros" },
    { r: R(478, 786, 716, 888), c: "#2f5a35", t: "Área verde" },
    { r: R(285, 655, 460, 880), c: "#5d6158", t: "Plaza cívica" },
    { r: R(150, 1380, 712, 1600), c: "#4a4a2e", t: "Patio" },
  ],
  calles: [
    { r: R(0, 300, 920, 420), t: "Avenida", v: false },
    { r: R(770, 620, 812, 1700), t: "Calle Flor de Mayo", v: true },
  ],
  edificios: [
    { id: "e1", n: "Nave de lámina", r: R(165, 570, 405, 650), c: "#9aa3a6", h: 22 },
    { id: "e2", n: "Entrada", r: R(385, 505, 470, 565), c: "#d6d6cc", h: 14 },
    { id: "e3", n: "Laboratorios", r: R(475, 580, 722, 660), c: "#5a3a34", h: 16 },
    { id: "e4", n: "Edificio techo rojo norte", r: R(458, 698, 715, 780), c: "#a8473a", h: 18 },
    { id: "e5", n: "Edificio techo rojo poniente", r: R(180, 905, 435, 998), c: "#a8473a", h: 18 },
    { id: "e6", n: "Edificio oriente 1", r: R(488, 893, 680, 985), c: "#5a3a34", h: 16 },
    { id: "e7", n: "Edificio oriente 2", r: R(490, 1030, 690, 1098), c: "#5a3a34", h: 16 },
    { id: "e8", n: "Edificio oriente 3", r: R(492, 1135, 715, 1222), c: "#5a3a34", h: 16 },
    { id: "e9", n: "Domo (cancha techada)", r: R(222, 1065, 390, 1275), c: "#a9c4cf", h: 30, dome: 1 },
    { id: "e10", n: "Edificio techo rojo sur", r: R(490, 1265, 668, 1365), c: "#a8473a", h: 18 },
    { id: "e11", n: "Edificio blanco", r: R(318, 1298, 440, 1368), c: "#d6d6cc", h: 14 },
    { id: "e12", n: "Módulo pequeño", r: R(343, 1372, 390, 1418), c: "#8c9496", h: 10 },
    { id: "e14", n: "Caseta", r: R(676, 1478, 718, 1522), c: "#b9b2a4", h: 10 },
    { id: "e13", n: "Edificio gris junto a la plaza", r: R(175, 715, 285, 865), c: "#7f8f96", h: 14 },
  ],
  arboles: [[365, 660, 34], [590, 525, 30], [300, 1030, 34], [380, 1020, 30], [560, 1010, 34], [580, 1110, 34], [420, 1225, 34], [650, 1400, 28], [160, 1060, 38], [150, 1500, 28], [660, 1525, 24], [650, 860, 28], [450, 840, 24], [320, 880, 20], [600, 1240, 22], [680, 1230, 20], [140, 900, 28], [500, 800, 22], [130, 640, 26], [700, 690, 20], [250, 1010, 26], [120, 1350, 26]].map((t) => { const p = W(t[0], t[1]); return [p[0], p[1], t[2] * PXU]; }),
  /* andadores por donde se camina (para «cómo llegar»); el nodo 0 es la entrada principal */
  nodos: [
    [380, 448, "la entrada principal"], [440, 565, "el paso entre {e1} y {e3}"], [440, 672, "la orilla norte de la plaza cívica"],
    [372, 770, "el centro de la plaza cívica"], [468, 840, "la esquina sureste de la plaza cívica"], [468, 940, "el pasillo oriente"],
    [468, 1048, "el pasillo oriente"], [468, 1180, "el pasillo oriente"], [468, 1318, "el final del pasillo oriente"],
    [330, 885, "la orilla sur de la plaza cívica"], [300, 1040, "el pasillo entre {e5} y {e9}"], [410, 1040, "el cruce junto a {e9}"],
    [410, 1180, "el costado de {e9}"], [410, 1290, "el frente de {e11}"], [420, 1450, "el patio"],
    [300, 668, "el frente de {e1}"], [230, 885, "el paso entre {e13} y {e5}"], [150, 950, "el andador poniente"], [150, 1040, "el andador poniente"],
    [150, 690, "el andador poniente"], [660, 1500, "la caseta"],
  ].map((n) => { const p = W(n[0], n[1]); return { x: p[0], y: p[1], n: n[2] }; }),
  andadores: [[0, 1], [1, 2], [2, 15], [2, 3], [15, 3], [3, 4], [2, 4], [3, 9], [9, 4], [4, 5], [5, 6], [6, 7], [7, 8], [9, 16], [16, 17], [17, 19], [19, 15], [17, 18], [18, 10], [10, 11], [11, 6], [11, 12], [12, 13], [13, 8], [13, 14], [14, 20]],
};
const ENTRADA = CAMPUS.nodos[0];

/* ---------- distribución oficial de aulas (CONALEP Q. Roo, periodo 1.2526) ----------
   Cada edificio del plano con sus secciones; las medidas son fracciones del edificio (x0, y0, x1, y1), como en el plano.
   fp = edificio de la vista satelital donde va (se puede cambiar desde el mapa). Los números de aula son los del plano. */
const OFICIAL = {
  A: { n: "Edificio A", sub: "Oficinas", fp: "e1", s: [["a1", "Aula 1", "aula", 0, 0, 0.22, 0.5], ["aauto", "Taller de autoaprendizaje", "taller", 0.22, 0, 0.46, 0.5], ["aadm", "Administración y caja", "oficina", 0.5, 0, 1, 0.5], ["aesc", "Servicios escolares", "oficina", 0, 0.5, 0.46, 1], ["aform", "Formación técnica", "oficina", 0.5, 0.5, 1, 0.667], ["adir", "Dirección", "oficina", 0.5, 0.667, 1, 0.834], ["acoord", "Coordinación ejecutiva", "oficina", 0.5, 0.834, 1, 1]] },
  D: { n: "Edificio D", sub: "Aulas", fp: "e4", s: [["d2", "Aula 2", "aula", 0, 0, 0.2, 0.5], ["d3", "Aula 3", "aula", 0.2, 0, 0.4, 0.5], ["d4", "Aula 4", "aula", 0.4, 0, 0.6, 0.5], ["d5", "Aula 5", "aula", 0.6, 0, 0.8, 0.5], ["d6", "Aula 6", "aula", 0.8, 0, 1, 0.5], ["d7", "Aula 7", "aula", 0, 0.5, 0.2, 1], ["d8", "Aula 8", "aula", 0.2, 0.5, 0.4, 1], ["d9", "Aula 9", "aula", 0.4, 0.5, 0.65, 1], ["d10", "Aula 10", "aula", 0.65, 0.5, 0.9, 1]] },
  C: { n: "Edificio C", sub: "Biblioteca y orientación", fp: "e13", s: [["corient", "Orientación educativa", "oficina", 0, 0, 0.28, 1], ["cpap", "Papelería", "oficina", 0.28, 0, 0.48, 1], ["cbib", "Biblioteca", "biblioteca", 0.48, 0, 0.74, 1], ["csala", "Sala audiovisual", "sala", 0.74, 0, 1, 1]] },
  B: { n: "Edificio B", sub: "Aulas y talleres", fp: "e5", s: [["b14", "Aula 14", "aula", 0, 0, 0.25, 0.45], ["b13", "Aula 13", "aula", 0.25, 0, 0.5, 0.45], ["b12", "Aula 12", "aula", 0.5, 0, 0.75, 0.45], ["b11", "Aula 11", "aula", 0.75, 0, 1, 0.45], ["btmr", "TMR (mantenimiento y redes)", "taller", 0, 0.45, 0.2, 1], ["bprom", "Promoción y vinculación", "oficina", 0.2, 0.45, 0.4, 1], ["btal", "Talleres y laboratorios", "oficina", 0.45, 0.45, 0.67, 1], ["b21", "Aula 21", "aula", 0.67, 0.45, 0.87, 1], ["bwc", "Baños de hombres", "wc", 0.87, 0.45, 1, 1]] },
  E: { n: "Edificio E", sub: "Laboratorios", fp: "e6", s: [["equim", "Laboratorio de química", "lab", 0, 0, 0.3, 1], ["eenf", "Laboratorio de enfermería", "lab", 0.3, 0, 0.62, 1], ["ecoord", "Coordinación de enfermería", "oficina", 0.62, 0, 1, 1]] },
  G: { n: "Edificio G", sub: "Aulas", fp: "e7", s: [["g15", "Aula 15", "aula", 0, 0, 0.25, 1], ["g16", "Aula 16", "aula", 0.25, 0, 0.5, 1], ["g17", "Aula 17", "aula", 0.5, 0, 0.75, 1], ["g18", "Aula 18", "aula", 0.75, 0, 1, 1]] },
  H: { n: "Edificio H", sub: "Aulas y hotelito", fp: "e8", s: [["hwc", "Baños de mujeres", "wc", 0, 0, 0.15, 1], ["hhotel", "Taller de hospedaje (hotelito)", "taller", 0.15, 0, 0.43, 1], ["h20", "Aula 20", "aula", 0.43, 0, 0.71, 1], ["h19", "Aula 19", "aula", 0.71, 0, 1, 1]] },
  T: { n: "Transporte ferroviario", sub: "Aulas", fp: "e11", s: [["t23", "Aula 23", "aula", 0, 0, 0.5, 1], ["t22", "Aula 22", "aula", 0.5, 0, 1, 1]] },
  X: { n: "Taller de autotrónica", sub: "", fp: "e10", s: [["xauto", "Taller de autotrónica", "taller", 0, 0, 1, 1]] },
  L: { n: "Laboratorios", sub: "Informática", fp: "e3", s: [["lab1", "Laboratorio de informática 1", "lab", 0, 0, 0.27, 1], ["lab2", "Laboratorio de informática 2", "lab", 0.27, 0, 0.54, 1], ["lab3", "Laboratorio de informática 3", "lab", 0.54, 0, 0.81, 1], ["ljef", "Jefatura de informática", "oficina", 0.81, 0, 1, 1]] },
  M: { n: "Domo deportivo", sub: "Básquetbol", fp: "e9", s: [["mdomo", "Domo deportivo de básquetbol", "domo", 0, 0, 1, 1]] },
};
const SEC_H = { wc: 8, domo: 24 }, SEC_ICO = { aula: "🎓", oficina: "🗂️", taller: "🛠️", lab: "🧪", biblioteca: "📚", sala: "🎬", wc: "🚻", domo: "🏀" };
/* el inventario numera las aulas dentro de cada edificio (D-AULA 1, AULAG4…); aquí se pasan al número del plano */
const AULA_LOCAL = { A: ["a1"], B: ["b11", "b12", "b13", "b14"], D: ["d2", "d3", "d4", "d5", "d6", "d7", "d8", "d9", "d10"], G: ["g15", "g16", "g17", "g18"], H: ["h19", "h20"] };
function secOf(area) {
  const a = norm(area); if (!a) return null;
  if (/\bBAJA\b|LOCALIZAR|PATIO|EXTENSION|TRANSFERENCIA/.test(a)) return null;
  let m = a.match(/EDIFI?CI?O\s*([A-H])\s*-?\s*AULA\s*(\d+)/), L = null, n = null;
  if (m) { L = m[1]; n = +m[2]; } else if ((m = a.match(/^AULA\s*(\d+)\s*EDIFI?CI?O\s*([A-H])\b/))) { L = m[2]; n = +m[1]; } else if ((m = a.match(/^AULA\s*([A-H])\s*(\d+)/))) { L = m[1]; n = +m[2]; }
  if (L) { const t = AULA_LOCAL[L]; return t && t[n - 1] ? t[n - 1] : null; }
  const R2 = [[/^BIBLIOTECA/, "cbib"], [/^SALA AUDIOVISUAL/, "csala"], [/^ORIENTACION EDUCATIVA/, "corient"], [/PAPELERIA/, "cpap"],
    [/^DIRECCION DEL PLANTEL|^SECRETARIA DIRECCION/, "adir"], [/^COORDINACION EJECUTIVA/, "acoord"], [/FORMACION TECNICA/, "aform"], [/SERVICIOS ESCOLARES/, "aesc"], [/AUTOAPRENDIZAJE/, "aauto"],
    [/SERVICIOS ADMINISTRATIVOS: OFICINA$|RECURSOS FINANCIEROS|^RECURSOS HUMANOS(: OFICINA)?$|SUBJEFATURA DE RECURSOS HUMANOS|^AUXILIAR DE RECURSOS HUMANOS$|SUBJEFATURA DE RECURSOS MATERIALES: OFICINA|^CAJA/, "aadm"],
    [/PROMOCION Y VINCULACION/, "bprom"], [/TALLERES Y LABORATORIOS/, "btal"], [/MANTENIMIENTO Y REDES/, "btmr"],
    [/FISICA Y QUIMICA|LABORATORIO DE QUIMICA/, "equim"], [/TECNICAS DE ENFERMERIA|LABORATORIO DE ENFERMERIA/, "eenf"], [/COORDINACION DE ENFERMERIA/, "ecoord"],
    [/^LAB(ORATORIO)?\s*(DE\s*)?INF(O|ORMATICA)?\s*0?1\b/, "lab1"], [/^LAB(ORATORIO)?\s*(DE\s*)?INF(O|ORMATICA)?\s*0?2\b/, "lab2"], [/^LAB(ORATORIO)?\s*(DE\s*)?INF(O|ORMATICA)?\s*0?3\b/, "lab3"],
    [/^JEFATURA DE PROYECTO DE INFORMATICA(: OFICINA.*|: RACK GENERAL)?$|^SUBJEFATURA DE INFORMATICA/, "ljef"],
    [/HOSPITALIDAD|HOSPEDAJE|HOTELITO/, "hhotel"], [/AUTOTRONICA/, "xauto"], [/\bDOMO\b/, "mdomo"]];
  for (const [re, id] of R2) if (re.test(a)) return id;
  return null;
}
const SEC_INDEX = new Map(); for (const [o, B] of Object.entries(OFICIAL)) for (const x of B.s) SEC_INDEX.set(x[0], { o, x });

/* ---------- puntos útiles que el equipo puede agregar ---------- */
const POI = {
  bano: { n: "Baños", e: "🚻" }, agua: { n: "Bebedero", e: "🚰" }, escalera: { n: "Escaleras", e: "🪜" }, salida: { n: "Salida", e: "🚪" },
  reunion: { n: "Punto de reunión", e: "🟢" }, extintor: { n: "Extintor", e: "🧯" }, enfermeria: { n: "Enfermería", e: "⛑️" },
  oficina: { n: "Oficina", e: "🏢" }, rampa: { n: "Rampa", e: "♿" }, reporte: { n: "Reporte de un problema", e: "⚠️" }, otro: { n: "Otro lugar", e: "📍" },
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
/* georreferencia: semejanza (giro + escala + traslado) por mínimos cuadrados ponderados por la precisión de cada punto,
   descarta puntos malos y luego corrige el error local cerca de cada punto de referencia (el plano queda exacto ahí) */
function simFit(P) {
  let W = 0; const gm = [0, 0], wm = [0, 0];
  for (const q of P) { W += q.k; gm[0] += q.g[0] * q.k; gm[1] += q.g[1] * q.k; wm[0] += q.w[0] * q.k; wm[1] += q.w[1] * q.k; }
  gm[0] /= W; gm[1] /= W; wm[0] /= W; wm[1] /= W;
  let nr = 0, ni = 0, den = 0, spread = 0;
  for (const q of P) { const gx = q.g[0] - gm[0], gy = q.g[1] - gm[1], wx = q.w[0] - wm[0], wy = q.w[1] - wm[1]; nr += q.k * (wx * gx + wy * gy); ni += q.k * (wy * gx - wx * gy); den += q.k * (gx * gx + gy * gy); spread = Math.max(spread, Math.hypot(gx, gy)); }
  let a = [UPM, 0];
  if (P.length >= 2 && spread >= 12 && den > 0) { a = [nr / den, ni / den]; const m = Math.hypot(a[0], a[1]); if (m < UPM * 0.6 || m > UPM * 1.6) { const k = Math.hypot(nr, ni) || 1; a = [(UPM * nr) / k, (UPM * ni) / k]; } }
  return { a, b: [wm[0] - (a[0] * gm[0] - a[1] * gm[1]), wm[1] - (a[0] * gm[1] + a[1] * gm[0])] };
}
const simTo = (F, g) => [F.a[0] * g[0] - F.a[1] * g[1] + F.b[0], F.a[0] * g[1] + F.a[1] * g[0] + F.b[1]];
function geoFit(pts) {
  if (!pts || !pts.length) return null;
  const o = { lat: pts[0].lat, lon: pts[0].lon };
  let P = pts.map((p) => ({ g: enu(p.lat, p.lon, o), w: [p.x, p.y], acc: Math.max(1.5, p.acc || 10), k: (p.auto ? 0.5 : 1) / Math.max(4, Math.pow(p.acc || 10, 2)) }));
  let F = simFit(P), bad = 0;
  if (P.length >= 4) { // fuera los puntos que no cuadran con los demás (GPS rebotado al calibrar)
    for (let it = 0; it < 2; it++) { const res = P.map((q) => dist(simTo(F, q.g), q.w) / UPM), srt = res.slice().sort((x, y) => x - y), med = srt[srt.length >> 1], lim = Math.max(7, 3 * med); const keep = P.filter((q, i) => res[i] <= lim); if (keep.length < 3 || keep.length === P.length) break; bad += P.length - keep.length; P = keep; F = simFit(P); }
  }
  const res = P.map((q) => { const t = simTo(F, q.g); return { t, d: [q.w[0] - t[0], q.w[1] - t[1]] }; });
  const err = P.length >= 3 ? Math.sqrt(res.reduce((s2, r) => s2 + r.d[0] * r.d[0] + r.d[1] * r.d[1], 0) / res.length) / UPM : null;
  // corrección local, más fuerte en los puntos medidos con mejor señal (no persigue el ruido del GPS)
  const R = P.length >= 4 ? res.map((r, i) => { const sh = GEO_DEF2 / (GEO_DEF2 + P[i].acc * P[i].acc); return { t: r.t, d: [r.d[0] * sh, r.d[1] * sh] }; }) : [];
  return { o, a: F.a, b: F.b, n: pts.length, used: P.length, bad, R, err, scale: Math.hypot(F.a[0], F.a[1]) / UPM };
}
const GEO_DEF2 = 9; // ~3 m de deformación esperada del trazo
const GEO_S2 = Math.pow(30 * UPM, 2); // la corrección local se desvanece a ~30 m de cada punto
const geoTo = (f, lat, lon) => {
  const w = simTo(f, enu(lat, lon, f.o)); if (!f.R || !f.R.length) return w;
  let sw = 0, cx = 0, cy = 0; for (const r of f.R) { const k = Math.exp(-(Math.pow(w[0] - r.t[0], 2) + Math.pow(w[1] - r.t[1], 2)) / (2 * GEO_S2)); sw += k; cx += k * r.d[0]; cy += k * r.d[1]; }
  const m = Math.max(1, sw); return [w[0] + cx / m, w[1] + cy / m];
};
/* filtro de Kalman sencillo (posición con caminata aleatoria): cada lectura pesa según su precisión;
   un brinco imposible caminando no mueve el punto hasta que se repite 3 veces */
function kfStep(kf, w, acc, t, q) {
  const R = Math.pow(acc * UPM, 2);
  if (!kf || t - kf.t > 60000) return { x: w[0], y: w[1], v: R, t, out: 0 };
  const dt = clamp((t - kf.t) / 1000, 0.1, 30), v = kf.v + Math.pow((q || 3) * UPM, 2) * dt, dd = dist(w, [kf.x, kf.y]) / UPM, sd = Math.sqrt(v) / UPM;
  if (dd > 3 * dt + 2.5 * sd + 1.5 * acc && kf.out < 2) return { x: kf.x, y: kf.y, v, t, out: kf.out + 1, held: true };
  if (kf.out >= 2) return { x: w[0], y: w[1], v: R, t, out: 0 };
  const K = v / (v + R); return { x: kf.x + K * (w[0] - kf.x), y: kf.y + K * (w[1] - kf.y), v: (1 - K) * v, t, out: 0 };
}
/* punto más cercano sobre los andadores (para pegar el punto azul al pasillo cuando estás afuera) */
function onWalk(p) {
  const N = CAMPUS.nodos; let best = null;
  for (const [a, b] of CAMPUS.andadores) { const A = [N[a].x, N[a].y], B = [N[b].x, N[b].y], vx = B[0] - A[0], vy = B[1] - A[1], L = vx * vx + vy * vy || 1, t = clamp(((p[0] - A[0]) * vx + (p[1] - A[1]) * vy) / L, 0, 1), q = [A[0] + vx * t, A[1] + vy * t], d = dist(p, q); if (!best || d < best.d) best = { q, d }; }
  return best;
}
const inBldg = (p, pad) => CAMPUS.edificios.some((f) => p[0] >= f.r.x0 - pad && p[0] <= f.r.x1 + pad && p[1] >= f.r.y0 - pad && p[1] <= f.r.y1 + pad);

/* ---------- el sol sobre el plantel (posición real para Chetumal: 18.5°N, 88.3°O) ---------- */
function solPos(d) {
  const rad = Math.PI / 180, lat = 18.5 * rad, lon = -88.3;
  const jd = d.getTime() / 86400000 + 2440587.5, n = jd - 2451545.0, L = (280.46 + 0.9856474 * n) % 360, g = ((357.528 + 0.9856003 * n) % 360) * rad;
  const lam = (L + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad, eps = (23.439 - 0.0000004 * n) * rad;
  const dec = Math.asin(Math.sin(eps) * Math.sin(lam)), ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam));
  const gmst = (280.46061837 + 360.98564736629 * n) % 360, ha = ((gmst + lon) * rad - ra);
  const el = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(lat) - Math.sin(lat) * Math.cos(ha)); // desde el norte, hacia el este
  return { el, az: (az + 2 * Math.PI) % (2 * Math.PI) };
}
function hull(P) { P = P.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], up = []; for (const p of P) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); } for (const p of P.slice().reverse()) { while (up.length >= 2 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); } return lo.slice(0, -1).concat(up.slice(0, -1)); }

/* ---------- rutas a pie por los andadores ---------- */
const BASE_N = CAMPUS.nodos.slice(), BASE_E = CAMPUS.andadores.map((e) => e.slice());
const ekey = (a, b) => (a < b ? a + "-" + b : b + "-" + a);
function buildGraph() { const N = CAMPUS.nodos, adj = N.map(() => []); for (const [a, b] of CAMPUS.andadores) { const d = dist([N[a].x, N[a].y], [N[b].x, N[b].y]); adj[a].push([b, d]); adj[b].push([a, d]); } return adj; }
let GRAPH = buildGraph();
/* caminos del plano: los originales (menos los que se quitaron) y los que se dibujaron a mano; cada camino nuevo se une al andador más cercano */
function applyPaths(plan) {
  const off = new Set((plan && plan.pathOff) || []), N = CAMPUS.nodos, E = CAMPUS.andadores;
  N.length = 0; for (const n of BASE_N) N.push(n); E.length = 0; for (const [a, b] of BASE_E) if (!off.has(ekey(a, b))) E.push([a, b]);
  const conn = (i, own) => { let bi = -1, bd = Infinity; for (let j = 0; j < N.length; j++) { if (j === i || own.has(j)) continue; const d = dist([N[i].x, N[i].y], [N[j].x, N[j].y]); if (d < bd) { bd = d; bi = j; } } if (bi >= 0 && bd <= 18 * UPM) E.push([i, bi]); };
  for (const P of (plan && plan.paths) || []) { const own = new Set(); let pv = -1; for (const q of P.pts) { const i = N.push({ x: q[0], y: q[1], n: "el camino", u: P.id }) - 1; own.add(i); if (pv >= 0) E.push([pv, i]); pv = i; } const ids = [...own]; if (ids.length >= 2) { conn(ids[0], own); conn(ids[ids.length - 1], own); } }
  GRAPH = buildGraph();
}
function dijkstra(src) {
  const N = CAMPUS.nodos.length, d = new Array(N).fill(Infinity), prev = new Array(N).fill(-1), done = new Array(N).fill(false); d[src] = 0;
  for (let k = 0; k < N; k++) { let u = -1; for (let i = 0; i < N; i++) if (!done[i] && (u < 0 || d[i] < d[u])) u = i; if (u < 0 || d[u] === Infinity) break; done[u] = true; for (const [v, w] of GRAPH[u]) if (d[u] + w < d[v]) { d[v] = d[u] + w; prev[v] = u; } }
  return { d, prev };
}
const nearRect = (r, p) => [clamp(p[0], r.x0, r.x1), clamp(p[1], r.y0, r.y1)];
/* destino: { rect } o { pt }; origen: punto (GPS) o la entrada */
function route(from, to, nm) {
  nm = nm || ((s) => s.replace(/\{(e\d+)\}/g, (m, id) => (CAMPUS.edificios.find((f) => f.id === id) || {}).n || id));
  const N = CAMPUS.nodos;
  let s = 0, startPt = [ENTRADA.x, ENTRADA.y], startName = "la entrada principal";
  if (from) { let best = 0; for (let i = 1; i < N.length; i++) if (GRAPH[i] && GRAPH[i].length && dist(from, [N[i].x, N[i].y]) < dist(from, [N[best].x, N[best].y])) best = i; s = best; startPt = from; startName = "donde estás"; }
  const { d, prev } = dijkstra(s);
  const endOf = (i) => (to.rect ? nearRect(to.rect, [N[i].x, N[i].y]) : to.pt);
  // el último tramo fuera del andador «cuesta» más, para que la ruta llegue por los pasillos y no atraviese edificios
  let t = 0, tc = Infinity; for (let i = 0; i < N.length; i++) { if (d[i] === Infinity) continue; const c = d[i] + 4 * dist([N[i].x, N[i].y], endOf(i)); if (c < tc) { tc = c; t = i; } }
  const ids = []; for (let i = t; i >= 0; i = prev[i]) { ids.unshift(i); if (i === s) break; }
  const pts = [startPt].concat(ids.map((i) => [N[i].x, N[i].y])), end = endOf(t); pts.push(end);
  const clean = [pts[0]], names = [startName]; ids.forEach((i, k) => { if (dist(clean[clean.length - 1], pts[k + 1]) > 2) { clean.push(pts[k + 1]); names.push(nm(N[i].n)); } }); if (dist(clean[clean.length - 1], end) > 1) { clean.push(end); names.push(""); }
  let len = 0; for (let i = 1; i < clean.length; i++) len += dist(clean[i - 1], clean[i]);
  return { pts: clean, names, m: len / UPM, end };
}
/* pasos con el punto de la ruta donde aplica cada uno (para la voz y la navegación) */
function indicaciones(r, destName, target, extra) {
  const P = r.pts, out = [], st = { push: (t) => out.push({ t, at: cur }) }; let cur = 0;
  const first = r.names[1] || destName.toLowerCase();
  st.push(r.names[0] === "donde estás" ? "Desde donde estás, camina hacia " + first + "." : "Entra por la entrada principal (sobre la avenida) y camina hacia " + first + ".");
  let said = first;
  for (let i = 1; i < P.length - 1; i++) {
    const a = [P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]], b = [P[i + 1][0] - P[i][0], P[i + 1][1] - P[i][1]];
    const ang = Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]) * 180 / Math.PI, nm = r.names[i];
    cur = i;
    if (Math.abs(ang) < 30) { const nx = r.names[i + 1]; if (i === P.length - 2 || !nx || nx === said || nx === nm) continue; st.push(`Sigue derecho hacia ${nx}.`); said = nx; continue; }
    st.push(`En ${nm}, ${Math.abs(ang) > 140 ? "da la vuelta" : "gira a la " + (ang > 0 ? "derecha" : "izquierda")}.`); said = nm;
  }
  // de qué lado queda el destino al llegar
  const n = P.length, last = [P[n - 1][0] - P[n - 2][0], P[n - 1][1] - P[n - 2][1]], c = target;
  const tv = [c[0] - P[n - 1][0], c[1] - P[n - 1][1]], cr = last[0] * tv[1] - last[1] * tv[0], dt = last[0] * tv[0] + last[1] * tv[1];
  const lado = Math.hypot(tv[0], tv[1]) < 6 || Math.abs(Math.atan2(cr, dt)) < 0.6 ? "enfrente de ti" : cr > 0 ? "a tu derecha" : "a tu izquierda";
  cur = n - 1; st.push(`${destName} queda ${lado}.`);
  if (extra) for (const x of extra) if (x) st.push(x);
  out.lado = lado; return out;
}

/* ---------- estilos ---------- */
const CSS = `
.mpx{position:absolute;inset:0;overflow:hidden;background:radial-gradient(120% 90% at 50% 0%,#12302c 0%,#0a1a19 55%,#061110 100%);touch-action:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;color:#e8f4ef;font-family:inherit}
.mpx canvas{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;outline:none}
.mpx button,.mpx input,.mpx select,.mpx textarea{font:inherit;color:inherit;-webkit-tap-highlight-color:transparent}
.mpx button{background:none;border:0;cursor:pointer}
.mpx button:disabled{opacity:.45;cursor:default}
.mpx :focus-visible{outline:2px solid #8ff0c8;outline-offset:2px}
.mpx-top{position:absolute;left:10px;right:62px;top:10px;display:flex;flex-direction:column;gap:6px;pointer-events:none;max-width:560px}
.mpx-top>*{pointer-events:auto}
.mpx-find{display:flex;align-items:center;gap:8px;padding:0 6px 0 14px;height:46px;border-radius:14px;background:rgba(8,26,24,.82);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border:1px solid rgba(120,230,190,.22)}
.mpx-find input{flex:1;min-width:0;background:none;border:0;outline:0;font-size:16px;color:#f1fbf7;height:44px}
.mpx-find input::placeholder{color:rgba(200,235,222,.55)}
.mpx-find button{width:40px;height:40px;border-radius:10px;color:rgba(200,235,222,.8);font-size:18px}
.mpx-res{border-radius:14px;background:rgba(8,26,24,.96);border:1px solid rgba(120,230,190,.22);max-height:46vh;overflow:auto;-webkit-overflow-scrolling:touch}
.mpx-res[hidden]{display:none}
.mpx-res button{display:flex;gap:10px;align-items:center;width:100%;text-align:left;min-height:48px;padding:6px 14px;border-bottom:1px solid rgba(120,230,190,.1)}
.mpx-res button:last-child{border-bottom:0}
.mpx-res b{display:block;font-size:14px;line-height:1.25;font-weight:600;overflow-wrap:anywhere}
.mpx-res small{display:block;font-size:12px;color:rgba(200,235,222,.7);line-height:1.3}
.mpx-res i{flex:none;width:30px;height:30px;border-radius:9px;display:grid;place-items:center;font-style:normal;font-size:13px;font-weight:700;background:rgba(120,230,190,.14);color:#8ff0c8}
.mpx-row{display:flex;gap:6px;align-items:center;flex-wrap:wrap}
.mpx-seg{display:flex;gap:3px;padding:3px;border-radius:999px;background:rgba(8,26,24,.82);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border:1px solid rgba(120,230,190,.22)}
.mpx-seg[hidden]{display:none}
.mpx-seg button{min-height:34px;padding:0 12px;border-radius:999px;font-size:13px;color:rgba(214,240,230,.85)}
.mpx-seg button[aria-pressed=true]{background:#1fbf84;color:#04231a;font-weight:700}
.mpx-chip{min-height:34px;padding:0 13px;border-radius:999px;font-size:13px;font-weight:600;background:#2a6fdb;color:#fff;box-shadow:0 4px 18px rgba(42,111,219,.45)}
.mpx-chip[hidden]{display:none}
.mpx-hint{font-size:13px;line-height:1.35;padding:9px 12px;border-radius:12px;background:rgba(241,192,75,.96);color:#2a1d00;display:flex;gap:8px;align-items:flex-start}
.mpx-hint[hidden]{display:none}
.mpx-hint span{flex:1}.mpx-hint button{flex:none;font-weight:700;padding:0 4px;min-height:24px}
.mpx-z{position:absolute;right:10px;top:10px;display:flex;flex-direction:column;gap:6px}
.mpx-z button{width:44px;height:44px;border-radius:50%;font-size:20px;line-height:1;background:rgba(8,26,24,.82);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border:1px solid rgba(120,230,190,.25);display:grid;place-items:center;font-weight:700}
.mpx-z button[aria-pressed=true]{background:#1fbf84;color:#04231a}
.mpx-z button.gps[aria-pressed=true]{background:#2a6fdb;color:#fff}
.mpx-z button svg{width:21px;height:21px}
.mpx-z .dim{font-size:12.5px;letter-spacing:.02em}
.mpx-compass svg{width:26px;height:26px;transition:transform .12s linear}
.mpx-dock{position:absolute;left:10px;bottom:calc(14px + env(safe-area-inset-bottom,0px));display:flex;gap:8px;align-items:flex-end}
.mpx-dock>button{min-height:46px;padding:0 16px;border-radius:999px;font-size:15px;font-weight:700;background:#1fbf84;color:#04231a;box-shadow:0 6px 22px rgba(0,0,0,.4);display:flex;align-items:center;gap:8px}
.mpx-dock>button.sec{background:rgba(8,26,24,.86);color:#e2f7ee;border:1px solid rgba(120,230,190,.3)}
.mpx-dock svg{width:19px;height:19px}
.mpx-leg{display:flex;flex-direction:column;gap:3px;font-size:12px;color:rgba(214,240,230,.85);padding:8px 10px;border-radius:12px;background:rgba(8,26,24,.72);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border:1px solid rgba(120,230,190,.16);pointer-events:none}
.mpx-leg span{display:flex;align-items:center;gap:7px}.mpx-leg u{width:11px;height:11px;border-radius:3px;display:inline-block}
.mpx-card{position:absolute;left:10px;right:10px;bottom:calc(10px + env(safe-area-inset-bottom,0px));max-width:460px;max-height:62%;display:flex;flex-direction:column;border-radius:18px;background:rgba(7,22,21,.96);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);border:1px solid rgba(120,230,190,.3);box-shadow:0 12px 40px rgba(0,0,0,.5);z-index:2}
.mpx-card.tall{max-height:78%}
.mpx-card[hidden]{display:none}
.mpx-ch{display:flex;align-items:flex-start;gap:8px;padding:12px 8px 8px 14px}
.mpx-ch div{flex:1;min-width:0}.mpx-ch b{display:block;font-size:16.5px;line-height:1.25;overflow-wrap:anywhere}.mpx-ch small{display:block;font-size:12.5px;color:rgba(200,235,222,.75);margin-top:2px;line-height:1.35}
.mpx-ch button{width:40px;height:40px;border-radius:50%;font-size:18px;color:rgba(214,240,230,.8);flex:none}
.mpx-ch .back{font-size:20px}
.mpx-st{display:flex;gap:6px;padding:0 14px 8px;flex-wrap:wrap}
.mpx-st span{font-size:12.5px;padding:4px 9px;border-radius:999px;background:rgba(120,230,190,.12)}
.mpx-st .ok{background:rgba(47,207,138,.2);color:#7ff0bd}.mpx-st .no{background:rgba(255,106,106,.2);color:#ff9d9d}.mpx-st .up{background:rgba(42,111,219,.25);color:#b8d3ff}
.mpx-bd{overflow:auto;-webkit-overflow-scrolling:touch;padding:0 8px 8px;border-top:1px solid rgba(120,230,190,.12)}
.mpx-bd h4{margin:12px 6px 4px;font-size:12px;font-weight:600;letter-spacing:.02em;color:rgba(200,235,222,.72)}
.mpx-bd p{margin:8px 6px;font-size:14px;line-height:1.45;color:rgba(222,244,235,.9)}
.mpx-bd .ref{margin:8px 6px;padding:9px 11px;border-radius:12px;background:rgba(241,192,75,.12);border:1px solid rgba(241,192,75,.3);font-size:14px;line-height:1.4;color:#ffe7ad}
.mpx-bd ol{margin:6px 0 6px 4px;padding-left:22px;font-size:14px;line-height:1.5;color:rgba(222,244,235,.92)}
.mpx-bd ol li{margin:3px 0}
.mpx-bd .it{display:flex;align-items:center;gap:10px;width:100%;text-align:left;min-height:44px;padding:5px 8px;border-radius:10px}
.mpx-bd .it:active,.mpx-bd .it:hover{background:rgba(120,230,190,.1)}
.mpx-bd .it em{flex:none;width:12px;height:12px;border-radius:50%;font-style:normal}
.mpx-bd .it .ico{flex:none;width:26px;height:26px;border-radius:8px;display:grid;place-items:center;background:rgba(120,230,190,.12);font-size:15px}
.mpx-bd .it span{flex:1;min-width:0;font-size:14px;line-height:1.3;overflow-wrap:anywhere}
.mpx-bd .it small{flex:none;font-size:12px;color:rgba(200,235,222,.68)}
.mpx-bd .it span small{display:block;font-size:12px;color:rgba(200,235,222,.62)}
.mpx-bd .bh{display:flex;align-items:center;gap:10px;width:100%;text-align:left;min-height:50px;padding:6px 8px;border-radius:12px;margin-top:4px;background:rgba(120,230,190,.06)}
.mpx-bd .bh b{flex:1;font-size:14.5px}.mpx-bd .bh small{font-size:12px;color:rgba(200,235,222,.7)}
.mpx-bd .bar{height:5px;border-radius:3px;background:rgba(255,255,255,.1);overflow:hidden;margin:2px 6px 6px}.mpx-bd .bar i{display:block;height:100%;background:#2fcf8a}
.mpx-bd label.it{cursor:pointer}.mpx-bd label.it input{width:20px;height:20px;accent-color:#1fbf84;flex:none}
.mpx-bd .fld{display:flex;flex-direction:column;gap:4px;margin:8px 6px}
.mpx-bd .fld span{font-size:12px;color:rgba(200,235,222,.72)}
.mpx-bd .fld input,.mpx-bd .fld select,.mpx-bd .fld textarea{min-height:42px;border-radius:10px;border:1px solid rgba(120,230,190,.28);background:rgba(255,255,255,.06);padding:8px 10px;font-size:16px;color:#f1fbf7}
.mpx-bd .fld textarea{min-height:70px;resize:vertical;line-height:1.4}
.mpx-bd .fld select option{color:#0b1a18}
.mpx-bd .seg2{display:flex;gap:6px;margin:8px 6px}.mpx-bd .seg2 button{flex:1;min-height:40px;border-radius:10px;background:rgba(120,230,190,.1);font-size:14px}
.mpx-bd .seg2 button[aria-pressed=true]{background:#1fbf84;color:#04231a;font-weight:700}
.mpx-bd .pois{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:6px}
.mpx-bd .pois button{min-height:56px;border-radius:12px;background:rgba(120,230,190,.08);font-size:12px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:4px}
.mpx-bd .pois button span{font-size:20px}.mpx-bd .pois button[aria-pressed=true]{background:#1fbf84;color:#04231a;font-weight:700}
.mpx-plan{position:relative;margin:8px 6px 4px;border-radius:10px;border:2px solid rgba(236,244,240,.55);background:rgba(255,255,255,.04);overflow:hidden}
.mpx-plan .cell{font-size:11px;position:absolute;box-sizing:border-box;border:1px solid rgba(3,14,12,.75);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1px;padding:2px 3px;text-align:center;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.75);overflow:hidden;border-radius:0}
.mpx-plan .cell b{font-size:inherit;line-height:1.1;font-weight:700;overflow-wrap:anywhere}.mpx-plan .cell small{font-size:10px;opacity:.9}
.mpx-plan .cell:active,.mpx-plan .cell:hover{filter:brightness(1.18)}
.mpx-ph{display:flex;gap:8px;overflow-x:auto;padding:4px 6px 8px;-webkit-overflow-scrolling:touch}
.mpx-ph button{flex:none;width:84px;height:84px;border-radius:12px;overflow:hidden;background:rgba(120,230,190,.1);border:1px dashed rgba(120,230,190,.35);display:grid;place-items:center;font-size:12.5px;color:#bff3dd;text-align:center;line-height:1.2;padding:4px}
.mpx-ph button.th{border:0;padding:0}.mpx-ph img{width:100%;height:100%;object-fit:cover;display:block}
.mpx-act{display:flex;gap:8px;padding:8px 14px 12px;flex-wrap:wrap}
.mpx-act button{flex:1 1 auto;min-height:44px;border-radius:12px;font-size:14px;font-weight:700;background:#1fbf84;color:#04231a;padding:0 12px;display:flex;align-items:center;justify-content:center;gap:6px}
.mpx-act button.sec{background:rgba(120,230,190,.14);color:#d9f6ea;font-weight:600}
.mpx-act button.blue{background:#2a6fdb;color:#fff}
.mpx-act button.bad{background:rgba(255,106,106,.18);color:#ffb3b3;font-weight:600}
.mpx-act svg{width:17px;height:17px}
.mpx-tip{position:absolute;pointer-events:none;padding:4px 9px;border-radius:8px;background:rgba(5,16,15,.92);border:1px solid rgba(120,230,190,.3);font-size:12.5px;white-space:nowrap;transform:translate(-50%,-130%)}
.mpx-tip[hidden]{display:none}
.mpx-view{position:absolute;inset:0;background:rgba(0,0,0,.92);display:grid;place-items:center;z-index:5}
.mpx-view[hidden]{display:none}
.mpx-view img{max-width:100%;max-height:100%;object-fit:contain}
.mpx-view button{position:absolute;top:calc(10px + env(safe-area-inset-top,0px));right:10px;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.14);font-size:20px}
.mpx-toast{position:absolute;left:50%;top:64px;transform:translateX(-50%);padding:9px 14px;border-radius:12px;background:#f4fffa;color:#07231b;font-size:13.5px;font-weight:600;box-shadow:0 8px 26px rgba(0,0,0,.4);z-index:6;max-width:86%;text-align:center}
.mpx-toast[hidden]{display:none}
.mpx-nav{margin:4px 14px 6px;padding:12px 14px;border-radius:14px;background:linear-gradient(135deg,#1d4fa8,#2a6fdb);color:#fff;display:flex;gap:12px;align-items:center}
.mpx-nav i{flex:none;width:44px;height:44px;border-radius:12px;background:rgba(255,255,255,.16);display:grid;place-items:center;font-style:normal;font-size:24px;font-weight:800}
.mpx-nav b{display:block;font-size:16px;line-height:1.3}.mpx-nav small{display:block;font-size:12.5px;opacity:.85;margin-top:2px}
.mpx-ar{position:absolute;inset:0;z-index:4;background:#000;overflow:hidden}
.mpx-ar[hidden]{display:none}
.mpx-ar video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.mpx-ar .stage{position:absolute;left:50%;top:52%;width:220px;height:220px;margin:-110px 0 0 -110px;perspective:520px;pointer-events:none}
.mpx-ar .arr{width:100%;height:100%;transform-style:preserve-3d;transition:transform .18s linear;filter:drop-shadow(0 18px 18px rgba(0,0,0,.45))}
.mpx-ar .arr svg{width:100%;height:100%}
.mpx-ar .hud{position:absolute;left:12px;right:12px;top:calc(12px + env(safe-area-inset-top,0px));padding:12px 14px;border-radius:16px;background:rgba(9,30,70,.78);-webkit-backdrop-filter:blur(12px);backdrop-filter:blur(12px);color:#fff}
.mpx-ar .hud b{display:block;font-size:17px;line-height:1.3}.mpx-ar .hud small{display:block;font-size:13px;opacity:.85;margin-top:3px}
.mpx-ar .dst{position:absolute;left:50%;bottom:calc(96px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);font-size:44px;font-weight:800;color:#fff;text-shadow:0 2px 14px rgba(0,0,0,.6);letter-spacing:-.02em}
.mpx-ar .bar{position:absolute;left:12px;right:12px;bottom:calc(16px + env(safe-area-inset-bottom,0px));display:flex;gap:8px}
.mpx-ar .bar button{flex:1;min-height:52px;border-radius:14px;font-weight:700;font-size:15px;background:rgba(255,255,255,.92);color:#0b2350}
.mpx-ar .bar button.sec{background:rgba(9,30,70,.8);color:#fff}
.mpx-ar .warn{position:absolute;left:12px;right:12px;top:calc(120px + env(safe-area-inset-top,0px));text-align:center;font-size:15px;line-height:1.4;color:#fff;text-shadow:0 2px 10px rgba(0,0,0,.8)}
@media (min-width:760px){.mpx-card{left:auto;right:64px;top:10px;bottom:auto;max-height:calc(100% - 20px);width:400px}.mpx-card.tall{max-height:calc(100% - 20px)}.mpx-top{right:auto;width:min(520px,calc(100% - 560px));min-width:300px}}
@media (max-width:759px){.mpx-dock .mpx-leg{display:none}}
@media (prefers-reduced-motion:reduce){.mpx-compass svg{transition:none}}
`;
let cssOn = false;
const injectCss = () => { if (cssOn) return; cssOn = true; const s = document.createElement("style"); s.textContent = CSS; document.head.appendChild(s); };

const C_PEND = hex("#5f7684"), C_OK = hex("#2fcf8a"), C_NO = hex("#ff6a6a"), C_LOW = hex("#2f9aa6"), C_HI = hex("#ffb347"), C_BAJA = hex("#f1c04b");
const CW = 46, CD = 38, GAP = 5, PAD = 9, PLATE = 3, IPAD = 3, IGAP = 2, FLOOR0 = 13, SLAB = 2;
const roomH = (n) => 9 + Math.min(64, 8.5 * Math.log2(1 + n));
const SVG = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const IC = {
  gps: SVG('<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>'),
  list: SVG('<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/>'),
  walk: SVG('<circle cx="13" cy="4" r="2"/><path d="m9 20 3-6 3 2v5M7 11l3-3 4 1 2 3 3 1"/>'),
  share: SVG('<path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7"/><path d="M12 3v12M7 8l5-5 5 5"/>'),
  edit: SVG('<path d="M4 20h4L19 9l-4-4L4 16v4Z"/>'),
  pin: SVG('<path d="M12 21s-7-6.1-7-11.5A7 7 0 0 1 19 9.5C19 14.9 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>'),
  fit: SVG('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  route: SVG('<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/>'),
  scan: SVG('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10"/>'),
  mic: SVG('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  dl: SVG('<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>'),
  compass: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2 15.5 12h-7Z" fill="#ff6a6a"/><path d="M12 22 8.5 12h7Z" fill="#d9f6ea"/><circle cx="12" cy="12" r="1.6" fill="#07231b"/></svg>',
};

function mount(el, data, opts) {
  injectCss(); opts = opts || {};
  const nf = opts.nf || ((n) => Number(n || 0).toLocaleString("es-MX"));
  const NO = new Set(opts.no || [2]);
  const motion = opts.motion !== false;
  el.innerHTML = "";
  const root = document.createElement("div"); root.className = "mpx";
  root.innerHTML = `<canvas tabindex="0" role="img" aria-label="Mapa 3D del plantel con sus edificios, salones y puntos útiles. Usa «Lugares» para la lista completa."></canvas>
    <div class="mpx-top"><div class="mpx-find"><input type="search" enterkeyhint="search" autocomplete="off" placeholder="¿A dónde vas? Salón, persona o marbete" aria-label="Buscar en el mapa"><button type="button" data-a="clr" aria-label="Borrar búsqueda" hidden>✕</button><button type="button" data-a="mic" aria-label="Buscar hablando" hidden>${IC.mic}</button></div><div class="mpx-res" hidden></div>
      <div class="mpx-row"><div class="mpx-seg" role="group" aria-label="Colorear por"><button type="button" data-m="real" aria-pressed="false">Real</button><button type="button" data-m="rev" aria-pressed="true">Revisión</button><button type="button" data-m="cant" aria-pressed="false">Cantidad</button><button type="button" data-m="baja" aria-pressed="false">Bajas</button></div>
        <div class="mpx-seg" data-floors hidden role="group" aria-label="Planta"><button type="button" data-fl="all" aria-pressed="true">Todo</button><button type="button" data-fl="0" aria-pressed="false">P. baja</button><button type="button" data-fl="1" aria-pressed="false">P. alta</button></div>
        <button type="button" class="mpx-chip" data-a="pend" aria-pressed="false" style="background:rgba(8,26,24,.82);border:1px solid rgba(120,230,190,.3);box-shadow:none">Solo pendientes</button>
        <button type="button" class="mpx-chip" data-a="stops" hidden style="background:rgba(42,111,219,.9);color:#fff;box-shadow:none"></button>
        <button type="button" class="mpx-chip" data-a="here" hidden></button></div>
      <div class="mpx-hint" hidden><span></span><button type="button" data-a="hint" aria-label="Cerrar aviso">✕</button></div></div>
    <div class="mpx-tip" hidden></div>
    <div class="mpx-z"><button type="button" class="mpx-compass" data-a="north" aria-label="Poner el norte arriba">${IC.compass}</button><button type="button" data-a="zi" aria-label="Acercar">+</button><button type="button" data-a="zo" aria-label="Alejar">−</button><button type="button" class="dim" data-a="dim" aria-label="Cambiar entre vista 3D y plano">2D</button><button type="button" class="gps" data-a="gps" aria-label="Mi ubicación" aria-pressed="false">${IC.gps}</button><button type="button" data-a="fit" aria-label="Ver todo el plantel">${IC.fit}</button><button type="button" data-a="dev" aria-label="Modo desarrollador" hidden>🛠️</button><button type="button" data-a="layers" aria-label="Capas del mapa"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2 8.5 12 14l10-5.5L12 3Z"/><path d="m2 13.5 10 5.5 10-5.5"/></svg></button></div>
    <div class="mpx-dock"><button type="button" data-a="dir">${IC.list}Lugares</button><button type="button" class="sec" data-a="ins">✨ Análisis</button><div class="mpx-leg"></div></div>
    <div class="mpx-card" hidden></div>
    <div class="mpx-toast" role="status" hidden></div>
    <div class="mpx-ar" hidden><video playsinline muted autoplay></video><div class="stage"><div class="arr"><svg viewBox="0 0 100 100" aria-hidden="true"><defs><linearGradient id="mpxg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fb2ff"/><stop offset="1" stop-color="#1f5fd6"/></linearGradient></defs><path d="M50 4 88 62H64v34H36V62H12Z" fill="url(#mpxg)" stroke="#fff" stroke-width="4" stroke-linejoin="round"/></svg></div></div><div class="hud"><b></b><small></small></div><div class="warn" hidden></div><div class="dst"></div><div class="bar"><button type="button" class="sec" data-a="armap">Ver mapa</button><button type="button" data-a="navend">Terminar</button></div></div>
    <div class="mpx-view" hidden><img alt="Foto"><button type="button" data-a="vclose" aria-label="Cerrar foto">✕</button></div>
    <input type="file" accept="image/*" capture="environment" hidden>`;
  el.appendChild(root);
  const cv = root.querySelector("canvas"), ctx = cv.getContext("2d"), $q = (s) => root.querySelector(s);
  const inp = $q(".mpx-find input"), res = $q(".mpx-res"), card = $q(".mpx-card"), tip = $q(".mpx-tip"), leg = $q(".mpx-leg"), clr = $q('[data-a="clr"]'), hint = $q(".mpx-hint"), chip = $q('.mpx-chip[data-a="here"]'), viewer = $q(".mpx-view"), fileIn = $q('input[type="file"]'), toastEl = $q(".mpx-toast"), arEl = $q(".mpx-ar"), compass = $q(".mpx-compass svg"), dimBtn = $q('[data-a="dim"]'), floorsSeg = $q("[data-floors]");

  const S = { w: 0, h: 0, dpr: 1 };
  const PITCH3 = 0.9, PITCH2 = 1.42;
  const cam = { yaw: 0, pitch: PITCH3, scale: 1, tx: 0, ty: 0, anim: null };
  const LAY = (() => { try { return JSON.parse(localStorage.getItem("cnlp_mapa_layers") || "{}") || {}; } catch (e) { return {}; } })();
  const st = { mode: (() => { try { return localStorage.getItem("cnlp_mapa_mode") || "real"; } catch (e) { return "real"; } })(), floor: "all", sel: null, selB: null, selP: null, hl: new Set(), hlPer: null, dirty: true, t0: performance.now(), hover: null, cal: null, me: null, watch: null, head: null, follow: false, cardKind: "", route: null, tour: null, addPoi: null, stack: [], dest: null, steps: null, nav: null, prev: null, ar: null, voice: true };
  let M = null, polys = [], raf = 0, dead = false, D0 = data;
  let plan = normPlan(opts.plan); applyPaths(plan);
  let fit = geoFit(plan.geo.pts);
  const thumbs = new Map();

  function normPlan(p) {
    p = p && typeof p === "object" ? JSON.parse(JSON.stringify(p)) : {};
    for (const k of ["asg", "room", "names", "fotos", "info", "sec", "bmap"]) if (!p[k] || typeof p[k] !== "object" || Array.isArray(p[k])) p[k] = {};
    if (!p.geo || typeof p.geo !== "object") p.geo = {}; if (!Array.isArray(p.geo.pts)) p.geo.pts = [];
    if (!p.look || typeof p.look !== "object" || Array.isArray(p.look)) p.look = {}; for (const k in p.look) { const L = p.look[k]; if (!L || !Array.isArray(L.v)) delete p.look[k]; else L.v = L.v.slice(-10); }
    if (!Array.isArray(p.paths)) p.paths = []; p.paths = p.paths.filter((q) => q && Array.isArray(q.pts) && q.pts.length >= 2 && q.pts.every((v) => Array.isArray(v) && typeof v[0] === "number" && typeof v[1] === "number")).slice(-120);
    if (!Array.isArray(p.pathOff)) p.pathOff = []; p.pathOff = p.pathOff.filter((k) => typeof k === "string").slice(-400);
    if (!Array.isArray(p.trees)) p.trees = []; p.trees = p.trees.filter((t) => t && typeof t.x === "number" && typeof t.y === "number" && ["pc", "pg", "ap", "ag"].includes(t.t)).slice(-800);
    if (!Array.isArray(p.walks)) p.walks = []; p.walks = p.walks.filter((w) => w && w.s > 0 && w.m > 0 && w.from && w.to).slice(-150);
    if (!p.itp || typeof p.itp !== "object" || Array.isArray(p.itp)) p.itp = {}; for (const k in p.itp) { const q = p.itp[k]; if (!q || typeof q.x !== "number" || typeof q.y !== "number") delete p.itp[k]; }
    if (!Array.isArray(p.poi)) p.poi = []; p.poi = p.poi.filter((x) => x && typeof x.x === "number" && typeof x.y === "number");
    return p;
  }
  function savePlan() { applyPaths(plan); fit = geoFit(plan.geo.pts); learn(); if (opts.onPlan) { try { opts.onPlan(JSON.parse(JSON.stringify(plan))); } catch (e) {} } }
  const fpById = new Map(CAMPUS.edificios.map((f) => [f.id, f]));
  const offFp = (o) => (plan.bmap && Object.prototype.hasOwnProperty.call(plan.bmap, o) ? plan.bmap[o] : OFICIAL[o].fp);
  const offAt = (fid) => { for (const o in OFICIAL) if (offFp(o) === fid) return o; return null; };
  const fpName = (id) => { if (plan.names[id]) return plan.names[id]; const o = offAt(id); return o ? OFICIAL[o].n : (fpById.get(id) || {}).n || id; };
  const fpSub = (id) => { const o = offAt(id); return o ? OFICIAL[o].sub : ""; };
  const nodeName = (s) => s.replace(/\{(e\d+)\}/g, (m, id) => fpName(id));
  const routeN = (a, b) => route(a, b, nodeName);
  const linkOf = (k) => (Object.prototype.hasOwnProperty.call(plan.sec, k) ? plan.sec[k] : secOf(k) || null);
  const info = (k) => plan.info[k] || {};
  const pisoTxt = (k) => (info(k).p === 1 ? "planta alta" : "planta baja");
  const REC_K = "cnlp_mapa_rec";
  function recents() { try { const a = JSON.parse(localStorage.getItem(REC_K) || "[]"); return Array.isArray(a) ? a.slice(0, 6) : []; } catch (e) { return []; } }
  function remember(k, id, t) { try { const a = recents().filter((x) => !(x.k === k && x.id === id)); a.unshift({ k, id, t }); localStorage.setItem(REC_K, JSON.stringify(a.slice(0, 8))); } catch (e) {} }
  function toast(t) { toastEl.textContent = t; toastEl.hidden = false; clearTimeout(toastEl._h); toastEl._h = setTimeout(() => { toastEl.hidden = true; }, 2600); }

  /* ---------- modelo ---------- */
  function gridIn(fr, list, z0, hFn) {
    const Wd = fr.x1 - fr.x0 - IPAD * 2, Dd = fr.y1 - fr.y0 - IPAD * 2, n = list.length; if (!n) return;
    let best = null; for (let cols = 1; cols <= n; cols++) { const rows = Math.ceil(n / cols), cw = (Wd - (cols - 1) * IGAP) / cols, cd = (Dd - (rows - 1) * IGAP) / rows; if (cw <= 0 || cd <= 0) continue; const sq = Math.min(cw, cd) / Math.max(cw, cd), s2 = sq * Math.min(cw, cd); if (!best || s2 > best.s) best = { cols, rows, cw, cd, s: s2 }; }
    list.forEach((r, i) => { const cx = i % best.cols, cy = Math.floor(i / best.cols); const x0 = fr.x0 + IPAD + cx * (best.cw + IGAP), y0 = fr.y0 + IPAD + cy * (best.cd + IGAP); r.box = { x0, y0, x1: x0 + best.cw, y1: y0 + best.cd, z0, z1: z0 + hFn(r, best) }; });
  }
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
    for (const r of rooms.values()) r.floor = info(r.key).p === 1 ? 1 : 0;
    const zFp = {}; for (const [fid, zs] of Object.entries(plan.asg)) if (fpById.has(fid) && Array.isArray(zs)) for (const z of zs) zFp[z] = fid;
    const fps = CAMPUS.edificios.map((f) => ({ id: f.id, f, rooms: [], secs: [], extra: [], areas: [], n: 0, si: 0, no: 0, zonas: new Set(), up: false, off: offAt(f.id) })), fpMap = new Map(fps.map((x) => [x.id, x]));
    /* secciones del plano oficial dentro de cada edificio */
    const secs = new Map();
    for (const b of fps) {
      if (!b.off) continue; const fr = b.f.r, Wd = fr.x1 - fr.x0 - IPAD * 2, Dd = fr.y1 - fr.y0 - IPAD * 2, port = Dd > Wd * 1.15;
      for (const [sid, name, kind, a0, b0, a1, b1] of OFICIAL[b.off].s) {
        const [fx0, fy0, fx1, fy1] = port ? [b0, a0, b1, a1] : [a0, b0, a1, b1];
        const x0 = fr.x0 + IPAD + fx0 * Wd + (fx0 > 0 ? IGAP / 2 : 0), x1 = fr.x0 + IPAD + fx1 * Wd - (fx1 < 1 ? IGAP / 2 : 0), y0 = fr.y0 + IPAD + fy0 * Dd + (fy0 > 0 ? IGAP / 2 : 0), y1 = fr.y0 + IPAD + fy1 * Dd - (fy1 < 1 ? IGAP / 2 : 0);
        const P = { key: "s:" + sid, sid, name, kind, isSec: true, fp: b, n: 0, si: 0, no: 0, baja: 0, ppl: new Map(), areas: [], floor: 0, box: { x0, y0, x1, y1, z0: PLATE, z1: PLATE + (SEC_H[kind] || 12) } };
        b.secs.push(P); secs.set(sid, P);
      }
    }
    const stage = new Map();
    for (const r of rooms.values()) {
      const ln = linkOf(r.key);
      if (ln && secs.has(ln)) { const P = secs.get(ln), b = P.fp; P.areas.push(r); P.n += r.n; P.si += r.si; P.no += r.no; P.baja += r.baja; for (const [p, c] of r.ppl) P.ppl.set(p, (P.ppl.get(p) || 0) + c); r.secP = P; r.fp = b; r.st = null; r.box = P.box; r.floor = 0; b.areas.push(r); b.n += r.n; b.si += r.si; b.no += r.no; continue; }
      r.secP = null;
      const fid = (ln && ln.startsWith("f:") && fpMap.has(ln.slice(2)) && ln.slice(2)) || (plan.room[r.key] && fpMap.has(plan.room[r.key]) && plan.room[r.key]) || zFp[r.z] || null;
      if (fid) { const b = fpMap.get(fid); b.areas.push(r); if (b.off) { b.extra.push(r); r.box = { x0: b.f.r.x0, y0: b.f.r.y0, x1: b.f.r.x1, y1: b.f.r.y1, z0: 0, z1: PLATE }; r.floor = 0; } else b.rooms.push(r); b.n += r.n; b.si += r.si; b.no += r.no; b.zonas.add(r.z); r.fp = b; r.st = null; }
      else { let b = stage.get(r.z); if (!b) stage.set(r.z, (b = { z: r.z, name: zonaNombre(r.z), rooms: [], n: 0 })); b.rooms.push(r); b.n += r.n; r.fp = null; r.st = b; r.floor = 0; }
    }
    /* salones dentro del edificio real; si hay planta alta, se apila arriba */
    for (const b of fps) {
      if (!b.rooms.length) continue; b.rooms.sort((a, c) => c.n - a.n);
      const r0 = b.rooms.filter((r) => r.floor === 0), r1 = b.rooms.filter((r) => r.floor === 1); b.up = r1.length > 0;
      if (b.up) { gridIn(b.f.r, r0, PLATE, () => FLOOR0); gridIn(b.f.r, r1, PLATE + FLOOR0 + SLAB, (r, g) => Math.min(8 + Math.min(30, 4 * Math.log2(1 + r.n)), 1.2 * Math.min(g.cw, g.cd) + 6)); }
      else gridIn(b.f.r, r0, PLATE, (r, g) => Math.min(roomH(r.n), 1.6 * Math.min(g.cw, g.cd) + 8));
    }
    /* lo que aún no tiene edificio espera abajo del plantel */
    const lot = bboxPts(CAMPUS.lote), sl = [...stage.values()].sort((a, b) => zonaOrden(a.z) - zonaOrden(b.z));
    for (const b of sl) { b.rooms.sort((a, c) => c.n - a.n); b.cols = Math.max(1, Math.ceil(Math.sqrt(b.rooms.length * 1.25))); const rows = Math.ceil(b.rooms.length / b.cols); b.w = Math.max(150, b.cols * (CW + GAP) - GAP + PAD * 2); b.d = rows * (CD + GAP) - GAP + PAD * 2; }
    let x = lot.x0, y = lot.y1 + 110, rowD = 0; const maxW = Math.max(420, lot.x1 - lot.x0);
    for (const b of sl) {
      if (x > lot.x0 && x + b.w > lot.x0 + maxW) { x = lot.x0; y += rowD + 50; rowD = 0; }
      b.x = x; b.y = y; x += b.w + 46; rowD = Math.max(rowD, b.d);
      b.rooms.forEach((r, i) => { const cx = i % b.cols, cy = Math.floor(i / b.cols); const x0 = b.x + PAD + cx * (CW + GAP), y0 = b.y + PAD + cy * (CD + GAP); r.box = { x0, y0, x1: x0 + CW, y1: y0 + CD, z0: PLATE, z1: PLATE + roomH(r.n) }; });
    }
    const max = Math.max(1, ...[...rooms.values()].map((r) => r.n));
    const people = new Map(); for (const r of rooms.values()) for (const [p, c] of r.ppl) { let q = people.get(p); if (!q) people.set(p, (q = { k: p, n: 0, rooms: [] })); q.n += c; q.rooms.push([r, c]); }
    const byTok = new Map(); for (const it of d.items) byTok.set(it.k, it);
    const zonas = new Map(); for (const r of rooms.values()) { let z = zonas.get(r.z); if (!z) zonas.set(r.z, (z = { z: r.z, name: zonaNombre(r.z), n: 0, rooms: 0 })); z.n += r.n; z.rooms++; }
    const anyUp = fps.some((b) => b.up); floorsSeg.hidden = !anyUp; if (!anyUp) st.floor = "all";
    return { rooms, secs, fps, fpMap, stage: sl, max, people, byTok, d, zonas, zFp, stageBox: sl.length ? { x0: lot.x0, y0: lot.y1 + 80, x1: lot.x0 + maxW, y1: y + rowD + 20 } : null };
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
  const wide = () => S.w >= 760;
  function viewPad() { return wide() ? { t: 120, b: 80, l: 20, r: st.cardKind ? 480 : 70 } : { t: 150, b: st.cardKind ? S.h * 0.55 : 80, l: 15, r: 64 }; }
  function fitTo(bd, yaw, pitch) {
    const K = { c: Math.cos(yaw), s: Math.sin(yaw), sp: Math.sin(pitch), cp: Math.cos(pitch) };
    let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
    for (const [x, y, z] of [[bd.x0, bd.y0, 0], [bd.x1, bd.y0, 0], [bd.x1, bd.y1, 0], [bd.x0, bd.y1, 0], [bd.x0, bd.y0, 30], [bd.x1, bd.y1, 30], [bd.x1, bd.y0, 30], [bd.x0, bd.y1, 30]]) {
      const dx = x - ccx, dy = y - ccy, xr = dx * K.c - dy * K.s, yr = dx * K.s + dy * K.c, sy = yr * K.sp - z * K.cp;
      mnx = Math.min(mnx, xr); mxx = Math.max(mxx, xr); mny = Math.min(mny, sy); mxy = Math.max(mxy, sy);
    }
    const P = viewPad(), aw = Math.max(80, S.w - P.l - P.r), ah = Math.max(80, S.h - P.t - P.b);
    const s2 = clamp(Math.min(aw / Math.max(30, mxx - mnx), ah / Math.max(30, mxy - mny)), 0.15, 9);
    return { yaw, pitch, scale: s2, tx: -((mnx + mxx) / 2) * s2 + (P.l - P.r) / 2, ty: -((mny + mxy) / 2) * s2 + (P.t - P.b) / 2 };
  }
  function fitView(animate, bd, keepAngle) { const to = fitTo(bd || lotBox, keepAngle ? cam.yaw : 0, keepAngle ? cam.pitch : cam.pitch); if (animate && motion) fly(to, 600); else { Object.assign(cam, to); need(); } }
  function fly(to, ms) { const from = { yaw: cam.yaw, pitch: cam.pitch, scale: cam.scale, tx: cam.tx, ty: cam.ty }; cam.anim = { from, to: Object.assign({}, from, to), t0: performance.now(), ms: ms || 600 }; loop(); }
  const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  function stepAnim(now) { const a = cam.anim; if (!a) return; const t = clamp((now - a.t0) / a.ms, 0, 1), e = ease(t); for (const k of ["yaw", "pitch", "scale", "tx", "ty"]) cam[k] = a.from[k] + (a.to[k] - a.from[k]) * e; if (t >= 1) cam.anim = null; }
  function lookAt(x, y, z, scale) {
    const bd = { x0: x - 1, y0: y - 1, x1: x + 1, y1: y + 1 }, f = fitTo(bd, cam.yaw, cam.pitch), sc2 = scale || cam.scale;
    const K = cs(), dx = x - ccx, dy = y - ccy, xr = dx * K.c - dy * K.s, yr = dx * K.s + dy * K.c, P = viewPad();
    const to = { scale: sc2, tx: -xr * sc2 + (P.l - P.r) / 2, ty: -(yr * K.sp - (z || 0) * K.cp) * sc2 + (P.t - P.b) / 2 };
    void f; if (motion) fly(to, 650); else { Object.assign(cam, to); need(); }
  }

  /* ---------- color ---------- */
  const WALL = hex("#e6dfcf");
  /* fachada: versión del edificio creada con una foto de afuera (color de muros, ventanas y la foto en ese lado) */
  const lookOf = (id) => { const L = plan.look && plan.look[id]; if (!L || !L.v || L.cur == null || L.cur < 0) return null; return L.v[L.cur] || null; };
  const LKIMG = new Map();
  function lookImg(bid, v) {
    if (!v || !v.fid || !opts.fotoGet) return null; const k = bid + "/" + v.fid; let e = LKIMG.get(k);
    if (!e) { e = { img: null }; LKIMG.set(k, e); Promise.resolve(thumbs.get(k) || opts.fotoGet(bid, v.fid)).then((src) => { const im = new Image(); im.onload = () => { e.img = im; need(); }; im.src = src; }).catch(() => { }); }
    return e.img;
  }
  function drawFacade(img, R, side, ax, ay, bx, by, z0, z1, K, shade, pts) {
    const W = R.x1 - R.x0 || 1, H = R.y1 - R.y0 || 1;
    const u = (x, y) => (side === "n" ? (R.x1 - x) / W : side === "s" ? (x - R.x0) / W : side === "w" ? (y - R.y0) / H : (R.y1 - y) / H);
    let P = [ax, ay], Q = [bx, by], uP = clamp(u(ax, ay), 0, 1), uQ = clamp(u(bx, by), 0, 1); if (uQ < uP) { [P, Q] = [Q, P]; [uP, uQ] = [uQ, uP]; } if (uQ - uP < 0.01) return false;
    const O = proj(P[0], P[1], z1, K), X = proj(Q[0], Q[1], z1, K), Y = proj(P[0], P[1], z0, K);
    ctx.save(); ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < 4; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); ctx.clip();
    ctx.transform(X[0] - O[0], X[1] - O[1], Y[0] - O[0], Y[1] - O[1], O[0], O[1]);
    try { ctx.drawImage(img, img.width * uP, img.height * 0.1, img.width * (uQ - uP), img.height * 0.8, 0, 0, 1, 1); } catch (e) { }
    ctx.restore(); poly(pts, `rgba(0,0,0,${Math.max(0, (0.82 - shade) * 0.7)})`, "rgba(3,14,12,.55)"); return true;
  }
  function realWall(r) { const lk = r.fp && lookOf(r.fp.id); if (lk && lk.wall) return mix(hex(lk.wall), [0, 0, 0], (hue(r.key || "") % 5) / 100); const k = (hue(r.key || r.name || "") % 9) / 100 - 0.04; return mix(WALL, k > 0 ? [255, 255, 255] : [120, 110, 95], Math.abs(k)); }
  function realRoof(r) { const f = r.fp && r.fp.f; const base = hex((f && f.c) || "#9aa3a6"), k = ((hue((r.key || r.name || "") + "t") % 11) - 5) / 100; return mix(base, k > 0 ? [255, 255, 255] : [0, 0, 0], Math.abs(k) + 0.04); }
  function setMode(m) { st.mode = m; try { localStorage.setItem("cnlp_mapa_mode", m); } catch (e) { } root.querySelectorAll("[data-m]").forEach((x) => x.setAttribute("aria-pressed", x.dataset.m === m ? "true" : "false")); legend(); need(); }
  function colorOf(r) {
    if (st.filt) { const c = st.filt.cnt.get(r.key) || 0; return c ? mix(hex("#ffb347"), hex("#ff5d3b"), Math.min(1, Math.log2(1 + c) / Math.log2(1 + st.filt.max))) : hex("#3c4b49"); }
    if (st.mode === "real" && r.fp) return realWall(r);
    if (!r.n && r.isSec) return st.mode === "cant" ? hex("#3d5a5c") : hex("#7a8985");
    if (st.mode === "cant") return mix(C_LOW, C_HI, Math.log2(1 + r.n) / Math.log2(1 + M.max));
    if (st.mode === "baja") return r.baja ? mix(hex("#7f7a63"), C_BAJA, Math.min(1, (r.baja / r.n) * 1.4)) : hex("#4b6b66");
    if (!r.n) return C_PEND;
    let c = mix(C_PEND, C_OK, r.si / r.n);
    if (r.no) c = mix(c, C_NO, Math.min(0.95, 0.35 + (r.no / r.n) * 2));
    return c;
  }
  function legend() {
    if (st.mode === "real" && !st.filt) { leg.innerHTML = `<span><u style="background:#a8473a"></u>Techo de lámina roja</span><span><u style="background:#5a3a34"></u>Techo café</span><span><u style="background:#d6d6cc"></u>Techo blanco</span>`; return; }
    const L = st.mode === "cant" ? [[C_LOW, "Pocos artículos"], [C_HI, "Muchos artículos"]]
      : st.mode === "baja" ? [[C_BAJA, "Con bienes propuestos a baja"], [hex("#4b6b66"), "Sin bajas"]]
        : [[C_OK, "Presentes"], [C_NO, "Faltan o no están"], [C_PEND, "Sin revisar"]];
    leg.innerHTML = L.map(([c, t]) => `<span><u style="background:${rgb(c)}"></u>${esc(t)}</span>`).join("");
  }

  /* ---------- dibujo ---------- */
  function poly(pts, fill, stroke, lw) { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); } }
  const rectPts = (r, z, K) => [proj(r.x0, r.y0, z, K), proj(r.x1, r.y0, z, K), proj(r.x1, r.y1, z, K), proj(r.x0, r.y1, z, K)];
  /* ventanas en los muros (solo de cerca) */
  function windows(ax, ay, bx, by, z0, z1, K, alpha, wc) {
    const L = Math.hypot(bx - ax, by - ay), H = z1 - z0, n = Math.floor(L / (3 * UPM)); if (n < 1 || H < 6) return;
    const a = proj(ax, ay, z0, K), t = proj(ax, ay, z1, K); if (Math.abs(a[1] - t[1]) < 11) return;
    const fl = Math.max(1, Math.round(H / 16)), P = (u, z) => proj(ax + (bx - ax) * u, ay + (by - ay) * u, z, K);
    const gc = wc ? hex(wc) : [36, 56, 72]; ctx.fillStyle = `rgba(${gc[0]},${gc[1]},${gc[2]},${alpha})`; ctx.strokeStyle = `rgba(255,255,255,${alpha * 0.28})`; ctx.lineWidth = 1;
    for (let f = 0; f < fl; f++) { const za = z0 + (H * (f + 0.34)) / fl, zb = z0 + (H * (f + 0.8)) / fl;
      for (let i = 0; i < n; i++) { const u0 = (i + 0.2) / n, u1 = (i + 0.8) / n, q = [P(u0, za), P(u1, za), P(u1, zb), P(u0, zb)]; ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]); for (let k = 1; k < 4; k++) ctx.lineTo(q[k][0], q[k][1]); ctx.closePath(); ctx.fill(); ctx.beginPath(); ctx.moveTo(q[3][0], q[3][1]); ctx.lineTo(q[2][0], q[2][1]); ctx.stroke(); } }
  }
  function box(b, col, K, tag, edge, topCol, win) {
    const { x0, y0, x1, y1, z0, z1 } = b, out = [];
    const sides = [[0, 1, x0, y1, x1, y1], [0, -1, x1, y0, x0, y0], [1, 0, x1, y1, x1, y0], [-1, 0, x0, y0, x0, y1]];
    for (const [nx, ny, ax, ay, bx, by] of sides) {
      if (nx * K.s + ny * K.c <= 0.02) continue;
      const shade = 0.58 + 0.11 * (nx * K.c - ny * K.s) + 0.12 * Math.abs(ny * K.c + nx * K.s);
      const pts = [proj(ax, ay, z0, K), proj(bx, by, z0, K), proj(bx, by, z1, K), proj(ax, ay, z1, K)];
      poly(pts, rgb(col, shade), "rgba(3,14,12,.55)"); out.push(pts);
      const fpo = tag && tag.r && tag.r.fp, lk = fpo && st.mode === "real" && !st.filt ? lookOf(fpo.id) : null, sk = ny === 1 ? "s" : ny === -1 ? "n" : nx === 1 ? "e" : "w";
      if (lk && lk.side === sk && st.detail !== false) { const im = lookImg(fpo.id, lk); if (im && drawFacade(im, fpo.f.r, sk, ax, ay, bx, by, z0, z1, K, shade, pts)) continue; }
      if (win && st.detail !== false && cam.scale >= 1.1) windows(ax, ay, bx, by, z0, z1, K, st.mode === "real" ? 0.88 : 0.32, lk && lk.win);
    }
    const top = rectPts(b, z1, K);
    poly(top, topCol || rgb(mix(col, [255, 255, 255], 0.14), 1), edge || "rgba(3,14,12,.6)", edge && edge !== "rgba(3,14,12,.6)" ? 1.6 : 1);
    if (win && st.mode === "real" && st.detail !== false && bboxW(top) > 34) { // pretil: el techo se ve hundido dentro de su borde
      const ix = Math.min(1.4 * UPM, (x1 - x0) * 0.08), iy = Math.min(1.4 * UPM, (y1 - y0) * 0.08), inn = rectPts({ x0: x0 + ix, y0: y0 + iy, x1: x1 - ix, y1: y1 - iy }, z1, K);
      poly(inn, "rgba(0,0,0,.13)", "rgba(255,255,255,.16)", 1);
    }
    if (tag) polys.push({ tag, pts: top, side: out });
    return top;
  }
  /* domo: techo curvo de lámina plateada sobre arcos rojos de acero, lados abiertos y la cancha abajo */
  function drawDome(b, K, tag, hl) {
    const { x0, y0, x1, y1 } = b, zb = b.z0 || 0, alongX = x1 - x0 >= y1 - y0, span = alongX ? y1 - y0 : x1 - x0, len = alongX ? x1 - x0 : y1 - y0;
    const H = Math.min(span * 0.42, 13 * UPM), zf = (t) => zb + H * Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.55); // perfil del arco (patas curvas que suben del piso)
    const P = (t, u, z) => (alongX ? proj(x0 + u * len, y0 + t * span, z, K) : proj(x0 + t * span, y0 + u * len, z, K)), W3 = (t, u, z) => (alongX ? [x0 + u * len, y0 + t * span, z] : [x0 + t * span, y0 + u * len, z]);
    // cancha
    const ins = 0.08, court = [P(ins, 0.06, zb), P(1 - ins, 0.06, zb), P(1 - ins, 0.94, zb), P(ins, 0.94, zb)]; poly([P(0, 0, zb), P(1, 0, zb), P(1, 1, zb), P(0, 1, zb)], "#5c6a6e"); poly(court, "#2f6474", "rgba(255,255,255,.85)", 1.5);
    ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 1.2; ctx.beginPath(); { const a = P(ins, 0.5, zb), c = P(1 - ins, 0.5, zb); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); } ctx.stroke();
    ctx.beginPath(); for (let i = 0; i <= 24; i++) { const an = (i / 24) * TAU, q = P(0.5 + Math.cos(an) * 0.13, 0.5 + (Math.sin(an) * 0.13 * span) / len, zb); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } ctx.stroke();
    // arcos: uno cada ~6 m
    const nF = Math.max(2, Math.round(len / (6 * UPM))), frames = []; for (let i = 0; i <= nF; i++) frames.push(0.03 + (0.94 * i) / nF);
    const dep = (u) => P(0.5, u, zb + H)[2], nearU = dep(0.03) < dep(0.97) ? 0.03 : 0.97, farU = nearU === 0.03 ? 0.97 : 0.03, red = hl ? "#ff6b55" : "#b33a2c", lw = Math.max(1.5, 0.45 * UPM * cam.scale);
    const arc = (u, a, z) => { ctx.strokeStyle = red; ctx.lineWidth = lw; ctx.lineJoin = "round"; ctx.beginPath(); for (let i = 0; i <= 28; i++) { const t = a + ((z - a) * i) / 28, q = P(t, u, zf(t)); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } ctx.stroke(); };
    for (const u of frames) { arc(u, 0, 0.09); arc(u, 0.91, 1); } // patas de todos los arcos
    const truss = (u) => { arc(u, 0, 1); ctx.strokeStyle = red; ctx.lineWidth = Math.max(1, lw * 0.45); ctx.beginPath(); for (let i = 0; i <= 18; i++) { const t = 0.08 + (0.84 * i) / 18, q = P(t, u, zf(t) - (i % 2 ? 0.9 * UPM : 0)); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } ctx.stroke(); };
    truss(farU);
    // techo en tiras (las del fondo primero); por debajo se ve más oscuro
    const L = [-0.4, -0.5, 0.77], strips = [], NS = 22;
    for (let i = 0; i < NS; i++) { const ta = 0.08 + (0.84 * i) / NS, tb = 0.08 + (0.84 * (i + 1)) / NS, q = [P(ta, 0.01, zf(ta)), P(tb, 0.01, zf(tb)), P(tb, 0.99, zf(tb)), P(ta, 0.99, zf(ta))];
      const A = W3(ta, 0, zf(ta)), B = W3(tb, 0, zf(tb)), C = W3(ta, 1, zf(ta)), e1 = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], e2 = [C[0] - A[0], C[1] - A[1], C[2] - A[2]]; let n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]]; const m = Math.hypot(...n) || 1; n = n.map((v) => v / m); if (n[2] < 0) n = n.map((v) => -v);
      const area = (q[1][0] - q[0][0]) * (q[3][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[3][0] - q[0][0]);
      strips.push({ q, d: (q[0][2] + q[1][2] + q[2][2] + q[3][2]) / 4, lit: 0.6 + 0.4 * Math.max(0, n[0] * L[0] + n[1] * L[1] + n[2] * L[2]), area }); }
    const sgn = Math.sign(strips.reduce((a2, x) => a2 + x.area, 0)) || 1; strips.sort((p1, p2) => p2.d - p1.d);
    for (const x of strips) { const under = Math.sign(x.area) !== sgn, c0 = hl ? [236, 244, 250] : [206, 213, 218], k = under ? 0.42 : x.lit; poly(x.q, rgb(c0, k), under ? "rgba(0,0,0,.25)" : "rgba(120,128,134,.55)", 0.8); }
    truss(nearU);
    const top = [P(0, 0, zb + H * 0.7), P(1, 0, zb + H * 0.7), P(1, 1, zb + H * 0.7), P(0, 1, zb + H * 0.7)];
    if (tag) polys.push({ tag, pts: [P(0, 0, zb), P(1, 0, zb), P(1, 1, zb), P(0, 1, zb)].concat([]), side: [top] });
    return top;
  }
  function bboxW(p) { let a = 1e9, b = -1e9; for (const q of p) { a = Math.min(a, q[0]); b = Math.max(b, q[0]); } return b - a; }
  function fitText(t, maxw) { if (ctx.measureText(t).width <= maxw) return t; while (t.length > 3 && ctx.measureText(t + "…").width > maxw) t = t.slice(0, -1); return t + "…"; }
  function halo(t, x, y, fill) { ctx.lineJoin = "round"; ctx.miterLimit = 2; ctx.lineWidth = 3; ctx.strokeStyle = "rgba(3,14,12,.85)"; ctx.strokeText(t, x, y); ctx.fillStyle = fill; ctx.fillText(t, x, y); }
  const ctr = (r) => [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2];
  const floorVis = (r) => st.floor === "all" || String(r.floor) === st.floor;

  /* al abrir un edificio sus secciones se separan (vista cortada) y el resto se atenúa */
  const exOf = (b) => (st.ex && st.ex[b.id]) || 0;
  function exTarget(b) { return st.selB === b.id || (st.sel && st.sel.isSec && st.sel.fp === b) || (st.sel && st.sel.secP && st.sel.secP.fp === b) ? 1 : 0; }
  function stepEx() { let moving = false; st.ex = st.ex || {}; for (const b of M.fps) { if (!b.secs.length) continue; const t = exTarget(b), c = st.ex[b.id] || 0, n = motion ? c + (t - c) * 0.22 : t; st.ex[b.id] = Math.abs(t - n) < 0.004 ? t : n; if (st.ex[b.id] !== t) moving = true; } return moving; }
  function exBox(P, ex) {
    if (!ex) return P.box; const f = P.fp.f.r, cx = (f.x0 + f.x1) / 2, cy = (f.y0 + f.y1) / 2, sx = (P.box.x0 + P.box.x1) / 2, sy = (P.box.y0 + P.box.y1) / 2, k = 0.22 * ex;
    const dx = (sx - cx) * k, dy = (sy - cy) * k, lift = 7 * ex; return { x0: P.box.x0 + dx, x1: P.box.x1 + dx, y0: P.box.y0 + dy, y1: P.box.y1 + dy, z0: P.box.z0 + lift, z1: P.box.z1 + lift + 4 * ex };
  }
  function drawRooms(list, K, labels, pins, ex) {
    ex = ex || 0;
    const rs = list.slice().sort((a, c) => (a.box.z0 - c.box.z0) || (proj(...ctr(a.box), 0, K)[2] - proj(...ctr(c.box), 0, K)[2]));
    for (const r of rs) {
      const vis = floorVis(r), on = st.sel === r, hl = st.hl.has(r.key) || (r.isSec && r.areas.some((a) => st.hl.has(a.key))), col = colorOf(r);
      if (!vis) { ctx.globalAlpha = 0.14; box(r.box, col, K, null); ctx.globalAlpha = 1; continue; }
      const dimP = st.onlyPend && !(r.n - r.si - r.no > 0); if (dimP) ctx.globalAlpha = Math.min(ctx.globalAlpha, 0.22);
      const bx = r.isSec ? exBox(r, ex) : r.box;
      if (r.isSec && ex > 0.02) { const g = rectPts(bx, PLATE, K); poly(g, "rgba(0,0,0,.22)"); }
      const real = st.mode === "real" && r.fp && !st.filt, roofC = real ? realRoof(r) : null;
      const top = real && r.fp.f.dome && st.detail !== false ? drawDome(bx, K, { kind: r.isSec ? "sec" : "room", r }, on || hl) : box(bx, on || hl ? mix(col, [255, 255, 255], 0.22) : col, K, { kind: r.isSec ? "sec" : "room", r }, on ? "#ffffff" : hl ? "#fff3a0" : ex > 0.5 ? "rgba(255,255,255,.55)" : null, real ? rgb(on || hl ? mix(roofC, [255, 255, 255], 0.25) : roofC, 1) : null, !!r.fp);
      const w = bboxW(top), cx = (top[0][0] + top[2][0]) / 2, cy = (top[0][1] + top[2][1]) / 2;
      if (dimP) { ctx.globalAlpha = 1; continue; }
      if (w > (r.isSec ? (ex > 0.5 ? 22 : 30) : 42)) labels.push([cx, cy, r.isSec ? r.name : corto(r.name), w, 1]);
      if (w > 30) pins.push([r, cx, cy, w]);
    }
  }
  function drawSlab(b, K) { const f = b.f.r, z = PLATE + FLOOR0; ctx.globalAlpha = st.floor === "0" ? 0.12 : 0.55; box({ x0: f.x0, y0: f.y0, x1: f.x1, y1: f.y1, z0: z, z1: z + SLAB }, hex("#c9d3cf"), K, null, "rgba(3,14,12,.5)"); ctx.globalAlpha = 1; }
  function drawPin(x, y, emoji, sel, label) {
    ctx.save(); ctx.fillStyle = sel ? "#ffe066" : "#f4fffa"; ctx.strokeStyle = "rgba(3,14,12,.75)"; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x - 12, y - 14, x - 13, y - 30, x, y - 30); ctx.bezierCurveTo(x + 13, y - 30, x + 12, y - 14, x, y); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.font = "15px system-ui,'Apple Color Emoji','Segoe UI Emoji',sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#000"; ctx.fillText(emoji, x, y - 19);
    if (label && cam.scale >= 0.9) { ctx.font = "600 10.5px system-ui,sans-serif"; halo(label, x, y + 9, "#f4fffa"); }
    ctx.restore();
  }
  /* texturas del suelo: pasto, asfalto, adoquín y tierra, pegadas al plano (se mueven con el mapa) */
  const PAT = {};
  function tile(name) {
    if (name in PAT) return PAT[name]; let c; try { c = document.createElement("canvas"); c.width = c.height = 64; } catch (e) { return (PAT[name] = null); }
    const g = c.getContext("2d"); if (!g) return (PAT[name] = null); let sd = hue(name) + 1; const rn = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
    const base = { grass: "#2f5631", green: "#356235", asphalt: "#2a2e30", paving: "#6f6e66", dirt: "#57523f" }[name];
    g.fillStyle = base; g.fillRect(0, 0, 64, 64);
    const dots = { grass: ["#3b6c38", "#264927", "#467a40", "#2a5129"], green: ["#427a3d", "#2b562b", "#4f8a46"], asphalt: ["#33383a", "#24282a", "#3b4042"], paving: ["#7a786f", "#64635c"], dirt: ["#625c47", "#4d4836", "#6b654f"] }[name];
    for (let i = 0; i < 700; i++) { g.fillStyle = dots[i % dots.length]; const z = rn() < 0.85 ? 1 : 2; g.fillRect(Math.floor(rn() * 64), Math.floor(rn() * 64), z, z); }
    if (name === "paving") { g.strokeStyle = "rgba(0,0,0,.2)"; g.lineWidth = 1; for (let k = 0; k <= 64; k += 8) { g.beginPath(); g.moveTo(k + 0.5, 0); g.lineTo(k + 0.5, 64); g.moveTo(0, k + 0.5); g.lineTo(64, k + 0.5); g.stroke(); } }
    try { return (PAT[name] = ctx.createPattern(c, "repeat")); } catch (e) { return (PAT[name] = null); }
  }
  function fillGround(pts, name, fallback, K) {
    const pt = st.detail === false ? null : tile(name);
    if (pt && pt.setTransform && typeof DOMMatrix !== "undefined") { const o = proj(0, 0, 0, K), ax = proj(100, 0, 0, K), ay = proj(0, 100, 0, K); try { pt.setTransform(new DOMMatrix([(ax[0] - o[0]) / 200, (ax[1] - o[1]) / 200, (ay[0] - o[0]) / 200, (ay[1] - o[1]) / 200, o[0], o[1]])); const al = clamp(1.7 - cam.scale * 0.28, 0.3, 1); if (al < 1) poly(pts, fallbackFor(name, fallback)); ctx.globalAlpha *= al; poly(pts, pt); ctx.globalAlpha /= al; return; } catch (e) { } }
    poly(pts, fallback);
  }
  const fallbackFor = (name, fb) => ({ grass: "#2f5631", green: "#356235", asphalt: "#2a2e30", paving: "#6f6e66", dirt: "#57523f" }[name] || fb);
  const groundOf = (t) => (/Estacionamiento/.test(t) ? "asphalt" : /verde/i.test(t) ? "green" : /Plaza/.test(t) ? "paving" : /Patio/.test(t) ? "dirt" : null);
  function stalls(r, K) { // cajones del estacionamiento
    const horiz = r.x1 - r.x0 >= r.y1 - r.y0, step = 2.6 * UPM, deep = Math.min(5 * UPM, (horiz ? r.y1 - r.y0 : r.x1 - r.x0) * 0.4);
    ctx.strokeStyle = "rgba(235,235,225,.42)"; ctx.lineWidth = Math.max(1, cam.scale * 0.6); ctx.beginPath();
    if (horiz) for (let x = r.x0 + step; x < r.x1 - 2; x += step) for (const [ya, yb] of [[r.y0 + 2, r.y0 + 2 + deep], [r.y1 - 2 - deep, r.y1 - 2]]) { const a = proj(x, ya, 0, K), b = proj(x, yb, 0, K); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
    else for (let y = r.y0 + step; y < r.y1 - 2; y += step) for (const [xa, xb] of [[r.x0 + 2, r.x0 + 2 + deep], [r.x1 - 2 - deep, r.x1 - 2]]) { const a = proj(xa, y, 0, K), b = proj(xb, y, 0, K); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
    ctx.stroke();
  }
  /* tipos de árbol que se pueden poner a mano: tamaño (diámetro de copa), altura y si es palmera */
  const TREE_T = { pc: { n: "Palmera chica", d: 9, h: 13, palm: 1 }, pg: { n: "Palmera grande", d: 16, h: 32, palm: 1 }, ap: { n: "Árbol chico", d: 10, h: 9 }, ag: { n: "Árbol grande", d: 22, h: 18 } };
  function drawTree(b, K, tt) {
    const T = tt && TREE_T[tt], v = T ? (T.palm ? 0 : 1 + (hue(b[0] + "," + b[1]) % 4)) : hue(b[0] + "," + b[1]) % 5, g = proj(b[0], b[1], 0, K), r = (T ? T.d : b[2]) * 0.5 * cam.scale, fade = st.route || st.tour ? 0.55 : 1, TH = T ? T.h : null;
    ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(g[0], g[1], r, r * K.sp, 0, 0, TAU); ctx.fill();
    if (v === 0 && (st.detail !== false || T)) { // palmera
      const top = proj(b[0], b[1], TH ? TH * 0.85 : 24, K); ctx.globalAlpha = fade; ctx.strokeStyle = "#7a6347"; ctx.lineWidth = Math.max(1.2, cam.scale * 1.4); ctx.beginPath(); ctx.moveTo(g[0], g[1]); ctx.quadraticCurveTo(g[0] + r * 0.25, (g[1] + top[1]) / 2, top[0], top[1]); ctx.stroke();
      ctx.lineCap = "round"; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + v, L = r * 1.25, ex = top[0] + Math.cos(a) * L, ey = top[1] + Math.sin(a) * L * K.sp * 0.9 + L * 0.25; ctx.strokeStyle = i % 2 ? "#3f7d3a" : "#2e6430"; ctx.lineWidth = Math.max(1.5, cam.scale * 2.2); ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.quadraticCurveTo(top[0] + Math.cos(a) * L * 0.6, top[1] + Math.sin(a) * L * 0.4 * K.sp - L * 0.25, ex, ey); ctx.stroke(); }
      ctx.lineCap = "butt"; ctx.globalAlpha = 1; return;
    }
    const top = proj(b[0], b[1], TH || 14, K); ctx.strokeStyle = "#4a3a28"; ctx.lineWidth = Math.max(1, cam.scale * 1.2); ctx.beginPath(); ctx.moveTo(g[0], g[1]); ctx.lineTo(top[0], top[1]); ctx.stroke();
    const pal = [["#5aa64f", "#1f5a2c"], ["#6aac57", "#2b6431"], ["#4f9a4a", "#1d4f27"], ["#73b05c", "#335f2b"], ["#5e9d4c", "#24552a"]][v];
    ctx.globalAlpha = fade;
    const blobs = st.detail === false ? [[0, 0, 1]] : [[-0.32, 0.08, 0.72], [0.34, 0.06, 0.7], [0.02, -0.28, 0.78]];
    for (const [ox, oy, k] of blobs) { const cx = top[0] + ox * r, cy = top[1] + oy * r, rr = r * k, gr = ctx.createRadialGradient(cx - rr * 0.35, cy - rr * 0.4, rr * 0.1, cx, cy, rr); gr.addColorStop(0, pal[0]); gr.addColorStop(1, pal[1]); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, cy, rr, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  const sbY = () => (S.w < 600 ? S.h - 96 : S.h - 20); // en el celular, arriba de los botones de abajo
  function miniMap() { // vista general en la esquina cuando estás muy cerca; tócala para moverte
    if (st.mini0 === false || cam.scale < 2.2 || S.w < 360) { st.mini = null; return; }
    const b = lotBox, W = 96, H = Math.round(W * ((b.y1 - b.y0) / (b.x1 - b.x0))), x = S.w - 18 - W, y = sbY() - 42 - H, sx = W / (b.x1 - b.x0), sy = H / (b.y1 - b.y0), P = (p) => [x + (p[0] - b.x0) * sx, y + (p[1] - b.y0) * sy];
    st.mini = { x, y, w: W, h: H, b };
    ctx.save(); ctx.fillStyle = "rgba(6,20,18,.82)"; ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.rect(x - 4, y - 4, W + 8, H + 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#2f5631"; ctx.beginPath(); CAMPUS.lote.forEach((p, i) => { const q = P(p); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.closePath(); ctx.fill();
    for (const f of CAMPUS.edificios) { const a = P([f.r.x0, f.r.y0]), c = P([f.r.x1, f.r.y1]); ctx.fillStyle = f.c; ctx.fillRect(a[0], a[1], c[0] - a[0], c[1] - a[1]); }
    const v = [unproj(0, 0), unproj(S.w, 0), unproj(S.w, S.h), unproj(0, S.h)].map(P); ctx.strokeStyle = "#ffe066"; ctx.lineWidth = 1.5; ctx.beginPath(); v.forEach((q, i) => (i ? ctx.lineTo(clamp(q[0], x - 4, x + W + 4), clamp(q[1], y - 4, y + H + 4)) : ctx.moveTo(clamp(q[0], x - 4, x + W + 4), clamp(q[1], y - 4, y + H + 4)))); ctx.closePath(); ctx.stroke();
    if (st.me) { const q = P([st.me.x, st.me.y]); ctx.fillStyle = "#2a6fdb"; ctx.strokeStyle = "#fff"; ctx.beginPath(); ctx.arc(q[0], q[1], 3.5, 0, TAU); ctx.fill(); ctx.stroke(); }
    ctx.restore();
  }
  function scaleBar() { // barra de escala, como en los mapas profesionales
    const ppm = UPM * cam.scale; if (!(ppm > 0)) return; let m = [1, 2, 5, 10, 20, 50, 100, 200, 500].find((v) => v * ppm >= 70) || 500; const w = m * ppm, x = S.w - 18 - w, y = sbY();
    ctx.save(); ctx.fillStyle = "rgba(6,20,18,.72)"; ctx.fillRect(x - 8, y - 20, w + 16, 28); ctx.strokeStyle = "#f4fffa"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y - 6); ctx.stroke();
    ctx.font = "600 11px system-ui,sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = "#f4fffa"; ctx.fillText(m + " m", x + w / 2, y - 6); ctx.restore();
  }
  function draw(now) {
    if (![cam.yaw, cam.pitch, cam.scale, cam.tx, cam.ty].every(Number.isFinite)) { cam.anim = null; Object.assign(cam, fitTo(lotBox, 0, PITCH3)); }
    const K = cs(); polys = [];
    ctx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); ctx.clearRect(0, 0, S.w, S.h);
    const t = (now - st.t0) / 1000;
    for (const c of CAMPUS.calles) {
      fillGround(rectPts(c.r, 0, K), "asphalt", "#1b2324", K); poly(rectPts(c.r, 0, K), null, "rgba(200,198,185,.35)", 2);
      ctx.setLineDash([8, 10]); ctx.strokeStyle = "rgba(240,220,140,.35)"; ctx.lineWidth = 1.5; ctx.beginPath();
      const a = c.v ? proj((c.r.x0 + c.r.x1) / 2, c.r.y0, 0, K) : proj(c.r.x0, (c.r.y0 + c.r.y1) / 2, 0, K), b = c.v ? proj((c.r.x0 + c.r.x1) / 2, c.r.y1, 0, K) : proj(c.r.x1, (c.r.y0 + c.r.y1) / 2, 0, K);
      ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.setLineDash([]);
    }
    fillGround(CAMPUS.lote.map((p) => proj(p[0], p[1], 0, K)), "grass", "#1f3a2c", K);
    { const L = CAMPUS.lote, hgt = 2 * UPM; ctx.fillStyle = "rgba(214,208,192,.5)"; for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length], q = [proj(a[0], a[1], 0, K), proj(b[0], b[1], 0, K), proj(b[0], b[1], hgt, K), proj(a[0], a[1], hgt, K)]; ctx.beginPath(); ctx.moveTo(q[0][0], q[0][1]); for (let k = 1; k < 4; k++) ctx.lineTo(q[k][0], q[k][1]); ctx.closePath(); ctx.fill(); }
      poly(L.map((p) => proj(p[0], p[1], hgt, K)), null, "rgba(240,236,222,.7)", 1.5); } // barda del plantel
    for (const s of CAMPUS.suelo) {
      const gk = groundOf(s.t); if (gk) fillGround(rectPts(s.r, 0, K), gk, s.c, K); else poly(rectPts(s.r, 0, K), s.c); poly(rectPts(s.r, 0, K), null, "rgba(255,255,255,.1)");
      if (gk === "asphalt" && st.detail !== false && cam.scale >= 0.8) stalls(s.r, K);
      if (s.lines) { const m = ctr(s.r); poly(rectPts({ x0: s.r.x0 + 4, y0: s.r.y0 + 4, x1: s.r.x1 - 4, y1: s.r.y1 - 4 }, 0, K), null, "rgba(255,255,255,.35)"); const a = proj(s.r.x0 + 4, m[1], 0, K), b = proj(s.r.x1 - 4, m[1], 0, K); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    }
    /* sombras reales según la hora (o tinte de noche) */
    if (st.sun !== false) {
      const sp = st.sunAt || (st.sunAt = { t: 0 }); if (now - sp.t > 60000) { sp.t = now; sp.v = solPos(new Date()); }
      const sv = sp.v;
      if (sv && sv.el > 0.04) {
        const L = 1 / Math.tan(Math.max(0.12, sv.el)), dx = -Math.sin(sv.az) * L, dy = Math.cos(sv.az) * L;
        ctx.fillStyle = `rgba(0,0,0,${(0.16 + 0.14 * Math.min(1, sv.el / 0.6)).toFixed(3)})`;
        const shadow = (r, h) => { const c = [[r.x0, r.y0], [r.x1, r.y0], [r.x1, r.y1], [r.x0, r.y1]], P = c.concat(c.map(([x, y]) => [x + dx * h, y + dy * h])); const H = hull(P).map(([x, y]) => proj(x, y, 0, K)); ctx.beginPath(); H.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.fill(); };
        for (const b of M.fps) { const h = b.secs.length ? PLATE + 12 : b.rooms.length ? PLATE + 14 : b.f.h; shadow(b.f.r, h); }
        for (const tr of CAMPUS.arboles) { const g = proj(tr[0] + dx * 14, tr[1] + dy * 14, 0, K), r = tr[2] * 0.5 * cam.scale; ctx.beginPath(); ctx.ellipse(g[0], g[1], r, r * K.sp, 0, 0, TAU); ctx.fill(); }
      } else if (sv) { ctx.fillStyle = "rgba(8,16,48,.35)"; ctx.fillRect(0, 0, S.w, S.h); }
    }
    /* andadores */
    { const wW = Math.max(2, 2.4 * UPM * cam.scale * 0.55); ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.beginPath();
      for (const [a, b] of CAMPUS.andadores) { const p = proj(CAMPUS.nodos[a].x, CAMPUS.nodos[a].y, 0, K), q = proj(CAMPUS.nodos[b].x, CAMPUS.nodos[b].y, 0, K); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); }
      ctx.strokeStyle = "rgba(18,22,18,.45)"; ctx.lineWidth = wW + 2.5; ctx.stroke(); ctx.strokeStyle = st.detail === false ? "rgba(222,214,180,.22)" : "rgba(176,170,154,.82)"; ctx.lineWidth = wW; ctx.stroke(); ctx.lineCap = "butt"; ctx.lineJoin = "miter"; } // banquetas de concreto
    if (M.stageBox) { const sb = M.stageBox; poly(rectPts(sb, 0, K), "rgba(241,192,75,.06)", "rgba(241,192,75,.35)"); const c = proj((sb.x0 + sb.x1) / 2, sb.y0 + 12, 0, K); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = "700 12px system-ui,sans-serif"; halo("Por ubicar: todavía sin edificio", c[0], c[1], "#ffd98a"); }
    /* ruta (en el suelo, debajo de los edificios) */
    if (st.teams && st.cardKind === "teams") for (const T of st.teams) { const pts = T.pts.map((p) => proj(p[0], p[1], 0.5, K)); ctx.lineJoin = "round"; ctx.lineCap = "round"; ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = 8; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); ctx.strokeStyle = T.c; ctx.lineWidth = 5; ctx.stroke(); }
    if (st.measure && st.measure.length) { const pts = st.measure.map((p) => proj(p[0], p[1], 0.6, K)); ctx.setLineDash([6, 6]); ctx.strokeStyle = "#ffe066"; ctx.lineWidth = 3; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); ctx.setLineDash([]); let acc = 0; pts.forEach((p, i) => { ctx.fillStyle = "#ffe066"; ctx.beginPath(); ctx.arc(p[0], p[1], 5, 0, TAU); ctx.fill(); if (i) { acc += dist(st.measure[i - 1], st.measure[i]) / UPM; ctx.font = "700 12px system-ui,sans-serif"; ctx.textAlign = "center"; halo(nf(Math.round(acc)) + " m", p[0], p[1] - 12, "#ffe066"); } }); }
    const R0 = st.route || st.tour;
    if (R0) {
      const pts = R0.pts.map((p) => proj(p[0], p[1], 0.5, K));
      ctx.lineJoin = "round"; ctx.lineCap = "round";
      ctx.strokeStyle = "rgba(255,255,255,.95)"; ctx.lineWidth = 9; ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke();
      ctx.strokeStyle = "#2a6fdb"; ctx.lineWidth = 5.5; ctx.stroke();
      if (motion) { ctx.setLineDash([2, 14]); ctx.lineDashOffset = -t * 28; ctx.strokeStyle = "rgba(255,255,255,.95)"; ctx.lineWidth = 3; ctx.stroke(); ctx.setLineDash([]); }
      ctx.lineCap = "butt"; ctx.lineJoin = "miter";
      const s0 = pts[0]; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(s0[0], s0[1], 7, 0, TAU); ctx.fill(); ctx.fillStyle = "#2a6fdb"; ctx.beginPath(); ctx.arc(s0[0], s0[1], 4.5, 0, TAU); ctx.fill();
    }
    const labels = [], pins = [], items = [];
    for (const b of M.fps) items.push([proj(...ctr(b.f.r), 0, K)[2], "fp", b]);
    for (const b of M.stage) items.push([proj(b.x + b.w / 2, b.y + b.d / 2, 0, K)[2], "st", b]);
    if (st.trees !== false) { if (plan.treesBase !== false) for (const tr of CAMPUS.arboles) items.push([proj(tr[0], tr[1], 0, K)[2], "tr", tr]); for (const tr of plan.trees) items.push([proj(tr.x, tr.y, 0, K)[2], "ut", tr]); }
    items.sort((a, b) => a[0] - b[0]);
    for (const [, kind, b] of items) {
      if (kind === "ut") { drawTree([b.x, b.y, 0], K, b.t); if (st.treeMode && st.treeMode.del) { const g = proj(b.x, b.y, 0, K); ctx.strokeStyle = "#ff7a66"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(g[0], g[1], 7, 0, TAU); ctx.stroke(); } continue; }
      if (kind === "tr") {
        drawTree(b, K);
        continue;
      }
      if (kind === "fp") {
        const focusFp = st.selB || (st.sel && st.sel.isSec && st.sel.fp.id) || (st.sel && st.sel.secP && st.sel.secP.fp.id) || null;
        ctx.globalAlpha = focusFp && focusFp !== b.id && !st.route && !st.tour ? 0.42 : 1;
        const f = b.f, on = st.selB === f.id, roof = hex(f.c), dest = (st.route && st.route.fp === f.id) || (st.tour && st.tour.fps.includes(f.id));
        if (b.secs.length) {
          box({ x0: f.r.x0, y0: f.r.y0, x1: f.r.x1, y1: f.r.y1, z0: 0, z1: PLATE }, mix(roof, [20, 40, 36], 0.45), K, { kind: "fp", b }, on || dest ? "#ffffff" : "rgba(120,230,190,.45)");
          const far = cam.scale < 1.5 && !exOf(b);
          const nL = labels.length; drawRooms(b.secs, K, labels, pins, exOf(b)); if (far) labels.length = nL; // de lejos: solo el nombre del edificio, encima
          if (far) { const c = proj(...ctr(f.r), PLATE + 16, K); labels.push([c[0], c[1], fpName(f.id), 0, 2]); }
          else { const fr = proj((f.r.x0 + f.r.x1) / 2, f.r.y1, 0, K), bk = proj((f.r.x0 + f.r.x1) / 2, f.r.y0, 0, K), front = fr[2] >= bk[2] ? fr : bk; labels.push([front[0], front[1] + (front === fr ? 13 : -9), fpName(f.id) + (fpSub(f.id) ? " · " + fpSub(f.id) : ""), 0, 2]); }
        } else if (!b.rooms.length) {
          box({ x0: f.r.x0, y0: f.r.y0, x1: f.r.x1, y1: f.r.y1, z0: 0, z1: f.h }, mix(roof, [40, 50, 50], 0.25), K, { kind: "fp", b }, on || dest ? "#ffffff" : "rgba(3,14,12,.7)");
          const c = proj(...ctr(f.r), f.h, K); labels.push([c[0], c[1], fpName(f.id), 0, 3]);
        } else {
          box({ x0: f.r.x0, y0: f.r.y0, x1: f.r.x1, y1: f.r.y1, z0: 0, z1: PLATE }, mix(roof, [20, 40, 36], 0.45), K, { kind: "fp", b }, on || dest ? "#ffffff" : "rgba(120,230,190,.4)");
          const r0 = b.rooms.filter((r) => r.floor === 0), r1 = b.rooms.filter((r) => r.floor === 1);
          drawRooms(r0, K, labels, pins);
          if (b.up) { drawSlab(b, K); drawRooms(r1, K, labels, pins); }
          const fr = proj((f.r.x0 + f.r.x1) / 2, f.r.y1, 0, K), bk = proj((f.r.x0 + f.r.x1) / 2, f.r.y0, 0, K), front = fr[2] >= bk[2] ? fr : bk;
          labels.push([front[0], front[1] + (front === fr ? 13 : -9), fpName(f.id) + (b.up ? " · 2 plantas" : "") + (cam.scale >= 0.9 ? "  ·  " + nf(b.n) : ""), 0, 2]);
        }
        ctx.globalAlpha = 1;
        if (st.teams && st.cardKind === "teams") { const ti = st.teams.findIndex((T) => T.bs.includes(b)); if (ti >= 0) { const c = proj(...ctr(f.r), 40, K); ctx.fillStyle = st.teams[ti].c; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(c[0], c[1] - 6, 13, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#fff"; ctx.font = "800 12px system-ui,sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("E" + (ti + 1), c[0], c[1] - 6); } }
        if (st.tour) { const i = st.tour.fps.indexOf(f.id); if (i >= 0) { const c = proj(...ctr(f.r), (b.up ? PLATE + FLOOR0 + SLAB + 30 : 40), K); ctx.fillStyle = "#2a6fdb"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(c[0], c[1] - 6, 13, 0, TAU); ctx.fill(); ctx.stroke(); ctx.fillStyle = "#fff"; ctx.font = "800 13px system-ui,sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(String(i + 1), c[0], c[1] - 6); } }
      } else {
        box({ x0: b.x, y0: b.y, x1: b.x + b.w, y1: b.y + b.d, z0: 0, z1: PLATE }, hex("#4a4128"), K, { kind: "st", b }, "rgba(241,192,75,.6)");
        drawRooms(b.rooms, K, labels, pins);
        const fr = proj(b.x + b.w / 2, b.y + b.d, 0, K);
        labels.push([fr[0], fr[1] + 13, b.name + (cam.scale >= 0.9 ? "  ·  " + nf(b.n) : ""), 0, 4]);
      }
    }
    if (st.ppl !== false) for (const [r, cx, cy, w] of pins) {
      const ppl = [...r.ppl.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4), n = ppl.length, step = Math.min(14, w / (n + 1));
      ppl.forEach(([p], i) => {
        const px = cx + (i - (n - 1) / 2) * step, py = cy - 3, isHl = st.hlPer === p;
        ctx.strokeStyle = "rgba(3,14,12,.6)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px, py - 7); ctx.stroke();
        ctx.beginPath(); ctx.arc(px, py - 9, isHl ? 5.5 : 3.8, 0, TAU); ctx.fillStyle = `hsl(${hue(p)} 80% ${isHl ? 78 : 62}%)`; ctx.fill(); ctx.strokeStyle = isHl ? "#fff" : "rgba(3,14,12,.7)"; ctx.lineWidth = isHl ? 2 : 1; ctx.stroke();
      });
    }
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    for (const s of CAMPUS.suelo) { if (cam.scale < 0.7) break; const c = proj(...ctr(s.r), 0, K); ctx.font = "600 10px system-ui,sans-serif"; halo(s.t, c[0], c[1], "rgba(230,240,235,.65)"); }
    for (const c of CAMPUS.calles) { const p = c.v ? proj((c.r.x0 + c.r.x1) / 2, lotBox.y0 + (lotBox.y1 - lotBox.y0) * 0.55, 0, K) : proj(lotBox.x0 + (lotBox.x1 - lotBox.x0) * 0.4, (c.r.y0 + c.r.y1) / 2, 0, K); ctx.font = "600 11px system-ui,sans-serif"; halo(c.t, p[0], p[1], "rgba(240,220,140,.8)"); }
    { // nombres sin encimarse: primero edificios, luego lo demás; si no caben, no se dibujan
      const placed = [], PRI = { 2: 0, 4: 1, 3: 2, 1: 3 }, free = (x0, y0, x1, y1) => !placed.some((q) => x0 < q[2] && x1 > q[0] && y0 < q[3] && y1 > q[1]);
      const put = (t, x, y, font, fill) => { ctx.font = font; const w = ctx.measureText(t).width + 6; let yy = y; for (const dy of [0, 13, -13]) { yy = y + dy; if (free(x - w / 2, yy - 8, x + w / 2, yy + 8)) { placed.push([x - w / 2, yy - 8, x + w / 2, yy + 8]); halo(t, x, yy, fill); return; } if (font.startsWith("600 10.5")) return; } };
      for (const [x, y, txt, w, k] of labels.slice().sort((a, b) => PRI[a[4]] - PRI[b[4]])) {
        if (st.lbl === false && k !== 2) continue;
        if (k === 1) put(fitText(txt, w - 6), x, y + 6, "600 10.5px system-ui,sans-serif", "#f4fffa");
        else if (k === 3) { if (cam.scale < 1.1) continue; put(txt, x, y, "600 11px system-ui,sans-serif", "#e9efe9"); }
        else if (k === 4) put(cam.scale < 0.5 ? txt.split("  ·  ")[0] : txt, x, y, "700 11.5px system-ui,sans-serif", "#ffd98a");
        else put(txt, x, y, "700 12px system-ui,sans-serif", st.mode === "real" ? "#ffffff" : "#9ff3d2");
      }
    }
    /* entrada principal y puntos útiles */
    { const g = proj(ENTRADA.x, ENTRADA.y, 0, K); drawPin(g[0], g[1], "🚶", false, "Entrada principal"); polys.push({ tag: { kind: "gate" }, pts: [[g[0] - 13, g[1] - 31], [g[0] + 13, g[1] - 31], [g[0] + 13, g[1]], [g[0] - 13, g[1]]], side: [] }); }
    if (st.pois !== false) for (const p of plan.poi) { if (p.t === "reporte" && p.estado === "resuelto") continue; const g = proj(p.x, p.y, 0, K), ty = POI[p.t] || POI.otro; drawPin(g[0], g[1], ty.e, st.selP === p.id, p.n || ty.n); polys.push({ tag: { kind: "poi", p }, pts: [[g[0] - 13, g[1] - 31], [g[0] + 13, g[1] - 31], [g[0] + 13, g[1]], [g[0] - 13, g[1]]], side: [] }); }
    if (st.devmode && fit && (st.cardKind === "dev" || st.cardKind === "gps")) { // puntos de calibración y su desvío
      for (const p of plan.geo.pts) { const w = geoTo(fit, p.lat, p.lon), a = proj(p.x, p.y, 0, K), b2 = proj(w[0], w[1], 0, K), d = dist(w, [p.x, p.y]) / UPM, c = d > 8 ? "#ff7a66" : d > 4 ? "#ffd166" : "#5ef0b4";
        ctx.strokeStyle = c; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b2[0], b2[1]); ctx.stroke(); ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(a[0], a[1] - 7); ctx.lineTo(a[0] + 6, a[1] + 4); ctx.lineTo(a[0] - 6, a[1] + 4); ctx.closePath(); ctx.fill(); }
    }
    if (st.rawOn && st.raw && st.raw.length) for (const [x, y] of st.raw) { const g = proj(x, y, 0, K); ctx.fillStyle = "rgba(255,90,90,.75)"; ctx.beginPath(); ctx.arc(g[0], g[1], 2.6, 0, TAU); ctx.fill(); }
    if (st.pathEd && st.cardKind === "paths") {
      if (st.pathEd.mode === "del") { const N = CAMPUS.nodos; ctx.strokeStyle = "rgba(255,122,102,.75)"; ctx.lineWidth = 3; ctx.setLineDash([6, 5]); ctx.beginPath(); for (const [a, b2] of CAMPUS.andadores) { const p1 = proj(N[a].x, N[a].y, 0, K), q1 = proj(N[b2].x, N[b2].y, 0, K); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(q1[0], q1[1]); } ctx.stroke(); ctx.setLineDash([]); }
      const d = st.pathEd.pts; if (d.length) { ctx.strokeStyle = "#ffe066"; ctx.lineWidth = 4; ctx.setLineDash([8, 6]); ctx.beginPath(); d.forEach((q, i) => { const g = proj(q[0], q[1], 0, K); i ? ctx.lineTo(g[0], g[1]) : ctx.moveTo(g[0], g[1]); }); ctx.stroke(); ctx.setLineDash([]); for (const q of d) { const g = proj(q[0], q[1], 0, K); ctx.fillStyle = "#ffe066"; ctx.strokeStyle = "#3a2c00"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(g[0], g[1], 5, 0, TAU); ctx.fill(); ctx.stroke(); } }
    }
    if (st.guia && st.cal && st.cal.guia) { const g = proj(st.guia.g.p[0], st.guia.g.p[1], 0, K); drawPin(g[0], g[1], "📌", true, st.guia.g.n); }
    if (st.lpPt && st.cardKind === "lp") { const g = proj(st.lpPt[0], st.lpPt[1], 0, K); drawPin(g[0], g[1], "📌", true, ""); }
    /* lugar exacto de los artículos: el elegido y los del salón abierto */
    { const keys = st.sel ? new Set(st.sel.areas ? st.sel.areas.map((a) => a.key) : [st.sel.key]) : null;
      for (const tok in plan.itp) { const on = tok === st.selI; if (!on && !(keys && keys.has((M.byTok.get(tok) || {}).a))) continue; const q = plan.itp[tok], g = proj(q.x, q.y, 0, K); drawPin(g[0], g[1], "📦", on, on ? shortDs(tok) : ""); polys.push({ tag: { kind: "item", tok }, pts: [[g[0] - 13, g[1] - 31], [g[0] + 13, g[1] - 31], [g[0] + 13, g[1]], [g[0] - 13, g[1]]], side: [] }); }
      if (st.pinPt) { const g = proj(st.pinPt[0], st.pinPt[1], 0, K); drawPin(g[0], g[1], "📌", true, "Aquí"); } }
    /* destino de la ruta */
    if (st.route) { const e = st.route.end, g = proj(e[0], e[1], 0, K), k = (Math.sin(t * 3) + 1) / 2; ctx.strokeStyle = `rgba(42,111,219,${0.9 - k * 0.6})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(g[0], g[1], 10 + k * 10, (10 + k * 10) * K.sp, 0, 0, TAU); ctx.stroke(); ctx.fillStyle = "#2a6fdb"; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(g[0], g[1], 6, 0, TAU); ctx.fill(); ctx.stroke(); }
    if (st.hl.size) {
      const k = (Math.sin(t * 3.2) + 1) / 2;
      for (const key of st.hl) {
        const r = M.rooms.get(key); if (!r || !r.box) continue; const bx = r.box, m = ctr(bx), c = proj(m[0], m[1], bx.z1, K), g = proj(m[0], m[1], 0, K);
        ctx.strokeStyle = `rgba(255,243,160,${0.9 - k * 0.7})`; ctx.lineWidth = 3; ctx.beginPath(); const rr = Math.min((CW * 0.6 + k * 20) * cam.scale * 0.8, 34 + k * 10); ctx.ellipse(g[0], g[1], rr, rr * K.sp, 0, 0, TAU); ctx.stroke();
        const by = c[1] - 26 - k * 6; ctx.fillStyle = "#ffe066"; ctx.strokeStyle = "#2a1d00"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(c[0], c[1] - 4); ctx.bezierCurveTo(c[0] - 13, by + 6, c[0] - 11, by - 12, c[0], by - 12); ctx.bezierCurveTo(c[0] + 11, by - 12, c[0] + 13, by + 6, c[0], c[1] - 4); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = "#2a1d00"; ctx.beginPath(); ctx.arc(c[0], by - 3, 3.5, 0, TAU); ctx.fill();
      }
    }
    if (st.cal || st.cardKind === "gps") for (const p of plan.geo.pts) { const g = proj(p.x, p.y, 0, K); ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#2a6fdb"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(g[0], g[1], 5, 0, TAU); ctx.fill(); ctx.stroke(); }
    const pend = (st.cal && st.cal.pt) || (st.addPoi && st.addPoi.pt);
    if (pend) {
      const g = proj(pend[0], pend[1], 0, K), k = (Math.sin(t * 4) + 1) / 2;
      ctx.strokeStyle = "#ffffff"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(g[0] - 14, g[1]); ctx.lineTo(g[0] + 14, g[1]); ctx.moveTo(g[0], g[1] - 14); ctx.lineTo(g[0], g[1] + 14); ctx.stroke();
      ctx.strokeStyle = `rgba(42,111,219,${1 - k * 0.6})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(g[0], g[1], 10 + k * 8, (10 + k * 8) * K.sp, 0, 0, TAU); ctx.stroke();
    }
    if (st.me) {
      const g = proj(st.me.x, st.me.y, 0, K), ra = Math.max(8, st.me.acc * UPM * (fit ? fit.scale : 1) * cam.scale), k = (Math.sin(t * 2.5) + 1) / 2;
      ctx.fillStyle = "rgba(42,111,219,.16)"; ctx.strokeStyle = "rgba(42,111,219,.55)"; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(g[0], g[1], ra, ra * K.sp, 0, 0, TAU); ctx.fill(); ctx.stroke();
      if (st.head != null) {
        const hv = headVec(), L = 14 * UPM, a1 = rot(hv, -0.45), a2 = rot(hv, 0.45);
        const p1 = proj(st.me.x + a1[0] * L, st.me.y + a1[1] * L, 0, K), p2 = proj(st.me.x + a2[0] * L, st.me.y + a2[1] * L, 0, K);
        const gr = ctx.createRadialGradient(g[0], g[1], 2, g[0], g[1], Math.max(20, dist(g, p1))); gr.addColorStop(0, "rgba(42,111,219,.55)"); gr.addColorStop(1, "rgba(42,111,219,0)");
        ctx.fillStyle = gr; ctx.beginPath(); ctx.moveTo(g[0], g[1]); ctx.lineTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.closePath(); ctx.fill();
      }
      ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(g[0], g[1], 9 + k * 1.5, 0, TAU); ctx.fill();
      ctx.fillStyle = "#2a6fdb"; ctx.beginPath(); ctx.arc(g[0], g[1], 6.5, 0, TAU); ctx.fill();
    }
    if (st.prev && st.prev.pos) { const g = proj(st.prev.pos[0], st.prev.pos[1], 0, K); ctx.fillStyle = "rgba(42,111,219,.25)"; ctx.beginPath(); ctx.ellipse(g[0], g[1], 18, 18 * K.sp, 0, 0, TAU); ctx.fill(); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(g[0], g[1], 10, 0, TAU); ctx.fill(); ctx.fillStyle = "#2a6fdb"; ctx.beginPath(); ctx.arc(g[0], g[1], 7, 0, TAU); ctx.fill(); }
    compass.style.transform = `rotate(${(-cam.yaw * 180) / Math.PI}deg)`;
  }
  const rot = (v, a) => [v[0] * Math.cos(a) - v[1] * Math.sin(a), v[0] * Math.sin(a) + v[1] * Math.cos(a)];
  function northVec() { if (!fit) return [0, -1]; const o = fit.o, a = geoTo(fit, o.lat, o.lon), b = geoTo(fit, o.lat + 0.0005, o.lon), L = dist(a, b) || 1; return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; }
  function headVec() { return rot(northVec(), (st.head * Math.PI) / 180); }
  const need = () => { st.dirty = true; loop(); };
  function loop() { if (!raf && !dead) raf = requestAnimationFrame(frame); }
  const live = () => (st.measure && st.measure.length) || st.exMoving || st.prev || st.nav || st.ar || cam.anim || st.hl.size || st.me || (st.cal && st.cal.pt) || (st.addPoi && st.addPoi.pt) || ((st.route || st.tour) && motion);
  function frame(now) {
    raf = 0; if (dead) return;
    if (cam.anim) stepAnim(now);
    if (st.prev) stepPreview(now); else if (st.nav) navFollow();
    if (M && stepEx()) st.dirty = true, st.exMoving = true; else st.exMoving = false;
    if (st.ar) arUpdate();
    if (st.dirty || live()) { st.dirty = false; draw(now); if (st.scalebar !== false) scaleBar(); if (st.mini0 !== false) miniMap(); else st.mini = null; }
    if (live()) raf = requestAnimationFrame(frame);
  }

  /* ---------- tarjetas ---------- */
  function hit(x, y) {
    for (let i = polys.length - 1; i >= 0; i--) { const p = polys[i]; for (const pts of [p.pts].concat(p.side)) if (inPoly(x, y, pts)) return p.tag; }
    return null;
  }
  function inPoly(x, y, pts) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
  function show(kind, html, opt) {
    const prev = st.cardKind && card.dataset.state; if (opt && opt.push && prev) st.stack.push(prev); else if (!(opt && opt.keep)) st.stack = [];
    st.cardKind = kind; card.className = "mpx-card" + (opt && opt.tall ? " tall" : ""); card.innerHTML = html; card.hidden = false;
    card.dataset.state = JSON.stringify(Object.assign({ kind }, (opt && opt.state) || {}));
    if (st.stack.length && !card.querySelector(".back")) { const ch = card.querySelector(".mpx-ch"); if (ch) ch.insertAdjacentHTML("afterbegin", `<button type="button" class="back" data-a="back" aria-label="Regresar">‹</button>`); }
    const bd = card.querySelector(".mpx-bd"); if (bd) bd.scrollTop = 0; $q(".mpx-dock").style.visibility = wide() ? "" : "hidden";
  }
  const head = (title, sub) => `<div class="mpx-ch"><div><b>${esc(title)}</b>${sub ? `<small>${sub}</small>` : ""}</div><button type="button" data-a="close" aria-label="Cerrar">✕</button></div>`;
  function back() { const s = st.stack.pop(); if (!s) return closeCard(); const o = JSON.parse(s); reopen(o); }
  function reopen(o) {
    const keep = { keep: true };
    if (o.kind === "stops") return openStops(keep);
    if (o.kind === "missing") return openMissing(keep);
    if (o.kind === "layers") return openLayers(keep);
    if (o.kind === "dev") return devCard(keep);
    if (o.kind === "trees") return treeCard(keep);
    if (o.kind === "paths") return pathCard(keep);
    if (o.kind === "facade" && o.id) return facadeCard(o.id, keep);
    if (o.kind === "walk") return walkSetup();
    if (o.kind === "lp" && o.pt) return lpCard(o.pt, keep);
    if (o.kind === "item") return itemCard(o.tok, keep);
    if (o.kind === "room") { const r = M.rooms.get(o.key); if (r) return openRoom(r, false, keep); }
    if (o.kind === "sec") { const P = M.secs.get(o.sid); if (P) return openSec(P, false, keep); }
    if (o.kind === "fp") return openFp(o.id, false, keep);
    if (o.kind === "dir") return openDir(keep);
    if (o.kind === "poi") { const p = plan.poi.find((x) => x.id === o.id); if (p) return openPoi(p, keep); }
    if (o.kind === "per") return personCard(o.per, keep);
    if (o.kind === "tour") return openTour(keep);
    closeCard();
  }
  const where = (r) => (r.secP ? `${r.secP.name} · ${fpName(r.fp.id)}` : r.fp ? fpName(r.fp.id) + (r.fp.up ? " · " + pisoTxt(r.key) : "") : "Por ubicar · " + zonaNombre(r.z));
  const fpOptions = (cur) => `<option value="">— Sin edificio (por ubicar) —</option>` + CAMPUS.edificios.map((f) => `<option value="${f.id}"${cur === f.id ? " selected" : ""}>${esc(fpName(f.id))}</option>`).join("");
  const photoStrip = (bid, label) => { const fotos = plan.fotos[bid] || []; return `<div class="mpx-ph">${opts.fotoPut ? `<button type="button" data-a="foto" data-bid="${bid}">+ Agregar foto</button>` : ""}${fotos.slice().reverse().map((p) => `<button type="button" class="th" data-ph="${esc(p.id)}" data-bid="${bid}"><img alt="Foto de ${esc(label)}" data-src="${esc(p.id)}" data-bid="${bid}"></button>`).join("")}</div>`; };

  function openSec(P, fly2, opt) {
    remember("sec", P.sid, P.name + " · " + fpName(P.fp.id));
    st.sel = P; st.selB = null; st.selP = null; need();
    if (fly2 !== false) { const m = ctr(P.box); lookAt(m[0], m[1], P.box.z1, Math.max(cam.scale, 3.2)); }
    const inf = info(P.key), ppl = [...P.ppl.entries()].sort((a, b) => b[1] - a[1]), pct = P.n ? Math.round(((P.si + P.no) / P.n) * 100) : 0;
    show("sec", head(`${SEC_ICO[P.kind] || "📍"} ${P.name}`, `${esc(fpName(P.fp.id))}${fpSub(P.fp.id) ? " · " + esc(fpSub(P.fp.id)) : ""}${P.n ? ` · ${nf(P.n)} artículos · ${pct}% revisado` : ""}`) + `
      ${P.n ? `<div class="mpx-st"><span class="ok">${nf(P.si)} presentes</span>${P.no ? `<span class="no">${nf(P.no)} no están</span>` : ""}<span>${nf(P.n - P.si - P.no)} sin revisar</span>${inf.p === 1 ? `<span class="up">Planta alta</span>` : ""}</div>` : ""}
      <div class="mpx-bd">${inf.ref ? `<div class="ref">📍 ${esc(inf.ref)}</div>` : ""}${extraHtml(inf)}${repHtml(openReports((p) => nearBox(P.box, p, 4)))}
        <h4>Fotos</h4>${photoStrip(rid(P.key), P.name)}
        <h4>Áreas del inventario aquí</h4>${P.areas.length ? P.areas.slice().sort((a, c) => c.n - a.n).map((r) => `<button type="button" class="it" data-room="${esc(r.key)}"><em style="background:${rgb(colorOf(r))}"></em><span>${esc(r.name)}</span><small>${nf(r.n)}</small></button>`).join("") : `<p style="font-size:13px;color:rgba(200,235,222,.72)">Ninguna todavía. Si un área del inventario está aquí, ábrela y en «Editar lugar» elige ${esc(P.name)}.</p>`}
        ${ppl.length ? `<h4>Resguardantes</h4>${ppl.slice(0, 20).map(([p, c]) => `<button type="button" class="it" data-per="${esc(p)}"><em style="background:hsl(${hue(p)} 80% 62%)"></em><span>${esc((M.d.pl && M.d.pl[p]) || p)}</span><small>${nf(c)}</small></button>`).join("")}` : ""}</div>
      <div class="mpx-act"><button type="button" class="blue" data-a="go">${IC.walk}Cómo llegar</button>${opts.scan && P.areas.length === 1 ? `<button type="button" class="sec" data-a="scan" data-k="${esc(P.areas[0].key)}">${IC.scan}Revisar aquí</button>` : ""}<button type="button" class="sec" data-a="sedit">${IC.edit}Datos del lugar</button><button type="button" class="sec" data-a="report">⚠️ Reportar</button>${stopBtn({ k: "sec", v: P.sid })}<button type="button" class="sec" data-a="here2">📍 Estoy aquí</button>${QRENC() && opts.link ? `<button type="button" class="sec" data-a="sign">🖨️ Letrero QR</button>` : ""}<button type="button" class="sec" data-a="share">${IC.share}Compartir</button></div>`, Object.assign({ state: { sid: P.sid } }, opt || {}));
    card.dataset.sid = P.sid; loadThumbs();
  }
  function secEdit(P) {
    const inf = info(P.key);
    show("sedit", head("Datos de " + P.name, esc(fpName(P.fp.id))) + `<div class="mpx-bd">
      <h4>Planta</h4><div class="seg2" role="group" aria-label="Planta"><button type="button" data-p="0" aria-pressed="${inf.p === 1 ? "false" : "true"}">Planta baja</button><button type="button" data-p="1" aria-pressed="${inf.p === 1 ? "true" : "false"}">Planta alta</button></div>
      <label class="fld"><span>Cómo encontrarlo</span><textarea data-v="ref" maxlength="220" placeholder="Ej.: entrando al edificio, la tercera puerta a la derecha">${esc(inf.ref || "")}</textarea></label>
      <label class="fld"><span>Encargado o a quién preguntar (opcional)</span><input type="text" maxlength="60" data-v="enc" value="${esc(inf.enc || "")}" placeholder="Ej.: Lic. Pérez, jefa de oficina"></label>
      <label class="fld"><span>Acceso (opcional)</span><input type="text" maxlength="100" data-v="acc" value="${esc(inf.acc || "")}" placeholder="Ej.: cerrado con llave, pedirla en Servicios escolares"></label>
      <label class="fld"><span>Horario (opcional)</span><input type="text" maxlength="60" data-v="h" value="${esc(inf.h || "")}" placeholder="Ej.: 7:00 a 15:00 (lunes a viernes)"></label></div>
      <div class="mpx-act"><button type="button" class="sec" data-a="back">Cancelar</button><button type="button" data-a="ssave">Guardar</button></div>`, { push: true, state: { sid: P.sid } });
    card.dataset.sid = P.sid;
  }
  function secSave() {
    const sid = card.dataset.sid, k = "s:" + sid, ref = card.querySelector('[data-v="ref"]').value.trim().slice(0, 220), p = card.querySelector("[data-p][aria-pressed=true]").dataset.p === "1" ? 1 : 0;
    const o = Object.assign({}, info(k)); if (ref) o.ref = ref; else delete o.ref; if (p) o.p = 1; else delete o.p; readExtra(o);
    if (Object.keys(o).length) plan.info[k] = o; else delete plan.info[k];
    savePlan(); rebuild(); toast("Guardado"); st.stack.pop(); const P = M.secs.get(sid); if (P) openSec(P, false, { keep: true });
  }
  /* horario: «7:00 a 15:00», «8 a 2 lunes a sábado», «diario 9-13» */
  function horario(h, now) {
    if (!h) return null; const s = norm(h).toLowerCase();
    const tm = [...s.matchAll(/(\d{1,2})(?:[:.](\d{2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?|hrs?)?/g)].map((m) => { let H = +m[1]; const M = +(m[2] || 0), ap = (m[3] || "").replace(/[^ap]/g, ""); if (ap === "p" && H < 12) H += 12; if (ap === "a" && H === 12) H = 0; return H * 60 + M; }).filter((v) => v <= 1440);
    if (tm.length < 2) return null; let a = tm[0], b = tm[1]; if (b <= a && b < 780) b += 720; if (b <= a) return null;
    const days = /diario|todos los dias|lunes a domingo/.test(s) ? [0, 1, 2, 3, 4, 5, 6] : /sab|lunes a sabado|l-s/.test(s) ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5];
    const d = now || new Date(), m = d.getHours() * 60 + d.getMinutes(), hm = (v) => `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`, hoy = days.includes(d.getDay());
    if (hoy && m >= a && m < b) return { open: true, t: `Abierto ahora · cierra a las ${hm(b)}`, warn: b - m <= 30 ? `cierra pronto, a las ${hm(b)}` : "" };
    if (hoy && m < a) return { open: false, t: `Cerrado · abre hoy a las ${hm(a)}`, warn: `ahora está cerrado; abre hoy a las ${hm(a)}` };
    const DN = ["el domingo", "el lunes", "el martes", "el miércoles", "el jueves", "el viernes", "el sábado"];
    for (let k = 1; k <= 7; k++) { const dd = (d.getDay() + k) % 7; if (days.includes(dd)) { const w = (k === 1 ? "mañana" : DN[dd]) + " a las " + hm(a); return { open: false, t: "Cerrado · abre " + w, warn: "ahora está cerrado; abre " + w }; } }
    return null;
  }
  const horaWarn = (inf) => { const o = inf && inf.h ? horario(inf.h) : null; return o && o.warn ? "Ojo: " + o.warn + "." : ""; };
  /* mi recorrido: varias paradas en el mejor orden */
  let stops = (() => { try { return (JSON.parse(localStorage.getItem("cnlp_mapa_stops") || "[]") || []).filter((x) => x && x.k && x.v != null).slice(0, 12); } catch (e) { return []; } })();
  function saveStops() { try { localStorage.setItem("cnlp_mapa_stops", JSON.stringify(stops)); } catch (e) { } stopsChip(); }
  function stopsChip() { const c = $q('[data-a="stops"]'); if (!c) return; c.hidden = !stops.length; c.textContent = `🧭 Mi recorrido (${stops.length})`; }
  function tgtOf(k, v) {
    if (k === "sec") { const P = M.secs.get(v); return P ? { target: { rect: P.fp.f.r }, name: P.name, fp: P.fp.id, sub: fpName(P.fp.id), h: info(P.key).h } : null; }
    if (k === "room") { const r = M.rooms.get(v); return r && r.fp ? { target: { rect: r.fp.f.r }, name: r.name, fp: r.fp.id, sub: fpName(r.fp.id), h: info(r.key).h } : null; }
    if (k === "fp") { const b = M.fpMap.get(v); return b ? { target: { rect: b.f.r }, name: fpName(v), fp: v, sub: "Edificio completo" } : null; }
    if (k === "poi") { const p = plan.poi.find((x) => x.id === v); return p ? { target: { pt: [p.x, p.y] }, name: p.n || (POI[p.t] || POI.otro).n, fp: null, sub: (POI[p.t] || POI.otro).n } : null; }
    return null;
  }
  const stopKey = (s) => { s = s || JSON.parse(card.dataset.state || "{}"); return s.kind === "sec" ? { k: "sec", v: s.sid } : s.kind === "room" ? { k: "room", v: s.key } : s.kind === "fp" ? { k: "fp", v: s.id } : s.kind === "poi" ? { k: "poi", v: s.id } : null; };
  const inStops = (x) => !!x && stops.some((s) => s.k === x.k && s.v === x.v);
  function toggleStop(x) {
    if (!x) return; const i = stops.findIndex((s) => s.k === x.k && s.v === x.v);
    if (i >= 0) { stops.splice(i, 1); toast("Lo quité de tu recorrido"); }
    else { if (stops.length >= 12) { toast("Tu recorrido ya tiene 12 paradas"); return; } stops.push(x); toast(`Agregado a tu recorrido (${stops.length}). Ábrelo arriba, en «Mi recorrido».`); }
    saveStops(); const b = card.querySelector('[data-a="addstop"]'); if (b) b.textContent = inStops(x) ? "✓ En mi recorrido" : "➕ Mi recorrido";
  }
  const stopBtn = (x) => `<button type="button" class="sec" data-a="addstop">${inStops(x) ? "✓ En mi recorrido" : "➕ Mi recorrido"}</button>`;
  function openStops(opt) {
    const items = stops.map((s, i) => ({ s, i, t: tgtOf(s.k, s.v) })).filter((x) => x.t);
    if (!items.length) { show("stops", head("Mi recorrido", "Todavía no tiene paradas", true) + `<div class="mpx-bd"><p>Abre un salón, edificio o punto y toca <b>➕ Mi recorrido</b>. Junta los lugares que vas a visitar y el mapa te dice en qué orden ir para caminar menos.</p></div>`, Object.assign({ push: true }, opt || {})); return; }
    const from0 = st.me && (fit || st.me.manual) ? [st.me.x, st.me.y] : null; let cur = from0; const order = [], left = items.slice();
    while (left.length) { let bi = 0, bd = Infinity; for (let i = 0; i < left.length; i++) { const r = route(cur, left[i].t.target); if (r.m < bd) { bd = r.m; bi = i; } } const x = left.splice(bi, 1)[0]; order.push(x); cur = route(cur, x.t.target).end; }
    let pts = [], total = 0, from = from0;
    for (const x of order) { const r = routeN(from, x.t.target); pts = pts.concat(pts.length ? r.pts.slice(1) : r.pts); total += r.m; from = r.end; }
    st.tour = { pts, fps: order.map((x) => x.t.fp).filter(Boolean) }; st.route = null; st.stopOrder = order.map((x) => x.s);
    const rows = order.map((x, n) => { const o = x.t.h ? horario(x.t.h) : null; return `<div class="it" style="display:flex;align-items:center;gap:10px"><span class="ico" style="background:#2a6fdb;color:#fff;font-weight:800;font-size:13px">${n + 1}</span><button type="button" data-a="stopgo" data-i="${n}" style="flex:1;text-align:left;background:none;border:0;color:inherit;font:inherit;padding:0;cursor:pointer">${esc(x.t.name)}<small style="display:block;opacity:.7">${esc(x.t.sub || "")}${o ? " · " + esc(o.open ? "abierto" : "cerrado ahora") : ""}</small></button><button type="button" data-a="stoprm" data-i="${x.i}" aria-label="Quitar ${esc(x.t.name)}" style="background:none;border:0;color:inherit;opacity:.65;font-size:16px;padding:6px;cursor:pointer">✕</button></div>`; }).join("");
    show("stops", head("Mi recorrido", `${order.length} parada${order.length === 1 ? "" : "s"} · unos ${nf(Math.round(total / 10) * 10 || 10)} m · ${Math.max(1, Math.round(total / pace() / 60))} min caminando`, true) + `<div class="mpx-bd"><p>${from0 ? "Desde donde estás" : "Desde la entrada principal"}, en el orden más corto. Toca una parada para ver cómo llegar.</p>${rows}</div>
      <div class="mpx-act"><button type="button" class="blue" data-a="stopgo" data-i="0">${IC.walk}Ir a la primera</button><button type="button" class="sec" data-a="stopshare">${IC.share}Compartir</button><button type="button" class="sec" data-a="stopsclr">Vaciar</button></div>`, Object.assign({ push: true, tall: true }, opt || {}));
    fitView(true, lotBox, true); need();
  }
  function shareStops() {
    const list = (st.stopOrder || stops).map((s) => tgtOf(s.k, s.v)).filter(Boolean);
    const txt = "Mi recorrido en CONALEP Chetumal:\n" + list.map((t, i) => `${i + 1}. ${t.name}${t.sub ? " (" + t.sub + ")" : ""}`).join("\n");
    if (navigator.share) navigator.share({ title: "Mi recorrido", text: txt }).catch(() => { }); else if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => toast("Copiado")).catch(() => { });
  }
  function readExtra(o) { for (const f of ["enc", "acc", "h"]) { const el = card.querySelector(`[data-v="${f}"]`); const v = el ? el.value.trim().slice(0, f === "acc" ? 100 : 60) : ""; if (v) o[f] = v; else delete o[f]; } }
  const extraHtml = (inf) => `${inf.h ? (() => { const o = horario(inf.h); return `<div class="ref" style="background:${o && o.open ? "rgba(49,196,141,.13)" : "rgba(255,255,255,.06)"};border-color:${o && o.open ? "rgba(49,196,141,.4)" : "rgba(255,255,255,.16)"}">🕘 ${esc(inf.h)}${o ? `<br><b>${esc(o.t)}</b>` : ""}</div>`; })() : ""}${inf.enc ? `<div class="ref" style="background:rgba(42,111,219,.14);border-color:rgba(42,111,219,.35);color:#cfe0ff">👤 ${esc(inf.enc)}</div>` : ""}${inf.acc ? `<div class="ref" style="background:rgba(255,106,106,.1);border-color:rgba(255,106,106,.3);color:#ffd0d0">🔑 ${esc(inf.acc)}</div>` : ""}`;
  const openReports = (fn) => plan.poi.filter((p) => p.t === "reporte" && p.estado !== "resuelto" && (!fn || fn(p)));
  const repHtml = (list) => list.length ? `<h4>Reportes abiertos aquí</h4>${list.map((p) => `<button type="button" class="it" data-poi="${esc(p.id)}"><span class="ico">⚠️</span><span>${esc(p.n || "Reporte")}${p.nota ? `<small>${esc(p.nota)}</small>` : ""}</span></button>`).join("")}` : "";
  const nearBox = (b, p, m) => p.x >= b.x0 - m && p.x <= b.x1 + m && p.y >= b.y0 - m && p.y <= b.y1 + m;
  const placeOptions = (r) => {
    const cur = Object.prototype.hasOwnProperty.call(plan.sec, r.key) ? plan.sec[r.key] : "auto", auto = secOf(r.key), autoTxt = auto && SEC_INDEX.get(auto) ? SEC_INDEX.get(auto).x[1] + " · " + OFICIAL[SEC_INDEX.get(auto).o].n : "por su nombre no se reconoce";
    let h = `<option value="auto"${cur === "auto" ? " selected" : ""}>Automático (${esc(autoTxt)})</option><option value=""${cur === "" ? " selected" : ""}>— Por ubicar —</option>`;
    for (const b of M.fps) {
      if (b.off) h += `<optgroup label="${esc(fpName(b.id))}${fpSub(b.id) ? " · " + esc(fpSub(b.id)) : ""}">` + b.secs.map((P) => `<option value="${P.sid}"${cur === P.sid ? " selected" : ""}>${esc(P.name)}</option>`).join("") + `<option value="f:${b.id}"${cur === "f:" + b.id ? " selected" : ""}>${esc(fpName(b.id))} (sin salón específico)</option></optgroup>`;
      else h += `<option value="f:${b.id}"${cur === "f:" + b.id ? " selected" : ""}>${esc(fpName(b.id))}</option>`;
    }
    return h;
  };
  function openRoom(r, fly2, opt) {
    remember("room", r.key, r.name);
    st.sel = r.secP || r; st.selB = null; st.selP = null; if (st.floor !== "all" && String(r.floor) !== st.floor) setFloor("all"); need();
    if (fly2 !== false && r.box) { const m = ctr(r.box); lookAt(m[0], m[1], r.box.z1, Math.max(cam.scale, r.fp ? 3 : 2.2)); }
    const ppl = [...r.ppl.entries()].sort((a, b) => b[1] - a[1]), inf = info(r.key);
    const grp = new Map(); for (const it of r.items) { const k = (it.ds || "Sin descripción").trim(); let g = grp.get(k); if (!g) grp.set(k, (g = { ds: k, n: 0, first: it })); g.n++; }
    const gl = [...grp.values()].sort((a, b) => b.n - a.n).slice(0, 40);
    show("room", head(r.name, `${esc(where(r))} · ${nf(r.n)} artículos · ${nf(r.ppl.size)} resguardante${r.ppl.size === 1 ? "" : "s"}`) + `
      <div class="mpx-st"><span class="ok">${nf(r.si)} presentes</span>${r.no ? `<span class="no">${nf(r.no)} no están</span>` : ""}<span>${nf(r.n - r.si - r.no)} sin revisar</span>${r.fp && inf.p === 1 ? `<span class="up">Planta alta</span>` : ""}</div>
      <div class="mpx-bd">${extraHtml(inf)}${r.box ? repHtml(openReports((p) => nearBox(r.box, p, 4))) : ""}${inf.ref ? `<div class="ref">📍 ${esc(inf.ref)}</div>` : r.fp ? `<p style="color:rgba(200,235,222,.7);font-size:13px">Aún no tiene referencia. Toca «Editar lugar» y escribe cómo encontrarlo (por ejemplo «segunda puerta a la izquierda, junto a las escaleras»).</p>` : ""}
        <h4>Fotos del lugar</h4>${photoStrip(rid(r.key), r.name)}
        <h4>Resguardantes en este lugar</h4>${ppl.slice(0, 30).map(([p, c]) => `<button type="button" class="it" data-per="${esc(p)}"><em style="background:hsl(${hue(p)} 80% 62%)"></em><span>${esc((M.d.pl && M.d.pl[p]) || p)}</span><small>${nf(c)}</small></button>`).join("")}${ppl.length > 30 ? `<h4>y ${ppl.length - 30} más…</h4>` : ""}
        <h4>Artículos${grp.size > gl.length ? " (los " + gl.length + " más numerosos)" : ""}</h4>${gl.map((g) => `<button type="button" class="it" data-it="${esc(g.first.k)}"><span>${esc(g.ds)}</span><small>${g.n > 1 ? "× " + nf(g.n) : "Mb. " + esc(g.first.mb || "")}</small></button>`).join("")}</div>
      <div class="mpx-act">${r.fp ? `<button type="button" class="blue" data-a="go">${IC.walk}Cómo llegar</button>` : ""}${r.secP ? `<button type="button" class="sec" data-sec="${r.secP.sid}">${SEC_ICO[r.secP.kind] || ""} ${esc(r.secP.name)}</button>` : ""}${opts.scan ? `<button type="button" class="sec" data-a="scan" data-k="${esc(r.key)}">${IC.scan}Revisar aquí</button>` : ""}${r.fp ? stopBtn({ k: "room", v: r.key }) : ""}<button type="button" class="sec" data-a="redit">${IC.edit}Editar lugar</button>${r.box ? `<button type="button" class="sec" data-a="report">⚠️ Reportar</button>` : ""}<button type="button" class="sec" data-a="share">${IC.share}Compartir</button><button type="button" class="sec" data-a="area">Abrir el área</button></div>`, Object.assign({ state: { key: r.key } }, opt || {}));
    card.dataset.key = r.key; loadThumbs();
  }
  function roomEdit(r) {
    const inf = info(r.key);
    show("redit", head("Editar lugar", esc(r.name), true) + `<div class="mpx-bd">
      <label class="fld"><span>¿En qué lugar del plano está?</span><select data-v="fp">${placeOptions(r)}</select></label>
      <h4>Planta</h4><div class="seg2" role="group" aria-label="Planta"><button type="button" data-p="0" aria-pressed="${inf.p === 1 ? "false" : "true"}">Planta baja</button><button type="button" data-p="1" aria-pressed="${inf.p === 1 ? "true" : "false"}">Planta alta</button></div>
      <label class="fld"><span>Referencia para encontrarlo</span><textarea data-v="ref" maxlength="220" placeholder="Ej.: segunda puerta a la izquierda, junto a las escaleras; puerta azul">${esc(inf.ref || "")}</textarea></label>
      <label class="fld"><span>Encargado o a quién preguntar (opcional)</span><input type="text" maxlength="60" data-v="enc" value="${esc(inf.enc || "")}" placeholder="Ej.: Lic. Pérez, jefa de oficina"></label>
      <label class="fld"><span>Acceso (opcional)</span><input type="text" maxlength="100" data-v="acc" value="${esc(inf.acc || "")}" placeholder="Ej.: cerrado con llave, pedirla en Servicios escolares"></label>
      <label class="fld"><span>Horario (opcional)</span><input type="text" maxlength="60" data-v="h" value="${esc(inf.h || "")}" placeholder="Ej.: 7:00 a 15:00 (lunes a viernes)"></label></div>
      <div class="mpx-act"><button type="button" class="sec" data-a="back">Cancelar</button><button type="button" data-a="rsave">Guardar</button></div>`, { push: true, state: { key: r.key } });
    card.dataset.key = r.key;
  }
  function roomSave() {
    const k = card.dataset.key, fp = card.querySelector('[data-v="fp"]').value, ref = card.querySelector('[data-v="ref"]').value.trim().slice(0, 220), p = card.querySelector("[data-p][aria-pressed=true]").dataset.p === "1" ? 1 : 0;
    if (fp === "auto") delete plan.sec[k]; else plan.sec[k] = fp; delete plan.room[k];
    const o = Object.assign({}, info(k)); if (ref) o.ref = ref; else delete o.ref; if (p) o.p = 1; else delete o.p; readExtra(o);
    if (Object.keys(o).length) plan.info[k] = o; else delete plan.info[k];
    savePlan(); rebuild(); updHint(); toast("Lugar guardado"); st.stack.pop(); const r = M.rooms.get(k); if (r) openRoom(r, true, { keep: true });
  }
  function closeCard() { if (st.walk) { walkCard(); return; } st.treeMode = null; st.pathEd = null; st.guia = null; if (st.cal && st.cal.guia) st.cal = null; st.lpPt = null; st.selI = null; st.pinI = null; st.pinPt = null; st.sel = null; st.selB = null; st.selP = null; st.cardKind = ""; st.stack = []; card.hidden = true; $q(".mpx-dock").style.visibility = ""; if (st.addPoi) st.addPoi = null; need(); }

  function openFp(id, editing, opt) {
    const b = M.fpMap.get(id); if (!b) return; st.selB = id; st.sel = null; st.selP = null; need();
    const f = b.f, pct = b.n ? Math.round(((b.si + b.no) / b.n) * 100) : 0;
    if (!editing) {
      const list = (fl) => b.rooms.filter((r) => r.floor === fl).sort((a, c) => a.name.localeCompare(c.name, "es")).map((r) => `<button type="button" class="it" data-room="${esc(r.key)}"><em style="background:${rgb(colorOf(r))}"></em><span>${esc(r.name)}${info(r.key).ref ? `<small>${esc(info(r.key).ref)}</small>` : ""}</span><small>${nf(r.n)}</small></button>`).join("");
      const secList = b.secs.map((P) => `<button type="button" class="it" data-sec="${P.sid}"><span class="ico">${SEC_ICO[P.kind] || "📍"}</span><span>${esc(P.name)}${info(P.key).ref ? `<small>${esc(info(P.key).ref)}</small>` : P.areas.length ? `<small>${esc(P.areas.map((a) => a.name).slice(0, 2).join(", "))}${P.areas.length > 2 ? "…" : ""}</small>` : ""}</span><small>${P.n ? nf(P.n) : ""}</small></button>`).join("");
      const extra = b.extra.map((r) => `<button type="button" class="it" data-room="${esc(r.key)}"><em style="background:${rgb(colorOf(r))}"></em><span>${esc(r.name)}</span><small>${nf(r.n)}</small></button>`).join("");
      const pl = b.off ? (() => { const fr = f.r, wd = fr.x1 - fr.x0, dp = fr.y1 - fr.y0, asp = clamp(Math.max(wd, dp) / Math.min(wd, dp), 1.5, 2.6) / (OFICIAL[b.off].s.some((x) => x[6] - x[4] < 0.25) ? 1.35 : 1); const byId = new Map(b.secs.map((P) => [P.sid, P]));
        return `<h4>Plano del edificio · toca una sección</h4><div class="mpx-plan" style="aspect-ratio:${asp.toFixed(2)}">${OFICIAL[b.off].s.map(([sid, name, kind, x0, y0, x1, y1]) => { const P = byId.get(sid); return `<button type="button" class="cell" data-sec="${sid}" style="${y1 - y0 < 0.25 ? "font-size:9.5px;" : ""}left:${(x0 * 100).toFixed(2)}%;top:${(y0 * 100).toFixed(2)}%;width:${((x1 - x0) * 100).toFixed(2)}%;height:${((y1 - y0) * 100).toFixed(2)}%;background:${rgb(colorOf(P))}" aria-label="${esc(name)}${P.n ? ", " + nf(P.n) + " artículos" : ""}"><b>${esc(name.replace(/^Aula /, "Aula\u00a0"))}</b>${P.n && y1 - y0 >= 0.25 ? `<small>${nf(P.n)}</small>` : ""}</button>`; }).join("")}</div>`; })() : "";
      show("fp", head(fpName(id) + (fpSub(id) ? " · " + fpSub(id) : ""), b.areas.length ? `${nf(b.n)} artículos en ${nf(b.areas.length)} área${b.areas.length === 1 ? "" : "s"}${b.up ? " · 2 plantas" : ""} · ${pct}% revisado` : b.secs.length ? `${b.secs.length} secciones del plano` : "Todavía no dices qué hay aquí") + `
        <div class="mpx-bd">${b.n ? `<div class="bar"><i style="width:${pct}%"></i></div>` : ""}${pl}<h4>Fotos del edificio</h4>${photoStrip(id, fpName(id))}
          ${b.secs.length ? `<h4>Secciones en orden</h4>${secList}${extra ? `<h4>Otras áreas en este edificio</h4>${extra}` : ""}` : b.rooms.length ? (b.up ? `<h4>Planta baja</h4>${list(0)}<h4>Planta alta</h4>${list(1)}` : `<h4>Lugares en este edificio</h4>${list(0)}`) : `<p>Toca «Decir qué hay aquí» y marca los grupos de áreas que están en este edificio (por ejemplo «Edificio B» o «Talleres y laboratorios»). Después puedes mover un salón suelto o ponerle planta alta desde «Editar lugar».</p>`}</div>
        <div class="mpx-act"><button type="button" class="blue" data-a="go">${IC.walk}Cómo llegar</button><button type="button" class="sec" data-a="fpedit">${IC.edit}${b.secs.length || b.rooms.length ? "Editar edificio" : "Decir qué hay aquí"}</button>${stopBtn({ k: "fp", v: id })}${opts.fotoPut ? `<button type="button" class="sec" data-a="facade">📸 Fachada</button>` : ""}${b.secs.length && QRENC() && opts.link ? `<button type="button" class="sec" data-a="sign">🖨️ Letreros QR</button>` : ""}<button type="button" class="sec" data-a="share">${IC.share}Compartir</button></div>`, Object.assign({ state: { id } }, opt || {}));
      card.dataset.fp = id; loadThumbs();
      const pad = Math.max(f.r.x1 - f.r.x0, f.r.y1 - f.r.y0) * 0.2; fitView(true, { x0: f.r.x0 - pad, y0: f.r.y0 - pad, x1: f.r.x1 + pad, y1: f.r.y1 + pad }, true);
    } else {
      const all = [...M.zonas.values()].sort((a, c) => zonaOrden(a.z) - zonaOrden(c.z)), mine = new Set(plan.asg[id] || []);
      const cur = offAt(id);
      show("fpedit", head("Editar edificio", esc((fpById.get(id) || {}).n || ""), true) + `
        <div class="mpx-bd"><label class="fld"><span>¿Qué edificio del plano oficial es?</span><select data-v="off"><option value="">Ninguno (no está en el plano)</option>${Object.entries(OFICIAL).map(([o, B]) => `<option value="${o}"${cur === o ? " selected" : ""}>${esc(B.n)}${B.sub ? " · " + esc(B.sub) : ""}${offFp(o) && offFp(o) !== id ? " (ahora en otro)" : ""}</option>`).join("")}</select></label>
          <label class="fld"><span>Nombre que se muestra (opcional)</span><input type="text" maxlength="40" data-fpname value="${esc(plan.names[id] || "")}" placeholder="${esc(cur ? OFICIAL[cur].n : f.n)}"></label>
          <h4>${cur ? "Además, grupos de áreas sin salón específico" : "Marca lo que está aquí"}</h4>${all.map((z) => { const other = M.zFp[z.z] && M.zFp[z.z] !== id ? M.zFp[z.z] : ""; return `<label class="it"><input type="checkbox" data-z="${esc(z.z)}"${mine.has(z.z) ? " checked" : ""}><span>${esc(z.name)}${other ? `<small>ahora en ${esc(fpName(other))}</small>` : ""}</span><small>${nf(z.n)}</small></label>`; }).join("")}</div>
        <div class="mpx-act"><button type="button" class="sec" data-a="back">Cancelar</button><button type="button" data-a="fpsave">Guardar</button></div>`, { push: true, state: { id } });
      card.dataset.fp = id;
    }
  }
  function saveFp(id) {
    const name = (card.querySelector("[data-fpname]") || {}).value || "", zs = [...card.querySelectorAll("[data-z]")].filter((x) => x.checked).map((x) => x.dataset.z);
    const offSel = (card.querySelector('[data-v="off"]') || {}).value || "", curOff = offAt(id);
    if (offSel !== (curOff || "")) { if (curOff) plan.bmap[curOff] = ""; if (offSel) plan.bmap[offSel] = id; }
    for (const k of Object.keys(plan.asg)) plan.asg[k] = (plan.asg[k] || []).filter((z) => !zs.includes(z));
    plan.asg[id] = zs; for (const k of Object.keys(plan.asg)) if (!plan.asg[k].length) delete plan.asg[k];
    const nm = name.trim().slice(0, 40); if (nm) plan.names[id] = nm; else delete plan.names[id];
    savePlan(); rebuild(); st.stack.pop(); openFp(id, false, { keep: true }); updHint(); toast("Edificio guardado");
  }
  function openStage(b) {
    st.sel = null; st.selB = null; need();
    show("st", head(b.name, `Por ubicar · ${nf(b.n)} artículos en ${nf(b.rooms.length)} lugar${b.rooms.length === 1 ? "" : "es"}`) + `
      <div class="mpx-bd"><label class="fld"><span>Llevar todo este grupo a</span><select data-stagez="${esc(b.z)}">${fpOptions("")}</select></label><h4>Lugares</h4>${b.rooms.map((r) => `<button type="button" class="it" data-room="${esc(r.key)}"><em style="background:${rgb(colorOf(r))}"></em><span>${esc(r.name)}</span><small>${nf(r.n)}</small></button>`).join("")}</div>`);
  }
  function personCard(pk, opt) {
    const q = M.people.get(pk); if (!q) return;
    st.hlPer = pk; st.hl = new Set(q.rooms.map(([r]) => r.key)); st.sel = null; st.selB = null;
    const rs = q.rooms.slice().sort((a, b) => b[1] - a[1]);
    show("per", head((M.d.pl && M.d.pl[pk]) || pk, `${nf(q.n)} artículos en ${rs.length} lugar${rs.length === 1 ? "" : "es"} (marcados en amarillo)`) + `
      <div class="mpx-bd"><h4>Dónde está lo que resguarda</h4>${rs.map(([r, c]) => `<button type="button" class="it" data-room="${esc(r.key)}"><em style="background:${rgb(colorOf(r))}"></em><span>${esc(r.name)}<small>${esc(where(r))}</small></span><small>${nf(c)}</small></button>`).join("")}</div>
      <div class="mpx-act"><button type="button" data-a="per" class="sec">Ver resguardante</button></div>`, Object.assign({ state: { per: pk } }, opt || {}));
    card.dataset.per = pk;
    if (rs.length > 3) fitView(true, allBox(), true); else if (rs.length && rs[0][0].box) { const m = ctr(rs[0][0].box); lookAt(m[0], m[1], rs[0][0].box.z1, Math.max(1.1, Math.min(cam.scale, 1.6))); }
    need();
  }
  /* ---------- artículo: dónde debe estar, con su lugar exacto ---------- */
  const shortDs = (tok) => { const it = M.byTok.get(tok); let d = String((it && it.ds) || "Artículo").split(/[,.;(]/)[0].trim(); if (d === d.toUpperCase()) d = d.charAt(0) + d.slice(1).toLowerCase(); return d.length > 34 ? d.slice(0, 32) + "…" : d; };
  function itemCard(tok, opt) {
    const it = M.byTok.get(tok); if (!it) return; const r = M.rooms.get(it.a == null ? "" : it.a), q = plan.itp[tok];
    st.selI = tok; st.pinI = null; st.pinPt = null; st.hlPer = it.p; st.hl = r ? new Set([r.key]) : new Set(); st.sel = r ? (r.secP || r) : null; st.selB = null; st.selP = null;
    const who = (M.d.pl && M.d.pl[it.p]) || it.p || "", fecha = q && q.t ? new Date(q.t).toLocaleDateString("es-MX", { day: "numeric", month: "short" }) : "";
    const lugar = r ? (r.fp ? where(r) : "Su área todavía no está ubicada en el mapa") : "Sin área registrada";
    show("item", head("📦 " + shortDs(tok), `Marbete ${esc(it.mb || "")}${who ? " · con " + esc(who) : ""}`) + `<div class="mpx-bd">
      <h4>Dónde debe estar</h4><div class="ref" style="background:rgba(42,111,219,.14);border-color:rgba(42,111,219,.35);color:#cfe0ff">🏫 ${esc(r ? r.name : "")}${r ? "<br>" : ""}<small>${esc(lugar)}</small></div>
      ${q ? `<div class="ref" style="background:rgba(49,196,141,.13);border-color:rgba(49,196,141,.4)">📌 <b>Lugar exacto</b>${q.p === 1 ? " · planta alta" : ""}${q.n ? "<br>" + esc(q.n) : ""}<br><small style="opacity:.7">Marcado${q.by ? " por " + esc(q.by) : ""}${fecha ? " el " + fecha : ""}</small></div>` : `<p style="font-size:13px;color:rgba(200,235,222,.75)">Todavía no tiene su lugar exacto. Márcalo una vez y cualquiera lo encuentra directo, aunque no conozca el salón.</p>`}
      ${it.ds ? `<p style="font-size:13px;opacity:.8">${esc(it.ds)}</p>` : ""}</div>
      <div class="mpx-act">${q || (r && r.fp) ? `<button type="button" class="blue" data-a="go">${IC.walk}Cómo llegar</button>` : ""}<button type="button" class="sec" data-a="pin">📌 ${q ? "Cambiar lugar exacto" : "Marcar lugar exacto"}</button>${st.me ? `<button type="button" class="sec" data-a="pinhere">📍 Está aquí mismo</button>` : ""}${r ? `<button type="button" class="sec" data-room="${esc(r.key)}">▦ Ver el salón</button>` : ""}${opts.onOpen ? `<button type="button" class="sec" data-a="ficha">Ficha</button>` : ""}</div>`, Object.assign({ state: { tok } }, opt || {}));
    if (q) lookAt(q.x, q.y, 0, Math.max(cam.scale, 2.6)); else if (r && r.box) lookAt(...ctr(r.box), 0, Math.max(cam.scale, 2.2));
    need();
  }
  function pinStart(tok, here) {
    st.selI = tok; st.pinI = tok; st.pinPt = here && st.me ? [st.me.x, st.me.y] : null;
    if (st.pinPt) return pinForm();
    const it = M.byTok.get(tok), r = it && M.rooms.get(it.a == null ? "" : it.a);
    show("pinform", head("Lugar exacto", "Toca en el mapa dónde está «" + esc(shortDs(tok)) + "»", true) + `<div class="mpx-bd"><p>Acerca el mapa a ${esc(r && r.fp ? where(r) : "su edificio")} y toca el punto exacto. Luego puedes escribir una nota, por ejemplo «junto a la ventana» o «bajo el escritorio del fondo».</p></div><div class="mpx-act"><button type="button" class="sec" data-a="back">Cancelar</button></div>`, { push: true, state: { tok } });
    if (r && r.box) lookAt(...ctr(r.box), 0, Math.max(cam.scale, 3)); need();
  }
  function pinForm() {
    const tok = st.pinI, q = Object.assign({}, plan.itp[tok] || {}), cur = st.cardKind === "pinform" && card.querySelector('[data-v="pinn"]'), cp = st.cardKind === "pinform" && card.querySelector("[data-p][aria-pressed=true]"); if (cur) q.n = cur.value; if (cp) q.p = cp.dataset.p === "1" ? 1 : 0;
    show("pinform", head("Lugar exacto", (() => { const it = M.byTok.get(tok), r = it && M.rooms.get(it.a == null ? "" : it.a), R = r && r.fp && r.fp.f.r, P = st.pinPt; if (R && P) { const d = Math.hypot(Math.max(R.x0 - P[0], 0, P[0] - R.x1), Math.max(R.y0 - P[1], 0, P[1] - R.y1)) / UPM; if (d > 6) return `⚠️ Quedó a unos ${nf(Math.round(d))} m de ${esc(fpName(r.fp.id))}. Si no es ahí, toca otra vez en el mapa.`; } return "Listo, quedó marcado 📌. ¿Algo más para encontrarlo?"; })(), true) + `<div class="mpx-bd">
      <label class="fld"><span>Nota (opcional)</span><textarea data-v="pinn" maxlength="140" placeholder="Ej.: junto a la ventana; bajo el escritorio del fondo; en el rack de arriba">${esc(q.n || "")}</textarea></label>
      <h4>Planta</h4><div class="seg2" role="group" aria-label="Planta"><button type="button" data-p="0" aria-pressed="${q.p === 1 ? "false" : "true"}">Planta baja</button><button type="button" data-p="1" aria-pressed="${q.p === 1 ? "true" : "false"}">Planta alta</button></div>
      <p style="font-size:13px;opacity:.7">¿No quedó bien? Toca otra vez en el mapa para moverlo.</p></div>
      <div class="mpx-act">${plan.itp[tok] ? `<button type="button" class="bad" data-a="pindel">Quitar</button>` : ""}<button type="button" class="sec" data-a="back">Cancelar</button><button type="button" data-a="pinsave">Guardar</button></div>`, st.cardKind === "pinform" ? { keep: true, state: { tok } } : { push: true, state: { tok } });
    need();
  }
  function pinSave(del) {
    const tok = st.pinI; if (!tok) return;
    if (del) delete plan.itp[tok];
    else { if (!st.pinPt) return; const n = (card.querySelector('[data-v="pinn"]') || {}).value || "", pb = card.querySelector("[data-p][aria-pressed=true]"); const o = { x: Math.round(st.pinPt[0] * 10) / 10, y: Math.round(st.pinPt[1] * 10) / 10, t: Date.now() }; if (n.trim()) o.n = n.trim().slice(0, 140); if (pb && pb.dataset.p === "1") o.p = 1; if (opts.user) o.by = String(opts.user).slice(0, 40); plan.itp[tok] = o; }
    savePlan(); st.pinI = null; st.pinPt = null; st.stack = []; toast(del ? "Quité el lugar exacto" : "Guardado: ya se sabe dónde va exactamente"); itemCard(tok);
  }

  /* ---------- directorio de lugares ---------- */
  function openDir(opt) {
    st.route = null; st.tour = null;
    const fps = M.fps.filter((b) => b.secs.length || b.rooms.length).sort((a, b) => fpName(a.id).localeCompare(fpName(b.id), "es", { numeric: true }));
    const empty = M.fps.filter((b) => !b.secs.length && !b.rooms.length);
    const rows = fps.map((b) => { const pct = b.n ? Math.round(((b.si + b.no) / b.n) * 100) : 0; return `<button type="button" class="bh" data-fp="${b.id}"><span class="ico" style="width:26px;height:26px;border-radius:8px;display:grid;place-items:center;background:rgba(120,230,190,.12)">🏫</span><b>${esc(fpName(b.id))}${fpSub(b.id) ? ` <small>${esc(fpSub(b.id))}</small>` : ""}</b><small>${b.n ? pct + "% revisado" : ""}</small></button>` + b.secs.map((P) => `<button type="button" class="it" data-sec="${P.sid}"><span class="ico">${SEC_ICO[P.kind] || "📍"}</span><span>${esc(P.name)}<small>${esc(info(P.key).ref || P.areas.map((a) => a.name).slice(0, 2).join(", "))}</small></span><small>${P.n ? nf(P.n) : ""}</small></button>`).join("") + b.extra.map((r) => `<button type="button" class="it" data-room="${esc(r.key)}"><em style="background:${rgb(colorOf(r))}"></em><span>${esc(r.name)}</span><small>${nf(r.n)}</small></button>`).join("") + b.rooms.slice().sort((a, c) => a.name.localeCompare(c.name, "es")).map((r) => `<button type="button" class="it" data-room="${esc(r.key)}"><em style="background:${rgb(colorOf(r))}"></em><span>${esc(r.name)}<small>${b.up ? pisoTxt(r.key) : ""}${b.up && info(r.key).ref ? " · " : ""}${esc(info(r.key).ref || "")}</small></span><small>${nf(r.n)}</small></button>`).join(""); }).join("");
    const reps = openReports(), solved = plan.poi.filter((p) => p.t === "reporte" && p.estado === "resuelto").length;
    const rec = recents().map((x) => `<button type="button" class="it" data-rk="${esc(x.k)}" data-rid="${esc(x.id)}"><span class="ico">🕘</span><span>${esc(x.t)}</span></button>`).join("");
    const pois = plan.poi.filter((p) => p.t !== "reporte").sort((a, b) => (a.t + a.n).localeCompare(b.t + b.n, "es")).map((p) => { const ty = POI[p.t] || POI.otro; return `<button type="button" class="it" data-poi="${esc(p.id)}"><span class="ico">${ty.e}</span><span>${esc(p.n || ty.n)}${p.nota ? `<small>${esc(p.nota)}</small>` : ""}</span></button>`; }).join("");
    const stg = M.stage.map((b) => `<button type="button" class="it" data-stage="${esc(b.z)}"><em style="background:#f1c04b"></em><span>${esc(b.name)}</span><small>${nf(b.rooms.length)} lugares</small></button>`).join("");
    show("dir", head("Lugares del plantel", `${nf(M.rooms.size)} áreas · ${nf(fps.length)} edificios con contenido`) + `<div class="mpx-bd">
      <div class="mpx-act" style="padding:8px 6px 4px"><button type="button" class="blue" data-a="tour">${IC.route}Ruta de revisión</button><button type="button" class="sec" data-a="poiadd">${IC.pin}Agregar punto</button><button type="button" class="sec" data-a="png">${IC.dl}Descargar plano</button></div>
      ${rec ? `<h4>Visitados hace poco</h4>${rec}` : ""}
      <h4>Reportes abiertos${reps.length ? " (" + reps.length + ")" : ""}</h4>${reps.length ? reps.map((p) => `<button type="button" class="it" data-poi="${esc(p.id)}"><span class="ico">⚠️</span><span>${esc(p.n || "Reporte")}${p.nota ? `<small>${esc(p.nota)}</small>` : ""}</span></button>`).join("") : `<p style="font-size:13px;color:rgba(200,235,222,.7)">No hay problemas reportados${solved ? " (" + solved + " resueltos)" : ""}. Para reportar uno, abre el salón y toca «Reportar».</p>`}
      <h4>Puntos útiles</h4><button type="button" class="it" data-a="gate"><span class="ico">🚶</span><span>Entrada principal<small>Sobre la avenida, junto al estacionamiento</small></span></button>${pois || `<p style="font-size:13px;color:rgba(200,235,222,.7)">Agrega baños, bebederos, escaleras, salidas o el punto de reunión con «Agregar punto».</p>`}
      ${rows ? `<h4>Edificios y sus lugares</h4>${rows}` : ""}
      ${empty.length ? `<h4>Edificios sin datos todavía</h4>${empty.map((b) => `<button type="button" class="it" data-fp="${b.id}"><span class="ico">🏚️</span><span>${esc(fpName(b.id))}</span></button>`).join("")}` : ""}
      ${stg ? `<h4>Por ubicar (sin edificio)</h4>${stg}` : ""}</div>`, Object.assign({ tall: true }, opt || {}));
  }

  /* ---------- cómo llegar ---------- */
  function goTo(kind, key) {
    let target, name, extra = [], fpid = null, center;
    if (kind === "sec") { const P = M.secs.get(key); if (!P) return; fpid = P.fp.id; target = { rect: P.fp.f.r }; name = P.name; center = ctr(P.box); extra.push(`Está en ${fpName(P.fp.id)}.`); if (info(P.key).p === 1) extra.push("Sube a la planta alta."); if (info(P.key).ref) extra.push("Referencia: " + info(P.key).ref); if (info(P.key).acc) extra.push("Acceso: " + info(P.key).acc); if (info(P.key).enc) extra.push("Pregunta por " + info(P.key).enc + "."); if (horaWarn(info(P.key))) extra.push(horaWarn(info(P.key))); }
    else if (kind === "room") { const r = M.rooms.get(key); if (!r || !r.fp) return; fpid = r.fp.id; target = { rect: r.fp.f.r }; name = r.name; center = ctr(r.box); if (r.secP) { extra.push(`Está en ${r.secP.name}, ${fpName(r.fp.id)}.`); if (info(r.secP.key).ref) extra.push("Referencia: " + info(r.secP.key).ref); } if ((r.fp.up || r.secP) && info(r.key).p === 1) extra.push("Sube a la planta alta."); if (info(r.key).ref) extra.push("Referencia: " + info(r.key).ref); if (horaWarn(info(r.key))) extra.push(horaWarn(info(r.key))); }
    else if (kind === "fp") { const b = M.fpMap.get(key); if (!b) return; fpid = key; target = { rect: b.f.r }; name = fpName(key); center = ctr(b.f.r); }
    else if (kind === "item") { const it = M.byTok.get(key); if (!it) return; const r = M.rooms.get(it.a == null ? "" : it.a), q = plan.itp[key]; if (!q && !(r && r.fp)) return; name = shortDs(key); if (q) { target = { pt: [q.x, q.y] }; center = [q.x, q.y]; } else { target = { rect: r.fp.f.r }; center = ctr(r.box); } fpid = r && r.fp ? r.fp.id : null; if (r) extra.push(`Va en ${r.name}${r.fp ? ", " + where(r) : ""}.`); if (q && q.p === 1) extra.push("Sube a la planta alta."); if (q && q.n) extra.push("Búscalo: " + q.n + "."); if (!q) extra.push("Todavía no tiene lugar exacto: búscalo dentro del salón."); }
    else if (kind === "pt") { if (!Array.isArray(key)) return; target = { pt: key }; center = key; name = "el punto marcado"; const nb = nearB(key); if (nb) extra.push(`Está ${nb.d < 2 ? "dentro de" : "junto a"} ${fpName(nb.b.id)}.`); }
    else if (kind === "poi") { const p = plan.poi.find((x) => x.id === key); if (!p) return; target = { pt: [p.x, p.y] }; name = p.n || (POI[p.t] || POI.otro).n; center = [p.x, p.y]; if (p.nota) extra.push(p.nota); }
    else return;
    const from = st.me && (fit || st.me.manual) ? [st.me.x, st.me.y] : null;
    const Name = name.charAt(0).toUpperCase() + name.slice(1);
    const r = routeN(from, target); r.fp = fpid; r.fromMe = !!from; st.route = r; st.tour = null;
    st.dest = { kind, key, target, name: Name, center, extra, fpid };
    const steps = (st.steps = indicaciones(r, Name, center, extra));
    const mins = Math.max(1, Math.round(r.m / pace() / 60));
    show("go", head("Cómo llegar a " + name, `${from ? "Desde donde estás" : "Desde la entrada principal"} · unos ${nf(Math.round(r.m / 5) * 5 || 5)} m · ${mins} min caminando`, true) + `
      <div class="mpx-bd"><ol>${steps.map((s) => `<li>${esc(s.t)}</li>`).join("")}</ol>${!from ? `<p style="font-size:13px;color:rgba(200,235,222,.7)">Con «Guiarme» el celular te va diciendo por dónde ir mientras caminas.</p>` : ""}</div>
      <div class="mpx-act"><button type="button" class="blue" data-a="navgo">${IC.walk}Guiarme</button>${st.devmode ? `<button type="button" class="sec" data-a="walkhere">⏱️ Cronometrar</button>` : ""}${motion ? `<button type="button" class="sec" data-a="preview">▶ Ver recorrido</button>` : ""}<button type="button" class="sec" data-a="back">Listo</button></div>`, { push: true, state: { kind, key } });
    const bd = bboxPts(r.pts.concat([center])); fitView(true, { x0: bd.x0 - 20, y0: bd.y0 - 20, x1: bd.x1 + 20, y1: bd.y1 + 20 }, true); need();
  }
  /* ---------- voz ---------- */
  function speak(t) {
    if (t && t.trim()) st.lastSay = t; // también se muestra escrito, por si el celular no suena
    if (!st.voice || !t) return;
    try {
      if (opts.say) { opts.say(t); return; }
      if (!window.speechSynthesis) return;
      const u = new SpeechSynthesisUtterance(t), vs = speechSynthesis.getVoices();
      const v = vs.find((x) => /^es[-_]MX/i.test(x.lang)) || vs.find((x) => /^es[-_](US|419)/i.test(x.lang)) || vs.find((x) => /^es/i.test(x.lang));
      u.lang = (v && v.lang) || "es-MX"; if (v) u.voice = v; u.rate = 1.03; u.volume = 1;
      // en Android, cancelar y hablar en el mismo instante a veces se queda callado: se espera un momento
      if (speechSynthesis.speaking || speechSynthesis.pending) { speechSynthesis.cancel(); setTimeout(() => { try { speechSynthesis.speak(u); } catch (e) { } }, 120); } else speechSynthesis.speak(u);
      if (speechSynthesis.paused) speechSynthesis.resume();
    } catch (e) {}
  }
  /* el iPhone solo deja hablar si la primera frase sale de un toque: se "despierta" la voz con el primer toque del mapa */
  let voiceReady = false;
  function voiceUnlock() { if (voiceReady || !window.speechSynthesis) return; voiceReady = true; try { const u = new SpeechSynthesisUtterance(" "); u.volume = 0; u.lang = "es-MX"; speechSynthesis.speak(u); speechSynthesis.getVoices(); } catch (e) { } }
  function voiceTest() { const was = st.voice; st.voice = true; speak("Hola. Así suena la guía por voz del mapa."); st.voice = was; if (!window.speechSynthesis) toast("Este navegador no tiene voz. Prueba con Chrome o Safari."); }
  const buzz = (p) => { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} };

  /* ---------- recorrido en 3D: la cámara vuela por la ruta ---------- */
  function centerOn(x, y, z, scale) {
    const K = cs(), dx = x - ccx, dy = y - ccy, xr = dx * K.c - dy * K.s, yr = dx * K.s + dy * K.c, P = viewPad();
    cam.scale = scale; cam.tx = -xr * scale + (P.l - P.r) / 2; cam.ty = -(yr * K.sp - (z || 0) * K.cp) * scale + (P.t - P.b) / 2 + S.h * 0.08;
  }
  const angTo = (a, b) => { let d = b - a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
  const yawFor = (v) => Math.atan2(-v[0], -v[1]); // la dirección v queda hacia arriba de la pantalla
  function along(P, dd) { let acc = 0; for (let i = 1; i < P.length; i++) { const L = dist(P[i - 1], P[i]); if (acc + L >= dd) { const u = L ? (dd - acc) / L : 0; return { p: [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * u, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * u], seg: i - 1, v: [P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]] }; } acc += L; } const n = P.length; return { p: P[n - 1], seg: n - 2, v: [P[n - 1][0] - P[n - 2][0], P[n - 1][1] - P[n - 2][1]] }; }
  function preview() {
    if (!st.route || !motion) return; const P = st.route.pts; let L = 0; for (let i = 1; i < P.length; i++) L += dist(P[i - 1], P[i]);
    st.prev = { t0: performance.now() + 400, dur: clamp((L / UPM / 14) * 1000, 6000, 16000), L, said: -1, pos: P[0] }; cam.anim = null; st.follow = false;
    fly({ pitch: 1.02, yaw: yawFor([P[1][0] - P[0][0], P[1][1] - P[0][1]]), scale: 3.2 }, 400); speak(st.steps && st.steps[0] ? st.steps[0].t : ""); st.prev.said = 0;
    const btn = card.querySelector('[data-a="preview"]'); if (btn) btn.textContent = "■ Detener";
  }
  function stopPreview(done) {
    if (!st.prev) return; st.prev = null; const btn = card.querySelector('[data-a="preview"]'); if (btn) btn.textContent = "▶ Ver recorrido";
    if (done && st.steps) { const last = st.steps.filter((s) => s.at === st.route.pts.length - 1).map((s) => s.t).join(" "); speak(last); buzz([40, 60, 40]); }
    if (st.route) { const bd = bboxPts(st.route.pts.concat(st.dest ? [st.dest.center] : [])); fly(Object.assign(fitTo({ x0: bd.x0 - 20, y0: bd.y0 - 20, x1: bd.x1 + 20, y1: bd.y1 + 20 }, cam.yaw, PITCH3)), 700); }
  }
  function stepPreview(now) {
    const pv = st.prev; if (!pv || cam.anim) return; const u = clamp((now - pv.t0) / pv.dur, 0, 1), e = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
    const a = along(st.route.pts, e * pv.L); pv.pos = a.p;
    cam.yaw += angTo(cam.yaw, yawFor(a.v)) * 0.07; cam.pitch += (1.02 - cam.pitch) * 0.1; centerOn(a.p[0], a.p[1], 0, cam.scale + (3.2 - cam.scale) * 0.1);
    const near = a.seg + 1; if (st.steps) for (const s of st.steps) if (s.at > pv.said && s.at <= near && s.at < st.route.pts.length - 1 && dist(a.p, st.route.pts[s.at]) < 10 * UPM) { pv.said = s.at; speak(s.t); buzz(25); }
    if (u >= 1) stopPreview(true);
  }

  /* ---------- navegación paso a paso con GPS ---------- */
  function navStart() {
    if (!st.dest) return; stopPreview();
    if (!geoOk()) { toast("Este navegador no da la ubicación"); return; }
    if (!fit) { gpsCard("Para guiarte mientras caminas, primero enséñale al mapa dónde está la escuela (solo una vez, para todos)."); return; }
    startCompass(); st.follow = false; st.nav = { k: 1, said: -1, arrived: false }; startTrack();
    if (st.me) navRoute(true); else navCard("Buscando tu ubicación…");
  }
  function navRoute(first) {
    const d = st.dest, r = routeN([st.me.x, st.me.y], d.target); r.fp = d.fpid; r.fromMe = true; st.route = r;
    st.steps = indicaciones(r, d.name, d.center, d.extra); st.nav.k = 1; st.nav.said = 0; st.nav.off = 0;
    speak((first ? "" : "Recalculando. ") + st.steps[0].t); navCard();
  }
  function navTick() {
    const N = st.nav; if (!N || !st.me || N.arrived) return;
    if (!st.route || !st.route.fromMe) return navRoute(true);
    const me = [st.me.x, st.me.y], P = st.route.pts, end = P[P.length - 1];
    if (dist(me, end) < 8 * UPM) return navArrive();
    let best = Infinity, seg = 0;
    for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, u = L2 ? clamp(((me[0] - a[0]) * (b[0] - a[0]) + (me[1] - a[1]) * (b[1] - a[1])) / L2, 0, 1) : 0, d = dist(me, [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); if (d < best) { best = d; seg = i - 1; } }
    N.k = Math.max(N.k, seg + 1);
    if (best > Math.max(18, (st.me.acc || 10) * 1.3) * UPM) { N.off = (N.off || 0) + 1; if (N.off >= 3) return navRoute(false); } else N.off = 0;
    for (const s of st.steps) if (s.at > N.said && s.at < P.length - 1 && s.at <= N.k && dist(me, P[s.at]) < 12 * UPM) { N.said = s.at; speak(s.t); buzz(60); }
    navCard();
  }
  function navArrive() {
    const N = st.nav; N.arrived = true; const d = st.dest, last = st.steps.filter((s) => s.at === st.route.pts.length - 1).map((s) => s.t);
    speak("Llegaste. " + last.join(" ")); buzz([80, 60, 80, 60, 160]);
    show("navok", head("Llegaste", esc(d.name)) + `<div class="mpx-bd">${last.map((t) => `<p>${esc(t)}</p>`).join("")}</div><div class="mpx-act"><button type="button" data-a="navend">Terminar</button></div>`, { keep: true });
    if (st.ar) arClose();
  }
  function navNext() {
    const N = st.nav, P = st.route ? st.route.pts : null; if (!N || !P || !st.steps) return null;
    const nx = st.steps.find((s) => s.at >= N.k && s.at > N.said) || st.steps[st.steps.length - 1], me = st.me ? [st.me.x, st.me.y] : P[0];
    const to = P[Math.min(nx.at, P.length - 1)], dNext = dist(me, to) / UPM; let rem = dist(me, P[Math.min(N.k, P.length - 1)]); for (let i = N.k + 1; i < P.length; i++) rem += dist(P[i - 1], P[i]);
    const icon = /derecha/.test(nx.t) ? "↱" : /izquierda/.test(nx.t) ? "↰" : /vuelta/.test(nx.t) ? "↶" : nx.at >= P.length - 1 ? "◎" : "↑";
    return { s: nx, to, dNext, rem: rem / UPM, icon };
  }
  function navCard(msg) {
    if (st.cardKind && !["nav", "go"].includes(st.cardKind)) return;
    const x = navNext();
    show("nav", head("Guiándote a " + (st.dest ? st.dest.name : ""), x ? `Faltan unos ${nf(Math.max(5, Math.round(x.rem / 5) * 5))} m · ${Math.max(1, Math.round(x.rem / pace() / 60))} min` : esc(msg || "")) +
      (x ? `<div class="mpx-nav"><i>${x.icon}</i><div><b>${esc(x.s.t)}</b><small>${x.s.at >= st.route.pts.length - 1 ? "" : "en " + nf(Math.max(1, Math.round(x.dNext))) + " m"}</small></div></div>` : `<div class="mpx-bd"><p>${esc(msg || "")}</p></div>`) +
      `<div class="mpx-act"><button type="button" class="blue" data-a="ar">📷 Cámara</button><button type="button" class="sec" data-a="voice">${st.voice ? "🔊 Voz" : "🔇 Sin voz"}</button><button type="button" class="sec" data-a="navend">Terminar</button></div>`, { keep: true });
  }
  function navEnd() { st.nav = null; if (st.ar) arClose(); try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {} st.route = null; closeCard(); fly({ pitch: PITCH3 }, 400); }
  function navFollow() {
    if (!st.nav || !st.me || st.prev || cam.anim || drag || pinch) return;
    const P = st.route && st.route.pts, k = st.nav.k; if (!P || !P[k]) return;
    const v = [P[k][0] - st.me.x, P[k][1] - st.me.y]; if (Math.hypot(v[0], v[1]) > 1) cam.yaw += angTo(cam.yaw, yawFor(v)) * 0.08;
    cam.pitch += (1.05 - cam.pitch) * 0.08; centerOn(st.me.x, st.me.y, 0, cam.scale + (3 - cam.scale) * 0.08);
  }

  /* ---------- cámara con flecha (realidad aumentada) ---------- */
  async function arOpen() {
    if (!st.nav) navStart(); if (!st.nav) return;
    const v = arEl.querySelector("video");
    try { st.ar = { stream: await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false }) }; v.srcObject = st.ar.stream; await v.play().catch(() => {}); }
    catch (e) { st.ar = null; toast("No se pudo abrir la cámara. Revisa el permiso."); return; }
    arEl.hidden = false; loop();
  }
  function arClose() { if (st.ar && st.ar.stream) st.ar.stream.getTracks().forEach((t) => t.stop()); st.ar = null; arEl.hidden = true; }
  function arUpdate() {
    if (!st.ar) return; const x = navNext(), hud = arEl.querySelector(".hud"), warn = arEl.querySelector(".warn"), dst = arEl.querySelector(".dst"), arr = arEl.querySelector(".arr");
    if (!st.me || !x) { warn.hidden = false; warn.textContent = "Buscando tu ubicación…"; return; }
    hud.querySelector("b").textContent = x.s.t; hud.querySelector("small").textContent = `Faltan unos ${nf(Math.max(5, Math.round(x.rem / 5) * 5))} m para ${st.dest ? st.dest.name : "llegar"}`;
    dst.textContent = x.s.at >= st.route.pts.length - 1 ? nf(Math.max(1, Math.round(x.rem))) + " m" : nf(Math.max(1, Math.round(x.dNext))) + " m";
    if (st.head == null) { warn.hidden = false; warn.textContent = "Mueve el celular haciendo un 8 en el aire para activar la brújula."; arr.style.transform = "rotateX(58deg)"; return; }
    warn.hidden = true; const hv = headVec(), tv = [x.to[0] - st.me.x, x.to[1] - st.me.y];
    const a = (Math.atan2(hv[0] * tv[1] - hv[1] * tv[0], hv[0] * tv[0] + hv[1] * tv[1]) * 180) / Math.PI;
    arr.style.transform = `rotateX(58deg) rotateZ(${a.toFixed(1)}deg)`;
  }

  /* ---------- dónde hay cierto tipo de artículo ---------- */
  function setFilt(q) {
    if (!q) { st.filt = null; need(); closeCard(); return; }
    const qq = norm(q), cnt = new Map(); let tot = 0;
    for (const r of M.rooms.values()) { let c = 0; for (const it of r.items) if (nds(it).includes(qq)) c++; if (!c) continue; tot += c; cnt.set(r.key, c); if (r.secP) cnt.set(r.secP.key, (cnt.get(r.secP.key) || 0) + c); }
    st.filt = { q: qq, cnt, max: Math.max(1, ...cnt.values()), tot };
    const rows = [...M.rooms.values()].filter((r) => cnt.get(r.key)).sort((a, b) => cnt.get(b.key) - cnt.get(a.key));
    show("filt", head(`Dónde hay «${q.toLowerCase()}»`, `${nf(tot)} en ${nf(rows.length)} lugar${rows.length === 1 ? "" : "es"} · más intenso = más cantidad`) + `<div class="mpx-bd">${rows.slice(0, 60).map((r) => `<button type="button" class="it" data-room="${esc(r.key)}"><em style="background:${rgb(colorOf(r))}"></em><span>${esc(r.name)}<small>${esc(where(r))}</small></span><small>${nf(cnt.get(r.key))}</small></button>`).join("")}</div>
      <div class="mpx-act"><button type="button" class="sec" data-a="filtx">Quitar filtro</button></div>`, { tall: true, state: { q } });
    fitView(true, lotBox, true); need();
  }

  /* ---------- lo que el mapa nota (análisis automático) ---------- */
  function insights() {
    const out = [], pend = (x) => x.n - x.si - x.no, rooms = [...M.rooms.values()], placed = rooms.filter((r) => r.fp), tot = rooms.reduce((s, r) => s + r.n, 0), rev = rooms.reduce((s, r) => s + r.si + r.no, 0);
    out.push({ i: "📊", t: `Avance general: ${tot ? Math.round((rev / tot) * 100) : 0}% revisado`, s: `${nf(rev)} de ${nf(tot)} artículos`, a: "" });
    const bl = M.fps.filter((b) => b.n >= 15).map((b) => ({ b, p: (b.si + b.no) / b.n })).sort((a, c) => a.p - c.p);
    if (bl.length) out.push({ i: "🐢", t: `El más atrasado: ${fpName(bl[0].b.id)}`, s: `${Math.round(bl[0].p * 100)}% revisado · ${nf(pend(bl[0].b))} sin revisar`, a: `fp:${bl[0].b.id}` });
    if (bl.length > 1) { const best = bl[bl.length - 1]; out.push({ i: "🏆", t: `El más avanzado: ${fpName(best.b.id)}`, s: `${Math.round(best.p * 100)}% revisado`, a: `fp:${best.b.id}` }); }
    const miss = rooms.filter((r) => r.no).sort((a, c) => c.no - a.no).slice(0, 3);
    for (const r of miss) out.push({ i: "❗", t: `${nf(r.no)} no están en ${r.name}`, s: where(r), a: `room:${r.key}` });
    const big = rooms.filter((r) => pend(r) > 0).sort((a, c) => pend(c) - pend(a))[0];
    if (big) out.push({ i: "🎯", t: `Donde más falta revisar: ${big.name}`, s: `${nf(pend(big))} sin revisar · ${where(big)}`, a: `room:${big.key}` });
    const old = plan.poi.filter((p) => p.t === "reporte" && p.estado !== "resuelto" && p.creado && Date.now() - p.creado > 7 * 864e5);
    if (old.length) out.push({ i: "⏰", t: `${old.length} reporte${old.length === 1 ? "" : "s"} con más de una semana abierto${old.length === 1 ? "" : "s"}`, s: old.slice(0, 2).map((p) => p.n || "Reporte").join(", "), a: `poi:${old[0].id}` });
    const unpl = rooms.filter((r) => !r.fp); if (unpl.length) out.push({ i: "📦", t: `${nf(unpl.length)} áreas sin lugar en el mapa`, s: `${nf(unpl.reduce((s, r) => s + r.n, 0))} artículos · ubícalas en su salón`, a: "stage" });
    const bare = [...M.secs.values()].filter((P) => !info(P.key).ref && !(plan.fotos[rid(P.key)] || []).length).length;
    if (bare) out.push({ i: "📝", t: `${nf(bare)} salones sin referencia ni foto`, s: "Agrégalas para que nadie se pierda", a: "" });
    const spread = [...M.people.values()].map((q) => ({ q, b: new Set(q.rooms.map(([r]) => (r.fp ? r.fp.id : "?"))).size })).sort((a, c) => c.b - a.b)[0];
    if (spread && spread.b >= 3) out.push({ i: "🧭", t: `${(M.d.pl && M.d.pl[spread.q.k]) || spread.q.k} tiene bienes en ${spread.b} edificios`, s: "Toca para ver dónde", a: `per:${spread.q.k}` });
    return out;
  }
  function openInsights(opt) {
    st.route = null; st.tour = null; const L = insights();
    show("ins", head("✨ Lo que el mapa nota", "Se calcula solo con el inventario y el plano") + `<div class="mpx-bd">${L.map((x, i) => `<button type="button" class="it" data-ins="${i}"><span class="ico">${x.i}</span><span>${esc(x.t)}<small>${esc(x.s)}</small></span></button>`).join("")}
      <h4>Herramientas</h4><button type="button" class="it" data-a="missing"><span class="ico">🔎</span><span>Buscar lo que no está<small>Ruta por los lugares con artículos marcados «No está»</small></span></button><button type="button" class="it" data-a="teams"><span class="ico">👥</span><span>Repartir la revisión entre varias personas<small>Cada quien con su ruta y su lista</small></span></button>
      <button type="button" class="it" data-a="measure"><span class="ico">📏</span><span>Medir una distancia<small>Toca dos o más puntos del mapa</small></span></button>
      <button type="button" class="it" data-a="sun"><span class="ico">${st.sun === false ? "🌑" : "☀️"}</span><span>Sombras del sol ${st.sun === false ? "apagadas" : "según la hora real"}<small>Toca para ${st.sun === false ? "encender" : "apagar"}</small></span></button></div>`, Object.assign({ tall: true }, opt || {}));
    card._ins = L;
  }

  /* ---------- repartir la revisión entre varias personas ---------- */
  const QRENC = () => (typeof QR !== "undefined" ? QR : window.QR || null); // codificador QR de la app o del portal
  const TEAM_C = ["#2a6fdb", "#e0457b", "#1fbf84", "#f1a33c", "#8b5cf6", "#06b6d4"];
  function teams(k) {
    const pend = (x) => x.n - x.si - x.no;
    const bl = M.fps.filter((b) => b.areas.some((r) => pend(r) > 0)); if (!bl.length) { toast("No hay pendientes en los edificios ubicados"); return; }
    const order = [], left = bl.slice(); let cur = null;
    while (left.length) { let bi = 0, bd = Infinity; for (let i = 0; i < left.length; i++) { const r = route(cur, { rect: left[i].f.r }); if (r.m < bd) { bd = r.m; bi = i; } } const b = left.splice(bi, 1)[0]; order.push(b); cur = route(cur, { rect: b.f.r }).end; }
    const units = []; for (const b of order) { const us = b.secs.length ? b.secs.filter((P) => pend(P) > 0) : []; const loose = b.areas.filter((r) => !r.secP && pend(r) > 0); for (const P of us) units.push({ b, key: P.key, name: P.name, w: pend(P), sec: P.sid }); for (const r of loose) units.push({ b, key: r.key, name: r.name, w: pend(r), room: r.key }); }
    k = Math.max(1, Math.min(k, units.length)); const total = units.reduce((s, u) => s + u.w, 0), groups = []; let g = [], acc = 0;
    units.forEach((u, i) => { g.push(u); acc += u.w; const leftU = units.length - i - 1, leftG = k - groups.length - 1; if (leftG > 0 && (acc >= (total / k) * (groups.length + 1) || leftU === leftG)) { groups.push(g); g = []; } });
    if (g.length) groups.push(g);
    st.teams = groups.map((G, i) => { let pts = [], from = null; const bs = []; for (const u of G) if (!bs.includes(u.b)) bs.push(u.b); for (const b of bs) { const r = route(from, { rect: b.f.r }); pts = pts.concat(from ? r.pts.slice(1) : r.pts); from = r.end; } return { c: TEAM_C[i % TEAM_C.length], G, bs, pts, w: G.reduce((s, u) => s + u.w, 0) }; });
    st.route = null; st.tour = null;
    const rows = st.teams.map((T, i) => `<div class="bh" style="border-left:5px solid ${T.c}"><b>Equipo ${i + 1}</b><small>${nf(T.w)} por revisar · ${T.G.length} lugar${T.G.length === 1 ? "" : "es"}</small></div>${T.bs.map((b) => `<p style="margin:4px 8px;font-size:13px"><b>${esc(fpName(b.id))}:</b> ${esc(T.G.filter((u) => u.b === b).map((u) => u.name).join(", "))}</p>`).join("")}<div class="mpx-act" style="padding:4px 6px 8px"><button type="button" class="sec" data-team="${i}">${IC.share}Mandar al equipo ${i + 1}</button></div>`).join("");
    show("teams", head("Repartir la revisión", `${nf(total)} artículos pendientes en ${units.length} lugares`) + `<div class="mpx-bd"><h4>¿Entre cuántas personas?</h4><div class="seg2">${[2, 3, 4, 5, 6].map((n) => `<button type="button" data-tk="${n}" aria-pressed="${n === k ? "true" : "false"}">${n}</button>`).join("")}</div><p style="font-size:13px;color:rgba(200,235,222,.75)">Cada equipo recibe lugares cercanos entre sí y una carga parecida. Las rutas se ven en el mapa con su color.</p>${rows}</div>`, { tall: true, push: st.cardKind === "ins", keep: st.cardKind === "teams" });
    fitView(true, lotBox, true); need();
  }
  async function shareTeam(i) {
    const T = st.teams && st.teams[i]; if (!T) return;
    const txt = `Revisión de inventario — Equipo ${i + 1} (${nf(T.w)} artículos)\n` + T.bs.map((b, j) => `${j + 1}. ${fpName(b.id)}: ${T.G.filter((u) => u.b === b).map((u) => u.name).join(", ")}`).join("\n") + (opts.link ? `\nMapa: ${opts.link("fp", T.bs[0].id)}` : "");
    try { if (navigator.share) { await navigator.share({ title: "Equipo " + (i + 1), text: txt }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(txt); toast("Lista copiada. Pégala en WhatsApp."); } catch (e) { toast("No se pudo copiar"); }
  }

  /* ---------- medir distancias ---------- */
  function measureCard() {
    const P = st.measure || []; let m = 0; for (let i = 1; i < P.length; i++) m += dist(P[i - 1], P[i]); m /= UPM;
    show("measure", head("📏 Medir distancia", P.length < 2 ? "Toca en el mapa el punto de inicio y luego el siguiente" : `${nf(Math.round(m))} m en línea recta · unos ${Math.max(1, Math.round(m / pace() / 60))} min caminando`) + `<div class="mpx-act"><button type="button" class="sec" data-a="mclear">Empezar de nuevo</button><button type="button" data-a="mdone">Listo</button></div>`, { keep: true });
    need();
  }

  /* ---------- letreros con QR para las puertas ---------- */
  function qrSvg(text) {
    if (!QRENC()) return ""; let q; try { q = QRENC().encode(text, "M"); } catch (e) { return ""; }
    const n = q.getModuleCount(), m = 4; let d = ""; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c + m} ${r + m}h1v1h-1z`;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 2 * m} ${n + 2 * m}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
  }
  function printSigns(list) {
    if (!QRENC() || !opts.link) { toast("No se pueden hacer letreros aquí"); return; }
    let el = document.getElementById("mpx-print"); if (!el) { el = document.createElement("div"); el.id = "mpx-print"; document.body.appendChild(el); }
    const css = `<style>#mpx-print{display:none}@media print{body>*:not(#mpx-print){display:none!important}#mpx-print{display:block!important;color:#000;background:#fff;font-family:system-ui,Arial,sans-serif}#mpx-print .pg{page-break-after:always;break-after:page;height:96vh;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:14px}#mpx-print .pg:last-child{page-break-after:auto}#mpx-print h1{font-size:64pt;margin:0;line-height:1}#mpx-print h2{font-size:24pt;margin:0;font-weight:600}#mpx-print .q{width:9cm;height:9cm}#mpx-print p{font-size:15pt;margin:0;max-width:16cm}#mpx-print small{font-size:11pt;color:#444}@page{size:letter;margin:1.2cm}}</style>`;
    el.innerHTML = css + list.map((P) => { const inf = info(P.key); return `<div class="pg"><h2>CONALEP Chetumal · ${esc(fpName(P.fp.id))}</h2><h1>${esc(P.name)}</h1>${inf.enc ? `<p>Encargado: ${esc(inf.enc)}</p>` : ""}<div class="q">${qrSvg(opts.link("sec", P.sid) + "&aqui=1")}</div><p><b>Escanea con la cámara</b> para ver qué hay aquí, quién lo resguarda y cómo llegar a cualquier lugar desde este punto.</p><small>Mapa del plantel · Servicios Administrativos</small></div>`; }).join("");
    setTimeout(() => { try { window.print(); } catch (e) { toast("No se pudo abrir la impresión"); } }, 80);
  }
  /* «estoy aquí» sin GPS: por el letrero de la puerta o eligiendo el lugar */
  /* al escanear el letrero QR de una puerta sabemos exactamente dónde estás: si el GPS ya tiene permiso, esa lectura
     se guarda como punto de referencia y el mapa se afina para todos (uno por lugar, se reemplaza con el más nuevo) */
  async function autoCal(kind, key) {
    if (!geoOk() || !st.me || !st.me.manual) return;
    try { if (!navigator.permissions) return; const ps = await navigator.permissions.query({ name: "geolocation" }); if (ps.state !== "granted") return; } catch (e) { return; }
    const x = st.me.x, y = st.me.y;
    try {
      const g = await sample(15000); if (!g || g.acc > 12) return;
      const id = kind + ":" + key, pts = plan.geo.pts.filter((p) => p.src !== id);
      pts.push({ lat: +g.lat.toFixed(7), lon: +g.lon.toFixed(7), x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, acc: Math.round((g.acc + 4) * 10) / 10, at: Date.now(), auto: 1, src: id });
      const manual = pts.filter((p) => !p.auto), auto = pts.filter((p) => p.auto).slice(-40); plan.geo.pts = manual.slice(-30).concat(auto);
      savePlan(); toast("📡 Gracias: tu ubicación afinó el mapa para todos");
    } catch (e) { }
  }
  function setHere(kind, key, quiet) {
    let c = null, nm = ""; if (kind === "sec") { const P = M.secs.get(key); if (P) { c = ctr(P.box); nm = P.name; } } else if (kind === "fp") { const b = M.fpMap.get(key); if (b) { c = ctr(b.f.r); nm = fpName(key); } } else if (kind === "room") { const r = M.rooms.get(key); if (r && r.box) { c = ctr(r.box); nm = r.name; } }
    if (!c) return false; st.me = { x: c[0], y: c[1], acc: 3, manual: true, at: Date.now() }; nearest(); if (!quiet) toast(`Listo: estás en ${nm}. Las rutas saldrán de aquí.`); need(); return true;
  }

  /* ruta de revisión: edificios con artículos sin revisar, en el orden más corto desde la entrada */
  function openTour(opt) {
    const pend = M.fps.filter((b) => b.areas.some((r) => r.n - r.si - r.no > 0));
    if (!pend.length) { show("tour", head("Ruta de revisión", "No hay pendientes en los edificios ubicados", true) + `<div class="mpx-bd"><p>Todo lo que está ubicado en el mapa ya se revisó. Si faltan áreas, ubícalas primero en sus edificios.</p></div>`, Object.assign({ push: true }, opt || {})); return; }
    const order = [], left = pend.slice(); let cur = null;
    while (left.length) { let bi = 0, bd = Infinity; for (let i = 0; i < left.length; i++) { const r = route(cur, { rect: left[i].f.r }); if (r.m < bd) { bd = r.m; bi = i; } } const b = left.splice(bi, 1)[0]; order.push(b); cur = nearRect(b.f.r, ctr(b.f.r)); cur = route(cur, { rect: b.f.r }).end; }
    let pts = [], total = 0, from = null;
    for (const b of order) { const r = route(from, { rect: b.f.r }); pts = pts.concat(from ? r.pts.slice(1) : r.pts); total += r.m; from = r.end; }
    st.tour = { pts, fps: order.map((b) => b.id) }; st.route = null;
    const rows = order.map((b, i) => { const p = b.areas.reduce((s, r) => s + (r.n - r.si - r.no), 0), rr = b.areas.filter((r) => r.n - r.si - r.no > 0).length; return `<button type="button" class="it" data-fp="${b.id}"><span class="ico" style="background:#2a6fdb;color:#fff;font-weight:800;font-size:13px">${i + 1}</span><span>${esc(fpName(b.id))}<small>${nf(rr)} lugar${rr === 1 ? "" : "es"} con pendientes</small></span><small>${nf(p)} sin revisar</small></button>`; }).join("");
    show("tour", head("Ruta de revisión", `${order.length} edificio${order.length === 1 ? "" : "s"} · unos ${nf(Math.round(total / 10) * 10)} m caminando · ${Math.max(1, Math.round(total / pace() / 60))} min`, true) + `<div class="mpx-bd"><p>Empieza en la entrada y sigue los números. Así recorres todo lo que falta revisar sin regresar de más.</p>${rows}</div>`, Object.assign({ push: true, tall: true }, opt || {}));
    fitView(true, lotBox, true); need();
  }

  /* buscar lo que no está: ruta por los edificios con artículos marcados «No está», con su lugar exacto si lo tienen */
  function openMissing(opt) {
    const bs = M.fps.filter((b) => b.areas.some((r) => r.no > 0));
    const lost = (M.d.items || []).filter((it) => it.s === 2);
    if (!bs.length) { show("missing", head("Buscar lo que no está", lost.length ? `${nf(lost.length)} marcados «No está», pero sus áreas no están en el mapa` : "No hay artículos marcados «No está»", true) + `<div class="mpx-bd"><p>${lost.length ? "Ubica primero esas áreas en su edificio para armar la ruta." : "Cuando marques algo como «No está», aquí te armo la ruta para buscarlo."}</p>${lost.slice(0, 40).map((it) => { const r = M.rooms.get(it.a == null ? "" : it.a); return `<button type="button" class="it" data-a="openitem" data-tok="${esc(it.k)}"><span class="ico">❗</span><span>${esc(shortDs(it.k))}<small>Marbete ${esc(it.mb || "")}${r ? " · " + esc(r.name) : ""}</small></span></button>`; }).join("")}</div>`, Object.assign({ push: true }, opt || {})); return; }
    const order = [], left = bs.slice(); let cur = st.me && (fit || st.me.manual) ? [st.me.x, st.me.y] : null; const from0 = cur;
    while (left.length) { let bi = 0, bd = Infinity; for (let i = 0; i < left.length; i++) { const r = route(cur, { rect: left[i].f.r }); if (r.m < bd) { bd = r.m; bi = i; } } const b = left.splice(bi, 1)[0]; order.push(b); cur = route(cur, { rect: b.f.r }).end; }
    let pts = [], total = 0, from = from0;
    for (const b of order) { const r = routeN(from, { rect: b.f.r }); pts = pts.concat(pts.length ? r.pts.slice(1) : r.pts); total += r.m; from = r.end; }
    st.tour = { pts, fps: order.map((b) => b.id) }; st.route = null;
    const rows = order.map((b, i) => { const rs = b.areas.filter((r) => r.no > 0); return `<button type="button" class="it" data-fp="${b.id}"><span class="ico" style="background:#e0457b;color:#fff;font-weight:800;font-size:13px">${i + 1}</span><span>${esc(fpName(b.id))}<small>${rs.slice(0, 3).map((r) => esc(r.name) + " (" + nf(r.no) + ")").join(" · ")}${rs.length > 3 ? " …" : ""}</small></span><small>${nf(rs.reduce((s, r) => s + r.no, 0))} no están</small></button>`; }).join("");
    const pinned = lost.filter((it) => plan.itp[it.k]).slice(0, 30);
    show("missing", head("Buscar lo que no está", `${nf(lost.length)} artículos · ${order.length} edificio${order.length === 1 ? "" : "s"} · unos ${nf(Math.round(total / 10) * 10 || 10)} m`, true) + `<div class="mpx-bd"><p>Sigue los números para buscar lo que se marcó «No está». A veces solo lo cambiaron de salón.</p>${rows}${pinned.length ? `<h4>Con lugar exacto (${nf(pinned.length)})</h4>` + pinned.map((it) => `<button type="button" class="it" data-a="openitem" data-tok="${esc(it.k)}"><span class="ico">📌</span><span>${esc(shortDs(it.k))}<small>Marbete ${esc(it.mb || "")}${plan.itp[it.k].n ? " · " + esc(plan.itp[it.k].n) : ""}</small></span></button>`).join("") : ""}</div>`, Object.assign({ push: true, tall: true }, opt || {}));
    fitView(true, lotBox, true); need();
  }

  /* ---------- lo que el mapa aprende de los recorridos cronometrados ---------- */
  const med = (a) => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[b.length >> 1] : null; };
  function learn() { // velocidad al caminar de verdad (mediana de los recorridos), para que los minutos estimados sean reales
    const v = (plan.walks || []).map((w) => w.m / w.s).filter((x) => x >= 0.4 && x <= 2.6);
    st.spd = v.length >= 2 ? med(v) : v.length === 1 ? (v[0] + 1.2) / 2 : null; st.spdN = v.length;
  }
  const pace = () => st.spd || 1.2;
  const fmtT = (sec) => { sec = Math.max(0, Math.round(sec)); const m = Math.floor(sec / 60), x = sec % 60; return m ? `${m} min${x ? " " + x + " s" : ""}` : `${x} s`; };
  const pairTimes = (a, b) => (plan.walks || []).filter((w) => (w.from.id === a && w.to.id === b) || (w.from.id === b && w.to.id === a)).map((w) => w.s);
  /* lugares para elegir salida y llegada (edificios, secciones, puntos útiles y la entrada) */
  function placeList() {
    const L = [{ id: "ent", n: "Entrada principal", g: "Entrada" }];
    for (const b of M.fps) L.push({ id: "fp:" + b.id, n: fpName(b.id), g: "Edificios" });
    for (const P of M.secs.values()) L.push({ id: "sec:" + P.sid, n: P.name + " · " + fpName(P.fp.id), g: "Salones y oficinas" });
    for (const q of plan.poi) if (q.t !== "reporte") L.push({ id: "poi:" + q.id, n: q.n || (POI[q.t] || POI.otro).n, g: "Puntos útiles" });
    return L;
  }
  function placeTarget(id) {
    if (id === "ent") return { pt: [ENTRADA.x, ENTRADA.y] };
    const [k, v] = [id.slice(0, id.indexOf(":")), id.slice(id.indexOf(":") + 1)];
    if (k === "fp") { const b = M.fpMap.get(v); return b ? { rect: b.f.r } : null; }
    if (k === "sec") { const P = M.secs.get(v); return P ? { rect: P.fp.f.r } : null; }
    if (k === "poi") { const q = plan.poi.find((x) => x.id === v); return q ? { pt: [q.x, q.y] } : null; }
    return null;
  }
  const placeName = (id) => (placeList().find((x) => x.id === id) || { n: id }).n;
  const placeOpts = (sel) => { const L = placeList(), G = [...new Set(L.map((x) => x.g))]; return G.map((g) => `<optgroup label="${esc(g)}">${L.filter((x) => x.g === g).map((x) => `<option value="${esc(x.id)}"${x.id === sel ? " selected" : ""}>${esc(x.n)}</option>`).join("")}</optgroup>`).join(""); };
  function walkSetup(from, to) {
    from = from || st.walkFrom || "ent"; to = to || st.walkTo || (M.fps[0] ? "fp:" + M.fps[0].id : "ent");
    show("walk", head("⏱️ Recorrido cronometrado", "Enséñale al mapa cuánto se tarda y dónde está cada lugar", true) + `<div class="mpx-bd">
      <label class="fld"><span>Salgo de</span><select data-v="wfrom">${placeOpts(from)}</select></label>
      <label class="fld"><span>Voy a</span><select data-v="wto">${placeOpts(to)}</select></label>
      <p style="font-size:13px;opacity:.8">Párate en la banqueta frente a la entrada del lugar de salida. Al tocar <b>Iniciar</b> empieza el temporizador y la voz te guía. Camina normal y toca <b>Llegué</b> frente a la entrada del destino. El mapa guarda el tiempo, aprende tu paso y usa el GPS del camino para afinar la posición.</p>
      ${st.spd ? `<p style="font-size:13px">Paso aprendido: <b>${st.spd.toFixed(2)} m/s</b> (${st.spdN} recorrido${st.spdN === 1 ? "" : "s"})</p>` : ""}</div>
      <div class="mpx-act"><button type="button" class="blue" data-a="walkstart">▶ Iniciar</button><button type="button" class="sec" data-a="vtest">🔊 Probar voz</button><button type="button" class="sec" data-a="back">Cancelar</button></div>`, { push: true });
  }
  function walkStart() {
    const f = card.querySelector('[data-v="wfrom"]').value, t = card.querySelector('[data-v="wto"]').value;
    if (f === t) { toast("Elige dos lugares distintos"); return; }
    const A = placeTarget(f), B = placeTarget(t); if (!A || !B) return;
    st.walkFrom = f; st.walkTo = t;
    const a0 = A.pt || route(null, A).end, r = routeN(a0, B), steps = indicaciones(r, placeName(t), r.end, []);
    const cum = [0]; for (let i = 1; i < r.pts.length; i++) cum.push(cum[i - 1] + dist(r.pts[i - 1], r.pts[i]) / UPM);
    const W = (st.walk = { from: f, to: t, a: a0, b: r.end, r, steps, cum, t0: Date.now(), fx: [], said: 0, min: 0 });
    st.route = r; st.tour = null; st.voiceWas = st.voice; st.voice = true; voiceUnlock();
    if (geoOk()) W.wid = navigator.geolocation.watchPosition((p) => { W.fx.push({ t: Date.now() - W.t0, lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy || 50 }); if (fit && st.watch == null) { gpsFix(p.coords.latitude, p.coords.longitude, p.coords.accuracy, p.timestamp || Date.now()); need(); } }, () => { }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
    speak(`Recorrido a ${placeName(t)}. Son unos ${Math.round(r.m / 5) * 5 || 5} metros. ${steps[0] ? steps[0].t : ""}`);
    W.tick = setInterval(walkTick, 1000); walkCard(); fitView(true, bboxPts(r.pts), true); need();
  }
  function walkProg(W) { // cuánto llevas: por GPS si el plano está calibrado, si no por tiempo y tu paso
    const el = (Date.now() - W.t0) / 1000, byT = Math.min(W.r.m, el * pace());
    if (fit && st.me && !st.me.manual) { const P = W.r.pts, me = [st.me.x, st.me.y]; let best = Infinity, at = 0; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, u = L2 ? clamp(((me[0] - a[0]) * (b[0] - a[0]) + (me[1] - a[1]) * (b[1] - a[1])) / L2, 0, 1) : 0, d = dist(me, [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); if (d < best) { best = d; at = W.cum[i - 1] + (W.cum[i] - W.cum[i - 1]) * u; } } if (best < 25 * UPM) return { el, done: at, gps: true }; }
    return { el, done: byT, gps: false };
  }
  function walkTick() {
    const W = st.walk; if (!W) return; const g = walkProg(W);
    for (const sp of W.steps) if (sp.at > W.said && sp.at < W.r.pts.length - 1 && W.cum[sp.at] - g.done < 6) { W.said = sp.at; speak(sp.t); buzz(50); }
    const m = Math.floor(g.el / 60); if (m > W.min) { W.min = m; speak(`Llevas ${m} minuto${m === 1 ? "" : "s"}.`); }
    if (g.gps && W.r.m - g.done < 6 && !W.near) { W.near = true; speak("Ya casi llegas. Toca Llegué al estar frente a la entrada."); }
    if (st.cardKind === "walk2") walkCard();
  }
  function walkCard() {
    const W = st.walk; if (!W) return; const g = walkProg(W), est = W.r.m / pace(), prev = pairTimes(W.from, W.to);
    show("walk2", head(`⏱️ ${fmtT(g.el)}`, `${esc(placeName(W.from))} → ${esc(placeName(W.to))}`) + `<div class="mpx-bd">
      <div style="height:8px;border-radius:6px;background:rgba(255,255,255,.12);overflow:hidden;margin:4px 0 10px"><div style="height:100%;width:${Math.round(clamp(g.done / W.r.m, 0, 1) * 100)}%;background:#31c48d"></div></div>
      <p>Llevas unos <b>${nf(Math.round(g.done))} m</b> de ${nf(Math.round(W.r.m))} m ${g.gps ? "(por GPS)" : "(estimado por tiempo)"} · se calcula ${fmtT(est)}${prev.length ? ` · tu mejor tiempo aquí: ${fmtT(Math.min(...prev))}` : ""}</p>
      ${st.lastSay ? `<p style="font-size:14px;background:rgba(255,255,255,.07);border-radius:10px;padding:8px 10px">🔊 ${esc(st.lastSay)}</p>` : ""}
      <p style="font-size:13px;opacity:.75">${W.fx.length} lecturas de GPS guardadas</p></div>
      <div class="mpx-act"><button type="button" class="blue" data-a="walkok" style="font-size:17px;padding:14px 22px">✅ Llegué</button><button type="button" class="sec" data-a="walkx">Cancelar</button></div>`, { keep: st.cardKind === "walk2" || st.cardKind === "walk" });
  }
  function walkStop() { const W = st.walk; if (!W) return; clearInterval(W.tick); if (W.wid != null) navigator.geolocation.clearWatch(W.wid); st.walk = null; st.voice = st.voiceWas !== undefined ? st.voiceWas : st.voice; }
  function walkDone() {
    const W = st.walk; if (!W) return; const s = (Date.now() - W.t0) / 1000; walkStop();
    if (s < 8) { toast("Muy corto: no lo guardé"); closeCard(); return; }
    const id = Math.random().toString(36).slice(2, 9), fx = W.fx;
    // lectura promedio de un tramo (solo las buenas)
    const avg = (L) => { L = L.filter((f) => f.acc <= 30); if (!L.length) return null; const amin = Math.min(...L.map((f) => f.acc)); L = L.filter((f) => f.acc <= amin * 1.8 + 2); let w = 0, la = 0, lo = 0; for (const f of L) { const k = 1 / (f.acc * f.acc); w += k; la += f.lat * k; lo += f.lon * k; } return { lat: la / w, lon: lo / w, acc: med(L.map((f) => f.acc)), n: L.length }; };
    const newPts = [], add = (g, w, extra, tag) => { if (!g) return; newPts.push({ lat: +g.lat.toFixed(7), lon: +g.lon.toFixed(7), x: Math.round(w[0] * 10) / 10, y: Math.round(w[1] * 10) / 10, acc: Math.round((g.acc + extra) * 10) / 10, at: Date.now(), auto: 1, src: "walk:" + id + ":" + tag }); };
    const spd = W.r.m / s, real = spd >= 0.4 && spd <= 2.6; // si el paso es imposible, algo se tocó a destiempo: no se aprende de este
    if (real) { add(avg(fx.filter((f) => f.t <= 6000)), W.a, 5, "s"); add(avg(fx.filter((f) => f.t >= s * 1000 - 6000)), W.b, 5, "e"); }
    if (s >= 20 && spd >= 0.5 && spd <= 2.4) for (const u of [0.3, 0.5, 0.7]) { // a medio camino, suponiendo paso parejo (pesan poco)
      const tt = u * s * 1000, near = fx.filter((f) => Math.abs(f.t - tt) <= 2500 && f.acc <= 15); if (!near.length) continue;
      const dd = u * W.r.m; let i = 1; while (i < W.cum.length - 1 && W.cum[i] < dd) i++; const k = (dd - W.cum[i - 1]) / Math.max(0.01, W.cum[i] - W.cum[i - 1]), P = W.r.pts, w = [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * k, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * k];
      add(avg(near), w, 10, "m" + Math.round(u * 10));
    }
    const rec = { id, from: { id: W.from, n: placeName(W.from) }, to: { id: W.to, n: placeName(W.to) }, m: Math.round(W.r.m), s: Math.round(s), at: Date.now(), fx: fx.length, cal: newPts.length };
    if (opts.user) rec.by = String(opts.user).slice(0, 40);
    plan.walks.push(rec); if (plan.walks.length > 150) plan.walks = plan.walks.slice(-150);
    if (newPts.length) { const all = plan.geo.pts.concat(newPts), manual = all.filter((p) => !p.auto), auto = all.filter((p) => p.auto).slice(-40); plan.geo.pts = manual.slice(-30).concat(auto); }
    savePlan();
    const say = `Llegaste a ${rec.to.n} en ${fmtT(s).replace("min", "minutos").replace(" s", " segundos")}. Recorrido guardado.`; speak(say); buzz([80, 60, 160]);
    show("walkok", head("✅ Recorrido guardado", `${esc(rec.from.n)} → ${esc(rec.to.n)}`) + `<div class="mpx-bd"><dl class="kv" style="display:grid;grid-template-columns:auto 1fr;gap:4px 12px;margin:0"><dt>Tiempo</dt><dd>${fmtT(s)}</dd><dt>Distancia</dt><dd>${nf(rec.m)} m</dd><dt>Tu paso</dt><dd>${spd.toFixed(2)} m/s${real ? "" : " ⚠️ no parece real (¿tocaste Iniciar o Llegué a destiempo?): no se usó para aprender"}</dd><dt>Paso aprendido</dt><dd>${st.spd ? st.spd.toFixed(2) + " m/s (" + st.spdN + " recorridos)" : "—"}</dd><dt>Puntos de calibración</dt><dd>${newPts.length ? "+" + newPts.length + " automáticos" : !real ? "ninguno" : fx.length ? "ninguno (señal débil)" : "ninguno (sin GPS)"}</dd>${fit && fit.err != null ? `<dt>Precisión del plano</dt><dd>±${fit.err < 1 ? "<1" : nf(Math.round(fit.err))} m</dd>` : ""}</dl></div>
      <div class="mpx-act"><button type="button" class="blue" data-a="walkagain">⏱️ Otro recorrido</button><button type="button" class="sec" data-a="dev">🛠️ Ver datos</button><button type="button" class="sec" data-a="close">Listo</button></div>`, { keep: true });
    st.walkFrom = W.to; // el siguiente sale de donde llegaste
    need();
  }
  /* ---------- modo desarrollador ---------- */
  function devBtn() { const b = $q('[data-a="dev"]'); if (b) b.hidden = !st.devmode; }
  function devCard(opt) {
    const f = fit, pts = plan.geo.pts, res = (p) => { if (!f) return null; const w = geoTo(f, p.lat, p.lon); return dist(w, [p.x, p.y]) / UPM; };
    const kind = (p) => (p.src || "").startsWith("guia:") ? "🧭 guía" : (p.src || "").startsWith("walk:") ? "⏱️ recorrido" : (p.src || "").startsWith("sec:") || (p.src || "").startsWith("room:") || (p.src || "").startsWith("fp:") ? "🏷️ letrero" : (p.src || "").startsWith("pt:") ? "📍 estoy aquí" : "✋ a mano";
    const W = (plan.walks || []).slice().reverse();
    const me = st.me && !st.me.manual ? st.me : null;
    show("dev", head("🛠️ Modo desarrollador", "Datos que el mapa usa y aprende", true) + `<div class="mpx-bd">
      <h4>En vivo</h4><p style="font-size:13px;line-height:1.6">GPS: ${st.watch != null ? (me ? `±${nf(Math.round(me.raw || 0))} m crudo → ±${nf(Math.max(1, Math.round(me.acc)))} m filtrado · ${me.n || 0} lecturas` : "esperando señal…") : "apagado"}<br>Plano: ${f ? (f.err != null ? `±${f.err < 1 ? "<1" : f.err.toFixed(1)} m · ${f.used} de ${f.n} puntos${f.bad ? ` (${f.bad} descartados)` : ""} · escala ${(f.scale * 100).toFixed(1)}%` : `${f.n} punto${f.n === 1 ? "" : "s"} (faltan para medir el error)`) : "sin calibrar"}<br>Paso para tiempos: ${pace().toFixed(2)} m/s ${st.spd ? `(aprendido de ${st.spdN})` : "(estándar)"}</p>
      <div class="seg2" role="group" aria-label="Herramientas" style="flex-wrap:wrap"><button type="button" data-a="walknew">⏱️ Nuevo recorrido</button><button type="button" data-a="calguide">🧭 Calibración guiada</button><button type="button" data-a="trees">🌳 Poner árboles</button><button type="button" data-a="paths">🛤️ Caminos</button><button type="button" data-a="vtest">🔊 Probar voz</button><button type="button" data-a="devraw" aria-pressed="${!!st.rawOn}">Lecturas crudas</button><button type="button" data-a="devexp">⬇️ Exportar</button></div>
      <h4>Recorridos (${W.length})</h4>${W.length ? W.slice(0, 40).map((w) => `<div class="it" style="display:flex;align-items:center;gap:8px"><span style="flex:1">${esc(w.from.n)} → ${esc(w.to.n)}<small style="display:block;opacity:.7">${fmtT(w.s)} · ${nf(w.m)} m · ${(w.m / w.s).toFixed(2)} m/s${w.cal ? ` · +${w.cal} puntos` : ""}${w.by ? " · " + esc(w.by) : ""} · ${new Date(w.at).toLocaleDateString("es-MX", { day: "numeric", month: "short" })}</small></span><button type="button" data-a="devwdel" data-i="${esc(w.id)}" aria-label="Borrar recorrido" style="background:none;border:0;color:inherit;opacity:.65;font-size:16px;padding:6px;cursor:pointer">✕</button></div>`).join("") : `<p style="font-size:13px;opacity:.75">Todavía no hay. Haz uno con «Nuevo recorrido».</p>`}
      <h4>Puntos de calibración (${pts.length})</h4>${pts.length ? pts.map((p, i) => ({ p, i, r: res(p) })).sort((a, b) => (b.r || 0) - (a.r || 0)).slice(0, 60).map(({ p, i, r }) => `<div class="it" style="display:flex;align-items:center;gap:8px"><span style="flex:1">${kind(p)} · ±${nf(Math.round(p.acc || 0))} m${r != null ? ` · <b style="color:${r > 8 ? "#ff9b8a" : r > 4 ? "#ffd98a" : "#9ff3d2"}">desvío ${r.toFixed(1)} m</b>` : ""}<small style="display:block;opacity:.7">${p.at ? new Date(p.at).toLocaleString("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : ""}</small></span><button type="button" data-a="devpdel" data-i="${i}" aria-label="Borrar este punto" style="background:none;border:0;color:inherit;opacity:.65;font-size:16px;padding:6px;cursor:pointer">✕</button></div>`).join("") : `<p style="font-size:13px;opacity:.75">Sin puntos.</p>`}
      ${pts.some((p) => p.auto) ? `<p><button type="button" class="sec" data-a="devautodel">Borrar puntos automáticos</button></p>` : ""}
      <p style="font-size:12px;opacity:.65">En el mapa, cada triángulo es un punto de calibración y la línea muestra cuánto se desvía. Los de desvío grande (rojo) conviene borrarlos o medirlos de nuevo.</p></div>`, Object.assign({ push: true, tall: true }, opt || {}));
    need();
  }
  /* poner árboles a mano: 4 tipos; toca el mapa para ponerlos o, en «Quitar», toca uno para borrarlo */
  function treeCard(opt) {
    const M2 = (st.treeMode = st.treeMode || { t: "pg", del: false }), cnt = (k) => plan.trees.filter((t) => t.t === k).length;
    show("trees", head("🌳 Poner árboles", M2.del ? "Toca un árbol puesto a mano para quitarlo" : `Toca el mapa donde va cada ${TREE_T[M2.t].n.toLowerCase()}`, true) + `<div class="mpx-bd">
      <div class="seg2" role="group" aria-label="Tipo de árbol" style="flex-wrap:wrap">${Object.entries(TREE_T).map(([k, T]) => `<button type="button" data-a="tt" data-t="${k}" aria-pressed="${!M2.del && M2.t === k}">${T.palm ? "🌴" : "🌳"} ${T.n} (${cnt(k)})</button>`).join("")}<button type="button" data-a="tdel" aria-pressed="${M2.del}">🗑️ Quitar</button></div>
      <button type="button" class="it" data-a="tbase" role="switch" aria-checked="${plan.treesBase !== false}"><span class="ico">${plan.treesBase !== false ? "✅" : "⬜"}</span><span>Mostrar los árboles que ya venían<small>Apágalo para dejar solo los que pusiste tú, como en la escuela real</small></span></button>
      <p style="font-size:13px;opacity:.75">Acércate al mapa para ponerlos con precisión. Se guardan para todos.</p></div>
      <div class="mpx-act">${plan.trees.length ? `<button type="button" class="sec" data-a="tundo">↩️ Deshacer último</button>` : ""}<button type="button" data-a="tdone">Listo</button></div>`, Object.assign({ push: true }, opt || {}));
    need();
  }
  function treeTap(x, y) {
    const p = unproj(x, y), M2 = st.treeMode;
    if (M2.del) { let bi = -1, bd = 5 * UPM; plan.trees.forEach((t, i) => { const d = dist(p, [t.x, t.y]); if (d < bd) { bd = d; bi = i; } }); if (bi < 0) { toast("Toca justo encima de un árbol puesto a mano"); return; } plan.trees.splice(bi, 1); }
    else plan.trees.push({ id: Math.random().toString(36).slice(2, 8), x: Math.round(p[0] * 10) / 10, y: Math.round(p[1] * 10) / 10, t: M2.t });
    savePlan(); treeCard({ keep: true });
  }
  /* ---------- caminos: dibujar nuevos y quitar los que no existen ---------- */
  function pathCard(opt) {
    const E = (st.pathEd = st.pathEd || { mode: "draw", pts: [] }), d = E.pts, len = d.reduce((a, q, i) => a + (i ? dist(d[i - 1], q) : 0), 0) / UPM;
    const sub = E.mode === "draw" ? (d.length ? `${d.length} punto${d.length === 1 ? "" : "s"} · ${nf(Math.round(len))} m · sigue tocando el mapa` : "Toca el mapa punto por punto por donde va el camino") : "Toca un camino para quitarlo";
    show("paths", head("🛤️ Caminos", sub, true) + `<div class="mpx-bd">
      <div class="seg2" role="group" aria-label="Qué hacer"><button type="button" data-a="pmode" data-pm="draw" aria-pressed="${E.mode === "draw"}">✏️ Dibujar camino</button><button type="button" data-a="pmode" data-pm="del" aria-pressed="${E.mode === "del"}">🗑️ Borrar camino</button></div>
      <p style="font-size:13px;opacity:.8">${E.mode === "draw" ? "Empieza y termina cerca de un andador que ya exista para que quede unido (el mapa lo une solo). Las rutas y la guía por voz ya usan los caminos nuevos." : "Toca encima de cualquier camino: si lo dibujaste tú se borra; si venía en el mapa se oculta (lo puedes restaurar). Las rutas dejan de pasar por ahí."}</p>
      <p style="font-size:13px">${plan.paths.length} camino${plan.paths.length === 1 ? "" : "s"} dibujado${plan.paths.length === 1 ? "" : "s"} · ${plan.pathOff.length} tramo${plan.pathOff.length === 1 ? "" : "s"} original${plan.pathOff.length === 1 ? "" : "es"} quitado${plan.pathOff.length === 1 ? "" : "s"}</p></div>
      <div class="mpx-act">${E.mode === "draw" && d.length ? `<button type="button" class="blue" data-a="psave"${d.length < 2 ? " disabled" : ""}>✅ Guardar camino</button><button type="button" class="sec" data-a="pundo">↩️ Quitar último punto</button><button type="button" class="sec" data-a="pclear">Empezar de nuevo</button>` : ""}${st.pathUndo ? `<button type="button" class="sec" data-a="prestore1">↩️ Deshacer</button>` : ""}${plan.pathOff.length ? `<button type="button" class="sec" data-a="prestore">Restaurar caminos originales</button>` : ""}<button type="button" data-a="pdone">Listo</button></div>`, Object.assign({ push: true }, opt || {}));
    need();
  }
  function nearNode(p, lim) { const N = CAMPUS.nodos; let bi = -1, bd = lim; for (let i = 0; i < N.length; i++) { if (!GRAPH[i] || !GRAPH[i].length) continue; const d = dist(p, [N[i].x, N[i].y]); if (d < bd) { bd = d; bi = i; } } return bi; }
  function pathTap(x, y) {
    const E = st.pathEd, p = unproj(x, y), tol = Math.max(4 * UPM, 16 / cam.scale);
    if (E.mode === "draw") { const ni = nearNode(p, tol); const q = ni >= 0 ? [CAMPUS.nodos[ni].x, CAMPUS.nodos[ni].y] : p; E.pts.push([Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]); if (ni >= 0) toast("Unido al andador"); pathCard({ keep: true }); return; }
    const N = CAMPUS.nodos; let best = null;
    for (const [a, b] of CAMPUS.andadores) { const A = [N[a].x, N[a].y], B = [N[b].x, N[b].y], vx = B[0] - A[0], vy = B[1] - A[1], L = vx * vx + vy * vy || 1, t = clamp(((p[0] - A[0]) * vx + (p[1] - A[1]) * vy) / L, 0, 1), d = dist(p, [A[0] + vx * t, A[1] + vy * t]); if (d < tol && (!best || d < best.d)) best = { a, b, d }; }
    if (!best) { toast("Toca justo encima de un camino"); return; }
    const ua = N[best.a].u, ub = N[best.b].u, uid = ua || ub;
    if (uid) { const i = plan.paths.findIndex((q) => q.id === uid); if (i >= 0) { st.pathUndo = { t: "path", v: plan.paths[i] }; plan.paths.splice(i, 1); toast("Camino borrado"); } }
    else { const k = ekey(best.a, best.b); if (!plan.pathOff.includes(k)) { plan.pathOff.push(k); st.pathUndo = { t: "off", v: k }; toast("Tramo quitado"); } }
    savePlan(); st.route = null; pathCard({ keep: true });
  }
  function pathSave() {
    const E = st.pathEd; if (!E || E.pts.length < 2) return;
    const P = { id: Math.random().toString(36).slice(2, 8), pts: E.pts.slice(), at: Date.now() }; if (opts.user) P.by = String(opts.user).slice(0, 40);
    plan.paths.push(P); st.pathUndo = { t: "new", v: P.id }; E.pts = []; savePlan(); toast("Camino guardado: las rutas ya lo usan"); pathCard({ keep: true });
  }
  function devExport() {
    const txt = JSON.stringify({ exportado: new Date().toISOString(), plano: { puntos: plan.geo.pts, recorridos: plan.walks }, ajuste: fit ? { n: fit.n, usados: fit.used, descartados: fit.bad, errorM: fit.err, escala: fit.scale } : null, pasoMs: pace() }, null, 1);
    try { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([txt], { type: "application/json" })); a.download = "mapa-datos.json"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 800); } catch (e) { if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => toast("Copiado")).catch(() => { }); }
  }

  /* ---------- capas del mapa ---------- */
  const LAYS = [["detail", "Detalle realista", "Texturas, ventanas, techos y palmeras"], ["sun", "Sombras del sol", "Según la hora real"], ["trees", "Árboles", ""], ["lbl", "Nombres de salones", "Los edificios siempre se ven"], ["pois", "Puntos útiles", "Baños, bebederos, rampas, reportes…"], ["ppl", "Resguardantes", "Bolitas de colores en cada salón"], ["scalebar", "Barra de escala", "Metros en la esquina"], ["mini0", "Mapa pequeño de ubicación", "Aparece al acercarte; tócalo para moverte"], ["snap", "Pegar mi punto al andador", "Con GPS, cuando estás afuera"], ["devmode", "Modo desarrollador", "Recorridos cronometrados, calibración y datos del GPS"]];
  function openLayers(opt) {
    const on = (k) => (k === "devmode" ? !!st.devmode : st[k] !== false), row = ([k, t, d]) => `<button type="button" class="it" data-a="lay" data-k="${k}" role="switch" aria-checked="${on(k)}"><span class="ico">${on(k) ? "✅" : "⬜"}</span><span>${t}${d ? `<small>${d}</small>` : ""}</span></button>`;
    show("layers", head("Capas del mapa", "Elige qué se ve. Se guarda en este aparato.", true) + `<div class="mpx-bd"><h4>Estilo</h4><div class="seg2" role="group" aria-label="Estilo del mapa">${[["real", "Real"], ["rev", "Revisión"], ["cant", "Cantidad"], ["baja", "Bajas"]].map(([m, t]) => `<button type="button" data-a="lmode" data-mm="${m}" aria-pressed="${st.mode === m}">${t}</button>`).join("")}</div><h4>Mostrar</h4>${LAYS.map(row).join("")}</div>`, Object.assign({ push: true }, opt || {}));
  }
  function setLay(k) { if (k === "devmode") { st.devmode = !st.devmode; try { localStorage.setItem("cnlp_mapa_dev", st.devmode ? "1" : ""); } catch (e) { } devBtn(); openLayers({ keep: true }); need(); return; } st[k] = st[k] === false; const o = {}; for (const [kk] of LAYS) if (st[kk] === false) o[kk] = false; try { localStorage.setItem("cnlp_mapa_layers", JSON.stringify(o)); } catch (e) { } if (k === "sun") st.sunAt = null; openLayers({ keep: true }); need(); }

  /* ---------- puntos útiles ---------- */
  function openPoi(p, opt) {
    st.selP = p.id; st.sel = null; st.selB = null; need(); const ty = POI[p.t] || POI.otro;
    const fecha = (t) => t ? new Date(t).toLocaleDateString("es-MX", { day: "numeric", month: "short" }) : "";
    show("poi", head(`${ty.e} ${p.n || ty.n}`, esc(ty.n) + (p.t === "reporte" ? ` · ${p.estado === "resuelto" ? "resuelto" : "abierto"}${p.creado ? " desde el " + fecha(p.creado) : ""}${p.by ? " · " + esc(p.by) : ""}` : "")) + `<div class="mpx-bd">${p.nota ? `<div class="ref">${esc(p.nota)}</div>` : ""}<h4>Fotos</h4>${photoStrip("p" + p.id.replace(/[^a-z0-9]/g, "").slice(0, 15), p.n || ty.n)}</div>
      <div class="mpx-act"><button type="button" class="blue" data-a="go">${IC.walk}Cómo llegar</button>${stopBtn({ k: "poi", v: p.id })}${p.t === "reporte" && p.estado !== "resuelto" ? `<button type="button" data-a="poidone">✓ Marcar resuelto</button>` : ""}<button type="button" class="sec" data-a="poiedit">${IC.edit}Editar</button><button type="button" class="sec" data-a="share">${IC.share}Compartir</button></div>`, Object.assign({ state: { id: p.id } }, opt || {}));
    card.dataset.poi = p.id; loadThumbs(); lookAt(p.x, p.y, 0, Math.max(cam.scale, 2.4));
  }
  function poiForm(p) {
    const t = (p && p.t) || (st.addPoi && st.addPoi.t) || "bano";
    show("poiform", head(p ? "Editar punto" : "Nuevo punto", p ? "" : st.addPoi && st.addPoi.pt ? "Ya marcaste el lugar. Elige qué es." : "Toca en el mapa dónde está.", true) + `<div class="mpx-bd">
      <div class="pois" role="group" aria-label="Tipo de punto">${Object.entries(POI).map(([k, v]) => `<button type="button" data-pt="${k}" aria-pressed="${k === t ? "true" : "false"}"><span>${v.e}</span>${esc(v.n)}</button>`).join("")}</div>
      <label class="fld"><span>Nombre (opcional)</span><input type="text" maxlength="40" data-v="pn" value="${esc((p && p.n) || "")}" placeholder="Ej.: Baños de mujeres"></label>
      <label class="fld"><span>${t === "reporte" ? "¿Qué pasa?" : "Nota (opcional)"}</span><textarea data-v="pnota" maxlength="200" placeholder="${t === "reporte" ? "Ej.: silla rota; proyector sin cable; puerta no cierra" : "Ej.: al fondo del pasillo, junto al edificio blanco"}">${esc((p && p.nota) || "")}</textarea></label>
      <div data-estado ${t === "reporte" ? "" : "hidden"}><h4>Estado</h4><div class="seg2" role="group" aria-label="Estado del reporte"><button type="button" data-es="abierto" aria-pressed="${p && p.estado === "resuelto" ? "false" : "true"}">Abierto</button><button type="button" data-es="resuelto" aria-pressed="${p && p.estado === "resuelto" ? "true" : "false"}">Resuelto</button></div></div></div>
      <div class="mpx-act">${p ? `<button type="button" class="bad" data-a="poidel">Borrar</button>` : ""}<button type="button" class="sec" data-a="back">Cancelar</button><button type="button" data-a="poisave"${!p && !(st.addPoi && st.addPoi.pt) ? " disabled" : ""}>Guardar</button></div>`, st.cardKind === "poiform" ? { keep: true, state: { id: p ? p.id : "" } } : { push: true, state: { id: p ? p.id : "" } });
    card.dataset.poi = p ? p.id : "";
  }
  function poiSave() {
    const id = card.dataset.poi, t = card.querySelector("[data-pt][aria-pressed=true]").dataset.pt, n = card.querySelector('[data-v="pn"]').value.trim().slice(0, 40), nota = card.querySelector('[data-v="pnota"]').value.trim().slice(0, 200);
    let p = id ? plan.poi.find((x) => x.id === id) : null;
    if (!p) { if (!st.addPoi || !st.addPoi.pt) return; p = { id: uid().slice(0, 12), x: Math.round(st.addPoi.pt[0] * 10) / 10, y: Math.round(st.addPoi.pt[1] * 10) / 10 }; plan.poi.push(p); }
    p.t = t; if (n) p.n = n; else delete p.n; if (nota) p.nota = nota; else delete p.nota; p.at = Date.now();
    if (t === "reporte") { const es = card.querySelector("[data-es][aria-pressed=true]"); p.estado = es ? es.dataset.es : "abierto"; if (!p.creado) p.creado = Date.now(); if (opts.user) p.by = opts.user; } else delete p.estado;
    st.addPoi = null; savePlan(); toast("Punto guardado"); st.stack = []; openPoi(p);
  }

  /* ---------- compartir y descargar ---------- */
  async function share() {
    const s = JSON.parse(card.dataset.state || "{}"); let title = "", text = "", url = "";
    if (s.kind === "room") { const r = M.rooms.get(s.key); if (!r) return; title = r.name; text = `${r.name} — ${where(r)}${info(r.key).ref ? ". " + info(r.key).ref : ""}.`; url = opts.link ? opts.link("room", r.key) : ""; }
    else if (s.kind === "sec") { const P = M.secs.get(s.sid); if (!P) return; title = P.name; text = `${P.name} — ${fpName(P.fp.id)}, CONALEP Chetumal${info(P.key).ref ? ". " + info(P.key).ref : ""}.`; url = opts.link ? opts.link("sec", P.sid) : ""; }
    else if (s.kind === "fp") { title = fpName(s.id); text = `${title} — CONALEP Chetumal.`; url = opts.link ? opts.link("fp", s.id) : ""; }
    else if (s.kind === "poi") { const p = plan.poi.find((x) => x.id === s.id); if (!p) return; title = p.n || (POI[p.t] || POI.otro).n; text = `${title}${p.nota ? " — " + p.nota : ""}.`; url = opts.link ? opts.link("poi", p.id) : ""; }
    const full = text + (url ? " Ver en el mapa: " + url : "");
    try { if (navigator.share) { await navigator.share({ title, text, url: url || undefined }); return; } } catch (e) { if (e && e.name === "AbortError") return; }
    try { await navigator.clipboard.writeText(full); toast("Copiado. Pégalo en WhatsApp o donde quieras."); } catch (e) { toast(full); }
  }
  function downloadPng() {
    const was = { route: st.route, tour: st.tour }; draw(performance.now());
    try {
      const c = document.createElement("canvas"); c.width = cv.width; c.height = cv.height + 60 * S.dpr; const g = c.getContext("2d");
      g.fillStyle = "#0a1a19"; g.fillRect(0, 0, c.width, c.height); g.drawImage(cv, 0, 0);
      g.fillStyle = "#e8f4ef"; g.font = `700 ${16 * S.dpr}px system-ui,sans-serif`; g.fillText("CONALEP Chetumal · Plano del plantel", 14 * S.dpr, cv.height + 26 * S.dpr);
      g.font = `${12 * S.dpr}px system-ui,sans-serif`; g.fillStyle = "rgba(200,235,222,.8)"; g.fillText(new Date().toLocaleDateString("es-MX", { year: "numeric", month: "long", day: "numeric" }), 14 * S.dpr, cv.height + 46 * S.dpr);
      c.toBlob((b) => { if (!b) return; const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "plano-conalep.png"; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); toast("Plano descargado"); }, "image/png");
    } catch (e) { toast("No se pudo descargar el plano"); }
    void was;
  }

  /* ---------- fotos ---------- */
  async function loadThumbs() {
    if (!opts.fotoGet) return;
    for (const img of card.querySelectorAll("img[data-src]")) {
      const fid = img.dataset.src, bid = img.dataset.bid, k = bid + "/" + fid;
      try { if (!thumbs.has(k)) thumbs.set(k, opts.fotoGet(bid, fid)); img.src = await thumbs.get(k); } catch (e) { thumbs.delete(k); img.alt = "No se pudo cargar"; }
    }
  }
  function shrink(file) {
    return new Promise((ok, bad) => {
      const u = URL.createObjectURL(file), im = new Image();
      im.onload = () => { const k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(u); let q = 0.8, d = c.toDataURL("image/jpeg", q); while (d.length > 2000000 && q > 0.4) { q -= 0.1; d = c.toDataURL("image/jpeg", q); } ok(d); };
      im.onerror = () => { URL.revokeObjectURL(u); bad(new Error("img")); }; im.src = u;
    });
  }
  let photoBid = "", photoFacade = null;
  /* colores de una foto de fachada: agrupa los pixeles del centro (sin cielo, pasto ni sombras fuertes) */
  function facadeColors(src) {
    return new Promise((ok) => { const im = new Image(); im.onload = () => {
      try { const w = 96, h = Math.max(24, Math.round((im.height / im.width) * 96)), c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); g.drawImage(im, 0, 0, w, h); const d = g.getImageData(0, Math.round(h * 0.2), w, Math.round(h * 0.6)).data, P = [];
        for (let i = 0; i < d.length; i += 4) { const r = d[i], gg = d[i + 1], b = d[i + 2], L = (r + gg + b) / 3; if (b > r + 18 && b > gg && L > 110) continue; if (gg > r + 14 && gg > b + 6) continue; if (L < 22) continue; P.push([r, gg, b]); }
        if (P.length < 30) return ok(null);
        let C = [P[0], P[Math.floor(P.length / 3)], P[Math.floor((2 * P.length) / 3)], P[P.length - 1]].map((x) => x.slice()), A = [];
        for (let it = 0; it < 10; it++) { const S2 = C.map(() => [0, 0, 0, 0]); A = P.map((x) => { let bi = 0, bd = Infinity; C.forEach((c2, j) => { const dd = (x[0] - c2[0]) ** 2 + (x[1] - c2[1]) ** 2 + (x[2] - c2[2]) ** 2; if (dd < bd) { bd = dd; bi = j; } }); const t = S2[bi]; t[0] += x[0]; t[1] += x[1]; t[2] += x[2]; t[3]++; return bi; }); C = C.map((c2, j) => (S2[j][3] ? [S2[j][0] / S2[j][3], S2[j][1] / S2[j][3], S2[j][2] / S2[j][3]] : c2)); }
        const n = C.map((_, j) => A.filter((x) => x === j).length), Lm = (c2) => (c2[0] + c2[1] + c2[2]) / 3, idx = C.map((_, j) => j);
        const wallI = idx.filter((j) => Lm(C[j]) > 70).sort((a2, b2) => n[b2] - n[a2])[0], winI = idx.filter((j) => j !== wallI && n[j] >= P.length * 0.05).sort((a2, b2) => Lm(C[a2]) - Lm(C[b2]))[0];
        const hx = (c2) => "#" + c2.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, "0")).join("");
        ok({ wall: wallI != null ? hx(C[wallI]) : null, win: winI != null && Lm(C[winI]) < Lm(C[wallI != null ? wallI : 0]) - 25 ? hx(C[winI]) : null });
      } catch (e) { ok(null); } }; im.onerror = () => ok(null); im.src = src; });
  }
  const SIDE_N = { s: "el lado de abajo", n: "el lado de arriba", e: "el lado derecho", w: "el lado izquierdo" };
  function facadeCard(id, opt) {
    const L = (plan.look && plan.look[id]) || { v: [], cur: -1 }, cur = L.cur;
    show("facade", head("📸 Fachada de " + fpName(id), "Una foto de afuera crea una versión del edificio", true) + `<div class="mpx-bd">
      <p>Párate afuera, de frente al edificio, y toma la foto completa de ese lado. ¿De qué lado del edificio estás (como se ve en el mapa con el norte arriba)?</p>
      <div class="seg2" role="group" aria-label="Lado del edificio" style="flex-wrap:wrap">${[["s", "⬇️ Abajo"], ["n", "⬆️ Arriba"], ["w", "⬅️ Izquierda"], ["e", "➡️ Derecha"]].map(([k, t]) => `<button type="button" data-a="fshot" data-side="${k}" data-id="${id}">📸 ${t}</button>`).join("")}</div>
      <p style="font-size:13px;opacity:.75">La app saca el color de los muros y de las ventanas y pone la foto en ese lado del edificio (estilo Real). Cada foto queda como una versión: puedes regresar a otra cuando quieras.</p>
      ${L.v.length ? `<h4>Versiones (${L.v.length})</h4>` + L.v.map((v, i) => ({ v, i })).reverse().map(({ v, i }) => `<div class="it" style="display:flex;align-items:center;gap:8px"><span style="flex:1">Versión ${i + 1}${i === cur ? " · <b>la que se ve</b>" : ""}<small style="display:block;opacity:.75">${new Date(v.at).toLocaleDateString("es-MX", { day: "numeric", month: "short" })} · ${SIDE_N[v.side] || ""}${v.by ? " · " + esc(v.by) : ""} ${v.wall ? `<span style="display:inline-block;width:11px;height:11px;border-radius:3px;background:${v.wall};vertical-align:-1px"></span>` : ""}${v.win ? ` <span style="display:inline-block;width:11px;height:11px;border-radius:3px;background:${v.win};vertical-align:-1px"></span>` : ""}</small></span>${i === cur ? "" : `<button type="button" class="sec" data-a="fuse" data-id="${id}" data-i="${i}">Usar</button>`}<button type="button" data-a="fdel" data-id="${id}" data-i="${i}" aria-label="Borrar versión" style="background:none;border:0;color:inherit;opacity:.65;font-size:16px;padding:6px;cursor:pointer">✕</button></div>`).join("") + (cur >= 0 ? `<p><button type="button" class="sec" data-a="fuse" data-id="${id}" data-i="-1">Volver al aspecto estándar</button></p>` : "") : ""}</div>`, Object.assign({ push: true, state: { id } }, opt || {}));
    const b = M.fpMap.get(id); if (b) lookAt(...ctr(b.f.r), 0, Math.max(cam.scale, 2.4)); if (st.mode !== "real") setMode("real"); need();
  }
  fileIn.addEventListener("change", async () => {
    const f = fileIn.files && fileIn.files[0], bid = photoBid, fac = photoFacade; photoFacade = null; fileIn.value = ""; if (!f || !bid || !opts.fotoPut) return;
    if (fac) { // foto de fachada: nueva versión del edificio
      toast("Creando la versión del edificio…");
      try { const d = await shrink(f), colors = (await facadeColors(d)) || {}, fid = await opts.fotoPut(bid, d); thumbs.set(bid + "/" + fid, Promise.resolve(d));
        (plan.fotos[bid] = plan.fotos[bid] || []).push({ id: fid, at: Date.now() }); if (plan.fotos[bid].length > 60) plan.fotos[bid] = plan.fotos[bid].slice(-60);
        const L = (plan.look[bid] = plan.look[bid] || { v: [], cur: -1 }), v = { fid, side: fac, at: Date.now() }; if (colors.wall) v.wall = colors.wall; if (colors.win) v.win = colors.win; if (opts.user) v.by = String(opts.user).slice(0, 40);
        L.v.push(v); if (L.v.length > 10) L.v = L.v.slice(-10); L.cur = L.v.length - 1; savePlan(); need();
        toast(colors.wall ? "Listo: el edificio ya usa los colores y la foto" : "Listo: la foto quedó en ese lado (no se pudo sacar el color)"); facadeCard(bid, { keep: true });
      } catch (e) { toast("No se pudo subir la foto. Revisa tu conexión."); }
      return;
    }
    const btn = card.querySelector('[data-a="foto"]'); if (btn) { btn.disabled = true; btn.textContent = "Subiendo…"; }
    try {
      const d = await shrink(f), fid = await opts.fotoPut(bid, d);
      (plan.fotos[bid] = plan.fotos[bid] || []).push({ id: fid, at: Date.now() }); if (plan.fotos[bid].length > 60) plan.fotos[bid] = plan.fotos[bid].slice(-60);
      thumbs.set(bid + "/" + fid, Promise.resolve(d)); savePlan(); toast("Foto agregada");
      const s = JSON.parse(card.dataset.state || "{}"); reopen(s);
    } catch (e) { if (btn) { btn.disabled = false; btn.textContent = "No se pudo. Reintentar"; } }
  });

  /* ---------- GPS y brújula ---------- */
  const geoOk = () => typeof navigator !== "undefined" && navigator.geolocation;
  function gpsCard(msg) {
    const n = plan.geo.pts.length;
    const steps = `<ol><li>Párate en un lugar que reconozcas en el plano: la entrada principal, la esquina de un edificio, el centro de la cancha.</li><li>Toca ese mismo lugar en el mapa (aparece una cruz).</li><li>Toca «Estoy aquí» y espera unos segundos quieto.</li><li>Repite en otro punto lejano (por ejemplo al fondo, junto al campo). Con 3 o más puntos repartidos (esquinas y centro del plantel) queda muy preciso: el mapa se corrige solo cerca de cada punto.</li></ol>`;
    show("gps", head(fit ? "Tu ubicación en el plantel" : "Ubicarte en el plano", n ? `${n} punto${n === 1 ? "" : "s"} de referencia guardado${n === 1 ? "" : "s"}${n === 1 ? " · agrega otro lejano para más precisión" : ""}` : "Primero hay que enseñarle al mapa dónde está la escuela (solo una vez, para todos)") + `
      <div class="mpx-bd">${msg ? `<p><b>${esc(msg)}</b></p>` : ""}${st.cal ? `<p>${st.cal.pt ? "Si la cruz está donde estás parado, toca «Estoy aquí». Si no, toca otra vez en el mapa." : "Toca en el mapa el lugar exacto donde estás parado."}</p>` : fit ? `<p>El punto azul eres tú y el abanico muestra hacia dónde miras; el círculo es el margen de error.</p>${gpsQual()}${n < 3 ? steps : ""}` : steps}</div>
      <div class="mpx-act">${st.cal ? `<button type="button" class="blue" data-a="calhere"${st.cal.pt ? "" : " disabled"}>${st.cal.pt ? "Estoy aquí" : "Toca tu lugar en el mapa"}</button><button type="button" class="sec" data-a="calend">Listo</button>` : `${fit ? `<button type="button" class="blue" data-a="follow">${st.follow ? "Dejar de seguirme" : "Seguirme"}</button>` : ""}<button type="button" class="blue" data-a="calguide">🧭 Calibración guiada</button><button type="button" class="sec" data-a="calstart">${n ? "Agregar punto a mano" : "Calibrar a mano"}</button>${n ? `<button type="button" class="sec" data-a="calclear">Borrar puntos</button>` : ""}`}</div>`);
    need();
  }
  /* calibración guiada: puntos fijos y fáciles de reconocer, repartidos por todo el plantel.
     Te paras ahí, el celular mide quieto y el punto queda amarrado al lugar exacto del plano (sin tocar el mapa) */
  const GUIA = () => { const E = (id) => (CAMPUS.edificios.find((f) => f.id === id) || {}).r; const L = [];
    L.push({ k: "entrada", n: "Entrada principal", d: "Párate en la puerta de entrada, sobre la banqueta de la avenida.", p: [ENTRADA.x, ENTRADA.y] });
    const lab = E("e3"); if (lab) L.push({ k: "lab", n: "Esquina de " + fpName("e3"), d: "Párate pegado a la esquina de afuera que da hacia el estacionamiento de maestros (arriba a la derecha en el mapa).", p: [lab.x1, lab.y0] });
    const dom = E("e9"); if (dom) L.push({ k: "domo", n: "Esquina del " + fpName("e9"), d: "Párate en la esquina de abajo a la izquierda del domo (la del lado del patio y la barda).", p: [dom.x0, dom.y1] });
    const cas = E("e14"); if (cas) L.push({ k: "caseta", n: fpName("e14") || "Caseta", d: "Párate junto a la caseta del fondo del patio.", p: [(cas.x0 + cas.x1) / 2, (cas.y0 + cas.y1) / 2] });
    const rp = E("e5"); if (rp) L.push({ k: "poniente", n: "Esquina de " + fpName("e5"), d: "Párate en la esquina de arriba a la izquierda de este edificio (la más cercana a la barda poniente).", p: [rp.x0, rp.y0] });
    return L; };
  function calGuide(i) {
    const L = GUIA(); if (i >= L.length) { st.guia = null; st.cal = null; const f = fit; gpsCard(f && f.err != null ? `Listo. Plano calibrado: ±${f.err < 1 ? "<1" : nf(Math.round(f.err))} m con ${f.used} puntos.` : "Listo. Prende tu ubicación para ver tu punto."); return; }
    const g = L[i], done = plan.geo.pts.some((p) => p.src === "guia:" + g.k); st.guia = { i, g }; st.cal = { pt: g.p, guia: true };
    show("gps", head(`Calibración guiada · ${i + 1} de ${L.length}`, g.n, true) + `<div class="mpx-bd"><p>${esc(g.d)}</p><p style="font-size:13px;opacity:.8">Está marcado con 📌 en el mapa. Quédate quieto, al aire libre y con el celular en la mano unos 10 a 20 segundos.${done ? " Este punto ya estaba medido: si lo mides de nuevo se reemplaza." : ""}</p></div>
      <div class="mpx-act"><button type="button" class="blue" data-a="gmeasure">📍 Ya estoy aquí · medir</button><button type="button" class="sec" data-a="gskip">Saltar</button><button type="button" class="sec" data-a="gend">Terminar</button></div>`, { keep: st.cardKind === "gps" });
    lookAt(g.p[0], g.p[1], 0, Math.max(cam.scale, 2.2)); need();
  }
  async function calMeasure(b) {
    const G = st.guia; if (!G) return; b.disabled = true;
    try {
      const r = await sample(20000, (n, good, sec) => { b.textContent = `Quieto… ${sec} s · ${good} lecturas buenas`; });
      if (r.acc > 25) { toast("La señal está muy débil aquí. Sal a un lugar más abierto y vuelve a intentar."); b.disabled = false; b.textContent = "📍 Intentar otra vez"; return; }
      plan.geo.pts = plan.geo.pts.filter((p) => p.src !== "guia:" + G.g.k);
      plan.geo.pts.push({ lat: +r.lat.toFixed(7), lon: +r.lon.toFixed(7), x: Math.round(G.g.p[0] * 10) / 10, y: Math.round(G.g.p[1] * 10) / 10, acc: Math.round(r.acc * 10) / 10, at: Date.now(), src: "guia:" + G.g.k });
      if (plan.geo.pts.length > 70) plan.geo.pts = plan.geo.pts.slice(-70);
      savePlan(); toast(`✓ Medido (±${nf(Math.max(1, Math.round(r.acc)))} m). Vamos al siguiente.`); calGuide(G.i + 1);
    } catch (e) { b.disabled = false; b.textContent = "📍 Intentar otra vez"; toast(geoErr(e)); }
  }
  function gpsQual() {
    const f = fit, me = st.me && !st.me.manual ? st.me : null, q = (m) => (m <= 3 ? "excelente" : m <= 6 ? "buena" : m <= 12 ? "regular" : "débil");
    const lines = [];
    if (f) lines.push(f.err != null ? `<b>Plano calibrado:</b> ±${f.err < 1 ? "<1" : nf(Math.round(f.err))} m con ${f.used} punto${f.used === 1 ? "" : "s"}${f.bad ? ` (${f.bad} descartado${f.bad === 1 ? "" : "s"} por no cuadrar)` : ""}` : `<b>Plano calibrado</b> con ${f.n} punto${f.n === 1 ? "" : "s"}: agrega ${3 - f.n} más para afinarlo`);
    if (me) lines.push(`<b>Tu señal ahora:</b> ±${nf(Math.max(1, Math.round(me.acc)))} m (${q(me.acc)})${me.raw > 15 ? ". Sal a un lugar abierto, lejos de techos y paredes altas, para que mejore." : ""}`);
    else if (st.watch != null) lines.push("Buscando tu señal… en unos segundos se afina sola.");
    lines.push("Tip: escanear el letrero QR de una puerta también afina el mapa para todos.");
    return `<ul style="margin:8px 0 0;padding-left:18px;font-size:13px;line-height:1.5">${lines.map((x) => `<li>${x}</li>`).join("")}</ul>`;
  }
  function sample(ms, onProg) { // lee el GPS varios segundos quieto y promedia solo las lecturas buenas
    return new Promise((ok, bad) => {
      const got = []; let id = null, done = false;
      const end = () => { if (done) return; done = true; if (id != null) navigator.geolocation.clearWatch(id); clearTimeout(tm); clearInterval(chk);
        if (!got.length) return bad(new Error("sin señal"));
        const amin = Math.min(...got.map((g) => g.acc)); let use = got.filter((g) => g.acc <= Math.max(amin * 1.6, amin + 3));
        const avg = (L) => { let w = 0, la = 0, lo = 0; for (const g of L) { const k = 1 / Math.max(1, g.acc * g.acc); w += k; la += g.lat * k; lo += g.lon * k; } return { lat: la / w, lon: lo / w }; };
        let m = avg(use);
        if (use.length >= 4) { const o = { lat: m.lat, lon: m.lon }, d = use.map((g) => Math.hypot(...enu(g.lat, g.lon, o))), sd = Math.sqrt(d.reduce((s2, x) => s2 + x * x, 0) / d.length); const keep = use.filter((g, i2) => d[i2] <= Math.max(2, 2 * sd)); if (keep.length >= 3) { use = keep; m = avg(use); } }
        const med = use.map((g) => g.acc).sort((x, y) => x - y)[use.length >> 1];
        ok({ lat: m.lat, lon: m.lon, acc: Math.max(1.5, use.length >= 5 ? med * 0.6 : med), n: use.length }); };
      const tm = setTimeout(end, ms), t0 = Date.now();
      const chk = setInterval(() => { if (done) return; const good = got.filter((g) => g.acc <= 8).length; if (onProg) onProg(got.length, good, Math.round((Date.now() - t0) / 1000)); if ((Date.now() - t0 >= 8000 && good >= 8) || (Date.now() - t0 >= 12000 && got.some((g) => g.acc <= 12))) end(); }, 500);
      id = navigator.geolocation.watchPosition((p) => { got.push({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy || 50 }); },
        (e) => { if (!got.length && e && e.code === 1) { done = true; clearTimeout(tm); clearInterval(chk); if (id != null) navigator.geolocation.clearWatch(id); bad(e); } }, { enableHighAccuracy: true, maximumAge: 0, timeout: ms });
    });
  }
  const geoErr = (e) => (e && e.code === 1 ? "El celular no dio permiso de ubicación. Actívalo para este sitio en los ajustes del navegador." : "No llegó la señal de ubicación. Sal a un lugar abierto y vuelve a intentar.");
  function onOrient(e) {
    let h = null; if (typeof e.webkitCompassHeading === "number") h = e.webkitCompassHeading; else if (e.absolute && typeof e.alpha === "number") h = 360 - e.alpha;
    if (h == null) return; const sc2 = screen.orientation && typeof screen.orientation.angle === "number" ? screen.orientation.angle : 0; const hn = (h + sc2 + 360) % 360; if (st.head == null) st.head = hn; else { const d = ((hn - st.head + 540) % 360) - 180; st.head = (st.head + d * 0.25 + 360) % 360; } need(); // suavizado: la flecha no tiembla
  }
  async function startCompass() {
    try { if (typeof DeviceOrientationEvent !== "undefined" && typeof DeviceOrientationEvent.requestPermission === "function") { const r = await DeviceOrientationEvent.requestPermission(); if (r !== "granted") return; } } catch (e) { return; }
    window.addEventListener("deviceorientationabsolute", onOrient); window.addEventListener("deviceorientation", onOrient);
  }
  function stopCompass() { window.removeEventListener("deviceorientationabsolute", onOrient); window.removeEventListener("deviceorientation", onOrient); st.head = null; }
  /* filtro del punto azul: promedia lecturas según su precisión (Kalman), ignora brincos imposibles caminando
     y, si estás afuera, lo pega al andador más cercano cuando la señal lo permite */
  function gpsFix(lat, lon, acc, t) {
    acc = clamp(acc || 30, 2.5, 300); const w = geoTo(fit, lat, lon); if (st.rawOn) { (st.raw = st.raw || []).push([w[0], w[1], acc]); if (st.raw.length > 200) st.raw.shift(); }
    const kf = (st.kf = kfStep(st.kf, w, acc, t)); if (kf.held) return false;
    if (st.me && st.me.manual && Date.now() - (st.me.at || 0) < 90000 && dist([kf.x, kf.y], [st.me.x, st.me.y]) / UPM < 30) return false; // acabas de decir dónde estás: eso manda un rato
    let p = [kf.x, kf.y]; const sdm = Math.sqrt(kf.v) / UPM;
    if (st.snap !== false && !inBldg(p, 1.5 * UPM)) { const q = onWalk(p); if (q && q.d / UPM <= Math.min(6, Math.max(2.5, sdm * 1.5))) p = q.q; }
    st.me = { x: p[0], y: p[1], acc: Math.max(sdm, fit && fit.err ? fit.err : 0), raw: acc, n: (st.me && !st.me.manual ? st.me.n || 0 : 0) + 1 };
    return true;
  }
  function startTrack() {
    if (!geoOk() || st.watch != null || !fit) return;
    st.kf = null;
    st.watch = navigator.geolocation.watchPosition((p) => {
      if (!gpsFix(p.coords.latitude, p.coords.longitude, p.coords.accuracy, p.timestamp || Date.now())) return;
      nearest(); if (st.cardKind === "gps" && !st.cal && !card.hidden && Date.now() - (st.gq || 0) > 4000) { st.gq = Date.now(); gpsCard(); }
      if (st.nav) navTick(); else if (st.follow && !cam.anim) lookAt(st.me.x, st.me.y, 0, Math.max(cam.scale, 2.4)); need();
    }, (e) => { if (e && e.code === 1) { stopTrack(); gpsCard(geoErr(e)); } else if (!st.me) toast("Buscando señal de GPS…"); /* fallas pasajeras: se sigue escuchando */ }, { enableHighAccuracy: true, maximumAge: 0, timeout: 20000 });
    $q('[data-a="gps"]').setAttribute("aria-pressed", "true");
  }
  function stopTrack() { if (st.nav) { st.nav = null; if (st.ar) arClose(); } if (st.watch != null && geoOk()) navigator.geolocation.clearWatch(st.watch); st.watch = null; st.me = null; st.kf = null; st.follow = false; stopCompass(); chip.hidden = true; $q('[data-a="gps"]').setAttribute("aria-pressed", "false"); need(); }
  function nearest() {
    if (!st.me) return; let best = null;
    for (const f of CAMPUS.edificios) { const dx = Math.max(f.r.x0 - st.me.x, 0, st.me.x - f.r.x1), dy = Math.max(f.r.y0 - st.me.y, 0, st.me.y - f.r.y1), d = Math.hypot(dx, dy) / UPM; if (!best || d < best.d) best = { f, d }; }
    if (!best || best.d > 40) { chip.textContent = "Estás fuera del plantel"; chip.dataset.fp = ""; }
    else { chip.textContent = (best.d < 3 ? "Estás en " : "Cerca de ") + fpName(best.f.id) + (st.me.manual ? "" : ` · ±${Math.max(1, Math.round(st.me.acc))} m`); chip.dataset.fp = best.f.id; }
    chip.hidden = false;
  }

  /* ---------- búsqueda ---------- */
  function search(q) {
    q = norm(q); res.innerHTML = ""; clr.hidden = !q; if (q.length < 2) { res.hidden = true; return; }
    const out = [];
    for (const p of plan.poi) { const ty = POI[p.t] || POI.otro; if (norm((p.n || "") + " " + ty.n + " " + (p.nota || "")).includes(q)) out.push({ k: "poi", id: p.id, t: p.n || ty.n, s: ty.n + (p.nota ? " · " + p.nota : ""), i: ty.e, w: 0 }); }
    const qn = /^\d{1,2}$/.test(q) ? "AULA " + q : null;
    for (const P of M.secs.values()) { const nm = norm(P.name); if (qn ? nm === qn : nm.includes(q) || norm(info(P.key).ref).includes(q)) out.push({ k: "sec", id: P.sid, t: P.name, s: fpName(P.fp.id) + (P.n ? " · " + nf(P.n) + " artículos" : ""), i: SEC_ICO[P.kind] || "📍", w: -1 }); }
    for (const f of CAMPUS.edificios) if (norm(fpName(f.id)).includes(q)) out.push({ k: "fp", id: f.id, t: fpName(f.id), s: "Edificio del plantel", i: "🏫", w: 0 });
    for (const r of M.rooms.values()) if (norm(r.name).includes(q) || norm(r.key).includes(q) || norm(info(r.key).ref).includes(q)) out.push({ k: "room", id: r.key, t: r.name, s: where(r) + " · " + nf(r.n) + " artículos", i: "▦", w: 1 });
    for (const [pk, p] of M.people) { const nm = (M.d.pl && M.d.pl[pk]) || pk; if (norm(nm).includes(q)) out.push({ k: "per", id: pk, t: nm, s: nf(p.n) + " artículos en " + p.rooms.length + " lugar(es)", i: "●", w: 2 }); }
    if (/\d/.test(q) || q.length > 3) { let n = 0; for (const it of M.d.items) { if (n >= 8) break; if (String(it.mb || "").toUpperCase() === q || nmb(it).startsWith(q) || nds(it).includes(q)) { const r = M.rooms.get(it.a == null ? "" : it.a); out.push({ k: "item", id: it.k, t: it.ds || "Artículo", s: "Marbete " + (it.mb || "") + (r ? " · " + r.name : ""), i: "#", w: 3 }); n++; } } }
    if (q.length >= 3 && !/^\d+$/.test(q)) { let n = 0; for (const it of M.d.items) if (nds(it).includes(q)) n++; if (n >= 2) out.unshift({ k: "filt", id: q, t: `Ver dónde hay «${q.toLowerCase()}»`, s: `${nf(n)} artículos en el plantel, pintados en el mapa`, i: "🔥", w: -2 }); }
    if (/^ABIERT|^QUE (ESTA|HAY) ABIERTO/.test(q)) { for (const P of M.secs.values()) { const o = horario(info(P.key).h); if (o && o.open) out.push({ k: "sec", id: P.sid, t: P.name, s: fpName(P.fp.id) + " · " + o.t, i: "🕘", w: -1 }); } for (const r of M.rooms.values()) { const o = horario(info(r.key).h); if (o && o.open) out.push({ k: "room", id: r.key, t: r.name, s: where(r) + " · " + o.t, i: "🕘", w: -1 }); } }
    // con tu ubicación, los puntos útiles salen del más cercano al más lejano
    if (st.me) for (const o of out) if (o.k === "poi") { const p = plan.poi.find((x) => x.id === o.id); if (p) { const m = route([st.me.x, st.me.y], { pt: [p.x, p.y] }).m; o.w = m / 10000; o.s = `a unos ${nf(Math.max(5, Math.round(m / 5) * 5))} m · ` + o.s; } }
    out.sort((a, b) => a.w - b.w);
    res.innerHTML = out.slice(0, 16).map((o, i) => `<button type="button" data-i="${i}"><i>${o.i}</i><span><b>${esc(o.t)}</b><small>${esc(o.s)}</small></span></button>`).join("") || (/^ABIERT|^QUE (ESTA|HAY) ABIERTO/.test(q) ? `<button type="button" disabled><span><b>No hay lugares abiertos con horario</b><small>Ponle su horario a cada lugar en «Datos del lugar» para saber qué está abierto</small></span></button>` : `<button type="button" disabled><span><b>Nada con «${esc(q.toLowerCase())}»</b><small>Prueba con otra palabra o abre «Lugares» para ver la lista completa</small></span></button>`);
    res._o = out.slice(0, 16); res.hidden = false;
  }
  function choose(o) {
    res.hidden = true; inp.blur(); st.hl = new Set(); st.hlPer = null; st.route = null; st.tour = null;
    if (o.k === "filt") { setFilt(o.id); return; }
    if (o.k === "sec") { const P = M.secs.get(o.id); if (P) openSec(P); }
    else if (o.k === "fp") openFp(o.id);
    else if (o.k === "poi") { const p = plan.poi.find((x) => x.id === o.id); if (p) openPoi(p); }
    else if (o.k === "room") { st.hl = new Set([o.id]); const r = M.rooms.get(o.id); if (r) openRoom(r); }
    else if (o.k === "per") personCard(o.id); else itemCard(o.id);
  }

  /* ---------- gestos ---------- */
  const ptr = new Map(); let drag = null, tap = null, pinch = null;
  function pos(e) { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  cv.addEventListener("pointerdown", (e) => {
    try { cv.setPointerCapture(e.pointerId); } catch (x) {} ptr.set(e.pointerId, pos(e)); cam.anim = null; res.hidden = true; if (st.prev) stopPreview();
    if (ptr.size === 1) { const [x, y] = pos(e); tap = { x, y, t: performance.now(), moved: false }; drag = { x, y, rot: e.button === 2 || e.shiftKey || e.ctrlKey }; }
    else if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: cam.scale, mx: (a[0] + b[0]) / 2, my: (a[1] + b[1]) / 2, tx: cam.tx, ty: cam.ty, ang: Math.atan2(b[1] - a[1], b[0] - a[0]), yaw: cam.yaw }; drag = null; if (tap) tap.moved = true; }
  });
  cv.addEventListener("contextmenu", (e) => e.preventDefault());
  cv.addEventListener("pointermove", (e) => {
    const p = pos(e);
    if (!ptr.has(e.pointerId)) { hover(p[0], p[1]); return; }
    ptr.set(e.pointerId, p);
    if (ptr.size === 2 && pinch) {
      st.follow = false;
      const [a, b] = [...ptr.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), k = clamp(pinch.s * (d / pinch.d), 0.15, 12);
      const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, r = k / pinch.s;
      cam.scale = k; cam.tx = (mx - S.w / 2) - (pinch.mx - S.w / 2 - pinch.tx) * r; cam.ty = (my - S.h / 2) - (pinch.my - S.h / 2 - pinch.ty) * r;
      // girar con dos dedos
      let da = Math.atan2(b[1] - a[1], b[0] - a[0]) - pinch.ang; if (da > Math.PI) da -= TAU; if (da < -Math.PI) da += TAU; if (Math.abs(da) > 0.08) cam.yaw = pinch.yaw - da;
      need(); return;
    }
    if (!drag) return;
    const dx = p[0] - drag.x, dy = p[1] - drag.y;
    if (tap && Math.hypot(p[0] - tap.x, p[1] - tap.y) > 6) tap.moved = true;
    if (!tap || tap.moved) {
      st.follow = false;
      // un dedo o arrastrar = mover el mapa · dos dedos = acercar y girar · clic derecho o Shift = girar e inclinar
      if (drag.rot) { if (Math.abs(dy) > Math.abs(dx)) cam.pitch = clamp(cam.pitch + dy * 0.0055, 0.38, 1.45); else cam.yaw -= dx * 0.0085; }
      else { cam.tx += dx; cam.ty += dy; }
      drag.x = p[0]; drag.y = p[1]; need();
    }
  });
  const up = (e) => {
    const was = ptr.has(e.pointerId); ptr.delete(e.pointerId); if (!was) return;
    if (ptr.size < 2) pinch = null;
    if (ptr.size === 0) { if (tap && !tap.moved) { const dt = performance.now() - tap.t; if (dt < 500) onTap(tap.x, tap.y); else if (dt < 2500 && !st.cal && !st.measure && !st.pinI && !st.addPoi) onLong(tap.x, tap.y); } drag = null; tap = null; }
    else if (ptr.size === 1) { const [p] = [...ptr.values()]; drag = { x: p[0], y: p[1] }; }
  };
  const nearB = (p) => { let best = null; for (const b of M.fps) { const R = b.f.r, d = Math.hypot(Math.max(R.x0 - p[0], 0, p[0] - R.x1), Math.max(R.y0 - p[1], 0, p[1] - R.y1)) / UPM; if (!best || d < best.d) best = { b, d }; } return best; };
  /* dejar presionado un punto del mapa: qué hacer ahí */
  function onLong(x, y) {
    try { navigator.vibrate && navigator.vibrate(25); } catch (e) { } lpCard(unproj(x, y), { push: !card.hidden });
  }
  function lpCard(pt, opt) {
    st.lpPt = pt; const nb = nearB(pt), dE = Math.round(route(null, { pt }).m / 5) * 5;
    show("lp", head("Este punto", `${nb ? (nb.d < 2 ? "Dentro de " : `A ${nf(Math.max(1, Math.round(nb.d)))} m de `) + esc(fpName(nb.b.id)) : "En el plantel"} · ${nf(dE)} m caminando desde la entrada`, true) + `<div class="mpx-bd"><p style="font-size:13px;opacity:.8">Dejaste presionado aquí. ¿Qué quieres hacer?</p></div>
      <div class="mpx-act"><button type="button" class="blue" data-a="lpgo">${IC.walk}Cómo llegar aquí</button><button type="button" class="sec" data-a="lphere">📍 Estoy aquí</button><button type="button" class="sec" data-a="lppoi">➕ Punto útil aquí</button><button type="button" class="sec" data-a="lprep">⚠️ Reportar aquí</button><button type="button" class="sec" data-a="lpmeas">📏 Medir desde aquí</button></div>`, Object.assign({ state: { pt } }, opt || {}));
    need();
  }
  function onTap(x, y) {
    if (st.mini && x >= st.mini.x && x <= st.mini.x + st.mini.w && y >= st.mini.y && y <= st.mini.y + st.mini.h) { const m = st.mini, wx = m.b.x0 + ((x - m.x) / m.w) * (m.b.x1 - m.b.x0), wy = m.b.y0 + ((y - m.y) / m.h) * (m.b.y1 - m.b.y0); st.follow = false; lookAt(wx, wy, 0, cam.scale); return; }
    if (st.treeMode && st.cardKind === "trees") { treeTap(x, y); return; }
    if (st.pathEd && st.cardKind === "paths") { pathTap(x, y); return; }
    if (st.cal && st.cal.guia) { toast("Párate en el lugar del 📌 y toca «Ya estoy aquí»"); return; }
    if (st.cal) { st.cal.pt = unproj(x, y); gpsCard(); return; }
    if (st.measure) { st.measure.push(unproj(x, y)); measureCard(); return; }
    if (st.pinI) { st.pinPt = unproj(x, y); pinForm(); return; }
    if (st.addPoi) { st.addPoi.pt = unproj(x, y); const t = card.querySelector("[data-pt][aria-pressed=true]"); if (t) st.addPoi.t = t.dataset.pt; poiForm(null); return; }
    const h = hit(x, y); st.hl = new Set(); st.hlPer = null;
    if (h && h.kind === "sec") { st.route = null; st.tour = null; openSec(h.r); }
    else if (h && h.kind === "room") { st.route = null; st.tour = null; openRoom(h.r); }
    else if (h && h.kind === "fp") { st.route = null; st.tour = null; openFp(h.b.id); }
    else if (h && h.kind === "st") openStage(h.b);
    else if (h && h.kind === "poi") { st.route = null; openPoi(h.p); }
    else if (h && h.kind === "item") { st.route = null; itemCard(h.tok, { push: !card.hidden }); }
    else if (h && h.kind === "gate") { toast("Entrada principal, sobre la avenida"); }
    else if (!card.hidden && !["gps", "go", "tour", "poiform", "redit", "fpedit", "pinform", "item"].includes(st.cardKind)) closeCard(); else need();
  }
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  cv.addEventListener("wheel", (e) => { e.preventDefault(); st.follow = false; const p = pos(e), k = clamp(cam.scale * Math.exp(-e.deltaY * 0.0015), 0.15, 12), r = k / cam.scale; cam.tx = (p[0] - S.w / 2) - (p[0] - S.w / 2 - cam.tx) * r; cam.ty = (p[1] - S.h / 2) - (p[1] - S.h / 2 - cam.ty) * r; cam.scale = k; need(); }, { passive: false });
  cv.addEventListener("keydown", (e) => {
    const k = e.key; let used = true;
    if (k === "ArrowLeft") cam.tx += 40; else if (k === "ArrowRight") cam.tx -= 40; else if (k === "ArrowUp") cam.ty += 40; else if (k === "ArrowDown") cam.ty -= 40;
    else if (k === "q" || k === "Q") cam.yaw += 0.12; else if (k === "e" || k === "E") cam.yaw -= 0.12;
    else if (k === "+" || k === "=") zoom(1.25); else if (k === "-") zoom(0.8); else if (k === "Escape") closeCard(); else used = false;
    if (used) { e.preventDefault(); need(); }
  });
  function zoom(f) { const k = clamp(cam.scale * f, 0.15, 12), r = k / cam.scale; cam.tx *= r; cam.ty *= r; cam.scale = k; need(); }
  function hover(x, y) {
    const h = hit(x, y), key = h ? (h.r || h.b || h.p || h.kind) : null;
    if (key === st.hover) return; st.hover = key; cv.style.cursor = h ? "pointer" : "grab";
    if (!h) { tip.hidden = true; return; }
    tip.textContent = h.kind === "room" || (h.kind === "sec" && h.r) ? `${h.r.name} · ${nf(h.r.n)}` : h.kind === "fp" ? `${fpName(h.b.id)}${h.b.n ? " · " + nf(h.b.n) : ""}` : h.kind === "poi" ? (h.p.n || (POI[h.p.t] || POI.otro).n) : h.kind === "gate" ? "Entrada principal" : h.kind === "item" ? "📦 " + shortDs(h.tok) : h.b && h.b.name ? `Por ubicar: ${h.b.name}` : "";
    tip.style.left = x + "px"; tip.style.top = y + "px"; tip.hidden = !tip.textContent;
  }
  function setFloor(f) { st.floor = f; root.querySelectorAll("[data-fl]").forEach((x) => x.setAttribute("aria-pressed", x.dataset.fl === f ? "true" : "false")); need(); }

  /* ---------- controles ---------- */
  root.addEventListener("pointerdown", voiceUnlock, { passive: true });
  root.addEventListener("click", async (e) => {
    const b = e.target.closest("button"); if (!b || !root.contains(b) || b.disabled) return;
    const a = b.dataset.a, m = b.dataset.m;
    if (m) { setMode(m); return; }
    if (b.dataset.fl) { setFloor(b.dataset.fl); return; }
    if (b.dataset.p) { card.querySelectorAll("[data-p]").forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false")); return; }
    if (b.dataset.pt) { card.querySelectorAll("[data-pt]").forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false")); if (st.addPoi) st.addPoi.t = b.dataset.pt; const es = card.querySelector("[data-estado]"); if (es) es.hidden = b.dataset.pt !== "reporte"; return; }
    if (b.dataset.ins != null && card._ins) { const x = card._ins[+b.dataset.ins]; if (!x || !x.a) return; const [k, ...v] = x.a.split(":"), id = v.join(":"); if (k === "stage") { if (M.stage[0]) openStage(M.stage[0]); } else if (k === "per") personCard(id, { push: true }); else if (k === "fp") openFp(id, false, { push: true }); else if (k === "room") { const r = M.rooms.get(id); if (r) openRoom(r, true, { push: true }); } else if (k === "poi") { const p = plan.poi.find((z) => z.id === id); if (p) openPoi(p, { push: true }); } return; }
    if (b.dataset.tk) { teams(+b.dataset.tk); return; }
    if (b.dataset.team != null) { shareTeam(+b.dataset.team); return; }
    if (b.dataset.es) { card.querySelectorAll("[data-es]").forEach((x) => x.setAttribute("aria-pressed", x === b ? "true" : "false")); return; }
    if (b.dataset.ri != null && res._r) { const x = res._r[+b.dataset.ri]; res.hidden = true; inp.blur(); if (x) api.focus(x.k, x.id); return; }
    if (b.dataset.rk) { api.focus(b.dataset.rk, b.dataset.rid); return; }
    if (b.dataset.i != null && res._o) { choose(res._o[+b.dataset.i]); return; }
    if (b.dataset.per) { personCard(b.dataset.per, { push: true }); return; }
    if (b.dataset.it) { if (opts.onOpen) opts.onOpen("item", b.dataset.it); return; }
    if (b.dataset.sec && !a) { const P = M.secs.get(b.dataset.sec); if (P) { st.route = null; openSec(P, true, { push: true }); } return; }
    if (b.dataset.room) { const r = M.rooms.get(b.dataset.room); if (r) { st.hl = new Set([r.key]); st.route = null; st.tour = null; openRoom(r, true, { push: true }); } return; }
    if (b.dataset.fp && !a) { st.route = null; if (st.cardKind !== "tour" && st.cardKind !== "missing") st.tour = null; openFp(b.dataset.fp, false, { push: true }); return; }
    if (b.dataset.poi && !a) { const p = plan.poi.find((x) => x.id === b.dataset.poi); if (p) openPoi(p, { push: true }); return; }
    if (b.dataset.stage) { const s = M.stage.find((x) => x.z === b.dataset.stage); if (s) openStage(s); return; }
    if (b.dataset.ph) { const k = b.dataset.bid + "/" + b.dataset.ph; try { viewer.querySelector("img").src = await (thumbs.get(k) || opts.fotoGet(b.dataset.bid, b.dataset.ph)); viewer.hidden = false; } catch (x) {} return; }
    if ((a === "close" || a === "back") && st.prev) stopPreview();
    if (a === "close" && st.nav) { navEnd(); return; }
    if (a === "close" && st.cardKind === "filt") { setFilt(null); return; }
    if (a === "close") { st.teams = null; st.measure = null; }
    if (a === "close") { st.hl = new Set(); st.hlPer = null; st.route = null; st.tour = null; if (st.cal) st.cal = null; closeCard(); }
    else if (a === "back") { if (st.cardKind === "go") st.route = null; if (st.cardKind === "tour" || st.cardKind === "stops" || st.cardKind === "missing") st.tour = null; if (st.cardKind === "poiform") st.addPoi = null; if (st.cardKind === "pinform") { st.pinI = null; st.pinPt = null; } back(); }
    else if (a === "area") { if (opts.onOpen && card.dataset.key != null) opts.onOpen("area", card.dataset.key); }
    else if (a === "per") { if (opts.onOpen && card.dataset.per) opts.onOpen("per", card.dataset.per); }
    else if (a === "go") { const s = JSON.parse(card.dataset.state || "{}"); if (s.kind === "sec") goTo("sec", s.sid); else if (s.kind === "room") goTo("room", s.key); else if (s.kind === "fp") goTo("fp", s.id); else if (s.kind === "poi") goTo("poi", s.id); else if (s.kind === "item") goTo("item", s.tok); }
    else if (a === "mic") listen();
    else if (a === "ins") openInsights();
    else if (a === "filtx") setFilt(null);
    else if (a === "teams") teams(2);
    else if (a === "measure") { st.measure = []; measureCard(); }
    else if (a === "mclear") { st.measure = []; measureCard(); }
    else if (a === "mdone") { st.measure = null; closeCard(); }
    else if (a === "sun") { st.sun = st.sun === false; const o = {}; for (const [kk] of LAYS) if (st[kk] === false) o[kk] = false; try { localStorage.setItem("cnlp_mapa_layers", JSON.stringify(o)); } catch (e) { } openInsights({ keep: true }); need(); }
    else if (a === "sign") { const s = JSON.parse(card.dataset.state || "{}"); if (s.kind === "sec") { const P = M.secs.get(s.sid); if (P) printSigns([P]); } else if (s.kind === "fp") { const b = M.fpMap.get(s.id); if (b && b.secs.length) printSigns(b.secs); } }
    else if (a === "here2") { const s = JSON.parse(card.dataset.state || "{}"), k0 = st.kf, kk = s.kind === "sec" ? ["sec", s.sid] : s.kind === "room" ? ["room", s.key] : s.kind === "fp" ? ["fp", s.id] : null; if (kk && setHere(kk[0], kk[1]) && k0 && dist([k0.x, k0.y], [st.me.x, st.me.y]) / UPM <= 25) autoCal(kk[0], kk[1]); }
    else if (a === "pin") { const s = JSON.parse(card.dataset.state || "{}"); if (s.tok) pinStart(s.tok); }
    else if (a === "pinhere") { const s = JSON.parse(card.dataset.state || "{}"); if (s.tok) pinStart(s.tok, true); }
    else if (a === "pinsave") pinSave(false);
    else if (a === "pindel") pinSave(true);
    else if (a === "ficha") { const s = JSON.parse(card.dataset.state || "{}"); if (s.tok && opts.onOpen) opts.onOpen("item", s.tok); }
    else if (a === "missing") { st.route = null; openMissing(); }
    else if (a === "layers") openLayers();
    else if (a === "dev") devCard();
    else if (a === "trees") treeCard();
    else if (a === "paths") { st.pathUndo = null; pathCard(); }
    else if (a === "pmode") { st.pathEd.mode = b.dataset.pm; st.pathEd.pts = []; pathCard({ keep: true }); }
    else if (a === "pundo") { st.pathEd.pts.pop(); pathCard({ keep: true }); }
    else if (a === "pclear") { st.pathEd.pts = []; pathCard({ keep: true }); }
    else if (a === "psave") pathSave();
    else if (a === "prestore") { plan.pathOff = []; st.pathUndo = null; savePlan(); toast("Caminos originales restaurados"); pathCard({ keep: true }); }
    else if (a === "prestore1") { const U2 = st.pathUndo; st.pathUndo = null; if (U2) { if (U2.t === "path") plan.paths.push(U2.v); else if (U2.t === "off") plan.pathOff = plan.pathOff.filter((k) => k !== U2.v); else if (U2.t === "new") plan.paths = plan.paths.filter((q) => q.id !== U2.v); savePlan(); } pathCard({ keep: true }); }
    else if (a === "pdone") { st.pathEd = null; closeCard(); }
    else if (a === "tt") { st.treeMode.t = b.dataset.t; st.treeMode.del = false; treeCard({ keep: true }); }
    else if (a === "tdel") { st.treeMode.del = !st.treeMode.del; treeCard({ keep: true }); }
    else if (a === "tbase") { plan.treesBase = plan.treesBase === false; savePlan(); treeCard({ keep: true }); }
    else if (a === "tundo") { plan.trees.pop(); savePlan(); treeCard({ keep: true }); }
    else if (a === "tdone") { st.treeMode = null; closeCard(); }
    else if (a === "walknew" || a === "walkagain") walkSetup();
    else if (a === "walkhere") { const d = st.dest; const to = d ? (d.kind === "sec" ? "sec:" + d.key : d.kind === "fp" ? "fp:" + d.key : d.kind === "poi" ? "poi:" + d.key : d.fpid ? "fp:" + d.fpid : null) : null; const near = st.me ? nearB([st.me.x, st.me.y]) : null; walkSetup(near && near.d < 15 ? "fp:" + near.b.id : null, to); }
    else if (a === "walkstart") walkStart();
    else if (a === "walkok") walkDone();
    else if (a === "walkx") { walkStop(); try { speechSynthesis.cancel(); } catch (e) { } st.route = null; closeCard(); toast("Recorrido cancelado"); }
    else if (a === "devwdel") { plan.walks = plan.walks.filter((w) => w.id !== b.dataset.i); plan.geo.pts = plan.geo.pts.filter((p) => !(p.src || "").startsWith("walk:" + b.dataset.i + ":")); savePlan(); devCard({ keep: true }); }
    else if (a === "devpdel") { plan.geo.pts.splice(+b.dataset.i, 1); savePlan(); devCard({ keep: true }); }
    else if (a === "devautodel") { plan.geo.pts = plan.geo.pts.filter((p) => !p.auto); savePlan(); devCard({ keep: true }); toast("Borré los puntos automáticos"); }
    else if (a === "devraw") { st.rawOn = !st.rawOn; if (!st.rawOn) st.raw = []; devCard({ keep: true }); }
    else if (a === "devexp") devExport();
    else if (a === "lpgo" || a === "lphere" || a === "lppoi" || a === "lprep" || a === "lpmeas") {
      const pt = (JSON.parse(card.dataset.state || "{}").pt) || st.lpPt; if (!pt) return; st.lpPt = null;
      if (a === "lpgo") goTo("pt", pt);
      else if (a === "lphere") { const k0 = st.watch != null ? st.kf : null; st.me = { x: pt[0], y: pt[1], acc: 3, manual: true, at: Date.now() }; nearest(); closeCard();
        if (k0) { const d = dist([k0.x, k0.y], pt) / UPM; toast(`Tu GPS te marcaba a ${nf(Math.round(d))} m de aquí${d <= 30 ? ". Lo uso para afinar el mapa." : "."}`); if (d <= 30) autoCal("pt", Math.round(pt[0]) + "," + Math.round(pt[1])); }
        else toast("Listo: las rutas saldrán de este punto"); }
      else if (a === "lppoi" || a === "lprep") { st.addPoi = { pt, t: a === "lprep" ? "reporte" : "bano" }; poiForm(null); }
      else { st.measure = [pt]; measureCard(); }
      need();
    }
    else if (a === "lay") setLay(b.dataset.k);
    else if (a === "lmode") { setMode(b.dataset.mm); openLayers({ keep: true }); }
    else if (a === "openitem") { if (b.dataset.tok) itemCard(b.dataset.tok, { push: true }); }
    else if (a === "addstop") toggleStop(stopKey());
    else if (a === "stops") { st.route = null; openStops(); }
    else if (a === "stopsclr") { stops = []; saveStops(); st.tour = null; closeCard(); toast("Recorrido vacío"); }
    else if (a === "stoprm") { stops.splice(+b.dataset.i, 1); saveStops(); st.tour = null; if (stops.length) openStops({ keep: true }); else { closeCard(); toast("Recorrido vacío"); } }
    else if (a === "stopgo") { const s = (st.stopOrder || stops)[+b.dataset.i || 0]; if (s) goTo(s.k, s.v); }
    else if (a === "stopshare") shareStops();
    else if (a === "pend") { st.onlyPend = !st.onlyPend; b.setAttribute("aria-pressed", st.onlyPend ? "true" : "false"); b.style.background = st.onlyPend ? "#f1c04b" : "rgba(8,26,24,.82)"; b.style.color = st.onlyPend ? "#2a1d00" : ""; toast(st.onlyPend ? "Se resalta solo lo que falta revisar" : "Se ve todo"); need(); }
    else if (a === "scan") { if (opts.scan && b.dataset.k != null) opts.scan(b.dataset.k); }
    else if (a === "report") { const s = JSON.parse(card.dataset.state || "{}"); let c = null, nm = ""; if (s.kind === "sec") { const P = M.secs.get(s.sid); if (P) { c = ctr(P.box); nm = P.name; } } else if (s.kind === "room") { const r = M.rooms.get(s.key); if (r && r.box) { c = ctr(r.box); nm = r.name; } } if (!c) return; st.addPoi = { pt: [c[0] + (Math.random() - 0.5) * 6, c[1] + (Math.random() - 0.5) * 6], t: "reporte", nm }; poiForm(null); const n = card.querySelector('[data-v="pn"]'); if (n && !n.value) n.value = "Problema en " + nm; }
    else if (a === "poidone") { const p = plan.poi.find((x) => x.id === card.dataset.poi); if (p) { p.estado = "resuelto"; p.resuelto = Date.now(); savePlan(); toast("Reporte resuelto"); closeCard(); } }
    else if (a === "navgo") navStart();
    else if (a === "preview") { if (st.prev) stopPreview(); else preview(); }
    else if (a === "navend") navEnd();
    else if (a === "voice") { st.voice = !st.voice; try { localStorage.setItem("cnlp_mapa_voz", st.voice ? "1" : "0"); } catch (x) {} if (!st.voice) try { speechSynthesis.cancel(); } catch (x) {} else speak("Guía por voz encendida."); navCard(); }
    else if (a === "vtest") voiceTest();
    else if (a === "facade") { const s2 = JSON.parse(card.dataset.state || "{}"); if (s2.id) facadeCard(s2.id); }
    else if (a === "fshot") { if (!opts.fotoPut) { toast("Aquí no se pueden subir fotos"); return; } photoBid = b.dataset.id; photoFacade = b.dataset.side; fileIn.click(); }
    else if (a === "fuse") { const L = plan.look[b.dataset.id]; if (L) { L.cur = +b.dataset.i; savePlan(); need(); facadeCard(b.dataset.id, { keep: true }); } }
    else if (a === "fdel") { const L = plan.look[b.dataset.id]; if (L) { const i = +b.dataset.i; L.v.splice(i, 1); L.cur = L.cur === i ? L.v.length - 1 : L.cur > i ? L.cur - 1 : L.cur; savePlan(); need(); facadeCard(b.dataset.id, { keep: true }); } }
    else if (a === "ar") arOpen();
    else if (a === "armap") arClose();
    else if (a === "redit") { const r = M.rooms.get(card.dataset.key); if (r) roomEdit(r); }
    else if (a === "rsave") roomSave();
    else if (a === "sedit") { const P = M.secs.get(card.dataset.sid); if (P) secEdit(P); }
    else if (a === "ssave") secSave();
    else if (a === "fpedit") openFp(card.dataset.fp, true);
    else if (a === "fpsave") saveFp(card.dataset.fp);
    else if (a === "share") share();
    else if (a === "dir") { st.hl = new Set(); openDir(); }
    else if (a === "tour") openTour();
    else if (a === "png") downloadPng();
    else if (a === "gate") { toast("Entrada principal, sobre la avenida"); lookAt(ENTRADA.x, ENTRADA.y, 0, Math.max(cam.scale, 2)); }
    else if (a === "poiadd") { st.addPoi = { pt: null, t: "bano" }; poiForm(null); toast("Toca en el mapa dónde está el punto"); }
    else if (a === "poiedit") { const p = plan.poi.find((x) => x.id === card.dataset.poi); if (p) poiForm(p); }
    else if (a === "poisave") poiSave();
    else if (a === "poidel") { const id = card.dataset.poi; plan.poi = plan.poi.filter((x) => x.id !== id); savePlan(); toast("Punto borrado"); closeCard(); }
    else if (a === "foto") { photoBid = b.dataset.bid; fileIn.click(); }
    else if (a === "vclose") viewer.hidden = true;
    else if (a === "zi") zoom(1.3); else if (a === "zo") zoom(0.77);
    else if (a === "north") { if (motion) fly({ yaw: 0 }, 450); else { cam.yaw = 0; need(); } }
    else if (a === "dim") { const top = cam.pitch < 1.2; dimBtn.textContent = top ? "3D" : "2D"; if (motion) fly({ pitch: top ? PITCH2 : PITCH3 }, 450); else { cam.pitch = top ? PITCH2 : PITCH3; need(); } }
    else if (a === "fit") { st.hl = new Set(); st.hlPer = null; st.follow = false; fitView(true, lotBox, true); }
    else if (a === "gps") { if (!geoOk()) { gpsCard("Este navegador no puede dar la ubicación."); return; } if (st.watch != null) { stopTrack(); closeCard(); return; } startCompass(); if (fit) { st.follow = true; startTrack(); } gpsCard(); }
    else if (a === "follow") { st.follow = !st.follow; if (st.follow && st.me) lookAt(st.me.x, st.me.y, 0, Math.max(cam.scale, 2.4)); gpsCard(); }
    else if (a === "calstart") { st.cal = { pt: null }; gpsCard(); }
    else if (a === "calend") { st.cal = null; if (fit) startTrack(); gpsCard(); }
    else if (a === "calclear") { plan.geo.pts = []; savePlan(); stopTrack(); gpsCard("Puntos borrados. Empieza de nuevo."); }
    else if (a === "calguide") { if (!geoOk()) { gpsCard("Este navegador no puede dar la ubicación."); return; } calGuide(0); }
    else if (a === "gmeasure") calMeasure(b);
    else if (a === "gskip") { if (st.guia) calGuide(st.guia.i + 1); }
    else if (a === "gend") { st.guia = null; st.cal = null; gpsCard(); }
    else if (a === "calhere") {
      if (!st.cal || !st.cal.pt) return; b.disabled = true; b.textContent = "Leyendo el GPS…";
      try { const g = await sample(20000, (n, good, sec) => { b.textContent = `Quieto… ${sec} s · ${good} lecturas buenas`; }); plan.geo.pts.push({ lat: +g.lat.toFixed(7), lon: +g.lon.toFixed(7), x: Math.round(st.cal.pt[0] * 10) / 10, y: Math.round(st.cal.pt[1] * 10) / 10, acc: Math.round(g.acc), at: Date.now() }); if (plan.geo.pts.length > 30) plan.geo.pts = plan.geo.pts.slice(-30); savePlan(); st.cal = { pt: null }; startTrack(); gpsCard(`Punto guardado (precisión ±${Math.round(g.acc)} m).` + (plan.geo.pts.length === 1 ? " Ve a otro punto lejano y agrégalo." : "")); }
      catch (x) { gpsCard(geoErr(x)); }
    }
    else if (a === "here") { if (chip.dataset.fp) openFp(chip.dataset.fp); }
    else if (a === "hint") { hint.hidden = true; st.hintOff = true; }
    else if (a === "clr") { inp.value = ""; search(""); st.hl = new Set(); st.hlPer = null; need(); inp.focus(); }
  });
  root.addEventListener("change", (e) => {
    const t = e.target;
    if (t.dataset.stagez) { if (!t.value) return; const z = t.dataset.stagez; for (const k of Object.keys(plan.asg)) plan.asg[k] = plan.asg[k].filter((x) => x !== z); (plan.asg[t.value] = plan.asg[t.value] || []).push(z); savePlan(); rebuild(); openFp(t.value); updHint(); toast("Grupo ubicado"); }
  });
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (SR) $q('[data-a="mic"]').hidden = false;
  function listen() {
    if (!SR) return; let rec; try { rec = new SR(); } catch (e) { return; } const btn = $q('[data-a="mic"]');
    rec.lang = "es-MX"; rec.interimResults = true; rec.maxAlternatives = 1; btn.style.color = "#ff6a6a"; inp.placeholder = "Te escucho…";
    rec.onresult = (e) => { const t = [...e.results].map((x) => x[0].transcript).join(" ").replace(/^(d[oó]nde (est[aá]|queda)|ll[eé]vame a|busca(r)?)\s+/i, "").replace(/[¿?¡!.]/g, "").trim(); inp.value = t; search(t); if (e.results[e.results.length - 1].isFinal && res._o && res._o.length === 1) choose(res._o[0]); };
    rec.onend = () => { btn.style.color = ""; inp.placeholder = "¿A dónde vas? Salón, persona o marbete"; };
    try { rec.start(); } catch (e) { rec.onend(); }
  }
  inp.addEventListener("focus", () => { if (inp.value.trim()) return; const r = recents(); if (!r.length) return; res.innerHTML = `<button type="button" disabled style="min-height:30px"><span><small>Visitados hace poco</small></span></button>` + r.map((x, i) => `<button type="button" data-ri="${i}"><i>🕘</i><span><b>${esc(x.t)}</b></span></button>`).join(""); res._r = r; res.hidden = false; });
  let qt = 0; inp.addEventListener("input", () => { clearTimeout(qt); qt = setTimeout(() => search(inp.value), 120); });
  inp.addEventListener("keydown", (e) => { if (e.key === "Enter" && res._o && res._o[0]) { e.preventDefault(); choose(res._o[0]); } });

  function updHint() {
    if (st.hintOff || !M) { hint.hidden = true; return; }
    const placed = M.fps.reduce((s, b) => s + b.areas.length + b.secs.length, 0);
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
  stopsChip();
  Object.assign(st, LAY); try { st.devmode = localStorage.getItem("cnlp_mapa_dev") === "1"; st.voice = localStorage.getItem("cnlp_mapa_voz") !== "0"; } catch (e) { st.voice = true; } devBtn(); learn(); setMode(st.mode);
  const api = {
    setData,
    setPlan(p) { if (["fpedit", "redit", "poiform"].includes(st.cardKind) || st.cal) return; plan = normPlan(p); applyPaths(plan); fit = geoFit(plan.geo.pts); rebuild(); updHint(); const s = card.hidden ? null : JSON.parse(card.dataset.state || "{}"); if (s && ["fp", "room", "poi", "dir", "sec"].includes(s.kind)) reopen(s); },
    navigate(kind, key) { if (kind === "item") { if (!M.byTok.get(key)) return false; itemCard(key); goTo("item", key); return st.cardKind === "go"; } if (kind === "itempin") { if (!M.byTok.get(key)) return false; itemCard(key); pinStart(key); return true; } if (kind === "sec") { const P = M.secs.get(key); if (!P) return false; openSec(P, false); goTo("sec", key); return true; } if (kind === "room") { const r = M.rooms.get(key); if (!r) return false; st.hl = new Set([key]); openRoom(r, false); if (!r.fp) return false; } else if (kind === "fp") openFp(key); else if (kind === "poi") { const p = plan.poi.find((x) => x.id === key); if (!p) return false; openPoi(p); } else return false; goTo(kind, key); return true; },
    here(kind, key) { return setHere(kind, key); },
    filter(q) { setFilt(q); },
    focus(kind, key) { if (kind === "filt") { setFilt(key); return; } if (kind === "search") { inp.value = key; search(key); return; } if (kind === "stops") { openStops(); return; } if (kind === "missing") { openMissing(); return; } if (kind === "sec") { const P = M.secs.get(key); if (P) openSec(P); return; } if (kind === "room") { const r = M.rooms.get(key); if (r) { st.hl = new Set([key]); openRoom(r); } } else if (kind === "per") personCard(key); else if (kind === "item") itemCard(key); else if (kind === "itempin") { if (M.byTok.get(key)) { itemCard(key); pinStart(key); } } else if (kind === "fp") openFp(key); else if (kind === "poi") { const p = plan.poi.find((x) => x.id === key); if (p) openPoi(p); } else if (kind === "dir") openDir(); },
    screenOf(x, y) { const g = proj(x, y, 0, cs()); return [g[0], g[1]]; },
    stats() { return { me: st.me ? { x: Math.round(st.me.x), y: Math.round(st.me.y), acc: Math.round(st.me.acc * 10) / 10 } : null, fit: fit ? { n: fit.n, used: fit.used, err: fit.err } : null, secs: [...M.secs.values()].map((P) => ({ sid: P.sid, fp: P.fp.id, areas: P.areas.map((a) => a.key), n: P.n })), rooms: M.rooms.size, placed: M.fps.map((b) => ({ id: b.id, name: fpName(b.id), rooms: b.rooms.length, n: b.n, up: b.up })), stage: M.stage.map((b) => ({ z: b.z, rooms: b.rooms.length, n: b.n })), geo: fit ? { n: fit.n, scale: fit.scale } : null, poi: plan.poi.length, route: st.route ? { m: Math.round(st.route.m), pts: st.route.pts.length } : null, tour: st.tour ? st.tour.fps : null, card: st.cardKind }; },
    destroy() { dead = true; walkStop(); arClose(); try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {} if (raf) cancelAnimationFrame(raf); stopTrack(); if (ro) ro.disconnect(); window.removeEventListener("resize", size); el.innerHTML = ""; },
  };
  if (opts.start && opts.start.here) setTimeout(() => { try { if (setHere(opts.start.kind, opts.start.key)) autoCal(opts.start.kind, opts.start.key); } catch (e) {} }, 40);
  if (opts.start && opts.start.kind) setTimeout(() => { try { if (opts.start.go) api.navigate(opts.start.kind, opts.start.key) || api.focus(opts.start.kind, opts.start.key); else api.focus(opts.start.kind, opts.start.key); } catch (e) {} }, 60);
  return api;
}
window.Mapa = { mount, zonaDe, zonaNombre, geoFit, geoTo, kfStep, onWalk, CAMPUS, route, POI, OFICIAL, secOf };
})();
