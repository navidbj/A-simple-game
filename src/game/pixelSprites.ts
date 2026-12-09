import { FACTIONS, NEUTRAL_STYLE } from './constants';
import type { FactionId } from './types';

/**
 * Procedural 16-bit Pixel-Art Sprite Atlas
 * Renders crisp multi-shaded pixel sprites onto tiny offscreen canvases and draws
 * them with imageSmoothingEnabled = false for authentic high-craft retro strategy visuals.
 */

type PaletteMap = Record<string, string>;

function bakeSprite(rows: string[], palette: PaletteMap): HTMLCanvasElement {
  const h = rows.length;
  const w = rows[0].length;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  for (let y = 0; y < h; y++) {
    const row = rows[y];
    for (let x = 0; x < w; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return c;
}

function bakeFlippedSprite(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  ctx.translate(src.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(src, 0, 0);
  return c;
}

// 1. Detailed 24x22 16-bit Pixel-Art High Fantasy Castle Fortress Sprite
const CASTLE_GRID = [
  '...........K............',
  '..........KRR...........',
  '..........KRRR..........',
  '..........KRR...........',
  '..........K.............',
  '.........KAK............',
  '........KMRMK...........',
  '.......KMRRRMK..........',
  '..K...KMMMMMMMK...K.....',
  '.KAK..KLLLLLLLK..KAK....',
  'KMRMK.KLSSKSSLK.KMRMK...',
  'KSSSKKKSSSSSSSKKKSSSK...',
  'KSDSKSKSDSSSDSKSKSDSK...',
  'KSSSKLKKKKKKKKKLKSSSK...',
  'KSSSKSSKSSSKSSKSKSSSK...',
  'KSDSKSSKAAAKSSKSKSDSK...',
  'KSSSKSSKAGAKSSKSKSSSK...',
  'KSSSKSSKGBGKSSKSKSSSK...',
  'KSSSKSSKGBGKSSKSKSSSK...',
  'KDDDKDDKGGGKDDKDKDDDK...',
  'KKKKKKKKKKKKKKKKKKKKK...',
  '........................',
];

const CASTLE_GRID_FLASH = CASTLE_GRID.map((r) =>
  r.replace(/[SLDMGAB]/g, 'W')
);

// 1b. Compact 18x18 Timber & Stone Outpost Keep (for small/neutral garrisons)
const CASTLE_SMALL_GRID = [
  '........K.........',
  '.......KRR........',
  '.......KRRR.......',
  '.......K..........',
  '......KMK.........',
  '.....KMRMK........',
  '....KMMMMMK.......',
  '...KBBBBBBBK......',
  '...KBSSKSSBK......',
  '..KKSSSSSSSKK.....',
  '..KSDSSSDSKSK.....',
  '..KSSKBBBKSSK.....',
  '..KSSKBDGKSSK.....',
  '..KSSKBDGKSSK.....',
  '..KDDKGGGKDDK.....',
  '..KKKKKKKKKKK.....',
  '..................',
  '..................',
];

const CASTLE_SMALL_FLASH = CASTLE_SMALL_GRID.map((r) =>
  r.replace(/[SLDMGB]/g, 'W')
);

// 1c. Majestic 26x25 Grand Imperial Marble & Gold Citadel (for powerful fortified strongholds)
const CASTLE_GRAND_GRID = [
  '............K.............',
  '...........KRR............',
  '...........KRRR...........',
  '...........KRR............',
  '...........K..............',
  '..........KAK.............',
  '....K....KAYAK....K.......',
  '...KRR..KAMRMAK..KRR......',
  '...K...KAMRRRMAK...K......',
  '..KAK.KAAAAAAAAAK.KAK.....',
  '.KMRMK.KIIIIIIIK.KMRMK....',
  'KMRRRMKKILLKLLIKKMRRRMK...',
  'KIIIIIKKAALLLAAKKIIIIIK...',
  'KILIKAKILLSASLLIKAKILIK...',
  'KSSSKKLKKKKKKKKKLKKSSSK...',
  'KSSSKSSKIIIAIIIKSSKSSSK...',
  'KSDSKSSKIAAAAAIKSSKSDSK...',
  'KSSSKSSKGGDDGGGKSSKSSSK...',
  'KSSSKSSKGGAYGGGKSSKSSSK...',
  'KSSSKSSKGGDDGGGKSSKSSSK...',
  'KSSSKSSKGGDDGGGKSSKSSSK...',
  'KDDDKDDKGGGGGGGKDDKDDDK...',
  'KKKKKKKKKKKKKKKKKKKKKKK...',
  '..........................',
  '..........................',
];

const CASTLE_GRAND_FLASH = CASTLE_GRAND_GRID.map((r) =>
  r.replace(/[SLDMGAYI]/g, 'W')
);

// 2. 16-Frame 16-bit Pixel-Art Soldier (4 Walk + 6 Attack + 6 Gradual Death) on 20x16 canvas
function normSpriteGrid(rows: string[], w = 20, h = 16): string[] {
  const out: string[] = [];
  for (let r = 0; r < h; r++) {
    const line = rows[r] ?? '';
    out.push(line.padEnd(w, '.').slice(0, w));
  }
  return out;
}

const SOLDIER_WALK_GRIDS = [
  normSpriteGrid([
    '....................',
    '......KKK...........',
    '.....KHHHK..K.......',
    '.....KFFFKK.S.......',
    '....KKRRKK..S.......',
    '...KBPPRRK..S.......',
    '...KBBPRRKKKS.......',
    '...KBBPRRK..K.......',
    '....KPRRRK..........',
    '.....KKKK...........',
    '.....KDDK...........',
    '....KDK.KDK.........',
    '....KK...KK.........',
    '....................',
  ]),
  normSpriteGrid([
    '......KKK...........',
    '.....KHHHK..K.......',
    '.....KFFFKK.S.......',
    '....KKRRKK..S.......',
    '...KBPPRRK..S.......',
    '...KBBPRRKKKS.......',
    '...KBBPRRK..K.......',
    '....KPRRRK..........',
    '.....KKKK...........',
    '.....KDDK...........',
    '.....KDKDK..........',
    '.....KK.KK..........',
    '....................',
  ]),
  normSpriteGrid([
    '....................',
    '......KKK...........',
    '.....KHHHK...K......',
    '.....KFFFKK..S......',
    '....KKRRKK..KS......',
    '...KBPPRRK..S.......',
    '...KBBPRRKKKS.......',
    '...KBBPRRK..K.......',
    '....KPRRRK..........',
    '.....KKKK...........',
    '.....KDDK...........',
    '....KDKDK...........',
    '...KK..KK...........',
    '....................',
  ]),
  normSpriteGrid([
    '....................',
    '......KKK...........',
    '.....KHHHK..K.......',
    '.....KFFFKK.S.......',
    '....KKRRKK..S.......',
    '...KBPPRRKKKS.......',
    '...KBBPRRK..S.......',
    '...KBBPRRK..K.......',
    '....KPRRRK..........',
    '.....KKKK...........',
    '.....KDDK...........',
    '....KDK.DK..........',
    '....KK..KK..........',
    '....................',
  ]),
];

const SOLDIER_ATK_GRIDS = [
  normSpriteGrid([
    '....................',
    '....................',
    '......KKK...........',
    '.....KHHHK...K......',
    '.....KFFFKK.KS......',
    '....KKRRKK..SK......',
    '...KBPPRRKKKS.......',
    '...KBBPRRKKK........',
    '...KBBPRRK..........',
    '....KPRRRK..........',
    '.....KKKK...........',
    '....KDD.DK..........',
    '...KDK..KDK.........',
    '...KK....KK.........',
  ]),
  normSpriteGrid([
    '....................',
    '.KK...KKK...........',
    '.KSK.KHHHK..........',
    '..KSKKFFFKK.........',
    '...KKKRRKK..........',
    '...KBPPRRK..........',
    '...KBBPRRKK.........',
    '...KBBPRRK..........',
    '....KPRRRK..........',
    '.....KKKK...........',
    '....KDD.DK..........',
    '...KDK...KDK........',
    '...KK.....KK........',
    '....................',
  ]),
  normSpriteGrid([
    '...........KKK......',
    '.......KKK..SSS.....',
    '......KHHHK..KK.....',
    '......KFFFKK........',
    '.....KKRRKKK........',
    '....KBPPRRK.........',
    '....KBBPRRK.........',
    '....KBBPRRK.........',
    '.....KPRRRK.........',
    '......KKKK..........',
    '.....KDD.DK.........',
    '....KDK...KDK.......',
    '....KK.....KK.......',
    '....................',
  ]),
  normSpriteGrid([
    '............WWWW....',
    '.......KKK.....WW...',
    '......KHHHK.....WW..',
    '......KFFFKK.....W..',
    '.....KKRRKK.KKKKKK..',
    '....KBPPRRKKSSSSSW..',
    '....KBBPRRKKWKKKKK..',
    '....KBBPRRK...WW....',
    '.....KPRRRK.........',
    '......KKKK..........',
    '....KDK..KDK........',
    '...KDK....KDK.......',
    '...KK......KK.......',
    '....................',
  ]),
  normSpriteGrid([
    '....................',
    '.......KKK..........',
    '......KHHHK.........',
    '......KFFFKK........',
    '.....KKRRKK.........',
    '....KBPPRRKK........',
    '....KBBPRRKKK.......',
    '....KBBPRRK.KSK..W..',
    '.....KPRRRK..KSK.W..',
    '......KKKK....KSK...',
    '....KDK..KDK...KK...',
    '...KDK....KDK.......',
    '...KK......KK.......',
    '....................',
  ]),
  normSpriteGrid([
    '....................',
    '......KKK...........',
    '.....KHHHK..........',
    '.....KFFFKK...K.....',
    '....KKRRKK...KS.....',
    '...KBPPRRK..KS......',
    '...KBBPRRKKKS.......',
    '...KBBPRRK..K.......',
    '....KPRRRK..........',
    '.....KKKK...........',
    '.....KDDK...........',
    '....KDK.KDK.........',
    '....KK...KK.........',
    '....................',
  ]),
];

const SOLDIER_DEATH_GRIDS = [
  normSpriteGrid([
    '....................',
    '....KKK.............',
    '...KHHHK....C.......',
    '...KFFFKK..C........',
    '..KKRRKK....K.......',
    '..KPRRRK...KS.......',
    '.KBBPRRK..KS........',
    '.KBBPRRKKK..........',
    '..KPRRRK............',
    '...KKKK.............',
    '..KDK..KDK..........',
    '.KK......KK.........',
    '....................',
    '....................',
  ]),
  normSpriteGrid([
    '....................',
    '....................',
    '...KKK..............',
    '..KHHHK.............',
    '..KFFFKK...C........',
    '.KKRRKK.............',
    '.KBPPRRK............',
    '.KBBPRRKK...........',
    '..KPRRRK....K.......',
    '...KKKK.....KS......',
    '..KDK.KDK....KS.....',
    '.KK.....KK....K.....',
    '....................',
    '....................',
  ]),
  normSpriteGrid([
    '....................',
    '....................',
    '....................',
    '....................',
    '....KKK.............',
    '...KHHHK............',
    '...KFFFKK...........',
    '..KKRRKK............',
    '.KBPPRRK............',
    '.KBBPRRKK...........',
    '..KPRRRK...C........',
    '..KDDKKK...KSSSK....',
    '.KDK.KDDKK..........',
    '.KK...KKKK..........',
  ]),
  normSpriteGrid([
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '...KKK..............',
    '..KHHHFK............',
    '..KKRRRPK...........',
    '...KBBBPRKK.........',
    '....KKPRRDKK..C.....',
    '.....KDDDKKK........',
    '....KK.KK..KSSSK....',
    '....................',
  ]),
  normSpriteGrid([
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '..KKKK..............',
    '.KHHHFKKKKK.........',
    '.KHHHRRPPDDKK..C....',
    '..KKKBBBBKKDDK......',
    '....KKKKKK..KK......',
    '..KSSSK.............',
  ]),
  normSpriteGrid([
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '..KKKK..............',
    '.KHHHFKKKKKK...C....',
    '.KHHHRRPPDDDK.......',
    '..KKKBBBBKKDK.......',
    '....KKKKKK.KK.KSSSK.',
  ]),
];

// 3. 16-Frame Elite Armored Captain / Banner Knight on 20x16 canvas
const ELITE_WALK_GRIDS = [
  normSpriteGrid([
    '.....KGGK...........',
    '....KRRRRK..K.......',
    '....KHHHHK..S.......',
    '...KHKKKKHK.S.......',
    '..KKRRRRKK..S.......',
    '.KGPRRRRGK..S.......',
    '.KGGPRRRGKKKS.......',
    '.KGGPRRRGK..K.......',
    '..KGRRRRGK..........',
    '...KGGGGK...........',
    '...KDDKDK...........',
    '..KDK..KDK..........',
    '..KK....KK..........',
    '....................',
  ]),
  normSpriteGrid([
    '....KRRRRK..K.......',
    '....KHHHHK..S.......',
    '...KHKKKKHK.S.......',
    '..KKRRRRKK..S.......',
    '.KGPRRRRGK..S.......',
    '.KGGPRRRGKKKS.......',
    '.KGGPRRRGK..K.......',
    '..KGRRRRGK..........',
    '...KGGGGK...........',
    '...KDDKDK...........',
    '...KDKDDK...........',
    '...KK..KK...........',
    '....................',
    '....................',
  ]),
  normSpriteGrid([
    '.....KGGK...........',
    '....KRRRRK...K......',
    '....KHHHHK...S......',
    '...KHKKKKHK.KS......',
    '..KKRRRRKK..S.......',
    '.KGPRRRRGK..S.......',
    '.KGGPRRRGKKKS.......',
    '.KGGPRRRGK..K.......',
    '..KGRRRRGK..........',
    '...KGGGGK...........',
    '...KDDKDK...........',
    '..KDK.KDK...........',
    '.KK....KK...........',
    '....................',
  ]),
  normSpriteGrid([
    '.....KGGK...........',
    '....KRRRRK..K.......',
    '....KHHHHK..S.......',
    '...KHKKKKHK.S.......',
    '..KKRRRRKK..S.......',
    '.KGPRRRRGKKKS.......',
    '.KGGPRRRGK..S.......',
    '.KGGPRRRGK..K.......',
    '..KGRRRRGK..........',
    '...KGGGGK...........',
    '...KDDKDK...........',
    '..KDK..DK...........',
    '..KK...KK...........',
    '....................',
  ]),
];

const ELITE_ATK_GRIDS = [
  normSpriteGrid([
    '....................',
    '.....KGGK...........',
    '....KRRRRK...K......',
    '....KHHHHK..KS......',
    '...KHKKKKHK.SK......',
    '..KKRRRRKKKKS.......',
    '.KGPRRRRGKKK........',
    '.KGGPRRRGK..........',
    '..KGRRRRGK..........',
    '...KGGGGK...........',
    '..KDDK.KDK..........',
    '.KDK....KDK.........',
    '.KK......KK.........',
    '....................',
  ]),
  normSpriteGrid([
    '.KK..KGGK...........',
    '.KSKKRRRRK..........',
    '..KSKHHHHK..........',
    '...KKHKKKKHK........',
    '..KKRRRRKK..........',
    '.KGPRRRRGK..........',
    '.KGGPRRRGKK.........',
    '.KGGPRRRGK..........',
    '..KGRRRRGK..........',
    '...KGGGGK...........',
    '..KDDK..KDK.........',
    '.KDK.....KDK........',
    '.KK.......KK........',
    '....................',
  ]),
  normSpriteGrid([
    '......KGGK..KKK.....',
    '.....KRRRRK..SSS....',
    '.....KHHHHK...KK....',
    '....KHKKKKHK........',
    '...KKRRRRKKK........',
    '..KGPRRRRGK.........',
    '..KGGPRRRGK.........',
    '..KGGPRRRGK.........',
    '...KGRRRRGK.........',
    '....KGGGGK..........',
    '...KDDK.KDK.........',
    '..KDK....KDK........',
    '..KK......KK........',
    '....................',
  ]),
  normSpriteGrid([
    '......KGGK....WWWW..',
    '.....KRRRRK......WW.',
    '.....KHHHHK.......WW',
    '....KHKKKKHK.KKKKKKW',
    '...KKRRRRKKKSSSSSSSW',
    '..KGPRRRRGKKWKKKKKK.',
    '..KGGPRRRGK....WW...',
    '..KGGPRRRGK.........',
    '...KGRRRRGK.........',
    '....KGGGGK..........',
    '...KDK...KDK........',
    '..KDK.....KDK.......',
    '..KK.......KK.......',
    '....................',
  ]),
  normSpriteGrid([
    '......KGGK..........',
    '.....KRRRRK.........',
    '.....KHHHHK.........',
    '....KHKKKKHK........',
    '...KKRRRRKK.........',
    '..KGPRRRRGKK........',
    '..KGGPRRRGKKK.......',
    '..KGGPRRRGK.KSK..W..',
    '...KGRRRRGK..KSK.W..',
    '....KGGGGK....KSK...',
    '...KDK...KDK...KK...',
    '..KDK.....KDK.......',
    '..KK.......KK.......',
    '....................',
  ]),
  normSpriteGrid([
    '.....KGGK...........',
    '....KRRRRK..........',
    '....KHHHHK....K.....',
    '...KHKKKKHK..KS.....',
    '..KKRRRRKK..KS......',
    '.KGPRRRRGKKKS.......',
    '.KGGPRRRGK..K.......',
    '.KGGPRRRGK..........',
    '..KGRRRRGK..........',
    '...KGGGGK...........',
    '...KDDKDK...........',
    '..KDK..KDK..........',
    '..KK....KK..........',
    '....................',
  ]),
];

const ELITE_DEATH_GRIDS = [
  normSpriteGrid([
    '....................',
    '...KGGK.....C.......',
    '..KRRRRK...C........',
    '..KHHHHK............',
    '.KHKKKKHK....K......',
    '.KKRRRRKK...KS......',
    'KGPRRRRGK..KS.......',
    'KGGPRRRGKKK.........',
    '.KGRRRRGK...........',
    '..KGGGGK............',
    '.KDK..KDK...........',
    'KK......KK..........',
    '....................',
    '....................',
  ]),
  normSpriteGrid([
    '....................',
    '....................',
    '..KGGK..............',
    '.KRRRRK.............',
    '.KHHHHK....C........',
    'KHKKKKHK............',
    'KKRRRRKK............',
    'KGPRRRRGKK..........',
    '.KGRRRRGK...K.......',
    '..KGGGGK....KS......',
    '.KDK..KDK....KS.....',
    'KK......KK....K.....',
    '....................',
    '....................',
  ]),
  normSpriteGrid([
    '....................',
    '....................',
    '....................',
    '...KGGK.............',
    '..KRRRRK............',
    '..KHHHHK............',
    '.KHKKKKHK...........',
    '.KKRRRRKK...........',
    'KGPRRRRGK...........',
    'KGGPRRRGKK..........',
    '.KGRRRRGK..C........',
    '.KGGDDKKK..KSSSK....',
    '.KDK.KDDKK..........',
    '.KK...KKKK..........',
  ]),
  normSpriteGrid([
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '..KGGK..............',
    '.KRRHHHK............',
    '.KKHKKKKHK..........',
    '..KGGPRRRGKK..C.....',
    '...KKGGGGRDDK.......',
    '....KDDDDKKK........',
    '...KK..KK..KSSSK....',
    '....................',
    '....................',
  ]),
  normSpriteGrid([
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '.KGGKKKK............',
    'KRRHHHHKKKKKK..C....',
    '.KKHHHHGRRPDDDK.....',
    '..KKKKGGGGKKDDK.....',
    '.....KKKKKK.KK......',
    '...KSSSK............',
    '....................',
  ]),
  normSpriteGrid([
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '....................',
    '.KGGKKKK............',
    'KRRHHHHKKKKKK..C....',
    '.KKHHHHGRRPDDDK.....',
    '..KKKKGGGGKKDDK.....',
    '.....KKKKKK.KK......',
    '...KSSSK............',
  ]),
];

// 4. Pixel-Art Constructed Building Annex Sprites — High Fantasy Medieval Theme (Lv.1 Timber & Stone -> Lv.2 Dressed Stone & Faction Slate -> Lv.3 Ivory Marble & Gold)

// 4a. BARRACKS: Lv.1 Timber & Stone Camp (14x10) -> Lv.2 Dressed-Stone Garrison (16x13) -> Lv.3 Gilded Marble Knight Academy (18x16)
const BARRACKS_LV1_GRID = [
  '......K.......',
  '.....KRR......',
  '.....K........',
  '....KMMK......',
  '...KMRRMK.....',
  '..KBBBBBBK....',
  '.KBBKRRKBBK...',
  '.KBSKDDKSBK...',
  '.KSSKDDKSSK...',
  '.KKKKKKKKKK...',
];

const BARRACKS_LV2_GRID = [
  '.......K........',
  '......KRRK......',
  '......KRR.......',
  '......K.........',
  '..K..KMK..K.....',
  '.KMKMRRRMKMK....',
  '.KLLRRRRRLLK....',
  '.KLSKMMMKSLK....',
  '.KSSKBBBKSSK....',
  '.KSSKBDKSSSK....',
  '.KDSKBDDKSDK....',
  '.KDDKDDDKDDK....',
  '.KKKKKKKKKKK....',
];

const BARRACKS_LV3_GRID = [
  '........K.........',
  '.......KRRK.......',
  '.......KRR........',
  '..K....K....K.....',
  '.KGY..KGY..KGY....',
  '.KAK.KGGGK.KAK....',
  'KGRGKGMRMGKGRGK...',
  'KWWGGRRRRRGGWWK...',
  'KWLKGGMMMGKKLWK...',
  'KWWKGRGYGRKKWWK...',
  'KSSKGDDDDGKKSSK...',
  'KLSKGDDYDGKKSLK...',
  'KSSKGDDDDGKKSSK...',
  'KDDKGGGGGGKKDDK...',
  'KKKKKKKKKKKKKKK...',
  '..................',
];

// 4b. DEFENSE TOWER: Lv.1 Timber & Stone Watchtower (10x12) -> Lv.2 Iron-Bound Stone Bastion (12x16) -> Lv.3 Gilded Marble Arcane Spire (14x19)
const TOWER_LV1_GRID = [
  '.K.K.K.K..',
  '.KBBBBBK..',
  '.KBbYbBK..',
  '..KBBBK...',
  '..KSSSK...',
  '..KSDSK...',
  '..KSSSK...',
  '..KSDDK...',
  '..KSSSK...',
  '.KKSSSKK..',
  '.KDDDDDK..',
  '.KKKKKKK..',
];

const TOWER_LV2_GRID = [
  '.....KK.....',
  '....KCCK....',
  '....KBCK....',
  '.K.KKKKKK.K.',
  '.KKIIIIIIKK.',
  '.KLLLLLLLLK.',
  '..KISBBISK..',
  '..KISCCISK..',
  '..KISBBISK..',
  '..KIDSSDIK..',
  '..KISSSSIK..',
  '..KIDDDDIK..',
  '.KKISSSSIKK.',
  '.KIIIDDDIIK.',
  '.KDDDDDDDDK.',
  '.KKKKKKKKKK.',
];

const TOWER_LV3_GRID = [
  '......KK......',
  '.....KYYK.....',
  '....KYCCYK....',
  '....KCCBCK....',
  '.....KBBK.....',
  '.K..KKGGKK..K.',
  'KGGKGWWWWGKGGK',
  '.KKGWLLCCLLGKK',
  '..KGWLCBBLWGK.',
  '..KGWLLCCLLGK.',
  '..KGLWDBBDWGK.',
  '..KGGWWWWWGGK.',
  '..KGWLCBBLWGK.',
  '..KGWWLDDWWGK.',
  '.KKGGWWLLWGGKK',
  '.KGWLLGGGGLLWK',
  '.KLDDDGGGGDDDK',
  '.KGGGGGGGGGGGK',
  '.KKKKKKKKKKKKK',
];

// 4c. MINE & MARKET: Lv.1 Timber-Braced Mine (12x8) -> Lv.2 Stone Quarry & Guild Market (15x11) -> Lv.3 Gilded Marble Royal Treasury (16x13)
const MINE_LV1_GRID = [
  '....KKKK....',
  '..KKBBBBKK..',
  '.KBBSSSSbbK.',
  '.KBDKKKKDBK.',
  '.KBDKGGKDBK.',
  '.KBDKGYKDBK.',
  '.KBBKKKKBBK.',
  '.KKKKKKKKKK.',
];

const MINE_LV2_GRID = [
  '.....KKKKK.....',
  '...KKLLLLLKK...',
  '..KLLSSSSSLLK..',
  '.KLSSBBBBSSSLK.',
  '.KLSKKKKKKKKSLK',
  '.KLSKDDGGDDKSLK',
  '.KDSKDGGYGDKSDK',
  '.KDDKDDGGDDKDDK',
  'KBBKKKKKKKKKKBK',
  'KGGYDDDDDDYGGGK',
  'KKKKKKKKKKKKKKK',
];

const MINE_LV3_GRID = [
  '......KKKK......',
  '....KKYYYYKK....',
  '...KYYGGGGYYK...',
  '..KYGGYYYYGGYK..',
  '.KKGGGGGGGGGGKK.',
  '.KWWGGRRRRGGWWK.',
  '.KWLKGGGGGGKLWK.',
  '.KWSKGYYYYGKSWK.',
  '.KWLKGYGGYGKLWK.',
  '.KDSKGYYYYGKSDK.',
  'KKGGKGGGGGGKGGKK',
  'KYYYYGGGGGGYYYYK',
  'KKKKKKKKKKKKKKKK',
];

// 4d. WAR FORGE: Lv.1 Timber & Stone Smithy (12x9) -> Lv.2 Twin-Chimney Steel Foundry (15x12) -> Lv.3 Gilded Marble Dragon-Forge (16x15)
const FORGE_LV1_GRID = [
  '........KK..',
  '.......KCCK.',
  '..KKKK.KSSK.',
  '.KBBBBKKSSK.',
  '.KDDDDKKSSK.',
  '.KDOODKSSSK.',
  '.KDOYDKSSSK.',
  '.KDDDDKDDDK.',
  '.KKKKKKKKKK.',
];

const FORGE_LV2_GRID = [
  '..KK.......KK..',
  '.KCCK.....KCCK.',
  '.KSSK.KKK.KSSK.',
  '.KSSKKIIIKKSSK.',
  '.KSSKIIIIKKSSK.',
  'KIIIIMMMMMIIIIK',
  'KIDDDKKKKKDDDIK',
  'KIDDKOOOOOKDDIK',
  'KIDDKOYYOOKDDIK',
  'KIDDKOYYOOKSIIK',
  'KDDDDKKKKKDDDDK',
  'KKKKKKKKKKKKKKK',
];

const FORGE_LV3_GRID = [
  '.KK....KK....KK.',
  'KGGK..KOOY..KGGK',
  '.KWK.KOOOOYK.KWK',
  '.KWK.KGGGGGKKWK.',
  '.KWGKIIOOIIKGWK.',
  'KGGWWWIIGGWWIGGK',
  'KWWGGMMMMMMGGWWK',
  'KWGGKKKKKKKKGGWK',
  'KWDKOOYYYYOOKDWK',
  'KWDKOYYWWYYOKDWK',
  'KWDKOYYYYYYOKDWK',
  'KWGKOOOOOOOOOKGK',
  'KGGKKKKKKKKKKGGK',
  'KDDGGGGGGGGGGDDK',
  'KKKKKKKKKKKKKKKK',
];

// 4e. PORT: Lv.1 Timber Pier (14x11) -> Lv.2 Stone Harbor & Crane (16x13) -> Lv.3 Grand Gilded Marble Harbor (18x15)
const PORT_LV1_GRID = [
  '..KK..........',
  '.KYYK.........',
  '.KBBK....K....',
  '.KRRK...KPK...',
  '.KBBK...KPPK..',
  '.KRRK...KPK...',
  'KBBBBKKKKKKK..',
  'KBBBBBBBBBBBK.',
  'KDBDBDBDBDBDK.',
  '.K.K..K..K.K..',
  '.K.K..K..K.K..',
];

const PORT_LV2_GRID = [
  '..KK............',
  '.KYYK......KK...',
  '.KWWK.....KBBK..',
  '.KRRK....KB..K..',
  '.KWWK...KB..KPK.',
  '.KRRK...KB..KPPK',
  '.KWWK...KB..KPK.',
  'KLLLLKKKBBKKKKK.',
  'KSSSSSSSSSSSSSSK',
  'KSDSSSDSSSDSSSDK',
  'KDDDDDDDDDDDDDDK',
  '.KK..KK..KK..KK.',
  '.KK..KK..KK..KK.',
];

const PORT_LV3_GRID = [
  '...KK.............',
  '..KGYK.......K....',
  '.KGYYGK.....KRR...',
  '..KWWK..K...K.....',
  '..KRRK.KRR..KGGK..',
  '..KWWK.K...KGRRGK.',
  '..KRRK.K...KGGGGK.',
  '.KGWWGKKGGKKWWWWK.',
  'KGGGGGGGGGGGGGGGGK',
  'KWWLLGWWLLGWWLLWWK',
  'KLLSSGLLSSGLLSSLLK',
  'KDDDDGDDDDGDDDDDDK',
  'KKKKKKKKKKKKKKKKKK',
  '.KG..KG..KG..KG...',
  '.KK..KK..KK..KK...',
];

// 4b. Animated 16x14 16-Bit Pixel-Art Medieval Warship (2 Wave / Sail Frames)
const SHIP_FRAME_A = [
  '.......KK.......',
  '......KRRK......',
  '......K.K.......',
  '....KKKKKKK.....',
  '...KWWWRWWWK....',
  '...KWWWRWWWK....',
  '...KWWPRRWWK....',
  '...KLLPRRLLK....',
  '....KKKKKKK.....',
  '.KKKKKKBKKKKKK..',
  '..KBBBBBBBBBK...',
  '...KDDGDDGDK....',
  '..CCKKKKKKKCC...',
  '....CC...CC.....',
];

const SHIP_FRAME_B = [
  '................',
  '.......KK.......',
  '......KRRRK.....',
  '......K.K.......',
  '....KKKKKKK.....',
  '...KWWWRWWWK....',
  '...KWWPRRWWK....',
  '...KLLPRRLLK....',
  '....KKKKKKK.....',
  '.KKKKKKBKKKKKK..',
  '..KBBBBBBBBBK...',
  '...KDDGDDGDK....',
  '.CC.KKKKKKK.CC..',
  '..CC.......CC...',
];

const ELITE_SHIP_FRAME_A = [
  '.......KGGK.....',
  '......KRRRK.....',
  '......K.K.......',
  '...KKKKKKKKK....',
  '..KGGWWRWWGGK...',
  '..KGGWPRRWGGK...',
  '..KGGWPRRWGGK...',
  '..KGGLLRRLLGK...',
  '...KKKKKKKKK....',
  '.KKKKKKGKKKKKK..',
  '..KBBGGBBGGBK...',
  '...KDDDDDDDK....',
  '..CCKKKKKKKCC...',
  '....CC...CC.....',
];

const ELITE_SHIP_FRAME_B = [
  '................',
  '.......KGGK.....',
  '......KRRRK.....',
  '......K.K.......',
  '...KKKKKKKKK....',
  '..KGGWWRWWGGK...',
  '..KGGWPRRWGGK...',
  '..KGGLLRRLLGK...',
  '...KKKKKKKKK....',
  '.KKKKKKGKKKKKK..',
  '..KBBGGBBGGBK...',
  '...KDDDDDDDK....',
  '.CC.KKKKKKK.CC..',
  '..CC.......CC...',
];

// 5. Painterly 16-bit Pixel-Art Terrain Props (Layered Woodlands, Alpine Massifs, Grounded Isometric Farms, Billowing Clouds)
const PINE_GRID = [
  '......k......',
  '.....kLk.....',
  '....kLLGk....',
  '....kLGGk....',
  '...kLLGGDk...',
  '..kLLGGGDk...',
  '...kGGDDk....',
  '..kLLGGGDk...',
  '.kLLGGGGDDk..',
  '..kGGGDDDk...',
  '.kLLGGGGDDk..',
  'kLLGGGGGDDDk.',
  '.kkGGDDDDkk..',
  '....kBBk.....',
  '...skBBks....',
  '...ssssss....',
];

const PINE_CLUSTER_GRID = [
  '.....k.............',
  '....kLk............',
  '...kLLGk......k....',
  '..kLLGGDk....kLk...',
  '...kGGDk....kLLGk..',
  '..kLLGGDk..kLLGGDk.',
  '.kLLGGGDDk..kGGDk..',
  '..kGGGDDk..kLLGGDk.',
  '.kLLGGGGDkkLLGGGDDk',
  'kLLGGGGGDDkGGGDDDk.',
  '.kkGGDDDDkLLGGGGDDk',
  '...kBBk..kLLGGGGDDk',
  '..skBBks..kkGGDDkk.',
  '..ssssss.....kBBk..',
  '............skBBks.',
  '............ssssss.',
];

const OAK_GRID = [
  '....kkkkkk....',
  '..kkLLLGGkkk..',
  '.kLLLLGGGGGGk.',
  'kLLLGGGGGGGDGk',
  'kLLGGGGGGDDDDk',
  'kLGGGGGGDDDDDk',
  '.kGGGGDDDDDDk.',
  '..kkkDDDDkkk..',
  '.....kBBk.....',
  '.....kBBk.....',
  '....skBBks....',
  '...ssssssss...',
];

// 5a. Three Organic Painterly Alpine Mountain Variants (soft earthy/mossy foothills, zero flat black bottom edge)
const MOUNTAIN_MASSIF_GRID = [
  '.........oo...............',
  '........oWWo..............',
  '.......oWWWWo.............',
  '......oWWWWWIo............',
  '.....oWWWWWWIIo...........',
  '....oWWLLWWWIISo..........',
  '...oLLLLRWWISSSDo.........',
  '..oLLLRRLLISSSDDDo..oo....',
  '..oLLRRLLSSSDDDDDooWWWo...',
  '.oLLRRRLSSSDDDDDDoWWLIIo..',
  '.oLRRRLLSSSDDDDDDLLLSSDo..',
  'oLLRRLLSSSDDDDDDLLSSDDDDo.',
  'oLRRLLSSSDDDDDDKLLSSDDDDo.',
  'eLRLLSSSDDDDDDDLLSSDDDDDe.',
  'meLLESSSDDDDDeLLLSSDDDmem.',
  '.memeeEDDDeeemeeEDDDeeee..',
  '..smemememss..ssmememms...',
];

const MOUNTAIN_CRAG_GRID = [
  '..........oo..........',
  '.........oWWo.........',
  '........oWWWWo........',
  '.......oWWWWWTo.......',
  '......oWWWWWWITo......',
  '.....oWWLLWWIISo......',
  '....oLLLRWWISSSDo.....',
  '...oLLRRLLISSSDDDo....',
  '..oLLRRRLSSSDDDDDDo...',
  '..oLRRRLLSSSDDDDDDo...',
  '.oLLRRLLSSSDDDDDDDDo..',
  '.oLRRLLSSSDDDDDDDDDo..',
  'eLLRLLSSSDDDDDDDDDDe..',
  'meLLESSSDDDDDDDDDmem..',
  '.memeeEDDDDDDDeemee...',
  '..ssmemememememess....',
];

const MOUNTAIN_RIDGE_GRID = [
  '......oo...........oo.....',
  '.....oWWo.........oWWo....',
  '....oWWWWo.......oWWWWo...',
  '...oWWWWWIo.....oWWWWIIo..',
  '..oWWLLWWIISo..oWWLWWISSo.',
  '.oLLLRRLLSSSDooLLLRLLSSSDo',
  '.oLLRRLLSSSDDDLLRRLLSSSDDo',
  'oLLRRRLSSSDDDDLLRLLSSSDDDo',
  'oLRRRLLSSSDDDLLRRLLSSSDDDo',
  'eLLRLLSSSDDDDLLRLLSSSDDDDe',
  'meLLESSSDDDDDLLESSSDDDDmem',
  '.memeeEDDDeeemeeEDDDeeee..',
  '..ssmememess..ssmememss...',
];

// 5b. Three Grounded 2:1 Isometric Agricultural Farm Plots (soft natural soil edges, crisp tilled crop rows)
const FARM_GOLDEN_WHEAT_GRID = [
  '..........eeeee...........',
  '........eeYYYYGee.........',
  '......eeYYGGYYYYGee.......',
  '....eeYYYYGGYYYYGGYee.....',
  '..eeYYGGYYYYGGYYYYGGYee...',
  '.eYYYYGGYYYYGGYYYYGGYYYe..',
  '.eGGYYYYGGYYYYGGYYYYGGGe..',
  '..eeYYYYGGYYYYGGYYYYGee...',
  '....eeGGYYYYGGYYYYGGYee...',
  '......eeYYYYGGYYYYGGGe....',
  '........eeGGYYYYGGYYee....',
  '..........eeYYYYGGee......',
  '............eeeeee........',
];

const FARM_GREEN_CROPS_GRID = [
  '..........ttttt...........',
  '........ttLLGGLtt.........',
  '......ttLLDDLLGGLtt.......',
  '....ttLLGGDDLLGGDDLtt.....',
  '..ttLLDDLLGGDDLLGGDDLtt...',
  '.tLLGGDDLLGGDDLLGGDDLLGt..',
  '.tDDLLGGDDLLGGDDLLGGDDDt..',
  '..ttLLGGDDLLGGDDLLGGDtt...',
  '....ttDDLLGGDDLLGGDDLtt...',
  '......ttLLGGDDLLGGDDDt....',
  '........ttDDLLGGDDLLtt....',
  '..........ttLLGGDDtt......',
  '............tttttt........',
];

const FARM_HARVEST_PATCH_GRID = [
  '..........eeeee...........',
  '........eeYYHYYee.........',
  '......eeYYHHHHYYYee.......',
  '....eeYYGGYYYYGGYee.......',
  '..eeYYYYGGYYYYGGYYtt......',
  '.eYYGGYYYYGGYYYYGGDDtt....',
  '.eGGYYYYGGYYYYGGLLGGDDtt..',
  '..eeYYYYGGYYYYDDLLGGDDLLt.',
  '....eeGGYYYYGGLLGGDDLLGGt.',
  '......eeYYYYDDLLGGDDLLDtt.',
  '........eeGGLLGGDDLLDtt...',
  '..........ttDDLLGGDtt.....',
  '............ttttttt.......',
];

// 5c. Tall Stately Persian Cypress Tree (سرو)
const CYPRESS_GRID = [
  '....k....',
  '...kLk...',
  '...kGLk..',
  '..kLLGk..',
  '..kLGGk..',
  '..kLGGDk.',
  '..kGGDDk.',
  '..kGGDDk.',
  '...kGDDk.',
  '...kDDk..',
  '....kBk..',
  '...skBks.',
  '...sssss.',
];

// 5d. Graceful Date Palm Tree (for Middle East & tropical shores)
const PALM_GRID = [
  '...kk..kk....',
  '.kkLLkkLLkk..',
  'kLLGGkkGGLLk.',
  '.kk.kYYk.kk..',
  '...kkBBkk....',
  '..k..kBk..k..',
  '.....kDk.....',
  '....kBk......',
  '....kDk......',
  '...kBk.......',
  '...kDk.......',
  '..skBks......',
  '..sssss......',
];

// 5e. Hand-Crafted Organic 16-Bit Billowing Coastal Cumulus Clouds
const CLOUD_WIDE_GRID = [
  '..............mmmmmm..................',
  '...........mmmWWWWWWmmm...............',
  '.........mmWWWWWWWWWWWWmm.............',
  '.......mmWWWWWWWWWWWWWWWWmm...mmmm....',
  '.....mmWWWWWWWWWWWWWWWWWWWWmmWWWWWWmm.',
  '...mmWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWm',
  '..mWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWm',
  '.mWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWCm',
  'mWWWWWWWWWWWWWWWWWCCCWWWWWWWWWWWWWCCCm',
  'mWWCCCCCCCCWWWWCCCCCCCCCCWWWWWWCCCCCCm',
  '.mCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCCm.',
  '..mCCCSSSSCCCCCCCCCCSSSSSCCCCCCCCSSm..',
  '...mmSSSSSSCCCCCCCCSSSSSSSCCCCCSSmm...',
  '.....mmmmSSSSSSSSSSSSSSSSSSSSSmmm.....',
  '.........mmmmmmmmmmmmmmmmmmmmm........',
];

const CLOUD_PUFF_GRID = [
  '.........mmmmm............',
  '.......mmWWWWWmm..........',
  '.....mmWWWWWWWWWmm........',
  '...mmWWWWWWWWWWWWWmm......',
  '..mWWWWWWWWWWWWWWWWWmm....',
  '.mWWWWWWWWWWWWWWWWWWWWm...',
  'mWWWWWWWWWWWWWWWWWWWWWCm..',
  'mWWWCCCCCCWWWWWCCCCCCCCCm.',
  '.mCCCCCCCCCCCCCCCCCCCCCCm.',
  '..mCCSSSSSCCCCCCCSSSSCCm..',
  '...mmSSSSSSSSSSSSSSSSmm...',
  '.....mmmmmmmmmmmmmmmm.....',
];

// 5d. Spinning Fertile Plain Windmill (Static Tower + 2-Frame Sails)
const WINDMILL_BASE_GRID = [
  '...KKKK...',
  '..KRRRRK..',
  '.KRRRRRRK.',
  '..KLLLLK..',
  '..KLSSLK..',
  '..KSSSSK..',
  '..KSDDSK..',
  '.KKSSSSKK.',
  '.KSSGGSSK.',
  '.KDDGGDDK.',
  '.KKKKKKKK.',
  '..........',
];

const WINDMILL_SAIL_A = [
  '....KKK....',
  '....KWK....',
  '....KWK....',
  '....KBK....',
  'KKKKKBKKKKK',
  'KWWBBYBBWWK',
  'KKKKKBKKKKK',
  '....KBK....',
  '....KWK....',
  '....KWK....',
  '....KKK....',
];

const WINDMILL_SAIL_B = [
  '.KK.....KK.',
  'KWWK...KWWK',
  '.KWBK.KBWK.',
  '..KBBKBBK..',
  '...KKBKK...',
  '....KBYK...',
  '...KKBKK...',
  '..KBBKBBK..',
  '.KWBK.KBWK.',
  'KWWK...KWWK',
  '.KK.....KK.',
];

// 5e. Ancient Persian Stone Arch Ruins with Ivy
const RUIN_GRID = [
  '..KKKKKKKK...',
  '.KLLLSSLLGK..',
  '.KLSKKKSSGGK.',
  '.KLSK.KSSK...',
  '.KDSK.KDSK.KK',
  '.KDSK.KDSKKLK',
  '.KDDK.KDDKSDK',
  'KKDDKKKDDKDDK',
  'KKKKKKKKKKKKK',
  '.............',
];

// 5f. Cozy Twin Village Hamlet with Glowing Warm Windows
const VILLAGE_GRID = [
  '..KKK....KKK..',
  '.KRRRK..KOOOK.',
  'KRRRRRKKOOOOOK',
  '.KWWWK..KWWWK.',
  '.KWYWK..KWWYK.',
  '.KWWDK..KWDWK.',
  '.KDDDK..KDDDK.',
  'KKKKKKKKKKKKKK',
  '..............',
];

// 5g. Desert Turquoise Oasis Pool
const OASIS_GRID = [
  '...KKKKKKKK...',
  '.KKSSSSSSSSKK.',
  'KSSTCCCCCCCSTK',
  'KSTCCLLLLCCSTK',
  'KSSTCCCCCCSTSK',
  '.KKSSSTTTSSKK.',
  '...KKKKKKKK...',
  '..............',
];

// 5h. Craggy Ocean Sea Stack / Rocky Islet
const SEA_ROCK_GRID = [
  '.....KK.....',
  '....KLLK....',
  '...KLSSK.KK.',
  '..KLSSDDKSLK',
  '.KLSSDDDDDDK',
  '.KSSDDDDDDDK',
  'CCKKKKKKKKCC',
  '.CCC....CCC.',
  '............',
];

// 5i. Tiny Ambient Lateen-Sail Merchant Dhow
const MERCHANT_DHOW_GRID = [
  '.....K.....',
  '....KWK....',
  '...KWWK....',
  '..KWWWK....',
  '..KWWLK....',
  '...KKK.....',
  '.KKKBKKKK..',
  '..KBBBBK...',
  '.CCKKKKCC..',
  '...........',
];

export interface FactionSprites {
  castleSmall: HTMLCanvasElement;
  castleSmallFlash: HTMLCanvasElement;
  castle: HTMLCanvasElement;
  castleFlash: HTMLCanvasElement;
  castleGrand: HTMLCanvasElement;
  castleGrandFlash: HTMLCanvasElement;
  barracks: HTMLCanvasElement;
  barracksLevels: readonly [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement];
  port: HTMLCanvasElement;
  portLevels: readonly [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement];
  soldierA: HTMLCanvasElement;
  soldierB: HTMLCanvasElement;
  soldierALeft: HTMLCanvasElement;
  soldierBLeft: HTMLCanvasElement;
  soldierWalk: readonly HTMLCanvasElement[];
  soldierWalkLeft: readonly HTMLCanvasElement[];
  soldierAtk: readonly HTMLCanvasElement[];
  soldierAtkLeft: readonly HTMLCanvasElement[];
  soldierDeath: readonly HTMLCanvasElement[];
  soldierDeathLeft: readonly HTMLCanvasElement[];
  soldierFlash: HTMLCanvasElement;
  soldierFlashLeft: HTMLCanvasElement;
  eliteA: HTMLCanvasElement;
  eliteB: HTMLCanvasElement;
  eliteALeft: HTMLCanvasElement;
  eliteBLeft: HTMLCanvasElement;
  eliteWalk: readonly HTMLCanvasElement[];
  eliteWalkLeft: readonly HTMLCanvasElement[];
  eliteAtk: readonly HTMLCanvasElement[];
  eliteAtkLeft: readonly HTMLCanvasElement[];
  eliteDeath: readonly HTMLCanvasElement[];
  eliteDeathLeft: readonly HTMLCanvasElement[];
  eliteFlash: HTMLCanvasElement;
  eliteFlashLeft: HTMLCanvasElement;
  shipA: HTMLCanvasElement;
  shipB: HTMLCanvasElement;
  shipALeft: HTMLCanvasElement;
  shipBLeft: HTMLCanvasElement;
  eliteShipA: HTMLCanvasElement;
  eliteShipB: HTMLCanvasElement;
  eliteShipALeft: HTMLCanvasElement;
  eliteShipBLeft: HTMLCanvasElement;
}

export class PixelSpriteAtlas {
  private factions = new Map<FactionId, FactionSprites>();
  public tower: HTMLCanvasElement;
  public towerLevels: readonly [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement];
  public mine: HTMLCanvasElement;
  public mineLevels: readonly [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement];
  public forge: HTMLCanvasElement;
  public forgeLevels: readonly [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement];
  public pine: HTMLCanvasElement;
  public pineCluster: HTMLCanvasElement;
  public oak: HTMLCanvasElement;
  public cypress: HTMLCanvasElement;
  public palm: HTMLCanvasElement;
  public mountain: HTMLCanvasElement;
  public mountainVariants: readonly [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement];
  public mountainVariantsFlipped: readonly [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement];
  public wheat: HTMLCanvasElement;
  public wheatVariants: readonly [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement];
  public cloudWide: HTMLCanvasElement;
  public cloudPuff: HTMLCanvasElement;
  public windmillBase: HTMLCanvasElement;
  public windmillSailA: HTMLCanvasElement;
  public windmillSailB: HTMLCanvasElement;
  public ruin: HTMLCanvasElement;
  public village: HTMLCanvasElement;
  public oasis: HTMLCanvasElement;
  public seaRock: HTMLCanvasElement;
  public merchantDhow: HTMLCanvasElement;
  public merchantDhowLeft: HTMLCanvasElement;

  constructor() {
    const towerPalette: PaletteMap = {
      K: '#0b101a',
      W: '#f5efe0',
      L: '#cbd5e1',
      S: '#8a99ad',
      I: '#475569',
      D: '#2a3444',
      B: '#855228',
      b: '#5c3618',
      C: '#7dd3fc',
      G: '#f5b83d',
      Y: '#fef08a',
    };
    this.towerLevels = [
      bakeSprite(TOWER_LV1_GRID, towerPalette),
      bakeSprite(TOWER_LV2_GRID, towerPalette),
      bakeSprite(TOWER_LV3_GRID, towerPalette),
    ];
    this.tower = this.towerLevels[0];

    const minePalette: PaletteMap = {
      K: '#0b101a',
      W: '#f5efe0',
      B: '#7c4d25',
      b: '#5c3618',
      L: '#cbd5e1',
      S: '#8a99ad',
      D: '#3b2412',
      G: '#f59e0b',
      Y: '#fef08a',
      R: '#e11d48',
    };
    this.mineLevels = [
      bakeSprite(MINE_LV1_GRID, minePalette),
      bakeSprite(MINE_LV2_GRID, minePalette),
      bakeSprite(MINE_LV3_GRID, minePalette),
    ];
    this.mine = this.mineLevels[0];

    const forgePalette: PaletteMap = {
      K: '#0b101a',
      C: '#94a3b8',
      S: '#64748b',
      I: '#3f4b5e',
      B: '#7c4d25',
      M: '#b45309',
      D: '#1e293b',
      O: '#f97316',
      Y: '#fde047',
      W: '#f5efe0',
      G: '#f5b83d',
    };
    this.forgeLevels = [
      bakeSprite(FORGE_LV1_GRID, forgePalette),
      bakeSprite(FORGE_LV2_GRID, forgePalette),
      bakeSprite(FORGE_LV3_GRID, forgePalette),
    ];
    this.forge = this.forgeLevels[0];

    const pinePalette: PaletteMap = {
      k: '#1c3820',
      L: '#78c958',
      G: '#449440',
      D: '#255e2c',
      B: '#704928',
      s: 'rgba(18, 36, 20, 0.34)',
    };
    this.pine = bakeSprite(PINE_GRID, pinePalette);
    this.pineCluster = bakeSprite(PINE_CLUSTER_GRID, pinePalette);

    this.oak = bakeSprite(OAK_GRID, {
      k: '#1d381d',
      L: '#8cd45e',
      G: '#509e42',
      D: '#2c682b',
      B: '#784e27',
      s: 'rgba(18, 36, 20, 0.32)',
    });

    this.cypress = bakeSprite(CYPRESS_GRID, {
      k: '#1a3620',
      L: '#6cc96e',
      G: '#3a914e',
      D: '#215e34',
      B: '#6b4524',
      s: 'rgba(18, 36, 20, 0.32)',
    });

    this.palm = bakeSprite(PALM_GRID, {
      k: '#1d361d',
      L: '#82d662',
      G: '#409e4c',
      Y: '#e09122',
      B: '#a87542',
      D: '#734b26',
      s: 'rgba(24, 34, 20, 0.30)',
    });

    const mountainPalette: PaletteMap = {
      o: '#3e352e',
      K: '#382f28',
      W: '#f7f9fb',
      I: '#dce6ef',
      T: '#e8eff5',
      L: '#c8b398',
      R: '#a88f73',
      S: '#7b6c60',
      D: '#584c44',
      E: '#7c7056',
      e: 'rgba(116, 102, 74, 0.78)',
      m: 'rgba(104, 122, 68, 0.62)',
      s: 'rgba(42, 36, 28, 0.28)',
    };
    this.mountainVariants = [
      bakeSprite(MOUNTAIN_MASSIF_GRID, mountainPalette),
      bakeSprite(MOUNTAIN_CRAG_GRID, mountainPalette),
      bakeSprite(MOUNTAIN_RIDGE_GRID, mountainPalette),
    ];
    this.mountainVariantsFlipped = [
      bakeFlippedSprite(this.mountainVariants[0]),
      bakeFlippedSprite(this.mountainVariants[1]),
      bakeFlippedSprite(this.mountainVariants[2]),
    ];
    this.mountain = this.mountainVariants[0];

    const farmPalette: PaletteMap = {
      e: 'rgba(148, 122, 52, 0.56)',
      Y: '#ebd06a',
      G: '#c89e3c',
      H: '#f8e69a',
      t: 'rgba(84, 106, 46, 0.56)',
      L: '#93c852',
      D: '#648d36',
    };
    this.wheatVariants = [
      bakeSprite(FARM_GOLDEN_WHEAT_GRID, farmPalette),
      bakeSprite(FARM_GREEN_CROPS_GRID, farmPalette),
      bakeSprite(FARM_HARVEST_PATCH_GRID, farmPalette),
    ];
    this.wheat = this.wheatVariants[0];

    const cloudPalette: PaletteMap = {
      W: 'rgba(255, 255, 255, 0.96)',
      C: 'rgba(224, 238, 250, 0.92)',
      S: 'rgba(174, 204, 228, 0.84)',
      m: 'rgba(235, 246, 255, 0.44)',
    };
    this.cloudWide = bakeSprite(CLOUD_WIDE_GRID, cloudPalette);
    this.cloudPuff = bakeSprite(CLOUD_PUFF_GRID, cloudPalette);

    this.windmillBase = bakeSprite(WINDMILL_BASE_GRID, {
      K: '#111722',
      R: '#b45309',
      L: '#f5efe2',
      S: '#d6ccb8',
      D: '#8c806c',
      G: '#3b2818',
    });

    this.windmillSailA = bakeSprite(WINDMILL_SAIL_A, {
      K: '#111722',
      W: '#f8f2e4',
      B: '#a16207',
      Y: '#fde047',
    });

    this.windmillSailB = bakeSprite(WINDMILL_SAIL_B, {
      K: '#111722',
      W: '#f8f2e4',
      B: '#a16207',
      Y: '#fde047',
    });

    this.ruin = bakeSprite(RUIN_GRID, {
      K: '#151b26',
      L: '#e5dcc8',
      S: '#b8ae99',
      D: '#756e5f',
      G: '#3f9952',
    });

    this.village = bakeSprite(VILLAGE_GRID, {
      K: '#0f1622',
      R: '#b84735',
      O: '#c27a34',
      W: '#e8dec8',
      D: '#7a6c58',
      Y: '#fde047',
    });

    this.oasis = bakeSprite(OASIS_GRID, {
      K: '#242b23',
      S: '#dfc389',
      T: '#2bb3a8',
      C: '#38bdf8',
      L: '#bae6fd',
    });

    this.seaRock = bakeSprite(SEA_ROCK_GRID, {
      K: '#0a1424',
      L: '#7d8fa6',
      S: '#4e5d73',
      D: '#2a364a',
      C: '#9ad8e8',
    });

    this.merchantDhow = bakeSprite(MERCHANT_DHOW_GRID, {
      K: '#0b1424',
      W: '#f8f5eb',
      L: '#d6cbb8',
      B: '#8c5327',
      C: '#9ad8e8',
    });
    this.merchantDhowLeft = bakeFlippedSprite(this.merchantDhow);

    // Bake faction-colored castles (3 tiers), barracks, ports, soldiers & warships
    this.bakeFaction(-1, NEUTRAL_STYLE.color, NEUTRAL_STYLE.borderGlow, '#cbd5e1');
    for (const f of FACTIONS) {
      this.bakeFaction(f.id, f.color, f.borderGlow, f.bannerLight);
    }
  }

  private bakeFaction(
    id: FactionId,
    primary: string,
    highlight: string,
    light: string
  ) {
    const castlePalette: PaletteMap = {
      K: '#0b101a',
      W: '#ffffff',
      I: '#f5efe0',
      L: '#cbd5e1',
      S: '#8896a8',
      D: '#4c596b',
      G: '#1e293b',
      B: '#7c4d25',
      M: highlight,
      R: primary,
      A: '#f5b83d',
      Y: '#fef08a',
    };

    const soldierPalette: PaletteMap = {
      K: '#0b101a',
      H: '#cbd5e1',
      F: '#f5cfa0',
      R: primary,
      P: highlight,
      B: light,
      S: '#e2e8f0',
      D: '#334155',
      G: '#fbbf24',
      W: '#ffffff',
      C: '#dc2626',
    };
    const soldierFlashPalette: PaletteMap = {
      K: '#ffffff',
      H: '#ffffff',
      F: '#ffffff',
      R: '#ffffff',
      P: '#ffffff',
      B: '#ffffff',
      S: '#ffffff',
      D: '#ffffff',
      G: '#ffffff',
      W: '#ffffff',
      C: '#ef4444',
    };

    const barracksPalette: PaletteMap = {
      K: '#0b101a',
      W: '#f5efe0',
      L: '#cbd5e1',
      S: '#8e99a8',
      D: '#2a221c',
      B: '#7c4d25',
      R: primary,
      M: highlight,
      A: '#d97706',
      G: '#f5b83d',
      Y: '#fef08a',
    };

    const portPalette: PaletteMap = {
      K: '#0b101a',
      Y: '#fef08a',
      W: '#e2e8f0',
      L: '#cbd5e1',
      S: '#7e8ea3',
      R: primary,
      P: light,
      B: '#9a683a',
      D: '#4c3a2a',
      G: '#f5b83d',
    };

    const shipPalette: PaletteMap = {
      K: '#0b101a',
      W: '#f8fafc',
      L: '#cbd5e1',
      R: primary,
      P: highlight,
      B: '#854d27',
      D: '#4a2912',
      G: '#fbbf24',
      C: '#bae6fd',
    };

    const barracksLevels: readonly [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement] = [
      bakeSprite(BARRACKS_LV1_GRID, barracksPalette),
      bakeSprite(BARRACKS_LV2_GRID, barracksPalette),
      bakeSprite(BARRACKS_LV3_GRID, barracksPalette),
    ];

    const portLevels: readonly [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement] = [
      bakeSprite(PORT_LV1_GRID, portPalette),
      bakeSprite(PORT_LV2_GRID, portPalette),
      bakeSprite(PORT_LV3_GRID, portPalette),
    ];

    const soldierWalk = SOLDIER_WALK_GRIDS.map((g) => bakeSprite(g, soldierPalette));
    const soldierWalkLeft = soldierWalk.map(bakeFlippedSprite);
    const soldierAtk = SOLDIER_ATK_GRIDS.map((g) => bakeSprite(g, soldierPalette));
    const soldierAtkLeft = soldierAtk.map(bakeFlippedSprite);
    const soldierDeath = SOLDIER_DEATH_GRIDS.map((g) => bakeSprite(g, soldierPalette));
    const soldierDeathLeft = soldierDeath.map(bakeFlippedSprite);
    const soldierFlash = bakeSprite(SOLDIER_DEATH_GRIDS[0], soldierFlashPalette);
    const soldierFlashLeft = bakeFlippedSprite(soldierFlash);

    const eliteWalk = ELITE_WALK_GRIDS.map((g) => bakeSprite(g, soldierPalette));
    const eliteWalkLeft = eliteWalk.map(bakeFlippedSprite);
    const eliteAtk = ELITE_ATK_GRIDS.map((g) => bakeSprite(g, soldierPalette));
    const eliteAtkLeft = eliteAtk.map(bakeFlippedSprite);
    const eliteDeath = ELITE_DEATH_GRIDS.map((g) => bakeSprite(g, soldierPalette));
    const eliteDeathLeft = eliteDeath.map(bakeFlippedSprite);
    const eliteFlash = bakeSprite(ELITE_DEATH_GRIDS[0], soldierFlashPalette);
    const eliteFlashLeft = bakeFlippedSprite(eliteFlash);

    const soldierA = soldierWalk[0];
    const soldierB = soldierWalk[2];
    const eliteA = eliteWalk[0];
    const eliteB = eliteWalk[2];
    const shipA = bakeSprite(SHIP_FRAME_A, shipPalette);
    const shipB = bakeSprite(SHIP_FRAME_B, shipPalette);
    const eliteShipA = bakeSprite(ELITE_SHIP_FRAME_A, shipPalette);
    const eliteShipB = bakeSprite(ELITE_SHIP_FRAME_B, shipPalette);

    this.factions.set(id, {
      castleSmall: bakeSprite(CASTLE_SMALL_GRID, castlePalette),
      castleSmallFlash: bakeSprite(CASTLE_SMALL_FLASH, castlePalette),
      castle: bakeSprite(CASTLE_GRID, castlePalette),
      castleFlash: bakeSprite(CASTLE_GRID_FLASH, castlePalette),
      castleGrand: bakeSprite(CASTLE_GRAND_GRID, castlePalette),
      castleGrandFlash: bakeSprite(CASTLE_GRAND_FLASH, castlePalette),
      barracks: barracksLevels[0],
      barracksLevels,
      port: portLevels[0],
      portLevels,
      soldierA,
      soldierB,
      soldierALeft: soldierWalkLeft[0],
      soldierBLeft: soldierWalkLeft[2],
      soldierWalk,
      soldierWalkLeft,
      soldierAtk,
      soldierAtkLeft,
      soldierDeath,
      soldierDeathLeft,
      soldierFlash,
      soldierFlashLeft,
      eliteA,
      eliteB,
      eliteALeft: eliteWalkLeft[0],
      eliteBLeft: eliteWalkLeft[2],
      eliteWalk,
      eliteWalkLeft,
      eliteAtk,
      eliteAtkLeft,
      eliteDeath,
      eliteDeathLeft,
      eliteFlash,
      eliteFlashLeft,
      shipA,
      shipB,
      shipALeft: bakeFlippedSprite(shipA),
      shipBLeft: bakeFlippedSprite(shipB),
      eliteShipA,
      eliteShipB,
      eliteShipALeft: bakeFlippedSprite(eliteShipA),
      eliteShipBLeft: bakeFlippedSprite(eliteShipB),
    });
  }

  public getFaction(id: FactionId): FactionSprites {
    return this.factions.get(id) ?? this.factions.get(-1)!;
  }
}
