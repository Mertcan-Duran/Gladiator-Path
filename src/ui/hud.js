/**
 * Persistent Top HUD Bar with Coin, Food, Meds, Gloria, Day, Audio Mute, Language Toggle, and Help.
 */
import { audio } from '../engine/audio.js';
import { t, getLang } from '../data/i18n.js';

export function renderHud(hudEl, state, actions) {
  if (!state || state.screen === 'title') {
    hudEl.classList.add('hidden');
    return;
  }
  hudEl.classList.remove('hidden');

  const aliveCount = state.gladiators.filter((g) => g.alive).length;
  const foodWarn = state.resources.food < aliveCount * 2;
  const stage = (state.map?.currentTier ?? 0);
  const max = state.map?.tiers?.length ? state.map.tiers.length - 1 : 12;
  const lang = getLang();

  hudEl.innerHTML = `
    <div class="hud-brand">
      <span class="hud-title">LUDUS SANGUINIS</span>
      <span class="hud-day">${t('dayLabel', { day: state.day, stage, max })}</span>
      <span class="badge">${t('gladiatorsCount', { count: aliveCount })}</span>
    </div>
    <div class="hud-resources">
      <div class="res-pill" data-tip="tip_gold">🪙 <strong>${state.resources.gold}</strong> ${t('denarii')}</div>
      <div class="res-pill ${foodWarn ? 'warn' : ''}" data-tip="tip_food">🍞 <strong>${state.resources.food}</strong> ${t('food')}</div>
      <div class="res-pill" data-tip="tip_gloria">🏛️ <strong>${state.resources.fame}</strong> ${t('gloria')}</div>
    </div>
    <div class="hud-actions">
      ${state.screen !== 'combat' && state.screen !== 'ludus' ? `<button class="btn btn-sm" id="hud-ludus-btn">${t('ludusBtn')}</button>` : ''}
      ${state.screen !== 'combat' && state.screen !== 'map' ? `<button class="btn btn-sm btn-gold" id="hud-map-btn">${t('mapBtn')}</button>` : ''}
      <button class="btn btn-sm" id="hud-lang-btn" title="English / Türkçe">${lang === 'tr' ? '🌐 TR' : '🌐 EN'}</button>
      <button class="btn btn-sm" id="hud-mute-btn">${audio.muted ? t('soundMuted') : t('soundOn')}</button>
      <button class="btn btn-sm" id="hud-help-btn">${t('guideBtn')}</button>
      <button class="btn btn-sm" id="hud-newrun-btn">${t('newRunBtn')}</button>
    </div>
  `;

  hudEl.querySelector('#hud-ludus-btn')?.addEventListener('click', () => { audio.playClick(); actions.goTo('ludus'); });
  hudEl.querySelector('#hud-map-btn')?.addEventListener('click', () => { audio.playClick(); actions.goTo('map'); });
  hudEl.querySelector('#hud-lang-btn')?.addEventListener('click', () => {
    audio.playClick();
    actions.setLanguage(lang === 'tr' ? 'en' : 'tr');
  });
  hudEl.querySelector('#hud-mute-btn')?.addEventListener('click', () => {
    audio.toggleMute();
    renderHud(hudEl, state, actions);
  });
  hudEl.querySelector('#hud-help-btn')?.addEventListener('click', () => { audio.playClick(); actions.showHelpModal(); });
  hudEl.querySelector('#hud-newrun-btn')?.addEventListener('click', () => { audio.playClick(); actions.confirmNewRun(); });
}
