/**
 * Personality traits driving obedience, combat AI, and emergent barks.
 */

export const TRAITS = {
  brave: {
    id: 'brave',
    name: 'Brave',
    color: '#e6b84c',
    shortDesc: 'Never flinches when wounded; resists retreat orders.',
    conflicts: ['cowardly'],
    obedienceBase: 4,
    cmdMods: {
      attack: 12,
      defend: -6,
      focus: 6,
      retreat: -24,
      protect: 16,
      finish: 12,
      hold: 10,
    },
    aiWeights: { aggro: 1.2, retreatHpThreshold: 0.08, flankBias: 0.2, blockBias: 0.9, executeBias: 1.2 },
    obeyBarks: ['For the Ludus!', 'Steel meets steel!', 'I hold the sand!'],
    defyBarks: {
      retreat: ['A Roman does not run!', 'I die on my feet!'],
      defend: ['Attack is the truer shield!'],
      default: ['Let me fight my own battle!'],
    },
  },
  cowardly: {
    id: 'cowardly',
    name: 'Cowardly',
    color: '#9fb4c7',
    shortDesc: 'Quick to flee when bleeding; eagerly obeys defensive orders.',
    conflicts: ['brave', 'bloodthirsty'],
    obedienceBase: -4,
    cmdMods: {
      attack: -16,
      defend: 18,
      focus: -6,
      retreat: 28,
      protect: -12,
      finish: -20,
      hold: -10,
    },
    aiWeights: { aggro: 0.72, retreatHpThreshold: 0.34, flankBias: 0.4, blockBias: 1.35, executeBias: 0.6 },
    obeyBarks: ['Shields up!', 'Back! Give me room!', 'Keeping my head down!'],
    defyBarks: {
      attack: ['There are too many!', 'I am not charging into slaughter!'],
      finish: ['He still has teeth—no!'],
      protect: ['Every man for himself!'],
      default: ['I want to live, Lanista!'],
    },
  },
  arrogant: {
    id: 'arrogant',
    name: 'Arrogant',
    color: '#d97be6',
    shortDesc: 'Scorns caution and retreat; craves solo glory.',
    conflicts: ['cautious', 'loyal'],
    obedienceBase: -10,
    cmdMods: {
      attack: 10,
      defend: -26,
      focus: -4,
      retreat: -34,
      protect: -18,
      finish: 16,
      hold: -14,
    },
    aiWeights: { aggro: 1.28, retreatHpThreshold: 0.05, flankBias: 0.1, blockBias: 0.75, executeBias: 1.35 },
    obeyBarks: ['Watch a master work.', 'He is already dead.', 'Try to keep up!'],
    defyBarks: {
      defend: ['Shields are for lesser men!', 'Why cower before worms?'],
      retreat: ['Retreat?! You insult me!', 'I never turn my back!'],
      protect: ['Let him earn his own breath!'],
      default: ['I need no leash, Lanista!'],
    },
  },
  disciplined: {
    id: 'disciplined',
    name: 'Disciplined',
    color: '#73c987',
    shortDesc: 'Drilled to the bone; follows orders even under heavy pressure.',
    conflicts: ['rebellious'],
    obedienceBase: 24,
    cmdMods: {
      attack: 8,
      defend: 14,
      focus: 14,
      retreat: 10,
      protect: 12,
      finish: 8,
      hold: 20,
    },
    aiWeights: { aggro: 1.0, retreatHpThreshold: 0.15, flankBias: 0.35, blockBias: 1.2, executeBias: 1.0 },
    obeyBarks: ['Order received!', 'Shield locked!', 'By your word, Lanista!'],
    defyBarks: {
      default: ['My stance cannot break right now!'],
    },
  },
  bloodthirsty: {
    id: 'bloodthirsty',
    name: 'Bloodthirsty',
    color: '#eb5449',
    shortDesc: 'Lives for slaughter; ignores retreat and mercy when blood flows.',
    conflicts: ['cowardly', 'cautious'],
    obedienceBase: -6,
    cmdMods: {
      attack: 18,
      defend: -22,
      focus: 6,
      retreat: -36,
      protect: -14,
      finish: 26,
      hold: -18,
    },
    aiWeights: { aggro: 1.4, retreatHpThreshold: 0.0, flankBias: 0.15, blockBias: 0.65, executeBias: 1.65 },
    obeyBarks: ['More blood!', 'Carve them open!', 'None leave alive!'],
    defyBarks: {
      retreat: ['Let him bleed!', 'I taste iron—I will not stop!'],
      defend: ['Why wait when his throat is open?!'],
      hold: ['My blade thirsts—moving in!'],
      default: ['Blood demands blood!'],
    },
  },
  loyal: {
    id: 'loyal',
    name: 'Loyal',
    color: '#63b8e8',
    shortDesc: 'Devoted to the Ludus; obeys even perilous orders without hesitation.',
    conflicts: ['rebellious', 'arrogant'],
    obedienceBase: 16,
    cmdMods: {
      attack: 8,
      defend: 10,
      focus: 10,
      retreat: 8,
      protect: 20,
      finish: 8,
      hold: 14,
    },
    aiWeights: { aggro: 1.02, retreatHpThreshold: 0.15, flankBias: 0.3, blockBias: 1.1, executeBias: 1.0 },
    obeyBarks: ['For our house!', 'I stand with you, master!', 'On my honor!'],
    defyBarks: {
      retreat: ['I will not abandon our brothers!'],
      default: ['Forgive me—I must strike first!'],
    },
  },
  rebellious: {
    id: 'rebellious',
    name: 'Rebellious',
    color: '#e07a3f',
    shortDesc: 'Hates chains and authority; frequently bucks direct commands.',
    conflicts: ['disciplined', 'loyal'],
    obedienceBase: -22,
    cmdMods: {
      attack: -4,
      defend: -10,
      focus: -14,
      retreat: -12,
      protect: -14,
      finish: -6,
      hold: -18,
    },
    aiWeights: { aggro: 1.15, retreatHpThreshold: 0.18, flankBias: 0.45, blockBias: 0.88, executeBias: 1.1 },
    obeyBarks: ['Fine... this time.', 'Only because I want him dead too.'],
    defyBarks: {
      hold: ['I answer to no whistle!'],
      defend: ['You do not bleed for me, Lanista!'],
      retreat: ['Do not tell me when to run!'],
      default: ['I fight how I choose!'],
    },
  },
  tactical: {
    id: 'tactical',
    name: 'Tactical',
    color: '#6ad1c5',
    shortDesc: 'Reads spacing and openings; excels at Focus, Hold, and Protect.',
    conflicts: [],
    obedienceBase: 8,
    cmdMods: {
      attack: 4,
      defend: 12,
      focus: 20,
      retreat: 10,
      protect: 14,
      finish: 10,
      hold: 18,
    },
    aiWeights: { aggro: 0.98, retreatHpThreshold: 0.22, flankBias: 0.7, blockBias: 1.22, executeBias: 1.25 },
    obeyBarks: ['Pinning the flank!', 'Closing the angle.', 'Smart call, Lanista.'],
    defyBarks: {
      attack: ['Charging blind is suicide—holding guard!'],
      finish: ['It is a trap—waiting for my opening!'],
      default: ['Better angle on the flank!'],
    },
  },
  aggressive: {
    id: 'aggressive',
    name: 'Aggressive',
    color: '#f08243',
    shortDesc: 'Relentless forward pressure; favors Attack and Finish Him.',
    conflicts: ['cautious'],
    obedienceBase: 0,
    cmdMods: {
      attack: 18,
      defend: -14,
      focus: 6,
      retreat: -18,
      protect: -6,
      finish: 16,
      hold: -14,
    },
    aiWeights: { aggro: 1.32, retreatHpThreshold: 0.1, flankBias: 0.2, blockBias: 0.8, executeBias: 1.3 },
    obeyBarks: ['Forward!', 'Break their line!', 'Press the sand!'],
    defyBarks: {
      defend: ['No backing down—striking!'],
      hold: ['Standing still gets you killed!'],
      retreat: ['Not while I still have breath!'],
      default: ['Always forward!'],
    },
  },
  cautious: {
    id: 'cautious',
    name: 'Cautious',
    color: '#a9c779',
    shortDesc: 'Values survival and guard discipline over reckless charges.',
    conflicts: ['aggressive', 'arrogant', 'bloodthirsty'],
    obedienceBase: 6,
    cmdMods: {
      attack: -12,
      defend: 20,
      focus: 4,
      retreat: 18,
      protect: 10,
      finish: -12,
      hold: 12,
    },
    aiWeights: { aggro: 0.85, retreatHpThreshold: 0.26, flankBias: 0.45, blockBias: 1.3, executeBias: 0.85 },
    obeyBarks: ['Guarding the ribcage.', 'Steady pace.', 'Measured steel.'],
    defyBarks: {
      attack: ['Too exposed—keeping my guard!'],
      finish: ['Wait until his blade drops!'],
      default: ['Patience keeps a man alive.'],
    },
  },
};

export const TRAIT_IDS = Object.keys(TRAITS);

export function pickRandomTraits(count = 2, biasIds = []) {
  const chosen = [];
  const pool = [...TRAIT_IDS];
  for (let i = 0; i < count; i++) {
    const candidates = pool.filter((id) => {
      if (chosen.includes(id)) return false;
      const t = TRAITS[id];
      return !chosen.some((c) => t.conflicts.includes(c) || TRAITS[c].conflicts.includes(id));
    });
    if (!candidates.length) break;
    // Slight bias weighting if provided
    const weighted = [];
    for (const id of candidates) {
      const w = biasIds.includes(id) ? 3 : 1;
      for (let k = 0; k < w; k++) weighted.push(id);
    }
    const pick = weighted[Math.floor(Math.random() * weighted.length)];
    chosen.push(pick);
  }
  return chosen;
}
