// The cassette in 3D, seen straight on, drawn as four see-through layers the page stacks (render.mjs, src/pile/Case.tsx):
// in: reels, tape, rollers · shell: the coloured plastic, solid · glass: only the shine and edges of clear plastic · label: the printed sticker.
// One unit is one pixel of the site's old cassette photo (998 wide), so everything sits where it did: hubs, label, screws.
import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import photoUrl from 'PHOTO';
const W = 998, H = 613, SS = 1;
const R = new T.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
R.setSize(W * SS, H * SS, false); R.setClearColor(0, 0); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.NoToneMapping;
const scene = new T.Scene(), pm = new T.PMREMGenerator(R), room = pm.fromScene(new RoomEnvironment(), 0.03).texture;
// for the glass: a dark room with a big window and two strip lights, so edges catch bright lines and flat parts stay clear
const studio = (() => { const s = new T.Scene(), lamp = (k, w, h, x, y, z) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k, k, k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.background = new T.Color(0.012, 0.012, 0.012); lamp(22, 12, 5, 0, 12, 5); lamp(13, 4, 14, -13, 2, 4); lamp(8, 3, 12, 13, -1, 4); lamp(6, 14, 2, 0, -12, 4); return pm.fromScene(s, 0.01).texture; })();
const cam = new T.OrthographicCamera(-W / 2, W / 2, H / 2, -H / 2, 1, 4000); cam.position.z = 2000;
const light = (i, c) => { const l = new T.DirectionalLight(c, i); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); Object.assign(l.shadow.camera, { left: -560, right: 560, top: 560, bottom: -560, near: 100, far: 4000 }); l.shadow.bias = -0.0004; l.shadow.normalBias = 0.5; scene.add(l, l.target); return l; };
const key = light(2.0, 0xfffaf2), dome = light(2.2, 0xffffff);
const P = (x, y) => new T.Vector2(x - W / 2, H / 2 - y);
const std = (color, roughness, o = {}) => new T.MeshPhysicalMaterial({ color, roughness, ...o });
/** Rounded polygon; points [x, y, r?]. */
const poly = (pts, r = 6, Kind = T.Shape) => { const s = new Kind(), n = pts.length, v = pts.map(([x, y]) => P(x, y)); v.forEach((b, i) => { const q = pts[i][2] ?? r, a = v[(i + n - 1) % n], d = v[(i + 1) % n], u = b.clone().add(a.clone().sub(b).setLength(q)), w = b.clone().add(d.clone().sub(b).setLength(q)); i ? s.lineTo(u.x, u.y) : s.moveTo(u.x, u.y); s.quadraticCurveTo(b.x, b.y, w.x, w.y); }); s.closePath(); return s; };
const box = (x0, y0, x1, y1, r, Kind) => poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]], r, Kind);
const ring = (x, y, r, Kind = T.Path) => { const s = new Kind(), c = P(x, y); s.absarc(c.x, c.y, r, 0, Math.PI * 2); return s; };
const slab = (g, shape, m, z0, z1, holes = [], bevel = 2.5) => { shape.holes.push(...holes); const b = Math.min(bevel, (z1 - z0) / 2), q = new T.Mesh(new T.ExtrudeGeometry(shape, { depth: z1 - z0 - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelOffset: -b, bevelThickness: b, bevelSegments: 5, curveSegments: 48 }).translate(0, 0, z0 + b), m); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
const wall = (g, make, m, z0, z1, t = 6) => slab(g, make(0), m, z0, z1, [make(t, T.Path)], 1.8); // an outline standing up: make(inset, Kind)

const HUBS = [[289, 277], [702, 277]], WIN = [108, 187, 888, 362, 62], ROLL = [[114, 547], [883, 547]], SCREWS = [[42, 35], [957, 35], [40, 570], [957, 570], [498, 496]];
const trap = (i = 0, K) => poly([[192 + i, 456 + i], [806 - i, 456 + i], [836 - i, 596 - i * .3], [162 + i, 596 - i * .3]], 14, K);
const pads = () => [ring(263, 564, 26), ring(733, 564, 26), box(337, 527, 379, 569, 9, T.Path), box(616, 527, 658, 569, 9, T.Path), box(466, 556, 532, 584, 5, T.Path)];

/** The outside: a plate with a rim round the sunk label field, the raised part over the heads, screws. */
function shellOf(g, m, metal) {
  const win = () => box(WIN[0], WIN[1], WIN[2], WIN[3], WIN[4], T.Path);
  const sides = [[14, 6, 26], [984, 6, 26], [986, 384, 4], [992, 390, 4], [992, 536, 4], [986, 542, 4], [984, 604, 24], [14, 604, 24], [12, 542, 4], [6, 536, 4], [6, 390, 4], [12, 384, 4]];
  slab(g, poly(sides), m, 0, 34, [win(), ...pads()], 5);
  const field = (K) => poly([[52, 78, 10], [76, 58, 10], [922, 58, 10], [946, 78, 10], [946, 440, 14], [52, 440, 14]], 10, K);
  slab(g, poly([[17, 9, 24], [981, 9, 24], [981, 603, 22], [17, 603, 22]]), m, 32, 42, [field(T.Path), trap(-3, T.Path)], 3);
  slab(g, trap(), m, 32, 66, pads(), 6);
  for (let y = 470; y < 540; y += 8) for (const [x0, x1] of [[212, 468], [530, 786]]) slab(g, box(x0 - (y - 470) * .15, y, x1 + (y - 470) * .15, y + 3, 1), m, 65, 67.2, [], 1); // fine ribs
  slab(g, box(412, 526, 584, 594, 6), m, 64, 72, [box(436, 544, 562, 586, 4, T.Path)], 2);
  for (const [x, y] of [[106, 34], [892, 34]]) slab(g, box(x - 20, y - 22, x + 20, y + 16, 4), m, 40, 46, [], 2);
  for (const [x, y] of SCREWS) { slab(g, ring(x, y, 27, T.Shape), m, 38, y === 496 ? 70 : 48, [ring(x, y, 20)], 2);
    slab(g, ring(x, y, 18, T.Shape), metal, y === 496 ? 62 : 36, y === 496 ? 71 : 46, [cross(x, y)], 3); slab(g, ring(x, y, 17, T.Shape), ink, 30, y === 496 ? 63 : 38); }
}
const cross = (x, y) => { const s = new T.Path(), c = P(x, y), a = 3, b = 9.5; [[a, b], [a, a], [b, a], [b, -a], [a, -a], [a, -b], [-a, -b], [-a, -a], [-b, -a], [-b, a], [-a, a], [-a, b]].forEach(([p, q], i) => { const t = .35, X = c.x + p * Math.cos(t) - q * Math.sin(t), Y = c.y + p * Math.sin(t) + q * Math.cos(t); i ? s.lineTo(X, Y) : s.moveTo(X, Y); }); s.closePath(); return s; };
const ink = std(0x08080a, .9), steel = std(0xb9bcc0, .3, { metalness: .9 });

const layers = {}, G = (n) => { const g = new T.Group(); scene.add(g); return (layers[n] = g); };
const shell = G('shell'); shellOf(shell, std(0xc4000e, .5, { specularIntensity: .35, clearcoat: .25, clearcoatRoughness: .12 }), std(0x8d1016, .32, { metalness: .55 }));

// ---- clear plastic: the same outside, and the walls inside it, as shine only ----
const glass = G('glass'), clear = new T.MeshPhysicalMaterial({ color: 0x6a6a6a, metalness: 1, roughness: .12, envMap: studio, envMapIntensity: 1, transparent: true, blending: T.AdditiveBlending, depthWrite: false }); shellOf(glass, clear, steel);
wall(glass, (i, K) => box(30 + i, 22 + i, 968 - i, 588 - i, 22, K), clear, -30, 0, 5);
wall(glass, (i, K) => box(WIN[0] - 10 + i, WIN[1] - 10 + i, WIN[2] + 10 - i, WIN[3] + 10 - i, 66, K), clear, -6, 0, 5);
for (const [x, y] of ROLL) wall(glass, (i, K = T.Shape) => ring(x, y, 40 - i, K), clear, -30, 0, 4);
for (const [a, b] of [[[60, 440], [150, 560]], [[937, 440], [847, 560]], [[186, 470], [150, 590]], [[811, 470], [847, 590]]]) { const n = [(b[1] - a[1]), -(b[0] - a[0])], l = Math.hypot(...n), d = [n[0] / l * 2.5, n[1] / l * 2.5]; slab(glass, poly([[a[0] - d[0], a[1] - d[1]], [a[0] + d[0], a[1] + d[1]], [b[0] + d[0], b[1] + d[1]], [b[0] - d[0], b[1] - d[1]]], 1), clear, -30, 0, [], 1); }

// ---- the inside ----
const inside = G('in'), brown = std(0x1d0f09, .4, { clearcoat: .5, clearcoatRoughness: .25 }), cream = std(0xf4eee2, .8, { specularIntensity: .2 }), tapeM = std(0x4a3022, .3, { clearcoat: .7 });
const smoke = std(0x24262a, .5, { transparent: true, opacity: .55 }); slab(inside, box(34, 26, 964, 446, 14), smoke, -34, -31, [], .5); // the grey slip sheet
HUBS.forEach(([x, y]) => {
  slab(inside, ring(x, y, 176, T.Shape), brown, -28, -8, [ring(x, y, 74)], 1.5);
  for (let r = 84; r < 176; r += 2.1) { const t = new T.Mesh(new T.TorusGeometry(r, .55 + .35 * Math.sin(r * 7.3), 6, 160), brown); const c = P(x, y); t.position.set(c.x, c.y, -8); t.castShadow = false; t.receiveShadow = true; inside.add(t); } // the wound edges
  slab(inside, ring(x, y, 98, T.Shape), cream, -29, -7.4, [ring(x, y, 60)], 1.5);
});
for (const [x, y] of ROLL) { slab(inside, ring(x, y, 32, T.Shape), cream, -28, -10, [ring(x, y, 11)], 3); slab(inside, ring(x, y, 9, T.Shape), steel, -28, -6, [], 2); }
const strand = (pts, w = 3.4) => { for (let i = 1; i < pts.length; i++) { const a = P(...pts[i - 1]), b = P(...pts[i]), m = new T.Mesh(new T.BoxGeometry(a.distanceTo(b), w, 18), tapeM); m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, -18); m.rotation.z = Math.atan2(b.y - a.y, b.x - a.x); m.castShadow = m.receiveShadow = true; inside.add(m); } };
strand([[113.5, 270], [81, 547]]); strand([[877.5, 270], [916, 547]]); strand([[114, 580], [883, 580]]);
slab(inside, box(388, 520, 610, 560, 5), std(0x55585c, .45, { metalness: .6 }), -32, -26, [], 1); // the shield, its spring and felt pad
slab(inside, box(420, 566, 578, 571, 2), std(0xc98a4b, .3, { metalness: .85 }), -28, -12, [], 1); slab(inside, box(474, 566, 524, 578, 2), std(0x8a7a5e, .95), -28, -10, [], 1);

const halton = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const png = async (o) => { const f = new FileReader(); f.readAsDataURL(await o.convertToBlob({ type: 'image/png' })); await new Promise((r) => { f.onload = r; }); return f.result.split(',')[1]; };
/** One layer: N passes averaged, for soft light and smooth edges. */
window.layer = async (name, N) => {
  if (name === 'label') return label();
  for (const k in layers) layers[k].visible = k === name;
  const shine = name === 'glass'; scene.environment = shine ? null : room; scene.environmentIntensity = .2; key.visible = dome.visible = true;
  const gl = R.getContext(), w = W * SS, h = H * SS, buf = new Uint8Array(w * h * 4), sum = new Float32Array(w * h * 4);
  for (let n = 1; n <= N; n++) {
    const a = halton(n, 2), b = halton(n, 3), c = halton(n, 5), d = halton(n, 7), ph = c * 2 * Math.PI, r = Math.sqrt(d) * .94;
    key.position.set(-900 + a * 900, 900 + b * 700, 1300 + c * 400); dome.position.set(r * Math.cos(ph) * 1500, r * Math.sin(ph) * 1500, Math.sqrt(1 - r * r) * 1500);
    key.intensity = shine ? .5 : 1.25; dome.intensity = shine ? .3 : 1.15;
    cam.setViewOffset(w, h, a - .5, b - .5, w, h); R.render(scene, cam); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf); for (let q = 0; q < buf.length; q++) sum[q] += buf[q];
  }
  const o = new OffscreenCanvas(w, h), x = o.getContext('2d'), id = x.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) {
    const s = ((h - 1 - y) * w + X) * 4, e = (y * w + X) * 4, rgb = [0, 1, 2].map((k) => sum[s + k] / N); let al = sum[s + 3] / N / 255; // premultiplied
    if (shine) al = Math.min(1, Math.max(...rgb) / 255); // light only: as clear as it is dark
    for (let k = 0; k < 3; k++) id.data[e + k] = al ? rgb[k] / al : 0; id.data[e + 3] = al * 255;
  }
  x.putImageData(id, 0, 0);
  if (shine) { x.globalCompositeOperation = 'source-over'; x.beginPath(); x.roundRect(17, 9, 964, 594, 24); x.clip(); const q = x.createLinearGradient(120, 0, 620, 420); // light lying across the flat front
    for (const [p, a] of [[0, 0], [.2, .1], [.34, .13], [.36, .03], [.46, .02], [.48, .08], [.56, .06], [.7, 0]]) q.addColorStop(p, `rgba(255,255,255,${a})`); x.fillStyle = q; x.fillRect(0, 0, w, h); }
  if (shine) { const d = x.getImageData(0, 0, w, h); for (let q = 0; q < d.data.length; q += 4) { d.data[q] = d.data[q + 1] = d.data[q + 2] = 255; d.data[q + 3] = Math.round(d.data[q + 3] / 5) * 5; } x.putImageData(d, 0, 0); } // white light in few steps: a third of the file
  return png(o);
};
/** The sticker, cut out of the site's old cassette photo; its window is open, so the real reels show through. */
async function label() {
  const i = new Image(); i.src = photoUrl; await i.decode(); const o = new OffscreenCanvas(W, H), x = o.getContext('2d'), k = W / i.width;
  x.beginPath(); [[57, 86], [82, 62], [918, 62], [942, 86], [942, 422], [932, 432], [67, 432], [57, 422]].forEach(([a, b], n) => (n ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); x.roundRect(118, 196, 760, 157, 52); x.clip('evenodd');
  x.drawImage(i, 0, 0, W, i.height * k); return png(o);
}
window.ready = true;
