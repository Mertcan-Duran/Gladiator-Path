/**
 * Interactive spotlight tutorial overlay for new campaigns on the Ludus screen.
 */
import { t } from '../data/i18n.js';
import { audio } from '../engine/audio.js';

const STEPS = [
  {
    id: 'resources',
    screen: 'ludus',
    selector: '.hud-resources',
    icon: '🏛️',
    prefer: 'bottom',
    titleKey: 'tutStep1Title',
    bodyKey: 'tutStep1Body',
    bulletKeys: ['tutStep1B1', 'tutStep1B2', 'tutStep1B3'],
  },
  {
    id: 'training',
    screen: 'ludus',
    selector: '.roster-card',
    icon: '⚔️',
    prefer: 'top',
    titleKey: 'tutStep2Title',
    bodyKey: 'tutStep2Body',
    bulletKeys: ['tutStep2B1', 'tutStep2B2', 'tutStep2B3'],
    checkTrained: true,
  },
  {
    id: 'equipment',
    screen: 'ludus',
    selector: '.tab-btn[data-tab="armory"]',
    icon: '🛡️',
    prefer: 'left',
    titleKey: 'tutStep3Title',
    bodyKey: 'tutStep3Body',
    bulletKeys: ['tutStep3B1', 'tutStep3B2', 'tutStep3B3'],
  },
  {
    id: 'healing',
    screen: 'ludus',
    selector: '#btn-squad-feast',
    fallbackSelector: '.ludus-general-overlay',
    icon: '🩺',
    prefer: 'left',
    ensureGeneralTab: true,
    titleKey: 'tutStep4Title',
    bodyKey: 'tutStep4Body',
    bulletKeys: ['tutStep4B1', 'tutStep4B2', 'tutStep4B3'],
  },
  {
    id: 'map',
    screen: 'ludus',
    selector: '#btn-open-map',
    icon: '🗺️',
    prefer: 'bottom',
    titleKey: 'tutStep5Title',
    bodyKey: 'tutStep5Body',
    bulletKeys: ['tutStep5B1', 'tutStep5B2', 'tutStep5B3'],
  },
  {
    id: 'map_paths',
    screen: 'map',
    selector: '.map-canvas-area',
    fallbackSelector: '#parchment-board',
    icon: '🧭',
    prefer: 'right',
    titleKey: 'tutStep6Title',
    bodyKey: 'tutStep6Body',
    bulletKeys: ['tutStep6B1', 'tutStep6B2', 'tutStep6B3'],
  },
  {
    id: 'map_scout',
    screen: 'map',
    selector: '#map-preview-box',
    icon: '🔎',
    prefer: 'left',
    titleKey: 'tutStep7Title',
    bodyKey: 'tutStep7Body',
    bulletKeys: ['tutStep7B1', 'tutStep7B2', 'tutStep7B3'],
  },
];

let resizeHandler = null;
let positionRaf = null;

export function destroyTutorial() {
  if (positionRaf) {
    cancelAnimationFrame(positionRaf);
    positionRaf = null;
  }
  if (resizeHandler) {
    window.removeEventListener('resize', resizeHandler);
    resizeHandler = null;
  }
  document.getElementById('tutorial-layer')?.remove();
}

function rectsOverlap(a, b, margin = 8) {
  return !(
    a.right + margin <= b.left ||
    a.left - margin >= b.right ||
    a.bottom + margin <= b.top ||
    a.top - margin >= b.bottom
  );
}

function positionElements(stepCfg, layer) {
  const spotlight = layer.querySelector('.tutorial-spotlight');
  const card = layer.querySelector('.tutorial-card');
  if (!spotlight || !card) return;

  const vw = window.innerWidth || 1280;
  const vh = window.innerHeight || 720;
  const cardW = card.offsetWidth || 400;
  const cardH = card.offsetHeight || 280;
  const pad = 8;
  const gap = 16;

  let targetEl = document.querySelector(stepCfg.selector);
  if (!targetEl && stepCfg.fallbackSelector) {
    targetEl = document.querySelector(stepCfg.fallbackSelector);
  }

  let spotRect = null;
  if (targetEl) {
    let r = targetEl.getBoundingClientRect();
    if (stepCfg.id === 'map_paths') {
      const board = document.querySelector('#parchment-board');
      if (board) {
        const br = board.getBoundingClientRect();
        const top = Math.max(r.top, br.top);
        const bottom = Math.min(r.bottom, br.bottom);
        if (bottom > top) {
          r = { left: r.left, right: r.right, top, bottom, width: r.width, height: bottom - top };
        }
      }
    }
    if (r.width > 0 && r.height > 0) {
      spotRect = {
        left: Math.max(4, r.left - pad),
        top: Math.max(4, r.top - pad),
        right: Math.min(vw - 4, r.right + pad),
        bottom: Math.min(vh - 4, r.bottom + pad),
      };
      spotRect.width = Math.max(24, spotRect.right - spotRect.left);
      spotRect.height = Math.max(24, spotRect.bottom - spotRect.top);
    }
  }

  if (spotRect) {
    spotlight.classList.remove('no-target');
    spotlight.style.left = `${spotRect.left}px`;
    spotlight.style.top = `${spotRect.top}px`;
    spotlight.style.width = `${spotRect.width}px`;
    spotlight.style.height = `${spotRect.height}px`;
  } else {
    spotlight.classList.add('no-target');
    spotlight.style.left = '50%';
    spotlight.style.top = '50%';
    spotlight.style.width = '0px';
    spotlight.style.height = '0px';
  }

  const clampX = (x) => Math.max(14, Math.min(vw - cardW - 14, x));
  const clampY = (y) => Math.max(64, Math.min(vh - cardH - 14, y));

  if (!spotRect) {
    card.style.left = `${clampX((vw - cardW) / 2)}px`;
    card.style.top = `${clampY((vh - cardH) / 2)}px`;
    return;
  }

  const cx = spotRect.left + spotRect.width / 2 - cardW / 2;
  const cy = spotRect.top + spotRect.height / 2 - cardH / 2;

  const candidates = {
    bottom: { left: clampX(cx), top: clampY(spotRect.bottom + gap) },
    top: { left: clampX(cx), top: clampY(spotRect.top - cardH - gap) },
    left: { left: clampX(spotRect.left - cardW - gap), top: clampY(cy) },
    right: { left: clampX(spotRect.right + gap), top: clampY(cy) },
  };

  const allOrders = {
    bottom: ['bottom', 'top', 'left', 'right'],
    top: ['top', 'bottom', 'left', 'right'],
    left: ['left', 'bottom', 'top', 'right'],
    right: ['right', 'left', 'bottom', 'top'],
  };

  const order = allOrders[stepCfg.prefer] || ['bottom', 'top', 'left', 'right'];
  let chosen = candidates[order[0]];

  for (const dir of order) {
    const pos = candidates[dir];
    const cardRect = {
      left: pos.left,
      top: pos.top,
      right: pos.left + cardW,
      bottom: pos.top + cardH,
    };
    if (!rectsOverlap(cardRect, spotRect, 8)) {
      chosen = pos;
      break;
    }
  }

  card.style.left = `${chosen.left}px`;
  card.style.top = `${chosen.top}px`;
}

export function renderTutorial(state, actions) {
  if (!state || (state.screen !== 'ludus' && state.screen !== 'map') || state.tutorialDone) {
    destroyTutorial();
    return;
  }

  let idx = Math.max(0, Math.min(STEPS.length - 1, Number(state.tutorialStep) || 0));
  if (STEPS[idx].screen !== state.screen) {
    idx = state.screen === 'map' ? 5 : 4;
  }
  state.tutorialStep = idx;
  const stepCfg = STEPS[idx];

  if (stepCfg.ensureGeneralTab && !document.querySelector('#btn-squad-feast')) {
    const generalBtn = document.querySelector('.tab-btn[data-tab="general"]');
    if (generalBtn && !generalBtn.classList.contains('active')) {
      generalBtn.click();
      return;
    }
  }

  destroyTutorial();

  const trainedCount = Object.keys(state.trainedThisStop || {}).length;
  const isFirst = idx === 0;
  const isLast = idx === STEPS.length - 1;

  const layer = document.createElement('div');
  layer.id = 'tutorial-layer';
  layer.className = 'tutorial-layer';
  layer.setAttribute('role', 'dialog');
  layer.setAttribute('aria-label', t('tutBadge'));

  layer.innerHTML = `
    <div class="tutorial-spotlight"></div>
    <div class="tutorial-card">
      <div class="tutorial-head">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
          <span class="badge badge-gold">${t('tutBadge')}</span>
          <span class="muted" style="font-size:0.75rem">${t('tutStepCounter', { cur: idx + 1, total: STEPS.length })}</span>
        </div>
        <button class="btn btn-sm" id="tut-skip-btn">${t('tutSkipBtn')}</button>
      </div>

      <div class="tutorial-dots">
        ${STEPS.map((s, i) => `
          <button
            class="tutorial-dot ${i === idx ? 'active' : i < idx ? 'done' : ''}"
            data-tut-dot="${i}"
            title="${t(s.titleKey)}"
            aria-label="${t('tutStepCounter', { cur: i + 1, total: STEPS.length })}"
          ></button>
        `).join('')}
      </div>

      <div class="tutorial-title-row">
        <span class="tutorial-icon">${stepCfg.icon}</span>
        <h3>${t(stepCfg.titleKey)}</h3>
      </div>

      <p class="tutorial-body">${t(stepCfg.bodyKey)}</p>

      <ul class="tutorial-bullets">
        ${stepCfg.bulletKeys.map((k) => `<li>${t(k)}</li>`).join('')}
      </ul>

      ${stepCfg.checkTrained && trainedCount > 0 ? `
        <div class="tutorial-live-badge">${t('tutTriedTrain')}</div>
      ` : ''}

      <div class="tutorial-footer">
        <button class="btn btn-sm" id="tut-prev-btn" ${isFirst ? 'disabled' : ''}>${t('tutPrevBtn')}</button>
        <button class="btn btn-sm ${isLast ? 'btn-primary' : 'btn-gold'}" id="tut-next-btn">
          ${isLast ? t('tutFinishBtn') : t('tutNextBtn')}
        </button>
      </div>
    </div>
  `;

  document.body.appendChild(layer);

  layer.querySelector('#tut-skip-btn')?.addEventListener('click', () => {
    audio.playClick();
    state.tutorialDone = true;
    actions.save();
    destroyTutorial();
  });

  const goToStep = (targetIdx) => {
    const clamped = Math.max(0, Math.min(STEPS.length - 1, targetIdx));
    state.tutorialStep = clamped;
    actions.save();
    if (STEPS[clamped].screen !== state.screen) {
      actions.goTo(STEPS[clamped].screen);
    } else {
      renderTutorial(state, actions);
    }
  };

  layer.querySelector('#tut-prev-btn')?.addEventListener('click', () => {
    if (idx <= 0) return;
    audio.playClick();
    goToStep(idx - 1);
  });

  layer.querySelector('#tut-next-btn')?.addEventListener('click', () => {
    audio.playClick();
    if (isLast) {
      state.tutorialDone = true;
      actions.save();
      destroyTutorial();
      actions.toast(t('tutDoneToast'));
    } else {
      goToStep(idx + 1);
    }
  });

  layer.querySelectorAll('[data-tut-dot]').forEach((dot) => {
    dot.addEventListener('click', () => {
      const targetIdx = Number(dot.dataset.tutDot);
      if (Number.isNaN(targetIdx) || targetIdx === idx) return;
      audio.playClick();
      goToStep(targetIdx);
    });
  });

  resizeHandler = () => positionElements(stepCfg, layer);
  window.addEventListener('resize', resizeHandler);
  positionElements(stepCfg, layer);
  positionRaf = requestAnimationFrame(() => positionElements(stepCfg, layer));
}
