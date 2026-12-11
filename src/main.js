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
import { loadGameAssets } from './engine/assets.js';
import { renderLudusView, destroyLudusView } from './ui/ludusView.js';
import { renderTutorial, destroyTutorial } from './ui/tutorial.js';
import { renderMapView } from './ui/mapView.js';
import { renderCombatView, destroyCombatView } from './ui/combatView.js';
import { renderNodeView, renderEncounterPage, destroyNodeView } from './ui/nodeViews.js';
import { initTooltips } from './ui/tooltip.js';

const SAVE_KEY = 'ludus_sanguinis_save_v1';
let pendingRoadEncounter = null;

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
    tutorialDone: false,
    tutorialStep: 0,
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
    if (parsed.tutorialDone === undefined) parsed.tutorialDone = true;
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
    if (screen !== 'encounter') pendingRoadEncounter = null;
    if (!state.tutorialDone) {
      if (screen === 'map' && (state.tutorialStep || 0) < 5) state.tutorialStep = 5;
      else if (screen === 'ludus' && (state.tutorialStep || 0) >= 5) state.tutorialStep = 4;
    }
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

    if (node.tier >= 2 && node.type !== 'event' && node.type !== 'boss' && Math.random() < 0.28) {
      const roadEv = pickRandomEvent(state);
      if (roadEv) {
        pendingRoadEncounter = {
          event: roadEv,
          targetNode: node,
          proceed: () => {
            pendingRoadEncounter = null;
            proceed();
          },
        };
        state.screen = 'encounter';
        saveState();
        renderCurrentScreen();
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
  startTutorial() {
    if (!state || state.screen === 'title') return;
    state.tutorialDone = false;
    state.tutorialStep = 0;
    state.screen = 'ludus';
    saveState();
    renderCurrentScreen();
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
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
        <button class="btn" id="replay-tutorial-btn">${t('replayTutorialBtn')}</button>
        <button class="btn btn-gold" id="close-help">${t('understoodBtn')}</button>
      </div>
    `, (box) => {
      box.querySelector('#replay-tutorial-btn')?.addEventListener('click', () => {
        audio.playClick();
        closeModal();
        actions.startTutorial();
      });
      box.querySelector('#close-help')?.addEventListener('click', closeModal);
    });
  },
};

const TITLE_TESTERS = [
  { name: 'AtaGN', icon: '⚔' },
  { name: 'Alkan', icon: '🛡' },
  { name: 'Tasopatso', icon: '🏛' },
];

let titleTesterRaf = null;

function destroyTitleScreen() {
  if (titleTesterRaf) {
    cancelAnimationFrame(titleTesterRaf);
    titleTesterRaf = null;
  }
}

function pickRandomTesterVelocity() {
  const speed = 65 + Math.random() * 50;
  const cardinals = [0, 45, 90, 135, 180, 225, 270, 315];
  let angleRad;
  if (Math.random() < 0.55) {
    const baseDeg = cardinals[Math.floor(Math.random() * cardinals.length)];
    const jitterDeg = (Math.random() - 0.5) * 16;
    angleRad = ((baseDeg + jitterDeg) * Math.PI) / 180;
  } else {
    angleRad = Math.random() * Math.PI * 2;
  }
  return {
    vx: Math.cos(angleRad) * speed,
    vy: Math.sin(angleRad) * speed,
  };
}

function renderTitleScreen() {
  hudEl.classList.add('hidden');
  const saved = loadSavedState();
  let selectedOrigin = 'iron';

  const testerStates = TITLE_TESTERS.map((entry, idx) => {
    const initVel = pickRandomTesterVelocity();
    const targetVel = pickRandomTesterVelocity();
    return {
      name: entry.name,
      icon: entry.icon,
      x: 0,
      y: 0,
      vx: initVel.vx,
      vy: initVel.vy,
      tvx: targetVel.vx,
      tvy: targetVel.vy,
      steerTimer: 2.2 + Math.random() * 2.8,
      phase: idx * 2.1,
      initialized: false,
    };
  });

  const startTesterAnimation = () => {
    destroyTitleScreen();
    const nodes = Array.from(rootEl.querySelectorAll('.tester-floater'));
    if (!nodes.length) return;

    const pad = 14;
    const vw = window.innerWidth || 1280;
    const vh = window.innerHeight || 720;
    const startZones = [
      { rx: 0.08, ry: 0.12 },
      { rx: 0.78, ry: 0.16 },
      { rx: 0.14, ry: 0.80 },
    ];

    const dims = nodes.map((el, i) => {
      const w = el.offsetWidth || 130;
      const h = el.offsetHeight || 42;
      const st = testerStates[i];
      if (st && !st.initialized) {
        const zone = startZones[i % startZones.length];
        const maxX = Math.max(pad, vw - w - pad);
        const maxY = Math.max(pad, vh - h - pad);
        const jitterX = (Math.random() - 0.5) * 90;
        const jitterY = (Math.random() - 0.5) * 70;
        st.x = Math.min(maxX, Math.max(pad, vw * zone.rx + jitterX));
        st.y = Math.min(maxY, Math.max(pad, vh * zone.ry + jitterY));
        st.initialized = true;
      }
      return { w, h };
    });

    let lastTs = performance.now();
    const step = (ts) => {
      if (!document.body.contains(nodes[0])) {
        titleTesterRaf = null;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
      lastTs = ts;

      const curW = window.innerWidth || vw;
      const curH = window.innerHeight || vh;

      for (let i = 0; i < testerStates.length; i++) {
        const st = testerStates[i];
        const { w, h } = dims[i];
        st.steerTimer -= dt;
        if (st.steerTimer <= 0) {
          const nextVel = pickRandomTesterVelocity();
          st.tvx = nextVel.vx;
          st.tvy = nextVel.vy;
          st.steerTimer = 2.2 + Math.random() * 2.8;
        }

        const blend = Math.min(1, dt * 1.8);
        st.vx += (st.tvx - st.vx) * blend;
        st.vy += (st.tvy - st.vy) * blend;

        st.x += st.vx * dt;
        st.y += st.vy * dt;

        const maxX = Math.max(pad, curW - w - pad);
        const maxY = Math.max(pad, curH - h - pad);

        if (st.x <= pad) {
          st.x = pad;
          st.vx = Math.abs(st.vx);
          st.tvx = Math.abs(st.tvx);
        } else if (st.x >= maxX) {
          st.x = maxX;
          st.vx = -Math.abs(st.vx);
          st.tvx = -Math.abs(st.tvx);
        }

        if (st.y <= pad) {
          st.y = pad;
          st.vy = Math.abs(st.vy);
          st.tvy = Math.abs(st.tvy);
        } else if (st.y >= maxY) {
          st.y = maxY;
          st.vy = -Math.abs(st.vy);
          st.tvy = -Math.abs(st.tvy);
        }
      }

      // Pairwise AABB separation & bounce so the 3 tester badges stay distinct
      for (let i = 0; i < testerStates.length; i++) {
        for (let j = i + 1; j < testerStates.length; j++) {
          const a = testerStates[i];
          const b = testerStates[j];
          const da = dims[i];
          const db = dims[j];
          const ax2 = a.x + da.w;
          const ay2 = a.y + da.h;
          const bx2 = b.x + db.w;
          const by2 = b.y + db.h;

          const overlapX = Math.min(ax2, bx2) - Math.max(a.x, b.x);
          const overlapY = Math.min(ay2, by2) - Math.max(a.y, b.y);
          if (overlapX > 0 && overlapY > 0) {
            if (overlapX < overlapY) {
              const push = overlapX * 0.5 + 1;
              if (a.x < b.x) {
                a.x -= push;
                b.x += push;
              } else {
                a.x += push;
                b.x -= push;
              }
              const tmp = a.vx;
              a.vx = b.vx;
              b.vx = tmp;
              const ttmp = a.tvx;
              a.tvx = b.tvx;
              b.tvx = ttmp;
            } else {
              const push = overlapY * 0.5 + 1;
              if (a.y < b.y) {
                a.y -= push;
                b.y += push;
              } else {
                a.y += push;
                b.y -= push;
              }
              const tmp = a.vy;
              a.vy = b.vy;
              b.vy = tmp;
              const ttmp = a.tvy;
              a.tvy = b.tvy;
              b.tvy = ttmp;
            }
          }
        }
      }

      for (let i = 0; i < nodes.length; i++) {
        const st = testerStates[i];
        const lean = Math.max(-7, Math.min(7, st.vx * 0.045));
        const rot = lean + Math.sin(ts * 0.002 + st.phase) * 2.2;
        nodes[i].style.transform = `translate3d(${st.x.toFixed(1)}px, ${st.y.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)`;
      }

      titleTesterRaf = requestAnimationFrame(step);
    };

    // Apply initial positions immediately so first painted frame is placed cleanly
    for (let i = 0; i < nodes.length; i++) {
      const st = testerStates[i];
      nodes[i].style.transform = `translate3d(${st.x.toFixed(1)}px, ${st.y.toFixed(1)}px, 0)`;
    }
    titleTesterRaf = requestAnimationFrame(step);
  };

  const draw = () => {
    destroyTitleScreen();
    const lang = getLang();
    rootEl.innerHTML = `
      <div class="title-screen">
        <div class="title-testers-layer" aria-hidden="true">
          ${testerStates.map((item) => `
            <div class="tester-floater" data-tester="${item.name}">
              <span class="tester-floater-icon">${item.icon}</span>
              <span class="tester-floater-body">
                <span class="tester-floater-tag">TESTER</span>
                <span class="tester-floater-name">${item.name}</span>
              </span>
            </div>
          `).join('')}
        </div>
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
      if (state.screen === 'combat' || state.screen === 'encounter') state.screen = 'map';
      renderCurrentScreen();
    });

    rootEl.querySelector('#btn-start-campaign')?.addEventListener('click', () => {
      audio.playHorn();
      state = createNewCampaign(selectedOrigin);
      saveState();
      renderCurrentScreen();
    });

    startTesterAnimation();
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
  destroyTitleScreen();
  destroyTutorial();
  destroyLudusView();
  destroyCombatView();
  destroyNodeView();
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
  } else if (state.screen === 'encounter') {
    if (pendingRoadEncounter) {
      renderEncounterPage(rootEl, state, pendingRoadEncounter, actions);
    } else {
      state.screen = 'map';
      renderMapView(rootEl, state, actions);
    }
  } else if (state.screen === 'node') {
    const node = state.map.nodes[state.activeNodeId];
    renderNodeView(rootEl, state, node, actions);
  } else {
    state.screen = 'ludus';
    renderLudusView(rootEl, state, actions);
  }
}

// Boot
loadGameAssets();
initTooltips();
setLang(getLang());
state = { screen: 'title' };
renderCurrentScreen();
