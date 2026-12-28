// The cassette player in 3D; deck.webp is this, seen straight on, without a cassette (render.mjs). One unit is one pixel of the reference photo (860 wide).
// The page puts the words, the lights and the cassette on it (src/pile/pile.css, .deck): move a part here and its % there moves too.
import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
const DARK = typeof FINISH !== 'undefined' && FINISH === 'dark'; // the metal: silver, or dark grey
const S = 1720;
const R = new T.WebGLRenderer({ antialias: false, alpha: true, preserveDrawingBuffer: true });
R.setSize(S, S, false); R.setClearColor(0, 0); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap; R.toneMapping = T.NoToneMapping;
const scene = new T.Scene(); scene.environment = new T.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.12;
const cam = new T.PerspectiveCamera(12, 1, 1000, 8000);
const light = (i, c) => { const l = new T.DirectionalLight(c, i); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); Object.assign(l.shadow.camera, { left: -460, right: 460, top: 460, bottom: -460, near: 100, far: 3200 }); l.shadow.bias = -0.0005; l.shadow.normalBias = 0.6; scene.add(l, l.target); return l; };
const key = light(1.9, 0xfffdf8), dome = light(3.1, 0xffffff);
const P = (x, y) => new T.Vector2(x - 430, 430 - y); // photo pixel -> scene
const moving = { play: [], wheels: [], reels: [] }; // the parts an animation turns or presses (anim.js)
const player = new T.Group(), cassette = new T.Group(); player.name = 'player'; cassette.name = 'cassette'; scene.add(player, cassette);

// ---- materials ----
let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** Blasted metal: fine speckle over a slow fade from the lit top left corner, laid once over the whole player. */
const speckle = (lo, hi, fade, deep) => { const n = 1720, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), d = g.createImageData(n, n), a = new Float32Array(n * n).map(() => (rnd() + rnd() + rnd()) / 3);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = y * n + x, m = (a[k] * 2 + a[(k + 1) % (n * n)] + a[(k + n) % (n * n)]) / 4, v = (lo + (hi - lo) * m) * (1 - fade * (x * .35 + y * .65) / n) * (deep ? deep(x / 2, y / 2) : 1); d.data.set([v, v, v, 255], k * 4); }
  g.putImageData(d, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / 860, 1 / 860); t.offset.set(.5, .5); t.anisotropy = 8; return t; };
const grain = speckle(222, 255, .16), bump = speckle(0, 255, 0); grain.colorSpace = T.SRGBColorSpace;
const well = speckle(222, 255, .16, (x, y) => { const e = (d, k) => Math.exp(-Math.max(0, d) / k); return (1 - .42 * e(y - 139, 17)) * (1 - .5 * e(x - 180, 15)) * (1 - .3 * e(679 - x, 9)) * (1 - .15 * e(441 - y, 8)); }); well.colorSpace = T.SRGBColorSpace; // the window's floor: darker along its walls
const alu = (color, o = {}) => new T.MeshPhysicalMaterial({ color, roughness: .62, metalness: .25, map: grain, bumpMap: bump, bumpScale: .35, ...o });
const std = (color, roughness, o = {}) => new T.MeshPhysicalMaterial({ color, roughness, ...o });
const shell = alu(DARK ? 0x4b4d51 : 0xc4c8d1), keyMat = alu(DARK ? 0x44464a : 0xbcc1c7), sideMat = alu(DARK ? 0x37393d : 0xa6aeb7), floorMat = alu(DARK ? 0x47494e : 0xbec2cb, { map: well, roughness: .7 }), plate = alu(0xc6cad2, { roughness: .5, metalness: .4 });
const ink = { specularIntensity: .35 }, black = std(0x040405, .4, ink), dark = std(0x020203, .8, ink), rubber = std(0x0a0a0c, .5, ink), steel = std(0xc9ccd0, .25, { metalness: .85 }), cream = std(0xb9c6b2, .75, { specularIntensity: .3 }), dim = std(0x5d5f63, .6);
const add = (p, g, m, x = 0, y = 0, z = 0) => { const q = new T.Mesh(g, m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; p.add(q); return q; };

// ---- shapes, drawn in photo pixels ----
/** A polygon with rounded corners: points [x, y, radius]. */
const rounded = (pts, into = new T.Shape()) => { const n = pts.length; pts.forEach(([x, y, r = 0], i) => { const b = P(x, y), a = P(...pts[(i + n - 1) % n]).sub(b), c = P(...pts[(i + 1) % n]).sub(b); const u = b.clone().add(a.setLength(r || .001)), v = b.clone().add(c.setLength(r || .001)); i ? into.lineTo(u.x, u.y) : into.moveTo(u.x, u.y); into.quadraticCurveTo(b.x, b.y, v.x, v.y); }); into.closePath(); return into; };
const rect = (x0, y0, x1, y1, r = 0) => [[x0, y0, r], [x1, y0, r], [x1, y1, r], [x0, y1, r]];
const disc = (x, y, r, into = new T.Path()) => { const c = P(x, y); into.absarc(c.x, c.y, r, 0, Math.PI * 2, false); return into; };
const pill = (x, y, len, wide, deg) => { const a = deg * Math.PI / 180, h = (len - wide) / 2, r = wide / 2, c = P(x, y), p = new T.Path(); p.absarc(c.x + h * Math.cos(a), c.y + h * Math.sin(a), r, a - Math.PI / 2, a + Math.PI / 2, false); p.absarc(c.x - h * Math.cos(a), c.y - h * Math.sin(a), r, a + Math.PI / 2, a + Math.PI * 1.5, false); p.closePath(); return p; };
/** The same outline without doubled points, which would tear the solid. */
const clean = (path, As = T.Path) => { const out = []; for (const p of path.getPoints(24)) if (!out.length || p.distanceTo(out.at(-1)) > .04) out.push(p); while (out.length > 3 && out[0].distanceTo(out.at(-1)) < .04) out.pop(); return new As(out); };
/** A solid from z0 (back) to z1 (front), its front edge softened by b. */
const solid = (p, shape, holes, m, z0, z1, b = 1) => { shape = clean(shape, T.Shape); shape.holes = holes.map((h) => clean(h)); return add(p, new T.ExtrudeGeometry(shape, { depth: z1 - z0 - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelOffset: -b, bevelThickness: b, bevelSegments: 4, curveSegments: 48 }), m, 0, 0, z0 + b); };
const rod = (p, x, y, r, z0, z1, m, r2 = r) => { const c = P(x, y); return add(p, new T.CylinderGeometry(r2, r, z1 - z0, 72).rotateX(Math.PI / 2), m, c.x, c.y, (z0 + z1) / 2); };

// ---- the cassette's place: it fills the window, and the player's wheels stand exactly in its two hubs ----
const WIN = [180, 137, 679, 443], CW = 494, u = CW / 998; // one pixel of the cassette photo
let CH, hubs; const FLOOR = -52;

function buildPlayer() {
  // the frame, above the keys
  solid(player, rounded([[134, 94, 13], [727, 94, 13], [727, 538, 1], [134, 538, 1]]), [rounded(rect(...WIN, 2), new T.Path())], shell, -116, 0, 1.6);
  solid(player, rounded(rect(127.5, 170, 140, 196, 3)), [], sideMat, -60, -34, 1); // the small knob on the left side
  // the keys: play, rewind, forward, stop and record
  add(player, new T.BoxGeometry(580, 138, 44), dark, 0, 430 - 610, -76);
  const E = [184, 306.5, 388, 470, 592.5, 675.5];
  for (let i = 0; i < 5; i++) { const k = solid(player, rounded(rect(E[i] + 1.5, 535, E[i + 1] - 1.5, 687, 1)), [], keyMat, -92, -7, 1.3); if (!i) moving.play.push(k); }
  solid(player, rounded([[134.5, 535, 0], [182, 535, 0], [182, 687, 0], [134.5, 687, 13]]), [], sideMat, -98, -13, 1.2);
  solid(player, rounded([[678.5, 535, 0], [726.5, 535, 0], [726.5, 687, 13], [678.5, 687, 0]]), [], sideMat, -98, -13, 1.2);
  // each key has its own light behind its icon: dark until light(i, 1)
  const y = 612, mid = (i) => (E[i] + E[i + 1]) / 2, icons = E.slice(1).map(() => []);
  const OFF = DARK ? [0x4c7459, 0x86403a] : [0x1d3a27, 0x471512], ON = DARK ? [0x7dffa6, 0xff5a48] : [0x00f562, 0xff2a18], core = DARK ? .75 : .5, GLOW = ['70,255,140', '255,60,40'];
  const lamps = icons.map((_, i) => std(OFF[i === 4 ? 1 : 0], .35, { specularIntensity: .4 }));
  const tri = (i, dx, d) => { const x = mid(i) + dx; icons[i].push(solid(player, rounded([[x - 4.6 * d, y - 5.4, 1], [x + 4.6 * d, y, 1], [x - 4.6 * d, y + 5.4, 1]]), [], lamps[i], -8, -6.4, .2)); };
  tri(0, 0, 1); tri(1, -5, -1); tri(1, 5, -1); tri(2, -5, 1); tri(2, 5, 1);
  icons[3].push(solid(player, rounded(rect(mid(3) - 5, y - 5, mid(3) + 5, y + 5, 1)), [], lamps[3], -8, -6.4, .2));
  icons[4].push(rod(player, mid(4), y, 5.8, -8, -6.4, lamps[4]));
  // the ticker under the tape: the site's amber dots. It stands still when the words fit and scrolls when they don't
  const LX = 180, LY = 467, LW = 499, LH = 46;
  solid(player, rounded(rect(LX - 2, LY - 2, LX + LW + 2, LY + LH + 2, 8)), [], alu(DARK ? 0x2c2d30 : 0x8d929a), -6, .5, .4);
  solid(player, rounded(rect(LX, LY, LX + LW, LY + LH, 7)), [], std(0x030303, .3, ink), -6, .9, .3);
  // the floor of the window, with its openings
  const [[lx, hy], [rx]] = hubs, dx = rx - 533, dy = hy - 267;
  const slot = (g, into) => rounded([[504.5 - g + dx, 272 + dy, 14], [506 - g + dx, 254 + dy, 9], [517 + dx, 242 - g + dy, 9], [533 + dx, 239.500 - g + dy, 8], [549 + dx, 243 - g + dy, 9], [558 + g + dx, 254 + dy, 6], [585 + g + dx, 317 + dy, 11], [541 + dx, 340 + g + dy, 10]], into);
  const trap = [[265, 352, 7], [591, 352, 8], [638, 443, 0], [247, 443, 0]];
  const pills = [[414, 278 + dy, 42, 27, 20], [456, 310 + dy, 38, 23, -65]];
  solid(player, rounded(rect(150, 115, 724, 470)), [rounded(trap, new T.Path()), slot(2.6, new T.Path()), ...pills.map((q) => pill(...q)), disc(465, 248 + dy, 12.5), disc(653, 297, 64)], floorMat, FLOOR - 8, FLOOR, .8);
  add(player, new T.BoxGeometry(520, 320, 6), dark, 0, 430 - 290, -112);
  // what shows in the small openings
  for (const [x, y2, r] of [[414, 278 + dy, 10], [465, 248 + dy, 8.5], [456, 308 + dy, 8]]) { rod(player, x, y2, r, -90, FLOOR - 9, rubber); rod(player, x, y2, 3, -90, FLOOR - 6, x === 465 ? rubber : dim); }
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; rod(player, 414 + 7.5 * Math.cos(a), 278 + dy + 7.5 * Math.sin(a), 1.4, -80, FLOOR - 7, dim); }
  solid(player, rounded([[519 + dx, 293 + dy, 3], [527 + dx, 297 + dy, 5], [560 + dx, 330 + dy, 2], [544 + dx, 336 + dy, 2]]), [], plate, -80, FLOOR - 12, .6); // the lever in the right-hand slot
  // the pale flywheel
  rod(player, 653, 297, 59.500, -84, FLOOR - 3, cream); rod(player, 653, 297, 15.5, -84, FLOOR + 1, plate, 15); rod(player, 660, 296, 2.6, -60, FLOOR + 1.4, black);

  // the two drive wheels: a stepped black base, a shaft with six wings that hold the hub's teeth, and a steel tip
  for (const [x, y2] of [[lx, hy], [rx, hy]]) {
    rod(player, x, y2, 27, FLOOR - 26, FLOOR + 5, black); rod(player, x, y2, 23.5, FLOOR, FLOOR + 8, rubber); rod(player, x, y2, 16.5, FLOOR, -22, black, 15.5); rod(player, x, y2, 11, FLOOR, -15, rubber, 9.5);
    const c = P(x, y2), wheel = new T.Group(); wheel.position.set(c.x, c.y, 0); player.add(wheel); moving.wheels.push(wheel);
    for (let i = 0; i < 6; i++) { const a = (i + .5) * Math.PI / 3; add(wheel, new T.BoxGeometry(6, 4.4, 30), black, 17.5 * Math.cos(a), 17.5 * Math.sin(a), -37).rotation.z = a; }
    rod(player, x, y2, 5.6, -20, -12, steel, 5); rod(player, x, y2, 2.1, -16, -11.6, black);
  }

  // the works in the lower opening, traced from the photo (coordinates of a 3x enlargement)
  const q = (X, Y, r = 0) => [X / 3 + 170, Y / 3 + 130, r / 3], poly = (a) => a.map((v) => q(...v)), box = (x0, y0, x1, y1, r = 3) => poly([[x0, y0, r], [x1, y0, r], [x1, y1, r], [x0, y1, r]]);
  const hole = (a) => rounded(a, new T.Path()), bit = (a, m, z0, z1, holes = []) => solid(player, rounded(a), holes, m, z0, z1, .6), pin = (X, Y, r, z0, z1, m, r2) => { const [x, y2] = q(X, Y); return rod(player, x, y2, r / 3, z0, z1, m, (r2 ?? r) / 3); };
  bit(poly([[575, 640], [668, 640], [674, 706, 6], [765, 712, 4], [765, 830], [948, 830, 5], [948, 935], [612, 935], [626, 782, 4], [575, 776, 4]]), plate, -84, -78, [hole(box(606, 668, 636, 714)), hole(box(660, 838, 740, 928, 6)), hole(box(748, 776, 762, 822))]);
  bit(box(765, 832, 945, 935, 6), plate, -78, -70); pin(705, 777, 17, -80, -75, steel, 14);
  bit(poly([[768, 700, 10], [806, 690, 12], [842, 752, 14], [842, 800, 10], [818, 828, 6], [772, 790, 6]]), steel, -80, -64, [hole(poly([[800, 730, 6], [816, 734, 6], [824, 770, 4], [806, 784, 4]]))]); pin(797, 695, 17, -84, -62, steel);
  bit(box(858, 794, 890, 836, 4), plate, -80, -62);
  bit(box(898, 676, 942, 712), sideMat, -96, -88); bit(box(1060, 684, 1098, 722), sideMat, -96, -88); bit(box(668, 672, 760, 704, 14), black, -82, -72);
  bit(poly([[1150, 640], [1300, 640], [1366, 884, 10], [1346, 935], [1228, 935], [1232, 842, 8], [1192, 770, 8]]), plate, -84, -76, [hole(poly([[1200, 722, 6], [1222, 716, 4], [1240, 742, 4], [1258, 740, 4], [1268, 712, 6], [1290, 736, 8], [1286, 768, 6], [1244, 780, 8]])), hole(poly([[1300, 836, 10], [1324, 826, 10], [1346, 872, 10], [1330, 896, 10]]))]);
  pin(1326, 860, 11, -96, -80, steel); pin(1214, 902, 15, -84, -70, plate); bit(box(1262, 912, 1330, 935, 4), black, -78, -74);
  pin(1130, 868, 47, -100, -80, black); pin(1130, 868, 36, -90, -74, rubber); pin(1130, 868, 20, -80, -70, steel, 17); pin(1130, 868, 8, -75, -68, dark);
  const wire = (pts, r = 1.25) => add(player, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(([X, Y, z]) => { const [x, y2] = q(X, Y), c = P(x, y2); return new T.Vector3(c.x, c.y, z); }), false, 'catmullrom', .15), 160, r, 10), steel);
  wire([[886, 802, -66], [1030, 758, -65], [1108, 764, -64]]); wire([[1108, 764, -64], [1134, 796, -64], [1158, 832, -66]]);
  for (const z of [-70, -67, -64]) { const [x, y2] = q(1123, 738), c = P(x, y2); add(player, new T.TorusGeometry(8.4, 1.35, 12, 48), steel, c.x, c.y, z); }
  pin(1123, 738, 14, -90, -62, black);
  // the darker left half: gears, a circuit board, small parts
  bit(box(262, 640, 574, 935), std(0x050604, .7, ink), -108, -100);
  pin(592, 822, 38, -100, -80, rubber); for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; pin(592 + 38 * Math.cos(a), 822 + 38 * Math.sin(a), 5, -98, -80, rubber); }
  bit(box(418, 806, 452, 838), plate, -98, -86); pin(440, 794, 9, -98, -90, steel); pin(522, 742, 24, -100, -92, rubber); pin(522, 742, 9, -98, -90, dark); pin(348, 733, 13, -100, -95, std(0x33342f, .6)); pin(330, 872, 9, -100, -95, std(0x6b6a55, .6));
  bit(box(372, 700, 480, 760, 8), rubber, -100, -96); bit(box(470, 850, 560, 912, 10), rubber, -100, -94); bit(box(955, 720, 1040, 744, 6), rubber, -100, -92); pin(985, 838, 32, -100, -90, rubber); pin(985, 838, 10, -96, -88, dark);
}


const halton = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
/** The picture: N passes averaged, for soft light and smooth edges; clear around the player. */
window.shot = async (N) => {
  CH = 976 / 1590 * CW; const u = CW / 998; hubs = [289, 702].map((x) => [(WIN[0] + WIN[2] - CW) / 2 + x * u, (WIN[1] + WIN[3] - CH) / 2 + 277 * u]); buildPlayer();
  const gl = R.getContext(), buf = new Uint8Array(S * S * 4), sum = new Float32Array(S * S * 4), D = 430 / Math.tan(6 * Math.PI / 180); cam.position.set(0, 0, D);
  for (let n = 1; n <= N; n++) {
    const a = halton(n, 2), b = halton(n, 3), c = halton(n, 5), d = halton(n, 7), ph = c * 2 * Math.PI, r = Math.sqrt(d) * .96;
    key.position.set(-1300 + a * 1300, 500 + b * 1300, 1100 + c * 500); dome.position.set(r * Math.cos(ph) * 1500, r * Math.sin(ph) * 1500, Math.sqrt(1 - r * r) * 1500);
    cam.setViewOffset(S, S, a - .5, b - .5, S, S); R.render(scene, cam); gl.readPixels(0, 0, S, S, gl.RGBA, gl.UNSIGNED_BYTE, buf); for (let q = 0; q < buf.length; q++) sum[q] += buf[q];
  }
  const o = new OffscreenCanvas(S, S), x = o.getContext('2d'), id = x.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let X = 0; X < S; X++) { const s = ((S - 1 - y) * S + X) * 4, e = (y * S + X) * 4, al = sum[s + 3] / 255; for (let k = 0; k < 3; k++) id.data[e + k] = al ? sum[s + k] / al : 0; id.data[e + 3] = al / N * 255; }
  x.putImageData(id, 0, 0); const f = new FileReader(); f.readAsDataURL(await o.convertToBlob({ type: 'image/png' })); await new Promise((r) => { f.onload = r; }); return f.result.split(',')[1];
};
window.ready = true;
