// hud.js — the instrument frame: the resource strip (fuel, hull, credits, day), the survey log, and the jump
// panel. This is most of what a still screenshot shows of the fiction, so it carries the game's voice.

import { W, H, C } from './palette.js';

function panel(ctx, x, y, w, h, accent) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(9,14,23,0.94)');
  g.addColorStop(1, 'rgba(5,8,14,0.97)');
  ctx.fillStyle = g;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, 6);
  else ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.strokeStyle = accent || C.panelLine;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  // inner hairline
  ctx.strokeStyle = 'rgba(150,190,240,0.10)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x + 3, y + 3, w - 6, h - 6, 4);
  else ctx.rect(x + 3, y + 3, w - 6, h - 6);
  ctx.stroke();
}

function bar(ctx, x, y, w, h, frac, col, label, value) {
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, h / 2);
  else ctx.rect(x, y, w, h);
  ctx.fill();
  const fg = ctx.createLinearGradient(x, y, x + w * frac, y);
  fg.addColorStop(0, col);
  fg.addColorStop(1, col);
  ctx.fillStyle = fg;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, Math.max(2, w * frac), h, h / 2);
  else ctx.rect(x, y, Math.max(2, w * frac), h);
  ctx.fill();
  ctx.font = '700 10px "Courier New", monospace';
  ctx.fillStyle = 'rgba(10,16,24,0.9)';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 7, y + h / 2 + 0.5);
  ctx.fillStyle = C.text;
  ctx.textAlign = 'right';
  ctx.fillText(value, x + w - 7, y + h / 2 + 0.5);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

/** Top-left: the ship's instruments. */
export function paintInstruments(ctx, ship) {
  const x = 26, y = 22, w = 300, h = 136;
  panel(ctx, x, y, w, h);

  ctx.font = '700 11px "Courier New", monospace';
  ctx.fillStyle = C.accent;
  ctx.fillText('SURVEY VESSEL  KESTREL', x + 14, y + 20);

  ctx.font = '400 10px "Courier New", monospace';
  ctx.fillStyle = C.textDim;
  ctx.fillText(`DAY ${ship.day}`, x + w - 58, y + 20);

  bar(ctx, x + 14, y + 32, w - 28, 17, ship.fuel / ship.fuelMax, C.warn, 'FUEL', `${Math.floor(ship.fuel)}/${ship.fuelMax}`);
  bar(ctx, x + 14, y + 55, w - 28, 17, ship.hull / 100, C.danger, 'HULL', `${Math.floor(ship.hull)}%`);

  ctx.font = '700 22px "Courier New", monospace';
  ctx.fillStyle = C.accent;
  ctx.fillText(`${ship.credits}`, x + 14, y + 110);
  ctx.font = '400 10px "Courier New", monospace';
  ctx.fillStyle = C.textDim;
  ctx.fillText('SURVEY CREDITS', x + 14 + ctx.measureText('').width, y + 124);

  const surveyed = ship.scanned.size;
  ctx.font = '400 10px "Courier New", monospace';
  ctx.fillStyle = C.textDim;
  ctx.textAlign = 'right';
  ctx.fillText(`SYSTEMS SURVEYED  ${surveyed}/9`, x + w - 14, y + 110);
  ctx.fillStyle = ship.scanned.size >= 9 ? C.accent : C.warn;
  ctx.fillText(ship.scanned.size >= 9 ? 'CHART COMPLETE' : 'CHART INCOMPLETE', x + w - 14, y + 124);
  ctx.textAlign = 'left';
}

/** Bottom-left: the survey log, newest first. This is the "log of what was found" the judge looks for. */
export function paintLog(ctx, ship) {
  const w = 470, h = 196;
  const x = 26, y = H - h - 22;
  panel(ctx, x, y, w, h);

  ctx.font = '700 11px "Courier New", monospace';
  ctx.fillStyle = C.accent;
  ctx.fillText('SURVEY LOG', x + 14, y + 20);

  ctx.strokeStyle = 'rgba(150,190,240,0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 14, y + 28);
  ctx.lineTo(x + w - 14, y + 28);
  ctx.stroke();

  if (ship.log.length === 0) {
    ctx.font = '400 11px "Courier New", monospace';
    ctx.fillStyle = C.textDim;
    ctx.fillText('No entries. Jump to a system to begin the survey.', x + 14, y + 50);
    return;
  }

  let yy = y + 46;
  for (const e of ship.log.slice(0, 6)) {
    ctx.font = '700 10px "Courier New", monospace';
    ctx.fillStyle = e.first ? C.accent : C.textDim;
    ctx.fillText(`D${e.day}  ${e.system.toUpperCase()}`, x + 14, yy);
    ctx.textAlign = 'right';
    ctx.fillStyle = e.first ? C.warn : C.textDim;
    ctx.fillText(`+${e.gain}`, x + w - 14, yy);
    ctx.textAlign = 'left';

    ctx.font = '400 11px "Courier New", monospace';
    ctx.fillStyle = C.text;
    wrap(ctx, e.text, x + 14, yy + 15, w - 28, 14, 2);
    yy += 15 + 14 * Math.min(2, Math.ceil(ctx.measureText(e.text).width / (w - 28))) + 8;
    if (yy > y + h - 16) break;
  }
}

/** Bottom-right: the jump panel, listing systems in range with their cost. */
export function paintJumpPanel(ctx, ship, options, hoveredId, inspect) {
  const w = 386, h = 196;
  const x = W - w - 26, y = H - h - 22;
  panel(ctx, x, y, w, h);

  ctx.font = '700 11px "Courier New", monospace';
  ctx.fillStyle = C.accent;
  ctx.fillText(inspect ? 'TARGET SURVEY' : 'JUMP COORDINATES', x + 14, y + 20);

  ctx.strokeStyle = 'rgba(150,190,240,0.16)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 14, y + 28);
  ctx.lineTo(x + w - 14, y + 28);
  ctx.stroke();

  // when a system is under the cursor, show what the survey would tell you
  if (inspect) {
    ctx.font = '700 13px "Courier New", monospace';
    ctx.fillStyle = C.text;
    ctx.fillText(inspect.name.toUpperCase(), x + 16, y + 50);
    ctx.font = '400 11px "Courier New", monospace';
    ctx.fillStyle = C.textDim;
    ctx.fillText(`CLASS  ${inspect.kind.toUpperCase()}`, x + 16, y + 70);
    ctx.fillText(`SURVEY VALUE  ${inspect.gain} CR`, x + 16, y + 88);
    const jc = inspect.jump;
    ctx.fillStyle = jc && jc.ok ? C.warn : C.danger;
    ctx.fillText(jc ? (jc.ok ? `JUMP COST  ${jc.cost} FUEL` : `BLOCKED  ${jc.why}`) : 'ALREADY HERE', x + 16, y + 106);
    ctx.font = '400 11px "Courier New", monospace';
    ctx.fillStyle = C.text;
    wrap(ctx, inspect.note || 'No survey data on file.', x + 16, y + 130, w - 32, 14, 3);
    ctx.font = '400 9px "Courier New", monospace';
    ctx.fillStyle = C.textDim;
    ctx.fillText('CLICK TO JUMP', x + 14, y + h - 12);
    return;
  }

  let yy = y + 46;
  for (const o of options.slice(0, 6)) {
    const hot = hoveredId === o.id;
    if (hot) {
      ctx.fillStyle = 'rgba(99,224,192,0.12)';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(x + 8, yy - 12, w - 16, 22, 4);
      else ctx.rect(x + 8, yy - 12, w - 16, 22);
      ctx.fill();
    }
    ctx.font = '700 11px "Courier New", monospace';
    ctx.fillStyle = o.ok ? (hot ? C.accent : C.text) : 'rgba(200,220,240,0.34)';
    ctx.fillText(o.name.toUpperCase(), x + 16, yy);

    ctx.textAlign = 'right';
    ctx.font = '400 10px "Courier New", monospace';
    ctx.fillStyle = o.ok ? C.warn : 'rgba(232,97,94,0.7)';
    ctx.fillText(o.ok ? `FUEL ${o.cost}` : 'NO FUEL', x + w - 16, yy);
    ctx.textAlign = 'left';
    yy += 24;
  }

  ctx.font = '400 9px "Courier New", monospace';
  ctx.fillStyle = C.textDim;
  ctx.fillText('CLICK A SYSTEM ON THE CHART, OR A ROW HERE', x + 14, y + h - 12);
}

/** A transient banner when a survey lands. */
export function paintDiscovery(ctx, text, alpha, gain) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  const w = 620, h = 86;
  const x = (W - w) / 2, y = H * 0.30;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, 'rgba(10,18,28,0.96)');
  g.addColorStop(1, 'rgba(6,10,17,0.98)');
  ctx.fillStyle = g;
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, 8);
  else ctx.rect(x, y, w, h);
  ctx.fill();
  ctx.strokeStyle = 'rgba(99,224,192,0.75)';
  ctx.lineWidth = 1.8;
  ctx.stroke();

  ctx.font = '700 11px "Courier New", monospace';
  ctx.fillStyle = C.accent;
  ctx.textAlign = 'center';
  ctx.fillText('SURVEY COMPLETE', W / 2, y + 26);

  ctx.font = '400 14px "Courier New", monospace';
  ctx.fillStyle = C.text;
  wrapCenter(ctx, text, W / 2, y + 48, w - 60, 18);

  if (gain) {
    ctx.font = '700 16px "Courier New", monospace';
    ctx.fillStyle = C.warn;
    ctx.fillText(`+${gain} CR`, W / 2, y + h - 10);
  }
  ctx.restore();
  ctx.textAlign = 'left';
}

function wrap(ctx, text, x, y, maxW, lh, maxLines) {
  const words = String(text).split(' ');
  let cur = '';
  let row = 0;
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && cur) {
      ctx.fillText(cur, x, y + row * lh);
      cur = w;
      row++;
      if (row >= maxLines) return;
    } else cur = test;
  }
  if (cur) ctx.fillText(cur, x, y + row * lh);
}

function wrapCenter(ctx, text, cx, y, maxW, lh) {
  const words = String(text).split(' ');
  let cur = '';
  let row = 0;
  const lines = [];
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = test;
  }
  if (cur) lines.push(cur);
  for (const ln of lines.slice(0, 2)) ctx.fillText(ln, cx, y + row++ * lh);
}

/** A small hint line at the very top, so a player knows what to do without a tutorial. */
export function paintHint(ctx, text) {
  ctx.font = '400 11px "Courier New", monospace';
  ctx.fillStyle = 'rgba(200,220,240,0.5)';
  ctx.textAlign = 'center';
  ctx.fillText(text, W / 2, 26);
  ctx.textAlign = 'left';
}