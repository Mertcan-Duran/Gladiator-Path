/**
 * Real-time 2.5D Arena Combat Simulation Engine (60Hz fixed step).
 * Supports 7 tactical orders, personality-driven autonomous AI, weapon specials,
 * Crowd Favor (Favor Populi), Pollice Verso, and Death Saves.
 */
import { TRAITS } from '../data/traits.js';
import { WEAPON_ARCHETYPES } from '../data/equipment.js';
import { computeDerivedStats, INJURIES_CATALOG, SCARS_CATALOG, TRAUMAS_CATALOG, addChronicle, adjustRelationship, addFatigue } from './gladiator.js';
import { evaluateObedience, getCommandLabel } from './obedience.js';
import { audio } from './audio.js';
import { t, getLang, getInjuryName, getScarName } from '../data/i18n.js';
import { getRuleLoc } from '../data/rules.js';

export const ARENA_W = 1000;
export const ARENA_H = 560;
export const ARENA_CX = 500;
export const ARENA_CY = 295;
export const ARENA_RX = 412;
export const ARENA_RY = 198;

export const FAST_ROLL_CONFIG = {
  daggers: {
    baseChance: 0.26,
    defendBonus: 0.10,
    maxChance: 0.44,
    cooldown: 2.2,
    staminaCost: 8,
    duration: 0.34,
    speed: 195,
    style: 'flank',
    trailColor: '#c7a6ff',
  },
  dual_sicae: {
    baseChance: 0.18,
    defendBonus: 0.09,
    maxChance: 0.35,
    cooldown: 2.8,
    staminaCost: 10,
    duration: 0.35,
    speed: 180,
    style: 'flank',
    trailColor: '#ffd285',
  },
  trident_net: {
    baseChance: 0.16,
    defendBonus: 0.10,
    maxChance: 0.33,
    cooldown: 3.0,
    staminaCost: 10,
    duration: 0.36,
    speed: 175,
    style: 'kite',
    trailColor: '#8ce6ff',
  },
};

export const CROWD_WEAPON_SPECS = {
  crowd_chair: {
    kind: 'crowd_chair',
    damage: 26,
    speed: 0.92,
    range: 48,
    critBonus: 14,
    staggerDur: 0.75,
    knockback: 22,
    uses: 2,
    staminaCost: 11,
    isWood: true,
  },
  crowd_club: {
    kind: 'crowd_club',
    damage: 16,
    speed: 1.08,
    range: 46,
    critBonus: 8,
    staggerChance: 0.42,
    staggerDur: 0.5,
    knockback: 12,
    uses: 5,
    staminaCost: 9,
    isWood: true,
  },
  crowd_sword: {
    kind: 'crowd_sword',
    damage: 20,
    speed: 1.24,
    range: 52,
    critBonus: 14,
    staggerChance: 0,
    knockback: 8,
    uses: 6,
    staminaCost: 9,
    isWood: false,
  },
};

export class CombatSimulation {
  constructor({ playerTeam, enemyTeam, school, ruleId = 'emperor_games', isBoss = false, isFinalBoss = false, contract = null }) {
    this.school = school;
    this.ruleId = ruleId || 'emperor_games';
    this.isBoss = isBoss;
    this.isFinalBoss = isFinalBoss;
    this.contract = contract;
    this.time = 0;
    this.speed = 1; // 0 = paused, 0.35 = slowmo, 1 = normal, 1.75 = fast
    this.shoutCooldown = 0;
    this.crowdFavor = this.ruleId === 'emperor_games' ? 65 : 50; // 0..100
    this.fireRingScale = 1.0;
    this.chains = [];
    this.arenaProps = [];
    this.chainMode = null;
    this.crowdDrops = [];
    this.crowdDropTimer = 4.5;
    this.crowdDropThresholds = [62, 76, 90];
    this.crowdDropTriggered = new Set();
    this.arenaTraps = [];
    this.roarTriggered = false;
    this.bossSurgeTriggered = false;
    this.finished = false;
    this.outcome = null; // 'victory' | 'defeat'
    this.polliceVersoTarget = null;
    this.polliceResolved = false;

    this.bloodDecals = [];
    this.footprints = [];
    this.particles = [];
    this.slashArcs = [];
    this.hitFlashes = [];
    this.impactRings = [];
    this.afterimages = [];
    this.shieldWaves = [];
    this.pendingStrikes = [];
    this.floatingNumbers = [];
    this.droppedGear = [];
    this.netProjectiles = [];
    this.hitstopTimer = 0;
    this.shakeTimer = 0;
    this.shakeDuration = 0.15;
    this.shakeIntensity = 0;
    this.logs = [];
    this.stats = {
      ordersGiven: 0,
      ordersObeyed: 0,
      ordersDefied: 0,
      playerKills: 0,
      bonusGold: 0,
      playerCrits: 0,
      playerPickups: 0,
      retreatIssued: false,
      maxFavor: this.crowdFavor,
    };

    const isDuel = this.ruleId === 'duel_gauntlet';
    this.units = [];
    const pUnits = [];
    playerTeam.forEach((g, idx) => {
      const y = ARENA_CY - 95 + (idx / Math.max(1, playerTeam.length - 1)) * 190;
      const x = isDuel ? (idx === 0 ? 340 : 118) : 185 + (idx % 2) * 35;
      const u = this._makeUnit(g, 'player', isDuel ? (idx === 0 ? ARENA_CY : y) : (playerTeam.length === 1 ? ARENA_CY : y), x);
      if (isDuel && idx > 0) u.state = 'waiting';
      this.units.push(u);
      pUnits.push(u);
    });

    const eUnits = [];
    enemyTeam.forEach((g, idx) => {
      const y = ARENA_CY - 95 + (idx / Math.max(1, enemyTeam.length - 1)) * 190;
      const x = isDuel ? (idx === 0 ? 660 : 882) : 815 - (idx % 2) * 35;
      const u = this._makeUnit(g, 'enemy', isDuel ? (idx === 0 ? ARENA_CY : y) : (enemyTeam.length === 1 ? ARENA_CY : y), x);
      if (isDuel && idx > 0) u.state = 'waiting';
      this.units.push(u);
      eUnits.push(u);
    });

    if (this.ruleId === 'chained_pairs') {
      this._setupIronChains(pUnits, eUnits);
    }
    if (this.ruleId === 'trap_pit') {
      this._setupArenaTraps(5);
    } else if (this.isBoss && this.ruleId !== 'chained_pairs') {
      this._setupArenaTraps(2);
    }

    const rLoc = getRuleLoc(this.ruleId, getLang());
    this.addLog(`${rLoc.icon} ${rLoc.name}: ${rLoc.shortDesc}`, 'crowd');
    if (this.chainMode) {
      this.addLog(`⛓️ ${t(`chainMode_${this.chainMode}`)}`, 'crowd');
    }
    this.addLog(t('gatesRiseLog', { school: school.name }), 'crowd');
    audio.playHorn();
  }

  _makeUnit(g, team, y, x) {
    if (g.weapon && WEAPON_ARCHETYPES[g.weapon.archetype]) {
      g.weapon.range = WEAPON_ARCHETYPES[g.weapon.archetype].range;
    }
    const d = computeDerivedStats(g);
    const aggroTrait = g.traits.reduce((acc, tid) => acc * (TRAITS[tid]?.aiWeights.aggro || 1), 1);
    const blockTrait = g.traits.reduce((acc, tid) => acc * (TRAITS[tid]?.aiWeights.blockBias || 1), 1);
    return {
      id: g.id,
      team,
      source: g,
      derived: d,
      x,
      y,
      vx: 0,
      vy: 0,
      facing: team === 'player' ? 0 : Math.PI,
      hp: team === 'player' ? g.hp : d.maxHp,
      maxHp: d.maxHp,
      stamina: d.maxStamina,
      maxStamina: d.maxStamina,
      morale: Math.min(100, g.morale + (g.armor?.passiveId === 'aegis' ? 15 : 0)),
      state: 'alive', // 'alive' | 'downed' | 'dead'
      animState: 'idle',
      animTimer: 0,
      animMaxTimer: 0.25,
      hitRecoilX: 0,
      hitRecoilY: 0,
      hurtTilt: 0,
      bloodDripAccum: 0,
      walkPhase: Math.random() * 6,
      attackCooldown: 0.4 + Math.random() * 0.4,
      netCooldown: g.weapon.special === 'net_cast' ? 1.5 : 999,
      dashCooldown: g.weapon.archetype === 'daggers' ? 1.4 : 999,
      braceCooldown: g.weapon.archetype === 'spear' ? 0.8 : 999,
      rootedTimer: 0,
      bleedTimer: 0,
      bleedDps: 0,
      bleedStacks: 0,
      strikeHand: 0,
      lastStrikeType: 'gladius_cut',
      shieldSlamTimer: 0,
      netCastTimer: 0,
      flashTimer: 0,
      shieldRaiseTimer: 0,
      isGuarding: false,
      staggerTimer: 0,
      order: null, // { command, targetId, anchorX, anchorY, timer, defying }
      recentOrderTimestamps: [],
      speechBubble: null, // { text, color, timer }
      aiAggro: aggroTrait,
      aiBlock: blockTrait,
      targetId: null,
      retreatTime: 0,
      lastStandTriggered: false,
      stepDistAccum: 0,
      stepSide: 0,
      rollTimer: 0,
      rollMaxTimer: 0.34,
      rollCooldown: 0,
      rollDirX: 0,
      rollDirY: 0,
      rollSpeed: 0,
      rollSpinDir: 1,
      rollTrailColor: '#e6cfa3',
      rollDustAccum: 0,
      rollAfterimageAccum: 0,
      furyTimer: 0,
      aegisTimer: 0,
      pounceCooldown: g.beastType === 'arena_lion' ? 2.2 : 999,
      trapImmuneTimer: 0,
      burnFloatCooldown: 0,
      disarmedWeapon: false,
      shieldLost: false,
      tempWeapon: null,
      disarmImmuneTimer: 0,
      desiredDropId: null,
      dropBarkCooldown: 0,
      damageDealt: 0,
      killsThisMatch: 0,
    };
  }

  addLog(text, kind = 'info') {
    this.logs.unshift({ time: this.time.toFixed(1), text, kind });
    if (this.logs.length > 60) this.logs.length = 60;
  }

  getLiving(team) {
    return this.units.filter((u) => u.team === team && u.state === 'alive');
  }

  issueCommand(unitIds, command, targetId = null) {
    if (this.finished) return { ok: false, reason: 'Battle ended' };
    if (this.shoutCooldown > 0) return { ok: false, reason: 'Voice recovering' };

    const targets = this.units.filter((u) => unitIds.includes(u.id) && u.team === 'player' && u.state === 'alive');
    if (!targets.length) return { ok: false, reason: 'No living gladiator selected' };

    this.shoutCooldown = this.ruleId === 'heavy_mist' ? 2.0 : 1.25;
    const results = [];

    for (const u of targets) {
      u.recentOrderTimestamps = u.recentOrderTimestamps.filter((t) => this.time - t < 8);
      const nearbyEnemies = this.getLiving('enemy').filter((e) => Math.hypot(e.x - u.x, e.y - u.y) < 120).length;
      const protectTarget = command === 'protect' ? this.units.find((a) => a.id === targetId && a.team === 'player') : null;

      const evalRes = evaluateObedience(u, command, {
        nearbyEnemies,
        protectTarget,
        recentOrders: u.recentOrderTimestamps.length,
      }, true);

      u.recentOrderTimestamps.push(this.time);
      this.stats.ordersGiven += 1;

      if (evalRes.obeyed) {
        this.stats.ordersObeyed += 1;
        if (evalRes.appliedCommand === 'retreat') this.stats.retreatIssued = true;
        u.order = {
          command: evalRes.appliedCommand,
          targetId,
          anchorX: u.x,
          anchorY: u.y,
          timer: 8.5,
          defying: false,
        };
        u.speechBubble = { text: evalRes.bark, color: '#f2c96d', timer: 2.4 };
        this.addLog(t('obeyedLog', { name: u.source.name, cmd: getCommandLabel(command), chance: evalRes.chance, bark: evalRes.bark }), 'obey');
        audio.playShout(true);
      } else {
        this.stats.ordersDefied += 1;
        u.order = {
          command: evalRes.appliedCommand,
          targetId: null,
          anchorX: u.x,
          anchorY: u.y,
          timer: 6.5,
          defying: true,
        };
        u.speechBubble = { text: evalRes.bark, color: '#ff6e66', timer: 2.9 };
        this.addLog(
          t('defiedLog', { name: u.source.name, cmd: getCommandLabel(command), chance: evalRes.chance, reasons: evalRes.reasons.slice(0, 3).join(', '), bark: evalRes.bark }),
          'defy'
        );
        this.crowdFavor = Math.min(100, this.crowdFavor + 3); // Crowd loves drama
        audio.playShout(false);
      }
      results.push(evalRes);
    }

    return { ok: true, results };
  }

  forecastCommand(unit, command, targetId = null) {
    if (!unit) return { chance: 0, reasons: [] };
    const nearbyEnemies = this.getLiving('enemy').filter((e) => Math.hypot(e.x - unit.x, e.y - unit.y) < 120).length;
    const protectTarget = command === 'protect' ? this.units.find((a) => a.id === targetId && a.team === 'player') : null;
    const recentOrders = unit.recentOrderTimestamps.filter((t) => this.time - t < 8).length;
    return evaluateObedience(unit, command, { nearbyEnemies, protectTarget, recentOrders }, false);
  }

  _triggerImpactFeel(shakePx, shakeDur, hitstopSec = 0) {
    if (shakePx >= this.shakeIntensity || this.shakeTimer <= 0) {
      this.shakeIntensity = shakePx;
      this.shakeTimer = shakeDur;
      this.shakeDuration = shakeDur;
    }
    if (hitstopSec > 0) {
      this.hitstopTimer = Math.max(this.hitstopTimer, hitstopSec);
    }
  }

  step(rawDt) {
    if (this.finished || this.speed === 0) return;
    const clampedRaw = Math.min(0.05, rawDt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - clampedRaw);

    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - clampedRaw);
      const decay = clampedRaw * 0.35;
      for (let i = this.hitFlashes.length - 1; i >= 0; i--) {
        this.hitFlashes[i].timer -= decay;
        if (this.hitFlashes[i].timer <= 0) this.hitFlashes.splice(i, 1);
      }
      for (let i = this.impactRings.length - 1; i >= 0; i--) {
        this.impactRings[i].timer -= decay;
        if (this.impactRings[i].timer <= 0) this.impactRings.splice(i, 1);
      }
      return;
    }

    const dt = clampedRaw * this.speed;
    this.time += dt;
    if (this.shoutCooldown > 0) this.shoutCooldown = Math.max(0, this.shoutCooldown - dt);
    this.stats.maxFavor = Math.max(this.stats.maxFavor, this.crowdFavor);

    this._updateEffects(dt);
    this._updateNetProjectiles(dt);
    this._updateCrowdDrops(dt);
    this._updateArenaTraps(dt);

    // One-by-One Duel Gauntlet: promote waiting reserves onto the sand when active duelist falls
    if (this.ruleId === 'duel_gauntlet') {
      if (this.getLiving('player').length === 0) {
        const nextP = this.units.find((u) => u.team === 'player' && u.state === 'waiting');
        if (nextP) {
          nextP.state = 'alive';
          nextP.x = 275;
          nextP.y = ARENA_CY;
          nextP.stamina = nextP.maxStamina;
          this.addLog(t('duelEntersLog', { name: nextP.source.name }), 'crowd');
          audio.playHorn();
        }
      }
      if (this.getLiving('enemy').length === 0) {
        const nextE = this.units.find((u) => u.team === 'enemy' && u.state === 'waiting');
        if (nextE) {
          nextE.state = 'alive';
          nextE.x = 725;
          nextE.y = ARENA_CY;
          nextE.stamina = nextE.maxStamina;
          this.addLog(t('duelEntersLog', { name: nextE.source.name }), 'crowd');
          audio.playHorn();
        }
      }
    }

    const alivePlayers = this.getLiving('player');
    const aliveEnemies = this.getLiving('enemy');
    const waitingPlayers = this.units.filter((u) => u.team === 'player' && u.state === 'waiting');
    const waitingEnemies = this.units.filter((u) => u.team === 'enemy' && u.state === 'waiting');

    if ((alivePlayers.length === 0 && waitingPlayers.length === 0) || (aliveEnemies.length === 0 && waitingEnemies.length === 0)) {
      this._concludeBattle((alivePlayers.length > 0 || waitingPlayers.length > 0) ? 'victory' : 'defeat');
      return;
    }

    // Ring of Fire tightening & burn damage
    if (this.ruleId === 'no_mercy_ring') {
      this.fireRingScale = Math.max(0.42, 1.0 - (this.time / 46) * 0.58);
      for (const u of [...alivePlayers, ...aliveEnemies]) {
        const ovalDist = Math.hypot((u.x - ARENA_CX) / (ARENA_RX - 18), (u.y - ARENA_CY) / (ARENA_RY - 16));
        if (ovalDist > this.fireRingScale) {
          const burn = 4.5 * dt;
          u.hp -= burn;
          if (Math.random() < dt * 6) {
            this.particles.push({ x: u.x, y: u.y - 6, vx: (Math.random() - 0.5) * 30, vy: -45, color: '#ff7b29', size: 3, timer: 0.35 });
          }
          // Nudge inward away from flames
          const ang = Math.atan2(ARENA_CY - u.y, ARENA_CX - u.x);
          u.x += Math.cos(ang) * 28 * dt;
          u.y += Math.sin(ang) * 28 * dt;
          if (u.hp <= 0) {
            this._downUnit(u, null, 'Ring of Fire');
          }
        }
      }
      if (this.getLiving('player').length === 0 || this.getLiving('enemy').length === 0) {
        return;
      }
    }

    // Final Boss Emperor's Decree mid-battle surge
    if (this.isFinalBoss && !this.bossSurgeTriggered) {
      const boss = aliveEnemies.find((e) => e.source.isFinalBoss);
      if (boss && boss.hp <= boss.maxHp * 0.5) {
        this.bossSurgeTriggered = true;
        boss.speechBubble = { text: t('emperorWatches'), color: '#f2c96d', timer: 3.5 };
        aliveEnemies.forEach((e) => {
          e.morale = 100;
          e.stamina = e.maxStamina;
          e.hp = Math.min(e.maxHp, e.hp + 18);
        });
        this.addLog(t('emperorDecreeLog'), 'crowd');
        audio.playHorn();
        audio.playCrowdReaction(0.9);
      }
    }

    // Roar of Rome crowd surge
    if (this.crowdFavor >= 82 && !this.roarTriggered) {
      this.roarTriggered = true;
      this.stats.bonusGold += 35;
      alivePlayers.forEach((u) => {
        u.morale = Math.min(100, u.morale + 15);
        u.stamina = Math.min(u.maxStamina, u.stamina + 25);
      });
      this.addLog(t('roarOfRomeLog'), 'crowd');
      audio.playCrowdReaction(1.0);
    }

    // Step each living unit
    for (const u of this.units) {
      if (u.state !== 'alive') continue;
      this._stepUnit(u, dt);
    }

    // Delayed offhand follow-up strikes (Dimachaerus Double-Flurry)
    for (let i = this.pendingStrikes.length - 1; i >= 0; i--) {
      const ps = this.pendingStrikes[i];
      ps.timer -= dt;
      if (ps.timer <= 0) {
        this.pendingStrikes.splice(i, 1);
        const attacker = this.units.find((u) => u.id === ps.attackerId && u.state === 'alive');
        const defender = this.units.find((u) => u.id === ps.defenderId && u.state === 'alive');
        if (attacker && defender && attacker.staggerTimer <= 0 && attacker.rootedTimer <= 0) {
          const dist = Math.hypot(defender.x - attacker.x, defender.y - attacker.y);
          if (dist <= attacker.source.weapon.range + 22) {
            this._executeSingleStrike(attacker, defender, ps.cmd, { isOffhand: true, hand: 1, dmgMult: 0.55 });
          }
        }
      }
    }

    // Keep units separated and inside oval arena
    this._resolveCollisions();
  }

  _setupIronChains(pUnits, eUnits) {
    const modes = ['stones', 'pillars', 'mixed', 'pairs'];
    this.chainMode = modes[Math.floor(Math.random() * modes.length)];
    let seq = 1;
    const mkChain = (kind, aId, bId, propId, maxLen, hp, team) => ({
      id: `chn_${seq++}`,
      kind,
      aId,
      bId,
      propId,
      maxLen,
      hp,
      maxHp: hp,
      intact: true,
      flashTimer: 0,
      team,
    });
    const mkStone = (u, teamSign) => {
      const clamped = this._clampInsideArena(u.x - teamSign * 26, u.y + 10);
      const stone = {
        id: `prop_stone_${seq++}`,
        kind: 'stone',
        x: clamped.x,
        y: clamped.y,
        r: 8,
        dragAccum: 0,
      };
      this.arenaProps.push(stone);
      return stone;
    };

    if (this.chainMode === 'pairs') {
      for (let i = 0; i + 1 < pUnits.length; i += 2) {
        this.chains.push(mkChain('pair', pUnits[i].id, pUnits[i + 1].id, null, 125, 40, 'player'));
      }
      if (pUnits.length % 2 === 1) {
        const lastP = pUnits[pUnits.length - 1];
        const st = mkStone(lastP, 1);
        this.chains.push(mkChain('stone', lastP.id, null, st.id, 46, 45, 'player'));
      }
      for (let i = 0; i + 1 < eUnits.length; i += 2) {
        this.chains.push(mkChain('pair', eUnits[i].id, eUnits[i + 1].id, null, 125, 40, 'enemy'));
      }
      if (eUnits.length % 2 === 1) {
        const lastE = eUnits[eUnits.length - 1];
        const st = mkStone(lastE, -1);
        this.chains.push(mkChain('stone', lastE.id, null, st.id, 46, 45, 'enemy'));
      }
    } else if (this.chainMode === 'stones') {
      pUnits.forEach((u) => {
        const st = mkStone(u, 1);
        this.chains.push(mkChain('stone', u.id, null, st.id, 46, 46, 'player'));
      });
      eUnits.forEach((u) => {
        const st = mkStone(u, -1);
        this.chains.push(mkChain('stone', u.id, null, st.id, 46, 46, 'enemy'));
      });
    } else if (this.chainMode === 'pillars') {
      const p0 = { id: 'prop_pillar_0', kind: 'pillar', x: ARENA_CX - 105, y: ARENA_CY, r: 22 };
      const p1 = { id: 'prop_pillar_1', kind: 'pillar', x: ARENA_CX + 105, y: ARENA_CY, r: 22 };
      this.arenaProps.push(p0, p1);
      const maxLen = 205;
      pUnits.forEach((u) => {
        u.x = Math.max(u.x, p0.x - 165);
        const dx = u.x - p0.x;
        const dy = u.y - (p0.y - 16);
        const dist = Math.hypot(dx, dy) || 1;
        if (dist > maxLen * 0.85) {
          u.x = p0.x + (dx / dist) * maxLen * 0.85;
          u.y = (p0.y - 16) + (dy / dist) * maxLen * 0.85;
        }
        this.chains.push(mkChain('pillar', u.id, null, p0.id, maxLen, 54, 'player'));
      });
      eUnits.forEach((u) => {
        u.x = Math.min(u.x, p1.x + 165);
        const dx = u.x - p1.x;
        const dy = u.y - (p1.y - 16);
        const dist = Math.hypot(dx, dy) || 1;
        if (dist > maxLen * 0.85) {
          u.x = p1.x + (dx / dist) * maxLen * 0.85;
          u.y = (p1.y - 16) + (dy / dist) * maxLen * 0.85;
        }
        this.chains.push(mkChain('pillar', u.id, null, p1.id, maxLen, 54, 'enemy'));
      });
    } else {
      // mixed: 1 grand central marble pillar for point fighters + stone boulders for flankers
      const centerPillar = { id: 'prop_pillar_center', kind: 'pillar', x: ARENA_CX, y: ARENA_CY, r: 24 };
      this.arenaProps.push(centerPillar);
      const pillarMax = 225;
      pUnits.forEach((u, idx) => {
        if (idx === 0) {
          u.x = Math.max(u.x, centerPillar.x - 185);
          this.chains.push(mkChain('pillar', u.id, null, centerPillar.id, pillarMax, 56, 'player'));
        } else {
          const st = mkStone(u, 1);
          this.chains.push(mkChain('stone', u.id, null, st.id, 46, 46, 'player'));
        }
      });
      eUnits.forEach((u, idx) => {
        if (idx === 0) {
          u.x = Math.min(u.x, centerPillar.x + 185);
          this.chains.push(mkChain('pillar', u.id, null, centerPillar.id, pillarMax, 56, 'enemy'));
        } else {
          const st = mkStone(u, -1);
          this.chains.push(mkChain('stone', u.id, null, st.id, 46, 46, 'enemy'));
        }
      });
    }
  }

  getChainEndpoints(c) {
    if (!c || !c.intact) return null;
    const unitA = this.units.find((u) => u.id === c.aId && u.state === 'alive');
    if (!unitA) return null;
    if (c.kind === 'pair') {
      const unitB = this.units.find((u) => u.id === c.bId && u.state === 'alive');
      if (!unitB) return null;
      return { ax: unitA.x, ay: unitA.y - 4, bx: unitB.x, by: unitB.y - 4, unitA, unitB, prop: null };
    }
    const prop = this.arenaProps.find((p) => p.id === c.propId);
    if (!prop) return null;
    const ay = c.kind === 'stone' ? unitA.y + 8 : unitA.y - 4;
    const by = prop.kind === 'pillar' ? prop.y - 16 : prop.y - 4;
    return { ax: unitA.x, ay, bx: prop.x, by, unitA, unitB: null, prop };
  }

  getUnitIntactChains(unitId) {
    return this.chains.filter((c) => c.intact && (c.aId === unitId || c.bId === unitId));
  }

  orderBreakChain(unitIds, chainId = null) {
    if (this.finished) return { ok: false, reason: 'Battle ended' };
    const actors = this.units.filter((u) => unitIds.includes(u.id) && u.team === 'player' && u.state === 'alive');
    if (!actors.length) return { ok: false, reason: 'No living gladiator selected' };

    let assigned = 0;
    for (const u of actors) {
      let c = chainId ? this.chains.find((ch) => ch.id === chainId && ch.intact) : null;
      if (!c) {
        c = this.chains.find((ch) => ch.intact && (ch.aId === u.id || ch.bId === u.id))
          || this.chains.find((ch) => ch.intact && ch.team === 'player')
          || this.chains.find((ch) => ch.intact)
          || null;
      }
      if (!c) continue;
      assigned += 1;
      u.order = {
        command: 'break_chain',
        targetChainId: c.id,
        timer: 6.5,
        defying: false,
      };
      u.speechBubble = { text: getCommandLabel('break_chain'), color: '#f2c96d', timer: 1.8 };
    }
    if (assigned > 0) {
      audio.playShout(true);
      this.addLog(`⛓️ ${actors[0].source.name}: ${getCommandLabel('break_chain')}`, 'obey');
      return { ok: true };
    }
    return { ok: false, reason: 'No intact chain' };
  }

  _setupArenaTraps(count = 5) {
    const spots5 = [
      { kind: 'spike', x: ARENA_CX - 150, y: ARENA_CY - 68 },
      { kind: 'fire_vent', x: ARENA_CX + 150, y: ARENA_CY - 68 },
      { kind: 'spike', x: ARENA_CX, y: ARENA_CY },
      { kind: 'fire_vent', x: ARENA_CX - 150, y: ARENA_CY + 68 },
      { kind: 'spike', x: ARENA_CX + 150, y: ARENA_CY + 68 },
    ];
    const spots2 = [
      { kind: 'spike', x: ARENA_CX - 115, y: ARENA_CY - 55 },
      { kind: 'fire_vent', x: ARENA_CX + 115, y: ARENA_CY + 55 },
    ];
    const chosen = count >= 5 ? spots5 : spots2;
    chosen.forEach((sp, idx) => {
      this.arenaTraps.push({
        id: `trap_${idx + 1}`,
        kind: sp.kind,
        x: sp.x,
        y: sp.y,
        r: 24,
        phase: 'idle',
        timer: 1.4 + idx * 0.75,
        maxTimer: 3.6,
        hitIds: new Set(),
      });
    });
  }

  _unitHasShield(u) {
    if (!u || u.source.isBeast || u.shieldLost) return false;
    const arch = u.source.weapon?.archetype;
    return arch === 'gladius' || arch === 'spear' || Boolean(u.source.isBoss);
  }

  _getActiveWeaponProfile(u) {
    const w = u.source.weapon;
    if (u.tempWeapon) {
      return {
        archetype: u.tempWeapon.kind,
        damage: u.tempWeapon.damage,
        speed: u.tempWeapon.speed,
        range: u.tempWeapon.range,
        staminaCost: u.tempWeapon.staminaCost,
        critBonus: u.tempWeapon.critBonus,
        special: null,
        isTemp: true,
        isUnarmed: false,
        isMain: false,
        temp: u.tempWeapon,
      };
    }
    if (u.disarmedWeapon) {
      return {
        archetype: 'unarmed',
        damage: Math.max(4, Math.round(u.derived.damage * 0.44)),
        speed: 1.32,
        range: 30,
        staminaCost: 6,
        critBonus: 4,
        special: null,
        isTemp: false,
        isUnarmed: true,
        isMain: false,
      };
    }
    return {
      archetype: w.archetype,
      damage: u.derived.damage,
      speed: u.derived.attackSpeed,
      range: w.range,
      staminaCost: w.staminaCost,
      critBonus: u.derived.critChance,
      special: w.special,
      isTemp: false,
      isUnarmed: false,
      isMain: true,
    };
  }

  _spawnWoodSplinters(x, y, count = 8) {
    const tones = ['#c89254', '#9e6830', '#dfc085'];
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 95;
      const timer = 0.4 + Math.random() * 0.25;
      this.particles.push({
        x,
        y: y - 10,
        px: x,
        py: y - 10,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.6 - (35 + Math.random() * 45),
        color: tones[i % tones.length],
        size: 3 + Math.random() * 2,
        timer,
        maxTimer: timer,
      });
    }
  }

  _knockWeaponLoose(victim, dirAngle = 0) {
    if (!victim || victim.source.isBeast || victim.state !== 'alive' || victim.disarmImmuneTimer > 0) return;
    if (victim.tempWeapon) {
      const wasChair = victim.tempWeapon.kind === 'crowd_chair';
      victim.tempWeapon = null;
      this._spawnWoodSplinters(victim.x, victim.y, wasChair ? 9 : 5);
      this.floatingNumbers.push({ x: victim.x, y: victim.y - 46, text: t('floatWeaponBroke'), color: '#ffbb66', vy: -30, timer: 0.9, maxTimer: 0.9 });
      return;
    }
    if (victim.disarmedWeapon) return;
    victim.disarmedWeapon = true;
    victim.disarmImmuneTimer = 4.5;
    const scatterAng = dirAngle + (Math.random() - 0.5) * 1.4;
    const dist = 45 + Math.random() * 30;
    const dest = this._clampInsideArena(victim.x + Math.cos(scatterAng) * dist, victim.y + Math.sin(scatterAng) * dist);
    this.crowdDrops.push({
      id: `loose_w_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      kind: 'dropped_weapon',
      archetype: victim.source.weapon.archetype,
      ownerId: victim.id,
      isLooseGear: true,
      x: dest.x,
      y: dest.y,
      startX: victim.x,
      startY: victim.y - 12,
      arcHeight: 36,
      flight: 0,
      life: 35,
      bobPhase: Math.random() * 6,
      collected: false,
    });
    audio.playDisarm('weapon');
    this.crowdFavor = Math.min(100, this.crowdFavor + 4);
    this.floatingNumbers.push({ x: victim.x, y: victim.y - 48, text: t('floatDisarmed'), color: '#ffae52', isCrit: true, vy: -32, timer: 1.0, maxTimer: 1.0 });
    this.addLog(t('disarmWeaponLog', { name: victim.source.name }), victim.team === 'player' ? 'defy' : 'obey');
  }

  _knockShieldLoose(victim, dirAngle = 0) {
    if (!victim || !this._unitHasShield(victim) || victim.state !== 'alive' || victim.disarmImmuneTimer > 0) return;
    victim.shieldLost = true;
    victim.disarmImmuneTimer = 4.0;
    const scatterAng = dirAngle + (Math.random() < 0.5 ? 1 : -1) * (0.6 + Math.random() * 0.7);
    const dist = 42 + Math.random() * 26;
    const dest = this._clampInsideArena(victim.x + Math.cos(scatterAng) * dist, victim.y + Math.sin(scatterAng) * dist);
    this.crowdDrops.push({
      id: `loose_s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      kind: 'dropped_shield',
      shieldStyle: victim.source.weapon.archetype === 'spear' ? 'round' : 'tower',
      ownerId: victim.id,
      isLooseGear: true,
      x: dest.x,
      y: dest.y,
      startX: victim.x,
      startY: victim.y - 10,
      arcHeight: 34,
      flight: 0,
      life: 35,
      bobPhase: Math.random() * 6,
      collected: false,
    });
    audio.playDisarm('shield');
    this.crowdFavor = Math.min(100, this.crowdFavor + 3);
    this.floatingNumbers.push({ x: victim.x, y: victim.y - 44, text: t('floatShieldLost'), color: '#85d6ff', isCrit: true, vy: -30, timer: 1.0, maxTimer: 1.0 });
    this.addLog(t('disarmShieldLog', { name: victim.source.name }), victim.team === 'player' ? 'defy' : 'obey');
  }

  _spawnCrowdDrop(forcedKind = null) {
    const livingAll = this.units.filter((u) => u.state === 'alive');
    const someoneDisarmed = livingAll.some((u) => !u.source.isBeast && u.disarmedWeapon);
    const aliveP = this.getLiving('player');
    const hurtAlly = aliveP.some((u) => u.hp < u.maxHp * 0.65);
    const pool = someoneDisarmed
      ? ['crowd_chair', 'crowd_club', 'crowd_sword', 'crowd_chair', 'crowd_club', 'crowd_sword', 'wine']
      : hurtAlly
        ? ['crowd_chair', 'crowd_club', 'crowd_sword', 'wine', 'wine', 'fury_oil', 'aegis_charm']
        : ['crowd_chair', 'crowd_club', 'crowd_sword', 'crowd_chair', 'crowd_club', 'crowd_sword', 'fury_oil', 'aegis_charm', 'wine'];
    const kind = forcedKind || pool[Math.floor(Math.random() * pool.length)];

    let tx = ARENA_CX + (Math.random() * 440 - 220);
    let ty = ARENA_CY + (Math.random() * 190 - 95);
    for (let attempt = 0; attempt < 6; attempt++) {
      const cx = ARENA_CX + (Math.random() * 440 - 220);
      const cy = ARENA_CY + (Math.random() * 190 - 95);
      const nearProp = this.arenaProps.some((p) => p.kind === 'pillar' && Math.hypot(p.x - cx, p.y - cy) < 48);
      const nearTrap = this.arenaTraps.some((tr) => Math.hypot(tr.x - cx, tr.y - cy) < 44);
      if (!nearProp && !nearTrap) {
        tx = cx;
        ty = cy;
        break;
      }
    }
    const clamped = this._clampInsideArena(tx, ty);
    const fromTop = Math.random() < 0.7;
    const startX = Math.max(80, Math.min(ARENA_W - 80, clamped.x + (Math.random() * 140 - 70)));
    const startY = fromTop ? 58 : (ARENA_CY + ARENA_RY + 22);

    this.crowdDrops.push({
      id: `drop_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      kind,
      x: clamped.x,
      y: clamped.y,
      startX,
      startY,
      arcHeight: 76,
      flight: 0,
      life: 24,
      bobPhase: Math.random() * 6,
      collected: false,
    });
    this.addLog(t('crowdTossLog', { item: t(`crowdDrop_${kind}`) }), 'crowd');
  }

  _updateCrowdDrops(dt) {
    const activeCrowdCount = this.crowdDrops.filter((d) => !d.isLooseGear).length;
    for (const thr of this.crowdDropThresholds) {
      if (this.crowdFavor >= thr && !this.crowdDropTriggered.has(thr)) {
        this.crowdDropTriggered.add(thr);
        if (activeCrowdCount < 4) this._spawnCrowdDrop();
      }
    }
    this.crowdDropTimer -= dt;
    if (this.crowdDropTimer <= 0) {
      this.crowdDropTimer = 8.0 + Math.random() * 2.5;
      if (activeCrowdCount < 4) this._spawnCrowdDrop();
    }

    const living = this.units.filter((u) => u.state === 'alive');
    for (let i = this.crowdDrops.length - 1; i >= 0; i--) {
      const d = this.crowdDrops[i];
      if (d.flight < 1) {
        const flightRate = d.isLooseGear ? 2.4 : 1.55;
        d.flight = Math.min(1, d.flight + dt * flightRate);
        if (d.flight >= 1) {
          audio.playPickup('land');
          this.impactRings.push({ x: d.x, y: d.y + 4, r: 4, maxR: 22, color: '#e6c373', timer: 0.28, maxTimer: 0.28 });
        }
        continue;
      }

      d.life -= dt;
      d.bobPhase += dt * 4;
      if (d.life <= 0) {
        for (const u of this.units) {
          if (u.desiredDropId === d.id) u.desiredDropId = null;
        }
        this.crowdDrops.splice(i, 1);
        continue;
      }

      const picker = living.find((u) => {
        if (Math.hypot(u.x - d.x, u.y - d.y) > 28) return false;
        if (d.kind === 'dropped_weapon') {
          return !u.source.isBeast && u.disarmedWeapon;
        }
        if (d.kind === 'dropped_shield') {
          return !u.source.isBeast && u.shieldLost;
        }
        if (d.kind === 'crowd_chair' || d.kind === 'crowd_club' || d.kind === 'crowd_sword') {
          return !u.source.isBeast && (!u.tempWeapon || u.disarmedWeapon);
        }
        return true;
      });

      if (picker) {
        d.collected = true;
        let effectSummary = '';
        let floatText = '';
        let floatCol = '#7ee29a';

        if (d.kind === 'dropped_weapon') {
          if (d.ownerId === picker.id) {
            picker.disarmedWeapon = false;
            picker.tempWeapon = null;
            picker.disarmImmuneTimer = 2.0;
          } else {
            picker.disarmedWeapon = false;
            picker.disarmImmuneTimer = 2.0;
            picker.tempWeapon = {
              ...CROWD_WEAPON_SPECS.crowd_sword,
              uses: 8,
              usesLeft: 8,
              maxUses: 8,
            };
          }
          effectSummary = t('floatReArmed');
          floatText = t('floatReArmed');
          floatCol = '#f2c96d';
        } else if (d.kind === 'dropped_shield') {
          picker.shieldLost = false;
          picker.disarmImmuneTimer = 2.0;
          effectSummary = t('floatShieldBack');
          floatText = t('floatShieldBack');
          floatCol = '#85d6ff';
        } else if (d.kind === 'crowd_chair' || d.kind === 'crowd_club' || d.kind === 'crowd_sword') {
          const spec = CROWD_WEAPON_SPECS[d.kind];
          picker.tempWeapon = { ...spec, usesLeft: spec.uses, maxUses: spec.uses };
          picker.attackCooldown = Math.min(picker.attackCooldown, 0.14);
          effectSummary = `${spec.damage} DMG (${spec.uses}×)`;
          floatText = t(`crowdDrop_${d.kind}`).toUpperCase();
          floatCol = d.kind === 'crowd_sword' ? '#e8eef5' : '#ffbb66';
        } else if (d.kind === 'wine') {
          picker.hp = Math.min(picker.maxHp, picker.hp + 38);
          picker.stamina = Math.min(picker.maxStamina, picker.stamina + 35);
          effectSummary = '+38 HP & +35 ST';
          floatText = '+38 HP';
          floatCol = '#6ee684';
        } else if (d.kind === 'fury_oil') {
          picker.furyTimer = 10;
          effectSummary = '+28% DMG & +18% SPD';
          floatText = t('floatFury');
          floatCol = '#ff884d';
        } else {
          picker.aegisTimer = 10;
          effectSummary = '+28% BLK & -25% DMG';
          floatText = t('floatAegis');
          floatCol = '#85d6ff';
        }

        if (picker.team === 'player') this.stats.playerPickups += 1;
        audio.playPickup(d.kind);
        this.impactRings.push({ x: d.x, y: d.y, r: 6, maxR: 32, color: floatCol, timer: 0.3, maxTimer: 0.3 });
        this.floatingNumbers.push({ x: picker.x, y: picker.y - 42, text: floatText, color: floatCol, isCrit: true, vy: -34, timer: 1.05, maxTimer: 1.05 });
        this.addLog(t('pickupGrabLog', { name: picker.source.name, item: t(`crowdDrop_${d.kind}`), effect: effectSummary }), picker.team === 'player' ? 'obey' : 'defy');
        for (const u of this.units) {
          if (u.desiredDropId === d.id) u.desiredDropId = null;
        }
        this.crowdDrops.splice(i, 1);
      }
    }
  }

  _updateArenaTraps(dt) {
    if (!this.arenaTraps.length) return;
    const living = this.units.filter((u) => u.state === 'alive');
    for (const trap of this.arenaTraps) {
      trap.timer -= dt;
      if (trap.timer <= 0) {
        if (trap.phase === 'idle') {
          trap.phase = 'telegraph';
          trap.timer = 1.15;
          trap.maxTimer = 1.15;
          trap.hitIds.clear();
        } else if (trap.phase === 'telegraph') {
          trap.phase = 'active';
          trap.timer = trap.kind === 'spike' ? 1.1 : 1.6;
          trap.maxTimer = trap.timer;
          trap.hitIds.clear();
          audio.playTrapTrigger(trap.kind);
          this._spawnSparks(trap.x, trap.y, trap.kind === 'spike' ? 8 : 12);
        } else {
          trap.phase = 'idle';
          trap.timer = 3.5 + Math.random() * 0.8;
          trap.maxTimer = trap.timer;
        }
      }

      if (trap.phase === 'active') {
        for (const u of living) {
          if (u.state !== 'alive' || u.rollTimer > 0) continue;
          if (Math.hypot(u.x - trap.x, u.y - trap.y) > trap.r + 6) continue;
          if (trap.kind === 'spike') {
            if (trap.hitIds.has(u.id)) continue;
            trap.hitIds.add(u.id);
            const dmg = 16;
            u.hp -= dmg;
            u.flashTimer = 0.16;
            u.staggerTimer = Math.max(u.staggerTimer, 0.45);
            u.bleedStacks = Math.min(3, (u.bleedStacks || 0) + 1);
            u.bleedTimer = 3.2;
            u.bleedDps = 2.0 * u.bleedStacks;
            this._spawnBlood(u.x, u.y, 10, null, 1.1);
            this.floatingNumbers.push({ x: u.x, y: u.y - 38, text: t('floatSpikeHit', { dmg }), color: '#ff7066', isCrit: true, vy: -32, timer: 0.95, maxTimer: 0.95 });
            this.addLog(t('trapSpikeLog', { name: u.source.name, dmg }), 'defy');
            if (u.hp <= 0) this._downUnit(u, null, t('trapSpikeLog', { name: u.source.name, dmg }));
          } else {
            u.hp -= 14 * dt;
            if (Math.random() < dt * 7) {
              this.particles.push({ x: u.x + (Math.random() * 10 - 5), y: u.y - 8, vx: (Math.random() - 0.5) * 26, vy: -42, color: '#ff8533', size: 3, timer: 0.3, maxTimer: 0.3 });
            }
            if (u.burnFloatCooldown <= 0) {
              u.burnFloatCooldown = 0.7;
              this.floatingNumbers.push({ x: u.x, y: u.y - 36, text: t('floatBurn'), color: '#ff9c3b', vy: -28, timer: 0.7, maxTimer: 0.7 });
              this.addLog(t('trapFireLog', { name: u.source.name }), 'defy');
            }
            if (u.hp <= 0) this._downUnit(u, null, t('trapFireLog', { name: u.source.name }));
          }
        }
      }
    }
  }

  _damageChain(c, dmg, attacker, hitX, hitY) {
    if (!c || !c.intact) return;
    const mult = attacker?.source?.weapon?.archetype === 'heavy_axe' ? 1.45 : 1.0;
    const finalDmg = Math.max(4, Math.round(dmg * mult));
    c.hp = Math.max(0, c.hp - finalDmg);
    c.flashTimer = 0.16;
    this._spawnSparks(hitX, hitY, 8);
    audio.playChainStrike();
    this.floatingNumbers.push({
      x: hitX,
      y: hitY - 12,
      text: `-${finalDmg}`,
      color: '#d8dee6',
      vy: -24,
      timer: 0.65,
      maxTimer: 0.65,
    });

    if (c.hp <= 0) {
      c.intact = false;
      audio.playChainBreak();
      this._spawnSparks(hitX, hitY, 14);
      this.impactRings.push({ x: hitX, y: hitY, r: 6, maxR: 38, color: '#f2c96d', timer: 0.28, maxTimer: 0.28 });
      this._triggerImpactFeel(3.2, 0.14, 0);
      for (let i = 0; i < 10; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 65 + Math.random() * 120;
        const timer = 0.55 + Math.random() * 0.35;
        this.particles.push({
          kind: 'chain_shard',
          x: hitX,
          y: hitY,
          px: hitX,
          py: hitY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd * 0.6 - (55 + Math.random() * 65),
          groundY: hitY + 12 + Math.random() * 12,
          rot: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 18,
          size: 3 + Math.random() * 2,
          timer,
          maxTimer: timer,
        });
      }
      this.floatingNumbers.push({
        x: hitX,
        y: hitY - 30,
        text: t('floatChainBroken'),
        color: '#ffd76a',
        isCrit: true,
        vy: -32,
        timer: 1.15,
        maxTimer: 1.15,
      });
      this.addLog(`⛓️ ${t('chainBrokenLog', { name: attacker?.source?.name || 'Gladiator' })}`, 'crowd');
      this.crowdFavor = Math.min(100, this.crowdFavor + 3);
      for (const u of this.units) {
        if (u.order?.command === 'break_chain' && u.order?.targetChainId === c.id) {
          u.order = null;
        }
      }
    }
  }

  _checkCollateralChainHits(hitX, hitY, attacker, baseDmg) {
    if (!this.chains.length) return;
    const hitRadius = attacker?.source?.weapon?.archetype === 'heavy_axe' ? 38 : 26;
    for (const c of this.chains) {
      if (!c.intact) continue;
      const ep = this.getChainEndpoints(c);
      if (!ep) continue;
      const vx = ep.bx - ep.ax;
      const vy = ep.by - ep.ay;
      const len2 = vx * vx + vy * vy;
      const proj = len2 > 0.001 ? Math.max(0, Math.min(1, ((hitX - ep.ax) * vx + (hitY - ep.ay) * vy) / len2)) : 0;
      const d = Math.hypot(hitX - (ep.ax + vx * proj), hitY - (ep.ay + vy * proj));
      if (d <= hitRadius) {
        this._damageChain(c, baseDmg * 0.52, attacker, ep.ax + vx * proj, ep.ay + vy * proj);
      }
    }
  }

  _clampInsideArena(x, y) {
    const nx = (x - ARENA_CX) / (ARENA_RX - 24);
    const ny = (y - ARENA_CY) / (ARENA_RY - 22);
    const mag = Math.hypot(nx, ny);
    if (mag > 1) {
      return {
        x: ARENA_CX + (nx / mag) * (ARENA_RX - 24),
        y: ARENA_CY + (ny / mag) * (ARENA_RY - 22),
      };
    }
    return { x, y };
  }

  _getRollConfig(u) {
    if (!u || u.source.isBoss || u.source.armor?.armorClass === 'heavy') return null;
    return FAST_ROLL_CONFIG[u.source.weapon?.archetype] || null;
  }

  _canDodgeRoll(u, forceImpale = false) {
    const cfg = this._getRollConfig(u);
    if (!cfg || forceImpale) return false;
    const anchored = this.chains.some((c) => c.intact && c.aId === u.id && (c.kind === 'stone' || c.kind === 'pillar'));
    if (anchored) return false;
    return (
      u.state === 'alive'
      && u.rollTimer <= 0
      && u.rollCooldown <= 0
      && u.rootedTimer <= 0
      && u.staggerTimer <= 0
      && u.stamina >= cfg.staminaCost
    );
  }

  _startDodgeRoll(u, rollAngle, cfg, announce = true) {
    const dur = cfg.duration;
    const cdBonus = u.source.armor?.armorClass === 'light' ? 0.4 : 0;
    u.rollTimer = dur;
    u.rollMaxTimer = dur;
    u.rollCooldown = Math.max(1.4, cfg.cooldown - cdBonus);
    u.stamina = Math.max(0, u.stamina - cfg.staminaCost);
    u.rollDirX = Math.cos(rollAngle);
    u.rollDirY = Math.sin(rollAngle);
    u.rollSpeed = cfg.speed;
    u.rollSpinDir = u.rollDirX >= 0 ? 1 : -1;
    u.rollTrailColor = cfg.trailColor || '#e6cfa3';
    u.rollDustAccum = 0;
    u.rollAfterimageAccum = 0;
    u.animState = 'roll';
    u.animTimer = dur;
    u.animMaxTimer = dur;
    u.facing = rollAngle;
    this._spawnFootstepDust(u, u.rollDirX, u.rollDirY, 0, 0);
    this.afterimages.push({
      x: u.x,
      y: u.y,
      facing: u.facing,
      source: u.source,
      team: u.team,
      isRoll: true,
      rollAngle: 0,
      color: u.rollTrailColor,
      timer: 0.26,
      maxTimer: 0.26,
    });
    audio.playDodgeRoll();
    if (announce) {
      this.floatingNumbers.push({
        x: u.x,
        y: u.y - 40,
        text: t('floatRoll'),
        color: u.rollTrailColor,
        vy: -32,
        timer: 0.85,
        maxTimer: 0.85,
      });
    }
  }

  _stepUnit(u, dt) {
    // Timers
    if (u.attackCooldown > 0) u.attackCooldown -= dt;
    if (u.netCooldown > 0) u.netCooldown -= dt;
    if (u.dashCooldown > 0) u.dashCooldown -= dt;
    if (u.braceCooldown > 0) u.braceCooldown -= dt;
    if (u.rollCooldown > 0) u.rollCooldown -= dt;
    if (u.shieldSlamTimer > 0) u.shieldSlamTimer -= dt;
    if (u.netCastTimer > 0) u.netCastTimer -= dt;
    if (u.flashTimer > 0) u.flashTimer -= dt;
    if (u.shieldRaiseTimer > 0) u.shieldRaiseTimer -= dt;
    if (u.staggerTimer > 0) u.staggerTimer -= dt;
    if (u.furyTimer > 0) u.furyTimer = Math.max(0, u.furyTimer - dt);
    if (u.aegisTimer > 0) u.aegisTimer = Math.max(0, u.aegisTimer - dt);
    if (u.pounceCooldown > 0) u.pounceCooldown = Math.max(0, u.pounceCooldown - dt);
    if (u.trapImmuneTimer > 0) u.trapImmuneTimer = Math.max(0, u.trapImmuneTimer - dt);
    if (u.burnFloatCooldown > 0) u.burnFloatCooldown = Math.max(0, u.burnFloatCooldown - dt);
    if (u.disarmImmuneTimer > 0) u.disarmImmuneTimer = Math.max(0, u.disarmImmuneTimer - dt);
    if (u.dropBarkCooldown > 0) u.dropBarkCooldown = Math.max(0, u.dropBarkCooldown - dt);
    const recoilDecay = Math.pow(0.001, dt);
    u.hitRecoilX *= recoilDecay;
    u.hitRecoilY *= recoilDecay;
    u.hurtTilt *= recoilDecay;
    if (u.animTimer > 0) {
      u.animTimer -= dt;
      if (u.animTimer <= 0 && u.animState !== 'move') u.animState = 'idle';
    }
    if (u.speechBubble) {
      u.speechBubble.timer -= dt;
      if (u.speechBubble.timer <= 0) u.speechBubble = null;
    }
    if (u.order) {
      u.order.timer -= dt;
      if (u.order.timer <= 0) u.order = null;
    }

    // Bleeding DoT
    if (u.bleedTimer > 0) {
      u.bleedTimer -= dt;
      u.hp -= u.bleedDps * dt;
      if (Math.random() < dt * 4) {
        this._spawnBlood(u.x, u.y, 2, null, 0.55);
      }
      if (u.hp <= 0) {
        this._downUnit(u, null, t('bledOut'));
        return;
      }
    } else {
      u.bleedStacks = 0;
    }

    // Wounded blood trail droplets on sand
    if (u.hp < u.maxHp * 0.45 || u.bleedTimer > 0) {
      u.bloodDripAccum += dt * (u.animState === 'move' ? 1.4 : 1.0);
      if (u.bloodDripAccum >= 0.55) {
        u.bloodDripAccum = 0;
        this.bloodDecals.push({
          x: u.x + (Math.random() * 8 - 4),
          y: u.y + 9 + (Math.random() * 5 - 2.5),
          rx: 2.2 + Math.random() * 2.2,
          ry: 1.4 + Math.random() * 1.4,
          rot: Math.random() * Math.PI,
          alpha: 0.42 + Math.random() * 0.18,
          color: '#8a1010',
        });
        if (this.bloodDecals.length > 220) this.bloodDecals.shift();
      }
    }

    if (u.rootedTimer > 0) {
      u.rootedTimer -= dt;
      u.vx = 0;
      u.vy = 0;
      u.stamina = Math.min(u.maxStamina, u.stamina + 6 * dt);
      return;
    }

    if (u.staggerTimer > 0) {
      u.vx *= 0.8;
      u.vy *= 0.8;
      return;
    }

    if (u.rollTimer > 0) {
      u.rollTimer = Math.max(0, u.rollTimer - dt);
      const prog = 1 - u.rollTimer / Math.max(0.01, u.rollMaxTimer || 0.34);
      const speedMult = Math.sin((1 - prog * 0.72) * Math.PI * 0.5) * 1.35;
      u.vx = u.rollDirX * u.rollSpeed * speedMult;
      u.vy = u.rollDirY * u.rollSpeed * speedMult;
      const nextPos = this._clampInsideArena(u.x + u.vx * dt, u.y + u.vy * dt);
      u.x = nextPos.x;
      u.y = nextPos.y;
      u.animState = 'roll';

      u.rollDustAccum += dt;
      if (u.rollDustAccum >= 0.065) {
        u.rollDustAccum = 0;
        this._spawnFootstepDust(u, u.rollDirX, u.rollDirY, 0, 0);
      }
      u.rollAfterimageAccum += dt;
      if (u.rollAfterimageAccum >= 0.085) {
        u.rollAfterimageAccum = 0;
        this.afterimages.push({
          x: u.x,
          y: u.y,
          facing: u.facing,
          source: u.source,
          team: u.team,
          isRoll: true,
          rollAngle: u.rollSpinDir * prog * Math.PI * 2,
          color: u.rollTrailColor || '#e6cfa3',
          timer: 0.26,
          maxTimer: 0.26,
        });
      }
      if (u.rollTimer <= 0) {
        u.vx = 0;
        u.vy = 0;
        u.animState = 'idle';
        this._spawnFootstepDust(u, u.rollDirX, u.rollDirY, 0, 0);
        const foesNow = this.getLiving(u.team === 'player' ? 'enemy' : 'player');
        const nearest = foesNow.sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[0];
        if (nearest) u.facing = Math.atan2(nearest.y - u.y, nearest.x - u.x);
      }
      return;
    }

    const foes = this.getLiving(u.team === 'player' ? 'enemy' : 'player');
    const allies = this.getLiving(u.team).filter((a) => a.id !== u.id);
    if (!foes.length) return;

    const cmd = u.order?.command || this._pickAutonomousCommand(u, foes, allies);

    // Track retreat exhaustion vs recovery
    if (cmd === 'retreat') {
      u.retreatTime += dt;
    } else {
      u.retreatTime = Math.max(0, u.retreatTime - dt * 0.7);
    }

    // Stamina regen (sprinting retreat drains stamina instead of giving infinite escape)
    const regenRate = cmd === 'defend' ? 11.5 : cmd === 'hold' ? 8.5 : cmd === 'retreat' ? -7.5 : 5.5;
    u.stamina = Math.max(0, Math.min(u.maxStamina, u.stamina + regenRate * dt));

    // Pick target foe
    let target = null;
    if ((cmd === 'focus' || cmd === 'finish') && u.order?.targetId) {
      target = foes.find((f) => f.id === u.order.targetId) || null;
    }
    if (!target) {
      if (cmd === 'finish') {
        target = [...foes].sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
      } else {
        target = [...foes].sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[0];
      }
    }
    u.targetId = target?.id || null;

    const wp = this._getActiveWeaponProfile(u);
    const hasMainSpecial = wp.isMain;

    // Retiarius weighted net throw
    if (hasMainSpecial && u.source.weapon.special === 'net_cast' && u.netCooldown <= 0 && target && cmd !== 'retreat') {
      const dist = Math.hypot(target.x - u.x, target.y - u.y);
      if (dist > 68 && dist < 235 && target.rootedTimer <= 0) {
        u.netCooldown = 8.5;
        u.netCastTimer = 0.35;
        u.animState = 'strike';
        u.animTimer = 0.32;
        u.animMaxTimer = 0.32;
        u.lastStrikeType = 'net_cast';
        u.facing = Math.atan2(target.y - u.y, target.x - u.x);
        this.netProjectiles.push({
          x: u.x,
          y: u.y,
          tx: target.x,
          ty: target.y,
          targetId: target.id,
          team: u.team,
          progress: 0,
        });
        audio.playNetCast();
        u.speechBubble = { text: t('caughtInMesh'), color: '#79d2de', timer: 1.5 };
      }
    }

    // Velites Shadow-Flank Dash behind target
    if (hasMainSpecial && u.source.weapon.archetype === 'daggers' && u.dashCooldown <= 0 && target && cmd !== 'retreat' && cmd !== 'hold') {
      const dist = Math.hypot(target.x - u.x, target.y - u.y);
      if (dist > 52 && dist < 155) {
        const behindAng = target.facing + Math.PI;
        const clamped = this._clampInsideArena(
          target.x + Math.cos(behindAng) * 28,
          target.y + Math.sin(behindAng) * 24
        );
        [0, 0.45, 0.8].forEach((f) => {
          this.afterimages.push({
            x: u.x + (clamped.x - u.x) * f,
            y: u.y + (clamped.y - u.y) * f,
            facing: u.facing,
            source: u.source,
            team: u.team,
            color: '#9c78f2',
            timer: 0.36,
            maxTimer: 0.36,
          });
        });
        u.x = clamped.x;
        u.y = clamped.y;
        u.facing = Math.atan2(target.y - u.y, target.x - u.x);
        u.dashCooldown = 5.5;
        u.attackCooldown = Math.min(u.attackCooldown, 0.08);
        audio.playNetCast();
      }
    }

    // Hoplomachus Counter-Charge Brace Impale
    if (hasMainSpecial && u.source.weapon.archetype === 'spear' && u.braceCooldown <= 0 && target && cmd !== 'retreat') {
      const charger = foes.find((f) => {
        const dist = Math.hypot(f.x - u.x, f.y - u.y);
        if (dist < 44 || dist > 98) return false;
        const closingSpd = (f.vx * (u.x - f.x) + f.vy * (u.y - f.y)) / dist;
        return closingSpd > 12;
      });
      if (charger && (cmd === 'hold' || cmd === 'defend' || u.attackCooldown <= 0.25)) {
        u.braceCooldown = (cmd === 'hold' || cmd === 'defend') ? 3.2 : 5.2;
        u.facing = Math.atan2(charger.y - u.y, charger.x - u.x);
        this._executeSingleStrike(u, charger, cmd, { dmgMult: 0.72, forceImpale: true });
      }
    }

    // Arena Lion leaping Pounce
    if (u.source.beastType === 'arena_lion' && u.pounceCooldown <= 0 && target && cmd !== 'retreat' && u.rootedTimer <= 0) {
      const pDist = Math.hypot(target.x - u.x, target.y - u.y);
      if (pDist >= 68 && pDist <= 165) {
        const pang = Math.atan2(target.y - u.y, target.x - u.x);
        const dest = this._clampInsideArena(target.x - Math.cos(pang) * 34, target.y - Math.sin(pang) * 26);
        [0, 0.45, 0.8].forEach((f) => {
          this.afterimages.push({
            x: u.x + (dest.x - u.x) * f,
            y: u.y + (dest.y - u.y) * f,
            facing: pang,
            source: u.source,
            team: u.team,
            color: '#f2be5c',
            timer: 0.34,
            maxTimer: 0.34,
          });
        });
        u.x = dest.x;
        u.y = dest.y;
        u.facing = pang;
        u.pounceCooldown = 6.2;
        audio.playBeastRoar('arena_lion');
        this.floatingNumbers.push({ x: u.x, y: u.y - 36, text: t('beastPounceFloat'), color: '#f2be5c', vy: -30, timer: 0.9, maxTimer: 0.9 });
        this._executeSingleStrike(u, target, cmd, { dmgMult: 1.25 });
        if (target.state === 'alive') {
          target.staggerTimer = Math.max(target.staggerTimer, 0.35);
          target.bleedStacks = Math.min(3, (target.bleedStacks || 0) + 1);
          target.bleedTimer = 3.5;
          target.bleedDps = 2.0 * target.bleedStacks;
        }
      }
    }

    // Movement & Engagement logic per command
    let moveSpeed = u.derived.moveSpeed * (this.roarTriggered && u.team === 'player' ? 1.1 : 1.0) * (u.furyTimer > 0 ? 1.12 : 1.0);
    let goalX = u.x;
    let goalY = u.y;
    let wantsAttack = false;

    const ovalDist = Math.hypot((u.x - ARENA_CX) / (ARENA_RX - 22), (u.y - ARENA_CY) / (ARENA_RY - 20));
    const nearestFoe = [...foes].sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[0];
    const nearestDist = nearestFoe ? Math.hypot(nearestFoe.x - u.x, nearestFoe.y - u.y) : 999;
    u.isGuarding = (cmd === 'defend' || cmd === 'hold' || (cmd === 'retreat' && ovalDist > 0.78 && nearestDist < 78));

    // Continuous ankle stone drag speed penalty while chained to a stone ball
    const stoneChain = this.chains.find((c) => c.intact && c.kind === 'stone' && c.aId === u.id);
    if (stoneChain) {
      moveSpeed *= 0.68;
    }

    if (cmd === 'break_chain') {
      const c = this.chains.find((ch) => ch.intact && ch.id === u.order?.targetChainId)
        || this.chains.find((ch) => ch.intact && (ch.aId === u.id || ch.bId === u.id));
      const ep = c ? this.getChainEndpoints(c) : null;
      if (!c || !ep) {
        u.order = null;
      } else {
        const ptX = c.kind === 'pair' ? (ep.ax + ep.bx) * 0.5 : (ep.ax * 0.55 + ep.bx * 0.45);
        const ptY = c.kind === 'pair' ? (ep.ay + ep.by) * 0.5 : (ep.ay * 0.55 + ep.by * 0.45);
        const cDist = Math.hypot(ptX - u.x, ptY - u.y);
        u.facing = Math.atan2(ptY - u.y, ptX - u.x);
        if (cDist > u.source.weapon.range + 16) {
          goalX = ptX;
          goalY = ptY;
        } else if (u.attackCooldown <= 0 && u.stamina >= u.source.weapon.staminaCost * 0.5) {
          const w = u.source.weapon;
          u.attackCooldown = 1 / Math.max(0.45, u.derived.attackSpeed);
          u.stamina = Math.max(0, u.stamina - w.staminaCost * 0.65);
          u.animState = 'strike';
          u.animTimer = 0.34;
          u.animMaxTimer = 0.34;
          u.strikeHand = 0;
          this.slashArcs.push({
            x: u.x + Math.cos(u.facing) * 16,
            y: u.y - 12 + Math.sin(u.facing) * 10,
            angle: u.facing,
            radius: w.range * 0.85,
            color: '#ffd76a',
            style: w.archetype === 'spear' ? 'spear_thrust' : w.archetype === 'trident_net' ? 'trident_stab' : w.archetype === 'heavy_axe' ? 'axe_cleave' : 'gladius_cut',
            hand: 0,
            timer: 0.28,
            maxTimer: 0.28,
          });
          this._damageChain(c, u.derived.damage * 0.95, u, ptX, ptY);
        }
      }
    } else if (cmd === 'retreat') {
      if (ovalDist > 0.78 && nearestDist < 78) {
        // Cornered against the stone podium wall — raise guard and fight back instead of sliding infinitely
        u.facing = Math.atan2(nearestFoe.y - u.y, nearestFoe.x - u.x);
        if (u.shieldRaiseTimer <= 0) u.shieldRaiseTimer = 0.35;
        wantsAttack = nearestDist <= wp.range + 8 && u.attackCooldown <= 0;
      } else {
        if (nearestDist < 58 && this._canDodgeRoll(u, false)) {
          const escapeAng = Math.atan2(u.y - nearestFoe.y, u.x - nearestFoe.x) + (Math.random() - 0.5) * 0.5;
          this._startDodgeRoll(u, escapeAng, this._getRollConfig(u), true);
          return;
        }
        const hasSprint = u.stamina > 25 && u.retreatTime < 3.8;
        moveSpeed *= hasSprint ? 1.02 : 0.76;
        const dx = u.x - nearestFoe.x;
        const dy = u.y - nearestFoe.y;
        const len = Math.hypot(dx, dy) || 1;
        goalX = u.x + (dx / len) * 140;
        goalY = u.y + (dy / len) * 140;
        u.facing = Math.atan2(nearestFoe.y - u.y, nearestFoe.x - u.x);
        if (this.time % 2 < dt) this.crowdFavor = Math.max(0, this.crowdFavor - 1);
      }
    } else if (cmd === 'protect') {
      const ward = allies.find((a) => a.id === u.order?.targetId)
        || [...allies].sort((a, b) => (a.hp / a.maxHp) - (b.hp / b.maxHp))[0];
      if (ward) {
        const threat = [...foes].sort((a, b) => Math.hypot(a.x - ward.x, a.y - ward.y) - Math.hypot(b.x - ward.x, b.y - ward.y))[0];
        if (threat) {
          const ang = Math.atan2(threat.y - ward.y, threat.x - ward.x);
          goalX = ward.x + Math.cos(ang) * 44;
          goalY = ward.y + Math.sin(ang) * 44;
          target = threat;
          wantsAttack = Math.hypot(threat.x - u.x, threat.y - u.y) <= wp.range + 10;
        }
      } else {
        wantsAttack = true;
      }
    } else if (cmd === 'hold') {
      const ax = u.order?.anchorX ?? u.x;
      const ay = u.order?.anchorY ?? u.y;
      const distAnchor = Math.hypot(ax - u.x, ay - u.y);
      if (distAnchor > 16) {
        goalX = ax;
        goalY = ay;
      }
      if (target) {
        u.facing = Math.atan2(target.y - u.y, target.x - u.x);
        const tDist = Math.hypot(target.x - u.x, target.y - u.y);
        if (tDist <= wp.range + 95) {
          u.shieldRaiseTimer = Math.max(u.shieldRaiseTimer, 0.25);
        }
        if (tDist <= wp.range + 8) {
          wantsAttack = true;
        }
      }
    } else if (cmd === 'defend') {
      u.shieldRaiseTimer = Math.max(u.shieldRaiseTimer, 0.35);
      if (target) {
        const dist = Math.hypot(target.x - u.x, target.y - u.y);
        const desired = wp.range + 12;
        u.facing = Math.atan2(target.y - u.y, target.x - u.x);
        if (dist > desired + 12) {
          goalX = target.x;
          goalY = target.y;
        } else if (dist < desired - 12 && ovalDist < 0.78) {
          goalX = u.x - Math.cos(u.facing) * 60;
          goalY = u.y - Math.sin(u.facing) * 60;
        }
        wantsAttack = dist <= wp.range + 8 && u.attackCooldown <= -0.18;
      }
    } else if (target) {
      // attack, focus, finish — flank/surround + intercept moving foes
      if (cmd === 'finish') moveSpeed *= 1.16;
      const targetSpeed = Math.hypot(target.vx, target.vy);
      if (targetSpeed > 18) moveSpeed *= 1.14; // Pursuit surge to catch runners

      const dist = Math.hypot(target.x - u.x, target.y - u.y);
      const arch = wp.archetype;
      u.facing = Math.atan2(target.y - u.y, target.x - u.x);
      if ((arch === 'spear' || arch === 'trident_net') && dist < wp.range * 0.56 && ovalDist < 0.82 && cmd !== 'finish') {
        // Polearms & Retiarii step back to keep sweet-spot kiting distance
        goalX = u.x - Math.cos(u.facing) * 48;
        goalY = u.y - Math.sin(u.facing) * 48;
        moveSpeed *= 0.82;
      } else if (dist > wp.range - 2) {
        const slotGoal = this._computeAttackGoal(u, target, allies, wp.range);
        goalX = slotGoal.x;
        goalY = slotGoal.y;
      }
      if (dist <= wp.range + 6) {
        wantsAttack = true;
      } else if ((!u.order || cmd === 'attack' || cmd === 'focus' || cmd === 'finish') && u.attackCooldown <= 0 && u.stamina >= wp.staminaCost * 0.6) {
        // Autonomous tactical chain-breaking when tethered out of range of target
        const anchorChain = this.chains.find((c) => c.intact && c.aId === u.id && (c.kind === 'pillar' || c.kind === 'stone'));
        const ep = anchorChain ? this.getChainEndpoints(anchorChain) : null;
        if (ep) {
          const cLen = Math.hypot(ep.bx - ep.ax, ep.by - ep.ay);
          const shouldBreakPillar = anchorChain.kind === 'pillar' && cLen >= anchorChain.maxLen * 0.90;
          const shouldBreakStone = anchorChain.kind === 'stone' && target && Math.hypot(target.vx, target.vy) > 15 && dist > u.source.weapon.range + 28 && Math.random() < dt * 0.45;
          if (shouldBreakPillar || shouldBreakStone) {
            const ptX = ep.ax * 0.55 + ep.bx * 0.45;
            const ptY = ep.ay * 0.55 + ep.by * 0.45;
            const w = u.source.weapon;
            u.facing = Math.atan2(ptY - u.y, ptX - u.x);
            u.attackCooldown = 1 / Math.max(0.45, u.derived.attackSpeed);
            u.stamina = Math.max(0, u.stamina - w.staminaCost * 0.65);
            u.animState = 'strike';
            u.animTimer = 0.34;
            u.animMaxTimer = 0.34;
            this.slashArcs.push({
              x: u.x + Math.cos(u.facing) * 16,
              y: u.y - 12 + Math.sin(u.facing) * 10,
              angle: u.facing,
              radius: w.range * 0.85,
              color: '#ffd76a',
              style: w.archetype === 'heavy_axe' ? 'axe_cleave' : 'gladius_cut',
              hand: 0,
              timer: 0.28,
              maxTimer: 0.28,
            });
            this._damageChain(anchorChain, u.derived.damage * 0.95, u, ptX, ptY);
          }
        }
      }
    }

    // Autonomous utility-based tactical pickup AI (evaluates fallen weapons, shields, chairs/clubs/swords, wine & buffs)
    u.desiredDropId = null;
    const tactDrop = this._pickTacticalDrop(u, foes, allies, cmd);
    if (tactDrop) {
      u.desiredDropId = tactDrop.id;
      const toDropAng = Math.atan2(tactDrop.y - u.y, tactDrop.x - u.x);
      if (nearestDist < 42 && this._canDodgeRoll(u, false)) {
        this._startDodgeRoll(u, toDropAng, this._getRollConfig(u), false);
        return;
      }
      goalX = tactDrop.x;
      goalY = tactDrop.y;
      wantsAttack = false;
      moveSpeed *= 1.16;
      u.facing = toDropAng;

      if (!u.speechBubble && u.dropBarkCooldown <= 0) {
        const barkKey = tactDrop.kind === 'dropped_weapon' || tactDrop.kind === 'crowd_sword'
          ? 'barkGrabWeapon'
          : tactDrop.kind === 'crowd_chair'
            ? 'barkGrabChair'
            : tactDrop.kind === 'crowd_club'
              ? 'barkGrabClub'
              : tactDrop.kind === 'dropped_shield'
                ? 'barkGrabShield'
                : tactDrop.kind === 'wine'
                  ? 'barkGrabWine'
                  : 'barkGrabBuff';
        u.speechBubble = {
          text: t(barkKey),
          color: u.team === 'player' ? '#9ee8ad' : '#f5b076',
          timer: 1.9,
        };
        u.dropBarkCooldown = 7.0;
      }
    }

    // Steer gently around telegraphed / active floor traps when moving
    if (this.arenaTraps.length && cmd !== 'hold') {
      for (const trap of this.arenaTraps) {
        if (trap.phase === 'idle') continue;
        const tdx = u.x - trap.x;
        const tdy = u.y - trap.y;
        const td = Math.hypot(tdx, tdy) || 1;
        if (td < trap.r + 36) {
          const push = ((trap.r + 36 - td) / (trap.r + 36)) * 65;
          goalX += (tdx / td) * push;
          goalY += (tdy / td) * push;
        }
      }
    }

    // Move toward goal
    const gdx = goalX - u.x;
    const gdy = goalY - u.y;
    const gDist = Math.hypot(gdx, gdy);
    if (gDist > 4) {
      u.vx = (gdx / gDist) * moveSpeed;
      u.vy = (gdy / gDist) * moveSpeed;
      u.x += u.vx * dt;
      u.y += u.vy * dt;
      const stepDelta = moveSpeed * dt;
      u.walkPhase += stepDelta * 0.165;
      if (u.animTimer <= 0) u.animState = 'move';
      u.stepDistAccum += stepDelta;
      if (u.stepDistAccum >= 20) {
        u.stepDistAccum -= 20;
        u.stepSide = u.stepSide ? 0 : 1;
        const moveAng = Math.atan2(u.vy, u.vx);
        const dirX = Math.cos(moveAng);
        const dirY = Math.sin(moveAng);
        const sideSign = u.stepSide ? 1 : -1;
        const perpX = -dirY * sideSign * 4.2;
        const perpY = dirX * sideSign * 2.4;
        this.footprints.push({
          x: u.x + perpX - dirX * 3,
          y: u.y + 10 + perpY,
          angle: moveAng,
          alpha: 0.3,
        });
        if (this.footprints.length > 110) this.footprints.shift();
        this._spawnFootstepDust(u, dirX, dirY, perpX, perpY);
      }
    } else {
      u.vx = 0;
      u.vy = 0;
      if (u.animTimer <= 0) u.animState = 'idle';
    }

    // Execute strike
    if (wantsAttack && target && target.state === 'alive' && u.attackCooldown <= 0 && u.stamina >= wp.staminaCost * 0.6) {
      this._performStrike(u, target, cmd);
    }
  }

  _pickTacticalDrop(u, foes, allies, cmd) {
    if (u.source.isBeast || !this.crowdDrops.length) return null;
    const landed = this.crowdDrops.filter((d) => !d.collected && d.flight >= 1);
    if (!landed.length) return null;

    const traits = u.source.traits || [];
    const hasTrait = (id) => traits.includes(id);
    const hpPct = u.hp / Math.max(1, u.maxHp);
    const strictOrder = cmd === 'hold' || cmd === 'retreat' || cmd === 'protect' || cmd === 'break_chain';

    if (strictOrder) {
      if (u.disarmedWeapon && !u.tempWeapon) {
        const wKinds = new Set(['dropped_weapon', 'crowd_sword', 'crowd_club', 'crowd_chair']);
        return landed
          .filter((d) => wKinds.has(d.kind) && Math.hypot(d.x - u.x, d.y - u.y) <= 120)
          .sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[0] || null;
      }
      if (hpPct < 0.35) {
        return landed
          .filter((d) => d.kind === 'wine' && Math.hypot(d.x - u.x, d.y - u.y) <= 105)
          .sort((a, b) => Math.hypot(a.x - u.x, a.y - u.y) - Math.hypot(b.x - u.x, b.y - u.y))[0] || null;
      }
      return null;
    }

    const foeHasShield = foes.some((f) => this._unitHasShield(f));
    let bestDrop = null;
    let bestScore = 0;

    for (const d of landed) {
      const dist = Math.hypot(d.x - u.x, d.y - u.y);
      let base = -1;
      let maxDist = 240;

      if (d.kind === 'dropped_weapon') {
        if (u.disarmedWeapon && !u.tempWeapon) {
          base = d.ownerId === u.id ? 138 : 118;
          maxDist = 360;
        }
      } else if (d.kind === 'dropped_shield') {
        if (u.shieldLost) {
          base = 108 + ((hasTrait('cautious') || hasTrait('disciplined') || hasTrait('tactical') || cmd === 'defend') ? 18 : 0);
          maxDist = 280;
        }
      } else if (d.kind === 'wine') {
        if (hpPct < 0.75 || u.stamina < 30) {
          base = (1 - hpPct) * 145 + (u.stamina < 30 ? 28 : 0);
          if (hasTrait('cautious') || hasTrait('tactical')) base += 18;
          if (hasTrait('bloodthirsty') && hpPct > 0.45) base -= 15;
          if (hasTrait('tactical') && foes.some((f) => f.hp / f.maxHp < 0.65 && Math.hypot(f.x - d.x, f.y - d.y) < 120)) {
            base += 20;
          }
          maxDist = 280;
        }
      } else if (d.kind === 'crowd_chair') {
        if (u.disarmedWeapon && !u.tempWeapon) {
          base = 124;
          maxDist = 340;
        } else if (!u.tempWeapon) {
          base = (hasTrait('tactical') && foeHasShield)
            ? 94
            : (hasTrait('aggressive') || hasTrait('bloodthirsty') || hasTrait('brave') || hasTrait('arrogant'))
              ? 88
              : 72;
          maxDist = 230;
        }
      } else if (d.kind === 'crowd_sword') {
        if (u.disarmedWeapon && !u.tempWeapon) {
          base = 128;
          maxDist = 360;
        } else if (!u.tempWeapon) {
          base = u.derived.damage < 20 ? 84 : 64;
          maxDist = u.derived.damage < 20 ? 220 : 150;
        }
      } else if (d.kind === 'crowd_club') {
        if (u.disarmedWeapon && !u.tempWeapon) {
          base = 116;
          maxDist = 340;
        } else if (!u.tempWeapon) {
          base = (hasTrait('tactical') || hasTrait('aggressive')) ? 72 : 62;
          maxDist = 185;
        }
      } else if (d.kind === 'fury_oil') {
        if (u.furyTimer <= 0) {
          base = 84 + ((hasTrait('aggressive') || hasTrait('bloodthirsty') || hasTrait('brave')) ? 24 : 0);
          maxDist = 240;
        }
      } else if (d.kind === 'aegis_charm') {
        if (u.aegisTimer <= 0) {
          base = 82 + ((hasTrait('cautious') || hasTrait('disciplined') || hasTrait('tactical') || u.shieldLost || hpPct < 0.65) ? 24 : 0);
          maxDist = 240;
        }
      }

      if (base < 0 || dist > maxDist) continue;

      let score = base - dist * 0.23;

      // De-conflict with teammates so two allies don't chase the same drop
      const claimedCloser = allies.some(
        (ally) => ally.desiredDropId === d.id && Math.hypot(ally.x - d.x, ally.y - d.y) < dist
      );
      if (claimedCloser) score -= 70;

      if (score >= 42 && score > bestScore) {
        bestScore = score;
        bestDrop = d;
      }
    }

    return bestDrop;
  }

  _computeAttackGoal(u, target, allies, customRange = null) {
    // Lead moving targets so pursuers cut off their escape path
    const targetSpd = Math.hypot(target.vx, target.vy);
    const leadT = targetSpd > 18 ? 0.42 : 0;
    const baseX = target.x + target.vx * leadT;
    const baseY = target.y + target.vy * leadT;

    // Deterministic surround slot around target when multiple allies engage the same foe
    const mob = [u, ...allies.filter((a) => a.targetId === target.id || allies.length <= 2)]
      .sort((a, b) => a.id.localeCompare(b.id));
    if (mob.length <= 1) {
      return { x: baseX, y: baseY };
    }

    const idx = mob.findIndex((m) => m.id === u.id);
    const baseAngle = targetSpd > 18
      ? Math.atan2(target.vy, target.vx) // Slot 0 cuts directly ahead of runner's path!
      : Math.atan2(u.y - target.y, u.x - target.x);
    const angleOffset = (idx / mob.length) * Math.PI * 2;
    const ang = baseAngle + angleOffset;
    const desiredDist = Math.max(24, (customRange ?? u.source.weapon.range) - 8);

    let gx = baseX + Math.cos(ang) * desiredDist;
    let gy = baseY + Math.sin(ang) * desiredDist;

    // Clamp goal inside arena oval
    const nx = (gx - ARENA_CX) / (ARENA_RX - 24);
    const ny = (gy - ARENA_CY) / (ARENA_RY - 22);
    const mag = Math.hypot(nx, ny);
    if (mag > 1) {
      gx = ARENA_CX + (nx / mag) * (ARENA_RX - 24);
      gy = ARENA_CY + (ny / mag) * (ARENA_RY - 22);
    }
    return { x: gx, y: gy };
  }

  _pickAutonomousCommand(u, foes, allies) {
    const hpPct = u.hp / Math.max(1, u.maxHp);
    const g = u.source;
    const ovalDist = Math.hypot((u.x - ARENA_CX) / (ARENA_RX - 22), (u.y - ARENA_CY) / (ARENA_RY - 20));
    const nearestDist = Math.min(...foes.map((f) => Math.hypot(f.x - u.x, f.y - u.y)));
    const isCorneredOrLast = allies.length === 0 || (ovalDist > 0.78 && nearestDist < 120);

    // Cowardly / Cautious retreat check — disabled when last fighter or cornered so battles never circle endlessly
    const retreatThresh = g.traits.includes('cowardly') ? 0.34 : g.traits.includes('cautious') ? 0.22 : 0.08;
    if (hpPct < retreatThresh && !g.traits.includes('bloodthirsty') && !g.traits.includes('brave')) {
      if (isCorneredOrLast) {
        if (!u.lastStandTriggered) {
          u.lastStandTriggered = true;
          u.speechBubble = { text: t('lastStandBark'), color: '#f2be5c', timer: 2.2 };
        }
        return g.traits.includes('cowardly') ? 'defend' : 'attack';
      }
      return 'retreat';
    }
    // Friend rescue check
    for (const ally of allies) {
      const aff = g.relationships[ally.source.id] ?? 0;
      if (aff >= 50 && ally.hp / ally.maxHp < 0.35 && Math.random() < 0.04) {
        u.order = { command: 'protect', targetId: ally.id, timer: 4.5, defying: false };
        u.speechBubble = { text: t('holdOnAlly', { name: ally.source.name }), color: '#7ce38f', timer: 2.0 };
        return 'protect';
      }
    }
    // Bloodthirsty execution check
    const woundedFoe = foes.find((f) => f.hp / f.maxHp < 0.35);
    if (woundedFoe && (g.traits.includes('bloodthirsty') || g.traits.includes('aggressive'))) {
      return 'finish';
    }
    if (u.stamina < 16) return 'defend';
    return 'attack';
  }

  _performStrike(attacker, defender, cmd) {
    const wp = this._getActiveWeaponProfile(attacker);
    const speedBonus = (cmd === 'finish' ? 1.2 : 1.0)
      * (this.roarTriggered && attacker.team === 'player' ? 1.12 : 1.0)
      * (attacker.furyTimer > 0 ? 1.18 : 1.0);
    attacker.attackCooldown = 1 / Math.max(0.45, wp.speed * speedBonus);
    attacker.stamina = Math.max(0, attacker.stamina - wp.staminaCost);
    attacker.facing = Math.atan2(defender.y - attacker.y, defender.x - attacker.x);

    if (wp.isMain && wp.archetype === 'heavy_axe') {
      attacker.animState = 'strike';
      attacker.animTimer = 0.48;
      attacker.animMaxTimer = 0.48;
      attacker.strikeHand = 0;
      attacker.lastStrikeType = 'axe_cleave';

      const slashObj = {
        x: attacker.x + Math.cos(attacker.facing) * 16,
        y: attacker.y - 12 + Math.sin(attacker.facing) * 10,
        angle: attacker.facing,
        radius: wp.range * 0.92,
        color: cmd === 'finish' ? '#ff6a4d' : '#ff944d',
        style: 'axe_cleave',
        hand: 0,
        isHeavy: true,
        isCrit: false,
        timer: 0.34,
        maxTimer: 0.34,
      };
      this.slashArcs.push(slashObj);

      const foes = this.getLiving(attacker.team === 'player' ? 'enemy' : 'player');
      const arcTargets = foes.filter((f) => {
        if (f.id === defender.id) return true;
        const d = Math.hypot(f.x - attacker.x, f.y - attacker.y);
        if (d > wp.range + 10) return false;
        let diff = Math.atan2(f.y - attacker.y, f.x - attacker.x) - attacker.facing;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        return Math.abs(diff) <= 1.15;
      });
      arcTargets.forEach((foe) => {
        this._resolveHit(attacker, foe, cmd, {
          slashObj,
          dmgMult: foe.id === defender.id ? 1.0 : 0.78,
        });
      });
      this._checkCollateralChainHits(
        attacker.x + Math.cos(attacker.facing) * (wp.range * 0.55),
        attacker.y - 8 + Math.sin(attacker.facing) * (wp.range * 0.55),
        attacker,
        wp.damage
      );
      return;
    }

    this._executeSingleStrike(attacker, defender, cmd, { isOffhand: false, hand: 0, dmgMult: 1.0 });

    if (wp.isMain && wp.archetype === 'dual_sicae') {
      this.pendingStrikes.push({
        attackerId: attacker.id,
        defenderId: defender.id,
        cmd,
        timer: 0.16,
      });
    }
  }

  _executeSingleStrike(attacker, defender, cmd, { isOffhand = false, hand = 0, dmgMult = 1.0, forceImpale = false } = {}) {
    const wp = this._getActiveWeaponProfile(attacker);
    const arch = wp.archetype;
    let animDur = 0.36;
    let style = 'gladius_cut';
    let color = cmd === 'finish' ? '#ff6a4d' : '#fff1d0';

    if (arch === 'crowd_chair' || arch === 'crowd_club') {
      animDur = 0.42;
      style = 'axe_cleave';
      color = '#ffbb66';
    } else if (arch === 'crowd_sword') {
      animDur = 0.34;
      style = 'gladius_cut';
      color = '#f0f6ff';
    } else if (arch === 'unarmed') {
      animDur = 0.25;
      style = 'dagger_jab';
      color = '#f5e2c8';
    } else if (arch === 'spear') {
      animDur = 0.38;
      style = 'spear_thrust';
      color = forceImpale ? '#ffcf5c' : '#f0f6ff';
    } else if (arch === 'trident_net') {
      animDur = 0.38;
      style = 'trident_stab';
      color = '#9be8ff';
    } else if (arch === 'dual_sicae') {
      animDur = 0.28;
      style = 'sica_x';
      color = isOffhand ? '#ff917a' : '#ffdfcf';
    } else if (arch === 'daggers') {
      animDur = 0.26;
      style = 'dagger_jab';
      color = '#d9b8ff';
    }

    attacker.animState = 'strike';
    attacker.animTimer = animDur;
    attacker.animMaxTimer = animDur;
    attacker.strikeHand = hand;
    attacker.lastStrikeType = style;
    attacker.facing = Math.atan2(defender.y - attacker.y, defender.x - attacker.x);

    const isThrustStyle = style === 'spear_thrust' || style === 'trident_stab';
    const slashObj = {
      x: attacker.x + Math.cos(attacker.facing) * 16,
      y: attacker.y - 12 + Math.sin(attacker.facing) * 10,
      angle: attacker.facing,
      radius: wp.range * (isThrustStyle ? 0.92 : 0.85),
      color,
      style,
      hand,
      isThrust: isThrustStyle,
      isHeavy: wp.special === 'cleave_break' || arch === 'crowd_chair' || cmd === 'finish' || forceImpale,
      isCrit: false,
      timer: animDur * 0.9,
      maxTimer: animDur * 0.9,
    };
    this.slashArcs.push(slashObj);

    this._resolveHit(attacker, defender, cmd, { slashObj, isOffhand, dmgMult, forceImpale });
    this._checkCollateralChainHits(
      (attacker.x + defender.x) * 0.5,
      (attacker.y + defender.y) * 0.5 - 6,
      attacker,
      wp.damage * dmgMult
    );
  }

  _resolveHit(attacker, defender, cmd, { slashObj = null, isOffhand = false, dmgMult = 1.0, forceImpale = false } = {}) {
    if (defender.state !== 'alive') return;
    if (defender.rollTimer > 0 && !forceImpale) {
      this.floatingNumbers.push({ x: defender.x, y: defender.y - 38, text: t('floatDodge'), color: defender.rollTrailColor || '#c7a6ff', vy: -28, timer: 0.7, maxTimer: 0.7 });
      return;
    }
    const wp = this._getActiveWeaponProfile(attacker);
    const w = wp.isMain ? attacker.source.weapon : { archetype: wp.archetype, special: null, passiveId: null };
    const hitX = (attacker.x + defender.x) * 0.52;
    const hitY = (attacker.y + defender.y) * 0.5 - 12;
    const isHeavy = wp.special === 'cleave_break' || wp.archetype === 'crowd_chair' || cmd === 'finish' || forceImpale;
    const defCmd = defender.order?.command || 'attack';
    const dist = Math.hypot(defender.x - attacker.x, defender.y - attacker.y) || 1;

    // Fast-class reactive Dodge Roll (Velites, Dimachaerus, Retiarius in Light/Medium armor)
    if (this._canDodgeRoll(defender, forceImpale)) {
      const cfg = this._getRollConfig(defender);
      const agiBoost = Math.max(0, (defender.source.attrs?.agi || 10) - 10) * 0.008;
      const armorBoost = defender.source.armor?.armorClass === 'light' ? 0.06 : 0;
      const cmdBoost = (defCmd === 'defend' || defCmd === 'retreat') ? cfg.defendBonus : 0;
      const rollChance = Math.min(cfg.maxChance, cfg.baseChance + cmdBoost + armorBoost + agiBoost);
      if (Math.random() < rollChance) {
        let rollAng;
        if (cfg.style === 'kite') {
          rollAng = Math.atan2(defender.y - attacker.y, defender.x - attacker.x) + (Math.random() < 0.5 ? 0.45 : -0.45);
        } else {
          const sign = Math.random() < 0.5 ? 1 : -1;
          rollAng = attacker.facing + sign * 1.25;
          const probe = {
            x: defender.x + Math.cos(rollAng) * cfg.speed * cfg.duration * 0.75,
            y: defender.y + Math.sin(rollAng) * cfg.speed * cfg.duration * 0.75,
          };
          const probeDist = Math.hypot((probe.x - ARENA_CX) / (ARENA_RX - 24), (probe.y - ARENA_CY) / (ARENA_RY - 22));
          if (probeDist > 0.96) rollAng = attacker.facing - sign * 1.25;
        }
        this._startDodgeRoll(defender, rollAng, cfg, true);
        if (cfg.style === 'flank') {
          defender.attackCooldown = Math.min(defender.attackCooldown, 0.16);
        }
        return;
      }
    }

    // Block check
    const hasShield = this._unitHasShield(defender);
    let blockChance = defender.derived.blockChance + (defender.aegisTimer > 0 ? 28 : 0);
    if (!hasShield && (defender.source.weapon.archetype === 'gladius' || defender.source.weapon.archetype === 'spear' || defender.source.isBoss)) {
      blockChance = Math.max(4, blockChance - 22);
    }
    if (defCmd === 'defend') blockChance += 34;
    else if (defCmd === 'hold') blockChance += 18;
    else if (defCmd === 'finish') blockChance -= 25;
    if (wp.special === 'cleave_break') blockChance -= 18;
    if (this.ruleId === 'blood_sand') blockChance -= 20;

    // Murmillo Shield Wall aura for nearby allies (requires shield!)
    const shieldWallBuddy = this.units.find((ally) => (
      ally.team === defender.team
      && ally.state === 'alive'
      && ally.id !== defender.id
      && this._unitHasShield(ally)
      && ally.source.weapon.archetype === 'gladius'
      && (ally.order?.command === 'hold' || ally.order?.command === 'defend')
      && Math.hypot(ally.x - defender.x, ally.y - defender.y) <= 65
    ));
    if (shieldWallBuddy) blockChance += 15;

    if (this.ruleId === 'chained_pairs') {
      const chain = this.chains.find((c) => c.intact && c.kind === 'pair' && (c.aId === defender.id || c.bId === defender.id));
      if (chain) {
        const partnerId = chain.aId === defender.id ? chain.bId : chain.aId;
        const partner = this.units.find((u) => u.id === partnerId && u.state === 'alive');
        if (partner && Math.hypot(partner.x - defender.x, partner.y - defender.y) <= 135) {
          blockChance += 12;
        }
      }
    }

    // Retiarius weighted net completely disables blocking
    if (defender.rootedTimer > 0) blockChance = 0;

    let blockBypassMult = 1.0;
    if (blockChance > 0 && Math.random() * 100 < Math.max(4, blockChance)) {
      if (wp.isMain && wp.archetype === 'heavy_axe' && Math.random() < 0.5) {
        // Heavy Axe Guard Shatter: breaks right through the shield!
        blockBypassMult = 0.55;
        defender.staggerTimer = Math.max(defender.staggerTimer, 0.6);
        const pushed = this._clampInsideArena(defender.x + Math.cos(attacker.facing) * 16, defender.y + Math.sin(attacker.facing) * 16);
        defender.x = pushed.x;
        defender.y = pushed.y;
        audio.playSwordHit(true);
        this._spawnSparks(hitX, hitY, 14, attacker.facing);
        this.impactRings.push({ x: hitX, y: hitY, r: 6, maxR: 42, color: '#ff944d', timer: 0.28, maxTimer: 0.28 });
        this._triggerImpactFeel(6.2, 0.16, 0.04);
        this.floatingNumbers.push({ x: defender.x, y: defender.y - 52, text: t('floatGuardBreak'), color: '#ff9d52', vy: -32, timer: 1.0, maxTimer: 1.0 });
        if (hasShield && Math.random() < 0.42) {
          this._knockShieldLoose(defender, attacker.facing);
        }
      } else {
        defender.shieldRaiseTimer = 0.45;
        defender.animState = 'block';
        defender.animTimer = 0.32;
        defender.animMaxTimer = 0.32;
        defender.hitRecoilX = Math.cos(attacker.facing) * 5;
        defender.hitRecoilY = Math.sin(attacker.facing) * 3;
        audio.playShieldBlock();
        this._spawnSparks(hitX, hitY, 12, attacker.facing + Math.PI);
        this.hitFlashes.push({ x: hitX, y: hitY, color: '#b9dcff', core: '#ffffff', radius: 18, rays: 6, timer: 0.14, maxTimer: 0.14 });
        this.impactRings.push({ x: hitX, y: hitY, r: 6, maxR: 30, color: '#cfe6ff', timer: 0.22, maxTimer: 0.22 });
        this._triggerImpactFeel(2.4, 0.09, 0);
        this.floatingNumbers.push({ x: defender.x, y: defender.y - 36, text: t('floatBlock'), color: '#b9d4e8', vy: -26, timer: 0.85, maxTimer: 0.85 });

        // Parry-disarm chance against low-stamina attacker
        if (!attacker.source.isBeast && !attacker.disarmedWeapon && attacker.disarmImmuneTimer <= 0 && attacker.stamina < 28 && Math.random() < 0.14) {
          this._knockWeaponLoose(attacker, defender.facing);
        }

        // Murmillo Shield Slam on block (requires shield!)
        if (hasShield && defender.source.weapon.archetype === 'gladius') {
          const slamChance = (defCmd === 'defend' || defCmd === 'hold') ? 1.0 : 0.45;
          if (Math.random() < slamChance) {
            defender.shieldSlamTimer = 0.28;
            defender.facing = Math.atan2(attacker.y - defender.y, attacker.x - defender.x);
            const shoved = this._clampInsideArena(attacker.x + Math.cos(defender.facing) * 24, attacker.y + Math.sin(defender.facing) * 24);
            attacker.x = shoved.x;
            attacker.y = shoved.y;
            attacker.staggerTimer = Math.max(attacker.staggerTimer, 0.65);
            attacker.hp -= 6;
            defender.damageDealt += 6;
            this.shieldWaves.push({ x: defender.x, y: defender.y - 10, angle: defender.facing, r: 16, maxR: 48, timer: 0.24, maxTimer: 0.24 });
            this.impactRings.push({ x: attacker.x, y: attacker.y - 12, r: 6, maxR: 36, color: '#f2be5c', timer: 0.24, maxTimer: 0.24 });
            this._triggerImpactFeel(4.8, 0.15, 0.03);
            this.floatingNumbers.push({ x: attacker.x, y: attacker.y - 42, text: `${t('floatBashed')} -6`, color: '#f2be5c', vy: -28, timer: 0.9, maxTimer: 0.9 });
            if (attacker.state === 'alive' && Math.random() < 0.22) {
              if (this._unitHasShield(attacker) && Math.random() < 0.5) {
                this._knockShieldLoose(attacker, defender.facing);
              } else {
                this._knockWeaponLoose(attacker, defender.facing);
              }
            }
            if (attacker.hp <= 0) {
              this._downUnit(attacker, defender, t('struckDownBy', { name: defender.source.name }));
            }
          }
        }
        return;
      }
    }

    // Damage calculation (0.78 pacing factor for longer tactical clashes)
    let dmg = wp.damage * 0.78 * dmgMult * blockBypassMult * (0.88 + Math.random() * 0.24);
    if (this.ruleId === 'blood_sand') dmg *= 1.25;
    if (cmd === 'finish') dmg *= 1.32;
    if (defCmd === 'finish') dmg *= 1.25;
    if (attacker.furyTimer > 0) dmg *= 1.28;

    let isPackFrenzy = false;
    if (wp.special === 'pack_bleed') {
      const packBuddy = this.getLiving(attacker.team).some(
        (ally) => ally.id !== attacker.id && Math.hypot(ally.x - defender.x, ally.y - defender.y) <= 68
      );
      if (packBuddy) {
        dmg *= 1.25;
        isPackFrenzy = true;
        if (Math.random() < 0.35) audio.playBeastRoar('war_hound');
      }
    }

    let isBackstab = false;
    if (wp.isMain && wp.archetype === 'daggers') {
      const cosAng = (Math.cos(defender.facing) * (attacker.x - defender.x) + Math.sin(defender.facing) * (attacker.y - defender.y)) / dist;
      if (cosAng < -0.2 || defender.targetId !== attacker.id) {
        dmg *= 1.42;
        isBackstab = true;
        defender.staggerTimer = Math.max(defender.staggerTimer, 0.35);
      }
    }

    let isSkewer = false;
    if (wp.isMain && wp.archetype === 'trident_net' && defender.rootedTimer > 0) {
      isSkewer = true;
      defender.staggerTimer = Math.max(defender.staggerTimer, 0.45);
      const yanked = this._clampInsideArena(defender.x - Math.cos(attacker.facing) * 8, defender.y - Math.sin(attacker.facing) * 8);
      defender.x = yanked.x;
      defender.y = yanked.y;
    }

    if (w.passiveId === 'execute' && defender.hp / Math.max(1, defender.maxHp) < 0.45) dmg *= 1.35;

    let critChance = wp.critBonus + (cmd === 'finish' ? 12 : 0);
    const isCrit = Math.random() * 100 < critChance;
    if (isCrit) {
      dmg *= (this.ruleId === 'heavy_mist' ? 1.8 : 1.55);
      if (slashObj) {
        slashObj.isCrit = true;
        slashObj.color = '#ffcf5c';
      }
    }

    const mitigation = isSkewer ? 0 : wp.special === 'cleave_break' ? defender.derived.armorMitigation * 0.55 : defender.derived.armorMitigation;
    let finalDmg = Math.max(isOffhand ? 2 : 4, Math.round(dmg - mitigation * 0.48));
    if (defender.source.armor?.passiveId === 'unbroken' && defender.hp / Math.max(1, defender.maxHp) < 0.4) {
      finalDmg = Math.max(3, Math.round(finalDmg * 0.75));
    }
    if (defender.aegisTimer > 0) {
      finalDmg = Math.max(2, Math.round(finalDmg * 0.75));
    }

    defender.hp -= finalDmg;
    defender.flashTimer = isCrit ? 0.22 : 0.15;
    defender.animState = 'hurt';
    defender.animTimer = 0.22;
    defender.animMaxTimer = 0.22;
    const rMag = isCrit ? 11 : isHeavy ? 8 : 5;
    defender.hitRecoilX = Math.cos(attacker.facing) * rMag;
    defender.hitRecoilY = Math.sin(attacker.facing) * (rMag * 0.6);
    defender.hurtTilt = (Math.cos(attacker.facing) >= 0 ? 1 : -1) * (isCrit ? 0.34 : 0.2);
    attacker.damageDealt += finalDmg;

    // Legendary weapon passives
    if (w.passiveId === 'lifesteal' && attacker.state === 'alive') {
      const heal = Math.max(2, Math.round(finalDmg * 0.18));
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
      this.floatingNumbers.push({ x: attacker.x, y: attacker.y - 44, text: `+${heal}`, color: '#6ee684', vy: -26, timer: 0.75, maxTimer: 0.75 });
    }
    if (w.passiveId === 'thunder' && Math.random() < 0.25) {
      defender.staggerTimer = Math.max(defender.staggerTimer, 0.45);
      this._spawnSparks(defender.x, defender.y - 12, 8);
    }

    // Class Knockback / Pushback + Crowd Weapon impacts
    if (forceImpale) {
      defender.staggerTimer = Math.max(defender.staggerTimer, 0.75);
      const impaled = this._clampInsideArena(defender.x + Math.cos(attacker.facing) * 22, defender.y + Math.sin(attacker.facing) * 22);
      defender.x = impaled.x;
      defender.y = impaled.y;
    } else if (wp.isTemp && wp.temp?.kind === 'crowd_chair') {
      defender.staggerTimer = Math.max(defender.staggerTimer, wp.temp.staggerDur || 0.75);
      const pushed = this._clampInsideArena(defender.x + Math.cos(attacker.facing) * (wp.temp.knockback || 22), defender.y + Math.sin(attacker.facing) * (wp.temp.knockback || 22));
      defender.x = pushed.x;
      defender.y = pushed.y;
      audio.playWoodSmash();
      this._spawnWoodSplinters(hitX, hitY, 7);
    } else if (wp.isTemp && wp.temp?.kind === 'crowd_club') {
      if (Math.random() < (wp.temp.staggerChance || 0.42)) {
        defender.staggerTimer = Math.max(defender.staggerTimer, wp.temp.staggerDur || 0.5);
      }
      const pushed = this._clampInsideArena(defender.x + Math.cos(attacker.facing) * (wp.temp.knockback || 12), defender.y + Math.sin(attacker.facing) * (wp.temp.knockback || 12));
      defender.x = pushed.x;
      defender.y = pushed.y;
      audio.playWoodSmash();
    } else if (!isSkewer) {
      const kb = (wp.archetype === 'spear' && dist >= 54) ? 14 : (wp.special === 'cleave_break' || isCrit) ? 12 : 6;
      const pushed = this._clampInsideArena(defender.x + Math.cos(attacker.facing) * kb, defender.y + Math.sin(attacker.facing) * kb);
      defender.x = pushed.x;
      defender.y = pushed.y;
    }

    // Hit-triggered shield knock-loose & weapon disarm on heavy/crit/chair hits
    if (defender.hp > 0 && !defender.source.isBeast && (isCrit || isHeavy || wp.archetype === 'crowd_chair')) {
      const tiredBonus = defender.stamina < 25 ? 0.08 : 0;
      if (this._unitHasShield(defender)) {
        const sChance = (wp.archetype === 'crowd_chair' ? 0.34 : isCrit ? 0.22 : 0.15) + tiredBonus;
        if (Math.random() < sChance) this._knockShieldLoose(defender, attacker.facing);
      } else if (!defender.disarmedWeapon) {
        const wChance = (wp.archetype === 'crowd_chair' ? 0.28 : isCrit ? 0.22 : 0.12) + (defender.stamina < 28 ? 0.08 : 0);
        if (Math.random() < wChance) this._knockWeaponLoose(defender, attacker.facing);
      }
    }

    // Temp crowd weapon durability decrement
    if (wp.isTemp && attacker.tempWeapon) {
      attacker.tempWeapon.usesLeft -= 1;
      if (attacker.tempWeapon.usesLeft <= 0) {
        const wasChair = attacker.tempWeapon.kind === 'crowd_chair';
        attacker.tempWeapon = null;
        if (wasChair) {
          this._spawnWoodSplinters(hitX, hitY, 10);
          audio.playWoodSmash();
          this.floatingNumbers.push({ x: attacker.x, y: attacker.y - 46, text: t('floatChairSmashed'), color: '#ffbb66', isCrit: true, vy: -32, timer: 1.0, maxTimer: 1.0 });
          this.addLog(t('chairSmashLog', { name: attacker.source.name }), 'crowd');
        } else {
          this.floatingNumbers.push({ x: attacker.x, y: attacker.y - 44, text: t('floatWeaponBroke'), color: '#d8dee6', vy: -28, timer: 0.9, maxTimer: 0.9 });
        }
      }
    }

    // Stacking Bleed (Dimachaerus, Bestiarii beasts) & Spear Hold Brace
    const beastBleed = (wp.special === 'pounce_bleed' || wp.special === 'pack_bleed') && Math.random() < 0.4;
    if ((wp.special === 'bleed' && Math.random() < 0.5) || beastBleed || (this.ruleId === 'blood_sand' && Math.random() < 0.25)) {
      defender.bleedStacks = Math.min(3, (defender.bleedStacks || 0) + 1);
      defender.bleedTimer = 4.2;
      defender.bleedDps = 2.1 * defender.bleedStacks;
      const bleedTxt = defender.bleedStacks > 1 ? `${t('floatBleed')} ×${defender.bleedStacks}` : t('floatBleed');
      this.floatingNumbers.push({ x: defender.x, y: defender.y - 52, text: bleedTxt, color: '#e84848', vy: -26, timer: 0.9, maxTimer: 0.9 });
    }
    if (wp.special === 'brace_reach' && defCmd === 'attack' && attacker.order?.command === 'hold') {
      defender.staggerTimer = Math.max(defender.staggerTimer, 0.5);
    }

    if (forceImpale) {
      this.floatingNumbers.push({ x: defender.x, y: defender.y - 54, text: t('floatImpaled'), color: '#ffcf5c', vy: -32, timer: 0.95, maxTimer: 0.95 });
    } else if (isBackstab) {
      this.floatingNumbers.push({ x: defender.x, y: defender.y - 54, text: t('floatBackstab'), color: '#d58cff', vy: -32, timer: 0.95, maxTimer: 0.95 });
    } else if (isSkewer) {
      this.impactRings.push({ x: hitX, y: hitY, r: 5, maxR: 40, color: '#79d2de', timer: 0.26, maxTimer: 0.26 });
      this.floatingNumbers.push({ x: defender.x, y: defender.y - 54, text: t('floatSkewer'), color: '#79d2de', vy: -32, timer: 0.95, maxTimer: 0.95 });
    } else if (isPackFrenzy) {
      this.floatingNumbers.push({ x: attacker.x, y: attacker.y - 34, text: t('packFrenzyFloat'), color: '#f2be5c', vy: -26, timer: 0.75, maxTimer: 0.75 });
    }

    if (!wp.isTemp || !wp.temp?.isWood) {
      audio.playSwordHit(isCrit || wp.special === 'cleave_break' || forceImpale);
    }
    this.hitFlashes.push({
      x: hitX,
      y: hitY,
      color: isBackstab ? '#c86cff' : isCrit ? '#ffd45c' : '#ff4d3d',
      core: '#fff9e6',
      radius: isCrit ? 30 : isHeavy ? 22 : isOffhand ? 13 : 16,
      rays: isCrit ? 8 : isOffhand ? 4 : 5,
      timer: isCrit ? 0.18 : 0.13,
      maxTimer: isCrit ? 0.18 : 0.13,
    });
    this.impactRings.push({
      x: hitX,
      y: hitY,
      r: 5,
      maxR: isCrit ? 48 : isHeavy ? 34 : isOffhand ? 20 : 24,
      color: isCrit ? '#ffcf5c' : '#e33b2e',
      timer: isCrit ? 0.28 : 0.2,
      maxTimer: isCrit ? 0.28 : 0.2,
    });
    this._spawnBlood(defender.x, defender.y, isCrit ? 18 : isHeavy ? 13 : isOffhand ? 6 : 9, attacker.facing, isCrit ? 1.45 : isHeavy ? 1.2 : 1.0);
    if (isCrit || isHeavy) {
      this._spawnSparks(hitX, hitY, isCrit ? 12 : 6, attacker.facing);
    }
    this._triggerImpactFeel(isCrit ? 7.5 : isHeavy ? 4.5 : isOffhand ? 1.8 : 2.6, isCrit ? 0.2 : 0.11, isCrit ? 0.045 : isHeavy ? 0.025 : 0);
    this.floatingNumbers.push({
      x: defender.x + (Math.random() * 14 - 7),
      y: defender.y - (isOffhand ? 24 : 34),
      text: isCrit ? t('floatCrit', { dmg: finalDmg }) : `-${finalDmg}`,
      color: isCrit ? '#ffcf5c' : isOffhand ? '#ffa99e' : '#ff7a70',
      isCrit,
      vy: isCrit ? -48 : -34,
      timer: isCrit ? 1.15 : 0.95,
      maxTimer: isCrit ? 1.15 : 0.95,
    });

    if (isCrit && attacker.team === 'player') {
      this.stats.playerCrits += 1;
      const gain = this.ruleId === 'emperor_games' ? 9 : 6;
      this.crowdFavor = Math.min(100, this.crowdFavor + gain);
      audio.playCrowdReaction(0.55);
    }

    if (defender.hp <= 0) {
      this._downUnit(defender, attacker, t('struckDownBy', { name: attacker.source.name }));
    }
  }

  _downUnit(defender, killer, cause) {
    defender.hp = 0;
    defender.state = 'downed';
    defender.animState = 'downed';
    const killAng = killer ? killer.facing : null;
    this._spawnBlood(defender.x, defender.y, 26, killAng, 1.65);
    this.bloodDecals.push({
      x: defender.x,
      y: defender.y + 8,
      rx: 9,
      ry: 4.5,
      targetRx: 26 + Math.random() * 10,
      targetRy: 13 + Math.random() * 5,
      rot: Math.random() * Math.PI,
      alpha: 0.72,
      color: '#6b0a0a',
      growing: true,
    });
    if (this.bloodDecals.length > 220) this.bloodDecals.shift();
    this.impactRings.push({ x: defender.x, y: defender.y - 8, r: 8, maxR: 62, color: '#c91c1c', timer: 0.36, maxTimer: 0.36 });
    this.hitFlashes.push({ x: defender.x, y: defender.y - 12, color: '#ff3838', core: '#fff5e0', radius: 34, rays: 8, timer: 0.22, maxTimer: 0.22 });
    this._triggerImpactFeel(10.5, 0.28, 0.075);
    if (!defender.source.isBeast) {
      this.droppedGear.push({ x: defender.x + 14, y: defender.y + 8, angle: Math.random() * 3 });
    }
    audio.playDeathBell();

    // Break any iron chain attached to the fallen fighter
    if (this.chains.length) {
      this.chains.forEach((c) => {
        if (c.intact && (c.aId === defender.id || c.bId === defender.id)) {
          c.intact = false;
          this._spawnSparks(defender.x, defender.y - 8, 10);
          audio.playChainBreak();
        }
      });
    }

    if (killer) {
      killer.killsThisMatch += 1;
      if (killer.team === 'player') {
        this.stats.playerKills += 1;
        const killGain = this.ruleId === 'emperor_games' ? 21 : 14;
        this.crowdFavor = Math.min(100, this.crowdFavor + killGain);
        audio.playCrowdReaction(0.8);
      }
    }

    if (defender.team === 'enemy') {
      this.addLog(t('enemyFellLog', { name: defender.source.name, cause }), 'kill');
    } else {
      this.addLog(t('allyFellLog', { name: defender.source.name, cause }), 'defy');
      // Allies who love him react
      this.getLiving('player').forEach((ally) => {
        const aff = ally.source.relationships[defender.source.id] ?? 0;
        if (aff >= 35) {
          ally.morale = Math.min(100, ally.morale + 10);
          ally.speechBubble = { text: `NO! ${defender.source.name}!!`, color: '#ff8a75', timer: 2.5 };
        }
      });
    }
  }

  _concludeBattle(outcome) {
    this.finished = true;
    this.outcome = outcome;
    if (outcome === 'victory') {
      audio.playHorn();
      audio.playCrowdReaction(1.0);
      this.addLog(t('victoryLog'), 'crowd');
      const downedEnemies = this.units.filter((u) => u.team === 'enemy' && u.state !== 'alive');
      if (downedEnemies.length) {
        this.polliceVersoTarget = downedEnemies.find((e) => e.source.isBoss)
          || downedEnemies.find((e) => !e.source.isBeast)
          || null;
      }
    } else {
      audio.playDeathBell();
      this.addLog(t('defeatLog'), 'defy');
    }
  }

  _updateNetProjectiles(dt) {
    for (let i = this.netProjectiles.length - 1; i >= 0; i--) {
      const p = this.netProjectiles[i];
      p.progress += dt * 2.4;
      if (p.progress >= 1) {
        const target = this.units.find((u) => u.id === p.targetId && u.state === 'alive');
        if (target && Math.hypot(target.x - p.tx, target.y - p.ty) < 58) {
          target.rootedTimer = 3.2;
          this.floatingNumbers.push({ x: target.x, y: target.y - 38, text: t('floatNetted'), color: '#79d2de', timer: 1.1 });
        }
        this.netProjectiles.splice(i, 1);
      }
    }
  }

  _updateEffects(dt) {
    for (const c of this.chains) {
      if (c.flashTimer > 0) c.flashTimer = Math.max(0, c.flashTimer - dt);
    }
    for (const b of this.bloodDecals) {
      if (!b.growing) continue;
      const rate = Math.min(1, dt * 1.4);
      b.rx += (b.targetRx - b.rx) * rate;
      b.ry += (b.targetRy - b.ry) * rate;
      if (Math.abs(b.targetRx - b.rx) < 0.25) b.growing = false;
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.px = p.x;
      p.py = p.y;
      if (p.kind === 'mist') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const drag = Math.pow(0.08, dt);
        p.vx *= drag;
        p.vy = p.vy * drag - 8 * dt;
        p.size += 16 * dt;
      } else if (p.kind === 'blood') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += (p.gravity || 340) * dt;
        const drag = Math.pow(0.35, dt);
        p.vx *= drag;
        if (p.y >= p.groundY && p.vy > 0) {
          if (p.leavesDecal) {
            this.bloodDecals.push({
              x: p.x,
              y: p.groundY,
              rx: p.size * 1.4,
              ry: p.size * 0.75,
              rot: Math.random() * Math.PI,
              alpha: 0.45 + Math.random() * 0.2,
              color: '#7a0d0d',
            });
            if (this.bloodDecals.length > 220) this.bloodDecals.shift();
          }
          this.particles.splice(i, 1);
          continue;
        }
      } else if (p.kind === 'spark') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += (p.gravity || 240) * dt;
        const drag = Math.pow(0.18, dt);
        p.vx *= drag;
      } else if (p.kind === 'chain_shard') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 320 * dt;
        p.vx *= Math.pow(0.25, dt);
        p.rot += (p.vRot || 8) * dt;
        if (p.y >= p.groundY && p.vy > 0) {
          p.y = p.groundY;
          p.vy = -Math.abs(p.vy) * 0.35;
          p.vx *= 0.6;
        }
      } else if (p.kind === 'dust') {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const drag = Math.pow(0.08, dt);
        p.vx *= drag;
        p.vy = p.vy * drag - 10 * dt;
        p.size += 7.5 * dt;
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 120 * dt;
      }
      p.timer -= dt;
      if (p.timer <= 0) this.particles.splice(i, 1);
    }
    if (this.particles.length > 260) {
      this.particles.splice(0, this.particles.length - 260);
    }
    for (let i = this.slashArcs.length - 1; i >= 0; i--) {
      this.slashArcs[i].timer -= dt;
      if (this.slashArcs[i].timer <= 0) this.slashArcs.splice(i, 1);
    }
    for (let i = this.hitFlashes.length - 1; i >= 0; i--) {
      this.hitFlashes[i].timer -= dt;
      if (this.hitFlashes[i].timer <= 0) this.hitFlashes.splice(i, 1);
    }
    for (let i = this.impactRings.length - 1; i >= 0; i--) {
      this.impactRings[i].timer -= dt;
      if (this.impactRings[i].timer <= 0) this.impactRings.splice(i, 1);
    }
    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].timer -= dt;
      if (this.afterimages[i].timer <= 0) this.afterimages.splice(i, 1);
    }
    for (let i = this.shieldWaves.length - 1; i >= 0; i--) {
      this.shieldWaves[i].timer -= dt;
      if (this.shieldWaves[i].timer <= 0) this.shieldWaves.splice(i, 1);
    }
    for (let i = this.floatingNumbers.length - 1; i >= 0; i--) {
      const fn = this.floatingNumbers[i];
      fn.vy = (fn.vy ?? -28) * Math.pow(0.18, dt);
      fn.y += fn.vy * dt;
      fn.timer -= dt;
      if (fn.timer <= 0) this.floatingNumbers.splice(i, 1);
    }
  }

  _spawnBlood(x, y, count, dirAngle = null, intensity = 1) {
    const tones = ['#6e0a0a', '#8f1111', '#b81818', '#d42222'];
    this.bloodDecals.push({
      x: x + (Math.random() * 14 - 7),
      y: y + 8 + (Math.random() * 8 - 4),
      rx: (5 + Math.random() * 7) * Math.min(1.45, intensity),
      ry: (2.8 + Math.random() * 4) * Math.min(1.45, intensity),
      rot: dirAngle !== null ? dirAngle : Math.random() * Math.PI,
      alpha: 0.5 + Math.random() * 0.24,
      color: tones[Math.floor(Math.random() * 2)],
    });

    if (dirAngle !== null && intensity >= 0.9) {
      const satCount = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < satCount; i++) {
        const a = dirAngle + (Math.random() - 0.5) * 0.85;
        const d = (12 + Math.random() * 22) * intensity;
        this.bloodDecals.push({
          x: x + Math.cos(a) * d,
          y: y + 8 + Math.sin(a) * d * 0.55,
          rx: 3 + Math.random() * 5,
          ry: 1.8 + Math.random() * 3,
          rot: a,
          alpha: 0.4 + Math.random() * 0.25,
          color: tones[Math.floor(Math.random() * 3)],
        });
      }
    }
    while (this.bloodDecals.length > 220) this.bloodDecals.shift();

    // Crimson spray mist puffs
    const mistCount = intensity >= 1.2 ? 4 : intensity >= 0.8 ? 2 : 0;
    for (let i = 0; i < mistCount; i++) {
      const ang = dirAngle !== null ? dirAngle + (Math.random() - 0.5) * 1.2 : Math.random() * Math.PI * 2;
      const spd = (20 + Math.random() * 45) * intensity;
      const timer = 0.22 + Math.random() * 0.12;
      this.particles.push({
        kind: 'mist',
        x,
        y: y - 12,
        px: x,
        py: y - 12,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.6 - 12,
        size: 6 + Math.random() * 5,
        color: '#a81414',
        timer,
        maxTimer: timer,
      });
    }

    // Arterial droplets
    for (let i = 0; i < count; i++) {
      const isBack = dirAngle !== null && Math.random() < 0.2;
      const ang = dirAngle !== null
        ? (isBack ? dirAngle + Math.PI + (Math.random() - 0.5) * 1.2 : dirAngle + (Math.random() - 0.5) * 1.1)
        : Math.random() * Math.PI * 2;
      const spd = (70 + Math.random() * 135) * intensity * (isBack ? 0.45 : 1.0);
      const timer = 0.4 + Math.random() * 0.35;
      this.particles.push({
        kind: 'blood',
        x,
        y: y - 12,
        px: x,
        py: y - 12,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.65 - (45 + Math.random() * 55),
        groundY: y + 6 + Math.random() * 14,
        leavesDecal: Math.random() < 0.45,
        gravity: 340,
        color: tones[Math.floor(Math.random() * tones.length)],
        size: 2.0 + Math.random() * 2.8,
        timer,
        maxTimer: timer,
      });
    }
  }

  _spawnFootstepDust(u, dirX, dirY, perpX, perpY) {
    const isHeavy = u.source.armor?.armorClass === 'heavy' || u.source.isBoss;
    const count = isHeavy ? 3 : 2;
    const tones = ['#e2ca98', '#cca970', '#b38d54'];
    for (let i = 0; i < count; i++) {
      const timer = 0.34 + Math.random() * 0.18;
      this.particles.push({
        kind: 'dust',
        x: u.x + perpX - dirX * 5 + (Math.random() - 0.5) * 3,
        y: u.y + 11 + perpY + (Math.random() - 0.5) * 2,
        vx: -dirX * (16 + Math.random() * 18) + (Math.random() - 0.5) * 14,
        vy: -dirY * (6 + Math.random() * 8) - (10 + Math.random() * 14),
        color: tones[Math.floor(Math.random() * tones.length)],
        size: (isHeavy ? 3.0 : 2.4) + Math.random() * 1.8,
        timer,
        maxTimer: timer,
      });
    }
  }

  _spawnSparks(x, y, count, dirAngle = null) {
    for (let i = 0; i < count; i++) {
      const ang = dirAngle !== null
        ? dirAngle + (Math.random() - 0.5) * 1.5
        : Math.random() * Math.PI * 2;
      const spd = 95 + Math.random() * 155;
      const timer = 0.18 + Math.random() * 0.16;
      const r = Math.random();
      this.particles.push({
        kind: 'spark',
        x,
        y,
        px: x,
        py: y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd * 0.7 - 30 - Math.random() * 40,
        gravity: 240,
        color: r < 0.35 ? '#fff6d6' : r < 0.7 ? '#ffd066' : '#ff9933',
        size: 1.8 + Math.random() * 1.2,
        timer,
        maxTimer: timer,
      });
    }
  }

  _resolveCollisions() {
    const alive = this.units.filter((u) => u.state === 'alive');
    for (let i = 0; i < alive.length; i++) {
      for (let j = i + 1; j < alive.length; j++) {
        const a = alive[i];
        const b = alive[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 0.1;
        const minDist = 30;
        if (dist < minDist) {
          const push = (minDist - dist) * 0.5;
          a.x -= (dx / dist) * push;
          a.y -= (dy / dist) * push;
          b.x += (dx / dist) * push;
          b.y += (dy / dist) * push;
        }
      }
    }

    // Solid Pillar obstacle separation (ankle stone balls follow behind without blocking movement)
    if (this.arenaProps.length) {
      for (const prop of this.arenaProps) {
        if (prop.kind !== 'pillar') continue;
        const minDist = prop.r + 14;
        for (const u of alive) {
          const dx = u.x - prop.x;
          const dy = u.y - prop.y;
          const dist = Math.hypot(dx, dy) || 0.1;
          if (dist < minDist) {
            const push = minDist - dist;
            u.x += (dx / dist) * push;
            u.y += (dy / dist) * push;
          }
        }
      }
    }

    // Enforce Iron Chains tether constraints (pair, stone boulder drag, center pillar)
    if (this.chains.length) {
      for (const c of this.chains) {
        if (!c.intact) continue;
        const a = this.units.find((u) => u.id === c.aId && u.state === 'alive');
        if (!a) {
          c.intact = false;
          continue;
        }
        if (c.kind === 'pair') {
          const b = this.units.find((u) => u.id === c.bId && u.state === 'alive');
          if (!b) {
            c.intact = false;
            continue;
          }
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.1;
          if (dist > c.maxLen) {
            const pull = (dist - c.maxLen) * 0.5;
            a.x += (dx / dist) * pull;
            a.y += (dy / dist) * pull;
            b.x -= (dx / dist) * pull;
            b.y -= (dy / dist) * pull;
          }
        } else if (c.kind === 'stone') {
          const prop = this.arenaProps.find((p) => p.id === c.propId);
          if (!prop) continue;
          const dx = prop.x - a.x;
          const dy = prop.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.1;
          if (dist > c.maxLen) {
            const excess = dist - c.maxLen;
            a.x += (dx / dist) * excess * 0.05;
            a.y += (dy / dist) * excess * 0.05;
            const prevPx = prop.x;
            const prevPy = prop.y;
            const nextProp = this._clampInsideArena(
              prop.x - (dx / dist) * excess * 0.95,
              prop.y - (dy / dist) * excess * 0.95
            );
            prop.x = nextProp.x;
            prop.y = nextProp.y;
            prop.dragAccum = (prop.dragAccum || 0) + Math.hypot(prop.x - prevPx, prop.y - prevPy);
            if (prop.dragAccum >= 10) {
              prop.dragAccum = 0;
              this.particles.push({
                kind: 'dust',
                x: prop.x + (Math.random() - 0.5) * 6,
                y: prop.y + 8,
                vx: (Math.random() - 0.5) * 18,
                vy: -12 - Math.random() * 10,
                color: '#caa66c',
                size: 3.2,
                timer: 0.35,
                maxTimer: 0.35,
              });
            }
          }
        } else if (c.kind === 'pillar') {
          const prop = this.arenaProps.find((p) => p.id === c.propId);
          if (!prop) continue;
          const axY = prop.y - 16;
          const dx = prop.x - a.x;
          const dy = axY - a.y;
          const dist = Math.hypot(dx, dy) || 0.1;
          if (dist > c.maxLen) {
            const excess = dist - c.maxLen;
            a.x += (dx / dist) * excess;
            a.y += (dy / dist) * excess;
          }
        }
      }
    }

    // Clamp inside oval arena floor
    for (const u of alive) {
      const nx = (u.x - ARENA_CX) / (ARENA_RX - 22);
      const ny = (u.y - ARENA_CY) / (ARENA_RY - 20);
      const mag = Math.hypot(nx, ny);
      if (mag > 1) {
        u.x = ARENA_CX + (nx / mag) * (ARENA_RX - 22);
        u.y = ARENA_CY + (ny / mag) * (ARENA_RY - 20);
      }
    }
  }

  /**
   * Resolves post-battle injuries, scars, traumas, permanent deaths, XP, and relationship shifts.
   */
  resolveCampaignAftermath(state) {
    const reports = [];
    const alivePlayers = this.units.filter((u) => u.team === 'player');

    for (const u of alivePlayers) {
      const g = u.source;
      g.battles += 1;
      g.kills += u.killsThisMatch;
      g.attrs.exp += 2 + u.killsThisMatch;

      if (u.state === 'alive' || u.state === 'waiting') {
        const postHeal = this.outcome === 'victory' ? Math.round(g.maxHp * 0.12) : 0;
        g.hp = Math.min(g.maxHp, Math.max(8, Math.round(u.hp) + postHeal));
        g.morale = Math.min(100, g.morale + (this.outcome === 'victory' ? 8 : -10));
        if (u.state !== 'waiting') addFatigue(g, 16);
        if (u.killsThisMatch > 0) {
          addChronicle(g, `Slew ${u.killsThisMatch} foe${u.killsThisMatch > 1 ? 's' : ''} against ${this.school.name}.`);
        }
        reports.push({ name: g.name, status: t('statusSurvived'), detail: `${Math.round(g.hp)}/${g.maxHp} HP` });
      } else {
        // Death Save!
        addFatigue(g, 16);
        const saveRoll = Math.random() * 100;
        const surviveChance = Math.min(82, 40 + g.attrs.end * 2 + (this.outcome === 'victory' ? 18 : -18));
        if (saveRoll < surviveChance) {
          // Grievous survival: Scar + Injury + possible Trauma
          const inj = { ...INJURIES_CATALOG[Math.floor(Math.random() * INJURIES_CATALOG.length)] };
          if (!g.injuries.some((i) => i.id === inj.id)) g.injuries.push(inj);
          const scar = SCARS_CATALOG[Math.floor(Math.random() * SCARS_CATALOG.length)];
          if (!g.scars.includes(scar)) g.scars.push(scar);
          if (Math.random() < 0.38 && g.traumas.length === 0) {
            const tr = { ...TRAUMAS_CATALOG[Math.floor(Math.random() * TRAUMAS_CATALOG.length)] };
            g.traumas.push(tr);
          }
          g.hp = Math.max(6, Math.round(g.maxHp * 0.2));
          g.morale = Math.max(15, g.morale - 15);
          addChronicle(g, `Dragged bleeding from the sand with ${getInjuryName(inj)}.`);
          reports.push({ name: g.name, status: t('statusWounded'), detail: `${getInjuryName(inj)}, ${getScarName(scar)}` });
        } else {
          // Permanent Death
          g.alive = false;
          state.fallen.push({
            id: g.id,
            name: g.name,
            epithet: g.epithet,
            origin: g.origin,
            kills: g.kills,
            battles: g.battles,
            traits: g.traits,
            dayDied: state.day,
            cause: `Slain fighting ${this.school.name}`,
          });
          reports.push({ name: g.name, status: t('statusKia'), detail: t('detailFell', { kills: g.kills }) });
        }
      }
    }

    // Remove dead gladiators & transfer their gear back to Armory if victorious
    const deadIds = new Set(state.gladiators.filter((g) => !g.alive).map((g) => g.id));
    if (deadIds.size > 0) {
      state.gladiators.forEach((g) => {
        if (deadIds.has(g.id) && this.outcome === 'victory') {
          state.armory.push(g.weapon, g.armor);
        }
      });
      state.gladiators = state.gladiators.filter((g) => g.alive);
      // Survivors grieve
      state.gladiators.forEach((s) => {
        s.morale = Math.max(12, s.morale - 12 * deadIds.size);
      });
    }

    // Shared battle builds camaraderie
    if (this.outcome === 'victory' && state.gladiators.length >= 2) {
      for (let i = 0; i < state.gladiators.length; i++) {
        for (let j = i + 1; j < state.gladiators.length; j++) {
          adjustRelationship(state.gladiators[i], state.gladiators[j], 5);
        }
      }
    }

    return reports;
  }
}
