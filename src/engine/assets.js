/**
 * Preloader and lookup helpers for Domina-style pixel art backdrops,
 * gladiator class sprites, and inventory equipment icons.
 */

const BACKDROP_PATHS = {
  arena: 'assets/bg/arena_colosseum.png',
  ludus: 'assets/bg/ludus_courtyard.png',
};

const SPRITE_PATHS = {
  gladius: 'assets/sprites/gladius.png',
  dual_sicae: 'assets/sprites/dual_sicae.png',
  spear: 'assets/sprites/spear.png',
  trident_net: 'assets/sprites/trident_net.png',
  heavy_axe: 'assets/sprites/heavy_axe.png',
  daggers: 'assets/sprites/daggers.png',
  boss: 'assets/sprites/boss_spiculus.png',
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
