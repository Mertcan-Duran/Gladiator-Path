/**
 * Live 60 FPS Hierarchical 2D Skeletal Animation Rig for Domina-style pixel-art gladiators.
 * Renders 7 discrete bone layers from *_rig.png (0:cloth, 1:backLeg, 2:frontLeg, 3:torso, 4:head, 5:weapon, 6:offhand)
 * with continuous breathing, weight sway, left/right glances, smooth directional turns,
 * grounded leg strides, opposing arm swings, eased attack arcs, raised-shield blocks, and hurt recoil.
 */

const CELL_CLOTH = 0;
const CELL_BACK_LEG = 1;
const CELL_FRONT_LEG = 2;
const CELL_TORSO = 3;
const CELL_HEAD = 4;
const CELL_WEAPON = 5;
const CELL_OFFHAND = 6;

export const RIG_DEFS = {
  gladius: {
    rootX: 44, rootY: 91, hipY: 65, pelvisX: 43,
    backHip: [32, 65], frontHip: [54, 65], neck: [45, 28],
    weaponPivot: [28, 34], offhandPivot: [64, 45], clothPivot: [34, 58],
    hasShield: true, isTwoHanded: false, isDualWield: false,
  },
  boss: {
    rootX: 49, rootY: 91, hipY: 69, pelvisX: 49,
    backHip: [35, 69], frontHip: [62, 68], neck: [50, 28],
    weaponPivot: [31, 41], offhandPivot: [72, 47], clothPivot: [33, 38],
    hasShield: true, isTwoHanded: false, isDualWield: false,
  },
  spear: {
    rootX: 40, rootY: 91, hipY: 67, pelvisX: 41,
    backHip: [28, 67], frontHip: [52, 67], neck: [44, 31],
    weaponPivot: [36, 50], offhandPivot: [60, 48], clothPivot: [32, 60],
    hasShield: true, isTwoHanded: false, isDualWield: false,
  },
  dual_sicae: {
    rootX: 43, rootY: 91, hipY: 62, pelvisX: 44,
    backHip: [30, 62], frontHip: [57, 62], neck: [47, 22],
    weaponPivot: [22, 38], offhandPivot: [57, 38], clothPivot: [36, 56],
    hasShield: false, isTwoHanded: false, isDualWield: true,
  },
  trident_net: {
    rootX: 42, rootY: 91, hipY: 64, pelvisX: 43,
    backHip: [32, 64], frontHip: [54, 64], neck: [47, 30],
    weaponPivot: [42, 46], offhandPivot: [22, 58], clothPivot: [22, 58],
    hasShield: false, isTwoHanded: true, isDualWield: false,
  },
  heavy_axe: {
    rootX: 37, rootY: 91, hipY: 65, pelvisX: 37,
    backHip: [24, 65], frontHip: [49, 65], neck: [40, 24],
    weaponPivot: [42, 44], offhandPivot: [42, 44], clothPivot: [28, 56],
    hasShield: false, isTwoHanded: true, isDualWield: false,
  },
  daggers: {
    rootX: 48, rootY: 91, hipY: 68, pelvisX: 50,
    backHip: [35, 68], frontHip: [66, 68], neck: [58, 31],
    weaponPivot: [25, 38], offhandPivot: [67, 41], clothPivot: [34, 54],
    hasShield: false, isTwoHanded: false, isDualWield: true,
  },
};

const POSE_KEYS = [
  'torsoX', 'torsoY', 'torsoRot',
  'headRot',
  'weaponX', 'weaponY', 'weaponRot',
  'offhandX', 'offhandY', 'offhandRot',
  'backLegX', 'backLegY', 'backLegRot',
  'frontLegX', 'frontLegY', 'frontLegRot',
  'clothRot',
];

function createEmptyPose() {
  return {
    torsoX: 0, torsoY: 0, torsoRot: 0,
    headRot: 0,
    weaponX: 0, weaponY: 0, weaponRot: 0,
    offhandX: 0, offhandY: 0, offhandRot: 0,
    backLegX: 0, backLegY: 0, backLegRot: 0,
    frontLegX: 0, frontLegY: 0, frontLegRot: 0,
    clothRot: 0,
    shieldOnTop: false,
  };
}

function getUnitSeed(u) {
  const s = String(u?.id || u?.source?.id || u?.source?.name || 'glad');
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = ((h * 31) + s.charCodeAt(i)) | 0;
  }
  return Math.abs(h % 997) * 0.037;
}

function easeOutCubic(t) {
  const c = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - c, 3);
}

function lerpKeyframes(p, stops) {
  if (p <= stops[0][0]) return stops[0][1];
  for (let i = 0; i < stops.length - 1; i++) {
    const [t0, v0] = stops[i];
    const [t1, v1] = stops[i + 1];
    if (p <= t1) {
      const local = (p - t0) / Math.max(0.0001, t1 - t0);
      const e = local < 0.5 ? 2 * local * local : 1 - Math.pow(-2 * local + 2, 2) / 2;
      return v0 + (v1 - v0) * e;
    }
  }
  return stops[stops.length - 1][1];
}

function computeTargetPose(u, def, archKey, time, strikeProgress, seed) {
  const pose = createEmptyPose();

  // Always-alive base rhythm: chest breathing + subtle weight shift + overlapping arm float + left/right glances
  const breath = Math.sin(time * 2.6 + seed);
  const armBreath = Math.sin(time * 2.6 + seed - 0.6);
  const idleSway = Math.sin(time * 1.35 + seed * 1.7);
  const glance = Math.sin(time * 0.9 + seed * 2.3) * 0.065 + Math.sin(time * 0.43 + seed) * 0.035;
  const clothWave = Math.sin(time * 3.4 + seed) * 0.075;

  pose.torsoY += breath * -1.35;
  pose.torsoX += idleSway * 1.35;
  pose.torsoRot += idleSway * 0.028;
  pose.headRot += -breath * 0.035 + glance;
  pose.weaponY += armBreath * -1.0;
  pose.weaponRot += armBreath * 0.045;
  pose.offhandY += armBreath * -0.8;
  pose.offhandRot += -armBreath * 0.035;
  pose.clothRot += clothWave;

  const isAttacking = u.animState === 'strike' && strikeProgress >= 0;
  const isDefending = !isAttacking && (
    u.animState === 'block'
    || (u.shieldSlamTimer || 0) > 0
    || (u.animState !== 'move' && (u.isGuarding || (u.shieldRaiseTimer || 0) > 0))
  );

  if (isAttacking) {
    const p = Math.max(0, Math.min(1, strikeProgress));
    const lungeFwd = Math.sin(p * Math.PI);
    pose.frontLegX += lungeFwd * 3.0;
    pose.frontLegRot += -lungeFwd * 0.14;
    pose.backLegRot += lungeFwd * 0.18;

    if (u.tempWeapon?.kind === 'crowd_chair' || u.tempWeapon?.kind === 'crowd_club') {
      pose.torsoRot += lerpKeyframes(p, [[0, 0], [0.28, -0.16], [0.55, 0.24], [0.80, 0.14], [1, 0]]);
      pose.torsoY += lerpKeyframes(p, [[0, 0], [0.28, -2.5], [0.55, 2.5], [1, 0]]);
      pose.headRot += lerpKeyframes(p, [[0, 0], [0.28, -0.08], [0.55, 0.10], [1, 0]]);
      pose.weaponRot += lerpKeyframes(p, [[0, 0], [0.28, -1.05], [0.52, 0.92], [0.78, 0.96], [1, 0]]);
      pose.weaponX += lerpKeyframes(p, [[0, 0], [0.28, -4], [0.52, 9], [1, 0]]);
      pose.weaponY += lerpKeyframes(p, [[0, 0], [0.28, -9], [0.52, 5], [1, 0]]);
      pose.clothRot += 0.22 * lungeFwd;
    } else if (u.disarmedWeapon && !u.tempWeapon) {
      pose.torsoRot += lerpKeyframes(p, [[0, 0], [0.2, -0.08], [0.48, 0.22], [1, 0]]);
      pose.headRot += lerpKeyframes(p, [[0, 0], [0.48, 0.08], [1, 0]]);
      pose.weaponX += lerpKeyframes(p, [[0, 0], [0.2, -3], [0.48, 15], [1, 0]]);
      pose.weaponY += lerpKeyframes(p, [[0, 0], [0.48, -6], [1, 0]]);
      pose.weaponRot += lerpKeyframes(p, [[0, 0], [0.48, 0.35], [1, 0]]);
      pose.clothRot += 0.16 * lungeFwd;
    } else if (archKey === 'heavy_axe') {
      pose.torsoRot += lerpKeyframes(p, [[0, 0], [0.28, -0.14], [0.55, 0.22], [0.78, 0.16], [1, 0]]);
      pose.torsoY += lerpKeyframes(p, [[0, 0], [0.28, -2.5], [0.55, 2.5], [1, 0]]);
      pose.headRot += lerpKeyframes(p, [[0, 0], [0.28, -0.08], [0.55, 0.10], [1, 0]]);
      pose.weaponRot += lerpKeyframes(p, [[0, 0], [0.28, -0.95], [0.52, 0.88], [0.78, 0.96], [1, 0]]);
      pose.weaponX += lerpKeyframes(p, [[0, 0], [0.28, -4], [0.52, 8], [1, 0]]);
      pose.weaponY += lerpKeyframes(p, [[0, 0], [0.28, -8], [0.52, 6], [1, 0]]);
      pose.clothRot += 0.22 * lungeFwd;
    } else if (archKey === 'spear' || archKey === 'trident_net') {
      pose.torsoRot += lerpKeyframes(p, [[0, 0], [0.22, -0.08], [0.48, 0.15], [0.75, 0.10], [1, 0]]);
      pose.torsoX += lerpKeyframes(p, [[0, 0], [0.22, -2], [0.48, 4.5], [1, 0]]);
      pose.headRot += lerpKeyframes(p, [[0, 0], [0.48, 0.08], [1, 0]]);
      pose.weaponX += lerpKeyframes(p, [[0, 0], [0.22, -7], [0.48, 12], [0.76, 8], [1, 0]]);
      pose.weaponY += lerpKeyframes(p, [[0, 0], [0.48, -2.5], [1, 0]]);
      pose.weaponRot += lerpKeyframes(p, [[0, 0], [0.22, -0.09], [0.48, 0.07], [1, 0]]);
      if (def.hasShield) {
        pose.offhandX -= lungeFwd * 3.5;
        pose.offhandRot -= lungeFwd * 0.12;
      }
      pose.clothRot += lungeFwd * 0.24;
    } else if (archKey === 'dual_sicae' || archKey === 'daggers') {
      const offHand = (u.strikeHand || 0) === 1;
      pose.torsoRot += lerpKeyframes(p, [[0, 0], [0.2, -0.10], [0.48, 0.18], [0.8, 0.08], [1, 0]]);
      pose.torsoY += lerpKeyframes(p, [[0, 0], [0.48, 1.8], [1, 0]]);
      pose.headRot += lerpKeyframes(p, [[0, 0], [0.48, 0.10], [1, 0]]);
      if (!offHand) {
        pose.offhandRot += lerpKeyframes(p, [[0, 0], [0.2, -0.45], [0.48, 0.85], [0.78, 0.55], [1, 0]]);
        pose.offhandX += lerpKeyframes(p, [[0, 0], [0.2, -2], [0.48, 7], [1, 0]]);
        pose.offhandY += lerpKeyframes(p, [[0, 0], [0.2, -3], [0.48, 3], [1, 0]]);
        pose.weaponRot += lerpKeyframes(p, [[0, 0], [0.48, -0.35], [1, 0]]);
      } else {
        pose.weaponRot += lerpKeyframes(p, [[0, 0], [0.2, -0.45], [0.48, 0.82], [0.78, 0.55], [1, 0]]);
        pose.weaponX += lerpKeyframes(p, [[0, 0], [0.2, -2], [0.48, 11], [1, 0]]);
        pose.weaponY += lerpKeyframes(p, [[0, 0], [0.48, -3], [1, 0]]);
        pose.offhandRot += lerpKeyframes(p, [[0, 0], [0.48, -0.32], [1, 0]]);
      }
      pose.clothRot += lungeFwd * 0.26;
    } else {
      // Gladius & Boss Spiculus crisp sword slash
      pose.torsoRot += lerpKeyframes(p, [[0, 0], [0.22, -0.09], [0.48, 0.16], [0.76, 0.10], [1, 0]]);
      pose.headRot += lerpKeyframes(p, [[0, 0], [0.48, 0.07], [1, 0]]);
      pose.weaponRot += lerpKeyframes(p, [[0, 0], [0.22, -0.82], [0.48, 0.68], [0.76, 0.85], [1, 0]]);
      pose.weaponX += lerpKeyframes(p, [[0, 0], [0.22, -4], [0.48, 11], [0.76, 9], [1, 0]]);
      pose.weaponY += lerpKeyframes(p, [[0, 0], [0.22, -5], [0.48, -2], [0.76, 3], [1, 0]]);
      pose.offhandX += lerpKeyframes(p, [[0, 0], [0.22, -2], [0.48, -3.5], [1, 0]]);
      pose.clothRot += lungeFwd * 0.20;
    }
  } else if (isDefending) {
    pose.shieldOnTop = !(u.shieldLost && def.hasShield);
    pose.torsoY += 2.6;
    pose.frontLegX += 1.5;
    pose.backLegX -= 1.5;
    pose.backLegRot += 0.08;
    pose.frontLegRot -= 0.08;
    pose.headRot = pose.headRot * 0.3 + 0.06;

    const slam = (u.shieldSlamTimer || 0) > 0;
    const activeBlock = u.animState === 'block';
    if (def.hasShield) {
      pose.offhandX += slam ? 9 : activeBlock ? -10 : -8.5;
      pose.offhandY += slam ? -5 : -7.5;
      pose.offhandRot += slam ? 0.14 : -0.12;
      pose.weaponX += 3;
      pose.weaponY += -4;
      pose.weaponRot += -0.38;
      if (activeBlock) {
        pose.torsoRot -= 0.06;
        pose.torsoX -= 2;
      } else if (slam) {
        pose.torsoRot += 0.14;
        pose.torsoX += 5;
      }
    } else if (def.isDualWield) {
      pose.offhandX += -7;
      pose.offhandY += -5;
      pose.offhandRot += -0.42;
      pose.weaponX += 9;
      pose.weaponY += -5;
      pose.weaponRot += -0.52;
    } else {
      // Polearm or heavy axe raised cross-guard
      pose.torsoRot += 0.06;
      pose.weaponX += 1;
      pose.weaponY += -4;
      pose.weaponRot += -0.48;
    }
  } else if (u.animState === 'move') {
    const wp = u.walkPhase || 0;
    const s = Math.sin(wp);
    const c = Math.cos(wp);

    pose.frontLegRot += s * 0.44;
    pose.frontLegY += -Math.max(0, c) * 4.5;
    pose.frontLegX += s * 1.5;

    pose.backLegRot += -s * 0.44;
    pose.backLegY += -Math.max(0, -c) * 4.5;
    pose.backLegX += -s * 1.5;

    pose.torsoRot = 0.075 + Math.sin(wp * 2) * 0.02;
    pose.torsoY = -Math.abs(s) * 1.5 + breath * 0.5;
    pose.headRot = -0.05 + glance * 0.4;

    if (u.isGuarding && def.hasShield && !u.shieldLost) {
      pose.shieldOnTop = true;
      pose.offhandX = -7;
      pose.offhandY = -6;
      pose.offhandRot = -0.10;
      pose.weaponRot += -s * 0.18 - 0.18;
    } else {
      pose.weaponRot += -s * 0.24;
      pose.weaponX += -s * 1.6;
      pose.offhandRot += s * 0.16;
      pose.offhandX += s * 2.2;
    }
    pose.clothRot += 0.16 + Math.sin(wp * 2) * 0.08;
  }

  // Hurt recoil / stagger override layered smoothly on top
  const hurtAmt = Math.max(Math.abs(u.hurtTilt || 0) * 1.8, (u.staggerTimer || 0) > 0 ? 0.5 : 0);
  if (hurtAmt > 0.02) {
    const h = Math.min(1, hurtAmt);
    pose.headRot -= 0.22 * h;
    pose.torsoRot -= 0.14 * h;
    pose.weaponRot += 0.16 * h;
    pose.offhandRot -= 0.16 * h;
  }

  return pose;
}

function getRigRecord(u, time) {
  if (!u._rig) {
    const dir = Math.cos(u.facing || 0) >= 0 ? 1 : -1;
    u._rig = {
      pose: null,
      targetDir: dir,
      visualDir: dir,
      lastTime: time,
    };
  }
  const rig = u._rig;
  let dt = time - rig.lastTime;
  if (!Number.isFinite(dt) || dt < 0) dt = 0;
  if (dt > 0.1) dt = 0.1;
  rig.lastTime = time;

  // Hysteresis on facing so vertical clashes do not flip every frame
  const cosF = Math.cos(u.facing || 0);
  if (Math.abs(cosF) > 0.08) {
    rig.targetDir = cosF >= 0 ? 1 : -1;
  }

  if (dt > 0) {
    const turnAlpha = 1 - Math.exp(-15 * dt);
    rig.visualDir += (rig.targetDir - rig.visualDir) * turnAlpha;
  }
  return { rig, dt };
}

function drawBoneCell(ctx, img, cellW, cellH, cellIdx, pivotX, pivotY, dx, dy, rot) {
  ctx.save();
  ctx.translate(dx, dy);
  if (Math.abs(rot) > 0.002) ctx.rotate(rot);
  ctx.drawImage(
    img,
    cellIdx * cellW, 0, cellW, cellH,
    -pivotX, -pivotY, 96, 96
  );
  ctx.restore();
}

function drawImprovisedWeaponBone(ctx, kind, x, y, rot) {
  ctx.save();
  ctx.translate(x, y);
  if (Math.abs(rot) > 0.002) ctx.rotate(rot);
  if (kind === 'crowd_chair') {
    ctx.fillStyle = '#8b5a2b';
    ctx.strokeStyle = '#24140a';
    ctx.lineWidth = 2;
    ctx.fillRect(-2, -28, 4, 24);
    ctx.strokeRect(-2, -28, 4, 24);
    ctx.fillRect(14, -22, 4, 18);
    ctx.strokeRect(14, -22, 4, 18);
    ctx.fillStyle = '#a8703b';
    ctx.fillRect(-2, -28, 19, 4);
    ctx.strokeRect(-2, -28, 19, 4);
    ctx.fillRect(-2, -8, 22, 5);
    ctx.strokeRect(-2, -8, 22, 5);
    ctx.fillStyle = '#734820';
    ctx.fillRect(16, -8, 4, 15);
    ctx.strokeRect(16, -8, 4, 15);
    ctx.fillRect(-1, -8, 4, 14);
    ctx.strokeRect(-1, -8, 4, 14);
  } else if (kind === 'crowd_club') {
    ctx.fillStyle = '#6b4728';
    ctx.strokeStyle = '#211309';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-2, 4);
    ctx.lineTo(18, -22);
    ctx.lineTo(24, -17);
    ctx.lineTo(4, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9aa3b2';
    ctx.fillRect(14, -18, 3, 3);
    ctx.fillRect(18, -14, 3, 3);
  } else if (kind === 'crowd_sword') {
    ctx.fillStyle = '#dfe6ee';
    ctx.strokeStyle = '#2b323b';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(2, -2);
    ctx.lineTo(22, -22);
    ctx.lineTo(26, -24);
    ctx.lineTo(24, -18);
    ctx.lineTo(6, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#d4a64a';
    ctx.fillRect(0, -4, 6, 6);
  } else {
    ctx.fillStyle = '#d49d72';
    ctx.strokeStyle = '#29170d';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(4, -2, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawSkeletalGladiator(ctx, u, g, opts = {}) {
  const { rigAtlas, scale = 1, time = 0, strikeProgress = -1 } = opts;
  if (!rigAtlas || !rigAtlas.img) return false;

  const arch = g?.weapon?.archetype || 'gladius';
  const defKey = g?.isBoss ? 'boss' : (RIG_DEFS[arch] ? arch : 'gladius');
  const def = RIG_DEFS[defKey];

  const { rig, dt } = getRigRecord(u, time);
  const seed = getUnitSeed(u);
  const target = computeTargetPose(u, def, defKey, time, strikeProgress, seed);

  if (!rig.pose) {
    rig.pose = { ...target };
  } else if (dt > 0) {
    const fast = u.animState === 'strike' || u.animState === 'block' || (u.shieldSlamTimer || 0) > 0;
    const rate = fast ? 22 : 12;
    const alpha = 1 - Math.exp(-rate * dt);
    for (const k of POSE_KEYS) {
      rig.pose[k] += (target[k] - rig.pose[k]) * alpha;
    }
    rig.pose.shieldOnTop = target.shieldOnTop;
  }

  const p = rig.pose;
  const dirSign = rig.visualDir >= 0 ? 1 : -1;
  const turnScaleX = dirSign * Math.max(0.28, Math.abs(rig.visualDir));

  const rx = u.hitRecoilX || 0;
  const ry = u.hitRecoilY || 0;
  const lunge = (u.animState === 'strike' && strikeProgress >= 0)
    ? Math.cos(u.facing || 0) * Math.sin(strikeProgress * Math.PI) * 7
    : 0;
  const spriteSize = 68 * scale;
  const s = spriteSize / 96;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(u.x + lunge + rx, u.y + ry + 11);
  if (Math.abs(u.hurtTilt || 0) > 0.005) ctx.rotate(u.hurtTilt);
  ctx.scale(turnScaleX * s, s);
  ctx.translate(-def.rootX, -def.rootY);

  if (u.flashTimer > 0) ctx.filter = 'brightness(2.2)';

  const img = rigAtlas.img;
  const cw = rigAtlas.cellW;
  const ch = rigAtlas.cellH;

  // 1) Secondary cloth / cape / hanging net / sash behind torso & legs
  drawBoneCell(
    ctx, img, cw, ch, CELL_CLOTH,
    def.clothPivot[0], def.clothPivot[1],
    def.clothPivot[0] + p.torsoX * 0.8, def.clothPivot[1] + p.torsoY * 0.7, p.clothRot + p.torsoRot * 0.5
  );

  // 2) Grounded articulated legs (draw trailing leg first when front leg crosses forward)
  const frontInFront = p.frontLegRot >= p.backLegRot;
  if (frontInFront) {
    drawBoneCell(ctx, img, cw, ch, CELL_BACK_LEG, def.backHip[0], def.backHip[1], def.backHip[0] + p.backLegX, def.backHip[1] + p.backLegY, p.backLegRot);
    drawBoneCell(ctx, img, cw, ch, CELL_FRONT_LEG, def.frontHip[0], def.frontHip[1], def.frontHip[0] + p.frontLegX, def.frontHip[1] + p.frontLegY, p.frontLegRot);
  } else {
    drawBoneCell(ctx, img, cw, ch, CELL_FRONT_LEG, def.frontHip[0], def.frontHip[1], def.frontHip[0] + p.frontLegX, def.frontHip[1] + p.frontLegY, p.frontLegRot);
    drawBoneCell(ctx, img, cw, ch, CELL_BACK_LEG, def.backHip[0], def.backHip[1], def.backHip[0] + p.backLegX, def.backHip[1] + p.backLegY, p.backLegRot);
  }

  // 3) Hierarchical Torso group (parents head, weapon, and shield/offhand)
  ctx.save();
  ctx.translate(def.pelvisX + p.torsoX, def.hipY + p.torsoY);
  if (Math.abs(p.torsoRot) > 0.002) ctx.rotate(p.torsoRot);

  const wLocalX = def.weaponPivot[0] - def.pelvisX;
  const wLocalY = def.weaponPivot[1] - def.hipY;
  const oLocalX = def.offhandPivot[0] - def.pelvisX;
  const oLocalY = def.offhandPivot[1] - def.hipY;
  const hLocalX = def.neck[0] - def.pelvisX;
  const hLocalY = def.neck[1] - def.hipY;

  const hideMainWeapon = Boolean(u.disarmedWeapon || u.tempWeapon);
  const hideOffhand = Boolean(u.shieldLost && def.hasShield);
  const heldWeaponKind = u.tempWeapon ? u.tempWeapon.kind : 'unarmed';

  if (p.shieldOnTop && !hideOffhand) {
    if (hideMainWeapon) {
      drawImprovisedWeaponBone(ctx, heldWeaponKind, wLocalX + p.weaponX, wLocalY + p.weaponY, p.weaponRot);
    } else {
      drawBoneCell(ctx, img, cw, ch, CELL_WEAPON, def.weaponPivot[0], def.weaponPivot[1], wLocalX + p.weaponX, wLocalY + p.weaponY, p.weaponRot);
    }
    drawBoneCell(ctx, img, cw, ch, CELL_TORSO, def.pelvisX, def.hipY, 0, 0, 0);
    drawBoneCell(ctx, img, cw, ch, CELL_HEAD, def.neck[0], def.neck[1], hLocalX, hLocalY, p.headRot);
    drawBoneCell(ctx, img, cw, ch, CELL_OFFHAND, def.offhandPivot[0], def.offhandPivot[1], oLocalX + p.offhandX, oLocalY + p.offhandY, p.offhandRot);
  } else {
    if (!hideOffhand) {
      drawBoneCell(ctx, img, cw, ch, CELL_OFFHAND, def.offhandPivot[0], def.offhandPivot[1], oLocalX + p.offhandX, oLocalY + p.offhandY, p.offhandRot);
    }
    drawBoneCell(ctx, img, cw, ch, CELL_TORSO, def.pelvisX, def.hipY, 0, 0, 0);
    drawBoneCell(ctx, img, cw, ch, CELL_HEAD, def.neck[0], def.neck[1], hLocalX, hLocalY, p.headRot);
    if (hideMainWeapon) {
      drawImprovisedWeaponBone(ctx, heldWeaponKind, wLocalX + p.weaponX, wLocalY + p.weaponY, p.weaponRot);
    } else {
      drawBoneCell(ctx, img, cw, ch, CELL_WEAPON, def.weaponPivot[0], def.weaponPivot[1], wLocalX + p.weaponX, wLocalY + p.weaponY, p.weaponRot);
    }
  }

  // Crisp peak-strike motion glint along weapon swing
  if (u.animState === 'strike' && strikeProgress >= 0.26 && strikeProgress <= 0.58) {
    const sp = 1 - Math.abs((strikeProgress - 0.42) / 0.16);
    ctx.save();
    ctx.globalAlpha = Math.max(0, sp) * 0.85;
    ctx.lineCap = 'round';
    if (arch === 'spear' || arch === 'trident_net') {
      ctx.strokeStyle = arch === 'trident_net' ? '#9be8ff' : '#ffffff';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(22, -20);
      ctx.lineTo(52, -26);
      ctx.stroke();
    } else {
      ctx.strokeStyle = arch === 'heavy_axe' ? '#ffcf70' : arch === 'daggers' ? '#d9b8ff' : '#ffffff';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(14, -22, 26, -0.85, 0.72);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore(); // torso group
  ctx.filter = 'none';

  // Active shield slam / block impact gleam
  if (!hideOffhand && ((u.shieldSlamTimer || 0) > 0 || u.animState === 'block' || (u.animState === 'move' && u.isGuarding))) {
    ctx.strokeStyle = (u.shieldSlamTimer || 0) > 0 ? '#fff2a6' : '#cfe6ff';
    ctx.lineWidth = (u.shieldSlamTimer || 0) > 0 ? 3.5 : 2.2;
    ctx.beginPath();
    ctx.arc(def.rootX + 20, def.hipY - 22, 20, -0.58, 0.58);
    ctx.stroke();
  }

  // Rooted weighted net overlay
  if ((u.rootedTimer || 0) > 0) {
    ctx.strokeStyle = '#d9c598';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    for (let k = -18; k <= 18; k += 8) {
      ctx.moveTo(def.pelvisX + k, def.hipY - 40);
      ctx.lineTo(def.pelvisX + k - 5, def.rootY);
      ctx.moveTo(def.pelvisX - 18, def.hipY - 20 + k * 0.8);
      ctx.lineTo(def.pelvisX + 18, def.hipY - 15 + k * 0.8);
    }
    ctx.stroke();
  }

  ctx.restore();
  return true;
}
