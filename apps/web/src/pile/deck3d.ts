// The cassette player lying on the floor beside the boxes (computers only), and the cassette that goes into it.
// The same pictures as the big player (deck.webp, cassette-photo.webp), so it is the same player.
import { BoxGeometry, CanvasTexture, Color, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, RepeatWrapping, SRGBColorSpace, Vector3, type Texture } from 'three';
import type { Track } from './audius';
import { caseLook } from './spines';
import deckUrl from './deck.webp';
import cassetteUrl from './cassette-photo.webp';
import keyUrl from './key-down.webp';
import spindleUrl from './spindle.png';

export type Key = 'rw' | 'ff' | 'stop' | 'play' | 'rec';
/** Each key's left edge and width in % of the player's picture (as in pile.css). */
const KEYS: Record<Key, [number, number]> = { rw: [8.4, 14.78], ff: [24.49, 14.37], stop: [43.12, 16.09], play: [60.53, 14.57], rec: [79.86, 14.17] };
const KEY_TOP = 0.7949, KEY_H = 0.1545;
/** The key at a point of the player's picture (0–1 from its top left). */
export const keyAt = (x: number, y: number) => (y < KEY_TOP || y > KEY_TOP + KEY_H ? undefined : (Object.keys(KEYS) as Key[]).find((k) => x * 100 >= KEYS[k][0] && x * 100 <= KEYS[k][0] + KEYS[k][1]));

// A tape's way, `s`: 0 in its box, 1 its case on the floor by the player, 2 the cassette in the player.
/** Steps of the way per second, going and coming back. */
export const GO = 0.87, BACK = 2;
/** The next tape sets off once the one before is this far back: its cassette is in its case and off the floor. */
export const CLEAR = 0.7;
/** Seconds until a tape at `s` is in the player, with others still on their way back. */
export const landsIn = (s: number, others: number[]) => Math.max(0, ...others.map((o) => (o - CLEAR) / BACK)) + (2 - s) / GO;

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
export const ease = (p: number) => { p = clamp01(p); return p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2; };
/** A curved way from a to d, by way of b and c. */
export const curve = (a: Vector3, b: Vector3, c: Vector3, d: Vector3, p: number, out: Vector3) => { const q = 1 - p; return out.set(0, 0, 0).addScaledVector(a, q * q * q).addScaledVector(b, 3 * q * q * p).addScaledVector(c, 3 * q * p * p).addScaledVector(d, p * p * p); };

const DW = 19, DEEP = (DW * 1029) / 988, TALL = 3.6;
/** Cases and cassettes on the floor are drawn a bit bigger than life, so the cassette fits the picture's window. */
export const BIG = (0.7692 * DW) / 10.2;
const CW = 10.2, CD = 6.261, U = CW / 1590; // the cassette's picture is 1590 x 976
const HUBS = [459, 1112], HUB_Y = 439;
/** From the player's middle: where the case lies, and where the button under the player goes. */
export const CASE_X = -20, UNDER = DEEP / 2 + 3;
const LCD = { x: 130, y: 44, w: 740, h: 47 };

const load = (src: string) => new Promise<HTMLImageElement>((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

type Tools = { envMap: Texture; keep: <T extends { dispose(): void }>(x: T) => T; words: (g: CanvasRenderingContext2D, s: string, font: string, max: number, min: number, wide: number, x: number, y: number) => void; redraw: () => void };
export function floorDeck({ envMap, keep, words, redraw }: Tools) {
  const sheet = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = keep(new CanvasTexture(c)); t.colorSpace = SRGBColorSpace; t.anisotropy = 8; return { g: c.getContext('2d')!, t }; };
  const lit = (t: Texture) => keep(new MeshStandardMaterial({ map: t, transparent: true, roughness: 0.5, envMap, envMapIntensity: 0.35, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.12 }));
  const flat = (w: number, d: number, m: MeshStandardMaterial | MeshBasicMaterial, y: number, order: number) => { const p = new Mesh(keep(new PlaneGeometry(w, d)), m); p.rotation.x = -Math.PI / 2; p.position.y = y; p.renderOrder = order; return p; };

  // ---- The player ----
  const deck = new Group(), top = sheet(988, 1029);
  const body = new Mesh(keep(new BoxGeometry(DW, TALL, DEEP)), keep(new MeshStandardMaterial({ color: '#26272a', roughness: 0.5, envMap, envMapIntensity: 0.6 })));
  body.position.y = TALL / 2; body.castShadow = body.receiveShadow = true;
  const face = flat(DW, DEEP, lit(top.t), TALL + 0.02, 1); face.receiveShadow = true;
  const lcdMat = keep(new MeshBasicMaterial({ transparent: true, toneMapped: false }));
  const lcd = flat((LCD.w / 988) * DW, (LCD.h / 1029) * DEEP, lcdMat, TALL + 0.05, 2); lcd.visible = false;
  lcd.position.x = ((LCD.x + LCD.w / 2) / 988 - 0.5) * DW; lcd.position.z = ((LCD.y + LCD.h / 2) / 1029 - 0.5) * DEEP;
  deck.add(body, face, lcd);

  let pics: HTMLImageElement[] | undefined, down: Key | undefined, focus: Key | undefined;
  const ICONS: Partial<Record<Key, [string, number, number]>> = { ff: ['M1.5 1.5 27 14.5 1.5 27.5ZM27 1.5 52.5 14.5 27 27.5Z', 54, 29], rw: ['M52.5 1.5 27 14.5 52.5 27.5ZM27 1.5 1.5 14.5 27 27.5Z', 54, 29], stop: ['M1.5 1.5h33v25h-33Z', 36, 28], play: ['M1.5 1.5 39.5 15 1.5 28.5Z', 41, 30] };
  const drawDeck = () => {
    if (!pics) return;
    const g = top.g; g.clearRect(0, 0, 988, 1029); g.drawImage(pics[0], 0, 0, 988, 1029);
    for (const k of Object.keys(KEYS) as Key[]) {
      const x = KEYS[k][0] * 9.88, w = KEYS[k][1] * 9.88, y = KEY_TOP * 1029, h = KEY_H * 1029, ic = ICONS[k];
      if (k === down) g.drawImage(pics[2], x, y, w, h);
      if (ic && (k !== 'rw' || k === down)) { g.save(); g.translate(x + (w - ic[1]) / 2, y + h * 0.78 - ic[2] / 2); g.strokeStyle = k === down ? '#e2e2e2' : '#141414'; g.lineWidth = 4; g.lineJoin = 'round'; g.stroke(new Path2D(ic[0])); g.restore(); } // the picture has its own REW arrows
      if (k === focus) { g.strokeStyle = '#ffc301'; g.lineWidth = 8; g.strokeRect(x, y, w, h); }
    }
    top.t.needsUpdate = true;
  };

  // The display: the song's name; one too long for it runs past like a ticker.
  let line: CanvasTexture | undefined, wide = 0, ran = 0;
  const say = (s: string) => {
    line?.dispose(); line = undefined; lcd.visible = !!s; ran = 0; if (!s) return;
    const c = document.createElement('canvas'), g = c.getContext('2d')!, font = "700 43px 'Doto', monospace";
    g.font = font; const len = Math.min(3900, g.measureText(s).width); wide = len > LCD.w - 12 ? len + 80 : 0;
    c.width = wide || LCD.w; c.height = LCD.h; g.font = font; g.textBaseline = 'middle'; g.fillStyle = g.strokeStyle = '#ffb52e'; g.lineWidth = 1.6; g.shadowColor = 'rgb(255 160 20/.7)'; g.shadowBlur = 7; g.fillText(s, 6, LCD.h / 2 + 1); g.strokeText(s, 6, LCD.h / 2 + 1); // a bit bolder than on the big player: it's read from further away
    line = new CanvasTexture(c); line.colorSpace = SRGBColorSpace; line.anisotropy = 8; line.wrapS = RepeatWrapping; line.repeat.x = wide ? LCD.w / wide : 1;
    lcdMat.map = line; lcdMat.needsUpdate = true;
  };

  // ---- The cassette ----
  const cass = new Group(), skin = sheet(1060, 651), hub = sheet(250, 250), pin = sheet(198, 158);
  const shellMat = keep(new MeshStandardMaterial({ roughness: 0.4, envMap })), shell = new Mesh(keep(new BoxGeometry(9.9, 0.8, 5.9)), shellMat); shell.castShadow = true;
  const over = (px: number, py: number, m: Mesh) => { m.position.x = (px / 1590 - 0.5) * CW; m.position.z = (py / 976 - 0.5) * CD; return m; };
  const hubMat = lit(hub.t), pinMat = lit(pin.t);
  const hubs = HUBS.map((x) => over(x, HUB_Y, flat(232 * U, 232 * U, hubMat, 0.45, 4))), pins = HUBS.map((x) => over(x + 2, HUB_Y - 23, flat(216 * U, 172 * U, pinMat, 0.48, 5)));
  cass.add(shell, flat(CW, CD, lit(skin.t), 0.42, 3), ...hubs, ...pins); cass.scale.setScalar(BIG); cass.visible = false;
  /** Paints the cassette in a tape's colour, with its title on the label. (No canvas filter: Safari has none.) */
  let shown: Track | undefined;
  const dress = (t: Track) => {
    if (!pics || shown === t) return; shown = t;
    const { h } = caseLook(t.i, t.title), a = (h * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
    const m = [0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928, 0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283, 0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072]; // CSS hue-rotate
    const turn = (g: CanvasRenderingContext2D, w: number, hh: number) => { const d = g.getImageData(0, 0, w, hh), p = d.data; for (let i = 0; i < p.length; i += 4) { const r = p[i], q = p[i + 1], b = p[i + 2]; p[i] = r * m[0] + q * m[1] + b * m[2]; p[i + 1] = r * m[3] + q * m[4] + b * m[5]; p[i + 2] = r * m[6] + q * m[7] + b * m[8]; } g.putImageData(d, 0, 0); };
    let g = skin.g; g.clearRect(0, 0, 1060, 651); g.drawImage(pics[1], 0, 0, 1060, 651); turn(g, 1060, 651);
    g.fillStyle = '#1c1b19'; g.textAlign = 'center'; g.textBaseline = 'middle'; words(g, t.title, "400 1px 'Indie Flower'", 46, 30, 570, 530, 92); skin.t.needsUpdate = true;
    g = hub.g; g.save(); g.clearRect(0, 0, 250, 250); g.translate(125, 125);
    const disc = (r: number, col: string) => { g.fillStyle = col; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); };
    disc(125, '#ebe4d8'); disc(88, '#171311'); g.fillStyle = '#ebe4d8'; for (let i = 0; i < 6; i++) { g.rotate(Math.PI / 3); g.fillRect(-12.5, -90, 25, 20); }
    g.restore(); turn(g, 250, 250); hub.t.needsUpdate = true;
    shellMat.color = new Color(`hsl(${h}, 60%, 16%)`);
  };

  let gone = false;
  const ready = Promise.all([deckUrl, cassetteUrl, keyUrl, spindleUrl].map(load)).then((p) => { if (gone) return; pics = p; pin.g.drawImage(p[3], 0, 0, 198, 158); pin.t.needsUpdate = true; drawDeck(); redraw(); }, () => {}); // without its pictures it's a plain dark box

  const side = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2), square = new Quaternion(), tip = new Quaternion(), Z = new Vector3(0, 0, 1);
  const a = new Vector3(), b = new Vector3(), d = new Vector3(), e = new Vector3();
  return {
    deck, cass, body, face, dress, say, ready,
    press(k?: Key) { if (k !== down) { down = k; drawDeck(); } },
    focus(k?: Key) { if (k !== focus) { focus = k; drawDeck(); } },
    /** The cassette on its way from its case (0) into the player (1). */
    place(c: number) {
      cass.visible = c > 0; if (!cass.visible) return;
      const out = ease(c / 0.42), go = ease((c - 0.36) / 0.64), D = deck.position;
      a.set(D.x + CASE_X + out * 8.5, D.y + 0.82 * BIG - 0.1 + ease((c - 0.16) / 0.34) * 7, D.z);
      if (go) { e.set(D.x + 0.0121 * DW, D.y + TALL - 0.3, D.z - 0.1489 * DEEP); curve(a, b.copy(a).add(d.set(1, 9, 0)), d.copy(e).setY(e.y + 9), e, go, cass.position); } else cass.position.copy(a);
      cass.quaternion.copy(side).slerp(square, ease((c - 0.4) / 0.45)).premultiply(tip.setFromAxisAngle(Z, 0.5 * Math.sin(Math.PI * clamp01((c - 0.1) / 0.5))));
      pins.forEach((p) => { p.visible = c >= 1; });
    },
    /** `by`: how far the reels turn, in radians; `dt`: seconds, for the display. */
    run(by: number, dt: number) { hubs.forEach((x) => { x.rotation.z += by; }); ran += dt; if (line && wide) line.offset.x = ((Math.max(0, ran - 2) * 85) / wide) % 1; },
    dispose() { gone = true; line?.dispose(); },
  };
}
