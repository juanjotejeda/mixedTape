// The cassette in 3D, seen straight on, drawn as four see-through layers the page stacks (render.mjs, src/pile/Case.tsx):
// in: reels, tape, rollers (the wheels' rings too: round, so their light stays put) · hub: the wheels' teeth, the part that turns · drive: the player's wing wheel · shell: the coloured plastic, from the original photo · solid: the same without seeing through, from the 3D model · glass: only the shine and edges of clear plastic · label: the printed sticker.
// One unit is one pixel of the site's old cassette photo (998 wide), so everything sits where it did: hubs, label, screws.
import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import photoUrl from 'PHOTO';
const W = 998, H = 613, SS = 1590 / 998; // drawn at the original photo's own size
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

const HUBS = [[288.2, 274.7], [699.9, 274.7]], LOW = 2.6 /* the photo's outer ring sits this much lower than the hole */, WIN = [108, 187, 888, 362, 62], ROLL = [[114, 547], [883, 547]], SCREWS = [[42, 35], [957, 35], [40, 570], [957, 570], [498, 496]];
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
const solid = G('solid'); shellOf(solid, std(0xc4000e, .5, { specularIntensity: .35, clearcoat: .25, clearcoatRoughness: .12 }), std(0x8d1016, .32, { metalness: .55 }));

// ---- clear plastic: the same outside, and the walls inside it, as shine only ----
const glass = G('glass'), clear = new T.MeshPhysicalMaterial({ color: 0x6a6a6a, metalness: 1, roughness: .12, envMap: studio, envMapIntensity: 1, transparent: true, blending: T.AdditiveBlending, depthWrite: false }); shellOf(glass, clear, steel);
wall(glass, (i, K) => box(30 + i, 22 + i, 968 - i, 588 - i, 22, K), clear, -30, 0, 5);
wall(glass, (i, K) => box(WIN[0] - 10 + i, WIN[1] - 10 + i, WIN[2] + 10 - i, WIN[3] + 10 - i, 66, K), clear, -6, 0, 5);
for (const [x, y] of ROLL) wall(glass, (i, K = T.Shape) => ring(x, y, 40 - i, K), clear, -30, 0, 4);
for (const [a, b] of [[[60, 440], [150, 560]], [[937, 440], [847, 560]], [[186, 470], [150, 590]], [[811, 470], [847, 590]]]) { const n = [(b[1] - a[1]), -(b[0] - a[0])], l = Math.hypot(...n), d = [n[0] / l * 2.5, n[1] / l * 2.5]; slab(glass, poly([[a[0] - d[0], a[1] - d[1]], [a[0] + d[0], a[1] + d[1]], [b[0] + d[0], b[1] + d[1]], [b[0] - d[0], b[1] - d[1]]], 1), clear, -30, 0, [], 1); }

// ---- the inside ----
const inside = G('in'), brown = std(0x1a0b04, .75, { specularIntensity: .3 }), cream = std(0xf4eee2, .8, { specularIntensity: .2 }), tapeM = std(0x4a3022, .3, { clearcoat: .7 });
const smoke = std(0x24262a, .5, { transparent: true, opacity: .55 }); slab(inside, box(34, 26, 964, 446, 14), smoke, -34, -31, [], .5); // the grey slip sheet
// a wheel's still parts, turned on a lathe: [radius, height] from the hole outwards. The slope down to the hole and the raised rim give it its depth.
const turned = (g, x, y, m, pts) => { const q = new T.Mesh(new T.LatheGeometry(pts.map(([r, z]) => new T.Vector2(r, z)), 160).rotateX(Math.PI / 2), m), c = P(x, y); q.position.set(c.x, c.y, 0); q.castShadow = q.receiveShadow = true; g.add(q); };
const ivory = std(0xefe5d6, .6, { side: T.DoubleSide, specularIntensity: .4 }), hole = std(0x020202, 1, { specularIntensity: 0 });
const wheel = (g, x, y) => {
  slab(g, ring(x, y, 60, T.Shape), hole, -29, -28, [], .2);
  turned(g, x, y, ivory, [[50.5, -44], [51.5, -14], [53, 2], [55, 5], [58, 6.2], [66, 6.8], [74, 6.2], [77, 5], [79, 2], [79.5, -2], [79.5, -20]]); // the broad cream face, its edge going down into the hole
};
slab(inside, box(WIN[0] + 60, WIN[1] + 6, WIN[2] - 60, WIN[3] - 6, 20), std(0x6a655f, .9, { transparent: true, opacity: .55 }), -30.5, -29, [], .3); // the lighter back between the reels
HUBS.forEach(([x, y]) => {
  slab(inside, ring(x, y, 176, T.Shape), brown, -28, -8, [ring(x, y, 74)], 1.5);
  for (let r = 84; r < 176; r += 2.1) { const t = new T.Mesh(new T.TorusGeometry(r, .3 + .2 * Math.sin(r * 7.3), 6, 160), brown); const c = P(x, y); t.position.set(c.x, c.y, -8); t.castShadow = false; t.receiveShadow = true; inside.add(t); } // the wound edges
  wheel(inside, x, y);
});
for (const [x, y] of ROLL) { slab(inside, ring(x, y, 32, T.Shape), cream, -28, -10, [ring(x, y, 11)], 3); slab(inside, ring(x, y, 9, T.Shape), steel, -28, -6, [], 2); }
const strand = (pts, w = 3.4) => { for (let i = 1; i < pts.length; i++) { const a = P(...pts[i - 1]), b = P(...pts[i]), m = new T.Mesh(new T.BoxGeometry(a.distanceTo(b), w, 18), tapeM); m.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, -18); m.rotation.z = Math.atan2(b.y - a.y, b.x - a.x); m.castShadow = m.receiveShadow = true; inside.add(m); } };
strand([[112.7, 270], [81, 547]]); strand([[875.4, 270], [916, 547]]); strand([[114, 580], [883, 580]]);
slab(inside, box(388, 520, 610, 560, 5), std(0x55585c, .45, { metalness: .6 }), -32, -26, [], 1); // the shield, its spring and felt pad
slab(inside, box(420, 566, 578, 571, 2), std(0xc98a4b, .3, { metalness: .85 }), -28, -12, [], 1); slab(inside, box(474, 566, 524, 578, 2), std(0x8a7a5e, .95), -28, -10, [], 1);

// ---- what turns: lit from all round, so its light can turn with it. The still rings are there unseen, for their shade. ----
const HUB = 97, [hx, hy] = HUBS[0], spun = (n, f, turn = 0) => { const g = G(n); wheel(g, hx, hy); g.traverse((o) => { if (o.material) { o.material = o.material.clone(); o.material.colorWrite = false; } }); const c = P(hx, hy); for (let i = 0; i < 6; i++) { const a = new T.Group(); a.position.set(c.x, c.y, 0); a.rotation.z = turn + i * Math.PI / 3; g.add(a); f(a); } return g; };
const at = (x, y) => [x + W / 2, H / 2 - y]; // poly() from a wheel's own centre
const black = std(0x0b0c0f, .55), dark = std(0x060709, .6);
const drive = spun('drive', (a) => slab(a, poly([at(-6, 39), at(6, 39), at(7, 20), at(-7, 20)], 2), black, -40, -24, [], 2.5), Math.PI / 6);
turned(drive, hx, hy, dark, [[27, -40], [27, -20], [25.5, -18], [19, -17], [17, -14], [15.5, -12], [9, -11]]); turned(drive, hx, hy, steel, [[9.5, -13], [9, -9], [7.5, -7.5], [4.2, -8], [3.6, -10], [3.4, -20]]); slab(drive, ring(hx, hy, 5, T.Shape), hole, -22, -20, [], .5);

const halton = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const png = async (o) => { const f = new FileReader(); f.readAsDataURL(await o.convertToBlob({ type: 'image/png' })); await new Promise((r) => { f.onload = r; }); return f.result.split(',')[1]; };
/** One layer: N passes averaged, for soft light and smooth edges. */
window.layer = async (name, N) => {
  if (name === 'label') return label(); if (name === 'hub') return hub(); if (name === 'shell') return shell(plate);
  for (const k in layers) layers[k].visible = k === name;
  const shine = name === 'glass'; scene.environment = shine ? null : room; scene.environmentIntensity = .2; key.visible = dome.visible = true;
  const spin = name === 'drive', S = spin ? 2 : SS, w = spin ? HUB * 2 * S : Math.round(W * SS), h = spin ? w : Math.round(H * SS); R.setSize(w, h, false);
  const gl = R.getContext(), buf = new Uint8Array(w * h * 4), sum = new Float32Array(w * h * 4);
  for (let n = 1; n <= N; n++) {
    const a = halton(n, 2), b = halton(n, 3), c = halton(n, 5), d = halton(n, 7), ph = c * 2 * Math.PI, r = Math.sqrt(d) * .94;
    key.position.set(-900 + a * 900, 900 + b * 700, 1300 + c * 400); dome.position.set(r * Math.cos(ph) * 1500, r * Math.sin(ph) * 1500, Math.sqrt(1 - r * r) * 1500);
    key.intensity = spin ? 0 : shine ? .5 : 1.25; dome.intensity = shine ? .3 : spin ? 2.6 : 1.15;
    cam.setViewOffset(W * S, H * S, (spin ? (hx - HUB) * S : 0) + a - .5, (spin ? (hy - HUB) * S : 0) + b - .5, w, h); R.render(scene, cam); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf); for (let q = 0; q < buf.length; q++) sum[q] += buf[q];
  }
  const o = new OffscreenCanvas(w, h), x = o.getContext('2d'), id = x.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) {
    const s = ((h - 1 - y) * w + X) * 4, e = (y * w + X) * 4, rgb = [0, 1, 2].map((k) => sum[s + k] / N); let al = sum[s + 3] / N / 255; // premultiplied
    if (shine) al = Math.min(1, Math.max(...rgb) / 255); // light only: as clear as it is dark
    for (let k = 0; k < 3; k++) id.data[e + k] = al ? rgb[k] / al : 0; id.data[e + 3] = al * 255;
  }
  x.putImageData(id, 0, 0); if (name === 'in') await wheels(x); if (name === 'solid') plate = o;
  x.scale(SS, SS); if (shine) { await glints(x); field(x); x.roundRect(118, 196, 760, 157, 52); x.clip('evenodd'); const q = x.createLinearGradient(120, 0, 620, 420); // light lying across the flat front
    for (const [p, a] of [[0, 0], [.2, .1], [.34, .13], [.36, .03], [.46, .02], [.48, .08], [.56, .06], [.7, 0]]) q.addColorStop(p, `rgba(255,255,255,${a})`); x.fillStyle = q; x.fillRect(0, 0, W, H); }
  if (shine) { const d = x.getImageData(0, 0, w, h); for (let q = 0; q < d.data.length; q += 4) { d.data[q] = d.data[q + 1] = d.data[q + 2] = 255; d.data[q + 3] = Math.round(d.data[q + 3] / 4) * 4; } x.putImageData(d, 0, 0); } // white light in few steps: a third of the file
  return png(o);
};
const load = async () => { const i = new Image(); i.src = photoUrl; await i.decode(); return i; };
const canvas = () => { const o = new OffscreenCanvas(Math.round(W * SS), Math.round(H * SS)), x = o.getContext('2d'); x.scale(SS, SS); x.imageSmoothingQuality = 'high'; return [o, x]; };
const pixels = (x, f) => { const c = x.canvas, d = x.getImageData(0, 0, c.width, c.height); for (let q = 0; q < d.data.length; q += 4) f(d.data, q); x.putImageData(d, 0, 0); };
const lum = (d, q) => (d[q] * 3 + d[q + 1] * 6 + d[q + 2]) / 10;
const field = (x) => { x.beginPath(); [[57, 86], [82, 62], [918, 62], [942, 86], [942, 422], [932, 432], [67, 432], [57, 422]].forEach(([a, b], n) => (n ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); }; // the sticker's edge
/** The wheels, from the photo: rim, slope and frosted ring, without the teeth. The window hides their top and bottom: those come from the sides, turned. */
const HOLE = 51.8;
async function wheels(to) {
  const i = await load(), n = Math.round(200 * SS), c = n / 2, sheet = () => { const o = new OffscreenCanvas(n, n); return [o, o.getContext('2d')]; };
  for (const [x, y] of HUBS) {
    const [side, s] = sheet(); s.drawImage(i, c - x * SS, c - y * SS, W * SS, H * SS);
    const d = s.getImageData(0, 0, n, n), from = new Uint8ClampedArray(d.data);
    const px = (R, b, k) => { const X = c + R * Math.cos(b) - .5, Y = c + R * Math.sin(b) - .5, X0 = X | 0, Y0 = Y | 0, u = X - X0, v = Y - Y0, q = (Y0 * n + X0) * 4 + k; return (from[q] * (1 - u) + from[q + 4] * u) * (1 - v) + (from[q + n * 4] * (1 - u) + from[q + n * 4 + 4] * u) * v; };
    for (let Y = 0; Y < n; Y++) for (let X = 0; X < n; X++) { const R = Math.hypot(X + .5 - c, Y + .5 - c), r = R / SS; if (r < 49 || r > 61) continue;
      const a = Math.atan2(Y + .5 - c, X + .5 - c), t = Math.round((a - Math.PI / 6) / (Math.PI / 3)) * Math.PI / 3 + Math.PI / 6, w = .24, u = (a - t + w) / (2 * w), q = Math.max(R, 53.6 * SS); // up to the hole's edge the slope goes on: the photo's own edge is dark and uneven
      for (let k = 0; k < 3; k++) d.data[(Y * n + X) * 4 + k] = u < 0 || u > 1 ? px(q, a, k) : px(q, t - w, k) * (1 - u) + px(q, t + w, k) * u; } // where a tooth joins the slope: the slope on both sides of it
    s.putImageData(d, 0, 0);
    s.globalCompositeOperation = 'destination-in'; const q = s.createLinearGradient(0, 24 * SS, 0, 170 * SS); for (const [p, a] of [[0, 0], [.09, 1], [.91, 1], [1, 0]]) q.addColorStop(p, `rgba(0,0,0,${a})`); s.fillStyle = q; s.fillRect(0, 0, n, n);
    const [all, g] = sheet(); g.translate(c, c); g.scale(SS, SS);
    for (const a of [1, -1, 2]) { g.save(); g.translate(0, LOW); g.rotate(a * Math.PI / 4); g.drawImage(side, -100, -100 - LOW, 200, 200); g.restore(); } g.drawImage(side, -100, -100, 200, 200);
    to.save(); to.scale(SS, SS); to.translate(x, y); to.fillStyle = '#000'; to.beginPath(); to.arc(0, 0, 58, 0, 7); to.fill();
    g.globalCompositeOperation = 'destination-in'; g.beginPath(); g.arc(0, LOW, 97.3, 0, 7); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(0, 0, HOLE, 0, 7); g.fill(); // cut with fills: a clip leaves steps
    to.drawImage(all, -100, -100, 200, 200); rings(to); to.restore();
  }
}
/** The two outer rings, drawn: the photo's are a blur. The cream face, a sunk clear channel (its ribs turn, see hub), the white rim. x: at the wheel's centre, one unit a photo pixel. */
function rings(x) {
  const band = (a, b, fill) => { x.beginPath(); x.arc(0, 0, b, 0, 7); x.closePath(); x.moveTo(a, 0); x.arc(0, 0, a, 0, 7); x.fillStyle = fill; x.fill('evenodd'); };
  const lit = (R, ...c) => { const g = x.createLinearGradient(-R * .35, -R, R * .35, R); c.forEach((k, i) => g.addColorStop(i / (c.length - 1), k)); return g; }; // light from above, a little from the left
  const soft = x.createRadialGradient(0, 0, 95, 0, 0, 104); soft.addColorStop(0, 'rgba(0,0,0,.6)'); soft.addColorStop(1, 'rgba(0,0,0,0)'); band(95, 104, soft); // its shadow on the tape
  band(77, 97.2, lit(97, '#a3978d', '#8f847b', '#b0a59b')); // the channel's floor
  const deep = x.createRadialGradient(0, 0, 78, 0, 0, 88.5); [[0, .42], [.3, .1], [.75, .02], [1, .3]].forEach(([q, a]) => deep.addColorStop(q, `rgba(48,34,26,${a})`)); band(77.8, 88.6, deep);
  band(88, 97.2, lit(97, '#fbf8f4', '#efe9e3', '#dcd3ca')); band(96.1, 97.2, lit(97, '#ffffff', '#d8cfc6', '#a3978c')); band(88, 89.1, lit(89, '#b5a99d', '#e6ddd4', '#ffffff')); // the rim, and its two edges
  band(66.4, 78.4, lit(78, '#fdf7ef', '#f4eadf', '#ebdfd2')); band(77.2, 78.4, lit(78, '#ffffff', '#e6d9ca', '#bba998')); band(66.4, 67.5, lit(67, '#cbb8a5', '#eadfd2', '#ffffff')); // the cream face
}
/** The clear channel's twelve ribs, lit the same on both sides, as they turn. */
function ribs(x) {
  for (let k = 0; k < 12; k++) { x.save(); x.rotate(k * Math.PI / 6);
    const w = .085, at = (v) => { x.beginPath(); x.arc(0, 0, 87.9, -v, v); x.arc(0, 0, 78.6, v, -v, true); x.closePath(); }, g = x.createLinearGradient(0, -w * 83, 0, w * 83);
    for (const [q, c] of [[0, 'rgba(255,252,247,0)'], [.1, 'rgba(255,252,247,.95)'], [.2, 'rgba(246,239,231,.5)'], [.5, 'rgba(246,239,231,.72)'], [.8, 'rgba(246,239,231,.5)'], [.9, 'rgba(255,252,247,.95)'], [1, 'rgba(255,252,247,0)']]) g.addColorStop(q, c);
    at(w); x.fillStyle = g; x.fill(); x.restore(); }
}
/** The six teeth, drawn larger than the photo: one clean shape, its surface the photo's (the mean of all six, so the light suits every position), its root fading into the slope it grows from. */
async function hub() {
  const i = await load(), n = HUB * 4, S = 2, sheet = () => { const o = new OffscreenCanvas(n, n), x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.scale(S, S); x.translate(HUB, HUB); return [o, x]; };
  const [mean, m] = sheet(); for (let k = 0; k < 6; k++) { m.save(); m.globalAlpha = 1 / (k + 1); m.rotate(k * Math.PI / 3); m.drawImage(i, -hx, -hy, W, H); m.restore(); }
  const [one, t] = sheet(), shape = (g) => { g.beginPath(); g.moveTo(-9.6, -60); g.lineTo(-8.5, -51); g.lineTo(-7.5, -41.4); g.quadraticCurveTo(-7.3, -39.8, -5.7, -39.8); g.lineTo(5.7, -39.8); g.quadraticCurveTo(7.3, -39.8, 7.5, -41.4); g.lineTo(8.5, -51); g.lineTo(9.6, -60); g.closePath(); };
  shape(t); t.fillStyle = '#f0e7da'; t.fill(); t.globalCompositeOperation = 'source-atop'; t.save(); t.translate(0, -47); t.scale(1.09, 1.09); t.translate(0, 47); t.drawImage(mean, -HUB, -HUB, HUB * 2, HUB * 2); t.restore(); // a touch larger, so no dark edge comes along
  t.globalCompositeOperation = 'destination-in'; const f = t.createRadialGradient(0, 0, 52.8, 0, 0, 58.5); f.addColorStop(0, '#000'); f.addColorStop(1, 'rgba(0,0,0,0)'); t.fillStyle = f; t.fillRect(-HUB, -HUB, HUB * 2, HUB * 2);
  const [o, x] = sheet(); ribs(x); for (let k = 0; k < 6; k++) { x.save(); x.rotate(k * Math.PI / 3); x.drawImage(one, -HUB, -HUB, HUB * 2, HUB * 2); x.restore(); } return png(o);
}
// Clear plastic to red plastic: the site's red cassette, read off against this photo, by brightness (every 24).
const RED = [[40, 6], [52, 4], [111, 8], [146, 17], [175, 31], [204, 58], [224, 95], [236, 133], [247, 164], [250, 202], [254, 229], [255, 232]];
const red = (d, q) => { const l = lum(d, q) / 24, n = Math.min(10, l | 0), u = l - n, [r, g] = [0, 1].map((k) => RED[n][k] * (1 - u) + RED[n + 1][k] * u); d[q] = r; d[q + 1] = d[q + 2] = g; };
/** The coloured plastic: the photo's, tinted, with its holes open; under the sticker, where the photo has none, the 3D plate in the same dark red. */
async function shell(plate) {
  const i = await load(), [o, x] = canvas(), [p, y] = canvas(); y.drawImage(i, 0, 0, W, H); pixels(y, red);
  x.save(); field(x); x.clip(); x.drawImage(plate, 0, 0, W, H); x.globalCompositeOperation = 'source-atop'; x.fillStyle = 'rgba(60,0,8,.55)'; x.fillRect(0, 0, W, H); x.restore();
  x.save(); field(x); x.rect(0, 0, W, H); x.clip('evenodd'); x.drawImage(p, 0, 0, W, H); x.restore();
  x.globalCompositeOperation = 'destination-out'; x.beginPath(); for (const [a, b] of [[263, 564], [733, 564]]) { x.moveTo(a + 24, b); x.arc(a, b, 24, 0, 7); } x.roundRect(338, 528, 40, 40, 9); x.roundRect(617, 528, 40, 40, 9); x.fill(); return png(o);
}
/** The photo's clear plastic, as light: what is left when the colour is gone. */
async function glints(x) {
  const i = await load(), [o, p] = canvas(); p.drawImage(i, 0, 0, W, H);
  pixels(p, (d, q) => { const l = Math.max(0, (lum(d, q) - 50) / 205); d[q] = d[q + 1] = d[q + 2] = 255; d[q + 3] = d[q + 3] > 200 ? Math.round(Math.min(1, l * 1.1) * 15) * 17 : 0; });
  p.globalCompositeOperation = 'destination-out'; field(p); p.fill();
  x.save(); field(x); x.rect(0, 0, W, H); x.clip('evenodd'); x.drawImage(o, 0, 0, W, H); x.restore();
}
let plate;
/** The sticker, cut out of the site's old cassette photo; its window is open, so the real reels show through. */
async function label() {
  const i = await load(), [o, x] = canvas();
  x.save(); field(x); x.roundRect(118, 196, 760, 157, 52); x.clip('evenodd');
  x.drawImage(i, 0, 0, W, H); x.restore();
  x.fillStyle = '#d9d5cb'; x.fillRect(414, 297, 169, 2); for (let n = 0; n < 7; n++) { const t = n % 6 ? 279 : 268.5; x.fillRect(414 + n * 27.85, t, 1.8, 299 - t); } // the little scale printed on the window
  return png(o);
}
window.ready = true;
