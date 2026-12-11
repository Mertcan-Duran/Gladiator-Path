/**
 * Full-Screen 2.5D Ludus Courtyard Stage with floating Squad Cards (bottom-left)
 * and General Ludus Overview Panel (right). Individual training & stats open in a
 * focused Quick Training Modal from each fighter's card or by clicking them on the sand.
 */
import { TRAITS } from '../data/traits.js';
import { RARITIES, formatItemStats } from '../data/equipment.js';
import {
  t,
  getTraitLoc,
  getStyleLabel,
  getRelLoc,
  getDrillLoc,
  getInjuryName,
  getTraumaName,
  getScarName,
  getItemName,
  getItemDesc,
  getItemPerkLines,
  renderRarityBadge,
} from '../data/i18n.js';
import {
  TRAINING_DRILLS,
  computeDerivedStats,
  getRelationshipInfo,
  applyTraining,
  restGladiator,
  equipItemOnGladiator,
} from '../engine/gladiator.js';
import { renderLudusCourtyard } from '../engine/arenaRenderer.js';
import { renderItemIconHtml, getGladiatorSpriteUrl } from '../engine/assets.js';
import { audio } from '../engine/audio.js';
import { renderTutorial, destroyTutorial } from './tutorial.js';

let animHandle = null;
let selectedGladiatorId = null;
let activeTab = 'general'; // 'general' | 'gladiators' | 'fallen' ('armory' opens the gear window)
let gearPendingItemId = null;

const DRILL_PREVIEWS = {
  strength: { str: 1, exp: 1 },
  endurance: { end: 1 },
  weapon: { str: 1, agi: 1, exp: 2, randomEither: ['str', 'agi'] },
  defense: { def: 1, dis: 1 },
  agility: { agi: 1, int: 1 },
  tactics: { int: 1, dis: 1 },
  sparring: { exp: 2 },
};

export function destroyLudusView() {
  destroyTutorial();
  if (animHandle) {
    cancelAnimationFrame(animHandle);
    animHandle = null;
  }
}

export function renderLudusView(root, state, actions) {
  destroyLudusView();
  const alive = state.gladiators.filter((g) => g.alive);
  if (!alive.length) {
    actions.triggerGameOver(t('allDied'));
    return;
  }
  if (!selectedGladiatorId || !alive.some((g) => g.id === selectedGladiatorId)) {
    selectedGladiatorId = alive[0].id;
  }
  if (!['general', 'gladiators', 'fallen'].includes(activeTab)) {
    activeTab = 'general';
  }

  root.innerHTML = `
    <div class="ludus-stage">
      <canvas id="courtyard-canvas" class="courtyard-canvas"></canvas>

      <div class="ludus-top-overlay">
        <span class="courtyard-tag">${t('courtyardTag')}</span>
        <button class="btn btn-primary" id="btn-open-map">${t('marchToMap')}</button>
      </div>

      <div class="ludus-roster-overlay">
        <div class="roster-strip">
          ${alive.map((gl) => {
            const hpPct = Math.round((gl.hp / gl.maxHp) * 100);
            const morPct = Math.round(gl.morale);
            const fatPct = Math.round(gl.fatigue);
            const glTrained = !!state.trainedThisStop[gl.id];
            return `
              <div class="roster-card ${gl.id === selectedGladiatorId ? 'selected' : ''}" data-gid="${gl.id}">
                <div class="roster-card-head" style="align-items:center;gap:8px">
                  <img class="pixel-portrait" src="${getGladiatorSpriteUrl(gl.weapon.archetype, gl.isBoss)}" width="38" height="38" alt="" />
                  <div style="flex:1;min-width:0;display:flex;justify-content:space-between;align-items:baseline;gap:4px">
                    <span class="roster-name">${gl.name}</span>
                    <span class="muted" data-tip="class_${gl.weapon.archetype}" style="font-size:0.72rem">${gl.weapon.classLabel}</span>
                  </div>
                </div>
                <div style="display:flex;gap:4px;flex-wrap:wrap;margin-bottom:4px">
                  ${gl.traits.map((tid) => {
                    const tr = TRAITS[tid];
                    const tLoc = getTraitLoc(tr);
                    return `<span class="trait-pill" data-tip="trait_${tid}" style="color:${tr?.color || '#ccc'};font-size:0.66rem;padding:1px 5px">${tLoc.name}</span>`;
                  }).join('')}
                </div>
                <div class="mini-bar-row" data-tip="tip_hp">
                  <span>HP</span>
                  <div class="mini-bar-track"><div class="mini-bar-fill" style="width:${hpPct}%;background:${hpPct < 35 ? '#d4372d' : '#58b86a'}"></div></div>
                  <span>${Math.round(gl.hp)}/${gl.maxHp}</span>
                </div>
                <div class="mini-bar-row" data-tip="tip_mor">
                  <span>MOR</span>
                  <div class="mini-bar-track"><div class="mini-bar-fill" style="width:${morPct}%;background:#57a6b8"></div></div>
                  <span>${morPct}%</span>
                </div>
                <div class="mini-bar-row" data-tip="tip_ftg">
                  <span>${t('ftgShort')}</span>
                  <div class="mini-bar-track"><div class="mini-bar-fill" style="width:${Math.min(100, fatPct)}%;background:${fatPct > 100 ? '#ff2e2e' : fatPct >= 80 ? '#e05245' : fatPct >= 60 ? '#e08238' : '#d69738'}"></div></div>
                  <span style="${fatPct > 100 ? 'color:#ff5c5c;font-weight:700' : ''}">${fatPct}%</span>
                </div>
                ${gl.injuries.length ? `<div style="margin-top:5px"><span class="badge badge-danger">${t('injuryBadge', { count: gl.injuries.length })}</span></div>` : ''}
                <div class="roster-card-actions">
                  <button class="btn btn-sm btn-gold card-train-btn" data-gid="${gl.id}" ${glTrained ? 'disabled' : ''}>${glTrained ? t('quickDoneBtn') : t('quickTrainBtn')}</button>
                  <button class="btn btn-sm card-rest-btn" data-gid="${gl.id}" ${glTrained ? 'disabled' : ''}>${t('quickRestBtn')}</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <aside class="panel panel-bronze inspector-panel ludus-general-overlay">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <h2 style="font-size:1.1rem">${t('ludusHouseTitle')}</h2>
          <span class="badge badge-gold">${t(`origin_${state.origin}_name`)}</span>
        </div>

        <div class="tab-bar">
          <button class="tab-btn ${activeTab === 'general' ? 'active' : ''}" data-tab="general">${t('tabGeneral')}</button>
          <button class="tab-btn ${activeTab === 'gladiators' ? 'active' : ''}" data-tab="gladiators">${t('tabGladiators', { count: alive.length })}</button>
          <button class="tab-btn" data-tab="armory">${t('tabArmory', { count: state.armory.length })}</button>
          <button class="tab-btn ${activeTab === 'fallen' ? 'active' : ''}" data-tab="fallen">${t('tabFallen', { count: state.fallen.length })}</button>
        </div>

        <div id="ludus-tab-content"></div>
      </aside>
    </div>
  `;

  root.querySelector('#btn-open-map')?.addEventListener('click', () => {
    audio.playClick();
    actions.goTo('map');
  });

  root.querySelectorAll('.roster-card').forEach((card) => {
    card.addEventListener('click', () => {
      audio.playClick();
      selectedGladiatorId = card.dataset.gid;
      renderLudusView(root, state, actions);
    });
  });

  root.querySelectorAll('.card-train-btn').forEach((btn) => {
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const target = alive.find((x) => x.id === btn.dataset.gid);
      if (!target || state.trainedThisStop[target.id]) return;
      audio.playClick();
      selectedGladiatorId = target.id;
      openQuickTrainModal(target, alive, state, actions, root);
    });
  });

  root.querySelectorAll('.card-rest-btn').forEach((btn) => {
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const target = alive.find((x) => x.id === btn.dataset.gid);
      if (!target || state.trainedThisStop[target.id]) return;
      audio.playClick();
      selectedGladiatorId = target.id;
      restGladiator(target);
      state.trainedThisStop[target.id] = { drillId: 'rest' };
      actions.toast(t('restToast', { name: target.name }));
      actions.saveAndRefresh();
      renderLudusView(root, state, actions);
    });
  });

  root.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      audio.playClick();
      if (btn.dataset.tab === 'armory') {
        gearPendingItemId = null;
        openGearWindow(state, actions, root);
        return;
      }
      activeTab = btn.dataset.tab;
      renderLudusView(root, state, actions);
    });
  });

  const tabBody = root.querySelector('#ludus-tab-content');
  if (activeTab === 'general') renderGeneralTab(tabBody, alive, state, actions, root);
  else if (activeTab === 'gladiators') renderGladiatorsTab(tabBody, alive);
  else renderFallenTab(tabBody, state);

  const canvas = root.querySelector('#courtyard-canvas');
  let hitboxes = [];
  const tick = (ms) => {
    if (!document.body.contains(canvas)) return;
    hitboxes = renderLudusCourtyard(canvas, state.gladiators, selectedGladiatorId, ms / 1000, state.trainedThisStop);
    animHandle = requestAnimationFrame(tick);
  };
  animHandle = requestAnimationFrame(tick);

  canvas?.addEventListener('click', (ev) => {
    const rect = canvas.getBoundingClientRect();
    const lx = ((ev.clientX - rect.left) / rect.width) * canvas.width;
    const ly = ((ev.clientY - rect.top) / rect.height) * canvas.height;
    const hit = hitboxes.find((h) => Math.hypot(h.x - lx, h.y - ly) <= h.r);
    if (hit) {
      audio.playClick();
      selectedGladiatorId = hit.id;
      const target = alive.find((x) => x.id === hit.id);
      if (target) {
        openQuickTrainModal(target, alive, state, actions, root);
      } else {
        renderLudusView(root, state, actions);
      }
    }
  });

  renderTutorial(state, actions);
}

function renderGeneralTab(container, alive, state, actions, root) {
  const drillsReady = alive.filter((g) => !state.trainedThisStop[g.id]).length;
  const avgMorale = Math.round(alive.reduce((s, g) => s + g.morale, 0) / alive.length);
  const avgLoyalty = Math.round(alive.reduce((s, g) => s + g.loyalty, 0) / alive.length);
  const ordersGiven = state.stats?.ordersGiven || 0;
  const obeyRate = ordersGiven > 0
    ? `${Math.round(((state.stats.ordersObeyed || 0) / ordersGiven) * 100)}%`
    : '—';

  const alerts = [];
  alive.forEach((g) => {
    if (g.injuries.length || g.traumas.length) {
      const totalAfflictions = g.injuries.length + g.traumas.length;
      const names = [
        ...g.injuries.map((i) => `${getInjuryName(i)} (${i.days}d)`),
        ...g.traumas.map((tr) => getTraumaName(tr)),
      ].join(', ');
      alerts.push(`
        <div class="log-entry defy" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <div>
            <div>${t('injuredWarnLine', { name: g.name, count: totalAfflictions })}</div>
            <div class="muted" style="font-size:0.72rem">${names}</div>
          </div>
          <button class="btn btn-sm btn-primary alert-surgeon-btn" data-gid="${g.id}" ${state.resources.gold < 35 ? 'disabled' : ''}>${t('surgeonBtn')}</button>
        </div>
      `);
    }
    if (g.fatigue > 100) {
      alerts.push(`<div class="log-entry defy">${t('overworkedWarnLine', { name: g.name, val: Math.round(g.fatigue) })}</div>`);
    } else if (g.fatigue >= 80) {
      alerts.push(`<div class="log-entry defy">${t('exhaustedWarnLine', { name: g.name, val: Math.round(g.fatigue) })}</div>`);
    } else if (g.fatigue >= 60) {
      alerts.push(`<div class="log-entry crowd">${t('wearyWarnLine', { name: g.name, val: Math.round(g.fatigue) })}</div>`);
    }
  });

  // Notable bonds across the whole school
  const bonds = [];
  for (let i = 0; i < alive.length; i++) {
    for (let j = i + 1; j < alive.length; j++) {
      const a = alive[i];
      const b = alive[j];
      const score = a.relationships[b.id] ?? 0;
      if (Math.abs(score) >= 20) {
        const info = getRelLoc(getRelationshipInfo(score));
        bonds.push({ a: a.name, b: b.name, score, info });
      }
    }
  }

  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:12px">
      <div>
        <h4 style="font-size:0.84rem;margin-bottom:6px">${t('schoolStatus')}</h4>
        <div class="panel" style="padding:10px;display:grid;grid-template-columns:1fr 1fr;gap:7px 10px;font-size:0.8rem">
          <span>${t('drillsLeftLabel')}: <strong>${drillsReady}/${alive.length}</strong></span>
          <span>${t('dailyFoodCostLabel')}: <strong>${t('perDayUnit', { count: alive.length })}</strong></span>
          <span>${t('avgMoraleLabel')}: <strong>${avgMorale}%</strong></span>
          <span>${t('avgLoyaltyLabel')}: <strong>${avgLoyalty}%</strong></span>
          <span>${t('battlesWon')}: <strong>${state.stats?.battlesWon || 0}</strong></span>
          <span>${t('totalKills')}: <strong>${state.stats?.kills || 0}</strong></span>
          <span>${t('obedienceRateLabel')}: <strong>${obeyRate}</strong></span>
          <span>${t('gloria')}: <strong>${state.resources.fame}</strong></span>
        </div>
      </div>

      <button class="btn btn-gold" id="btn-squad-feast" ${(state.feastedThisStop || state.resources.food < 6) ? 'disabled' : ''}>
        ${state.feastedThisStop ? t('feastDoneBtn') : t('feastBtn')}
      </button>

      <div>
        <h4 style="font-size:0.84rem;margin-bottom:6px">${t('readinessAlerts')}</h4>
        <div style="display:flex;flex-direction:column;gap:5px">
          ${alerts.length ? alerts.join('') : `<div class="log-entry obey">${t('allFightersFit')}</div>`}
        </div>
      </div>

      <div>
        <h4 style="font-size:0.84rem;margin-bottom:6px">${t('schoolBondsTitle')}</h4>
        <div style="display:flex;flex-direction:column;gap:5px">
          ${bonds.length
            ? bonds.map((bd) => `
              <div class="panel" style="padding:7px 9px;display:flex;justify-content:space-between;align-items:center;font-size:0.78rem">
                <span><strong>${bd.a}</strong> ↔ <strong>${bd.b}</strong></span>
                <span style="color:${bd.info.color};font-weight:700">${bd.info.label} (${bd.score >= 0 ? '+' : ''}${bd.score})</span>
              </div>
            `).join('')
            : `<p class="muted" style="font-size:0.78rem">${t('allBondsNeutral')}</p>`
          }
        </div>
      </div>
    </div>
  `;

  container.querySelector('#btn-squad-feast')?.addEventListener('click', () => {
    if (state.feastedThisStop || state.resources.food < 6) return;
    audio.playClick();
    state.resources.food -= 6;
    state.feastedThisStop = true;
    state.gladiators.forEach((gl) => {
      if (!gl.alive) return;
      gl.hp = Math.min(gl.maxHp, gl.hp + Math.round(gl.maxHp * 0.2));
      gl.morale = Math.min(100, gl.morale + 8);
    });
    actions.toast(t('feastToast'));
    actions.saveAndRefresh();
    renderLudusView(root, state, actions);
  });

  container.querySelectorAll('.alert-surgeon-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = alive.find((x) => x.id === btn.dataset.gid);
      if (!target || state.resources.gold < 35 || (!target.injuries.length && !target.traumas.length)) return;
      audio.playClick();
      state.resources.gold -= 35;
      if (target.injuries.length) target.injuries.shift();
      else if (target.traumas.length) target.traumas.shift();
      target.hp = Math.min(target.maxHp, target.hp + 20);
      actions.toast(t('surgeonToast', { name: target.name }));
      actions.saveAndRefresh();
      renderLudusView(root, state, actions);
    });
  });
}

const ATTR_SHORT = [['str', 'STR'], ['agi', 'AGI'], ['end', 'END'], ['def', 'DEF'], ['int', 'INT'], ['dis', 'DIS'], ['agg', 'AGG'], ['exp', 'EXP']];

function renderGladStats(g) {
  const d = computeDerivedStats(g);
  const hpPct = Math.max(0, Math.min(100, Math.round((g.hp / g.maxHp) * 100)));
  return `
    <div class="gstat-attrs">
      ${ATTR_SHORT.map(([k, label]) => `<span class="gstat-chip" data-tip="tip_${k}">${label} <strong>${g.attrs[k]}</strong></span>`).join('')}
    </div>
    <div class="gstat-derived">
      <span data-tip="tip_hp">❤️ <strong>${Math.round(g.hp)}/${g.maxHp}</strong></span>
      <span data-tip="tip_dmg">⚔️ DMG <strong>${d.damage}</strong></span>
      <span data-tip="tip_spd">⚡ SPD <strong>${d.attackSpeed}</strong></span>
      <span data-tip="tip_blk">🛡️ BLK <strong>${d.blockChance}%</strong></span>
      <span data-tip="tip_crit">💥 CRIT <strong>${d.critChance}%</strong></span>
      <span data-tip="tip_mov">🏃 MOV <strong>${d.moveSpeed}</strong></span>
    </div>
    <div class="mini-bar-track" style="height:5px"><div class="mini-bar-fill" style="width:${hpPct}%;background:${hpPct < 35 ? '#d4372d' : '#58b86a'}"></div></div>
    <div style="display:flex;gap:4px;flex-wrap:wrap">
      ${g.traits.map((tid) => {
        const tr = TRAITS[tid];
        const tLoc = getTraitLoc(tr);
        return `<span class="trait-pill" data-tip="trait_${tid}" style="color:${tr?.color || '#ccc'};font-size:0.66rem;padding:1px 5px">${tLoc.name}</span>`;
      }).join('')}
      ${g.injuries.map((i) => `<span class="badge badge-danger">🩸 ${getInjuryName(i)} (${i.days}d)</span>`).join('')}
      ${g.traumas.map((tr) => `<span class="badge badge-warn">🧠 ${getTraumaName(tr)}</span>`).join('')}
    </div>
  `;
}

function renderGladiatorsTab(container, alive) {
  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:10px">
      ${alive.map((g) => {
        const d = computeDerivedStats(g);
        return `
          <div class="panel gstat-card">
            <div style="display:flex;align-items:center;gap:8px">
              <img class="pixel-portrait" src="${getGladiatorSpriteUrl(g.weapon.archetype, g.isBoss)}" width="40" height="40" alt="" />
              <div style="flex:1;min-width:0;display:flex;justify-content:space-between;align-items:baseline;gap:6px;flex-wrap:wrap">
                <strong class="gold-text">${g.name} <span class="muted" style="font-size:0.74rem">${g.epithet}</span></strong>
                <span class="muted" style="font-size:0.74rem"><span data-tip="class_${g.weapon.archetype}">${g.weapon.classLabel}</span> · ${getStyleLabel(d.style)}</span>
              </div>
            </div>
            ${renderGladStats(g)}
            <div class="muted" style="font-size:0.72rem">${getItemName(g.weapon)} · ${getItemName(g.armor)} · ${t('battlesLabel')} ${g.battles} · ${t('killsLabel')} ${g.kills} · ${t('loyaltyBadge', { val: Math.round(g.loyalty) })}</div>
          </div>
        `;
      }).join('')}
    </div>
  `;
}

function gearSlotHtml(g, slot) {
  const item = g[slot];
  return `
    <div class="gear-slot rarity-${item.rarity}" draggable="true" data-gid="${g.id}" data-slot="${slot}">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
        <span class="muted" style="font-size:0.68rem">${t(slot === 'weapon' ? 'slotWeapon' : 'slotArmor')}</span>
        ${renderRarityBadge(item.rarity)}
      </div>
      <div style="display:flex;align-items:center;gap:7px">
        ${renderItemIconHtml(item, 32)}
        <strong style="color:${RARITIES[item.rarity]?.color || '#eee'};font-size:0.82rem;line-height:1.15">${getItemName(item)}</strong>
      </div>
      <div style="font-size:0.71rem">${formatItemStats(item)}</div>
    </div>
  `;
}

function openGearWindow(state, actions, root) {
  const alive = state.gladiators.filter((g) => g.alive);
  if (gearPendingItemId && !state.armory.some((i) => i.id === gearPendingItemId)) gearPendingItemId = null;
  const armoryWeapons = state.armory.filter((i) => i.slot === 'weapon');
  const armoryArmors = state.armory.filter((i) => i.slot === 'armor');

  const itemCard = (item) => `
    <div class="gear-item shop-card rarity-${item.rarity} ${item.id === gearPendingItemId ? 'pending' : ''}" draggable="true" data-iid="${item.id}" data-slot="${item.slot}">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
        <span class="muted" style="font-size:0.68rem">${t(item.slot === 'weapon' ? 'slotWeapon' : 'slotArmor')}</span>
        ${renderRarityBadge(item.rarity)}
      </div>
      <div style="display:flex;align-items:center;gap:7px">
        ${renderItemIconHtml(item, 34)}
        <strong style="color:${RARITIES[item.rarity]?.color || '#eee'};font-size:0.82rem;line-height:1.15">${getItemName(item)}</strong>
      </div>
      <div style="font-size:0.72rem">${formatItemStats(item)}</div>
      ${getItemPerkLines(item).map((l) => `<div class="item-perk-line">${l}</div>`).join('')}
    </div>
  `;
  const itemSection = (titleKey, items, emptyKey) => `
    <div class="shop-section">
      <h5 class="shop-section-title"><span>${t(titleKey)}</span><span class="muted" style="font-size:0.76rem">${items.length}</span></h5>
      ${items.length ? `<div class="gear-item-grid">${items.map(itemCard).join('')}</div>` : `<p class="muted" style="font-size:0.78rem">${t(emptyKey)}</p>`}
    </div>
  `;

  actions.showModal(`
    <div class="gear-window">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px">
        <div style="flex:1;min-width:0">
          <h2>${t('gearWindowTitle')}</h2>
          <p class="muted" style="font-size:0.8rem">${t('gearWindowHint')}</p>
        </div>
        <button class="btn btn-gold" id="gear-close">${t('closeBtn')}</button>
      </div>

      <div class="gear-glad-grid">
        ${alive.map((g) => `
          <div class="panel gstat-card">
            <div style="display:flex;align-items:center;gap:8px">
              <img class="pixel-portrait" src="${getGladiatorSpriteUrl(g.weapon.archetype, g.isBoss)}" width="40" height="40" alt="" />
              <div style="flex:1;min-width:0;display:flex;justify-content:space-between;align-items:baseline;gap:6px;flex-wrap:wrap">
                <strong class="gold-text">${g.name} <span class="muted" style="font-size:0.72rem">${g.epithet}</span></strong>
                <span class="muted" style="font-size:0.72rem">${g.weapon.classLabel}</span>
              </div>
            </div>
            ${renderGladStats(g)}
            <div class="gear-slots">
              ${gearSlotHtml(g, 'weapon')}
              ${gearSlotHtml(g, 'armor')}
            </div>
          </div>
        `).join('')}
      </div>

      <h4>${t('armoryStash')}</h4>
      <div class="gear-armory">
        ${itemSection('shopWeaponsTitle', armoryWeapons, 'noWeaponsLeft')}
        ${itemSection('shopArmorTitle', armoryArmors, 'noArmorLeft')}
      </div>
    </div>
  `, (box) => {
    const rerender = () => {
      actions.saveAndRefresh();
      openGearWindow(state, actions, root);
    };
    const markTargets = (slot) => box.querySelectorAll(`.gear-slot[data-slot="${slot}"]`).forEach((el) => el.classList.add('drop-ok'));
    const clearMarks = () => box.querySelectorAll('.gear-slot').forEach((el) => el.classList.remove('drop-ok', 'drag-over'));

    const applyDrop = (payload, gid, slot) => {
      const target = alive.find((x) => x.id === gid);
      if (!target || !payload) return;
      if (payload.src === 'armory') {
        const item = state.armory.find((i) => i.id === payload.iid);
        if (!item) return;
        if (item.slot !== slot) {
          actions.toast(t('gearWrongSlot'));
          return;
        }
        audio.playClick();
        equipItemOnGladiator(target, item, state.armory);
        gearPendingItemId = null;
        actions.toast(t('equippedToast', { name: target.name, item: getItemName(item) }));
        rerender();
      } else if (payload.src === 'slot') {
        const source = alive.find((x) => x.id === payload.gid);
        if (!source || source.id === target.id) return;
        if (payload.slot !== slot) {
          actions.toast(t('gearWrongSlot'));
          return;
        }
        audio.playClick();
        const itemA = source[slot];
        const itemB = target[slot];
        source[slot] = null;
        target[slot] = null;
        equipItemOnGladiator(target, itemA, [itemA]);
        equipItemOnGladiator(source, itemB, [itemB]);
        actions.toast(t('gearSwapToast', { a: source.name, b: target.name }));
        rerender();
      }
    };

    box.querySelector('#gear-close')?.addEventListener('click', () => {
      audio.playClick();
      gearPendingItemId = null;
      actions.closeModal();
      renderLudusView(root, state, actions);
    });

    box.querySelectorAll('.gear-item').forEach((el) => {
      el.addEventListener('dragstart', (ev) => {
        ev.dataTransfer.setData('text/plain', JSON.stringify({ src: 'armory', iid: el.dataset.iid }));
        ev.dataTransfer.effectAllowed = 'move';
        markTargets(el.dataset.slot);
      });
      el.addEventListener('dragend', clearMarks);
      el.addEventListener('click', () => {
        gearPendingItemId = gearPendingItemId === el.dataset.iid ? null : el.dataset.iid;
        box.querySelectorAll('.gear-item').forEach((o) => o.classList.toggle('pending', o.dataset.iid === gearPendingItemId));
        clearMarks();
        const pending = state.armory.find((i) => i.id === gearPendingItemId);
        if (pending) markTargets(pending.slot);
      });
    });

    const pendingItem = state.armory.find((i) => i.id === gearPendingItemId);
    if (pendingItem) markTargets(pendingItem.slot);

    box.querySelectorAll('.gear-slot').forEach((el) => {
      el.addEventListener('dragstart', (ev) => {
        ev.dataTransfer.setData('text/plain', JSON.stringify({ src: 'slot', gid: el.dataset.gid, slot: el.dataset.slot }));
        ev.dataTransfer.effectAllowed = 'move';
        markTargets(el.dataset.slot);
      });
      el.addEventListener('dragend', clearMarks);
      el.addEventListener('dragover', (ev) => {
        ev.preventDefault();
        el.classList.add('drag-over');
      });
      el.addEventListener('dragleave', () => el.classList.remove('drag-over'));
      el.addEventListener('drop', (ev) => {
        ev.preventDefault();
        let payload = null;
        try { payload = JSON.parse(ev.dataTransfer.getData('text/plain')); } catch { payload = null; }
        applyDrop(payload, el.dataset.gid, el.dataset.slot);
      });
      el.addEventListener('click', () => {
        if (!gearPendingItemId) return;
        applyDrop({ src: 'armory', iid: gearPendingItemId }, el.dataset.gid, el.dataset.slot);
      });
    });
  }, false);
}

function renderFallenTab(container, state) {
  if (!state.fallen.length) {
    container.innerHTML = `<p class="muted" style="font-size:0.84rem">${t('noFallen')}</p>`;
    return;
  }
  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:8px">
      ${state.fallen.map((f) => `
        <div class="panel" style="padding:10px;border-left:3px solid var(--crimson)">
          <div style="display:flex;justify-content:space-between">
            <strong style="color:var(--parchment)">💀 ${f.name} ${f.epithet}</strong>
            <span class="muted" style="font-size:0.75rem">${t('dayDied', { day: f.dayDied })}</span>
          </div>
          <div class="muted" style="font-size:0.78rem;margin-top:3px">${t('fallenLine', { cause: f.cause, battles: f.battles, kills: f.kills })}</div>
        </div>
      `).join('')}
    </div>
  `;
}

function wireDrillHoverPreviews(scopeEl, g, derived) {
  const baseDerivedText = {
    damage: `${derived.damage}`,
    attackSpeed: `${derived.attackSpeed}/s`,
    blockChance: `${derived.blockChance}%`,
    critChance: `${derived.critChance}%`,
    moveSpeed: `${derived.moveSpeed}`,
  };

  const resetPreview = () => {
    scopeEl.querySelectorAll('.drill-card.preview-hover').forEach((c) => c.classList.remove('preview-hover'));
    scopeEl.querySelectorAll('.attr-row[data-attr]').forEach((row) => {
      const key = row.dataset.attr;
      const cur = g.attrs[key];
      row.classList.remove('stat-preview-up');
      const strong = row.querySelector('.attr-label strong');
      if (strong) strong.textContent = String(cur);
      const fill = row.querySelector('.mini-bar-fill');
      if (fill) fill.style.width = `${Math.min(100, cur * 5)}%`;
    });
    scopeEl.querySelectorAll('[data-derived]').forEach((el) => {
      const key = el.dataset.derived;
      el.classList.remove('derived-preview-up');
      el.textContent = baseDerivedText[key] || '';
    });
  };

  scopeEl.querySelectorAll('.drill-card[data-drill-card]').forEach((card) => {
    const drillId = card.dataset.drillCard;
    card.addEventListener('mouseenter', () => {
      resetPreview();
      card.classList.add('preview-hover');
      const spec = DRILL_PREVIEWS[drillId];
      if (!spec) return;

      const randomSet = new Set(spec.randomEither || []);
      const exactAttrs = { ...g.attrs };

      for (const [key, delta] of Object.entries(spec)) {
        if (key === 'randomEither') continue;
        const row = scopeEl.querySelector(`.attr-row[data-attr="${key}"]`);
        if (!row) continue;
        const cur = g.attrs[key];
        const next = cur + delta;
        if (!randomSet.has(key)) exactAttrs[key] = next;
        row.classList.add('stat-preview-up');
        const strong = row.querySelector('.attr-label strong');
        if (strong) strong.textContent = `${cur} → ${next}${randomSet.has(key) ? '?' : ''}`;
        const fill = row.querySelector('.mini-bar-fill');
        if (fill) fill.style.width = `${Math.min(100, next * 5)}%`;
      }

      const nextDerived = computeDerivedStats({ ...g, attrs: exactAttrs });
      const derivedSuffix = { damage: '', attackSpeed: '/s', blockChance: '%', critChance: '%', moveSpeed: '' };
      scopeEl.querySelectorAll('[data-derived]').forEach((el) => {
        const key = el.dataset.derived;
        if (nextDerived[key] > derived[key]) {
          el.classList.add('derived-preview-up');
          const suf = derivedSuffix[key] || '';
          el.textContent = `${derived[key]}${suf} → ${nextDerived[key]}${suf}`;
        }
      });
    });

    card.addEventListener('mouseleave', resetPreview);
  });
}

function openQuickTrainModal(g, alive, state, actions, root) {
  const partners = alive.filter((x) => x.id !== g.id);
  const alreadyTrained = !!state.trainedThisStop[g.id];
  const derived = computeDerivedStats(g);
  const attrsList = [
    ['str', t('attr_str'), g.attrs.str],
    ['agi', t('attr_agi'), g.attrs.agi],
    ['end', t('attr_end'), g.attrs.end],
    ['def', t('attr_def'), g.attrs.def],
    ['int', t('attr_int'), g.attrs.int],
    ['dis', t('attr_dis'), g.attrs.dis],
    ['agg', t('attr_agg'), g.attrs.agg],
    ['exp', t('attr_exp'), g.attrs.exp],
  ];

  actions.showModal(`
    <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
      <div style="display:flex;align-items:center;gap:10px">
        <img class="pixel-portrait" src="${getGladiatorSpriteUrl(g.weapon.archetype, g.isBoss)}" width="46" height="46" alt="" />
        <div>
          <h2>${t('trainModalTitle', { name: g.name })} <span class="muted" style="font-size:0.8rem">${g.epithet}</span></h2>
          <div class="muted" style="font-size:0.82rem">
            <span data-tip="class_${g.weapon.archetype}">${g.weapon.classLabel}</span> · <span data-tip="tip_style"><strong class="gold-text">${getStyleLabel(derived.style)}</strong></span> · <span data-tip="tip_loyalty">${t('loyaltyBadge', { val: Math.round(g.loyalty) })}</span> · HP ${Math.round(g.hp)}/${g.maxHp} · ${t('ftgShort')} ${Math.round(g.fatigue)}% · MOR ${Math.round(g.morale)}%
          </div>
        </div>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button class="btn btn-sm" id="modal-bath-btn" ${(state.resources.gold < 20 || (g.hp >= g.maxHp && g.fatigue <= 0)) ? 'disabled' : ''}>${t('bathWineBtn')}</button>
        <button class="btn btn-sm" id="modal-rest-btn" ${alreadyTrained ? 'disabled' : ''}>${t('restBtn')}</button>
      </div>
    </div>

    <div style="display:flex;gap:6px;flex-wrap:wrap">
      ${g.traits.map((tid) => {
        const tr = TRAITS[tid];
        const tLoc = getTraitLoc(tr);
        return `<span class="trait-pill" data-tip="trait_${tid}" style="color:${tr.color}">${tLoc.name}: ${tLoc.shortDesc}</span>`;
      }).join('')}
    </div>

    ${(g.injuries.length || g.scars.length || g.traumas.length) ? `
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        ${g.injuries.map((i) => `<span class="badge badge-danger">🩸 ${getInjuryName(i)} (${i.days}d)</span>`).join('')}
        ${g.traumas.map((tr) => `<span class="badge badge-warn">🧠 ${getTraumaName(tr)}</span>`).join('')}
        ${g.scars.map((s) => `<span class="badge">⚡ ${t('scarPrefix', { name: getScarName(s) })}</span>`).join('')}
      </div>
    ` : ''}

    <div class="panel" style="padding:10px 12px">
      <div class="attr-grid" style="margin-bottom:8px">
        ${attrsList.map(([key, label, val]) => `
          <div class="attr-row" data-attr="${key}" data-tip="tip_${key}">
            <div class="attr-label"><span>${label}</span><strong>${val}</strong></div>
            <div class="mini-bar-track"><div class="mini-bar-fill" style="width:${Math.min(100, val * 5)}%;background:linear-gradient(90deg,#8b5a22,#e3b554)"></div></div>
          </div>
        `).join('')}
      </div>
      <div style="font-size:0.78rem;display:flex;gap:14px;flex-wrap:wrap;border-top:1px solid var(--border-dim);padding-top:6px">
        <span data-tip="tip_dmg">⚔️ DMG <strong data-derived="damage">${derived.damage}</strong></span>
        <span data-tip="tip_spd">⚡ SPD <strong data-derived="attackSpeed">${derived.attackSpeed}/s</strong></span>
        <span data-tip="tip_blk">🛡️ BLK <strong data-derived="blockChance">${derived.blockChance}%</strong></span>
        <span data-tip="tip_crit">💥 CRIT <strong data-derived="critChance">${derived.critChance}%</strong></span>
        <span data-tip="tip_mov">🏃 MOV <strong data-derived="moveSpeed">${derived.moveSpeed}</strong></span>
        <span class="muted" style="margin-left:auto">${getItemName(g.weapon)} · ${getItemName(g.armor)}</span>
      </div>
    </div>

    <div class="drill-grid">
      ${TRAINING_DRILLS.map((d) => {
        const dl = getDrillLoc(d);
        return `
        <div class="drill-card" data-drill-card="${d.id}">
          <div style="display:flex;justify-content:space-between;align-items:baseline">
            <strong style="font-size:0.83rem;color:var(--parchment)">${dl.name}</strong>
            <span class="muted" style="font-size:0.7rem">+${d.fatigueCost} ${t('ftgShort')}</span>
          </div>
          <div class="muted" style="font-size:0.75rem">${dl.desc}</div>
          <div class="green-text" style="font-size:0.75rem;font-weight:600">${dl.effectText}</div>
          ${d.requiresPartner && partners.length ? `
            <select id="modal-spar-partner" style="background:#140e0c;color:#ede3cf;border:1px solid #4a3727;padding:3px;font-size:0.75rem;border-radius:3px">
              ${partners.map((p) => `<option value="${p.id}">vs ${p.name}</option>`).join('')}
            </select>
          ` : ''}
          <button class="btn btn-sm btn-gold modal-drill-btn" data-drill="${d.id}" ${alreadyTrained || (d.requiresPartner && !partners.length) ? 'disabled' : ''}>
            ${alreadyTrained ? t('doneToday') : (g.fatigue >= 78 ? t('trainRisky') : t('trainBtn'))}
          </button>
        </div>
      `;
      }).join('')}
    </div>

    <div style="display:flex;justify-content:flex-end">
      <button class="btn" id="modal-train-close">${t('closeBtn')}</button>
    </div>
  `, (box) => {
    box.querySelector('#modal-train-close')?.addEventListener('click', () => {
      audio.playClick();
      actions.closeModal();
      renderLudusView(root, state, actions);
    });

    box.querySelector('#modal-bath-btn')?.addEventListener('click', () => {
      if (state.resources.gold < 20 || (g.hp >= g.maxHp && g.fatigue <= 0)) return;
      audio.playClick();
      state.resources.gold -= 20;
      g.hp = Math.min(g.maxHp, g.hp + 35);
      g.fatigue = Math.max(0, g.fatigue - 20);
      g.morale = Math.min(100, g.morale + 6);
      actions.toast(t('bathWineToast', { name: g.name }));
      actions.saveAndRefresh();
      actions.closeModal();
      openQuickTrainModal(g, alive, state, actions, root);
    });

    box.querySelector('#modal-rest-btn')?.addEventListener('click', () => {
      if (state.trainedThisStop[g.id]) return;
      audio.playClick();
      restGladiator(g);
      state.trainedThisStop[g.id] = { drillId: 'rest' };
      actions.toast(t('restToast', { name: g.name }));
      actions.saveAndRefresh();
      actions.closeModal();
      renderLudusView(root, state, actions);
    });

    box.querySelectorAll('.modal-drill-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state.trainedThisStop[g.id]) return;
        audio.playClick();
        const partnerId = box.querySelector('#modal-spar-partner')?.value;
        const partner = alive.find((x) => x.id === partnerId) || null;
        const res = applyTraining(g, btn.dataset.drill, partner);
        if (res.ok) {
          state.trainedThisStop[g.id] = { drillId: btn.dataset.drill, partnerId: partner?.id || null };
          actions.toast(res.message);
          actions.saveAndRefresh();
          actions.closeModal();
          renderLudusView(root, state, actions);
        }
      });
    });

    wireDrillHoverPreviews(box, g, derived);
  });
}
