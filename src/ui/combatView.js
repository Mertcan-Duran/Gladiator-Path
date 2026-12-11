/**
 * Pre-Battle Briefing, Real-Time 2.5D Arena Tactical HUD, Pollice Verso, and Post-Battle Summary (EN/TR).
 */
import { ENEMY_SCHOOLS, BOSS_ENCOUNTERS } from '../data/names.js';
import { TRAITS } from '../data/traits.js';
import { createWeapon, createArmor, RARITIES } from '../data/equipment.js';
import { createGladiator, createBeast } from '../engine/gladiator.js';
import { CombatSimulation, ARENA_W, ARENA_H } from '../engine/combatSim.js';
import { renderArena } from '../engine/arenaRenderer.js';
import { getGladiatorSpriteUrl } from '../engine/assets.js';
import { COMMANDS, getCommandLabel } from '../engine/obedience.js';
import { audio } from '../engine/audio.js';
import { t, getLang, getTraitLoc, getSchoolLoc, getItemName } from '../data/i18n.js';
import { pickRandomRule, getRuleLoc } from '../data/rules.js';
import { pickMatchContracts, getContractLoc, getContractLiveStatus, evaluateContract } from '../data/contracts.js';

let rafId = null;
let keyHandler = null;
let activeSim = null;

export function destroyCombatView() {
  audio.stopCombatAmbience();
  if (rafId) {
    cancelAnimationFrame(rafId);
    rafId = null;
  }
  if (keyHandler) {
    window.removeEventListener('keydown', keyHandler);
    keyHandler = null;
  }
  activeSim = null;
}

function buildEnemyTeam(node) {
  const tier = Math.max(1, node.tier || 1);
  if (node.type === 'boss') {
    const cfg = BOSS_ENCOUNTERS.finalBoss;
    const boss = createGladiator({ ...cfg.boss, tier: 8, tunicColor: '#a67b2e' });
    const escorts = cfg.escorts.map((e, i) => createGladiator({ ...e, tier: 7, name: ['Valerius', 'Nicanor'][i] || 'Warden', tunicColor: '#5c2152' }));
    return { school: { name: cfg.schoolName, subtitle: cfg.subtitle, doctrine: cfg.doctrine, bannerColor: cfg.bannerColor }, team: [boss, ...escorts], isBoss: true, isFinalBoss: true };
  }
  if (node.isMidBoss) {
    const cfg = BOSS_ENCOUNTERS.midBoss;
    const boss = createGladiator({ ...cfg.boss, tier: 3, tunicColor: '#8c1b1b' });
    const escorts = cfg.escorts.map((e) => createGladiator({ ...e, tier: 3, tunicColor: '#591a1a' }));
    return { school: { name: cfg.schoolName, subtitle: cfg.subtitle, doctrine: cfg.doctrine, bannerColor: cfg.bannerColor }, team: [boss, ...escorts], isBoss: true, isFinalBoss: false };
  }

  const baseSchool = ENEMY_SCHOOLS.find((s) => s.id === node.schoolId) || ENEMY_SCHOOLS[0];
  const school = getSchoolLoc(baseSchool);
  const isElite = node.type === 'elite';

  // Asymmetric match rules with balanced enemy rosters
  if (node.ruleId === 'solo_handicap') {
    const weakTier = Math.max(1, Math.round(tier * 0.55));
    const rarity = tier >= 8 ? 'tempered' : 'common';
    const team = [0, 1].map((i) => createGladiator({
      tier: weakTier,
      traitBias: baseSchool.traitBias,
      weapon: baseSchool.weapons[i % baseSchool.weapons.length],
      armor: i % 2 === 0 ? 'light' : 'medium',
      rarity,
      statBoost: -2,
      hpMult: 0.64,
      tunicColor: baseSchool.bannerColor,
    }));
    return { school, team, isBoss: false, isFinalBoss: false };
  }

  if (node.ruleId === 'outnumbered_duel') {
    const lightTier = Math.max(1, Math.round(tier * 0.6));
    const rarity = tier >= 7 ? 'tempered' : 'common';
    const team = [0, 1, 2].map((i) => createGladiator({
      tier: lightTier,
      traitBias: baseSchool.traitBias,
      weapon: baseSchool.weapons[i % baseSchool.weapons.length],
      armor: i === 0 ? (baseSchool.armors[0] || 'medium') : 'light',
      rarity,
      statBoost: isElite ? 0 : -1,
      hpMult: isElite ? 0.78 : 0.72,
      tunicColor: baseSchool.bannerColor,
    }));
    return { school, team, isBoss: false, isFinalBoss: false };
  }

  if (node.ruleId === 'titan_hunt') {
    const titanTier = Math.max(1, Math.round(tier * 0.78));
    const rarity = tier >= 6 ? 'masterwork' : tier >= 3 ? 'tempered' : 'common';
    const titanWeapons = ['heavy_axe', 'gladius', 'spear'];
    const titan = createGladiator({
      tier: titanTier,
      traitBias: ['brave', 'bloodthirsty', 'aggressive'],
      weapon: titanWeapons[Math.floor(Math.random() * titanWeapons.length)],
      armor: 'heavy',
      rarity,
      statBoost: Math.min(3, Math.floor(tier / 3) + 1),
      hpMult: Number((1.75 + Math.min(0.4, tier * 0.035)).toFixed(2)),
      tunicColor: baseSchool.bannerColor,
      isBoss: true,
    });
    return { school, team: [titan], isBoss: false, isFinalBoss: false };
  }

  // Stage-proportional scaling for Elites and standard Arenas
  const scaledTier = isElite
    ? Math.max(1, Math.round(tier * 0.62) + (tier >= 8 ? 1 : 0))
    : Math.max(1, Math.round(tier * 0.65));
  const statBoost = isElite ? (tier <= 3 ? 0 : tier <= 6 ? 1 : 2) : 0;
  const hpMult = isElite
    ? Number((0.98 + Math.min(0.22, tier * 0.018)).toFixed(2))
    : (tier <= 2 ? 0.88 : tier <= 5 ? 0.94 : 0.98);
  const rarity = isElite
    ? (tier >= 8 ? 'masterwork' : tier >= 5 ? 'tempered' : 'common')
    : (tier >= 9 ? 'masterwork' : tier >= 5 ? 'tempered' : 'common');

  if (node.ruleId === 'bestiarii') {
    const team = [
      createGladiator({
        tier: scaledTier,
        traitBias: baseSchool.traitBias,
        weapon: baseSchool.weapons[0] === 'spear' ? 'spear' : 'trident_net',
        armor: baseSchool.armors[0] || 'medium',
        rarity,
        statBoost,
        hpMult: Math.min(1.04, hpMult),
        tunicColor: baseSchool.bannerColor,
      }),
      createBeast('arena_lion', scaledTier),
      createBeast('war_hound', scaledTier),
    ];
    if ((isElite && tier >= 6) || tier >= 8) {
      team.push(createGladiator({
        tier: scaledTier,
        traitBias: baseSchool.traitBias,
        weapon: baseSchool.weapons[1 % baseSchool.weapons.length] || 'gladius',
        armor: baseSchool.armors[1 % baseSchool.armors.length] || 'medium',
        rarity,
        statBoost,
        hpMult: Math.min(1.02, hpMult),
        tunicColor: baseSchool.bannerColor,
      }));
    }
    return { school, team, isBoss: false, isFinalBoss: false };
  }

  const count = isElite
    ? (tier <= 4 ? 2 : tier <= 8 ? 3 : 4)
    : (tier <= 2 ? 2 : tier <= 7 ? 3 : 4);
  const team = [];
  for (let i = 0; i < count; i++) {
    team.push(createGladiator({
      tier: scaledTier,
      traitBias: baseSchool.traitBias,
      weapon: baseSchool.weapons[i % baseSchool.weapons.length],
      armor: baseSchool.armors[i % baseSchool.armors.length],
      rarity,
      statBoost,
      hpMult,
      tunicColor: baseSchool.bannerColor,
    }));
  }
  return { school, team, isBoss: false, isFinalBoss: false };
}

export function renderCombatView(root, state, node, actions) {
  destroyCombatView();
  if (!node.ruleId) node.ruleId = pickRandomRule(node.type, node.tier);
  const ruleLoc = getRuleLoc(node.ruleId, getLang());
  const encounter = buildEnemyTeam(node);
  const aliveRoster = state.gladiators.filter((g) => g.alive);
  if (!aliveRoster.length) {
    actions.triggerGameOver(t('allDied'));
    return;
  }

  const maxDeploy = ruleLoc.maxDeploy || null;
  let deployedIds = maxDeploy
    ? [...aliveRoster]
      .sort((a, b) => (b.hp / b.maxHp) - (a.hp / a.maxHp) || b.maxHp - a.maxHp)
      .slice(0, maxDeploy)
      .map((g) => g.id)
    : aliveRoster.map((g) => g.id);
  const matchContracts = pickMatchContracts(node);
  let selectedContractId = matchContracts[0]?.id || null;

  const renderBriefing = () => {
    const lang = getLang();
    root.innerHTML = `
      <div class="panel panel-bronze node-panel">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
          <div>
            <h2>${node.type === 'boss' ? t('colosseumTitle') : node.type === 'elite' ? t('eliteTitle') : t('arenaTitle')}</h2>
            <div class="gold-text" style="font-size:1rem;font-family:var(--font-serif)">${encounter.school.name} — ${encounter.school.subtitle}</div>
          </div>
          <span class="badge badge-danger">${t('stageLabel', { tier: node.tier })}/${state.map?.tiers?.length ? state.map.tiers.length - 1 : 12}</span>
        </div>

        <p style="font-size:0.88rem;color:var(--parchment)">${encounter.school.doctrine}</p>

        <div class="panel" data-tip="rule_${ruleLoc.id}" style="padding:10px 12px;border-left:4px solid var(--gold);background:rgba(130, 88, 22, 0.18)">
          <div style="display:flex;align-items:center;gap:8px">
            <span style="font-size:1.25rem">${ruleLoc.icon}</span>
            <div>
              <div class="muted" style="font-size:0.7rem;text-transform:uppercase;letter-spacing:0.06em">${t('ruleBannerTitle')}</div>
              <strong class="gold-text">${ruleLoc.name}</strong> — <span style="font-size:0.84rem">${ruleLoc.detail}</span>
            </div>
          </div>
        </div>

        <div>
          <div class="muted" style="font-size:0.74rem;text-transform:uppercase;letter-spacing:0.05em;margin-bottom:6px">${t('patronContractsTitle')}</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
            ${matchContracts.map((c) => {
              const loc = getContractLoc(c, lang);
              const isSel = c.id === selectedContractId;
              return `
                <div class="panel contract-card" data-cid="${c.id}" style="padding:9px 11px;cursor:pointer;border:1px solid ${isSel ? 'var(--gold)' : 'var(--border-dim)'};background:${isSel ? 'rgba(216,167,74,0.12)' : 'rgba(18,13,10,0.65)'}">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                    <strong class="gold-text" style="font-size:0.84rem">${loc.icon} ${loc.title}</strong>
                    ${isSel ? `<span class="badge badge-gold" style="font-size:0.65rem">${t('patronContractSelected')}</span>` : `<span class="muted" style="font-size:0.68rem">${loc.patron}</span>`}
                  </div>
                  <div style="font-size:0.77rem;color:var(--parchment);margin:4px 0">${loc.desc}</div>
                  <div class="green-text" style="font-size:0.74rem;font-weight:600">${t('contractRewardLine', { gold: c.gold, fame: c.fame })}</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>

        <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px">
          <div class="panel" style="padding:12px">
            <h4 style="margin-bottom:6px">${maxDeploy ? t('selectSquadCap', { count: deployedIds.length, max: maxDeploy }) : t('selectSquad', { count: deployedIds.length })}</h4>
            ${maxDeploy ? `<div class="badge badge-warn" style="margin-bottom:8px;display:inline-block;font-size:0.72rem">${t('deployCapNotice', { max: maxDeploy })}</div>` : ''}
            <div style="display:flex;flex-direction:column;gap:6px">
              ${aliveRoster.map((g) => {
                const checked = deployedIds.includes(g.id);
                const disabledByCap = Boolean(maxDeploy && !checked && deployedIds.length >= maxDeploy);
                return `
                  <label class="panel" style="padding:8px;display:flex;justify-content:space-between;align-items:center;cursor:${disabledByCap ? 'not-allowed' : 'pointer'};opacity:${disabledByCap ? '0.52' : '1'};border-color:${checked ? 'var(--gold)' : 'var(--border-dim)'}">
                    <span style="display:flex;align-items:center;gap:8px">
                      <input type="checkbox" class="deploy-chk" value="${g.id}" ${checked ? 'checked' : ''} ${disabledByCap ? 'disabled' : ''} />
                      <img class="pixel-portrait" src="${getGladiatorSpriteUrl(g.weapon.archetype, g.isBoss)}" width="34" height="34" alt="" />
                      <span>
                        <strong>${g.name}</strong> <span class="muted" data-tip="class_${g.weapon.archetype}" style="font-size:0.75rem">(${g.weapon.classLabel})</span>
                        <div class="muted" style="font-size:0.72rem">${g.traits.map((tid) => `<span data-tip="trait_${tid}">${getTraitLoc(TRAITS[tid]).name}</span>`).join(' / ')}</div>
                      </span>
                    </span>
                    <span style="text-align:right;font-size:0.76rem">
                      <span class="${g.hp < g.maxHp * 0.45 ? 'crimson-text' : 'green-text'}">${Math.round(g.hp)}/${g.maxHp} HP</span>
                      ${g.injuries.length ? `<div class="crimson-text">${t('injured')}</div>` : ''}
                    </span>
                  </label>
                `;
              }).join('')}
            </div>
          </div>

          <div class="panel" style="padding:12px">
            <h4 style="margin-bottom:8px">${t('scoutedEnemies', { count: encounter.team.length })}</h4>
            <div style="display:flex;flex-direction:column;gap:6px">
              ${encounter.team.map((e) => `
                <div class="panel" style="padding:8px;display:flex;justify-content:space-between;align-items:center">
                  <div style="display:flex;align-items:center;gap:8px">
                    <img class="pixel-portrait" src="${getGladiatorSpriteUrl(e.weapon.archetype, e.isBoss)}" width="34" height="34" alt="" />
                    <div>
                      <strong class="${e.isBoss ? 'gold-text' : 'crimson-text'}">${e.isBoss ? '👑 ' : ''}${e.name}</strong>
                      <span class="muted" data-tip="class_${e.weapon.archetype}" style="font-size:0.74rem">(${e.weapon.classLabel})</span>
                      <div class="muted" style="font-size:0.72rem">${e.traits.map((tid) => `<span data-tip="trait_${tid}">${getTraitLoc(TRAITS[tid]).name}</span>`).join(' / ')} · <span data-tip="armor_${e.armor.armorClass}">${e.armor.armorClass.toUpperCase()}</span></div>
                    </div>
                  </div>
                  <span style="font-size:0.76rem">${e.maxHp} HP</span>
                </div>
              `).join('')}
            </div>
          </div>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
          <div class="muted" style="font-size:0.8rem">${t('briefingTip')}</div>
          <button class="btn btn-primary" id="btn-enter-sand" ${deployedIds.length === 0 ? 'disabled' : ''}>${t('raiseGates')}</button>
        </div>
      </div>
    `;

    root.querySelectorAll('.contract-card').forEach((card) => {
      card.addEventListener('click', () => {
        audio.playClick();
        selectedContractId = card.dataset.cid;
        renderBriefing();
      });
    });

    root.querySelectorAll('.deploy-chk').forEach((chk) => {
      chk.addEventListener('change', () => {
        const checkedNow = [...root.querySelectorAll('.deploy-chk:checked')].map((el) => el.value);
        deployedIds = maxDeploy ? checkedNow.slice(0, maxDeploy) : checkedNow;
        renderBriefing();
      });
    });

    root.querySelector('#btn-enter-sand')?.addEventListener('click', () => {
      const selectedTeam = aliveRoster
        .filter((g) => deployedIds.includes(g.id))
        .slice(0, maxDeploy || aliveRoster.length);
      if (!selectedTeam.length) return;
      const chosenContract = matchContracts.find((c) => c.id === selectedContractId) || null;
      startLiveBattle(root, state, node, selectedTeam, encounter, actions, chosenContract);
    });
  };

  renderBriefing();
}

function startLiveBattle(root, state, node, playerTeam, encounter, actions, contract = null) {
  const sim = new CombatSimulation({
    playerTeam,
    enemyTeam: encounter.team,
    school: encounter.school,
    ruleId: node.ruleId,
    isBoss: encounter.isBoss,
    isFinalBoss: encounter.isFinalBoss,
    contract,
  });
  activeSim = sim;
  audio.startCombatAmbience(encounter.isBoss);
  const ruleLoc = getRuleLoc(sim.ruleId, getLang());

  let selectedIds = [playerTeam[0].id];
  let allSelected = false;
  let targetEnemyId = encounter.team[0]?.id || null;
  let targetAllyId = playerTeam[0]?.id || null;
  let pendingTargetCommand = null;
  let hoverUnitId = null;
  let hoverChainId = null;
  let aftermathShown = false;

  root.innerHTML = `
    <div class="combat-shell">
      <div class="panel panel-bronze combat-topbar">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <strong class="roman-title" style="font-size:0.95rem">${encounter.school.name}</strong>
          <span class="badge" id="combat-alive-badge">${playerTeam.length} vs ${encounter.team.length}</span>
          <span class="badge badge-gold" data-tip="rule_${ruleLoc.id}">${ruleLoc.icon} ${ruleLoc.name}</span>
          <span class="badge" id="combat-contract-badge" style="${contract ? '' : 'display:none'}"></span>
        </div>

        <div class="favor-meter" data-tip="tip_favor">
          <span style="font-size:0.78rem;color:var(--parchment)">${t('favorPopuli')}</span>
          <div class="favor-track"><div class="favor-fill" id="favor-fill" style="width:50%"></div></div>
          <strong id="favor-val" style="font-size:0.78rem;color:var(--gold-bright)">50</strong>
        </div>

        <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
          <span class="muted" style="font-size:0.76rem" id="shout-cd-label">${t('voiceReady')}</span>
          <button class="btn btn-sm spd-btn" data-spd="0">${t('pauseBtn')}</button>
          <button class="btn btn-sm spd-btn" data-spd="0.35">0.35×</button>
          <button class="btn btn-sm spd-btn btn-gold" data-spd="1">1×</button>
          <button class="btn btn-sm spd-btn" data-spd="1.75">1.75×</button>
        </div>
      </div>

      <div class="arena-stage">
        <canvas id="arena-canvas" class="arena-canvas" width="${ARENA_W}" height="${ARENA_H}"></canvas>
      </div>

      <div class="combat-bottom">
        <div class="panel" style="padding:10px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
            <h4 style="font-size:0.84rem">${t('yourGladiators')}</h4>
            <button class="btn btn-sm ${allSelected ? 'btn-gold' : ''}" id="btn-select-all">${t('selectAll')}</button>
          </div>
          <div class="combat-squad-list" id="combat-squad-list"></div>
        </div>

        <div class="panel cmd-panel">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <h4 style="font-size:0.84rem" id="cmd-header">${t('tacticalOrders')}</h4>
            <span class="muted" style="font-size:0.74rem" id="target-mode-hint"></span>
          </div>
          <div class="cmd-grid" id="cmd-grid"></div>
        </div>

        <div class="panel combat-log" id="combat-log"></div>
      </div>
    </div>
  `;

  const canvas = root.querySelector('#arena-canvas');
  const squadListEl = root.querySelector('#combat-squad-list');
  const cmdGridEl = root.querySelector('#cmd-grid');
  const logEl = root.querySelector('#combat-log');
  const favorFillEl = root.querySelector('#favor-fill');
  const favorValEl = root.querySelector('#favor-val');
  const aliveBadgeEl = root.querySelector('#combat-alive-badge');
  const contractBadgeEl = root.querySelector('#combat-contract-badge');
  const shoutCdEl = root.querySelector('#shout-cd-label');
  const targetHintEl = root.querySelector('#target-mode-hint');

  const getActiveSelection = () => {
    const livingPlayers = sim.getLiving('player');
    if (allSelected) return livingPlayers.map((u) => u.id);
    const valid = selectedIds.filter((id) => livingPlayers.some((u) => u.id === id));
    if (!valid.length && livingPlayers.length) {
      selectedIds = [livingPlayers[0].id];
      return selectedIds;
    }
    return valid;
  };

  const executeOrder = (cmdId) => {
    const sel = getActiveSelection();
    if (!sel.length) return;
    if (cmdId === 'focus' && !targetEnemyId) {
      const firstFoe = sim.getLiving('enemy')[0];
      if (firstFoe) targetEnemyId = firstFoe.id;
    }
    const targetId = cmdId === 'protect' ? targetAllyId : (cmdId === 'focus' || cmdId === 'finish') ? targetEnemyId : null;
    const res = sim.issueCommand(sel, cmdId, targetId);
    if (!res.ok) {
      actions.toast(res.reason);
    } else {
      state.stats.ordersGiven += res.results.length;
      res.results.forEach((r) => {
        if (r.obeyed) state.stats.ordersObeyed += 1;
        else state.stats.ordersDefied += 1;
      });
    }
    pendingTargetCommand = null;
    updateHudDom();
  };

  const updateHudDom = () => {
    const livingP = sim.getLiving('player');
    const livingE = sim.getLiving('enemy');
    const activeSel = getActiveSelection();
    const primaryUnit = livingP.find((u) => u.id === activeSel[0]) || livingP[0] || null;

    const activePCount = sim.units.filter((u) => u.team === 'player' && (u.state === 'alive' || u.state === 'waiting')).length;
    const activeECount = sim.units.filter((u) => u.team === 'enemy' && (u.state === 'alive' || u.state === 'waiting')).length;
    aliveBadgeEl.textContent = sim.ruleId === 'duel_gauntlet'
      ? `${livingP.length}(+${activePCount - livingP.length}) vs ${livingE.length}(+${activeECount - livingE.length})`
      : `${livingP.length} vs ${livingE.length}`;
    favorFillEl.style.width = `${Math.round(sim.crowdFavor)}%`;
    favorValEl.textContent = `${Math.round(sim.crowdFavor)}`;
    shoutCdEl.textContent = sim.shoutCooldown > 0
      ? t('voiceCd', { sec: sim.shoutCooldown.toFixed(1) })
      : t('voiceReady');
    const hasIntactChain = sim.ruleId === 'chained_pairs'
      && activeSel.some((id) => sim.getUnitIntactChains(id).length > 0);
    targetHintEl.textContent = pendingTargetCommand === 'focus'
      ? t('clickEnemyHint')
      : pendingTargetCommand === 'protect'
        ? t('clickAllyHint')
        : hasIntactChain
          ? t('clickChainHint')
          : '';

    if (contractBadgeEl && sim.contract) {
      const cLoc = getContractLoc(sim.contract, getLang());
      const st = getContractLiveStatus(sim.contract, sim);
      const col = st.state === 'done' ? '#7ee29a' : st.state === 'failed' ? '#ff6e66' : '#f2c96d';
      contractBadgeEl.style.borderColor = col;
      contractBadgeEl.style.color = col;
      contractBadgeEl.title = cLoc.desc;
      contractBadgeEl.textContent = `${cLoc.icon} ${cLoc.short} (${st.progressText})`;
    }

    const btnAll = root.querySelector('#btn-select-all');
    if (btnAll) btnAll.className = `btn btn-sm ${allSelected ? 'btn-gold' : ''}`;

    const pUnits = sim.units.filter((u) => u.team === 'player');
    const hotkeys = ['Q', 'W', 'E', 'R', 'T'];
    squadListEl.innerHTML = pUnits.map((u, idx) => {
      const isSel = activeSel.includes(u.id);
      const hpPct = Math.max(0, Math.round((u.hp / u.maxHp) * 100));
      const stamPct = Math.max(0, Math.round((u.stamina / u.maxStamina) * 100));
      const stateTag = u.state === 'waiting'
        ? t('waitingTag')
        : u.state !== 'alive'
          ? 'DOWN'
          : (u.order ? getCommandLabel(u.order.command) : 'AUTO');
      return `
        <div class="combat-unit-card ${isSel ? 'selected' : ''} ${u.state !== 'alive' ? 'downed' : ''}" data-uid="${u.id}">
          <div style="display:flex;justify-content:space-between;align-items:center">
            <strong>[${hotkeys[idx] || ''}] ${u.source.name}</strong>
            <span class="muted" style="font-size:0.68rem">${stateTag}</span>
          </div>
          <div class="mini-bar-row">
            <span>HP</span>
            <div class="mini-bar-track"><div class="mini-bar-fill" style="width:${hpPct}%;background:${hpPct < 35 ? '#d4372d' : '#58b86a'}"></div></div>
            <span>${Math.round(u.hp)}</span>
          </div>
          <div class="mini-bar-row" data-tip="tip_stamina">
            <span>ST</span>
            <div class="mini-bar-track"><div class="mini-bar-fill" style="width:${stamPct}%;background:#e6b84c"></div></div>
            <span>${Math.round(u.stamina)}</span>
          </div>
        </div>
      `;
    }).join('');

    squadListEl.querySelectorAll('.combat-unit-card').forEach((card) => {
      card.addEventListener('click', () => {
        const uid = card.dataset.uid;
        if (pendingTargetCommand === 'protect') {
          targetAllyId = uid;
          executeOrder('protect');
          return;
        }
        allSelected = false;
        selectedIds = [uid];
        updateHudDom();
      });
    });

    const breakBtnHtml = hasIntactChain
      ? `<button class="cmd-btn" data-cmd="break_chain" style="border-color:var(--gold);background:rgba(216,167,74,0.14)"><span><strong>${t('breakChainBtn')}</strong></span></button>`
      : '';

    cmdGridEl.innerHTML = COMMANDS.map((c) => {
      let chanceBadge = '';
      if (primaryUnit) {
        const tgt = c.id === 'protect' ? targetAllyId : targetEnemyId;
        const forecast = sim.forecastCommand(primaryUnit, c.id, tgt);
        const cls = forecast.chance >= 70 ? 'obey-high' : forecast.chance >= 45 ? 'obey-mid' : 'obey-low';
        chanceBadge = `<span class="obey-pill ${cls}" title="${forecast.reasons.join(' | ')}">${forecast.chance}%</span>`;
      }
      const isPending = pendingTargetCommand === c.id;
      return `
        <button class="cmd-btn ${isPending ? 'active-target-mode' : ''}" data-cmd="${c.id}" ${sim.shoutCooldown > 0 || !primaryUnit ? 'disabled' : ''}>
          <span><strong>[${c.key}]</strong> ${getCommandLabel(c.id)}</span>
          ${chanceBadge}
        </button>
      `;
    }).join('') + breakBtnHtml;

    cmdGridEl.querySelectorAll('.cmd-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cmdId = btn.dataset.cmd;
        if (cmdId === 'break_chain') {
          sim.orderBreakChain(getActiveSelection());
          updateHudDom();
          return;
        }
        if (cmdId === 'focus' && sim.getLiving('enemy').length > 1) {
          pendingTargetCommand = pendingTargetCommand === 'focus' ? null : 'focus';
          updateHudDom();
          return;
        }
        if (cmdId === 'protect' && sim.getLiving('player').length > 1) {
          pendingTargetCommand = pendingTargetCommand === 'protect' ? null : 'protect';
          updateHudDom();
          return;
        }
        executeOrder(cmdId);
      });
    });

    logEl.innerHTML = sim.logs.map((l) => `<div class="log-entry ${l.kind}"><strong>[${l.time}s]</strong> ${l.text}</div>`).join('');
  };

  root.querySelector('#btn-select-all')?.addEventListener('click', () => {
    allSelected = !allSelected;
    updateHudDom();
  });

  root.querySelectorAll('.spd-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const spd = Number(btn.dataset.spd);
      if (spd === 0) {
        sim.speed = sim.speed === 0 ? 1 : 0;
        btn.textContent = sim.speed === 0 ? t('resumeCombatBtn') : t('pauseBtn');
        root.querySelectorAll('.spd-btn').forEach((b) => b.classList.remove('btn-gold'));
        const activeSpd = sim.speed === 0 ? '0' : '1';
        root.querySelector(`.spd-btn[data-spd="${activeSpd}"]`)?.classList.add('btn-gold');
      } else {
        sim.speed = spd;
        const pauseBtn = root.querySelector('.spd-btn[data-spd="0"]');
        if (pauseBtn) pauseBtn.textContent = t('pauseBtn');
        root.querySelectorAll('.spd-btn').forEach((b) => b.classList.remove('btn-gold'));
        btn.classList.add('btn-gold');
      }
    });
  });

  const getArenaCoords = (ev) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * ARENA_W,
      y: ((ev.clientY - rect.top) / rect.height) * ARENA_H,
    };
  };

  const findChainAtPoint = (pt) => {
    if (!sim.chains || !sim.chains.length) return null;
    let best = null;
    let bestDist = 18;
    for (const c of sim.chains) {
      if (!c.intact) continue;
      const ep = sim.getChainEndpoints(c);
      if (!ep) continue;
      const dist = Math.hypot(ep.bx - ep.ax, ep.by - ep.ay);
      const sag = Math.max(1.5, (1 - Math.min(1, dist / Math.max(1, c.maxLen))) * 22);
      const midX = (ep.ax + ep.bx) * 0.5;
      const midY = (ep.ay + ep.by) * 0.5 + sag;
      for (let i = 0; i < 4; i++) {
        const t0 = i / 4;
        const t1 = (i + 1) / 4;
        const u0 = 1 - t0;
        const u1 = 1 - t1;
        const sx = u0 * u0 * ep.ax + 2 * u0 * t0 * midX + t0 * t0 * ep.bx;
        const sy = u0 * u0 * ep.ay + 2 * u0 * t0 * midY + t0 * t0 * ep.by;
        const ex = u1 * u1 * ep.ax + 2 * u1 * t1 * midX + t1 * t1 * ep.bx;
        const ey = u1 * u1 * ep.ay + 2 * u1 * t1 * midY + t1 * t1 * ep.by;
        const vx = ex - sx;
        const vy = ey - sy;
        const len2 = vx * vx + vy * vy;
        const proj = len2 > 0.001 ? Math.max(0, Math.min(1, ((pt.x - sx) * vx + (pt.y - sy) * vy) / len2)) : 0;
        const d = Math.hypot(pt.x - (sx + vx * proj), pt.y - (sy + vy * proj));
        if (d < bestDist) {
          bestDist = d;
          best = c;
        }
      }
    }
    return best;
  };

  canvas.addEventListener('mousemove', (ev) => {
    const pt = getArenaCoords(ev);
    const hit = sim.units.find((u) => u.state === 'alive' && Math.hypot(u.x - pt.x, u.y - pt.y) < 26);
    hoverUnitId = hit ? hit.id : null;
    if (!hoverUnitId) {
      const hitChain = findChainAtPoint(pt);
      hoverChainId = hitChain ? hitChain.id : null;
    } else {
      hoverChainId = null;
    }
    canvas.style.cursor = (hoverUnitId || hoverChainId) ? 'pointer' : 'default';
  });

  canvas.addEventListener('click', (ev) => {
    const pt = getArenaCoords(ev);
    const hit = sim.units.find((u) => u.state === 'alive' && Math.hypot(u.x - pt.x, u.y - pt.y) < 30);
    if (!hit) {
      const hitChain = findChainAtPoint(pt);
      if (hitChain) {
        sim.orderBreakChain(getActiveSelection(), hitChain.id);
        updateHudDom();
      }
      return;
    }
    if (hit.team === 'player') {
      if (pendingTargetCommand === 'protect') {
        targetAllyId = hit.id;
        executeOrder('protect');
      } else {
        allSelected = false;
        selectedIds = [hit.id];
        updateHudDom();
      }
    } else {
      targetEnemyId = hit.id;
      if (pendingTargetCommand === 'focus') {
        executeOrder('focus');
      } else {
        updateHudDom();
      }
    }
  });

  keyHandler = (ev) => {
    if (sim.finished) return;
    const k = ev.key.toLowerCase();
    if (k === ' ') {
      ev.preventDefault();
      sim.speed = sim.speed === 0 ? 1 : 0;
      const pauseBtn = root.querySelector('.spd-btn[data-spd="0"]');
      if (pauseBtn) pauseBtn.textContent = sim.speed === 0 ? t('resumeCombatBtn') : t('pauseBtn');
      root.querySelectorAll('.spd-btn').forEach((b) => b.classList.remove('btn-gold'));
      root.querySelector(`.spd-btn[data-spd="${sim.speed === 0 ? '0' : '1'}"]`)?.classList.add('btn-gold');
      return;
    }
    if (k === 'a') {
      allSelected = !allSelected;
      updateHudDom();
      return;
    }
    const unitKeys = ['q', 'w', 'e', 'r', 't'];
    const uIdx = unitKeys.indexOf(k);
    if (uIdx !== -1) {
      const pUnits = sim.units.filter((u) => u.team === 'player' && u.state === 'alive');
      if (pUnits[uIdx]) {
        allSelected = false;
        selectedIds = [pUnits[uIdx].id];
        updateHudDom();
      }
      return;
    }
    const cmdMatch = COMMANDS.find((c) => c.key === k);
    if (cmdMatch) {
      executeOrder(cmdMatch.id);
    }
  };
  window.addEventListener('keydown', keyHandler);

  updateHudDom();

  let lastTs = performance.now();
  let hudTick = 0;

  const loop = (ts) => {
    if (!document.body.contains(canvas)) return;
    const dt = (ts - lastTs) / 1000;
    lastTs = ts;

    sim.step(dt);
    audio.updateCombatIntensity(sim.crowdFavor, sim.speed === 0 || sim.finished);
    renderArena(canvas, sim, {
      selectedUnitIds: getActiveSelection(),
      hoverUnitId,
      hoverChainId,
      targetEnemyId,
      targetMode: pendingTargetCommand,
    });

    hudTick += dt;
    if (hudTick >= 0.18 || sim.finished) {
      hudTick = 0;
      updateHudDom();
    }

    if (sim.finished && !aftermathShown) {
      aftermathShown = true;
      handleBattleEnd(sim, state, node, actions);
      return;
    }

    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);
}

function handleBattleEnd(sim, state, node, actions) {
  audio.stopCombatAmbience();
  if (sim.outcome === 'victory' && sim.polliceVersoTarget && !sim.polliceResolved) {
    const enemy = sim.polliceVersoTarget.source;
    const living = state.gladiators.filter((g) => g.alive);
    const avgLoyalty = living.length
      ? Math.round(living.reduce((sum, g) => sum + g.loyalty, 0) / living.length)
      : 0;
    const fighterLoyaltyBadges = living
      .map((g) => `<span class="badge">${g.name}: <strong>${Math.round(g.loyalty)}%</strong></span>`)
      .join('');

    actions.showModal(`
      <h2>${t('polliceTitle')}</h2>
      <p style="font-size:0.9rem;line-height:1.45">${t('polliceText', { name: enemy.name })}</p>

      <div class="panel" style="padding:10px 12px;display:flex;flex-direction:column;gap:8px">
        <div class="muted" style="font-size:0.74rem;text-transform:uppercase;letter-spacing:0.05em">${t('polliceCurrentStatus')}</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <span class="badge badge-gold">🪙 <strong>${state.resources.gold}</strong> ${t('denarii')}</span>
          <span class="badge">🍞 <strong>${state.resources.food}</strong> ${t('food')}</span>
          <span class="badge">🏛️ <strong>${state.resources.fame}</strong> ${t('gloria')}</span>
          <span class="badge badge-good">🤝 ${t('avgLoyaltyLabel')}: <strong>${avgLoyalty}%</strong></span>
        </div>
        ${fighterLoyaltyBadges ? `<div style="display:flex;gap:6px;flex-wrap:wrap">${fighterLoyaltyBadges}</div>` : ''}
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">
        <button class="btn btn-primary" id="pv-kill">${t('polliceKill')}</button>
        <button class="btn btn-gold" id="pv-spare">${t('polliceSpare')}</button>
      </div>
    `, (modalEl) => {
      modalEl.querySelector('#pv-kill')?.addEventListener('click', () => {
        sim.stats.bonusGold += 40;
        state.resources.fame += 8;
        sim.polliceResolved = true;
        audio.playCrowdReaction(1.0);
        actions.closeModal();
        showAftermathModal(sim, state, node, actions, t('polliceKillNote'), 'kill');
      });
      modalEl.querySelector('#pv-spare')?.addEventListener('click', () => {
        state.resources.fame += 10;
        state.gladiators.forEach((g) => { g.loyalty = Math.min(100, g.loyalty + 12); });
        sim.polliceResolved = true;
        audio.playCrowdReaction(0.7);
        actions.closeModal();
        showAftermathModal(sim, state, node, actions, t('polliceSpareNote'), 'spare');
      });
    }, false);
    return;
  }
  showAftermathModal(sim, state, node, actions, '', null);
}

function showAftermathModal(sim, state, node, actions, polliceNote, polliceDecision = null) {
  const reports = sim.resolveCampaignAftermath(state);
  const won = sim.outcome === 'victory';
  const tier = Math.max(1, node.tier || 1);

  let goldEarned = 0;
  let fameEarned = 0;
  let lootItem = null;
  const contractLoc = sim.contract ? getContractLoc(sim.contract, getLang()) : null;
  const contractDone = won && sim.contract ? evaluateContract(sim.contract, sim, polliceDecision) : false;

  if (won) {
    const ruleReward = getRuleLoc(sim.ruleId, getLang());
    goldEarned = (node.type === 'boss' ? 300 : node.type === 'elite' ? 140 : 75) + tier * 16 + sim.stats.bonusGold;
    if (ruleReward.coinMult > 1) goldEarned = Math.round(goldEarned * ruleReward.coinMult);
    fameEarned = (node.type === 'boss' ? 50 : node.type === 'elite' ? 18 : 10) + Math.floor(sim.crowdFavor / 15) + (ruleReward.fameBonus || 0);
    if (contractDone) {
      goldEarned += sim.contract.gold;
      fameEarned += sim.contract.fame;
      audio.playContractComplete();
    }
    state.resources.gold += goldEarned;
    state.resources.fame += fameEarned;
    state.resources.food += 3;
    state.stats.battlesWon += 1;
    state.stats.kills += sim.stats.playerKills;
    state.stats.goldEarned += goldEarned;
    node.cleared = true;

    if (node.type === 'elite' || node.type === 'boss' || Math.random() < 0.45) {
      const rar = node.type === 'boss' ? 'relic' : node.type === 'elite' ? (Math.random() < 0.45 ? 'epic' : 'masterwork') : (Math.random() < 0.35 ? 'masterwork' : 'tempered');
      const wKeys = ['gladius', 'dual_sicae', 'spear', 'trident_net', 'heavy_axe', 'daggers'];
      lootItem = Math.random() < 0.6
        ? createWeapon(wKeys[Math.floor(Math.random() * wKeys.length)], rar)
        : createArmor(['light', 'medium', 'heavy'][Math.floor(Math.random() * 3)], rar);
      state.armory.push(lootItem);
    }
  } else {
    const penalty = Math.min(state.resources.gold, 40);
    state.resources.gold -= penalty;
    node.cleared = true;
  }

  actions.save();

  actions.showModal(`
    <h2>${won ? t('victoryTitle') : t('defeatTitle')}</h2>
    ${polliceNote ? `<p class="gold-text" style="font-size:0.86rem">${polliceNote}</p>` : ''}
    ${contractLoc ? `
      <div class="log-entry ${contractDone ? 'obey' : 'defy'}" style="font-size:0.82rem">
        ${contractDone
          ? t('contractCompletedBanner', { title: contractLoc.title, gold: sim.contract.gold, fame: sim.contract.fame })
          : t('contractFailedBanner', { title: contractLoc.title })}
      </div>
    ` : ''}
    ${won ? `
      <div style="display:flex;gap:10px;flex-wrap:wrap">
        <span class="badge badge-gold">+${goldEarned} ${t('denarii')}</span>
        <span class="badge badge-good">+${fameEarned} ${t('gloria')}</span>
        <span class="badge">+3 ${t('food')}</span>
        ${lootItem ? `<span class="badge" style="border-color:${RARITIES[lootItem.rarity]?.color || '#e6b84c'};color:${RARITIES[lootItem.rarity]?.color || '#e6b84c'}">${t('lootBadge', { name: getItemName(lootItem) })}</span>` : ''}
      </div>
    ` : `<p class="crimson-text">${t('defeatPenalty')}</p>`}

    <div class="panel" style="padding:10px;display:flex;flex-direction:column;gap:6px">
      <strong>${t('squadAftermath')}</strong>
      ${reports.map((r) => `
        <div style="display:flex;justify-content:space-between;font-size:0.83rem">
          <span><strong>${r.name}</strong> — <span class="${r.status === t('statusKia') ? 'crimson-text' : r.status === t('statusWounded') ? 'amber-text' : 'green-text'}">${r.status}</span></span>
          <span class="muted">${r.detail}</span>
        </div>
      `).join('')}
    </div>

    <div class="muted" style="font-size:0.8rem">
      ${t('ordersSummary', { obeyed: sim.stats.ordersObeyed, given: sim.stats.ordersGiven, defied: sim.stats.ordersDefied })}
    </div>

    <button class="btn btn-primary" id="btn-aftermath-continue">${t('continueBtn')}</button>
  `, (modalEl) => {
    modalEl.querySelector('#btn-aftermath-continue')?.addEventListener('click', () => {
      audio.playClick();
      actions.closeModal();
      destroyCombatView();
      if (state.gladiators.filter((g) => g.alive).length === 0) {
        actions.triggerGameOver(t('allDied'));
      } else if (won && node.type === 'boss') {
        actions.triggerVictory();
      } else {
        actions.goTo('ludus');
      }
    });
  }, false);
}
