/* Wave 2.0 — bot.js
 * Optional autopilot for demo/record modes (`?demo=1` in main.js): returns a
 * normalized input vector each tick. Simple kiter — drifts away from the
 * nearest threat, biases toward uncollected gems. Not used by the game
 * itself; swe2.1 may wire it to sim.setInput. */

import { C } from './config.js';

export function botInput(state) {
  const p = state.player;
  /* nearest enemy pressure vector */
  let ex = 0, ey = 0, nearest = 1e9;
  for (const e of state.enemies) {
    if (e.dead) continue;
    const dx = p.x - e.x, dy = p.y - e.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < nearest) nearest = d2;
    if (d2 < 300 * 300 && d2 > 1) {
      const w = 1 / (d2 / 9000);
      ex += (dx / Math.sqrt(d2)) * w;
      ey += (dy / Math.sqrt(d2)) * w;
    }
  }
  /* drift toward the closest gem (weak pull) */
  let gx = 0, gy = 0, gbest = 1e9;
  for (const g of state.gems) {
    const dx = g.x - p.x, dy = g.y - p.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < gbest) { gbest = d2; gx = dx; gy = dy; }
  }
  if (gbest < 1e9 && gbest > 100 * 100) {
    const d = Math.sqrt(gbest);
    ex += (gx / d) * 0.5;
    ey += (gy / d) * 0.5;
  }
  /* stay off the arena walls */
  const m = 200;
  if (p.x < m) ex += 1;
  if (p.x > C.ARENA.w - m) ex -= 1;
  if (p.y < m) ey += 1;
  if (p.y > C.ARENA.h - m) ey -= 1;
  const mag = Math.sqrt(ex * ex + ey * ey);
  if (mag < 0.05) return { x: Math.sin(state.time * 0.7), y: Math.cos(state.time * 0.7) };
  return { x: ex / mag, y: ey / mag };
}
