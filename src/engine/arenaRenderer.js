/**
 * High-craft 2.5D HTML5 Canvas renderer for:
 *  1) Roman Amphitheater live combat (stone tiers, animated crowd, banners, sand, blood,
 *     articulated gladiators, weapon swings, shields, nets, overhead HUD & speech bubbles)
 *  2) Ludus Courtyard live backdrop (portico, sand pit, palus training posts, braziers, squad)
 */
import { ARENA_W, ARENA_H, ARENA_CX, ARENA_CY, ARENA_RX, ARENA_RY, FAST_ROLL_CONFIG } from './combatSim.js';
import { getCommandLabel } from './obedience.js';
import { getLang } from '../data/i18n.js';
import { getBackdrop, getGladiatorSprite, getGladiatorWalkSheet, getGladiatorAttackSheet, getGladiatorDefendSprite, getGladiatorRollSprite, getGladiatorRigAtlas } from './assets.js';
import { drawSkeletalGladiator } from './skeletonRig.js';

const courtyardRigCache = new Map();

let cachedBackdrop = null;

function buildArenaBackdrop() {
  const off = document.createElement('canvas');
  off.width = ARENA_W;
  off.height = ARENA_H;
  const ctx = off.getContext('2d');

  // Deep obsidian-night / dusk Roman sky & upper colonnade shadow
  const bgGrad = ctx.createLinearGradient(0, 0, 0, ARENA_H);
  bgGrad.addColorStop(0, '#120c0a');
  bgGrad.addColorStop(0.35, '#211713');
  bgGrad.addColorStop(1, '#100a08');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, ARENA_W, ARENA_H);

  // Outer tiered stone seating rings
  for (let ring = 4; ring >= 1; ring--) {
    ctx.beginPath();
    ctx.ellipse(ARENA_CX, ARENA_CY - 8, ARENA_RX + ring * 34, ARENA_RY + ring * 24, 0, 0, Math.PI * 2);
    ctx.fillStyle = ring % 2 === 0 ? '#271e19' : '#1e1612';
    ctx.fill();
    ctx.strokeStyle = '#3d2d22';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Arched vomitoria gates (North, West, East)
  const gates = [
    { x: ARENA_CX, y: ARENA_CY - ARENA_RY - 22, w: 66, h: 32 },
    { x: ARENA_CX - ARENA_RX - 14, y: ARENA_CY, w: 28, h: 64 },
    { x: ARENA_CX + ARENA_RX + 14, y: ARENA_CY, w: 28, h: 64 },
  ];
  gates.forEach((g) => {
    ctx.fillStyle = '#090605';
    ctx.fillRect(g.x - g.w / 2, g.y - g.h / 2, g.w, g.h);
    ctx.strokeStyle = '#5c4632';
    ctx.lineWidth = 2;
    ctx.strokeRect(g.x - g.w / 2, g.y - g.h / 2, g.w, g.h);
  });

  // Stone podium wall rim
  ctx.beginPath();
  ctx.ellipse(ARENA_CX, ARENA_CY + 6, ARENA_RX + 10, ARENA_RY + 10, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#382a20';
  ctx.fill();
  ctx.strokeStyle = '#6d5339';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Sand floor base
  const sandGrad = ctx.createRadialGradient(ARENA_CX - 60, ARENA_CY - 40, 40, ARENA_CX, ARENA_CY, ARENA_RX + 30);
  sandGrad.addColorStop(0, '#c49d64');
  sandGrad.addColorStop(0.55, '#9f7847');
  sandGrad.addColorStop(1, '#6f4e2a');
  ctx.beginPath();
  ctx.ellipse(ARENA_CX, ARENA_CY, ARENA_RX, ARENA_RY, 0, 0, Math.PI * 2);
  ctx.fillStyle = sandGrad;
  ctx.fill();

  // Sand grain & subtle drag marks
  for (let i = 0; i < 650; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random());
    const px = ARENA_CX + Math.cos(a) * ARENA_RX * r;
    const py = ARENA_CY + Math.sin(a) * ARENA_RY * r;
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,230,180,0.12)' : 'rgba(55,34,15,0.16)';
    ctx.fillRect(px, py, 2, 1.5);
  }

  // Center Roman sun-ring carved in sand
  ctx.beginPath();
  ctx.ellipse(ARENA_CX, ARENA_CY, 90, 44, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(72, 44, 20, 0.28)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Inner shadow from podium wall
  ctx.beginPath();
  ctx.ellipse(ARENA_CX, ARENA_CY, ARENA_RX - 2, ARENA_RY - 2, 0, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.lineWidth = 10;
  ctx.stroke();

  cachedBackdrop = off;
  return off;
}

export function renderArena(canvas, sim, { selectedUnitIds = [], hoverUnitId = null, hoverChainId = null, hoverDropId = null, targetEnemyId = null, targetMode = null }) {
  if (!canvas || !sim) return;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  const arenaImg = getBackdrop('arena');
  if (!arenaImg && !cachedBackdrop) buildArenaBackdrop();

  ctx.clearRect(0, 0, ARENA_W, ARENA_H);
  ctx.fillStyle = '#100a08';
  ctx.fillRect(0, 0, ARENA_W, ARENA_H);

  ctx.save();
  if (sim.shakeTimer > 0 && sim.shakeIntensity > 0) {
    const mag = sim.shakeIntensity * (sim.shakeTimer / Math.max(0.01, sim.shakeDuration || 0.15));
    const sx = (Math.random() * 2 - 1) * mag;
    const sy = (Math.random() * 2 - 1) * mag;
    ctx.translate(sx, sy);
  }
  if (arenaImg) {
    ctx.drawImage(arenaImg, 0, 0, ARENA_W, ARENA_H);
  } else {
    ctx.drawImage(cachedBackdrop, 0, 0);
    // Animated spectator silhouettes & crimson banners in upper tiers
    drawCrowdAndBanners(ctx, sim.time, sim.crowdFavor, sim.school?.bannerColor || '#9e1b1b');
  }

  // Footprints on sand (Roman sandal heel + sole)
  for (const fp of sim.footprints) {
    ctx.save();
    ctx.translate(fp.x, fp.y);
    ctx.rotate(fp.angle);
    ctx.fillStyle = `rgba(82, 52, 24, ${fp.alpha})`;
    ctx.fillRect(-3.5, -1.6, 2.5, 2.8);
    ctx.fillRect(0.2, -2, 3.8, 3.6);
    ctx.restore();
  }

  // Persistent layered blood splatters & pools
  for (const b of sim.bloodDecals) {
    ctx.save();
    ctx.globalAlpha = b.alpha ?? 0.5;
    ctx.fillStyle = b.color || '#760c0c';
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, b.rx, b.ry, b.rot || 0, 0, Math.PI * 2);
    ctx.fill();
    if (b.rx > 12) {
      ctx.fillStyle = '#470505';
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, b.rx * 0.58, b.ry * 0.55, b.rot || 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Dropped gear
  for (const d of sim.droppedGear) {
    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.angle);
    ctx.fillStyle = '#6f6558';
    ctx.fillRect(-10, -2, 20, 4);
    ctx.strokeStyle = '#3b3026';
    ctx.strokeRect(-7, -6, 14, 12);
    ctx.restore();
  }

  // Arena Floor Traps (spike grates & fire vents)
  if (sim.arenaTraps && sim.arenaTraps.length) {
    for (const trap of sim.arenaTraps) {
      drawArenaTrap(ctx, trap, sim.time);
    }
  }

  // Ring of Fire tightening hazard border
  if (sim.ruleId === 'no_mercy_ring') {
    const rx = (ARENA_RX - 18) * sim.fireRingScale;
    const ry = (ARENA_RY - 16) * sim.fireRingScale;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(ARENA_CX, ARENA_CY, rx, ry, 0, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, ${115 + Math.floor(Math.sin(sim.time * 12) * 35)}, 35, 0.88)`;
    ctx.lineWidth = 6;
    ctx.setLineDash([14, 8]);
    ctx.lineDashOffset = -sim.time * 28;
    ctx.stroke();
    ctx.restore();
  }

  // Black forged Iron Chains anchoring fighters to partners, round stones, or center pillars
  if (sim.chains && sim.chains.length) {
    for (const c of sim.chains) {
      if (!c.intact) continue;
      drawIronChain(ctx, sim, c, hoverChainId === c.id, sim.time);
    }
  }

  // Selected gladiator weapon range ellipses on arena sand
  for (const u of sim.units) {
    if (u.state !== 'alive' || !selectedUnitIds.includes(u.id)) continue;
    const rng = u.source.weapon.range || 48;
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(u.x, u.y + 8, rng, rng * 0.62, 0, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(242, 201, 109, 0.24)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 6]);
    ctx.stroke();
    ctx.restore();
  }

  // Dash & Dodge Roll ghost afterimages
  if (sim.afterimages) {
    for (const ai of sim.afterimages) {
      const p = Math.max(0, ai.timer / Math.max(0.01, ai.maxTimer));
      const arch = ai.source?.weapon?.archetype || 'gladius';
      const aiSprite = ai.isRoll
        ? (getGladiatorRollSprite(arch) || getGladiatorSprite(arch, ai.source?.isBoss))
        : getGladiatorSprite(arch, ai.source?.isBoss);
      const dir = Math.cos(ai.facing || 0) >= 0 ? 1 : -1;
      ctx.save();
      ctx.globalAlpha = p * 0.36;
      if (aiSprite) {
        ctx.filter = 'brightness(1.45) saturate(1.4)';
        if (ai.isRoll) {
          ctx.translate(ai.x, ai.y - 12);
          ctx.rotate(ai.rollAngle || 0);
          ctx.scale(dir, 1);
          ctx.drawImage(aiSprite, -28, -28, 56, 56);
        } else {
          ctx.translate(ai.x, ai.y + 11);
          ctx.scale(dir, 1);
          ctx.drawImage(aiSprite, -34, -64, 68, 68);
        }
        ctx.filter = 'none';
      } else {
        ctx.translate(ai.x, ai.y);
        ctx.fillStyle = ai.color || '#9c78f2';
        ctx.beginPath();
        ctx.ellipse(0, 10, 12, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(-7, -18, 14, 20);
        ctx.beginPath();
        ctx.arc(0, -25, 6.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  // Sort units + arena props by Y for genuine 2.5D depth overlap (downed units first, then standing + props)
  const sortedUnits = [...sim.units].sort((a, b) => {
    if (a.state !== 'alive' && b.state === 'alive') return -1;
    if (a.state === 'alive' && b.state !== 'alive') return 1;
    return a.y - b.y;
  });

  const drawables = [
    ...sim.units.map((u) => ({
      kind: 'unit',
      y: u.y,
      isDowned: u.state !== 'alive',
      ref: u,
    })),
    ...(sim.arenaProps || []).map((prop) => ({
      kind: 'prop',
      y: prop.y,
      isDowned: false,
      ref: prop,
    })),
    ...(sim.crowdDrops || []).filter((d) => !d.collected && d.flight >= 1).map((drop) => ({
      kind: 'drop',
      y: drop.y,
      isDowned: false,
      ref: drop,
    })),
  ].sort((a, b) => {
    if (a.isDowned && !b.isDowned) return -1;
    if (!a.isDowned && b.isDowned) return 1;
    return a.y - b.y;
  });

  for (const item of drawables) {
    if (item.kind === 'prop') {
      drawArenaProp(ctx, item.ref);
    } else if (item.kind === 'drop') {
      drawCrowdDrop(ctx, item.ref, hoverDropId === item.ref.id, sim.time);
    } else {
      drawGladiator25D(ctx, item.ref, {
        isSelected: selectedUnitIds.includes(item.ref.id),
        isHovered: hoverUnitId === item.ref.id,
        isTargeted: targetEnemyId === item.ref.id,
        targetMode,
        time: sim.time,
      });
    }
  }

  // In-flight crowd drops arcing from the tribunes above units
  if (sim.crowdDrops && sim.crowdDrops.length) {
    for (const drop of sim.crowdDrops) {
      if (!drop.collected && drop.flight < 1) {
        drawCrowdDrop(ctx, drop, false, sim.time);
      }
    }
  }

  // Expanding impact shockwave rings & Murmillo shield slam waves
  if (sim.impactRings) {
    for (const ring of sim.impactRings) {
      const p = Math.max(0, ring.timer / Math.max(0.01, ring.maxTimer));
      const r = ring.r + (ring.maxR - ring.r) * (1 - p);
      ctx.save();
      ctx.globalAlpha = p * 0.85;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = 3.5 * p + 0.8;
      ctx.beginPath();
      ctx.ellipse(ring.x, ring.y, r, r * 0.72, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }
  if (sim.shieldWaves) {
    for (const sw of sim.shieldWaves) {
      const p = Math.max(0, sw.timer / Math.max(0.01, sw.maxTimer));
      const r = sw.r + (sw.maxR - sw.r) * (1 - p);
      ctx.save();
      ctx.globalAlpha = p * 0.9;
      ctx.strokeStyle = '#f5ca64';
      ctx.lineWidth = 5 * p + 1.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, r, sw.angle - 0.75, sw.angle + 0.75);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8 * p;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, r * 0.88, sw.angle - 0.55, sw.angle + 0.55);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Per-weapon bespoke slash & thrust VFX
  for (const s of sim.slashArcs) {
    const p = Math.max(0, s.timer / Math.max(0.01, s.maxTimer));
    const prog = 1 - p;
    const style = s.style || (s.isThrust ? 'spear_thrust' : 'gladius_cut');
    ctx.save();
    ctx.lineCap = 'round';

    if (style === 'spear_thrust') {
      const len = s.radius * (0.6 + 0.48 * prog);
      const ex = s.x + Math.cos(s.angle) * len;
      const ey = s.y + Math.sin(s.angle) * len;
      ctx.globalAlpha = p * 0.7;
      ctx.strokeStyle = s.isCrit ? '#ffcf5c' : s.color;
      ctx.lineWidth = (s.isCrit ? 10 : 7) * p + 1.2;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      ctx.globalAlpha = p;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.6 * p + 0.8;
      ctx.beginPath();
      ctx.moveTo(s.x + Math.cos(s.angle) * 8, s.y + Math.sin(s.angle) * 8);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      // Silver spear-tip diamond glint
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex, ey, 3.2 * p + 1, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'trident_stab') {
      const len = s.radius * (0.62 + 0.45 * prog);
      const px = -Math.sin(s.angle);
      const py = Math.cos(s.angle);
      [-5, 0, 5].forEach((off) => {
        const sx = s.x + px * off;
        const sy = s.y + py * off;
        const ex = sx + Math.cos(s.angle) * (off === 0 ? len : len * 0.9);
        const ey = sy + Math.sin(s.angle) * (off === 0 ? len : len * 0.9);
        ctx.globalAlpha = p * (off === 0 ? 0.95 : 0.72);
        ctx.strokeStyle = off === 0 ? '#ffffff' : s.color;
        ctx.lineWidth = (off === 0 ? 3.2 : 2.0) * p + 0.6;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      });
    } else if (style === 'axe_cleave') {
      const startAng = s.angle - 1.13;
      const endAng = startAng + 2.26 * Math.min(1, prog * 1.4 + 0.22);
      ctx.globalAlpha = p * 0.55;
      ctx.strokeStyle = s.isCrit ? '#ffd45c' : s.color;
      ctx.lineWidth = 14 * p + 2.2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, startAng, endAng);
      ctx.stroke();

      ctx.globalAlpha = p * 0.95;
      ctx.strokeStyle = '#fff6e0';
      ctx.lineWidth = 4.2 * p + 0.8;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius * 0.96, startAng + 0.12, endAng);
      ctx.stroke();
    } else if (style === 'sica_x') {
      const sweepDir = s.hand === 1 ? -1 : 1;
      const startAng = s.angle - 0.95 * sweepDir;
      const endAng = startAng + 1.9 * sweepDir * Math.min(1, prog * 1.45 + 0.25);
      ctx.globalAlpha = p * 0.65;
      ctx.strokeStyle = s.isCrit ? '#ffd45c' : s.color;
      ctx.lineWidth = 7.5 * p + 1.2;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, startAng, endAng, sweepDir < 0);
      ctx.stroke();

      ctx.globalAlpha = p;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4 * p + 0.6;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius * 0.95, startAng + 0.1 * sweepDir, endAng, sweepDir < 0);
      ctx.stroke();
    } else if (style === 'dagger_jab') {
      [-0.16, 0.16].forEach((dAng, idx) => {
        const ang = s.angle + dAng;
        const len = s.radius * (0.7 + 0.45 * prog) * (idx === 1 ? 0.92 : 1.0);
        const ex = s.x + Math.cos(ang) * len;
        const ey = s.y + Math.sin(ang) * len;
        ctx.globalAlpha = p * 0.72;
        ctx.strokeStyle = s.isCrit ? '#ffcf5c' : s.color;
        ctx.lineWidth = 4.5 * p + 0.8;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.globalAlpha = p;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8 * p + 0.4;
        ctx.beginPath();
        ctx.moveTo(s.x + Math.cos(ang) * 4, s.y + Math.sin(ang) * 4);
        ctx.lineTo(ex, ey);
        ctx.stroke();
      });
    } else {
      // Gladius disciplined cut + short thrust
      const startAng = s.angle - 0.85;
      const endAng = startAng + 1.7 * Math.min(1, prog * 1.35 + 0.25);
      ctx.globalAlpha = p * 0.6;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = (s.isCrit ? 11 : 7) * p + 1.4;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius, startAng, endAng);
      ctx.stroke();

      ctx.globalAlpha = p * 0.95;
      ctx.strokeStyle = s.isCrit ? '#fff8d6' : '#ffffff';
      ctx.lineWidth = (s.isCrit ? 3.4 : 2.2) * p + 0.5;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius * 0.96, startAng + 0.12, endAng);
      ctx.stroke();

      const len = s.radius * (0.55 + 0.4 * prog);
      ctx.globalAlpha = p * 0.85;
      ctx.strokeStyle = '#fff5d6';
      ctx.lineWidth = 2.0 * p;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x + Math.cos(s.angle) * len, s.y + Math.sin(s.angle) * len);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Impact flash starbursts
  if (sim.hitFlashes) {
    for (const f of sim.hitFlashes) {
      const p = Math.max(0, f.timer / Math.max(0.01, f.maxTimer));
      const rad = f.radius * (0.6 + 0.6 * (1 - p));
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.globalAlpha = p * 0.9;
      const grad = ctx.createRadialGradient(0, 0, 1, 0, 0, rad);
      grad.addColorStop(0, f.core || '#ffffff');
      grad.addColorStop(0.45, f.color || '#ff4d3d');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.fill();

      const rays = f.rays || 6;
      ctx.strokeStyle = f.core || '#ffffff';
      ctx.lineWidth = 2.2 * p + 0.6;
      for (let r = 0; r < rays; r++) {
        const ang = (r / rays) * Math.PI * 2 + (1 - p) * 0.4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang) * 3, Math.sin(ang) * 3);
        ctx.lineTo(Math.cos(ang) * rad * 1.15, Math.sin(ang) * rad * 1.15);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  // Net projectiles in flight
  for (const np of sim.netProjectiles) {
    const cx = np.x + (np.tx - np.x) * np.progress;
    const cy = np.y + (np.ty - np.y) * np.progress - Math.sin(np.progress * Math.PI) * 38;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(np.progress * 8);
    ctx.strokeStyle = '#d4be8e';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.moveTo(-10, -6); ctx.lineTo(10, 6);
    ctx.moveTo(-10, 6); ctx.lineTo(10, -6);
    ctx.stroke();
    ctx.restore();
  }

  // Particles (arterial blood streaks, crimson mist, hot steel sparks, embers)
  for (const pt of sim.particles) {
    const p = pt.maxTimer ? Math.max(0, pt.timer / pt.maxTimer) : 1;
    if (pt.kind === 'blood') {
      const px = pt.px ?? pt.x;
      const py = pt.py ?? pt.y;
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = pt.size;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * 0.55, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (pt.kind === 'mist') {
      ctx.save();
      ctx.globalAlpha = p * 0.34;
      ctx.fillStyle = pt.color || '#a81414';
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (pt.kind === 'spark') {
      const px = pt.px ?? pt.x;
      const py = pt.py ?? pt.y;
      ctx.save();
      ctx.globalAlpha = p;
      ctx.lineCap = 'round';
      ctx.strokeStyle = pt.color;
      ctx.lineWidth = pt.size * 1.3;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(0.8, pt.size * 0.55);
      ctx.beginPath();
      ctx.moveTo((px + pt.x) * 0.5, (py + pt.y) * 0.5);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      ctx.restore();
    } else if (pt.kind === 'chain_shard') {
      ctx.save();
      ctx.globalAlpha = Math.min(1, p * 1.4);
      ctx.translate(pt.x, pt.y);
      ctx.rotate(pt.rot || 0);
      ctx.strokeStyle = '#09090c';
      ctx.fillStyle = '#1d1f26';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, pt.size || 3.8, (pt.size || 3.8) * 0.55, 0, 0, Math.PI * 1.65);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#5e6573';
      ctx.fillRect(-1.5, -1.5, 2, 1.2);
      ctx.restore();
    } else if (pt.kind === 'dust') {
      const dx = Math.round(pt.x);
      const dy = Math.round(pt.y);
      const sz = Math.max(2, Math.round(pt.size));
      ctx.save();
      ctx.globalAlpha = p * 0.55;
      ctx.fillStyle = pt.color || '#d6bb88';
      ctx.fillRect(dx - Math.floor(sz / 2), dy - Math.floor(sz / 2), sz, sz);
      ctx.globalAlpha = p * 0.32;
      ctx.fillRect(dx - sz, dy - Math.floor(sz / 3), Math.max(2, Math.floor(sz * 0.7)), Math.max(2, Math.floor(sz * 0.7)));
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * 0.65, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Punchy floating combat numbers
  ctx.textAlign = 'center';
  for (const fn of sim.floatingNumbers) {
    const p = fn.maxTimer ? Math.max(0, fn.timer / fn.maxTimer) : Math.min(1, fn.timer);
    const popScale = fn.isCrit ? 1 + 0.35 * Math.max(0, (p - 0.7) / 0.3) : 1;
    ctx.save();
    ctx.translate(fn.x, fn.y);
    ctx.scale(popScale, popScale);
    ctx.globalAlpha = Math.min(1, fn.timer * 1.45);
    ctx.font = fn.isCrit ? 'bold 16px "Segoe UI", sans-serif' : 'bold 13px "Segoe UI", sans-serif';
    ctx.strokeStyle = '#090605';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.strokeText(fn.text, 0, 0);
    ctx.fillStyle = fn.color;
    ctx.fillText(fn.text, 0, 0);
    ctx.restore();
  }

  // Speech bubbles (drawn on top of everything)
  for (const u of sortedUnits) {
    if (u.speechBubble) drawSpeechBubble(ctx, u);
  }

  // Dawn Mist drifting fog ribbons
  if (sim.ruleId === 'heavy_mist') {
    ctx.save();
    for (let i = 0; i < 6; i++) {
      const mx = ARENA_CX + Math.sin(sim.time * 0.35 + i * 1.3) * 260;
      const my = ARENA_CY - 120 + i * 48;
      const grad = ctx.createRadialGradient(mx, my, 15, mx, my, 185);
      grad.addColorStop(0, 'rgba(208, 218, 224, 0.16)');
      grad.addColorStop(1, 'rgba(208, 218, 224, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(mx, my, 195, 52, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();

  // Subtle diagonal sunlight haze & vignette
  const vignette = ctx.createRadialGradient(ARENA_CX, ARENA_CY, 260, ARENA_CX, ARENA_CY, 560);
  vignette.addColorStop(0, 'rgba(0,0,0,0)');
  vignette.addColorStop(1, 'rgba(0,0,0,0.45)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, ARENA_W, ARENA_H);
}

function drawIronChain(ctx, sim, c, isHovered, time) {
  const ep = sim.getChainEndpoints(c);
  if (!ep) return;
  const { ax, ay, bx, by } = ep;
  const dist = Math.hypot(bx - ax, by - ay);
  const tension = Math.min(1, dist / Math.max(1, c.maxLen));
  const sag = Math.max(1.5, (1 - tension) * (c.kind === 'stone' ? 10 : 22));
  const tremor = tension >= 0.94 ? Math.sin(time * 42) * 0.9 : 0;
  const midX = (ax + bx) * 0.5;
  const midY = (ay + by) * 0.5 + sag + tremor;

  // Soft ground shadow curve under the heavy iron chain
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(ax, ay + 6);
  ctx.quadraticCurveTo(midX, midY + 7, bx, by + 6);
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.24)';
  ctx.lineWidth = 5;
  ctx.stroke();

  const approxLen = Math.hypot(midX - ax, midY - ay) + Math.hypot(bx - midX, by - midY);
  const steps = Math.max(5, Math.ceil(approxLen / (c.kind === 'stone' ? 6.0 : 7.5)));
  const flash = (c.flashTimer || 0) > 0;

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    const lx = u * u * ax + 2 * u * t * midX + t * t * bx;
    const ly = u * u * ay + 2 * u * t * midY + t * t * by;
    const tx = 2 * u * (midX - ax) + 2 * t * (bx - midX);
    const ty = 2 * u * (midY - ay) + 2 * t * (by - midY);
    const ang = Math.atan2(ty, tx);

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(ang);
    if (i % 2 === 0) {
      // Wide face-on forged black iron oval link
      ctx.fillStyle = flash ? '#ffcf70' : '#1c1d22';
      ctx.strokeStyle = flash ? '#ffffff' : isHovered ? '#f2c96d' : '#09080a';
      ctx.lineWidth = isHovered ? 1.8 : 1.3;
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.6, 2.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = flash ? '#fff6d6' : '#59606d';
      ctx.fillRect(-2.2, -1.6, 4.2, 1.0);
    } else {
      // Edge-on forged black iron connecting link
      ctx.fillStyle = flash ? '#ffd98a' : '#0f1014';
      ctx.strokeStyle = flash ? '#ffffff' : isHovered ? '#d8a74a' : '#060608';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(0, 0, 2.6, 1.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#434954';
      ctx.fillRect(-1.2, -0.8, 2.4, 0.8);
    }
    ctx.restore();
  }

  // Chain structural HP bar when damaged or hovered
  if (c.hp < c.maxHp || isHovered) {
    const barX = (ax + 2 * midX + bx) * 0.25;
    const barY = (ay + 2 * midY + by) * 0.25 - 12;
    const barW = 28;
    const pct = Math.max(0, c.hp / Math.max(1, c.maxHp));
    ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
    ctx.fillRect(barX - barW / 2 - 1, barY - 1, barW + 2, 6);
    ctx.fillStyle = isHovered ? '#ffd76a' : '#9aa3ad';
    ctx.fillRect(barX - barW / 2, barY, barW * pct, 4);
  }
  ctx.restore();
}

function drawArenaProp(ctx, prop) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const x = Math.round(prop.x);
  const y = Math.round(prop.y);

  if (prop.kind === 'stone') {
    const r = prop.r || 8;
    // Sand shadow beneath compact ankle stone ball
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.ellipse(x + 1, y + r * 0.55, r * 1.05, r * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();

    // Carved spherical ankle weight
    ctx.fillStyle = '#6f685d';
    ctx.strokeStyle = '#1b1714';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y - 1, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Lower-right shadow crescent
    ctx.fillStyle = '#48423a';
    ctx.beginPath();
    ctx.arc(x + 1, y + 0.5, r - 1.5, 0.15, Math.PI * 0.95);
    ctx.fill();

    // Sunlit upper-left rim
    ctx.fillStyle = '#a8a093';
    ctx.beginPath();
    ctx.arc(x - 1.5, y - 2.5, r * 0.55, Math.PI * 0.95, Math.PI * 1.85);
    ctx.fill();

    // Compact weathered pixel chisel marks
    ctx.fillStyle = '#3d3730';
    ctx.fillRect(x - 3, y - 3, 2, 1);
    ctx.fillRect(x + 1, y + 1, 2, 2);

    // Forged black iron shackle ring bolted on top
    ctx.strokeStyle = '#0c0c10';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(x, y - r + 2, 2.8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#5e6573';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(x, y - r + 2, 2.8, Math.PI, Math.PI * 1.9);
    ctx.stroke();
  } else if (prop.kind === 'pillar') {
    const r = prop.r || 22;
    // Angled sunlit pillar shadow on sand
    ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.beginPath();
    ctx.ellipse(x + 22, y + 6, r * 1.65, r * 0.58, 0.18, 0, Math.PI * 2);
    ctx.fill();

    // Stepped Roman plinth base
    ctx.fillStyle = '#7c715e';
    ctx.strokeStyle = '#1f1914';
    ctx.lineWidth = 2;
    ctx.fillRect(x - 22, y - 6, 44, 14);
    ctx.strokeRect(x - 22, y - 6, 44, 14);
    ctx.fillStyle = '#b4a892';
    ctx.fillRect(x - 20, y - 6, 40, 4);

    // Fluted marble column shaft
    const shaftW = 30;
    const shaftH = 56;
    const sx = x - shaftW / 2;
    const sy = y - 6 - shaftH;
    ctx.fillStyle = '#b5aa94';
    ctx.fillRect(sx, sy, shaftW, shaftH);
    ctx.fillStyle = '#ded4be';
    ctx.fillRect(sx + 2, sy, 10, shaftH);
    ctx.fillStyle = '#8b806c';
    ctx.fillRect(sx + 18, sy, 10, shaftH);
    // Crisp fluted grooves
    ctx.fillStyle = '#6c6252';
    for (let fx = sx + 5; fx < sx + shaftW - 3; fx += 6) {
      ctx.fillRect(fx, sy + 2, 1.5, shaftH - 4);
    }
    ctx.strokeStyle = '#221b16';
    ctx.lineWidth = 2;
    ctx.strokeRect(sx, sy, shaftW, shaftH);

    // Forged black iron shackle collar band & anchor ring where chains attach
    const bandY = y - 20;
    ctx.fillStyle = '#14151a';
    ctx.fillRect(sx - 1, bandY, shaftW + 2, 7);
    ctx.strokeStyle = '#08080b';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(sx - 1, bandY, shaftW + 2, 7);
    ctx.fillStyle = '#535a68';
    ctx.fillRect(sx + 2, bandY + 1, shaftW - 6, 1.5);
    // Front iron ring loop
    ctx.strokeStyle = '#09090d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, bandY + 4, 4.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#636b7a';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(x, bandY + 4, 4.5, Math.PI, Math.PI * 1.9);
    ctx.stroke();

    // Weathered Corinthian column capital cap
    ctx.fillStyle = '#cfc4ac';
    ctx.fillRect(x - 19, sy - 10, 38, 11);
    ctx.fillStyle = '#ece2cc';
    ctx.fillRect(x - 19, sy - 10, 26, 4);
    ctx.strokeStyle = '#221b16';
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 19, sy - 10, 38, 11);
  }
  ctx.restore();
}

function drawCrowdAndBanners(ctx, time, favor, enemyColor) {
  // Bobbing spectators along the ellipse tiers
  const excite = 0.6 + (favor / 100) * 2.2;
  for (let i = 0; i < 64; i++) {
    const ang = (i / 64) * Math.PI * 2;
    const rx = ARENA_RX + 48 + (i % 3) * 24;
    const ry = ARENA_RY + 34 + (i % 3) * 16;
    const x = ARENA_CX + Math.cos(ang) * rx;
    const y = ARENA_CY - 8 + Math.sin(ang) * ry + Math.sin(time * 4 * excite + i * 1.7) * (1.5 * excite);
    if (x < 12 || x > ARENA_W - 12 || y < 12 || y > ARENA_H - 12) continue;
    ctx.fillStyle = i % 5 === 0 ? '#5c2620' : i % 3 === 0 ? '#4a3a2b' : '#31251d';
    ctx.beginPath();
    ctx.arc(x, y, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Swaying imperial banners along upper rim
  const bannerSpots = [200, 350, 650, 800];
  bannerSpots.forEach((bx, idx) => {
    const sway = Math.sin(time * 2.2 + idx) * 2.5;
    ctx.fillStyle = idx < 2 ? '#8f1b1b' : enemyColor;
    ctx.beginPath();
    ctx.moveTo(bx - 10, 18);
    ctx.lineTo(bx + 10, 18);
    ctx.lineTo(bx + 10 + sway, 54);
    ctx.lineTo(bx + sway, 46);
    ctx.lineTo(bx - 10 + sway, 54);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#d8a74a';
    ctx.lineWidth = 1;
    ctx.stroke();
  });
}

function drawArenaTrap(ctx, trap, time) {
  const { x, y, r = 24, kind, phase } = trap;
  ctx.save();

  // Recessed bronze-iron floor grate base
  ctx.fillStyle = '#201815';
  ctx.strokeStyle = kind === 'spike' ? '#4a4f57' : '#7a4526';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.62, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Inner grate slots / ember vents
  ctx.fillStyle = '#0e0b0a';
  const offsets = [[-11, -3], [0, -6], [11, -3], [-6, 3], [6, 3], [0, 0]];
  offsets.forEach(([ox, oy]) => {
    ctx.beginPath();
    ctx.ellipse(x + ox, y + oy, 3.2, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  if (phase === 'telegraph') {
    const pulse = 0.45 + 0.55 * Math.sin(time * 18);
    ctx.strokeStyle = kind === 'spike'
      ? `rgba(255, 82, 72, ${0.5 + pulse * 0.45})`
      : `rgba(255, 160, 42, ${0.5 + pulse * 0.45})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(x, y, r + 4, (r + 4) * 0.62, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (kind === 'spike') {
      const jitter = Math.sin(time * 45) * 1.2;
      ctx.fillStyle = '#adb6c4';
      offsets.forEach(([ox, oy]) => {
        ctx.fillRect(x + ox - 1 + jitter, y + oy - 4, 2, 4);
      });
    } else {
      ctx.fillStyle = `rgba(255, 125, 36, ${0.35 + pulse * 0.4})`;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 0.72, r * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (phase === 'active') {
    if (kind === 'spike') {
      const prog = Math.min(1, (trap.maxTimer - trap.timer) / 0.12);
      const h = 22 * Math.max(0.35, prog);
      const spikePts = [[-12, -2], [-6, -7], [4, -7], [12, -2], [-8, 4], [0, 1], [8, 4]];
      spikePts.forEach(([ox, oy]) => {
        const sx = x + ox;
        const sy = y + oy;
        ctx.fillStyle = '#5c6470';
        ctx.beginPath();
        ctx.moveTo(sx - 3, sy);
        ctx.lineTo(sx, sy - h);
        ctx.lineTo(sx + 3, sy);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#e4ebf5';
        ctx.beginPath();
        ctx.moveTo(sx - 1.5, sy - 2);
        ctx.lineTo(sx, sy - h);
        ctx.lineTo(sx + 0.5, sy - 2);
        ctx.closePath();
        ctx.fill();
      });
    } else {
      // Blazing layered fire vent column
      ctx.fillStyle = 'rgba(255, 95, 25, 0.42)';
      ctx.beginPath();
      ctx.ellipse(x, y, r + 3, (r + 3) * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
      for (let f = 0; f < 5; f++) {
        const fx = x - 11 + f * 5.5 + Math.sin(time * 22 + f) * 2.2;
        const fh = 24 + Math.sin(time * 26 + f * 1.9) * 8;
        ctx.fillStyle = '#ff4a1c';
        ctx.beginPath();
        ctx.moveTo(fx - 4, y + 2);
        ctx.lineTo(fx, y - fh);
        ctx.lineTo(fx + 4, y + 2);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#ffaa30';
        ctx.beginPath();
        ctx.moveTo(fx - 2.2, y + 1);
        ctx.lineTo(fx, y - fh * 0.68);
        ctx.lineTo(fx + 2.2, y + 1);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#fff2a6';
        ctx.fillRect(fx - 1, y - fh * 0.36, 2, 4);
      }
    }
  }
  ctx.restore();
}

function drawCrowdDrop(ctx, drop, isHovered, time) {
  const inFlight = drop.flight < 1;
  const p = Math.min(1, Math.max(0, drop.flight));
  const gx = inFlight ? (drop.startX + (drop.x - drop.startX) * p) : drop.x;
  const gy = inFlight ? (drop.startY + (drop.y - drop.startY) * p) : drop.y;
  const arcH = drop.arcHeight || 76;
  const zLift = inFlight ? Math.sin(p * Math.PI) * arcH : (Math.sin(drop.bobPhase) * 2.2);

  ctx.save();
  // Ground shadow
  ctx.fillStyle = inFlight ? 'rgba(0,0,0,0.28)' : 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(gx, gy + 8, inFlight ? 8 : 11, inFlight ? 3.5 : 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Pulsing target beacon ring once landed
  if (!inFlight) {
    const pulse = 0.5 + 0.5 * Math.sin(time * 6 + drop.bobPhase);
    const ringCol = drop.kind === 'wine'
      ? `rgba(110, 230, 132, ${0.45 + pulse * 0.4})`
      : drop.kind === 'crowd_chair'
        ? `rgba(235, 175, 92, ${0.5 + pulse * 0.45})`
        : drop.kind === 'crowd_club'
          ? `rgba(210, 165, 102, ${0.5 + pulse * 0.45})`
          : drop.kind === 'crowd_sword'
            ? `rgba(225, 232, 242, ${0.5 + pulse * 0.45})`
            : drop.kind === 'dropped_weapon'
              ? `rgba(255, 178, 86, ${0.55 + pulse * 0.42})`
              : drop.kind === 'dropped_shield'
                ? `rgba(122, 206, 255, ${0.55 + pulse * 0.42})`
                : drop.kind === 'fury_oil'
                  ? `rgba(255, 136, 77, ${0.5 + pulse * 0.45})`
                  : `rgba(133, 214, 255, ${0.5 + pulse * 0.45})`;
    ctx.strokeStyle = isHovered ? '#ffffff' : ringCol;
    ctx.lineWidth = isHovered ? 2.4 : 1.6;
    ctx.beginPath();
    ctx.ellipse(gx, gy + 6, 15 + pulse * 2, 7.5 + pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const ix = Math.round(gx);
  const iy = Math.round(gy - zLift);
  ctx.translate(ix, iy);
  if (inFlight) ctx.rotate(p * Math.PI * 3.5);

  if (drop.kind === 'crowd_chair') {
    // Roman wooden chair with backrest & seat
    ctx.fillStyle = '#8b5a2b';
    ctx.strokeStyle = '#24140a';
    ctx.lineWidth = 1.4;
    ctx.fillRect(-5, -9, 2.5, 11);
    ctx.strokeRect(-5, -9, 2.5, 11);
    ctx.fillRect(3, -5, 2.5, 7);
    ctx.strokeRect(3, -5, 2.5, 7);
    ctx.fillStyle = '#a8703b';
    ctx.fillRect(-6, -1, 12, 3);
    ctx.strokeRect(-6, -1, 12, 3);
    ctx.fillRect(-5, -9, 10, 2.5);
    ctx.strokeRect(-5, -9, 10, 2.5);
    ctx.fillStyle = '#6e451e';
    ctx.fillRect(-5, 2, 2.5, 6);
    ctx.fillRect(3, 2, 2.5, 6);
  } else if (drop.kind === 'crowd_club') {
    // Heavy gnarled oak club with iron rivets
    ctx.save();
    ctx.rotate(-0.45);
    ctx.fillStyle = '#6b4728';
    ctx.strokeStyle = '#211309';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-2, 7);
    ctx.lineTo(-4, -6);
    ctx.lineTo(4, -6);
    ctx.lineTo(2, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9aa3b2';
    ctx.fillRect(-2, -4, 2, 2);
    ctx.fillRect(1, -2, 2, 2);
    ctx.restore();
  } else if (drop.kind === 'crowd_sword') {
    // Gleaming crowd gladius & bronze crossguard
    ctx.save();
    ctx.rotate(0.55);
    ctx.fillStyle = '#dfe6ee';
    ctx.strokeStyle = '#252c36';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-1.5, 3);
    ctx.lineTo(-1.5, -10);
    ctx.lineTo(0, -13);
    ctx.lineTo(1.5, -10);
    ctx.lineTo(1.5, 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d4a64a';
    ctx.fillRect(-4, 2, 8, 2.4);
    ctx.fillRect(-1.2, 4.4, 2.4, 3);
    ctx.restore();
  } else if (drop.kind === 'dropped_weapon') {
    ctx.save();
    ctx.rotate(0.7);
    const arch = drop.archetype || 'gladius';
    if (arch === 'heavy_axe') {
      ctx.fillStyle = '#5c3c22';
      ctx.fillRect(-1.5, -9, 3, 17);
      ctx.fillStyle = '#b9c2cc';
      ctx.fillRect(0, -9, 7, 6);
    } else if (arch === 'spear' || arch === 'trident_net') {
      ctx.fillStyle = '#6b4728';
      ctx.fillRect(-1.2, -10, 2.4, 19);
      ctx.fillStyle = arch === 'trident_net' ? '#9be8ff' : '#dfe6ee';
      ctx.fillRect(-3, -13, 6, 4);
    } else {
      ctx.fillStyle = '#dce3ec';
      ctx.fillRect(-1.6, -10, 3.2, 13);
      ctx.fillStyle = '#b88d3a';
      ctx.fillRect(-3.5, 2, 7, 2.2);
    }
    ctx.restore();
  } else if (drop.kind === 'dropped_shield') {
    ctx.save();
    if (drop.shieldStyle === 'round') {
      ctx.fillStyle = '#96763b';
      ctx.strokeStyle = '#d8a74a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, 0, 7, 5, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = '#7d201c';
      ctx.strokeStyle = '#d8a74a';
      ctx.lineWidth = 1.8;
      ctx.rotate(0.28);
      ctx.fillRect(-7, -5, 14, 10);
      ctx.strokeRect(-7, -5, 14, 10);
      ctx.fillStyle = '#d8a74a';
      ctx.fillRect(-2, -2, 4, 4);
    }
    ctx.restore();
  } else if (drop.kind === 'wine') {
    // Crimson-terracotta amphora with golden handles
    ctx.strokeStyle = '#d8a74a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(-5, -3, 3.2, Math.PI * 0.5, Math.PI * 1.5);
    ctx.arc(5, -3, 3.2, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    ctx.fillStyle = '#a8362a';
    ctx.strokeStyle = '#240f0c';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 5.5, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d67c52';
    ctx.fillRect(-2.5, -9, 5, 3);
    ctx.fillStyle = '#6ee684';
    ctx.fillRect(-1, -2, 2, 4);
    ctx.fillRect(-2, -1, 4, 2);
  } else if (drop.kind === 'fury_oil') {
    // Glowing amber-red glass fury phial
    ctx.fillStyle = 'rgba(255, 110, 40, 0.35)';
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e64c24';
    ctx.strokeStyle = '#2b1008';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(0, 1, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffcf5c';
    ctx.fillRect(-2, -7, 4, 3);
    ctx.fillRect(-2, -1, 2, 2);
  } else {
    // Aegis Charm: azure-gold mini Roman shield medallion
    ctx.fillStyle = '#2a78b8';
    ctx.strokeStyle = '#f2c96d';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 6, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f2c96d';
    ctx.fillRect(-1.5, -2.5, 3, 5);
  }
  ctx.restore();
}

function drawBeast25D(ctx, u, g, opts = {}) {
  const { isHovered, isTargeted, time = 0 } = opts;
  const x = u.x;
  const y = u.y;
  const isLion = g.beastType === 'arena_lion';
  const dir = Math.cos(u.facing || 0) >= 0 ? 1 : -1;

  // Ground shadow
  ctx.beginPath();
  ctx.ellipse(x, y + 11, isLion ? 20 : 15, isLion ? 7.5 : 5.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.44)';
  ctx.fill();

  if (u.state === 'downed' || u.state === 'dead') {
    ctx.save();
    ctx.translate(x, y + 5);
    ctx.scale(dir, 1);
    ctx.globalAlpha = 0.85;
    ctx.fillStyle = isLion ? '#b87b2d' : '#573c2c';
    ctx.beginPath();
    ctx.ellipse(0, 0, isLion ? 17 : 12, isLion ? 7 : 5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (isLion) {
      ctx.fillStyle = '#6b3412';
      ctx.beginPath();
      ctx.arc(10, -1, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#8b1414';
    ctx.fillRect(-4, -2, 8, 4);
    ctx.restore();
    return;
  }

  // Target / hover ring
  ctx.beginPath();
  ctx.ellipse(x, y + 10, isLion ? 21 : 16, 8, 0, 0, Math.PI * 2);
  if (isTargeted) {
    ctx.strokeStyle = '#57d4eb';
    ctx.lineWidth = 2.6;
  } else if (isHovered) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
  } else {
    ctx.strokeStyle = 'rgba(210, 62, 46, 0.52)';
    ctx.lineWidth = 1.5;
  }
  ctx.stroke();

  const stride = u.animState === 'move' ? Math.sin(u.walkPhase || 0) * 5.5 : 0;
  const lunge = u.animState === 'strike' ? Math.sin((1 - (u.animTimer / Math.max(0.01, u.animMaxTimer || 0.35))) * Math.PI) * 8 * dir : 0;
  const bob = u.animState === 'move' ? -Math.abs(Math.sin(u.walkPhase || 0)) * 2.2 : Math.sin(time * 3.5) * 0.9;
  const rx = u.hitRecoilX || 0;
  const ry = u.hitRecoilY || 0;

  ctx.save();
  ctx.translate(x + lunge + rx, y + ry + bob);
  if (Math.abs(u.hurtTilt || 0) > 0.005) ctx.rotate(u.hurtTilt);
  ctx.scale(dir, 1);
  if (u.flashTimer > 0) ctx.filter = 'brightness(2.2)';

  const bodyLen = isLion ? 18 : 13;
  const bodyH = isLion ? 9 : 6.5;

  // Tail
  ctx.strokeStyle = isLion ? '#b87c2e' : '#4f3526';
  ctx.lineWidth = isLion ? 2.4 : 2.0;
  ctx.beginPath();
  ctx.moveTo(-bodyLen + 2, -6);
  ctx.quadraticCurveTo(-bodyLen - 7, -12 + Math.sin(time * 6) * 3, -bodyLen - 9, -4);
  ctx.stroke();
  if (isLion) {
    ctx.fillStyle = '#5e2c0e';
    ctx.beginPath();
    ctx.arc(-bodyLen - 9, -4, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Articulated 4 legs
  ctx.strokeStyle = isLion ? '#9c6320' : '#402a1d';
  ctx.lineWidth = isLion ? 3.5 : 2.6;
  ctx.beginPath();
  ctx.moveTo(-bodyLen + 5, -2); ctx.lineTo(-bodyLen + 4 - stride, 10);
  ctx.moveTo(bodyLen - 5, -2); ctx.lineTo(bodyLen - 3 + stride, 10);
  ctx.stroke();

  // Body torso
  ctx.fillStyle = isLion ? '#d49237' : '#694732';
  ctx.strokeStyle = '#1f130c';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, -5, bodyLen, bodyH, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Front legs
  ctx.strokeStyle = isLion ? '#d49237' : '#694732';
  ctx.lineWidth = isLion ? 3.8 : 2.8;
  ctx.beginPath();
  ctx.moveTo(-bodyLen + 8, -1); ctx.lineTo(-bodyLen + 9 + stride, 11);
  ctx.moveTo(bodyLen - 7, -1); ctx.lineTo(bodyLen - 5 - stride, 11);
  ctx.stroke();

  if (isLion) {
    // Dark bronze shaggy mane
    ctx.fillStyle = '#6e3411';
    ctx.beginPath();
    ctx.arc(bodyLen - 3, -10, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Snarling lion head
    ctx.fillStyle = '#de9d3e';
    ctx.beginPath();
    ctx.arc(bodyLen + 1, -10, 6.8, 0, Math.PI * 2);
    ctx.fill();
    // Ears, eye & fangs
    ctx.fillStyle = '#7a3b14';
    ctx.fillRect(bodyLen - 3, -18, 3, 3);
    ctx.fillStyle = '#fff099';
    ctx.fillRect(bodyLen + 3, -12, 2.2, 2);
    ctx.fillStyle = '#f5eedc';
    ctx.fillRect(bodyLen + 4, -7, 3, 2);
  } else {
    // Spiked gold collar on War Hound
    ctx.strokeStyle = '#d8a74a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(bodyLen - 5, -10);
    ctx.lineTo(bodyLen - 2, -2);
    ctx.stroke();
    // Hound head & pointed ear
    ctx.fillStyle = '#754f38';
    ctx.beginPath();
    ctx.ellipse(bodyLen + 2, -10, 6.2, 4.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#472d1e';
    ctx.beginPath();
    ctx.moveTo(bodyLen - 1, -13); ctx.lineTo(bodyLen - 3, -19); ctx.lineTo(bodyLen + 2, -14);
    ctx.fill();
    ctx.fillStyle = '#ffcf70';
    ctx.fillRect(bodyLen + 3, -12, 2, 2);
    ctx.fillStyle = '#f5eedc';
    ctx.fillRect(bodyLen + 5, -8, 2.5, 1.5);
  }
  ctx.filter = 'none';
  ctx.restore();

  // Overhead HP & Stamina bars
  const barW = isLion ? 40 : 32;
  const barY = y - (isLion ? 34 : 28);
  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.fillRect(x - barW / 2 - 1, barY - 1, barW + 2, 7);
  const hpPct = Math.max(0, u.hp / Math.max(1, u.maxHp));
  ctx.fillStyle = '#d43f35';
  ctx.fillRect(x - barW / 2, barY, barW * hpPct, 4.5);

  ctx.font = 'bold 10px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5c470';
  ctx.fillText(g.name, x, barY - 4);
}

export function drawGladiator25D(ctx, u, opts = {}) {
  const { isSelected, isHovered, isTargeted, time = 0 } = opts;
  const g = u.source;
  if (g?.isBeast) {
    drawBeast25D(ctx, u, g, opts);
    return;
  }
  const x = u.x;
  const y = u.y;
  const scale = g.isBoss ? 1.24 : 1.0;

  // Ground shadow (anchored at ground plane, subtle stride/roll width modulation)
  const isRolling = u.state === 'alive' && u.animState === 'roll';
  const shadowStride = (u.state === 'alive' && u.animState === 'move')
    ? 1 + Math.cos((u.walkPhase || 0) * 2) * 0.08
    : 1;
  const shadowRx = isRolling ? 19 * scale : 16 * scale * shadowStride;
  const shadowRy = isRolling ? 5.5 * scale : 7 * scale;
  ctx.beginPath();
  ctx.ellipse(x, y + 12 * scale, shadowRx, shadowRy, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.fill();

  if (u.state === 'downed' || u.state === 'dead') {
    const sprite = getGladiatorSprite(g.weapon.archetype, g.isBoss);
    const dir = Math.cos(u.facing) >= 0 ? 1 : -1;
    if (sprite) {
      const spSize = 62 * scale;
      ctx.save();
      ctx.translate(x, y + 6);
      ctx.rotate(dir * Math.PI * 0.5);
      ctx.globalAlpha = 0.88;
      ctx.drawImage(sprite, -spSize / 2, -spSize / 2, spSize, spSize);
      ctx.restore();
      return;
    }
    // Downed body fallback
    ctx.save();
    ctx.translate(x, y + 4);
    ctx.fillStyle = g.visual.tunic;
    ctx.fillRect(-16, -6, 28, 11);
    ctx.fillStyle = g.visual.skin;
    ctx.beginPath();
    ctx.arc(-18, -1, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#8b1414';
    ctx.fillRect(-6, -3, 10, 5);
    ctx.restore();
    return;
  }

  if (u.state === 'waiting') {
    ctx.save();
    ctx.globalAlpha = 0.72;
    drawStandingBody(ctx, u, g, scale, false, false, false, time);
    ctx.globalAlpha = 1;
    ctx.font = 'bold 9px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#d8a74a';
    ctx.fillText(getLang() === 'tr' ? 'SIRADA' : 'WAIT', x, y + 23 * scale);
    ctx.restore();
    return;
  }

  drawStandingBody(ctx, u, g, scale, isSelected, isHovered, isTargeted, time);
}

function drawStandingBody(ctx, u, g, scale, isSelected, isHovered, isTargeted, time) {
  const x = u.x;
  const y = u.y;

  // Selection / Allegiance / Defiance ring
  ctx.beginPath();
  ctx.ellipse(x, y + 11 * scale, 18 * scale, 8 * scale, 0, 0, Math.PI * 2);
  if (isSelected) {
    ctx.strokeStyle = '#f2c96d';
    ctx.lineWidth = 2.6;
  } else if (isTargeted) {
    ctx.strokeStyle = '#57d4eb';
    ctx.lineWidth = 2.6;
  } else if (u.order?.defying) {
    ctx.strokeStyle = '#ff4d45';
    ctx.lineWidth = 2.4;
  } else if (isHovered) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
  } else {
    ctx.strokeStyle = u.team === 'player' ? 'rgba(216,167,74,0.45)' : 'rgba(180,45,45,0.45)';
    ctx.lineWidth = 1.4;
  }
  ctx.stroke();

  // Active Crowd Pickup Buff Auras (Fury / Aegis)
  if ((u.furyTimer || 0) > 0) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 120, 48, ${0.55 + Math.sin(time * 10) * 0.25})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(x, y + 9 * scale, 22 * scale, 9.5 * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  if ((u.aegisTimer || 0) > 0) {
    ctx.save();
    ctx.strokeStyle = `rgba(115, 208, 255, ${0.55 + Math.cos(time * 9) * 0.25})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(x, y - 14 * scale, 23 * scale, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Murmillo Shield Wall tactical barrier arc when Defending or Holding
  if (!u.shieldLost && g.weapon.archetype === 'gladius' && (u.order?.command === 'hold' || u.order?.command === 'defend')) {
    ctx.save();
    ctx.strokeStyle = 'rgba(242, 201, 109, 0.58)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y - 4, 26 * scale, u.facing - 0.85, u.facing + 0.85);
    ctx.stroke();
    ctx.restore();
  }

  const dir = Math.cos(u.facing) >= 0 ? 1 : -1;
  const stride = u.animState === 'move' ? Math.sin(u.walkPhase) * 4.5 : 0;
  const strikeProgress = u.animState === 'strike'
    ? 1 - Math.max(0, u.animTimer) / Math.max(0.01, u.animMaxTimer || 0.32)
    : -1;
  const lunge = strikeProgress >= 0 ? dir * Math.sin(strikeProgress * Math.PI) * 9 : 0;
  const rx = u.hitRecoilX || 0;
  const ry = u.hitRecoilY || 0;
  const tilt = u.hurtTilt || 0;
  const sprite = getGladiatorSprite(g.weapon.archetype, g.isBoss);
  const rigAtlas = getGladiatorRigAtlas(g.weapon.archetype, g.isBoss);
  const attackSheet = (u.animState === 'strike' && strikeProgress >= 0)
    ? getGladiatorAttackSheet(g.weapon.archetype, g.isBoss)
    : null;
  const defendSprite = getGladiatorDefendSprite(g.weapon.archetype, g.isBoss);
  const walkSheet = u.animState === 'move' ? getGladiatorWalkSheet(g.weapon.archetype, g.isBoss) : null;
  const spriteSize = 68 * scale;

  const isAttacking = (u.animState === 'strike' && strikeProgress >= 0 && !!attackSheet);
  const isDefendingPose = (!isAttacking && !!defendSprite && (
    u.animState === 'block'
    || u.shieldSlamTimer > 0
    || (u.animState !== 'move' && (u.isGuarding || u.shieldRaiseTimer > 0))
  ));

  if (u.animState === 'roll') {
    const rollProg = Math.min(1, Math.max(0, 1 - (u.rollTimer || 0) / Math.max(0.01, u.rollMaxTimer || 0.34)));
    const rollSprite = getGladiatorRollSprite(g.weapon.archetype) || sprite;
    const hop = Math.sin(rollProg * Math.PI) * 5.5 * scale;
    const spinDir = u.rollSpinDir || dir;
    const spinAngle = spinDir * rollProg * Math.PI * 2;
    ctx.save();
    ctx.translate(x, y - 14 * scale - hop);

    ctx.save();
    ctx.strokeStyle = u.rollTrailColor || '#e6cfa3';
    ctx.globalAlpha = 0.65 * Math.sin(rollProg * Math.PI);
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 21 * scale, spinAngle - spinDir * 2.1, spinAngle - spinDir * 0.35, spinDir < 0);
    ctx.stroke();
    ctx.restore();

    ctx.rotate(spinAngle);
    ctx.scale(spinDir >= 0 ? 1 : -1, 1);
    if (rollSprite) {
      const rSize = rollSprite === sprite ? 52 * scale : 58 * scale;
      ctx.drawImage(rollSprite, -rSize / 2, -rSize / 2, rSize, rSize);
    }
    ctx.restore();
  } else if (rigAtlas) {
    drawSkeletalGladiator(ctx, u, g, { rigAtlas, scale, time, strikeProgress });
  } else if (sprite || attackSheet || defendSprite || walkSheet) {
    const idSeed = (u.id?.charCodeAt(u.id.length - 1) || 0) * 0.7;
    const strikeTilt = (!isAttacking && strikeProgress >= 0) ? dir * Math.sin(strikeProgress * Math.PI) * 0.075 : 0;
    const totalTilt = tilt + strikeTilt;
    const guardShift = isDefendingPose
      ? (u.shieldSlamTimer > 0 ? dir * 6 : u.animState === 'block' ? -dir * 2.5 : 0)
      : 0;
    ctx.save();
    ctx.translate(x + lunge + rx + guardShift, y + ry + 11);
    if (Math.abs(totalTilt) > 0.005) ctx.rotate(totalTilt);
    if (u.flashTimer > 0) ctx.filter = 'brightness(2.2)';

    if (isAttacking) {
      let fIdx = strikeProgress < 0.22 ? 0 : strikeProgress < 0.56 ? 1 : strikeProgress < 0.80 ? 2 : 3;
      if ((g.weapon.archetype === 'dual_sicae' || g.weapon.archetype === 'daggers') && u.strikeHand === 1) {
        if (fIdx === 1) fIdx = 2;
        else if (fIdx === 2) fIdx = 1;
      }
      ctx.scale(dir, 1);
      ctx.drawImage(
        attackSheet.img,
        fIdx * attackSheet.frameW, 0, attackSheet.frameW, attackSheet.frameH,
        -spriteSize / 2, -spriteSize + 4, spriteSize, spriteSize
      );
    } else if (isDefendingPose) {
      ctx.scale(dir, 1);
      ctx.drawImage(defendSprite, -spriteSize / 2, -spriteSize + 4, spriteSize, spriteSize);
    } else if (walkSheet) {
      const normPhase = (((u.walkPhase || 0) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const frameIdx = Math.floor((normPhase / (Math.PI * 2)) * walkSheet.frames) % walkSheet.frames;
      ctx.scale(dir, 1);
      ctx.drawImage(
        walkSheet.img,
        frameIdx * walkSheet.frameW, 0, walkSheet.frameW, walkSheet.frameH,
        -spriteSize / 2, -spriteSize + 4, spriteSize, spriteSize
      );
    } else if (sprite) {
      const breatheY = u.animState === 'idle' ? 1 + Math.sin(time * 2.4 + idSeed) * 0.015 : 1;
      ctx.scale(dir, breatheY);
      ctx.drawImage(sprite, -spriteSize / 2, -spriteSize + 4, spriteSize, spriteSize);
    }
    ctx.filter = 'none';

    if (u.shieldSlamTimer > 0 || u.animState === 'block' || (u.animState === 'move' && u.isGuarding)) {
      ctx.strokeStyle = u.shieldSlamTimer > 0 ? '#fff2a6' : '#cfe6ff';
      ctx.lineWidth = u.shieldSlamTimer > 0 ? 3 : 2;
      ctx.beginPath();
      ctx.arc(16 * scale, -24 * scale, 16 * scale, -0.55, 0.55);
      ctx.stroke();
    }
    if (u.rootedTimer > 0) {
      ctx.strokeStyle = '#d9c598';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let k = -14; k <= 14; k += 6) {
        ctx.moveTo(k, -38); ctx.lineTo(k - 4, 2);
        ctx.moveTo(-14, k - 18); ctx.lineTo(14, k - 14);
      }
      ctx.stroke();
    }
    ctx.restore();
  } else {
    ctx.save();
    ctx.translate(x + lunge + rx, y + ry + 10);
    if (Math.abs(tilt) > 0.005) ctx.rotate(tilt);
    ctx.translate(0, -10);
    ctx.scale(scale, scale);

    // Legs
    ctx.strokeStyle = g.visual.skin;
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.moveTo(-5, 0); ctx.lineTo(-6 + stride, 12);
    ctx.moveTo(5, 0); ctx.lineTo(6 - stride, 12);
    ctx.stroke();

    // Leather greaves / sandals
    ctx.fillStyle = '#4a311e';
    ctx.fillRect(-8 + stride, 8, 5, 5);
    ctx.fillRect(4 - stride, 8, 5, 5);

    // Torso & Armor
    const flash = u.flashTimer > 0;
    ctx.fillStyle = flash ? '#ffe6e0' : g.visual.tunic;
    ctx.fillRect(-9, -20, 18, 21);

    if (!flash) {
      if (g.armor.armorClass === 'heavy') {
        ctx.fillStyle = '#7e848c';
        ctx.fillRect(-9, -19, 18, 16);
        ctx.strokeStyle = '#383d42';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-9, -14); ctx.lineTo(9, -14);
        ctx.moveTo(-9, -9); ctx.lineTo(9, -9);
        ctx.stroke();
      } else if (g.armor.armorClass === 'medium') {
        ctx.fillStyle = '#9c783b';
        ctx.fillRect(-8, -18, 16, 14);
      } else {
        ctx.fillStyle = '#b58d46';
        ctx.fillRect(dir > 0 ? -10 : 4, -20, 6, 7);
      }
      if (u.hp < u.maxHp * 0.5) {
        ctx.fillStyle = '#a31717';
        ctx.fillRect(-4, -14, 6, 5);
      }
    }

    // Head & Roman Helmet
    ctx.fillStyle = flash ? '#ffe6e0' : g.visual.skin;
    ctx.beginPath();
    ctx.arc(0, -27, 7, 0, Math.PI * 2);
    ctx.fill();

    drawHelmet(ctx, g.armor.helmetStyle, dir, g.isBoss, u.team);

    // Weapon & Offhand
    drawWeaponAndShield(ctx, g.weapon.archetype, dir, strikeProgress, u.shieldRaiseTimer > 0, {
      hand: u.strikeHand || 0,
      shieldSlam: u.shieldSlamTimer > 0,
      netCasting: u.netCastTimer > 0,
      braced: g.weapon.archetype === 'spear' && (u.order?.command === 'hold' || u.order?.command === 'defend'),
    });

    // Rooted Retiarius Net overlay
    if (u.rootedTimer > 0) {
      ctx.strokeStyle = '#d9c598';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let k = -10; k <= 10; k += 5) {
        ctx.moveTo(k, -24); ctx.lineTo(k - 4, 10);
        ctx.moveTo(-10, k - 6); ctx.lineTo(10, k - 2);
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  // Overhead HP & Stamina bars
  const barW = 38 * scale;
  const barY = sprite ? y - 62 * scale : y - 44 * scale;
  ctx.fillStyle = 'rgba(0,0,0,0.75)';
  ctx.fillRect(x - barW / 2 - 1, barY - 1, barW + 2, 9);

  const hpPct = Math.max(0, u.hp / Math.max(1, u.maxHp));
  ctx.fillStyle = u.team === 'player' ? (hpPct < 0.35 ? '#e85a4f' : '#5ac46e') : '#d43f35';
  ctx.fillRect(x - barW / 2, barY, barW * hpPct, 4.5);

  const stamPct = Math.max(0, u.stamina / Math.max(1, u.maxStamina));
  ctx.fillStyle = '#e6b84c';
  ctx.fillRect(x - barW / 2, barY + 5.5, barW * stamPct, 2);

  // Name tag & active command pill
  ctx.font = 'bold 10px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = u.team === 'player' ? '#f5e8cc' : '#f2b8b3';
  const weaponTag = u.tempWeapon
    ? (u.tempWeapon.kind === 'crowd_chair' ? ' 🪑' : u.tempWeapon.kind === 'crowd_club' ? ' 🪵' : ' ⚔️')
    : u.disarmedWeapon
      ? ' 👊'
      : '';
  ctx.fillText(`${g.name}${weaponTag}`, x, barY - 4);
  if (u.order) {
    ctx.font = 'bold 9px Consolas, monospace';
    ctx.fillStyle = u.order.defying ? '#ff6961' : '#f2c96d';
    const cmdText = getCommandLabel(u.order.command);
    const defyPrefix = getLang() === 'tr' ? 'İSYAN:' : 'DEFY:';
    ctx.fillText(u.order.defying ? `${defyPrefix}${cmdText}` : cmdText, x, y + 24 * scale);
  }
}

function drawHelmet(ctx, style, dir, isBoss, team) {
  if (style === 'galerus') return; // Retiarius fights bare-headed!
  ctx.fillStyle = isBoss ? '#d8a74a' : '#8b9199';
  ctx.beginPath();
  ctx.arc(0, -28, 7.6, Math.PI, Math.PI * 2);
  ctx.fill();
  // Cheek guards
  ctx.fillRect(-7, -28, 3, 7);
  ctx.fillRect(4, -28, 3, 7);

  // Crest plume
  if (style === 'murmillo' || style === 'thraex' || style === 'imperial' || isBoss) {
    ctx.fillStyle = isBoss ? '#f2c96d' : team === 'player' ? '#b82525' : '#3a6e8c';
    ctx.beginPath();
    ctx.ellipse(-dir * 1, -37, 7, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWeaponAndShield(ctx, arch, dir, strikeProgress, blocking, opts = {}) {
  const { hand = 0, shieldSlam = false, netCasting = false, braced = false } = opts;
  let swing = -0.2 * dir;
  let thrustOffset = 0;
  let offSwing = 0.25 * dir;

  if (strikeProgress >= 0) {
    if (arch === 'spear') {
      swing = 1.25 * dir;
      thrustOffset = Math.sin(strikeProgress * Math.PI) * 22;
    } else if (arch === 'trident_net') {
      swing = 1.15 * dir;
      thrustOffset = Math.sin(strikeProgress * Math.PI) * 18;
    } else if (arch === 'heavy_axe') {
      // Dramatic overhead wind-up then wide crushing cleave
      swing = strikeProgress < 0.35
        ? (-0.3 - (strikeProgress / 0.35) * 1.15) * dir
        : (-1.45 + ((strikeProgress - 0.35) / 0.65) * 3.1) * dir;
      thrustOffset = Math.sin(strikeProgress * Math.PI) * 6;
    } else if (arch === 'dual_sicae') {
      const activeArc = strikeProgress < 0.25
        ? (-0.25 - (strikeProgress / 0.25) * 0.55) * dir
        : (-0.8 + ((strikeProgress - 0.25) / 0.75) * 2.15) * dir;
      if (hand === 0) {
        swing = activeArc;
        offSwing = 0.45 * dir;
      } else {
        swing = -0.45 * dir;
        offSwing = -activeArc * 0.9;
      }
      thrustOffset = Math.sin(strikeProgress * Math.PI) * 7;
    } else if (arch === 'daggers') {
      const doubleJab = Math.sin(strikeProgress * Math.PI * 2);
      swing = (0.95 + doubleJab * 0.45) * dir;
      offSwing = (0.95 - doubleJab * 0.45) * dir;
      thrustOffset = Math.abs(doubleJab) * 9;
    } else {
      // Gladius crisp shield-line thrust-cut
      swing = strikeProgress < 0.25
        ? (-0.2 - (strikeProgress / 0.25) * 0.35) * dir
        : (-0.55 + ((strikeProgress - 0.25) / 0.75) * 1.75) * dir;
      thrustOffset = Math.sin(strikeProgress * Math.PI) * 8;
    }
  } else if (braced) {
    swing = 1.32 * dir;
    thrustOffset = 4;
  }

  // Offhand shield / second weapon / weighted net
  if (arch === 'gladius' || arch === 'spear') {
    ctx.save();
    const shieldAdvance = shieldSlam ? 6 : blocking ? 3 : 0;
    ctx.translate(dir * (7 + shieldAdvance), -11);
    ctx.fillStyle = arch === 'gladius' ? '#7d201c' : '#96763b';
    ctx.strokeStyle = shieldSlam ? '#fff2a6' : '#d8a74a';
    ctx.lineWidth = shieldSlam ? 2.4 : 1.5;
    if (arch === 'gladius') {
      ctx.fillRect(-4, -9, 8, 18);
      ctx.strokeRect(-4, -9, 8, 18);
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  } else if (arch === 'trident_net') {
    ctx.save();
    ctx.translate(netCasting ? dir * 4 : -dir * 9, netCasting ? -16 : -8);
    if (netCasting) ctx.rotate(dir * 1.2);
    ctx.strokeStyle = netCasting ? '#9be8ff' : '#d6c39c';
    ctx.lineWidth = netCasting ? 2.0 : 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, netCasting ? 8 : 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Offhand blade for dual_sicae & daggers
  if (arch === 'dual_sicae') {
    ctx.save();
    ctx.translate(-dir * 7 + (hand === 1 ? dir * 8 : 0), -12);
    ctx.rotate(offSwing);
    ctx.strokeStyle = '#dce2e8';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-dir * 4, -9, dir * 3, -17);
    ctx.stroke();
    ctx.restore();
  } else if (arch === 'daggers') {
    ctx.save();
    ctx.translate(-dir * 7 + (strikeProgress >= 0 ? dir * (8 - thrustOffset * 0.4) : 0), -10);
    ctx.rotate(offSwing);
    ctx.fillStyle = '#dce2e8';
    ctx.fillRect(-1.3, -12, 2.6, 11);
    ctx.restore();
  }

  // Primary Weapon
  ctx.save();
  ctx.translate(dir * (8 + thrustOffset), -13);
  ctx.rotate(swing);
  if (arch === 'spear') {
    ctx.strokeStyle = '#634328';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 14); ctx.lineTo(0, -28);
    ctx.stroke();
    ctx.fillStyle = '#dfe6ee';
    ctx.beginPath();
    ctx.moveTo(-3.2, -28); ctx.lineTo(0, -38); ctx.lineTo(3.2, -28);
    ctx.fill();
  } else if (arch === 'trident_net') {
    ctx.strokeStyle = '#634328';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 12); ctx.lineTo(0, -24);
    ctx.stroke();
    ctx.fillStyle = '#cdd5de';
    ctx.beginPath();
    ctx.moveTo(-2.5, -24); ctx.lineTo(0, -34); ctx.lineTo(2.5, -24);
    ctx.fill();
    ctx.strokeStyle = '#cdd5de';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-4.5, -23); ctx.lineTo(-4.5, -31);
    ctx.moveTo(4.5, -23); ctx.lineTo(4.5, -31);
    ctx.stroke();
  } else if (arch === 'heavy_axe') {
    ctx.strokeStyle = '#5c3c22';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, 12); ctx.lineTo(0, -25);
    ctx.stroke();
    ctx.fillStyle = '#b4bcc4';
    ctx.beginPath();
    ctx.moveTo(0, -25);
    ctx.lineTo(dir * 12, -29);
    ctx.quadraticCurveTo(dir * 14, -21, dir * 11, -14);
    ctx.lineTo(0, -18);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#e6ecf2';
    ctx.lineWidth = 1;
    ctx.stroke();
  } else if (arch === 'dual_sicae') {
    ctx.strokeStyle = '#dce2e8';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(dir * 4, -9, -dir * 2, -18);
    ctx.stroke();
    ctx.fillStyle = '#b88d3a';
    ctx.fillRect(-3, -1, 6, 2.2);
  } else if (arch === 'daggers') {
    ctx.fillStyle = '#e2e8ef';
    ctx.fillRect(-1.4, -13, 2.8, 12);
    ctx.fillStyle = '#8b6de8';
    ctx.fillRect(-3.2, -1.5, 6.4, 2.2);
  } else {
    // Gladius
    ctx.fillStyle = '#dde3ea';
    ctx.fillRect(-1.8, -18, 3.6, 17);
    ctx.fillStyle = '#b88d3a';
    ctx.fillRect(-4, -2, 8, 2.5);
  }
  ctx.restore();
}

function drawSpeechBubble(ctx, u) {
  const text = u.speechBubble.text;
  ctx.save();
  ctx.font = 'bold 11px "Segoe UI", sans-serif';
  const w = Math.min(220, ctx.measureText(text).width + 16);
  const bx = Math.max(w / 2 + 8, Math.min(ARENA_W - w / 2 - 8, u.x));
  const by = Math.max(24, u.y - 68);

  ctx.fillStyle = 'rgba(18, 13, 11, 0.92)';
  ctx.strokeStyle = u.speechBubble.color;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(bx - w / 2, by - 12, w, 22, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = u.speechBubble.color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, bx, by - 1, w - 10);
  ctx.restore();
}

const COURTYARD_DRILL_LABELS = {
  strength: { tr: '🪵 Palus', en: '🪵 Palus', color: '#e6a350' },
  endurance: { tr: '🎒 Koşu', en: '🎒 March', color: '#d4b46a' },
  weapon: { tr: '⚔️ Silah', en: '⚔️ Blade', color: '#e6e9ef' },
  defense: { tr: '🛡️ Kalkan', en: '🛡️ Shield', color: '#8ec8ff' },
  agility: { tr: '🤸 Ayak Oyunu', en: '🤸 Footwork', color: '#f2c96d' },
  tactics: { tr: '📋 Taktik', en: '📋 Tactics', color: '#9dd9a8' },
  sparring: { tr: '⚔️ İdman', en: '⚔️ Sparring', color: '#f08e5a' },
  rest: { tr: '💤 Dinleniyor', en: '💤 Resting', color: '#7ee29a' },
};

function drawCourtyardDrillBadge(ctx, x, y, drillId) {
  const info = COURTYARD_DRILL_LABELS[drillId];
  if (!info) return;
  const label = getLang() === 'tr' ? info.tr : info.en;
  ctx.save();
  ctx.font = 'bold 9px "Segoe UI", sans-serif';
  const w = Math.ceil(ctx.measureText(label).width) + 12;
  const h = 14;
  const bx = Math.round(x - w / 2);
  const by = Math.round(y + 23 - h / 2);
  ctx.fillStyle = 'rgba(16, 12, 9, 0.86)';
  ctx.strokeStyle = info.color;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(bx, by, w, h, 4);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = info.color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, Math.round(x), Math.round(y + 23));
  ctx.restore();
}

function drawPalusPost(ctx, x, y, shakeX, hitIntensity, time) {
  ctx.save();
  // Sand mound base
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(x + 1, y + 12, 12, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8b6438';
  ctx.beginPath();
  ctx.ellipse(x, y + 10, 10, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();

  const px = Math.round(x + shakeX);
  const topY = y - 34;

  // Heavy oak post
  ctx.fillStyle = '#6b4728';
  ctx.strokeStyle = '#24160d';
  ctx.lineWidth = 1.6;
  ctx.fillRect(px - 4, topY, 8, 45);
  ctx.strokeRect(px - 4, topY, 8, 45);

  // Top bevel & grain
  ctx.fillStyle = '#8a5f38';
  ctx.fillRect(px - 3, topY + 1, 6, 3);
  ctx.fillStyle = '#472c16';
  ctx.fillRect(px - 1, topY + 6, 2, 36);

  // Iron bands
  ctx.fillStyle = '#2b3038';
  ctx.fillRect(px - 5, topY + 7, 10, 3);
  ctx.fillRect(px - 5, y - 6, 10, 3);
  ctx.fillStyle = '#6e7785';
  ctx.fillRect(px - 4, topY + 7, 4, 1.2);
  ctx.fillRect(px - 4, y - 6, 4, 1.2);

  // Chop notches on fighter-facing side
  ctx.fillStyle = '#24150c';
  ctx.fillRect(px - 4, y - 20, 3, 2);
  ctx.fillRect(px - 4, y - 14, 4, 2);
  ctx.fillRect(px - 4, y - 9, 2, 2);

  // Impact spark & flying wood chips
  if (hitIntensity > 0.05) {
    ctx.globalAlpha = Math.min(1, hitIntensity);
    ctx.strokeStyle = '#ffd57a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px - 5, y - 17); ctx.lineTo(px - 12 * hitIntensity, y - 23 * hitIntensity);
    ctx.moveTo(px - 5, y - 15); ctx.lineTo(px - 13 * hitIntensity, y - 13);
    ctx.moveTo(px - 4, y - 18); ctx.lineTo(px + 2, y - 26 * hitIntensity);
    ctx.stroke();

    ctx.fillStyle = '#fff3c4';
    ctx.fillRect(px - 6, y - 17, 3, 3);

    const prog = 1 - hitIntensity;
    const chips = [
      [-6 - prog * 14, -18 - prog * 10 + prog * prog * 14, '#c89254'],
      [-4 - prog * 9, -15 - prog * 14 + prog * prog * 16, '#8e5b2c'],
      [-2 + prog * 10, -20 - prog * 11 + prog * prog * 15, '#d6a468'],
    ];
    chips.forEach(([ox, oy, col]) => {
      ctx.fillStyle = col;
      ctx.fillRect(Math.round(px + ox), Math.round(y + oy), 2.5, 2.5);
    });
  }
  ctx.restore();
}

function drawTargetDummy(ctx, x, y, hitTilt, hitIntensity, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(x + 1, y + 12, 11, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(x, y + 11);
  if (Math.abs(hitTilt) > 0.004) ctx.rotate(hitTilt);

  // Wooden base stake & crossbar
  ctx.fillStyle = '#5c3c22';
  ctx.strokeStyle = '#22140b';
  ctx.lineWidth = 1.4;
  ctx.fillRect(-3, -40, 6, 40);
  ctx.strokeRect(-3, -40, 6, 40);
  ctx.fillRect(-13, -32, 26, 4);
  ctx.strokeRect(-13, -32, 26, 4);

  // Burlap torso sack
  ctx.fillStyle = '#a8875b';
  ctx.fillRect(-7, -33, 14, 19);
  ctx.strokeRect(-7, -33, 14, 19);
  ctx.fillStyle = '#755632';
  ctx.fillRect(-7, -19, 14, 2.5);

  // Burlap head
  ctx.fillStyle = '#b49266';
  ctx.beginPath();
  ctx.arc(0, -40, 5.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Concentric red & gold bullseye target
  ctx.fillStyle = '#a82420';
  ctx.beginPath();
  ctx.arc(-2, -24, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e6be58';
  ctx.beginPath();
  ctx.arc(-2, -24, 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8b1414';
  ctx.fillRect(-3, -25, 2, 2);

  if (hitIntensity > 0.05) {
    ctx.globalAlpha = Math.min(1, hitIntensity);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, -32);
    ctx.lineTo(6, -16);
    ctx.stroke();

    const p = 1 - hitIntensity;
    ctx.fillStyle = '#e6ca7a';
    ctx.fillRect(-8 - p * 12, -26 - p * 8 + p * p * 12, 2, 2);
    ctx.fillRect(-5 - p * 8, -20 - p * 12 + p * p * 14, 2.5, 2);
    ctx.fillRect(3 + p * 9, -24 - p * 7 + p * p * 12, 2, 2);
  }
  ctx.restore();
}

function drawPendulumRam(ctx, x, y, swingPhase, impactGlow) {
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(x, y + 12, 16, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Timber A-frame rig
  ctx.strokeStyle = '#24160d';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 11); ctx.lineTo(x, y - 42);
  ctx.moveTo(x + 12, y + 11); ctx.lineTo(x, y - 42);
  ctx.stroke();

  ctx.strokeStyle = '#684527';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x - 12, y + 11); ctx.lineTo(x, y - 42);
  ctx.moveTo(x + 12, y + 11); ctx.lineTo(x, y - 42);
  ctx.stroke();

  ctx.fillStyle = '#7e5532';
  ctx.fillRect(x - 6, y - 44, 12, 4);

  // Swinging rope & oak ram log
  const ropeLen = 28;
  const bobX = x + Math.sin(swingPhase) * 20;
  const bobY = y - 42 + Math.cos(swingPhase) * ropeLen;

  ctx.strokeStyle = '#c4a46e';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, y - 41);
  ctx.lineTo(bobX, bobY);
  ctx.stroke();

  ctx.save();
  ctx.translate(bobX, bobY);
  ctx.rotate(-swingPhase * 0.35);
  ctx.fillStyle = '#734b2a';
  ctx.strokeStyle = '#1f130a';
  ctx.lineWidth = 1.5;
  ctx.fillRect(-10, -4.5, 20, 9);
  ctx.strokeRect(-10, -4.5, 20, 9);
  // Iron bands on ram
  ctx.fillStyle = '#2e323a';
  ctx.fillRect(-8, -5, 3, 10);
  ctx.fillRect(5, -5, 3, 10);
  ctx.fillStyle = '#8b95a3';
  ctx.fillRect(-7, -3, 1.5, 2);
  ctx.fillRect(6, -3, 1.5, 2);
  ctx.restore();

  if (impactGlow > 0.05) {
    ctx.globalAlpha = Math.min(1, impactGlow);
    ctx.strokeStyle = '#9ee4ff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(bobX - 10, bobY); ctx.lineTo(bobX - 17 * impactGlow, bobY - 7 * impactGlow);
    ctx.moveTo(bobX - 10, bobY); ctx.lineTo(bobX - 18 * impactGlow, bobY + 5 * impactGlow);
    ctx.stroke();
    ctx.fillStyle = '#fff2a6';
    ctx.fillRect(bobX - 12, bobY - 2, 4, 4);
  }
  ctx.restore();
}

function drawAgilityPendulum(ctx, x, y, time, seed) {
  ctx.save();
  // Ground chalk ring
  ctx.strokeStyle = 'rgba(230, 214, 176, 0.42)';
  ctx.lineWidth = 1.4;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.ellipse(x, y + 11, 29, 11, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Central pivot post
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(x, y + 12, 8, 3.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#5e3e24';
  ctx.strokeStyle = '#21140b';
  ctx.lineWidth = 1.4;
  ctx.fillRect(x - 2.5, y - 18, 5, 29);
  ctx.strokeRect(x - 2.5, y - 18, 5, 29);
  ctx.fillStyle = '#474f5c';
  ctx.fillRect(x - 3.5, y - 20, 7, 3);

  // Sweeping horizontal boom & weighted leather bag
  const angle = time * 3.1 + seed;
  const endX = x + Math.cos(angle) * 26;
  const endY = y - 12 + Math.sin(angle) * 9;

  ctx.strokeStyle = '#8b6138';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x, y - 17);
  ctx.lineTo(endX, endY - 4);
  ctx.stroke();

  // Weighted leather bag
  ctx.fillStyle = '#784829';
  ctx.strokeStyle = '#24140a';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.ellipse(endX, endY + 2, 4.5, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#b57b4c';
  ctx.fillRect(endX - 2, endY - 2, 2, 3);
  ctx.restore();
}

function drawTacticsBoard(ctx, x, y, time, seed) {
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.beginPath();
  ctx.ellipse(x, y + 12, 13, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Easel legs
  ctx.strokeStyle = '#5e3f25';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(x - 9, y + 11); ctx.lineTo(x, y - 34);
  ctx.moveTo(x + 9, y + 11); ctx.lineTo(x, y - 34);
  ctx.stroke();

  // Chalkboard slate
  const bx = x - 13;
  const by = y - 33;
  ctx.fillStyle = '#1d2421';
  ctx.strokeStyle = '#78512e';
  ctx.lineWidth = 2.4;
  ctx.fillRect(bx, by, 26, 20);
  ctx.strokeRect(bx, by, 26, 20);

  // Chalk arena oval & animated X/O markers
  ctx.strokeStyle = 'rgba(235, 228, 210, 0.72)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.ellipse(x, by + 10, 9.5, 6, 0, 0, Math.PI * 2);
  ctx.stroke();

  const shift = Math.sin(time * 1.4 + seed) * 2.5;
  // Allied O marker
  ctx.strokeStyle = '#f2c96d';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(x - 4 + shift * 0.5, by + 11, 2, 0, Math.PI * 2);
  ctx.stroke();
  // Enemy X marker
  ctx.strokeStyle = '#e86a5e';
  ctx.beginPath();
  ctx.moveTo(x + 2, by + 7); ctx.lineTo(x + 5, by + 10);
  ctx.moveTo(x + 5, by + 7); ctx.lineTo(x + 2, by + 10);
  ctx.stroke();

  // Chalk tactical arrow
  ctx.strokeStyle = '#a4e3b2';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x - 2 + shift * 0.4, by + 10);
  ctx.lineTo(x + 2, by + 9);
  ctx.stroke();

  // Pulsing golden command chevron above easel
  const pulse = 0.65 + Math.sin(time * 3.5 + seed) * 0.35;
  const chevY = by - 6 - Math.sin(time * 2.8 + seed) * 2;
  ctx.globalAlpha = pulse;
  ctx.strokeStyle = '#f2c96d';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x - 4, chevY + 3);
  ctx.lineTo(x, chevY);
  ctx.lineTo(x + 4, chevY + 3);
  ctx.stroke();
  ctx.restore();
}

function drawSparringDummy(ctx, x, y, hitIntensity, armSwing) {
  ctx.save();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(x, y + 12, 11, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wooden base & torso
  ctx.fillStyle = '#6d492a';
  ctx.strokeStyle = '#22140b';
  ctx.lineWidth = 1.4;
  ctx.fillRect(x - 3, y - 34, 6, 45);
  ctx.strokeRect(x - 3, y - 34, 6, 45);
  ctx.fillRect(x - 7, y - 28, 14, 16);
  ctx.strokeRect(x - 7, y - 28, 14, 16);

  // Wooden bucket helmet
  ctx.fillStyle = '#7c838c';
  ctx.fillRect(x - 5, y - 40, 10, 9);
  ctx.strokeRect(x - 5, y - 40, 10, 9);
  ctx.fillStyle = '#1f2329';
  ctx.fillRect(x - 4, y - 36, 4, 2);

  // Pivoted wooden practice sword arm
  ctx.save();
  ctx.translate(x - 7, y - 23);
  ctx.rotate(-0.4 + armSwing);
  ctx.fillStyle = '#c29b62';
  ctx.strokeStyle = '#2b1b0d';
  ctx.lineWidth = 1;
  ctx.fillRect(-14, -2, 14, 3);
  ctx.strokeRect(-14, -2, 14, 3);
  ctx.restore();

  if (hitIntensity > 0.05) {
    ctx.globalAlpha = Math.min(1, hitIntensity);
    ctx.strokeStyle = '#fff0a8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 14, y - 26); ctx.lineTo(x - 6, y - 18);
    ctx.moveTo(x - 6, y - 26); ctx.lineTo(x - 14, y - 18);
    ctx.stroke();
  }
  ctx.restore();
}

function drawRestBench(ctx, x, y, time, seed, gladX, gladY) {
  ctx.save();
  // Wooden bench/stool & water amphora
  ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
  ctx.beginPath();
  ctx.ellipse(x, y + 12, 14, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#5c3c22';
  ctx.strokeStyle = '#21140b';
  ctx.lineWidth = 1.3;
  ctx.fillRect(x - 9, y + 3, 3, 9);
  ctx.fillRect(x + 5, y + 3, 3, 9);
  ctx.fillStyle = '#7a5230';
  ctx.fillRect(x - 11, y, 22, 4);
  ctx.strokeRect(x - 11, y, 22, 4);

  // Terracotta amphora jug sitting next to bench
  ctx.fillStyle = '#a84b2c';
  ctx.beginPath();
  ctx.ellipse(x + 6, y - 5, 4, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#d6744c';
  ctx.fillRect(x + 4, y - 12, 4, 2.5);

  // Floating translucent 'Z' & emerald-gold recovery sparkles above resting fighter
  for (let i = 0; i < 2; i++) {
    const phase = ((time * 0.65 + seed * 0.4 + i * 0.5) % 1);
    const zx = gladX + 8 + phase * 8 + i * 4;
    const zy = gladY - 40 - phase * 18;
    ctx.globalAlpha = Math.sin(phase * Math.PI) * 0.85;
    ctx.font = `bold ${i === 0 ? 10 : 8}px "Segoe UI", sans-serif`;
    ctx.fillStyle = '#7ee29a';
    ctx.fillText('Z', zx, zy);
  }
  for (let s = 0; s < 3; s++) {
    const sp = ((time * 0.9 + seed + s * 0.33) % 1);
    const sx = gladX - 10 + s * 10 + Math.sin(sp * 5) * 3;
    const sy = gladY - 12 - sp * 28;
    ctx.globalAlpha = Math.sin(sp * Math.PI) * 0.78;
    ctx.fillStyle = s % 2 === 0 ? '#7ee29a' : '#f2c96d';
    ctx.fillRect(Math.round(sx), Math.round(sy), 2.5, 2.5);
  }
  ctx.restore();
}

function drawSandSack(ctx, x, y, dirSign, bob, time, seed) {
  ctx.save();
  const sx = x - dirSign * 6;
  const sy = y - 16 + bob;
  ctx.translate(sx, sy);
  ctx.rotate(-dirSign * 0.25);

  // Burlap sand-sack over shoulder
  ctx.fillStyle = '#b28f5c';
  ctx.strokeStyle = '#3d2b18';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 6.5, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#86673d';
  ctx.beginPath();
  ctx.ellipse(1, 1.5, 4.5, 2.2, 0, 0, Math.PI);
  ctx.fill();

  // Rope tie
  ctx.fillStyle = '#dfc085';
  ctx.fillRect(-1, -4.5, 2, 9);
  ctx.restore();

  // Occasional sweat droplets
  const sweatPhase = ((time * 2.2 + seed) % 1);
  if (sweatPhase < 0.7) {
    ctx.save();
    ctx.globalAlpha = 0.8 * (1 - sweatPhase / 0.7);
    ctx.fillStyle = '#8fe3ff';
    ctx.fillRect(Math.round(x + dirSign * (4 + sweatPhase * 7)), Math.round(y - 31 + sweatPhase * 6), 2, 2);
    ctx.restore();
  }
}

/**
 * Renders the full-screen 2.5D Ludus Courtyard backdrop with your living squad idling/training.
 * Returns hitboxes [{ id, x, y, r }] in canvas pixel coordinates so clicking a fighter selects/trains them.
 */
export function renderLudusCourtyard(canvas, gladiators, selectedId, time = 0, activities = {}) {
  if (!canvas) return [];
  const W = Math.max(720, canvas.clientWidth || 1200);
  const H = Math.max(360, canvas.clientHeight || 680);
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
  }

  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, W, H);

  const wideLayout = W > 980;
  const pitCx = wideLayout ? (W - 400) * 0.52 : W * 0.5;
  const pitCy = wideLayout ? H * 0.53 : H * 0.58;
  const pitRx = wideLayout ? Math.min(400, Math.max(240, (W - 440) * 0.42)) : Math.min(340, W * 0.44);
  const pitRy = wideLayout ? Math.min(165, Math.max(105, H * 0.22)) : Math.min(110, H * 0.26);

  const ludusImg = getBackdrop('ludus');
  if (ludusImg) {
    const scaleCover = Math.max(W / ludusImg.width, H / ludusImg.height);
    const dw = ludusImg.width * scaleCover;
    const dh = ludusImg.height * scaleCover;
    const dx = wideLayout ? ((W - 390) - dw * 0.65) : (W - dw) * 0.5;
    ctx.drawImage(ludusImg, Math.min(0, Math.max(W - dw, dx)), 0, dw, dh);
  } else {
    // Stone courtyard ground & dusk colonnade gradient fallback
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#17100d');
    sky.addColorStop(0.28, '#291d17');
    sky.addColorStop(0.65, '#1d1410');
    sky.addColorStop(1, '#120c09');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(255, 220, 175, 0.035)';
    ctx.lineWidth = 1;
    for (let y = 140; y < H; y += 44) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    ctx.fillStyle = '#5c261d';
    ctx.fillRect(0, 0, W, 28);
    ctx.fillStyle = '#382a20';
    ctx.fillRect(0, 28, W, 72);
    ctx.fillStyle = '#18110e';
    ctx.fillRect(0, 100, W, 38);

    const pillarStep = Math.max(120, Math.round(W / 9));
    for (let px = 55; px < W; px += pillarStep) {
      ctx.fillStyle = '#4a382b';
      ctx.fillRect(px - 11, 28, 22, 112);
      ctx.fillStyle = '#6b533e';
      ctx.fillRect(px - 15, 28, 30, 8);
      ctx.fillRect(px - 15, 132, 30, 8);

      if (Math.floor(px / pillarStep) % 2 === 1) {
        const sway = Math.sin(time * 2 + px) * 2;
        ctx.fillStyle = '#7d1a1a';
        ctx.beginPath();
        ctx.moveTo(px - 8, 42);
        ctx.lineTo(px + 8, 42);
        ctx.lineTo(px + 8 + sway, 84);
        ctx.lineTo(px + sway, 76);
        ctx.lineTo(px - 8 + sway, 84);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#d8a74a';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    ctx.beginPath();
    ctx.ellipse(pitCx, pitCy + 4, pitRx + 10, pitRy + 8, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#36271d';
    ctx.fill();
    ctx.strokeStyle = '#6e5237';
    ctx.lineWidth = 4;
    ctx.stroke();

    const sand = ctx.createRadialGradient(pitCx - 40, pitCy - 25, 30, pitCx, pitCy, pitRx + 20);
    sand.addColorStop(0, '#c29960');
    sand.addColorStop(0.65, '#8c6539');
    sand.addColorStop(1, '#583b1f');
    ctx.beginPath();
    ctx.ellipse(pitCx, pitCy, pitRx, pitRy, 0, 0, Math.PI * 2);
    ctx.fillStyle = sand;
    ctx.fill();

    [pitCx - pitRx * 0.72, pitCx + pitRx * 0.72].forEach((tx, idx) => {
      const by = Math.max(145, pitCy - pitRy - 14);
      const flicker = 0.78 + Math.sin(time * 7 + idx * 2) * 0.22;
      const glow = ctx.createRadialGradient(tx, by, 4, tx, by, 54 * flicker);
      glow.addColorStop(0, 'rgba(255, 165, 60, 0.55)');
      glow.addColorStop(1, 'rgba(255, 100, 20, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(tx, by, 54, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2b221c';
      ctx.fillRect(tx - 7, by + 4, 14, 20);
      ctx.fillStyle = '#ff9d3b';
      ctx.beginPath();
      ctx.arc(tx, by, 5.5 * flicker, 0, Math.PI * 2);
      ctx.fill();
    });

    const dummyX = pitCx;
    const dummyY = pitCy - pitRy * 0.45;
    ctx.fillStyle = '#5c3c22';
    ctx.fillRect(dummyX - 6, dummyY, 12, 52);
    ctx.fillRect(dummyX - 18, dummyY + 12, 36, 8);
  }

  // Draw living gladiators spread across the sand pit
  const hitboxes = [];
  const alive = gladiators.filter((g) => g.alive);
  const span = pitRx * 1.25;
  const slots = alive.map((g, idx) => ({
    g,
    idx,
    baseX: alive.length === 1
      ? pitCx
      : (pitCx - span / 2) + (idx / Math.max(1, alive.length - 1)) * span,
    baseY: pitCy + (idx % 2 === 0 ? -pitRy * 0.12 : pitRy * 0.22),
  }));

  const explicitDrill = new Map();
  slots.forEach(({ g }) => {
    const act = activities && activities[g.id];
    if (act && typeof act === 'object' && act.drillId) {
      explicitDrill.set(g.id, act);
    }
  });

  const sparringInfo = new Map();
  const pairedIds = new Set();
  for (const sA of slots) {
    const act = explicitDrill.get(sA.g.id);
    if (!act || act.drillId !== 'sparring' || pairedIds.has(sA.g.id)) continue;
    const sB = slots.find((s) => s.g.id === act.partnerId);
    const bAct = sB ? explicitDrill.get(sB.g.id) : null;
    const bAvailable = sB && !pairedIds.has(sB.g.id)
      && (!bAct || (bAct.drillId === 'sparring' && bAct.partnerId === sA.g.id));
    if (bAvailable) {
      const midX = (sA.baseX + sB.baseX) * 0.5;
      const midY = (sA.baseY + sB.baseY) * 0.5;
      pairedIds.add(sA.g.id);
      pairedIds.add(sB.g.id);
      sparringInfo.set(sA.g.id, { role: 'left', partnerId: sB.g.id, midX, midY, seed: sA.idx });
      sparringInfo.set(sB.g.id, { role: 'right', partnerId: sA.g.id, midX, midY, seed: sA.idx });
    } else {
      sparringInfo.set(sA.g.id, { role: 'solo' });
    }
  }

  const renderEntries = [];
  slots.forEach(({ g, idx, baseX, baseY }) => {
    const explicit = explicitDrill.get(g.id);
    const spar = sparringInfo.get(g.id);
    const activeDrill = explicit ? explicit.drillId : (spar && spar.role !== 'solo' ? 'sparring' : null);
    const badgeDrillId = explicit ? explicit.drillId : null;

    const injured = g.injuries && g.injuries.length > 0;
    const rollCfg = g.armor?.armorClass === 'heavy' ? null : (FAST_ROLL_CONFIG[g.weapon?.archetype] || null);
    let gx = baseX;
    let gy = baseY;
    let facing = idx < alive.length / 2 ? 0 : Math.PI;
    let animState = 'idle';
    let walkPhase = 0;
    let animTimer = 0;
    let animMaxTimer = 0.46;
    let strikeHand = idx % 2;
    let isGuarding = false;
    let shieldRaiseTimer = 0;
    let shieldSlamTimer = 0;
    let hitRecoilX = 0;
    const hitRecoilY = 0;
    const hurtTilt = 0;
    let rollTimer = 0;
    let rollMaxTimer = 0.42;
    let rollSpinDir = -1;
    let rollTrailColor = '#e6cfa3';
    let drawGroundDecal = null;
    let drawPropFront = null;
    let carrySandSack = false;

    if (activeDrill === 'strength') {
      gx = baseX - 4;
      facing = 0;
      const c = (time + idx * 0.45) % 1.35;
      if (c < 0.56) {
        animState = 'strike';
        animMaxTimer = 0.56;
        animTimer = 0.56 - c;
        strikeHand = 0;
      } else {
        animState = 'idle';
      }
      const hitIntensity = (c >= 0.25 && c <= 0.45) ? Math.sin(((c - 0.25) / 0.20) * Math.PI) : 0;
      const shakeX = hitIntensity > 0 ? Math.sin(c * 95) * 2.5 * hitIntensity : 0;
      drawPropFront = () => drawPalusPost(ctx, baseX + 26, baseY, shakeX, hitIntensity, time);
    } else if (activeDrill === 'endurance') {
      const ang = time * 2.5 + idx * 1.4;
      gx = baseX + Math.cos(ang) * 34;
      gy = baseY + Math.sin(ang) * 13;
      facing = -Math.sin(ang) >= 0 ? 0 : Math.PI;
      animState = 'move';
      walkPhase = time * 14 + idx * 2;
      carrySandSack = true;
      drawGroundDecal = () => {
        ctx.save();
        ctx.strokeStyle = 'rgba(72, 47, 22, 0.42)';
        ctx.lineWidth = 4;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.ellipse(baseX, baseY + 11, 34, 13, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        [baseX - 36, baseX + 36].forEach((sx) => {
          ctx.fillStyle = '#5c3c22';
          ctx.fillRect(sx - 1.5, baseY - 2, 3, 13);
          ctx.fillStyle = '#8b1f1f';
          ctx.fillRect(sx - 2, baseY - 4, 4, 3);
        });
        ctx.restore();
      };
    } else if (activeDrill === 'weapon') {
      gx = baseX - 2;
      facing = 0;
      const c = (time + idx * 0.6) % 1.9;
      let hitIntensity = 0;
      if (c < 0.36) {
        animState = 'strike';
        animMaxTimer = 0.36;
        animTimer = 0.36 - c;
        strikeHand = 0;
        gx += 3;
        if (c >= 0.14 && c <= 0.34) hitIntensity = Math.sin(((c - 0.14) / 0.20) * Math.PI);
      } else if (c < 0.52) {
        animState = 'move';
        walkPhase = (c - 0.36) * 16;
        gx += 2;
      } else if (c < 0.88) {
        animState = 'strike';
        animMaxTimer = 0.36;
        animTimer = 0.88 - c;
        strikeHand = 1;
        gx += 4;
        if (c >= 0.66 && c <= 0.86) hitIntensity = Math.sin(((c - 0.66) / 0.20) * Math.PI);
      } else if (c < 1.35) {
        animState = 'block';
        isGuarding = true;
        shieldRaiseTimer = 0.2;
        gx -= 2;
      } else {
        animState = 'idle';
      }
      const hitTilt = hitIntensity * 0.15;
      drawPropFront = () => drawTargetDummy(ctx, baseX + 28, baseY, hitTilt, hitIntensity, time);
    } else if (activeDrill === 'defense') {
      gx = baseX - 6;
      facing = 0;
      animState = 'block';
      isGuarding = true;
      shieldRaiseTimer = 0.25;
      const c = (time + idx * 0.5) % 1.54;
      const swingPhase = -0.78 * Math.cos((c / 1.54) * Math.PI * 2);
      const impactGlow = (c >= 0.64 && c <= 0.88) ? Math.sin(((c - 0.64) / 0.24) * Math.PI) : 0;
      if (impactGlow > 0.05) {
        shieldSlamTimer = 0.22 * impactGlow;
        hitRecoilX = -3.5 * impactGlow;
      }
      drawPropFront = () => drawPendulumRam(ctx, baseX + 32, baseY, swingPhase, impactGlow);
    } else if (activeDrill === 'agility') {
      const c = (time + idx * 0.7) % 2.4;
      if (c < 0.76) {
        const p = c / 0.76;
        gx = baseX - 24 + p * 48;
        facing = 0;
        animState = 'move';
        walkPhase = c * 15;
      } else if (c < 1.20) {
        const p = (c - 0.76) / 0.44;
        gx = baseX + 24 - p * 48;
        facing = Math.PI;
        animState = 'roll';
        rollTimer = 0.44 - (c - 0.76);
        rollMaxTimer = 0.44;
        rollSpinDir = -1;
        rollTrailColor = '#f2c96d';
      } else if (c < 1.96) {
        const p = (c - 1.20) / 0.76;
        gx = baseX - 24 + p * 30;
        facing = 0;
        animState = 'move';
        walkPhase = c * 16;
      } else {
        const p = (c - 1.96) / 0.44;
        gx = baseX + 6 - p * 30;
        facing = Math.PI;
        animState = 'roll';
        rollTimer = 0.44 - (c - 1.96);
        rollMaxTimer = 0.44;
        rollSpinDir = -1;
        rollTrailColor = '#f2c96d';
      }
      drawGroundDecal = () => drawAgilityPendulum(ctx, baseX, baseY - 2, time, idx * 1.3);
    } else if (activeDrill === 'tactics') {
      facing = 0;
      const c = (time + idx * 0.8) % 3.6;
      if (c < 1.4) {
        gx = baseX - 8;
        animState = 'idle';
      } else if (c < 2.3) {
        const p = (c - 1.4) / 0.9;
        gx = baseX - 8 + Math.sin(p * Math.PI) * 6;
        animState = 'move';
        walkPhase = (c - 1.4) * 9;
      } else if (c < 2.9) {
        gx = baseX - 8;
        animState = 'block';
        isGuarding = true;
        shieldRaiseTimer = 0.2;
      } else {
        gx = baseX - 8;
        animState = 'idle';
      }
      drawPropFront = () => drawTacticsBoard(ctx, baseX + 26, baseY, time, idx * 1.1);
    } else if (activeDrill === 'sparring') {
      if (spar && spar.role !== 'solo') {
        const isLeft = spar.role === 'left';
        const mx = spar.midX;
        const my = spar.midY;
        gy = my + (isLeft ? -1 : 1);
        facing = isLeft ? 0 : Math.PI;
        const c = (time + (spar.seed || 0) * 0.4) % 2.8;

        if (c < 0.65) {
          gx = mx + (isLeft ? -21 : 21);
          if (isLeft) {
            animState = 'strike';
            animMaxTimer = 0.45;
            animTimer = Math.max(0, 0.45 - c);
          } else {
            animState = 'block';
            isGuarding = true;
            shieldRaiseTimer = 0.25;
            if (c >= 0.20 && c <= 0.44) {
              const g = Math.sin(((c - 0.20) / 0.24) * Math.PI);
              shieldSlamTimer = 0.18 * g;
              hitRecoilX = 3 * g;
            }
          }
        } else if (c < 1.25) {
          const step = Math.sin(((c - 0.65) / 0.60) * Math.PI);
          gx = mx + (isLeft ? -23 + step * 4 : 23 - step * 4);
          animState = 'move';
          walkPhase = (c - 0.65) * 14;
        } else if (c < 1.90) {
          const lc = c - 1.25;
          gx = mx + (isLeft ? -21 : 21);
          if (!isLeft) {
            animState = 'strike';
            animMaxTimer = 0.45;
            animTimer = Math.max(0, 0.45 - lc);
          } else {
            animState = 'block';
            isGuarding = true;
            shieldRaiseTimer = 0.25;
            if (lc >= 0.20 && lc <= 0.44) {
              const g = Math.sin(((lc - 0.20) / 0.24) * Math.PI);
              shieldSlamTimer = 0.18 * g;
              hitRecoilX = -3 * g;
            }
          }
        } else if (c < 2.35) {
          const lc = c - 1.90;
          gx = mx + (isLeft ? -19 : 19);
          animState = 'strike';
          animMaxTimer = 0.45;
          animTimer = 0.45 - lc;
        } else {
          gx = mx + (isLeft ? -24 : 24);
          animState = 'idle';
        }

        if (isLeft) {
          drawGroundDecal = () => {
            ctx.save();
            ctx.strokeStyle = 'rgba(240, 142, 90, 0.28)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(mx, my + 11, 38, 15, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          };
          const clash = (c >= 0.22 && c <= 0.44)
            ? Math.sin(((c - 0.22) / 0.22) * Math.PI)
            : (c >= 1.47 && c <= 1.69)
              ? Math.sin(((c - 1.47) / 0.22) * Math.PI)
              : (c >= 2.05 && c <= 2.28)
                ? Math.sin(((c - 2.05) / 0.23) * Math.PI)
                : 0;
          if (clash > 0.05) {
            drawPropFront = () => {
              ctx.save();
              ctx.globalAlpha = Math.min(1, clash);
              ctx.strokeStyle = '#fff0a8';
              ctx.lineWidth = 2.2;
              const sx = mx;
              const sy = my - 12;
              ctx.beginPath();
              ctx.moveTo(sx - 7 * clash, sy - 7 * clash); ctx.lineTo(sx + 7 * clash, sy + 7 * clash);
              ctx.moveTo(sx + 7 * clash, sy - 7 * clash); ctx.lineTo(sx - 7 * clash, sy + 7 * clash);
              ctx.stroke();
              ctx.fillStyle = '#ffffff';
              ctx.fillRect(sx - 2, sy - 2, 4, 4);
              ctx.restore();
            };
          }
        }
      } else {
        gx = baseX - 6;
        facing = 0;
        const c = (time + idx * 0.5) % 2.2;
        let hitIntensity = 0;
        let armSwing = 0;
        if (c < 0.50) {
          animState = 'strike';
          animMaxTimer = 0.50;
          animTimer = 0.50 - c;
          if (c >= 0.18 && c <= 0.40) hitIntensity = Math.sin(((c - 0.18) / 0.22) * Math.PI);
        } else if (c < 1.05) {
          animState = 'move';
          gx = baseX - 6 - Math.sin(((c - 0.50) / 0.55) * Math.PI) * 5;
          walkPhase = c * 12;
        } else if (c < 1.65) {
          animState = 'block';
          isGuarding = true;
          shieldRaiseTimer = 0.22;
          armSwing = -Math.sin(((c - 1.05) / 0.60) * Math.PI) * 0.9;
          if (c >= 1.24 && c <= 1.46) {
            const g = Math.sin(((c - 1.24) / 0.22) * Math.PI);
            shieldSlamTimer = 0.18 * g;
            hitIntensity = g * 0.8;
          }
        } else {
          animState = 'idle';
        }
        drawPropFront = () => drawSparringDummy(ctx, baseX + 26, baseY, hitIntensity, armSwing);
      }
    } else if (activeDrill === 'rest') {
      gx = baseX - 4;
      facing = idx % 2 === 0 ? 0 : Math.PI;
      animState = 'idle';
      drawPropFront = () => drawRestBench(ctx, baseX + 22, baseY + 2, time, idx * 0.9, gx, gy);
    } else if (!injured) {
      const cycle = (time + idx * 2.1) % 7.0;
      const patrolDist = 24;
      if (cycle < 2.2) {
        const p = cycle / 2.2;
        gx = baseX - patrolDist * 0.5 + p * patrolDist;
        facing = 0;
        animState = 'move';
        walkPhase = p * 12;
      } else if (cycle < 3.5) {
        gx = baseX + patrolDist * 0.5;
        facing = 0;
        if (cycle >= 2.4 && cycle < 2.86) {
          animState = 'strike';
          animTimer = 2.86 - cycle;
          animMaxTimer = 0.46;
        } else {
          animState = 'idle';
        }
      } else if (cycle < 5.7) {
        const p = (cycle - 3.5) / 2.2;
        gx = baseX + patrolDist * 0.5 - p * patrolDist;
        facing = Math.PI;
        animState = 'move';
        walkPhase = p * 12;
      } else {
        gx = baseX - patrolDist * 0.5;
        facing = Math.PI;
        if (rollCfg && cycle >= 6.0 && cycle < 6.42) {
          const p = (cycle - 6.0) / 0.42;
          gx = baseX - patrolDist * 0.5 - p * 22;
          animState = 'roll';
          rollTimer = 0.42 - (cycle - 6.0);
          rollMaxTimer = 0.42;
          rollSpinDir = -1;
          rollTrailColor = rollCfg.trailColor;
        } else if (!rollCfg && cycle >= 6.0 && cycle < 6.65) {
          animState = 'block';
          isGuarding = true;
          shieldRaiseTimer = 0.2;
        } else {
          animState = 'idle';
        }
      }
    }

    const dustDirSign = facing === 0 ? 1 : -1;
    const hasDust = animState === 'move' || animState === 'roll';

    const fakeUnit = {
      id: g.id,
      team: 'player',
      source: g,
      x: gx,
      y: gy,
      facing,
      hp: g.hp,
      maxHp: g.maxHp,
      stamina: g.maxStamina,
      maxStamina: g.maxStamina,
      state: 'alive',
      animState,
      animTimer,
      animMaxTimer,
      strikeHand,
      walkPhase,
      flashTimer: 0,
      shieldRaiseTimer,
      shieldSlamTimer,
      isGuarding,
      hitRecoilX,
      hitRecoilY,
      hurtTilt,
      rollTimer,
      rollMaxTimer,
      rollSpinDir,
      rollTrailColor,
      rootedTimer: 0,
      order: null,
      _rig: courtyardRigCache.get(g.id) || null,
    };

    renderEntries.push({
      sortY: gy,
      gx,
      gy,
      g,
      fakeUnit,
      badgeDrillId,
      drawGroundDecal,
      drawPropFront,
      carrySandSack,
      dustDirSign,
      hasDust,
      idx,
    });
    hitboxes.push({ id: g.id, x: gx, y: gy, r: 34 });
  });

  // 1) Draw ground tracks & decals beneath fighters
  renderEntries.forEach((e) => {
    if (e.drawGroundDecal) e.drawGroundDecal();
  });

  // 2) Depth-sort gladiators & props cleanly by Y
  renderEntries.sort((a, b) => a.sortY - b.sortY);
  renderEntries.forEach((e) => {
    const { fakeUnit, g, gx, gy, hasDust, dustDirSign, carrySandSack, drawPropFront, badgeDrillId, idx } = e;
    if (hasDust) {
      const dustPhaseBase = fakeUnit.animState === 'roll'
        ? ((fakeUnit.rollMaxTimer - fakeUnit.rollTimer) * 26)
        : (fakeUnit.walkPhase * 1.6);
      for (let m = 0; m < 2; m++) {
        const dustPhase = (dustPhaseBase + m * 1.5) % 2.5;
        if (dustPhase < 1.3) {
          const dx = Math.round(gx - dustDirSign * (8 + dustPhase * 9));
          const dy = Math.round(gy + 11 - dustPhase * 4 + (m ? -1 : 1));
          const sz = m === 0 ? 3 : 2;
          ctx.save();
          ctx.globalAlpha = Math.max(0, 0.42 * (1 - dustPhase / 1.3));
          ctx.fillStyle = m === 0 ? '#dfc592' : '#c6a268';
          ctx.fillRect(dx, dy, sz, sz);
          ctx.restore();
        }
      }
    }

    drawGladiator25D(ctx, fakeUnit, { isSelected: g.id === selectedId, time });
    if (fakeUnit._rig) courtyardRigCache.set(g.id, fakeUnit._rig);

    if (carrySandSack) {
      const bob = Math.abs(Math.sin(fakeUnit.walkPhase)) * -1.8;
      drawSandSack(ctx, gx, gy, dustDirSign, bob, time, idx * 0.7);
    }
    if (drawPropFront) drawPropFront();
    if (badgeDrillId) drawCourtyardDrillBadge(ctx, gx, gy, badgeDrillId);
  });

  return hitboxes;
}
