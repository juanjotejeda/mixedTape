// The wooden floor every view lies on: the boxes use it as a 3D texture, the pile, the grid and the phone's stack as a background.
/** Six oak boards, 1024 × 1024, repeating. Always the same boards. */
export function oak() {
  let seed = 77; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d')!;
  for (let i = 0; i < 6; i++) {
    const h = 1024 / 6, y = i * h; g.fillStyle = ['#6a4830', '#64432c', '#704e35', '#5f3f29'][Math.floor(rnd() * 4)]; g.fillRect(0, y, 1024, h);
    for (let k = 0; k < 60; k++) { g.strokeStyle = `rgba(50,25,8,${rnd() * 0.16})`; g.lineWidth = 1 + rnd() * 2; const yy = y + rnd() * h, a = rnd() * 8; g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(307, yy + a, 614, yy - a, 1024, yy); g.stroke(); }
    g.fillStyle = 'rgba(24,11,4,.6)'; g.fillRect(0, y, 1024, 3); g.fillRect((i * 389) % 1024, y, 3, h);
  }
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${rnd() * 0.06})`; g.fillRect(rnd() * 1024, rnd() * 1024, 1 + rnd() * 30, 1 + rnd()); }
  return c;
}

/** Hands the floor to the stylesheet as --wood, in the warm light the boxes stand in. */
export function layFloor() {
  const root = document.documentElement; if (root.style.getPropertyValue('--wood')) return;
  const c = oak(), g = c.getContext('2d')!;
  g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgb(255 207 160)'; g.fillRect(0, 0, 1024, 1024);
  g.globalCompositeOperation = 'lighter'; g.fillStyle = 'rgb(16 8 4)'; g.fillRect(0, 0, 1024, 1024);
  root.style.setProperty('--wood', `url(${c.toDataURL('image/jpeg', 0.85)})`);
}
