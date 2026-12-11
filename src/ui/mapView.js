/**
 * Vertical Inscryption-style Branching Parchment Campaign Map with Fog of War
 * (shows only 2-3 stages ahead; climbs bottom-to-top toward the Colosseum).
 */
import { NODE_META, getReachableNodeIds } from '../engine/mapGen.js';
import { ENEMY_SCHOOLS, BOSS_ENCOUNTERS } from '../data/names.js';
import { audio } from '../engine/audio.js';
import { t, getLang, getNodeMetaLoc, getSchoolLoc } from '../data/i18n.js';
import { pickRandomRule, getRuleLoc } from '../data/rules.js';
import { renderTutorial } from './tutorial.js';

export function renderMapView(root, state, actions) {
  const map = state.map;
  const reachable = new Set(getReachableNodeIds(map));
  const curTier = map.currentTier ?? 0;
  const totalTiers = map.tiers.length;
  const maxVisibleTier = Math.min(totalTiers - 1, curTier + 3);
  const fogActive = maxVisibleTier < totalTiers - 1;

  // Compute dynamic vertical coordinates so both new and saved runs render vertically
  const stepY = 104;
  const topPad = fogActive ? 115 : 70;
  const bottomPad = 56;
  const boardW = 620;
  const boardH = topPad + maxVisibleTier * stepY + bottomPad;

  const posMap = {};
  for (let tierIdx = 0; tierIdx <= maxVisibleTier; tierIdx++) {
    const laneIds = map.tiers[tierIdx] || [];
    const count = laneIds.length;
    const vy = Math.round(boardH - bottomPad - tierIdx * stepY);
    laneIds.forEach((nid, laneIdx) => {
      const vx = count <= 1
        ? 310
        : Math.round(115 + (laneIdx / (count - 1)) * 390);
      posMap[nid] = { x: vx, y: vy };
    });
  }

  const visibleNodes = Object.values(map.nodes).filter((n) => n.tier <= maxVisibleTier);

  // Build SVG connecting lines between visible tiers
  const linesSvg = [];
  for (const node of visibleNodes) {
    const p1 = posMap[node.id];
    if (!p1) continue;
    for (const nextId of node.nextIds) {
      const target = map.nodes[nextId];
      if (!target || target.tier > maxVisibleTier) continue;
      const p2 = posMap[target.id];
      if (!p2) continue;

      const isTraversed = map.visitedIds.includes(node.id) && map.visitedIds.includes(target.id);
      const isAvailableEdge = node.id === map.currentNodeId && reachable.has(target.id);
      const isFogEdge = target.tier === curTier + 3;
      const stroke = isTraversed
        ? '#d8a74a'
        : isAvailableEdge
          ? '#e06d38'
          : isFogEdge
            ? 'rgba(156, 134, 96, 0.22)'
            : 'rgba(156, 134, 96, 0.36)';
      const dash = isTraversed ? '' : 'stroke-dasharray="6 5"';
      const width = isTraversed || isAvailableEdge ? 3 : 2;
      linesSvg.push(`<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="${stroke}" stroke-width="${width}" ${dash} />`);
    }
  }

  const stagesLeft = (totalTiers - 1) - curTier;

  root.innerHTML = `
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:10px">
      <div>
        <h2 style="font-size:1.25rem">${t('mapTitle')}</h2>
        <p class="muted" style="font-size:0.83rem">${t('mapDesc')}</p>
      </div>
      <button class="btn" id="btn-back-ludus">${t('backToLudus')}</button>
    </div>

    <div class="map-shell">
      <div class="parchment-board" id="parchment-board">
        <div class="map-canvas-area" style="height:${boardH}px">
          ${fogActive ? `
            <div class="map-fog-curtain">
              <span class="map-fog-pill">${t('fogBannerText', { left: stagesLeft })}</span>
            </div>
          ` : ''}
          <svg class="map-svg" viewBox="0 0 ${boardW} ${boardH}">${linesSvg.join('')}</svg>
          ${visibleNodes.map((n) => {
            const p = posMap[n.id];
            const isFogNode = n.tier === curTier + 3 && n.tier < totalTiers - 1;
            const meta = NODE_META[n.type] || NODE_META.arena;
            const isCurrent = n.id === map.currentNodeId;
            const isVisited = n.visited;
            const isReachable = reachable.has(n.id);
            const cls = [
              'map-node',
              isCurrent ? 'current' : '',
              isVisited && !isCurrent ? 'visited' : '',
              isReachable ? 'reachable' : '',
              isFogNode ? 'fog-node' : '',
              (!isFogNode && (n.type === 'boss' || n.isMidBoss)) ? 'boss-node' : '',
            ].join(' ');
            return `
              <button class="${cls}" data-nid="${n.id}" style="left:${p.x}px;top:${p.y}px" ${isReachable ? '' : 'aria-disabled="true"'}>
                <span class="node-icon">${isFogNode ? '❓' : meta.icon}</span>
                <span class="node-tier">${n.tier === totalTiers - 1 && !isFogNode ? 'BOSS' : n.tier === 0 ? 'START' : `T${n.tier}`}</span>
              </button>
            `;
          }).join('')}
        </div>
      </div>

      <div class="panel panel-bronze map-sidebar" id="map-preview-box">
        <h3>${t('routeScout')}</h3>
        <p class="muted" style="font-size:0.84rem">${t('routeScoutHint')}</p>
        <div class="panel" style="padding:10px;font-size:0.8rem">
          <strong>${t('legend')}</strong>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:6px">
            <span>⚔️ ${getNodeMetaLoc('arena', NODE_META.arena).label}</span>
            <span>💀 ${getNodeMetaLoc('elite', NODE_META.elite).label}</span>
            <span>⚖️ ${getNodeMetaLoc('market', NODE_META.market).label}</span>
            <span>⚒️ ${getNodeMetaLoc('blacksmith', NODE_META.blacksmith).label}</span>
            <span>♨️ ${getNodeMetaLoc('medicus', NODE_META.medicus).label}</span>
            <span>⛓️ ${getNodeMetaLoc('recruit', NODE_META.recruit).label}</span>
            <span>🛡️ ${getNodeMetaLoc('training', NODE_META.training).label}</span>
            <span>📜 ${getNodeMetaLoc('event', NODE_META.event).label}</span>
            <span>🎲 ${getNodeMetaLoc('gamble', NODE_META.gamble).label}</span>
            <span>👑 ${getNodeMetaLoc('boss', NODE_META.boss).label}</span>
          </div>
        </div>
      </div>
    </div>
  `;

  // Auto-scroll vertical board so current node and upcoming stages are centered
  const boardEl = root.querySelector('#parchment-board');
  const curPos = posMap[map.currentNodeId];
  if (boardEl && curPos) {
    boardEl.scrollTop = Math.max(0, curPos.y - boardEl.clientHeight + 130);
  }

  root.querySelector('#btn-back-ludus')?.addEventListener('click', () => {
    audio.playClick();
    actions.goTo('ludus');
  });

  const previewBox = root.querySelector('#map-preview-box');
  root.querySelectorAll('.map-node').forEach((btn) => {
    const nid = btn.dataset.nid;
    const node = map.nodes[nid];
    const isFogNode = node.tier === curTier + 3 && node.tier < totalTiers - 1;

    btn.addEventListener('mouseenter', () => {
      if (isFogNode) {
        previewBox.innerHTML = `
          <div style="display:flex;align-items:center;gap:8px">
            <span style="font-size:1.5rem">❓</span>
            <div>
              <h3 style="font-size:1rem">${t('fogNodeTitle')}</h3>
              <div class="muted" style="font-size:0.76rem">${t('stageLabel', { tier: node.tier })}</div>
            </div>
          </div>
          <p style="font-size:0.82rem;line-height:1.45">${t('fogNodeDesc')}</p>
        `;
        return;
      }

      const baseMeta = NODE_META[node.type] || NODE_META.arena;
      const metaLoc = getNodeMetaLoc(node.type, baseMeta);
      const isReach = reachable.has(nid);
      let schoolInfo = '';
      let subText = metaLoc.label;

      if (node.type === 'boss') {
        schoolInfo = `<div style="margin-top:6px;font-size:0.79rem;color:#f2c96d">${BOSS_ENCOUNTERS.finalBoss.doctrine}</div>`;
      } else if (node.isMidBoss) {
        schoolInfo = `<div style="margin-top:6px;font-size:0.79rem;color:#ff9c9c">${BOSS_ENCOUNTERS.midBoss.doctrine}</div>`;
      } else if (node.schoolId) {
        const sch = getSchoolLoc(ENEMY_SCHOOLS.find((s) => s.id === node.schoolId));
        if (sch) {
          subText = sch.subtitle;
          schoolInfo = `<div style="margin-top:6px;font-size:0.79rem;color:#d6c39c">${sch.doctrine}</div>`;
        }
      }

      const isBattle = node.type === 'arena' || node.type === 'elite' || node.type === 'boss';
      let ruleHtml = '';
      if (isBattle) {
        if (!node.ruleId) node.ruleId = pickRandomRule(node.type, node.tier);
        const rLoc = getRuleLoc(node.ruleId, getLang());
        ruleHtml = `<div class="panel" data-tip="rule_${rLoc.id}" style="padding:7px 9px;border-left:3px solid var(--gold);font-size:0.78rem">
          <strong class="gold-text">${rLoc.icon} ${rLoc.name}</strong>
          <div class="muted" style="font-size:0.74rem;margin-top:2px">${rLoc.shortDesc}</div>
        </div>`;
      }

      const displayTitle = isBattle || node.isMidBoss
        ? node.title
        : metaLoc.label;

      previewBox.innerHTML = `
        <div style="display:flex;align-items:center;gap:8px">
          <span style="font-size:1.5rem">${baseMeta.icon}</span>
          <div>
            <h3 style="font-size:1rem">${displayTitle}</h3>
            <div class="muted" style="font-size:0.76rem">${subText} · ${t('stageLabel', { tier: node.tier })}</div>
          </div>
        </div>
        <p style="font-size:0.82rem;line-height:1.4">${metaLoc.desc}</p>
        ${schoolInfo}
        ${ruleHtml}
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:4px">
          <span class="badge ${node.danger >= 4 ? 'badge-danger' : node.danger >= 2 ? 'badge-warn' : 'badge-good'}">
            ${t('dangerLabel')}: ${node.danger === 0 ? t('safeLabel') : '💀'.repeat(node.danger)}
          </span>
        </div>
        ${isReach
          ? `<button class="btn btn-primary" id="preview-march-btn" style="margin-top:6px">${t('marchHere')}</button>`
          : `<div class="muted" style="font-size:0.76rem;margin-top:4px">${node.visited ? t('alreadyVisited') : t('notReachable')}</div>`
        }
      `;
      previewBox.querySelector('#preview-march-btn')?.addEventListener('click', () => {
        audio.playClick();
        actions.enterMapNode(nid);
      });
    });

    if (reachable.has(nid)) {
      btn.addEventListener('click', () => {
        audio.playClick();
        actions.enterMapNode(nid);
      });
    }
  });

  renderTutorial(state, actions);
}
