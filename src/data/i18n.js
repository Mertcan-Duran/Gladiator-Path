/**
 * Bilingual localization (English 'en' & Turkish 'tr') for LUDUS SANGUINIS.
 */
import { TRAITS } from './traits.js';
import { getRuleLoc } from './rules.js';

const LANG_KEY = 'ludus_sanguinis_lang';

let currentLang = (() => {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    return saved === 'tr' ? 'tr' : 'en';
  } catch {
    return 'en';
  }
})();

export function getLang() {
  return currentLang;
}

export function setLang(lang) {
  currentLang = lang === 'tr' ? 'tr' : 'en';
  try {
    localStorage.setItem(LANG_KEY, currentLang);
  } catch {
    // ignore
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = currentLang;
    document.title = currentLang === 'tr'
      ? 'LUDUS SANGUINIS — Gladyatör Okulu Yönetim Roguelite'
      : 'LUDUS SANGUINIS — Gladiator Management Roguelite';
  }
  return currentLang;
}

const STRINGS = {
  en: {
    // Title & Start
    titleSub: 'Gladiator Management Roguelite · Blood, Sand & Free Will',
    titleDesc: 'Command a Roman gladiator school on a perilous march to the Flavian Colosseum. Train distinct personalities, forge deadly alliances and rivalries, choose branching routes, and shout tactical orders in real-time combat—knowing your fighters may obey or defy you.',
    langLabel: 'Language / Dil',
    resumeBtn: '▶ Resume Saved Campaign (Day {day} · Stage {stage}/{max} · {count} Fighters)',
    chooseOrigin: 'Choose Your Ludus Origin',
    foundLudus: '⚔️ Found Your Ludus',
    origin_iron_name: 'House of Iron',
    origin_iron_desc: 'Disciplined legionary deserters. +2 Discipline & tempered Gladius starter; steady obedience under fire.',
    origin_coin_name: 'Guild of Coin',
    origin_coin_desc: 'Wealthy Capuan syndicate. Starts with 260 Coin, 28 Food, and a Masterwork weapon in the armory.',
    origin_blood_name: 'Crimson Pit',
    origin_blood_desc: 'Fierce Thracian & Gaulish cutthroats. High Strength & Aggression—deadly in sand, hard to restrain.',

    // HUD
    dayLabel: 'Day {day} · Stage {stage}/{max}',
    gladiatorsCount: '{count}/5 Gladiators',
    denarii: 'Coin',
    food: 'Food',
    gloria: 'Gloria',
    ftgShort: 'FTG',
    ludusBtn: 'Ludus',
    mapBtn: 'Campaign Map',
    soundOn: '🔊 Sound',
    soundMuted: '🔇 Muted',
    guideBtn: 'Guide',
    newRunBtn: 'New Run',

    // Ludus View
    courtyardTag: '🏛️ Ludus Courtyard · Click a gladiator to inspect',
    marchToMap: '🗺️ March to Campaign Map →',
    originLabel: 'Origin',
    styleLabel: 'Style',
    battlesLabel: 'Battles',
    killsLabel: 'Kills',
    loyaltyBadge: 'Loyalty {val}%',
    bathWineBtn: '♨️ Bath & Wine (20 Coin)',
    bathWineToast: '{name} soaked in the warm baths (+35 HP, -20 FTG, +6 Morale).',
    surgeonBtn: '🩺 Surgeon (35 Coin)',
    surgeonToast: '{name} received surgery and feels whole again (+20 HP).',
    feastBtn: '🍖 Squad Feast (-6 Food: +20% HP & +8 Morale all)',
    feastDoneBtn: '🍖 Feasted This Stop',
    feastToast: 'The squad feasted together (+20% HP & +8 Morale)!',
    injuryBadge: '{count} Injury',
    tabOverview: 'Stats & Training',
    tabArmory: 'Equipment ({count})',
    tabGladiators: 'Gladiators ({count})',
    gearWindowTitle: '⚔️ Equipment Window',
    gearWindowHint: 'Drag a weapon or armor from the armory below onto a gladiator\'s slot (or click an item, then click a slot). Drag between two gladiators to swap gear.',
    gearWrongSlot: 'That item does not fit this slot (weapon ↔ weapon, armor ↔ armor).',
    gearSwapToast: '{a} and {b} swapped gear.',
    tabBonds: 'Bonds & Chronicle',
    tabFallen: 'Fallen ({count})',
    tabGeneral: 'Ludus Overview',
    ludusHouseTitle: 'House Overview',
    schoolStatus: 'School Status',
    drillsLeftLabel: 'Drills Ready',
    avgMoraleLabel: 'Avg Morale',
    avgLoyaltyLabel: 'Avg Loyalty',
    dailyFoodCostLabel: 'Daily Upkeep',
    perDayUnit: '{count} Food/day',
    obedienceRateLabel: 'Obedience Rate',
    readinessAlerts: 'Readiness & Care',
    allFightersFit: 'All gladiators are healthy and rested.',
    injuredWarnLine: '{name}: Injured ({count})',
    tiredWarnLine: '{name}: High Fatigue ({val}%)',
    wearyWarnLine: '{name}: Weary ({val}% FTG — Morale draining)',
    exhaustedWarnLine: '{name}: Exhausted ({val}% FTG — Stat & Morale loss!)',
    overworkedWarnLine: '{name}: Overexerted ({val}% FTG — Taking HP damage & -30% stats!)',
    overworkStrainShort: ' ⚠️ Overexerted (-{dmg} HP)!',
    overworkDmgNote: '{name} collapsed from overexertion ({val}% FTG: -{dmg} HP, -10 Morale)!',
    schoolBondsTitle: 'Notable Squad Bonds',
    allBondsNeutral: 'No strong friendships or rivalries yet. Spar or fight together to forge bonds.',
    squadGearTitle: 'Equipped Squad Gear',
    equipBtnShort: 'Equip',
    attr_str: 'Strength (STR)',
    attr_agi: 'Agility (AGI)',
    attr_end: 'Endurance (END)',
    attr_def: 'Defense (DEF)',
    attr_int: 'Intelligence (INT)',
    attr_dis: 'Discipline (DIS)',
    attr_agg: 'Aggression (AGG)',
    attr_exp: 'Experience (EXP)',
    trainingYard: 'Training Yard',
    drilledThisStop: 'Drilled this stop',
    drillAvailable: '1 Drill Available',
    restBtn: '🛏️ Rest (-45 FTG, +35% HP, -1d Injury)',
    restToast: '{name} rested and recovered strength.',
    doneToday: 'Done Today',
    trainRisky: '⚠️ Drill (Risky!)',
    trainBtn: 'Train',
    quickTrainBtn: '⚔️ Train',
    quickDoneBtn: '✓ Trained',
    quickRestBtn: '🛏️ Rest',
    trainModalTitle: 'Training Yard — {name}',
    closeBtn: 'Close',
    scarPrefix: 'Scar: {name}',
    equippedWeapon: 'EQUIPPED WEAPON ({cls})',
    equippedArmor: 'EQUIPPED ARMOR ({cls})',
    armoryStash: 'Ludus Armory Stash',
    armoryEmpty: 'Your armory chest is empty. Visit a Forum Market or win Elite Pits for spare gear.',
    equipOn: 'Equip on {name}',
    equippedToast: '{name} equipped {item}.',
    squadRelationships: 'Squad Relationships',
    noSquadmates: 'No other living squadmates.',
    personalChronicle: 'Personal Chronicle',
    noFallen: 'No gladiator of your Ludus has died yet. May Mars keep it so.',
    fallenLine: '{cause} · {battles} Bouts · {kills} Kills',
    dayDied: 'Day {day}',
    allDied: 'Every gladiator in your school has fallen.',

    // Map View
    mapTitle: 'Campaign Route — Via Appia to the Colosseum',
    mapDesc: 'Choose your next destination. Each march consumes daily rations and unlocks 1 training drill per gladiator.',
    backToLudus: '← Return to Ludus',
    routeScout: 'Route Scout',
    routeScoutHint: 'Hover any node on the parchment map to inspect its dangers and opportunities, or click a glowing amber destination to march.',
    legend: 'Legend',
    dangerLabel: 'Danger',
    safeLabel: 'Safe',
    marchHere: 'March Here →',
    alreadyVisited: 'Already visited.',
    notReachable: 'Not reachable from current position.',
    stageLabel: 'Stage {tier}',
    fogNodeTitle: 'Uncharted Road',
    fogNodeDesc: 'Shrouded in mist. March closer to scout what lies ahead.',
    fogBannerText: '🌫️ Mist hides the road ahead · {left} stages to the Colosseum',
    roadEncounterTag: 'Road Encounter on the Way to {title}',
    continueMarch: 'Continue March →',

    // Combat & Obedience
    colosseumTitle: '👑 GRAND COLOSSEUM FINALS',
    eliteTitle: '💀 ELITE ARENA PIT',
    arenaTitle: '⚔️ ARENA BOUT',
    selectSquad: 'Select Your Squad ({count} deployed)',
    selectSquadCap: 'Select Your Squad ({count}/{max} — Max {max}!)',
    deployCapNotice: 'Match Rule Limit: You may deploy at most {max} gladiator(s).',
    injured: 'Injured',
    scoutedEnemies: 'Scouted Enemy Fighters ({count})',
    briefingTip: 'Tip: Click fighters in the arena or use Q/W/E/R/T (A = ALL) and keys 1–7 to shout orders.',
    raiseGates: '⚔️ Raise the Iron Gates!',
    favorPopuli: 'Favor Populi',
    voiceReady: 'Voice Ready',
    voiceCd: 'Voice {sec}s',
    pauseBtn: '⏸ Pause',
    resumeCombatBtn: '▶ Resume',
    yourGladiators: 'Your Gladiators (Q/W/E/R/T)',
    selectAll: 'Select ALL (A)',
    tacticalOrders: 'Tactical Orders (Keys 1–7)',
    clickEnemyHint: 'Click an ENEMY on the sand!',
    clickAllyHint: 'Click an ALLY card or gladiator!',
    gatesRiseLog: 'The iron gates rise against {school}!',
    emperorDecreeLog: 'EMPEROR’S DECREE! Spiculus Invictus rallies the Praetorian Guard!',
    roarOfRomeLog: 'ROAR OF ROME! Coins rain into the sand (+35 Coin & +Morale)!',
    victoryLog: 'VICTORY! The arena roars your Ludus name!',
    defeatLog: 'DEFEAT... Your gladiators lie broken upon the sand.',
    obeyedLog: '{name} OBEYED {cmd} ({chance}%) — "{bark}"',
    defiedLog: '{name} DEFIED {cmd} ({chance}%): {reasons} — "{bark}"',
    enemyFellLog: '{name} falls in the sand ({cause})!',
    allyFellLog: 'ALARM! {name} collapses ({cause})!',
    struckDownBy: 'struck down by {name}',
    bledOut: 'bled out on the sand',
    caughtInMesh: 'Caught in the mesh!',
    holdOnAlly: 'Hold on, {name}!',
    lastStandBark: 'Cornered! Come and bleed!',
    emperorWatches: 'THE EMPEROR WATCHES! RISE!',
    floatBlock: 'BLOCK!',
    floatBashed: 'BASHED!',
    floatBleed: 'BLEED!',
    floatNetted: 'NETTED!',
    floatCrit: 'CRIT -{dmg}!',
    floatGuardBreak: 'GUARD BREAK!',
    floatImpaled: 'IMPALED!',
    floatBackstab: 'BACKSTAB!',
    floatDodge: 'DODGE!',
    floatRoll: 'ROLL!',
    floatChainBroken: 'CHAIN BROKEN!',
    chainBrokenLog: '{name} shattered an iron chain!',
    chainMode_pairs: 'Shackled in pairs with forged black chains!',
    chainMode_stones: 'Shackled to heavy round stone boulders!',
    chainMode_pillars: 'Shackled to the marble pillars in the center!',
    chainMode_mixed: 'Shackled to a grand center pillar and heavy stone boulders!',
    breakChainBtn: '⛓️ Break Chain',
    clickChainHint: '⛓️ Click any black chain to order a strike on it.',
    cmd_break_chain: 'BREAK CHAIN',
    patronContractsTitle: '🏛️ Senator & Patron Contracts (Pick Bonus Objective)',
    patronContractSelected: 'ACTIVE',
    contractRewardLine: 'Reward: +{gold} Coin · +{fame} Gloria',
    contractCompletedBanner: '📜 Patron Contract Fulfilled: {title} (+{gold} Coin, +{fame} Gloria)',
    contractFailedBanner: '📜 Patron Contract Missed: {title}',
    clickDropHint: '🪑 Click any weapon, chair, shield, or item on the sand to grab it!',
    cmd_grab_drop: 'GRAB PICKUP',
    crowdDrop_wine: 'Amphora of Wine',
    crowdDrop_coin_pouch: 'Silver Coin Pouch',
    crowdDrop_crowd_chair: 'Wooden Chair',
    crowdDrop_crowd_club: 'Heavy Oak Club',
    crowdDrop_crowd_sword: 'Crowd Gladius',
    crowdDrop_dropped_weapon: 'Fallen Weapon',
    crowdDrop_dropped_shield: 'Fallen Shield',
    crowdDrop_fury_oil: 'Fury Phial',
    crowdDrop_aegis_charm: 'Aegis Charm',
    crowdTossLog: '📣 Tribunes toss a {item} onto the arena sand!',
    pickupGrabLog: '🎁 {name} snatches the {item} ({effect})!',
    disarmWeaponLog: '💥 {name}’s weapon was knocked out of their hand!',
    disarmShieldLog: '🛡️ {name}’s shield was knocked flying onto the sand!',
    chairSmashLog: '🪑 {name} smashes a wooden chair to splinters!',
    trapSpikeLog: '⚠️ {name} is impaled by floor spikes (-{dmg} HP)!',
    trapFireLog: '🔥 {name} steps over an erupting fire vent!',
    beastPounceFloat: 'POUNCE!',
    packFrenzyFloat: 'PACK!',
    floatDisarmed: 'DISARMED!',
    floatShieldLost: 'SHIELD LOST!',
    floatReArmed: 'RE-ARMED!',
    floatShieldBack: 'SHIELD UP!',
    floatChairSmashed: 'CHAIR SMASHED!',
    floatWeaponBroke: 'SHATTERED!',
    floatFury: 'FURY!',
    barkGrabWeapon: 'Grabbing a weapon!',
    barkGrabChair: 'Eat this chair!',
    barkGrabClub: 'Time for heavy wood!',
    barkGrabShield: 'Need my shield!',
    barkGrabWine: 'A sip to stay standing!',
    barkGrabBuff: 'The crowd’s gift is mine!',
    floatAegis: 'AEGIS!',
    floatCoin: '+{gold} COIN!',
    floatSpikeHit: 'SPIKED -{dmg}!',
    floatBurn: 'BURN!',
    floatSkewer: 'SKEWERED!',
    floatFlurry: 'FLURRY!',
    polliceTitle: 'Pollice Verso — The Crowd’s Judgment',
    polliceCurrentStatus: 'Your Current Status',
    polliceText: '<strong>{name}</strong> kneels bleeding in the crimson sand. The amphitheater falls silent, eyes locked on your hand.',
    polliceKill: '👎 Thumbs Down — Execute!<br><small style="font-weight:400">+40 Coin · +8 Gloria · Bloodthirsty cheers</small>',
    polliceSpare: '👍 Thumbs Up — Spare Him!<br><small style="font-weight:400">+12 Team Loyalty · +10 Gloria · Mercy respected</small>',
    polliceKillNote: 'Executed the defeated champion before roaring tiers.',
    polliceSpareNote: 'Spared the fallen warrior, winning deep respect.',
    victoryTitle: '🏛️ Victory in the Sand!',
    defeatTitle: '🩸 Broken in the Arena',
    defeatPenalty: 'Your school limps away from the gates (-40 Coin bribe to the lanista).',
    squadAftermath: 'Squad Aftermath',
    statusSurvived: 'Survived',
    statusWounded: 'Grievously Wounded',
    statusKia: 'KILLED IN ACTION',
    detailFell: 'Fell permanently ({kills} career kills)',
    ordersSummary: 'Orders obeyed this match: {obeyed} / {given} ({defied} defied).',
    continueBtn: 'Continue →',
    lootBadge: 'Loot: {name}',

    // Commands
    cmd_attack: 'ATTACK!',
    cmd_defend: 'DEFEND!',
    cmd_focus: 'FOCUS!',
    cmd_retreat: 'RETREAT!',
    cmd_protect: 'PROTECT!',
    cmd_finish: 'FINISH HIM!',
    cmd_hold: 'HOLD!',
    ruleBannerTitle: 'Arena Rule',
    waitingTag: 'WAIT',
    duelEntersLog: '{name} steps through the gate into the 1v1 duel!',
    fireBurnLog: '{name} is scorched by the Ring of Fire (-{dmg} HP)!',

    // Obedience Reasons
    reason_dis: 'Discipline',
    reason_loy: 'Loyalty',
    reason_mor: 'Morale',
    reason_wounded: 'Wounded',
    reason_lowHp: 'Low HP',
    reason_outnumbered: 'Outnumbered',
    reason_dread: 'Arena Dread',
    reason_spam: 'Over-commanded',

    // Non-combat nodes
    marketTitle: '⚖️ Forum Market',
    marketDesc: 'Equip your fighters, stock rations for the road, or sell captured spoils.',
    leaveMarket: 'Finish & Return to Ludus →',
    buyFoodBtn: '🍞 Buy 10 Food (22 Coin)',
    buyFeastPackBtn: '🍖 Buy 20 Provisions (40 Coin)',
    merchantStock: 'Merchant Stock',
    shopWeaponsTitle: '⚔️ Weapons',
    shopArmorTitle: '🛡️ Armor',
    slotWeapon: 'WEAPON',
    slotArmor: 'ARMOR',
    noWeaponsLeft: 'No weapons left in stock.',
    noArmorLeft: 'No armor left in stock.',
    soldOut: 'Sold out!',
    buyPrice: 'Buy ({cost} Coin)',
    sellArmoryTitle: 'Sell from Armory (50% Value)',
    sellPrice: 'Sell (+{val} Coin)',
    notEnoughGold: 'Not enough Coin.',
    purchasedToast: 'Purchased {name}! Equip it in the Ludus Armory.',
    soldToast: 'Sold {name} for {val} Coin.',

    forgeTitle: '⚒️ Faber Forge',
    forgeDesc: 'Master Roman smiths can temper any weapon or armor up to +3 (+18–20% stats per level).',
    leaveForge: 'Leave Forge →',
    equippedBy: 'Equipped by {name}',
    inArmoryChest: 'In Armory Chest',
    maxTempered: 'Max Tempered (+3)',
    temperBtn: 'Temper ({cost} Coin)',
    forgedToast: 'Forged {name}!',

    medicusTitle: '♨️ Roman Bathhouse & Shrine of Asclepius',
    medicusDesc: 'Steaming mineral baths, skilled Alexandrian surgeons, and sacred blessings for weary gladiators.',
    leaveMedicus: 'Depart Bathhouse →',
    squadSalveBtn: '♨️ Free Thermal Soak (+35% HP & -30 FTG all)',
    thermalDoneBtn: '♨️ Soak Taken',
    buyMedSupBtn: '🙏 Asclepius Blessing (-55 Coin: +10 Max HP & +1 END to {name})',
    soundMindBody: 'Sound Mind & Body',
    mendInjuriesBtn: 'Discounted Surgery (15 Coin: Cure All + Full HP)',
    calmTraumaBtn: 'Calm Trauma (15 Coin)',
    patchUpBtn: 'Full Patch-Up (12 Coin)',
    squadRenewed: 'Steaming mineral waters renew the entire squad!',
    injuriesMended: "{name}'s wounds and traumas are fully mended.",
    mindSteadied: "{name}'s mind is steadied.",
    blessingToast: 'Asclepius blessed {name} (+10 Max HP, +1 Endurance)!',

    recruitTitle: '⛓️ Capuan Slave Market',
    recruitDesc: 'Inspect captives & disgraced soldiers. Roster capacity: {count}/5.',
    leaveAuction: 'Leave Auction →',
    rosterFullWarn: 'Your roster is full (5/5). Dismiss a fighter below if you wish to hire someone new.',
    hiddenTrait: '? Hidden Trait',
    recruitBtn: 'Recruit ({cost} Coin)',
    releaseTitle: 'Release a Current Gladiator',
    releaseBtn: 'Release {name}',
    recruitedToast: 'Recruited {name} ({trait} revealed)!',
    cannotDismissLast: 'You cannot dismiss your last gladiator.',
    releasedToast: '{name} was released; his gear moved to your Armory.',

    campusTitle: '🛡️ Campus Martius Training Grounds',
    campusDesc: 'Imperial trainers drill your entire school together in one intense session.',
    campStrBtn: '⚔️ Heavy Spear Line (+2 STR, +1 DEF all · +18 Fatigue)',
    campAgiBtn: '🏃 Sand Hurdles (+2 AGI, +2 EXP all · +16 Fatigue)',
    campDisBtn: '🛡️ Cohort Signals (+2 DIS, +10 Loyalty all · +10 Fatigue)',
    campStrToast: 'Squad gained +2 STR & +1 DEF!',
    campAgiToast: 'Squad gained +2 AGI & +2 EXP!',
    campDisToast: 'Squad gained +2 DIS & +10 Loyalty!',

    gambleTitle: '🎲 Tali & Pit Wagers',
    gambleDesc: 'Smoky oil lamps, ivory knucklebone dice, and bare-knuckle pit bets.',
    walkAway: 'Walk Away →',
    placeWager: 'Place a wager below...',
    gambleTabDice: '🎲 Ivory Tali Table',
    gambleTabPit: '🥊 Underground Pit Ring',
    gambleRolling: 'Rolling the four ivory tali across the felt...',
    gambleFighting: '{name} steps into the torch-lit pit ring!',
    pitChampSelect: 'Pit Fighter:',
    pitWinOdds: 'Win odds: {pct}%',
    encounterMapTag: 'Via Appia Encounter',
    gambleOddsDecay: 'House watches closely — each wager lowers win odds (Tali {dicePct}% · Pit -{pitDrop}%).',
    campusDrilling: 'Imperial centurion barks orders across the field...',
    campusLeaveBtn: 'Finish Drills & Return to Ludus →',
    diceBtn: '🎲 Roll Ivory Tali (-35 Coin · {pct}% chance to win 85 Coin)',
    pitBtn: '🥊 Back {name} in Pit Brawl (-45 Coin · Win 115 Coin)',
    diceWin: 'Venus throw! You sweep 85 Coin off the table!',
    diceLose: 'Dog roll... the house collects your silver.',
    pitWin: '{name} flattens his opponent! You pocket 115 Coin (+1 EXP).',
    pitLose: '{name} takes a brutal jaw-hook (-16 HP) and loses the pot.',

    // Modals & End Screens
    abandonTitle: 'Abandon Current Ludus?',
    abandonDesc: 'Starting a new campaign will replace your current save.',
    cancelBtn: 'Cancel',
    confirmNewBtn: 'Start New Run',
    manualTitle: 'Lanista’s Field Manual',
    manualP1: '<strong>1. Manage Your Ludus:</strong> Start with 3 fighters and recruit up to 5. Train them daily, equip weapons & armor, tend wounds, and watch pairwise relationships.',
    manualP2: '<strong>2. Branching Route:</strong> Choose dangerous Elite Pits for rare gear or safer Markets, Forges, and Medicus tents on the parchment map.',
    manualP3: '<strong>3. Personality-Driven Orders:</strong> Gladiators are <em>not</em> puppets! Every command displays a live <strong>Obedience %</strong> driven by Discipline, Loyalty, Morale, Traits, Injuries, and Ally Relationships. Defiant gladiators shout back and act on their own instincts.',
    manualP4: '<strong>4. Arena Hotkeys:</strong> <code>Q/W/E/R/T</code> select gladiator · <code>A</code> toggle ALL · <code>1–7</code> shout commands · <code>Space</code> Pause/Resume · Click enemies to target.',
    understoodBtn: 'Understood',
    victoryEndTitle: '👑 IMPERIAL TRIUMPH!',
    defeatEndTitle: '💀 THE LUDUS FALLS',
    victoryEndText: 'Spiculus Invictus lies defeated upon the Colosseum floor! The Emperor raises the golden palm in your honor.',
    defeatEndDefault: 'Your school was swallowed by the crimson sand.',
    daysSurvived: 'Days Survived',
    gloriaEarned: 'Gloria Earned',
    battlesWon: 'Battles Won',
    totalKills: 'Total Kills',
    ordersObeyedStat: 'Orders Obeyed',
    ordersDefiedStat: 'Orders Defied',
    playAgainBtn: 'Start New Campaign',
    starvationNote: 'Rations ran dry! Starving gladiators lost HP, Morale, and Loyalty.',
    healedNote: "{name}'s {injury} has healed.",
    tutBadge: 'Lanista Tutorial',
    tutStepCounter: 'Step {cur} / {total}',
    tutSkipBtn: 'Skip Tutorial',
    tutPrevBtn: '← Back',
    tutNextBtn: 'Next →',
    tutFinishBtn: '⚔️ Start Playing!',
    tutDoneToast: 'Tutorial complete! May Mars favor your Ludus.',
    replayTutorialBtn: '🎓 Replay Interactive Tutorial',
    tutTriedTrain: '✓ You trained or rested a fighter today!',
    tutStep1Title: 'Daily Loop & Ludus Resources',
    tutStep1Body: 'Top HUD tracks your school’s survival across the 12-stage march to the Colosseum.',
    tutStep1B1: '<strong>Coin:</strong> Spent at Markets, Forges, Baths (20 Coin), and the Surgeon (35 Coin).',
    tutStep1B2: '<strong>Food:</strong> Consumed automatically on every march (1 per living fighter). Running out drains HP, Morale & Loyalty!',
    tutStep1B3: '<strong>Gloria:</strong> Earned in the arena from victories and crowd-pleasing fights.',
    tutStep2Title: 'Train Every Day & Watch Fatigue',
    tutStep2Body: 'Each march unlocks <strong>1 Training or Rest</strong> per gladiator — never leave drills unused!',
    tutStep2B1: '<strong>Daily Drills (⚔️ Train):</strong> Click a card button or click a fighter on the courtyard sand to build STR, AGI, END, DEF, INT, DIS, AGG & EXP.',
    tutStep2B2: '<strong>Fatigue Limits (FTG):</strong> At <code>60%+</code> Morale drains; at <code>80%+</code> stats drop; above <code>100%</code> fighters take HP damage.',
    tutStep2B3: '<strong>Recovering:</strong> Use <strong>🛏️ Rest</strong> (spends today’s drill for +35% HP, -45 FTG, -1d Injury) when tired.',
    tutStep3Title: 'Equipment & Drag-and-Drop',
    tutStep3Body: 'Open <strong>Equipment</strong> to outfit your squad and swap weapons or armor between fighters.',
    tutStep3B1: '<strong>Drag or Click:</strong> Drag gear from the armory onto a fighter’s Weapon/Armor slot (or click item then slot), or drag between two gladiators to swap.',
    tutStep3B2: '<strong>Weapon Classes:</strong> Archetypes define reach and mechanics — e.g. <em>Gladius</em> Shield Wall, <em>Hasta</em> long push, <em>Sica/Pugio</em> Dodge Roll (Light/Medium armor).',
    tutStep3B3: '<strong>Rarity Tiers:</strong> Upgrade from Common to Relic gear for stronger stats and unique combat perks.',
    tutStep4Title: 'Healing & Injury Care Mechanics',
    tutStep4Body: 'Keep fighters healthy before entering the sand using four distinct recovery tools:',
    tutStep4B1: '<strong>🛏️ Rest (Free):</strong> Uses today’s drill for +35% HP, -45 FTG, and speeds wound healing by 1 day.',
    tutStep4B2: '<strong>♨️ Bath & Wine (20 Coin):</strong> Inside a fighter’s Training window — instant +35 HP, -20 FTG, +6 Morale <em>without</em> spending today’s drill!',
    tutStep4B3: '<strong>🍖 Squad Feast (-6 Food) & 🩺 Surgeon (35 Coin):</strong> Feast heals the entire squad (+20% HP, +8 Morale). When injured/traumatized, Surgeon clears a wound immediately under Readiness & Care.',
    tutStep5Title: 'Ready for the Campaign Map',
    tutStep5Body: 'Once every fighter is trained, geared, and healed, click <strong>March to Campaign Map</strong> to begin your journey.',
    tutStep5B1: '<strong>Before You March:</strong> Make sure no gladiator has unused daily training or critical fatigue.',
    tutStep5B2: '<strong>Next Up (Map Tour):</strong> Click <strong>Next →</strong> (or the red Map button) to open the parchment map and learn how routes & fog work.',
    tutStep5B3: '<strong>Return Anytime:</strong> You can switch back to the Ludus courtyard whenever you are between battles.',
    tutStep6Title: 'Route Logic: Branching Paths & Fog of War',
    tutStep6Body: 'Climb the map from <strong>START (bottom)</strong> toward the <strong>Flavian Colosseum BOSS (top)</strong> across 12 stages.',
    tutStep6B1: '<strong>Connected Lines Only:</strong> Each stop links forward along lines to glowing <strong>orange reachable nodes</strong> — choose your path carefully.',
    tutStep6B2: '<strong>Each March = 1 New Day:</strong> Moving consumes daily Food (<code>1/fighter</code>), advances injury recovery, and resets everyone’s <strong>1 Training/Rest</strong> slot.',
    tutStep6B3: '<strong>Fog of War (❓):</strong> Only the next <strong>2–3 stages</strong> ahead are visible; marching forward clears the fog.',
    tutStep7Title: 'Route Scout, Stop Types & Arena Orders',
    tutStep7Body: 'Use the <strong>Route Scout</strong> panel on the right to plan safely before entering any node.',
    tutStep7B1: '<strong>Hover to Inspect:</strong> Point at any node to preview its <strong>Enemy School</strong>, <strong>Danger (💀)</strong>, and random <strong>Match Rule</strong> (Chained, 1v2, Solo Duel, etc.).',
    tutStep7B2: '<strong>Stop Types:</strong> Balance risky ⚔️ Arenas & 💀 Elite Pits (rare loot) with ⚖️ Markets, ⚒️ Forges, ♨️ Baths, ⛓️ Recruits, 🛡️ Camps & 🎲 Wagers.',
    tutStep7B3: '<strong>Arena Controls:</strong> <code>Q/W/E/R/T</code> select · <code>A</code> ALL · <code>1–7</code> orders · <code>Space</code> Pause. Live <strong>Obedience %</strong> reflects Loyalty, Morale & Traits!',
  },

  tr: {
    // Title & Start
    titleSub: 'Gladyatör Okulu Yönetim Roguelite · Kan, Kum ve Özgür İrade',
    titleDesc: 'Flavianus Kolezyumu’na uzanan tehlikeli yolculukta bir Roma gladyatör okulunu yönet. Özgün kişilikleri eğit, ölümcül ittifaklar ve rekabetler kur, dallanan rotalar seç ve gerçek zamanlı arenada emirler haykır — savaşçılarının sana itaat edebileceğini ya da başkaldırabileceğini bilerek.',
    langLabel: 'Dil / Language',
    resumeBtn: '▶ Kayıtlı Sefere Devam Et (Gün {day} · Aşama {stage}/{max} · {count} Savaşçı)',
    chooseOrigin: 'Ludus Kökenini Seç',
    foundLudus: '⚔️ Ludus’unu Kur',
    origin_iron_name: 'Demir Hanesi',
    origin_iron_desc: 'Disiplinli lejyoner kaçakları. +2 Disiplin ve su verilmiş Gladius başlangıcı; ateş altında yüksek itaat.',
    origin_coin_name: 'Sikke Loncası',
    origin_coin_desc: 'Zengin Capua sendikası. 260 Coin, 28 Erzak ve cephanelikte Usta İşi bir silah ile başlar.',
    origin_blood_name: 'Kızıl Çukur',
    origin_blood_desc: 'Vahşi Trakyalı ve Galyalı kılıç ustaları. Yüksek Güç ve Saldırganlık — kumda ölümcül, dizginlemesi zor.',

    // HUD
    dayLabel: 'Gün {day} · Aşama {stage}/{max}',
    gladiatorsCount: '{count}/5 Gladyatör',
    denarii: 'Coin',
    food: 'Erzak',
    gloria: 'Şan',
    ftgShort: 'YOR',
    ludusBtn: 'Ludus',
    mapBtn: 'Sefer Haritası',
    soundOn: '🔊 Ses',
    soundMuted: '🔇 Sessiz',
    guideBtn: 'Rehber',
    newRunBtn: 'Yeni Oyun',

    // Ludus View
    courtyardTag: '🏛️ Ludus Avlusu · İncelemek için bir gladyatöre tıkla',
    marchToMap: '🗺️ Sefer Haritasına Çık →',
    originLabel: 'Köken',
    styleLabel: 'Stil',
    battlesLabel: 'Savaş',
    killsLabel: 'Leş',
    loyaltyBadge: 'Sadakat %{val}',
    bathWineBtn: '♨️ Hamam ve Şarap (20 Coin)',
    bathWineToast: '{name} sıcak hamamda dinlendi (+35 Can, -20 YOR, +6 Moral).',
    surgeonBtn: '🩺 Cerrah (35 Coin)',
    surgeonToast: '{name} ameliyat edildi ve toparlandı (+20 Can).',
    feastBtn: '🍖 Takım Ziyafeti (-6 Erzak: Herkese +%20 Can ve +8 Moral)',
    feastDoneBtn: '🍖 Bu Durakta Ziyafet Verildi',
    feastToast: 'Tüm takım ziyafet çekti (+%20 Can ve +8 Moral)!',
    injuryBadge: '{count} Yara',
    tabOverview: 'Özellikler ve Eğitim',
    tabArmory: 'Teçhizat ({count})',
    tabGladiators: 'Gladyatörler ({count})',
    gearWindowTitle: '⚔️ Teçhizat Penceresi',
    gearWindowHint: 'Aşağıdaki cephanelikten bir silahı veya zırhı gladyatörün yuvasına sürükleyip bırak (ya da önce eşyaya, sonra yuvaya tıkla). İki gladyatör arasında sürükleyerek teçhizat takas edebilirsin.',
    gearWrongSlot: 'Bu eşya bu yuvaya uymuyor (silah ↔ silah, zırh ↔ zırh).',
    gearSwapToast: '{a} ve {b} teçhizat takas etti.',
    tabBonds: 'Bağlar ve Günlük',
    tabFallen: 'Şehitler ({count})',
    tabGeneral: 'Ludus Genel',
    ludusHouseTitle: 'Okul Genel Durumu',
    schoolStatus: 'Okul İstatistikleri',
    drillsLeftLabel: 'Kalan Talim',
    avgMoraleLabel: 'Ort. Moral',
    avgLoyaltyLabel: 'Ort. Sadakat',
    dailyFoodCostLabel: 'Günlük Gider',
    perDayUnit: '{count} Erzak/gün',
    obedienceRateLabel: 'İtaat Oranı',
    readinessAlerts: 'Hazırlık ve Bakım',
    allFightersFit: 'Tüm gladyatörler sağlıklı ve dinç.',
    injuredWarnLine: '{name}: Yaralı ({count})',
    tiredWarnLine: '{name}: Yüksek Yorgunluk (%{val})',
    wearyWarnLine: '{name}: Yorgun (%{val} YOR — Moral azalıyor)',
    exhaustedWarnLine: '{name}: Bitkin (%{val} YOR — Stat ve Moral kaybı!)',
    overworkedWarnLine: '{name}: Aşırı Yorgun (%{val} YOR — Can kaybı ve -%30 stat!)',
    overworkStrainShort: ' ⚠️ Aşırı yorgunluk (-{dmg} Can)!',
    overworkDmgNote: '{name} aşırı yorgunluktan (%{val} YOR) hasar aldı (-{dmg} Can, -10 Moral)!',
    schoolBondsTitle: 'Öne Çıkan Takım Bağları',
    allBondsNeutral: 'Henüz belirgin bir dostluk veya rekabet yok. Birlikte idman yapın ya da savaşın.',
    squadGearTitle: 'Takım Teçhizatı',
    equipBtnShort: 'Kuşandır',
    attr_str: 'Güç (STR)',
    attr_agi: 'Çeviklik (AGI)',
    attr_end: 'Dayanıklılık (END)',
    attr_def: 'Savunma (DEF)',
    attr_int: 'Zekâ (INT)',
    attr_dis: 'Disiplin (DIS)',
    attr_agg: 'Saldırganlık (AGG)',
    attr_exp: 'Tecrübe (EXP)',
    trainingYard: 'Talim Alanı',
    drilledThisStop: 'Bu durakta talim yaptı',
    drillAvailable: '1 Talim Hakkı Mevcut',
    restBtn: '🛏️ Dinlen (-45 YOR, +%35 Can, -1g Yara)',
    restToast: '{name} dinlendi ve gücünü topladı.',
    doneToday: 'Bugün Tamamlandı',
    trainRisky: '⚠️ Talim (Riskli!)',
    trainBtn: 'Eğit',
    quickTrainBtn: '⚔️ Eğit',
    quickDoneBtn: '✓ Tamam',
    quickRestBtn: '🛏️ Dinlen',
    trainModalTitle: 'Talim Alanı — {name}',
    closeBtn: 'Kapat',
    scarPrefix: 'Yara İzi: {name}',
    equippedWeapon: 'KUŞANILAN SİLAH ({cls})',
    equippedArmor: 'KUŞANILAN ZIRH ({cls})',
    armoryStash: 'Ludus Cephaneliği',
    armoryEmpty: 'Cephaneliğin boş. Yedek teçhizat için Forum Pazarına uğra veya Seçkin Çukurları kazan.',
    equipOn: '{name} Kuşansın',
    equippedToast: '{name}, {item} kuşandı.',
    squadRelationships: 'Takım İlişkileri',
    noSquadmates: 'Hayatta başka takım arkadaşı yok.',
    personalChronicle: 'Kişisel Günlük',
    noFallen: 'Ludus’undan henüz kimse ölmedi. Mars korusun.',
    fallenLine: '{cause} · {battles} Dövüş · {kills} Zafer',
    dayDied: 'Gün {day}',
    allDied: 'Okulundaki tüm gladyatörler kumda can verdi.',

    // Map View
    mapTitle: 'Sefer Rotası — Via Appia’dan Kolezyum’a',
    mapDesc: 'Bir sonraki durağını seç. Her yürüyüş günlük erzak tüketir ve gladyatör başına 1 talim hakkı açar.',
    backToLudus: '← Ludus’a Dön',
    routeScout: 'Rota Keşfi',
    routeScoutHint: 'Tehlikeleri ve fırsatları görmek için parşömen haritadaki durakların üzerine gel veya yürümek için parlayan amber durağa tıkla.',
    legend: 'Harita Rehberi',
    dangerLabel: 'Tehlike',
    safeLabel: 'Güvenli',
    marchHere: 'Buraya Yürü →',
    alreadyVisited: 'Zaten ziyaret edildi.',
    notReachable: 'Mevcut konumdan ulaşılamaz.',
    stageLabel: 'Aşama {tier}',
    fogNodeTitle: 'Keşfedilmemiş Yol',
    fogNodeDesc: 'Sislerle kaplı. İleride ne olduğunu görmek için daha fazla yaklaş.',
    fogBannerText: '🌫️ İlerideki yol sisler içinde · Kolezyum’a {left} aşama kaldı',
    roadEncounterTag: '{title} Yolunda Karşılaşma',
    continueMarch: 'Yürüyüşe Devam Et →',

    // Combat & Obedience
    colosseumTitle: '👑 BÜYÜK KOLEZYUM FİNALLERİ',
    eliteTitle: '💀 SEÇKİN ARENA ÇUKURU',
    arenaTitle: '⚔️ ARENA DÖVÜŞÜ',
    selectSquad: 'Takımını Seç ({count} savaşçı)',
    selectSquadCap: 'Takımını Seç ({count}/{max} — Maks {max}!)',
    deployCapNotice: 'Maç Kuralı Sınırı: Bu dövüşe en fazla {max} gladyatör sokabilirsin.',
    injured: 'Yaralı',
    scoutedEnemies: 'Gözlenen Düşman Savaşçılar ({count})',
    briefingTip: 'İpucu: Arenadaki savaşçılara tıkla veya Q/W/E/R/T (A = TÜMÜ) ve 1–7 tuşlarıyla emir haykır.',
    raiseGates: '⚔️ Demir Kapıları Kaldır!',
    favorPopuli: 'Halkın Gözdesi',
    voiceReady: 'Ses Hazır',
    voiceCd: 'Ses {sec}sn',
    pauseBtn: '⏸ Duraklat',
    resumeCombatBtn: '▶ Devam Et',
    yourGladiators: 'Gladyatörlerin (Q/W/E/R/T)',
    selectAll: 'TÜMÜNÜ SEÇ (A)',
    tacticalOrders: 'Taktik Emirler (Tuşlar 1–7)',
    clickEnemyHint: 'Kumdaki bir DÜŞMANA tıkla!',
    clickAllyHint: 'Bir MÜTTEFİK kartına veya savaşçısına tıkla!',
    gatesRiseLog: '{school} karşısında demir kapılar yükseliyor!',
    emperorDecreeLog: 'İMPARATORUN FERMANI! Spiculus Invictus Praetorian Muhafızlarını coşturuyor!',
    roarOfRomeLog: 'ROMA’NIN KÜKREMESİ! Kuma altınlar yağıyor (+35 Coin ve +Moral)!',
    victoryLog: 'ZAFER! Arena senin Ludus’unun adını haykırıyor!',
    defeatLog: 'YENİLGİ... Gladyatörlerin kanlı kumun üzerinde yenik düştü.',
    obeyedLog: '{name} {cmd} emrine İTAAT ETTİ (%{chance}) — "{bark}"',
    defiedLog: '{name} {cmd} emrine KARŞI ÇIKTI (%{chance}): {reasons} — "{bark}"',
    enemyFellLog: '{name} kumda yere serildi ({cause})!',
    allyFellLog: 'TEHLİKE! {name} yere yığıldı ({cause})!',
    struckDownBy: '{name} tarafından devrildi',
    bledOut: 'kan kaybından düştü',
    caughtInMesh: 'Ağa yakalandı!',
    holdOnAlly: 'Dayan, {name}!',
    lastStandBark: 'Köşeye sıkıştım! Gelin bakalım!',
    emperorWatches: 'İMPARATOR İZLİYOR! AYAĞA KALK!',
    floatBlock: 'BLOK!',
    floatBashed: 'SERSEMLEDİ!',
    floatBleed: 'KANAMA!',
    floatNetted: 'AĞA TAKILDI!',
    floatCrit: 'KRİTİK -{dmg}!',
    floatGuardBreak: 'KALKAN KIRILDI!',
    floatImpaled: 'DURDURULDU!',
    floatBackstab: 'ARKADAN!',
    floatDodge: 'SIYRILDI!',
    floatRoll: 'TAKLA!',
    floatChainBroken: 'ZİNCİR KIRILDI!',
    chainBrokenLog: '{name} demir zinciri parçaladı!',
    chainMode_pairs: 'Savaşçılar siyah demir zincirlerle ikişerli bağlandı!',
    chainMode_stones: 'Savaşçılar ağır yuvarlak taşlara zincirlendi!',
    chainMode_pillars: 'Savaşçılar arenanın ortasındaki sütunlara zincirlendi!',
    chainMode_mixed: 'Savaşçılar merkez sütuna ve ağır yuvarlak taşlara zincirlendi!',
    breakChainBtn: '⛓️ Zinciri Kır',
    clickChainHint: '⛓️ Kırmak için herhangi bir siyah zincire tıklayabilirsin.',
    cmd_break_chain: 'ZİNCİRİ KIR',
    patronContractsTitle: '🏛️ Senatör ve Patron Kontratları (Ekstra Ödül Hedefi Seç)',
    patronContractSelected: 'SEÇİLİ',
    contractRewardLine: 'Ödül: +{gold} Coin · +{fame} Şan',
    contractCompletedBanner: '📜 Patron Kontratı Tamamlandı: {title} (+{gold} Coin, +{fame} Şan)',
    contractFailedBanner: '📜 Patron Kontratı Kaçırıldı: {title}',
    clickDropHint: '🪑 Kumdaki silah, sopa, sandalye veya kalkanı almak için tıkla!',
    cmd_grab_drop: 'EŞYAYI AL',
    crowdDrop_wine: 'Şarap Amforası',
    crowdDrop_coin_pouch: 'Gümüş Kesesi',
    crowdDrop_crowd_chair: 'Ahşap Sandalye',
    crowdDrop_crowd_club: 'Meşe Sopa',
    crowdDrop_crowd_sword: 'Seyirci Kılıcı',
    crowdDrop_dropped_weapon: 'Düşen Silah',
    crowdDrop_dropped_shield: 'Düşen Kalkan',
    crowdDrop_fury_oil: 'Öfke Şişesi',
    crowdDrop_aegis_charm: 'Kalkan Tılsımı',
    crowdTossLog: '📣 Seyirciler tribünden kuma bir {item} fırlattı!',
    pickupGrabLog: '🎁 {name}, {item} kaptı ({effect})!',
    disarmWeaponLog: '💥 {name} elindeki silahı kuma düşürdü!',
    disarmShieldLog: '🛡️ {name} kalkanını elinden düşürdü!',
    chairSmashLog: '🪑 {name} ahşap sandalyeyi rakibin üstünde parçaladı!',
    trapSpikeLog: '⚠️ {name} yerden çıkan demir kazıklara yakalandı (-{dmg} Can)!',
    trapFireLog: '🔥 {name} patlayan alev menfezinin üzerinde yandı!',
    beastPounceFloat: 'SIÇRAMA!',
    packFrenzyFloat: 'SÜRÜ!',
    floatDisarmed: 'SİLAHSIZ!',
    floatShieldLost: 'KALKAN DÜŞTÜ!',
    floatReArmed: 'SİLAHLANDI!',
    floatShieldBack: 'KALKAN ALDI!',
    floatChairSmashed: 'SANDALYE KIRILDI!',
    floatWeaponBroke: 'PARÇALANDI!',
    floatFury: 'ÖFKE!',
    barkGrabWeapon: 'Silahımı alıyorum!',
    barkGrabChair: 'Şu sandalyeyi ye!',
    barkGrabClub: 'Sopayı kapıyorum!',
    barkGrabShield: 'Kalkanımı alıyorum!',
    barkGrabWine: 'Şarabı kapıp toparlanayım!',
    barkGrabBuff: 'Bu güç benim!',
    floatAegis: 'KALKAN!',
    floatCoin: '+{gold} COIN!',
    floatSpikeHit: 'KAZIK -{dmg}!',
    floatBurn: 'YANDI!',
    floatSkewer: 'DELİP GEÇTİ!',
    floatFlurry: 'ÇİFTE DARBE!',
    polliceTitle: 'Pollice Verso — Halkın Hükmü',
    polliceCurrentStatus: 'Mevcut Durumun',
    polliceText: '<strong>{name}</strong> kızıl kumda kanlar içinde diz çöktü. Amfitiyatro sessizliğe gömüldü; tüm gözler senin elinde.',
    polliceKill: '👎 Başparmak Aşağı — İnfaz Et!<br><small style="font-weight:400">+40 Coin · +8 Şan · Kana susamış tezahürat</small>',
    polliceSpare: '👍 Başparmak Yukarı — Bağışla!<br><small style="font-weight:400">+12 Takım Sadakati · +10 Şan · Merhamet takdir edildi</small>',
    polliceKillNote: 'Yenik şampiyon kükreyen tribünler önünde infaz edildi.',
    polliceSpareNote: 'Düşen savaşçı bağışlandı, büyük saygı kazanıldı.',
    victoryTitle: '🏛️ Kumda Zafer!',
    defeatTitle: '🩸 Arenada Kırıldık',
    defeatPenalty: 'Okulun kapılardan aksayarak uzaklaşıyor (lanistaya -40 Coin rüşvet).',
    squadAftermath: 'Savaş Sonrası Durum',
    statusSurvived: 'Hayatta Kaldı',
    statusWounded: 'Ağır Yaralı',
    statusKia: 'ARENADA ŞEHİT DÜŞTÜ',
    detailFell: 'Kalıcı olarak öldü ({kills} kariyer zaferi)',
    ordersSummary: 'Bu maçta itaat edilen emirler: {obeyed} / {given} ({defied} kez karşı çıkıldı).',
    continueBtn: 'Devam Et →',
    lootBadge: 'Ganimet: {name}',

    // Commands
    cmd_attack: 'SALDIR!',
    cmd_defend: 'SAVUN!',
    cmd_focus: 'ODAKLAN!',
    cmd_retreat: 'GERİ ÇEKİL!',
    cmd_protect: 'KORU!',
    cmd_finish: 'BİTİR ONU!',
    cmd_hold: 'POZİSYON TUT!',
    ruleBannerTitle: 'Arena Kuralı',
    waitingTag: 'SIRADA',
    duelEntersLog: '{name} kapıdan geçip teke tek düelloya çıktı!',
    fireBurnLog: '{name} Ateş Çemberi tarafından yakıldı (-{dmg} Can)!',

    // Obedience Reasons
    reason_dis: 'Disiplin',
    reason_loy: 'Sadakat',
    reason_mor: 'Moral',
    reason_wounded: 'Yaralı',
    reason_lowHp: 'Düşük Can',
    reason_outnumbered: 'Sayıca Az',
    reason_dread: 'Arena Korkusu',
    reason_spam: 'Aşırı Emir',

    // Non-combat nodes
    marketTitle: '⚖️ Forum Pazarı',
    marketDesc: 'Savaşçılarını donat, yolculuk için erzak depola veya ganimetleri sat.',
    leaveMarket: 'Bitir ve Ludus’a Dön →',
    buyFoodBtn: '🍞 10 Erzak Al (22 Coin)',
    buyFeastPackBtn: '🍖 20 Büyük Kumanya Al (40 Coin)',
    merchantStock: 'Tüccar Tezgâhı',
    shopWeaponsTitle: '⚔️ Silahlar',
    shopArmorTitle: '🛡️ Zırhlar',
    slotWeapon: 'SİLAH',
    slotArmor: 'ZIRH',
    noWeaponsLeft: 'Tezgâhta silah kalmadı.',
    noArmorLeft: 'Tezgâhta zırh kalmadı.',
    soldOut: 'Tükendi!',
    buyPrice: 'Satın Al ({cost} Coin)',
    sellArmoryTitle: 'Cephanelikten Sat (%50 Değer)',
    sellPrice: 'Sat (+{val} Coin)',
    notEnoughGold: 'Yeterli Coin yok.',
    purchasedToast: '{name} satın alındı! Ludus Cephaneliğinden kuşandır.',
    soldToast: '{name} {val} Coin karşılığında satıldı.',

    forgeTitle: '⚒️ Faber Demirhanesi',
    forgeDesc: 'Usta Romalı demirciler herhangi bir silahı veya zırhı +3 seviyesine kadar güçlendirebilir.',
    leaveForge: 'Demirhaneden Ayrıl →',
    equippedBy: '{name} kuşanmış',
    inArmoryChest: 'Cephanelik Sandığında',
    maxTempered: 'Azami Su Verilmiş (+3)',
    temperBtn: 'Güçlendir ({cost} Coin)',
    forgedToast: '{name} dövüldü!',

    medicusTitle: '♨️ Roma Hamamı ve Asklepios Tapınağı',
    medicusDesc: 'Buharlı şifalı sular, usta İskenderiyeli cerrahlar ve yorgun gladyatörler için kutsal kutsamalar.',
    leaveMedicus: 'Hamamdan Ayrıl →',
    squadSalveBtn: '♨️ Ücretsiz Termal Banyo (Herkese +%35 Can ve -30 YOR)',
    thermalDoneBtn: '♨️ Banyo Yapıldı',
    buyMedSupBtn: '🙏 Asklepios Kutsaması (-55 Coin: {name} +10 Maks Can ve +1 Dayanıklılık)',
    soundMindBody: 'Sağlam Zihin ve Beden',
    mendInjuriesBtn: 'İndirimli Ameliyat (15 Coin: Tüm Yaralar + Tam Can)',
    calmTraumaBtn: 'Travmayı Yatıştır (15 Coin)',
    patchUpBtn: 'Tam Pansuman (12 Coin)',
    squadRenewed: 'Buharlı şifalı sular tüm takımı yeniledi!',
    injuriesMended: '{name} adlı savaşçının tüm yaraları ve travmaları iyileşti.',
    mindSteadied: '{name} adlı savaşçının zihni yatıştı.',
    blessingToast: 'Asklepios {name} adlı savaşçıyı kutsadı (+10 Maks Can, +1 Dayanıklılık)!',

    recruitTitle: '⛓️ Capua Köle Pazarı',
    recruitDesc: 'Esirleri ve rütbesi sökülmüş askerleri incele. Kadro kapasitesi: {count}/5.',
    leaveAuction: 'Mezattan Ayrıl →',
    rosterFullWarn: 'Kadron dolu (5/5). Yeni bir savaşçı almak için aşağıdan birini serbest bırak.',
    hiddenTrait: '? Gizli Özellik',
    recruitBtn: 'İşe Al ({cost} Coin)',
    releaseTitle: 'Mevcut Bir Gladyatörü Serbest Bırak',
    releaseBtn: '{name} Serbest Bırak',
    recruitedToast: '{name} kadroya katıldı ({trait} özelliği açığa çıktı)!',
    cannotDismissLast: 'Son gladyatörünü serbest bırakamazsın.',
    releasedToast: '{name} serbest bırakıldı; teçhizatı Cephaneliğe aktarıldı.',

    campusTitle: '🛡️ Campus Martius Talim Alanı',
    campusDesc: 'İmparatorluk eğitmenleri tüm okuluna yoğun bir ortak talim yaptırır.',
    campStrBtn: '⚔️ Ağır Mızrak Hattı (Herkese +2 Güç, +1 Savunma · +18 Yorgunluk)',
    campAgiBtn: '🏃 Kum Engelleri (Herkese +2 Çeviklik, +2 Tecrübe · +16 Yorgunluk)',
    campDisBtn: '🛡️ Kohort İşaretleri (Herkese +2 Disiplin, +10 Sadakat · +10 Yorgunluk)',
    campStrToast: 'Takım +2 Güç ve +1 Savunma kazandı!',
    campAgiToast: 'Takım +2 Çeviklik ve +2 Tecrübe kazandı!',
    campDisToast: 'Takım +2 Disiplin ve +10 Sadakat kazandı!',

    gambleTitle: '🎲 Tali ve Çukur Bahisleri',
    gambleDesc: 'Dumanlı yağ lambaları, fildişi aşık kemiği zarları ve çıplak el çukur bahisleri.',
    walkAway: 'Masadan Kalk →',
    placeWager: 'Aşağıdan bir bahis seç...',
    gambleTabDice: '🎲 Fildişi Tali Masası',
    gambleTabPit: '🥊 Yeraltı Çukur Ringi',
    gambleRolling: 'Dört fildişi aşık kemiği masada yuvarlanıyor...',
    gambleFighting: '{name} meşaleli çukur ringine indi!',
    pitChampSelect: 'Çukur Dövüşçüsü:',
    pitWinOdds: 'Kazanma şansı: %{pct}',
    encounterMapTag: 'Sefer Karşılaşması',
    gambleOddsDecay: 'Kasa gözünü dikti — her bahiste kazanma şansı düşer (Tali %{dicePct} · Çukur -%{pitDrop}).',
    campusDrilling: 'İmparatorluk yüzbaşısı sahada talim emirleri haykırıyor...',
    campusLeaveBtn: 'Talimi Bitir ve Ludus’a Dön →',
    diceBtn: '🎲 Fildişi Tali Zar At (-35 Coin · %{pct} ihtimalle 85 Coin kazan)',
    pitBtn: '🥊 Çukur Kavgasında {name} İçin Bahse Gir (-45 Coin · 115 Coin Kazan)',
    diceWin: 'Venüs atışı! Masadan 85 Coin süpürdün!',
    diceLose: 'Köpek atışı... kasa gümüşünü kaptı.',
    pitWin: '{name} rakibini yere serdi! 115 Coin kazandın (+1 Tecrübe).',
    pitLose: '{name} sert bir çene darbesi aldı (-16 Can) ve bahsi kaybetti.',

    // Modals & End Screens
    abandonTitle: 'Mevcut Ludus’u Terk Et?',
    abandonDesc: 'Yeni bir sefere başlamak mevcut kaydının üzerine yazacaktır.',
    cancelBtn: 'İptal',
    confirmNewBtn: 'Yeni Oyun Başlat',
    manualTitle: 'Lanista Saha Rehberi',
    manualP1: '<strong>1. Ludus’unu Yönet:</strong> 3 savaşçıyla başla ve 5’e kadar gladyatör al. Onları günlük eğit, silah ve zırh kuşan, yaraları sar ve ikili ilişkileri takip et.',
    manualP2: '<strong>2. Dallanan Rota:</strong> Parşömen haritada nadir ganimetler için tehlikeli Seçkin Çukurları veya daha güvenli Pazar, Demirhane ve Hekim çadırlarını seç.',
    manualP3: '<strong>3. Kişilik Temelli Emirler:</strong> Gladyatörler kukla <em>değildir</em>! Her emrin yanında Disiplin, Sadakat, Moral, Kişilik, Yaralar ve Müttefik İlişkilerine göre hesaplanan canlı <strong>İtaat %</strong> oranı görünür. Başkaldıranlar karşılık verir ve kendi içgüdüleriyle savaşır.',
    manualP4: '<strong>4. Arena Kısayolları:</strong> <code>Q/W/E/R/T</code> gladyatör seç · <code>A</code> TÜMÜ · <code>1–7</code> emir haykır · <code>Boşluk</code> Duraklat/Devam · Hedef için düşmana tıkla.',
    understoodBtn: 'Anlaşıldı',
    victoryEndTitle: '👑 İMPARATORLUK ZAFERİ!',
    defeatEndTitle: '💀 LUDUS DÜŞTÜ',
    victoryEndText: 'Spiculus Invictus Kolezyum zemininde yenik düştü! İmparator şerefine altın palmiyeyi kaldırıyor.',
    defeatEndDefault: 'Okulun kızıl kumlar tarafından yutuldu.',
    daysSurvived: 'Hayatta Kalınan Gün',
    gloriaEarned: 'Kazanılan Şan',
    battlesWon: 'Kazanılan Savaş',
    totalKills: 'Toplam Leş',
    ordersObeyedStat: 'İtaat Edilen Emir',
    ordersDefiedStat: 'Karşı Çıkılan Emir',
    playAgainBtn: 'Yeni Sefer Başlat',
    starvationNote: 'Erzak tükendi! Aç kalan gladyatörler Can, Moral ve Sadakat kaybetti.',
    healedNote: '{name} adlı savaşçının {injury} yarası iyileşti.',
    tutBadge: 'Lanista Eğitimi',
    tutStepCounter: 'Adım {cur} / {total}',
    tutSkipBtn: 'Eğitimi Geç',
    tutPrevBtn: '← Geri',
    tutNextBtn: 'İleri →',
    tutFinishBtn: '⚔️ Eğitimi Bitir & Oyna!',
    tutDoneToast: 'Eğitim tamamlandı! Mars Ludus’unu korusun.',
    replayTutorialBtn: '🎓 İnteraktif Eğitimi Başlat',
    tutTriedTrain: '✓ Bugün ilk talim/dinlenme yapıldı!',
    tutStep1Title: 'Günlük Döngü ve Okul Kaynakları',
    tutStep1Body: 'Üstteki çubuk Kolezyum’a uzanan 12 aşamalı seferde okulunun hayatta kalma durumunu gösterir.',
    tutStep1B1: '<strong>Coin:</strong> Pazar, Demirhane, Hamam (20 Coin) ve Cerrah (35 Coin) harcamalarında kullanılır.',
    tutStep1B2: '<strong>Erzak:</strong> Haritada her yürüyüş 1 gün ilerletir ve yaşayan gladyatör başına 1 Erzak tüketir. Erzak biterse Can, Moral ve Sadakat düşer!',
    tutStep1B3: '<strong>Şan:</strong> Arenadaki zaferlerden ve seyirciyi coşturan dövüşlerden kazanılır.',
    tutStep2Title: 'Her Gün Eğitim Ver & Yorgunluğa Dikkat Et',
    tutStep2Body: 'Haritada her durak ve yeni gün her gladyatöre <strong>1 Talim veya Dinlenme hakkı</strong> açar — bu hakkı her gün mutlaka kullan!',
    tutStep2B1: '<strong>Günlük Talim (⚔️ Eğit):</strong> Karttaki butona ya da avludaki savaşçıya tıklayarak STR, AGI, END, DEF, INT, DIS, AGG ve EXP geliştir.',
    tutStep2B2: '<strong>Yorgunluk Sınırları (YOR):</strong> <code>%60+</code> iken Moral düşer, <code>%80+</code> stat kaybettirir, <code>%100+</code> üzerinde savaşçı Can kaybeder.',
    tutStep2B3: '<strong>Toparlanma:</strong> Çok yorulan savaşçıya <strong>🛏️ Dinlen</strong> seçerek günü dinlenmeye ayırabilirsin (+%35 Can, -45 YOR, -1g Yara).',
    tutStep3Title: 'Teçhizat ve Sürükle-Bırak Sistemi',
    tutStep3Body: '<strong>Teçhizat</strong> penceresini açarak gladyatörlerini yeni silah ve zırhlarla donatabilir veya aralarında eşya takası yapabilirsin.',
    tutStep3B1: '<strong>Sürükle veya Tıkla:</strong> Cephanelikteki eşyayı savaşçının Silah/Zırh yuvasına sürükle-bırak yap (ya da önce eşyaya sonra yuvaya tıkla); iki savaşçı arasında sürükleyerek takas et.',
    tutStep3B2: '<strong>Silah Sınıfları:</strong> Silah türü menzili ve özel mekanikleri belirler — örn. <em>Gladius</em> Kalkan Duvarı, <em>Hasta</em> uzun menzil itişi, <em>Sica/Hançer</em> Hafif/Orta zırhta Sıyrılma Taklası.',
    tutStep3B3: '<strong>Nadirlik Seviyeleri:</strong> Sıradan’dan Efsanevi’ye kadar nadir eşyalar ekstra stat ve özel savaş perkleri kazandırır.',
    tutStep4Title: 'İyileştirme (Heal) ve Yara Bakım Mekanikleri',
    tutStep4Body: 'Yaralı ve yorgun savaşçılarını arenaya sokmadan önce 4 farklı yolla iyileştirebilirsin:',
    tutStep4B1: '<strong>🛏️ Dinlen (Ücretsiz):</strong> O günün talim hakkını kullanır; +%35 Can, -45 YOR ve yaraları 1 gün erken iyileştirir.',
    tutStep4B2: '<strong>♨️ Hamam & Şarap (20 Coin):</strong> Gladyatörün ⚔️ Eğit penceresinin sağ üstündedir. Talim hakkını harcamadan anında +35 Can, -20 YOR ve +6 Moral verir!',
    tutStep4B3: '<strong>🍖 Takım Ziyafeti (-6 Erzak) & 🩺 Cerrah (35 Coin):</strong> Sağ paneldeki Ziyafet tüm takıma +%20 Can & +8 Moral verir. Savaşçıda yara/travma varsa <em>Hazırlık ve Bakım</em> altında Cerrah butonu çıkar ve anında iyileştirir.',
    tutStep5Title: 'Sefer Haritasına Çıkış Zamanı',
    tutStep5Body: 'Tüm gladyatörlerin eğitimini, teçhizatını ve bakımını tamamladıktan sonra <strong>Sefer Haritasına Çık →</strong> butonuyla yola koyul.',
    tutStep5B1: '<strong>Yola Çıkmadan Önce:</strong> Günlük talim hakkı boşta kalan veya aşırı yorgun savaşçı kalmadığından emin ol.',
    tutStep5B2: '<strong>Sırada Harita Turu:</strong> Parşömen haritanın yol mantığını ve savaş sisini görmek için <strong>İleri →</strong> butonuna (veya kırmızı harita butonuna) bas.',
    tutStep5B3: '<strong>İstediğin An Dön:</strong> Dövüşler arasında istediğin zaman Ludus avlusuna geri dönebilirsin.',
    tutStep6Title: 'Yol Mantığı: Dallanan Rotalar ve Savaş Sisi',
    tutStep6Body: 'Haritada en alttaki <strong>START</strong> noktasından yukarı tırmanarak 12. aşamadaki <strong>Kolezyum BOSS</strong> durağına ulaşmaya çalışırsın.',
    tutStep6B1: '<strong>Çizgileri Takip Et:</strong> Sadece bulunduğun noktadan çizgiyle bağlı, turuncu parlayan <strong>ulaşılabilir duraklara</strong> ilerleyebilirsin; dallanan yollardan stratejik seçim yap.',
    tutStep6B2: '<strong>Her Yürüyüş = 1 Yeni Gün:</strong> İlerlediğinde 1 gün geçer, gladyatör başına <code>1 Erzak</code> harcanır, yaralar 1 gün iyileşir ve herkesin talim hakkı yenilenir.',
    tutStep6B3: '<strong>Savaş Sisi (❓):</strong> Haritada yalnızca önündeki <strong>2–3 aşamayı</strong> görebilirsin; ilerledikçe sis dağılır ve yeni duraklar açılır.',
    tutStep7Title: 'Rota Keşfi, Durak Türleri ve Arena Emirleri',
    tutStep7Body: 'Bir durağa girmeden önce sağdaki <strong>Rota Keşfi</strong> paneliyle önünü incele.',
    tutStep7B1: '<strong>Üzerine Gel & İncele:</strong> Haritadaki herhangi bir durağın üzerine geldiğinde <strong>Düşman Okulu</strong>, <strong>Tehlike (💀)</strong> ve rastgele <strong>Maç Kuralı</strong> (Zincirli, 1v2, Teke Tek vb.) burada görünür.',
    tutStep7B2: '<strong>Durak Dengesi:</strong> Nadir ganimet veren ⚔️ Arena ve 💀 Seçkin Çukur savaşlarını; ⚖️ Pazar, ⚒️ Demirhane, ♨️ Hekim, ⛓️ Köle Pazarı ve 🎲 Bahis ile dengele.',
    tutStep7B3: '<strong>Arena Emirleri:</strong> <code>Q/W/E/R/T</code> savaşçı seç · <code>A</code> TÜMÜ · <code>1–7</code> emir · <code>Boşluk</code> Duraklat. Canlı <strong>İtaat %</strong> Sadakat, Moral ve Özelliklere bağlıdır!',
  },
};

export function t(key, params = {}) {
  const dict = STRINGS[currentLang] || STRINGS.en;
  let str = dict[key] ?? STRINGS.en[key] ?? key;
  for (const [k, v] of Object.entries(params)) {
    str = str.replaceAll(`{${k}}`, String(v));
  }
  return str;
}

const TRAIT_LOC_TR = {
  brave: {
    name: 'Cesur',
    shortDesc: 'Yaralandığında asla sinmez; geri çekilme emirlerine direnir.',
    obeyBarks: ['Ludus için!', 'Çelik çeliğe!', 'Kumu tutuyorum!'],
    defyBarks: {
      retreat: ['Romalı kaçmaz!', 'Ayakta ölürüm!'],
      defend: ['Saldırı en gerçek kalkandır!'],
      default: ['Kendi savaşımı kendim veririm!'],
    },
  },
  cowardly: {
    name: 'Korkak',
    shortDesc: 'Kan akınca çabuk kaçar; savunma emirlerine hevesle uyar.',
    obeyBarks: ['Kalkanlar yukarı!', 'Geri! Yer açın!', 'Başımı eğiyorum!'],
    defyBarks: {
      attack: ['Çok kalabalıklar!', 'Katliama koşmam!'],
      finish: ['Hâlâ dişleri var — hayır!'],
      protect: ['Herkes kendi başının çaresine baksın!'],
      default: ['Yaşamak istiyorum, Lanista!'],
    },
  },
  arrogant: {
    name: 'Kibirli',
    shortDesc: 'Tedbir ve geri çekilmeyi hor görür; tek başına şöhret arar.',
    obeyBarks: ['Bir ustayı izle.', 'O zaten öldü.', 'Yetişmeye çalış!'],
    defyBarks: {
      defend: ['Kalkanlar zayıflar içindir!', 'Solucanların önünde neden eğileyim?'],
      retreat: ['Geri çekilmek mi?! Bana hakaret ediyorsun!', 'Asla sırtımı dönmem!'],
      protect: ['Kendi nefesini kendi kazansın!'],
      default: ['Tasmaya ihtiyacım yok, Lanista!'],
    },
  },
  disciplined: {
    name: 'Disiplinli',
    shortDesc: 'Kemiklerine kadar talimli; ağır baskı altında bile emre uyar.',
    obeyBarks: ['Emir anlaşıldı!', 'Kalkan kilitlendi!', 'Sözün üzerine, Lanista!'],
    defyBarks: { default: ['Duruşum şu an bozulamaz!'] },
  },
  bloodthirsty: {
    name: 'Kana Susamış',
    shortDesc: 'Katliam için yaşar; kan akarken geri çekilme ve merhameti reddeder.',
    obeyBarks: ['Daha fazla kan!', 'Onları deş!', 'Kimse sağ çıkmayacak!'],
    defyBarks: {
      retreat: ['Bırak kanasın!', 'Demir tadı aldım — durmayacağım!'],
      defend: ['Boğazı açıkken neden bekleyeyim?!'],
      hold: ['Kılıcım susadı — ilerliyorum!'],
      default: ['Kan, kan ister!'],
    },
  },
  loyal: {
    name: 'Sadık',
    shortDesc: 'Ludus’a adanmış; en tehlikeli emirlere bile tereddütsüz uyar.',
    obeyBarks: ['Hanemiz için!', 'Yanındayım efendim!', 'Onurum üzerine!'],
    defyBarks: {
      retreat: ['Kardeşlerimizi terk etmeyeceğim!'],
      default: ['Affet beni — önce vurmalıyım!'],
    },
  },
  rebellious: {
    name: 'Asi',
    shortDesc: 'Zincirden ve otoriteden nefret eder; doğrudan emirlere sıkça karşı çıkar.',
    obeyBarks: ['Pekâlâ... bu seferlik.', 'Sadece ben de ölmesini istediğim için.'],
    defyBarks: {
      hold: ['Düdükle emir almam!'],
      defend: ['Benim yerime sen kanamıyorsun, Lanista!'],
      retreat: ['Ne zaman koşacağımı bana söyleme!'],
      default: ['Nasıl istersem öyle savaşırım!'],
    },
  },
  tactical: {
    name: 'Taktikçi',
    shortDesc: 'Mesafe ve açıkları okur; Odaklan, Pozisyon Tut ve Koru’da ustadır.',
    obeyBarks: ['Yan kanadı sıkıştırıyorum!', 'Açıyı kapatıyorum.', 'Akıllıca emir, Lanista.'],
    defyBarks: {
      attack: ['Körlemesine hücum intihardır — gardı tutuyorum!'],
      finish: ['Bu bir tuzak — açığını bekliyorum!'],
      default: ['Yan kanatta daha iyi açı var!'],
    },
  },
  aggressive: {
    name: 'Saldırgan',
    shortDesc: 'Amansız ileri baskı; Saldır ve Bitir Onu emirlerini sever.',
    obeyBarks: ['İleri!', 'Hatlarını kırın!', 'Kumu ez!'],
    defyBarks: {
      defend: ['Geri adım yok — vuruyorum!'],
      hold: ['Yerinde durmak ölüm getirir!'],
      retreat: ['Nefesim varken asla!'],
      default: ['Daima ileri!'],
    },
  },
  cautious: {
    name: 'Temkinli',
    shortDesc: 'Pervasız hücumlardansa hayatta kalmaya ve gard disiplinine değer verir.',
    obeyBarks: ['Kaburgayı koruyorum.', 'Dengeli tempo.', 'Ölçülü çelik.'],
    defyBarks: {
      attack: ['Çok açığım — gardımı koruyorum!'],
      finish: ['Kılıcı düşene kadar bekle!'],
      default: ['Sabır adamı hayatta tutar.'],
    },
  },
};

export function getTraitLoc(traitObj) {
  if (!traitObj) return { name: '', shortDesc: '', obeyBarks: [], defyBarks: {} };
  if (currentLang === 'tr' && TRAIT_LOC_TR[traitObj.id]) {
    return TRAIT_LOC_TR[traitObj.id];
  }
  return traitObj;
}

const STYLE_TR = {
  'Pit Recruit': 'Çukur Acemisi',
  'Iron Wall': 'Demir Duvar',
  'Blood Reaper': 'Kan Biçicisi',
  'Arena Tactician': 'Arena Taktikçisi',
  'Agile Duelist': 'Çevik Düellocu',
  'Titan Breaker': 'Titan Kıran',
  'Seasoned Veteran': 'Kıdemli Gazi',
};

export function getStyleLabel(style) {
  return currentLang === 'tr' ? (STYLE_TR[style] || style) : style;
}

const REL_TR = {
  'Sworn Brothers': { label: 'Kan Kardeşi', effect: '+%28 Koru itaati ve savaşta kurtarma' },
  'Companions': { label: 'Yoldaş', effect: '+%12 Koru itaati' },
  'Neutral': { label: 'Nötr', effect: 'Etki yok' },
  'Rivals': { label: 'Rakip', effect: '-%25 Koru itaati' },
  'Bitter Enemies': { label: 'Kanlı Düşman', effect: '-%45 Koru itaati; yardımı reddedebilir' },
};

export function getRelLoc(info) {
  if (currentLang === 'tr' && REL_TR[info.label]) {
    return { ...info, ...REL_TR[info.label] };
  }
  return info;
}

const DRILL_TR = {
  strength: { name: 'Palus Ağır Vuruşları', desc: 'Ham güç için ağır meşe direklerini doğra.', effectText: '+1 Güç, +1 Tecrübe' },
  endurance: { name: 'Kum Çuvalı Koşusu', desc: 'Öğle güneşi altında ağırlıklı turlar koş.', effectText: '+1 Dayanıklılık, +5 Maks Can' },
  weapon: { name: 'Kılıç ve Keskinlik Ustalığı', desc: 'Zamanlama, menzil ve ölümcül açıklıkları keskinleştir.', effectText: '+1 Güç veya Çeviklik, +2 Tecrübe' },
  defense: { name: 'Scutum Duvarı Talimi', desc: 'Ağır darbeleri em ve kalkan duruşunu kilitle.', effectText: '+1 Savunma, +1 Disiplin' },
  agility: { name: 'Çukur Ayak Oyunu', desc: 'Gevşek kumda sallanan tahta sarkaçlardan sıyrıl.', effectText: '+1 Çeviklik, +1 Zekâ' },
  tactics: { name: 'Doctore Taktik Tahtası', desc: 'Arena dizilişlerini ve emir işaretlerini çalış.', effectText: '+1 Zekâ, +1 Disiplin, +4 Sadakat' },
  sparring: { name: 'Tahta Kılıç İdmanı', desc: 'Seçilen takım arkadaşıyla canlı idman. Beceri ve bağ kurar.', effectText: 'İkisine +2 Tecrübe, Bağ +/-' },
};

export function getDrillLoc(drill) {
  if (currentLang === 'tr' && DRILL_TR[drill.id]) {
    return { ...drill, ...DRILL_TR[drill.id] };
  }
  return drill;
}

const INJURY_TR = {
  sprained_knee: 'Burkulmuş Diz',
  cracked_ribs: 'Çatlak Kaburga',
  gashed_shoulder: 'Yaralı Kılıç Kolu',
  concussed: 'Çınlayan Kafa',
};
const TRAUMA_TR = {
  blood_dread: 'Arena Dehşeti',
  shell_shock: 'Ağ Fobisi',
};
const SCAR_TR = {
  'Cheek Slash': 'Yanak Kesiği',
  'Broken Nose': 'Kırık Burun',
  'Brow Cleave': 'Kaş Yarığı',
  'Shoulder Brand': 'Omuz Dağı',
  'Jaw Notch': 'Çene Çentiği',
  'Chest X-Scar': 'Göğüs Çarpı İzi',
  'Branded Flank': 'Dağlanmış Yan',
};

export function getInjuryName(inj) {
  return currentLang === 'tr' ? (INJURY_TR[inj.id] || inj.name) : inj.name;
}
export function getTraumaName(tr) {
  return currentLang === 'tr' ? (TRAUMA_TR[tr.id] || tr.name) : tr.name;
}
export function getScarName(scar) {
  return currentLang === 'tr' ? (SCAR_TR[scar] || scar) : scar;
}

const RARITY_LABELS = {
  en: {
    common: 'Common',
    tempered: 'Uncommon',
    masterwork: 'Rare',
    epic: 'Epic',
    relic: 'Legendary',
  },
  tr: {
    common: 'Sıradan',
    tempered: 'Kaliteli',
    masterwork: 'Ender',
    epic: 'Destansı',
    relic: 'Efsanevi',
  },
};

const WEAPON_NAMES = {
  en: {
    gladius: { name: 'Gladius', desc: 'Tower shield frontliner (52px); Shield Slam knockback on block & Shield Wall aura.' },
    dual_sicae: { name: 'Sica', desc: 'Twin curved blades (46px); offhand Double-Flurry, 3× Bleeding, and Evasive Dodge Roll (Light/Medium armor).' },
    spear: { name: 'Hasta', desc: 'Longest polearm (96px); keeps distance, pushes foes back, and Brace-Impales chargers.' },
    trident_net: { name: 'Trident', desc: 'Kiting skirmisher (84px); throws a blocking-nullifying Net, Skewers netted foes, and Evasive Back-Roll (Light/Medium).' },
    heavy_axe: { name: 'Dolabra', desc: 'Two-handed war axe (64px); 130° AoE Cleave hits multiple foes and Shatters shields.' },
    daggers: { name: 'Pugio', desc: 'Close assassin blades (34px); Flank Dash, Backstab stagger, and high-chance Agile Dodge Roll.' },
  },
  tr: {
    gladius: { name: 'Gladius', desc: 'Kule kalkanlı ön saf silahı (52px); blokta Kalkan Çarpması ve Kalkan Duvarı aurası verir.' },
    dual_sicae: { name: 'Sica', desc: 'Çift eğri bıçak (46px); ikinci el Çifte Darbe vurur, Kanama biriktirir ve Hafif/Orta zırhta Sıyrılma Taklası atar.' },
    spear: { name: 'Hasta Mızrağı', desc: 'En uzun menzil (96px); mesafe korur, rakipleri geri iter ve yaklaşanı mızrakla durdurur.' },
    trident_net: { name: 'Zıpkın', desc: 'Mesafe koruyan ağcı (84px); Ağ atar, zırh deler ve Hafif/Orta zırhta Geri Takla ile mesafe açar.' },
    heavy_axe: { name: 'Savaş Baltası', desc: 'Çift elli ağır balta (64px); 130° geniş AoE Savurma ile önündekileri biçer ve kalkan parçalar.' },
    daggers: { name: 'Hançer', desc: 'Yakın suikast bıçakları (34px); Sızma Atılışı, sırt darbesi ve yüksek şanslı Akrobatik Takla atar.' },
  },
};

const ARMOR_NAMES = {
  en: {
    light: { name: 'Galerus', desc: 'Minimal bronze shoulder guard; maximum footwork and endurance.' },
    medium: { name: 'Lorica Squamata', desc: 'Bronze scale harness and crested helm; reliable all-rounder.' },
    heavy: { name: 'Lorica Segmentata', desc: 'Heavy banded iron plate and full visor; built to endure.' },
  },
  tr: {
    light: { name: 'Deri Galerus', desc: 'Asgari bronz omuzluk; azami çeviklik ve dayanıklılık.' },
    medium: { name: 'Bronz Lorica', desc: 'Bronz pullu zırh ve sorguçlu miğfer; dengeli koruma.' },
    heavy: { name: 'Demir Segmentata', desc: 'Ağır şerit demir plaka ve tam vizör; dayanmak için yapılmış.' },
  },
};

const PERK_TEXTS = {
  en: {
    minor_crit: '+5% Crit Chance',
    minor_block: '+5% Block Chance',
    minor_hp: '+10 Max HP',
    keen: 'Keen: +10–14% Crit Chance',
    swift: 'Swift: +12–16% Attack Speed',
    bulwark: 'Bulwark: +10–14% Block Chance',
    stalwart: 'Stalwart: +22–32 Max HP',
    disciplined: 'Veteran Trim: +2–3 Discipline',
    lifesteal: '★ Sanguine Edge: Heals 18% of damage dealt',
    execute: '★ Caesar’s Verdict: +35% DMG vs foes below 45% HP',
    thunder: '★ Mars’s Fury: 25% chance on hit to stagger foe',
    aegis: '★ Aegis of Rome: +15% Block & +15 starting Morale',
    unbroken: '★ Unbroken Legion: -25% damage taken below 40% HP',
  },
  tr: {
    minor_crit: '+%5 Kritik Şansı',
    minor_block: '+%5 Blok Şansı',
    minor_hp: '+10 Maks Can',
    keen: 'Keskin: +%10–14 Kritik Şansı',
    swift: 'Çevik: +%12–16 Saldırı Hızı',
    bulwark: 'Siper: +%10–14 Blok Şansı',
    stalwart: 'Sağlam: +22–32 Maks Can',
    disciplined: 'Gazi İşlemesi: +2–3 Disiplin',
    lifesteal: '★ Kanlı Keskinlik: Verilen hasarın %18’ini can olarak yeniler',
    execute: '★ Sezar’ın Hükmü: %45 can altındaki rakiplere +%35 hasar',
    thunder: '★ Mars’ın Öfkesi: Vuruşta %25 ihtimalle rakibi sersemletir',
    aegis: '★ Roma Kalkanı: +%15 Blok ve savaşa +15 Moral ile başlar',
    unbroken: '★ Kırılmaz Lejyon: %40 can altında -%25 hasar alır',
  },
};

export function getRarityLabel(rarObjOrId) {
  const id = typeof rarObjOrId === 'string' ? rarObjOrId : rarObjOrId?.id || 'common';
  return (RARITY_LABELS[currentLang] || RARITY_LABELS.en)[id] || id;
}

export function renderRarityBadge(rarityId = 'common') {
  const label = getRarityLabel(rarityId);
  return `<span class="rarity-pill rarity-pill-${rarityId}" data-tip="rarity_${rarityId}">${label}</span>`;
}

export function getItemName(item) {
  if (!item) return '';
  const lang = currentLang === 'tr' ? 'tr' : 'en';
  const rarId = item.rarity || 'common';
  const rarLabel = RARITY_LABELS[lang][rarId] || '';
  const rarPrefix = rarId !== 'common' && rarLabel ? `${rarLabel} ` : '';
  const upg = item.upgradeLevel > 0 ? ` +${item.upgradeLevel}` : '';
  if (item.slot === 'weapon') {
    const base = WEAPON_NAMES[lang][item.archetype]?.name || item.name;
    return `${rarPrefix}${base}${upg}`.trim();
  }
  const base = ARMOR_NAMES[lang][item.armorClass]?.name || item.name;
  return `${rarPrefix}${base}${upg}`.trim();
}

export function getItemDesc(item) {
  if (!item) return '';
  const lang = currentLang === 'tr' ? 'tr' : 'en';
  if (item.slot === 'weapon') return WEAPON_NAMES[lang][item.archetype]?.desc || item.specialDesc || '';
  return ARMOR_NAMES[lang][item.armorClass]?.desc || item.desc || '';
}

export function getItemPerkLines(item) {
  if (!item) return [];
  const dict = PERK_TEXTS[currentLang] || PERK_TEXTS.en;
  const lines = [];
  if (item.perkId && dict[item.perkId]) lines.push(dict[item.perkId]);
  if (item.passiveId && dict[item.passiveId]) lines.push(dict[item.passiveId]);
  return lines;
}

const NODE_META_TR = {
  start: { label: 'Ludus Kapısı', desc: 'Gladyatör okulun Via Appia boyunca yola çıkıyor.' },
  arena: { label: 'Arena Dövüşü', desc: 'Rakip bir Ludus’a karşı kum dövüşü. Coin ve Şan kazandırır.' },
  elite: { label: 'Seçkin Çukur', desc: 'Su verilmiş/usta işi ganimetler ve yüksek Şan sunan ölümcül şampiyonlar.' },
  market: { label: 'Forum Pazarı', desc: 'Silah, zırh ve erzak satın al ya da ganimet sat.' },
  blacksmith: { label: 'Faber Demirhanesi', desc: 'Mevcut silah ve zırhları (+1 ile +3 arası) güçlendir.' },
  medicus: { label: 'Roma Hamamı', desc: 'Ücretsiz şifalı sular, indirimli ameliyat ve Asklepios kutsamaları.' },
  recruit: { label: 'Köle Pazarı', desc: 'Kadronu güçlendirmek için yeni gladyatörleri incele ve satın al.' },
  training: { label: 'Campus Talim Alanı', desc: 'Bonus özellik kazandıran yüksek yoğunluklu takım talimleri.' },
  event: { label: 'Yol Karşılaşması', desc: 'Öngörülemez Roma entrikaları, pazarlıklar veya ikilemler.' },
  gamble: { label: 'Tali ve Çukur Bahisleri', desc: 'Roma aşık kemiği zarlarında veya yan çukur dövüşlerinde Coin riske at.' },
  boss: { label: 'Kolezyum Finalleri', desc: 'Nihai zafer için İmparator’un huzurunda Spiculus Invictus ile yüzleş.' },
};

export function getNodeMetaLoc(type, fallbackMeta) {
  if (currentLang === 'tr' && NODE_META_TR[type]) return NODE_META_TR[type];
  return fallbackMeta;
}

const SCHOOL_TR = {
  iron_phalanx: { subtitle: 'Demir Falanks', doctrine: 'Disiplinli kalkan duvarları ve mızrak menzili. Önden yarması zordur; yanlardan kuşat.' },
  thracian_hounds: { subtitle: 'Çılgın Çukur Yağmacıları', doctrine: 'Amansız saldırgan hücumlar ve kanatan bıçaklar. İnce zırhlarını cezalandır.' },
  house_aurelius: { subtitle: 'Yaldızlı Düellocular', doctrine: 'Geri çekilmeyi reddeden ve tekil zafer kovalayan kibirli soylu şampiyonlar.' },
  neapolis_casters: { subtitle: 'Taktikçi Ağcılar', doctrine: 'Ağlar, zıpkınlar ve hızlı hançerler. Dalmadan önce yanlarını kolla.' },
  capuan_butchers: { subtitle: 'Asi Ağır Baltacılar', doctrine: 'Kalkanları parçalayan vahşi çift elli baltalar, ancak disiplinleri kırılgandır.' },
  praetorian_auxilia: { subtitle: 'İmparatorluk Muhafız Birliği', doctrine: 'Çelik gibi morali ve keskin silahlarıyla Roma’ya sadık seçkin savaşçılar.' },
};

export function getSchoolLoc(school) {
  if (!school) return { subtitle: '', doctrine: '' };
  if (currentLang === 'tr' && SCHOOL_TR[school.id]) {
    return { ...school, ...SCHOOL_TR[school.id] };
  }
  return school;
}

const TOOLTIPS = {
  en: {
    tip_str: {
      title: 'Strength (STR)',
      body: 'Increases raw melee weapon damage (+0.85 DMG per point). Reaching 13+ helps evolve into the Titan Breaker combat style (+3 DMG).',
    },
    tip_agi: {
      title: 'Agility (AGI)',
      body: 'Boosts arena movement speed, attack speed, and critical strike chance (+0.7% CRIT per point). High AGI unlocks the Agile Duelist style.',
    },
    tip_end: {
      title: 'Endurance (END)',
      body: 'Raises Maximum HP (+4.5 HP per point) and Maximum Stamina (+3 per point). Also improves survival odds during post-down Death Saves!',
    },
    tip_def: {
      title: 'Defense (DEF)',
      body: 'Reduces incoming damage through armor mitigation and raises Block Chance (+1.4% BLK per point). High DEF with heavy armor forms the Iron Wall style.',
    },
    tip_int: {
      title: 'Intelligence (INT)',
      body: 'Reflects tactical awareness in the pit. Reaching 12+ unlocks the Arena Tactician combat style (+6% CRIT chance).',
    },
    tip_dis: {
      title: 'Discipline (DIS)',
      body: 'Crucial for command obedience! Every point above 10 adds +2.5% chance that your gladiator obeys tactical orders under pressure.',
    },
    tip_agg: {
      title: 'Aggression (AGG)',
      body: 'Drives relentless offense. Reaching 13+ evolves into the Blood Reaper style (+3 DMG) and encourages ruthless attacks.',
    },
    tip_exp: {
      title: 'Experience (EXP)',
      body: 'Gained from training drills, sparring, and arena victories (+2 EXP per bout +1 per kill). At 2+ EXP a fighter sheds the Pit Recruit rank and unlocks specialized Combat Styles.',
    },
    tip_dmg: {
      title: 'Damage (DMG)',
      body: 'Base strike damage combining Weapon DMG, Strength, Combat Style bonus, and Fatigue penalty (-12% at 80+ FTG, -22% at 90+, -30% over 100%).',
    },
    tip_spd: {
      title: 'Attack Speed (SPD)',
      body: 'Strikes per second in real-time combat. Scales with Weapon Speed, Agility, Swift affixes, and Fatigue.',
    },
    tip_blk: {
      title: 'Block Chance (BLK)',
      body: 'Chance to negate an incoming strike completely with shield or guard. Boosted further by DEFEND! (+34%) and HOLD! (+18%) orders.',
    },
    tip_crit: {
      title: 'Critical Chance (CRIT)',
      body: 'Chance to deal 1.55× damage with heavy knockback. Boosted by Agility, weapons, Keen perks, and FINISH HIM! (+12%).',
    },
    tip_mov: {
      title: 'Movement Speed (MOV)',
      body: 'How fast the gladiator crosses the sand. Scales with Agility and Armor weight (Light 112%, Medium 100%, Heavy 86%).',
    },
    tip_hp: {
      title: 'Health (HP)',
      body: 'If a gladiator drops to 0 HP in the arena, they collapse and face a Death Save—risking grievous scars, injuries, trauma, or permanent death! Recover HP via Rest, Bath & Wine, Squad Feast, or winning battles.',
    },
    tip_mor: {
      title: 'Morale (MOR)',
      body: 'Current battle spirit. Higher Morale improves command obedience (+0.28% per point above 55). Drops from starvation, defeats, or losing friends; rises from victories, feasts, and baths.',
    },
    tip_ftg: {
      title: 'Fatigue (FTG)',
      body: 'Builds up from drills (+12–24) & battles (+16). Thresholds: 60%+ drains Morale (-5); 80–99% cuts combat stats (-12% / -22%) & risks drill injury; 100%+ deals HP strain damage & -30% stats! Recover via Rest, Bath & Wine, or marching.',
    },
    tip_stamina: {
      title: 'Stamina (ST)',
      body: 'Spent on every weapon swing in real-time combat. Regenerates slowly while fighting and rapidly when ordered to DEFEND! or RETREAT!.',
    },
    tip_loyalty: {
      title: 'Loyalty',
      body: 'Devotion to you as Lanista. Directly boosts command obedience (+0.45% per point above 55). Raised by fair treatment, feasts, and honorable choices.',
    },
    tip_style: {
      title: 'Combat Style',
      body: 'Evolves automatically once EXP reaches 2+ based on your fighter’s highest attributes and traits: Iron Wall (+8% BLK), Blood Reaper / Titan Breaker (+3 DMG), or Arena Tactician / Agile Duelist (+6% CRIT).',
    },
    tip_gold: {
      title: 'Coin',
      body: 'Roman silver coin used to buy weapons, armor, and food at Markets, temper gear at Forges, recruit new fighters, and pay for Bath & Wine or Surgeons.',
    },
    tip_food: {
      title: 'Food Rations',
      body: 'Consumed daily when marching to a new map destination (1 Food per living gladiator). You can also spend 6 Food for a Squad Feast (+20% HP & +8 Morale to all). Running out causes starvation!',
    },
    tip_gloria: {
      title: 'Gloria (Fame)',
      body: 'Your Ludus’s renown across Rome, earned by winning arena bouts, pleasing crowds, and honorable deeds.',
    },
    tip_favor: {
      title: 'Favor Populi (Crowd Favor)',
      body: 'Measures how thrilled the amphitheater crowd is! Rises on kills, crits, and bold defiance; drops on prolonged retreats. Reaching 82+ triggers the ROAR OF ROME (+35 Coin & team Morale surge)!',
    },
  },
  tr: {
    tip_str: {
      title: 'Güç (STR)',
      body: 'Yakın dövüş silah hasarını artırır (puan başına +0.85 Hasar). 13+ Güç, Titan Kıran dövüş stilini (+3 Hasar) açmaya yardımcı olur.',
    },
    tip_agi: {
      title: 'Çeviklik (AGI)',
      body: 'Arenadaki hareket hızını, saldırı hızını ve kritik vuruş şansını (puan başına +%0.7 Kritik) artırır. Yüksek Çeviklik, Çevik Düellocu stilini açar.',
    },
    tip_end: {
      title: 'Dayanıklılık (END)',
      body: 'Azami Canı (puan başına +4.5 Can) ve Azami Kondisyonu (+3) yükseltir. Ayrıca savaşta düştükten sonraki Ölüm Zarından sağ çıkma şansını artırır!',
    },
    tip_def: {
      title: 'Savunma (DEF)',
      body: 'Zırh hasar azaltmasını ve Blok Şansını (puan başına +%1.4 Blok) artırır. Ağır zırhla birleştiğinde Demir Duvar stilini oluşturur.',
    },
    tip_int: {
      title: 'Zekâ (INT)',
      body: 'Arenadaki taktiksel farkındalığı temsil eder. 12+ Zekâ, Arena Taktikçisi stilini (+%6 Kritik şansı) açar.',
    },
    tip_dis: {
      title: 'Disiplin (DIS)',
      body: 'Emirlere itaat için en kritik özelliktir! 10 üzerindeki her puan, savaşçının baskı altında emirlerine itaat etme olasılığını +%2.5 artırır.',
    },
    tip_agg: {
      title: 'Saldırganlık (AGG)',
      body: 'Amansız hücum dürtüsü sağlar. 13+ Saldırganlık, Kan Biçicisi stilini (+3 Hasar) açar ve acımasız saldırıları teşvik eder.',
    },
    tip_exp: {
      title: 'Tecrübe (EXP)',
      body: 'Talimlerden, idmanlardan ve arena zaferlerinden kazanılır (maç başına +2, leş başına +1). 2+ Tecrübeye ulaşan savaşçı Çukur Acemisi rütbesinden çıkıp uzman Dövüş Stilleri kazanır.',
    },
    tip_dmg: {
      title: 'Hasar (DMG)',
      body: 'Silah hasarı, Güç, Dövüş Stili bonusu ve Yorgunluk cezasının birleşimidir (80+ YOR’da -%12, 90+ YOR’da -%22, 100+ YOR’da -%30 düşer).',
    },
    tip_spd: {
      title: 'Saldırı Hızı (SPD)',
      body: 'Gerçek zamanlı savaşta saniye başına vuruş sayısı. Silah hızı, Çeviklik, Çevik efsunları ve Yorgunluğa bağlıdır.',
    },
    tip_blk: {
      title: 'Blok Şansı (BLK)',
      body: 'Gelen bir saldırıyı kalkan veya gard ile tamamen savuşturma şansı. SAVUN! (+%34) ve POZİSYON TUT! (+%18) emirleriyle artar.',
    },
    tip_crit: {
      title: 'Kritik Şansı (CRIT)',
      body: '1.55× hasar vurup rakibi geri savurma şansı. Çeviklik, silahlar, Keskin özellikleri ve BİTİR ONU! (+%12) emriyle artar.',
    },
    tip_mov: {
      title: 'Hareket Hızı (MOV)',
      body: 'Gladyatörün kumda koşma hızı. Çeviklik ve Zırh ağırlığına bağlıdır (Hafif %112, Orta %100, Ağır %86).',
    },
    tip_hp: {
      title: 'Can (HP)',
      body: 'Arenada 0 Cana düşen gladyatör yere yığılır ve Ölüm Zarı atar — ağır yaralar, kalıcı izler, travma veya kalıcı ölüm riski taşır! Dinlen, Hamam ve Şarap, Takım Ziyafeti veya zaferlerle iyileşir.',
    },
    tip_mor: {
      title: 'Moral (MOR)',
      body: 'Anlık savaş ruhu. Yüksek Moral emir itaatini artırır (55 üzerindeki her puan +%0.28). Açlık, yenilgiler veya arkadaş kaybıyla düşer; zafer, ziyafet ve hamamla yükselir.',
    },
    tip_ftg: {
      title: 'Yorgunluk (YOR)',
      body: 'Talim (+12–24) ve savaş (+16) ile birikir. Eşik etkileri: %60+ Moral düşürür (-5); %80–99 savaş statlarını düşürür (-%12 / -%22) ve sakatlık riski açar; %100+ ise doğrudan Can hasarı verir ve statları -%30 kırar! Dinlen, Hamam ve Şarap veya yürüyüşle azalır.',
    },
    tip_stamina: {
      title: 'Kondisyon (ST)',
      body: 'Gerçek zamanlı savaşta her silah savuruşunda harcanır. Dövüşürken yavaşça, SAVUN! veya GERİ ÇEKİL! emirlerinde ise hızla yenilenir.',
    },
    tip_loyalty: {
      title: 'Sadakat',
      body: 'Lanista olarak sana olan bağlılık. Emir itaatini doğrudan artırır (55 üzerindeki her puan +%0.45). Adil yönetim, ziyafetler ve onurlu kararlarla yükselir.',
    },
    tip_style: {
      title: 'Dövüş Stili',
      body: 'Tecrübe 2+ olduğunda savaşçının en güçlü özelliklerine göre otomatik evrilir: Demir Duvar (+%8 Blok), Kan Biçicisi / Titan Kıran (+3 Hasar) veya Arena Taktikçisi / Çevik Düellocu (+%6 Kritik).',
    },
    tip_gold: {
      title: 'Coin (Altın)',
      body: 'Pazarlardan silah, zırh ve erzak almak, Demirhanede eşya güçlendirmek, yeni savaşçı kiralamak ve Hamam/Cerrah masrafları için kullanılan Roma gümüş sikkesi.',
    },
    tip_food: {
      title: 'Erzak',
      body: 'Haritada yeni bir durağa yürürken günlük tüketilir (hayattaki her gladyatör için 1 Erzak). Ayrıca 6 Erzak harcayarak Takım Ziyafeti (herkese +%20 Can ve +8 Moral) verebilirsin. Tükenirse açlık başlar!',
    },
    tip_gloria: {
      title: 'Şan (Gloria)',
      body: 'Ludus’unun Roma çapındaki ünü. Arena zaferleri, tribünleri coşturmak ve onurlu kararlarla kazanılır.',
    },
    tip_favor: {
      title: 'Halkın Gözdesi (Favor Populi)',
      body: 'Amfitiyatro kalabalığının coşkusunu ölçer! Leş, kritik vuruş ve cesur başkaldırılarla yükselir; uzun süre kaçınca düşer. 82+ puana ulaşınca ROMA’NIN KÜKREMESİ (+35 Coin ve takım Morali) tetiklenir!',
    },
  },
};

const CLASS_TOOLTIPS = {
  en: {
    gladius: { title: 'Murmillo (Gladius · 52px)', body: 'Tower Shield Frontliner: Blocking triggers a knockback Shield Slam (6 DMG + Stagger, 100% when Defending/Holding) and grants a +15% Shield Wall Block aura to nearby allies.' },
    dual_sicae: { title: 'Dimachaerus (Sica · 46px)', body: 'Twin-Blade Flurry Reaper: Chains an offhand Double-Flurry slash, stacks Bleeding up to 3×, and triggers an evasive Flanking Dodge Roll (i-frames + quick counter, disabled in Heavy armor).' },
    spear: { title: 'Hoplomachus (Hasta · 96px)', body: 'Longest-Reach Polearm: Steps back to kite brawlers, pushes foes back from sweet-spot range, and automatically Brace-Impales approaching enemies (Stagger + 22px push).' },
    trident_net: { title: 'Retiarius (Trident · 84px)', body: 'Kiting Net-Caster: Throws a weighted Net that roots for 3.2s and disables blocking, keeps range with backsteps, performs an Evasive Back-Roll (Light/Medium armor), and Hook-Skewers netted foes.' },
    heavy_axe: { title: 'Secutor Heavy (Dolabra · 64px)', body: 'AoE Guard-Breaker: Massive 130° Cleave hits all enemies in front, crushes shields (-18% Block), and has 50% Guard Shatter on blocked hits to deal 55% damage through blocks!' },
    daggers: { title: 'Velites (Pugio · 34px)', body: 'Point-Blank Assassin: Performs a Shadow-Flank Dash behind enemies, Agile Dodge Roll with full i-frames (+26% base, up to 44% with Defend/Light armor & AGI), and +42% Backstab Stagger.' },
    lion_claws: { title: 'Numidian Arena Lion (48px)', body: 'Ferocious Bestiarii predator: Leaps onto distant targets with a Pounce strike (+25% damage, Stagger, and Bleed).' },
    hound_fangs: { title: 'Roman War Hound (38px)', body: 'Swift Pack Hunter: Closes distance rapidly and gains +25% Pack Frenzy damage whenever another ally is beside its target.' },
  },
  tr: {
    gladius: { title: 'Murmillo (Gladius · 52px)', body: 'Kule Kalkanlı Ön Saf: Blok yapınca rakibi 24px savurup sersemleten Kalkan Çarpması vurur (Savun/Pozisyon Tut emrinde %100) ve yakındaki dostlara +%15 Kalkan Duvarı bloku verir.' },
    dual_sicae: { title: 'Dimachaerus (Sica · 46px)', body: 'Çift Bıçak Biçicisi: Her saldırıda Çifte Darbe (Flurry) zincirler, 3 kata kadar Kanama biriktirir ve Hafif/Orta zırhta yanlara Sıyrılma Taklası atarak (hasarsız i-frame + hızlı karşı darbe) saldırılardan kaçar.' },
    spear: { title: 'Hoplomachus (Hasta · 96px)', body: 'En Uzun Menzilli Mızrakçı: Yaklaşan rakipten geri adım atarak mesafe korur, mızrak ucundan geri iter ve hücum edenleri otomatik Mızrak Kurulumuyla durdurup savurur.' },
    trident_net: { title: 'Retiarius (Zıpkın · 84px)', body: 'Mesafe Koruyan Ağcı: Fırlattığı Ağ rakibi 3.2sn sabitler ve blok şansını sıfırlar; Hafif/Orta zırhta Geri Takla ile mesafe açar ve ağa takılı hedeflere zırhı yok sayan Delici Zıpkın saplar.' },
    heavy_axe: { title: 'Secutor Heavy (Savaş Baltası · 64px)', body: 'Alan Hasarcısı & Kalkan Kıran: 130° geniş Savurma ile önündeki tüm düşmanlara vurur ve bloklanan darbelerde %50 şansla kalkanı parçalayıp blok içinden hasar geçirir.' },
    daggers: { title: 'Velites (Hançer · 34px)', body: 'Yakın Mesafe Suikastçısı: Rakiplerin arkasına Gölge Atılışı yapar, Hafif/Orta zırhta tam i-frame korumasılı Akrobatik Takla (%26 taban, Savunma/Hafif zırh ve AGI ile %44\'e kadar) atar ve arkadan +%42 sersemleten sırt darbesi vurur.' },
    lion_claws: { title: 'Numidya Arena Aslanı (48px)', body: 'Vahşi Bestiarii yırtıcısı: Uzaktaki hedeflere Sıçrama saldırısıyla atılıp (+%25 hasar, sersemletme ve Kanama) vurur.' },
    hound_fangs: { title: 'Roma Savaş Tazısı (38px)', body: 'Süratli Sürü Avcısı: Hızla hedefe yaklaşır ve yanında başka bir dost varken +%25 Sürü Öfkesi hasarı vurur.' },
  },
};

const ARMOR_TOOLTIPS = {
  en: {
    light: { title: 'Light Armor (Galerus)', body: '+12% Movement Speed & +14% Max Stamina, minimal Defense (4). Ideal for agile dodgers and Retiarii.' },
    medium: { title: 'Medium Armor (Lorica Squamata)', body: 'Balanced Defense (9) and +26 Max HP with zero speed or stamina penalty.' },
    heavy: { title: 'Heavy Armor (Lorica Segmentata)', body: 'High Defense (15) and +46 Max HP to survive brutal hits, at the cost of -14% Movement Speed & -12% Stamina.' },
  },
  tr: {
    light: { title: 'Hafif Zırh (Deri Galerus)', body: '+%12 Hareket Hızı ve +%14 Maks Kondisyon, düşük Savunma (4). Çevik kaçınmacılar ve Retiarius için idealdir.' },
    medium: { title: 'Orta Zırh (Bronz Lorica)', body: 'Hız veya kondisyon cezası olmadan dengeli Savunma (9) ve +26 Maks Can.' },
    heavy: { title: 'Ağır Zırh (Demir Segmentata)', body: 'Ağır darbelere dayanmak için yüksek Savunma (15) ve +46 Maks Can; bedeli -%14 Hareket Hızı ve -%12 Kondisyon.' },
  },
};

const RARITY_TOOLTIPS = {
  en: {
    common: { title: 'Common Gear', body: 'Standard iron-grade arena equipment (1.0× base stats, no bonus affixes).' },
    tempered: { title: 'Uncommon Gear', body: 'Forged to +18% higher stats and rolls 1 minor bonus (+5% Crit, +5% Block, or +10 HP).' },
    masterwork: { title: 'Rare Gear', body: 'Master-crafted (+38% stats) with a Rare affix (Keen, Swift, Bulwark, Stalwart, or Veteran Trim).' },
    epic: { title: 'Epic Gear', body: 'Elite arena gear (+58% stats) combining a strong affix with extra Damage/Defense and Max HP.' },
    relic: { title: 'Legendary Relic', body: 'Imperial-grade relic (+80% stats, strong affix) carrying a unique combat passive such as Lifesteal, Execute, Stagger, Aegis, or Unbroken!' },
  },
  tr: {
    common: { title: 'Sıradan Ekipman', body: 'Standart demir arena teçhizatı (1.0× temel istatistik, ekstra özellik yok).' },
    tempered: { title: 'Kaliteli Ekipman', body: '+%18 daha güçlüdür ve 1 küçük bonus taşır (+%5 Kritik, +%5 Blok veya +10 Can).' },
    masterwork: { title: 'Ender Ekipman', body: 'Usta işi (+%38 istatistik) ve 1 Ender efsun taşır (Keskin, Çevik, Siper, Sağlam veya Gazi İşlemesi).' },
    epic: { title: 'Destansı Ekipman', body: 'Seçkin arena teçhizatı (+%58 istatistik); güçlü efsuna ek olarak ekstra Hasar/Savunma ve Maks Can verir.' },
    relic: { title: 'Efsanevi Yadigâr', body: 'İmparatorluk yadigârı (+%80 istatistik, güçlü efsun) ve Can Çalma, İnfaz, Sersemletme, Roma Kalkanı veya Kırılmaz Lejyon gibi eşsiz savaş pasifi taşır!' },
  },
};

export function getTooltip(key) {
  if (key && key.startsWith('trait_')) {
    const tid = key.slice(6);
    const tr = TRAITS[tid];
    if (!tr) return null;
    const tLoc = getTraitLoc(tr);
    const parts = [];
    if (tr.obedienceBase) {
      parts.push(`${currentLang === 'tr' ? 'Genel İtaat' : 'Base Obedience'} ${tr.obedienceBase > 0 ? '+' : ''}${tr.obedienceBase}%`);
    }
    const cmdEntries = Object.entries(tr.cmdMods || {})
      .filter(([, v]) => Math.abs(v) >= 8)
      .map(([cmdId, v]) => `${getCommandLabelForTip(cmdId)} ${v > 0 ? '+' : ''}${v}%`);
    if (cmdEntries.length) parts.push(cmdEntries.join(', '));
    return {
      title: tLoc.name,
      body: `${tLoc.shortDesc}${parts.length ? `<div style="margin-top:5px;color:#f2c96d;font-size:0.74rem">${parts.join(' · ')}</div>` : ''}`,
    };
  }
  if (key && key.startsWith('class_')) {
    const arch = key.slice(6);
    const dict = CLASS_TOOLTIPS[currentLang] || CLASS_TOOLTIPS.en;
    return dict[arch] || null;
  }
  if (key && key.startsWith('armor_')) {
    const cls = key.slice(6);
    const dict = ARMOR_TOOLTIPS[currentLang] || ARMOR_TOOLTIPS.en;
    return dict[cls] || null;
  }
  if (key && key.startsWith('rarity_')) {
    const rid = key.slice(7);
    const dict = RARITY_TOOLTIPS[currentLang] || RARITY_TOOLTIPS.en;
    return dict[rid] || null;
  }
  if (key && key.startsWith('rule_')) {
    const ruleId = key.slice(5);
    const r = getRuleLoc(ruleId, currentLang);
    return { title: `${r.icon} ${r.name}`, body: r.detail };
  }
  const dict = TOOLTIPS[currentLang] || TOOLTIPS.en;
  return dict[key] || TOOLTIPS.en[key] || null;
}

function getCommandLabelForTip(cmdId) {
  const dict = STRINGS[currentLang] || STRINGS.en;
  return (dict[`cmd_${cmdId}`] || cmdId).replace('!', '');
}
