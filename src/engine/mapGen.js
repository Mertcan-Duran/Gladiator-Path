/**
 * Inscryption-style 9-tier branching DAG campaign map generator.
 * Guarantees forward connectivity, strategic route identity, and clean layout.
 */
import { ENEMY_SCHOOLS, BOSS_ENCOUNTERS } from '../data/names.js';
import { pickRandomRule } from '../data/rules.js';

export const NODE_META = {
  start: { icon: '🏛️', label: 'Ludus Gate', desc: 'Your gladiator school departs along the Appian Way.' },
  arena: { icon: '⚔️', label: 'Arena Bout', desc: 'Standard sand match against a rival Ludus. Earns Coin & Gloria.' },
  elite: { icon: '💀', label: 'Elite Pit', desc: 'Deadly champions with tempered/masterwork spoils and high Gloria.' },
  market: { icon: '⚖️', label: 'Forum Market', desc: 'Buy weapons, armor, and food rations, or sell loot.' },
  blacksmith: { icon: '⚒️', label: 'Faber Forge', desc: 'Temper and upgrade existing weapons and armor (+1 to +3).' },
  medicus: { icon: '♨️', label: 'Roman Bathhouse', desc: 'Free mineral soak, discounted surgery, and Asclepius blessings.' },
  recruit: { icon: '⛓️', label: 'Slave Market', desc: 'Inspect and purchase new gladiators to bolster your roster.' },
  training: { icon: '🛡️', label: 'Campus Grounds', desc: 'High-intensity squad drills with bonus attribute gains.' },
  event: { icon: '📜', label: 'Road Encounter', desc: 'Unpredictable Roman intrigue, bargains, or dilemmas.' },
  gamble: { icon: '🎲', label: 'Tali & Pit Wagers', desc: 'Risk Coin on Roman knucklebones or side-pit champions.' },
  boss: { icon: '👑', label: 'Colosseum Finals', desc: 'Face Spiculus Invictus before the Emperor for ultimate victory.' },
};

function pickWeighted(pool) {
  return pool[Math.floor(Math.random() * pool.length)];
}

export function generateCampaignMap() {
  const totalTiers = 13; // 0..12 (12 campaign stages)
  const tiers = [];
  const nodes = {};

  // Vertical coordinate grid (bottom T0 -> top T12) inside parchment board
  const yBottom = 1320;
  const ySpan = 1240;

  for (let t = 0; t < totalTiers; t++) {
    let count = 3;
    if (t === 0 || t === 12) count = 1;
    else if (t === 2 || t === 4 || t === 6 || t === 8 || t === 10) count = 4;

    const tierNodes = [];
    const y = Math.round(yBottom - (t / (totalTiers - 1)) * ySpan);

    for (let lane = 0; lane < count; lane++) {
      const x = count === 1
        ? 310
        : Math.round(115 + (lane / (count - 1)) * 390);

      let type = 'arena';
      let title = 'Provincial Arena';
      let subtitle = '';
      let danger = Math.min(5, Math.max(1, Math.ceil(t / 2.5)));
      let rewardHint = '+Coin, +Gloria';
      let school = null;
      let isMidBoss = false;

      if (t === 0) {
        type = 'start';
        title = 'Ludus Gate';
        subtitle = 'Journey Begins';
        danger = 0;
        rewardHint = 'Choose your opening path';
      } else if (t === 12) {
        type = 'boss';
        title = 'Flavian Colosseum';
        subtitle = BOSS_ENCOUNTERS.finalBoss.subtitle;
        danger = 5;
        rewardHint = 'Imperial Triumph';
        school = BOSS_ENCOUNTERS.finalBoss;
      } else if (t === 5 && lane === 0) {
        type = 'elite';
        title = 'Bellator’s Pit';
        subtitle = 'Tier V Champion';
        danger = 4;
        rewardHint = 'Masterwork Gear + 160 Coin';
        school = BOSS_ENCOUNTERS.midBoss;
        isMidBoss = true;
      } else {
        // Strategic lane differentiation:
        // Upper lanes trend deadlier/richer; middle mixed; lower safer/support
        const upperPool = ['arena', 'elite', 'blacksmith', 'gamble', 'arena'];
        const midPool = ['arena', 'event', 'market', 'recruit', 'training', 'arena'];
        const lowerPool = ['medicus', 'market', 'training', 'event', 'recruit', 'arena'];

        if (t === 1) {
          type = lane === 0 ? 'arena' : lane === 1 ? 'market' : 'training';
        } else if (t === 2 && lane === 2) {
          type = 'recruit';
        } else if (t === 9 && lane === 0) {
          type = 'elite';
        } else if (t === 11) {
          // Pre-boss preparation tier
          type = lane === 0 ? 'blacksmith' : lane === 1 ? 'medicus' : 'market';
        } else if (lane === 0) {
          type = pickWeighted(upperPool);
        } else if (lane === count - 1) {
          type = pickWeighted(lowerPool);
        } else {
          type = pickWeighted(midPool);
        }

        const meta = NODE_META[type];
        title = meta.label;
        subtitle = `Stage ${t}`;
        if (type === 'arena' || type === 'elite') {
          school = ENEMY_SCHOOLS[Math.floor(Math.random() * ENEMY_SCHOOLS.length)];
          title = type === 'elite' ? `Elite: ${school.name}` : school.name;
          subtitle = school.subtitle;
          danger = type === 'elite' ? Math.min(5, Math.ceil(t / 2.5) + 1) : Math.min(4, Math.ceil(t / 2.5));
          rewardHint = type === 'elite' ? 'High Coin + Rare Gear' : 'Coin + EXP + Gloria';
        } else if (type === 'market') {
          rewardHint = 'Gear & Rations';
          danger = 0;
        } else if (type === 'blacksmith') {
          rewardHint = 'Upgrade Weapons/Armor';
          danger = 0;
        } else if (type === 'medicus') {
          rewardHint = 'Free Soak & Surgery';
          danger = 0;
        } else if (type === 'recruit') {
          rewardHint = 'Hire New Gladiators';
          danger = 0;
        } else if (type === 'training') {
          rewardHint = 'Squad Attribute Drills';
          danger = 1;
        } else if (type === 'gamble') {
          rewardHint = 'High-Risk Coin';
          danger = 2;
        } else {
          rewardHint = 'Mystery Encounter';
          danger = 1;
        }
      }

      const id = `n_${t}_${lane}`;
      const isBattle = type === 'arena' || type === 'elite' || type === 'boss';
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
        ruleId: isBattle ? pickRandomRule(type, t) : null,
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

  // Connect tiers cleanly without spaghetti crossings
  for (let t = 0; t < totalTiers - 1; t++) {
    const cur = tiers[t];
    const nxt = tiers[t + 1];
    const inDegree = new Map(nxt.map((n) => [n.id, 0]));

    for (let i = 0; i < cur.length; i++) {
      const node = cur[i];
      if (cur.length === 1) {
        // Start connects to all tier 1 nodes
        nxt.forEach((m) => {
          node.nextIds.push(m.id);
          inDegree.set(m.id, (inDegree.get(m.id) || 0) + 1);
        });
      } else if (nxt.length === 1) {
        // Pre-boss tier all converges to Boss
        node.nextIds.push(nxt[0].id);
        inDegree.set(nxt[0].id, (inDegree.get(nxt[0].id) || 0) + 1);
      } else {
        // Map normalized lane position to 1-2 nearest forward neighbors
        const ratio = i / Math.max(1, cur.length - 1);
        const targetFloat = ratio * (nxt.length - 1);
        const primary = Math.round(targetFloat);
        const candidates = [primary];
        if (primary + 1 < nxt.length && Math.random() < 0.55) candidates.push(primary + 1);
        if (primary - 1 >= 0 && Math.random() < 0.45) candidates.push(primary - 1);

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
