// Maqueta 3D de la tienda para el Resumen ejecutivo. Todo se construye aquí con figuras simples (sin archivos de modelos);
// los colores del edificio salen del tema del tablero. La distribución de las áreas es ilustrativa, no un plano.
import * as T from './three.module.min.js';

/* ---------- figuras: cada Lote junta muchas piezas de color en una sola malla ---------- */
const C = new Map();
const col = c => { if (c && c.isColor) return c; if (!C.has(c)) C.set(c, new T.Color(c)); return C.get(c); };
const mezcla = (a, b, k) => col(a).clone().lerp(col(b), k);
function cajaR(w, h, d, r) {   // caja con cantos redondeados
  const s = 5, g = new T.BoxGeometry(1, 1, 1, s, s, s), P = g.attributes.position, N = g.attributes.normal, m = .5 / s;
  r = Math.min(r, w / 2, h / 2, d / 2); const b = new T.Vector3(w / 2 - r, h / 2 - r, d / 2 - r), p = new T.Vector3(), n = new T.Vector3();
  for (let i = 0; i < P.count; i++) {
    p.fromBufferAttribute(P, i); n.copy(p); n.x -= Math.sign(n.x) * m; n.y -= Math.sign(n.y) * m; n.z -= Math.sign(n.z) * m; n.normalize();
    P.setXYZ(i, b.x * Math.sign(p.x) + n.x * r, b.y * Math.sign(p.y) + n.y * r, b.z * Math.sign(p.z) + n.z * r); N.setXYZ(i, n.x, n.y, n.z);
  }
  return g;
}
const GE = {caja: new T.BoxGeometry(1, 1, 1), esf: new T.SphereGeometry(1, 10, 7), esfG: new T.SphereGeometry(1, 22, 16)};
class Lote {
  constructor() { this.p = []; }
  pon(g, c, x = 0, y = 0, z = 0, o = {}) {
    const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(o.rx || 0, o.ry || 0, o.rz || 0, 'YXZ')), new T.Vector3(...(o.s || [1, 1, 1])));
    this.p.push([g, m, col(c), o.q]); return this;
  }
  // x, z: centro; y: base
  caja(x, y, z, w, h, d, c, o = {}) { return o.r ? this.pon(cajaR(w, h, d, o.r), c, x, y + h / 2, z, o) : this.pon(GE.caja, c, x, y + h / 2, z, {...o, s: [w, h, d]}); }
  esf(x, y, z, r, c, o = {}) { return this.pon(o.g ? GE.esfG : GE.esf, c, x, y, z, {...o, s: o.s ? o.s.map(k => k * r) : [r, r, r]}); }
  cil(x, y, z, r, h, c, o = {}) { return this.pon(new T.CylinderGeometry(o.r2 ?? r, r, h, o.n || 18), c, x, y + h / 2, z, o); }
  cap(x, y, z, r, h, c, o = {}) { return this.pon(new T.CapsuleGeometry(r, h, 5, 12), c, x, y, z, o); }
  malla(mat, sombra = true) {
    const F = this.p.some(p => p[3] != null) ? [] : null, lim = {}, dg = m => m.elements[12] + m.elements[14]; let nv = 0, ni = 0;
    if (F) for (const [, m, , q] of this.p) if (q != null) { const d = dg(m), l = lim[q] || (lim[q] = [d, d]); l[0] = Math.min(l[0], d); l[1] = Math.max(l[1], d); } for (const [g] of this.p) { nv += g.attributes.position.count; ni += g.index.count; }
    const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), K = new Float32Array(nv * 3), I = new Uint32Array(ni), v = new T.Vector3(), nm = new T.Matrix3(); let a = 0, b = 0;
    for (const [g, m, c, q] of this.p) {
      if (F) { const f = q == null ? -1 : q + .02 + .9 * (dg(m) - lim[q][0]) / (lim[q][1] - lim[q][0] || 1); for (let i = g.attributes.position.count; i--;) F.push(f); }
      const gp = g.attributes.position, gn = g.attributes.normal, gi = g.index; nm.getNormalMatrix(m);
      for (let i = 0; i < gi.count; i++) I[b++] = gi.getX(i) + a;
      for (let i = 0; i < gp.count; i++, a++) { v.fromBufferAttribute(gp, i).applyMatrix4(m).toArray(P, a * 3); v.fromBufferAttribute(gn, i).applyMatrix3(nm).normalize().toArray(N, a * 3); K[a * 3] = c.r; K[a * 3 + 1] = c.g; K[a * 3 + 2] = c.b; }
    }
    const G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(P, 3)); G.setAttribute('normal', new T.BufferAttribute(N, 3)); G.setAttribute('color', new T.BufferAttribute(K, 3)); G.setIndex(new T.BufferAttribute(I, 1)); if (F) G.setAttribute('ola', new T.BufferAttribute(new Float32Array(F), 1));
    const M = new T.Mesh(G, mat); M.castShadow = sombra; M.receiveShadow = true; return M;
  }
}
// azar repetible: la tienda se ve igual en cada visita
const azar = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const suave = k => k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k), sale = k => 1 - (1 - Math.min(1, Math.max(0, k))) ** 4;

/* ---------- áreas: dónde va su etiqueta, su piso y cómo se acerca la cámara ---------- */
export const AREAS = {
  carnes: {pin: [-11.6, 3.5, -3.6], piso: [-11.2, -3.7, 4.2, 9.2], ver: [-10.6, 1, -3.6], ancho: 15},
  frutas: {pin: [9.6, 2.6, 1.2], piso: [9.7, 1.1, 6.9, 9.4], ver: [9.4, .8, 1.2], ancho: 16},
  abarrotes: {pin: [-2.6, 3.2, -2.2], piso: [-2.6, -1.3, 13, 10.2], ver: [-2.4, 1, -1.8], ancho: 19},
  granos: {pin: [-10.6, 2.7, 6.3], piso: [-10.4, 6, 5.6, 7.2], ver: [-10.2, .8, 6], ancho: 14},
  cajas: {pin: [-1.6, 2.8, 6.4], piso: [-1.4, 6.7, 7.8, 4.4], ver: [-1.4, .9, 6.5], ancho: 14},
  recepcion: {pin: [11, 3.4, -7.4], piso: [10.6, -7, 5.4, 5.2], ver: [14.6, 1, -6.6], ancho: 21}
};

export function crear(cont, {pal, oscuro = false, quieto = false, intro = true, tactil = false, fuente = 'sans-serif', medir = () => ({}), pausa = () => false, alMover = () => {}, alTocar = () => {}, alSobre = () => {}} = {}) {
  const ren = new T.WebGLRenderer({antialias: true, alpha: true, powerPreference: 'high-performance'});
  ren.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); ren.setClearColor(0, 0); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap; const PI = Math.PI, DE = PI / 2;
  cont.append(ren.domElement);
  const esc = new T.Scene(), cam = new T.PerspectiveCamera(20, 1, 10, 400), R = azar(7);
  const P = {...pal, carton: '#c9a071', carton2: '#b98d5c', madera: '#b88a5a', madera2: '#9c7146', metal: mezcla(pal.linea, pal.tinta, .18), goma: '#26272a', vidrio: '#bcd9e6'};
  const claro = oscuro ? mezcla(pal.papel, pal.tinta, .3) : mezcla(pal.papel, '#ffffff', .55), piso = oscuro ? mezcla(pal.papel, pal.tinta, .055) : mezcla(pal.papel, pal.linea, .22);
  const muro = oscuro ? mezcla(pal.banda, pal.fondo, .3) : col(pal.banda), muroIn = oscuro ? mezcla(pal.papel, pal.tinta, .12) : mezcla(pal.papel, '#ffffff', .4);
  const mat = new T.MeshStandardMaterial({vertexColors: true, roughness: .78, metalness: 0});
  const cristal = new T.MeshStandardMaterial({color: P.vidrio, roughness: .12, metalness: .1, transparent: true, opacity: .26, depthWrite: false});
  const luz = new T.MeshBasicMaterial({color: '#fffdf2'});

  // luz direccional: un sol bajo que entra por la derecha y deja sombras largas; el cielo solo aclara un poco
  esc.add(new T.HemisphereLight('#ffffff', oscuro ? pal.papel : mezcla(pal.fondo, pal.tinta, .3), oscuro ? 1.25 : 1.42));
  const sol = new T.DirectionalLight(oscuro ? '#e8eeff' : '#fff3dc', oscuro ? 2.2 : 2.35); sol.position.set(33, 33, 22); sol.target.position.set(2, 0, 3); esc.add(sol, sol.target);
  sol.castShadow = true; sol.shadow.mapSize.setScalar(tactil ? 2048 : 3072); sol.shadow.radius = 3; sol.shadow.normalBias = .06; sol.shadow.bias = -.0005;
  Object.assign(sol.shadow.camera, {left: -42, right: 42, top: 36, bottom: -36, near: 1, far: 120});

  // el piso es el fondo de la página: solo se dibujan las sombras
  const sue = new T.Mesh(new T.PlaneGeometry(220, 220), new T.ShadowMaterial({color: '#000', opacity: oscuro ? .5 : .24})); sue.rotation.x = -Math.PI / 2; sue.position.y = -.02; sue.receiveShadow = true; esc.add(sue);

  /* ---------- exterior ---------- */
  const ext = new Lote(), asf = oscuro ? mezcla(pal.fondo, pal.tinta, .035) : mezcla(pal.fondo, pal.tinta, .13), acera = oscuro ? mezcla(pal.fondo, pal.tinta, .1) : mezcla(pal.fondo, '#ffffff', .5), raya = oscuro ? mezcla(pal.fondo, pal.tinta, .4) : col('#ffffff');
  // vía cuadrada de dos carriles alrededor de la tienda; por ella llegan el camión y la camioneta
  const VIA = {x0: -22.2, x1: 25.4, z0: -19.6, z1: 28, an: 7.4};
  { const h = VIA.an / 2, mx = (VIA.x0 + VIA.x1) / 2, mz = (VIA.z0 + VIA.z1) / 2;
    const marco = (a, b, y, c) => { const an = a - b, m = (a + b) / 2, w = VIA.x1 - VIA.x0 + 2 * a, d = VIA.z1 - VIA.z0 + 2 * b; ext.caja(mx, y, VIA.z0 - m, w, .02, an, c).caja(mx, y, VIA.z1 + m, w, .02, an, c).caja(VIA.x0 - m, y, mz, an, .02, d, c).caja(VIA.x1 + m, y, mz, an, .02, d, c); };   // marco rectangular entre dos distancias al centro de la vía
    marco(h + 1.5, h, -.065, acera); marco(-h, -h - 1.3, -.065, acera); marco(h, -h, -.05, asf); marco(h - .28, h - .4, -.036, raya); marco(-h + .4, -h + .28, -.036, raya);
    ext.caja(VIA.x1, -.055, 54, VIA.an, .02, 45, asf);   // calle por la que llega y se va el reparto
    const tr = (a, b, f) => { const n = Math.floor((b - a - 2 * h - 1) / 4.4), q = (b - a - 2 * h - 1) / n; for (let i = 0; i < n; i++) f(a + h + .5 + (i + .5) * q); };
    tr(VIA.x0, VIA.x1, x => ext.caja(x, -.034, VIA.z0, 1.9, .012, .15, raya).caja(x, -.034, VIA.z1, 1.9, .012, .15, raya)); tr(VIA.z0, VIA.z1, z => ext.caja(VIA.x0, -.034, z, .15, .012, 1.9, raya).caja(VIA.x1, -.034, z, .15, .012, 1.9, raya));
    for (let i = 0; i < 9; i++) ext.caja(6, -.024, 24.7 + i * .82, 3, .012, .42, raya); }                                            // paso cebra frente a la entrada
  ext.caja(17.7, -.05, -7, 8.2, .05, 8.4, asf);                                  // patio de descarga
  // jardín: césped suave, sendero de la vía a la entrada, arbustos y un par de árboles al fondo
  const HO = oscuro ? '#4f6a34' : '#7f9f55', ces = mezcla(pal.fondo, HO, oscuro ? .22 : .2), hoja = k => mezcla(mezcla(HO, pal.c2, .25), k > 0 ? '#ffffff' : '#000000', Math.abs(k));
  { const h = VIA.an / 2 + 1.25, x0 = VIA.x0 + h, x1 = VIA.x1 - h, z0 = VIA.z0 + h, z1 = VIA.z1 - h; ext.caja((x0 + x1) / 2, -.09, (z0 + z1) / 2, x1 - x0, .05, z1 - z0, ces, {r: .02}); }
  ext.caja(6, -.045, 18.7, 3.2, .05, 10.6, acera);
  const arbusto = (x, z, k = 1) => { for (let i = 0; i < 7; i++) { const a = i * .9 + R(), q = i ? .42 * k : 0; ext.esf(x + Math.cos(a) * q, (i ? .3 : .46) * k, z + Math.sin(a) * q, (i ? .36 + R() * .08 : .52) * k, hoja((R() - .55) * .16), {g: 1, s: [1, .92, 1]}); } };
  const arbol = (x, z, k) => { ext.cil(x, 0, z, .2 * k, 2 * k, P.madera2, {r2: .13 * k, n: 10}); for (let i = 0; i < 13; i++) { const n = i < 6 ? 0 : i < 11 ? 1 : 2, a = i * 2.4, q = [.95, .7, .2][n] * k; ext.esf(x + Math.cos(a) * q, ([2.25, 3.05, 3.75][n] + R() * .2) * k, z + Math.sin(a) * q, ([.78, .74, .66][n] + R() * .08) * k, hoja((R() - .5) * .1 + n * .02), {g: 1}); } ext.esf(x, 2.8 * k, z, 1.05 * k, hoja(-.06), {g: 1}); };
  arbol(-16.6, -4.6, 1.2); arbol(5.2, -13.1, 1.2);
  [[-12, 15.6, 1.1], [-10.6, 16.3, .8], [-3.4, 15.4, 1], [-2.2, 16, .75], [2.9, 15.6, .8], [9.2, 15.5, .85], [13.6, 15.2, 1.1], [14.9, 14.3, .8], [15.4, 8.6, 1], [15.9, 7.2, .75], [15.4, 1.2, 1.05], [-17.4, 7.4, .85], [-17.5, -1.8, .95], [-17.3, -6.8, .75], [-7.4, 21.3, 1.1], [-6, 21.8, .8], [12.2, 21.2, 1]].forEach(a => arbusto(...a));
  ext.caja(0, -.02, 12.2, 29.4, .14, 3.4, acera, {r: .06});                       // acera del frente
  ext.caja(-15.2, -.02, 0, 2.6, .14, 27.8, acera, {r: .06});
  const farol = (x, z) => ext.cil(x, 0, z, .07, 5, P.metal).caja(x + .55, 4.95, z, 1.3, .1, .3, P.metal); farol(-13, 14.4); farol(18.6, 14.4);
  // bicicletas junto a la puerta
  const bici = (x, z, c) => { [-.5, .5].forEach(k => ext.pon(new T.TorusGeometry(.32, .035, 8, 24), P.goma, x, .42, z + k, {ry: Math.PI / 2})); ext.caja(x, .55, z, .05, .05, .72, c, {rx: .35}).caja(x, .5, z - .1, .05, .5, .05, c).caja(x, .98, z - .16, .12, .06, .26, P.goma, {r: .02}).caja(x, .55, z + .4, .05, .55, .05, c).caja(x, 1.05, z + .38, .5, .04, .05, P.goma); }; bici(2.6, 11.9, pal.acento); bici(1.7, 11.9, pal.c2);
  esc.add(ext.malla(mat));

  /* ---------- edificio: el fondo y la izquierda altos; el frente y la derecha bajan para ver adentro ---------- */
  const W = 27, L = 20, H = 4.1, ed = new Lote();
  ed.caja(0, -.05, 0, W + .5, .12, L + .5, mezcla(muro, '#000000', .1), {r: .05}).caja(0, .02, 0, W, .06, L, piso);
  for (let x = -12; x <= 12; x += 3) ed.caja(x, .075, 0, .035, .012, L, mezcla(piso, pal.tinta, .07)); for (let z = -9; z <= 9; z += 3) ed.caja(0, .075, z, W, .012, .035, mezcla(piso, pal.tinta, .07));
  ed.caja(0, .05, -L / 2 - .12, W + .5, H, .22, muro).caja(0, .05, -L / 2 + .04, W, H - .06, .12, muroIn).caja(-W / 2 - .12, .05, 0, .22, H, L + .5, muro).caja(-W / 2 + .04, .05, 0, .12, H - .06, L, muroIn);
  ed.caja(0, H + .04, -L / 2 - .06, W + .7, .16, .42, mezcla(muro, pal.acento, .35)).caja(-W / 2 - .06, H + .04, 0, .42, .16, L + .7, mezcla(muro, pal.acento, .35));
  for (let x = -13; x <= 13; x += .9) ed.caja(x, .05, -L / 2 - .25, .1, H, .06, mezcla(muro, '#000000', .14));
  ed.caja(0, .1, -L / 2 + .12, W - .2, .3, .05, mezcla(muro, '#ffffff', .1)).caja(-W / 2 + .12, .1, 0, .05, .3, L - .2, mezcla(muro, '#ffffff', .1));
  esc.add(ed.malla(mat));
  // frente (con la entrada en x = 4 a 8) y lado derecho (con el andén en z = −9 a −5.4): arrancan altos y se recogen
  const BAJO = .85, baja = new T.Group(), fb = new Lote(), tramo = (x, z, w, d) => { fb.caja(x, 0, z, w, 1, d, muro); };
  tramo(-4.75, L / 2 + .12, 17.5, .24); tramo(10.75, L / 2 + .12, 5.5, .24); tramo(W / 2 + .12, 2.4, .24, 15.6); tramo(W / 2 + .12, -9.6, .24, 1.3);
  for (let x = -13; x <= 13; x += .9) if (x < 4 || x > 8) fb.caja(x, 0, L / 2 + .26, .1, 1, .06, mezcla(muro, '#ffffff', .1)); for (let z = -5.2; z <= 10; z += .9) fb.caja(W / 2 + .26, 0, z, .06, 1, .1, mezcla(muro, '#ffffff', .1));
  baja.add(fb.malla(mat)); baja.position.y = .05; esc.add(baja);
  const rem = new Lote(); rem.caja(-4.75, 0, L / 2 + .12, 17.6, .1, .36, claro, {r: .04}).caja(10.75, 0, L / 2 + .12, 5.6, .1, .36, claro, {r: .04}).caja(W / 2 + .12, 0, 2.4, .36, .1, 15.7, claro, {r: .04}); const remM = rem.malla(mat); esc.add(remM);

  // letreros con la tipografía del tablero
  const letrero = (txt, w, h, c, o = {}) => {
    const k = 128, cv = document.createElement('canvas'); cv.width = w * k; cv.height = h * k; const g = cv.getContext('2d');
    if (o.fondo) { g.fillStyle = '#' + col(o.fondo).getHexString(); g.fillRect(0, 0, cv.width, cv.height); }
    let t = h * k * (o.t || .62); g.fillStyle = '#' + col(c).getHexString(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${o.p || 700} ${t}px ${o.f || fuente}`;
    const an = g.measureText(txt).width, mx = cv.width * .92; if (an > mx) { t *= mx / an; g.font = `${o.p || 700} ${t}px ${o.f || fuente}`; } g.fillText(txt, cv.width / 2, cv.height / 2 + t * .05);
    const x = new T.CanvasTexture(cv); x.colorSpace = T.SRGBColorSpace; x.anisotropy = 8;
    return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshStandardMaterial({map: x, transparent: !o.fondo, roughness: .8, depthWrite: !!o.fondo}));
  };
  const tin = oscuro ? mezcla(pal.tinta, '#ffffff', .3) : muro;
  const rot = (t, w, h, x, y, z, ry, o) => { const m = letrero(t, w, h, tin, o); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; esc.add(m); };
  rot('Lácteos', 3, .8, 1.6, 3.3, -L / 2 + .125, 0); rot('Limpieza y aseo', 4.6, .72, -8, 3.3, -L / 2 + .125, 0);

  // entrada: pórtico con el nombre y puertas corredizas
  const po = new Lote(); po.caja(3.86, .05, L / 2 + .1, .34, 3.35, .6, muro, {r: .05}).caja(8.14, .05, L / 2 + .1, .34, 3.35, .6, muro, {r: .05}).caja(6, 3.02, L / 2 + .1, 5, .98, .66, muro, {r: .08}).caja(6, 2.94, L / 2 + .95, 4.9, .1, 1.5, claro, {r: .04}).caja(6, .1, L / 2 + .95, 3.2, .03, 1.5, mezcla(pal.banda, '#000000', .25), {r: .01}); esc.add(po.malla(mat));
  const nom = letrero('ProDesarrollo', 4.5, .82, pal.sobreBanda, {f: "'Cormorant Garamond',Georgia,serif", t: .86}); nom.position.set(6, 3.52, L / 2 + .44); esc.add(nom);
  const puertas = [-1, 1].map(s => { const g = new T.Group(), v = new T.Mesh(new T.BoxGeometry(1.86, 2.6, .06), cristal), m = new Lote(); m.caja(0, 0, 0, 1.92, .08, .1, P.metal).caja(0, 2.62, 0, 1.92, .08, .1, P.metal).caja(-.93, 0, 0, .07, 2.7, .1, P.metal).caja(.93, 0, 0, .07, 2.7, .1, P.metal); v.position.y = 1.34; g.add(v, m.malla(mat)); g.position.set(6 + s * .96, .1, L / 2 + .1); g.userData.s = s; esc.add(g); return g; });

  /* ---------- áreas ---------- */
  const din = new Lote(), vid = [];   // muebles y mercadería
  const vidrio = (x, y, z, w, h, d, rx = 0, rz = 0) => { const m = new T.Mesh(GE.caja, cristal); m.scale.set(w, h, d); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); vid.push(m); esc.add(m); };
  const tira = (x, y, z, w, h, d) => { const m = new T.Mesh(GE.caja, luz); m.scale.set(w, h, d); m.position.set(x, y, z); esc.add(m); };
  const EMP = [pal.c1, pal.c2, pal.c3, pal.c5, pal.c4, pal.acento, '#d8b04a', '#c96f4a', '#f3efe2', '#5f86a8', '#b9483d'].map(c => mezcla(c, '#ffffff', oscuro ? .05 : .08)), uno = a => a[R() * a.length | 0];
  // góndolas de abarrotes: cuerpo, cuatro niveles por lado y productos de tamaños distintos
  const gondola = (x, z, lar) => {
    din.caja(x, .08, z, 1.2, .2, lar, mezcla(claro, pal.tinta, .22), {r: .04}).caja(x, .2, z, .1, 1.85, lar, claro).caja(x, 2.02, z, .5, .09, lar, muro, {r: .03}); [-1, 1].forEach(e => din.caja(x, .2, z + e * lar / 2, 1.12, 1.8, .07, claro, {r: .03}).caja(x, 1.72, z + e * (lar / 2 + .04), 1.12, .3, .02, muro));
    [-1, 1].forEach(l => [.3, .78, 1.22, 1.64].forEach((y, n) => { const pr = .5 - n * .035; din.caja(x + l * pr / 2, y - .05, z, pr, .045, lar - .1, claro).caja(x + l * pr, y - .06, z, .02, .09, lar - .1, mezcla(muro, '#ffffff', .25));
      for (let k = z - lar / 2 + .14; k < z + lar / 2 - .3;) { const c = uno(EMP), an = .15 + R() * .13, al = .17 + R() * .16, q = 2 + (R() * 3 | 0), red = R() < .33; for (let j = 0; j < q && k < z + lar / 2 - .3; j++, k += an + .025) { const hx = x + l * (pr - .15); red ? din.cil(hx, y, k + an / 2, an * .46, al, c, {n: 9, q: 2}) : din.caja(hx, y, k + an / 2, .24, al, an, c, {q: 2}); } k += .05; } })); };
  [-8.1, -5.2, -2.3, .6].forEach(x => gondola(x, -1.3, 8.4));
  // refrigeradores de lácteos, al fondo
  for (let i = 0; i < 6; i++) { const x = -1.1 + i * 1.36; din.caja(x, .08, -9.5, 1.34, 2.55, .72, claro, {r: .05}).caja(x, .34, -9.12, 1.16, 2.02, .05, mezcla('#eef6f8', claro, oscuro ? .55 : .2)).caja(x + .5, 1.1, -9.03, .05, .6, .05, P.metal); [.42, .9, 1.38, 1.86].forEach(y => { for (let k = -.48; k < .5; k += .16) din.caja(x + k, y, -9.08, .12, .3, .1, uno(['#ffffff', '#f4f1e6', '#7fb0cc', '#e8c65b', '#d98c8c', pal.c3]), {q: 2}); }); vidrio(x, 1.34, -8.98, 1.24, 2.1, .03); }
  tira(2.3, 2.5, -9.06, 8, .06, .06);
  // limpieza y aseo: repisas en la pared del fondo
  din.caja(-8, .08, -9.62, 8, .24, .6, mezcla(claro, pal.tinta, .2)); [.36, .92, 1.48, 2.04].forEach(y => { din.caja(-8, y - .05, -9.66, 8, .05, .5, claro); for (let k = -11.85; k < -4.2;) { const c = uno(EMP), q = 2 + (R() * 3 | 0), al = .22 + R() * .2, bot = R() < .55; for (let j = 0; j < q && k < -4.2; j++, k += .23) bot ? din.cil(k, y, -9.56, .085, al * .8, c, {n: 9, q: 2}).cil(k, y + al * .8, -9.56, .035, .08, claro, {n: 7, q: 2}) : din.caja(k, y, -9.56, .19, al, .26, c, {q: 2}); k += .06; } });
  // carnes, pollos y pescados: vitrina refrigerada junto a la pared izquierda
  din.caja(-10.9, .08, -3.6, 1.15, .86, 7.6, claro, {r: .06}).caja(-10.32, .2, -3.6, .04, .5, 7.3, muro).caja(-10.98, .92, -3.6, .92, .05, 7.4, '#f7fafa').caja(-11.42, .9, -3.6, .3, .42, 7.6, claro, {r: .04}); tira(-10.9, 1.62, -3.6, .07, .04, 7.2);
  for (let z = -7; z < -.1; z += .72) { const t = (z + 7) / .72 | 0; din.caja(-10.95, .97, z, .74, .05, .62, '#e6ebec'); const cs = t < 4 ? ['#b8433c', '#c65a50', '#a83a35'] : t < 7 ? ['#efc9a4', '#f2d5b6', '#e8bd94'] : ['#dfe5e8', '#9fb1bd', '#e79a84']; for (let i = 0; i < 6; i++) din.esf(-11.2 + (i % 3) * .24, 1.06, z - .14 + (i / 3 | 0) * .28, .11, uno(cs), {s: [1, .6, 1.25], q: 0}); }
  vidrio(-10.42, 1.32, -3.6, .03, .68, 7.5, 0, .22); vidrio(-10.86, 1.66, -3.6, .76, .03, 7.5); din.caja(-11.35, 1.32, -6, .3, .2, .4, P.metal, {r: .03}).caja(-11.35, 1.52, -6, .36, .04, .46, '#dfe3e4').caja(-13.2, 1.2, -3.6, .3, .06, 7, P.metal);
  for (let z = -6.6; z < -.8; z += .9) din.cap(-13.1, 2.1, z, .13, .42, uno(['#b8433c', '#c9705e', '#efc9a4']), {q: 0}).caja(-13.1, 2.42, z, .03, .22, .03, P.metal); din.caja(-13.15, 2.6, -3.6, .06, .06, 6.4, P.metal);
  // frutas, hortalizas y elaborados: cajones inclinados
  const FRU = [['#ea8a2e', .105], ['#c8352c', .1], ['#7fae3a', .1], ['#e8c93d', .095], ['#5c7f2c', .115], ['#d6452f', .085], ['#8d4a7d', .09], ['#f0b429', .11], ['#a9c95a', .13], ['#e9772d', .08]];
  const cajon = (x, y, z, inc, f, ry = 0) => { const [c, r] = f, g = new Lote(); g.caja(0, 0, 0, .98, .05, .74, P.madera).caja(0, 0, .37, 1, .2, .04, P.madera).caja(0, 0, -.37, 1, .2, .04, P.madera2).caja(.49, 0, 0, .04, .2, .74, P.madera).caja(-.49, 0, 0, .04, .2, .74, P.madera);
    for (let a = -.38; a <= .38; a += r * 1.9) for (let b = -.27; b <= .27; b += r * 1.9) g.esf(a + (R() - .5) * .03, .13 + R() * .07, b + (R() - .5) * .03, r, mezcla(c, R() < .5 ? '#ffffff' : '#7a5a1a', R() * .16), {q: 1}); const m = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(inc, ry, 0, 'YXZ')), new T.Vector3(1, 1, 1)); g.p.forEach(([G, M, K, q]) => din.p.push([G, m.clone().multiply(M), K, q])); };
  let nf = 0; const isla = (x, z, n) => { const an = n * 1.04 + .12; din.caja(x, .08, z, an, .55, 1.9, P.madera2, {r: .05}).caja(x, .6, z, an, .1, 1.5, P.madera, {r: .03}).caja(x, .6, z, an - .1, .72, .16, P.madera2); for (let i = 0; i < n; i++) { const px = x - an / 2 + .58 + i * 1.04; cajon(px, .66, z + .62, .34, FRU[nf++ % 10]); cajon(px, 1.02, z + .02 + .1, .34, FRU[nf++ % 10]); cajon(px, .66, z - .62, .34, FRU[nf++ % 10], Math.PI); } };
  isla(9, 3.7, 4); isla(9, .3, 4);
  din.caja(12.75, .08, 1.6, 1, .6, 7.4, P.madera2, {r: .05}); for (let i = 0; i < 7; i++) { cajon(12.55, .7, -1.5 + i * 1.03, .3, FRU[(i * 3 + 1) % 10], -Math.PI / 2); cajon(13, 1.05, -1.5 + i * 1.03, .3, FRU[(i * 3 + 5) % 10], -Math.PI / 2); }
  din.caja(9, .08, -2.5, 4.4, .82, .95, claro, {r: .06}).caja(9, .88, -2.5, 4.2, .05, .8, '#f3f6f4'); for (let i = 0; i < 10; i++) din.cil(7.15 + i * .41, .93, -2.62 + (i % 2) * .26, .15, .1, uno(['#ffffff', '#f3efe2'])).esf(7.15 + i * .41, 1.03, -2.62 + (i % 2) * .26, .12, uno(['#7fae3a', '#d6452f', '#e8c93d', '#a9c95a']), {s: [1, .5, 1], q: 1}); vidrio(9, 1.24, -2.05, 4.2, .55, .03, -.2);
  // granos secos a granel: dispensadores en la pared y costales abiertos
  const GRA = ['#d9b36a', '#8a3f2c', '#efe3c4', '#6b4a32', '#c98b3e', '#b9bf7a', '#2f2b2a', '#e2cfa0'];
  din.caja(-13.05, .08, 6.2, .75, .95, 6.4, P.madera2, {r: .05}).caja(-13.22, 1, 6.2, .4, 1.5, 6.4, P.madera); for (let i = 0; i < 8; i++) { const z = 3.4 + i * .8; din.caja(-12.86, 1.2, z, .34, .5, .52, GRA[i], {q: 3}).caja(-12.86, 1.08, z, .3, .12, .3, P.metal).caja(-12.86, 1.96, z, .4, .07, .6, muro, {r: .02}); vidrio(-12.84, 1.58, z, .42, .76, .6); }
  const costal = (x, z, c, k = 1) => din.cil(x, .08, z, .4 * k, .62 * k, '#cdb588', {r2: .44 * k, n: 16}).pon(new T.TorusGeometry(.43 * k, .075 * k, 8, 20), '#bfa474', x, .7 * k + .04, z, {rx: Math.PI / 2}).esf(x, .7 * k, z, .4 * k, c, {s: [1, .42, 1], g: 1, q: 3});
  [[-11.2, 3.6], [-10.1, 3.5], [-11.3, 4.8], [-10.2, 4.7], [-11.2, 7.3], [-10.1, 7.2], [-11.3, 8.5], [-10.2, 8.4]].forEach(([x, z], i) => costal(x, z, GRA[(i * 3 + 2) % 8], .95 + R() * .12)); din.caja(-8.7, .08, 8.6, .9, .9, .7, P.madera, {r: .04}).caja(-8.7, .98, 8.6, .42, .12, .36, P.metal, {r: .03}).caja(-8.7, 1.1, 8.6, .5, .03, .42, '#e8ecec');
  // cajas: dos puestos con banda, pantalla y golosinas
  const banda = []; [-3.4, 0].forEach((x, k) => { din.caja(x, .08, 6.7, 1.05, .82, 3.3, claro, {r: .07}).caja(x + .53, .22, 6.7, .02, .46, 3, muro).caja(x + .1, .9, 6.1, .62, .05, 2, '#2c2e31', {r: .02}).caja(x - .1, .9, 7.75, .7, .1, .9, P.metal, {r: .03}).caja(x - .22, 1, 7.55, .06, .42, .06, P.goma).caja(x - .22, 1.36, 7.55, .1, .38, .52, '#23262a', {r: .03, ry: .35, rz: .18}).cil(x + .42, .9, 8.2, .035, 1.35, P.metal).caja(x + .42, 2.2, 8.2, .1, .36, .5, muro, {r: .04});
    const n = letrero(String(k + 1), .42, .32, pal.sobreBanda); n.position.set(x + .478, 2.38, 8.2); n.rotation.y = Math.PI / 2; esc.add(n);
    for (let i = 0; i < 4; i++) { const g = new Lote(), c = uno(EMP); i % 2 ? g.cil(0, 0, 0, .09, .26, c, {n: 12}) : g.caja(0, 0, 0, .22, .2, .18, c, {r: .03}); const m = g.malla(mat); m.position.set(x + .1 + (i % 2 ? .1 : -.1), .95, 0); m.userData = {f: i / 4, z0: 5.2, z1: 7}; esc.add(m); banda.push(m); } });
  for (let i = 0; i < 3; i++) { din.caja(2, .08 + i * .42, 5.6, .5, .05, 1.2, claro); for (let k = 0; k < 6; k++) din.caja(2, .14 + i * .42, 5.12 + k * .19, .36, .16, .14, uno(EMP)); } din.caja(2, .08, 5.6, .06, 1.35, 1.2, muro);
  // carritos guardados junto a la entrada
  const carro = (g, x, z, ry = 0) => { const q = new Lote(); q.caja(0, .52, 0, .5, .05, .8, P.metal).caja(-.25, .55, 0, .03, .34, .8, P.metal).caja(.25, .55, 0, .03, .34, .8, P.metal).caja(0, .55, .4, .5, .34, .03, P.metal).caja(0, .55, -.4, .5, .4, .03, P.metal).caja(0, 1, -.5, .56, .05, .06, muro, {r: .02}).caja(0, .2, 0, .44, .04, .7, P.metal); [-.2, .2].forEach(a => { q.caja(a, .12, -.32, .03, .45, .03, P.metal).caja(a, .8, -.44, .03, .25, .03, P.metal); [-.32, .32].forEach(b => q.esf(a, .08, b, .07, P.goma)); }); const m = new T.Matrix4().makeRotationY(ry).setPosition(x, .08, z); q.p.forEach(([G, M, K]) => g.p.push([G, m.clone().multiply(M), K])); };
  for (let i = 0; i < 5; i++) carro(din, 9.6 + i * .34, 8.8, Math.PI / 2);
  // recepción: bodega con estantería, tarimas y puerta del andén
  din.caja(7.6, .08, -7, .14, 1.15, 5.9, muroIn).caja(9, .08, -4.1, 2.9, 1.15, .14, muroIn).caja(7.6, 1.22, -7, .2, .06, 5.95, muro).caja(9, 1.22, -4.1, 2.95, .06, .2, muro);
  [0, 1.15, 2.3].forEach(y => { din.caja(10.4, .12 + y, -9.45, 5, .07, .85, muro); for (let k = 8.15; k < 12.7; k += .82) if (R() < .9) { const h = .5 + R() * .35; din.caja(k, .2 + y, -9.45, .7, h, .62, uno([P.carton, P.carton2, mezcla(P.carton, '#ffffff', .15)]), {ry: (R() - .5) * .12}).caja(k, .2 + y + h, -9.45, .12, .01, .62, '#e4d3b2'); } }); [7.95, 10.4, 12.85].forEach(x => [-9.82, -9.08].forEach(z => din.caja(x, .08, z, .08, 3.1, .08, P.metal)));
  const tarima = (g, x, y, z, n, ry = 0) => { const q = new Lote(); [-.42, 0, .42].forEach(k => q.caja(0, 0, k, 1.1, .08, .12, P.madera2)); for (let k = -.48; k <= .5; k += .24) q.caja(k, .08, 0, .16, .04, 1, P.madera); for (let i = 0; i < n; i++) q.caja(i % 2 ? .26 : -.26, .12 + (i >> 2) * .42, (i >> 1) % 2 ? .24 : -.24, .5, .4, .46, i % 3 ? P.carton : P.carton2, {r: .015}); const m = new T.Matrix4().makeRotationY(ry).setPosition(x, y, z); q.p.forEach(([G, M, K]) => g.p.push([G, m.clone().multiply(M), K])); }; tarima(din, 8.5, .08, -7.6, 8); tarima(din, 8.5, .08, -5.5, 5, .1);
  din.caja(W / 2 + .12, .05, -9.1, .5, 3.5, .3, muro, {r: .04}).caja(W / 2 + .12, .05, -5.3, .5, 3.5, .3, muro, {r: .04}).caja(W / 2 + .12, 3.3, -7.2, .62, .6, 4.1, muro, {r: .06}).caja(W / 2 + .5, .3, -8.6, .16, .7, .3, P.goma, {r: .05}).caja(W / 2 + .5, .3, -5.8, .16, .7, .3, P.goma, {r: .05});
  const an = letrero('Recepción', 2.9, .46, pal.sobreBanda); an.position.set(W / 2 + .44, 3.6, -7.2); an.rotation.y = Math.PI / 2; esc.add(an);
  // banda de rodillos de la recepción
  din.caja(11.45, .72, -7.55, 4.3, .16, .06, muro).caja(11.45, .72, -6.85, 4.3, .16, .06, muro); for (let x = 9.45; x < 13.5; x += .2) din.cil(x, .46, -7.2, .06, .66, P.metal, {rx: PI / 2, n: 10}); [9.5, 11.45, 13.4].forEach(x => [-7.55, -6.85].forEach(z => din.caja(x, .08, z, .07, .66, .06, P.metal)));
  // los productos de cada área pueden saltar en ola: la tarjeta gráfica mueve las piezas marcadas
  const OLA = ['carnes', 'frutas', 'abarrotes', 'granos'], uOla = {value: [9, 9, 9, 9]}, matO = mat.clone(), ola = n => { const i = OLA.indexOf(n); if (i >= 0 && uOla.value[i] > 1.4) uOla.value[i] = 0; }; let proxima = 1.2, turno = 1;
  matO.onBeforeCompile = h => { h.uniforms.uOla = uOla; h.vertexShader = 'attribute float ola;\nuniform float uOla[4];\n' + h.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nif (ola >= 0.) { float k = (uOla[int(ola)] - fract(ola)) / .32; if (k > 0. && k < 1.) transformed.y += sin(k * 3.14159) * .2; }'); };
  esc.add(din.malla(matO));

  /* ---------- techo: tapa la tienda al entrar y se levanta ---------- */
  const matT = mat.clone(), techo = new T.Group(); { const t = new Lote(), an_ = W / 2 + .8, al = 2.9, hip = Math.hypot(an_, al), in_ = Math.atan2(al, an_); [-1, 1].forEach(s => { t.caja(s * an_ / 2, al / 2 - .1, 0, hip + .1, .2, L + 1.6, mezcla(muro, '#ffffff', .06), {rz: -s * in_}); for (let z = -L / 2 - .5; z <= L / 2 + .5; z += .75) t.caja(s * an_ / 2, al / 2 + .05, z, hip, .1, .08, mezcla(muro, '#ffffff', .2), {rz: -s * in_}); }); t.caja(0, al + .02, 0, .7, .16, L + 1.7, mezcla(muro, '#ffffff', .16), {r: .06});
    const fr = new T.Shape(); fr.moveTo(-W / 2, 0); fr.lineTo(W / 2, 0); fr.lineTo(0, al - .15); fr.closePath(); [-1, 1].forEach(s => { const g = new T.ExtrudeGeometry(fr, {depth: .2, bevelEnabled: false}); g.setIndex([...Array(g.attributes.position.count).keys()]); t.pon(g, muro, 0, 0, s * L / 2 - .1 + s * .1); }); techo.add(t.malla(matT)); techo.position.y = H + .15; esc.add(techo); }

  /* ---------- recepción: camión del centro de acopio y camioneta de productores, por turnos ---------- */
  const rueda = (g, x, z, r = .46) => { const q = new Lote(); q.cil(0, -.15, 0, r, .3, P.goma, {n: 24}).cil(0, -.17, 0, r * .52, .34, '#d5d7d8', {n: 6}); const m = q.malla(mat), h = new T.Group(); m.rotation.x = 0; h.add(m); h.rotation.z = PI / 2; h.position.set(x, r, z); g.add(h); return m; };
  function camion() {   // mira hacia +z; la caja queda atrás
    const g = new T.Group(), q = new Lote(); q.caja(0, .55, -.3, 1.9, .22, 6.4, '#3a3d41').caja(0, .72, 2.2, 2.2, 2, 1.5, muro, {r: .26}).caja(0, 1.55, 2.9, 1.86, .86, .16, '#1b2126', {r: .06}).caja(0, .62, 2.92, 2.16, .42, .22, mezcla(muro, '#ffffff', .14), {r: .08}).caja(-1.09, 1.6, 2.35, .05, .66, .74, '#1b2126', {r: .02}).caja(1.09, 1.6, 2.35, .05, .66, .74, '#1b2126', {r: .02}); [-.78, .78].forEach(x => q.caja(x, .8, 3.02, .34, .2, .06, '#fff7dc', {r: .02})); [-1.28, 1.28].forEach(x => q.caja(x, 1.6, 2.85, .1, .46, .16, '#2b2e32', {r: .03}));
    q.caja(0, .78, -1.12, 2.3, 2.55, 4.8, claro, {r: .06}).caja(0, .8, -1.12, 2.34, .34, 4.82, muro).caja(0, .84, -3.53, 2, 2.3, .05, mezcla(claro, pal.tinta, .3)); g.add(q.malla(mat)); [-1, 1].forEach(s => { const l = letrero('Centro de acopio', 3.9, .8, oscuro ? pal.fondo : muro, {t: .7}); l.position.set(s * 1.163, 2.15, -1.1); l.rotation.y = s * DE; g.add(l); });
    g.userData = {r: [[-.95, 2.05], [.95, 2.05], [-.95, -1.5], [.95, -1.5], [-.95, -2.45], [.95, -2.45]].map(([x, z]) => rueda(g, x, z)), at: 3.6}; esc.add(g); return g;
  }
  function camioneta() {
    const g = new T.Group(), q = new Lote(), c = mezcla(pal.c3, '#ffffff', .1); q.caja(0, .45, 0, 1.8, .5, 4.5, c, {r: .16}).caja(0, .85, .5, 1.66, .82, 1.6, c, {r: .22}).caja(0, 1.12, 1.24, 1.44, .46, .14, '#1b2126', {r: .05, rx: -.24}).caja(-.83, 1.1, .5, .04, .4, 1.1, '#1b2126').caja(.83, 1.1, .5, .04, .4, 1.1, '#1b2126').caja(0, .5, 2.22, 1.76, .3, .14, mezcla(c, '#000000', .3), {r: .05}); [-.62, .62].forEach(x => q.caja(x, .72, 2.24, .3, .16, .05, '#fff7dc')); [-.86, .86].forEach(x => q.caja(x, .9, -1.3, .08, .34, 1.9, c)); [[-.42, -.7], [.42, -.7], [-.42, -1.75], [.42, -1.75]].forEach(([x, z], i) => { q.caja(x, .92, z, .74, .34, .9, P.madera, {r: .02}); for (let k = 0; k < 12; k++) q.esf(x + (R() - .5) * .52, 1.28, z + (R() - .5) * .68, .12, FRU[(i * 3 + 2) % 10][0]); });
    g.add(q.malla(mat)); g.userData = {r: [[-.82, 1.4], [.82, 1.4], [-.82, -1.4], [.82, -1.4]].map(([x, z]) => rueda(g, x, z, .37)), at: 2.4}; esc.add(g); return g;
  }
  const curva = p => new T.CatmullRomCurve3(p.map(([x, z]) => new T.Vector3(x, -.02, z)), false, 'centripetal');
  const vehs = [[camion(), 17.55], [camioneta(), 16.6]].map(([g, xd]) => ({g, ent: curva([[27.2, 62], [27.2, 20], [27.2, 0], [27.1, -13], [26.9, -18]]), ret: curva([[26.9, -18], [26.6, -12.6], [24.4, -8.6], [21, -7.3], [xd, -7.2]]), sal: curva([[xd, -7.2], [20.4, -7.1], [23.1, -4.8], [23.6, 0], [23.6, 20], [23.6, 62]])}));
  const TE = 8, TR = 5, TD = 16, TS = 8, CIC = TE + TR + TD + TS, vt = new T.Vector3(), vp = new T.Vector3();
  function pasoVeh(v, t) {
    let c, k, rv = 1, q; if (t < TE) { c = v.ent; q = t / TE; k = 1 - (1 - q) ** 1.8; } else if (t < TE + TR) { c = v.ret; q = (t - TE) / TR; k = suave(q); rv = -1; } else if (t < TE + TR + TD) { c = v.ret; k = 1; rv = -1; } else if (t < CIC) { c = v.sal; q = (t - TE - TR - TD) / TS; k = q ** 1.9; } else { v.g.visible = false; return; }
    v.g.visible = true; c.getPointAt(k, vp); c.getTangentAt(k, vt); const d = vp.distanceTo(v.g.position); v.g.position.copy(vp); v.g.rotation.y = Math.atan2(vt.x * rv, vt.z * rv); if (d < 3) v.g.userData.r.forEach(m => { m.rotation.y -= rv * d / .45; });
  }
  // banda de rodillos: mientras hay un vehículo en el andén, la carga pasa sola a la bodega
  const LL = [9.5, 13.5], carga = [0, 1].map(v => [0, 1, 2, 3, 4].map(i => { const q = new Lote(); if (v) { q.caja(0, 0, 0, .72, .3, .62, P.madera, {r: .02}); for (let k = 0; k < 10; k++) q.esf((R() - .5) * .46, .32, (R() - .5) * .38, .105, FRU[(i * 3 + 2) % 10][0]); } else q.caja(0, 0, 0, .62, .5, .56, i % 2 ? P.carton : P.carton2, {r: .02}).caja(0, .5, 0, .11, .008, .56, '#e4d3b2'); const m = q.malla(mat); m.position.z = -7.2; m.visible = false; esc.add(m); return m; }));
  function pasoCarga(v, t) { const a = t - TE - TR - .6, dur = TD - 1.4; carga.forEach((L, w) => L.forEach((m, i) => { const q = (a - i * 1.1) / 5.5, k = q - Math.floor(q), on = w === v && a > i * 1.1 && a - k * 5.5 < dur - 5.5; m.visible = on; if (!on) return; m.position.x = LL[1] - (LL[1] - LL[0]) * k; m.position.y = .87; m.scale.setScalar(Math.max(.001, suave(Math.min(k * 12, (1 - k) * 12)))); })); }

  /* ---------- piso resaltado de cada área ---------- */
  const marcas = {}; for (const [k, a] of Object.entries(AREAS)) { const [x, z, w, d] = a.piso, r = .5, f = new T.Shape(), hw = w / 2, hd = d / 2; f.moveTo(-hw + r, -hd); f.lineTo(hw - r, -hd); f.quadraticCurveTo(hw, -hd, hw, -hd + r); f.lineTo(hw, hd - r); f.quadraticCurveTo(hw, hd, hw - r, hd); f.lineTo(-hw + r, hd); f.quadraticCurveTo(-hw, hd, -hw, hd - r); f.lineTo(-hw, -hd + r); f.quadraticCurveTo(-hw, -hd, -hw + r, -hd);
    const m = new T.Mesh(new T.ShapeGeometry(f), new T.MeshBasicMaterial({color: pal.acento, transparent: true, opacity: 0, depthWrite: false})), pts = f.getPoints(8).map(p => new T.Vector3(p.x, p.y, 0)), b = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, true, 'catmullrom', 0), 160, .045, 6, true), new T.MeshBasicMaterial({color: pal.acento, transparent: true, opacity: 0})); m.rotation.x = -PI / 2; m.position.set(x, .096, z); b.position.z = .02; m.add(b); esc.add(m); marcas[k] = {m, b, v: 0}; }

  /* ---------- cámara: encuadre según el espacio libre, acercamiento a un área y giro con el dedo ---------- */
  const E = {x: 3, y: 0, z: .6, an: 46, az: .66, el: .6}, D = {...E}, base = {x: 3, y: 0, z: .6, an: 46}; let foco = null, sob = null, ancho = 1, alto = 1, sup = 0, inf = 0, lat = 0, giroU = 0;
  function encuadra() {
    const f = foco && AREAS[foco]; if (f) { D.x = f.ver[0]; D.y = f.ver[1]; D.z = f.ver[2]; D.an = f.ancho; } else Object.assign(D, base); D.az = .66 + giroU;
  }
  function camara() {
    const libre = Math.max(120, alto - sup - inf), px = Math.min((ancho - lat * 2) / E.an, libre / (E.an * (foco ? .62 : .6))), vis = alto / px, d = vis / 2 / Math.tan(cam.fov * PI / 360);
    cam.aspect = ancho / alto; cam.position.set(E.x + Math.sin(E.az) * Math.cos(E.el) * d, E.y + Math.sin(E.el) * d, E.z + Math.cos(E.az) * Math.cos(E.el) * d); cam.near = Math.max(1, d - 70); cam.far = d + 120; cam.lookAt(E.x, E.y, E.z); cam.setViewOffset(ancho, alto, 0, -(sup - inf) / 2, ancho, alto); cam.updateMatrixWorld();
  }
  const pv = new T.Vector3(); const proyecta = () => { const o = {}; for (const [k, a] of Object.entries(AREAS)) { pv.set(...a.pin).project(cam); o[k] = [(pv.x + 1) / 2 * ancho, (1 - pv.y) / 2 * alto]; } alMover(o); };
  function mide(m = medir()) { if (m.sup != null) sup = m.sup; if (m.inf != null) inf = m.inf; if (m.lat != null) lat = m.lat; ancho = cont.clientWidth || 1; alto = cont.clientHeight || 1; ren.setSize(ancho, alto); const chico = ancho < 700; base.an = chico ? 38 : 38; base.x = chico ? .5 : 1.9; base.z = chico ? .8 : 1.6; base.y = chico ? .4 : 0; encuadra(); if (!arr) Object.assign(E, D); }
  let arr = false, tI = intro && !quieto ? 0 : 9, tG = 24, ult = 0, vivo = true, raf = 0, dib = false; const dtMin = tactil ? 1000 / 40 : 1000 / 62;
  function cuadro(dt, pinta = true) {
    tG += dt; tI += dt;
    // entrada: el techo sube y se desvanece, las paredes del frente bajan y al final aparecen las etiquetas
    const kt = suave((tI - .9) / 1.5), kw = sale((tI - 1.5) / 1.4); techo.visible = kt < 1; techo.position.y = H + .15 + kt * 7; matT.transparent = kt > 0; matT.opacity = 1 - kt; matT.depthWrite = kt < .5; techo.children[0].castShadow = kt < .4; const hw = H - (H - BAJO) * kw; baja.scale.y = hw; remM.position.y = hw + .02;
    const k = Math.min(1, dt * 3.4); let q = 0; for (const c of ['x', 'y', 'z', 'an', 'az']) { q += Math.abs(D[c] - E[c]); E[c] += (D[c] - E[c]) * k; } camara();
    for (const [n, m] of Object.entries(marcas)) { const on = n === foco ? 1 : n === sob ? .8 : 0; m.v += (on - m.v) * Math.min(1, dt * 8); m.m.material.opacity = m.v * .17; m.b.material.opacity = m.v * .95; m.m.visible = m.v > .01; }
    const s = tG;
    // ola de productos: en el área que se toca o señala y, si no, una distinta cada pocos segundos
    for (let i = 0; i < 4; i++) uOla.value[i] += dt / 1.3; proxima -= dt; if (proxima < 0) { ola(OLA.includes(foco) ? foco : OLA[turno++ % 4]); proxima = foco ? 3.6 : 2.4; }
    banda.forEach(m => { const f = (m.userData.f + s * .085) % 1; m.position.z = m.userData.z0 + (m.userData.z1 - m.userData.z0) * f; m.scale.setScalar(Math.max(.001, suave(Math.min(f * 9, (1 - f) * 9)))); });
    const t = s % (CIC * 2), i = t < CIC ? 0 : 1; pasoVeh(vehs[i], t % CIC); vehs[1 - i].g.visible = false; pasoCarga(i, t % CIC); 
    if (pinta) { if (quieto || ++ns % cadaS === 0) ren.shadowMap.needsUpdate = true; ren.render(esc, cam); if (tI > 2) proyecta(); } return q;
  }
  // calidad según el equipo: si los cuadros tardan, baja la resolución por pasos y actualiza las sombras con menos frecuencia
  let nq = 0, sq = 0, paso_q = 0, cadaS = tactil ? 2 : 1, ns = 0; ren.shadowMap.autoUpdate = false; ren.shadowMap.needsUpdate = true;
  const calidad = ms => { if (ms > 400) return; sq += ms; if (++nq < 45) return; const m = sq / nq; nq = sq = 0; if (m > 36 && paso_q < 3) { paso_q++; ren.setPixelRatio([0, 1.5, 1.15, .85][paso_q] < ren.getPixelRatio() ? [0, 1.5, 1.15, .85][paso_q] : ren.getPixelRatio()); cadaS = paso_q + 1; mide(); } };
  function bucle(t) { raf = 0; if (!vivo) return; if (!cont.isConnected || !dib) return; raf = requestAnimationFrame(bucle); if (pausa() || document.hidden) { ult = t; return; } if (t - ult < dtMin - 2) return; calidad(t - ult); const dt = Math.min(.1, (t - ult) / 1000 || .016); ult = t; cuadro(dt); }
  const arranca = () => { if (!vivo || quieto) return; dib = true; if (!raf) { ult = performance.now(); raf = requestAnimationFrame(bucle); } };
  const fijoC = () => { Object.assign(E, D); cuadro(quieto ? .5 : 0); };
  mide(); arr = true;
  const io = new IntersectionObserver(e => { const v = e[e.length - 1].isIntersecting; if (v) arranca(); else dib = false; }); io.observe(cont);
  const ro = new ResizeObserver(() => { mide(); if (quieto) fijoC(); }); ro.observe(cont);

  // girar arrastrando de lado (el desplazamiento vertical de la página sigue igual)
  const ray = new T.Raycaster(), pl = new T.Plane(new T.Vector3(0, 1, 0), -.7), nd = new T.Vector2(), en = e => { const q = ren.domElement.getBoundingClientRect(); nd.set((e.clientX - q.left) / q.width * 2 - 1, 1 - (e.clientY - q.top) / q.height * 2); ray.setFromCamera(nd, cam); if (!ray.ray.intersectPlane(pl, pv)) return null; for (const [k, a] of Object.entries(AREAS)) if (Math.abs(pv.x - a.piso[0]) < a.piso[2] / 2 && Math.abs(pv.z - a.piso[1]) < a.piso[3] / 2) return k; return null; };
  const cv = ren.domElement; cv.style.touchAction = 'pan-y'; let ar = null; const suelta = e => { if (ar && !ar.m && e.type === 'pointerup' && e.target === cv) alTocar(en(e)); ar = null; cv.classList.remove('gira'); };
  cv.addEventListener('pointerdown', e => { ar = {x: e.clientX, g: giroU, m: 0}; }); addEventListener('pointerup', suelta); addEventListener('pointercancel', suelta);
  let uk = null; cv.addEventListener('pointerleave', () => { uk = null; alSobre(null); }); const mv = e => { if (!ar) { if (e.target === cv && e.pointerType === 'mouse') { const k = en(e); if (k !== uk) { uk = k; cv.style.cursor = k ? 'pointer' : ''; alSobre(k); } } return; } const d = e.clientX - ar.x; if (Math.abs(d) > 6) { ar.m = 1; cv.classList.add('gira'); } giroU = Math.max(-.5, Math.min(.62, ar.g - d * .0042)); encuadra(); if (quieto) fijoC(); }; addEventListener('pointermove', mv);

  cuadro(.016);
  return {
    nodo: cont, mide, arranca, foco(k) { foco = k; ola(k); encuadra(); if (quieto) fijoC(); }, sobre(k) { if (k && k !== sob) ola(k); sob = k; if (quieto) fijoC(); }, avanza(s) { for (let i = s * 30 | 0; i > 0; i--) cuadro(1 / 30, i === 1); }, info: () => ren.info.render,
    destruye() { vivo = false; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); removeEventListener('pointerup', suelta); removeEventListener('pointercancel', suelta); removeEventListener('pointermove', mv); esc.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); ren.dispose(); ren.forceContextLoss(); cv.remove(); }
  };
}
