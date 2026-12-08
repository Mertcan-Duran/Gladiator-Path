/**
 * Global floating Roman-styled hover tooltip for stats, bars, resources, and mechanics.
 */
import { getTooltip } from '../data/i18n.js';

let tooltipEl = null;
let activeTipKey = null;

function positionTooltip(clientX, clientY) {
  if (!tooltipEl || tooltipEl.classList.contains('hidden')) return;
  const pad = 12;
  const offset = 14;
  const rect = tooltipEl.getBoundingClientRect();
  let left = clientX + offset;
  let top = clientY + offset;

  if (left + rect.width + pad > window.innerWidth) {
    left = Math.max(pad, clientX - rect.width - offset);
  }
  if (top + rect.height + pad > window.innerHeight) {
    top = Math.max(pad, clientY - rect.height - offset);
  }

  tooltipEl.style.left = `${Math.round(left)}px`;
  tooltipEl.style.top = `${Math.round(top)}px`;
}

function hideTooltip() {
  activeTipKey = null;
  if (tooltipEl) tooltipEl.classList.add('hidden');
}

export function initTooltips() {
  if (tooltipEl) return;
  tooltipEl = document.createElement('div');
  tooltipEl.id = 'game-tooltip';
  tooltipEl.className = 'game-tooltip hidden';
  tooltipEl.setAttribute('role', 'tooltip');
  document.body.appendChild(tooltipEl);

  document.addEventListener('mouseover', (ev) => {
    const target = ev.target?.closest?.('[data-tip]');
    if (!target) {
      if (activeTipKey) hideTooltip();
      return;
    }
    const key = target.dataset.tip;
    if (!key) return;
    if (key !== activeTipKey) {
      const data = getTooltip(key);
      if (!data) {
        hideTooltip();
        return;
      }
      activeTipKey = key;
      tooltipEl.innerHTML = `
        <div class="game-tooltip-title">${data.title}</div>
        <div class="game-tooltip-body">${data.body}</div>
      `;
      tooltipEl.classList.remove('hidden');
    }
    positionTooltip(ev.clientX, ev.clientY);
  });

  document.addEventListener('mousemove', (ev) => {
    if (!activeTipKey) return;
    const target = ev.target?.closest?.('[data-tip]');
    if (!target) {
      hideTooltip();
      return;
    }
    positionTooltip(ev.clientX, ev.clientY);
  });

  document.addEventListener('mouseout', (ev) => {
    if (!activeTipKey) return;
    const related = ev.relatedTarget?.closest?.('[data-tip]');
    if (!related) hideTooltip();
  });

  window.addEventListener('scroll', hideTooltip, true);
  window.addEventListener('mousedown', hideTooltip);
}
