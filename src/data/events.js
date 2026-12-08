/**
 * 16+ handcrafted emergent narrative events (English & Turkish) reacting to
 * living gladiators, their traits, injuries, relationships, and Ludus resources.
 */
import { createWeapon, createArmor } from './equipment.js';
import { createGladiator, addChronicle, adjustRelationship } from '../engine/gladiator.js';
import { getLang, getItemName } from './i18n.js';

function pickByTrait(gladiators, traitIds) {
  const alive = gladiators.filter((g) => g.alive);
  if (!alive.length) return null;
  const match = alive.find((g) => g.traits.some((t) => traitIds.includes(t)));
  return match || alive[Math.floor(Math.random() * alive.length)];
}

function pickPair(gladiators, lowest = true) {
  const alive = gladiators.filter((g) => g.alive);
  if (alive.length < 2) return null;
  let bestPair = [alive[0], alive[1]];
  let bestScore = lowest ? 999 : -999;
  for (let i = 0; i < alive.length; i++) {
    for (let j = i + 1; j < alive.length; j++) {
      const s = alive[i].relationships[alive[j].id] ?? 0;
      if ((lowest && s < bestScore) || (!lowest && s > bestScore)) {
        bestScore = s;
        bestPair = [alive[i], alive[j]];
      }
    }
  }
  return bestPair;
}

const trMode = () => getLang() === 'tr';

export const EVENTS = [
  {
    id: 'rudis_plea',
    build(state) {
      const g = pickByTrait(state.gladiators, ['rebellious', 'loyal', 'brave']);
      if (!g) return null;
      return {
        title: trMode() ? 'Tahta Kılıç (Rudis) Yalvarışı' : 'A Plea for the Wooden Sword',
        text: trMode()
          ? `${g.name}, alacakaranlıktan sonra avlunun tozuna diz çöküyor. Ardında bıraktığı ${g.battles} arena dövüşünün ardından, gençliği zincirlerde çürümeden özgürlüğü için bir bedel ya da şan sözü istiyor.`
          : `${g.name} kneels in the courtyard dust after dusk. With ${g.battles} arena bouts behind him, he asks you to name a price for his freedom—or promise him glory before chains claim his youth.`,
        choices: [
          {
            label: trMode()
              ? 'Onuruyla özgürlüğünü ver (Gladyatörü kaybet, +18 Şan, +12 Takım Morali)'
              : 'Grant him freedom with honor (Lose gladiator, +18 Gloria, +12 Team Morale)',
            apply(s) {
              s.gladiators = s.gladiators.filter((x) => x.id !== g.id);
              s.resources.fame += 18;
              s.gladiators.forEach((x) => { x.morale = Math.min(100, x.morale + 12); x.loyalty = Math.min(100, x.loyalty + 8); });
              return trMode()
                ? `${g.name} Rudis’i öper ve Roma sokaklarında senin adını övgüyle anarak ayrılır. Kalan savaşçıların merhametine hayran kaldı.`
                : `${g.name} kisses the Rudis and departs singing your name across Rome. Your remaining fighters admire your mercy.`;
            },
          },
          {
            label: trMode()
              ? 'Altınla sustur (-45 Dinar, +16 Sadakat, +10 Moral)'
              : 'Bribe his silence with coin (-45 Denarii, +16 Loyalty, +10 Morale)',
            disabled: state.resources.gold < 45,
            apply(s) {
              s.resources.gold -= 45;
              g.loyalty = Math.min(100, g.loyalty + 16);
              g.morale = Math.min(100, g.morale + 10);
              addChronicle(g, trMode() ? 'Altın ve gelecekte özgürlük vaadi aldı.' : 'Received coin and a promise of future freedom.');
              return trMode()
                ? `Gümüş ${g.name}’in hasretini yatıştırır. Yenilenmiş sadakatle palus direğine döner.`
                : `Silver quiets ${g.name}'s longing. He returns to the palus post with renewed loyalty.`;
            },
          },
          {
            label: trMode()
              ? 'Muhafızlara gururunu kırbaçlat (-18 Sadakat, -12 Moral, +1 Disiplin)'
              : 'Have the guards lash his pride (-18 Loyalty, -12 Morale, +1 Discipline)',
            apply(s) {
              g.loyalty = Math.max(5, g.loyalty - 18);
              g.morale = Math.max(15, g.morale - 12);
              g.attrs.dis += 1;
              addChronicle(g, trMode() ? 'Özgürlük istediği için kırbaçlandı.' : 'Was flogged for begging for freedom.');
              return trMode()
                ? `${g.name} ağzındaki kanı yutar ve sana soğuk bir nefretle bakar.`
                : `${g.name} swallows the blood in his mouth and glares at you in cold hatred.`;
            },
          },
        ],
      };
    },
  },
  {
    id: 'barracks_brawl',
    build(state) {
      const pair = pickPair(state.gladiators, true);
      if (!pair) return null;
      const [a, b] = pair;
      return {
        title: trMode() ? 'Koğuşta Kanlı Kavga' : 'Blood in the Dormitory',
        text: trMode()
          ? `Yağ kandillerinin yanında bağırışlar yükseliyor! ${a.name} ve ${b.name} çalınan bir erzak ve eski bir hakaret yüzünden yumruk yumruğa girmiş. Tüm Ludus senin kararını izliyor.`
          : `Shouts erupt near the oil lamps! ${a.name} and ${b.name} are trading bare-knuckle blows over a stolen ration and an old insult. The whole Ludus watches how you rule.`,
        choices: [
          {
            label: trMode()
              ? 'Gözetimli ringde kozlarını paylaşsınlar (-15 Can her biri, +2 Tecrübe, Bağ güçlenir)'
              : 'Let them settle it in a supervised ring (-15 HP each, +2 EXP, Bond shifts)',
            apply() {
              a.hp = Math.max(12, a.hp - 15);
              b.hp = Math.max(12, b.hp - 15);
              a.attrs.exp += 2;
              b.attrs.exp += 2;
              adjustRelationship(a, b, 15);
              addChronicle(a, trMode() ? `${b.name} ile gece ringinde dövüşüp saygı kazandı.` : `Fought ${b.name} in a midnight ring and earned grudging respect.`);
              addChronicle(b, trMode() ? `${a.name} ile yumruklaşıp husumeti kapattı.` : `Traded knuckles with ${a.name} and settled the feud.`);
              return trMode()
                ? `Kanlar içinde ama sırıtarak ${a.name} ve ${b.name} önkollarını sıkıyor. Rekabetleri saygıya dönüşüyor.`
                : `Bloodied and grinning, ${a.name} and ${b.name} clasp forearms. Their rivalry cools into respect.`;
            },
          },
          {
            label: trMode()
              ? 'İkisini de gece boyu değirmen taşına zincirle (+15 Yorgunluk, -10 Moral, -12 Bağ)'
              : 'Chain both to the millstone overnight (+15 Fatigue, -10 Morale, -12 Affinity)',
            apply() {
              a.fatigue = Math.min(100, a.fatigue + 15);
              b.fatigue = Math.min(100, b.fatigue + 15);
              a.morale = Math.max(15, a.morale - 10);
              b.morale = Math.max(15, b.morale - 10);
              adjustRelationship(a, b, -12);
              return trMode()
                ? `İki savaşçı da geceyi tahıl öğüterek geçirir ve zincirler için birbirini suçlar.`
                : `Both fighters spend the night grinding grain, blaming each other for the chains.`;
            },
          },
          {
            label: trMode()
              ? 'Onlarla bir testi Falernum şarabı paylaş (-20 Dinar, +22 Bağ, +10 Moral)'
              : 'Share a jug of Falernian wine with them (-20 Denarii, +22 Affinity, +10 Morale)',
            disabled: state.resources.gold < 20,
            apply(s) {
              s.resources.gold -= 20;
              adjustRelationship(a, b, 22);
              a.morale = Math.min(100, a.morale + 10);
              b.morale = Math.min(100, b.morale + 10);
              return trMode()
                ? `Şarap yumrukları kahkahaya çevirir. ${a.name} ve ${b.name} şafaktan önce kadeh kaldırır.`
                : `Wine turns fists into laughter. ${a.name} and ${b.name} toast before dawn.`;
            },
          },
        ],
      };
    },
  },
  {
    id: 'senator_patron',
    build(state) {
      const star = [...state.gladiators].sort((x, y) => y.kills - x.kills || y.attrs.exp - x.attrs.exp)[0];
      if (!star) return null;
      return {
        title: trMode() ? 'Bir Senatörün Altın Gözü' : 'A Senator’s Golden Eye',
        text: trMode()
          ? `Senatör Quintus Gracchus erguvan işlemeli ipekler içinde geliyor. ${star.name}’in Gracchus armasını taşıması ve kalabalık için pervasızca dövüşmesi şartıyla cömert bir kese teklif ediyor.`
          : `Senator Quintus Gracchus arrives in purple-trimmed silk. He offers a handsome purse to sponsor ${star.name}—provided ${star.name} wears the Gracchus crest and fights recklessly for the crowd.`,
        choices: [
          {
            label: trMode()
              ? `Himayeyi kabul et (+95 Dinar, +10 Şan, ${star.name} +1 Saldırganlık)`
              : `Accept patronage (+95 Denarii, +10 Gloria, ${star.name} gains +1 Aggression)`,
            apply(s) {
              s.resources.gold += 95;
              s.resources.fame += 10;
              star.attrs.agg += 1;
              star.morale = Math.min(100, star.morale + 10);
              addChronicle(star, trMode() ? 'Senatör Quintus Gracchus himayesine girdi.' : 'Sponsored by Senator Quintus Gracchus.');
              return trMode()
                ? `Senatörün kesesi gümüşle şıngırdar. ${star.name} bir patrici şampiyonu gibi kasılır.`
                : `The Senator's purse jingles with silver. ${star.name} struts like a patrician champion.`;
            },
          },
          {
            label: trMode()
              ? 'Soylu müdahalesini reddet (Herkese +12 Sadakat, +6 Şan)'
              : 'Refuse noble interference (+12 Loyalty for all, +6 Gloria)',
            apply(s) {
              s.resources.fame += 6;
              s.gladiators.forEach((x) => { x.loyalty = Math.min(100, x.loyalty + 12); });
              return trMode()
                ? `Senatöre adamlarının hiçbir siyasi hizbe ait olmadığını söylersin. Gladyatörlerin başını dik tutar.`
                : `You tell the Senator your men belong to no political faction. Your gladiators stand taller.`;
            },
          },
        ],
      };
    },
  },
  {
    id: 'refuses_to_march',
    build(state) {
      const g = pickByTrait(state.gladiators, ['rebellious', 'cowardly', 'arrogant']);
      if (!g) return null;
      return {
        title: trMode() ? 'Kapıda Başkaldırı' : 'Defiance at the Gate',
        text: trMode()
          ? `${g.name} avlu eşiğinde silahını yere bırakıyor. "Yarım bozuk yulaf lapası ve paslı demir mi? Kesilecek bir öküz gibi kuma adım atmayacağım!"`
          : `${g.name} drops his weapon at the courtyard threshold. "Half-spoiled porridge and rusted iron? I am not stepping onto the sand like a butchered ox!"`,
        choices: [
          {
            label: trMode()
              ? 'Ekstra et ve şarap sözü ver (-6 Erzak, +14 Moral, +8 Sadakat)'
              : 'Promise extra meat and wine (-6 Food, +14 Morale, +8 Loyalty)',
            disabled: state.resources.food < 6,
            apply(s) {
              s.resources.food -= 6;
              g.morale = Math.min(100, g.morale + 14);
              g.loyalty = Math.min(100, g.loyalty + 8);
              return trMode()
                ? `Sıcak bir yahni ve tuzlanmış domuz eti ${g.name}’in öfkesini yumuşatır. Çeliğini yerden alır.`
                : `A hot stew and salted pork soften ${g.name}'s temper. He picks up his steel.`;
            },
          },
          {
            label: trMode()
              ? 'Herkesin önünde düelloda saygısını kazan (-12 Can, +12 Sadakat, +1 Güç)'
              : 'Win his respect in a public bout (-12 HP, +12 Loyalty, +1 Strength)',
            apply() {
              g.hp = Math.max(15, g.hp - 12);
              g.loyalty = Math.min(100, g.loyalty + 12);
              g.attrs.str += 1;
              addChronicle(g, trMode() ? 'Lanista’ya meydan okudu ve karşılıklı saygı kazandı.' : 'Challenged the Lanista and earned mutual respect.');
              return trMode()
                ? `Tahta bir rudis ile onu silahsız bırakırsın. Berelenmiş ama etkilenmiş halde ${g.name} başını eğer.`
                : `You disarm him with a wooden rudis. Bruised but impressed, ${g.name} bows his head.`;
            },
          },
          {
            label: trMode()
              ? 'Tuz madenleriyle tehdit et (-15 Sadakat, +10 Yorgunluk)'
              : 'Threaten the salt mines (-15 Loyalty, +10 Fatigue)',
            apply() {
              g.loyalty = Math.max(5, g.loyalty - 15);
              g.fatigue = Math.min(100, g.fatigue + 10);
              return trMode()
                ? `${g.name} dişlerini sıkarak boyun eğer — arenada seni pek dinlemesini bekleme.`
                : `${g.name} obeys through clenched teeth—do not expect him to listen cleanly in the arena.`;
            },
          },
        ],
      };
    },
  },
  {
    id: 'hidden_wound',
    build(state) {
      const g = pickByTrait(state.gladiators, ['brave', 'arrogant', 'loyal']);
      if (!g) return null;
      return {
        title: trMode() ? 'Tunikten Sızan Kan' : 'Blood Through the Tunic',
        text: trMode()
          ? `${g.name}’in keten sargısını koyu kanın ıslattığını fark ediyorsun. Kadrodaki yerini kaybetmemek için önceki talimlerden kalan iltihaplı yarayı gizlemeye çalışmış.`
          : `You spot dark blood soaking ${g.name}'s linen wrapping. He tried to conceal a festering gash from earlier drills so he wouldn't lose his place in the roster.`,
        choices: [
          {
            label: trMode()
              ? 'Kamp cerrahı tut (-25 Dinar, +20 Can, +14 Sadakat)'
              : 'Hire a camp surgeon (-25 Denarii, +20 HP, +14 Loyalty)',
            disabled: state.resources.gold < 25,
            apply(s) {
              s.resources.gold -= 25;
              g.hp = Math.min(g.maxHp, g.hp + 20);
              g.loyalty = Math.min(100, g.loyalty + 14);
              addChronicle(g, trMode() ? 'Lanista gizli yarası için cerrah tuttu.' : 'Lanista hired a surgeon for a hidden wound.');
              return trMode()
                ? `Temiz sirke ve dikişli keten ${g.name}’i ateşten kurtarır. Bir daha acı gizlemeyeceğine yemin eder.`
                : `Clean vinegar and stitched linen save ${g.name} from fever. He swears he won't hide pain again.`;
            },
          },
          {
            label: trMode()
              ? 'Kızgın demirle dağla (-14 Can, Yara İzi kazanır, +1 Dayanıklılık)'
              : 'Cauterize it with hot iron (-14 HP, gains Scar, +1 Endurance)',
            apply() {
              g.hp = Math.max(10, g.hp - 14);
              g.attrs.end += 1;
              if (!g.scars.includes('Branded Flank')) g.scars.push('Branded Flank');
              addChronicle(g, trMode() ? 'Tek bir çığlık atmadan kızgın demirle dağlanmaya dayandı.' : 'Endured hot-iron cauterization without a scream.');
              return trMode()
                ? `Demir cızırderken ${g.name} bir deri kayış ısırır. Vahşice ama enfeksiyon kurur.`
                : `${g.name} bites a leather strap while the iron hisses. Brutal, but the infection dies.`;
            },
          },
        ],
      };
    },
  },
  {
    id: 'syrian_merchant',
    build(state) {
      const relicWeapon = createWeapon(['dual_sicae', 'trident_net', 'heavy_axe', 'gladius'][Math.floor(Math.random() * 4)], 'relic');
      const price = Math.round(relicWeapon.cost * 0.58);
      const itemName = getItemName(relicWeapon);
      return {
        title: trMode() ? 'Peçeli Suriyeli Seyyar Tüccar' : 'The Veiled Syrian Peddler',
        text: trMode()
          ? `Kapüşonlu bir tüccar arabanın arkasında yağlı keçi derisini açıyor. Altında hâlâ imparatorluk altını işlemeli kusursuz bir ${itemName} yatıyor.`
          : `A hooded merchant unrolls oiled goatskin behind your wagon. Beneath lies a pristine ${itemName} still etched with imperial gold.`,
        choices: [
          {
            label: trMode() ? `Yadigârı Satın Al (${price} Dinar)` : `Purchase the Relic (${price} Denarii)`,
            disabled: state.resources.gold < price,
            apply(s) {
              s.resources.gold -= price;
              s.armory.push(relicWeapon);
              return trMode()
                ? `${itemName} Ludus cephaneliğine kaldırıldı. Bir sonraki dövüşten önce kuşandır!`
                : `You stow ${itemName} in the Ludus armory. Equip it before the next bout!`;
            },
          },
          {
            label: trMode() ? 'Bunun yerine erzak ve gümüş takas et (-10 Erzak, -35 Dinar)' : 'Trade extra rations & silver instead (-10 Food, -35 Denarii)',
            disabled: state.resources.food < 10 || state.resources.gold < 35,
            apply(s) {
              s.resources.food -= 10;
              s.resources.gold -= 35;
              s.armory.push(relicWeapon);
              return trMode()
                ? `Tüccar servi ağaçlarının arasında kaybolur; elinde ${itemName} kalır.`
                : `The peddler vanishes into the cypress trees, leaving ${itemName} in your hands.`;
            },
          },
          {
            label: trMode() ? 'Onu kov (Çalıntı malı reddettiğin için +4 Şan)' : 'Send him away (+4 Gloria for spurning stolen goods)',
            apply(s) {
              s.resources.fame += 4;
              return trMode() ? `Çalıntı imparatorluk çeliğine aracılık etmeyi reddediyorsun.` : `You refuse to fence stolen imperial steel.`;
            },
          },
        ],
      };
    },
  },
  {
    id: 'rival_wager',
    build(state) {
      const champ = [...state.gladiators].sort((a, b) => b.attrs.str - a.attrs.str)[0];
      if (!champ) return null;
      return {
        title: trMode() ? 'Rakip Lanista’dan Alay' : 'Taunt from a Rival Lanista',
        text: trMode()
          ? `Lanista Vettius tahtırevanını kampının önünde durdurup çamura 60 Dinar fırlatıyor. "Senin ${champ.name} yumuşak görünüyor. Bırak burada benim çukur köpeğimle dövüşsün — kazanan keseyi alır!"`
          : `Lanista Vettius halts his litter outside your camp, tossing 60 Denarii into the mud. "Your ${champ.name} looks soft. Let him duel my pit dog right here—winner takes the purse!"`,
        choices: [
          {
            label: trMode()
              ? `${champ.name}’i düelloya gönder (İstatistiklere göre %75 şans; kazanırsan +80 Dinar ve +10 Şan)`
              : `Send ${champ.name} to duel (+75% win chance based on stats; win +80 Denarii & +10 Gloria)`,
            apply(s) {
              const score = champ.attrs.str + champ.attrs.agi + champ.attrs.def + Math.random() * 14;
              if (score >= 34) {
                s.resources.gold += 80;
                s.resources.fame += 10;
                champ.hp = Math.max(15, champ.hp - 12);
                champ.attrs.exp += 2;
                addChronicle(champ, trMode() ? 'Yol kenarı düellosunda Lanista Vettius’u küçük düşürdü.' : 'Humiliated Lanista Vettius in a roadside duel.');
                return trMode()
                  ? `${champ.name}, Vettius’un savaşçısını yirmi saniyede devirir! 80 Dinar cebine girer.`
                  : `${champ.name} drops Vettius's fighter in twenty seconds! You pocket 80 Denarii.`;
              }
              champ.hp = Math.max(8, champ.hp - 28);
              champ.morale = Math.max(20, champ.morale - 12);
              s.resources.gold = Math.max(0, s.resources.gold - 35);
              return trMode()
                ? `Vettius’un azmanı ${champ.name}’i gafil avlar! Utanç içinde 35 Dinar ödersin.`
                : `Vettius's brute catches ${champ.name} off-guard! You pay 35 Denarii in shame.`;
            },
          },
          {
            label: trMode()
              ? 'Reddet ve gücünü gerçek arenaya sakla (-4 Şan, +5 Moral)'
              : 'Decline and save strength for the real arena (-4 Gloria, +5 Morale)',
            apply(s) {
              s.resources.fame = Math.max(0, s.resources.fame - 4);
              s.gladiators.forEach((x) => { x.morale = Math.min(100, x.morale + 5); });
              return trMode()
                ? `Vettius kahkahalarla uzaklaşır ama savaşçıların zinde ve yarasız kalır.`
                : `Vettius cackles as he rides off, but your fighters remain fresh and unbruised.`;
            },
          },
        ],
      };
    },
  },
  {
    id: 'spoiled_grain',
    build(state) {
      return {
        title: trMode() ? 'Arpada Kurtçuklar' : 'Weevils in the Barley',
        text: trMode()
          ? `Via Appia’daki yağmurlar yüzünden tahıl çuvallarının yarısı çürümüş. Aç gladyatörler somurtkanlaşır — somurtkan savaşçılar ise emirlere karşı çıkar.`
          : `Half your grain sacks have rotted from rain on the Appian Way. Hungry gladiators turn sullen—and sullen fighters ignore orders.`,
        choices: [
          {
            label: trMode() ? 'Çiftçilerden acil erzak al (-45 Dinar, +14 Erzak)' : 'Buy emergency rations from farmers (-45 Denarii, +14 Food)',
            disabled: state.resources.gold < 45,
            apply(s) {
              s.resources.gold -= 45;
              s.resources.food += 14;
              return trMode() ? `Taze ekmek ve tütsülenmiş et karınları tok tutar.` : `Fresh bread and smoked bacon keep the bellies full.`;
            },
          },
          {
            label: trMode() ? 'Çürük yarısını dök (-8 Erzak, -8 Moral)' : 'Dump the spoiled half (-8 Food, -8 Morale)',
            apply(s) {
              s.resources.food = Math.max(0, s.resources.food - 8);
              s.gladiators.forEach((x) => { x.morale = Math.max(15, x.morale - 8); });
              return trMode() ? `Porsiyonlar küçülür ve ateşin başında homurtular yükselir.` : `The rations shrink, and grumbling echoes around the fire.`;
            },
          },
        ],
      };
    },
  },
  {
    id: 'corrupt_magistrate',
    build() {
      return {
        title: trMode() ? 'Magistrat’ın Fısıltısı' : 'The Magistrate’s Whisper',
        text: trMode()
          ? `Yerel bir Aedilis, kendi tuttuğu hanenin bahisleri kazanabilmesi için bir sonraki oyunlardan önce takımını biraz aç bırakırsan sana 120 Dinar teklif ediyor.`
          : `A local Aedile offers 120 Denarii if you agree to starve your squad slightly before the next games so his favored house wins its wagers.`,
        choices: [
          {
            label: trMode() ? 'Kanlı parayı al (+120 Dinar, -12 Şan, Takıma +15 Yorgunluk)' : 'Take the blood money (+120 Denarii, -12 Gloria, +15 Fatigue to team)',
            apply(s) {
              s.resources.gold += 120;
              s.resources.fame = Math.max(0, s.resources.fame - 12);
              s.gladiators.forEach((x) => {
                x.fatigue = Math.min(100, x.fatigue + 15);
                x.loyalty = Math.max(10, x.loyalty - 8);
              });
              return trMode() ? `Sandığın dolar ama savaşçıların bu şaibeli çileye homurdanır.` : `Your coffers swell, though your fighters mutter at the rigged ordeal.`;
            },
          },
          {
            label: trMode() ? 'Onu halkın önünde ifşa et (+14 Şan, +10 Takım Sadakati)' : 'Expose him publicly (+14 Gloria, +10 Team Loyalty)',
            apply(s) {
              s.resources.fame += 14;
              s.gladiators.forEach((x) => { x.loyalty = Math.min(100, x.loyalty + 10); });
              return trMode() ? `Kalabalık dürüst bir Lanista’ya bayılır. Haber hızla yayılır.` : `The crowd loves an incorruptible Lanista. Word spreads fast.`;
            },
          },
        ],
      };
    },
  },
  {
    id: 'escaped_veteran',
    build(state) {
      const canRecruit = state.gladiators.length < 5;
      return {
        title: trMode() ? 'Kuyu Başındaki Gölge' : 'Shadow at the Well',
        text: trMode()
          ? `Çökmüş bir Ludus’tan yaralı bir gazi, sığınak ve çelik arayışıyla kampına topallayarak geliyor.`
          : `A scarred veteran from a collapsed Ludus limps into your camp seeking sanctuary and steel.`,
        choices: [
          {
            label: canRecruit
              ? (trMode() ? 'Onu takıma al (-50 Dinar, kıdemli savaşçı kazan)' : 'Take him into the squad (-50 Denarii, gain veteran fighter)')
              : (trMode() ? 'Kadro dolu (5/5) — yedek erzakla donat (+10 Şan)' : 'Squad full (5/5) — equip him from spare scraps (+10 Gloria)'),
            disabled: canRecruit && state.resources.gold < 50,
            apply(s) {
              if (!canRecruit) {
                s.resources.fame += 10;
                return trMode() ? `Ranzaların dolu olsa da ona ekmek ve gümüş verirsin. Roma iyiliği unutmaz.` : `Though your bunks are full, you give him bread and coin. Rome remembers kindness.`;
              }
              s.resources.gold -= 50;
              const vet = createGladiator({ tier: Math.max(2, s.map?.currentTier || 2), traitBias: ['loyal', 'tactical'] });
              vet.loyalty = 80;
              addChronicle(vet, trMode() ? 'Ludus’unda sığınak buldu.' : 'Granted sanctuary in your Ludus.');
              s.gladiators.forEach((g) => {
                g.relationships[vet.id] = 10;
                vet.relationships[g.id] = 10;
              });
              s.gladiators.push(vet);
              return trMode() ? `${vet.name} ${vet.epithet} kılıcını hanene adadı!` : `${vet.name} ${vet.epithet} pledges his blade to your house!`;
            },
          },
          {
            label: trMode() ? 'Onu şehir muhafızlarına teslim et (+65 Dinar, -8 Takım Sadakati)' : 'Hand him to the city watch (+65 Denarii, -8 Team Loyalty)',
            apply(s) {
              s.resources.gold += 65;
              s.gladiators.forEach((x) => { x.loyalty = Math.max(10, x.loyalty - 8); });
              return trMode() ? `Ödül iyi öder ama kendi gladyatörlerin gözlerini kaçırır.` : `The bounty pays well, though your own gladiators avert their eyes.`;
            },
          },
        ],
      };
    },
  },
  {
    id: 'midnight_bond',
    build(state) {
      const pair = pickPair(state.gladiators, false);
      if (!pair) return null;
      const [a, b] = pair;
      return {
        title: trMode() ? 'Ay Işığında Kardeşler' : 'Brothers Under the Moon',
        text: trMode()
          ? `Gece yasak saatinden çok sonra ${a.name} ve ${b.name}’i ay ışığında birlikte ayak oyunu çalışıp birbirinin gardını düzeltirken yakalıyorsun.`
          : `Long after curfew, you catch ${a.name} and ${b.name} drilling footwork together by moonlight, correcting each other's guard.`,
        choices: [
          {
            label: trMode() ? 'Onlara katıl ve zamanlamalarını eğit (+20 Bağ, +1 Çeviklik her biri, +8 Yorgunluk)' : 'Join them and coach their timing (+20 Affinity, +1 Agility each, +8 Fatigue)',
            apply() {
              adjustRelationship(a, b, 20);
              a.attrs.agi += 1;
              b.attrs.agi += 1;
              a.fatigue = Math.min(100, a.fatigue + 8);
              b.fatigue = Math.min(100, b.fatigue + 8);
              addChronicle(a, trMode() ? `Ay ışığında ${b.name} ile talim yaptı.` : `Trained under the moon with ${b.name}.`);
              addChronicle(b, trMode() ? `Ay ışığında ${a.name} ile talim yaptı.` : `Trained under the moon with ${a.name}.`);
              return trMode() ? `${a.name} ve ${b.name} artık ikiz gölgeler gibi hareket ediyor.` : `${a.name} and ${b.name} move as twin shadows now.`;
            },
          },
          {
            label: trMode() ? 'Yataklarına gönder (+8 Can iyileşmesi, birine +1 Disiplin)' : 'Order them back to bed (+8 HP recovery, +1 Discipline to one)',
            apply() {
              a.hp = Math.min(a.maxHp, a.hp + 8);
              b.hp = Math.min(b.maxHp, b.hp + 8);
              a.attrs.dis += 1;
              return trMode() ? `Dinlenme galip gelir; iki savaşçı da şafakta zinde uyanır.` : `Rest wins out; both fighters wake sharp at dawn.`;
            },
          },
        ],
      };
    },
  },
  {
    id: 'doctore_drills',
    build(state) {
      return {
        title: trMode() ? 'Tek Gözlü Doctore’nin Teklifi' : 'The Old Doctore’s Offer',
        text: trMode()
          ? `Tek gözlü emekli bir şampiyon, şafağa kadar tüm Ludus’una zorlu tahta kılıç talimleri yaptırmayı teklif ediyor.`
          : `A one-eyed retired champion offers to put your entire Ludus through grueling wooden-sword drills until sunrise.`,
        choices: [
          {
            label: trMode() ? 'Zorlu talimler için kirala (-40 Dinar, herkese +1 Güç ve +1 Disiplin, +20 Yorgunluk)' : 'Hire him for brutal drills (-40 Denarii, +1 STR & +1 DIS to all, +20 Fatigue)',
            disabled: state.resources.gold < 40,
            apply(s) {
              s.resources.gold -= 40;
              s.gladiators.forEach((g) => {
                g.attrs.str += 1;
                g.attrs.dis += 1;
                g.fatigue = Math.min(100, g.fatigue + 20);
              });
              return trMode() ? `Her savaşçı tepeden tırnağa sızlıyor — ama vuruşları demir disiplini taşıyor.` : `Every fighter aches from head to heel—but their strikes carry iron discipline.`;
            },
          },
          {
            label: trMode() ? 'Nazikçe reddet (Bedelsiz)' : 'Decline politely (No cost)',
            apply() {
              return trMode() ? `Gümüşünü saklar ve takımının dinlenmesine izin verirsin.` : `You keep your silver and let the squad rest.`;
            },
          },
        ],
      };
    },
  },
  {
    id: 'camp_fever',
    build(state) {
      return {
        title: trMode() ? 'Bataklık Humması' : 'Marsh Fever',
        text: trMode()
          ? `Kampın üzerine soğuk ve nemli bir sis çöküyor. İki savaşçı bataklık hummasıyla titreyerek uyanıyor.`
          : `A chill damp fog settles over the camp. Two fighters wake shivering with marsh fever.`,
        choices: [
          {
            label: trMode() ? 'Bitki iksiri satın al (-30 Dinar, herkes sağlıklı kalır, +6 Moral)' : 'Buy herbalist tonic (-30 Denarii, everyone stays healthy, +6 Morale)',
            disabled: state.resources.gold < 30,
            apply(s) {
              s.resources.gold -= 30;
              s.gladiators.forEach((g) => { g.morale = Math.min(100, g.morale + 6); });
              return trMode() ? `Acı otlar sabaha karşı ateşi kırar.` : `Bitter herbs break the fever before morning.`;
            },
          },
          {
            label: trMode() ? 'İlaçsız yürüyüşe devam et (Herkese -14 Can ve +16 Yorgunluk)' : 'Push on without medicine (-14 HP & +16 Fatigue to all)',
            apply(s) {
              s.gladiators.forEach((g) => {
                g.hp = Math.max(10, g.hp - 14);
                g.fatigue = Math.min(100, g.fatigue + 16);
              });
              return trMode() ? `Savaşçıların ter içinde ve solgun bir halde yürümeye devam ediyor.` : `Your fighters march on sweating and pale.`;
            },
          },
        ],
      };
    },
  },
  {
    id: 'street_urchins',
    build(state) {
      return {
        title: trMode() ? 'Subura’nın İdolleri' : 'Idols of the Subura',
        text: trMode()
          ? `Yalınayak sokak çocukları gladyatörlerinin adını haykırarak arabanı takip ediyor, tahta talim kılıçları ve elmalar uzatıyor.`
          : `Barefoot street children follow your wagon chanting your gladiators' names, tossing wooden practice swords and stolen apples.`,
        choices: [
          {
            label: trMode() ? 'Onlara bakır sikke at (-15 Dinar, +10 Şan, +10 Takım Morali)' : 'Toss them copper coins (-15 Denarii, +10 Gloria, +10 Team Morale)',
            disabled: state.resources.gold < 15,
            apply(s) {
              s.resources.gold -= 15;
              s.resources.fame += 10;
              s.gladiators.forEach((g) => { g.morale = Math.min(100, g.morale + 10); });
              return trMode() ? `Sokak boyunca tezahüratlar yankılanır! Gladyatörlerin kendilerini efsane gibi hisseder.` : `Cheers ring down the alley! Your gladiators feel like legends.`;
            },
          },
          {
            label: trMode() ? 'Sundukları yiyecekleri kabul et (+6 Erzak, +4 Şan)' : 'Accept their offerings (+6 Food, +4 Gloria)',
            apply(s) {
              s.resources.food += 6;
              s.resources.fame += 4;
              return trMode() ? `Bir sepet elma ve incir erzakına eklenir.` : `A basket of apples and figs joins your stores.`;
            },
          },
        ],
      };
    },
  },
  {
    id: 'fallen_kin',
    build(state) {
      const hasFallen = state.fallen.length > 0;
      const subject = hasFallen ? state.fallen[state.fallen.length - 1].name : (trMode() ? 'eski bir arena yoldaşı' : 'an old arena comrade');
      return {
        title: trMode() ? 'Kapıda Yas Tutanlar' : 'Mourners at the Gate',
        text: trMode()
          ? `Yaslı bir anne, zeytin ağaçlarının altında sessizce ağlayarak ${subject}’in küllerini ya da bir hatırasını istiyor.`
          : `A grieving mother asks for the ashes or keepsake of ${subject}, weeping quietly beneath the olive trees.`,
        choices: [
          {
            label: trMode() ? 'Ona cenaze kesesi ver (-30 Dinar, +18 Takım Sadakati, +8 Şan)' : 'Give her a burial purse (-30 Denarii, +18 Team Loyalty, +8 Gloria)',
            disabled: state.resources.gold < 30,
            apply(s) {
              s.resources.gold -= 30;
              s.resources.fame += 8;
              s.gladiators.forEach((g) => { g.loyalty = Math.min(100, g.loyalty + 18); });
              return trMode() ? `Savaşçıların ölülere saygını izler. Sadakatleri derinden kök salar.` : `Your fighters watch you honor the dead. Their loyalty deepens immensely.`;
            },
          },
          {
            label: trMode() ? 'Onu geri çevir (-10 Takım Sadakati)' : 'Turn her away (-10 Team Loyalty)',
            apply(s) {
              s.gladiators.forEach((g) => { g.loyalty = Math.max(10, g.loyalty - 10); });
              return trMode() ? `Kilometrelerce boyunca arabanın ardından soğuk bir sessizlik gelir.` : `Cold silence follows your wagon for miles.`;
            },
          },
        ],
      };
    },
  },
  {
    id: 'noble_armor_gift',
    build() {
      const armor = createArmor(['medium', 'heavy'][Math.floor(Math.random() * 2)], 'tempered');
      const armName = getItemName(armor);
      return {
        title: trMode() ? 'Hamînin Ganimet Sandığı' : 'Patron’s Trophy Chest',
        text: trMode()
          ? `Son dövüşlerinden etkilenen gizli bir hayran, çadırının yanına yağlanmış deri ve bir ${armName} dolu sandık bırakmış — karşılığında yalnızca kanlı bir gösteri istiyor.`
          : `An anonymous admirer impressed by your recent fights leaves a crate of oiled leather and ${armName} beside your tent—asking only for a spectacle of blood in return.`,
        choices: [
          {
            label: trMode() ? `${armName} zırhını al ve kan sözü ver (Rastgele savaşçıya +1 Saldırganlık)` : `Claim ${armName} and promise blood (+1 Aggression to random fighter)`,
            apply(s) {
              s.armory.push(armor);
              const g = s.gladiators[Math.floor(Math.random() * s.gladiators.length)];
              if (g) g.attrs.agg += 1;
              return trMode() ? `${armName} Cephaneliğe eklendi.` : `${armName} is added to your Armory.`;
            },
          },
          {
            label: trMode() ? 'Sandığı açmadan sat (+75 Dinar)' : 'Sell the armor unopened (+75 Denarii)',
            apply(s) {
              s.resources.gold += 75;
              return trMode() ? `75 Dinar savaş sandığına şıngırdar.` : `75 Denarii clink into the war chest.`;
            },
          },
        ],
      };
    },
  },
];

export function pickRandomEvent(state) {
  const shuffled = [...EVENTS].sort(() => Math.random() - 0.5);
  for (const ev of shuffled) {
    const built = ev.build(state);
    if (built) return { id: ev.id, ...built };
  }
  return null;
}
