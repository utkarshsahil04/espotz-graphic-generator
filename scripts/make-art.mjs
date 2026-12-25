// Draws the original sample artwork (no names, no scores, no game characters).
// Run: npm run art. Name some designs to redraw only those: npm run art -- maidan dangal
import sharp from 'sharp';

const rng = seed => () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);

function noise(seed) {
  const r = rng(seed); const n = 64;
  const g = Array.from({ length: n * n }, r);
  const s = t => t * t * (3 - 2 * t);
  const at = (x, y) => g[((y % n) + n) % n * n + ((x % n) + n) % n];
  return (x, y) => {
    const xi = Math.floor(x), yi = Math.floor(y), u = s(x - xi), v = s(y - yi);
    const a = at(xi, yi) * (1 - u) + at(xi + 1, yi) * u, b = at(xi, yi + 1) * (1 - u) + at(xi + 1, yi + 1) * u;
    return a * (1 - v) + b * v;
  };
}

// Marching squares: map contour lines.
function contours(W, H, seed, scale, levels, step = 10) {
  const f = noise(seed);
  const val = (x, y) => f(x / scale, y / scale) * 0.72 + f(x / scale * 2.3 + 9, y / scale * 2.3) * 0.28;
  const nx = Math.ceil(W / step) + 1, ny = Math.ceil(H / step) + 1;
  const v = Array.from({ length: ny }, (_, j) => Array.from({ length: nx }, (_, i) => val(i * step, j * step)));
  return levels.map(L => {
    let d = '';
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const [a, b, c, e] = [v[j][i], v[j][i + 1], v[j + 1][i + 1], v[j + 1][i]];
      const p = [];
      const mix = (p0, p1) => (L - p0) / (p1 - p0);
      if (a < L !== b < L) p.push([(i + mix(a, b)) * step, j * step]);
      if (b < L !== c < L) p.push([(i + 1) * step, (j + mix(b, c)) * step]);
      if (c < L !== e < L) p.push([(i + mix(e, c)) * step, (j + 1) * step]);
      if (e < L !== a < L) p.push([i * step, (j + mix(a, e)) * step]);
      for (let k = 0; k + 1 < p.length; k += 2) d += `M${p[k][0].toFixed(1)} ${p[k][1].toFixed(1)}L${p[k + 1][0].toFixed(1)} ${p[k + 1][1].toFixed(1)}`;
    }
    return d;
  });
}

const svg = (W, H, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${body}</svg>`;

const band = H => ({ 1920: 120, 1350: 76, 1080: 64 })[H];

// 1. Drop Zone: a sun-bleached landing map with a flight path.
function dropZone(W, H) {
  const levels = Array.from({ length: 13 }, (_, i) => 0.2 + i * 0.05);
  const lines = contours(W, H, 41, 430, levels);
  const grid = [];
  for (let x = 90; x < W; x += 180) grid.push(`M${x} 0V${H}`);
  for (let y = 60; y < H; y += 180) grid.push(`M0 ${y}H${W}`);
  const zone = { x: W * 0.8, y: H * 0.12 };
  return svg(W, H, `
    <defs><linearGradient id="s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ecd9ae"/><stop offset="1" stop-color="#d6b57c"/></linearGradient>
    <radialGradient id="h"><stop offset="0" stop-color="#e4572e" stop-opacity=".5"/><stop offset="1" stop-color="#e4572e" stop-opacity="0"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#s)"/>
    ${lines.map((d, i) => `<path d="${d}" fill="none" stroke="#8a5a2b" stroke-width="${i % 4 === 0 ? 3 : 1.4}" opacity="${i % 4 === 0 ? 0.42 : 0.28}"/>`).join('')}
    <path d="${grid.join('')}" stroke="#5b3a1a" stroke-width="1" opacity=".16"/>
    <circle cx="${zone.x}" cy="${zone.y}" r="330" fill="url(#h)"/>
    ${[90, 170, 250].map(r => `<circle cx="${zone.x}" cy="${zone.y}" r="${r}" fill="none" stroke="#e4572e" stroke-width="${r === 170 ? 6 : 3}" opacity=".75"/>`).join('')}
    <path d="M-40 ${H * 0.3}L${W + 40} ${-H * 0.02}" stroke="#2b1d10" stroke-width="7" stroke-dasharray="34 22" opacity=".55"/>
    <path d="M0 ${H}V${H - band(H)}H${W}V${H}Z" fill="#2b1d10"/>
    <path d="M0 0H${W}V16H0Z" fill="#2b1d10"/>`);
}

// 2. Redline: speed slashes with print dots, like a torn race poster.
function redline(W, H) {
  const r = rng(7); let slashes = '', dots = '';
  for (let i = 0; i < 26; i++) {
    const y = r() * H * 1.3 - H * 0.1, t = 8 + r() ** 3 * 150, dark = r() > 0.55;
    slashes += `<path d="M-60 ${y}L${W + 60} ${y - W * 0.42}V${y - W * 0.42 + t}L-60 ${y + t * 0.35}Z" fill="${dark ? '#12070a' : ['#d3122e', '#f02a3c', '#8d0a1f'][i % 3]}" opacity="${dark ? 0.85 : 0.75}"/>`;
  }
  for (let y = 0; y < H; y += 20) for (let x = (y / 20 % 2) * 10; x < W; x += 20) {
    const k = Math.max(0, 1 - Math.hypot(x - W, y - H * 0.08) / (W * 0.95)) + Math.max(0, 1 - Math.hypot(x, y - H) / (W * 0.8));
    if (k > 0.06) dots += `<circle cx="${x}" cy="${y}" r="${(k * 9.5).toFixed(1)}"/>`;
  }
  return svg(W, H, `
    <defs><linearGradient id="v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0305" stop-opacity=".1"/><stop offset=".3" stop-color="#0b0305" stop-opacity=".62"/><stop offset="1" stop-color="#0b0305" stop-opacity=".78"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="#1c060b"/>${slashes}<g fill="#fff" opacity=".16">${dots}</g><rect width="${W}" height="${H}" fill="url(#v)"/>
    <path d="M0 ${H - 14}H${W}V${H}H0Z" fill="#f02a3c"/>`);
}

// 3. Glacier: faceted ice.
function glacier(W, H) {
  const r = rng(99), s = 180, nx = Math.ceil(W / s) + 2, ny = Math.ceil(H / s) + 2; let facets = '';
  const p = Array.from({ length: ny }, (_, j) => Array.from({ length: nx }, (_, i) => [(i - 0.5) * s + (r() - 0.5) * 120, (j - 0.5) * s + (r() - 0.5) * 120]));
  const tone = y => { const k = Math.min(1, Math.max(0, y / H + (r() - 0.5) * 0.34)); const m = (a, b) => Math.round(a + (b - a) * k); return `rgb(${m(214, 12)},${m(240, 58)},${m(247, 92)})`; };
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const [a, b, c, d] = [p[j][i], p[j][i + 1], p[j + 1][i + 1], p[j + 1][i]];
    for (const tri of [[a, b, c], [a, c, d]]) { const f = tone(tri[0][1] + 60); facets += `<path d="M${tri.map(q => q.map(n => n.toFixed(0)).join(' ')).join('L')}Z" fill="${f}" stroke="${f}"/>`; }
  }
  return svg(W, H, `<rect width="${W}" height="${H}" fill="#7fb6c9"/>${facets}`);
}

// 4. Voltage: a lightning strike over contour lines.
function voltage(W, H) {
  const r = rng(23), lines = contours(W, H, 12, 380, Array.from({ length: 10 }, (_, i) => 0.26 + i * 0.055));
  let beams = '', bolt = `M${W * 0.72} -20`, x = W * 0.72, y = -20;
  for (let i = 0; i < 9; i++) { const a = r() * W * 1.4 - W * 0.2, t = 30 + r() * 130; beams += `<path d="M${a} 0H${a + t}L${a + t - H * 0.5} ${H}H${a - H * 0.5}Z" fill="#3d5bff" opacity="${(0.08 + r() * 0.16).toFixed(2)}"/>`; }
  while (y < H) { y += H * (0.05 + r() * 0.06); x += (r() - 0.62) * 230; bolt += `L${x.toFixed(0)} ${y.toFixed(0)}`; }
  return svg(W, H, `
    <defs><linearGradient id="b" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#0b1238"/><stop offset=".55" stop-color="#141f8a"/><stop offset="1" stop-color="#060a24"/></linearGradient><filter id="g" x="-50%" width="200%"><feGaussianBlur stdDeviation="26"/></filter></defs>
    <rect width="${W}" height="${H}" fill="url(#b)"/>${beams}
    ${lines.map(d => `<path d="${d}" fill="none" stroke="#8ea2ff" stroke-width="1.6" opacity=".2"/>`).join('')}
    <path d="${bolt}" fill="none" stroke="#eaff3b" stroke-width="34" opacity=".5" filter="url(#g)"/><path d="${bolt}" fill="none" stroke="#f6ffb0" stroke-width="7" stroke-linejoin="bevel"/>
    <rect y="${H - 12}" width="${W}" height="12" fill="#eaff3b"/>`);
}

const chute = (x, y, k, a, b) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-70 0A70 62 0 0 1 70 0Q58 -14 46 0Q34 -14 23 0Q11 -14 0 0Q-11 -14 -23 0Q-34 -14 -46 0Q-58 -14 -70 0Z" fill="${a}"/><path d="M-23 0A24 62 0 0 1 23 0Q11 -14 0 0Q-11 -14 -23 0Z" fill="${b}"/><path d="M-70 0L-9 82M70 0L9 82M-23 0L-5 82M23 0L5 82" stroke="${a}" stroke-width="2.4"/><rect x="-15" y="82" width="30" height="26" fill="${b}"/></g>`;
function ridge(W, base, amp, step, seed) { const r = rng(seed); let d = `M-60 ${base}`; for (let x = -60, up = false; x < W + 420; x += step * (0.7 + r() * 0.6), up = !up) d += `L${x.toFixed(0)} ${(base - (up ? amp * (0.55 + r() * 0.45) : amp * r() * 0.22)).toFixed(0)}`; return d; }

// 5. Skyway: dusk sky, parachutes, folded-paper hills.
function skyway(W, H) {
  const hills = [['#3b3fa0', 0.2, 230], ['#2f6fb5', 0.14, 190], ['#1f8fb8', 0.085, 150]].map(([c, k, step], i) => `<path d="${ridge(W, H * (0.96 + i * 0.02), H * k, step, 31 + i * 7)}V${H + 9}H-60Z" fill="${c}"/>`).join('');
  return svg(W, H, `
    <defs><linearGradient id="k" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a1a86"/><stop offset=".42" stop-color="#1c4aa8"/><stop offset=".75" stop-color="#6b3f9e"/><stop offset="1" stop-color="#d9603f"/></linearGradient><radialGradient id="u" cx=".95" cy=".02" r=".6"><stop offset="0" stop-color="#ff9a4d" stop-opacity=".85"/><stop offset="1" stop-color="#ff9a4d" stop-opacity="0"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#k)"/><rect width="${W}" height="${H}" fill="url(#u)"/>
    <path d="M${W * 0.5} ${H * 0.03}L${W * 1.1} ${H * 0.5}H${-W * 0.1}Z" fill="#fff" opacity=".05"/><path d="M${W * 0.1} ${H * 0.22}L${W * 0.7} ${H * 0.75}H${-W * 0.5}Z" fill="#000" opacity=".08"/>
    ${chute(W * 0.52, H * 0.055, H > 1200 ? 0.8 : 0, '#ffd08a', '#f4601f')}${hills}`);
}

// 6. Summit: low sun behind layered peaks.
function summit(W, H) {
  const sun = { x: W / 2, y: H * 0.19 };
  const rays = Array.from({ length: 28 }, (_, i) => { const a = (i / 28) * Math.PI * 2, b = a + Math.PI / 28; const p = t => `${(sun.x + Math.cos(t) * 2400).toFixed(0)} ${(sun.y + Math.sin(t) * 2400).toFixed(0)}`; return `M${sun.x} ${sun.y}L${p(a)}L${p(b)}Z`; }).join('');
  const peaks = [['#7a2f63', 0.36, 0.17, 210], ['#54215a', 0.42, 0.13, 170], ['#35173f', 0.47, 0.09, 130]].map(([c, y, k, step], i) => `<path d="${ridge(W, H * y, H * k, step, 5 + i * 11)}V${H + 9}H-60Z" fill="${c}"/>`).join('');
  return svg(W, H, `
    <defs><linearGradient id="d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a1c5c"/><stop offset=".2" stop-color="#b23a5e"/><stop offset=".4" stop-color="#f08a3c"/></linearGradient><linearGradient id="n" x1="0" y1="0" x2="0" y2="1"><stop offset=".42" stop-color="#1c0b26" stop-opacity="0"/><stop offset="1" stop-color="#1c0b26"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#d)"/><path d="${rays}" fill="#ffd36b" opacity=".13"/><circle cx="${sun.x}" cy="${sun.y}" r="${H * 0.105}" fill="#ffd36b" opacity=".55"/><circle cx="${sun.x}" cy="${sun.y}" r="${H * 0.085}" fill="#ffe7a8"/>
    ${peaks}<rect width="${W}" height="${H}" fill="url(#n)"/>`);
}

// 7. Inkstorm: wet brush strokes. The top is the loud part, the list area stays calm.
function inkstorm(W, H) {
  const r = rng(64); let strokes = '', drops = '';
  const top = H * 0.42;
  for (let i = 0; i < 15; i++) {
    const y = r() * top * 1.25 - 40, x = r() * W - W * 0.35, len = W * (0.45 + r() * 0.8), t = 24 + r() * 100, c = ['#ff5a3c', '#19b3a6', '#0b3b3c', '#ffd9c9', '#0f7f7a'][i % 5];
    strokes += `<path d="M${x} ${y}Q${x + len * 0.5} ${y - 130 * (0.4 + r())} ${x + len} ${y - 60}" fill="none" stroke="${c}" stroke-width="${t}" opacity="${(0.55 + r() * 0.4).toFixed(2)}"/>`;
  }
  for (let i = 0; i < 90; i++) drops += `<circle cx="${(r() * W).toFixed(0)}" cy="${(r() ** 1.6 * H).toFixed(0)}" r="${(1 + r() ** 4 * 15).toFixed(1)}" fill="${['#ff5a3c', '#ffd9c9', '#19b3a6'][i % 3]}" opacity=".7"/>`;
  return svg(W, H, `
    <defs><filter id="i" x="-20%" y="-20%" width="140%" height="140%"><feTurbulence type="fractalNoise" baseFrequency=".006 .11" numOctaves="3" seed="8"/><feDisplacementMap in="SourceGraphic" scale="86" xChannelSelector="R" yChannelSelector="G"/></filter><linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset=".2" stop-color="#062b2d" stop-opacity="0"/><stop offset=".45" stop-color="#062b2d" stop-opacity=".94"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="#0a5553"/><g filter="url(#i)">${strokes}</g>${drops}<rect width="${W}" height="${H}" fill="url(#f)"/>`);
}

// 8. Marigold: garland flowers over diagonal cloth stripes.
function marigold(W, H) {
  let stripes = '', flowers = '';
  for (let x = -H; x < W; x += 108) stripes += `M${x} ${H}L${x + H * 0.6} 0H${x + H * 0.6 + 46}L${x + 46} ${H}Z`;
  const flower = (x, y, s, seed) => { const r = rng(seed); return [[1, 14, '#e07a06'], [0.76, 12, '#f59a0c'], [0.52, 10, '#ffc21a'], [0.28, 8, '#ffe07a']].map(([k, n, c]) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283 + r(); return `<ellipse cx="${(x + Math.cos(a) * s * k * 0.7).toFixed(1)}" cy="${(y + Math.sin(a) * s * k * 0.7).toFixed(1)}" rx="${(s * k * 0.36).toFixed(1)}" ry="${(s * k * 0.27).toFixed(1)}" transform="rotate(${(a * 57.3).toFixed(0)} ${(x + Math.cos(a) * s * k * 0.7).toFixed(1)} ${(y + Math.sin(a) * s * k * 0.7).toFixed(1)})" fill="${c}"/>`; }).join('')).join(''); };
  const s = W * 0.042, n = Math.floor(H / (s * 1.7));
  for (let i = 0; i <= n; i++) flowers += flower(-6 + Math.sin(i * 0.5) * 8, i * s * 1.7, s, i + 1) + flower(W + 6 + Math.sin(i * 0.5 + 2) * 8, i * s * 1.7, s, i + 90);
  return svg(W, H, `<defs><linearGradient id="m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#125c43"/><stop offset="1" stop-color="#08281c"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#m)"/><path d="${stripes}" fill="#fff" opacity=".035"/>${flowers}`);
}

// 9. Night Market: hanging bulbs over a dark lane, shutters glowing at the edges.
function nightMarket(W, H) {
  const r = rng(52); let bulbs = '', shutters = '', wire = '';
  for (let k = 0; k < 3; k++) {
    const y0 = H * (0.012 + k * 0.03), sag = H * (0.05 + k * 0.02); wire += `M-20 ${y0}Q${W * (0.35 + k * 0.18)} ${y0 + sag * 2} ${W + 20} ${y0 - 6}`;
    for (let i = 1; i < 13; i++) { const t = i / 13, x = -20 + (W + 40) * t, y = (1 - t) ** 2 * y0 + 2 * t * (1 - t) * (y0 + sag * 2) + t * t * (y0 - 6); bulbs += `<circle cx="${x.toFixed(0)}" cy="${(y + 14).toFixed(0)}" r="26" fill="#ffb648" opacity=".13"/><circle cx="${x.toFixed(0)}" cy="${(y + 14).toFixed(0)}" r="7" fill="#ffd08a" opacity=".6"/>`; }
  }
  for (let y = 0; y < H; y += 26) shutters += `M0 ${y}H${W}`;
  const signs = Array.from({ length: 9 }, (_, i) => { const w = 30 + r() * 60, h = 120 + r() * 220, x = i % 2 ? W - w * 0.7 : W * 0.16 + r() * 20, y = r() * H; return `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${w.toFixed(0)}" height="${h.toFixed(0)}" rx="10" fill="${['#ff3d81', '#27d5cc', '#ffb648'][i % 3]}" opacity=".5"/>`; }).join('');
  return svg(W, H, `<defs><filter id="b" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="58"/></filter><linearGradient id="n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b1140"/><stop offset="1" stop-color="#0d0718"/></linearGradient><linearGradient id="l" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="#ff3d81" stop-opacity=".55"/><stop offset="1" stop-color="#ff3d81" stop-opacity="0"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#n)"/><g filter="url(#b)">${signs}</g><path d="${shutters}" stroke="#000" stroke-width="5" opacity=".2"/><rect width="${W * 0.2}" height="${H}" fill="url(#l)"/><path d="${wire}" fill="none" stroke="#120818" stroke-width="4"/>${bulbs}`);
}

// 10. Sortie: a printed sun with halftone, plain on the right for the list.
function sortie(W, H) {
  let dots = '', rays = ''; const cx = W * 0.23, cy = H * 0.47;
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, b = a + Math.PI / 52, p = t => `${(cx + Math.cos(t) * 2400).toFixed(0)} ${(cy + Math.sin(t) * 2400).toFixed(0)}`; rays += `M${cx} ${cy}L${p(a)}L${p(b)}Z`; }
  for (let y = 0; y < H + 20; y += 22) for (let x = (y / 22 % 2) * 11; x < W; x += 22) { const k = Math.max(0, y / H - 0.42) * 1.5; if (k > 0.04) dots += `<circle cx="${x}" cy="${y}" r="${Math.min(12, k * 13).toFixed(1)}"/>`; }
  return svg(W, H, `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7a823"/><stop offset="1" stop-color="#ec5a24"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#s)"/><path d="${rays}" fill="#fff3c9" opacity=".2"/><g fill="#a82a16" opacity=".5">${dots}</g>`);
}

// 11. Final Call: an airline route map.
function finalCall(W, H) {
  const r = rng(17), stops = Array.from({ length: 15 }, () => [r() * W, r() * H]); let arcs = '', grid = '';
  for (let i = 0; i < 90; i++) { const x = (i % 9) * 140 - 20, y = Math.floor(i / 9) * 200; grid += `<path d="M${x} ${y}h10M${x + 5} ${y - 5}v10"/>`; }
  stops.forEach(([x, y], i) => { const [u, v] = stops[(i * 4 + 3) % 15]; const mx = (x + u) / 2 + (v - y) * 0.25, my = (y + v) / 2 - (u - x) * 0.25; arcs += `<path d="M${x.toFixed(0)} ${y.toFixed(0)}Q${mx.toFixed(0)} ${my.toFixed(0)} ${u.toFixed(0)} ${v.toFixed(0)}"/>`; });
  const plane = (x, y, a, k) => `<path transform="translate(${x} ${y}) rotate(${a}) scale(${k})" d="M0 -60C8 -60 11 -44 11 -28L70 14V28L11 10V44L28 58V68L0 60L-28 68V58L-11 44V10L-70 28V14L-11 -28C-11 -44 -8 -60 0 -60Z" fill="#ffd166"/>`;
  return svg(W, H, `<defs><linearGradient id="t" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0f6b74"/><stop offset="1" stop-color="#0a3c4c"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#t)"/><g stroke="#fff" stroke-width="2" opacity=".16">${grid}</g><g fill="none" stroke="#ffd166" stroke-width="3" stroke-dasharray="4 14" stroke-linecap="round" opacity=".7">${arcs}</g>${stops.map(([x, y]) => `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="9" fill="#0a3c4c" stroke="#ffd166" stroke-width="4"/>`).join('')}${plane(W * 0.9, H * 0.025 + 16, 62, H > 1500 ? 0.7 : 0.3)}`);
}

// 12. Late Edition: pink sports-paper stock with fibres and a fold.
function lateEdition(W, H) {
  const r = rng(88); let fibres = '';
  for (let i = 0; i < 900; i++) { const x = r() * W, y = r() * H, a = r() * 6.28, l = 6 + r() * 20; fibres += `M${x.toFixed(0)} ${y.toFixed(0)}l${(Math.cos(a) * l).toFixed(0)} ${(Math.sin(a) * l).toFixed(0)}`; }
  return svg(W, H, `<defs><linearGradient id="p" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffc9bf"/><stop offset="1" stop-color="#f7b3a8"/></linearGradient><linearGradient id="o" x1="0" y1="0" x2="0" y2="1"><stop offset=".485" stop-color="#7a2d22" stop-opacity="0"/><stop offset=".5" stop-color="#7a2d22" stop-opacity=".16"/><stop offset=".502" stop-color="#fff" stop-opacity=".3"/><stop offset=".52" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#p)"/><path d="${fibres}" stroke="#a9554a" stroke-width="1.3" opacity=".22"/><rect width="${W}" height="${H}" fill="url(#o)"/>`);
}

// 13. Coin-op: a pixel skyline with stars.
function coinOp(W, H) {
  const r = rng(29), s = 18; let stars = '', city = '', windows = '';
  for (let i = 0; i < 90; i++) stars += `<rect x="${Math.floor(r() * W / s) * s}" y="${Math.floor(r() * H / s) * s}" width="${i % 5 ? 6 : 12}" height="${i % 5 ? 6 : 12}"/>`;
  for (let x = 0; x < W;) { const w = (3 + Math.floor(r() * 5)) * s, h = (5 + Math.floor(r() * 16)) * s; city += `<rect x="${x}" y="${H - h}" width="${w}" height="${h}"/>`; for (let yy = H - h + s; yy < H; yy += s * 2) for (let xx = x + s; xx < x + w - s / 2; xx += s * 2) if (r() > 0.45) windows += `<rect x="${xx}" y="${yy}" width="9" height="9"/>`; x += w; }
  let bands = ''; ['#141a4a', '#1b2160', '#282a78', '#40318c', '#653a99', '#91459b'].forEach((c, i) => { const y = Math.floor((H * (i ? 0.3 + i * 0.12 : 0)) / s) * s; bands += `<rect y="${y}" width="${W}" height="${H - y}" fill="${c}"/>`; });
  return svg(W, H, `${bands}<g fill="#cfd6ff" opacity=".75">${stars}</g><g fill="#10143a">${city}</g><g fill="#ffd23f" opacity=".32">${windows}</g>`);
}

// 14. Downpour: monsoon rain and rings on standing water.
function downpour(W, H) {
  const r = rng(3); let rain = '', far = '', rings = '';
  for (let i = 0; i < 420; i++) { const x = r() * (W + 400), y = r() * H, l = 40 + r() * 130; const d = `M${x.toFixed(0)} ${y.toFixed(0)}l${(-l * 0.26).toFixed(0)} ${l.toFixed(0)}`; if (i % 4) far += d; else rain += d; }
  for (let i = 0; i < 26; i++) { const x = r() * W, y = H * (0.76 + r() * 0.24), k = 20 + r() * 90; rings += `<ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${k.toFixed(0)}" ry="${(k * 0.24).toFixed(0)}"/><ellipse cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" rx="${(k * 0.55).toFixed(0)}" ry="${(k * 0.13).toFixed(0)}"/>`; }
  return svg(W, H, `<defs><linearGradient id="r" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1b5a63"/><stop offset=".74" stop-color="#0b2f3b"/><stop offset=".745" stop-color="#14505a"/><stop offset="1" stop-color="#071f29"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#r)"/><path d="${far}" stroke="#9fe0dd" stroke-width="2" opacity=".22"/><path d="${rain}" stroke="#d8fbf7" stroke-width="4" stroke-linecap="round" opacity=".32"/><g fill="none" stroke="#9fe0dd" stroke-width="3" opacity=".3">${rings}</g>`);
}

// 15. Slipstream: pale air with fast coloured streaks at the angle of the rows.
function slipstream(W, H) {
  const r = rng(71); let s = '';
  for (let i = 0; i < 34; i++) { const x = r() * W * 1.7 - W * 0.1, y = r() * H, l = H * (0.08 + r() * 0.34), t = 6 + r() ** 2 * 74; s += `<path d="M${x.toFixed(0)} ${y.toFixed(0)}l${(-l * 0.42).toFixed(0)} ${l.toFixed(0)}h${t.toFixed(0)}l${(l * 0.42).toFixed(0)} ${(-l).toFixed(0)}Z" fill="${['#1746d1', '#8fb4ff', '#ff6a2b', '#ffffff', '#bcd1ff'][i % 5]}" opacity="${i % 5 === 0 || i % 5 === 2 ? 0.8 : 0.9}"/>`; }
  return svg(W, H, `<defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eaf1ff"/><stop offset="1" stop-color="#c9dafd"/></linearGradient><linearGradient id="q" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eaf1ff"/><stop offset=".22" stop-color="#eaf1ff" stop-opacity="0"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#a)"/>${s}<rect width="${W}" height="${H}" fill="url(#q)"/>`);
}

// 16. Strike: an old matchbox label. Red ink, rays, a scalloped frame, crossed matches and a striking strip.
function strike(W, H) {
  const r = rng(29), foot = band(H), top = H === 1920 ? 60 : 0, B = H - foot, cx = W / 2, cy = B * 0.42;
  let rays = '', scallops = '', wear = '', grit = '';
  for (let i = 0; i < 36; i++) { const a = (i / 36) * Math.PI * 2, d = Math.PI / 72; rays += `M${cx} ${cy.toFixed(0)}L${(cx + Math.cos(a - d) * 1900).toFixed(0)} ${(cy + Math.sin(a - d) * 1900).toFixed(0)}L${(cx + Math.cos(a + d) * 1900).toFixed(0)} ${(cy + Math.sin(a + d) * 1900).toFixed(0)}Z`; }
  for (let x = 0; x <= W; x += 36) scallops += `<circle cx="${x}" cy="${B - 8}" r="18"/><circle cx="${x}" cy="${top - 4}" r="18"/>`;
  for (let y = top; y <= B; y += 36) scallops += `<circle cx="-4" cy="${y}" r="18"/><circle cx="${W + 4}" cy="${y}" r="18"/>`;
  for (let i = 0; i < 420; i++) wear += `<circle cx="${(r() * W).toFixed(0)}" cy="${(r() * B).toFixed(0)}" r="${(0.6 + r() ** 3 * 4.4).toFixed(1)}"/>`;
  for (let i = 0; i < 1500; i++) grit += `M${(r() * W).toFixed(0)} ${(B + 14 + r() * foot).toFixed(0)}h${(1 + r() * 4).toFixed(1)}`;
  const match = (x, y, a, k) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})"><rect x="-7" y="0" width="14" height="330" fill="#f3d9a0"/><rect x="2" y="0" width="5" height="330" fill="#c79a55"/><path d="M0 -96C30 -58 34 -30 20 -6C12 8 -12 8 -20 -6C-34 -30 -16 -44 0 -96Z" fill="#ffd62e"/><path d="M0 -58C14 -36 16 -20 9 -6H-9C-16 -20 -8 -32 0 -58Z" fill="#fff3d6"/><ellipse cx="0" cy="8" rx="13" ry="20" fill="#0b3b3a"/></g>`;
  const k = H === 1920 ? 0.66 : 0.6, my = H === 1920 ? 278 : H === 1350 ? 112 : 76;
  return svg(W, H, `<rect width="${W}" height="${H}" fill="#c92617"/><path d="${rays}" fill="#dd4326" opacity=".75"/>${match(150, my + 60, -62, k)}${match(W - 150, my + 60, 62, k)}<g fill="#0b3b3a">${scallops}</g><g fill="none" stroke="#ffd62e" stroke-width="4"><rect x="24" y="${top + 24}" width="${W - 48}" height="${B - top - 52}" rx="4"/></g><g fill="#f0b9a0" opacity=".28">${wear}</g>${top ? `<rect width="${W}" height="${top}" fill="#0b3b3a"/>` : ''}<rect y="${B}" width="${W}" height="${foot}" fill="#3a2019"/><path d="${grit}" stroke="#7d4a38" stroke-width="3" opacity=".6"/>`);
}

// An original pilot, drawn as a cut-out picture layer. Transparent background.
const pilot = svg(900, 1600, `
  <defs><linearGradient id="v" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1c2b57"/><stop offset=".55" stop-color="#2f6fb5"/><stop offset="1" stop-color="#ffd98a"/></linearGradient><linearGradient id="j" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#31402f"/><stop offset=".5" stop-color="#5f7348"/><stop offset="1" stop-color="#28351f"/></linearGradient><linearGradient id="k" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#d8dbe2"/><stop offset=".45" stop-color="#ffffff"/><stop offset="1" stop-color="#8f97ab"/></linearGradient></defs>
  <path d="M60 1600C50 1180 90 930 250 850L330 800H570L650 850C810 930 850 1180 840 1600Z" fill="url(#j)"/>
  <path d="M60 1600C50 1180 90 930 250 850L300 820L270 1600Z" fill="#1f2a1c" opacity=".55"/><path d="M840 1600C850 1180 810 930 650 850L600 820L650 1600Z" fill="#1a2316" opacity=".5"/>
  <path d="M290 790H610L650 900L450 1010L250 900Z" fill="#2a2320"/><path d="M330 800H570L590 870L450 940L310 870Z" fill="#e8b34a"/>
  <path d="M250 860L340 830L420 1600H300ZM650 860L560 830L480 1600H600Z" fill="#2a2320"/><path d="M262 1120H638V1185H262ZM280 1370H620V1430H280Z" fill="#3b312c"/><rect x="396" y="1100" width="108" height="106" rx="16" fill="#d9a13a"/><rect x="420" y="1124" width="60" height="58" rx="8" fill="#3b312c"/>
  <path d="M130 1040l120 -34v96l-120 34Z" fill="#c8402a"/><path d="M150 1060l80 -22v20l-80 22ZM150 1096l80 -22v20l-80 22Z" fill="#ffe2a8"/>
  <path d="M450 130C640 130 740 270 740 450C740 560 715 660 660 740C600 815 300 815 240 740C185 660 160 560 160 450C160 270 260 130 450 130Z" fill="url(#k)"/>
  <path d="M450 130C478 130 500 133 522 139L500 330H400L378 139C400 133 422 130 450 130Z" fill="#c8402a"/>
  <path d="M206 420C206 340 300 300 450 300C600 300 694 340 694 420C694 540 640 590 450 590C260 590 206 540 206 420Z" fill="#1a1f33"/><path d="M228 422C228 356 312 322 450 322C588 322 672 356 672 422C672 526 622 568 450 568C278 568 228 526 228 422Z" fill="url(#v)"/>
  <path d="M262 410C270 366 330 346 400 342L330 552C284 540 258 480 262 410Z" fill="#fff" opacity=".34"/><path d="M430 340L470 340L400 566L364 562Z" fill="#fff" opacity=".2"/>
  <path d="M340 600H560L600 700L540 800H360L300 700Z" fill="#30364a"/><path d="M372 626H528L552 700L516 770H384L348 700Z" fill="#454d66"/><circle cx="450" cy="700" r="44" fill="#1e2333"/><circle cx="450" cy="700" r="25" fill="#e8b34a"/><path d="M476 742C500 860 570 860 604 960L560 980C530 900 450 880 436 744Z" fill="#22283a"/>
  <circle cx="176" cy="520" r="54" fill="#3a4157"/><circle cx="176" cy="520" r="26" fill="#c8402a"/><circle cx="724" cy="520" r="54" fill="#2a3044"/><circle cx="724" cy="520" r="26" fill="#a33320"/>`);

// 17. Maidan: evening at a cricket ground, with floodlights, a tree line and mown stripes.
function maidan(W, H) {
  const r = rng(52), horizon = H * 0.72; let trees = '', stripes = '', tufts = '';
  for (let x = -20; x < W + 40; x += 34) trees += `<circle cx="${x}" cy="${(horizon - r() * 34).toFixed(0)}" r="${(30 + r() * 34).toFixed(0)}"/>`;
  for (let i = 0; i < 14; i++) stripes += `<path d="M${W / 2 + (i - 7) * 46} ${horizon}L${W / 2 + (i - 7) * 230} ${H}H${W / 2 + (i - 6.5) * 230}L${W / 2 + (i - 6.5) * 46} ${horizon}Z"/>`;
  for (let i = 0; i < 500; i++) tufts += `M${(r() * W).toFixed(0)} ${(horizon + r() * (H - horizon)).toFixed(0)}l3 -9l3 9`;
  const tower = x => { let lamps = ''; for (let i = 0; i < 12; i++) lamps += `<circle cx="${x - 24 + (i % 4) * 16}" cy="${22 + Math.floor(i / 4) * 16}" r="6"/>`; return `<circle cx="${x}" cy="40" r="170" fill="url(#g)"/><path d="M${x - 5} 70L${x - 16} ${horizon}M${x + 5} 70L${x + 16} ${horizon}" stroke="#0b1f22" stroke-width="7"/><rect x="${x - 36}" y="10" width="72" height="58" rx="6" fill="#0b1f22"/><g fill="#fff6cf">${lamps}</g>`; };
  return svg(W, H, `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#12314a"/><stop offset=".55" stop-color="#2c5364"/><stop offset=".72" stop-color="#c9784a"/></linearGradient><radialGradient id="g"><stop offset="0" stop-color="#fff2b0" stop-opacity=".55"/><stop offset="1" stop-color="#fff2b0" stop-opacity="0"/></radialGradient></defs><rect width="${W}" height="${H}" fill="url(#s)"/>${tower(14)}${tower(W - 14)}<g fill="#0d2a24">${trees}<rect y="${horizon}" width="${W}" height="60"/></g><rect y="${horizon + 24}" width="${W}" height="${H - horizon - 24}" fill="#1c5a32"/><g fill="#24683a">${stripes}</g><path d="${tufts}" fill="none" stroke="#0f3f24" stroke-width="2" opacity=".6"/><rect y="${H - band(H)}" width="${W}" height="${band(H)}" fill="#0f3a24" opacity=".85"/>`);
}

// 18. Dangal: a fight bill, with a burst behind the two sides, bunting and marigold strings.
function dangal(W, H) {
  const r = rng(61), cy = H * (H === 1920 ? 0.34 : 0.34); let rays = '', flags = '', garland = '', dots = '';
  for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, d = Math.PI / 56; rays += `M${W / 2} ${cy}L${(W / 2 + Math.cos(a - d) * 2000).toFixed(0)} ${(cy + Math.sin(a - d) * 2000).toFixed(0)}L${(W / 2 + Math.cos(a + d) * 2000).toFixed(0)} ${(cy + Math.sin(a + d) * 2000).toFixed(0)}Z`; }
  for (let i = 0; i < 27; i++) { const x = i * 41; flags += `<path d="M${x} 0h34l-17 ${i % 2 ? 26 : 20}Z" fill="${['#ffd23c', '#0e6b5c', '#f07a1f'][i % 3]}"/>`; }
  for (const x of [14, W - 14]) for (let y = 20; y < H * 0.62; y += 30) garland += `<circle cx="${(x + Math.sin(y / 60) * 6).toFixed(0)}" cy="${y}" r="17" fill="${(y / 30) % 2 < 1 ? '#f59312' : '#ffc21a'}"/><circle cx="${(x + Math.sin(y / 60) * 6).toFixed(0)}" cy="${y}" r="7" fill="#c9620d"/>`;
  for (let i = 0; i < 1600; i++) dots += `<circle cx="${(r() * W).toFixed(0)}" cy="${(r() * H).toFixed(0)}" r="${(0.8 + r() * 1.6).toFixed(1)}"/>`;
  return svg(W, H, `<defs><radialGradient id="m" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="#b3231a"/><stop offset="1" stop-color="#4a0b10"/></radialGradient></defs><rect width="${W}" height="${H}" fill="url(#m)"/><path d="${rays}" fill="#ffd23c" opacity=".09"/><g fill="#f6e4bd" opacity=".14">${dots}</g><path d="M0 ${H}V${H - band(H) - 40}Q${W / 2} ${H - band(H) + 10} ${W} ${H - band(H) - 40}V${H}Z" fill="#2a0a0a"/>${flags}${garland}`);
}

// 19. First Show: a hand-painted hoarding sky with a low city, brush strokes and bulbs round the edge.
function firstShow(W, H) {
  const r = rng(47), base = H * 0.56; let strokes = '', city = '', bulbs = '';
  for (let i = 0; i < 70; i++) { const x = r() * W, y = r() * base, l = 80 + r() * 260; strokes += `<path d="M${x.toFixed(0)} ${y.toFixed(0)}q${(l / 2).toFixed(0)} ${(-20 - r() * 30).toFixed(0)} ${l.toFixed(0)} ${(-r() * 20).toFixed(0)}" stroke="${['#ffd47a', '#ff7a59', '#8c1d5c'][i % 3]}" stroke-width="${(10 + r() * 26).toFixed(0)}"/>`; }
  for (let x = 0; x < W;) { const w = 50 + r() * 90, h = 70 + r() * 220 * (Math.abs(x - W / 2) / (W / 2) + 0.2); city += `<rect x="${x.toFixed(0)}" y="${(base - h).toFixed(0)}" width="${w.toFixed(0)}" height="${(h + 200).toFixed(0)}"/>`; x += w; }
  for (let x = 16; x < W; x += 44) bulbs += `<circle cx="${x}" cy="16" r="8"/>`;
  for (let y = 60; y < base; y += 44) bulbs += `<circle cx="16" cy="${y}" r="8"/><circle cx="${W - 16}" cy="${y}" r="8"/>`;
  return svg(W, H, `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4b0f4f"/><stop offset=".3" stop-color="#c2285a"/><stop offset=".5" stop-color="#f58a3c"/><stop offset=".62" stop-color="#ffcf6b"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#s)"/><g fill="none" stroke-linecap="round" opacity=".3">${strokes}</g><circle cx="${W / 2}" cy="${base * 0.6}" r="${W * 0.36}" fill="#ffe6a8" opacity=".55"/><g fill="#3a0c34">${city}</g><rect y="${base + 160}" width="${W}" height="${H - base - 160}" fill="#2a0620"/><g fill="#fff3c4">${bulbs}</g>`);
}

// 20. Instant: a night at the arena, the kind of photo someone would really upload.
function instant(W, H) {
  const r = rng(90), mid = H === 1920 ? 420 : H === 1350 ? 230 : 110; let bokeh = '', crowd = '', confetti = '', beams = '';
  for (let i = 0; i < 90; i++) bokeh += `<circle cx="${(r() * W).toFixed(0)}" cy="${(r() * mid * 1.5).toFixed(0)}" r="${(6 + r() ** 2 * 44).toFixed(0)}" fill="${['#ffd27a', '#6fd6ff', '#ff6fa8', '#ffffff'][i % 4]}" opacity="${(0.08 + r() * 0.3).toFixed(2)}"/>`;
  for (const [x, a] of [[60, 26], [330, 8], [750, -8], [1020, -26]]) beams += `<path d="M${x} -20L${x + a * 14 - 90} ${mid * 2}H${x + a * 14 + 90}Z" fill="url(#b)"/>`;
  for (let row = 0; row < 3; row++) for (let x = -20; x < W + 30; x += 46) { const y = mid + 40 + row * 44 + r() * 26; crowd += `<circle cx="${(x + r() * 20).toFixed(0)}" cy="${y.toFixed(0)}" r="${20 + row * 4}" fill="${['#1b2146', '#131733', '#0b0e22'][row]}"/><rect x="${(x - 22).toFixed(0)}" y="${(y + 18).toFixed(0)}" width="64" height="${H}" fill="${['#1b2146', '#131733', '#0b0e22'][row]}"/>`; }
  for (let i = 0; i < 160; i++) confetti += `<rect x="${(r() * W).toFixed(0)}" y="${(r() * mid * 1.6).toFixed(0)}" width="7" height="16" transform-origin="center" fill="${['#ffd23f', '#ff5d8f', '#4cd7c8', '#ffffff'][i % 4]}" opacity=".85" style="transform-box:fill-box" transform="rotate(${(r() * 180).toFixed(0)})"/>`;
  return svg(W, H, `<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#101a4a"/><stop offset=".4" stop-color="#3b2a6e"/><stop offset="1" stop-color="#0b0e22"/></linearGradient><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".4"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><rect width="${W}" height="${H}" fill="url(#s)"/>${beams}${bokeh}${crowd}${confetti}`);
}

// 21. Last Stop: map paper with faint lines of a made-up metro running round the edges.
function lastStop(W, H) {
  let grid = '', stops = '';
  for (let x = 60; x < W; x += 120) grid += `M${x} 0V${H}`;
  for (let y = 60; y < H; y += 120) grid += `M0 ${y}H${W}`;
  const lines = [['#e5252f', `M-20 ${H * 0.2}H16L22 ${H * 0.2 + 60}V${H * 0.55}`], ['#0b4f9c', `M${W + 20} ${H * 0.12}H${W - 16}V${H * 0.7}L${W - 160} ${H - 20}H${W * 0.45}`], ['#12935a', `M22 ${H * 0.62}V${H * 0.86}L90 ${H - 14}H${W * 0.4}`], ['#f29b1d', `M${W * 0.6} -20L${W * 0.6 + 34} 12H${W - 90}L${W - 16} 86`]];
  for (const [x, y, c] of [[22, H * 0.34, '#e5252f'], [W - 16, H * 0.3, '#0b4f9c'], [W - 16, H * 0.56, '#0b4f9c'], [22, H * 0.74, '#12935a'], [W * 0.62, H - 20, '#0b4f9c']]) stops += `<circle cx="${x}" cy="${y.toFixed(0)}" r="13" fill="#fff" stroke="${c}" stroke-width="7"/>`;
  return svg(W, H, `<rect width="${W}" height="${H}" fill="#f1ede2"/><path d="${grid}" stroke="#8b93a5" stroke-width="1" opacity=".18"/><path d="M-20 ${H * 0.9}C${W * 0.3} ${H * 0.84} ${W * 0.6} ${H * 0.98} ${W + 20} ${H * 0.9}" fill="none" stroke="#9fd0e8" stroke-width="44" opacity=".55"/>${lines.map(([c, d]) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="14" stroke-linejoin="round" opacity=".85"/>`).join('')}${stops}`);
}

// 22. Chai Bill: a tea stall table, with plank grain, wet rings and a glass of chai seen from above.
function chaiBill(W, H) {
  const r = rng(12); let planks = '', grain = '', rings = '', crumbs = '';
  for (let x = 0, i = 0; x < W; x += 216, i++) planks += `<rect x="${x}" width="214" height="${H}" fill="${['#8a5230', '#7c4829', '#935a36', '#80492a', '#8d5432'][i % 5]}"/>`;
  for (let i = 0; i < 240; i++) { const x = r() * W, y = r() * H; grain += `M${x.toFixed(0)} ${y.toFixed(0)}q${(r() * 14 - 7).toFixed(0)} ${(40 + r() * 80).toFixed(0)} ${(r() * 8 - 4).toFixed(0)} ${(90 + r() * 180).toFixed(0)}`; }
  for (let i = 0; i < 7; i++) rings += `<circle cx="${(W * 0.76 + r() * W * 0.24).toFixed(0)}" cy="${(H * 0.45 + r() * H * 0.45).toFixed(0)}" r="${(46 + r() * 34).toFixed(0)}"/>`;
  for (let i = 0; i < 60; i++) crumbs += `<circle cx="${(W * 0.76 + r() * W * 0.24).toFixed(0)}" cy="${(r() * H).toFixed(0)}" r="${(1 + r() * 4).toFixed(1)}"/>`;
  const gx = W - 130, gy = H * 0.64;
  const cup = `<circle cx="${gx + 16}" cy="${gy + 20}" r="112" fill="#000" opacity=".28"/><circle cx="${gx}" cy="${gy}" r="112" fill="#e8ded0"/><circle cx="${gx}" cy="${gy}" r="96" fill="#f7f1e6"/><circle cx="${gx}" cy="${gy}" r="72" fill="#d9cdb8"/><circle cx="${gx}" cy="${gy}" r="62" fill="#b9773f"/><path d="M${gx - 34} ${gy - 18}q30 -30 66 -10" stroke="#e7b98a" stroke-width="9" fill="none" stroke-linecap="round"/>`;
  return svg(W, H, `<defs><radialGradient id="v" cx=".5" cy=".4" r=".8"><stop offset=".5" stop-color="#2a1308" stop-opacity="0"/><stop offset="1" stop-color="#2a1308" stop-opacity=".55"/></radialGradient></defs>${planks}<path d="${grain}" fill="none" stroke="#4d2611" stroke-width="2.5" opacity=".45"/><g fill="none" stroke="#3b1c0b" stroke-width="6" opacity=".25">${rings}</g><g fill="#f3dcae" opacity=".55">${crumbs}</g><rect width="${W}" height="${H}" fill="url(#v)"/>${cup}`);
}

// A second original cut-out: a player in a hoodie and headset lifting a cup. Transparent background.
const champion = svg(900, 1600, `
  <defs><linearGradient id="h" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0e5a63"/><stop offset=".5" stop-color="#1794a0"/><stop offset="1" stop-color="#0c4a52"/></linearGradient><linearGradient id="c" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b9791a"/><stop offset=".4" stop-color="#ffe08a"/><stop offset="1" stop-color="#c98a1f"/></linearGradient></defs>
  <path d="M150 1600C140 1220 150 1010 250 900L360 850H540L650 900C750 1010 760 1220 750 1600Z" fill="url(#h)"/>
  <path d="M250 900C170 860 110 720 150 470L250 450C240 640 280 760 360 850ZM650 900C730 860 790 720 750 470L650 450C660 640 620 760 540 850Z" fill="url(#h)"/>
  <path d="M340 870Q450 990 560 870L540 850H360Z" fill="#083a40"/><path d="M420 960V1140M480 960V1140" stroke="#f6e7c4" stroke-width="12" stroke-linecap="round"/><path d="M300 1330H600L640 1480H260Z" fill="#0a454d"/>
  <path d="M390 760H510V880Q450 920 390 880Z" fill="#a8683f"/><ellipse cx="450" cy="660" rx="120" ry="145" fill="#c1804f"/>
  <path d="M322 660C300 520 370 470 470 480C560 488 610 560 578 668C560 610 540 585 520 570C460 610 380 610 340 590Z" fill="#1c120e"/>
  <path d="M384 668h42M474 668h42" stroke="#1c120e" stroke-width="12" stroke-linecap="round"/><path d="M404 736Q450 772 496 736" stroke="#6d2f1c" stroke-width="10" fill="none" stroke-linecap="round"/>
  <path d="M318 660C300 420 600 420 582 660" stroke="#20222c" stroke-width="30" fill="none"/><rect x="286" y="620" width="62" height="110" rx="26" fill="#e2483d"/><rect x="552" y="620" width="62" height="110" rx="26" fill="#e2483d"/><path d="M318 720Q330 800 408 786" stroke="#20222c" stroke-width="12" fill="none"/><circle cx="414" cy="786" r="14" fill="#20222c"/>
  <circle cx="200" cy="440" r="60" fill="#c1804f"/><circle cx="700" cy="440" r="60" fill="#c1804f"/>
  <path d="M230 120H670C660 300 580 400 480 420V470H540L570 520H330L360 470H420V420C320 400 240 300 230 120Z" fill="url(#c)"/><path d="M238 150H150C150 260 210 320 300 330M662 150H750C750 260 690 320 600 330" stroke="url(#c)" stroke-width="30" fill="none"/><path d="M290 150C300 250 340 320 390 350" stroke="#fff3c4" stroke-width="18" fill="none" stroke-linecap="round" opacity=".8"/>`);

const rowBlade = svg(1960, 128, `<path d="M44 0H1960L1916 128H0Z" fill="#fff"/><path d="M1716 0H1744L1700 128H1672Z" fill="#fff" opacity="0"/>`);

// Naming designs leaves every other file exactly as it was.
const only = process.argv.slice(2), wanted = name => !only.length || only.includes(name);
const jobs = [];
for (const [name, draw] of Object.entries({ 'drop-zone': dropZone, redline, glacier, voltage, skyway, summit, inkstorm, marigold, 'night-market': nightMarket, sortie, 'final-call': finalCall, 'late-edition': lateEdition, 'coin-op': coinOp, downpour, slipstream, strike, maidan, dangal, 'first-show': firstShow, instant, 'last-stop': lastStop, 'chai-bill': chaiBill })) {
  if (!wanted(name)) continue;
  for (const [format, W, H] of [['story', 1080, 1920], ['portrait', 1080, 1350], ['square', 1080, 1080]]) {
    const img = Buffer.from(draw(W, H));
    jobs.push(sharp(img).webp({ quality: 88 }).toFile(`public/art/${name}-${format}.webp`));
    if (name === 'redline') jobs.push(sharp(img).png({ compressionLevel: 9 }).toFile(`samples/practice-${{ story: 'story-1080x1920', portrait: 'post-1080x1350', square: 'post-1080x1080' }[format]}.png`));
  }
}
if (wanted('champion')) jobs.push(sharp(Buffer.from(champion)).webp({ quality: 90 }).toFile('public/art/champion.webp'));
if (wanted('row-blade')) jobs.push(sharp(Buffer.from(rowBlade)).png().toFile('samples/practice-row-bar.png'), sharp(Buffer.from(rowBlade)).png().toFile('public/art/row-blade.png'));
if (wanted('pilot')) jobs.push(sharp(Buffer.from(pilot)).webp({ quality: 90 }).toFile('public/art/pilot.webp'), sharp(Buffer.from(pilot)).png({ compressionLevel: 9 }).toFile('samples/practice-picture.png'));
await Promise.all(jobs);
console.log(`Wrote ${jobs.length} images`);
