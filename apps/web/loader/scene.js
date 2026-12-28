// The loading picture: the site's photo cassette in 3D. Tape spills out as a heart, a pencil winds it back in. 3 s loop.
import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import photoUrl from 'PHOTO'; import fontUrl from 'FONT';
const S = 480, W = 998, U = 10 / W; // px of the photo -> cm
const clamp = (x) => Math.min(1, Math.max(0, x)), seg = (t, a, b) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const R = new T.WebGLRenderer({ alpha: true, antialias: false, preserveDrawingBuffer: true });
R.setSize(S, S, false); R.setClearColor(0, 0); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = .8;
const scene = new T.Scene(); scene.environment = new T.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.02).texture; scene.environmentIntensity = 0.4;
const cam = new T.PerspectiveCamera(21, 1, 1, 100);
const light = (i) => { const l = new T.DirectionalLight(0xffffff, i); l.castShadow = true; l.shadow.mapSize.set(1024, 1024); Object.assign(l.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 60 }); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.03; scene.add(l, l.target); return l; };
const key = light(2.7), dome = light(1.4); key.color.set(0xfff2e0); dome.color.set(0xeaf2ff);
const add = (p, g, m) => { const x = new T.Mesh(g, m); x.castShadow = x.receiveShadow = true; p.add(x); return x; };
const std = (color, roughness, o = {}) => new T.MeshPhysicalMaterial({ color, roughness, ...o });
const cass = new T.Group(); scene.add(cass);
let H, hub, loop, pencil, tapeMat;
const px = (x, y) => [(x - W / 2) * U, (H / 2 - y) * U];

async function build() {
  const img = new Image(); img.src = photoUrl; await img.decode(); const k = img.width / W; H = img.height / k;
  document.fonts.add(await new FontFace('Indie', `url(${fontUrl})`).load());
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d');
  g.fillStyle = '#7d0d14'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0); g.scale(k, k);
  g.fillStyle = '#1f3f9c'; g.font = '84px Indie'; g.textBaseline = 'alphabetic'; g.fillText('For you', 330, 146); g.strokeStyle = '#1f3f9c'; g.lineWidth = 1.6; g.strokeText('For you', 330, 146);
  g.strokeStyle = '#d3222a'; g.lineWidth = 7; g.lineJoin = 'round'; g.beginPath(); g.moveTo(640, 142); g.bezierCurveTo(575, 100, 612, 74, 640, 104); g.bezierCurveTo(668, 74, 706, 100, 640, 142); g.stroke();
  const map = new T.CanvasTexture(c); map.colorSpace = T.SRGBColorSpace; map.anisotropy = 16; map.repeat.set(1 / 10, 1 / (H * U)); map.offset.set(.5, .5);
  const front = std(0xffffff, .3, { map, clearcoat: .35, clearcoatRoughness: .1, specularIntensity: .4 }), side = std(0xa3121b, .22, { clearcoat: 1, clearcoatRoughness: .08, emissive: 0x3a0306 });
  const poly = (pts, r) => { const s = new T.Shape(), n = pts.length; pts.forEach((p, i) => { const a = new T.Vector2(...pts[(i + n - 1) % n]), b = new T.Vector2(...p), d = new T.Vector2(...pts[(i + 1) % n]); const u = b.clone().add(a.sub(b).setLength(r)), v = b.clone().add(d.sub(b).setLength(r)); i ? s.lineTo(u.x, u.y) : s.moveTo(u.x, u.y); s.quadraticCurveTo(b.x, b.y, v.x, v.y); }); s.closePath(); return s; };
  const hubs = [px(289, 277), px(702, 277)], body = poly([px(14, 6), px(984, 6), px(984, 600), px(14, 600)], .32);
  for (const [x, y] of hubs) { const h = new T.Path(); h.absarc(x, y, 66 * U, 0, 7, true); body.holes.push(h); }
  const D = .8; add(cass, new T.ExtrudeGeometry(body, { depth: D, bevelSize: .05, bevelThickness: .05, bevelSegments: 4, curveSegments: 40 }).translate(0, 0, -D / 2), [front, side]);
  const trap = new T.ExtrudeGeometry(poly([px(194, 459), px(804, 459), px(834, 600), px(166, 600)], .1), { depth: D + .26, bevelSize: .04, bevelThickness: .05, bevelSegments: 4 }).translate(0, 0, -D / 2 - .13); add(cass, trap, [front, side]);
  // the openings along the bottom edge, with the tape running past behind them
  tapeMat = std(0xe2d8e2, .25, { metalness: .6, side: T.DoubleSide, clearcoat: .5, clearcoatRoughness: .2, envMapIntensity: 5 });
  const yb = px(0, 600)[1] - .042, dark = std(0x120506, .8);
  for (const [x, w] of [[0, 1.5], [-2.25, 1.15], [2.25, 1.15], [-1.25, .42], [1.25, .42], [-3.95, .8], [3.95, .8]]) {
    add(cass, new T.BoxGeometry(w + .12, .02, .7), side).position.set(x, yb - .012, 0);
    add(cass, new T.BoxGeometry(w, .02, .58), dark).position.set(x, yb - .018, 0);
    if (Math.abs(x) > 1.5) add(cass, new T.BoxGeometry(w, .02, .36), tapeMat).position.set(x, yb - .022, 0);
  }
  // the two hubs' toothed rings; the right one turns
  const cream = std(0xf0e6d6, .45), spools = hubs.map(([x, y]) => { const s = new T.Group(); s.position.set(x, y, 0); cass.add(s);
    const ring = new T.Shape(); ring.absarc(0, 0, .64, 0, 7); const hole = new T.Path(); hole.absarc(0, 0, .49, 0, 7, true); ring.holes.push(hole);
    add(s, new T.ExtrudeGeometry(ring, { depth: .8, bevelEnabled: false, curveSegments: 40 }).translate(0, 0, -.4), cream);
    for (let i = 0; i < 6; i++) { const b = new T.BoxGeometry(.13, .16, .62).translate(0, .44, 0).rotateZ(i * Math.PI / 3); add(s, b, cream); } return s; });
  hub = spools[1];
  loop = add(cass, new T.BufferGeometry(), tapeMat);
  pencil = makePencil(); scene.add(pencil);
}

function makePencil() { // tip at the origin, eraser up +y
  const p = new T.Group(), n = 96, a = .36, slope = a / 1.5, L = 8, hex = (th) => Math.min(a / Math.cos(((th % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3) - Math.PI / 6), a * 1.12);
  const tube = (rows, m) => { const v = [], f = []; rows.forEach((row, j) => { for (let i = 0; i <= n; i++) { const th = i / n * 2 * Math.PI, [r, y] = row(th); v.push(r * Math.cos(th), y, r * Math.sin(th)); if (j && i) { const q = j * (n + 1) + i; f.push(q, q - 1, q - n - 2, q, q - n - 2, q - n - 1); } } }); const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(f); g.computeVertexNormals(); m.side = T.DoubleSide; return add(p, g, m); };
  tube([() => [.004, 0], () => [.085, .085 / slope]], std(0x2b2b2e, .35, { metalness: .4 }));
  tube([() => [.085, .085 / slope], (t) => [hex(t), hex(t) / slope]], std(0xe2b984, .75));
  tube([(t) => [hex(t), hex(t) / slope], (t) => [hex(t), L]], std(0xffb20a, .32, { clearcoat: 1, clearcoatRoughness: .1, emissive: 0x5a3400 }));
  const lathe = (pts, m) => add(p, new T.LatheGeometry(pts.map((q) => new T.Vector2(...q)), 64), m);
  const rib = []; for (let i = 0; i <= 40; i++) { const u = i / 40; rib.push([.4 + .022 * Math.sin(u * Math.PI * 10), L - .1 + u * 1]); }
  lathe([[0, L - .1], ...rib, [0, L + .9]], std(0xd9d9d6, .22, { metalness: 1, envMapIntensity: 1.6 }));
  lathe([[.375, L + .85], [.375, L + 1.5], [.35, L + 1.62], [.27, L + 1.69], [0, L + 1.7]], std(0xe8667a, .8));
  return p;
}

// The spilled tape: from the slot in the middle, round and back. s: how much is out; h: how much of a heart it is.
function setLoop(s, h, sway) {
  loop.visible = s > .015; if (!loop.visible) return;
  const N = 160, v = [], f = [], y0 = px(0, 600)[1] + .12, pts = [];
  for (let i = 0; i <= N; i++) {
    const t = Math.PI - i / N * 2 * Math.PI, hx = 16 * Math.sin(t) ** 3 / 16, hy = (17 + 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 25; // 0 at the point .. ~1
    const cx = Math.sin(t) * .72 * (1 - .25 * Math.cos(t + Math.PI)), cy = (1 + Math.cos(t)) / 2;
    const u = i / N, end = Math.min(u, 1 - u), pin = Math.exp(-(end * 14)), sgn = u < .5 ? -1 : 1;
    const x = -(hx * h + cx * (1 - h)) * 2.6 * s + sgn * -.0 , y = (hy * h + cy * (1 - h)) * 3.9 * s;
    const X = x * (1 - pin * .2) + pin * (u < .5 ? -.5 : .5) * Math.min(1, s * 4) ;
    pts.push([X + sway * y * .16, y0 - y - .0, -.045 * y * y]);
  }
  for (let k = 0; k < 7; k++) for (let i = N / 2 - 12; i <= N / 2 + 12; i++) for (const q of [0, 1, 2]) pts[i][q] = (pts[i - 1][q] + pts[i][q] * 2 + pts[i + 1][q]) / 4;
  const w = .25; for (let i = 0; i <= N; i++) { const [x, y, z] = pts[i], tw = .05 * Math.sin(i / N * 9 + sway * 3) * s; v.push(x + tw, y, z - w, x - tw, y, z + w); if (i) { const q = i * 2; f.push(q - 2, q - 1, q, q - 1, q + 1, q); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(f); g.computeVertexNormals(); loop.geometry.dispose(); loop.geometry = g;
}

const qY = new T.Vector3(0, 1, 0), v3 = (...a) => new T.Vector3(...a);
function pose(t) { // t 0..1, the reference clip's timing
  const back = seg(t, .02, .13) - seg(t, .85, .97), bob = Math.sin(t * Math.PI * 2) * .06;
  cass.rotation.set(-(.62 + .34 * back), 0, 0); cass.rotateZ(.15 + .02 * back); cass.position.set(0, -.85 + bob, 0); cass.updateMatrixWorld(true);
  const out = seg(t, .03, .16), wound = seg(t, .31, .62), s = out * (1 - wound);
  setLoop(s * (1 + .05 * Math.sin(clamp((t - .16) / .12) * Math.PI * 2) * (1 - clamp((t - .16) / .12))), seg(s, .3, .85), .5 * (seg(t, .08, .13) - seg(t, .13, .22)) + .15 * out);
  const turn = seg(t, .3, .66) * Math.PI * 2 * 2.5; hub.rotation.z = turn; // counter-clockwise: that's how the right reel winds tape in
  // the pencil: in from the top left, down through the right hub, turn, and out the same way
  const inn = seg(t, .17, .27), drop = seg(t, .25, .32), lift = seg(t, .66, .74), away = seg(t, .72, .84);
  const m = cass.matrixWorld, axis = v3(0, 0, 1).transformDirection(m), at = hub.position.clone().applyMatrix4(m);
  const free = inn * (1 - away), depth = -1.0 + 5.7 * drop * (1 - lift); // how far the point is through the hub
  const start = v3(-.6, 4.2, 1), tip = at.clone().addScaledVector(axis, -depth); tip.lerp(start, 1 - free);
  const lean = 1 - free, dir = axis.clone().lerp(v3(-1, .3, .15).normalize(), clamp(lean * 1.7 + .55 * (1 - drop * (1 - lift)) * 1)).normalize();
  pencil.visible = free > .001; pencil.scale.setScalar(Math.max(.001, Math.min(1, free * 1.15)) ** .8); pencil.position.copy(tip); pencil.quaternion.setFromUnitVectors(qY, dir).multiply(new T.Quaternion().setFromAxisAngle(qY, turn + .3));
}
const halton = (i, b) => { let f = 1, r = 0; while (i) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
window.frame = (i, F, N) => { // N passes: soft light, soft shadows, smooth edges and motion blur in one average
  const gl = R.getContext(), buf = new Uint8Array(S * S * 4), sum = new Float32Array(S * S * 4);
  for (let n = 1; n <= N; n++) {
    const a = halton(n, 2), b = halton(n, 3), c = halton(n, 5), d = halton(n, 7);
    pose((((i + (n / N - .5) * .5) / F) + 1) % 1);
    key.position.set(-7 + a * 5, 13 + b * 4, 17 + b * 4); const ph = c * 2 * Math.PI, r = Math.sqrt(d); dome.position.set(r * Math.cos(ph) * 20, Math.sqrt(1 - d) * 14 + 3, r * Math.sin(ph) * 12 + 9);
    cam.position.set(0, 0, 40); cam.lookAt(0, 0, 0); cam.setViewOffset(S, S, a - .5, b - .5, S, S); R.render(scene, cam);
    gl.readPixels(0, 0, S, S, gl.RGBA, gl.UNSIGNED_BYTE, buf); for (let q = 0; q < buf.length; q++) sum[q] += buf[q];
  }
  const o = new OffscreenCanvas(S, S), x = o.getContext('2d'), id = x.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let X = 0; X < S; X++) { const s = ((S - 1 - y) * S + X) * 4, e = (y * S + X) * 4, A = sum[s + 3]; if (!A) continue; for (let k = 0; k < 3; k++) id.data[e + k] = Math.min(255, sum[s + k] / A * 255); id.data[e + 3] = A / N; }
  x.putImageData(id, 0, 0); return o.convertToBlob({ type: 'image/png' }).then((b) => new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result.split(',')[1]); f.readAsDataURL(b); }));
};
window.ready = build().then(() => 'ok');
