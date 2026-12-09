/**
 * Animated 2.5D HTML5 Canvas scenes for:
 *  1) Tali (Ivory Knucklebone) Tavern Table with bouncing bone physics & coin showers
 *  2) Underground Pit Brawl Ring with choreographed 3-beat fight, flashes & knockouts
 *  3) Dedicated Full-Page Roman Encounter Dioramas for all 16 map & road events
 */
import { getLang } from '../data/i18n.js';
import { audio } from './audio.js';
import { getGladiatorSprite, getGladiatorWalkSheet, getGladiatorAttackSheet, getGladiatorDefendSprite, getGladiatorRigAtlas } from './assets.js';
import { drawSkeletalGladiator } from './skeletonRig.js';

const sceneRigCache = new Map();

const SCENE_W = 900;
const SCENE_H = 320;

const EVENT_THEME_MAP = {
  refuses_to_march: 'road',
  escaped_veteran: 'road',
  fallen_kin: 'road',
  street_urchins: 'road',
  senator_patron: 'villa',
  corrupt_magistrate: 'villa',
  noble_armor_gift: 'villa',
  barracks_brawl: 'barracks',
  midnight_bond: 'barracks',
  hidden_wound: 'barracks',
  rudis_plea: 'barracks',
  syrian_merchant: 'caravan',
  spoiled_grain: 'caravan',
  camp_fever: 'marsh',
  rival_wager: 'training',
  doctore_drills: 'training',
};

function drawTorch(ctx, x, y, time, seed = 0, scale = 1) {
  const flick = Math.sin(time * 9 + seed) * 2.2 + Math.cos(time * 15 + seed * 2) * 1.4;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Warm radial glow
  const glowR = 54 + flick * 2.5;
  const grad = ctx.createRadialGradient(0, -14, 3, 0, -14, glowR);
  grad.addColorStop(0, 'rgba(255, 195, 90, 0.36)');
  grad.addColorStop(0.45, 'rgba(224, 110, 32, 0.14)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, -14, glowR, 0, Math.PI * 2);
  ctx.fill();

  // Bronze sconce / bowl
  ctx.fillStyle = '#4f3822';
  ctx.fillRect(-3, 0, 6, 16);
  ctx.fillStyle = '#8b6533';
  ctx.beginPath();
  ctx.moveTo(-9, -4);
  ctx.lineTo(9, -4);
  ctx.lineTo(6, 3);
  ctx.lineTo(-6, 3);
  ctx.closePath();
  ctx.fill();

  // Layered flame
  ctx.fillStyle = '#e86825';
  ctx.beginPath();
  ctx.moveTo(-6, -4);
  ctx.quadraticCurveTo(-7, -18, flick * 0.6, -26 - Math.abs(flick));
  ctx.quadraticCurveTo(7, -18, 6, -4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#ffd96b';
  ctx.beginPath();
  ctx.moveTo(-3.2, -4);
  ctx.quadraticCurveTo(-3, -13, flick * 0.4, -18 - Math.abs(flick) * 0.5);
  ctx.quadraticCurveTo(3, -13, 3.2, -4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCoinStack(ctx, x, y, coinsCount) {
  const n = Math.max(0, Math.min(10, coinsCount));
  for (let i = 0; i < n; i++) {
    const cy = y - i * 3.5;
    ctx.fillStyle = '#8d6420';
    ctx.beginPath();
    ctx.ellipse(x, cy + 2, 11, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i === n - 1 ? '#ffd76a' : '#d6a43e';
    ctx.beginPath();
    ctx.ellipse(x, cy, 11, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6f4c12';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
}

function drawFlyingCoin(ctx, c) {
  ctx.save();
  ctx.translate(c.x, c.y);
  const wScale = 0.35 + Math.abs(Math.cos(c.spin)) * 0.65;
  ctx.scale(wScale, 1);
  ctx.fillStyle = '#f5c74c';
  ctx.strokeStyle = '#8b5f12';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, c.r || 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff3b8';
  ctx.fillRect(-1.5, -3, 3, 2);
  ctx.restore();
}

function drawActorSprite(ctx, { x, y, dir = 1, skin = '#d5a87e', tunic = '#8c2222', armorClass = 'medium', helmetStyle = 'murmillo', weapon = 'gladius', spriteArchetype = null, isBoss = false, walking = false, walkPhase = 0, attacking = false, attackProgress = 0, guarding = false, bob = 0, armPose = 0, kneeDrop = false, fallen = false, label = '', labelColor = '#f5e8cc', scale = 1.1 }) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);

  // Ground shadow
  ctx.beginPath();
  ctx.ellipse(0, 14, fallen ? 24 : 17, 6.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
  ctx.fill();

  const pxSprite = spriteArchetype ? getGladiatorSprite(spriteArchetype, isBoss) : null;
  const rigAtlas = (spriteArchetype && !fallen && !kneeDrop) ? getGladiatorRigAtlas(spriteArchetype, isBoss) : null;
  const attackSheet = (attacking && spriteArchetype) ? getGladiatorAttackSheet(spriteArchetype, isBoss) : null;
  const defendSprite = (guarding && spriteArchetype) ? getGladiatorDefendSprite(spriteArchetype, isBoss) : null;
  const walkSheet = (walking && spriteArchetype) ? getGladiatorWalkSheet(spriteArchetype, isBoss) : null;
  if (rigAtlas) {
    const cacheKey = `${label || 'actor'}_${spriteArchetype}_${isBoss ? 1 : 0}`;
    const animState = attacking ? 'strike' : guarding ? 'block' : walking ? 'move' : 'idle';
    const strikeProg = attacking ? (((attackProgress % 1) + 1) % 1) : -1;
    const fakeUnit = {
      id: cacheKey,
      source: { id: cacheKey, name: label, isBoss, weapon: { archetype: spriteArchetype } },
      x: 0,
      y: 2,
      facing: dir >= 0 ? 0 : Math.PI,
      animState,
      walkPhase,
      strikeHand: 0,
      isGuarding: guarding,
      shieldRaiseTimer: guarding ? 0.25 : 0,
      shieldSlamTimer: 0,
      flashTimer: 0,
      rootedTimer: 0,
      hurtTilt: 0,
      staggerTimer: 0,
      _rig: sceneRigCache.get(cacheKey) || null,
    };
    drawSkeletalGladiator(ctx, fakeUnit, fakeUnit.source, {
      rigAtlas,
      scale: 0.8235,
      time: bob ? (bob * 0.35) : (performance.now() * 0.001),
      strikeProgress: strikeProg,
    });
    if (fakeUnit._rig) sceneRigCache.set(cacheKey, fakeUnit._rig);
    if (label && !fallen) {
      ctx.font = 'bold 10px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.lineWidth = 3;
      ctx.strokeText(label, 0, -49);
      ctx.fillStyle = labelColor;
      ctx.fillText(label, 0, -49);
    }
    ctx.restore();
    return;
  }
  if (pxSprite || attackSheet || defendSprite || walkSheet) {
    ctx.imageSmoothingEnabled = false;
    const spSize = 56;
    ctx.save();
    if (fallen) {
      ctx.translate(0, 4);
      ctx.rotate(dir * Math.PI * 0.5);
      ctx.drawImage(pxSprite || walkSheet?.img || defendSprite || attackSheet.img, -spSize / 2, -spSize / 2, spSize, spSize);
    } else if (attackSheet && !kneeDrop) {
      ctx.translate(0, 13);
      ctx.scale(dir, 1);
      const p = ((attackProgress % 1) + 1) % 1;
      const fIdx = p < 0.22 ? 0 : p < 0.56 ? 1 : p < 0.80 ? 2 : 3;
      ctx.drawImage(
        attackSheet.img,
        fIdx * attackSheet.frameW, 0, attackSheet.frameW, attackSheet.frameH,
        -spSize / 2, -spSize, spSize, spSize
      );
    } else if (defendSprite && !kneeDrop) {
      ctx.translate(0, 13);
      ctx.scale(dir, 1);
      ctx.drawImage(defendSprite, -spSize / 2, -spSize, spSize, spSize);
    } else if (walkSheet && !kneeDrop) {
      ctx.translate(0, 13);
      ctx.scale(dir, 1);
      const normPhase = (((walkPhase || 0) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const frameIdx = Math.floor((normPhase / (Math.PI * 2)) * walkSheet.frames) % walkSheet.frames;
      ctx.drawImage(
        walkSheet.img,
        frameIdx * walkSheet.frameW, 0, walkSheet.frameW, walkSheet.frameH,
        -spSize / 2, -spSize, spSize, spSize
      );
    } else {
      ctx.translate(0, 13 + (kneeDrop ? 6 : 0));
      const breatheY = kneeDrop ? 1 : 1 + Math.sin(bob) * 0.014;
      ctx.scale(dir, breatheY);
      ctx.drawImage(pxSprite, -spSize / 2, -spSize, spSize, spSize);
    }
    ctx.restore();
    if (label && !fallen) {
      ctx.font = 'bold 10px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.strokeStyle = 'rgba(0,0,0,0.85)';
      ctx.lineWidth = 3;
      ctx.strokeText(label, 0, -49);
      ctx.fillStyle = labelColor;
      ctx.fillText(label, 0, -49);
    }
    ctx.restore();
    return;
  }

  if (fallen) {
    ctx.fillStyle = tunic;
    ctx.fillRect(-20, 2, 32, 11);
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(-22, 7, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#851313';
    ctx.fillRect(-7, 5, 11, 5);
    ctx.restore();
    return;
  }

  const dy = kneeDrop ? 6 : Math.sin(bob) * 1.6;
  ctx.save();
  ctx.translate(0, dy);

  // Legs
  ctx.strokeStyle = skin;
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  if (kneeDrop) {
    ctx.moveTo(-5, 0); ctx.lineTo(-8, 8); ctx.lineTo(-2, 10);
    ctx.moveTo(5, 0); ctx.lineTo(8, 9);
  } else {
    ctx.moveTo(-5, 0); ctx.lineTo(-6, 13);
    ctx.moveTo(5, 0); ctx.lineTo(6, 13);
  }
  ctx.stroke();

  // Sandals
  ctx.fillStyle = '#472f1d';
  ctx.fillRect(-9, kneeDrop ? 8 : 9, 6, 4);
  ctx.fillRect(3, kneeDrop ? 8 : 9, 6, 4);

  // Tunic & Armor
  ctx.fillStyle = tunic;
  ctx.fillRect(-10, -21, 20, 22);
  if (armorClass === 'heavy') {
    ctx.fillStyle = '#7e848c';
    ctx.fillRect(-10, -20, 20, 16);
    ctx.strokeStyle = '#383d42';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-10, -14); ctx.lineTo(10, -14);
    ctx.moveTo(-10, -9); ctx.lineTo(10, -9);
    ctx.stroke();
  } else if (armorClass === 'medium') {
    ctx.fillStyle = '#9c783b';
    ctx.fillRect(-8, -19, 16, 14);
  } else if (armorClass === 'toga') {
    ctx.fillStyle = '#dcd4c4';
    ctx.fillRect(-10, -21, 20, 22);
    ctx.fillStyle = '#781b45';
    ctx.beginPath();
    ctx.moveTo(-10, -21); ctx.lineTo(8, 1); ctx.lineTo(10, -5); ctx.lineTo(-3, -21);
    ctx.closePath();
    ctx.fill();
  }

  // Head
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.arc(0, -28, 7.2, 0, Math.PI * 2);
  ctx.fill();

  // Optional helmet
  if (helmetStyle && helmetStyle !== 'none' && helmetStyle !== 'galerus') {
    ctx.fillStyle = '#8b9199';
    ctx.beginPath();
    ctx.arc(0, -29, 7.8, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-7.5, -29, 3, 7);
    ctx.fillRect(4.5, -29, 3, 7);
    if (helmetStyle === 'murmillo' || helmetStyle === 'thraex') {
      ctx.fillStyle = '#b82525';
      ctx.beginPath();
      ctx.ellipse(-dir, -38, 7, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Arms / Weapon
  ctx.save();
  ctx.translate(dir * 9, -15);
  ctx.rotate(armPose * dir);
  if (weapon === 'bare') {
    ctx.strokeStyle = skin;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(dir * 10, -2);
    ctx.stroke();
    // Leather cestus wrap
    ctx.fillStyle = '#4f281a';
    ctx.beginPath();
    ctx.arc(dir * 11, -2, 3.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (weapon === 'spear' || weapon === 'trident_net') {
    ctx.strokeStyle = '#634328';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(0, 14); ctx.lineTo(0, -26);
    ctx.stroke();
    ctx.fillStyle = '#dfe6ee';
    ctx.beginPath();
    ctx.moveTo(-3, -26); ctx.lineTo(0, -34); ctx.lineTo(3, -26);
    ctx.fill();
  } else if (weapon === 'heavy_axe') {
    ctx.strokeStyle = '#5c3c22';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(0, 11); ctx.lineTo(0, -21);
    ctx.stroke();
    ctx.fillStyle = '#b4bcc4';
    ctx.fillRect(0, -23, dir * 10, 9);
  } else if (weapon === 'staff') {
    ctx.strokeStyle = '#6e4c2a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, 26); ctx.lineTo(0, -24);
    ctx.stroke();
  } else if (weapon === 'scroll') {
    ctx.fillStyle = '#ebd9b2';
    ctx.fillRect(-3, -6, 8, 11);
    ctx.strokeStyle = '#9c783b';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(-3, -6, 8, 11);
  } else {
    // Gladius / blade
    ctx.fillStyle = '#dde3ea';
    ctx.fillRect(-1.5, -18, 3.2, 16);
    ctx.fillStyle = '#b88d3a';
    ctx.fillRect(-4, -2, 8, 2.4);
  }
  ctx.restore();

  ctx.restore();

  if (label) {
    ctx.font = 'bold 10px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeStyle = 'rgba(0,0,0,0.85)';
    ctx.lineWidth = 3;
    ctx.strokeText(label, 0, -45);
    ctx.fillStyle = labelColor;
    ctx.fillText(label, 0, -45);
  }
  ctx.restore();
}

function drawTaliBone(ctx, b) {
  ctx.save();
  // Ground shadow scaled by height
  const shScale = Math.max(0.45, 1 - b.z / 120);
  ctx.fillStyle = `rgba(0, 0, 0, ${0.42 * shScale})`;
  ctx.beginPath();
  ctx.ellipse(b.x + 2, b.y + 4, 18 * shScale, 9 * shScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Bone body elevated by z
  ctx.translate(b.x, b.y - b.z);
  ctx.rotate(b.angle);

  // Carved ivory knucklebone silhouette
  ctx.fillStyle = '#ede0c0';
  ctx.strokeStyle = '#6f5534';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-15, -9, 30, 18, 6);
  ctx.fill();
  ctx.stroke();

  // Knuckle indentations
  ctx.fillStyle = '#d3be90';
  ctx.beginPath();
  ctx.arc(-11, 0, 2.2, 0, Math.PI * 2);
  ctx.arc(11, 0, 2.2, 0, Math.PI * 2);
  ctx.fill();

  // Roman numeral face
  ctx.font = 'bold 12px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = b.face === 'VI' ? '#8f1b1b' : '#2b1d12';
  ctx.fillText(b.face, 0, 0.5);
  ctx.restore();
}

export function createTaliTableScene(canvas) {
  let destroyed = false;
  let rafId = null;
  let time = 0;
  let lastTs = performance.now();

  const facesPool = ['I', 'III', 'IV', 'VI'];
  const bones = [0, 1, 2, 3].map((i) => ({
    x: 345 + i * 70,
    y: 162 + (i % 2 === 0 ? -10 : 12),
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    angle: (i - 1.5) * 0.28,
    spin: 0,
    bounces: 0,
    face: facesPool[i],
    settledFace: facesPool[i],
  }));

  let rollState = 'idle'; // 'idle' | 'rolling' | 'settled'
  let rollTimer = 0;
  let rollWon = false;
  let bannerText = '';
  let bannerColor = '#f2c96d';
  let bannerTimer = 0;
  let pendingCallback = null;
  const coins = [];
  const smokeMotes = Array.from({ length: 18 }, (_, i) => ({
    x: 90 + (i * 47) % 720,
    y: 30 + (i * 29) % 240,
    spd: 8 + (i % 4) * 4,
    r: 12 + (i % 5) * 8,
  }));

  function spawnCoinTransfer(toPlayer) {
    const startX = toPlayer ? 670 : 230;
    const startY = toPlayer ? 62 : 254;
    const endX = toPlayer ? 230 : 670;
    const endY = toPlayer ? 254 : 62;
    for (let i = 0; i < 32; i++) {
      const ang = (Math.random() - 0.5) * 0.8;
      const spd = 160 + Math.random() * 140;
      const dx = endX - startX;
      const dy = endY - startY;
      const baseAng = Math.atan2(dy, dx) + ang;
      coins.push({
        x: startX + (Math.random() * 40 - 20),
        y: startY + (Math.random() * 16 - 8),
        vx: Math.cos(baseAng) * spd,
        vy: Math.sin(baseAng) * spd - 65,
        spin: Math.random() * 6,
        r: 5.5,
        timer: 0.7 + Math.random() * 0.45,
      });
    }
  }

  function step(dt) {
    time += dt;
    for (const m of smokeMotes) {
      m.x += m.spd * dt;
      if (m.x > SCENE_W + 40) m.x = -40;
    }

    if (bannerTimer > 0) bannerTimer = Math.max(0, bannerTimer - dt);

    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 180 * dt;
      c.spin += dt * 14;
      c.timer -= dt;
      if (c.timer <= 0) coins.splice(i, 1);
    }

    if (rollState === 'rolling') {
      rollTimer += dt;
      let anyMoving = false;
      for (const b of bones) {
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        b.vz -= 420 * dt;
        b.angle += b.spin * dt;
        b.spin *= Math.pow(0.28, dt);

        if (b.z > 6 && Math.random() < dt * 12) {
          b.face = facesPool[Math.floor(Math.random() * facesPool.length)];
        }
        if (b.z <= 0) {
          b.z = 0;
          if (Math.abs(b.vz) > 45 && b.bounces < 3) {
            b.vz = Math.abs(b.vz) * 0.48;
            b.vx *= 0.65;
            b.vy *= 0.65;
            b.bounces += 1;
            if (b.bounces === 1) audio.playClick();
          } else {
            b.vz = 0;
            b.vx *= Math.pow(0.02, dt);
            b.vy *= Math.pow(0.02, dt);
            b.face = b.settledFace;
          }
        }
        // Keep inside felt bounds
        b.x = Math.max(200, Math.min(700, b.x));
        b.y = Math.max(115, Math.min(215, b.y));
        if (b.z > 0.5 || Math.hypot(b.vx, b.vy) > 8) anyMoving = true;
      }

      if (rollTimer >= 1.35 || (!anyMoving && rollTimer >= 1.0)) {
        rollState = 'settled';
        bones.forEach((b) => {
          b.z = 0;
          b.vx = 0;
          b.vy = 0;
          b.face = b.settledFace;
        });
        const isTr = getLang() === 'tr';
        if (rollWon) {
          bannerText = isTr ? 'VENÜS ATIŞI! +85 COİN' : 'VENUS THROW! +85 COIN';
          bannerColor = '#7ce38f';
          spawnCoinTransfer(true);
          audio.playCrowdReaction(0.65);
        } else {
          bannerText = isTr ? 'KÖPEK ATIŞI... KASA KAZANDI' : 'DOG ROLL... HOUSE TAKES THE POT';
          bannerColor = '#ff7266';
          spawnCoinTransfer(false);
        }
        bannerTimer = 2.6;
        const cb = pendingCallback;
        pendingCallback = null;
        if (cb) cb();
      }
    }
  }

  function render() {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, SCENE_W, SCENE_H);

    // Dark Roman oak tavern background
    const wood = ctx.createLinearGradient(0, 0, 0, SCENE_H);
    wood.addColorStop(0, '#23160f');
    wood.addColorStop(0.5, '#322015');
    wood.addColorStop(1, '#1b110b');
    ctx.fillStyle = wood;
    ctx.fillRect(0, 0, SCENE_W, SCENE_H);

    // Subtle oak plank grain lines
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.lineWidth = 2;
    for (let y = 32; y < SCENE_H; y += 36) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(SCENE_W, y);
      ctx.stroke();
    }

    // Crimson felt betting mat with bronze border
    ctx.save();
    ctx.fillStyle = rollState === 'settled' && !rollWon && bannerTimer > 0 ? '#421515' : '#4f1818';
    ctx.strokeStyle = rollState === 'settled' && rollWon && bannerTimer > 0 ? '#ffd76a' : '#a87d38';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(145, 76, 610, 174, 24);
    ctx.fill();
    ctx.stroke();

    // Inner gold inlay ring
    ctx.strokeStyle = 'rgba(216, 167, 74, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(157, 86, 586, 154, 18);
    ctx.stroke();
    ctx.restore();

    // House & Player coin stacks
    drawCoinStack(ctx, 685, 62, rollState === 'settled' && rollWon ? 3 : 8);
    drawCoinStack(ctx, 712, 66, rollState === 'settled' && rollWon ? 2 : 6);
    drawCoinStack(ctx, 215, 272, rollState === 'settled' && rollWon ? 9 : 4);
    drawCoinStack(ctx, 244, 276, rollState === 'settled' && rollWon ? 7 : 3);

    // Leather Dice Cup (Fritillus) on left edge
    ctx.save();
    ctx.translate(105, 165);
    ctx.rotate(rollState === 'rolling' && rollTimer < 0.28 ? -0.65 : -0.18);
    ctx.fillStyle = '#472a18';
    ctx.strokeStyle = '#b3833e';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-16, -24);
    ctx.lineTo(16, -24);
    ctx.lineTo(12, 22);
    ctx.lineTo(-12, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Corner oil lamps
    drawTorch(ctx, 56, 48, time, 1, 0.9);
    drawTorch(ctx, 844, 48, time, 4, 0.9);

    // Four carved ivory tali bones
    const sortedBones = [...bones].sort((a, b) => a.y - b.y);
    sortedBones.forEach((b) => drawTaliBone(ctx, b));

    // Celebratory / lost coins
    coins.forEach((c) => drawFlyingCoin(ctx, c));

    // Oil lamp smoke motes
    for (const m of smokeMotes) {
      ctx.fillStyle = 'rgba(220, 200, 175, 0.03)';
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Outcome Banner
    if (bannerText && bannerTimer > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, bannerTimer * 1.6);
      ctx.fillStyle = 'rgba(14, 10, 8, 0.86)';
      ctx.strokeStyle = bannerColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(SCENE_W / 2 - 205, 22, 410, 38, 6);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 17px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = bannerColor;
      ctx.fillText(bannerText, SCENE_W / 2, 41);
      ctx.restore();
    }
  }

  const loop = (ts) => {
    if (destroyed || !document.body.contains(canvas)) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    step(dt);
    render();
    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);

  return {
    triggerRoll(won, onComplete) {
      rollState = 'rolling';
      rollTimer = 0;
      rollWon = !!won;
      pendingCallback = onComplete;
      bannerText = '';
      bannerTimer = 0;

      const settledFaces = won ? ['I', 'III', 'IV', 'VI'] : ['I', 'I', 'I', 'I'];
      bones.forEach((b, i) => {
        b.x = 138 + i * 10;
        b.y = 148 + (i % 2) * 16;
        b.z = 24 + i * 5;
        b.vx = 250 + i * 68 + (Math.random() * 35 - 15);
        b.vy = (Math.random() - 0.5) * 95;
        b.vz = 135 + Math.random() * 75;
        b.spin = (Math.random() > 0.5 ? 1 : -1) * (10 + Math.random() * 8);
        b.bounces = 0;
        b.settledFace = settledFaces[i];
      });
    },
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
    },
  };
}

export function createPitBrawlScene(canvas, initialChamp) {
  let destroyed = false;
  let rafId = null;
  let time = 0;
  let lastTs = performance.now();
  let champ = initialChamp;

  let fightState = 'idle'; // 'idle' | 'fighting' | 'settled'
  let fightTimer = 0;
  let fightWon = false;
  let phaseBeat = 0;
  let pendingCallback = null;
  let shakeTimer = 0;
  let shakePx = 0;
  let bannerText = '';
  let bannerColor = '#f2c96d';

  let champX = 330;
  let champArm = 0.15;
  let champKnee = false;
  let champFallen = false;
  let foeX = 570;
  let foeArm = 0.15;
  let foeKnee = false;
  let foeFallen = false;

  const flashes = [];
  const particles = [];
  const coins = [];

  function spawnHitEffects(x, y, isHeavy, tint = '#ff4d3d') {
    flashes.push({ x, y, r: isHeavy ? 34 : 20, color: tint, timer: 0.18, maxTimer: 0.18 });
    for (let i = 0; i < (isHeavy ? 18 : 9); i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 140;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 45,
        color: i % 3 === 0 ? '#ffd76a' : '#b81818',
        size: 2.2 + Math.random() * 2.2,
        timer: 0.38 + Math.random() * 0.25,
      });
    }
    shakePx = isHeavy ? 9 : 4;
    shakeTimer = isHeavy ? 0.22 : 0.12;
  }

  function step(dt) {
    time += dt;
    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);

    for (let i = flashes.length - 1; i >= 0; i--) {
      flashes[i].timer -= dt;
      if (flashes[i].timer <= 0) flashes.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 280 * dt;
      p.timer -= dt;
      if (p.timer <= 0) particles.splice(i, 1);
    }
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 240 * dt;
      c.spin += dt * 14;
      if (c.y > 245) {
        c.y = 245;
        c.vy = -Math.abs(c.vy) * 0.35;
        c.vx *= 0.6;
      }
      c.timer -= dt;
      if (c.timer <= 0) coins.splice(i, 1);
    }

    if (fightState === 'fighting') {
      fightTimer += dt;
      // Choreographed 3-beat pit fight
      if (fightTimer < 0.6) {
        champX = 330 + Math.sin((fightTimer / 0.6) * Math.PI) * 95;
        foeX = 570 - (fightTimer / 0.6) * 85;
        champArm = fightTimer > 0.2 ? 1.15 : -0.35;
        foeArm = 0.2;
        if (phaseBeat < 1 && fightTimer >= 0.34) {
          phaseBeat = 1;
          audio.playSwordHit(false);
          spawnHitEffects(465, 175, false, '#ffd97d');
        }
      } else if (fightTimer < 1.25) {
        const sub = (fightTimer - 0.6) / 0.65;
        champX = 415 - Math.sin(sub * Math.PI) * 18;
        foeX = 485 - Math.sin(sub * Math.PI) * 26;
        foeArm = sub > 0.3 ? 1.25 : -0.45;
        champArm = 0.25;
        if (phaseBeat < 2 && sub >= 0.45) {
          phaseBeat = 2;
          audio.playSwordHit(false);
          spawnHitEffects(430, 175, false, '#ff6d4d');
        }
      } else if (fightTimer < 2.05) {
        const sub = (fightTimer - 1.25) / 0.8;
        if (fightWon) {
          champX = 415 + Math.min(1, sub * 2) * 30;
          foeX = 495 + sub * 55;
          champArm = sub < 0.45 ? 1.4 : -1.55; // Punch then victory raise!
          foeFallen = sub >= 0.35;
          if (phaseBeat < 3 && sub >= 0.25) {
            phaseBeat = 3;
            audio.playSwordHit(true);
            audio.playCrowdReaction(0.9);
            spawnHitEffects(485, 172, true, '#ffcf5c');
            for (let i = 0; i < 36; i++) {
              coins.push({
                x: 220 + Math.random() * 460,
                y: -15 - Math.random() * 40,
                vx: (Math.random() - 0.5) * 80,
                vy: 90 + Math.random() * 140,
                spin: Math.random() * 6,
                r: 5.5,
                timer: 1.6,
              });
            }
          }
        } else {
          foeX = 485 - Math.min(1, sub * 2) * 30;
          champX = 410 - sub * 55;
          foeArm = 1.4;
          champKnee = sub >= 0.35;
          if (phaseBeat < 3 && sub >= 0.25) {
            phaseBeat = 3;
            audio.playSwordHit(true);
            spawnHitEffects(405, 172, true, '#ff3838');
          }
        }
      } else {
        fightState = 'settled';
        const isTr = getLang() === 'tr';
        bannerText = fightWon
          ? (isTr ? 'NAKAVT! +115 COİN' : 'KNOCKOUT! +115 COIN')
          : (isTr ? 'SERT ÇENE DARBESİ! -16 CAN' : 'BRUTAL JAW-HOOK! -16 HP');
        bannerColor = fightWon ? '#7ce38f' : '#ff7266';
        const cb = pendingCallback;
        pendingCallback = null;
        if (cb) cb();
      }
    }
  }

  function render() {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, SCENE_W, SCENE_H);
    ctx.fillStyle = '#120b09';
    ctx.fillRect(0, 0, SCENE_W, SCENE_H);

    ctx.save();
    if (shakeTimer > 0) {
      const m = shakePx * (shakeTimer / 0.22);
      ctx.translate((Math.random() * 2 - 1) * m, (Math.random() * 2 - 1) * m);
    }

    // Subterranean stone backdrop
    const bg = ctx.createLinearGradient(0, 0, 0, SCENE_H);
    bg.addColorStop(0, '#160d0a');
    bg.addColorStop(0.55, '#291a14');
    bg.addColorStop(1, '#18100c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, SCENE_W, SCENE_H);

    // Bobbing crowd silhouettes in background
    const excite = fightState === 'fighting' ? 2.4 : 0.8;
    for (let i = 0; i < 34; i++) {
      const cx = 45 + i * 25;
      const cy = 96 + (i % 2) * 10 + Math.sin(time * 5 * excite + i * 1.4) * (1.8 * excite);
      ctx.fillStyle = i % 3 === 0 ? '#42221c' : '#2a1c17';
      ctx.beginPath();
      ctx.arc(cx, cy, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(cx - 10, cy + 7, 20, 28);
    }

    // Wooden pit barrier fence & rope
    ctx.fillStyle = '#472e1b';
    ctx.fillRect(0, 126, SCENE_W, 8);
    [130, 310, 490, 670, 810].forEach((px) => {
      ctx.fillStyle = '#3c2515';
      ctx.fillRect(px - 6, 98, 12, 46);
    });

    // Dirt & sand pit ellipse
    const dirt = ctx.createRadialGradient(450, 210, 30, 450, 215, 360);
    dirt.addColorStop(0, '#9c7544');
    dirt.addColorStop(0.65, '#6e4d29');
    dirt.addColorStop(1, '#3b2815');
    ctx.fillStyle = dirt;
    ctx.beginPath();
    ctx.ellipse(450, 218, 360, 82, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4a331d';
    ctx.lineWidth = 4;
    ctx.stroke();

    drawTorch(ctx, 84, 72, time, 2, 1.0);
    drawTorch(ctx, 816, 72, time, 5, 1.0);

    // Champ vs Pit Bruiser
    drawActorSprite(ctx, {
      x: champX,
      y: 205,
      dir: 1,
      skin: champ?.visual?.skin || '#d5a87e',
      tunic: champ?.visual?.tunic || '#8c2222',
      armorClass: champ?.armor?.armorClass || 'light',
      helmetStyle: 'none',
      weapon: 'bare',
      spriteArchetype: champ?.weapon?.archetype || null,
      walking: fightState === 'fighting' && !champKnee && !champFallen && champArm <= 0.5 && (fightTimer < 0.6 || (fightTimer > 1.25 && fightTimer < 1.85)),
      walkPhase: fightTimer * 12,
      attacking: fightState === 'fighting' && !champKnee && !champFallen && champArm > 0.5,
      attackProgress: fightTimer < 0.6 ? Math.min(0.99, (fightTimer - 0.15) / 0.45) : Math.min(0.99, (fightTimer - 1.25) / 0.45),
      bob: time * 5,
      armPose: champArm,
      kneeDrop: champKnee,
      fallen: champFallen,
      label: champ?.name || 'Fighter',
      labelColor: '#f5e8cc',
      scale: 1.32,
    });

    drawActorSprite(ctx, {
      x: foeX,
      y: 205,
      dir: -1,
      skin: '#be8962',
      tunic: '#5a2a24',
      armorClass: 'light',
      helmetStyle: 'none',
      weapon: 'bare',
      bob: time * 4.5 + 2,
      armPose: foeArm,
      kneeDrop: foeKnee,
      fallen: foeFallen,
      label: getLang() === 'tr' ? 'Çukur Zorbazı' : 'Pit Bruiser',
      labelColor: '#f2b8b3',
      scale: 1.38,
    });

    // Hit starburst flashes
    for (const f of flashes) {
      const p = f.timer / f.maxTimer;
      ctx.save();
      ctx.globalAlpha = p;
      const g = ctx.createRadialGradient(f.x, f.y, 1, f.x, f.y, f.r);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.5, f.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Blood & sweat sparks
    for (const p of particles) {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * 0.7, 0, Math.PI * 2);
      ctx.fill();
    }

    coins.forEach((c) => drawFlyingCoin(ctx, c));

    ctx.restore();

    if (bannerText) {
      ctx.save();
      ctx.fillStyle = 'rgba(14, 10, 8, 0.86)';
      ctx.strokeStyle = bannerColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(SCENE_W / 2 - 205, 18, 410, 36, 6);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 16px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = bannerColor;
      ctx.fillText(bannerText, SCENE_W / 2, 36);
      ctx.restore();
    }
  }

  const loop = (ts) => {
    if (destroyed || !document.body.contains(canvas)) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    step(dt);
    render();
    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);

  return {
    setChampion(newChamp) {
      champ = newChamp;
      if (fightState !== 'fighting') {
        champX = 330;
        foeX = 570;
        champKnee = false;
        champFallen = false;
        foeFallen = false;
        bannerText = '';
      }
    },
    triggerBrawl(won, onComplete) {
      fightState = 'fighting';
      fightTimer = 0;
      phaseBeat = 0;
      fightWon = !!won;
      pendingCallback = onComplete;
      champX = 330;
      foeX = 570;
      champKnee = false;
      champFallen = false;
      foeKnee = false;
      foeFallen = false;
      bannerText = '';
    },
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
    },
  };
}

export function createEncounterScene(canvas, eventId, gladiators = []) {
  let destroyed = false;
  let rafId = null;
  let time = 0;
  let lastTs = performance.now();
  const theme = EVENT_THEME_MAP[eventId] || 'road';

  let shakeTimer = 0;
  let shakePx = 0;
  const rxParticles = [];
  const coins = [];
  const motes = Array.from({ length: 24 }, (_, i) => ({
    x: (i * 41) % SCENE_W,
    y: 40 + (i * 23) % 210,
    vx: 10 + (i % 4) * 6,
    vy: (i % 3 - 1) * 4,
    r: 1.5 + (i % 3),
  }));

  function drawBackdrop(ctx) {
    if (theme === 'villa') {
      const grad = ctx.createLinearGradient(0, 0, 0, SCENE_H);
      grad.addColorStop(0, '#1e1319');
      grad.addColorStop(0.55, '#301d22');
      grad.addColorStop(1, '#19110e');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, SCENE_W, SCENE_H);

      // Marble floor & colonnade pillars
      ctx.fillStyle = '#3e302a';
      ctx.fillRect(0, 212, SCENE_W, SCENE_H - 212);
      ctx.strokeStyle = 'rgba(216, 167, 74, 0.14)';
      ctx.lineWidth = 1;
      for (let x = 60; x < SCENE_W; x += 90) {
        ctx.beginPath();
        ctx.moveTo(x, 212);
        ctx.lineTo(x - 35, SCENE_H);
        ctx.stroke();
      }
      [120, 340, 560, 780].forEach((px, idx) => {
        ctx.fillStyle = '#cfc3b0';
        ctx.fillRect(px - 16, 18, 32, 198);
        ctx.fillStyle = '#9e8f7b';
        ctx.fillRect(px - 22, 14, 44, 12);
        ctx.fillRect(px - 22, 206, 44, 10);
        // Crimson drapery
        const sway = Math.sin(time * 1.8 + idx) * 2.5;
        ctx.fillStyle = '#7c1824';
        ctx.beginPath();
        ctx.moveTo(px + 16, 28);
        ctx.quadraticCurveTo(px + 95, 72 + sway, px + 185, 28);
        ctx.lineTo(px + 185, 42);
        ctx.quadraticCurveTo(px + 95, 86 + sway, px + 16, 42);
        ctx.closePath();
        ctx.fill();
      });
      drawTorch(ctx, 230, 175, time, 1, 0.9);
      drawTorch(ctx, 670, 175, time, 4, 0.9);
    } else if (theme === 'barracks') {
      const grad = ctx.createLinearGradient(0, 0, 0, SCENE_H);
      grad.addColorStop(0, '#120d0c');
      grad.addColorStop(0.6, '#261a15');
      grad.addColorStop(1, '#140e0b');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, SCENE_W, SCENE_H);

      // Moonlit arched window in background
      ctx.fillStyle = '#182436';
      ctx.beginPath();
      ctx.arc(450, 95, 44, Math.PI, Math.PI * 2);
      ctx.lineTo(494, 155);
      ctx.lineTo(406, 155);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e8dfc4';
      ctx.beginPath();
      ctx.arc(465, 84, 13, 0, Math.PI * 2);
      ctx.fill();

      // Flagstone floor & weapon rack
      ctx.fillStyle = '#2d221b';
      ctx.fillRect(0, 210, SCENE_W, SCENE_H - 210);
      ctx.strokeStyle = '#5c4128';
      ctx.lineWidth = 3;
      ctx.strokeRect(580, 136, 72, 68);
      [598, 616, 634].forEach((wx) => {
        ctx.fillStyle = '#aeb6bf';
        ctx.fillRect(wx - 1.5, 142, 3, 52);
      });
      drawTorch(ctx, 185, 120, time, 2, 0.95);
      drawTorch(ctx, 735, 120, time, 6, 0.95);
    } else if (theme === 'caravan') {
      const sky = ctx.createLinearGradient(0, 0, 0, SCENE_H);
      sky.addColorStop(0, '#1e1624');
      sky.addColorStop(0.55, '#472c24');
      sky.addColorStop(1, '#261b12');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, SCENE_W, SCENE_H);
      ctx.fillStyle = '#735332';
      ctx.fillRect(0, 208, SCENE_W, SCENE_H - 208);

      // Striped silk merchant wagon
      ctx.fillStyle = '#52341c';
      ctx.fillRect(540, 138, 175, 58);
      ctx.fillStyle = '#8b242a';
      ctx.beginPath();
      ctx.arc(628, 138, 86, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d6a442';
      ctx.fillRect(558, 72, 22, 66);
      ctx.fillRect(616, 54, 22, 84);
      ctx.fillRect(674, 72, 22, 66);
      // Wagon wheels
      [575, 682].forEach((wx) => {
        ctx.strokeStyle = '#382210';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(wx, 198, 22, 0, Math.PI * 2);
        ctx.stroke();
      });
      // Swaying hanging lantern
      const sw = Math.sin(time * 2.5) * 4;
      ctx.strokeStyle = '#d8a74a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(525, 95);
      ctx.lineTo(525 + sw, 118);
      ctx.stroke();
      ctx.fillStyle = '#ffcf5c';
      ctx.beginPath();
      ctx.arc(525 + sw, 123, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (theme === 'marsh') {
      const sky = ctx.createLinearGradient(0, 0, 0, SCENE_H);
      sky.addColorStop(0, '#0f1c18');
      sky.addColorStop(0.58, '#1d3025');
      sky.addColorStop(1, '#121b14');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, SCENE_W, SCENE_H);
      ctx.fillStyle = '#232e1e';
      ctx.fillRect(0, 206, SCENE_W, SCENE_H - 206);

      // Roman field tent & crackling campfire
      ctx.fillStyle = '#5c4b37';
      ctx.beginPath();
      ctx.moveTo(540, 210);
      ctx.lineTo(635, 110);
      ctx.lineTo(735, 210);
      ctx.closePath();
      ctx.fill();
      drawTorch(ctx, 455, 210, time, 3, 1.0);

      // Drifting eerie green marsh mist
      for (let i = 0; i < 4; i++) {
        const mx = 220 + i * 165 + Math.sin(time * 0.6 + i) * 55;
        const grad = ctx.createRadialGradient(mx, 225, 10, mx, 225, 140);
        grad.addColorStop(0, 'rgba(130, 195, 145, 0.16)');
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(mx, 225, 140, 38, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (theme === 'training') {
      const grad = ctx.createLinearGradient(0, 0, 0, SCENE_H);
      grad.addColorStop(0, '#1a110e');
      grad.addColorStop(0.55, '#352217');
      grad.addColorStop(1, '#1c120d');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, SCENE_W, SCENE_H);
      ctx.fillStyle = '#8b6439';
      ctx.fillRect(0, 206, SCENE_W, SCENE_H - 206);

      // Wooden palus training posts
      [350, 515].forEach((px) => {
        ctx.fillStyle = '#4c321d';
        ctx.fillRect(px - 6, 140, 12, 72);
        ctx.strokeStyle = '#755032';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px - 6, 140, 12, 72);
      });
      drawTorch(ctx, 130, 118, time, 1, 0.95);
      drawTorch(ctx, 770, 118, time, 5, 0.95);
    } else {
      // 'road': Via Appia Roman road & distant aqueduct under dusk moon
      const sky = ctx.createLinearGradient(0, 0, 0, 210);
      sky.addColorStop(0, '#101524');
      sky.addColorStop(0.65, '#2b2430');
      sky.addColorStop(1, '#4b3124');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, SCENE_W, 215);

      // Moon
      ctx.fillStyle = 'rgba(244, 232, 198, 0.85)';
      ctx.beginPath();
      ctx.arc(740, 62, 22, 0, Math.PI * 2);
      ctx.fill();

      // Distant Roman Aqueduct silhouette
      ctx.fillStyle = '#1b161c';
      ctx.fillRect(0, 118, SCENE_W, 18);
      for (let x = 25; x < SCENE_W; x += 68) {
        ctx.fillRect(x, 134, 18, 76);
        ctx.beginPath();
        ctx.arc(x + 43, 145, 22, Math.PI, Math.PI * 2);
        ctx.strokeStyle = '#1b161c';
        ctx.lineWidth = 8;
        ctx.stroke();
      }

      // Cypress trees & Roman milestone
      [115, 240, 795].forEach((tx) => {
        ctx.fillStyle = '#182419';
        ctx.beginPath();
        ctx.ellipse(tx, 165, 13, 46, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = '#6c5d4c';
      ctx.fillRect(465, 165, 16, 46);

      // Paved Via Appia stone road
      ctx.fillStyle = '#5c4e41';
      ctx.fillRect(0, 210, SCENE_W, SCENE_H - 210);
      ctx.strokeStyle = 'rgba(20, 14, 10, 0.45)';
      ctx.lineWidth = 2;
      for (let x = 20; x < SCENE_W; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, 210);
        ctx.lineTo(x - 28, SCENE_H);
        ctx.stroke();
      }
    }
  }

  function drawCast(ctx) {
    // Player's actual living gladiators on the left
    const squad = gladiators.slice(0, 4);
    squad.forEach((g, idx) => {
      const gx = 135 + idx * 58;
      const gy = 236 + (idx % 2) * 14;
      const isBrawl = eventId === 'barracks_brawl' && idx === 1;
      drawActorSprite(ctx, {
        x: gx,
        y: gy,
        dir: 1,
        skin: g.visual?.skin || '#d5a87e',
        tunic: g.visual?.tunic || '#8c2222',
        armorClass: g.armor?.armorClass || 'medium',
        helmetStyle: g.armor?.helmetStyle || 'murmillo',
        weapon: g.weapon?.archetype || 'gladius',
        spriteArchetype: g.weapon?.archetype || 'gladius',
        bob: time * 2.8 + idx * 1.1,
        armPose: isBrawl ? Math.sin(time * 9) * 0.7 : 0,
        label: g.name,
        labelColor: '#f5e8cc',
        scale: 1.16,
      });
    });

    // Event-specific focal NPC / interaction on the right
    if (theme === 'villa') {
      drawActorSprite(ctx, {
        x: 650,
        y: 238,
        dir: -1,
        skin: '#dec0a0',
        tunic: '#dcd4c4',
        armorClass: 'toga',
        helmetStyle: 'none',
        weapon: 'scroll',
        bob: time * 2.1,
        label: eventId === 'corrupt_magistrate'
          ? (getLang() === 'tr' ? 'Magistrat' : 'Magistrate')
          : (getLang() === 'tr' ? 'Senatör' : 'Senator'),
        labelColor: '#f2c96d',
        scale: 1.24,
      });
      if (eventId === 'noble_armor_gift') {
        ctx.fillStyle = '#6c4820';
        ctx.strokeStyle = '#ffd76a';
        ctx.lineWidth = 2;
        ctx.fillRect(555, 224, 34, 24);
        ctx.strokeRect(555, 224, 34, 24);
      }
    } else if (theme === 'caravan') {
      drawActorSprite(ctx, {
        x: 565,
        y: 236,
        dir: -1,
        skin: '#c48d64',
        tunic: '#4a2b6e',
        armorClass: 'light',
        helmetStyle: 'none',
        weapon: 'staff',
        bob: time * 2.4,
        label: eventId === 'spoiled_grain'
          ? (getLang() === 'tr' ? 'Ambarcı' : 'Quartermaster')
          : (getLang() === 'tr' ? 'Suriyeli Tüccar' : 'Syrian Peddler'),
        labelColor: '#e0b8ff',
        scale: 1.2,
      });
    } else if (theme === 'training') {
      drawActorSprite(ctx, {
        x: 625,
        y: 238,
        dir: -1,
        skin: '#cc9a72',
        tunic: eventId === 'rival_wager' ? '#7a1c3a' : '#4a433b',
        armorClass: 'medium',
        helmetStyle: 'none',
        weapon: eventId === 'doctore_drills' ? 'staff' : 'gladius',
        bob: time * 2.6,
        label: eventId === 'doctore_drills'
          ? 'Doctore'
          : (getLang() === 'tr' ? 'Rakip Lanista' : 'Rival Lanista'),
        labelColor: '#ffad9e',
        scale: 1.22,
      });
    } else if (theme === 'barracks') {
      if (eventId === 'rudis_plea') {
        // Glowing wooden Rudis freedom sword hovering slightly over stone table
        ctx.save();
        ctx.translate(580, 222 + Math.sin(time * 3) * 3);
        ctx.rotate(-0.45);
        ctx.fillStyle = '#d6a45e';
        ctx.strokeStyle = '#ffe599';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-3, -22, 6, 36);
        ctx.strokeRect(-3, -22, 6, 36);
        ctx.fillRect(-9, 8, 18, 4);
        ctx.restore();
      } else {
        drawActorSprite(ctx, {
          x: 605,
          y: 240,
          dir: -1,
          skin: '#c7926a',
          tunic: '#6e2828',
          armorClass: 'light',
          helmetStyle: 'none',
          weapon: eventId === 'barracks_brawl' ? 'bare' : 'gladius',
          bob: time * 3.2,
          armPose: eventId === 'barracks_brawl' ? Math.sin(time * 9 + 1.5) * 0.7 : 0,
          scale: 1.18,
        });
      }
    } else if (theme === 'road') {
      drawActorSprite(ctx, {
        x: 615,
        y: 238,
        dir: -1,
        skin: '#c49672',
        tunic: eventId === 'street_urchins' ? '#6b5e4e' : '#3a3345',
        armorClass: 'light',
        helmetStyle: 'none',
        weapon: eventId === 'escaped_veteran' ? 'spear' : 'staff',
        bob: time * 2.2,
        scale: eventId === 'street_urchins' ? 0.92 : 1.18,
      });
    }
  }

  function step(dt) {
    time += dt;
    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);

    for (const m of motes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.x > SCENE_W + 10) m.x = -10;
      if (m.y < 10) m.y = 240;
      if (m.y > 240) m.y = 10;
    }

    for (let i = rxParticles.length - 1; i >= 0; i--) {
      const p = rxParticles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += (p.g || 0) * dt;
      p.timer -= dt;
      if (p.timer <= 0) rxParticles.splice(i, 1);
    }
    for (let i = coins.length - 1; i >= 0; i--) {
      const c = coins[i];
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.vy += 260 * dt;
      c.spin += dt * 14;
      c.timer -= dt;
      if (c.timer <= 0) coins.splice(i, 1);
    }
  }

  function render() {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, SCENE_W, SCENE_H);
    ctx.save();
    if (shakeTimer > 0) {
      const m = shakePx * (shakeTimer / 0.25);
      ctx.translate((Math.random() * 2 - 1) * m, (Math.random() * 2 - 1) * m);
    }

    drawBackdrop(ctx);
    drawCast(ctx);

    // Ambient atmosphere dust/spores
    ctx.fillStyle = theme === 'marsh' ? 'rgba(155, 235, 165, 0.35)' : 'rgba(255, 220, 150, 0.28)';
    for (const m of motes) {
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Choice reaction effects
    for (const p of rxParticles) {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    coins.forEach((c) => drawFlyingCoin(ctx, c));

    ctx.restore();
  }

  const loop = (ts) => {
    if (destroyed || !document.body.contains(canvas)) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    step(dt);
    render();
    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);

  return {
    triggerReaction(kind = 'spark') {
      if (kind === 'gold') {
        for (let i = 0; i < 30; i++) {
          coins.push({
            x: 240 + Math.random() * 420,
            y: 40 + Math.random() * 60,
            vx: (Math.random() - 0.5) * 140,
            vy: -90 - Math.random() * 90,
            spin: Math.random() * 6,
            r: 5.5,
            timer: 1.4,
          });
        }
      } else if (kind === 'blood') {
        shakePx = 8;
        shakeTimer = 0.24;
        for (let i = 0; i < 24; i++) {
          const a = Math.random() * Math.PI * 2;
          const s = 60 + Math.random() * 140;
          rxParticles.push({
            x: 340 + Math.random() * 160,
            y: 185,
            vx: Math.cos(a) * s,
            vy: Math.sin(a) * s - 60,
            g: 320,
            color: i % 3 === 0 ? '#ff6a4d' : '#b81818',
            size: 2.8,
            timer: 0.75,
          });
        }
      } else if (kind === 'blessing') {
        for (let i = 0; i < 28; i++) {
          rxParticles.push({
            x: 110 + Math.random() * 240,
            y: 255,
            vx: (Math.random() - 0.5) * 30,
            vy: -70 - Math.random() * 60,
            g: -10,
            color: i % 2 === 0 ? '#7ce38f' : '#ffe58f',
            size: 3,
            timer: 1.15,
          });
        }
      } else {
        for (let i = 0; i < 20; i++) {
          const a = Math.random() * Math.PI * 2;
          const s = 55 + Math.random() * 110;
          rxParticles.push({
            x: 450,
            y: 180,
            vx: Math.cos(a) * s,
            vy: Math.sin(a) * s - 40,
            g: 220,
            color: '#ffd97d',
            size: 2.5,
            timer: 0.7,
          });
        }
      }
    },
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
    },
  };
}

export function createCampusScene(canvas, gladiators = []) {
  let destroyed = false;
  let rafId = null;
  let time = 0;
  let lastTs = performance.now();

  let drillState = 'idle'; // 'idle' | 'drilling' | 'done'
  let drillKind = 'str';   // 'str' | 'agi' | 'dis'
  let drillTimer = 0;
  let drillBeat = 0;
  let pendingCallback = null;
  let bannerText = '';
  let bannerColor = '#f2c96d';

  const effects = [];
  const dust = Array.from({ length: 18 }, (_, i) => ({
    x: (i * 53) % SCENE_W,
    y: 45 + (i * 29) % 210,
    vx: 14 + (i % 4) * 5,
    r: 1.5 + (i % 3),
  }));

  function spawnEffects(x, y, count, color, spreadVy = -60, gravity = 240) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 115;
      effects.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd * 0.5 + spreadVy,
        g: gravity,
        color,
        size: 2 + Math.random() * 2.2,
        timer: 0.45 + Math.random() * 0.4,
      });
    }
  }

  function step(dt) {
    time += dt;
    for (const d of dust) {
      d.x += d.vx * dt;
      if (d.x > SCENE_W + 10) d.x = -10;
    }

    for (let i = effects.length - 1; i >= 0; i--) {
      const p = effects[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.g * dt;
      p.timer -= dt;
      if (p.timer <= 0) effects.splice(i, 1);
    }

    if (drillState === 'drilling') {
      drillTimer += dt;
      if (drillKind === 'str') {
        const beat = Math.floor(drillTimer / 0.52);
        if (beat > drillBeat && beat <= 3) {
          drillBeat = beat;
          audio.playSwordHit(beat === 3);
          [420, 480, 540].forEach((px) => spawnEffects(px, 200, 7, '#cfa468', -75, 320));
        }
      } else if (drillKind === 'agi') {
        const beat = Math.floor(drillTimer / 0.42);
        if (beat > drillBeat && beat <= 3) {
          drillBeat = beat;
          audio.playNetCast();
          spawnEffects(220 + beat * 115, 246, 10, '#d8b47c', -50, 220);
        }
      } else if (drillKind === 'dis') {
        if (drillBeat < 1 && drillTimer >= 0.25) {
          drillBeat = 1;
          audio.playHorn();
        }
        if (Math.random() < dt * 16) {
          effects.push({
            x: 110 + Math.random() * 270,
            y: 252,
            vx: (Math.random() - 0.5) * 18,
            vy: -65 - Math.random() * 40,
            g: -12,
            color: Math.random() < 0.5 ? '#7ce38f' : '#ffe58f',
            size: 2.8,
            timer: 0.9,
          });
        }
      }

      if (drillTimer >= 1.75) {
        drillState = 'done';
        const isTr = getLang() === 'tr';
        if (drillKind === 'str') {
          bannerText = isTr ? '+2 GÜÇ · +1 SAVUNMA' : '+2 STR · +1 DEF';
          bannerColor = '#f2be5c';
        } else if (drillKind === 'agi') {
          bannerText = isTr ? '+2 ÇEVİKLİK · +2 TECRÜBE' : '+2 AGI · +2 EXP';
          bannerColor = '#79d2de';
        } else {
          bannerText = isTr ? '+2 DİSİPLİN · +10 SADAKAT' : '+2 DIS · +10 LOYALTY';
          bannerColor = '#7ce38f';
        }
        const cb = pendingCallback;
        pendingCallback = null;
        if (cb) cb();
      }
    }
  }

  function render() {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, SCENE_W, SCENE_H);

    // Dusk Roman military camp sky & hills
    const sky = ctx.createLinearGradient(0, 0, 0, 200);
    sky.addColorStop(0, '#131624');
    sky.addColorStop(0.6, '#2b2028');
    sky.addColorStop(1, '#5e3422');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, SCENE_W, 205);

    // Wooden palisade wall + twin legionary watchtowers
    ctx.fillStyle = '#382417';
    for (let x = 0; x < SCENE_W; x += 16) {
      ctx.fillRect(x, 126, 13, 82);
      ctx.beginPath();
      ctx.moveTo(x, 126);
      ctx.lineTo(x + 6.5, 114);
      ctx.lineTo(x + 13, 126);
      ctx.fill();
    }
    [105, 795].forEach((tx) => {
      ctx.fillStyle = '#4a301e';
      ctx.fillRect(tx - 26, 62, 52, 144);
      ctx.fillStyle = '#63211b';
      ctx.beginPath();
      ctx.moveTo(tx - 32, 62);
      ctx.lineTo(tx, 34);
      ctx.lineTo(tx + 32, 62);
      ctx.closePath();
      ctx.fill();
    });

    // Legionary tents & fluttering crimson SPQR standards
    ctx.fillStyle = '#6e2824';
    ctx.beginPath();
    ctx.moveTo(160, 206); ctx.lineTo(225, 142); ctx.lineTo(290, 206); ctx.closePath();
    ctx.fill();
    [340, 620].forEach((bx, idx) => {
      const sw = Math.sin(time * 2.4 + idx) * 2.5;
      ctx.fillStyle = '#911d1d';
      ctx.fillRect(bx - 12, 74, 24, 38);
      ctx.fillStyle = '#f2c96d';
      ctx.fillRect(bx - 2, 62, 4, 144);
      ctx.beginPath();
      ctx.moveTo(bx - 12, 112);
      ctx.lineTo(bx + sw, 124);
      ctx.lineTo(bx + 12, 112);
      ctx.closePath();
      ctx.fillStyle = '#911d1d';
      ctx.fill();
    });

    // Sandy Campus Martius drill ground
    const ground = ctx.createLinearGradient(0, 204, 0, SCENE_H);
    ground.addColorStop(0, '#966d3e');
    ground.addColorStop(1, '#4f361c');
    ctx.fillStyle = ground;
    ctx.fillRect(0, 204, SCENE_W, SCENE_H - 204);

    drawTorch(ctx, 140, 180, time, 1, 0.9);
    drawTorch(ctx, 760, 180, time, 4, 0.9);

    // Drill-specific props: palus posts OR sand hurdles
    if (drillState === 'drilling' && drillKind === 'agi') {
      [340, 480, 610].forEach((hx) => {
        ctx.fillStyle = '#5c3c20';
        ctx.fillRect(hx - 4, 212, 8, 42);
        ctx.fillStyle = '#d9b57e';
        ctx.fillRect(hx - 14, 218, 28, 5);
      });
    } else {
      [425, 485, 545].forEach((px, idx) => {
        const wobble = (drillState === 'drilling' && drillKind === 'str')
          ? Math.sin(drillTimer * 18 + idx) * 2.5
          : 0;
        ctx.fillStyle = '#54351c';
        ctx.fillRect(px - 6 + wobble, 178, 12, 72);
        ctx.strokeStyle = '#966a3d';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px - 6 + wobble, 178, 12, 72);
      });
    }

    // Living gladiators in formation on the left
    const squad = gladiators.slice(0, 4);
    squad.forEach((g, idx) => {
      let gx = 150 + idx * 62;
      let gy = 242 + (idx % 2) * 14;
      let armPose = 0;
      let isWalking = false;
      let walkPhase = 0;
      let isAttacking = false;
      let attackProgress = 0;
      let isGuarding = false;

      if (drillState === 'drilling') {
        if (drillKind === 'str') {
          gx += 95 + Math.sin(drillTimer * 12) * 12;
          armPose = 0.4 + Math.sin(drillTimer * 12) * 0.9;
          isAttacking = true;
          attackProgress = (drillTimer * 2.4) % 1;
        } else if (drillKind === 'agi') {
          const p = Math.min(1, drillTimer / 1.65);
          gx = 150 + idx * 50 + p * 380;
          gy -= Math.abs(Math.sin(p * Math.PI * 3 + idx * 0.6)) * 34;
          armPose = -0.35;
          isWalking = true;
          walkPhase = drillTimer * 14;
        } else if (drillKind === 'dis') {
          armPose = -1.25; // Synchronized salute / shield wall!
          isGuarding = true;
        }
      }

      drawActorSprite(ctx, {
        x: gx,
        y: gy,
        dir: 1,
        skin: g.visual?.skin || '#d5a87e',
        tunic: g.visual?.tunic || '#8c2222',
        armorClass: g.armor?.armorClass || 'medium',
        helmetStyle: g.armor?.helmetStyle || 'murmillo',
        weapon: g.weapon?.archetype || 'gladius',
        spriteArchetype: g.weapon?.archetype || 'gladius',
        walking: isWalking,
        walkPhase,
        attacking: isAttacking,
        attackProgress,
        guarding: isGuarding,
        bob: time * 3 + idx,
        armPose,
        label: g.name,
        labelColor: '#f5e8cc',
        scale: 1.15,
      });
    });

    // Imperial Centurion instructor on the right
    const centPose = (drillState === 'drilling' && drillKind === 'dis') ? -1.35 : Math.sin(time * 3) * 0.15;
    drawActorSprite(ctx, {
      x: 700,
      y: 244,
      dir: -1,
      skin: '#d9ae84',
      tunic: '#8a1818',
      armorClass: 'heavy',
      helmetStyle: 'murmillo',
      weapon: 'staff',
      bob: time * 2.2,
      armPose: centPose,
      label: getLang() === 'tr' ? 'Yüzbaşı' : 'Centurion',
      labelColor: '#f2c96d',
      scale: 1.24,
    });

    // Dust & drill particles
    ctx.fillStyle = 'rgba(255, 220, 150, 0.25)';
    for (const d of dust) {
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const p of effects) {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }

    if (bannerText) {
      ctx.save();
      ctx.fillStyle = 'rgba(14, 10, 8, 0.86)';
      ctx.strokeStyle = bannerColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(SCENE_W / 2 - 185, 20, 370, 36, 6);
      ctx.fill();
      ctx.stroke();
      ctx.font = 'bold 16px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = bannerColor;
      ctx.fillText(bannerText, SCENE_W / 2, 38);
      ctx.restore();
    }
  }

  const loop = (ts) => {
    if (destroyed || !document.body.contains(canvas)) return;
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    step(dt);
    render();
    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);

  return {
    triggerDrill(kind, onComplete) {
      drillState = 'drilling';
      drillKind = kind || 'str';
      drillTimer = 0;
      drillBeat = 0;
      pendingCallback = onComplete;
      bannerText = '';
    },
    destroy() {
      destroyed = true;
      if (rafId) cancelAnimationFrame(rafId);
    },
  };
}
