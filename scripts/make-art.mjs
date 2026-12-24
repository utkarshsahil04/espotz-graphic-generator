// Draws the original sample artwork (no names, no scores, no game characters).
// Run: npm run art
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

const rowBlade = svg(1960, 128, `<path d="M44 0H1960L1916 128H0Z" fill="#fff"/><path d="M1716 0H1744L1700 128H1672Z" fill="#fff" opacity="0"/>`);

const jobs = [];
for (const [name, draw] of Object.entries({ 'drop-zone': dropZone, redline, glacier, voltage, skyway, summit, inkstorm, marigold })) {
  for (const [format, W, H] of [['story', 1080, 1920], ['portrait', 1080, 1350], ['square', 1080, 1080]]) {
    const img = Buffer.from(draw(W, H));
    jobs.push(sharp(img).webp({ quality: 88 }).toFile(`public/art/${name}-${format}.webp`));
    if (name === 'redline') jobs.push(sharp(img).png({ compressionLevel: 9 }).toFile(`samples/practice-${{ story: 'story-1080x1920', portrait: 'post-1080x1350', square: 'post-1080x1080' }[format]}.png`));
  }
}
jobs.push(sharp(Buffer.from(rowBlade)).png().toFile('samples/practice-row-bar.png'), sharp(Buffer.from(rowBlade)).png().toFile('public/art/row-blade.png'));
await Promise.all(jobs);
console.log(`Wrote ${jobs.length} images`);
