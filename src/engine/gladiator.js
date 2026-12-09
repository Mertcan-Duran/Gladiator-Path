/**
 * Gladiator creation, derived stats, combat styles, training drills,
 * injuries/scars/traumas, and pairwise relationships.
 */
import { TRAITS, pickRandomTraits } from '../data/traits.js';
import { createWeapon, createArmor, WEAPON_ARCHETYPES, ARMOR_CLASSES } from '../data/equipment.js';
import { GLADIATOR_NAMES, EPITHETS, ORIGINS } from '../data/names.js';
import { t, getDrillLoc, getInjuryName } from '../data/i18n.js';

let gladSeq = 1;

const SKIN_TONES = ['#d8a986', '#c68f66', '#9e6945', '#6e452b', '#e2b99b'];
const TUNIC_COLORS = ['#7c1f1f', '#8a5d24', '#315973', '#496338', '#5e3554'];

export const TRAINING_DRILLS = [
  {
    id: 'strength',
    name: 'Palus Heavy Strikes',
    desc: 'Hack weighted oak posts to build raw power.',
    effectText: '+1 STR, +1 EXP',
    fatigueCost: 22,
    apply(g) { g.attrs.str += 1; g.attrs.exp += 1; },
  },
  {
    id: 'endurance',
    name: 'Sand-Sack Marches',
    desc: 'Sprint weighted laps under the noon sun.',
    effectText: '+1 END, +5 Max HP',
    fatigueCost: 24,
    apply(g) { g.attrs.end += 1; g.maxHp += 5; g.hp = Math.min(g.maxHp, g.hp + 4); },
  },
  {
    id: 'weapon',
    name: 'Blade & Edge Mastery',
    desc: 'Refine timing, reach, and lethal openings.',
    effectText: '+1 STR or AGI, +2 EXP',
    fatigueCost: 20,
    apply(g) {
      if (Math.random() < 0.5) g.attrs.str += 1;
      else g.attrs.agi += 1;
      g.attrs.exp += 2;
    },
  },
  {
    id: 'defense',
    name: 'Scutum Wall Drills',
    desc: 'Absorb blunt strikes and lock shield stances.',
    effectText: '+1 DEF, +1 DIS',
    fatigueCost: 20,
    apply(g) { g.attrs.def += 1; g.attrs.dis += 1; },
  },
  {
    id: 'agility',
    name: 'Pit Footwork',
    desc: 'Evade weighted wooden pendulums in loose sand.',
    effectText: '+1 AGI, +1 INT',
    fatigueCost: 19,
    apply(g) { g.attrs.agi += 1; g.attrs.int += 1; },
  },
  {
    id: 'tactics',
    name: 'Doctore Chalkboard',
    desc: 'Study arena formations and command signals.',
    effectText: '+1 INT, +1 DIS, +4 Loyalty',
    fatigueCost: 12,
    apply(g) {
      g.attrs.int += 1;
      g.attrs.dis += 1;
      g.loyalty = Math.min(100, g.loyalty + 4);
    },
  },
  {
    id: 'sparring',
    name: 'Wooden Sparring',
    desc: 'Live bout with a chosen teammate. Builds skill & bonds.',
    effectText: '+2 EXP both, Bond +/-',
    fatigueCost: 24,
    requiresPartner: true,
    apply(g, partner) {
      g.attrs.exp += 2;
      if (partner) {
        partner.attrs.exp += 1;
        const delta = (g.traits.includes('bloodthirsty') || partner.traits.includes('rebellious')) ? -8 : 14;
        adjustRelationship(g, partner, delta);
        return delta >= 0
          ? `${g.name} and ${partner.name} sharped their steel together (+${delta} Affinity).`
          : `Sparring turned ugly between ${g.name} and ${partner.name} (${delta} Affinity)!`;
      }
      return '';
    },
  },
];

export const INJURIES_CATALOG = [
  { id: 'sprained_knee', name: 'Sprained Knee', agiMod: -3, strMod: 0, defMod: 0, days: 2 },
  { id: 'cracked_ribs', name: 'Cracked Ribs', agiMod: -1, strMod: -2, defMod: -2, days: 3 },
  { id: 'gashed_shoulder', name: 'Gashed Sword-Arm', agiMod: -1, strMod: -3, defMod: 0, days: 2 },
  { id: 'concussed', name: 'Ringing Skull', agiMod: -2, strMod: 0, defMod: -2, days: 2 },
];

export const TRAUMAS_CATALOG = [
  { id: 'blood_dread', name: 'Arena Dread', desc: 'Flashes of fallen brothers shake his nerve (-12 Obedience, -10 Morale cap).' },
  { id: 'shell_shock', name: 'Net-Phobia', desc: 'Freezes when flanked (-2 AGI, -1 DIS).' },
];

export const SCARS_CATALOG = [
  'Cheek Slash', 'Broken Nose', 'Brow Cleave', 'Shoulder Brand', 'Jaw Notch', 'Chest X-Scar',
];

export function createGladiator(opts = {}) {
  gladSeq += 1;
  const id = opts.id || `glad_${Date.now().toString(36)}_${gladSeq}`;
  const tier = opts.tier || 1;
  const usedNames = opts.usedNames || [];
  const namePool = GLADIATOR_NAMES.filter((n) => !usedNames.includes(n));
  const name = opts.name || (namePool.length ? namePool[Math.floor(Math.random() * namePool.length)] : GLADIATOR_NAMES[Math.floor(Math.random() * GLADIATOR_NAMES.length)]);
  const epithet = opts.epithet || EPITHETS[Math.floor(Math.random() * EPITHETS.length)];
  const origin = opts.origin || ORIGINS[Math.floor(Math.random() * ORIGINS.length)];

  const randStat = (base = 8, spread = 5) => Math.max(4, Math.min(20, base + Math.floor(Math.random() * spread) + Math.floor((tier - 1) * 0.9)));
  const boost = opts.statBoost || 0;

  const weaponKeys = Object.keys(WEAPON_ARCHETYPES);
  const armorKeys = Object.keys(ARMOR_CLASSES);
  const wpnArch = opts.weapon || weaponKeys[Math.floor(Math.random() * weaponKeys.length)];
  const armCls = opts.armor || armorKeys[Math.floor(Math.random() * armorKeys.length)];
  const rarity = opts.rarity || (tier >= 6 ? 'masterwork' : tier >= 3 ? 'tempered' : 'common');

  const weapon = createWeapon(wpnArch, rarity);
  const armor = createArmor(armCls, rarity);
  const traits = opts.traits || pickRandomTraits(2, opts.traitBias || []);

  const attrs = {
    str: randStat(8 + boost, 6),
    agi: randStat(8 + boost, 6),
    end: randStat(8 + boost, 6),
    def: randStat(7 + boost, 6),
    int: randStat(7 + boost, 6),
    dis: randStat(7 + boost, 7),
    agg: randStat(7 + boost, 7),
    exp: Math.max(0, (tier - 1) * 3 + Math.floor(Math.random() * 3)),
  };

  if (traits.includes('disciplined')) attrs.dis += 3;
  if (traits.includes('rebellious')) attrs.dis = Math.max(4, attrs.dis - 2);
  if (traits.includes('aggressive') || traits.includes('bloodthirsty')) attrs.agg += 3;
  if (traits.includes('tactical')) attrs.int += 2;

  const maxHp = Math.round((68 + attrs.end * 4.5 + armor.hpBonus) * (opts.hpMult || 1));
  const maxStamina = Math.round((70 + attrs.end * 3) * armor.staminaMod);

  const g = {
    id,
    name,
    epithet,
    origin,
    alive: true,
    isBoss: !!opts.isBoss,
    isFinalBoss: !!opts.isFinalBoss,
    visual: {
      skin: SKIN_TONES[Math.floor(Math.random() * SKIN_TONES.length)],
      tunic: opts.tunicColor || TUNIC_COLORS[Math.floor(Math.random() * TUNIC_COLORS.length)],
      beard: Math.random() < 0.6,
    },
    attrs,
    traits,
    weapon,
    armor,
    hp: maxHp,
    maxHp,
    stamina: maxStamina,
    maxStamina,
    morale: 68 + Math.floor(Math.random() * 18),
    loyalty: 58 + Math.floor(Math.random() * 22),
    fatigue: 0,
    injuries: [],
    scars: [],
    traumas: [],
    relationships: {},
    kills: 0,
    battles: 0,
    chronicle: [`Sold into the Ludus from ${origin}.`],
  };

  g.style = computeCombatStyle(g);
  return g;
}

export function createBeast(beastType = 'arena_lion', tier = 1) {
  gladSeq += 1;
  const isLion = beastType === 'arena_lion';
  const tBoost = Math.floor(Math.max(0, tier - 1) * 0.85);
  const lionNames = ['Leo Africanus', 'Rex Arenae', 'Sanguis Leo'];
  const houndNames = ['Cerberus', 'Lupus', 'Mordax', 'Canis Ferox'];
  const pool = isLion ? lionNames : houndNames;
  const name = pool[Math.floor(Math.random() * pool.length)];

  const weapon = isLion
    ? {
      id: `wpn_lion_${gladSeq}`,
      slot: 'weapon',
      archetype: 'lion_claws',
      classLabel: 'Arena Lion',
      name: 'Razor Claws',
      rarity: 'tempered',
      damage: 14 + Math.floor(tier * 0.7),
      speed: 1.15,
      range: 48,
      blockBonus: 0,
      critBonus: 14,
      staminaCost: 9,
      special: 'pounce_bleed',
    }
    : {
      id: `wpn_hound_${gladSeq}`,
      slot: 'weapon',
      archetype: 'hound_fangs',
      classLabel: 'War Hound',
      name: 'Iron Fangs',
      rarity: 'common',
      damage: 9 + Math.floor(tier * 0.5),
      speed: 1.56,
      range: 38,
      blockBonus: 0,
      critBonus: 15,
      staminaCost: 7,
      special: 'pack_bleed',
    };

  const armor = isLion
    ? {
      id: `arm_lion_${gladSeq}`,
      slot: 'armor',
      armorClass: 'light',
      name: 'Thick Hide',
      rarity: 'common',
      defense: 4 + Math.floor(tier * 0.4),
      hpBonus: 18 + tier * 5,
      speedMod: 1.12,
      staminaMod: 1.2,
      helmetStyle: 'galerus',
    }
    : {
      id: `arm_hound_${gladSeq}`,
      slot: 'armor',
      armorClass: 'light',
      name: 'Spiked Collar',
      rarity: 'common',
      defense: 2 + Math.floor(tier * 0.2),
      hpBonus: 4 + tier * 2,
      speedMod: 1.24,
      staminaMod: 1.25,
      helmetStyle: 'galerus',
    };

  const attrs = isLion
    ? { str: 10 + tBoost, agi: 11 + tBoost, end: 8 + tBoost, def: 5, int: 6, dis: 10, agg: 15, exp: tier * 2 }
    : { str: 8 + tBoost, agi: 13 + tBoost, end: 5 + Math.floor(tBoost * 0.7), def: 3, int: 5, dis: 9, agg: 14, exp: tier };

  const traits = isLion ? ['aggressive', 'bloodthirsty'] : ['aggressive', 'brave'];
  const g = {
    id: `beast_${Date.now().toString(36)}_${gladSeq}`,
    name,
    epithet: isLion ? 'Bestia' : 'Venator',
    origin: isLion ? 'Numidia' : 'Epirus',
    alive: true,
    isBoss: false,
    isFinalBoss: false,
    isBeast: true,
    beastType,
    visual: {
      skin: isLion ? '#c88c38' : '#5e4332',
      tunic: isLion ? '#7a3c14' : '#3d281d',
      beard: false,
    },
    attrs,
    traits,
    weapon,
    armor,
    hp: 100,
    maxHp: 100,
    stamina: 80,
    maxStamina: 80,
    morale: 88,
    loyalty: 80,
    fatigue: 0,
    injuries: [],
    scars: [],
    traumas: [],
    relationships: {},
    kills: 0,
    battles: 0,
    chronicle: [],
  };
  const d = computeDerivedStats(g);
  g.maxHp = d.maxHp;
  g.hp = d.maxHp;
  g.maxStamina = d.maxStamina;
  g.stamina = d.maxStamina;
  g.style = d.style;
  return g;
}

export function initRelationships(gladiators) {
  for (let i = 0; i < gladiators.length; i++) {
    for (let j = i + 1; j < gladiators.length; j++) {
      const a = gladiators[i];
      const b = gladiators[j];
      if (a.relationships[b.id] === undefined) {
        let base = Math.floor(Math.random() * 44) - 18; // -18..+25
        if (a.origin === b.origin) base += 14;
        if (a.traits.includes('arrogant') && b.traits.includes('arrogant')) base -= 16;
        if (a.traits.includes('loyal') && b.traits.includes('loyal')) base += 12;
        a.relationships[b.id] = base;
        b.relationships[a.id] = base;
      }
    }
  }
}

export function adjustRelationship(a, b, delta) {
  if (!a || !b || a.id === b.id) return;
  const curA = a.relationships[b.id] ?? 0;
  const curB = b.relationships[a.id] ?? 0;
  a.relationships[b.id] = Math.max(-100, Math.min(100, curA + delta));
  b.relationships[a.id] = Math.max(-100, Math.min(100, curB + delta));
}

export function getRelationshipInfo(score = 0) {
  if (score >= 60) return { label: 'Sworn Brothers', color: '#7ce38f', effect: '+28% Protect obedience & rescues in combat' };
  if (score >= 25) return { label: 'Companions', color: '#8cc7a8', effect: '+12% Protect obedience' };
  if (score > -25) return { label: 'Neutral', color: '#a89f91', effect: 'No modifier' };
  if (score > -60) return { label: 'Rivals', color: '#eb9b4b', effect: '-25% Protect obedience' };
  return { label: 'Bitter Enemies', color: '#eb5757', effect: '-45% Protect obedience; may refuse aid' };
}

export function computeCombatStyle(g) {
  const { str, agi, def, int: intl, agg, exp } = g.attrs;
  if (exp < 2) return 'Pit Recruit';
  if (def >= str && def >= agi && g.armor.armorClass === 'heavy') return 'Iron Wall';
  if (agg >= 13 || g.traits.includes('bloodthirsty')) return 'Blood Reaper';
  if (intl >= 12 || g.traits.includes('tactical')) return 'Arena Tactician';
  if (agi >= str && agi >= 11) return 'Agile Duelist';
  if (str >= 13) return 'Titan Breaker';
  return 'Seasoned Veteran';
}

export function computeDerivedStats(g) {
  let str = g.attrs.str;
  let agi = g.attrs.agi;
  let def = g.attrs.def;
  let dis = g.attrs.dis + (g.weapon?.bonusDis || 0) + (g.armor?.bonusDis || 0);

  for (const inj of g.injuries) {
    str = Math.max(2, str + (inj.strMod || 0));
    agi = Math.max(2, agi + (inj.agiMod || 0));
    def = Math.max(1, def + (inj.defMod || 0));
  }
  if (g.traumas.some((t) => t.id === 'shell_shock')) {
    agi = Math.max(2, agi - 2);
    dis = Math.max(2, dis - 1);
  }
  const fatigueMult = getFatigueTier(g.fatigue).statMult;

  const style = computeCombatStyle(g);
  const styleBonus = {
    damage: style === 'Titan Breaker' || style === 'Blood Reaper' ? 3 : 0,
    block: style === 'Iron Wall' ? 8 : 0,
    crit: style === 'Agile Duelist' || style === 'Arena Tactician' ? 6 : 0,
  };

  const maxHp = Math.round(68 + g.attrs.end * 4.5 + g.armor.hpBonus + (g.weapon?.bonusHp || 0));
  const maxStamina = Math.round((70 + g.attrs.end * 3) * g.armor.staminaMod);

  return {
    str,
    agi,
    def,
    dis,
    style,
    maxHp,
    maxStamina,
    damage: Math.round((g.weapon.damage + str * 0.85 + styleBonus.damage) * fatigueMult),
    attackSpeed: Number((g.weapon.speed * (0.68 + agi * 0.011) * fatigueMult).toFixed(2)),
    moveSpeed: Math.round((54 + agi * 2.1) * g.armor.speedMod * fatigueMult),
    armorMitigation: Math.round(g.armor.defense + def * 0.45),
    blockChance: Math.min(68, Math.round(8 + def * 1.4 + g.weapon.blockBonus + (g.armor?.bonusBlock || 0) + styleBonus.block)),
    critChance: Math.min(60, Math.round(4 + agi * 0.7 + g.weapon.critBonus + (g.armor?.bonusCrit || 0) + styleBonus.crit)),
  };
}

export function addChronicle(g, text) {
  g.chronicle.unshift(text);
  if (g.chronicle.length > 24) g.chronicle.length = 24;
}

export const MAX_FATIGUE = 125;

export function getFatigueTier(ftg = 0) {
  if (ftg > 100) return { id: 'overworked', statMult: 0.70, moraleLoss: 12, hpRisk: true };
  if (ftg >= 90) return { id: 'exhausted_hi', statMult: 0.78, moraleLoss: 9, hpRisk: false };
  if (ftg >= 80) return { id: 'exhausted', statMult: 0.88, moraleLoss: 7, hpRisk: false };
  if (ftg >= 60) return { id: 'weary', statMult: 1.0, moraleLoss: 5, hpRisk: false };
  return { id: 'fresh', statMult: 1.0, moraleLoss: 0, hpRisk: false };
}

export function addFatigue(g, amount) {
  g.fatigue = Math.min(MAX_FATIGUE, Math.max(0, (g.fatigue || 0) + amount));
  if (amount > 0) {
    if (g.fatigue > 100) {
      const strainDmg = Math.min(18, Math.round(6 + (g.fatigue - 100) * 0.5));
      g.hp = Math.max(5, g.hp - strainDmg);
      g.morale = Math.max(10, g.morale - 12);
      return { hpLoss: strainDmg, moraleLoss: 12 };
    }
    if (g.fatigue >= 80) {
      const mLoss = g.fatigue >= 90 ? 9 : 7;
      g.morale = Math.max(10, g.morale - mLoss);
      return { hpLoss: 0, moraleLoss: mLoss };
    }
    if (g.fatigue >= 60) {
      g.morale = Math.max(10, g.morale - 5);
      return { hpLoss: 0, moraleLoss: 5 };
    }
  }
  return { hpLoss: 0, moraleLoss: 0 };
}

export function applyTraining(g, drillId, partner = null) {
  const drill = TRAINING_DRILLS.find((d) => d.id === drillId);
  if (!drill) return { ok: false, message: 'Unknown drill.' };
  const extraMsg = drill.apply(g, partner) || '';
  const ftgRes = addFatigue(g, drill.fatigueCost);
  g.style = computeCombatStyle(g);

  // Sync maxHp
  const derived = computeDerivedStats(g);
  g.maxHp = derived.maxHp;
  g.maxStamina = derived.maxStamina;
  g.hp = Math.min(g.maxHp, g.hp);

  const drillLoc = getDrillLoc(drill);
  const strainWarning = ftgRes.hpLoss > 0 ? t('overworkStrainShort', { dmg: ftgRes.hpLoss }) : '';
  const injuryWarning = (g.fatigue >= 80 && Math.random() < (g.fatigue - 72) / 100)
    ? (() => {
      const inj = { ...INJURIES_CATALOG[Math.floor(Math.random() * INJURIES_CATALOG.length)] };
      if (!g.injuries.some((i) => i.id === inj.id)) {
        g.injuries.push(inj);
        g.hp = Math.max(10, g.hp - 12);
        addChronicle(g, `Suffered ${getInjuryName(inj)} from grueling drills.`);
        return ` ⚠️ ${getInjuryName(inj)}!`;
      }
      return '';
    })()
    : '';

  if (!injuryWarning) {
    addChronicle(g, `${drillLoc.name} (${drillLoc.effectText})`);
  }

  return {
    ok: true,
    message: `${g.name}: ${drillLoc.name} (${drillLoc.effectText}). ${extraMsg}${strainWarning}${injuryWarning}`.trim(),
  };
}

export function restGladiator(g) {
  g.fatigue = Math.max(0, g.fatigue - 45);
  g.hp = Math.min(g.maxHp, g.hp + Math.round(g.maxHp * 0.35));
  g.morale = Math.min(100, g.morale + 8);
  if (g.injuries.length > 0) {
    g.injuries.forEach((inj) => { inj.days -= 1; });
    g.injuries = g.injuries.filter((inj) => inj.days > 0);
  }
  addChronicle(g, 'Rested in the Ludus barracks, recovering strength.');
}

export function advanceDayForRoster(state) {
  state.day += 1;
  const alive = state.gladiators.filter((g) => g.alive);
  const foodNeeded = alive.length;
  const hasFood = state.resources.food >= foodNeeded;
  if (hasFood) {
    state.resources.food -= foodNeeded;
  } else {
    state.resources.food = 0;
  }

  const notes = [];
  for (const g of alive) {
    if (g.fatigue > 100) {
      const dmg = Math.min(16, Math.round(6 + (g.fatigue - 100) * 0.45));
      g.hp = Math.max(5, g.hp - dmg);
      g.morale = Math.max(10, g.morale - 10);
      notes.push(t('overworkDmgNote', { name: g.name, val: Math.round(g.fatigue), dmg }));
    } else if (g.fatigue >= 80) {
      g.morale = Math.max(10, g.morale - 7);
    } else if (g.fatigue >= 60) {
      g.morale = Math.max(10, g.morale - 4);
    }

    g.fatigue = Math.max(0, g.fatigue - 12);
    if (!hasFood) {
      g.morale = Math.max(10, g.morale - 10);
      g.loyalty = Math.max(10, g.loyalty - 6);
      g.hp = Math.max(8, g.hp - 6);
    } else {
      g.hp = Math.min(g.maxHp, g.hp + 6);
    }

    // Tick injury recovery
    if (g.injuries.length > 0) {
      g.injuries.forEach((inj) => { inj.days -= 1; });
      const healed = g.injuries.filter((inj) => inj.days <= 0);
      g.injuries = g.injuries.filter((inj) => inj.days > 0);
      healed.forEach((inj) => {
        const injName = getInjuryName(inj);
        notes.push(t('healedNote', { name: g.name, injury: injName }));
        addChronicle(g, injName);
      });
    }
    const derived = computeDerivedStats(g);
    g.maxHp = derived.maxHp;
    g.maxStamina = derived.maxStamina;
    g.style = derived.style;
  }

  if (!hasFood && alive.length > 0) {
    notes.push(t('starvationNote'));
  }
  return notes;
}

export function equipItemOnGladiator(gladiator, item, armory) {
  if (!gladiator || !item) return;
  const idx = armory.findIndex((i) => i.id === item.id);
  if (idx !== -1) armory.splice(idx, 1);

  if (item.slot === 'weapon') {
    if (gladiator.weapon) armory.push(gladiator.weapon);
    gladiator.weapon = item;
  } else if (item.slot === 'armor') {
    if (gladiator.armor) armory.push(gladiator.armor);
    gladiator.armor = item;
  }
  const derived = computeDerivedStats(gladiator);
  const ratio = gladiator.hp / Math.max(1, gladiator.maxHp);
  gladiator.maxHp = derived.maxHp;
  gladiator.maxStamina = derived.maxStamina;
  gladiator.hp = Math.max(1, Math.min(gladiator.maxHp, Math.round(gladiator.maxHp * ratio)));
  gladiator.style = derived.style;
}
