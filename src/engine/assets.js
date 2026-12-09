/**
 * Preloader and lookup helpers for Domina-style pixel art backdrops,
 * gladiator class sprites, and inventory equipment icons.
 */

const BACKDROP_PATHS = {
  arena: 'assets/bg/arena_colosseum.png',
  ludus: 'assets/bg/ludus_courtyard.png',
};

const LION_PORTRAIT_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#23160f"/><rect x="2" y="2" width="28" height="28" fill="#2f1c12" stroke="#b37a32" stroke-width="2"/><path d="M6 12L9 6h14l3 6-2 12-8 4-8-4z" fill="#7a3e16"/><path d="M9 12l2-4h10l2 4-1 10-6 3-6-3z" fill="#d99a3c"/><rect x="11" y="13" width="3" height="2" fill="#fff09a"/><rect x="18" y="13" width="3" height="2" fill="#fff09a"/><path d="M13 18h6l-3 4z" fill="#3a190c"/><path d="M12 22h8v2h-8z" fill="#f5ead4"/></svg>'
)}`;

const HOUND_PORTRAIT_SVG = `data:image/svg+xml;utf8,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" fill="#23160f"/><rect x="2" y="2" width="28" height="28" fill="#2c1d18" stroke="#8c6338" stroke-width="2"/><path d="M7 10l2-5 4 4h6l4-4 2 5-1 11-8 5-8-5z" fill="#4f3526"/><path d="M10 13h12l-2 9-4 3-4-3z" fill="#754f38"/><rect x="11" y="14" width="3" height="2" fill="#ffcf70"/><rect x="18" y="14" width="3" height="2" fill="#ffcf70"/><rect x="14" y="18" width="4" height="3" fill="#1e120c"/><path d="M11 24l5 3 5-3v2l-5 3-5-3z" fill="#c79b3e"/></svg>'
)}`;

const SPRITE_PATHS = {
  gladius: 'assets/sprites/gladius.png',
  dual_sicae: 'assets/sprites/dual_sicae.png',
  spear: 'assets/sprites/spear.png',
  trident_net: 'assets/sprites/trident_net.png',
  heavy_axe: 'assets/sprites/heavy_axe.png',
  daggers: 'assets/sprites/daggers.png',
  boss: 'assets/sprites/boss_spiculus.png',
  lion_claws: LION_PORTRAIT_SVG,
  hound_fangs: HOUND_PORTRAIT_SVG,
};

export const WALK_FRAME_COUNT = 6;
export const ATTACK_FRAME_COUNT = 4;
export const RIG_CELL_COUNT = 7;

const RIG_ATLAS_PATHS = {
  gladius: 'assets/sprites/gladius_rig.png',
  dual_sicae: 'assets/sprites/dual_sicae_rig.png',
  spear: 'assets/sprites/spear_rig.png',
  trident_net: 'assets/sprites/trident_net_rig.png',
  heavy_axe: 'assets/sprites/heavy_axe_rig.png',
  daggers: 'assets/sprites/daggers_rig.png',
  boss: 'assets/sprites/boss_spiculus_rig.png',
};

const WALK_SPRITE_PATHS = {
  gladius: 'assets/sprites/gladius_walk.png',
  dual_sicae: 'assets/sprites/dual_sicae_walk.png',
  spear: 'assets/sprites/spear_walk.png',
  trident_net: 'assets/sprites/trident_net_walk.png',
  heavy_axe: 'assets/sprites/heavy_axe_walk.png',
  daggers: 'assets/sprites/daggers_walk.png',
  boss: 'assets/sprites/boss_spiculus_walk.png',
};

const ATTACK_SPRITE_PATHS = {
  gladius: 'assets/sprites/gladius_attack.png',
  dual_sicae: 'assets/sprites/dual_sicae_attack.png',
  spear: 'assets/sprites/spear_attack.png',
  trident_net: 'assets/sprites/trident_net_attack.png',
  heavy_axe: 'assets/sprites/heavy_axe_attack.png',
  daggers: 'assets/sprites/daggers_attack.png',
  boss: 'assets/sprites/boss_spiculus_attack.png',
};

const DEFEND_SPRITE_PATHS = {
  gladius: 'assets/sprites/gladius_defend.png',
  dual_sicae: 'assets/sprites/dual_sicae_defend.png',
  spear: 'assets/sprites/spear_defend.png',
  trident_net: 'assets/sprites/trident_net_defend.png',
  heavy_axe: 'assets/sprites/heavy_axe_defend.png',
  daggers: 'assets/sprites/daggers_defend.png',
  boss: 'assets/sprites/boss_spiculus_defend.png',
};

const ROLL_SPRITE_PATHS = {
  daggers: 'assets/sprites/daggers_roll.png',
  dual_sicae: 'assets/sprites/dual_sicae_roll.png',
  trident_net: 'assets/sprites/trident_net_roll.png',
};

const ICON_PATHS = {
  wpn_gladius: 'assets/icons/wpn_gladius.png',
  wpn_dual_sicae: 'assets/icons/wpn_dual_sicae.png',
  wpn_spear: 'assets/icons/wpn_spear.png',
  wpn_trident_net: 'assets/icons/wpn_trident_net.png',
  wpn_heavy_axe: 'assets/icons/wpn_heavy_axe.png',
  wpn_daggers: 'assets/icons/wpn_daggers.png',
  arm_light: 'assets/icons/arm_light.png',
  arm_medium: 'assets/icons/arm_medium.png',
  arm_heavy: 'assets/icons/arm_heavy.png',
};

const CACHE = new Map();
let started = false;

function preloadImage(src) {
  if (!src) return null;
  if (CACHE.has(src)) return CACHE.get(src);
  const img = new Image();
  img.decoding = 'async';
  img.src = src;
  CACHE.set(src, img);
  return img;
}

export function loadGameAssets() {
  if (started) return;
  started = true;
  Object.values(BACKDROP_PATHS).forEach(preloadImage);
  Object.values(SPRITE_PATHS).forEach(preloadImage);
  Object.values(WALK_SPRITE_PATHS).forEach(preloadImage);
  Object.values(ATTACK_SPRITE_PATHS).forEach(preloadImage);
  Object.values(DEFEND_SPRITE_PATHS).forEach(preloadImage);
  Object.values(ROLL_SPRITE_PATHS).forEach(preloadImage);
  Object.values(RIG_ATLAS_PATHS).forEach(preloadImage);
  Object.values(ICON_PATHS).forEach(preloadImage);
}

export function getBackdrop(key) {
  const path = BACKDROP_PATHS[key];
  if (!path) return null;
  const img = preloadImage(path);
  return (img && img.complete && img.naturalWidth > 0) ? img : null;
}

export function getGladiatorSpriteUrl(archetype, isBoss = false) {
  if (isBoss) return SPRITE_PATHS.boss;
  return SPRITE_PATHS[archetype] || SPRITE_PATHS.gladius;
}

export function getGladiatorSprite(archetype, isBoss = false) {
  const path = getGladiatorSpriteUrl(archetype, isBoss);
  const img = preloadImage(path);
  return (img && img.complete && img.naturalWidth > 0) ? img : null;
}

export function getGladiatorWalkSheet(archetype, isBoss = false) {
  const path = isBoss
    ? WALK_SPRITE_PATHS.boss
    : (WALK_SPRITE_PATHS[archetype] || WALK_SPRITE_PATHS.gladius);
  const img = preloadImage(path);
  if (img && img.complete && img.naturalWidth >= WALK_FRAME_COUNT * 32) {
    return {
      img,
      frames: WALK_FRAME_COUNT,
      frameW: Math.floor(img.naturalWidth / WALK_FRAME_COUNT),
      frameH: img.naturalHeight,
    };
  }
  return null;
}

export function getGladiatorAttackSheet(archetype, isBoss = false) {
  const path = isBoss
    ? ATTACK_SPRITE_PATHS.boss
    : (ATTACK_SPRITE_PATHS[archetype] || ATTACK_SPRITE_PATHS.gladius);
  const img = preloadImage(path);
  if (img && img.complete && img.naturalWidth >= ATTACK_FRAME_COUNT * 32) {
    return {
      img,
      frames: ATTACK_FRAME_COUNT,
      frameW: Math.floor(img.naturalWidth / ATTACK_FRAME_COUNT),
      frameH: img.naturalHeight,
    };
  }
  return null;
}

export function getGladiatorDefendSprite(archetype, isBoss = false) {
  const path = isBoss
    ? DEFEND_SPRITE_PATHS.boss
    : (DEFEND_SPRITE_PATHS[archetype] || DEFEND_SPRITE_PATHS.gladius);
  const img = preloadImage(path);
  return (img && img.complete && img.naturalWidth > 0) ? img : null;
}

export function getGladiatorRollSprite(archetype) {
  const path = ROLL_SPRITE_PATHS[archetype];
  if (!path) return null;
  const img = preloadImage(path);
  return (img && img.complete && img.naturalWidth > 0) ? img : null;
}

export function getGladiatorRigAtlas(archetype, isBoss = false) {
  const path = isBoss
    ? RIG_ATLAS_PATHS.boss
    : (RIG_ATLAS_PATHS[archetype] || RIG_ATLAS_PATHS.gladius);
  const img = preloadImage(path);
  if (img && img.complete && img.naturalWidth >= RIG_CELL_COUNT * 32) {
    return {
      img,
      cells: RIG_CELL_COUNT,
      cellW: Math.floor(img.naturalWidth / RIG_CELL_COUNT),
      cellH: img.naturalHeight,
    };
  }
  return null;
}

export function getItemIconUrl(item) {
  if (!item) return ICON_PATHS.wpn_gladius;
  if (item.slot === 'weapon') {
    return ICON_PATHS[`wpn_${item.archetype}`] || ICON_PATHS.wpn_gladius;
  }
  return ICON_PATHS[`arm_${item.armorClass}`] || ICON_PATHS.arm_medium;
}

export function renderItemIconHtml(item, size = 36) {
  const src = getItemIconUrl(item);
  return `<img class="pixel-item-icon" src="${src}" width="${size}" height="${size}" alt="">`;
}
