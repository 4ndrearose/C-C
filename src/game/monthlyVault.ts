import { registerExternalCatalogItems } from './itemEngine';
import {
  CatalogItem,
  CollectionId,
  ColorPalette,
  ItemCategory,
  ItemProvenance,
  OwnedItem,
  PatternType,
  Rarity,
  ShaderEffect,
  SourceItemRarity,
  VaultAcquisitionSource,
} from './types';

export interface MonthlyVaultCapsule {
  month: number; // 1 = Jan .. 12 = Dec
  monthName: string;
  shortMonth: string;
  year: number;
  title: string;
  wingTitle: string;
  subtitle: string;
  accentColor: string;
  secondaryColor: string;
  collectionId: CollectionId;
  palette: ColorPalette;
  bannerGradient: string;
  bannerImage?: string;
  boxImage?: string;
  items: CatalogItem[];
}

export const MONTHLY_DROP_RATES: Record<Rarity, number> = {
  mythic: 0.06,
  epic: 0.16,
  rare: 0.28,
  uncommon: 0.28,
  common: 0.22,
};

interface RawMonthlySpec {
  month: number;
  monthName: string;
  shortMonth: string;
  title: string;
  wingTitle: string;
  subtitle: string;
  accentColor: string;
  secondaryColor: string;
  collectionId: CollectionId;
  palette: ColorPalette;
  bannerGradient: string;
  bannerImage?: string;
  boxImage?: string;
  items: {
    name: string;
    category: ItemCategory;
    rarity: Rarity;
    sourceRarity?: SourceItemRarity;
    silhouetteIndex: number;
    pattern: PatternType;
    shader: ShaderEffect;
    flavorNote: string;
    palette?: ColorPalette;
  }[];
}

const CURRENT_YEAR = new Date().getFullYear();

const RAW_MONTHLY_CAPSULES: RawMonthlySpec[] = [
  {
    month: 1,
    monthName: 'January',
    shortMonth: 'JAN',
    title: 'January Cyber-Lunar Drop',
    wingTitle: 'January Cyber-Lunar Wing',
    subtitle: 'Holographic crescent techwear, cryo-silk pleats & neo-shrine chimes.',
    accentColor: '#38BDF8',
    secondaryColor: '#818CF8',
    collectionId: 'spaceAge',
    palette: { id: 'mv_jan', name: 'Cyber Lunar', primary: '#1E293B', secondary: '#38BDF8', accent: '#A855F7', highlight: '#E0F2FE' },
    bannerGradient: 'linear-gradient(135deg, #0F172A 0%, #1E1B4B 52%, #0369A1 100%)',
    items: [
      { name: 'Cyber-Lunar Orbit Halo', category: 'aura', rarity: 'mythic', sourceRarity: 'mythical', silhouetteIndex: 3, pattern: 'stars', shader: 'holographic', flavorNote: 'Signature January Mythical Aura: orbiting neon-jade moons.' },
      { name: 'Cryo-Kitsune Crown Mask', category: 'hat', rarity: 'epic', sourceRarity: 'legendary', silhouetteIndex: 4, pattern: 'swirl', shader: 'holographic', flavorNote: 'Legendary January archival headpiece with prism filigree.' },
      { name: 'Lunar Pulse Holo Trench', category: 'top', rarity: 'epic', sourceRarity: 'legendary', silhouetteIndex: 4, pattern: 'stripes', shader: 'holographic', flavorNote: 'Legendary high-collar metallic overcoat from Shibuya Vault.' },
      { name: 'Zero-G Prism Visor', category: 'eyewear', rarity: 'rare', silhouetteIndex: 3, pattern: 'solid', shader: 'gloss', flavorNote: 'Mirror-coated cyan lens calibrated for midnight arcades.' },
      { name: 'Eclipse Pleated Tech Skirt', category: 'bottom', rarity: 'rare', silhouetteIndex: 0, pattern: 'checker', shader: 'gloss', flavorNote: 'Reflective seam pleats stitched with silver wire.' },
      { name: 'Moonbeam Platform Stompers', category: 'shoes', rarity: 'rare', silhouetteIndex: 0, pattern: 'solid', shader: 'gloss', flavorNote: 'Chunky translucent sole with icy LED trim.' },
      { name: 'Orbital Starlight Ita-Bag', category: 'bag', rarity: 'uncommon', silhouetteIndex: 4, pattern: 'stars', shader: 'gloss', flavorNote: 'Clear display window framed in brushed titanium.' },
      { name: 'Silver Crescent Choker', category: 'jewelry', rarity: 'uncommon', silhouetteIndex: 0, pattern: 'solid', shader: 'goldLeaf', flavorNote: 'Minimalist lunar pendant on braided steel cord.' },
      { name: 'Holo-Bunny Pocket Companion', category: 'plushie', rarity: 'uncommon', silhouetteIndex: 1, pattern: 'dots', shader: 'holographic', flavorNote: 'Iridescent vinyl plush clipped to tech straps.' },
      { name: 'Frost-Byte Ribbed Knit', category: 'top', rarity: 'common', silhouetteIndex: 0, pattern: 'stripes', shader: 'none', flavorNote: 'Cool glacier-blue layering sweater.' },
      { name: 'Midnight Cargo Joggers', category: 'bottom', rarity: 'common', silhouetteIndex: 1, pattern: 'solid', shader: 'none', flavorNote: 'Utility straps with subtle ice-blue eyelets.' },
      { name: 'Neon-Piped Hi-Tops', category: 'shoes', rarity: 'common', silhouetteIndex: 1, pattern: 'stripes', shader: 'none', flavorNote: 'Everyday street sneakers from the January drop.' },
    ],
  },
  {
    month: 2,
    monthName: 'February',
    shortMonth: 'FEB',
    title: 'February Crimson Velvet Drop',
    wingTitle: 'February Crimson Velvet Wing',
    subtitle: 'Heart-cut garnet couture, candlelit lace & rococo ruby lockets.',
    accentColor: '#E11D48',
    secondaryColor: '#FB7185',
    collectionId: 'witchyThrift',
    palette: { id: 'mv_feb', name: 'Crimson Velvet', primary: '#881337', secondary: '#FB7185', accent: '#FBBF24', highlight: '#FFE4E6' },
    bannerGradient: 'linear-gradient(135deg, #2D0A18 0%, #701A36 52%, #BE123C 100%)',
    items: [
      { name: 'Seraphim Rose-Petal Aura', category: 'aura', rarity: 'mythic', sourceRarity: 'mythical', silhouetteIndex: 0, pattern: 'botanical', shader: 'goldLeaf', flavorNote: 'Signature February Mythical Aura: drifting gilded crimson petals.' },
      { name: 'Sovereign Heart Velvet Crown', category: 'hat', rarity: 'epic', sourceRarity: 'legendary', silhouetteIndex: 4, pattern: 'swirl', shader: 'goldLeaf', flavorNote: 'Legendary garnet velvet coronet studded with rose pearls.' },
      { name: 'Bordeaux Corset Opera Coat', category: 'top', rarity: 'epic', sourceRarity: 'legendary', silhouetteIndex: 4, pattern: 'botanical', shader: 'gloss', flavorNote: 'Legendary tailored evening coat lined in blush silk.' },
      { name: 'Ruby Heart-Cut Shades', category: 'eyewear', rarity: 'rare', silhouetteIndex: 0, pattern: 'solid', shader: 'gloss', flavorNote: 'Translucent cherry-glass lenses in gold filigree.' },
      { name: 'Chantilly Tiered Ruffle Skirt', category: 'bottom', rarity: 'rare', silhouetteIndex: 5, pattern: 'dots', shader: 'none', flavorNote: 'Triple-layered lace hem with satin corset lacing.' },
      { name: 'Velvet Ribbon Mary Janes', category: 'shoes', rarity: 'rare', silhouetteIndex: 2, pattern: 'solid', shader: 'gloss', flavorNote: 'Glossy patent crimson pumps with ankle ribbons.' },
      { name: 'Quilted Heart Crossbody', category: 'bag', rarity: 'uncommon', silhouetteIndex: 1, pattern: 'dots', shader: 'gloss', flavorNote: 'Gold-chain valentine purse with lock clasp.' },
      { name: 'Heirloom Garnet Locket', category: 'jewelry', rarity: 'uncommon', silhouetteIndex: 4, pattern: 'solid', shader: 'goldLeaf', flavorNote: 'Engraved miniature heart locket on velvet ribbon.' },
      { name: 'Rose-Quartz Teddy Plush', category: 'plushie', rarity: 'uncommon', silhouetteIndex: 0, pattern: 'solid', shader: 'none', flavorNote: 'Satin-bowed boutique bear from February Salon.' },
      { name: 'Blush Lace Puff Blouse', category: 'top', rarity: 'common', silhouetteIndex: 5, pattern: 'botanical', shader: 'none', flavorNote: 'Soft romantic blouse with pearl buttons.' },
      { name: 'Burgundy Pleated Mini', category: 'bottom', rarity: 'common', silhouetteIndex: 0, pattern: 'solid', shader: 'none', flavorNote: 'Crisp velvet-touch skirt in deep merlot.' },
      { name: 'Cherry-Bow Silk Headband', category: 'hat', rarity: 'common', silhouetteIndex: 5, pattern: 'dots', shader: 'none', flavorNote: 'Sweet satin headband with double loops.' },
    ],
  },
  {
    month: 3,
    monthName: 'March',
    shortMonth: 'MAR',
    title: 'March Sakura Glass Drop',
    wingTitle: 'March Sakura Glass Wing',
    subtitle: 'Translucent blossom glasswork, Kyoto parasols & pastel matcha layers.',
    accentColor: '#F472B6',
    secondaryColor: '#FBCFE8',
    collectionId: 'kawaiiStreet',
    palette: { id: 'mv_mar', name: 'Sakura Glass', primary: '#F472B6', secondary: '#FCE7F3', accent: '#6EE7B7', highlight: '#FFFFFF' },
    bannerGradient: 'linear-gradient(135deg, #4A1935 0%, #9D174D 45%, #F472B6 100%)',
    items: [
      { name: 'Sakura Wind-Chime Petals', category: 'aura', rarity: 'mythic', sourceRarity: 'mythical', silhouetteIndex: 2, pattern: 'botanical', shader: 'holographic', flavorNote: 'Signature March Mythical Aura: crystal blossoms swirling in spring air.' },
      { name: 'Glass-Petal Ribbon Beret', category: 'hat', rarity: 'epic', sourceRarity: 'legendary', silhouetteIndex: 0, pattern: 'botanical', shader: 'gloss', flavorNote: 'Legendary hand-embroidered sakura wool beret with glass beads.' },
      { name: 'Kyoto Blossom Kimono Cardigan', category: 'top', rarity: 'epic', sourceRarity: 'legendary', silhouetteIndex: 2, pattern: 'botanical', shader: 'gloss', flavorNote: 'Legendary draped silk cardigan painted with falling petals.' },
      { name: 'Pink Quartz Star Specs', category: 'eyewear', rarity: 'rare', silhouetteIndex: 1, pattern: 'solid', shader: 'gloss', flavorNote: 'Rose-tinted translucent star frames.' },
      { name: 'Matcha-Cream Pleated Skirt', category: 'bottom', rarity: 'rare', silhouetteIndex: 0, pattern: 'checker', shader: 'none', flavorNote: 'Crisp spring pastel gingham pleats.' },
      { name: 'Blossom Platform Loafers', category: 'shoes', rarity: 'rare', silhouetteIndex: 5, pattern: 'solid', shader: 'gloss', flavorNote: 'Pearl-buckled ivory loafers with pink soles.' },
      { name: 'Sakura Mochi Bear Pack', category: 'bag', rarity: 'uncommon', silhouetteIndex: 0, pattern: 'dots', shader: 'none', flavorNote: 'Plush pastel bear backpack wrapped in leaf ribbon.' },
      { name: 'Dewdrop Pearl Choker', category: 'jewelry', rarity: 'uncommon', silhouetteIndex: 0, pattern: 'solid', shader: 'gloss', flavorNote: 'Luminous freshwater pearls with blossom charm.' },
      { name: 'Strawberry-Milk Cow Plush', category: 'plushie', rarity: 'uncommon', silhouetteIndex: 4, pattern: 'dots', shader: 'none', flavorNote: 'Limited spring cafe mascot plushie.' },
      { name: 'Petal-Hem Cropped Tee', category: 'top', rarity: 'common', silhouetteIndex: 3, pattern: 'botanical', shader: 'none', flavorNote: 'Soft cotton tee with scalloped pink trim.' },
      { name: 'Cloud-Pink Flare Denim', category: 'bottom', rarity: 'common', silhouetteIndex: 4, pattern: 'solid', shader: 'none', flavorNote: 'Pastel washed denim with embroidered daisies.' },
      { name: 'Spring Ribbon Bunny Slippers', category: 'shoes', rarity: 'common', silhouetteIndex: 4, pattern: 'solid', shader: 'none', flavorNote: 'Plush sakura house slippers for tea-house mornings.' },
    ],
  },
  {
    month: 4,
    monthName: 'April',
    shortMonth: 'APR',
    title: 'April Porcelain Rain Drop',
    wingTitle: 'April Porcelain Rain Wing',
    subtitle: 'Iridescent raindrop vinyl, blue-china florals & misty frog couture.',
    accentColor: '#60A5FA',
    secondaryColor: '#93C5FD',
    collectionId: 'fairycoreMushroom',
    palette: { id: 'mv_apr', name: 'Porcelain Rain', primary: '#2563EB', secondary: '#DBEAFE', accent: '#34D399', highlight: '#F8FAFC' },
    bannerGradient: 'linear-gradient(135deg, #172554 0%, #1E40AF 50%, #38BDF8 100%)',
    items: [
      { name: 'Monsoon Prism Droplet Halo', category: 'aura', rarity: 'mythic', sourceRarity: 'mythical', silhouetteIndex: 5, pattern: 'swirl', shader: 'holographic', flavorNote: 'Signature April Mythical Aura: suspended rainbow raindrops.' },
      { name: 'Porcelain Frog Rain Bucket', category: 'hat', rarity: 'epic', sourceRarity: 'legendary', silhouetteIndex: 1, pattern: 'botanical', shader: 'gloss', flavorNote: 'Legendary blue-and-white china printed vinyl rain hat.' },
      { name: 'Delftware Silk Rain Trench', category: 'top', rarity: 'epic', sourceRarity: 'legendary', silhouetteIndex: 4, pattern: 'botanical', shader: 'gloss', flavorNote: 'Legendary translucent glazed coat with porcelain florals.' },
      { name: 'Raindrop Round Glasses', category: 'eyewear', rarity: 'rare', silhouetteIndex: 2, pattern: 'solid', shader: 'gloss', flavorNote: 'Water-clear frames with tiny silver cloud charms.' },
      { name: 'Cobalt China Ruffle Skirt', category: 'bottom', rarity: 'rare', silhouetteIndex: 5, pattern: 'botanical', shader: 'none', flavorNote: 'Fine ceramic-blue floral print on crisp cotton.' },
      { name: 'Puddle-Gloss Jelly Boots', category: 'shoes', rarity: 'rare', silhouetteIndex: 0, pattern: 'solid', shader: 'gloss', flavorNote: 'High-shine translucent rain platforms.' },
      { name: 'Mist-Glass Mini Trunk', category: 'bag', rarity: 'uncommon', silhouetteIndex: 2, pattern: 'swirl', shader: 'gloss', flavorNote: 'Boxy vanity bag painted in cobalt toile.' },
      { name: 'Teardrop Crystal Pendant', category: 'jewelry', rarity: 'uncommon', silhouetteIndex: 2, pattern: 'solid', shader: 'holographic', flavorNote: 'Faceted aquamarine glass droplet on silver chain.' },
      { name: 'Raincoat Pond Frog Plush', category: 'plushie', rarity: 'uncommon', silhouetteIndex: 3, pattern: 'solid', shader: 'none', flavorNote: 'Tiny yellow-hooded amphibian pocket friend.' },
      { name: 'Cloudburst Knit Cardigan', category: 'top', rarity: 'common', silhouetteIndex: 2, pattern: 'dots', shader: 'none', flavorNote: 'Periwinkle knit with raindrop wooden buttons.' },
      { name: 'Indigo Painter Overalls', category: 'bottom', rarity: 'common', silhouetteIndex: 2, pattern: 'solid', shader: 'none', flavorNote: 'Relaxed denim overalls for rainy studio days.' },
      { name: 'Sky-Blue Canvas Tote', category: 'bag', rarity: 'common', silhouetteIndex: 3, pattern: 'stripes', shader: 'none', flavorNote: 'Waterproofed gallery tote with porcelain motif.' },
    ],
  },
  {
    month: 5,
    monthName: 'May',
    shortMonth: 'MAY',
    title: 'May Emerald Conservatory Drop',
    wingTitle: 'May Emerald Conservatory Wing',
    subtitle: 'Botanical stained glass, gilded fern filigree & velvet moth wings.',
    accentColor: '#10B981',
    secondaryColor: '#34D399',
    collectionId: 'fairycoreMushroom',
    palette: { id: 'mv_may', name: 'Emerald Conservatory', primary: '#065F46', secondary: '#A7F3D0', accent: '#F59E0B', highlight: '#ECFDF5' },
    bannerGradient: 'linear-gradient(135deg, #022C22 0%, #065F46 52%, #10B981 100%)',
    items: [
      { name: 'Glasshouse Emerald Wings', category: 'aura', rarity: 'mythic', sourceRarity: 'mythical', silhouetteIndex: 1, pattern: 'botanical', shader: 'goldLeaf', flavorNote: 'Signature May Mythical Aura: stained-glass luna wings trimmed in gold.' },
      { name: 'Conservatory Fern Tiara', category: 'hat', rarity: 'epic', sourceRarity: 'legendary', silhouetteIndex: 4, pattern: 'botanical', shader: 'goldLeaf', flavorNote: 'Legendary botanical brass crown with emerald dew gems.' },
      { name: 'Velvet Greenhouse Jacket', category: 'top', rarity: 'epic', sourceRarity: 'legendary', silhouetteIndex: 1, pattern: 'botanical', shader: 'goldLeaf', flavorNote: 'Legendary deep-jade velvet jacket with gold fern embroidery.' },
      { name: 'Botanist Gold Monocle', category: 'eyewear', rarity: 'rare', silhouetteIndex: 4, pattern: 'solid', shader: 'goldLeaf', flavorNote: 'Antique brass monocle with trailing ivy chain.' },
      { name: 'Moss-Silk Pleated Culottes', category: 'bottom', rarity: 'rare', silhouetteIndex: 0, pattern: 'botanical', shader: 'none', flavorNote: 'Flowing forest-green pleats with gold buckle.' },
      { name: 'Ivy-Laced Cottage Boots', category: 'shoes', rarity: 'rare', silhouetteIndex: 0, pattern: 'botanical', shader: 'none', flavorNote: 'Hand-tooled moss leather lace-up boots.' },
      { name: 'Pressed-Flower Moon Satchel', category: 'bag', rarity: 'uncommon', silhouetteIndex: 5, pattern: 'botanical', shader: 'none', flavorNote: 'Crescent leather satchel with dried-fern window.' },
      { name: 'Emerald Brooch Ribbon', category: 'jewelry', rarity: 'uncommon', silhouetteIndex: 3, pattern: 'solid', shader: 'goldLeaf', flavorNote: 'Silk emerald neck bow pinned with brass beetle.' },
      { name: 'Clover Cloud Lamb Plush', category: 'plushie', rarity: 'uncommon', silhouetteIndex: 5, pattern: 'solid', shader: 'none', flavorNote: 'Meadow-wool lamb wearing a miniature fern crown.' },
      { name: 'Sage Botanical Puff Top', category: 'top', rarity: 'common', silhouetteIndex: 5, pattern: 'botanical', shader: 'none', flavorNote: 'Breezy linen blouse in conservatory sage.' },
      { name: 'Checkered Picnic Shorts', category: 'bottom', rarity: 'common', silhouetteIndex: 3, pattern: 'checker', shader: 'none', flavorNote: 'Crisp pistachio gingham shorts.' },
      { name: 'Meadow Artist Beret', category: 'hat', rarity: 'common', silhouetteIndex: 0, pattern: 'solid', shader: 'none', flavorNote: 'Soft felt beret in sunlit eucalyptus.' },
    ],
  },
  {
    month: 6,
    monthName: 'June',
    shortMonth: 'JUN',
    title: 'June Solstice Prism Drop',
    wingTitle: 'June Solstice Prism Wing',
    subtitle: 'Sun-bleached opalescence, butterfly iridescence & champagne gold silk.',
    accentColor: '#F59E0B',
    secondaryColor: '#FDE047',
    collectionId: 'grandCouture',
    palette: { id: 'mv_jun', name: 'Solstice Prism', primary: '#D97706', secondary: '#FEF08A', accent: '#EC4899', highlight: '#FFFBEB' },
    bannerGradient: 'linear-gradient(135deg, #451A03 0%, #B45309 50%, #F59E0B 100%)',
    items: [
      { name: 'Solstice Monarch Butterfly Aura', category: 'aura', rarity: 'mythic', sourceRarity: 'mythical', silhouetteIndex: 4, pattern: 'stars', shader: 'holographic', flavorNote: 'Signature June Mythical Aura: shimmering prism butterflies.' },
      { name: 'Sunburst Halo Crown', category: 'hat', rarity: 'epic', sourceRarity: 'legendary', silhouetteIndex: 4, pattern: 'stars', shader: 'goldLeaf', flavorNote: 'Legendary spiked 24k solstice tiara catching golden hour.' },
      { name: 'Champagne Prism Opera Blouse', category: 'top', rarity: 'epic', sourceRarity: 'legendary', silhouetteIndex: 5, pattern: 'swirl', shader: 'holographic', flavorNote: 'Legendary liquid-gold organza sleeves with rainbow sheen.' },
      { name: 'Amber Cat-Eye Solstice Shades', category: 'eyewear', rarity: 'rare', silhouetteIndex: 5, pattern: 'solid', shader: 'goldLeaf', flavorNote: 'Honey-amber tinted runway cat-eye sunglasses.' },
      { name: 'Sun-Pleat Golden Midi Skirt', category: 'bottom', rarity: 'rare', silhouetteIndex: 0, pattern: 'stripes', shader: 'goldLeaf', flavorNote: 'Metallic sunburst knife pleats.' },
      { name: 'Gilded Rodeo Runway Boots', category: 'shoes', rarity: 'rare', silhouetteIndex: 3, pattern: 'stars', shader: 'goldLeaf', flavorNote: 'Cream leather western boots inlaid with gold stars.' },
      { name: 'Opaline Star Crossbody', category: 'bag', rarity: 'uncommon', silhouetteIndex: 1, pattern: 'stars', shader: 'holographic', flavorNote: 'Iridescent mother-of-pearl evening clutch.' },
      { name: 'Solaris Layered Gold Chain', category: 'jewelry', rarity: 'uncommon', silhouetteIndex: 1, pattern: 'solid', shader: 'goldLeaf', flavorNote: 'Triple-tier sun-coin medallion necklace.' },
      { name: 'Honey-Dew Sleepy Kitty', category: 'plushie', rarity: 'uncommon', silhouetteIndex: 2, pattern: 'stripes', shader: 'none', flavorNote: 'Warm marmalade plush cat napping in sunbeams.' },
      { name: 'Lemon-Sorbet Cardigan', category: 'top', rarity: 'common', silhouetteIndex: 2, pattern: 'solid', shader: 'none', flavorNote: 'Buttery summer knit with pearl clasps.' },
      { name: 'Ivory High-Waist Flares', category: 'bottom', rarity: 'common', silhouetteIndex: 4, pattern: 'solid', shader: 'none', flavorNote: 'Crisp sunlit resort trousers.' },
      { name: 'Straw-Woven Rodeo Hat', category: 'hat', rarity: 'common', silhouetteIndex: 3, pattern: 'stripes', shader: 'none', flavorNote: 'Hand-braided solstice hat with silk band.' },
    ],
  },
  {
    month: 7,
    monthName: 'July',
    shortMonth: 'JUL',
    title: 'July Coral Mirage Drop',
    wingTitle: 'July Coral Mirage Wing',
    subtitle: 'Pearlescent sea-glass, sunset flamingo satin & lagoon shimmer.',
    accentColor: '#FB7185',
    secondaryColor: '#2DD4BF',
    collectionId: 'kawaiiStreet',
    palette: { id: 'mv_jul', name: 'Coral Mirage', primary: '#F43F5E', secondary: '#99F6E4', accent: '#FBBF24', highlight: '#FFF1F2' },
    bannerGradient: 'linear-gradient(135deg, #4C0519 0%, #BE123C 45%, #14B8A6 100%)',
    items: [
      { name: 'Lagoon Siren Pearl Aura', category: 'aura', rarity: 'mythic', sourceRarity: 'mythical', silhouetteIndex: 5, pattern: 'swirl', shader: 'holographic', flavorNote: 'Signature July Mythical Aura: iridescent ocean foam & floating pearls.' },
      { name: 'Sea-Glass Tiara Headband', category: 'hat', rarity: 'epic', sourceRarity: 'legendary', silhouetteIndex: 5, pattern: 'dots', shader: 'holographic', flavorNote: 'Legendary sculpted coral & sea-glass diadem.' },
      { name: 'Sunset Satin Resort Jacket', category: 'top', rarity: 'epic', sourceRarity: 'legendary', silhouetteIndex: 1, pattern: 'swirl', shader: 'gloss', flavorNote: 'Legendary gradient coral-to-turquoise silk souvenir jacket.' },
      { name: 'Coral Reef Heart Shades', category: 'eyewear', rarity: 'rare', silhouetteIndex: 0, pattern: 'solid', shader: 'gloss', flavorNote: 'Translucent watermelon-pink boardwalk glasses.' },
      { name: 'Tidepool Iridescent Ruffle Skirt', category: 'bottom', rarity: 'rare', silhouetteIndex: 5, pattern: 'swirl', shader: 'holographic', flavorNote: 'Shell-scalloped skirt with turquoise organza underlay.' },
      { name: 'Seashell Platform Sandals', category: 'shoes', rarity: 'rare', silhouetteIndex: 2, pattern: 'dots', shader: 'gloss', flavorNote: 'Pearl-studded coral summer platforms.' },
      { name: 'Mermaid Pearl Shell Tote', category: 'bag', rarity: 'uncommon', silhouetteIndex: 3, pattern: 'swirl', shader: 'gloss', flavorNote: 'Sculpted clam-shell shoulder purse.' },
      { name: 'Seafoam Pearl Drop Choker', category: 'jewelry', rarity: 'uncommon', silhouetteIndex: 0, pattern: 'solid', shader: 'gloss', flavorNote: 'Turquoise beads paired with baroque pearls.' },
      { name: 'Peach-Coral Frog Plush', category: 'plushie', rarity: 'uncommon', silhouetteIndex: 3, pattern: 'dots', shader: 'none', flavorNote: 'Tropical cabana plush frog with tiny hibiscus.' },
      { name: 'Mirage Graphic Wave Tee', category: 'top', rarity: 'common', silhouetteIndex: 3, pattern: 'stripes', shader: 'none', flavorNote: 'Retro boardwalk sunset graphic tee.' },
      { name: 'Aqua Checker Boardshorts', category: 'bottom', rarity: 'common', silhouetteIndex: 3, pattern: 'checker', shader: 'none', flavorNote: 'Breezy lagoon-checkered summer shorts.' },
      { name: 'Flamingo Hi-Top Canvas', category: 'shoes', rarity: 'common', silhouetteIndex: 1, pattern: 'solid', shader: 'none', flavorNote: 'Vibrant coral sneakers with white laces.' },
    ],
  },
  {
    month: 8,
    monthName: 'August',
    shortMonth: 'AUG',
    title: 'August Starlight Arcade Drop',
    wingTitle: 'August Starlight Arcade Wing',
    subtitle: '90s pixel-prism streetwear, neon cassette bags & electric synth gloss.',
    accentColor: '#A855F7',
    secondaryColor: '#22D3EE',
    collectionId: 'nostalgia90s',
    palette: { id: 'mv_aug', name: 'Starlight Arcade', primary: '#7E22CE', secondary: '#22D3EE', accent: '#FACC15', highlight: '#FAF5FF' },
    bannerGradient: 'linear-gradient(135deg, #1E103C 0%, #6B21A8 50%, #0891B2 100%)',
    items: [
      { name: 'Arcade Supernova Orbit', category: 'aura', rarity: 'mythic', sourceRarity: 'mythical', silhouetteIndex: 3, pattern: 'stars', shader: 'holographic', flavorNote: 'Signature August Mythical Aura: neon pixel stars & synth rings.' },
      { name: 'Synth-Cat Neon Beanie', category: 'hat', rarity: 'epic', sourceRarity: 'legendary', silhouetteIndex: 2, pattern: 'checker', shader: 'holographic', flavorNote: 'Legendary glow-piped cat-ear arcade beanie with enamel pins.' },
      { name: 'High-Score Varsity Bomber', category: 'top', rarity: 'epic', sourceRarity: 'legendary', silhouetteIndex: 1, pattern: 'stars', shader: 'gloss', flavorNote: 'Legendary purple-and-cyan satin champion jacket.' },
      { name: 'Laser-Grid Cyber Visor', category: 'eyewear', rarity: 'rare', silhouetteIndex: 3, pattern: 'stripes', shader: 'holographic', flavorNote: 'Wrapped magenta-cyan neon street visor.' },
      { name: 'Pixel-Check Cargo Pants', category: 'bottom', rarity: 'rare', silhouetteIndex: 1, pattern: 'checker', shader: 'none', flavorNote: 'Wide-leg rave cargos with neon buckle straps.' },
      { name: 'Turbo-Boost Hi-Tops', category: 'shoes', rarity: 'rare', silhouetteIndex: 1, pattern: 'stripes', shader: 'gloss', flavorNote: 'Electric violet sneakers with starlight soles.' },
      { name: 'Cassette-Deck Ita-Bag', category: 'bag', rarity: 'uncommon', silhouetteIndex: 4, pattern: 'checker', shader: 'gloss', flavorNote: 'Boombox-inspired display purse with charm loop.' },
      { name: 'Electric Star Charm Pins', category: 'jewelry', rarity: 'uncommon', silhouetteIndex: 5, pattern: 'stars', shader: 'holographic', flavorNote: 'Collectible arcade token & star pin cluster.' },
      { name: 'Glitch-Berry Bear Plush', category: 'plushie', rarity: 'uncommon', silhouetteIndex: 0, pattern: 'checker', shader: 'none', flavorNote: 'Claw-machine prize bear in cosmic violet.' },
      { name: 'CRT Scanline Graphic Tee', category: 'top', rarity: 'common', silhouetteIndex: 3, pattern: 'stripes', shader: 'none', flavorNote: 'Oversized 90s arcade tournament tee.' },
      { name: 'Neon-Trim Denim Overalls', category: 'bottom', rarity: 'common', silhouetteIndex: 2, pattern: 'solid', shader: 'none', flavorNote: 'Washed black denim with cyan contrast stitching.' },
      { name: 'Pixel Chunky Loafers', category: 'shoes', rarity: 'common', silhouetteIndex: 5, pattern: 'checker', shader: 'none', flavorNote: 'Platform loafers with checkered tongue.' },
    ],
  },
  {
    month: 9,
    monthName: 'September',
    shortMonth: 'SEP',
    title: 'September Amber Atelier Drop',
    wingTitle: 'September Amber Atelier Wing',
    subtitle: 'Espresso tweed, Parisian bookstore plaid & antique brass spectacles.',
    accentColor: '#D97706',
    secondaryColor: '#B45309',
    collectionId: 'cozyCafe',
    palette: { id: 'mv_sep', name: 'Amber Atelier', primary: '#92400E', secondary: '#FDE68A', accent: '#7C2D12', highlight: '#FFFBEB' },
    bannerGradient: 'linear-gradient(135deg, #29150B 0%, #78350F 52%, #D97706 100%)',
    items: [
      { name: 'Golden-Hour Autumn Leaf Aura', category: 'aura', rarity: 'mythic', sourceRarity: 'mythical', silhouetteIndex: 2, pattern: 'botanical', shader: 'goldLeaf', flavorNote: 'Signature September Mythical Aura: drifting amber maple leaves & warm dust.' },
      { name: 'Montmartre Wool Artist Beret', category: 'hat', rarity: 'epic', sourceRarity: 'legendary', silhouetteIndex: 0, pattern: 'checker', shader: 'goldLeaf', flavorNote: 'Legendary brushed chestnut beret pinned with a brass quill.' },
      { name: 'Espresso Double-Breasted Trench', category: 'top', rarity: 'epic', sourceRarity: 'legendary', silhouetteIndex: 4, pattern: 'checker', shader: 'none', flavorNote: 'Legendary tailored Parisian autumn trench in warm caramel plaid.' },
      { name: 'Tortoiseshell Atelier Rounds', category: 'eyewear', rarity: 'rare', silhouetteIndex: 2, pattern: 'dots', shader: 'gloss', flavorNote: 'Scholarly amber tortoiseshell spectacles.' },
      { name: 'Cinnamon Tartan Pleat Skirt', category: 'bottom', rarity: 'rare', silhouetteIndex: 0, pattern: 'checker', shader: 'none', flavorNote: 'Heavyweight wool pleats in spiced autumn tartan.' },
      { name: 'Chestnut Brass-Buckle Loafers', category: 'shoes', rarity: 'rare', silhouetteIndex: 5, pattern: 'solid', shader: 'gloss', flavorNote: 'Burnished saddle-leather chunky loafers.' },
      { name: 'Bookshop Leather Trunk Bag', category: 'bag', rarity: 'uncommon', silhouetteIndex: 2, pattern: 'solid', shader: 'goldLeaf', flavorNote: 'Structured vintage satchel with antique brass lock.' },
      { name: 'Amber-Cameo Star Locket', category: 'jewelry', rarity: 'uncommon', silhouetteIndex: 4, pattern: 'solid', shader: 'goldLeaf', flavorNote: 'Warm honey-amber cabochon pendant.' },
      { name: 'Latte-Swirl Teddy Bear', category: 'plushie', rarity: 'uncommon', silhouetteIndex: 0, pattern: 'solid', shader: 'none', flavorNote: 'Cozy cafe-knit bear scented with cinnamon.' },
      { name: 'Oatmeal Cable-Knit Sweater', category: 'top', rarity: 'common', silhouetteIndex: 0, pattern: 'stripes', shader: 'none', flavorNote: 'Chunky cream fisherman knit for crisp mornings.' },
      { name: 'Corduroy Espresso Flares', category: 'bottom', rarity: 'common', silhouetteIndex: 4, pattern: 'stripes', shader: 'none', flavorNote: 'Wide-wale brown corduroy trousers.' },
      { name: 'Suede Autumn Cowboy Boots', category: 'shoes', rarity: 'common', silhouetteIndex: 3, pattern: 'solid', shader: 'none', flavorNote: 'Warm rust-suede stitched ankle boots.' },
    ],
  },
  {
    month: 10,
    monthName: 'October',
    shortMonth: 'OCT',
    title: 'October Midnight Masquerade Drop',
    wingTitle: 'October Midnight Masquerade Wing',
    subtitle: 'Phantom orchid velvet, crescent moon mist & gothic silver filigree.',
    accentColor: '#9333EA',
    secondaryColor: '#C084FC',
    collectionId: 'witchyThrift',
    palette: { id: 'mv_oct', name: 'Midnight Masquerade', primary: '#4C1D95', secondary: '#C084FC', accent: '#F43F5E', highlight: '#F3E8FF' },
    bannerGradient: 'linear-gradient(135deg, #0D0718 0%, #3B0764 52%, #7E22CE 100%)',
    items: [
      { name: 'Phantom Moonlit Mist Aura', category: 'aura', rarity: 'mythic', sourceRarity: 'mythical', silhouetteIndex: 5, pattern: 'swirl', shader: 'spookyMist', flavorNote: 'Signature October Mythical Aura: swirling violet moonlight & ghostly wisps.' },
      { name: 'Nocturne Velvet Witch Crown', category: 'hat', rarity: 'epic', sourceRarity: 'legendary', silhouetteIndex: 4, pattern: 'stars', shader: 'spookyMist', flavorNote: 'Legendary obsidian-violet diadem woven with silver cobwebs.' },
      { name: 'Masquerade Velvet Capelet Coat', category: 'top', rarity: 'epic', sourceRarity: 'legendary', silhouetteIndex: 4, pattern: 'swirl', shader: 'spookyMist', flavorNote: 'Legendary dramatic high-collar opera coat in phantom plum.' },
      { name: 'Eclipse Cat-Eye Mask Frames', category: 'eyewear', rarity: 'rare', silhouetteIndex: 5, pattern: 'swirl', shader: 'gloss', flavorNote: 'Filigree masquerade glasses with amethyst crystals.' },
      { name: 'Spellbound Lace Ruffle Skirt', category: 'bottom', rarity: 'rare', silhouetteIndex: 5, pattern: 'botanical', shader: 'spookyMist', flavorNote: 'Layered midnight tulle trimmed in violet satin.' },
      { name: 'Coven Buckle Platform Boots', category: 'shoes', rarity: 'rare', silhouetteIndex: 0, pattern: 'solid', shader: 'gloss', flavorNote: 'Sky-high gothic patent platforms with crescent buckles.' },
      { name: 'Crescent-Eclipse Moon Satchel', category: 'bag', rarity: 'uncommon', silhouetteIndex: 5, pattern: 'stars', shader: 'spookyMist', flavorNote: 'Embroidered black velvet crescent bag.' },
      { name: 'Amethyst Spiderweb Choker', category: 'jewelry', rarity: 'uncommon', silhouetteIndex: 0, pattern: 'solid', shader: 'gloss', flavorNote: 'Silver filigree collar with faceted violet stone.' },
      { name: 'Midnight Familiar Kitty Plush', category: 'plushie', rarity: 'uncommon', silhouetteIndex: 2, pattern: 'stars', shader: 'spookyMist', flavorNote: 'Velvet black cat with glowing golden button eyes.' },
      { name: 'Twilight Ribbed Cardigan', category: 'top', rarity: 'common', silhouetteIndex: 2, pattern: 'solid', shader: 'none', flavorNote: 'Deep plum knit with silver moon buttons.' },
      { name: 'Shadow-Plaid Pleat Skirt', category: 'bottom', rarity: 'common', silhouetteIndex: 0, pattern: 'checker', shader: 'none', flavorNote: 'Charcoal and violet tartan mini.' },
      { name: 'Witching-Hour Cat Beanie', category: 'hat', rarity: 'common', silhouetteIndex: 2, pattern: 'solid', shader: 'none', flavorNote: 'Black knit cat-ear beanie with silver rings.' },
    ],
  },
  {
    month: 11,
    monthName: 'November',
    shortMonth: 'NOV',
    title: 'November Gilded Harvest Drop',
    wingTitle: 'November Gilded Harvest Wing',
    subtitle: '24k baroque brocade, spiced fig velvet & imperial museum medallions.',
    accentColor: '#CA8A04',
    secondaryColor: '#FDE047',
    collectionId: 'grandCouture',
    palette: { id: 'mv_nov', name: 'Gilded Harvest', primary: '#713F12', secondary: '#FACC15', accent: '#9F1239', highlight: '#FEFCE8' },
    bannerGradient: 'linear-gradient(135deg, #271705 0%, #713F12 50%, #CA8A04 100%)',
    items: [
      { name: 'Baroque 24k Halo Orbit', category: 'aura', rarity: 'mythic', sourceRarity: 'mythical', silhouetteIndex: 3, pattern: 'stars', shader: 'goldLeaf', flavorNote: 'Signature November Mythical Aura: radiant golden astrolabe rings.' },
      { name: 'Imperial Harvest Velvet Crown', category: 'hat', rarity: 'epic', sourceRarity: 'legendary', silhouetteIndex: 4, pattern: 'botanical', shader: 'goldLeaf', flavorNote: 'Legendary gold-leaf wheat & fig jeweled coronet.' },
      { name: 'Brocade Ballroom Tailcoat', category: 'top', rarity: 'epic', sourceRarity: 'legendary', silhouetteIndex: 4, pattern: 'botanical', shader: 'goldLeaf', flavorNote: 'Legendary woven gold-and-burgundy damask couture coat.' },
      { name: 'Gilded Filigree Monocle', category: 'eyewear', rarity: 'rare', silhouetteIndex: 4, pattern: 'solid', shader: 'goldLeaf', flavorNote: 'Collector salon monocle with etched gold rim.' },
      { name: 'Spiced-Fig Velvet Skirt', category: 'bottom', rarity: 'rare', silhouetteIndex: 0, pattern: 'swirl', shader: 'goldLeaf', flavorNote: 'Plush wine-velvet pleats edged in metallic thread.' },
      { name: 'Gold-Leaf Mary Jane Heels', category: 'shoes', rarity: 'rare', silhouetteIndex: 2, pattern: 'solid', shader: 'goldLeaf', flavorNote: 'Champagne satin pumps with gilded ankle straps.' },
      { name: 'Heirloom Vanity Trunk', category: 'bag', rarity: 'uncommon', silhouetteIndex: 2, pattern: 'botanical', shader: 'goldLeaf', flavorNote: 'Monogrammed couture minaudiere.' },
      { name: 'Sovereign Gold Chain Medallion', category: 'jewelry', rarity: 'uncommon', silhouetteIndex: 1, pattern: 'solid', shader: 'goldLeaf', flavorNote: 'Heavy antique-gold coin necklace.' },
      { name: 'Velvet-Bow Lop Bunny', category: 'plushie', rarity: 'uncommon', silhouetteIndex: 1, pattern: 'solid', shader: 'none', flavorNote: 'Champagne plush bunny with burgundy satin ribbon.' },
      { name: 'Fig-Velvet Puff Blouse', category: 'top', rarity: 'common', silhouetteIndex: 5, pattern: 'solid', shader: 'none', flavorNote: 'Rich jewel-tone evening blouse.' },
      { name: 'Tailored Gold-Stitch Trousers', category: 'bottom', rarity: 'common', silhouetteIndex: 4, pattern: 'stripes', shader: 'none', flavorNote: 'Pinstriped wool flares with gold buttons.' },
      { name: 'Burnished-Brass Rodeo Boots', category: 'shoes', rarity: 'common', silhouetteIndex: 3, pattern: 'solid', shader: 'goldLeaf', flavorNote: 'Espresso boots with embossed gold toe caps.' },
    ],
  },
  {
    month: 12,
    monthName: 'December',
    shortMonth: 'DEC',
    title: 'December Frost & Velvet Drop',
    wingTitle: 'December Frost & Velvet Wing',
    subtitle: 'Midnight-sapphire crushed velvet, glacier diamond filigree & snow-queen couture.',
    accentColor: '#7DD3FC',
    secondaryColor: '#E2E8F0',
    collectionId: 'grandCouture',
    palette: { id: 'mv_dec', name: 'Frost & Velvet', primary: '#1E3A8A', secondary: '#BAE6FD', accent: '#F8FAFC', highlight: '#FFFFFF' },
    bannerGradient: 'linear-gradient(135deg, #070F24 0%, #162B66 52%, #1E40AF 100%)',
    bannerImage: '/src/assets/images/frost_velvet_banner_1796528170611.jpg',
    boxImage: '/src/assets/images/unbox_frost_velvet_box_1796528170587.jpg',
    items: [
      {
        name: 'Snow-Queen Aurora Wings',
        category: 'aura',
        rarity: 'mythic',
        sourceRarity: 'mythical',
        silhouetteIndex: 1,
        pattern: 'stars',
        shader: 'holographic',
        palette: { id: 'mv_dec_aurora', name: 'Glacier Aurora', primary: '#38BDF8', secondary: '#E0F2FE', accent: '#FFFFFF', highlight: '#BAE6FD' },
        flavorNote: 'Signature December Mythical Aura: crystalline ice wings & falling diamond snow.',
      },
      {
        name: 'Winter-Palace Diamond Crown',
        category: 'hat',
        rarity: 'epic',
        sourceRarity: 'legendary',
        silhouetteIndex: 4,
        pattern: 'stars',
        shader: 'holographic',
        palette: { id: 'mv_dec_crown', name: 'Diamond Frost', primary: '#E0F2FE', secondary: '#7DD3FC', accent: '#FFFFFF', highlight: '#F8FAFC' },
        flavorNote: 'Legendary frost-crystal tiara sculpted over midnight sapphire velvet.',
      },
      {
        name: 'Frost & Velvet Opera Trench',
        category: 'top',
        rarity: 'epic',
        sourceRarity: 'legendary',
        silhouetteIndex: 4,
        pattern: 'stars',
        shader: 'gloss',
        palette: { id: 'mv_dec_opera', name: 'Sapphire Velvet', primary: '#172554', secondary: '#93C5FD', accent: '#F8FAFC', highlight: '#E0F2FE' },
        flavorNote: 'Legendary royal-navy velvet opera coat trimmed in snow-white faux fur.',
      },
      {
        name: 'Glacier-Prism Star Specs',
        category: 'eyewear',
        rarity: 'rare',
        silhouetteIndex: 1,
        pattern: 'solid',
        shader: 'holographic',
        palette: { id: 'mv_dec_prism', name: 'Ice Prism', primary: '#7DD3FC', secondary: '#F0F9FF', accent: '#FFFFFF', highlight: '#E0F2FE' },
        flavorNote: 'Faceted ice-crystal star eyewear that catches winter candlelight.',
      },
      {
        name: 'Snowflake Velvet Ruffle Skirt',
        category: 'bottom',
        rarity: 'rare',
        silhouetteIndex: 5,
        pattern: 'stars',
        shader: 'gloss',
        palette: { id: 'mv_dec_skirt', name: 'Midnight Velvet', primary: '#1E3A8A', secondary: '#CBD5E1', accent: '#F8FAFC', highlight: '#BAE6FD' },
        flavorNote: 'Plush sapphire velvet tiers dusted with silver snowflake embroidery.',
      },
      {
        name: 'Icicle-Heel Crystal Boots',
        category: 'shoes',
        rarity: 'rare',
        silhouetteIndex: 0,
        pattern: 'stars',
        shader: 'holographic',
        palette: { id: 'mv_dec_boots', name: 'Frosted Pearl', primary: '#E2E8F0', secondary: '#38BDF8', accent: '#FFFFFF', highlight: '#F8FAFC' },
        flavorNote: 'Pearlescent winter platforms balanced on sculpted crystal heels.',
      },
      {
        name: 'Frost-Ribbon Heart Purse',
        category: 'bag',
        rarity: 'uncommon',
        silhouetteIndex: 1,
        pattern: 'dots',
        shader: 'gloss',
        palette: { id: 'mv_dec_plum', name: 'Winter Mulberry', primary: '#4C1D95', secondary: '#BAE6FD', accent: '#F8FAFC', highlight: '#E9D5FF' },
        flavorNote: 'Plum-velvet heart minaudiere laced with icy satin ribbon & silver chain.',
      },
      {
        name: 'Starlight Diamond Choker',
        category: 'jewelry',
        rarity: 'uncommon',
        silhouetteIndex: 2,
        pattern: 'stars',
        shader: 'holographic',
        palette: { id: 'mv_dec_choker', name: 'Silver Frost', primary: '#CBD5E1', secondary: '#38BDF8', accent: '#FFFFFF', highlight: '#F8FAFC' },
        flavorNote: 'Glittering icicle pendant suspended on a midnight velvet ribbon.',
      },
      {
        name: 'Snow-Bunny Winter Plush',
        category: 'plushie',
        rarity: 'uncommon',
        silhouetteIndex: 1,
        pattern: 'solid',
        shader: 'none',
        palette: { id: 'mv_dec_bunny', name: 'Snow Ivory', primary: '#F1F5F9', secondary: '#1E3A8A', accent: '#93C5FD', highlight: '#FFFFFF' },
        flavorNote: 'Fluffy arctic bunny bundled in a silver-clasped velvet capelet.',
      },
      {
        name: 'Snowfall Cable-Knit Sweater',
        category: 'top',
        rarity: 'common',
        silhouetteIndex: 0,
        pattern: 'dots',
        shader: 'none',
        palette: { id: 'mv_dec_knit', name: 'Champagne Snow', primary: '#E2E8F0', secondary: '#93C5FD', accent: '#FFFFFF', highlight: '#F8FAFC' },
        flavorNote: 'Cozy frosted-ivory cable knit flecked with fine silver shimmer thread.',
      },
      {
        name: 'Midnight Velvet Pleat Skirt',
        category: 'bottom',
        rarity: 'common',
        silhouetteIndex: 0,
        pattern: 'solid',
        shader: 'none',
        palette: { id: 'mv_dec_pleat', name: 'Deep Navy Velvet', primary: '#0F172A', secondary: '#60A5FA', accent: '#E2E8F0', highlight: '#F8FAFC' },
        flavorNote: 'Tailored midnight-navy velvet pleats with frosted satin waistband.',
      },
      {
        name: 'Arctic-Plush Bunny Slippers',
        category: 'shoes',
        rarity: 'common',
        silhouetteIndex: 4,
        pattern: 'solid',
        shader: 'none',
        palette: { id: 'mv_dec_slip', name: 'Powder Frost', primary: '#F8FAFC', secondary: '#BAE6FD', accent: '#38BDF8', highlight: '#FFFFFF' },
        flavorNote: 'Cloud-soft frost-white velvet slippers stitched with ice-blue bows.',
      },
      {
        name: 'Frost & Velvet Winter Ballgown',
        category: 'fullBody',
        rarity: 'epic',
        sourceRarity: 'legendary',
        silhouetteIndex: 3,
        pattern: 'stars',
        shader: 'holographic',
        palette: { id: 'mv_dec_gown', name: 'Starlight Sapphire', primary: '#1E3A8A', secondary: '#E0F2FE', accent: '#FFFFFF', highlight: '#7DD3FC' },
        flavorNote: 'Floor-sweeping crushed sapphire velvet gown with silver snowflake lace bodice.',
      },
      {
        name: 'Silver-Frost Velvet Beret',
        category: 'hat',
        rarity: 'uncommon',
        silhouetteIndex: 0,
        pattern: 'dots',
        shader: 'gloss',
        palette: { id: 'mv_dec_beret', name: 'Moonlit Velvet', primary: '#312E81', secondary: '#BAE6FD', accent: '#F8FAFC', highlight: '#FFFFFF' },
        flavorNote: 'Plush indigo-velvet Parisian beret pinned with a crystal snowflake brooch.',
      },
    ],
  },
];

function buildMonthlyCapsules(): MonthlyVaultCapsule[] {
  return RAW_MONTHLY_CAPSULES.map((spec) => {
    const vaultTag = `LIMITED • ${spec.shortMonth} ${CURRENT_YEAR}`;
    const items: CatalogItem[] = spec.items.map((raw, idx) => {
      const rarityIndex =
        raw.rarity === 'mythic'
          ? 101
          : raw.rarity === 'epic'
            ? 97
            : raw.rarity === 'rare'
              ? 89
              : raw.rarity === 'uncommon'
                ? 76
                : 62;
      const baseValue =
        raw.rarity === 'mythic'
          ? 640
          : raw.rarity === 'epic'
            ? 320
            : raw.rarity === 'rare'
              ? 165
              : raw.rarity === 'uncommon'
                ? 85
                : 45;
      const stylePower =
        raw.rarity === 'mythic'
          ? 96
          : raw.rarity === 'epic'
            ? 72
            : raw.rarity === 'rare'
              ? 48
              : raw.rarity === 'uncommon'
                ? 28
                : 16;

      return {
        catalogId: `vault_m${String(spec.month).padStart(2, '0')}_${String(idx + 1).padStart(2, '0')}`,
        name: raw.name,
        category: raw.category,
        silhouetteIndex: raw.silhouetteIndex,
        silhouetteName: raw.name,
        prefixId: `vault_${spec.shortMonth.toLowerCase()}`,
        prefixName: spec.monthName,
        rarity: raw.rarity,
        rarityIndex,
        weightLbs: 0.6 + (idx % 4) * 0.25,
        baseValue,
        palette: raw.palette ?? spec.palette,
        pattern: raw.pattern,
        sticker: raw.rarity === 'mythic' ? 'star' : 'none',
        shader: raw.shader,
        collectionId: spec.collectionId,
        flavorNote: raw.flavorNote,
        stats: {
          stylePower,
          luckBonus: raw.rarity === 'mythic' ? 8 : raw.rarity === 'epic' ? 4 : raw.rarity === 'rare' ? 2 : 0,
          charmBonus: raw.rarity === 'mythic' ? 10 : raw.rarity === 'epic' ? 6 : 2,
          coinBonus: raw.rarity === 'mythic' ? 18 : raw.rarity === 'epic' ? 10 : 4,
          peekBonus: raw.rarity === 'mythic' ? 2 : raw.rarity === 'epic' ? 1 : 0,
        },
        sourcePack: spec.title,
        sourceDomain: 'clothing',
        sourceRarity: raw.sourceRarity,
        vaultMonth: spec.month,
        vaultTag,
        vaultWingName: spec.wingTitle,
      };
    });

    return {
      month: spec.month,
      monthName: spec.monthName,
      shortMonth: spec.shortMonth,
      year: CURRENT_YEAR,
      title: spec.title,
      wingTitle: spec.wingTitle,
      subtitle: spec.subtitle,
      accentColor: spec.accentColor,
      secondaryColor: spec.secondaryColor,
      collectionId: spec.collectionId,
      palette: spec.palette,
      bannerGradient: spec.bannerGradient,
      bannerImage: spec.bannerImage,
      boxImage: spec.boxImage,
      items,
    };
  });
}

export const MONTHLY_VAULT_CAPSULES: MonthlyVaultCapsule[] = buildMonthlyCapsules();
export const ALL_VAULT_CATALOG_ITEMS: CatalogItem[] = MONTHLY_VAULT_CAPSULES.flatMap((c) => c.items);

// Register all 144 Monthly Limited items into itemEngine immediately on boot!
registerExternalCatalogItems(ALL_VAULT_CATALOG_ITEMS);

export function getCurrentCalendarMonth(nowMs = Date.now()): number {
  return new Date(nowMs).getMonth() + 1; // 1..12
}

export function getActiveMonthlyCapsule(nowMs = Date.now()): MonthlyVaultCapsule {
  const m = getCurrentCalendarMonth(nowMs);
  return MONTHLY_VAULT_CAPSULES.find((c) => c.month === m) ?? MONTHLY_VAULT_CAPSULES[11];
}

export function getMonthlyCapsuleByMonth(month: number): MonthlyVaultCapsule {
  return MONTHLY_VAULT_CAPSULES.find((c) => c.month === month) ?? MONTHLY_VAULT_CAPSULES[0];
}

export function isVaultedMonth(month: number, nowMs = Date.now()): boolean {
  return month !== getCurrentCalendarMonth(nowMs);
}

export function getMonthEndCountdown(nowMs = Date.now()): {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  formatted: string;
} {
  const d = new Date(nowMs);
  const nextMonthStart = new Date(d.getFullYear(), d.getMonth() + 1, 1, 0, 0, 0, 0).getTime();
  const diff = Math.max(0, nextMonthStart - nowMs);
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);
  const formatted = `${days}d ${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m`;
  return { days, hours, minutes, seconds, formatted };
}

export function isSundayTimeCapsuleOpen(nowMs = Date.now()): boolean {
  return new Date(nowMs).getDay() === 0; // 0 = Sunday
}

export function getNextSundayCountdown(nowMs = Date.now()): string {
  const d = new Date(nowMs);
  const day = d.getDay();
  if (day === 0) {
    const tomorrow = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0).getTime();
    const diff = Math.max(0, tomorrow - nowMs);
    const hrs = Math.floor(diff / (1000 * 60 * 60));
    const mins = Math.floor((diff / (1000 * 60)) % 60);
    return `${hrs}h ${String(mins).padStart(2, '0')}m left`;
  }
  const daysUntil = 7 - day;
  const nextSun = new Date(d.getFullYear(), d.getMonth(), d.getDate() + daysUntil, 0, 0, 0, 0).getTime();
  const diff = Math.max(0, nextSun - nowMs);
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hrs = Math.floor((diff / (1000 * 60 * 60)) % 24);
  return `Opens in ${days}d ${hrs}h`;
}

export function rollActiveMonthlyDrop(
  month = getCurrentCalendarMonth(),
  options?: { minRarity?: Rarity; discoveredIds?: Set<string> }
): CatalogItem {
  const capsule = getMonthlyCapsuleByMonth(month);
  const r = Math.random();
  let targetRarity: Rarity = 'common';
  if (options?.minRarity === 'rare') {
    // Guaranteed Rare+ distribution (scaled from Mythic/Epic/Rare weights)
    if (r < 0.12) targetRarity = 'mythic';
    else if (r < 0.44) targetRarity = 'epic';
    else targetRarity = 'rare';
  } else {
    const mythicCut = MONTHLY_DROP_RATES.mythic;
    const epicCut = mythicCut + MONTHLY_DROP_RATES.epic;
    const rareCut = epicCut + MONTHLY_DROP_RATES.rare;
    const uncommonCut = rareCut + MONTHLY_DROP_RATES.uncommon;
    if (r < mythicCut) targetRarity = 'mythic';
    else if (r < epicCut) targetRarity = 'epic';
    else if (r < rareCut) targetRarity = 'rare';
    else if (r < uncommonCut) targetRarity = 'uncommon';
    else targetRarity = 'common';
  }

  const bucket = capsule.items.filter((i) => i.rarity === targetRarity);
  const pool = bucket.length > 0 ? bucket : capsule.items;

  // Smart unowned boost (72% chance to pull an uncollected item in that rarity tier)
  if (options?.discoveredIds) {
    const unowned = pool.filter((i) => !options.discoveredIds!.has(i.catalogId));
    if (unowned.length > 0 && Math.random() < 0.72) {
      return unowned[Math.floor(Math.random() * unowned.length)];
    }
  }

  return pool[Math.floor(Math.random() * pool.length)];
}

export function rollRetiredVaultItem(
  options?: { prioritizeGrailIds?: string[]; boostRare?: boolean; nowMs?: number }
): CatalogItem {
  const activeMonth = getCurrentCalendarMonth(options?.nowMs);
  const retiredPool = ALL_VAULT_CATALOG_ITEMS.filter((it) => it.vaultMonth !== activeMonth);

  // Small chance (28%) to spotlight one of the player's starred retired Grails when hunting!
  if (options?.prioritizeGrailIds && options.prioritizeGrailIds.length > 0 && Math.random() < 0.28) {
    const grailMatches = retiredPool.filter((it) => options.prioritizeGrailIds!.includes(it.catalogId));
    if (grailMatches.length > 0) {
      return grailMatches[Math.floor(Math.random() * grailMatches.length)];
    }
  }

  const r = Math.random();
  const mythicCutoff = options?.boostRare ? 0.12 : 0.07;
  const epicCutoff = options?.boostRare ? 0.34 : 0.24;
  const rareCutoff = options?.boostRare ? 0.68 : 0.56;
  const uncommonCutoff = 0.84;

  let target: Rarity = 'common';
  if (r < mythicCutoff) target = 'mythic';
  else if (r < epicCutoff) target = 'epic';
  else if (r < rareCutoff) target = 'rare';
  else if (r < uncommonCutoff) target = 'uncommon';

  const bucket = retiredPool.filter((i) => i.rarity === target);
  const pool = bucket.length > 0 ? bucket : retiredPool;
  return pool[Math.floor(Math.random() * pool.length)];
}

export function formatProvenanceDate(nowMs = Date.now()): string {
  return new Date(nowMs).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function buildVaultProvenance(
  source: VaultAcquisitionSource,
  pricePaid: string,
  customNote?: string
): ItemProvenance {
  const defaultNotes: Record<VaultAcquisitionSource, string> = {
    'Monthly Spotlight Banner': `Pulled live during the Monthly Spotlight Banner for ${pricePaid}`,
    'Midnight Thrift Flash Pop-Up': `Recovered from Midnight Thrift Flash Pop-Up for ${pricePaid}`,
    'Live Thrift Auction': `Sniped at Live Thrift Auction for ${pricePaid}`,
    'Weekend Time-Capsule Grab': `Unearthed from the Sunday Time-Capsule Grab for ${pricePaid}`,
    'Vault Archive': `Catalogued in the Vault Archive (${pricePaid})`,
  };
  return {
    acquiredDate: formatProvenanceDate(),
    acquisitionSource: source,
    pricePaid,
    note: customNote ?? defaultNotes[source],
  };
}

// ============================================================================
// MUSEUM CURATOR PRESTIGE RANKS (1, 5, 15, 30 Vaulted Artifacts)
// ============================================================================

export interface CuratorRankTier {
  id: string;
  title: string;
  minArtifacts: number;
  accentColor: string;
  badgeText: string;
  perk: string;
}

export const CURATOR_RANKS: CuratorRankTier[] = [
  {
    id: 'unranked',
    title: 'Gallery Visitor',
    minArtifacts: 0,
    accentColor: '#94A3B8',
    badgeText: '0 Artifacts',
    perk: 'Acquire your first Monthly Vault piece to earn Novice Archivist.',
  },
  {
    id: 'novice_archivist',
    title: 'Novice Archivist',
    minArtifacts: 1,
    accentColor: '#34D399',
    badgeText: '1+ Artifacts',
    perk: 'Velvet Museum Wing Pedestals Illuminated',
  },
  {
    id: 'relic_hunter',
    title: 'Relic Hunter',
    minArtifacts: 5,
    accentColor: '#38BDF8',
    badgeText: '5+ Artifacts',
    perk: 'Boosted Grail Radar Tracking in Live Auctions',
  },
  {
    id: 'vault_curator',
    title: 'Vault Curator',
    minArtifacts: 15,
    accentColor: '#C084FC',
    badgeText: '15+ Artifacts',
    perk: 'VIP Gold Trim Pedestal Spotlights',
  },
  {
    id: 'grand_mythic_collector',
    title: 'Grand Mythic Collector',
    minArtifacts: 30,
    accentColor: '#FBBF24',
    badgeText: '30+ Artifacts',
    perk: 'Supreme Museum Patron Prestige Crest',
  },
];

export function countOwnedVaultArtifacts(
  inventory: OwnedItem[],
  discoveredIds: string[]
): number {
  const ownedSet = new Set<string>(discoveredIds);
  for (const it of inventory) ownedSet.add(it.catalogId);
  return ALL_VAULT_CATALOG_ITEMS.filter((it) => ownedSet.has(it.catalogId)).length;
}

export function getCuratorRank(ownedVaultCount: number): {
  current: CuratorRankTier;
  next: CuratorRankTier | null;
  progress: number;
} {
  let idx = 0;
  for (let i = 0; i < CURATOR_RANKS.length; i++) {
    if (ownedVaultCount >= CURATOR_RANKS[i].minArtifacts) idx = i;
  }
  const current = CURATOR_RANKS[idx];
  const next = CURATOR_RANKS[idx + 1] ?? null;
  const progress = next
    ? Math.min(
        1,
        Math.max(0, (ownedVaultCount - current.minArtifacts) / Math.max(1, next.minArtifacts - current.minArtifacts))
      )
    : 1;
  return { current, next, progress };
}
