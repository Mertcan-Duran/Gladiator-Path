/**
 * Non-combat Map Node Encounters (EN/TR localized).
 */
import { RARITIES, generateShopStock, upgradeItem, getUpgradeCost, formatItemStats } from '../data/equipment.js';
import { TRAITS } from '../data/traits.js';
import { pickRandomEvent } from '../data/events.js';
import { createGladiator, addChronicle, initRelationships, addFatigue } from '../engine/gladiator.js';
import { audio } from '../engine/audio.js';
import { createTaliTableScene, createPitBrawlScene, createEncounterScene, createCampusScene } from '../engine/sceneRenderer.js';
import { renderItemIconHtml } from '../engine/assets.js';
import { t, getItemName, getItemDesc, getItemPerkLines, renderRarityBadge, getTraitLoc, getInjuryName, getTraumaName } from '../data/i18n.js';

let activeSceneCtrl = null;

export function destroyNodeView() {
  if (activeSceneCtrl) {
    activeSceneCtrl.destroy();
    activeSceneCtrl = null;
  }
}

export function renderNodeView(root, state, node, actions) {
  destroyNodeView();
  if (node.type === 'market') return renderMarket(root, state, node, actions);
  if (node.type === 'blacksmith') return renderBlacksmith(root, state, node, actions);
  if (node.type === 'medicus') return renderMedicus(root, state, node, actions);
  if (node.type === 'recruit') return renderRecruit(root, state, node, actions);
  if (node.type === 'training') return renderCampus(root, state, node, actions);
  if (node.type === 'gamble') return renderGambling(root, state, node, actions);
  return renderRandomEventNode(root, state, node, actions);
}

function getSlotLabel(slot) {
  return t(slot === 'weapon' ? 'slotWeapon' : 'slotArmor');
}

function renderShopCard(item, actionHtml, { showDesc = true, topLeftLabel = null } = {}) {
  return `
    <div class="shop-card rarity-${item.rarity}">
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-bottom:3px">
          <span class="muted" style="font-size:0.7rem">${topLeftLabel || getSlotLabel(item.slot)}</span>
          ${renderRarityBadge(item.rarity)}
        </div>
        <div style="display:flex;align-items:center;gap:8px;margin-top:2px">
          ${renderItemIconHtml(item, 38)}
          <strong style="color:${RARITIES[item.rarity]?.color || '#eee'};line-height:1.2">${getItemName(item)}</strong>
        </div>
        <div style="font-size:0.76rem;margin-top:5px">${formatItemStats(item)}</div>
        ${showDesc ? `<div class="muted" style="font-size:0.74rem;margin-top:4px">${getItemDesc(item)}</div>` : ''}
        ${getItemPerkLines(item).map((l) => `<div class="item-perk-line">${l}</div>`).join('')}
      </div>
      ${actionHtml}
    </div>
  `;
}

function renderMarket(root, state, node, actions) {
  if (!node._stock) node._stock = generateShopStock(node.tier);
  const weaponStock = node._stock.filter((i) => i.slot === 'weapon');
  const armorStock = node._stock.filter((i) => i.slot === 'armor');
  const armoryWeapons = state.armory.filter((i) => i.slot === 'weapon');
  const armoryArmors = state.armory.filter((i) => i.slot === 'armor');

  const renderBuySection = (titleKey, items, emptyKey) => `
    <div class="shop-section">
      <h5 class="shop-section-title"><span>${t(titleKey)}</span><span class="muted" style="font-size:0.76rem">${items.length}</span></h5>
      ${items.length === 0
        ? `<p class="muted" style="font-size:0.8rem">${t(emptyKey)}</p>`
        : `<div class="shop-grid">
            ${items.map((item) => renderShopCard(
              item,
              `<button class="btn btn-sm btn-gold buy-item-btn" data-iid="${item.id}" ${state.resources.gold < item.cost ? 'disabled' : ''}>
                ${t('buyPrice', { cost: item.cost })}
              </button>`,
              { showDesc: true }
            )).join('')}
          </div>`}
    </div>
  `;

  const renderSellSection = (titleKey, items) => items.length === 0 ? '' : `
    <div class="shop-section">
      <h5 class="shop-section-title"><span>${t(titleKey)}</span><span class="muted" style="font-size:0.76rem">${items.length}</span></h5>
      <div class="shop-grid">
        ${items.map((item) => {
          const sellVal = Math.max(8, Math.round(item.cost * 0.5));
          return renderShopCard(
            item,
            `<button class="btn btn-sm sell-item-btn" data-iid="${item.id}">${t('sellPrice', { val: sellVal })}</button>`,
            { showDesc: false }
          );
        }).join('')}
      </div>
    </div>
  `;

  root.innerHTML = `
    <div class="panel panel-bronze node-panel">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
        <div>
          <h2>${t('marketTitle')}</h2>
          <p class="muted" style="font-size:0.84rem">${t('marketDesc')}</p>
        </div>
        <button class="btn btn-gold" id="btn-leave-node">${t('leaveMarket')}</button>
      </div>

      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="btn" id="buy-food-btn">${t('buyFoodBtn')}</button>
        <button class="btn" id="buy-feast-pack-btn">${t('buyFeastPackBtn')}</button>
      </div>

      <h4>${t('merchantStock')}</h4>
      ${node._stock.length === 0
        ? `<p class="muted">${t('soldOut')}</p>`
        : `
          ${renderBuySection('shopWeaponsTitle', weaponStock, 'noWeaponsLeft')}
          ${renderBuySection('shopArmorTitle', armorStock, 'noArmorLeft')}
        `}

      ${state.armory.length ? `
        <h4>${t('sellArmoryTitle')}</h4>
        ${renderSellSection('shopWeaponsTitle', armoryWeapons)}
        ${renderSellSection('shopArmorTitle', armoryArmors)}
      ` : ''}
    </div>
  `;

  root.querySelector('#buy-food-btn')?.addEventListener('click', () => {
    if (state.resources.gold < 22) return actions.toast(t('notEnoughGold'));
    audio.playClick();
    state.resources.gold -= 22;
    state.resources.food += 10;
    actions.saveAndRefresh();
    renderMarket(root, state, node, actions);
  });

  root.querySelector('#buy-feast-pack-btn')?.addEventListener('click', () => {
    if (state.resources.gold < 40) return actions.toast(t('notEnoughGold'));
    audio.playClick();
    state.resources.gold -= 40;
    state.resources.food += 20;
    actions.saveAndRefresh();
    renderMarket(root, state, node, actions);
  });

  root.querySelectorAll('.buy-item-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = node._stock.findIndex((i) => i.id === btn.dataset.iid);
      if (idx === -1) return;
      const item = node._stock[idx];
      if (state.resources.gold < item.cost) return;
      audio.playClick();
      state.resources.gold -= item.cost;
      state.armory.push(item);
      node._stock.splice(idx, 1);
      actions.toast(t('purchasedToast', { name: getItemName(item) }));
      actions.saveAndRefresh();
      renderMarket(root, state, node, actions);
    });
  });

  root.querySelectorAll('.sell-item-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = state.armory.findIndex((i) => i.id === btn.dataset.iid);
      if (idx === -1) return;
      audio.playClick();
      const [item] = state.armory.splice(idx, 1);
      const val = Math.max(8, Math.round(item.cost * 0.5));
      state.resources.gold += val;
      actions.toast(t('soldToast', { name: getItemName(item), val }));
      actions.saveAndRefresh();
      renderMarket(root, state, node, actions);
    });
  });

  root.querySelector('#btn-leave-node')?.addEventListener('click', () => {
    audio.playClick();
    node.cleared = true;
    actions.goTo('ludus');
  });
}

function renderBlacksmith(root, state, node, actions) {
  const entries = [];
  state.gladiators.forEach((g) => {
    entries.push({ owner: g, slot: 'weapon', item: g.weapon });
    entries.push({ owner: g, slot: 'armor', item: g.armor });
  });
  state.armory.forEach((item, idx) => entries.push({ owner: null, armoryIdx: idx, item }));

  const indexed = entries.map((e, idx) => ({ ...e, idx }));
  const weaponEntries = indexed.filter((e) => e.item.slot === 'weapon');
  const armorEntries = indexed.filter((e) => e.item.slot === 'armor');

  const renderForgeSection = (titleKey, list) => list.length === 0 ? '' : `
    <div class="shop-section">
      <h5 class="shop-section-title"><span>${t(titleKey)}</span><span class="muted" style="font-size:0.76rem">${list.length}</span></h5>
      <div class="shop-grid">
        ${list.map((e) => {
          const cost = getUpgradeCost(e.item);
          const maxed = e.item.upgradeLevel >= 3;
          const label = `${getSlotLabel(e.item.slot)} · ${e.owner ? t('equippedBy', { name: e.owner.name }) : t('inArmoryChest')}`;
          return renderShopCard(
            e.item,
            `<button class="btn btn-sm btn-gold upg-btn" data-idx="${e.idx}" ${maxed || state.resources.gold < cost ? 'disabled' : ''}>
              ${maxed ? t('maxTempered') : t('temperBtn', { cost })}
            </button>`,
            { showDesc: false, topLeftLabel: label }
          );
        }).join('')}
      </div>
    </div>
  `;

  root.innerHTML = `
    <div class="panel panel-bronze node-panel">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
        <div>
          <h2>${t('forgeTitle')}</h2>
          <p class="muted" style="font-size:0.84rem">${t('forgeDesc')}</p>
        </div>
        <button class="btn btn-gold" id="btn-leave-node">${t('leaveForge')}</button>
      </div>

      ${renderForgeSection('shopWeaponsTitle', weaponEntries)}
      ${renderForgeSection('shopArmorTitle', armorEntries)}
    </div>
  `;

  root.querySelectorAll('.upg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const e = entries[Number(btn.dataset.idx)];
      const cost = getUpgradeCost(e.item);
      if (state.resources.gold < cost || e.item.upgradeLevel >= 3) return;
      const upgraded = upgradeItem(e.item);
      if (!upgraded) return;
      audio.playSwordHit(false);
      state.resources.gold -= cost;
      if (e.owner) {
        e.owner[e.slot] = upgraded;
      } else {
        state.armory[e.armoryIdx] = upgraded;
      }
      actions.toast(t('forgedToast', { name: getItemName(upgraded) }));
      actions.saveAndRefresh();
      renderBlacksmith(root, state, node, actions);
    });
  });

  root.querySelector('#btn-leave-node')?.addEventListener('click', () => {
    audio.playClick();
    node.cleared = true;
    actions.goTo('ludus');
  });
}

function renderMedicus(root, state, node, actions) {
  const blessedAlready = !!node._blessed;
  const soakedAlready = !!node._soaked;
  root.innerHTML = `
    <div class="panel panel-bronze node-panel">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
        <div>
          <h2>${t('medicusTitle')}</h2>
          <p class="muted" style="font-size:0.84rem">${t('medicusDesc')}</p>
        </div>
        <button class="btn btn-gold" id="btn-leave-node">${t('leaveMedicus')}</button>
      </div>

      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <button class="btn btn-gold" id="med-squad-heal" ${soakedAlready ? 'disabled' : ''}>${soakedAlready ? t('thermalDoneBtn') : t('squadSalveBtn')}</button>
      </div>

      <div class="shop-grid">
        ${state.gladiators.map((g) => `
          <div class="shop-card">
            <div>
              <strong>${g.name}</strong>
              <div style="font-size:0.8rem;margin-top:4px">HP: ${Math.round(g.hp)}/${g.maxHp} · ${t('ftgShort')}: ${Math.round(g.fatigue)}%</div>
              <div style="margin-top:6px;display:flex;gap:4px;flex-wrap:wrap">
                ${g.injuries.map((inj) => `<span class="badge badge-danger">${getInjuryName(inj)}</span>`).join('')}
                ${g.traumas.map((tr) => `<span class="badge badge-warn">${getTraumaName(tr)}</span>`).join('')}
                ${!g.injuries.length && !g.traumas.length ? `<span class="badge badge-good">${t('soundMindBody')}</span>` : ''}
              </div>
            </div>
            <div style="display:flex;flex-direction:column;gap:5px">
              ${(g.injuries.length || g.traumas.length) ? `<button class="btn btn-sm cure-inj-btn" data-gid="${g.id}" ${state.resources.gold < 15 ? 'disabled' : ''}>${t('mendInjuriesBtn')}</button>` : ''}
              ${g.hp < g.maxHp ? `<button class="btn btn-sm heal-hp-btn" data-gid="${g.id}" ${state.resources.gold < 12 ? 'disabled' : ''}>${t('patchUpBtn')}</button>` : ''}
              ${!blessedAlready ? `<button class="btn btn-sm btn-gold bless-btn" data-gid="${g.id}" ${state.resources.gold < 55 ? 'disabled' : ''}>${t('buyMedSupBtn', { name: g.name })}</button>` : ''}
            </div>
          </div>
        `).join('')}
      </div>
    </div>
  `;

  root.querySelector('#med-squad-heal')?.addEventListener('click', () => {
    if (node._soaked) return;
    audio.playClick();
    node._soaked = true;
    state.gladiators.forEach((g) => {
      g.hp = Math.min(g.maxHp, g.hp + Math.round(g.maxHp * 0.35));
      g.fatigue = Math.max(0, g.fatigue - 30);
    });
    actions.toast(t('squadRenewed'));
    actions.saveAndRefresh();
    renderMedicus(root, state, node, actions);
  });

  root.querySelectorAll('.bless-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const g = state.gladiators.find((x) => x.id === btn.dataset.gid);
      if (!g || node._blessed || state.resources.gold < 55) return;
      audio.playClick();
      state.resources.gold -= 55;
      node._blessed = true;
      g.attrs.end += 1;
      g.maxHp += 10;
      g.hp = Math.min(g.maxHp, g.hp + 10);
      addChronicle(g, 'Asclepius');
      actions.toast(t('blessingToast', { name: g.name }));
      actions.saveAndRefresh();
      renderMedicus(root, state, node, actions);
    });
  });

  root.querySelectorAll('.cure-inj-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const g = state.gladiators.find((x) => x.id === btn.dataset.gid);
      if (!g || state.resources.gold < 15) return;
      audio.playClick();
      state.resources.gold -= 15;
      g.injuries = [];
      g.traumas = [];
      g.hp = g.maxHp;
      actions.toast(t('injuriesMended', { name: g.name }));
      actions.saveAndRefresh();
      renderMedicus(root, state, node, actions);
    });
  });

  root.querySelectorAll('.heal-hp-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const g = state.gladiators.find((x) => x.id === btn.dataset.gid);
      if (!g || state.resources.gold < 12) return;
      audio.playClick();
      state.resources.gold -= 12;
      g.hp = g.maxHp;
      actions.saveAndRefresh();
      renderMedicus(root, state, node, actions);
    });
  });

  root.querySelector('#btn-leave-node')?.addEventListener('click', () => {
    audio.playClick();
    node.cleared = true;
    actions.goTo('ludus');
  });
}

function renderRecruit(root, state, node, actions) {
  if (!node._prospects) {
    const used = state.gladiators.map((g) => g.name);
    node._prospects = [0, 1, 2].map(() => {
      const g = createGladiator({ tier: Math.max(1, node.tier), usedNames: used });
      used.push(g.name);
      const cost = 55 + node.tier * 10 + (g.attrs.str + g.attrs.agi + g.attrs.def);
      return { g, cost };
    });
  }
  const full = state.gladiators.length >= 5;

  root.innerHTML = `
    <div class="panel panel-bronze node-panel">
      <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
        <div>
          <h2>${t('recruitTitle')}</h2>
          <p class="muted" style="font-size:0.84rem">${t('recruitDesc', { count: state.gladiators.length })}</p>
        </div>
        <button class="btn btn-gold" id="btn-leave-node">${t('leaveAuction')}</button>
      </div>

      ${full ? `<div class="panel" style="padding:10px;border-color:var(--amber)">${t('rosterFullWarn')}</div>` : ''}

      <div class="shop-grid">
        ${node._prospects.map((p, idx) => {
          const tr = TRAITS[p.g.traits[0]];
          return `
          <div class="shop-card">
            <div>
              <strong class="gold-text">${p.g.name} ${p.g.epithet}</strong>
              <div class="muted" style="font-size:0.75rem">${p.g.origin} · <span data-tip="class_${p.g.weapon.archetype}">${p.g.weapon.classLabel}</span> (<span data-tip="armor_${p.g.armor.armorClass}">${p.g.armor.armorClass}</span>)</div>
              <div style="display:flex;gap:4px;flex-wrap:wrap;margin:6px 0">
                <span class="trait-pill" data-tip="trait_${p.g.traits[0]}" style="color:${tr.color};font-size:0.7rem">${getTraitLoc(tr).name}</span>
                <span class="trait-pill" style="color:#a89f91;font-size:0.7rem">${t('hiddenTrait')}</span>
              </div>
              <div style="font-size:0.77rem">
                STR ${p.g.attrs.str} · AGI ${p.g.attrs.agi} · END ${p.g.attrs.end} · DEF ${p.g.attrs.def} · DIS ${p.g.attrs.dis}
              </div>
            </div>
            <button class="btn btn-sm btn-gold hire-btn" data-idx="${idx}" ${full || state.resources.gold < p.cost ? 'disabled' : ''}>
              ${t('recruitBtn', { cost: p.cost })}
            </button>
          </div>
        `;
        }).join('')}
      </div>

      ${full ? `
        <h4>${t('releaseTitle')}</h4>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          ${state.gladiators.map((g) => `<button class="btn btn-sm dismiss-btn" data-gid="${g.id}">${t('releaseBtn', { name: g.name })}</button>`).join('')}
        </div>
      ` : ''}
    </div>
  `;

  root.querySelectorAll('.hire-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      const p = node._prospects[idx];
      if (!p || state.gladiators.length >= 5 || state.resources.gold < p.cost) return;
      audio.playClick();
      state.resources.gold -= p.cost;
      state.gladiators.push(p.g);
      initRelationships(state.gladiators);
      node._prospects.splice(idx, 1);
      actions.toast(t('recruitedToast', { name: p.g.name, trait: getTraitLoc(TRAITS[p.g.traits[1]]).name }));
      actions.saveAndRefresh();
      renderRecruit(root, state, node, actions);
    });
  });

  root.querySelectorAll('.dismiss-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.gladiators.length <= 1) return actions.toast(t('cannotDismissLast'));
      const g = state.gladiators.find((x) => x.id === btn.dataset.gid);
      if (!g) return;
      audio.playClick();
      state.armory.push(g.weapon, g.armor);
      state.gladiators = state.gladiators.filter((x) => x.id !== g.id);
      actions.toast(t('releasedToast', { name: g.name }));
      actions.saveAndRefresh();
      renderRecruit(root, state, node, actions);
    });
  });

  root.querySelector('#btn-leave-node')?.addEventListener('click', () => {
    audio.playClick();
    node.cleared = true;
    actions.goTo('ludus');
  });
}

function renderCampus(root, state, node, actions) {
  destroyNodeView();
  const alive = state.gladiators.filter((g) => g.alive);
  let busy = false;

  root.innerHTML = `
    <div class="panel panel-bronze node-panel encounter-shell">
      <div>
        <h2>${t('campusTitle')}</h2>
        <p class="muted" style="font-size:0.86rem">${t('campusDesc')}</p>
      </div>

      <div class="scene-stage-wrap">
        <canvas id="campus-canvas" class="scene-canvas" width="900" height="320"></canvas>
      </div>

      <div id="campus-status" class="hidden panel" style="padding:10px 12px;font-size:0.88rem"></div>

      <div class="shop-grid" id="campus-btns">
        <button class="btn" id="camp-str">${t('campStrBtn')}</button>
        <button class="btn" id="camp-agi">${t('campAgiBtn')}</button>
        <button class="btn" id="camp-dis">${t('campDisBtn')}</button>
      </div>

      <div id="campus-done-wrap" class="hidden">
        <button class="btn btn-primary" id="btn-campus-done">${t('campusLeaveBtn')}</button>
      </div>
    </div>
  `;

  const canvas = root.querySelector('#campus-canvas');
  const statusEl = root.querySelector('#campus-status');
  const btnsWrap = root.querySelector('#campus-btns');
  const doneWrap = root.querySelector('#campus-done-wrap');
  activeSceneCtrl = createCampusScene(canvas, alive);

  const runDrill = (kind, fn, msg) => {
    if (busy) return;
    busy = true;
    audio.playClick();
    root.querySelectorAll('#campus-btns button').forEach((b) => { b.disabled = true; });
    statusEl.classList.remove('hidden');
    statusEl.innerHTML = `<span class="gold-text">${t('campusDrilling')}</span>`;

    activeSceneCtrl?.triggerDrill(kind, () => {
      state.gladiators.forEach((g) => {
        if (g.alive) fn(g);
      });
      node.cleared = true;
      actions.toast(msg);
      actions.saveAndRefresh();
      statusEl.innerHTML = `<span class="green-text">${msg}</span>`;
      btnsWrap?.classList.add('hidden');
      doneWrap?.classList.remove('hidden');
      busy = false;
    });
  };

  root.querySelector('#camp-str')?.addEventListener('click', () => runDrill('str', (g) => {
    g.attrs.str += 2;
    g.attrs.def += 1;
    addFatigue(g, 18);
    addChronicle(g, 'Campus Martius');
  }, t('campStrToast')));

  root.querySelector('#camp-agi')?.addEventListener('click', () => runDrill('agi', (g) => {
    g.attrs.agi += 2;
    g.attrs.exp += 2;
    addFatigue(g, 16);
    addChronicle(g, 'Campus Martius');
  }, t('campAgiToast')));

  root.querySelector('#camp-dis')?.addEventListener('click', () => runDrill('dis', (g) => {
    g.attrs.dis += 2;
    g.loyalty = Math.min(100, g.loyalty + 10);
    addFatigue(g, 10);
    addChronicle(g, 'Campus Martius');
  }, t('campDisToast')));

  root.querySelector('#btn-campus-done')?.addEventListener('click', () => {
    audio.playClick();
    destroyNodeView();
    actions.goTo('ludus');
  });
}

function renderGambling(root, state, node, actions) {
  destroyNodeView();
  node._dicePlays = node._dicePlays || 0;
  node._pitPlays = node._pitPlays || 0;

  const alive = state.gladiators.filter((g) => g.alive);
  const getDicePct = () => Math.max(15, 48 - node._dicePlays * 7);
  const calcPitOdds = (g) => Math.max(15, Math.min(84, Math.round(42 + (g.attrs.str + g.attrs.agi - 16) * 3)) - node._pitPlays * 9);
  const bestChamp = [...alive].sort((a, b) => (b.attrs.str + b.attrs.agi) - (a.attrs.str + a.attrs.agi))[0] || alive[0];
  let selectedChampId = bestChamp?.id || null;
  let mode = 'dice';
  let busy = false;

  const getChamp = () => alive.find((g) => g.id === selectedChampId) || alive[0] || null;
  const hasDecay = () => node._dicePlays > 0 || node._pitPlays > 0;

  root.innerHTML = `
    <div class="panel panel-bronze node-panel encounter-shell">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
        <div>
          <h2>${t('gambleTitle')}</h2>
          <p class="muted" style="font-size:0.84rem">${t('gambleDesc')}</p>
        </div>
        <button class="btn btn-gold" id="btn-leave-node">${t('walkAway')}</button>
      </div>

      <div class="tab-bar">
        <button class="tab-btn active" id="tab-gamble-dice">${t('gambleTabDice')}</button>
        <button class="tab-btn" id="tab-gamble-pit">${t('gambleTabPit')}</button>
      </div>

      <div class="scene-stage-wrap">
        <canvas id="gamble-canvas" class="scene-canvas" width="900" height="320"></canvas>
      </div>

      <div id="gamble-odds-note" class="log-entry crowd ${hasDecay() ? '' : 'hidden'}" style="font-size:0.8rem">
        ${t('gambleOddsDecay', { dicePct: getDicePct(), pitDrop: node._pitPlays * 9 })}
      </div>

      <div id="gamble-result" class="panel" style="padding:10px 12px;min-height:42px;font-size:0.88rem">${t('placeWager')}</div>

      <div class="gamble-controls">
        <div class="panel gamble-box">
          <button class="btn btn-gold" id="btn-dice" ${state.resources.gold < 35 ? 'disabled' : ''}>
            ${t('diceBtn', { pct: getDicePct() })}
          </button>
        </div>

        <div class="panel gamble-box">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <span class="muted" style="font-size:0.78rem">${t('pitChampSelect')}</span>
            <select id="pit-champ-sel" style="flex:1;min-width:160px;background:#140e0c;color:#ede3cf;border:1px solid #4a3727;padding:5px 6px;font-size:0.78rem;border-radius:3px">
              ${alive.map((g) => `<option value="${g.id}" ${g.id === selectedChampId ? 'selected' : ''}>${g.name} (HP ${Math.round(g.hp)}/${g.maxHp} · ${t('pitWinOdds', { pct: calcPitOdds(g) })})</option>`).join('')}
            </select>
          </div>
          <button class="btn btn-primary" id="btn-pit" ${state.resources.gold < 45 || !getChamp() ? 'disabled' : ''}>
            ${t('pitBtn', { name: getChamp()?.name || 'Fighter' })}
          </button>
        </div>
      </div>
    </div>
  `;

  const canvas = root.querySelector('#gamble-canvas');
  const resEl = root.querySelector('#gamble-result');
  const oddsNoteEl = root.querySelector('#gamble-odds-note');
  const diceTabBtn = root.querySelector('#tab-gamble-dice');
  const pitTabBtn = root.querySelector('#tab-gamble-pit');
  const diceBtn = root.querySelector('#btn-dice');
  const pitBtn = root.querySelector('#btn-pit');
  const leaveBtn = root.querySelector('#btn-leave-node');
  const champSel = root.querySelector('#pit-champ-sel');

  const mountScene = (nextMode) => {
    destroyNodeView();
    mode = nextMode;
    diceTabBtn?.classList.toggle('active', mode === 'dice');
    pitTabBtn?.classList.toggle('active', mode === 'pit');
    activeSceneCtrl = mode === 'dice'
      ? createTaliTableScene(canvas)
      : createPitBrawlScene(canvas, getChamp());
  };

  const syncButtons = () => {
    const ch = getChamp();
    if (diceBtn) {
      diceBtn.disabled = busy || state.resources.gold < 35;
      diceBtn.textContent = t('diceBtn', { pct: getDicePct() });
    }
    if (pitBtn) {
      pitBtn.disabled = busy || state.resources.gold < 45 || !ch;
      pitBtn.textContent = t('pitBtn', { name: ch?.name || 'Fighter' });
    }
    if (leaveBtn) leaveBtn.disabled = busy;
    if (diceTabBtn) diceTabBtn.disabled = busy;
    if (pitTabBtn) pitTabBtn.disabled = busy;
    if (oddsNoteEl) {
      oddsNoteEl.classList.toggle('hidden', !hasDecay());
      oddsNoteEl.textContent = t('gambleOddsDecay', { dicePct: getDicePct(), pitDrop: node._pitPlays * 9 });
    }
    if (champSel) {
      champSel.disabled = busy;
      Array.from(champSel.options).forEach((opt) => {
        const g = alive.find((x) => x.id === opt.value);
        if (g) opt.textContent = `${g.name} (HP ${Math.round(g.hp)}/${g.maxHp} · ${t('pitWinOdds', { pct: calcPitOdds(g) })})`;
      });
    }
  };

  mountScene('dice');

  diceTabBtn?.addEventListener('click', () => {
    if (busy || mode === 'dice') return;
    audio.playClick();
    mountScene('dice');
  });

  pitTabBtn?.addEventListener('click', () => {
    if (busy || mode === 'pit') return;
    audio.playClick();
    mountScene('pit');
  });

  champSel?.addEventListener('change', () => {
    if (busy) return;
    selectedChampId = champSel.value;
    audio.playClick();
    if (mode === 'pit' && activeSceneCtrl?.setChampion) {
      activeSceneCtrl.setChampion(getChamp());
    }
    syncButtons();
  });

  diceBtn?.addEventListener('click', () => {
    if (busy || state.resources.gold < 35) return;
    if (mode !== 'dice') mountScene('dice');
    audio.playClick();
    busy = true;
    const chance = getDicePct() / 100;
    node._dicePlays += 1;
    state.resources.gold -= 35;
    resEl.innerHTML = `<span class="gold-text">${t('gambleRolling')}</span>`;
    actions.saveAndRefresh();
    syncButtons();

    const won = Math.random() < chance;
    activeSceneCtrl?.triggerRoll(won, () => {
      if (won) {
        state.resources.gold += 85;
        resEl.innerHTML = `<span class="green-text">${t('diceWin')}</span>`;
      } else {
        resEl.innerHTML = `<span class="crimson-text">${t('diceLose')}</span>`;
      }
      busy = false;
      actions.saveAndRefresh();
      syncButtons();
    });
  });

  pitBtn?.addEventListener('click', () => {
    const ch = getChamp();
    if (busy || !ch || state.resources.gold < 45) return;
    if (mode !== 'pit') mountScene('pit');
    audio.playClick();
    busy = true;
    const chance = calcPitOdds(ch) / 100;
    node._pitPlays += 1;
    state.resources.gold -= 45;
    resEl.innerHTML = `<span class="gold-text">${t('gambleFighting', { name: ch.name })}</span>`;
    actions.saveAndRefresh();
    syncButtons();

    const won = Math.random() < chance;
    activeSceneCtrl?.triggerBrawl(won, () => {
      if (won) {
        state.resources.gold += 115;
        ch.attrs.exp += 1;
        resEl.innerHTML = `<span class="green-text">${t('pitWin', { name: ch.name })}</span>`;
      } else {
        ch.hp = Math.max(10, ch.hp - 16);
        resEl.innerHTML = `<span class="crimson-text">${t('pitLose', { name: ch.name })}</span>`;
      }
      busy = false;
      actions.saveAndRefresh();
      syncButtons();
    });
  });

  leaveBtn?.addEventListener('click', () => {
    if (busy) return;
    audio.playClick();
    destroyNodeView();
    node.cleared = true;
    actions.goTo('ludus');
  });
}

function renderAnimatedEncounterShell(root, state, { ev, tagText, continueLabel, onComplete }, actions) {
  destroyNodeView();
  const alive = state.gladiators.filter((g) => g.alive);

  root.innerHTML = `
    <div class="panel panel-bronze node-panel encounter-shell">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap">
        <div>
          <span class="badge badge-warn" style="margin-bottom:6px">${tagText}</span>
          <h2>📜 ${ev.title}</h2>
        </div>
      </div>

      <div class="scene-stage-wrap">
        <canvas id="encounter-canvas" class="scene-canvas" width="900" height="320"></canvas>
      </div>

      <p style="font-size:0.95rem;line-height:1.58;color:var(--parchment)">${ev.text}</p>

      <div id="event-choices" style="display:flex;flex-direction:column;gap:8px">
        ${ev.choices.map((c, idx) => `
          <button class="btn ev-choice-btn encounter-choice-btn" data-idx="${idx}" ${c.disabled ? 'disabled' : ''}>${c.label}</button>
        `).join('')}
      </div>
      <div id="event-outcome" class="hidden panel" style="padding:14px"></div>
    </div>
  `;

  const canvas = root.querySelector('#encounter-canvas');
  activeSceneCtrl = createEncounterScene(canvas, ev.id, alive);

  root.querySelectorAll('.ev-choice-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const ch = ev.choices[Number(btn.dataset.idx)];
      if (!ch) return;
      audio.playClick();

      const beforeGold = state.resources.gold;
      const beforeFame = state.resources.fame;
      const beforeAlive = state.gladiators.filter((g) => g.alive).length;
      const beforeHpSum = state.gladiators.reduce((s, g) => s + (g.alive ? g.hp : 0), 0);

      const outcomeText = ch.apply(state);
      actions.saveAndRefresh();

      const afterAlive = state.gladiators.filter((g) => g.alive).length;
      const afterHpSum = state.gladiators.reduce((s, g) => s + (g.alive ? g.hp : 0), 0);
      const hpDelta = afterHpSum - beforeHpSum;
      const goldDelta = state.resources.gold - beforeGold;
      const fameDelta = state.resources.fame - beforeFame;

      let reaction = 'spark';
      if (hpDelta < -2 || afterAlive < beforeAlive) {
        reaction = 'blood';
        audio.playSwordHit(false);
      } else if (goldDelta > 0) {
        reaction = 'gold';
        audio.playCrowdReaction(0.55);
      } else if (hpDelta > 2 || fameDelta > 0 || afterAlive > beforeAlive) {
        reaction = 'blessing';
      }
      activeSceneCtrl?.triggerReaction(reaction);

      root.querySelector('#event-choices')?.classList.add('hidden');
      const outEl = root.querySelector('#event-outcome');
      outEl.classList.remove('hidden');
      outEl.innerHTML = `
        <p style="font-size:0.94rem;line-height:1.52;margin-bottom:12px;color:var(--parchment)">${outcomeText}</p>
        <button class="btn btn-primary" id="btn-ev-done">${continueLabel}</button>
      `;
      outEl.querySelector('#btn-ev-done')?.addEventListener('click', () => {
        audio.playClick();
        destroyNodeView();
        onComplete();
      });
    });
  });
}

export function renderEncounterPage(root, state, encounterCtx, actions) {
  const { event, targetNode, proceed } = encounterCtx;
  renderAnimatedEncounterShell(root, state, {
    ev: event,
    tagText: t('roadEncounterTag', { title: targetNode?.title || '' }),
    continueLabel: t('continueMarch'),
    onComplete: proceed,
  }, actions);
}

export function renderRandomEventNode(root, state, node, actions, forcedEvent = null) {
  const ev = forcedEvent || node._event || pickRandomEvent(state);
  if (!ev) {
    node.cleared = true;
    actions.goTo('ludus');
    return;
  }
  node._event = ev;

  renderAnimatedEncounterShell(root, state, {
    ev,
    tagText: t('encounterMapTag'),
    continueLabel: t('continueBtn'),
    onComplete: () => {
      node.cleared = true;
      actions.save();
      actions.goTo('ludus');
    },
  }, actions);
}
