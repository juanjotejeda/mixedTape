// The shot from click to playing, in one move: the tape you clicked leaves its box, turns to show its cover, opens a crack, and
// its cassette slides out of the side (the inside is never seen) and drops into the player. Drawn on a clear canvas over the page. It starts exactly where the tape was and ends
// exactly where the page's own case and cassette are, which then take over (so the text stays sharp and the steps after it work as before).
import { AdditiveBlending, BackSide, BoxGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide, EdgesGeometry, ExtrudeGeometry, Group, HemisphereLight, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, Scene, Shape, SRGBColorSpace, Vector3, WebGLRenderer, type Material } from 'three';
import { plastic } from '@mixedtape/shared';
import { TAPE } from './tapeLayers';

/** Where a tape is before it leaves: its place as the camera sees it, that camera, the picture of its spine, and its cover if that's in already. */
export type From = { at: Matrix4; lens: Matrix4; spine?: HTMLCanvasElement; art?: HTMLImageElement };
type Parts = { box: HTMLElement; img: HTMLImageElement; cass: HTMLElement; card: string; hue: number };

/** Seconds: when the cassette is in the player (the insert sound and the music wait for this, Pile.tsx), and the end. */
export const LANDED = 2.15;
const END = 2.3;
const W = 7, H = 10.9, D = 1.62, CW = 10.04, CH = (CW * 976) / 1590; // a case standing up, and a cassette, in cm
const THIN = 0.12; // it ends nearly flat, like the page's case
const FOV = 30, PX = 4; // the front is drawn at 4 px per unit of the page's 166 × 262 case

const clamp = (x: number) => Math.min(1, Math.max(0, x));
/** 0 → 1 between a and b, gently at both ends. */
export const ease = (t: number, a: number, b: number) => { const x = clamp((t - a) / (b - a)); return x * x * x * (x * (x * 6 - 15) + 10); };

/** CSS hue-rotate, on pixels (Safari's canvas has no filter). */
export function hueTurn(px: Uint8ClampedArray, deg: number) {
  const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180);
  const m = [0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928, 0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283, 0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072];
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i], g = px[i + 1], b = px[i + 2];
    px[i] = m[0] * r + m[1] * g + m[2] * b; px[i + 1] = m[3] * r + m[4] * g + m[5] * b; px[i + 2] = m[6] * r + m[7] * g + m[8] * b;
  }
  return px;
}

/** Throws when the browser has no WebGL, or draws it without a graphics card; the page then moves its flat pictures, as before. */
export async function makeFlight() {
  const load = async (src: string) => { const i = new Image(); i.src = src; await i.decode(); return i; }, [inside, shine, plate, printed] = await Promise.all([TAPE.in, TAPE.glass, TAPE.shell, TAPE.label].map(load)), layers = { in: inside, glass: shine, shell: plate, label: printed };
  const ren = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true });
  ren.setPixelRatio(Math.min(2, devicePixelRatio)); ren.setClearColor(0, 0);
  const el = ren.domElement; el.className = 'flight'; el.setAttribute('aria-hidden', 'true'); el.style.visibility = 'hidden'; document.body.append(el);
  const scene = new Scene(), cam = new PerspectiveCamera(FOV, 1, 1, 1000); cam.matrixAutoUpdate = false;

  // Two windows and a dim room, for the light that slides over the plastic; and plain light for the sides.
  const room = new Scene(), wall = (c: string, k: number, w: number, h: number, d: number, x: number, y: number, z: number) => { const m = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k), side: k === 1 ? BackSide : DoubleSide })); m.position.set(x, y, z); room.add(m); };
  wall('#3a322c', 1, 60, 40, 60, 0, 0, 0); wall('#fff4e4', 6, 16, 9, 1, -15, 12, 22); wall('#ffeeda', 4, 3, 24, 1, 17, 4, 20);
  const pm = new PMREMGenerator(ren); scene.environment = pm.fromScene(room, 0.02).texture; scene.environmentIntensity = 0.5; pm.dispose();
  room.children.forEach((m) => { (m as Mesh).geometry.dispose(); ((m as Mesh).material as Material).dispose(); });
  const sun = new DirectionalLight('#fff', 2.2); sun.position.set(6, 10, 14); scene.add(sun, new HemisphereLight('#fff', '#8a8078', 1.3));

  const sheet = (w: number, h: number, read = false) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = 8; return { c, g: c.getContext('2d', { willReadFrequently: read })!, map }; };
  const flat = (o: ConstructorParameters<typeof MeshBasicMaterial>[0]) => new MeshBasicMaterial({ toneMapped: false, ...o });
  /** Only reflections: laid over a flat picture so light slides over it as it turns. */
  const glass = () => new MeshStandardMaterial({ color: '#000', roughness: 0.16, metalness: 0, transparent: true, blending: AdditiveBlending, depthWrite: false });
  const add = (p: Group, g: ConstructorParameters<typeof Mesh>[0], m: Material | Material[], x = 0, y = 0, z = 0) => { const q = new Mesh(g, m); q.position.set(x, y, z); p.add(q); return q; };

  // ---- The case, as real ones are: clear plastic, the printed card tucked in the lid (front and spine), the lid hinged at the spine. ----
  const kase = new Group(), tray = new Group(), lid = new Group(); scene.add(kase); kase.add(tray, lid);
  const front = sheet(166 * PX, 262 * PX), spine = sheet(1024, 128), T = 0.1, back = -D / 2;
  const clear = new MeshStandardMaterial({ color: '#e9edf2', roughness: 0.12, transparent: true, opacity: 0.26, depthWrite: false, side: DoubleSide }), edge = new LineBasicMaterial({ color: '#fff', transparent: true, opacity: 0.6 });
  /** A sheet of clear plastic, with the light along its edges. */
  const pane = (p: Group, w: number, h: number, d: number, x: number, y: number, z: number) => { const g = new BoxGeometry(w, h, d); add(p, g, clear, x, y, z).add(new LineSegments(new EdgesGeometry(g), edge)); };
  pane(tray, W - 0.1, H - 0.1, T, 0, 0, back + T / 2);
  for (const e of [-1, 1]) pane(tray, W - 0.1, T, D - 0.2, 0, e * (H / 2 - 0.05 - T / 2), 0);
  pane(tray, T, H - 0.1, D - 0.2, W / 2 - 0.05 - T / 2, 0, 0);
  lid.position.set(-W / 2, 0, back); // the hinge
  const faceMat = flat({ map: front.map }), spineMat = flat({ map: spine.map }), paper = new MeshStandardMaterial({ color: '#efe9dc', roughness: 0.8 });
  const rim = new MeshStandardMaterial({ color: '#d5d8db', roughness: 0.35 });
  add(lid, new BoxGeometry(W, H, 0.1), [rim, rim, rim, rim, faceMat, paper], W / 2, 0, D - 0.05);
  const spineFace = add(lid, new PlaneGeometry(H - 0.3, D - 0.2), spineMat, -0.006, 0, D / 2); spineFace.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(0, 1, 0), new Vector3(0, 0, -1), new Vector3(-1, 0, 0)));
  add(lid, new BoxGeometry(0.1, H, D - 0.1), rim, 0.05, 0, D / 2 - 0.05);
  for (const e of [-1, 1]) pane(lid, W * 0.3, 0.06, D - 0.1, W * 0.15, e * (H / 2 - 0.03), D / 2); // the pocket's two ends, at the hinge
  const lidGlass = glass(); add(lid, new PlaneGeometry(W, H), lidGlass, W / 2, 0, D + 0.015);

  // ---- The cassette: the page's cassette on a real body, in the tape's colour. ----
  const tape = new Group(); scene.add(tape);
  const skin = sheet(1060, Math.round((1060 * 976) / 1590), true), shell = new MeshStandardMaterial({ color: '#a3121b', roughness: 0.25 }), skinMat = flat({ map: skin.map, transparent: true });
  const body = (pts: [number, number][], d: number, z: number) => { const s = new Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo((x - 0.5) * CW, (0.5 - y) * CH) : s.moveTo((x - 0.5) * CW, (0.5 - y) * CH))); s.closePath(); return add(tape, new ExtrudeGeometry(s, { depth: d - 0.12, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 3 }).translate(0, 0, -d / 2), shell, 0, 0, z); };
  body([[0.04, 0.025], [0.96, 0.025], [0.978, 0.05], [0.978, 0.95], [0.96, 0.975], [0.04, 0.975], [0.022, 0.95], [0.022, 0.05]], 0.8, -0.44);
  body([[0.2, 0.76], [0.8, 0.76], [0.83, 0.975], [0.17, 0.975]], 1.04, -0.5);
  add(tape, new PlaneGeometry(CW, CH), skinMat); const back2 = add(tape, new PlaneGeometry(CW, CH), skinMat, 0, 0, -0.93); back2.rotation.y = Math.PI;
  const tapeGlass = glass(); add(tape, new PlaneGeometry(CW * 0.965, CH * 0.95), tapeGlass, 0, 0, 0.015);

  // ---- Soft shadows on what lies behind. ----
  const soft = sheet(256, 256); { const g = soft.g; g.filter = 'none'; for (let i = 0; i < 28; i++) { g.fillStyle = 'rgba(0,0,0,.045)'; const q = 6 + i * 1.7; g.beginPath(); g.roundRect(q, q, 256 - 2 * q, 256 - 2 * q, 50 - i); g.fill(); } }
  const shade = () => { const m = new Mesh(new PlaneGeometry(1, 1), flat({ map: soft.map, transparent: true, depthWrite: false })); m.renderOrder = -1; scene.add(m); return m; };
  const caseShade = shade(), tapeShade = shade();

  // ---- Pictures ----
  const slant = (g: CanvasRenderingContext2D, w: number, h: number, deg: number, stops: [number, string][]) => { // a CSS linear-gradient
    const a = (deg * Math.PI) / 180, l = Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a)), x = (Math.sin(a) * l) / 2, y = (-Math.cos(a) * l) / 2;
    const q = g.createLinearGradient(w / 2 - x, h / 2 - y, w / 2 + x, h / 2 + y); for (const [p, c] of stops) q.addColorStop(p, c); return q;
  };
  /** The front of the page's case (pile.css .plastic .box), read off the page itself so every line of text is in its place. */
  const drawFront = ({ box, img: own, card }: Parts, ready?: HTMLImageElement) => {
    const img = own.complete && own.naturalWidth ? own : ready ?? own;
    const g = front.g, r = box.getBoundingClientRect(), u = r.width / 166;
    g.setTransform(PX, 0, 0, PX, 0, 0); g.fillStyle = slant(g, 166, 262, 180, [[0, '#f5f6f7'], [1, '#e2e4e6']]); g.fillRect(0, 0, 166, 262);
    for (const [q, w, c] of [[0.5, 1, '#a7abb0'], [1.5, 1, '#fcfcfd'], [2.75, 1.5, '#d3d6d9']] as const) { g.strokeStyle = c; g.lineWidth = w; g.strokeRect(q, q, 166 - 2 * q, 262 - 2 * q); }
    g.fillStyle = 'rgba(255,255,255,.95)'; g.fillRect(0, 0, 166, 1); g.fillRect(165, 0, 1, 262); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, 261, 166, 1); g.fillRect(0, 0, 1, 262);
    g.fillStyle = card; g.fillRect(4, 9, 158, 245);
    if (img.complete && img.naturalWidth && img.crossOrigin !== null) { const n = Math.max(158 / img.naturalWidth, 161.1 / img.naturalHeight), sw = 158 / n, sh = 161.1 / n; g.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 4, 9, 158, 161.1); }
    g.textBaseline = 'alphabetic';
    for (const p of box.querySelectorAll<HTMLElement>('.lab .t,.lab .a')) {
      const cs = getComputedStyle(p), end = p.getBoundingClientRect().bottom, lines: { s: string; x: number; y: number }[] = [], range = document.createRange();
      g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; g.fillStyle = cs.color;
      for (let n = p.firstChild; n; n = n.nextSibling) for (let i = 0; n.nodeType === 3 && i < n.textContent!.length; i++) {
        range.setStart(n, i); range.setEnd(n, i + 1); const q = range.getClientRects()[0]; if (!q || q.top + q.height / 2 > end) continue;
        const last = lines.at(-1); if (last && Math.abs(last.y - q.top) < q.height / 2) last.s += n.textContent![i]; else lines.push({ s: n.textContent![i], x: q.left, y: q.top });
      }
      const up = g.measureText('x').fontBoundingBoxAscent;
      for (const l of lines) g.fillText(l.s, (l.x - r.left) / u, (l.y - r.top) / u + up, 150);
    }
    for (const y of [2, 253.5]) { // the hinge strips
      const q = g.createLinearGradient(0, y, 0, y + 7); q.addColorStop(0, '#d2d5d8'); q.addColorStop(0.45, '#9da1a6'); q.addColorStop(1, '#c6c9cd'); g.fillStyle = q; g.fillRect(3, y, 160, 7);
      g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(41.4, y, 34.4, 7); g.fillStyle = '#fff'; g.fillRect(76.6, y, 1.3, 7); g.fillRect(101.4, y, 1.3, 7);
      g.fillStyle = '#8c9095'; g.beginPath(); g.arc(13, y + 3.5, 2.3, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(13, y + 3.5, 1.3, 0, 7); g.fill();
    }
    let q = g.createLinearGradient(0, 9, 0, 14); q.addColorStop(0, 'rgba(0,0,0,.28)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(4, 9, 158, 5);
    q = g.createLinearGradient(4, 0, 9, 0); q.addColorStop(0, 'rgba(0,0,0,.22)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(4, 9, 5, 245);
    const w = (a: number) => `rgba(255,255,255,${a})`;
    g.fillStyle = slant(g, 166, 262, 115, [[0.14, w(0)], [0.21, w(0.34)], [0.3, w(0.1)], [0.42, w(0)], [0.7, w(0)], [0.78, w(0.16)], [0.86, w(0)]]); g.fillRect(0, 0, 166, 262);
    g.fillStyle = slant(g, 166, 262, 115, [[0, w(0.14)], [0.5, w(0)]]); g.fillRect(0, 0, 166, 262);
    front.map.needsUpdate = true;
  };
  const drawSpine = (c: HTMLCanvasElement | undefined, card: string) => { spine.g.fillStyle = card; spine.g.fillRect(0, 0, 1024, 128); if (c) spine.g.drawImage(c, 0, 0, 1024, 128); spine.map.needsUpdate = true; };
  // The page's layers (Case.tsx), in the same order, over the dark of the player's window. The coloured ones are kept before their colour.
  let hueNow = NaN; const tinted: ImageData[] = [];
  const drawTape = (hue: number) => {
    if (hue === hueNow) return; hueNow = hue;
    const { c, g } = skin, k = c.width / 1590, look = plastic(), tmp = document.createElement('canvas'); tmp.width = c.width; tmp.height = c.height;
    const q = tmp.getContext('2d', { willReadFrequently: true })!, put = (x: CanvasRenderingContext2D, i: HTMLImageElement, a = 1) => { x.globalAlpha = a; x.drawImage(i, 0, 0, c.width, c.height); x.globalAlpha = 1; };
    if (!tinted.length) {
      put(q, layers.shell, look.shell); tinted.push(q.getImageData(0, 0, c.width, c.height));
      q.clearRect(0, 0, c.width, c.height); put(q, layers.label); tinted.push(q.getImageData(0, 0, c.width, c.height));
    }
    const [body, sticker] = tinted.map((d) => { const n = new ImageData(new Uint8ClampedArray(d.data), c.width, c.height); hueTurn(n.data, hue); return n; });
    const lay = (d: ImageData) => { q.putImageData(d, 0, 0); g.drawImage(tmp, 0, 0); };
    g.clearRect(0, 0, c.width, c.height); g.fillStyle = '#0b0b0c'; g.beginPath(); g.roundRect(c.width * 0.015, c.height * 0.012, c.width * 0.97, c.height * 0.972, c.width * 0.025); g.fill();
    put(g, layers.in);
    for (const x of [459, 1112]) { // the page's flat hubs (pile.css .hub)
      g.setTransform(k * 0.928, 0, 0, k * 0.928, x * k, 439 * k); g.fillStyle = '#ebe4d8'; g.beginPath(); g.arc(0, 0, 125, 0, 7); g.fill(); g.fillStyle = '#171311'; g.beginPath(); g.arc(0, 0, 88, 0, 7); g.fill();
      g.fillStyle = '#ebe4d8'; for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.fillRect(-12.5, -90, 25, 20); }
    }
    g.setTransform(1, 0, 0, 1, 0, 0); lay(body); put(g, layers.glass, look.glass); lay(sticker); skin.map.needsUpdate = true;
    const s = hueTurn(new Uint8ClampedArray([163, 18, 27, 255]), hue); shell.color.set(`rgb(${s[0]},${s[1]},${s[2]})`);
  };

  // ---- The camera sits at 0, looking down −z, with the lens of whatever the tape left. ----
  const inv = new Matrix4(), tan = Math.tan((FOV * Math.PI) / 360);
  let w = 1, h = 1;
  const size = () => { w = innerWidth; h = innerHeight; ren.setSize(w, h); }; size();
  /** The point under pixel (x, y) at distance d. */
  const under = (x: number, y: number, d: number) => { const v = new Vector3((x / w) * 2 - 1, 1 - (y / h) * 2, 0.5).applyMatrix4(inv); return v.multiplyScalar(-d / v.z); };
  const pose = (r: { left: number; top: number; width: number; height: number }, cm: number, turn = 0, deep = 0) => { // facing us, exactly over a rectangle of the page
    const px = r.width / cm, d = h / 2 / tan / px;
    const p = under(r.left + r.width / 2, r.top + r.height / 2, d); p.z -= deep; // the front is what lies over the rectangle
    return { p, q: new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), turn), d };
  };
  const nQ = new Quaternion(), X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), n = new Vector3(), m4 = new Matrix4();
  /** How light a flat picture is: as on the page when it faces us, darker or lighter as it turns. */
  const lit = (o: Mesh) => { n.copy(Z).applyQuaternion(o.getWorldQuaternion(nQ)); return Math.min(1.03, 1 + (n.z - 1) * 0.5 + n.x * 0.16 + n.y * 0.14); };
  const mix3 = (a: Vector3, b: Vector3, c: Vector3, t: number, out: Vector3) => out.set(0, 0, 0).addScaledVector(a, (1 - t) ** 2).addScaledVector(b, 2 * t * (1 - t)).addScaledVector(c, t * t);

  let raf = 0, slow = false, finish: (() => void) | null = null;
  const faceMesh = lid.children[0] as Mesh, tapeFace = tape.children[2] as Mesh;

  /** Flies one tape. Returns a function that ends it early. `landed` is called when the page's own case and cassette should show. */
  const fly = (from: From, parts: Parts, landed: () => void) => {
    finish?.();
    if (innerWidth !== w || innerHeight !== h) size();
    cam.projectionMatrix.copy(from.lens); inv.copy(from.lens).invert(); cam.projectionMatrixInverse.copy(inv);
    drawFront(parts, from.art); drawSpine(from.spine, parts.card); drawTape(parts.hue);
    const late = () => { try { drawFront(parts); } catch { /* a cover we may not read: the card stays plain */ } }; if (!parts.img.complete) parts.img.addEventListener('load', late, { once: true });
    const p0 = new Vector3(), q0 = new Quaternion(), s0 = new Vector3(); from.at.decompose(p0, q0, s0);
    const end = pose(parts.box.getBoundingClientRect(), W, 0, (D / 2) * THIN), slot = pose(parts.cass.getBoundingClientRect(), CW);
    const lift = Y.clone(); if (from.spine) lift.copy(X).negate(); lift.applyQuaternion(q0); // out of the box: the way its spine points
    const mid = p0.clone().lerp(end.p, 0.25).addScaledVector(lift, from.spine ? 13 * s0.x : 0).add(new Vector3(0, 0.5, 6));
    const tilt = new Quaternion(), roll = new Quaternion(), a = new Vector3(), q = new Quaternion(), upright = new Quaternion().setFromAxisAngle(Z, -Math.PI / 2), tall = (parts.box.getBoundingClientRect().height / parts.box.getBoundingClientRect().width) * (W / H);
    let t0 = 0, last = 0, t = 0, shown = false, frames = 0, began = 0;
    const draw = () => {
      // The case: out, round, and into its place beside the player.
      const go = ease(t, 0, 0.85), turn = ease(t, 0.06, 0.82), open = ease(t, 0.62, 0.98) - ease(t, 1.3, 1.72), rest = ease(t, 1.55, 2.1);
      mix3(p0, mid, end.p, go, kase.position); kase.position.z += Math.sin(open * Math.PI / 2) * 1.2;
      const lean = (ease(t, 0.35, 0.9) - rest);
      tilt.setFromAxisAngle(Y, 0.4 * lean).multiply(roll.setFromAxisAngle(X, -0.04 * lean));
      kase.quaternion.slerpQuaternions(q0, end.q, turn).multiply(tilt); kase.scale.copy(s0).lerp(a.set(1, tall, 1), go); kase.scale.z *= 1 - (1 - THIN) * rest; lid.rotation.y = -0.4 * open; kase.updateMatrixWorld(true);
      // The cassette: out of the open side, between the lid and the tray, then over and down into the player's window.
      const out = ease(t, 0.78, 1.32), over = ease(t, 1.14, 2.02), press = ease(t, 1.72, LANDED), tip = 0.2 * (ease(t, 0.62, 0.98) - over);
      const far = W / 2 + 7.4 * out, up = T + 1.02; // from the hinge, tipped about it so it clears the tray's side
      a.set(-W / 2 + far * Math.cos(tip) - up * Math.sin(tip), 0, back + far * Math.sin(tip) + up * Math.cos(tip)).applyMatrix4(kase.matrixWorld);
      kase.getWorldQuaternion(q).multiply(roll.setFromAxisAngle(Y, -tip)).multiply(upright);
      tape.position.copy(a).lerp(slot.p, over); tape.position.z += 2.2 * Math.sin(Math.PI * over) + 2.4 * over * (1 - press);
      tape.quaternion.copy(q).slerp(slot.q, over).multiply(roll.setFromAxisAngle(X, -0.5 * Math.sin(Math.PI * over) * (1 - press))).multiply(tilt.setFromAxisAngle(Y, 0.35 * Math.sin(Math.PI * over)));
      const s = kase.scale.x * 0.96 + (1 - kase.scale.x * 0.96) * over; tape.scale.setScalar(s); tape.updateMatrixWorld(true);
      // Light and shadows.
      const warm = 0.72 + 0.28 * ease(t, 0, 0.5); // it leaves a warm, dim room
      const f = lit(faceMesh) * warm; faceMat.color.setRGB(f, f * (0.94 + 0.06 * warm), f * (0.85 + 0.15 * warm)); const sp = 0.8 * warm; spineMat.color.setRGB(sp, sp * 0.96, sp * 0.88);
      const tf = lit(tapeFace); skinMat.color.setRGB(tf, tf, tf);
      lidGlass.opacity = 0.4 * (1 - ease(t, 1.75, 2.1)); tapeGlass.opacity = 0.5 * (1 - ease(t, 1.7, LANDED));
      const cast = (m: Mesh, at: Vector3, floor: number, wide: number, high: number, k: number) => { const up = Math.max(0, at.z - floor); m.position.set(at.x - 0.25 - up * 0.22, at.y - 0.3 - up * 0.3, floor - 0.6); m.scale.set(wide * 1.22 + up * 0.5, high * 1.22 + up * 0.5, 1); (m.material as MeshBasicMaterial).opacity = k / (1 + up * 0.16); };
      cast(caseShade, kase.position, end.p.z - 1, W, H, 0.55 * ease(t, 0.45, 0.9)); cast(tapeShade, tape.position, slot.p.z, CW, CH, 0.75 * ease(t, 1.6, 1.9) * (1 - ease(t, 2.0, LANDED)));
      ren.render(scene, cam);
    };
    const stop = () => { if (finish !== stop) return; finish = null; cancelAnimationFrame(raf); parts.img.removeEventListener('load', late); removeEventListener('resize', cut); el.style.visibility = 'hidden'; el.style.opacity = ''; if (!shown) { shown = true; landed(); } };
    const cut = () => stop();
    const tick = (now: number) => {
      if (!t0) t0 = last = began = now;
      frames++;
      t0 += Math.max(0, now - last - 50); last = now; // a hiccup pauses the move instead of making it jump
      t = (now - t0) / 1000; draw();
      if (t >= LANDED && !shown) { shown = true; landed(); }
      if (t >= LANDED) el.style.opacity = String(1 - clamp((t - LANDED - 0.03) / (END - LANDED - 0.03)));
      if (t >= END) { slow = frames / (now - began) < 0.025; stop(); } else raf = requestAnimationFrame(tick);
    };
    finish = stop; addEventListener('resize', cut);
    t = 0; draw(); el.style.visibility = ''; raf = requestAnimationFrame(tick);
    return stop;
  };

  // Everything is drawn once now, out of sight, so nothing has to be prepared when a tape is clicked.
  m4.makePerspective(-1, 1, 1, -1, 1, 1000); cam.updateProjectionMatrix(); inv.copy(cam.projectionMatrixInverse); drawTape(0); kase.position.z = tape.position.z = -60; ren.render(scene, cam);

  return {
    fly,
    /** The last one drew under 25 pictures a second: this computer is better off with the flat version. */
    get slow() { return slow; },
    /** From a flat case on the page (the scattered and grid views). */
    fromPage: (r: { left: number; top: number; width: number; height: number }, turn: number): From => {
      const c = new PerspectiveCamera(FOV, innerWidth / innerHeight, 1, 1000); if (innerWidth !== w || innerHeight !== h) size(); inv.copy(c.projectionMatrixInverse);
      const o = pose(r, W, turn, D / 2); return { at: new Matrix4().compose(o.p, o.q, new Vector3(1, 1, 1)), lens: c.projectionMatrix.clone() };
    },
    dispose() { finish?.(); ren.dispose(); ren.forceContextLoss(); el.remove(); },
  };
}
export type Flight = Awaited<ReturnType<typeof makeFlight>>;
