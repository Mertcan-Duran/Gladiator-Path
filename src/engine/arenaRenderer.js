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

export function renderArena(canvas, sim, { selectedUnitIds = [], hoverUnitId = null, hoverChainId = null, targetEnemyId = null, targetMode = null }) {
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
  ].sort((a, b) => {
    if (a.isDowned && !b.isDowned) return -1;
    if (!a.isDowned && b.isDowned) return 1;
    return a.y - b.y;
  });

  for (const item of drawables) {
    if (item.kind === 'prop') {
      drawArenaProp(ctx, item.ref);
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

export function drawGladiator25D(ctx, u, opts = {}) {
  const { isSelected, isHovered, isTargeted, time = 0 } = opts;
  const g = u.source;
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

  // Murmillo Shield Wall tactical barrier arc when Defending or Holding
  if (g.weapon.archetype === 'gladius' && (u.order?.command === 'hold' || u.order?.command === 'defend')) {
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
  ctx.fillText(g.name, x, barY - 4);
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

/**
 * Renders the full-screen 2.5D Ludus Courtyard backdrop with your living squad idling/training.
 * Returns hitboxes [{ id, x, y, r }] in canvas pixel coordinates so clicking a fighter selects/trains them.
 */
export function renderLudusCourtyard(canvas, gladiators, selectedId, time = 0) {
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
  alive.forEach((g, idx) => {
    const span = pitRx * 1.25;
    const baseX = alive.length === 1
      ? pitCx
      : (pitCx - span / 2) + (idx / Math.max(1, alive.length - 1)) * span;
    const baseY = pitCy + (idx % 2 === 0 ? -pitRy * 0.12 : pitRy * 0.22);

    const injured = g.injuries && g.injuries.length > 0;
    const rollCfg = g.armor?.armorClass === 'heavy' ? null : (FAST_ROLL_CONFIG[g.weapon?.archetype] || null);
    let gx = baseX;
    const gy = baseY;
    let facing = idx < alive.length / 2 ? 0 : Math.PI;
    let animState = 'idle';
    let walkPhase = 0;
    let animTimer = 0;
    let animMaxTimer = 0.46;
    let strikeHand = idx % 2;
    let isGuarding = false;
    let shieldRaiseTimer = 0;
    let rollTimer = 0;
    let rollMaxTimer = 0.42;
    let rollSpinDir = -1;
    let rollTrailColor = '#e6cfa3';

    if (!injured) {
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

      if (animState === 'move' || animState === 'roll') {
        const dirSign = facing === 0 ? 1 : -1;
        const dustPhaseBase = animState === 'roll' ? ((0.42 - rollTimer) * 26) : (walkPhase * 1.6);
        for (let m = 0; m < 2; m++) {
          const dustPhase = (dustPhaseBase + m * 1.5) % 2.5;
          if (dustPhase < 1.3) {
            const dx = Math.round(gx - dirSign * (8 + dustPhase * 9));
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
    }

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
      isGuarding,
      rollTimer,
      rollMaxTimer,
      rollSpinDir,
      rollTrailColor,
      rootedTimer: 0,
      order: null,
      _rig: courtyardRigCache.get(g.id) || null,
    };
    drawGladiator25D(ctx, fakeUnit, { isSelected: g.id === selectedId, time });
    if (fakeUnit._rig) courtyardRigCache.set(g.id, fakeUnit._rig);
    hitboxes.push({ id: g.id, x: gx, y: gy, r: 34 });
  });

  return hitboxes;
}
