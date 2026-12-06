// ship.js — the player's ship: its state, its flight between systems, and how it is drawn. The ship is the one
// silhouette that has to read instantly, so it is a long delta with a lit nose and two engine bells.

import { C, W, H } from './palette.js';
import { SYSTEMS, linksFrom, bloom, hexA } from './galaxy.js';

export function createShip() {
  return {
    at: 'helios',
    fuel: 100,
    fuelMax: 100,
    hull: 100,
    credits: 0,
    day: 1,
    log: [
      { day: 1, system: 'Mission Brief', gain: 0, first: false,
        text: 'Nine systems on the chart. One tank of fuel. Every jump spends it and never gives it back.' },
      { day: 1, system: 'Helios Gate', gain: 0, first: true,
        text: 'Home dock. Hull at full, tank at full. Nothing out there is closer than a jump away.' },
    ],
    scanned: new Set(['helios']),
    // flight state
    flying: false,
    from: null,
    to: null,
    t: 0,
    dur: 1.1,
    // purely visual
    heading: -0.4,
    thrust: 0,
    glow: 0,
  };
}

/** What a jump to `id` would cost, and whether the ship can make it. */
export function jumpCost(ship, id) {
  const target = SYSTEMS.find((s) => s.id === id);
  if (!target) return { ok: false, cost: 0, why: 'No such system.' };
  const here = SYSTEMS.find((s) => s.id === ship.at);
  const dist = Math.hypot(target.x - here.x, target.y - here.y);
  const cost = Math.max(8, Math.round(target.reach * (dist / 200)));
  if (id === ship.at) return { ok: false, cost: 0, why: 'You are already here.' };
  if (dist > 300) return { ok: false, cost, why: 'Out of jump range. Pick a nearer system.' };
  if (cost > ship.fuel) return { ok: false, cost, why: `Not enough fuel: needs ${cost}, you hold ${Math.floor(ship.fuel)}.` };
  return { ok: true, cost, why: null };
}

/** Begin a jump. Returns the cost paid, or null if it could not be made. */
export function beginJump(ship, id) {
  const j = jumpCost(ship, id);
  if (!j.ok) return null;
  ship.fuel -= j.cost;
  const from = SYSTEMS.find((s) => s.id === ship.at);
  const to = SYSTEMS.find((s) => s.id === id);
  ship.heading = Math.atan2(to.y - from.y, to.x - from.x);
  ship.flying = true;
  ship.from = from;
  ship.to = to;
  ship.t = 0;
  ship.dur = 1.0 + Math.hypot(to.x - from.x, to.y - from.y) / 900;
  ship.thrust = 1;
  return j.cost;
}

/** Arrive: survey the system, bank the discovery, advance the clock. */
export function arrive(ship) {
  const to = ship.to;
  ship.at = to.id;
  ship.flying = false;
  ship.thrust = 0;
  ship.glow = 1;
  ship.day += 1;
  const first = !ship.scanned.has(to.id);
  ship.scanned.add(to.id);
  const gain = first ? to.gain : Math.round(to.gain * 0.25);
  ship.credits += gain;
  // the voyage itself costs hull
  const wear = Math.round(2 + ship.day * 0.4);
  ship.hull = Math.max(0, ship.hull - wear);
  ship.log.unshift({
    day: ship.day,
    system: to.name,
    text: first ? to.note : `Re-survey of ${to.name}. ${Math.round(gain)} credits of residual data.`,
    gain,
    first,
  });
  if (ship.log.length > 40) ship.log.pop();
  return { first, gain };
}

/** Position of the ship, interpolated while flying. */
export function shipPos(ship) {
  if (!ship.flying) {
    const s = SYSTEMS.find((x) => x.id === ship.at);
    return { x: s.x, y: s.y };
  }
  const p = Math.min(1, ship.t / ship.dur);
  const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
  return {
    x: ship.from.x + (ship.to.x - ship.from.x) * e,
    y: ship.from.y + (ship.to.y - ship.from.y) * e,
  };
}

/** Draw the ship: a delta with a lit nose, two engine bells, and a trail while thrusting. */
export function paintShip(ctx, ship, t) {
  const raw = shipPos(ship);
  // parked ships sit just off the body so both read; in flight it tracks the true position
  const orbit = ship.flying ? 0 : 1;
  const x = raw.x + orbit * 46;
  const y = raw.y + orbit * 40;
  const scale = 2.05;

  // a faint orbit the parked ship sits on
  if (orbit) {
    const sys = SYSTEMS.find((q) => q.id === ship.at);
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.strokeStyle = C.hullRim;
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 6]);
    ctx.beginPath();
    ctx.arc(sys.x, sys.y, Math.hypot(46, 40), 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ship.heading);

  // engine trail
  if (ship.thrust > 0.02) {
    const len = 46 * ship.thrust * (0.85 + Math.sin(t * 22) * 0.15);
    const tg = ctx.createLinearGradient(-14 * scale, 0, -14 * scale - len, 0);
    tg.addColorStop(0, 'rgba(150,235,255,0.85)');
    tg.addColorStop(0.4, 'rgba(90,190,255,0.35)');
    tg.addColorStop(1, 'rgba(60,150,255,0)');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.moveTo(-13 * scale, -5 * scale);
    ctx.lineTo(-13 * scale - len, 0);
    ctx.lineTo(-13 * scale, 5 * scale);
    ctx.closePath();
    ctx.fill();
  }

  // hull: a delta, nose forward (+x after rotation)
  ctx.beginPath();
  ctx.moveTo(20 * scale, 0);
  ctx.lineTo(-4 * scale, -11 * scale);
  ctx.lineTo(-15 * scale, -6 * scale);
  ctx.lineTo(-11 * scale, 0);
  ctx.lineTo(-15 * scale, 6 * scale);
  ctx.lineTo(-4 * scale, 11 * scale);
  ctx.closePath();
  const hg = ctx.createLinearGradient(0, -11 * scale, 0, 11 * scale);
  hg.addColorStop(0, C.hullRim);
  hg.addColorStop(0.34, C.hullLit);
  hg.addColorStop(0.62, C.hullMid);
  hg.addColorStop(1, C.hullDark);
  ctx.fillStyle = hg;
  ctx.fill();

  // the lit nose
  ctx.fillStyle = 'rgba(220,240,255,0.92)';
  ctx.beginPath();
  ctx.moveTo(20 * scale, 0);
  ctx.lineTo(11 * scale, -3.2 * scale);
  ctx.lineTo(11 * scale, 3.2 * scale);
  ctx.closePath();
  ctx.fill();

  // cockpit
  ctx.fillStyle = 'rgba(99,224,192,0.85)';
  ctx.beginPath();
  ctx.ellipse(5 * scale, 0, 4.2 * scale, 3 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  // engine bells
  ctx.fillStyle = C.hullDark;
  ctx.beginPath();
  ctx.rect(-16 * scale, -6.4 * scale, 4 * scale, 3.6 * scale);
  ctx.rect(-16 * scale, 2.8 * scale, 4 * scale, 3.6 * scale);
  ctx.fill();

  ctx.restore();

  // the ship's own glow while it sits at a system
  if (!ship.flying && ship.glow > 0.01) {
    bloom(ctx, x, y, 70 * (1.4 - ship.glow), `rgba(99,224,192,${0.28 * ship.glow})`, 'rgba(0,0,0,0)');
  }
}

/** The target list the ship can jump to from where it is now. */
export function reachable(ship) {
  return linksFrom(ship.at).filter((s) => Math.hypot(s.x - SYSTEMS.find((q) => q.id === ship.at).x,
    s.y - SYSTEMS.find((q) => q.id === ship.at).y) <= 300);
}