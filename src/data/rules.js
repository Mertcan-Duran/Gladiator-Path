/**
 * Randomized Arena Match Rules for combat variety and tactical adaptation.
 */

export const ARENA_RULES = {
  chained_pairs: {
    id: 'chained_pairs',
    icon: '⛓️',
    en: {
      name: 'Iron Chains',
      shortDesc: 'Fighters are shackled in black iron chains to partners, stones, or center pillars — strike chains to break free!',
      detail: 'Black iron chains shackle fighters to teammates (+12% Block side-by-side), heavy round stone boulders (slow drag), or central arena pillars. Strike any chain (or click it) to shatter it!',
    },
    tr: {
      name: 'Demir Zincirler',
      shortDesc: 'Savaşçılar siyah demir zincirlerle birbirine, ağır taşlara veya orta sütunlara bağlanır — vurarak kırılabilir!',
      detail: 'Siyah demir halkalı zincirler gladyatörleri takım arkadaşlarına (yan yana +%12 Blok), ağır yuvarlak taşlara veya arena ortasındaki sütunlara bağlar. Zincirlere vurarak (veya tıklayarak) kırabilirsiniz!',
    },
  },
  duel_gauntlet: {
    id: 'duel_gauntlet',
    icon: '🤺',
    en: {
      name: 'One-by-One Duel',
      shortDesc: '1v1 gauntlet — reserves enter when a fighter falls.',
      detail: 'Only one gladiator per side enters the sand at a time! Waiting teammates step forward from the gates as soon as their ally falls.',
    },
    tr: {
      name: 'Tek Tek Düello',
      shortDesc: '1v1 eleme — biri düşünce sıradaki girer.',
      detail: 'Her takımdan aynı anda yalnızca bir gladyatör dövüşür! Biri yere serildiğinde kapıda bekleyen sıradaki savaşçı kuma çıkar.',
    },
  },
  blood_sand: {
    id: 'blood_sand',
    icon: '🩸',
    en: {
      name: 'Blood Frenzy',
      shortDesc: '+25% melee damage, -20% block, 25% bleed on hit.',
      detail: 'Brutal rules forbid cautious hiding: all melee strikes deal +25% damage and have a 25% chance to inflict bleeding, while shields lose -20% Block Chance.',
    },
    tr: {
      name: 'Kanlı Kum',
      shortDesc: '+%25 hasar, -%20 blok, her vuruşta %25 kanama.',
      detail: 'Vahşi kurallar saklanmayı yasaklar: tüm yakın dövüş saldırıları +%25 hasar verir ve %25 kanama açar; kalkan blok şansı -%20 azalır.',
    },
  },
  no_mercy_ring: {
    id: 'no_mercy_ring',
    icon: '🔥',
    en: {
      name: 'Ring of Fire',
      shortDesc: 'Shrinking flames force everyone toward the center.',
      detail: 'Oil-soaked braziers ignite a tightening ring of fire around the sand! Fighters caught outside the flames suffer 6 burning damage per second.',
    },
    tr: {
      name: 'Ateş Çemberi',
      shortDesc: 'Daralan alevler herkesi merkeze iter.',
      detail: 'Yağlı mangallar kumun etrafında giderek daralan bir ateş çemberi yakar! Alevlerin dışında kalan savaşçılar saniyede 6 yanma hasarı alır.',
    },
  },
  heavy_mist: {
    id: 'heavy_mist',
    icon: '🌫️',
    en: {
      name: 'Dawn Mist',
      shortDesc: 'Lethal 1.8× crits, +0.8s shout cooldown.',
      detail: 'Thick river mist blankets the arena: critical strikes deal 1.8× damage from the haze, but shouting orders takes +0.8s longer to carry.',
    },
    tr: {
      name: 'Şafak Sisi',
      shortDesc: 'Ölümcül 1.8× kritik, +0.8sn emir bekleme.',
      detail: 'Yoğun nehir sisi arenayı kaplar: pus içindeki kritik vuruşlar 1.8× hasar vurur, ancak emir haykırmanın sesi duyulması +0.8sn daha uzun sürer.',
    },
  },
  emperor_games: {
    id: 'emperor_games',
    icon: '🏆',
    en: {
      name: 'Crowd’s Spectacle',
      shortDesc: 'Starts at 65 Favor, 1.5× Favor gain, +35% Coin.',
      detail: 'Patricians pack the marble tiers! Favor Populi begins at 65, rises 1.5× faster, and winning pays +35% bonus Coin.',
    },
    tr: {
      name: 'İmparatorun Bahsi',
      shortDesc: '65 Gözde ile başlar, 1.5× artış, +%35 Coin.',
      detail: 'Soylular mermer tribünleri doldurdu! Halkın Gözdesi 65 ile başlar, 1.5× hızlı artar ve zafer +%35 ekstra Coin kazandırır.',
    },
  },
  trap_pit: {
    id: 'trap_pit',
    icon: '⚠️',
    en: {
      name: 'Spikes & Fire Vents',
      shortDesc: 'Timed floor spike grates & flame vents erupt across the sand — Dodge Rolls leap clear!',
      detail: 'Concealed iron spike grates and blazing brazier vents cycle across the arena floor. Keep fighters mobile or use agile Dodge Rolls to vault over active hazards!',
    },
    tr: {
      name: 'Kazık ve Alev Tuzakları',
      shortDesc: 'Zeminden zamanlı çıkan demir kazıklar ve alev ızgaraları — takla ile sıyrılabilirsin!',
      detail: 'Kumun altına gizlenmiş demir kazık ızgaraları ve alev püskürten menfezler belirli aralıklarla patlar. Pozisyon emirleriyle kaçın veya taklayla üzerinden atla!',
    },
  },
  bestiarii: {
    id: 'bestiarii',
    icon: '🦁',
    en: {
      name: 'Bestiarii — Arena Beasts',
      shortDesc: 'Wild Numidian Lions and Roman War Hounds prowl the sand alongside enemy handlers!',
      detail: 'The gates unleash ferocious arena beasts: heavy Numidian Lions (Pounce + Bleed) and fast War Hounds (Pack Frenzy bonus) fighting beside human tamers!',
    },
    tr: {
      name: 'Bestiarii — Arena Canavarları',
      shortDesc: 'Vahşi Numidya Aslanları ve Roma Savaş Tazıları düşman terbiyecileriyle birlikte kuma salınır!',
      detail: 'Kapılardan vahşi arena hayvanları fırlar: sıçrayarak kanatan ağır Numidya Aslanları ve sürü halinde güçlenen hızlı Savaş Tazılarıyla yüzleş!',
    },
  },
};

export const RULE_IDS = Object.keys(ARENA_RULES);

export function pickRandomRule(nodeType = 'arena', tier = 1) {
  if (nodeType === 'boss') {
    const bossPool = ['emperor_games', 'no_mercy_ring', 'blood_sand', 'trap_pit'];
    return bossPool[Math.floor(Math.random() * bossPool.length)];
  }
  const pool = tier <= 1
    ? ['chained_pairs', 'duel_gauntlet', 'blood_sand', 'emperor_games', 'trap_pit', 'bestiarii']
    : RULE_IDS;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function getRuleLoc(ruleId, lang = 'en') {
  const r = ARENA_RULES[ruleId] || ARENA_RULES.emperor_games;
  const loc = r[lang === 'tr' ? 'tr' : 'en'] || r.en;
  return { id: r.id, icon: r.icon, ...loc };
}
