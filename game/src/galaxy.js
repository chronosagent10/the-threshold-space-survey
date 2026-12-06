// galaxy.js — the map: a drifting field of stars, three nebulae, and nine systems placed so a route across them
// is a real decision. Pure data plus painting; the navigation lives in ship.js.

import { W, H, C } from './palette.js';

/** Deterministic noise so the sky never crawls. */
export function rnd(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function bloom(ctx, x, y, r, inner, outer) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/**
 * Nine systems, spread across the map. `kind` drives how each is drawn, `reach` how much fuel it costs to jump
 * there, `gain` what the survey yields, and `note` is the line the log keeps.
 */
export const SYSTEMS = [
  { id: 'helios', name: 'Helios Gate', x: 376, y: 402, r: 26, kind: 'star', hue: '#ffd28a',
    reach: 0, gain: 0, note: 'Home dock. The last fuel you will buy at this price.', scanned: true },
  { id: 'vesper', name: 'Vesper', x: 490, y: 316, r: 20, kind: 'rock', hue: '#8fa6c4',
    reach: 12, gain: 14, note: 'Iron crust, no atmosphere. Cheap fuel ore in the south basin.' },
  { id: 'cygnus', name: 'Cygnus Drift', x: 470, y: 150, r: 34, kind: 'gas', hue: '#6fd0e8',
    reach: 18, gain: 26, note: 'A gas giant with a storm that never closes. Skim the outer band.' },
  { id: 'orison', name: 'Orison', x: 618, y: 236, r: 24, kind: 'ocean', hue: '#5fa8e0',
    reach: 22, gain: 38, note: 'Water world. Something down there is still transmitting.' },
  { id: 'tartarus', name: 'Tartarus', x: 600, y: 420, r: 22, kind: 'lava', hue: '#f08a5c',
    reach: 26, gain: 44, note: 'Tidally heated. The crust cracks on a nine-hour cycle.' },
  { id: 'pale', name: 'The Pale', x: 736, y: 330, r: 16, kind: 'ice', hue: '#d6ecff',
    reach: 30, gain: 52, note: 'A rogue moon, unlit. Its ice holds a sealed survey cache.' },
  { id: 'vault', name: 'Vault Nine', x: 742, y: 128, r: 30, kind: 'ringed', hue: '#c9a2e8',
    reach: 36, gain: 64, note: 'A ringed giant. The rings are wreckage, not rock.' },
  { id: 'eidolon', name: 'Eidolon', x: 862, y: 250, r: 20, kind: 'binary', hue: '#ffe0a0',
    reach: 44, gain: 78, note: 'Two stars in a fast orbit. Nothing here should be habitable.' },
  { id: 'threshold', name: 'The Threshold', x: 902, y: 430, r: 38, kind: 'anomaly', hue: '#63e0c0',
    reach: 52, gain: 120, note: 'The edge of the chart. Whatever is out here is why you came.' },
];


/** Which systems a jump can reach from a given one, by proximity on the chart. */
export function linksFrom(id) {
  const i = SYSTEMS.findIndex((s) => s.id === id);
  if (i < 0) return [];
  const a = SYSTEMS[i];
  return SYSTEMS
    .map((s, j) => ({ s, j }))
    .filter(({ j }) => j !== i)
    .map(({ s }) => ({ ...s, dist: Math.hypot(s.x - a.x, s.y - a.y) }))
    .filter((s) => s.dist < 300)
    .sort((p, q) => p.dist - q.dist);
}

export function paintSky(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, C.voidFar);
  g.addColorStop(0.5, C.voidMid);
  g.addColorStop(1, C.voidNear);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // three nebula washes, drifting very slowly
  const nebs = [
    [W * 0.22, H * 0.30, 420, C.nebulaA, 0.30],
    [W * 0.62, H * 0.72, 500, C.nebulaB, 0.24],
    [W * 0.86, H * 0.20, 380, C.nebulaC, 0.22],
  ];
  for (const [x, y, r, col, a] of nebs) {
    const drift = Math.sin(t * 0.06 + x) * 12;
    const ng = ctx.createRadialGradient(x + drift, y, r * 0.1, x + drift, y, r);
    ng.addColorStop(0, col);
    ng.addColorStop(0.55, col + '');
    ng.addColorStop(1, 'rgba(5,7,15,0)');
    ctx.globalAlpha = a;
    ctx.fillStyle = ng;
    ctx.beginPath();
    ctx.arc(x + drift, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // stars: three brightness classes
  for (let i = 0; i < 620; i++) {
    const x = rnd(i * 3.13) * W;
    const y = rnd(i * 7.71) * H;
    const cls = rnd(i * 11.3);
    const twinkle = 0.7 + Math.sin(t * (0.4 + rnd(i) * 1.6) + i) * 0.3;
    if (cls > 0.988) {
      ctx.globalAlpha = 0.95 * twinkle;
      ctx.fillStyle = rnd(i * 5.1) > 0.5 ? C.starWarm : C.starCool;
      ctx.beginPath();
      ctx.arc(x, y, 1.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.22 * twinkle;
      ctx.strokeStyle = C.starHot;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(x - 7, y); ctx.lineTo(x + 7, y);
      ctx.moveTo(x, y - 7); ctx.lineTo(x, y + 7);
      ctx.stroke();
    } else if (cls > 0.92) {
      ctx.globalAlpha = (0.5 + rnd(i * 4.4) * 0.4) * twinkle;
      ctx.fillStyle = C.starCool;
      ctx.beginPath();
      ctx.arc(x, y, 1.05, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalAlpha = (0.14 + rnd(i * 5.9) * 0.4) * twinkle;
      ctx.fillStyle = C.starHot;
      ctx.beginPath();
      ctx.arc(x, y, 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

/** Draw one system, with its body, its local light, and a name plate. */
export function paintSystem(ctx, sys, t, isCurrent, isTarget, hovered) {
  const { x, y, r, kind, hue } = sys;

  // a body-wide halo in the system's own colour
  bloom(ctx, x, y, r * 3.4, hexA(hue, isCurrent ? 0.30 : 0.15), 'rgba(0,0,0,0)');

  ctx.save();

  if (kind === 'star') {
    bloom(ctx, x, y, r * 5.2, hexA(hue, 0.42), 'rgba(255,190,90,0)');
    const core = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, r * 0.1, x, y, r);
    core.addColorStop(0, '#fffdf2');
    core.addColorStop(0.55, hue);
    core.addColorStop(1, '#c98a3a');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'gas' || kind === 'ringed') {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.08, x, y, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.35, hue);
    g.addColorStop(1, shade(hue, -0.55));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    // cloud bands
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    for (let i = 0; i < 7; i++) {
      const yy = y - r + (i + 0.5) * (r * 2 / 7);
      ctx.globalAlpha = 0.10 + rnd(i + x) * 0.14;
      ctx.fillStyle = i % 2 ? '#ffffff' : '#000000';
      ctx.beginPath();
      ctx.ellipse(x, yy, r * 1.05, r * 0.13, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    if (kind === 'ringed') {
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(-0.38);
      for (let i = 0; i < 4; i++) {
        ctx.globalAlpha = 0.28 - i * 0.05;
        ctx.strokeStyle = hue;
        ctx.lineWidth = 3.5 - i * 0.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * (1.55 + i * 0.16), r * (0.42 + i * 0.05), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  } else if (kind === 'binary') {
    for (const [dx, dy, rr, col] of [[-r * 0.5, 0, r * 0.72, '#fff3cf'], [r * 0.55, r * 0.2, r * 0.55, '#ffcf8a']]) {
      bloom(ctx, x + dx, y + dy, rr * 3, hexA(col, 0.35), 'rgba(0,0,0,0)');
      const g = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rr);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(1, col);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, rr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // rock, ice, lava, ocean, anomaly: a lit sphere
    const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.4, r * 0.06, x, y, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.3, hue);
    g.addColorStop(1, shade(hue, -0.68));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // surface detail
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    for (let i = 0; i < 26; i++) {
      const px = x + (rnd(i * 3.7 + x) - 0.5) * r * 2;
      const py = y + (rnd(i * 8.3 + y) - 0.5) * r * 2;
      const pr = 1.5 + rnd(i * 5.1) * r * 0.34;
      ctx.globalAlpha = 0.10 + rnd(i * 9.9) * 0.22;
      ctx.fillStyle = rnd(i + x) > 0.5 ? '#ffffff' : '#000000';
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;

    if (kind === 'anomaly') {
      ctx.save();
      ctx.translate(x, y);
      for (let i = 0; i < 3; i++) {
        ctx.rotate((t * 0.25 + i) * 1.1);
        ctx.globalAlpha = 0.5 - i * 0.12;
        ctx.strokeStyle = hue;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, r * (1.5 + i * 0.3), r * 0.35, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }
  }

  // selection / hover ring
  if (isCurrent) {
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = C.accent;
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.lineDashOffset = -t * 22;
    ctx.beginPath();
    ctx.arc(x, y, r + 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  } else if (isTarget || hovered) {
    ctx.globalAlpha = 0.8;
    ctx.strokeStyle = isTarget ? C.warn : C.accent;
    ctx.lineWidth = 2.2;
    const s = r + 12, arm = 10;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(x + sx * s, y + sy * s - sy * arm);
      ctx.lineTo(x + sx * s, y + sy * s);
      ctx.lineTo(x + sx * s - sx * arm, y + sy * s);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // name plate
  ctx.font = '600 12px "Courier New", monospace';
  ctx.fillStyle = sys.scanned ? C.text : C.textDim;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillText(sys.name.toUpperCase(), x, y + r + 20);
  if (sys.scanned) {
    ctx.font = '400 10px "Courier New", monospace';
    ctx.fillStyle = C.accent;
    ctx.fillText('SURVEYED', x, y + r + 34);
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  ctx.restore();
}

/** '#rrggbb' plus an alpha, as a css colour. */
export function hexA(hex, a) {
  const h = hex.replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${a})`;
}

/** Lighten (amt>0) or darken (amt<0) a hex colour. */
export function shade(hex, amt) {
  const h = hex.replace('#', '');
  let r = parseInt(h.slice(0, 2), 16);
  let g = parseInt(h.slice(2, 4), 16);
  let b = parseInt(h.slice(4, 6), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + 255 * amt)));
  r = f(r); g = f(g); b = f(b);
  return `rgb(${r},${g},${b})`;
}

/** The jump lanes, drawn only between systems close enough to jump. */
export function paintLanes(ctx, reachableIds) {
  for (let i = 0; i < SYSTEMS.length; i++) {
    const a = SYSTEMS[i];
    for (let j = i + 1; j < SYSTEMS.length; j++) {
      const b = SYSTEMS[j];
      const d = Math.hypot(b.x - a.x, b.y - a.y);
      if (d > 300) continue;
      const live = reachableIds && (reachableIds.includes(a.id) && reachableIds.includes(b.id));
      ctx.globalAlpha = live ? 0.20 : 0.07;
      ctx.strokeStyle = C.accent;
      ctx.lineWidth = live ? 1.2 : 0.8;
      ctx.setLineDash(live ? [] : [3, 7]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}