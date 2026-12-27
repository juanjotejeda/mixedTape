// The home's boxes of tapes, in 3D: real boxes seen from above, two columns of cases with their spines up.
// Everything is drawn here (no pictures or models to download).
import { ACESFilmicToneMapping, BackSide, BoxGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial, MeshStandardMaterial, Matrix4, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, Raycaster, RepeatWrapping, Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderer, type Material, type Object3D, type Texture } from 'three';
import { NO_COVER, type Track } from './audius';
import type { Box } from './boxes';
import { BACK, BIG, CASE_X, CLEAR, clamp01, curve, ease, floorDeck, GO, keyAt, landsIn, UNDER, type Key } from './deck3d';
import { oak } from './floor';
import { mirrorsOf } from './palette';
import { caseLook, DESIGNS, spineLook } from './spines';

/** `onPick`: a tape was clicked; `ms`: when its cassette is in the player on the floor (phones have none). `onUnder`: where the button under the player goes. */
type Events = { phone: boolean; onPick: (t: Track, ms: number) => void; onView: (box: number, inside: boolean) => void; onKey?: (k: Key) => void; onBack?: () => void; onUnder?: (x: number, y: number) => void };
const GAP = 44, BESIDE = 39.5; // the boxes after the one you're in make this much room; the player stands this far from its box

const L = 10.9, D = 1.62, H = 7, PITCH = 1.8; // a real case, in cm; tapes stand 1.8 apart
const W = L * 2 + 1.5, DEPTH = 16 * PITCH + 1.3, HIGH = 8.1; // inside a box
const D_FLAT = D + 0.02; // a case lying on its back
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
  await Promise.all([...DESIGNS.map((d) => d.font.replace('1px', '40px')), '600 40px Inter', '800 40px Inter', "700 40px 'Doto'"].map((f) => document.fonts.load(f).catch(() => [])));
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
  sun.shadow.mapSize.set(ev.phone ? 2048 : 4096, ev.phone ? 2048 : 4096); sun.shadow.radius = 5; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06;
  Object.assign(sun.shadow.camera, { left: -70, right: 70, top: 50, bottom: -50, near: 10, far: 200 });
  if (!ev.phone) { sun.position.x += 22; sun.target.position.x = 22; scene.add(sun.target); } // the player and the moved boxes reach further right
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
  const caseMat = keep(new MeshPhysicalMaterial({ color: '#08080a', roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.12, envMap, envMapIntensity: 0.4 }));
  const paper = (map: Texture) => new MeshPhysicalMaterial({ map, roughness: 0.7, clearcoat: 0.35, clearcoatRoughness: 0.2, envMap, envMapIntensity: 0.32 });
  type Tape = { t: Track; g: Group; G: Group; box: number; y: number; z: number; lean: number; n: number; s: number; x0: number; q0: Quaternion; cover?: Mesh };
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
      const col = i < 16 ? 0 : 1, row = i % 16, g = new Group(), body = new Mesh(caseGeo, caseMat);
      body.castShadow = body.receiveShadow = true;
      const sp = plate(L - 0.6, D - 0.3, sheet), uv = sp.geometry.attributes.uv;
      for (let v = 0; v < 4; v++) uv.setXY(v, (col + uv.getX(v)) / 2, 1 - (row + 1 - uv.getY(v)) / 16);
      sp.rotation.x = -Math.PI / 2; sp.position.y = H / 2 + 0.012; g.add(body, sp);
      g.position.set((col ? 1 : -1) * (L / 2 + 0.3) + (rnd() - 0.5) * 0.22, 0.4 + H / 2 + (rnd() - 0.5) * 0.18, -DEPTH / 2 + 1.55 + row * PITCH + (rnd() - 0.5) * 0.08);
      g.rotation.set((rnd() - 0.5) * 0.035, (rnd() - 0.5) * 0.012, (rnd() - 0.5) * 0.012);
      const hit = new Mesh(hitGeo); hit.position.copy(g.position); hit.visible = false; hit.userData = { box: b, tape: tapes.length }; // stays put, so a raised tape never flickers
      G.add(g, hit); targets.push(hit);
      tapes.push({ t, g, G, box: b, y: g.position.y, z: g.position.z, lean: g.rotation.x, n: 0, s: 0, x0: g.position.x, q0: g.quaternion.clone() });
    });
    scene.add(G); G.updateMatrixWorld(true); groups.push(G);
  });

  // ---- The front of a raised tape: its cover, title and artist, as on its case. The case lies on its side, so the card is turned. ----
  const dressed: Tape[] = [];
  const undress = (x: Tape) => { const m = x.cover; if (!m) return; const mat = m.material as MeshPhysicalMaterial; x.g.remove(m); mat.map?.dispose(); mat.dispose(); m.geometry.dispose(); x.cover = undefined; };
  const dress = (x: Tape) => {
    if (x.cover) return;
    const { card, ink } = caseLook(x.t.i, x.t.title), { design } = spineLook(x.t.i);
    const c = document.createElement('canvas'); c.width = 1090; c.height = 690;
    const g = c.getContext('2d')!, map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
    g.setTransform(0, 1, -1, 0, 1090, 0); g.fillStyle = card; g.fillRect(0, 0, 690, 1090);
    g.fillStyle = ink; g.textBaseline = 'middle'; words(g, x.t.title, design.font, 92, 50, 590, 50, 830); words(g, x.t.artist, '500 1px Inter', 42, 32, 590, 52, 945);
    const m = x.cover = new Mesh(new PlaneGeometry(L - 0.5, H - 0.45), paper(map)); m.position.z = D / 2 + 0.012; x.g.add(m);
    const img = new Image(), next = [...(mirrorsOf.get(x.t.art) ?? [])]; img.crossOrigin = 'anonymous';
    let slow = 0;
    const get = (src: string) => { clearTimeout(slow); img.src = src; if (src !== NO_COVER) slow = window.setTimeout(img.onerror as () => void, 3000); }; // a node can hang without ever failing
    img.onload = () => { clearTimeout(slow); if (x.cover !== m) return; g.drawImage(img, 0, 0, 690, 690); map.needsUpdate = true; kick(); };
    img.onerror = () => { clearTimeout(slow); if (x.cover !== m || img.src.endsWith(NO_COVER)) return; const n = next.shift(); get(n ? n + new URL(x.t.art).pathname : NO_COVER); };
    setTimeout(() => { if (near === x || x.s || x === cur) get(x.t.art); else if (x.cover === m) { dressed.splice(dressed.indexOf(x), 1); undress(x); kick(); } }, 80); // only passed over: don't fetch its cover
    dressed.push(x);
    if (dressed.length > 8) { const i = dressed.findIndex((y) => y !== x && y.n === 0 && !y.s); if (i >= 0) undress(dressed.splice(i, 1)[0]); } // keep a handful
  };

  // ---- The player on the floor. A clicked tape's case flies to its side and the cassette goes in; the one before goes back to its box. ----
  const player = ev.phone ? null : floorDeck({ envMap, keep, words, redraw: () => { ren.shadowMap.needsUpdate = true; kick(); } });
  const homes = groups.map((G) => G.position.x), end = homes[homes.length - 1];
  let cur: Tape | null = null, run = { turning: false, wind: 0 }; // cur: the tape in the player, or on its way there
  // Where the boxes and the player stand (the player last), and their move from one place to the next. The player hops, over any box in its way.
  let to = [...homes, end + BESIDE], from = to, moveT = 1, hop = 0, fromY = 0;
  if (player) { player.deck.position.set(end + BESIDE, 0, 0.5); scene.add(player.deck, player.cass); targets.push(player.body, player.face); player.body.userData = { deck: true }; player.face.userData = { deck: true, face: true };
    const lies = new Mesh(keep(new BoxGeometry(H * BIG, D * BIG, L * BIG))); lies.position.set(CASE_X, (D * BIG) / 2, 0); lies.visible = false; lies.userData = { deck: true, lies: true }; player.deck.add(lies); targets.push(lies); } // the case on the floor: a click puts its tape back
  const arrange = () => {
    if (!player) return;
    const inside = zoom > 0.5, next = [...homes.map((x, i) => x + (inside && i > sel ? GAP : 0)), (inside ? homes[sel] : end) + BESIDE];
    if (next.every((x, i) => x === to[i])) return;
    from = [...groups.map((G) => G.position.x), player.deck.position.x]; fromY = player.deck.position.y; to = next; moveT = 0; hop = Math.abs(next[homes.length] - from[homes.length]) > 5 ? 17 : 0;
  };
  const lying = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(0, 0, -1), new Vector3(-1, 0, 0), new Vector3(0, 1, 0)));
  const p0 = new Vector3(), p1 = new Vector3(), p2 = new Vector3(), p3 = new Vector3(), qa = new Quaternion(), qb = new Quaternion(), X1 = new Vector3(1, 0, 0);
  /** Puts a tape that is out of its box on its way: from its place in the box to the floor beside the player. */
  const fly = (x: Tape) => {
    const p = ease(x.s), D = player!.deck.position;
    p0.set(x.x0, x.y + x.n * 3.4, x.z - x.n * 0.6); x.G.updateMatrixWorld(); x.G.localToWorld(p0);
    p3.set(D.x + CASE_X, D.y + (D_FLAT * BIG) / 2, D.z);
    curve(p0, p1.copy(p0).add(v.set(0, 20, 2)), p2.copy(p3).add(v.set(-4, 18, 0)), p3, p, x.g.position);
    x.g.quaternion.copy(x.G.getWorldQuaternion(qa)).multiply(x.q0).multiply(qb.setFromAxisAngle(X1, -0.35 * x.n * (1 - p))).slerp(lying, ease((p - 0.12) / 0.78));
    x.g.scale.setScalar(1 + (BIG - 1) * p);
  };
  const home = (x: Tape) => { x.s = 0; x.G.add(x.g); x.g.scale.setScalar(1); x.g.quaternion.copy(x.q0); x.g.position.set(x.x0, x.y + x.n * 3.4, x.z - x.n * 0.6); x.g.rotation.x = x.lean - x.n * 0.35; };
  /** Plays a tape: on phones the page opens the player, here it goes into the one on the floor. */
  const pick = (x: Tape) => {
    if (!player) return ev.onPick(x.t, 0);
    if (x === cur) return;
    cur = x; dress(x); player.say(''); run = { turning: false, wind: 0 }; player.press();
    const ms = still ? 0 : landsIn(x.s, tapes.filter((o) => o !== x && o.s).map((o) => o.s)) * 1000;
    kick(); ev.onPick(x.t, ms);
  };
  /** Puts the tape in the player back in its box. */
  const back = () => { if (!cur) return; cur = null; player!.say(''); run = { turning: false, wind: 0 }; player!.press(); kick(); ev.onBack?.(); };

  // ---- Camera. zoom 0: every box; 1: inside one. Phones are always at one box. ----
  let zoom = ev.phone ? 1 : 0, zoomNow = zoom, sel = 0, near: Tape | null = null, w = 1, h = 1;
  const at = new Vector3().copy(groups[0].position);
  const A = new Vector3(), B = new Vector3(), v = new Vector3();
  const look = () => {
    const a = w / h, n = boxes.length;
    if (player) { // the boxes and the player: all of them, or one box with the player beside it
      const wide = Math.max(1, 1.78 / a), D = (Math.max(92, (end + BESIDE + 10 - homes[0] + 14) * 1.15) * (1 - zoomNow) + 80 * zoomNow) * wide;
      B.set((homes[0] - 14 + end + BESIDE + 10) / 2, 2, 5).lerp(v.set(at.x + 18.5, 2, 3), zoomNow);
      cam.position.set(B.x - 4, B.y + 0.77 * D, B.z + 0.64 * D); cam.lookAt(B); cam.updateMatrixWorld();
      v.copy(player.deck.position); v.z += UNDER; v.project(cam); ev.onUnder?.(((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h);
      return;
    }
    const far = Math.max(1.12, (n === 3 ? 1.75 : n === 2 ? 1.2 : 0.7) / a), near = ev.phone ? Math.max(1.35, 0.85 / a) : Math.max(1.3, 1.05 / a);
    A.set(-6 * far, 84 * far, 74 * far).lerp(v.set(at.x - (ev.phone ? 1 : 5) * near, 56 * near, 33 * near + at.z), zoomNow);
    B.set(0, 1, 2).lerp(v.set(at.x, 4, at.z + 1.5), zoomNow);
    cam.position.copy(A); cam.lookAt(B); cam.updateMatrixWorld();
  };
  let raf = 0, last = 0, idle = false;
  const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  function frame(now: number) {
    if (idle && now - last < 30) { raf = requestAnimationFrame(frame); return; } // only the reels turn: half the frames will do
    const real = Math.max(0, now - last) / 1000; // the music goes by the clock, so the tape does too
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)); last = now; let moving = false;
    const step = (a: number, b: number, r: number) => { if (still || Math.abs(b - a) < 0.001) return b; moving = true; return a + (b - a) * (1 - Math.exp(-dt * r)); };
    zoomNow = step(zoomNow, zoom, 5.5); at.x = step(at.x, homes[sel], 5.5); at.z = step(at.z, groups[sel].position.z, 5.5);
    let tapesMoved = false;
    if (player && moveT < 1) {
      moveT = still ? 1 : Math.min(1, moveT + real / 0.95); const p = ease(moveT); moving = tapesMoved = true;
      groups.forEach((G, i) => { G.position.x = from[i] + (to[i] - from[i]) * p; }); player.deck.position.x = from[homes.length] + (to[homes.length] - from[homes.length]) * p;
      player.deck.position.y = fromY * (1 - moveT) + hop * Math.sin(Math.PI * moveT) * (moveT < 1 ? 1 : 0);
    }
    look();
    for (const x of tapes) {
      const up = x === near || x === cur || x.s ? 1 : 0; if (x.n === up) continue;
      x.n = step(x.n, up, 16); if (x.s) continue; x.g.position.y = x.y + x.n * 3.4; x.g.position.z = x.z - x.n * 0.6; x.g.rotation.x = x.lean - x.n * 0.35; /* back a touch: a front one's foot stays inside the box */ tapesMoved = true;
    }
    if (player) {
      const landed = cur?.s === 2;
      let c = 0;
      for (const x of tapes) {
        if (x !== cur && !x.s) continue;
        const blocked = x === cur && tapes.some((o) => o !== x && o.s > CLEAR), was = x.s;
        if (x === cur ? was < 2 : true) {
          moving = tapesMoved = true;
          if (!blocked) x.s = still ? (x === cur ? 2 : 0) : clamp(was + real * (x === cur ? GO : -BACK), 0, 2);
          if (!was && x.s) scene.add(x.g);
          if (!x.s) { if (was) home(x); continue; }
        }
        if (x.s) fly(x);
        if (x.s > 1) { c = x.s - 1; player.dress(x.t); }
      }
      player.place(clamp01(c));
      if (cur && cur.s === 2 && !landed) player.say(`${cur.t.title} – ${cur.t.artist}`);
      if (!still && landed && (run.turning || run.wind)) player.run(real * (run.wind ? run.wind * -14 : -2.4), real);
    }
    if (tapesMoved) ren.shadowMap.needsUpdate = true;
    ren.render(scene, cam);
    idle = !moving; raf = moving || (!still && player && cur && (run.turning || run.wind)) ? requestAnimationFrame(frame) : 0;
  }

  // ---- Pointing, clicking, swiping ----
  const ray = new Raycaster(), mouse = new Vector2();
  type Hit = { box: number; tape?: number; deck?: boolean; key?: Key; lies?: boolean };
  const hit = (e: MouseEvent): Hit | undefined => { const r = el.getBoundingClientRect(); mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2); ray.setFromCamera(mouse, cam); const o = ray.intersectObjects(targets, false).find((x) => !x.object.userData.lies || cur?.s === 2); if (!o) return undefined;
    const u = o.object.userData as Hit & { face?: boolean }; return u.deck ? { ...u, box: sel, key: u.face && o.uv ? keyAt(o.uv.x, 1 - o.uv.y) : undefined } : u; };
  /** Passing over a tape raises it a little, leaning back so a bit of its cover shows. That's all: only a click plays it. */
  const raise = (x: Tape | null) => { if (x !== near) { near = x; if (x) dress(x); kick(); } };
  const view = (box: number, z: number) => { sel = clamp(box, 0, boxes.length - 1); zoom = ev.phone ? 1 : clamp(z, 0, 1); arrange(); ev.onView(sel, zoom > 0.5); kick(); };
  const tapeOf = (u?: Hit) => (u?.tape === undefined || tapes[u.tape].s || tapes[u.tape] === cur ? null : tapes[u.tape]);
  let down: { x: number; y: number } | null = null, dragged: '' | 'swipe' | 'slide' = '';
  const onDown = (e: PointerEvent) => { if (e.pointerType === 'mouse') return; down = { x: e.clientX, y: e.clientY }; dragged = ''; el.setPointerCapture(e.pointerId); raise(tapeOf(hit(e))); };
  const onMove = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') { const u = hit(e); dragged = ''; el.style.cursor = u && (!u.deck || u.key || u.lies) ? 'pointer' : ''; raise(tapeOf(u)); return; }
    if (!down) return;
    const dx = Math.abs(e.clientX - down.x), dy = Math.abs(e.clientY - down.y);
    if (!dragged && Math.max(dx, dy) > 8) dragged = dx > dy ? 'swipe' : 'slide';
    if (dragged) raise(dragged === 'slide' ? tapeOf(hit(e)) : null);
  };
  const onUp = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' || !down) return;
    const dx = e.clientX - down.x, to = sel + (dx < 0 ? 1 : -1); down = null; raise(null);
    if (e.type === 'pointerup' && dragged === 'swipe' && Math.abs(dx) > 40 && to >= 0 && to < boxes.length) view(to, zoom);
  };
  const onClick = (e: MouseEvent) => {
    if (dragged) return; // the end of a slide or swipe, not a tap
    const u = hit(e), x = tapeOf(u); if (!u) return;
    if (u.deck) { if (u.key) ev.onKey?.(u.key); else if (u.lies) back(); return; }
    if (zoom < 0.6 || u.box !== sel) view(u.box, 1); // into the box
    if (x) { raise(null); pick(x); } // a tape always plays, from afar too
  };
  const onLeave = (e: PointerEvent) => { if (e.pointerType === 'mouse') raise(null); };
  const onWheel = (e: WheelEvent) => { e.preventDefault(); if (zoom < 0.05 && e.deltaY < 0) { const u = hit(e); if (u && !u.deck) sel = u.box; } view(sel, zoom - e.deltaY * (e.ctrlKey ? 0.01 : 0.0016)); };
  el.addEventListener('pointerdown', onDown); el.addEventListener('pointermove', onMove); el.addEventListener('pointerup', onUp); el.addEventListener('pointercancel', onUp);
  el.addEventListener('pointerleave', onLeave); el.addEventListener('click', onClick); el.addEventListener('wheel', onWheel, { passive: false });
  el.addEventListener('webglcontextrestored', () => { ren.shadowMap.needsUpdate = true; kick(); });

  const size = () => {
    w = host.clientWidth || 1; h = host.clientHeight || 1; ren.setSize(w, h); cam.aspect = w / h;
    cam.setViewOffset(w, h, 0, ev.phone ? 10 : 46, w, h); // clear of the controls
    ren.shadowMap.needsUpdate = true; kick();
  };
  const ro = new ResizeObserver(size); ro.observe(host); size(); ev.onView(sel, zoom > 0.5);

  return {
    /** Plays tape i (counted across all boxes), as a click on it does. */
    pick: (i: number) => { const x = tapes[i]; if (player) view(x.box, 1); raise(null); pick(x); },
    back,
    /** What the player on the floor shows: the key that is down, and whether its reels turn. */
    deck: (s: { playing: boolean; turning: boolean; wind: 'ff' | 'rw' | null }) => { run = { turning: s.turning, wind: s.wind === 'ff' ? 1 : s.wind === 'rw' ? -1 : 0 }; player?.press(s.wind ?? (s.playing ? 'play' : undefined)); kick(); },
    focusKey: (k?: Key) => { player?.focus(k); kick(); },
    zoom: (by: number) => view(sel, zoom + by),
    go: (box: number) => view(box, zoom),
    /** Raises a tape by number across all boxes, for the keyboard; null lowers it. */
    point: (i: number | null) => { const x = i === null ? null : tapes[i]; if (x) view(x.box, 1); raise(x && !x.s && x !== cur ? x : null); },
    /** Where tape i is on screen (for the checks). */
    where: (i: number) => { const x = tapes[i]; v.copy(x.g.position).setY(H + 0.3); x.G.localToWorld(v).project(cam); return [((v.x + 1) / 2) * w, ((1 - v.y) / 2) * h]; },
    dispose() { player?.dispose(); cancelAnimationFrame(raf); raf = -1; ro.disconnect(); dressed.forEach(undress); trash.forEach((t) => t.dispose()); ren.forceContextLoss(); el.remove(); },
  };
}
export type Crates3D = Awaited<ReturnType<typeof mountCrates>>;
