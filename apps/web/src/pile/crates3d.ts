// The home's boxes of tapes, in 3D: real boxes seen from above, two columns of cases with their spines up.
// Everything is drawn here (no pictures or models to download).
import { ACESFilmicToneMapping, BackSide, BoxGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide, EdgesGeometry, Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, PCFShadowMap, Matrix4, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Raycaster, RepeatWrapping, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer, type Material, type Object3D, type Texture } from 'three';
import { NO_COVER, type Track } from './audius';
import type { From } from './flight3d';
import type { Box } from './boxes';
import { oak } from './floor';
import { mirrorsOf } from './palette';
import { lettersOf, caseLook, DESIGNS, spineLook } from './spines';

type Events = { onPick: (t: Track) => void };

const L = 10.9, D = 1.62, H = 7, PITCH = 1.8; // a real case, in cm; tapes stand 1.8 apart
const W = L * 2 + 1.5, DEPTH = 16 * PITCH + 1.3, HIGH = 8.1; // inside a box
const PAPER = '#efe9da', INK = '#1b1713';
const HAND = "'Indie Flower'";
const SKINS = [
  { out: '#5e7f8e', in: '#cfe0da', wall: 0.4, rough: 0.95, grain: 14000 }, // archive board with metal corners
  { out: '#c8321f', in: '#b52a19', wall: 0.75, rough: 0.45, grain: 2500 }, // plastic crate
  { out: '#b9a684', in: '#cdbd9d', wall: 0.45, rough: 0.9, grain: 9000 }, // cardboard with rivets
];
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Throws when the browser has no WebGL; the page then shows the pile. */
export async function mountCrates(host: HTMLElement, boxes: Box[], ev: Events) {
  const letters = lettersOf('A' + boxes.flatMap((b) => [b.name, ...b.tracks.map((t) => t.title + t.artist)]).join(''));
  await Promise.all([...DESIGNS.map((d) => d.font.replace('1px', '40px')), '600 40px Inter', '800 40px Inter'].map((f) => document.fonts.load(f, letters).catch(() => [])));
  const ren = new WebGLRenderer({ antialias: true });
  ren.setPixelRatio(Math.min(2, devicePixelRatio));
  ren.toneMapping = ACESFilmicToneMapping; ren.toneMappingExposure = 1.02;
  ren.shadowMap.enabled = true; ren.shadowMap.type = PCFShadowMap; ren.shadowMap.autoUpdate = false;
  const el = ren.domElement; el.setAttribute('aria-hidden', 'true');
  host.append(el);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scene = new Scene(), cam = new PerspectiveCamera(30, 1, 1, 600);
  const trash: { dispose(): void }[] = [ren];
  const keep = <T extends { dispose(): void }>(x: T) => { trash.push(x); return x; };
  let seed = 77; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // the same boxes every time

  // A dim room with two windows, only for the reflections on the plastic.
  const room = new Scene();
  const wallOf = (c: string, k: number, w: number, h: number, d: number, x: number, y: number, z: number) => { const m = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k), side: k === 1 ? BackSide : DoubleSide })); m.position.set(x, y, z); room.add(m); };
  wallOf('#4b4038', 1, 60, 40, 60, 0, 10, 0); wallOf('#fff1dc', 7, 1, 14, 22, -26, 16, -6); wallOf('#ffe2bd', 5, 20, 1, 5, 4, 28, -14);
  const pm = new PMREMGenerator(ren), envMap = keep(pm.fromScene(room, 0.03)).texture; pm.dispose();
  room.children.forEach((m) => { (m as Mesh).geometry.dispose(); ((m as Mesh).material as Material).dispose(); });

  // Warm window light from the left.
  const sun = new DirectionalLight('#ffdcae', 5.5); sun.position.set(-58, 74, 14); sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 5; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06;
  Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 50, bottom: -50, near: 10, far: 200 });
  const fill = new DirectionalLight('#ffd9b0', 1.1); fill.position.set(20, 30, 70);
  scene.add(sun, fill); trash.push(sun);

  const canvas = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
    const t = keep(new CanvasTexture(c)); t.colorSpace = SRGBColorSpace; t.anisotropy = ren.capabilities.getMaxAnisotropy(); return t;
  };
  const grain = (g: CanvasRenderingContext2D, w: number, h: number, n: number, a: number, len: number) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${rnd() * a})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * len, 1 + rnd()); } };
  /** Text as big as fits; what still doesn't fit is cut with an ellipsis. */
  const words = (g: CanvasRenderingContext2D, s: string, font: string, max: number, min: number, wide: number, x: number, y: number) => {
    let z = max;
    for (; z > min; z -= 2) { g.font = font.replace('1px', `${z}px`) + ', Inter, sans-serif'; if (g.measureText(s).width <= wide) break; }
    let cut = s; while (cut.length > 1 && g.measureText(cut === s ? s : `${cut}…`).width > wide) cut = cut.slice(0, -1).trimEnd();
    g.fillText(cut === s ? s : `${cut}…`, x, y);
  };
  const plate = (w: number, h: number, m: Material) => { const p = new Mesh(keep(new PlaneGeometry(w, h)), m); p.receiveShadow = true; return p; };

  // The floor: oak boards (floor.ts).
  const boards = keep(new CanvasTexture(oak())); boards.colorSpace = SRGBColorSpace; boards.anisotropy = ren.capabilities.getMaxAnisotropy();
  boards.wrapS = boards.wrapT = RepeatWrapping; boards.repeat.set(5, 4);
  const floor = plate(400, 320, keep(new MeshStandardMaterial({ map: boards, roughness: 0.62, envMap, envMapIntensity: 0.35 })));
  floor.rotation.x = -Math.PI / 2; scene.add(floor);

  // ---- The tapes ----
  const caseGeo = keep(new BoxGeometry(L, H, D)), hitGeo = keep(new BoxGeometry(L + 0.4, H, PITCH));
  // Clear plastic, as real cases are: a see-through shell with light along its edges, and the printed card (with the tape) inside.
  const caseMat = keep(new MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.09, depthWrite: false, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05, envMap, envMapIntensity: 0.9 }));
  const cardGeo = keep(new BoxGeometry(L - 0.5, H - 0.3, D - 0.36)), cardMat = keep(new MeshStandardMaterial({ color: '#e4e2dc', roughness: 0.8, envMap, envMapIntensity: 0.3 }));
  const edgeGeo = keep(new EdgesGeometry(caseGeo)), edgeMat = keep(new LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.65 }));
  const paper = (map: Texture) => new MeshPhysicalMaterial({ map, roughness: 0.7, clearcoat: 0.35, clearcoatRoughness: 0.2, envMap, envMapIntensity: 0.32 });
  type Tape = { t: Track; g: Group; G: Group; box: number; y: number; z: number; lean: number; n: number; cover?: Mesh; art?: HTMLImageElement };
  const tapes: Tape[] = [], targets: Object3D[] = [], groups: Group[] = [];

  /** One spine, 1024 × 128 at (x, y) of its box's sheet. */
  const spine = (g: CanvasRenderingContext2D, t: Track, x: number, y: number) => {
    const { design, colours: c } = spineLook(t.i), w = 1024, h = 128;
    g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); g.textBaseline = 'middle'; g.textAlign = 'left';
    g.fillStyle = c.a; g.fillRect(0, 0, w, h);
    if (design.name === 'written') { // a home recording: blank card, somebody's handwriting
      g.fillStyle = PAPER; g.fillRect(0, 0, w, h); g.fillStyle = c.b; g.fillRect(w - 140, 0, 140, h);
      g.fillStyle = c.on; g.font = '800 34px Inter'; g.fillText(t.secs > 300 ? 'C 90' : 'C 60', w - 110, h / 2);
      g.fillStyle = '#b9ad93'; g.fillRect(36, h * 0.82, w - 212, 2);
      g.fillStyle = ['#1d2f6b', INK, '#8e1f1a'][t.i % 3]; words(g, t.title, design.font, 80, 46, w - 212, 40, h * 0.5);
    } else if (design.name === 'band' || design.name === 'typed') { // title, and the artist on a stripe
      g.fillStyle = c.b; g.fillRect(0, h * 0.62, w, h * 0.38);
      g.fillStyle = c.ink; words(g, t.title, design.font, 64, 40, w - 80, 40, h * 0.34);
      g.fillStyle = c.on; words(g, t.artist, '600 1px Inter', 34, 28, w - 80, 42, h * 0.82);
    } else if (design.name === 'stripes' || design.name === 'neon') { // stripes at the end
      g.fillStyle = c.b; for (const [d, s] of [[0, 18], [26, 10], [46, 18]]) g.fillRect(w - 110 + d, 0, s, h);
      g.fillStyle = c.ink; words(g, t.title, design.font, 76, 42, w - 420, 40, h * 0.52);
      g.textAlign = 'right'; words(g, t.artist, '500 1px Inter', 32, 26, 210, w - 140, h * 0.53);
    } else { g.textAlign = 'center'; g.fillStyle = c.ink; words(g, t.title, design.font, 84, 44, w - 100, w / 2, h * 0.53); }
    g.restore();
  };

  boxes.forEach((box, b) => {
    const s = SKINS[b % 3], G = new Group(), th = s.wall;
    G.position.set((b - (boxes.length - 1) / 2) * 29.5, 0, [1, -1.5, 1.5][b % 3]); G.rotation.y = [0.05, -0.03, -0.075][b % 3];
    const board = (c: string) => keep(new MeshStandardMaterial({ roughness: s.rough, envMap, envMapIntensity: 0.4, map: canvas(512, 256, (g) => { g.fillStyle = c; g.fillRect(0, 0, 512, 256); grain(g, 512, 256, s.grain, 0.09, b % 3 ? 4 : 16); }) }));
    const O = board(s.out), I = board(s.in);
    const wall = (x: number, y: number, z: number, w: number, h: number, d: number, m: Material | Material[]) => { const q = new Mesh(keep(new BoxGeometry(w, h, d)), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; q.userData = { box: b }; G.add(q); targets.push(q); };
    wall(0, 0.2, 0, W + 2 * th, 0.4, DEPTH + 2 * th, I);
    for (const e of [-1, 1]) {
      wall(e * (W / 2 + th / 2), HIGH / 2, 0, th, HIGH, DEPTH + 2 * th, e < 0 ? [I, O, I, I, O, O] : [O, I, I, I, O, O]);
      wall(0, HIGH / 2, e * (DEPTH / 2 + th / 2), W, HIGH, th, e < 0 ? [O, O, I, I, I, O] : [O, O, I, I, O, I]);
    }
    const front = DEPTH / 2 + th;
    if (b % 3 === 1) { // the crate's thick rim and ribs
      for (const e of [-1, 1]) { wall(e * (W / 2 + th + 0.3), HIGH - 0.45, 0, 0.9, 0.9, DEPTH + 2 * th + 1.8, O); wall(0, HIGH - 0.45, e * (front + 0.3), W + 2 * th + 1.4, 0.9, 0.9, O); }
      for (let i = -3; i < 4; i++) wall(i * 3.4, HIGH / 2 - 0.6, front + 0.15, 0.35, HIGH - 1.6, 0.4, O);
    } else if (b % 3 === 0) { // pressed metal corners
      const strip = canvas(128, 512, (g) => {
        g.fillStyle = '#b9bfc2'; for (let i = 0; i < 5; i++) { const y = (i + 0.5) * 102.4; g.beginPath(); g.ellipse(54, y, 64, 48, 0, 0, 7); g.fill(); g.fillRect(0, y - 51, 51, 103); }
        g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(74, (i + 0.5) * 102.4, 22, 15, 0, 0, 7); g.fill(); }
      });
      const mm = keep(new MeshStandardMaterial({ map: strip, transparent: true, alphaTest: 0.4, metalness: 0.55, roughness: 0.38, side: DoubleSide, envMap }));
      for (const e of [-1, 1]) {
        const p = plate(1.5, HIGH - 0.6, mm); p.position.set(e * (W / 2 + th - 0.72), HIGH / 2, front + 0.03); p.scale.x = -e; G.add(p);
        for (const f of [-1, 1]) { const q = plate(1.5, HIGH - 0.6, mm); q.position.set(e * (W / 2 + th + 0.03), HIGH / 2, f * (front - 0.72)); q.rotation.y = Math.PI / 2; q.scale.x = f; G.add(q); }
      }
    } else { // rivets
      const rg = keep(new CylinderGeometry(0.24, 0.24, 0.12, 20)), rm = keep(new MeshStandardMaterial({ color: '#2a2520', metalness: 0.6, roughness: 0.4, envMap }));
      for (const x of [-1, -0.35, 0.35, 1]) for (const y of [1.2, 6.6]) { const r = new Mesh(rg, rm); r.rotation.x = Math.PI / 2; r.position.set(x * (W / 2 - 0.9), y, front + 0.04); G.add(r); }
    }
    const label = plate(13, 3.4, keep(new MeshStandardMaterial({ roughness: 0.9, map: canvas(1040, 272, (g) => { g.fillStyle = '#f3ecdb'; g.fillRect(0, 0, 1040, 272); g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; words(g, box.name, `400 1px ${HAND}`, 170, 80, 950, 520, 144); grain(g, 1040, 272, 2500, 0.05, 5); }) })));
    label.position.set(0, HIGH / 2 - 0.3, front + (b % 3 === 1 ? 0.42 : 0.05)); label.rotation.z = [-0.012, 0.02, -0.02][b % 3]; G.add(label);

    // All the spines of a box on one sheet, 2 × 16.
    const sheet = keep(paper(canvas(2048, 2048, (g) => { box.tracks.forEach((t, i) => spine(g, t, i < 16 ? 0 : 1024, (i % 16) * 128)); grain(g, 2048, 2048, 20000, 0.05, 6); })));
    box.tracks.forEach((t, i) => {
      const col = i < 16 ? 0 : 1, row = i % 16, g = new Group(), body = new Mesh(cardGeo, cardMat);
      body.castShadow = body.receiveShadow = true;
      const sp = plate(L - 0.5, D - 0.36, sheet), uv = sp.geometry.attributes.uv;
      for (let v = 0; v < 4; v++) uv.setXY(v, (col + uv.getX(v)) / 2, 1 - (row + 1 - uv.getY(v)) / 16);
      sp.rotation.x = -Math.PI / 2; sp.position.y = H / 2 - 0.138; g.add(body, sp, new Mesh(caseGeo, caseMat), new LineSegments(edgeGeo, edgeMat));
      g.position.set((col ? 1 : -1) * (L / 2 + 0.3) + (rnd() - 0.5) * 0.22, 0.4 + H / 2 + (rnd() - 0.5) * 0.18, -DEPTH / 2 + 1.55 + row * PITCH + (rnd() - 0.5) * 0.08);
      g.rotation.set((rnd() - 0.5) * 0.035, (rnd() - 0.5) * 0.012, (rnd() - 0.5) * 0.012);
      const hit = new Mesh(hitGeo); hit.position.copy(g.position); hit.visible = false; hit.userData = { box: b, tape: tapes.length }; // stays put, so a raised tape never flickers
      G.add(g, hit); targets.push(hit);
      tapes.push({ t, g, G, box: b, y: g.position.y, z: g.position.z, lean: g.rotation.x, n: 0 });
    });
    scene.add(G); G.updateMatrixWorld(true); groups.push(G);
  });

  // ---- The front of a raised tape: its cover, title and artist, as on its case. The case lies on its side, so the card is turned. ----
  const dressed: Tape[] = [];
  const undress = (x: Tape) => { const m = x.cover; if (!m) return; const mat = m.material as MeshPhysicalMaterial; x.g.remove(m); mat.map?.dispose(); mat.dispose(); m.geometry.dispose(); x.cover = x.art = undefined; };
  const dress = (x: Tape) => {
    if (x.cover) return;
    const { card, ink } = caseLook(x.t.i, x.t.title), { design } = spineLook(x.t.i);
    const c = document.createElement('canvas'); c.width = 1090; c.height = 690;
    const g = c.getContext('2d')!, map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
    g.setTransform(0, 1, -1, 0, 1090, 0); g.fillStyle = card; g.fillRect(0, 0, 690, 1090);
    g.fillStyle = ink; g.textBaseline = 'middle'; words(g, x.t.title, design.font, 92, 50, 590, 50, 830); words(g, x.t.artist, '500 1px Inter', 42, 32, 590, 52, 945);
    const m = x.cover = new Mesh(new PlaneGeometry(L - 0.5, H - 0.45), paper(map)); m.position.z = D / 2 - 0.168; x.g.add(m);
    const img = new Image(), next = [...(mirrorsOf.get(x.t.art) ?? [])]; img.crossOrigin = 'anonymous';
    let slow = 0;
    const get = (src: string) => { clearTimeout(slow); img.src = src; if (src !== NO_COVER) slow = window.setTimeout(img.onerror as () => void, 3000); }; // a node can hang without ever failing
    img.onload = () => { clearTimeout(slow); if (x.cover !== m) return; x.art = img; g.drawImage(img, 0, 0, 690, 690); map.needsUpdate = true; kick(); };
    img.onerror = () => { clearTimeout(slow); if (x.cover !== m || img.src.endsWith(NO_COVER)) return; const n = next.shift(); get(n ? n + new URL(x.t.art).pathname : NO_COVER); };
    setTimeout(() => { if (near === x) get(x.t.art); else if (x.cover === m) { dressed.splice(dressed.indexOf(x), 1); undress(x); kick(); } }, 80); // only passed over: don't fetch its cover
    dressed.push(x);
    if (dressed.length > 8) { const i = dressed.findIndex((y) => y !== x && y.n === 0); if (i >= 0) undress(dressed.splice(i, 1)[0]); } // keep a handful
  };

  // ---- Camera. zoom 0: every box; 1: inside one. ----
  let zoom = 0, zoomNow = zoom, sel = 0, near: Tape | null = null, w = 1, h = 1;
  const at = new Vector3().copy(groups[0].position);
  const A = new Vector3(), B = new Vector3(), v = new Vector3();
  const look = () => {
    const a = w / h, n = boxes.length;
    const far = Math.max(1.12, (n === 3 ? 1.75 : n === 2 ? 1.2 : 0.7) / a), near = Math.max(1.3, 1.05 / a);
    A.set(-6 * far, 84 * far, 74 * far).lerp(v.set(at.x - 5 * near, 56 * near, 33 * near + at.z), zoomNow);
    B.set(0, 1, 2).lerp(v.set(at.x, 4, at.z + 1.5), zoomNow);
    cam.position.copy(A); cam.lookAt(B); cam.updateMatrixWorld();
  };
  let raf = 0, last = 0;
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  function frame(now: number) {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now; let moving = false;
    const step = (a: number, b: number, r: number) => { if (still || Math.abs(b - a) < 0.001) return b; moving = true; return a + (b - a) * (1 - Math.exp(-dt * r)); };
    zoomNow = step(zoomNow, zoom, 5.5); at.x = step(at.x, groups[sel].position.x, 5.5); at.z = step(at.z, groups[sel].position.z, 5.5); look();
    let tapesMoved = false;
    for (const x of tapes) {
      const up = x === near ? 1 : 0; if (x.n === up) continue;
      x.n = step(x.n, up, 16); x.g.position.y = x.y + x.n * 3.4; x.g.position.z = x.z - x.n * 0.6; x.g.rotation.x = x.lean - x.n * 0.35; /* back a touch: a front one's foot stays inside the box */ tapesMoved = true;
    }
    if (tapesMoved) ren.shadowMap.needsUpdate = true;
    ren.render(scene, cam);
    raf = moving ? requestAnimationFrame(frame) : 0;
  }

  // ---- Pointing, clicking, swiping ----
  const ray = new Raycaster(), mouse = new Vector2();
  const hit = (e: MouseEvent) => { const r = el.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); ray.setFromCamera(mouse, cam); return ray.intersectObjects(targets, false)[0]?.object.userData as { box: number; tape?: number } | undefined; };
  /** Passing over a tape raises it a little, leaning back so a bit of its cover shows. That's all: only a click plays it. */
  const raise = (x: Tape | null) => { if (x !== near) { near = x; if (x) dress(x); kick(); } };
  const view = (box: number, z: number) => { sel = clamp(box, 0, boxes.length - 1); zoom = clamp(z, 0, 1); kick(); };
  const tapeOf = (u?: { tape?: number }) => (u?.tape === undefined ? null : tapes[u.tape]);
  let down: { x: number; y: number } | null = null, dragged: '' | 'swipe' | 'slide' = '';
  // Two fingers on a touch screen: pinch into the box under them, or back out.
  const fingers = new Map<number, [number, number]>(); let apart = 0;
  const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; };
  const onDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size > 1) { down = null; dragged = 'slide'; raise(null); apart = spread(); if (zoom < 0.05) { const u = hit(e); if (u) sel = u.box; } return; }
    down = { x: e.clientX, y: e.clientY }; dragged = ''; el.setPointerCapture(e.pointerId); raise(tapeOf(hit(e)));
  };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') { const u = hit(e); dragged = ''; el.style.cursor = u ? 'pointer' : ''; raise(tapeOf(u)); return; }
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, [e.clientX, e.clientY]);
    if (fingers.size > 1) { const s = spread(); view(sel, zoom + Math.log2(s / apart)); apart = s; return; }
    if (!down) return;
    const dx = Math.abs(e.clientX - down.x), dy = Math.abs(e.clientY - down.y);
    if (!dragged && Math.max(dx, dy) > 8) dragged = dx > dy ? 'swipe' : 'slide';
    if (dragged) raise(dragged === 'slide' ? tapeOf(hit(e)) : null);
  };
  const onUp = (e: PointerEvent) => {
    fingers.delete(e.pointerId);
    if (e.pointerType === 'mouse' || !down) return;
    const dx = e.clientX - down.x, to = sel + (dx < 0 ? 1 : -1); down = null; raise(null);
    if (e.type === 'pointerup' && dragged === 'swipe' && Math.abs(dx) > 40 && to >= 0 && to < boxes.length) view(to, zoom);
  };
  const onClick = (e: MouseEvent) => {
    if (dragged) return; // the end of a slide or swipe, not a tap
    const u = hit(e), x = tapeOf(u); if (!u) return;
    if (x) { ev.onPick(x.t); raise(null); } // a tape always plays, from afar too; the boxes hold still while it flies to the player
    else if (zoom < 0.6 || u.box !== sel) view(u.box, 1); // into the box
  };
  const onLeave = (e: PointerEvent) => { if (e.pointerType === 'mouse') raise(null); };
  const onWheel = (e: WheelEvent) => { e.preventDefault(); if (zoom < 0.05 && e.deltaY < 0) { const u = hit(e); if (u) sel = u.box; } view(sel, zoom - e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)); };
  el.addEventListener('pointerdown', onDown); el.addEventListener('pointermove', onMove); el.addEventListener('pointerup', onUp); el.addEventListener('pointercancel', onUp);
  el.addEventListener('pointerleave', onLeave); el.addEventListener('click', onClick); el.addEventListener('wheel', onWheel, { passive: false });
  el.addEventListener('webglcontextrestored', () => { ren.shadowMap.needsUpdate = true; kick(); });

  const size = () => {
    w = host.clientWidth || 1; h = host.clientHeight || 1; ren.setSize(w, h); cam.aspect = w / h;
    cam.setViewOffset(w, h, 0, 46, w, h); // clear of the controls
    ren.shadowMap.needsUpdate = true; kick();
  };
  const ro = new ResizeObserver(size); ro.observe(host); size();

  return {
    zoom: (by: number) => view(sel, zoom + by),
    /** Takes a tape out of its box: where it was, for flight3d.ts (whose case stands up: its right is this tape's down, its up this tape's long side). `back` sinks it in again. */
    take(t: Track): { from: From; back: () => void } | null {
      const x = near?.t.id === t.id ? near : tapes.find((y) => y.t.id === t.id); if (!x) return null;
      const i = tapes.filter((y) => y.box === x.box).indexOf(x), c = document.createElement('canvas'); c.width = 1024; c.height = 128;
      const sheet = (x.g.children[1] as Mesh).material as MeshPhysicalMaterial; c.getContext('2d')!.drawImage(sheet.map!.image as HTMLCanvasElement, i < 16 ? 0 : 1024, (i % 16) * 128, 1024, 128, 0, 0, 1024, 128);
      x.g.updateWorldMatrix(true, false); cam.updateMatrixWorld();
      const at = new Matrix4().multiplyMatrices(cam.matrixWorldInverse, x.g.matrixWorld).multiply(new Matrix4().makeBasis(new Vector3(0, -1, 0), new Vector3(1, 0, 0), new Vector3(0, 0, 1)));
      x.g.visible = false; x.n = 0; near = null; ren.shadowMap.needsUpdate = true; kick();
      return { from: { at, lens: cam.projectionMatrix.clone(), spine: c, art: x.art }, back: () => { x.g.visible = true; x.n = 1; ren.shadowMap.needsUpdate = true; kick(); } };
    },
    /** Raises a tape by number across all boxes, for the keyboard; null lowers it. */
    point: (i: number | null) => { const x = i === null ? null : tapes[i]; if (x) view(x.box, 1); raise(x); },
    /** Where tape i is on screen (for the checks). */
    where: (i: number) => { const x = tapes[i]; v.copy(x.g.position).setY(H + 0.3); x.G.localToWorld(v).project(cam); return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h]; },
    dispose() { cancelAnimationFrame(raf); raf = -1; ro.disconnect(); dressed.forEach(undress); trash.forEach((t) => t.dispose()); ren.forceContextLoss(); el.remove(); },
  };
}
export type Crates3D = Awaited<ReturnType<typeof mountCrates>>;
