/* Lector QR en segundo plano: recibe un cuadro de la cámara y devuelve el texto (la pantalla no se traba mientras lee). */
importScripts("qrdec.js");
onmessage = (e) => {
  const { id, w, h, buf, ox, oy, k } = e.data;
  let txt = null, loc = null;
  try {
    txt = QRDec.decode({ data: new Uint8ClampedArray(buf), width: w, height: h });
    if (txt) { const l = QRDec.loc(); if (l) loc = { x: ox + l.x / k, y: oy + l.y / k }; }
  } catch (x) { txt = null; }
  let diag = null; try { const d = QRDec.diag(); if (d && d.t) diag = { seen: true, ms: d.ms / k, span: d.w ? d.span / d.w : 0 }; } catch (x) {}
  postMessage({ id, txt, loc, diag });
};
