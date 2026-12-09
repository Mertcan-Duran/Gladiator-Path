/**
 * Personality-based tactical command obedience & defiance engine.
 * Computes transparent probabilities, live HUD forecasts, and personality barks.
 */
import { TRAITS } from '../data/traits.js';
import { getRelationshipInfo } from './gladiator.js';
import { t, getLang, getTraitLoc, getRelLoc } from '../data/i18n.js';

export const COMMANDS = [
  { id: 'attack', key: '1', label: 'ATTACK!', short: 'Charge & strike aggressively' },
  { id: 'defend', key: '2', label: 'DEFEND!', short: 'Raise shield, block & recover stamina' },
  { id: 'focus', key: '3', label: 'FOCUS!', short: 'Lock onto selected enemy target' },
  { id: 'retreat', key: '4', label: 'RETREAT!', short: 'Disengage & pull toward arena rim' },
  { id: 'protect', key: '5', label: 'PROTECT!', short: 'Shield & intercept for chosen ally' },
  { id: 'finish', key: '6', label: 'FINISH HIM!', short: 'All-out execution burst (-Defense)' },
  { id: 'hold', key: '7', label: 'HOLD!', short: 'Anchor position; brace vs chargers' },
];

export function getCommandLabel(cmdId) {
  if (cmdId === 'break_chain') return getLang() === 'tr' ? 'ZİNCİRİ KIR' : 'BREAK CHAIN';
  return t(`cmd_${cmdId}`);
}

export function evaluateObedience(unit, command, context = {}, executeRoll = true) {
  const g = unit.source;
  const reasons = [];
  let chance = 54;

  // 1. Discipline & Loyalty & Morale
  const effectiveDis = g.attrs.dis + (g.weapon?.bonusDis || 0) + (g.armor?.bonusDis || 0);
  const disMod = Math.round((effectiveDis - 10) * 2.5);
  if (disMod !== 0) {
    chance += disMod;
    reasons.push(`${t('reason_dis')} ${disMod >= 0 ? '+' : ''}${disMod}%`);
  }

  const loyMod = Math.round((g.loyalty - 55) * 0.45);
  if (Math.abs(loyMod) >= 2) {
    chance += loyMod;
    reasons.push(`${t('reason_loy')} ${loyMod >= 0 ? '+' : ''}${loyMod}%`);
  }

  const morMod = Math.round((unit.morale - 55) * 0.28);
  if (Math.abs(morMod) >= 2) {
    chance += morMod;
    reasons.push(`${t('reason_mor')} ${morMod >= 0 ? '+' : ''}${morMod}%`);
  }

  // 2. Personality Traits
  for (const tid of g.traits) {
    const tr = TRAITS[tid];
    if (!tr) continue;
    const tLoc = getTraitLoc(tr);
    const tMod = (tr.obedienceBase || 0) + (tr.cmdMods[command] || 0);
    if (tMod !== 0) {
      chance += tMod;
      reasons.push(`${tLoc.name} ${tMod >= 0 ? '+' : ''}${tMod}%`);
    }
  }

  // 3. Situational HP pressure
  const hpPct = unit.hp / Math.max(1, unit.maxHp);
  if (hpPct < 0.34) {
    const lovesBlood = g.traits.includes('bloodthirsty') || g.traits.includes('brave');
    if (command === 'retreat' || command === 'defend') {
      const m = lovesBlood ? -12 : 20;
      chance += m;
      reasons.push(`${t('reason_wounded')} ${m >= 0 ? '+' : ''}${m}%`);
    } else if (command === 'attack' || command === 'finish') {
      const m = lovesBlood ? 8 : -16;
      chance += m;
      reasons.push(`${t('reason_lowHp')} ${m >= 0 ? '+' : ''}${m}%`);
    }
  }

  // 4. Outnumbered pressure
  if ((context.nearbyEnemies || 0) >= 2) {
    if (command === 'hold') {
      chance -= 12;
      reasons.push(`${t('reason_outnumbered')} -12%`);
    } else if (command === 'retreat' || command === 'defend') {
      chance += 10;
      reasons.push(`${t('reason_outnumbered')} +10%`);
    }
  }

  // 5. Relationship check for PROTECT!
  if (command === 'protect' && context.protectTarget) {
    const relScore = g.relationships[context.protectTarget.source.id] ?? 0;
    const relInfo = getRelLoc(getRelationshipInfo(relScore));
    let relMod = 0;
    if (relScore >= 60) relMod = 28;
    else if (relScore >= 25) relMod = 12;
    else if (relScore <= -60) relMod = -42;
    else if (relScore <= -25) relMod = -24;
    if (relMod !== 0) {
      chance += relMod;
      reasons.push(`${relInfo.label} ${relMod >= 0 ? '+' : ''}${relMod}%`);
    }
  }

  // 6. Trauma & Shout spam
  if (g.traumas && g.traumas.some((t) => t.id === 'blood_dread')) {
    chance -= 12;
    reasons.push(`${t('reason_dread')} -12%`);
  }
  if ((context.recentOrders || 0) >= 3) {
    const spamPen = g.traits.includes('rebellious') ? -18 : -10;
    chance += spamPen;
    reasons.push(`${t('reason_spam')} ${spamPen}%`);
  }

  chance = Math.max(8, Math.min(97, Math.round(chance)));

  if (!executeRoll) {
    return { chance, reasons };
  }

  const obeyed = Math.random() * 100 < chance;
  if (obeyed) {
    const traitObj = TRAITS[g.traits[0]] || TRAITS.disciplined;
    const tLoc = getTraitLoc(traitObj);
    const bark = tLoc.obeyBarks[Math.floor(Math.random() * tLoc.obeyBarks.length)];
    return {
      obeyed: true,
      chance,
      reasons,
      bark,
      appliedCommand: command,
    };
  }

  // Defiance: pick autonomous behavior & matching bark
  const defianceBehavior = pickDefianceBehavior(g, command, unit);
  const bark = pickDefyBark(g, command);
  return {
    obeyed: false,
    chance,
    reasons,
    bark,
    appliedCommand: defianceBehavior,
  };
}

function pickDefianceBehavior(g, refusedCmd, unit) {
  const hpPct = unit.hp / Math.max(1, unit.maxHp);
  if (g.traits.includes('cowardly') || (g.traits.includes('cautious') && hpPct < 0.45)) {
    return refusedCmd === 'retreat' ? 'defend' : 'retreat';
  }
  if (g.traits.includes('bloodthirsty') || g.traits.includes('arrogant') || g.traits.includes('aggressive')) {
    return hpPct < 0.5 && refusedCmd === 'retreat' ? 'finish' : 'attack';
  }
  if (refusedCmd === 'protect') return 'attack';
  if (refusedCmd === 'hold') return 'attack';
  return 'attack';
}

function pickDefyBark(g, refusedCmd) {
  for (const tid of g.traits) {
    const tr = TRAITS[tid];
    if (!tr) continue;
    const tLoc = getTraitLoc(tr);
    const pool = tLoc.defyBarks[refusedCmd] || tLoc.defyBarks.default;
    if (pool && pool.length) {
      return pool[Math.floor(Math.random() * pool.length)];
    }
  }
  return 'I fight my own way!';
}
