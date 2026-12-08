import {
  CatalogItem,
  CollectionId,
  ColorPalette,
  OwnedItem,
  Rarity,
  ShaderEffect,
} from './types';
import { getCatalogItem, RARITY_META, registerExternalCatalogItems } from './itemEngine';

export const CURIO_CABINET_SLOT_COUNT = 12;

interface CurioSeedDef {
  id: string;
  name: string;
  silhouetteName: string;
  collectionId: CollectionId;
  prefixId: string;
  prefixName: string;
  rarity: Rarity;
  baseValue: number;
  flavorNote: string;
  palette: ColorPalette;
  shader?: ShaderEffect;
  silhouetteIndex: number;
}

const RARITY_INDEX_BY_TIER: Record<Rarity, number> = {
  common: 45,
  uncommon: 64,
  rare: 80,
  epic: 91,
  mythic: 99,
};

function makePalette(
  id: string,
  name: string,
  primary: string,
  secondary: string,
  accent: string,
  highlight: string
): ColorPalette {
  return { id, name, primary, secondary, accent, highlight };
}

/**
 * 24 Adorable Wearable Animal Pet Companions (category: 'plushie')
 * Distributed across all 7 themed collections so players regularly pull cute animal pets
 * from Mystery Boxes, Collection Grabs, Thrift Shelves, Auctions, and Daily Spins.
 */
const CUTE_ANIMAL_PET_DEFS: CurioSeedDef[] = [
  // Cozy Café Pets
  {
    id: 'pet_shiba_loaf',
    name: 'Toasted Shiba Inu Pup',
    silhouetteName: 'Shiba Inu Puppy',
    collectionId: 'cozyCafe',
    prefixId: 'cozy',
    prefixName: 'Cozy',
    rarity: 'common',
    baseValue: 34,
    flavorNote: 'A plump buttered-toast Shiba puppy wearing a tiny knit bandana.',
    palette: makePalette('pet_shiba', 'Shiba Toast', '#D99152', '#FFF4E2', '#7C3E1D', '#FDE68A'),
    silhouetteIndex: 0,
  },
  {
    id: 'pet_calico_teacup',
    name: 'Calico Teacup Kitten',
    silhouetteName: 'Calico Kitten',
    collectionId: 'cozyCafe',
    prefixId: 'cozy',
    prefixName: 'Cozy',
    rarity: 'uncommon',
    baseValue: 52,
    flavorNote: 'Purring patch-spotted kitten curled up with a cream silk bow.',
    palette: makePalette('pet_calico', 'Calico Cream', '#F5E8D8', '#E07A3F', '#3A2A24', '#FDE68A'),
    silhouetteIndex: 2,
  },
  {
    id: 'pet_sleepy_capybara',
    name: 'Yuzu Bath Capybara',
    silhouetteName: 'Sleepy Capybara',
    collectionId: 'cozyCafe',
    prefixId: 'cozy',
    prefixName: 'Cozy',
    rarity: 'rare',
    baseValue: 96,
    flavorNote: 'Unbothered round capybara balancing a bright golden yuzu fruit on its head.',
    palette: makePalette('pet_capy', 'Capybara Yuzu', '#9C7354', '#F59E0B', '#4B3221', '#FEF08A'),
    silhouetteIndex: 4,
  },
  {
    id: 'pet_corgi_croissant',
    name: 'Bakery Corgi Loaf',
    silhouetteName: 'Corgi Puppy',
    collectionId: 'cozyCafe',
    prefixId: 'cozy',
    prefixName: 'Cozy',
    rarity: 'epic',
    baseValue: 185,
    flavorNote: 'Fluffy golden corgi pup with a mini felt beret and rosy cheeks.',
    palette: makePalette('pet_corgi', 'Golden Corgi', '#E69F52', '#FFFDF8', '#9A3412', '#FDE68A'),
    shader: 'gloss',
    silhouetteIndex: 0,
  },

  // Kawaii Harajuku Pets
  {
    id: 'pet_strawberry_lop',
    name: 'Strawberry Cream Lop Bunny',
    silhouetteName: 'Berry Lop Bunny',
    collectionId: 'kawaiiStreet',
    prefixId: 'sakura',
    prefixName: 'Sakura',
    rarity: 'common',
    baseValue: 36,
    flavorNote: 'Floppy-eared pink cream bunny with a tiny gingham berry bow.',
    palette: makePalette('pet_lop', 'Berry Cream', '#F9A8D4', '#FFF1F2', '#BE185D', '#FEF08A'),
    silhouetteIndex: 1,
  },
  {
    id: 'pet_pastel_axolotl',
    name: 'Bubblegum Pocket Axolotl',
    silhouetteName: 'Pastel Axolotl',
    collectionId: 'kawaiiStreet',
    prefixId: 'sakura',
    prefixName: 'Sakura',
    rarity: 'uncommon',
    baseValue: 56,
    flavorNote: 'Smiling rosy axolotl with feathery frills and sparkling star eyes.',
    palette: makePalette('pet_axolotl', 'Axolotl Rose', '#FBCFE8', '#EC4899', '#831843', '#FFFFFF'),
    shader: 'gloss',
    silhouetteIndex: 3,
  },
  {
    id: 'pet_sakura_red_panda',
    name: 'Sakura Blossom Red Panda',
    silhouetteName: 'Red Panda',
    collectionId: 'kawaiiStreet',
    prefixId: 'sakura',
    prefixName: 'Sakura',
    rarity: 'rare',
    baseValue: 105,
    flavorNote: 'Fluffy cinnamon-tail red panda tucked in cherry blossom petals.',
    palette: makePalette('pet_redpanda', 'Sakura Panda', '#C95B3C', '#FCE7F3', '#4A1F1A', '#FDE68A'),
    silhouetteIndex: 0,
  },
  {
    id: 'pet_peach_pomeranian',
    name: 'Cotton Candy Pomeranian',
    silhouetteName: 'Fluffy Pomeranian',
    collectionId: 'kawaiiStreet',
    prefixId: 'sakura',
    prefixName: 'Sakura',
    rarity: 'epic',
    baseValue: 192,
    flavorNote: 'Cloud-fluffy peach Pomeranian wearing a pearl-beaded ribbon collar.',
    palette: makePalette('pet_pom', 'Peach Fluff', '#FDBA74', '#FFF7ED', '#9A3412', '#FBCFE8'),
    shader: 'gloss',
    silhouetteIndex: 5,
  },

  // Fairycore Mushroom Pets
  {
    id: 'pet_matcha_froglet',
    name: 'Clover Cap Froglet',
    silhouetteName: 'Clover Froglet',
    collectionId: 'fairycoreMushroom',
    prefixId: 'victorianLace',
    prefixName: 'Herbarium',
    rarity: 'common',
    baseValue: 34,
    flavorNote: 'Chubby sage-green tree frog wearing a tiny dewdrop leaf hat.',
    palette: makePalette('pet_frog', 'Clover Sage', '#86EFAC', '#DCFCE7', '#166534', '#FEF08A'),
    silhouetteIndex: 3,
  },
  {
    id: 'pet_baby_hedgehog',
    name: 'Bramble Berry Hedgehog',
    silhouetteName: 'Baby Hedgehog',
    collectionId: 'fairycoreMushroom',
    prefixId: 'victorianLace',
    prefixName: 'Herbarium',
    rarity: 'uncommon',
    baseValue: 54,
    flavorNote: 'Tiny woodland hedgehog carrying miniature pressed flowers on its back.',
    palette: makePalette('pet_hedge', 'Woodland Quill', '#A78B71', '#FEF3C7', '#4A3728', '#F9A8D4'),
    silhouetteIndex: 5,
  },
  {
    id: 'pet_cinnamon_squirrel',
    name: 'Acorn Tail Squirrel',
    silhouetteName: 'Woodland Squirrel',
    collectionId: 'fairycoreMushroom',
    prefixId: 'victorianLace',
    prefixName: 'Herbarium',
    rarity: 'rare',
    baseValue: 92,
    flavorNote: 'Bushy-tailed forest squirrel hugging a glossy golden acorn.',
    palette: makePalette('pet_squirrel', 'Acorn Spice', '#B45309', '#FDE68A', '#451A03', '#FFFBEB'),
    silhouetteIndex: 1,
  },
  {
    id: 'pet_highland_calf',
    name: 'Meadow Highland Calf',
    silhouetteName: 'Fluffy Highland Cow',
    collectionId: 'fairycoreMushroom',
    prefixId: 'victorianLace',
    prefixName: 'Herbarium',
    rarity: 'epic',
    baseValue: 188,
    flavorNote: 'Shaggy ginger-haired baby Highland cow crowned with wild daisies.',
    palette: makePalette('pet_calf', 'Highland Ginger', '#C26D3D', '#FFFBEB', '#5C2C14', '#A7F3D0'),
    silhouetteIndex: 4,
  },

  // 90s Streetwear Pets
  {
    id: 'pet_pocket_hamster',
    name: 'Puff-Cheek Pocket Hamster',
    silhouetteName: 'Pocket Hamster',
    collectionId: 'nostalgia90s',
    prefixId: '90s',
    prefixName: 'Retro',
    rarity: 'common',
    baseValue: 35,
    flavorNote: 'Round golden hamster with puffed cheeks and tiny retro star shades.',
    palette: makePalette('pet_hamster', 'Hamster Gold', '#FCD34D', '#FFFBEB', '#92400E', '#38BDF8'),
    silhouetteIndex: 5,
  },
  {
    id: 'pet_honey_duckling',
    name: 'Rainboot Honey Duckling',
    silhouetteName: 'Baby Duckling',
    collectionId: 'nostalgia90s',
    prefixId: '90s',
    prefixName: 'Retro',
    rarity: 'uncommon',
    baseValue: 50,
    flavorNote: 'Fluffy lemon-yellow duckling wearing tiny sky-blue striped socks.',
    palette: makePalette('pet_duck', 'Honey Duck', '#FDE047', '#38BDF8', '#CA8A04', '#FFFFFF'),
    silhouetteIndex: 3,
  },
  {
    id: 'pet_velvet_ferret',
    name: 'Noodle Scarf Baby Ferret',
    silhouetteName: 'Baby Ferret',
    collectionId: 'nostalgia90s',
    prefixId: '90s',
    prefixName: 'Retro',
    rarity: 'rare',
    baseValue: 98,
    flavorNote: 'Long velvety cream ferret sporting a bright checkerboard neckerchief.',
    palette: makePalette('pet_ferret', 'Cream Ferret', '#F3E8D2', '#2EC4B6', '#3F2E21', '#F472B6'),
    silhouetteIndex: 2,
  },

  // Space Age Pop Pets
  {
    id: 'pet_cloud_alpaca',
    name: 'Nebula Cloud Alpaca',
    silhouetteName: 'Fluffy Alpaca',
    collectionId: 'spaceAge',
    prefixId: 'astroHolo',
    prefixName: 'Astro',
    rarity: 'uncommon',
    baseValue: 62,
    flavorNote: 'Iridescent lavender wool alpaca twinkling with tiny star charms.',
    palette: makePalette('pet_alpaca', 'Nebula Wool', '#DDD6FE', '#38BDF8', '#4C1D95', '#FEF08A'),
    shader: 'holographic',
    silhouetteIndex: 5,
  },
  {
    id: 'pet_starry_otter',
    name: 'Orbit Pearl Sea Otter',
    silhouetteName: 'Baby Otter',
    collectionId: 'spaceAge',
    prefixId: 'astroHolo',
    prefixName: 'Astro',
    rarity: 'rare',
    baseValue: 112,
    flavorNote: 'Smiling baby sea otter cradling a glowing holographic pearl.',
    palette: makePalette('pet_otter', 'Starry Otter', '#8D7B70', '#BAE6FD', '#1E3A8A', '#FDE047'),
    shader: 'holographic',
    silhouetteIndex: 4,
  },
  {
    id: 'pet_koi_dragonling',
    name: 'Celestial Koi Dragonling',
    silhouetteName: 'Koi Dragon Pet',
    collectionId: 'spaceAge',
    prefixId: 'astroHolo',
    prefixName: 'Astro',
    rarity: 'mythic',
    baseValue: 420,
    flavorNote: 'Tiny shimmering koi-finned dragon companion trailing stardust sparkles.',
    palette: makePalette('pet_koi', 'Celestial Koi', '#38BDF8', '#F472B6', '#1E1B4B', '#FDE047'),
    shader: 'holographic',
    silhouetteIndex: 3,
  },

  // Witchy Twilight Pets
  {
    id: 'pet_moonbeam_moth',
    name: 'Luna Silk Plush Moth',
    silhouetteName: 'Luna Moth Pet',
    collectionId: 'witchyThrift',
    prefixId: 'haunted',
    prefixName: 'Twilight',
    rarity: 'uncommon',
    baseValue: 64,
    flavorNote: 'Fuzzy mint-and-violet luna moth with embroidered crescent wings.',
    palette: makePalette('pet_moth', 'Luna Silk', '#A7F3D0', '#C4B5FD', '#3B0764', '#FEF08A'),
    shader: 'spookyMist',
    silhouetteIndex: 1,
  },
  {
    id: 'pet_starlight_owl',
    name: 'Starlight Barn Owlet',
    silhouetteName: 'Baby Owl',
    collectionId: 'witchyThrift',
    prefixId: 'haunted',
    prefixName: 'Twilight',
    rarity: 'rare',
    baseValue: 115,
    flavorNote: 'Heart-faced snowy owlet wearing a tiny brass astrolabe charm.',
    palette: makePalette('pet_owl', 'Starlight Owl', '#F8FAFC', '#C084FC', '#312E81', '#FBBF24'),
    shader: 'spookyMist',
    silhouetteIndex: 2,
  },
  {
    id: 'pet_teacup_fennec',
    name: 'Amethyst Fennec Fox',
    silhouetteName: 'Fennec Fox',
    collectionId: 'witchyThrift',
    prefixId: 'haunted',
    prefixName: 'Twilight',
    rarity: 'epic',
    baseValue: 215,
    flavorNote: 'Big-eared velvet fennec fox with glowing violet eyes and star bell.',
    palette: makePalette('pet_fennec', 'Twilight Fennec', '#E9D5FF', '#FDE68A', '#581C87', '#F472B6'),
    shader: 'spookyMist',
    silhouetteIndex: 1,
  },

  // Grand Couture Pets
  {
    id: 'pet_persian_snow_kitty',
    name: 'Chantilly Snow Persian',
    silhouetteName: 'Persian Kitten',
    collectionId: 'grandCouture',
    prefixId: 'porcelain',
    prefixName: 'Porcelain',
    rarity: 'rare',
    baseValue: 130,
    flavorNote: 'Silky white Persian kitten draped in a sapphire silk bow and pearl.',
    palette: makePalette('pet_persian', 'Royal Persian', '#FFFDFB', '#60A5FA', '#1E3A8A', '#FDE047'),
    shader: 'gloss',
    silhouetteIndex: 2,
  },
  {
    id: 'pet_velvet_swan_chick',
    name: 'Gilded Cygnet Swan',
    silhouetteName: 'Baby Swan',
    collectionId: 'grandCouture',
    prefixId: 'gilded',
    prefixName: 'Gilded',
    rarity: 'epic',
    baseValue: 245,
    flavorNote: 'Fluffy pearl-white baby swan wearing a miniature 24K filigree crown.',
    palette: makePalette('pet_swan', 'Gilded Cygnet', '#FFFBEB', '#FBBF24', '#78350F', '#FBCFE8'),
    shader: 'goldLeaf',
    silhouetteIndex: 5,
  },
  {
    id: 'pet_crystal_kitsune',
    name: 'Imperial Crystal Kitsune',
    silhouetteName: 'Nine-Tail Kitsune',
    collectionId: 'grandCouture',
    prefixId: 'gilded',
    prefixName: 'Gilded',
    rarity: 'mythic',
    baseValue: 490,
    flavorNote: 'Luminous porcelain-and-gold spirit fox pup with shimmering silk tails.',
    palette: makePalette('pet_kitsune', 'Imperial Kitsune', '#FFF7ED', '#F59E0B', '#9D174D', '#FDE047'),
    shader: 'goldLeaf',
    silhouetteIndex: 1,
  },
];

/**
 * 28 Non-Wearable Collectible Curio Trinkets (category: 'trinket', isDisplayOnly: true)
 * Cannot be worn on the avatar — designed to be collected & displayed in the Curio Cabinet
 * where they grant passive Rare Luck % and Coin Value % buffs!
 */
const COLLECTIBLE_TRINKET_DEFS: CurioSeedDef[] = [
  // Fairycore Mushroom Trinkets
  {
    id: 'trinket_toadstool_terrarium',
    name: 'Mossy Toadstool Terrarium',
    silhouetteName: 'Glass Terrarium',
    collectionId: 'fairycoreMushroom',
    prefixId: 'victorianLace',
    prefixName: 'Herbarium',
    rarity: 'common',
    baseValue: 32,
    flavorNote: 'A corked glass cloche holding glowing miniature red mushrooms and velvet moss.',
    palette: makePalette('trk_terrarium', 'Moss Glass', '#86EFAC', '#EF4444', '#14532D', '#FEF3C7'),
    silhouetteIndex: 0,
  },
  {
    id: 'trinket_dewdrop_vial',
    name: 'Fairy Dewdrop Elixir Vial',
    silhouetteName: 'Crystal Bottle',
    collectionId: 'fairycoreMushroom',
    prefixId: 'victorianLace',
    prefixName: 'Herbarium',
    rarity: 'uncommon',
    baseValue: 54,
    flavorNote: 'Faceted teardrop bottle filled with shimmering morning dew and pressed petals.',
    palette: makePalette('trk_dewdrop', 'Dewdrop Glass', '#BAE6FD', '#A7F3D0', '#0F766E', '#FFFFFF'),
    shader: 'gloss',
    silhouetteIndex: 1,
  },
  {
    id: 'trinket_acorn_locket_box',
    name: 'Carved Woodland Acorn Box',
    silhouetteName: 'Trinket Box',
    collectionId: 'fairycoreMushroom',
    prefixId: 'victorianLace',
    prefixName: 'Herbarium',
    rarity: 'rare',
    baseValue: 95,
    flavorNote: 'Tiny hinged walnut trinket box lined in emerald silk with brass leaf hinges.',
    palette: makePalette('trk_acorn', 'Woodland Brass', '#92400E', '#10B981', '#451A03', '#FDE68A'),
    silhouetteIndex: 2,
  },
  {
    id: 'trinket_firefly_lantern',
    name: 'Enchanted Firefly Bell Jar',
    silhouetteName: 'Lantern Curio',
    collectionId: 'fairycoreMushroom',
    prefixId: 'stainedGlass',
    prefixName: 'Tiffany',
    rarity: 'epic',
    baseValue: 185,
    flavorNote: 'Filigree brass miniature lantern glowing softly with golden meadow fireflies.',
    palette: makePalette('trk_firefly', 'Firefly Gold', '#FDE047', '#34D399', '#78350F', '#FFFBEB'),
    shader: 'goldLeaf',
    silhouetteIndex: 3,
  },

  // Cozy Café Trinkets
  {
    id: 'trinket_porcelain_espresso',
    name: 'Rosebud Porcelain Teacup',
    silhouetteName: 'Porcelain Teacup',
    collectionId: 'cozyCafe',
    prefixId: 'porcelain',
    prefixName: 'Porcelain',
    rarity: 'common',
    baseValue: 30,
    flavorNote: 'Hand-painted bone china teacup and saucer rimmed with fine gold filigree.',
    palette: makePalette('trk_teacup', 'Rose China', '#FFFDFB', '#F472B6', '#831843', '#FBBF24'),
    silhouetteIndex: 4,
  },
  {
    id: 'trinket_bakery_bell',
    name: 'Antique Brass Bakery Bell',
    silhouetteName: 'Brass Bell',
    collectionId: 'cozyCafe',
    prefixId: 'cozy',
    prefixName: 'Cozy',
    rarity: 'uncommon',
    baseValue: 48,
    flavorNote: 'Polished vintage counter bell with a warm chime and carved rosewood base.',
    palette: makePalette('trk_bell', 'Warm Brass', '#F59E0B', '#78350F', '#451A03', '#FEF3C7'),
    silhouetteIndex: 5,
  },
  {
    id: 'trinket_clover_paperweight',
    name: 'Pressed Clover Glass Dome',
    silhouetteName: 'Glass Paperweight',
    collectionId: 'cozyCafe',
    prefixId: 'victorianLace',
    prefixName: 'Herbarium',
    rarity: 'rare',
    baseValue: 88,
    flavorNote: 'Heavy blown-glass dome preserving a lucky four-leaf clover and gold flecks.',
    palette: makePalette('trk_clover', 'Clover Dome', '#D1FAE5', '#059669', '#064E3B', '#FDE047'),
    shader: 'gloss',
    silhouetteIndex: 0,
  },
  {
    id: 'trinket_honey_apothecary',
    name: 'Cinnamon Honey Dipper Jar',
    silhouetteName: 'Honey Jar',
    collectionId: 'cozyCafe',
    prefixId: 'cozy',
    prefixName: 'Cozy',
    rarity: 'epic',
    baseValue: 168,
    flavorNote: 'Hexagonal amber glass jar tied with wax twine and a miniature wooden dipper.',
    palette: makePalette('trk_honey', 'Amber Honey', '#FBBF24', '#D97706', '#78350F', '#FFFBEB'),
    shader: 'gloss',
    silhouetteIndex: 1,
  },

  // 90s Streetwear Trinkets
  {
    id: 'trinket_pixel_pet_charm',
    name: 'Retro Pocket Pet Keychain',
    silhouetteName: 'Retro Gadget',
    collectionId: 'nostalgia90s',
    prefixId: '90s',
    prefixName: 'Retro',
    rarity: 'common',
    baseValue: 34,
    flavorNote: 'Translucent teal egg-shaped pocket digital pet on a beaded ball chain.',
    palette: makePalette('trk_pixelpet', '90s Teal', '#2EC4B6', '#FDE047', '#0F766E', '#F472B6'),
    silhouetteIndex: 2,
  },
  {
    id: 'trinket_crystal_cassette',
    name: 'Glitter Mixtape Cassette',
    silhouetteName: 'Vintage Cassette',
    collectionId: 'nostalgia90s',
    prefixId: '90s',
    prefixName: 'Retro',
    rarity: 'uncommon',
    baseValue: 52,
    flavorNote: 'Clear sparkle-shell mixtape labeled "Boutique Beats Vol. 1" in neon ink.',
    palette: makePalette('trk_cassette', 'Sparkle Tape', '#F472B6', '#38BDF8', '#4C1D95', '#FEF08A'),
    shader: 'gloss',
    silhouetteIndex: 3,
  },
  {
    id: 'trinket_holo_lava_lamp',
    name: 'Miniature Prism Lava Lamp',
    silhouetteName: 'Mini Lava Lamp',
    collectionId: 'nostalgia90s',
    prefixId: 'astroHolo',
    prefixName: 'Holo',
    rarity: 'rare',
    baseValue: 96,
    flavorNote: 'Tabletop chrome-base lava lamp floating rosy-magenta wax bubbles.',
    palette: makePalette('trk_lava', 'Prism Lava', '#EC4899', '#A855F7', '#1E1B4B', '#FDE047'),
    shader: 'holographic',
    silhouetteIndex: 1,
  },
  {
    id: 'trinket_neon_skate_figurine',
    name: 'Ceramic Roller-Skate Trophy',
    silhouetteName: 'Ceramic Figurine',
    collectionId: 'nostalgia90s',
    prefixId: '90s',
    prefixName: 'Retro',
    rarity: 'epic',
    baseValue: 176,
    flavorNote: 'Glazed porcelain quad roller skate accented with 90s pastel pom-poms.',
    palette: makePalette('trk_skate', 'Retro Skate', '#38BDF8', '#F472B6', '#1E3A8A', '#FDE047'),
    shader: 'gloss',
    silhouetteIndex: 4,
  },

  // Kawaii Harajuku Trinkets
  {
    id: 'trinket_origami_crane_jar',
    name: 'Wishing Paper Crane Jar',
    silhouetteName: 'Wish Jar',
    collectionId: 'kawaiiStreet',
    prefixId: 'sakura',
    prefixName: 'Sakura',
    rarity: 'common',
    baseValue: 33,
    flavorNote: 'Ribbon-tied glass jar brimming with tiny folded pastel origami stars and cranes.',
    palette: makePalette('trk_crane', 'Origami Pastel', '#FBCFE8', '#BAE6FD', '#9D174D', '#FEF08A'),
    silhouetteIndex: 1,
  },
  {
    id: 'trinket_maneki_neko',
    name: 'Pastel Lucky Beckoning Cat',
    silhouetteName: 'Porcelain Cat',
    collectionId: 'kawaiiStreet',
    prefixId: 'sakura',
    prefixName: 'Sakura',
    rarity: 'uncommon',
    baseValue: 58,
    flavorNote: 'Glossy glazed lucky cat figurine holding a tiny golden coin with cherry blossoms.',
    palette: makePalette('trk_neko', 'Lucky Sakura', '#FFFDFB', '#F472B6', '#B45309', '#FDE047'),
    shader: 'gloss',
    silhouetteIndex: 5,
  },
  {
    id: 'trinket_sakura_snowglobe',
    name: 'Sakura Shrine Snowglobe',
    silhouetteName: 'Crystal Snowglobe',
    collectionId: 'kawaiiStreet',
    prefixId: 'sakura',
    prefixName: 'Sakura',
    rarity: 'rare',
    baseValue: 108,
    flavorNote: 'Hand-blown snowglobe swirling pearlescent pink cherry blossom petals.',
    palette: makePalette('trk_snowglobe', 'Sakura Globe', '#F9A8D4', '#FFF1F2', '#9D174D', '#FDE047'),
    shader: 'gloss',
    silhouetteIndex: 0,
  },
  {
    id: 'trinket_strawberry_music_box',
    name: 'Strawberry Parfait Music Box',
    silhouetteName: 'Music Box',
    collectionId: 'kawaiiStreet',
    prefixId: 'sakura',
    prefixName: 'Sakura',
    rarity: 'epic',
    baseValue: 195,
    flavorNote: 'Wind-up enamel cake music box playing a delicate lullaby on brass chimes.',
    palette: makePalette('trk_musicbox', 'Berry Enamel', '#FB7185', '#FFFDF8', '#881337', '#FDE047'),
    shader: 'gloss',
    silhouetteIndex: 2,
  },

  // Space Age Pop Trinkets
  {
    id: 'trinket_bottled_starlight',
    name: 'Bottled Nebula Starlight',
    silhouetteName: 'Starlight Vial',
    collectionId: 'spaceAge',
    prefixId: 'astroHolo',
    prefixName: 'Astro',
    rarity: 'common',
    baseValue: 38,
    flavorNote: 'Swirling cobalt-and-violet galaxy dust sealed inside a star-stoppered vial.',
    palette: makePalette('trk_nebula', 'Nebula Glass', '#6366F1', '#38BDF8', '#1E1B4B', '#FDE047'),
    shader: 'holographic',
    silhouetteIndex: 1,
  },
  {
    id: 'trinket_chrome_rocket_globe',
    name: 'Retro Chrome Rocket Globe',
    silhouetteName: 'Rocket Snowglobe',
    collectionId: 'spaceAge',
    prefixId: 'astroHolo',
    prefixName: 'Astro',
    rarity: 'uncommon',
    baseValue: 64,
    flavorNote: 'Silver rocket ship soaring through sparkling glitter stars inside a dome.',
    palette: makePalette('trk_rocket', 'Astro Chrome', '#E2E8F0', '#38BDF8', '#1E293B', '#F472B6'),
    shader: 'holographic',
    silhouetteIndex: 0,
  },
  {
    id: 'trinket_saturn_orrery',
    name: 'Miniature Saturn Brass Orrery',
    silhouetteName: 'Planet Orrery',
    collectionId: 'spaceAge',
    prefixId: 'astroHolo',
    prefixName: 'Astro',
    rarity: 'rare',
    baseValue: 118,
    flavorNote: 'Spinning jewel-ringed tabletop planetarium model with tiny pearl moons.',
    palette: makePalette('trk_orrery', 'Saturn Brass', '#FBBF24', '#38BDF8', '#312E81', '#FFFFFF'),
    shader: 'goldLeaf',
    silhouetteIndex: 5,
  },
  {
    id: 'trinket_moon_astrolabe',
    name: 'Celestial Moon-Phase Astrolabe',
    silhouetteName: 'Brass Astrolabe',
    collectionId: 'spaceAge',
    prefixId: 'astroHolo',
    prefixName: 'Astro',
    rarity: 'mythic',
    baseValue: 410,
    flavorNote: 'Precision golden celestial sphere engraved with star charts and opals.',
    palette: makePalette('trk_astro', 'Opal Gold', '#FDE047', '#A78BFA', '#1E1B4B', '#38BDF8'),
    shader: 'holographic',
    silhouetteIndex: 5,
  },

  // Witchy Twilight Trinkets
  {
    id: 'trinket_spell_perfume',
    name: 'Amethyst Moon Perfume Flacon',
    silhouetteName: 'Perfume Bottle',
    collectionId: 'witchyThrift',
    prefixId: 'haunted',
    prefixName: 'Twilight',
    rarity: 'common',
    baseValue: 36,
    flavorNote: 'Carved violet crystal atomizer topped with a vintage silk tassel bulb.',
    palette: makePalette('trk_perfume', 'Amethyst Glass', '#C084FC', '#F472B6', '#3B0764', '#FEF08A'),
    shader: 'gloss',
    silhouetteIndex: 1,
  },
  {
    id: 'trinket_wax_grimoire',
    name: 'Velvet Pocket Spellbook',
    silhouetteName: 'Mini Grimoire',
    collectionId: 'witchyThrift',
    prefixId: 'haunted',
    prefixName: 'Twilight',
    rarity: 'uncommon',
    baseValue: 62,
    flavorNote: 'Plum velvet miniature ledger clasped with a tiny brass crescent moon lock.',
    palette: makePalette('trk_grimoire', 'Plum Velvet', '#7E22CE', '#FBBF24', '#2E1065', '#FDE68A'),
    silhouetteIndex: 2,
  },
  {
    id: 'trinket_moth_specimen_dome',
    name: 'Gilded Luna Moth Dome',
    silhouetteName: 'Glass Cloche',
    collectionId: 'witchyThrift',
    prefixId: 'stainedGlass',
    prefixName: 'Tiffany',
    rarity: 'rare',
    baseValue: 112,
    flavorNote: 'Museum glass dome displaying a stained-glass luna moth perched on quartz.',
    palette: makePalette('trk_mothdome', 'Quartz Moth', '#A7F3D0', '#C084FC', '#1E1B4B', '#FDE047'),
    shader: 'spookyMist',
    silhouetteIndex: 0,
  },
  {
    id: 'trinket_claw_crystal_ball',
    name: 'Starlight Claw Crystal Orb',
    silhouetteName: 'Crystal Ball',
    collectionId: 'witchyThrift',
    prefixId: 'haunted',
    prefixName: 'Twilight',
    rarity: 'epic',
    baseValue: 210,
    flavorNote: 'Luminous opal-mist crystal sphere resting on an ornate antique brass stand.',
    palette: makePalette('trk_orb', 'Opal Twilight', '#E9D5FF', '#818CF8', '#312E81', '#FEF08A'),
    shader: 'spookyMist',
    silhouetteIndex: 0,
  },

  // Grand Couture Trinkets
  {
    id: 'trinket_ming_mini_vase',
    name: 'Ming Cobalt Miniature Vase',
    silhouetteName: 'Porcelain Vase',
    collectionId: 'grandCouture',
    prefixId: 'porcelain',
    prefixName: 'Porcelain',
    rarity: 'rare',
    baseValue: 125,
    flavorNote: 'Delicate hand-glazed blue-and-white porcelain ginger jar with lotus art.',
    palette: makePalette('trk_vase', 'Ming Cobalt', '#F8FAFC', '#1D4ED8', '#1E3A8A', '#93C5FD'),
    shader: 'gloss',
    silhouetteIndex: 4,
  },
  {
    id: 'trinket_diamond_swan_flacon',
    name: 'Crystal Swan Perfume Flacon',
    silhouetteName: 'Swan Flacon',
    collectionId: 'grandCouture',
    prefixId: 'gilded',
    prefixName: 'Gilded',
    rarity: 'epic',
    baseValue: 240,
    flavorNote: 'Sculpted crystal swan couture bottle crowned with a jeweled stopper.',
    palette: makePalette('trk_swanflacon', 'Crystal Swan', '#F8FAFC', '#FBBF24', '#64748B', '#FBCFE8'),
    shader: 'gloss',
    silhouetteIndex: 4,
  },
  {
    id: 'trinket_faberge_egg',
    name: 'Imperial Enamel Keepsake Egg',
    silhouetteName: 'Jeweled Egg',
    collectionId: 'grandCouture',
    prefixId: 'gilded',
    prefixName: 'Gilded',
    rarity: 'mythic',
    baseValue: 460,
    flavorNote: 'Royal rose-enamel jeweled egg inlaid with pearls and golden latticework.',
    palette: makePalette('trk_faberge', 'Imperial Egg', '#E11D48', '#FBBF24', '#4C0519', '#FFFBEB'),
    shader: 'goldLeaf',
    silhouetteIndex: 3,
  },
  {
    id: 'trinket_golden_carousel',
    name: '24K Grand Carousel Music Box',
    silhouetteName: 'Carousel Music Box',
    collectionId: 'grandCouture',
    prefixId: 'gilded',
    prefixName: 'Gilded',
    rarity: 'mythic',
    baseValue: 520,
    flavorNote: 'Revolving miniature golden carousel with pearl-dappled steeds and jewel canopy.',
    palette: makePalette('trk_carousel', '24K Carousel', '#F59E0B', '#FFFBEB', '#78350F', '#F472B6'),
    shader: 'goldLeaf',
    silhouetteIndex: 5,
  },
];

function buildCurioItem(def: CurioSeedDef, category: 'plushie' | 'trinket'): CatalogItem {
  const scale = RARITY_META[def.rarity].statScale;
  const isTrinket = category === 'trinket';
  return {
    catalogId: def.id,
    name: def.name,
    category,
    silhouetteIndex: def.silhouetteIndex,
    silhouetteName: def.silhouetteName,
    prefixId: def.prefixId,
    prefixName: def.prefixName,
    rarity: def.rarity,
    rarityIndex: RARITY_INDEX_BY_TIER[def.rarity],
    weightLbs: isTrinket ? 0.4 : 0.6,
    baseValue: def.baseValue,
    palette: def.palette,
    pattern: 'solid',
    sticker: isTrinket ? 'star' : 'paw',
    shader: def.shader ?? 'none',
    collectionId: def.collectionId,
    flavorNote: def.flavorNote,
    isDisplayOnly: isTrinket,
    stats: {
      stylePower: isTrinket ? 0 : Math.round(9 * scale),
      luckBonus: Number(((isTrinket ? 1.5 : 0.8) * scale).toFixed(1)),
      charmBonus: Math.round((isTrinket ? 1.5 : 2) * scale),
      coinBonus: Math.round((isTrinket ? 3 : 2) * scale),
      peekBonus: def.rarity === 'mythic' ? 1 : 0,
    },
  };
}

let curioRegistered = false;

export function ensureCurioCatalogRegistered(): number {
  if (curioRegistered) return 0;
  curioRegistered = true;
  const items: CatalogItem[] = [
    ...CUTE_ANIMAL_PET_DEFS.map((d) => buildCurioItem(d, 'plushie')),
    ...COLLECTIBLE_TRINKET_DEFS.map((d) => buildCurioItem(d, 'trinket')),
  ];
  return registerExternalCatalogItems(items);
}

export interface CurioCabinetBonusSummary {
  displayedCount: number;
  trinketCount: number;
  petCount: number;
  curatorScore: number;
  luckBonusPct: number;
  coinBonusPct: number;
}

const RARITY_CABINET_SCORE: Record<Rarity, number> = {
  common: 10,
  uncommon: 20,
  rare: 38,
  epic: 70,
  mythic: 140,
};

const RARITY_CABINET_LUCK: Record<Rarity, number> = {
  common: 0.4,
  uncommon: 0.8,
  rare: 1.4,
  epic: 2.2,
  mythic: 3.6,
};

const RARITY_CABINET_COINS: Record<Rarity, number> = {
  common: 1,
  uncommon: 2,
  rare: 3,
  epic: 5,
  mythic: 8,
};

export function computeCurioCabinetBonuses(
  slots: (string | null)[] | undefined,
  inventory: OwnedItem[]
): CurioCabinetBonusSummary {
  if (!slots || slots.length === 0) {
    return {
      displayedCount: 0,
      trinketCount: 0,
      petCount: 0,
      curatorScore: 0,
      luckBonusPct: 0,
      coinBonusPct: 0,
    };
  }
  const byId = new Map<string, OwnedItem>();
  for (const it of inventory) byId.set(it.instanceId, it);

  let displayedCount = 0;
  let trinketCount = 0;
  let petCount = 0;
  let curatorScore = 0;
  let luck = 0;
  let coins = 0;
  const seenCatalog = new Set<string>();

  for (const instId of slots) {
    if (!instId) continue;
    const owned = byId.get(instId);
    if (!owned) continue;
    const cat = getCatalogItem(owned.catalogId);
    displayedCount += 1;
    const isTrinket = cat.category === 'trinket' || Boolean(cat.isDisplayOnly);
    const isPet = cat.category === 'plushie';
    if (isTrinket) trinketCount += 1;
    if (isPet) petCount += 1;

    // Trinkets shine brightest in the Curio Cabinet (1.5x prestige); duplicate copies give 0.5x
    const uniqueMult = seenCatalog.has(cat.catalogId) ? 0.5 : 1;
    seenCatalog.add(cat.catalogId);
    const kindMult = isTrinket ? 1.5 : isPet ? 1.25 : 1;

    curatorScore += Math.round(RARITY_CABINET_SCORE[cat.rarity] * kindMult * uniqueMult);
    luck += RARITY_CABINET_LUCK[cat.rarity] * kindMult * uniqueMult;
    coins += RARITY_CABINET_COINS[cat.rarity] * kindMult * uniqueMult;
  }

  return {
    displayedCount,
    trinketCount,
    petCount,
    curatorScore,
    luckBonusPct: Number(Math.min(35, luck).toFixed(1)),
    coinBonusPct: Math.min(60, Math.round(coins)),
  };
}
