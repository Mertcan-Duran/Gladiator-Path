/**
 * Weapons, armor classes, 5-tier rarities, bonus perks/passives, upgrades, and shop stock.
 */

export const RARITIES = {
  common: { id: 'common', label: 'Common', tierNum: 1, mult: 1.0, priceMult: 1.0, color: '#a89f91' },
  tempered: { id: 'tempered', label: 'Uncommon', tierNum: 2, mult: 1.18, priceMult: 1.5, color: '#5ec978' },
  masterwork: { id: 'masterwork', label: 'Rare', tierNum: 3, mult: 1.38, priceMult: 2.25, color: '#4eb8e6' },
  epic: { id: 'epic', label: 'Epic', tierNum: 4, mult: 1.58, priceMult: 3.1, color: '#c074f2' },
  relic: { id: 'relic', label: 'Legendary', tierNum: 5, mult: 1.80, priceMult: 4.2, color: '#f5c445' },
};

export const WEAPON_ARCHETYPES = {
  gladius: {
    archetype: 'gladius',
    classLabel: 'Murmillo',
    baseName: 'Gladius',
    damage: 14,
    speed: 1.15,
    range: 52,
    blockBonus: 14,
    critBonus: 6,
    staminaCost: 10,
    special: 'shield_bash',
    specialDesc: 'Tower shield frontliner; blocks trigger a knockback Shield Slam, and Defend/Hold projects a Shield Wall aura for nearby allies.',
    cost: 48,
  },
  dual_sicae: {
    archetype: 'dual_sicae',
    classLabel: 'Dimachaerus',
    baseName: 'Sica',
    damage: 11,
    speed: 1.55,
    range: 46,
    blockBonus: 3,
    critBonus: 14,
    staminaCost: 9,
    special: 'bleed',
    specialDesc: 'Twin curved blades; offhand Double-Flurry slash, 3× Bleeding, and Evasive Dodge Roll in Light/Medium armor.',
    cost: 58,
  },
  spear: {
    archetype: 'spear',
    classLabel: 'Hoplomachus',
    baseName: 'Hasta',
    damage: 15,
    speed: 0.98,
    range: 96,
    blockBonus: 10,
    critBonus: 8,
    staminaCost: 12,
    special: 'brace_reach',
    specialDesc: 'Longest reach polearm; pushes foes back at sweet-spot range, pokes behind allies, and Brace-Impales charging enemies.',
    cost: 54,
  },
  trident_net: {
    archetype: 'trident_net',
    classLabel: 'Retiarius',
    baseName: 'Trident',
    damage: 13,
    speed: 1.08,
    range: 84,
    blockBonus: 4,
    critBonus: 11,
    staminaCost: 11,
    special: 'net_cast',
    specialDesc: 'Kiting skirmisher; throws a weighted Net, steps back with Evasive Back-Roll (Light/Medium armor), and Hook-Skewers netted foes.',
    cost: 62,
  },
  heavy_axe: {
    archetype: 'heavy_axe',
    classLabel: 'Secutor Heavy',
    baseName: 'Dolabra',
    damage: 22,
    speed: 0.74,
    range: 64,
    blockBonus: 2,
    critBonus: 12,
    staminaCost: 17,
    special: 'cleave_break',
    specialDesc: 'Two-handed war axe; wide 130° AoE Cleave hits every foe in front and can Shatter shields through blocks.',
    cost: 68,
  },
  daggers: {
    archetype: 'daggers',
    classLabel: 'Velites',
    baseName: 'Pugio',
    damage: 10,
    speed: 1.72,
    range: 34,
    blockBonus: 2,
    critBonus: 22,
    staminaCost: 7,
    special: 'backstab',
    specialDesc: 'Point-blank assassin daggers; Flank Dash behind foes, Backstab stagger, and high-chance Agile Dodge Roll with i-frames.',
    cost: 44,
  },
};

export const ARMOR_CLASSES = {
  light: {
    armorClass: 'light',
    baseName: 'Galerus',
    defense: 4,
    hpBonus: 10,
    speedMod: 1.12,
    staminaMod: 1.14,
    helmetStyle: 'galerus',
    desc: 'Minimal bronze shoulder guard; maximum footwork and endurance.',
    cost: 34,
  },
  medium: {
    armorClass: 'medium',
    baseName: 'Lorica Squamata',
    defense: 9,
    hpBonus: 26,
    speedMod: 1.0,
    staminaMod: 1.0,
    helmetStyle: 'thraex',
    desc: 'Bronze scale harness and crested helm; reliable all-rounder.',
    cost: 56,
  },
  heavy: {
    armorClass: 'heavy',
    baseName: 'Lorica Segmentata',
    defense: 15,
    hpBonus: 46,
    speedMod: 0.86,
    staminaMod: 0.88,
    helmetStyle: 'murmillo',
    desc: 'Heavy banded iron plate and full visor; built to endure.',
    cost: 82,
  },
};

const MINOR_PERKS = ['minor_crit', 'minor_block', 'minor_hp'];
const RARE_PERKS = ['keen', 'swift', 'bulwark', 'stalwart', 'disciplined'];
const WEAPON_PASSIVES = ['lifesteal', 'execute', 'thunder'];
const ARMOR_PASSIVES = ['aegis', 'unbroken'];

let itemSeq = 1;
export function nextItemId(prefix = 'itm') {
  itemSeq += 1;
  return `${prefix}_${Date.now().toString(36)}_${itemSeq}`;
}

function rollPerk(rarity, slot, fixedPerkId = null, fixedPassiveId = null) {
  let perkId = fixedPerkId || null;
  let passiveId = fixedPassiveId || null;

  if (!perkId) {
    if (rarity === 'tempered') {
      perkId = MINOR_PERKS[Math.floor(Math.random() * MINOR_PERKS.length)];
    } else if (rarity === 'masterwork' || rarity === 'epic' || rarity === 'relic') {
      perkId = RARE_PERKS[Math.floor(Math.random() * RARE_PERKS.length)];
    }
  }
  if (!passiveId && rarity === 'relic') {
    const pool = slot === 'weapon' ? WEAPON_PASSIVES : ARMOR_PASSIVES;
    passiveId = pool[Math.floor(Math.random() * pool.length)];
  }
  return { perkId, passiveId };
}

function getPerkBonuses(perkId, rarity) {
  const isEpicOrBetter = rarity === 'epic' || rarity === 'relic';
  const bonuses = { dmg: 0, spdMult: 1, blk: 0, crit: 0, def: 0, hp: 0, dis: 0 };
  if (perkId === 'minor_crit') bonuses.crit += 5;
  if (perkId === 'minor_block') bonuses.blk += 5;
  if (perkId === 'minor_hp') bonuses.hp += 10;
  if (perkId === 'keen') bonuses.crit += isEpicOrBetter ? 14 : 10;
  if (perkId === 'swift') bonuses.spdMult = isEpicOrBetter ? 1.16 : 1.12;
  if (perkId === 'bulwark') bonuses.blk += isEpicOrBetter ? 14 : 10;
  if (perkId === 'stalwart') bonuses.hp += isEpicOrBetter ? 32 : 22;
  if (perkId === 'disciplined') bonuses.dis += isEpicOrBetter ? 3 : 2;
  if (isEpicOrBetter) {
    bonuses.dmg += rarity === 'relic' ? 5 : 4;
    bonuses.def += rarity === 'relic' ? 4 : 3;
    bonuses.hp += rarity === 'relic' ? 22 : 16;
  }
  return bonuses;
}

export function createWeapon(archetype = 'gladius', rarity = 'common', upgradeLevel = 0, preserve = {}) {
  const tpl = WEAPON_ARCHETYPES[archetype] || WEAPON_ARCHETYPES.gladius;
  const rar = RARITIES[rarity] || RARITIES.common;
  const upgMult = 1 + upgradeLevel * 0.18;
  const totalMult = rar.mult * upgMult;
  const { perkId, passiveId } = rollPerk(rar.id, 'weapon', preserve.perkId, preserve.passiveId);
  const b = getPerkBonuses(perkId, rar.id);

  return {
    id: nextItemId('wpn'),
    slot: 'weapon',
    archetype: tpl.archetype,
    classLabel: tpl.classLabel,
    rarity: rar.id,
    upgradeLevel,
    perkId,
    passiveId,
    bonusHp: b.hp,
    bonusDis: b.dis,
    name: `${rar.id === 'common' ? '' : rar.label + ' '}${tpl.baseName}${upgradeLevel > 0 ? ` +${upgradeLevel}` : ''}`.trim(),
    damage: Math.round(tpl.damage * totalMult + b.dmg),
    speed: Number((tpl.speed * (1 + (rar.mult - 1) * 0.25 + upgradeLevel * 0.04) * b.spdMult).toFixed(2)),
    range: tpl.range,
    blockBonus: Math.round(tpl.blockBonus * (1 + upgradeLevel * 0.12) + b.blk),
    critBonus: Math.round(tpl.critBonus + (rar.id === 'relic' ? 8 : rar.id === 'epic' ? 5 : rar.id === 'masterwork' ? 3 : 0) + b.crit),
    staminaCost: tpl.staminaCost,
    special: tpl.special,
    specialDesc: tpl.specialDesc,
    cost: Math.round(tpl.cost * rar.priceMult * (1 + upgradeLevel * 0.35)),
  };
}

export function createArmor(armorClass = 'medium', rarity = 'common', upgradeLevel = 0, preserve = {}) {
  const tpl = ARMOR_CLASSES[armorClass] || ARMOR_CLASSES.medium;
  const rar = RARITIES[rarity] || RARITIES.common;
  const upgMult = 1 + upgradeLevel * 0.2;
  const totalMult = rar.mult * upgMult;
  const { perkId, passiveId } = rollPerk(rar.id, 'armor', preserve.perkId, preserve.passiveId);
  const b = getPerkBonuses(perkId, rar.id);

  return {
    id: nextItemId('arm'),
    slot: 'armor',
    armorClass: tpl.armorClass,
    rarity: rar.id,
    upgradeLevel,
    perkId,
    passiveId,
    bonusBlock: b.blk + (passiveId === 'aegis' ? 15 : 0),
    bonusCrit: b.crit,
    bonusDis: b.dis,
    name: `${rar.id === 'common' ? '' : rar.label + ' '}${tpl.baseName}${upgradeLevel > 0 ? ` +${upgradeLevel}` : ''}`.trim(),
    defense: Math.round(tpl.defense * totalMult + b.def),
    hpBonus: Math.round(tpl.hpBonus * totalMult + b.hp),
    speedMod: Number((tpl.speedMod * (b.spdMult > 1 ? 1.06 : 1.0)).toFixed(2)),
    staminaMod: tpl.staminaMod,
    helmetStyle: rar.id === 'relic' ? 'imperial' : tpl.helmetStyle,
    desc: tpl.desc,
    cost: Math.round(tpl.cost * rar.priceMult * (1 + upgradeLevel * 0.35)),
  };
}

export function upgradeItem(item) {
  if (!item || item.upgradeLevel >= 3) return null;
  const preserve = { perkId: item.perkId, passiveId: item.passiveId };
  if (item.slot === 'weapon') {
    return createWeapon(item.archetype, item.rarity, item.upgradeLevel + 1, preserve);
  }
  return createArmor(item.armorClass, item.rarity, item.upgradeLevel + 1, preserve);
}

export function getUpgradeCost(item) {
  if (!item) return 999;
  return Math.round(28 + item.cost * 0.35 + item.upgradeLevel * 24);
}

export function generateShopStock(tier = 1) {
  const weaponKeys = Object.keys(WEAPON_ARCHETYPES);
  const armorKeys = Object.keys(ARMOR_CLASSES);
  const rollRarity = () => {
    const r = Math.random();
    if (tier >= 7 && r < 0.16) return 'relic';
    if (tier >= 4 && r < 0.28) return 'epic';
    if (tier >= 2 && r < 0.45) return 'masterwork';
    if (r < 0.65) return 'tempered';
    return 'common';
  };

  // Guarantee meaningful rarity variety even in early stages
  const guaranteedRarities = tier >= 7
    ? ['epic', 'masterwork', 'relic', 'tempered']
    : tier >= 4
      ? ['epic', 'masterwork', 'epic', 'tempered']
      : tier >= 2
        ? ['masterwork', 'tempered', 'masterwork', 'common']
        : ['tempered', 'masterwork', 'common', 'tempered'];

  const stock = [];
  for (let i = 0; i < 4; i++) {
    const arch = weaponKeys[Math.floor(Math.random() * weaponKeys.length)];
    const rar = guaranteedRarities[i] || rollRarity();
    stock.push(createWeapon(arch, rar, tier >= 6 && Math.random() < 0.3 ? 1 : 0));
  }
  for (let i = 0; i < 3; i++) {
    const cls = armorKeys[Math.floor(Math.random() * armorKeys.length)];
    const rar = i === 0 ? (tier >= 4 ? 'epic' : 'masterwork') : rollRarity();
    stock.push(createArmor(cls, rar, tier >= 6 && Math.random() < 0.3 ? 1 : 0));
  }
  return stock;
}

export function formatItemStats(item) {
  if (!item) return '';
  if (item.slot === 'weapon') {
    return `DMG ${item.damage} · SPD ${item.speed} · RNG ${item.range} · BLK +${item.blockBonus}% · CRIT +${item.critBonus}%`;
  }
  return `DEF ${item.defense} · HP +${item.hpBonus} · MOV ${Math.round(item.speedMod * 100)}%`;
}
