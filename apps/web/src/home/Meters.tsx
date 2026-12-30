// The two dials: a drawn VU meter each, the needles following how loud the left and the right side of the music are.
import { useEffect, useRef } from 'react';
import type { usePlayer } from '../tape/common';
import { angleOf, dbOf, REST } from './needle';

const K = '#241c12', R = '#b3170f', R0 = 152; // ink, red, the scale's radius; the needle turns round 166,246
const at = (deg: number, r: number) => [166 + r * Math.sin((deg * Math.PI) / 180), 246 - r * Math.cos((deg * Math.PI) / 180)].map((n) => n.toFixed(1)).join(' ');
const arc = (a: number, b: number, r: number) => `M${at(a, r)}A${r} ${r} 0 0 1 ${at(b, r)}`;
const ticks = (l: number[], a: number, b: number) => l.map((d) => `M${at(d, a)}L${at(d, b)}`).join('');
const BIG: [number, string][] = [[-45, '40'], [-36, '30'], [-27, '20'], [-14, '10'], [-7, '7'], [-1, '5'], [5, '3'], [15, '0'], [30, '3'], [43, '5']];
const FINE = [-45, -33, -21, -9, 3, 15];
const Num = ({ d, r, s, c, w, t }: { d: number; r: number; s: number; c: string; w: number; t: string | number }) => { const [x, y] = at(d, r).split(' '); return <text x={x} y={y} transform={`rotate(${(d * 0.8).toFixed(1)} ${x} ${y})`} textAnchor="middle" fill={c} style={{ font: `${w} ${s}px Inter,sans-serif` }}>{t}</text>; };

function Dial({ first, needle }: { first?: boolean; needle: (el: SVGGElement | null, i: number) => void }) {
  const turn = `rotate(${REST} 166 246)`;
  return <svg viewBox="0 0 332 194">
    {first && <defs>
      <linearGradient id="mfr" x2="0" y2="1"><stop offset="0" stopColor="#9b9ea3" /><stop offset=".08" stopColor="#3a3c40" /><stop offset=".5" stopColor="#1c1d1f" /><stop offset=".92" stopColor="#2c2e31" /><stop offset="1" stopColor="#77797d" /></linearGradient>
      <linearGradient id="mlip" x2="0" y2="1"><stop offset="0" stopColor="#0a0a0b" /><stop offset=".6" stopColor="#4a4c50" /><stop offset="1" stopColor="#c3c5c9" /></linearGradient>
      <radialGradient id="mface" cx=".5" cy=".95" r=".95"><stop offset="0" stopColor="#fff0c4" /><stop offset=".5" stopColor="#f6dfa8" /><stop offset="1" stopColor="#cfa968" /></radialGradient>
      <linearGradient id="mtop" x2="0" y2="1"><stop offset="0" stopColor="#3a2408" stopOpacity=".6" /><stop offset="1" stopColor="#3a2408" stopOpacity="0" /></linearGradient>
      <linearGradient id="mgl" x2=".75" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".22" /><stop offset="1" stopColor="#fff" stopOpacity=".03" /></linearGradient>
      <clipPath id="mcl"><rect x="21" y="21" width="290" height="152" rx="3" /></clipPath></defs>}
    <rect width="332" height="194" rx="7" fill="url(#mfr)" /><rect x="5" y="5" width="322" height="184" rx="5" fill="none" stroke="#000" strokeOpacity=".55" strokeWidth="2" />
    <rect x="13" y="13" width="306" height="168" rx="5" fill="url(#mlip)" /><rect x="17" y="17" width="298" height="160" rx="4" fill="#0b0a08" />
    <g clipPath="url(#mcl)"><rect x="21" y="21" width="290" height="152" fill="url(#mface)" />
      <g fill="none" stroke={K}><path d={arc(-45, 15, R0)} strokeWidth="2" /><path d={arc(15, 45, R0 + 2)} stroke={R} strokeWidth="6" />
        <path d={ticks(BIG.slice(0, 7).map(([d]) => d), R0, R0 + 13)} strokeWidth="1.9" /><path d={ticks([15, 30, 43], R0, R0 + 14)} stroke={R} strokeWidth="1.9" />
        <path d={ticks([-41, -32, -23, -20, -17, -10.5, -4, 2, 8, 11.5], R0, R0 + 8)} strokeWidth="1.1" /><path d={ticks([20, 25, 34.5, 39], R0, R0 + 10)} stroke={R} strokeWidth="1.2" />
        <path d={arc(-45, 15, R0 - 7) + ticks(FINE, R0 - 7, R0 - 12)} strokeWidth=".9" /></g>
      {BIG.map(([d, t]) => <Num key={d} d={d} r={R0 + 19} s={15} c={d < 15 ? K : R} w={600} t={t} />)}{FINE.map((d, i) => <Num key={d} d={d} r={R0 - 21} s={8} c={K} w={500} t={i * 20} />)}
      <text x="38" y="56" textAnchor="middle" fill={K} style={{ font: '500 20px Inter,sans-serif' }}>−</text><text x="294" y="56" textAnchor="middle" fill={R} style={{ font: '500 20px Inter,sans-serif' }}>+</text><text x="166" y="156" textAnchor="middle" fill={K} style={{ font: '600 20px Inter,sans-serif' }}>dB</text>
      <g transform="translate(4 5)" opacity=".22"><g ref={(el) => needle(el, 0)} transform={turn}><path d="M165 246L165.600 80H166.400L167 246Z" stroke="#000" strokeWidth="2" /></g></g>
      <g ref={(el) => needle(el, 1)} transform={turn}><path d="M164.400 246L165.500 78H166.500L167.600 246Z" fill="#15110c" /></g>
      <rect x="21" y="21" width="290" height="24" fill="url(#mtop)" /><path d="M21 21H206L138 173H21Z" fill="url(#mgl)" /></g>
  </svg>;
}

export function Meters({ player }: { player: ReturnType<typeof usePlayer> }) {
  const parts = useRef<(SVGGElement | null)[]>([]), now = useRef([REST, REST]), usual = useRef([-6, -6]), { sounding, levels } = player;
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let raf = 0, last = performance.now();
    const draw = (t: number) => {
      const dt = Math.min(100, t - last); last = t;
      // Phones can't measure the sound without risking silence (sound.ts), so there the needles sway in time with a steady beat.
      const got = sounding ? levels() ?? [0, 0.6].map((late) => 0.09 + 0.2 * Math.abs(Math.sin(t / 270 + late)) ** 3) : [0, 0];
      let still = true;
      got.forEach((l, i) => {
        // Today's music is pressed flat, so a true needle hardly stirs: the beat is shown bigger, round the song's own level.
        const db = dbOf(l); if (l > 0.005) usual.current[i] += (db - usual.current[i]) * (1 - Math.exp(-dt / 1500));
        const mid = usual.current[i], to = l > 0.005 ? angleOf(l, mid + (db - mid) * 2.3) : REST, from = now.current[i], v = from + (to - from) * (1 - Math.exp(-dt / (to > from ? 45 : 130))); // quick up, slower down, like a real one
        now.current[i] = v; if (Math.abs(v - to) > 0.05) still = false;
        for (const el of parts.current.slice(i * 2, i * 2 + 2)) el?.setAttribute('transform', `rotate(${v.toFixed(2)} 166 246)`);
      });
      raf = sounding || !still ? requestAnimationFrame(draw) : 0;
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [sounding]); // eslint-disable-line react-hooks/exhaustive-deps
  return <div className="hm-meters" aria-hidden="true">{[0, 1].map((i) => <Dial key={i} first={!i} needle={(el, part) => { parts.current[i * 2 + part] = el; }} />)}</div>;
}
