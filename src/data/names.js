/**
 * Roman/Mediterranean names, epithets, origins, enemy schools, and boss templates.
 */

export const GLADIATOR_NAMES = [
  'Marcus', 'Crixus', 'Flamma', 'Priscus', 'Verus', 'Attilius', 'Tetraites', 'Cassius',
  'Decimus', 'Varro', 'Drusus', 'Brennus', 'Jugurtha', 'Tigris', 'Scorpio', 'Gannicus',
  'Oenomaus', 'Castus', 'Celadus', 'Rutuba', 'Hermes', 'Vindex', 'Sabinus', 'Tiberius',
  'Lucian', 'Caelus', 'Darius', 'Armin', 'Macer', 'Silius', 'Tullus', 'Nero',
];

export const EPITHETS = [
  'the Unbroken', 'Iron-Rib', 'Red Sand', 'of Capua', 'the Lion', 'Blood-Hand',
  'Grim-Eye', 'the Fox', 'Thracian Wolf', 'Bone-Breaker', 'Silent Steel', 'Sun-Scorched',
  'Pit-Born', 'the Viper', 'Twice-Scarred', 'Crowd-Darling', 'Oak-Shield', 'Ash-Walker',
];

export const ORIGINS = [
  'Thrace', 'Gaul', 'Samnium', 'Numidia', 'Hispania', 'Britannia', 'Illyria', 'Rome', 'Syria',
];

export const ENEMY_SCHOOLS = [
  {
    id: 'iron_phalanx',
    name: 'Ludus Ferrum',
    subtitle: 'The Iron Phalanx',
    doctrine: 'Disciplined shield walls and spear reach. Hard to break head-on; flank them.',
    traitBias: ['disciplined', 'cautious', 'tactical'],
    weapons: ['gladius', 'spear', 'gladius', 'spear'],
    armors: ['heavy', 'medium', 'heavy', 'medium'],
    bannerColor: '#5c7c94',
  },
  {
    id: 'thracian_hounds',
    name: 'Thracian Blood-Hounds',
    subtitle: 'Frenzied Pit Reavers',
    doctrine: 'Relentless aggressive charges and bleeding blades. Punish their thin armor.',
    traitBias: ['bloodthirsty', 'aggressive', 'brave'],
    weapons: ['dual_sicae', 'daggers', 'dual_sicae', 'heavy_axe'],
    armors: ['light', 'light', 'medium', 'light'],
    bannerColor: '#a62626',
  },
  {
    id: 'house_aurelius',
    name: 'House of Aurelius',
    subtitle: 'Gilded Duelists',
    doctrine: 'Vain aristocratic champions who refuse to retreat and hunt single glory.',
    traitBias: ['arrogant', 'brave', 'aggressive'],
    weapons: ['gladius', 'heavy_axe', 'spear', 'dual_sicae'],
    armors: ['medium', 'heavy', 'medium', 'medium'],
    bannerColor: '#b58d35',
  },
  {
    id: 'neapolis_casters',
    name: 'Neapolis Net-Casters',
    subtitle: 'Tactical Snarers',
    doctrine: 'Nets, tridents, and fast daggers. Watch your flanks before rushing in.',
    traitBias: ['tactical', 'cautious', 'disciplined'],
    weapons: ['trident_net', 'daggers', 'trident_net', 'spear'],
    armors: ['light', 'light', 'medium', 'light'],
    bannerColor: '#3a7a78',
  },
  {
    id: 'capuan_butchers',
    name: 'Capuan Pit-Butchers',
    subtitle: 'Rebellious Heavy Cleavers',
    doctrine: 'Brutal two-handed axes that shatter shields, though their discipline wavers.',
    traitBias: ['rebellious', 'bloodthirsty', 'aggressive'],
    weapons: ['heavy_axe', 'heavy_axe', 'gladius', 'daggers'],
    armors: ['heavy', 'medium', 'medium', 'light'],
    bannerColor: '#7d3020',
  },
  {
    id: 'praetorian_auxilia',
    name: 'Praetorian Auxilia',
    subtitle: 'Imperial Guard Cohort',
    doctrine: 'Balanced elite fighters loyal to Rome with iron morale and sharp steel.',
    traitBias: ['disciplined', 'loyal', 'tactical'],
    weapons: ['gladius', 'spear', 'trident_net', 'gladius'],
    armors: ['heavy', 'heavy', 'medium', 'medium'],
    bannerColor: '#7c2b6e',
  },
];

export const BOSS_ENCOUNTERS = {
  midBoss: {
    schoolName: 'Bellator’s Slaughterhouse',
    subtitle: 'Tier IV Arena Champion',
    doctrine: 'Gaius "The Butcher" Bellator leads two pit hounds. Focus him down or kite his cleave!',
    bannerColor: '#9e1b1b',
    boss: {
      name: 'Gaius Bellator',
      epithet: 'The Butcher of Capua',
      origin: 'Samnium',
      traits: ['bloodthirsty', 'arrogant'],
      weapon: 'heavy_axe',
      armor: 'heavy',
      rarity: 'masterwork',
      statBoost: 4,
      hpMult: 1.55,
      isBoss: true,
    },
    escorts: [
      { traits: ['aggressive', 'loyal'], weapon: 'dual_sicae', armor: 'light', rarity: 'tempered' },
      { traits: ['cautious', 'tactical'], weapon: 'trident_net', armor: 'light', rarity: 'tempered' },
    ],
  },
  finalBoss: {
    schoolName: 'The Flavian Amphitheater',
    subtitle: 'Grand Colosseum Finals',
    doctrine: 'Spiculus Invictus, the Emperor’s favored blade, backed by Praetorian Wardens. Expect an Imperial Surge at half health!',
    bannerColor: '#d8a74a',
    boss: {
      name: 'Spiculus Invictus',
      epithet: 'The Emperor’s Blade',
      origin: 'Rome',
      traits: ['brave', 'tactical'],
      weapon: 'gladius',
      armor: 'heavy',
      rarity: 'relic',
      statBoost: 7,
      hpMult: 2.0,
      isBoss: true,
      isFinalBoss: true,
    },
    escorts: [
      { traits: ['disciplined', 'loyal'], weapon: 'spear', armor: 'heavy', rarity: 'masterwork' },
      { traits: ['tactical', 'cautious'], weapon: 'trident_net', armor: 'light', rarity: 'masterwork' },
      { traits: ['bloodthirsty', 'aggressive'], weapon: 'dual_sicae', armor: 'medium', rarity: 'masterwork' },
    ],
  },
};
