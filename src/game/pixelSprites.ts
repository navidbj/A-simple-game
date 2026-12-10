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

function shadeHex(hex: string, factor: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return hex;
  const r = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(0, 2), 16) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(2, 4), 16) * factor)));
  const b = Math.max(0, Math.min(255, Math.round(parseInt(clean.slice(4, 6), 16) * factor)));
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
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

// 1. Detailed 26x24 2.5D Pixel-Art Stone Bailey Fortress (NW Sunlit Limestone -> SE Shaded Masonry)
const CASTLE_GRID = [
  '............o.............',
  '...........oPP............',
  '...........oMRR...........',
  '...........oRR............',
  '...........o..............',
  '..........oYo.............',
  '.........oPMNo............',
  '........oPMRRNo...........',
  '.......oPMMRRNNo..........',
  '..o...oPMMMRRNNNo...o.....',
  '.oYo..ooIIIILLDDo..oYo....',
  'oPMNo..oILSSooDDo.oPMNo...',
  'oMRRNo.oILSSCCDDooPMRRNo..',
  'oIILLooILLSSCCDDooIILLNo..',
  'oILSoooILLSSCCDDoooILSDDo.',
  'oILSCoILSoAAoSSDoCoILSDDo.',
  'oILSCoILSoAYoSSDoCoILSDDo.',
  'oILSCoILSoGBoSSDoCoILSDDo.',
  'oISSCoISSoGBoCCDoCoISCDDo.',
  'oICCDoICCoGboCDDoCoICCDDo.',
  '.oCCDoCCCoGGoCDDoCoCCCDo..',
  '..ooDDCCCoGGoCCCDDDDoo....',
  '...ffooooGGGGooooDDff.....',
  '.....ffffffffffffff.......',
];

const CASTLE_GRID_FLASH = CASTLE_GRID.map((r) =>
  r.replace(/[ILSCUDMGABPNY]/g, 'W')
);

// 1b. Compact 22x20 2.5D Timber & Stone Frontier Outpost Keep (for small/neutral garrisons)
const CASTLE_SMALL_GRID = [
  '.........o............',
  '........oPP...........',
  '........oMRR..........',
  '........o.............',
  '.......oYo............',
  '......oPMNo...........',
  '.....oPMMRNo..........',
  '....oPMMMRRNo.........',
  '....ooBBBBbbo.........',
  '...oIILSSCCDDoo.......',
  '..ooILoSSoCDDoIo......',
  '..oILLSSSSCCDDILo.....',
  '..oILSoBBBoCCDISo.....',
  '..oILSoBGboCCDISo.....',
  '..oISSoBGboCCDCSo.....',
  '..oICCoGGBoDDDCDo.....',
  '...oCCoGGGoDDDDDo.....',
  '....oooGGGooooDD......',
  '....fffGGGffffff......',
  '......ffffffff........',
];

const CASTLE_SMALL_FLASH = CASTLE_SMALL_GRID.map((r) =>
  r.replace(/[ILSCUDMGBbPNY]/g, 'W')
);

// 1c. Majestic 28x27 2.5D Grand Imperial Marble & Gold Acropolis Citadel
const CASTLE_GRAND_GRID = [
  '.............o..............',
  '............oPP.............',
  '............oMRR............',
  '............oRR.............',
  '............o...............',
  '...........oYo..............',
  '....o.....oAYAo.....o.......',
  '...oPP...oPMRMNo...oPP......',
  '...oMR..oPMMRRRNo..oMR......',
  '...o...oPMMMRRRNNo...o......',
  '..oYo.ooAAAAAAAAAoo.oYo.....',
  '.oPMNo.oIIIIIILLDo.oPMNo....',
  'oPMRRNooILSooLLDDooPMRRNo...',
  'oIILLDooIAILLLAADooIILLDDo..',
  'oILSoAoIILLSYLLDDooAoILSDDo.',
  'oILSoooIILLSSCCDDooooILSDDo.',
  'oILSCoILSoIIAAoSSDoCoILSDDo.',
  'oILSCoILSoIAAYoSSDoCoILSDDo.',
  'oILSCoILSoGGBBoSSDoCoILSDDo.',
  'oILSCoISSoGGAYoCCDoCoISCDDo.',
  'oISSCoISSoGGBboCCDoCoISCDDo.',
  'oICCDoICCoGGBboCDDoCoICCDDo.',
  '.oCCDoCCCoGGGGoCDDoCoCCCDo..',
  '..ooDDCCCoGGGGooCCDDDDDoo...',
  '...ffooooGGGGGGooooDDDff....',
  '.....fffffffffffffffff......',
  '............................',
];

const CASTLE_GRAND_FLASH = CASTLE_GRAND_GRID.map((r) =>
  r.replace(/[ILSCUDMGAYBPNb]/g, 'W')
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

// 4. 2.5D Pixel-Art Constructed Building Annex Sprites — Matched to Main Castle NW-Sunlit Limestone -> SE-Shaded Masonry

// 4a. BARRACKS: Lv.1 Pitched-Roof Military Longhouse (16x13) -> Lv.2 Fortified Limestone Garrison Hall (18x15) -> Lv.3 Grand Royal War Academy Hall (20x17)
const BARRACKS_LV1_GRID = [
  '.......o........',
  '......oPP.......',
  '......oMR.......',
  '...ooooooo......',
  '..oPPMMMRRoo....',
  '.oPPMMMMRRRNo...',
  'oPPMMMMMRRRNNo..',
  'ooBBBBBBBBbNNo..',
  '.oIILSoBBoCCDo..',
  '.oILGoBGBoCCDo..',
  '.oISGoBGBoCDDo..',
  '..ooCCoGGoDDfo..',
  '...fffGGGGfff...',
];

const BARRACKS_LV2_GRID = [
  '........o.........',
  '.......oPP........',
  '.......oMRR.......',
  '....ooooooooo.....',
  '...oPPMMMMRRNo....',
  '..oPPMMMMMRRRNo...',
  '.oPPMMMooMRRRNNo..',
  'oPPMMMoAYoRRRNNNo.',
  'ooIIIIoAAoCCDDNNo.',
  '.oILLSoBBooCCCDDo.',
  '.oILSCoBGboCCCDDo.',
  '.oILSCoBGboCCDDDo.',
  '.oISCCoGGboCDDDDo.',
  '..ooCCoGGooDDDffo.',
  '...fffoGGGffffff..',
];

const BARRACKS_LV3_GRID = [
  '.........o..........',
  '........oPP.........',
  '........oMRR........',
  '........o...........',
  '....ooooooooooo.....',
  '...oPPMMAAAARRNo....',
  '..oPPMMMAYAMRRRNo...',
  '.oPPMMMMAAAMRRRNNo..',
  'oPPMMMMMMRRRRRRNNNo.',
  'ooAAAAAAAAAAAAAAAoo.',
  '.oIILSoIIAAoSSCCCDo.',
  '.oILSCoILGGoSSCCCDo.',
  '.oILSCoILGYoSCCCDDo.',
  '.oISSCoISGGoCCCDDDo.',
  '.oICCCoICGGoCDDDDDo.',
  '..ooCCooGGGoDDDDffo.',
  '...fffooGGGfffffff..',
];

// 4b. DEFENSE TOWER: Lv.1 Timber-Hoarded Watchtower (13x15) -> Lv.2 Limestone Bastion Keep (15x18) -> Lv.3 Grand Gilded Sentinel Spire (17x21)
const TOWER_LV1_GRID = [
  '.....o.......',
  '....oYo......',
  '...oPMNo.....',
  '..oPMMRNo....',
  '.oPMMMRRNo...',
  '.ooBBBBbbo...',
  '.oBBoGbbbo...',
  '..ooIIIIoo...',
  '..oILSSCDo...',
  '..oILGoCDo...',
  '..oISSSCDo...',
  '.ooISSSCDoo..',
  '.oICSSCCDDoo.',
  '..ooCCDDDDfo.',
  '...fffffff...',
];

const TOWER_LV2_GRID = [
  '......o........',
  '.....oTo.......',
  '.....oQo.......',
  '....oPMNo......',
  '...oPMMRNo.....',
  '..oPMMMRRNo....',
  '.oPMMMMRRNNo...',
  '.ooIoIoIoDoo...',
  '.oIILLSSCCDo...',
  '..oILSSCCDo....',
  '..oILGoCCDo....',
  '..oILSSCCDo....',
  '..oISGoCDDo....',
  '..oISSSCDDo....',
  '.ooISSSCDDoo...',
  '.oILSSCCDDDoo..',
  '..ooCCDDDDDfo..',
  '...fffffffff...',
];

const TOWER_LV3_GRID = [
  '.......o.........',
  '......oYo........',
  '.....oTQTo.......',
  '......oQo........',
  '.....oAYAo.......',
  '....oPMRMNo......',
  '...oPMMRRRNo.....',
  '..oPMMMRRRNNo....',
  '.oAAAAAMMMAAAo...',
  '.oIoIILLSSCoDo...',
  '.oIILLoQooCCDo...',
  '..oILLSSCCCDo....',
  '..oIAAASCCADo....',
  '..oILGoQSCDDo....',
  '..oILSSCCCDDo....',
  '..oISSoGoCDDo....',
  '.ooISSSCCCDDoo...',
  '.oIAALSSCCADDoo..',
  '.oILSSCCCDDDDDo..',
  '..ooCCDDDDDDDfo..',
  '...fffffffffff...',
];

// 4c. MINE & MARKET: Lv.1 Timber-Shored Hillside Adit (16x12) -> Lv.2 Stone Quarry & Ore Hoist (18x14) -> Lv.3 Grand Royal Gilded Vault (20x16)
const MINE_LV1_GRID = [
  '.....oooo.......',
  '...ooILLSoo.....',
  '..oILLSSCCDo....',
  '.oILSSooCCCDo...',
  '.oILoBBBBbCDDo..',
  'oILSoBGGGbCDDo..',
  'oISSoBGYGbCDDDo.',
  'oISCoBGGAbCDDDo.',
  'oICCoBAAAbDDDDo.',
  '.oCCoKYYAKDDDDoo',
  '..ooKKAAKKDDffo.',
  '...fffffffffff..',
];

const MINE_LV2_GRID = [
  '......oooo........',
  '.....oBKKBo.......',
  '....oBoYYoBo......',
  '...ooBooooBoo.....',
  '..oILLBSSBCSDo....',
  '.oILLSSBBSSCDDo...',
  '.oILSoIIIIoCDDo...',
  'oILSooBGGboCDDDo..',
  'oISSoBGAYGbCDDDo..',
  'oISCoBGGAAbCDDDo..',
  'oICCoKYYYYKDDDDoo.',
  '.oCCoKAAAAKDDDDDo.',
  '..ooKKKDDKKKDDffo.',
  '...fffffffffffff..',
];

const MINE_LV3_GRID = [
  '.......oooo.........',
  '......oAYYAo........',
  '.....oAYYYAAo.......',
  '....oAAAAAAAAo......',
  '...ooIILLLLDDo......',
  '..oILLSSCCCDDoo.....',
  '.oILSoAAAAAAoCDo....',
  '.oILoIILSSCCDoCDo...',
  'oILSoILoGGGoCoCDDo..',
  'oISSoILoGYGoCoCDDo..',
  'oISCoISoGYGoCoCDDDo.',
  'oICCoIAoAAAoAoCDDDo.',
  'oAYYoIAAAAAAAAAYYDo.',
  '.oAAoCCDDDDDDDoAAoo.',
  '..ooCCCDDDDDDDCCffo.',
  '...fffffffffffffff..',
];

// 4d. WAR FORGE: Lv.1 Stone-Chimney Smithy (16x13) -> Lv.2 Twin-Chimney Armored Foundry (18x15) -> Lv.3 Grand Imperial Dragon-Forge (20x17)
const FORGE_LV1_GRID = [
  '..........oo....',
  '.........oKKo...',
  '.........oILDo..',
  '...oooo..oILDo..',
  '..oRRRRooISCDo..',
  '.oRRRRRNNoSCDo..',
  'oRRRRRNNNNoCDo..',
  'ooBBBBbbbNoCDDo.',
  '.oILoGGGoBCCDDo.',
  '.oILoOHYoBCCDDo.',
  '.oISoOYYoKCDDDo.',
  '..ooCCDDKKDDDfo.',
  '...fffffffffff..',
];

const FORGE_LV2_GRID = [
  '..oo........oo....',
  '.oKKo......oKKo...',
  '.oILDo....oILDo...',
  '.oILDo.oooISCDo...',
  '.oISDoRRRRoSCDo...',
  'oIISoRRRRRNoCDDo..',
  'oILSoRRRRRNNoCDDo.',
  'oILSooKKKKKKoCDDo.',
  'oILSoILoGGGooCDDo.',
  'oILSoILoOHOoCCDDo.',
  'oISSoISoHYYoCCDDo.',
  'oISCoISoOYYoCDDDo.',
  '.oCCoCCoKKKoDDDDo.',
  '..ooCCDDDDDDDDffo.',
  '...fffffffffffff..',
];

const FORGE_LV3_GRID = [
  '........oooo........',
  '..oo...oOHYOo...oo..',
  '.oAAo..oKAAKo..oAAo.',
  '.oILDo.oILLDo..oILDo',
  '.oILDo.oISCDo..oILDo',
  '.oISDooARRRAAooISCDo',
  'oIISooARRRRRNNoISCDo',
  'oILSooAAAAAAAAoSCDDo',
  'oILSoIILLSSCCDoSCDDo',
  'oILSoILoGGGGGoCoCDDo',
  'oILSoILoOHYYHoCoCDDo',
  'oISSoISoHYYYYoCoCDDo',
  'oISCoIAoOOHHOoAoCDDo',
  'oICCoIAoKKKKKoAoCDDo',
  '.oCCoCCoAAAAAoCoCDDo',
  '..ooCCCDDDDDDDCCffo.',
  '...fffffffffffffff..',
];

// 4e. PORT: Lv.1 Timber Boathouse Pier (18x14) -> Lv.2 Limestone Lighthouse & Crane Harbor (20x16) -> Lv.3 Grand Imperial Maritime Citadel (22x18)
const PORT_LV1_GRID = [
  '..oo..............',
  '.oYYo.............',
  '.oBBo...o.........',
  '.oBbo..oPMNo..o...',
  '.oBbo.oPMMRNooIo..',
  '.oBbo.oBBoCCooILo.',
  '.oBbo.oBGoCDooRSo.',
  'ooBBoooBBooDoooBoo',
  'oBBBBBBBBBBBBBBbBo',
  'oBbbBBbbBBbbBBbbb.',
  'obbbobbbobbbobbb..',
  '.ob..ob..ob..ob...',
  '.TQooQTQQooQTQQo..',
  '..QQQQQQQQQQQQQ...',
];

const PORT_LV2_GRID = [
  '...oo...............',
  '..oPMo..............',
  '..oYYo..............',
  '..oILDo......oo.....',
  '..oISDo..o..oBBo....',
  '..oILDo.oPMNoBo.....',
  '..oISDoPMMRNoBo.o...',
  '..oILDoILoCCoBooIo..',
  '..oISDoIGoCDoBooRSo.',
  '.ooIIooIIooDooBBbBo.',
  'oIIIILLLLSSSSCCCCDo.',
  'oLLSSCCDDCCDDCCDDDo.',
  'oCCDDDDDDDDDDDDDDDo.',
  '.ob..ob..ob..ob..ob.',
  '.TQooQTQooQTQooQTQo.',
  '..QQQQQQQQQQQQQQQQ..',
];

const PORT_LV3_GRID = [
  '....oo................',
  '...oAYo...............',
  '..oPYYNo..............',
  '..oAYYAo.........o....',
  '..oIILDo....o...oPP...',
  '..oAALDo...oPMNooR....',
  '..oIILDo..oPMMRNooII..',
  '..oISCDo.oPMMMRRNoIRSo',
  '..oIILDo.oAAIILLDoIRSo',
  '..oISCDo.oILoGGoDoILSo',
  '..oAALDo.oISoGYoDoBbb.',
  '.ooIILLoooCCoGGoDoBbb.',
  'oAAAIIIILLLLSSSSCCCCDo',
  'oIILLSSCCDDCCDDCCDDDDo',
  'oCCGoCCGoCCGoCCGoCCCDo',
  'oDDGoDDGoDDGoDDGoDDDDo',
  '.TQQoTQQoTQQoTQQoTQQo.',
  '..QQQQQQQQQQQQQQQQQQ..',
];

export const BUILDING_SPRITE_GRIDS = {
  barracks: [BARRACKS_LV1_GRID, BARRACKS_LV2_GRID, BARRACKS_LV3_GRID],
  tower: [TOWER_LV1_GRID, TOWER_LV2_GRID, TOWER_LV3_GRID],
  mine: [MINE_LV1_GRID, MINE_LV2_GRID, MINE_LV3_GRID],
  forge: [FORGE_LV1_GRID, FORGE_LV2_GRID, FORGE_LV3_GRID],
  port: [PORT_LV1_GRID, PORT_LV2_GRID, PORT_LV3_GRID],
} as const;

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

// 5. 2.5D Sculpted Pixel-Art Map & World Assets (Matched NW-Sunlit -> SE-Shaded Lighting & Warm Diorama Palette)
const PINE_GRID = [
  '......k......',
  '.....kHk.....',
  '....kHLLk....',
  '....kLLGk....',
  '...kHLLGDk...',
  '..kHLLGGDUk..',
  '...kGGDUk....',
  '..kHLLGGDk...',
  '.kHLLGGGDUk..',
  '..kGGGDDUk...',
  '.kHLLGGGDUk..',
  'kHLLGGGGDDUk.',
  '.kkGGDDDUkk..',
  '....kBbk.....',
  '...skBbks....',
  '...ssssss....',
];

const PINE_CLUSTER_GRID = [
  '.....k.............',
  '....kHk............',
  '...kHLLk......k....',
  '..kHLLGDk....kHk...',
  '...kGGDk....kHLLk..',
  '..kHLLGDk..kHLLGDk.',
  '.kHLLGGDUk..kGGDk..',
  '..kGGDDUk..kHLLGDk.',
  '.kHLLGGGDkkHLLGGDUk',
  'kHLLGGGGDDkGGGDDUk.',
  '.kkGGDDDDUkLLGGDDUk',
  '...kBbk..kHLLGGDDUk',
  '..skBbks..kkGGDUkk.',
  '..ssssss.....kBbk..',
  '............skBbks.',
  '............ssssss.',
];

const OAK_GRID = [
  '....kkkkkk....',
  '..kkHHLLGkkk..',
  '.kHHLLGGGGGGk.',
  'kHLLGGGGGGDDGk',
  'kHLLGGGGGGDDUk',
  'kLLGGGGGGDDDUk',
  'kLGGGGGGDDDDUk',
  '.kGGGGDDDDDUk.',
  '..kkkDDDUkkk..',
  '.....kBbk.....',
  '.....kBbk.....',
  '....skBbks....',
  '...ssssssss...',
];

// 5a. Three Sculpted 2.5D Faceted Alpine Mountain Variants (Strict NW Sunlit Ridges -> SE Deep Cliff Shadow)
const MOUNTAIN_MASSIF_GRID = [
  '.........oo...............',
  '........oWWo..............',
  '.......oWWWIo.............',
  '......oWWWTTIo............',
  '.....oWWWWTTIIo...........',
  '....oWWTLWWIIICo..........',
  '...oWLLLRWTISCCDo....oo...',
  '..oLLLLRRLISCCCDDo..oWWo..',
  '..oLLLRRLLISCCCDDDo.oWTIo.',
  '.oLLLRRRLSSCCCDDDDoWLRICo.',
  '.oLLRRRLLSSCCCDDDDLRRSCDo.',
  'oLLLRRLLSSCCCDDDDDLRSSCDDo',
  'oLLRRLLSSCCCDDDDDDLRSSCDDo',
  'oLRRLLSSCCCDDDDDDDLRSSDDDo',
  'eLRLLSSCCCDDDDDDeLLRSSDDDe',
  'meLLESCCCDDDDeemLLRESDDmem',
  '.memeeECDDeeemmmmeEEDeeee.',
  '..ffmemememff..ffmememff..',
];

const MOUNTAIN_CRAG_GRID = [
  '.........oo...........',
  '........oWWo..........',
  '.......oWWWIo.........',
  '......oWWWTTIo........',
  '.....oWWTLWIIICo......',
  '....oWLLRWTISCCDo.....',
  '...oLLLLRRLISCCCDo....',
  '...oLLLRRLISCCCDDDo...',
  '..oLLLRRLLSSCCCDDDo...',
  '.oLLLRRRLSSCCCDDDDDo..',
  '.oLLRRRLLSSCCCDDDDDo..',
  'oLLLRRLLSSCCCDDDDDDDo.',
  'oLLRRLLSSCCCDDDDDDDDo.',
  'eLLRLLSSCCCDDDDDDDDDe.',
  'meLLESCCCDDDDDDDDDmem.',
  '.memeeECDDDDDDDeemee..',
  '..ffmememememememff...',
];

const MOUNTAIN_RIDGE_GRID = [
  '.......oo.................',
  '......oWWo................',
  '.....oWWWIo...............',
  '....oWWTTIIo......oo......',
  '...oWLLWIIICo....oWWo.....',
  '..oLLLRRLISCDo..oWWWIo....',
  '.oLLRRLLSSCCDDo.oWTTICo...',
  '.oLLRRLSSCCCDDDooLLISCDo..',
  'oLLRRLLSSCCDDDLLRRLSCCDDo.',
  'oLRRLLSSCCDDDLLRRLLSSCDDo.',
  'eLLRLLSSCCDDDLLRLLSSCDDDe.',
  'meLLESCCCDDDDLLESCCCDDDmem',
  '.memeeECDDeeemeeECDDeeee..',
  '..ffmememeff..ffmememff...',
];

// 5b. Three 2.5D Raised Terraced Agricultural Farm Plots (Timber Fence Posts, Sunlit/Shaded Crop Furrows & Stacked Hay Bales)
const FARM_GOLDEN_WHEAT_GRID = [
  '..........oBBBo...........',
  '........oBHHYYGBo.........',
  '......oBHHYYGGYYBbo.......',
  '....oBHHYYGGYYYYGGBbo.....',
  '..oBHHGGYYYYGGYYYYGGBbo...',
  '.oBHHYYYYGGYYYYGGYYYYBbo..',
  '.oBGGYYYYGGYYYYGGYYYYGbbo.',
  '.obYYYYGGYYYYGGYYYYGGbbbo.',
  '..obbGGYYYYGGYYYYGGYbbbo..',
  '....obbYYYYGGYYYYGGbbbo...',
  '......obbGGYYYYGGYbbbo....',
  '........obbYYYYGGbbbo.....',
  '..........obbbbbbbbo......',
  '...........ffffffff.......',
  '..........................',
];

const FARM_GREEN_CROPS_GRID = [
  '..........oBBBo...........',
  '........oBHHLLGBo.........',
  '......oBHHLLDDLLBbo.......',
  '....oBHHLLGGDDLLGGBbo.....',
  '..oBHHDDLLGGDDLLGGDDBbo...',
  '.oBHLLGGDDLLGGDDLLGGLBbo..',
  '.oBGDDLLGGDDLLGGDDLLGbbo..',
  '.obLLGGDDLLGGDDLLGGDbbbo..',
  '..obbDDLLGGDDLLGGDDbbbo...',
  '....obbLLGGDDLLGGDbbbo....',
  '......obbDDLLGGDDbbbo.....',
  '........obbLLGGDbbbo......',
  '..........obbbbbbbbo......',
  '...........ffffffff.......',
  '..........................',
];

const FARM_HARVEST_PATCH_GRID = [
  '..........oBBBo...........',
  '......ooooHHYYGBo.........',
  '.....oHYYboYYGGYYBbo......',
  '....oHYYGboYYYYGGYYBbo....',
  '..oBooooGGYYYYGGYYYYBbo...',
  '.oBHHYYYYGGYYYYGGLLGGBbo..',
  '.oBGGYYYYGGYYYYDDLLGGDbbo.',
  '.obYYYYGGYYYYGGLLGGDDLbbo.',
  '..obbGGYYYYDDLLGGDDLLbbbo.',
  '....obbYYGGLLGGDDLLDbbbo..',
  '......obbDDLLGGDDLLbbbo...',
  '........obbLLGGDDbbbbo....',
  '..........obbbbbbbbo......',
  '...........ffffffff.......',
  '..........................',
];

// 5c. Tall 2.5D Stately Persian Cypress Tree (سرو)
const CYPRESS_GRID = [
  '....k....',
  '...kHk...',
  '...kHLk..',
  '..kHLLk..',
  '..kLLGk..',
  '..kLGGDk.',
  '..kGGDUk.',
  '..kGGDUk.',
  '...kGDUk.',
  '...kDUk..',
  '....kBk..',
  '...skBks.',
  '...sssss.',
];

// 5d. Graceful 2.5D Date Palm Tree (Sunlit NW Fronds -> Shaded SE Trunk)
const PALM_GRID = [
  '...kk..kk....',
  '.kkHHkkHLkk..',
  'kHHLLHHGGDUk.',
  'kLkk.kAYkDUUk',
  '.kk.kkBbkkUk.',
  '.....kkBkk...',
  '.....kbk.....',
  '....kBk......',
  '....kbk......',
  '...kBk.......',
  '...kbk.......',
  '..skBbs......',
  '..sssss......',
];

// 5e. Volumetric 2.5D Billowing Coastal Cumulus Clouds (Sunlit NW Domes -> Cool SE Underbelly)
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

// 5f. 2.5D Sunlit-Limestone Fertile Windmill (Warm Castle Masonry + Conical Terracotta Cap + 2-Frame Timber Sails)
const WINDMILL_BASE_GRID = [
  '......oo......',
  '.....oAYo.....',
  '....oRRNNo....',
  '...oRRRNNNo...',
  '..oRRRRNNNNo..',
  '..ooIILLDDoo..',
  '...oILSSCDo...',
  '...oILSSCDo...',
  '...oISSSCDo...',
  '..ooISSSCDoo..',
  '..oILoBBoCDo..',
  '..oISoGBoCDDo.',
  '..oCCoGGoDDDo.',
  '...ooCGGDDfo..',
  '....fffffff...',
];

const WINDMILL_SAIL_A = [
  '.....ooo.....',
  '.....oIo.....',
  '.....oLo.....',
  '.....oLo.....',
  '.....oBo.....',
  'oooooBboooooo',
  'oIILBBYBBLLSo',
  'oooooBboooooo',
  '.....oBo.....',
  '.....oLo.....',
  '.....oSo.....',
  '.....oSo.....',
  '.....ooo.....',
];

const WINDMILL_SAIL_B = [
  '.............',
  '.ooo.....ooo.',
  'oIILo...oILSo',
  '.oILBo.oBLSo.',
  '..oBBBoBBSo..',
  '...ooBbooo...',
  '....oBYbo....',
  '...ooBbooo...',
  '..oBBBoBBSo..',
  '.oILBo.oBLSo.',
  'oILSo...oLSSo',
  '.ooo.....ooo.',
  '.............',
];

// 5g. 2.5D Ancient Persian Limestone Colonnade Ruins with Sunlit/Shaded Columns & Creeping Ivy
const RUIN_GRID = [
  '...oooooooo.......',
  '..oIILLSSVVo......',
  '.oIILooSSVVvo.....',
  '.oILSooSSCDvo.....',
  '.oILSo.oSCDo......',
  '.oISCo.oSCDo..ooo.',
  '.oISCo.oCDDo.oILSo',
  '.oICCo.oCDDooILSDo',
  'ooCCDo.oCDDoISCDDo',
  'oILLDoooDDDoICDDDo',
  'oSSCCDDooooCDDDDo.',
  '.ooCCDDDDDDDDffo..',
  '...fffffffffff....',
];

// 5h. 2.5D Staggered Twin Medieval Village Hamlet (Overlapping Depth, Pitched Roofs, Warm Glowing Windows)
const VILLAGE_GRID = [
  '...........oo.....',
  '..........oOOo....',
  '...oo....oOOONo...',
  '..oRRo..oOOOONNo..',
  '.oRRNNo.ooIILLDDo.',
  'oRRRNNNooILoYoCDo.',
  'ooIILLDDoISoBoCDDo',
  '.oILoYoCoCCoGoCDDo',
  '.oISoBoCoCDoGoDDDo',
  '.oISoGoCoDDDDDDDDo',
  '.oCCoGoCCDDDDDDDfo',
  '..ooCGoCCDDDDDffo.',
  '...ffffffffffff...',
];

// 5i. 2.5D Sunken Desert Turquoise Oasis Pool (Sunlit NW Sand Rim, Shaded SE Bank, Sparkling Water & Reeds)
const OASIS_GRID = [
  '.....oooooooo.....',
  '...ooIILLLLSSoo...',
  '..oILLDDCCCDLLSo..',
  '.oILDDWWWWQQQDLSo.',
  'oILDCWWQQTTQQWDLSo',
  'oILCCWQQTTTTQWDCCo',
  'oISCCWWQQQQQQWDCDo',
  '.oSSCCWWWWWWWCvVDo',
  '..oSSCCDDDDDCvVVDo',
  '...ooSSSSSSCCvVfo.',
  '.....ooooooooooff.',
  '......fffffffff...',
];

// 5j. 2.5D Sculpted Basalt & Limestone Ocean Sea Stack with Moss Cap & Smooth Surf
const SEA_ROCK_GRID = [
  '......oo........',
  '.....oVVo.......',
  '....oILLCo......',
  '...oILSSCDo..oo.',
  '..oILSSCCCDooILo',
  '.oILSSCCCCDoISCo',
  '.oISSCCCCDDooCDo',
  'oISSSCCCDDDDDDDo',
  'oCCCCDDDDDDDDDDo',
  '.TQQooooooooQQT.',
  '..QQQQQQQQQQQQ..',
  '................',
];

// 5k. 2.5D Angled Lateen-Sail Wooden Merchant Dhow (NW Sunlit Canvas Sail, Cedar Hull & Sea Wake)
const MERCHANT_DHOW_GRID = [
  '......o........',
  '.....oRRo......',
  '.....oIo.......',
  '....oIILo......',
  '...oIILLSo.....',
  '..oIILLSSo.....',
  '...oLLSSo......',
  '....ooBoo......',
  '.oooBBBBbbboo..',
  '..oBBBBbbbbbo..',
  '..TQooooooQQT..',
  '...QQQQQQQQQ...',
];

export const MAP_PROP_SPRITE_GRIDS = {
  pine: PINE_GRID,
  pineCluster: PINE_CLUSTER_GRID,
  oak: OAK_GRID,
  cypress: CYPRESS_GRID,
  palm: PALM_GRID,
  mountainMassif: MOUNTAIN_MASSIF_GRID,
  mountainCrag: MOUNTAIN_CRAG_GRID,
  mountainRidge: MOUNTAIN_RIDGE_GRID,
  farmWheat: FARM_GOLDEN_WHEAT_GRID,
  farmGreen: FARM_GREEN_CROPS_GRID,
  farmHarvest: FARM_HARVEST_PATCH_GRID,
  windmillBase: WINDMILL_BASE_GRID,
  windmillSailA: WINDMILL_SAIL_A,
  windmillSailB: WINDMILL_SAIL_B,
  ruin: RUIN_GRID,
  village: VILLAGE_GRID,
  oasis: OASIS_GRID,
  seaRock: SEA_ROCK_GRID,
  merchantDhow: MERCHANT_DHOW_GRID,
} as const;

export interface FactionSprites {
  castleSmall: HTMLCanvasElement;
  castleSmallFlash: HTMLCanvasElement;
  castle: HTMLCanvasElement;
  castleFlash: HTMLCanvasElement;
  castleGrand: HTMLCanvasElement;
  castleGrandFlash: HTMLCanvasElement;
  barracks: HTMLCanvasElement;
  barracksLevels: readonly [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement];
  tower: HTMLCanvasElement;
  towerLevels: readonly [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement];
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
      o: '#231c18',
      I: '#fbf5e6',
      L: '#e4d8c0',
      S: '#b8aa93',
      C: '#8a7f6f',
      D: '#5d544a',
      G: '#1f1916',
      B: '#9a6332',
      b: '#5c3718',
      P: '#bae6fd',
      M: '#60a5fa',
      R: '#2563eb',
      N: '#1e3a8a',
      A: '#eab338',
      Y: '#fef08a',
      Q: '#38bdf8',
      T: '#e0f2fe',
      f: 'rgba(104, 92, 72, 0.58)',
    };
    this.towerLevels = [
      bakeSprite(TOWER_LV1_GRID, towerPalette),
      bakeSprite(TOWER_LV2_GRID, towerPalette),
      bakeSprite(TOWER_LV3_GRID, towerPalette),
    ];
    this.tower = this.towerLevels[0];

    const minePalette: PaletteMap = {
      o: '#231c18',
      I: '#fbf5e6',
      L: '#d6c6ac',
      S: '#a99880',
      C: '#7b6e5f',
      D: '#534940',
      G: '#1c1512',
      B: '#9a6332',
      b: '#5c3718',
      A: '#eab338',
      Y: '#fef08a',
      K: '#38322c',
      f: 'rgba(104, 92, 72, 0.58)',
    };
    this.mineLevels = [
      bakeSprite(MINE_LV1_GRID, minePalette),
      bakeSprite(MINE_LV2_GRID, minePalette),
      bakeSprite(MINE_LV3_GRID, minePalette),
    ];
    this.mine = this.mineLevels[0];

    const forgePalette: PaletteMap = {
      o: '#231c18',
      I: '#fbf5e6',
      L: '#e4d8c0',
      S: '#b8aa93',
      C: '#8a7f6f',
      D: '#5d544a',
      G: '#1f1613',
      B: '#9a6332',
      b: '#5c3718',
      R: '#a3402a',
      N: '#612217',
      K: '#3b3c42',
      O: '#ea580c',
      H: '#f97316',
      Y: '#fef08a',
      A: '#eab338',
      f: 'rgba(104, 92, 72, 0.58)',
    };
    this.forgeLevels = [
      bakeSprite(FORGE_LV1_GRID, forgePalette),
      bakeSprite(FORGE_LV2_GRID, forgePalette),
      bakeSprite(FORGE_LV3_GRID, forgePalette),
    ];
    this.forge = this.forgeLevels[0];

    const pinePalette: PaletteMap = {
      k: '#1a331d',
      H: '#9ae268',
      L: '#6cc44e',
      G: '#3f8f3d',
      D: '#245c2b',
      U: '#173d1f',
      B: '#8d5b2e',
      b: '#543318',
      s: 'rgba(18, 34, 20, 0.34)',
    };
    this.pine = bakeSprite(PINE_GRID, pinePalette);
    this.pineCluster = bakeSprite(PINE_CLUSTER_GRID, pinePalette);

    this.oak = bakeSprite(OAK_GRID, {
      k: '#1c341c',
      H: '#a4e66c',
      L: '#79cc52',
      G: '#49983f',
      D: '#2a642a',
      U: '#1b421f',
      B: '#905d2f',
      b: '#583619',
      s: 'rgba(18, 34, 20, 0.32)',
    });

    this.cypress = bakeSprite(CYPRESS_GRID, {
      k: '#18321e',
      H: '#8be072',
      L: '#5ebe5c',
      G: '#35884a',
      D: '#205731',
      U: '#143a22',
      B: '#7d4f28',
      s: 'rgba(18, 34, 20, 0.32)',
    });

    this.palm = bakeSprite(PALM_GRID, {
      k: '#1b331c',
      H: '#9be26a',
      L: '#6bc453',
      G: '#3b9447',
      D: '#246431',
      U: '#174623',
      A: '#eab338',
      Y: '#f6d155',
      B: '#b37d47',
      b: '#704924',
      s: 'rgba(24, 34, 20, 0.30)',
    });

    const mountainPalette: PaletteMap = {
      o: '#2c241e',
      W: '#fbfdff',
      T: '#e5eff8',
      I: '#bfd0e0',
      L: '#d9c5a8',
      R: '#b89f80',
      S: '#877767',
      C: '#66594f',
      D: '#493f39',
      E: '#7d7055',
      e: 'rgba(116, 102, 74, 0.78)',
      m: 'rgba(98, 122, 64, 0.66)',
      f: 'rgba(42, 36, 28, 0.28)',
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
      o: '#2c2219',
      B: '#a67442',
      b: '#694524',
      H: '#faeb9e',
      Y: '#ebd06a',
      G: '#c89e3c',
      L: '#93c852',
      D: '#648d36',
      f: 'rgba(42, 34, 22, 0.30)',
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
      o: '#231c18',
      A: '#eab338',
      Y: '#fef08a',
      R: '#c85a32',
      N: '#7c321b',
      I: '#fbf5e6',
      L: '#e4d8c0',
      S: '#b8aa93',
      C: '#8a7f6f',
      D: '#5d544a',
      B: '#9a6332',
      G: '#1f1916',
      f: 'rgba(104, 92, 72, 0.56)',
    });

    this.windmillSailA = bakeSprite(WINDMILL_SAIL_A, {
      o: '#231c18',
      I: '#fbf5e6',
      L: '#e4d8c0',
      S: '#b8aa93',
      B: '#9a6332',
      b: '#5c3718',
      Y: '#fef08a',
    });

    this.windmillSailB = bakeSprite(WINDMILL_SAIL_B, {
      o: '#231c18',
      I: '#fbf5e6',
      L: '#e4d8c0',
      S: '#b8aa93',
      B: '#9a6332',
      b: '#5c3718',
      Y: '#fef08a',
    });

    this.ruin = bakeSprite(RUIN_GRID, {
      o: '#231c18',
      I: '#fbf5e6',
      L: '#e4d8c0',
      S: '#b8aa93',
      C: '#8a7f6f',
      D: '#5d544a',
      V: '#6bc453',
      v: '#327536',
      f: 'rgba(104, 92, 72, 0.56)',
    });

    this.village = bakeSprite(VILLAGE_GRID, {
      o: '#231c18',
      R: '#c84b36',
      N: '#7a291c',
      O: '#d48735',
      I: '#fbf5e6',
      L: '#e4d8c0',
      S: '#b8aa93',
      C: '#8a7f6f',
      D: '#5d544a',
      B: '#9a6332',
      G: '#1f1916',
      Y: '#fef08a',
      f: 'rgba(104, 92, 72, 0.56)',
    });

    this.oasis = bakeSprite(OASIS_GRID, {
      o: '#423525',
      I: '#f2dfb3',
      L: '#dfc389',
      S: '#c3a46b',
      C: '#9b7e4c',
      D: '#6d5734',
      W: '#1d8ea1',
      Q: '#38bdf8',
      T: '#d4f3fe',
      V: '#6ec452',
      v: '#2f7234',
      f: 'rgba(145, 118, 72, 0.48)',
    });

    this.seaRock = bakeSprite(SEA_ROCK_GRID, {
      o: '#1a232e',
      I: '#d8d0c2',
      L: '#aba498',
      S: '#7e7d78',
      C: '#555a61',
      D: '#353c47',
      V: '#5aa64b',
      Q: 'rgba(147, 217, 252, 0.72)',
      T: 'rgba(232, 246, 255, 0.90)',
    });

    this.merchantDhow = bakeSprite(MERCHANT_DHOW_GRID, {
      o: '#1d1815',
      R: '#d9483b',
      I: '#fdfaf0',
      L: '#ebe2cc',
      S: '#c5b89e',
      B: '#9a6332',
      b: '#5c3718',
      Q: 'rgba(147, 217, 252, 0.65)',
      T: 'rgba(232, 246, 255, 0.88)',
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
    const roofShadow = shadeHex(primary, 0.56);
    const castlePalette: PaletteMap = {
      K: '#231c18',
      o: '#231c18',
      W: '#ffffff',
      I: '#fbf5e6',
      L: '#e4d8c0',
      S: '#b8aa93',
      C: '#8a7f6f',
      D: '#5d544a',
      U: '#3b342e',
      G: '#1f1916',
      B: '#8e5a2e',
      b: '#5c3718',
      P: light,
      M: highlight,
      R: primary,
      N: roofShadow,
      A: '#eab338',
      Y: '#fef08a',
      f: 'rgba(104, 92, 72, 0.58)',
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
      ...castlePalette,
      B: '#9a6332',
      b: '#5c3718',
    };

    const factionTowerPalette: PaletteMap = {
      ...castlePalette,
      B: '#9a6332',
      b: '#5c3718',
      Q: '#38bdf8',
      T: '#e0f2fe',
    };

    const portPalette: PaletteMap = {
      ...castlePalette,
      B: '#9a6332',
      b: '#5c3718',
      Q: 'rgba(147, 217, 252, 0.72)',
      T: 'rgba(232, 246, 255, 0.90)',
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

    const towerLevels: readonly [HTMLCanvasElement, HTMLCanvasElement, HTMLCanvasElement] = [
      bakeSprite(TOWER_LV1_GRID, factionTowerPalette),
      bakeSprite(TOWER_LV2_GRID, factionTowerPalette),
      bakeSprite(TOWER_LV3_GRID, factionTowerPalette),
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
      tower: towerLevels[0],
      towerLevels,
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
