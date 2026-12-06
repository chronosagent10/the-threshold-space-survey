// main.js — the loop and the rules of play.
//
// One run of the survey: nine systems, 100 fuel, and a ship that wears with every jump. Jumping costs fuel by
// distance and by how deep the target is; arriving banks the system's survey value (full on a first visit, a
// quarter on a re-survey) and adds a line to the log. Fuel is not replenished, so the route is the game: you
// cannot see all nine unless you spend well.

import { W, H, C } from './palette.js';
import { SYSTEMS, paintSky, paintLanes, paintSystem, linksFrom, hexA } from './galaxy.js';
import { createShip, beginJump, arrive, paintShip, jumpCost, shipPos } from './ship.js';
import { paintInstruments, paintLog, paintJumpPanel, paintDiscovery, paintHint } from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
canvas.width = W;
canvas.height = H;

const ship = createShip();

let hoveredId = null;
let mouse = { x: -999, y: -999 };
let discovery = { text: '', gain: 0, alpha: 0 };
let titleAlpha = 1;

const hint = 'CLICK A SYSTEM IN RANGE TO JUMP. SURVEY ALL NINE BEFORE THE FUEL RUNS OUT.';

/** Systems the ship can jump to now, with cost and availability. */
function options() {
  return linksFrom(ship.at).map((s) => {
    const j = jumpCost(ship, s.id);
    return { id: s.id, name: s.name, cost: j.cost, ok: j.ok, why: j.why };
  });
}

function systemAt(mx, my) {
  return SYSTEMS.find((s) => Math.hypot(mx - s.x, my - s.y) < s.r + 26);
}

function tryJump(id) {
  if (ship.flying) return;
  const cost = beginJump(ship, id);
  if (cost === null) {
    const j = jumpCost(ship, id);
    setStatus(j.why || 'That jump cannot be made.');
    return;
  }
  setStatus(`Burning ${cost} fuel for ${SYSTEMS.find((s) => s.id === id).name}.`);
}

function setStatus(text) {
  if (status) status.textContent = text;
}

function onArrive() {
  const res = arrive(ship);
  const sys = SYSTEMS.find((s) => s.id === ship.at);
  discovery = { text: res.first ? sys.note : `Re-survey of ${sys.name}.`, gain: res.gain, alpha: 1 };
  setStatus(`${sys.name}: ${res.first ? 'survey complete' : 're-surveyed'}, +${res.gain} credits.`);
}

const pointerPos = (e) => {
  const r = canvas.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
};

canvas.addEventListener('mousemove', (e) => {
  mouse = pointerPos(e);
  const s = systemAt(mouse.x, mouse.y);
  hoveredId = s ? s.id : null;
  canvas.style.cursor = s && !ship.flying ? 'pointer' : 'default';
});

canvas.addEventListener('click', (e) => {
  mouse = pointerPos(e);
  if (titleAlpha > 0) { titleAlpha = 0; return; }
  const s = systemAt(mouse.x, mouse.y);
  if (s) return tryJump(s.id);
  // clicking a row in the jump panel
  const opts = options();
  const px = W - 386 - 26, py = H - 196 - 22;
  if (mouse.x > px && mouse.x < px + 386 && mouse.y > py + 34 && mouse.y < py + 34 + opts.length * 24) {
    const idx = Math.floor((mouse.y - (py + 34)) / 24);
    if (opts[idx]) tryJump(opts[idx].id);
  }
});

canvas.addEventListener('touchstart', (e) => {
  if (!e.touches.length) return;
  const p = pointerPos(e.touches[0]);
  mouse = p;
  if (titleAlpha > 0) { titleAlpha = 0; return; }
  const s = systemAt(p.x, p.y);
  if (s) tryJump(s.id);
  e.preventDefault();
}, { passive: false });

const t0 = performance.now();
let t = 0;
let last = 0;

function frame(now) {
  t = (now - t0) / 1000;
  const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
  last = now;

  // flight clock
  if (ship.flying) {
    ship.t += dt;
    ship.thrust = Math.min(1, ship.t / 0.25);
    if (ship.t >= ship.dur) {
      ship.thrust = 0.4;
      onArrive();
    }
  }
  if (ship.glow > 0) ship.glow = Math.max(0, ship.glow - dt * 0.8);
  if (discovery.alpha > 0 && !ship.flying) discovery.alpha = Math.max(0, discovery.alpha - dt * 0.35);
  if (titleAlpha > 0) titleAlpha = Math.max(0, titleAlpha - dt * 0.9);

  ctx.clearRect(0, 0, W, H);
  paintSky(ctx, t);

  // lanes only between systems in reach of each other
  paintLanes(ctx, null);

  const opts = options();
  const reachableIds = opts.filter((o) => o.ok).map((o) => o.id);

  // the fuel range: a ring at the jump limit, and a vector to each system in reach
  if (!ship.flying) {
    const here = SYSTEMS.find((q) => q.id === ship.at);
    // range ring at the 300-unit jump limit
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.strokeStyle = C.accent;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([10, 12]);
    ctx.lineDashOffset = -t * 10;
    ctx.beginPath();
    ctx.arc(here.x, here.y, 300, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // a soft fill inside the ring
    const bg = ctx.createRadialGradient(here.x, here.y, 20, here.x, here.y, 300);
    bg.addColorStop(0, 'rgba(99,224,192,0.055)');
    bg.addColorStop(1, 'rgba(99,224,192,0)');
    ctx.globalAlpha = 1;
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(here.x, here.y, 300, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // trajectory vectors with a fuel badge on each
    for (const o of opts) {
      if (!o.ok) continue;
      const to = SYSTEMS.find((q) => q.id === o.id);
      const hot = hoveredId === o.id;
      ctx.save();
      ctx.globalAlpha = hot ? 0.85 : 0.30;
      ctx.strokeStyle = hot ? C.warn : C.accent;
      ctx.lineWidth = hot ? 2.2 : 1.3;
      ctx.setLineDash(hot ? [] : [6, 8]);
      ctx.lineDashOffset = hot ? 0 : -t * 26;
      ctx.beginPath();
      ctx.moveTo(here.x, here.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
      ctx.setLineDash([]);
      // the cost badge at the midpoint
      const mx = (here.x + to.x) / 2, my = (here.y + to.y) / 2;
      ctx.globalAlpha = hot ? 1 : 0.62;
      ctx.font = '700 10px "Courier New", monospace';
      const label = `-${o.cost}`;
      const tw = ctx.measureText(label).width + 12;
      ctx.fillStyle = 'rgba(6,10,17,0.92)';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(mx - tw / 2, my - 8, tw, 16, 4);
      else ctx.rect(mx - tw / 2, my - 8, tw, 16);
      ctx.fill();
      ctx.strokeStyle = hot ? C.warn : 'rgba(99,224,192,0.5)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = hot ? C.warn : C.accent;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, mx, my + 0.5);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
      ctx.restore();
    }
  }

  for (const s of SYSTEMS) {
    paintSystem(ctx, s, t, s.id === ship.at, reachableIds.includes(s.id), hoveredId === s.id);
  }

  paintShip(ctx, ship, t);

  // a scanning pulse that leaves the ship, so the chart feels alive
  if (!ship.flying) {
    const sp = shipPos(ship);
    const phase = (t * 0.42) % 1;
    ctx.save();
    ctx.globalAlpha = (1 - phase) * 0.30;
    ctx.strokeStyle = C.accent;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 20 + phase * 210, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  paintInstruments(ctx, ship);
  paintLog(ctx, ship);
  {
    const hs = SYSTEMS.find((q) => q.id === hoveredId);
    const inspect = hs ? { ...hs, jump: jumpCost(ship, hs.id) } : null;
    paintJumpPanel(ctx, ship, opts, hoveredId, inspect);
  }
  paintHint(ctx, hint);

  paintDiscovery(ctx, discovery.text, discovery.alpha, discovery.gain);

  // chart complete: a closing line
  if (ship.scanned.size >= 9) {
    ctx.save();
    ctx.globalAlpha = 0.92;
    const w = 700, h = 116, x = (W - w) / 2, y = H * 0.20;
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, 'rgba(8,16,26,0.97)');
    g.addColorStop(1, 'rgba(4,8,14,0.98)');
    ctx.fillStyle = g;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, 8);
    else ctx.rect(x, y, w, h);
    ctx.fill();
    ctx.strokeStyle = 'rgba(99,224,192,0.85)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '700 13px "Courier New", monospace';
    ctx.fillStyle = C.accent;
    ctx.textAlign = 'center';
    ctx.fillText('CHART COMPLETE', W / 2, y + 30);
    ctx.font = '400 15px "Courier New", monospace';
    ctx.fillStyle = C.text;
    ctx.fillText('Nine systems surveyed. The Threshold was not empty after all.', W / 2, y + 58);
    ctx.font = '400 12px "Courier New", monospace';
    ctx.fillStyle = C.warn;
    ctx.fillText(`FINAL SURVEY VALUE  ${ship.credits} CREDITS · ${Math.floor(ship.fuel)} FUEL REMAINING`, W / 2, y + 84);
    ctx.textAlign = 'left';
    ctx.restore();
  }

  if (titleAlpha > 0) paintTitle(ctx, titleAlpha);

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function paintTitle(ctx, a) {
  ctx.save();
  ctx.globalAlpha = a;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(3,6,12,0.92)');
  g.addColorStop(0.5, 'rgba(3,6,12,0.72)');
  g.addColorStop(1, 'rgba(3,6,12,0.92)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '400 60px "Courier New", monospace';
  ctx.fillStyle = '#eaf4ff';
  ctx.fillText('THE THRESHOLD', W / 2, H / 2 - 54);

  ctx.font = '700 13px "Courier New", monospace';
  ctx.fillStyle = C.accent;
  ctx.fillText('A  S U R V E Y   O F   N I N E   S Y S T E M S', W / 2, H / 2 - 4);

  ctx.font = '400 16px "Courier New", monospace';
  ctx.fillStyle = 'rgba(210,228,246,0.72)';
  ctx.fillText('You have one tank. Nine systems. Choose the route.', W / 2, H / 2 + 44);
  ctx.fillStyle = 'rgba(210,228,246,0.45)';
  ctx.font = '400 13px "Courier New", monospace';
  ctx.fillText('Click to begin', W / 2, H / 2 + 86);
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

// `?shot=` renders specific moments without touching a pixel.
const shot = new URLSearchParams(location.search).get('shot');
if (shot) {
  titleAlpha = 0;
  setTimeout(() => {
    if (shot === 'start') {
      setStatus('Nine systems. One tank. Pick a jump.');
    } else if (shot === 'mid') {
      // a few jumps in: the log has entries, the chart is filling
      for (const id of ['vesper', 'cygnus', 'orison']) {
        ship.at = ship.flying ? ship.at : ship.at;
        beginJump(ship, id);
        ship.flying = false;
        arrive(ship);
      }
      ship.fuel = 48;
      discovery.alpha = 0;
      setStatus('Orison surveyed. Two systems left in reach.');
    } else if (shot === 'deep') {
      for (const id of ['vesper', 'cygnus', 'orison', 'tartarus', 'pale', 'vault']) {
        beginJump(ship, id);
        ship.flying = false;
        arrive(ship);
      }
      ship.fuel = 26;
      hoveredId = 'eidolon';
      discovery.alpha = 0;
      setStatus('Vault Nine surveyed. Eidolon is in range, barely.');
    } else if (shot === 'complete') {
      for (const id of ['vesper', 'cygnus', 'orison', 'tartarus', 'pale', 'vault', 'eidolon', 'threshold']) {
        beginJump(ship, id);
        ship.flying = false;
        arrive(ship);
      }
      ship.fuel = 11;
      discovery.alpha = 0;
      setStatus('CHART COMPLETE.');
    }
  }, 100);
}