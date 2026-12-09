/**
 * Senator & Patron Contracts selected before Arena bouts for bonus Coin and Gloria.
 */

export const PATRON_CONTRACTS = [
  {
    id: 'no_retreat',
    icon: '🦅',
    gold: 85,
    fame: 8,
    en: {
      patron: 'Senator Cassius',
      title: 'Stand Unbroken',
      desc: 'Win without ever issuing a RETREAT! order.',
      short: 'No Retreat',
    },
    tr: {
      patron: 'Senatör Cassius',
      title: 'Asla Geri Adım Atma',
      desc: 'Maç boyunca hiç GERİ ÇEKİL! emri vermeden kazan.',
      short: 'Geri Çekilme Yok',
    },
  },
  {
    id: 'mercy_patron',
    icon: '🕊️',
    gold: 70,
    fame: 12,
    en: {
      patron: 'Livia Augusta',
      title: 'Imperial Mercy',
      desc: 'Spare the fallen foe at Pollice Verso after winning.',
      short: 'Spare Foe',
    },
    tr: {
      patron: 'Livia Augusta',
      title: 'İmparatorluk Merhameti',
      desc: 'Zafer sonrası Pollice Verso ekranında rakibi bağışla.',
      short: 'Rakibi Bağışla',
    },
  },
  {
    id: 'blood_patron',
    icon: '🩸',
    gold: 110,
    fame: 6,
    en: {
      patron: 'General Crassus',
      title: 'Bread & Crimson',
      desc: 'Execute the fallen foe at Pollice Verso after winning.',
      short: 'Execute Foe',
    },
    tr: {
      patron: 'General Crassus',
      title: 'Ekmek ve Kan',
      desc: 'Zafer sonrası Pollice Verso ekranında rakibi infaz et.',
      short: 'Rakibi İnfaz Et',
    },
  },
  {
    id: 'swift_victory',
    icon: '⏱️',
    gold: 95,
    fame: 10,
    en: {
      patron: 'Tribune Marcus',
      title: 'Lightning Bout',
      desc: 'Win the arena bout within 35 seconds.',
      short: 'Win < 35s',
    },
    tr: {
      patron: 'Tribün Marcus',
      title: 'Yıldırım Zaferi',
      desc: 'Arena dövüşünü 35 saniye içinde kazan.',
      short: '35sn İçinde Kazan',
    },
  },
  {
    id: 'crowd_pleaser',
    icon: '📣',
    gold: 90,
    fame: 12,
    en: {
      patron: 'Aedile Lucullus',
      title: 'Roaring Amphitheater',
      desc: 'Reach 78+ Crowd Favor during the bout and win.',
      short: '78+ Favor',
    },
    tr: {
      patron: 'Aedilis Lucullus',
      title: 'Coşan Tribünler',
      desc: 'Maç içinde Halkın Gözdesini 78+ seviyesine çıkar ve kazan.',
      short: '78+ Gözde',
    },
  },
  {
    id: 'crit_spectacle',
    icon: '💥',
    gold: 85,
    fame: 8,
    en: {
      patron: 'Merchant Petronius',
      title: 'Arena Spectacle',
      desc: 'Land 3+ Critical Hits or collect 2+ Crowd Tosses.',
      short: '3 Crits / 2 Drops',
    },
    tr: {
      patron: 'Tüccar Petronius',
      title: 'Arena Şöleni',
      desc: '3+ Kritik Vuruş yap veya tribünden 2+ Eşya topla.',
      short: '3 Kritik / 2 Eşya',
    },
  },
];

export function pickMatchContracts(node = {}) {
  const isBoss = node.type === 'boss';
  let pool = PATRON_CONTRACTS.filter((c) => !(isBoss && c.id === 'swift_victory'));
  // Shuffle Fisher-Yates
  pool = [...pool];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const first = pool[0];
  // Avoid offering both mutually-exclusive Pollice contracts together
  const isPollice = (id) => id === 'mercy_patron' || id === 'blood_patron';
  const second = pool.find((c) => c.id !== first.id && !(isPollice(first.id) && isPollice(c.id))) || pool[1];
  return [first, second].filter(Boolean);
}

export function getContractLoc(contract, lang = 'en') {
  if (!contract) return null;
  const loc = contract[lang === 'tr' ? 'tr' : 'en'] || contract.en;
  return { ...contract, ...loc };
}

export function getContractLiveStatus(contract, sim) {
  if (!contract || !sim) return { state: 'active', progressText: '' };
  switch (contract.id) {
    case 'no_retreat':
      return sim.stats?.retreatIssued
        ? { state: 'failed', progressText: '✗' }
        : { state: 'active', progressText: '✓' };
    case 'mercy_patron':
    case 'blood_patron':
      return { state: 'active', progressText: '👍/👎' };
    case 'swift_victory': {
      const rem = Math.max(0, Math.ceil(35 - (sim.time || 0)));
      return (sim.time || 0) > 35
        ? { state: 'failed', progressText: '0s' }
        : { state: 'active', progressText: `${rem}s` };
    }
    case 'crowd_pleaser': {
      const maxF = Math.round(sim.stats?.maxFavor ?? sim.crowdFavor ?? 50);
      return maxF >= 78
        ? { state: 'done', progressText: '✓ 78+' }
        : { state: 'active', progressText: `${maxF}/78` };
    }
    case 'crit_spectacle': {
      const crits = sim.stats?.playerCrits || 0;
      const drops = sim.stats?.playerPickups || 0;
      if (crits >= 3 || drops >= 2) {
        return { state: 'done', progressText: '✓' };
      }
      return { state: 'active', progressText: `${crits}/3 💥 · ${drops}/2` };
    }
    default:
      return { state: 'active', progressText: '' };
  }
}

export function evaluateContract(contract, sim, polliceDecision = null) {
  if (!contract || !sim || sim.outcome !== 'victory') return false;
  switch (contract.id) {
    case 'no_retreat':
      return !sim.stats?.retreatIssued;
    case 'mercy_patron':
      return polliceDecision === 'spare';
    case 'blood_patron':
      return polliceDecision === 'kill';
    case 'swift_victory':
      return (sim.time || 0) <= 35;
    case 'crowd_pleaser':
      return (sim.stats?.maxFavor ?? sim.crowdFavor ?? 0) >= 78;
    case 'crit_spectacle':
      return (sim.stats?.playerCrits || 0) >= 3 || (sim.stats?.playerPickups || 0) >= 2;
    default:
      return false;
  }
}
