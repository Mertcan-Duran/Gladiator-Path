/**
 * LUDUS SANGUINIS — Main Game Controller, State Store, Persistence, i18n & Screen Router.
 */
import { createWeapon, createArmor, WEAPON_ARCHETYPES } from './data/equipment.js';
import { pickRandomEvent } from './data/events.js';
import { getLang, setLang, t } from './data/i18n.js';
import { createGladiator, initRelationships, advanceDayForRoster } from './engine/gladiator.js';
import { generateCampaignMap, getReachableNodeIds } from './engine/mapGen.js';
import { audio } from './engine/audio.js';
import { renderHud } from './ui/hud.js';
import { renderLudusView, destroyLudusView } from './ui/ludusView.js';
import { renderMapView } from './ui/mapView.js';
import { renderCombatView, destroyCombatView } from './ui/combatView.js';
import { renderNodeView } from './ui/nodeViews.js';
import { initTooltips } from './ui/tooltip.js';

const SAVE_KEY = 'ludus_sanguinis_save_v1';

const ORIGINS_CFG = [
  {
    id: 'iron',
    gold: 190,
    food: 24,
    fame: 10,
    bias: ['disciplined', 'loyal', 'tactical'],
  },
  {
    id: 'coin',
    gold: 285,
    food: 28,
    fame: 12,
    bias: ['cautious', 'tactical', 'arrogant'],
  },
  {
    id: 'blood',
    gold: 185,
    food: 22,
    fame: 15,
    bias: ['bloodthirsty', 'brave', 'aggressive'],
  },
];

let state = null;
const hudEl = document.getElementById('hud-bar');
const rootEl = document.getElementById('screen-root');
const modalEl = document.getElementById('modal-root');
const toastEl = document.getElementById('toast-root');

function createNewCampaign(originId = 'iron') {
  const cfg = ORIGINS_CFG.find((o) => o.id === originId) || ORIGINS_CFG[0];
  const thirdWeapon = Math.random() < 0.5 ? 'dual_sicae' : 'trident_net';
  const weapons = ['gladius', 'spear', thirdWeapon];
  const armors = ['heavy', 'medium', 'light'];
  const usedNames = [];

  const gladiators = [0, 1, 2].map((i) => {
    const g = createGladiator({
      tier: 1,
      weapon: weapons[i],
      armor: armors[i],
      rarity: originId === 'iron' && i === 0 ? 'tempered' : 'common',
      traitBias: cfg.bias,
      statBoost: originId === 'blood' ? 1 : 0,
      usedNames,
    });
    usedNames.push(g.name);
    if (originId === 'iron') g.attrs.dis += 2;
    if (originId === 'blood') g.attrs.str += 1;
    return g;
  });

  if (!gladiators.some((g) => g.traits.includes('rebellious') || g.traits.includes('bloodthirsty') || g.traits.includes('arrogant'))) {
    gladiators[2].traits[1] = 'bloodthirsty';
  }
  initRelationships(gladiators);

  const armory = [
    createWeapon('daggers', 'common'),
    createArmor('medium', 'common'),
  ];
  if (originId === 'coin') {
    armory.push(createWeapon('heavy_axe', 'masterwork'));
  }

  return {
    screen: 'ludus',
    origin: originId,
    day: 1,
    resources: { gold: cfg.gold, food: cfg.food, fame: cfg.fame },
    gladiators,
    fallen: [],
    armory,
    map: generateCampaignMap(),
    activeNodeId: 'n_0_0',
    trainedThisStop: {},
    feastedThisStop: false,
    stats: { battlesWon: 0, kills: 0, ordersGiven: 0, ordersObeyed: 0, ordersDefied: 0, goldEarned: 0 },
  };
}

function saveState() {
  if (!state) return;
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function loadSavedState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.gladiators) || !parsed.map) return null;
    // Migrate legacy Meds saves cleanly
    if (parsed.resources && typeof parsed.resources.meds === 'number') {
      parsed.resources.gold = (parsed.resources.gold || 0) + parsed.resources.meds * 15;
      delete parsed.resources.meds;
    }
    if (parsed.feastedThisStop === undefined) parsed.feastedThisStop = false;
    const syncWeapon = (w) => {
      if (w && w.slot === 'weapon' && WEAPON_ARCHETYPES[w.archetype]) {
        w.range = WEAPON_ARCHETYPES[w.archetype].range;
      }
    };
    parsed.gladiators.forEach((g) => syncWeapon(g.weapon));
    if (Array.isArray(parsed.armory)) parsed.armory.forEach(syncWeapon);
    return parsed;
  } catch {
    return null;
  }
}

function toast(msg) {
  const div = document.createElement('div');
  div.className = 'toast';
  div.textContent = msg;
  toastEl.appendChild(div);
  setTimeout(() => div.remove(), 3800);
}

function showModal(html, wireFn, allowBackdropClose = true) {
  modalEl.classList.remove('hidden');
  modalEl.innerHTML = `<div class="modal-box">${html}</div>`;
  const box = modalEl.querySelector('.modal-box');
  if (wireFn) wireFn(box);
  if (allowBackdropClose) {
    modalEl.onclick = (e) => {
      if (e.target === modalEl) closeModal();
    };
  } else {
    modalEl.onclick = null;
  }
}

function closeModal() {
  modalEl.classList.add('hidden');
  modalEl.innerHTML = '';
}

const actions = {
  save: saveState,
  saveAndRefresh() {
    saveState();
    renderHud(hudEl, state, actions);
  },
  setLanguage(lang) {
    setLang(lang);
    renderCurrentScreen();
  },
  toast,
  showModal,
  closeModal,
  goTo(screen) {
    state.screen = screen;
    saveState();
    renderCurrentScreen();
  },
  enterMapNode(nodeId) {
    const reachable = getReachableNodeIds(state.map);
    const node = state.map.nodes[nodeId];
    if (!node || !reachable.includes(nodeId)) return;

    state.map.currentNodeId = nodeId;
    state.map.currentTier = node.tier;
    node.visited = true;
    if (!state.map.visitedIds.includes(nodeId)) state.map.visitedIds.push(nodeId);
    state.activeNodeId = nodeId;
    state.trainedThisStop = {};
    state.feastedThisStop = false;

    const notes = advanceDayForRoster(state);
    notes.forEach((n) => toast(n));

    const proceed = () => {
      if (node.type === 'arena' || node.type === 'elite' || node.type === 'boss') {
        state.screen = 'combat';
      } else {
        state.screen = 'node';
      }
      saveState();
      renderCurrentScreen();
    };

    if (node.tier >= 2 && node.type !== 'event' && node.type !== 'boss' && Math.random() < 0.25) {
      const roadEv = pickRandomEvent(state);
      if (roadEv) {
        showModal(`
          <div class="badge badge-warn">${t('roadEncounterTag', { title: node.title })}</div>
          <h2>📜 ${roadEv.title}</h2>
          <p style="font-size:0.92rem;line-height:1.5;color:var(--parchment)">${roadEv.text}</p>
          <div style="display:flex;flex-direction:column;gap:8px" id="road-choices">
            ${roadEv.choices.map((c, idx) => `<button class="btn road-btn" style="text-align:left" data-idx="${idx}" ${c.disabled ? 'disabled' : ''}>${c.label}</button>`).join('')}
          </div>
          <div id="road-out" class="hidden panel" style="padding:12px"></div>
        `, (box) => {
          box.querySelectorAll('.road-btn').forEach((b) => {
            b.addEventListener('click', () => {
              audio.playClick();
              const resText = roadEv.choices[Number(b.dataset.idx)].apply(state);
              saveState();
              renderHud(hudEl, state, actions);
              box.querySelector('#road-choices').classList.add('hidden');
              const out = box.querySelector('#road-out');
              out.classList.remove('hidden');
              out.innerHTML = `<p style="margin-bottom:10px">${resText}</p><button class="btn btn-primary" id="road-go">${t('continueMarch')}</button>`;
              out.querySelector('#road-go')?.addEventListener('click', () => {
                closeModal();
                proceed();
              });
            });
          });
        }, false);
        return;
      }
    }

    proceed();
  },
  triggerGameOver(reason) {
    state.screen = 'gameover';
    state.endReason = reason;
    localStorage.removeItem(SAVE_KEY);
    renderCurrentScreen();
  },
  triggerVictory() {
    state.screen = 'victory';
    localStorage.removeItem(SAVE_KEY);
    renderCurrentScreen();
  },
  confirmNewRun() {
    showModal(`
      <h2>${t('abandonTitle')}</h2>
      <p class="muted">${t('abandonDesc')}</p>
      <div style="display:flex;gap:10px;justify-content:flex-end">
        <button class="btn" id="cancel-new">${t('cancelBtn')}</button>
        <button class="btn btn-primary" id="confirm-new">${t('confirmNewBtn')}</button>
      </div>
    `, (box) => {
      box.querySelector('#cancel-new')?.addEventListener('click', closeModal);
      box.querySelector('#confirm-new')?.addEventListener('click', () => {
        closeModal();
        localStorage.removeItem(SAVE_KEY);
        state = { screen: 'title' };
        renderCurrentScreen();
      });
    });
  },
  showHelpModal() {
    showModal(`
      <h2>${t('manualTitle')}</h2>
      <div style="font-size:0.86rem;line-height:1.5;display:flex;flex-direction:column;gap:8px">
        <p>${t('manualP1')}</p>
        <p>${t('manualP2')}</p>
        <p>${t('manualP3')}</p>
        <p>${t('manualP4')}</p>
      </div>
      <button class="btn btn-gold" id="close-help">${t('understoodBtn')}</button>
    `, (box) => {
      box.querySelector('#close-help')?.addEventListener('click', closeModal);
    });
  },
};

function renderTitleScreen() {
  hudEl.classList.add('hidden');
  const saved = loadSavedState();
  let selectedOrigin = 'iron';

  const draw = () => {
    const lang = getLang();
    rootEl.innerHTML = `
      <div class="title-screen">
        <div class="title-crest">
          <h1>LUDUS SANGUINIS</h1>
          <div class="title-sub">${t('titleSub')}</div>

          <div class="lang-switcher" role="group" aria-label="Language setting">
            <span class="muted" style="font-size:0.78rem;letter-spacing:0.06em;text-transform:uppercase">${t('langLabel')}:</span>
            <button class="lang-pill ${lang === 'en' ? 'active' : ''}" data-lang="en">EN · English</button>
            <button class="lang-pill ${lang === 'tr' ? 'active' : ''}" data-lang="tr">TR · Türkçe</button>
          </div>

          <p class="muted" style="max-width:680px;margin:0 auto;font-size:0.9rem;line-height:1.5">
            ${t('titleDesc')}
          </p>

          ${saved ? `
            <div style="margin:18px 0 6px">
              <button class="btn btn-gold" id="btn-resume-run" style="padding:11px 26px;font-size:1rem">
                ${t('resumeBtn', { day: saved.day, stage: saved.map.currentTier, max: (saved.map?.tiers?.length ? saved.map.tiers.length - 1 : 12), count: saved.gladiators.length })}
              </button>
            </div>
          ` : ''}

          <h3 style="margin-top:20px;font-size:0.95rem">${t('chooseOrigin')}</h3>
          <div class="origin-grid">
            ${ORIGINS_CFG.map((o) => `
              <div class="origin-card ${o.id === selectedOrigin ? 'selected' : ''}" data-oid="${o.id}">
                <h3>${t(`origin_${o.id}_name`)}</h3>
                <p>${t(`origin_${o.id}_desc`)}</p>
              </div>
            `).join('')}
          </div>

          <button class="btn btn-primary" id="btn-start-campaign" style="padding:12px 34px;font-size:1.05rem">
            ${t('foundLudus')}
          </button>
        </div>
      </div>
    `;

    rootEl.querySelectorAll('.lang-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        audio.playClick();
        setLang(btn.dataset.lang);
        draw();
      });
    });

    rootEl.querySelectorAll('.origin-card').forEach((card) => {
      card.addEventListener('click', () => {
        audio.playClick();
        selectedOrigin = card.dataset.oid;
        draw();
      });
    });

    rootEl.querySelector('#btn-resume-run')?.addEventListener('click', () => {
      audio.playHorn();
      state = saved;
      if (state.screen === 'combat') state.screen = 'map';
      renderCurrentScreen();
    });

    rootEl.querySelector('#btn-start-campaign')?.addEventListener('click', () => {
      audio.playHorn();
      state = createNewCampaign(selectedOrigin);
      saveState();
      renderCurrentScreen();
    });
  };

  draw();
}

function renderEndScreen(isVictory) {
  hudEl.classList.add('hidden');
  rootEl.innerHTML = `
    <div class="title-screen">
      <div class="title-crest" style="max-width:660px">
        <h1>${isVictory ? t('victoryEndTitle') : t('defeatEndTitle')}</h1>
        <p style="font-size:1rem;margin:12px 0;color:var(--parchment)">
          ${isVictory ? t('victoryEndText') : (state.endReason || t('defeatEndDefault'))}
        </p>
        <div class="panel" style="padding:14px;display:grid;grid-template-columns:1fr 1fr;gap:8px;text-align:left;margin:16px 0;font-size:0.86rem">
          <span>${t('daysSurvived')}: <strong>${state.day}</strong></span>
          <span>${t('gloriaEarned')}: <strong>${state.resources?.fame || 0}</strong></span>
          <span>${t('battlesWon')}: <strong>${state.stats?.battlesWon || 0}</strong></span>
          <span>${t('totalKills')}: <strong>${state.stats?.kills || 0}</strong></span>
          <span>${t('ordersObeyedStat')}: <strong>${state.stats?.ordersObeyed || 0}</strong></span>
          <span>${t('ordersDefiedStat')}: <strong>${state.stats?.ordersDefied || 0}</strong></span>
        </div>
        <button class="btn btn-primary" id="btn-play-again">${t('playAgainBtn')}</button>
      </div>
    </div>
  `;
  rootEl.querySelector('#btn-play-again')?.addEventListener('click', () => {
    audio.playClick();
    state = { screen: 'title' };
    renderCurrentScreen();
  });
}

function renderCurrentScreen() {
  destroyLudusView();
  destroyCombatView();
  rootEl.classList.toggle('ludus-fullscreen', state?.screen === 'ludus');

  if (!state || state.screen === 'title') {
    renderTitleScreen();
    return;
  }
  if (state.screen === 'gameover') {
    renderEndScreen(false);
    return;
  }
  if (state.screen === 'victory') {
    renderEndScreen(true);
    return;
  }

  renderHud(hudEl, state, actions);

  if (state.screen === 'ludus') {
    renderLudusView(rootEl, state, actions);
  } else if (state.screen === 'map') {
    renderMapView(rootEl, state, actions);
  } else if (state.screen === 'combat') {
    const node = state.map.nodes[state.activeNodeId];
    renderCombatView(rootEl, state, node, actions);
  } else if (state.screen === 'node') {
    const node = state.map.nodes[state.activeNodeId];
    renderNodeView(rootEl, state, node, actions);
  } else {
    state.screen = 'ludus';
    renderLudusView(rootEl, state, actions);
  }
}

// Boot
initTooltips();
setLang(getLang());
state = { screen: 'title' };
renderCurrentScreen();
