/**
 * Structured, player-friendly 12-stage branching DAG campaign map generator.
 * Guarantees early growth/support nodes, no early-game Elite spikes (Elites start at Stage 4+),
 * distinct match rules per tier, and reliable 2-choice forward paths without crossings.
 */
import { ENEMY_SCHOOLS, BOSS_ENCOUNTERS } from '../data/names.js';
import { pickRandomRule } from '../data/rules.js';

export const NODE_META = {
  start: { icon: '🏛️', label: 'Ludus Gate', desc: 'Your gladiator school departs along the Appian Way.' },
  arena: { icon: '⚔️', label: 'Arena Bout', desc: 'Standard sand match against a rival Ludus. Earns Coin & Gloria.' },
  elite: { icon: '💀', label: 'Elite Pit', desc: 'Stage-scaled champions with tempered/masterwork spoils and high Gloria.' },
  market: { icon: '⚖️', label: 'Forum Market', desc: 'Buy weapons, armor, and food rations, or sell loot.' },
  blacksmith: { icon: '⚒️', label: 'Faber Forge', desc: 'Temper and upgrade existing weapons and armor (+1 to +3).' },
  medicus: { icon: '♨️', label: 'Roman Bathhouse', desc: 'Free mineral soak, discounted surgery, and Asclepius blessings.' },
  recruit: { icon: '⛓️', label: 'Slave Market', desc: 'Inspect and purchase new gladiators to bolster your roster.' },
  training: { icon: '🛡️', label: 'Campus Grounds', desc: 'High-intensity squad drills with bonus attribute gains.' },
  event: { icon: '📜', label: 'Road Encounter', desc: 'Unpredictable Roman intrigue, bargains, or dilemmas.' },
  gamble: { icon: '🎲', label: 'Tali & Pit Wagers', desc: 'Risk Coin on Roman knucklebones or side-pit champions.' },
  boss: { icon: '👑', label: 'Colosseum Finals', desc: 'Face Spiculus Invictus before the Emperor for ultimate victory.' },
};

function pickOne(pool) {
  return pool[Math.floor(Math.random() * pool.length)];
}

function buildTierBlueprint(t) {
  switch (t) {
    case 0: return ['start'];
    case 1: return ['arena', 'market', 'training'];
    case 2: return ['arena', 'recruit', pickOne(['blacksmith', 'training']), pickOne(['medicus', 'event'])];
    case 3: return ['arena', 'blacksmith', 'medicus'];
    case 4: return ['elite', 'arena', pickOne(['market', 'gamble']), pickOne(['recruit', 'training'])];
    case 5: return ['midboss', 'arena', 'medicus'];
    case 6: return ['arena', 'medicus', 'market', pickOne(['event', 'gamble'])];
    case 7: return ['elite', 'blacksmith', pickOne(['arena', 'training'])];
    case 8: return ['arena', pickOne(['recruit', 'training']), 'medicus', pickOne(['market', 'event'])];
    case 9: return ['elite', 'arena', pickOne(['blacksmith', 'gamble'])];
    case 10: return ['elite', 'arena', 'medicus', pickOne(['training', 'market'])];
    case 11: return ['blacksmith', 'medicus', 'market'];
    case 12: return ['boss'];
    default: return ['arena', 'market', 'medicus'];
  }
}

export function generateCampaignMap() {
  const totalTiers = 13; // 0..12 (12 campaign stages)
  const tiers = [];
  const nodes = {};

  // Vertical coordinate grid (bottom T0 -> top T12) inside parchment board
  const yBottom = 1320;
  const ySpan = 1240;

  for (let t = 0; t < totalTiers; t++) {
    const laneTypes = buildTierBlueprint(t);
    const count = laneTypes.length;
    const tierNodes = [];
    const y = Math.round(yBottom - (t / (totalTiers - 1)) * ySpan);
    const usedRulesThisTier = [];
    const usedSchoolsThisTier = new Set();

    const arenaDanger = t <= 2 ? 1 : t <= 5 ? 2 : t <= 8 ? 3 : 4;

    for (let lane = 0; lane < count; lane++) {
      const x = count === 1
        ? 310
        : Math.round(115 + (lane / (count - 1)) * 390);

      const rawType = laneTypes[lane];
      let type = rawType === 'midboss' ? 'elite' : rawType;
      let title = 'Provincial Arena';
      let subtitle = '';
      let danger = 0;
      let rewardHint = '+Coin, +Gloria';
      let school = null;
      let isMidBoss = rawType === 'midboss';

      if (t === 0) {
        type = 'start';
        title = 'Ludus Gate';
        subtitle = 'Journey Begins';
        danger = 0;
        rewardHint = 'Choose your opening path';
      } else if (type === 'boss') {
        title = 'Flavian Colosseum';
        subtitle = BOSS_ENCOUNTERS.finalBoss.subtitle;
        danger = 5;
        rewardHint = 'Imperial Triumph';
        school = BOSS_ENCOUNTERS.finalBoss;
      } else if (isMidBoss) {
        title = 'Bellator’s Pit';
        subtitle = 'Stage V Champion';
        danger = 3;
        rewardHint = 'Rare Gear + 160 Coin';
        school = BOSS_ENCOUNTERS.midBoss;
      } else {
        const meta = NODE_META[type];
        title = meta.label;
        subtitle = `Stage ${t}`;
        if (type === 'arena' || type === 'elite') {
          const availSchools = ENEMY_SCHOOLS.filter((s) => !usedSchoolsThisTier.has(s.id));
          const pool = availSchools.length ? availSchools : ENEMY_SCHOOLS;
          school = pool[Math.floor(Math.random() * pool.length)];
          usedSchoolsThisTier.add(school.id);
          title = type === 'elite' ? `Elite: ${school.name}` : school.name;
          subtitle = school.subtitle;
          danger = type === 'elite' ? Math.min(5, arenaDanger + 1) : arenaDanger;
          rewardHint = type === 'elite' ? 'High Coin + Rare Gear' : 'Coin + EXP + Gloria';
        } else if (type === 'market') {
          rewardHint = 'Gear & Rations';
        } else if (type === 'blacksmith') {
          rewardHint = 'Upgrade Weapons/Armor';
        } else if (type === 'medicus') {
          rewardHint = 'Free Soak & Surgery';
        } else if (type === 'recruit') {
          rewardHint = 'Hire New Gladiators';
        } else if (type === 'training') {
          rewardHint = 'Squad Attribute Drills';
          danger = 1;
        } else if (type === 'gamble') {
          rewardHint = 'High-Risk Coin';
          danger = 1;
        } else {
          rewardHint = 'Mystery Encounter';
          danger = 1;
        }
      }

      const id = `n_${t}_${lane}`;
      const isBattle = type === 'arena' || type === 'elite' || type === 'boss';
      let ruleId = null;
      if (isBattle) {
        ruleId = pickRandomRule(isMidBoss ? 'midboss' : type, t, usedRulesThisTier);
        usedRulesThisTier.push(ruleId);
      }

      const node = {
        id,
        tier: t,
        lane,
        x,
        y,
        type,
        title,
        subtitle,
        danger,
        rewardHint,
        schoolId: school?.id || null,
        ruleId,
        isMidBoss,
        nextIds: [],
        visited: t === 0,
        cleared: t === 0,
      };
      nodes[id] = node;
      tierNodes.push(node);
    }
    tiers.push(tierNodes);
  }

  // Connect tiers with guaranteed 2-choice forward branching and zero spaghetti crossings
  for (let t = 0; t < totalTiers - 1; t++) {
    const cur = tiers[t];
    const nxt = tiers[t + 1];
    const inDegree = new Map(nxt.map((n) => [n.id, 0]));

    for (let i = 0; i < cur.length; i++) {
      const node = cur[i];
      if (cur.length === 1) {
        nxt.forEach((m) => {
          node.nextIds.push(m.id);
          inDegree.set(m.id, (inDegree.get(m.id) || 0) + 1);
        });
      } else if (nxt.length === 1) {
        node.nextIds.push(nxt[0].id);
        inDegree.set(nxt[0].id, (inDegree.get(nxt[0].id) || 0) + 1);
      } else {
        const ratio = i / Math.max(1, cur.length - 1);
        const targetFloat = ratio * (nxt.length - 1);
        const lo = Math.floor(targetFloat);
        const hi = Math.ceil(targetFloat);
        const candidates = [];
        if (lo !== hi) {
          candidates.push(lo, hi);
        } else {
          candidates.push(lo);
          if (lo + 1 < nxt.length && (lo === 0 || i < cur.length - 1)) {
            candidates.push(lo + 1);
          } else if (lo - 1 >= 0) {
            candidates.push(lo - 1);
          }
        }
        candidates.forEach((idx) => {
          const targetId = nxt[idx].id;
          if (!node.nextIds.includes(targetId)) {
            node.nextIds.push(targetId);
            inDegree.set(targetId, (inDegree.get(targetId) || 0) + 1);
          }
        });
      }
    }

    // Ensure every node in next tier has at least 1 incoming edge
    for (let j = 0; j < nxt.length; j++) {
      if ((inDegree.get(nxt[j].id) || 0) === 0) {
        const nearestIdx = Math.min(cur.length - 1, Math.round((j / Math.max(1, nxt.length - 1)) * (cur.length - 1)));
        cur[nearestIdx].nextIds.push(nxt[j].id);
      }
    }
  }

  return {
    tiers: tiers.map((arr) => arr.map((n) => n.id)),
    nodes,
    currentNodeId: 'n_0_0',
    currentTier: 0,
    visitedIds: ['n_0_0'],
  };
}

export function getReachableNodeIds(map) {
  const cur = map.nodes[map.currentNodeId];
  return cur ? cur.nextIds : [];
}
