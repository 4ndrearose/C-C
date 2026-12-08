import { CollectionId, ItemCategory, Rarity } from './types';

export const CATEGORY_EMOJI: Record<ItemCategory, string> = {
  hat: '👒',
  eyewear: '🕶️',
  top: '👚',
  bottom: '👖',
  fullBody: '👗',
  shoes: '👠',
  bag: '👜',
  jewelry: '💎',
  plushie: '🧸',
  aura: '✨',
  hair: '💇‍♀️',
  beauty: '💄',
  trinket: '🏺',
};

export const RARITY_EMOJI: Record<Rarity, string> = {
  common: '⚪',
  uncommon: '🟢',
  rare: '🔵',
  epic: '🟣',
  mythic: '🌟',
};

export const COLLECTION_EMOJI: Record<CollectionId, string> = {
  everydayBasics: '👕',
  loungeIntimates: '🎀',
  fairycoreMushroom: '🍄',
  nostalgia90s: '📼',
  cozyCafe: '☕',
  witchyThrift: '🌙',
  spaceAge: '🪐',
  kawaiiStreet: '🎀',
  grandCouture: '👑',
  thriftVault: '🗝️',
};

export const STUDIO_LEVEL_EMOJI: Record<number, string> = {
  0: '🌱',
  1: '🌱',
  2: '👗',
  3: '🖼️',
  4: '🎨',
  5: '✨',
  6: '🏛️',
  7: '👑',
};

export const MISSION_TIER_EMOJI: Record<number, string> = {
  1: '🌱',
  2: '🌸',
  3: '💎',
  4: '👑',
};

export const POOL_EMOJI: Record<string, string> = {
  fashion: '👗',
  salon: '💄',
  petsAndCurios: '🧸',
  mixed: '🎁',
};

export const TAB_EMOJI = {
  dress: '👗',
  missions: '🎁',
  curate: '🖼️',
  catalog: '📖',
  design: '🎨',
} as const;

export const ANGLE_EMOJI = {
  front: '🧍',
  threeQuarter: '💃',
  side: '🚶',
  back: '🔄',
} as const;

export const EXPRESSION_EMOJI = {
  smirk: '😏',
  grin: '😊',
  wink: '😉',
  cool: '😎',
} as const;
