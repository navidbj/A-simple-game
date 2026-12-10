import {
  BIOMES,
  BUILDINGS,
  ECONOMY,
  FACTIONS,
  NEUTRAL_STYLE,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './constants';
import { ParticleSystem } from './particles';
import { PixelSpriteAtlas } from './pixelSprites';
import {
  canDispatchTo,
  computePlayerVision,
  getBuildingLevel,
  getTerritoryRates,
  previewAttackOutcome,
} from './simulation';
import type {
  DragAimState,
  FactionId,
  FloatingText,
  GameSimulation,
  MusicSyncState,
  RoadSkirmish,
  SimEvent,
  Territory,
} from './types';

interface FallenSoldier {
  active: boolean;
  owner: Exclude<FactionId, -1>;
  isElite: boolean;
  facingLeft: boolean;
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

export function advanceMarchClock(
  prevTime: number,
  dt: number,
  troopSpeedScale = 1.0
): number {
  const safeDt = Number.isFinite(dt) ? Math.max(0, dt) : 0;
  const safeScale = Number.isFinite(troopSpeedScale)
    ? Math.max(0.7, Math.min(1.6, troopSpeedScale))
    : 1.0;
  return prevTime + safeDt * safeScale;
}

const NEUTRAL_MUSIC_SYNC: MusicSyncState = {
  active: false,
  energy: 0,
  bassEnergy: 0,
  beatPhase: 0,
  beatPulse: 0,
  tempoScale: 1.0,
  troopSpeedScale: 1.0,
};

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

const FACTION_LAND_RGB = FACTIONS.map((f) => hexToRgb(f.landFill));
const FACTION_COLOR_RGB = FACTIONS.map((f) => hexToRgb(f.color));
const FACTION_GLOW_RGB = FACTIONS.map((f) => hexToRgb(f.borderGlow));
const NEUTRAL_LAND_RGB = hexToRgb(NEUTRAL_STYLE.landFill);
const NEUTRAL_GLOW_RGB = hexToRgb(NEUTRAL_STYLE.borderGlow);

export const BIOME_NATURAL_RGB: Record<Territory['biome'], [number, number, number]> = {
  plain: [152, 186, 94],
  fertile: [174, 198, 86],
  forest: [94, 146, 72],
  mountain: [176, 170, 158],
};

export const BIOME_ARID_RGB: Record<Territory['biome'], [number, number, number]> = {
  plain: [198, 172, 118],
  fertile: [164, 188, 98],
  forest: [108, 142, 86],
  mountain: [178, 152, 122],
};

/**
 * Pure biome-first terrain color mixer: keeps natural terrain legible in province interiors
 * while applying a crisp political tint wash (and vivid frontier bands near hostile borders).
 */
export function computeBiomePoliticalBase(
  biome: Territory['biome'],
  owner: number,
  preset: GameSimulation['preset']
): [number, number, number] {
  const nat = preset === 'middle_east' ? BIOME_ARID_RGB[biome] : BIOME_NATURAL_RGB[biome];
  let nr = nat[0];
  let ng = nat[1];
  let nb = nat[2];

  if (preset === 'archipelago') {
    ng = Math.min(255, ng + 10);
    nb = Math.min(255, nb + 4);
  } else if (preset === 'strait') {
    nr = Math.max(0, nr - 4);
    nb = Math.min(255, nb + 8);
  }

  if (owner === -1) {
    // Untouched natural neutral province with a gentle parchment-olive grounding
    const neutralWash = 0.16;
    return [
      Math.round(nr * (1 - neutralWash) + NEUTRAL_LAND_RGB[0] * neutralWash),
      Math.round(ng * (1 - neutralWash) + NEUTRAL_LAND_RGB[1] * neutralWash),
      Math.round(nb * (1 - neutralWash) + NEUTRAL_LAND_RGB[2] * neutralWash),
    ];
  }

  // Owned province: 62% natural biome terrain + 38% faction identity wash for cohesive landscape continuity
  const fLand = FACTION_LAND_RGB[owner] ?? NEUTRAL_LAND_RGB;
  const fColor = FACTION_COLOR_RGB[owner] ?? NEUTRAL_LAND_RGB;
  const factionR = fLand[0] * 0.55 + fColor[0] * 0.45;
  const factionG = fLand[1] * 0.55 + fColor[1] * 0.45;
  const factionB = fLand[2] * 0.55 + fColor[2] * 0.45;
  const wash = 0.38;
  return [
    Math.round(nr * (1 - wash) + factionR * wash),
    Math.round(ng * (1 - wash) + factionG * wash),
    Math.round(nb * (1 - wash) + factionB * wash),
  ];
}

export type FrontierRelation = 'none' | 'internal' | 'owned_to_neutral' | 'neutral_to_owned' | 'rival';

/**
 * Pure seamless painterly frontier blender: replaces harsh black pixel outlines with
 * soft, Bayer-feathered faction ribbons and warm-umber rival seams while keeping
 * neutral wilderness completely continuous and unbroken.
 */
export function resolveSeamlessBorderColor(
  terrainRgb: readonly [number, number, number],
  owner: number,
  relation: FrontierRelation,
  dist: 1 | 2 | 3,
  dither: number,
  dashPhase: number,
  adjacentOwner = -1
): [number, number, number] {
  let [r, g, b] = terrainRgb;

  if (relation === 'none') {
    return [r, g, b];
  }

  // Internal border between two provinces with the SAME owner (including neutral-to-neutral)
  if (relation === 'internal') {
    // Completely seamless unified continent — only an ultra-faint parchment dot every 7px on neutral land
    if (dist !== 1 || dashPhase !== 0) return [r, g, b];
    if (owner === -1) {
      return [
        Math.min(255, Math.round(r * 0.97 + 7)),
        Math.min(255, Math.round(g * 0.97 + 6)),
        Math.min(255, Math.round(b * 0.97 + 5)),
      ];
    }
    const glow = FACTION_GLOW_RGB[owner] ?? NEUTRAL_GLOW_RGB;
    const blend = 0.09;
    return [
      Math.min(255, Math.round(r * (1 - blend) + glow[0] * blend)),
      Math.min(255, Math.round(g * (1 - blend) + glow[1] * blend)),
      Math.min(255, Math.round(b * (1 - blend) + glow[2] * blend)),
    ];
  }

  // Neutral side facing an owned kingdom: zero dark line — just a soft Bayer-dithered watercolor bleed from the kingdom
  if (relation === 'neutral_to_owned') {
    if (dist === 1 && dither >= 2 && adjacentOwner >= 0) {
      const adjColor = FACTION_COLOR_RGB[adjacentOwner] ?? NEUTRAL_LAND_RGB;
      const adjLand = FACTION_LAND_RGB[adjacentOwner] ?? NEUTRAL_LAND_RGB;
      const bleedR = adjColor[0] * 0.45 + adjLand[0] * 0.55;
      const bleedG = adjColor[1] * 0.45 + adjLand[1] * 0.55;
      const bleedB = adjColor[2] * 0.45 + adjLand[2] * 0.55;
      const blend = 0.16;
      return [
        Math.min(255, Math.round(r * (1 - blend) + bleedR * blend)),
        Math.min(255, Math.round(g * (1 - blend) + bleedG * blend)),
        Math.min(255, Math.round(b * (1 - blend) + bleedB * blend)),
      ];
    }
    return [r, g, b];
  }

  const fColor = FACTION_COLOR_RGB[owner] ?? NEUTRAL_LAND_RGB;
  const fLand = FACTION_LAND_RGB[owner] ?? NEUTRAL_LAND_RGB;
  const glow = FACTION_GLOW_RGB[owner] ?? NEUTRAL_GLOW_RGB;

  // Owned kingdom facing neutral wilderness: soft feathered watercolor wash (no hard edge or dark stroke)
  if (relation === 'owned_to_neutral') {
    if (dist === 1) {
      const tintR = fColor[0] * 0.58 + glow[0] * 0.42;
      const tintG = fColor[1] * 0.58 + glow[1] * 0.42;
      const tintB = fColor[2] * 0.58 + glow[2] * 0.42;
      const blend = dither >= 2 ? 0.28 : 0.18;
      return [
        Math.min(255, Math.round(r * (1 - blend) + tintR * blend)),
        Math.min(255, Math.round(g * (1 - blend) + tintG * blend)),
        Math.min(255, Math.round(b * (1 - blend) + tintB * blend)),
      ];
    }
    if (dist === 2) {
      const rimR = fColor[0] * 0.5 + glow[0] * 0.5;
      const rimG = fColor[1] * 0.5 + glow[1] * 0.5;
      const rimB = fColor[2] * 0.5 + glow[2] * 0.5;
      const blend = dither >= 2 ? 0.18 : 0.11;
      return [
        Math.min(255, Math.round(r * (1 - blend) + rimR * blend)),
        Math.min(255, Math.round(g * (1 - blend) + rimG * blend)),
        Math.min(255, Math.round(b * (1 - blend) + rimB * blend)),
      ];
    }
    if (dither >= 2) {
      const blend = 0.08;
      return [
        Math.min(255, Math.round(r * (1 - blend) + fColor[0] * blend)),
        Math.min(255, Math.round(g * (1 - blend) + fColor[1] * blend)),
        Math.min(255, Math.round(b * (1 - blend) + fColor[2] * blend)),
      ];
    }
    return [r, g, b];
  }

  // Active War Front: two different owned kingdoms meeting — soft warm-pigment kissing border (never harsh black)
  if (dist === 1) {
    const seamR = fColor[0] * 0.62 + fLand[0] * 0.18 + 96 * 0.2;
    const seamG = fColor[1] * 0.62 + fLand[1] * 0.18 + 78 * 0.2;
    const seamB = fColor[2] * 0.62 + fLand[2] * 0.18 + 58 * 0.2;
    const blend = dither >= 2 ? 0.44 : 0.34;
    return [
      Math.min(255, Math.round(r * (1 - blend) + seamR * blend)),
      Math.min(255, Math.round(g * (1 - blend) + seamG * blend)),
      Math.min(255, Math.round(b * (1 - blend) + seamB * blend)),
    ];
  }
  if (dist === 2) {
    const rimR = fColor[0] * 0.5 + glow[0] * 0.5;
    const rimG = fColor[1] * 0.5 + glow[1] * 0.5;
    const rimB = fColor[2] * 0.5 + glow[2] * 0.5;
    const blend = dither >= 2 ? 0.24 : 0.16;
    return [
      Math.min(255, Math.round(r * (1 - blend) + rimR * blend)),
      Math.min(255, Math.round(g * (1 - blend) + rimG * blend)),
      Math.min(255, Math.round(b * (1 - blend) + rimB * blend)),
    ];
  }
  if (dither >= 2) {
    const blend = 0.09;
    return [
      Math.min(255, Math.round(r * (1 - blend) + fColor[0] * blend)),
      Math.min(255, Math.round(g * (1 - blend) + fColor[1] * blend)),
      Math.min(255, Math.round(b * (1 - blend) + fColor[2] * blend)),
    ];
  }
  return [r, g, b];
}

/**
 * Pure anti-overlap vertical stagger solver for floating combat/upgrade texts.
 * Ensures nearby simultaneous messages stack cleanly upward instead of colliding.
 */
export function resolveFloatingTextY(
  x: number,
  desiredY: number,
  existing: ReadonlyArray<{ active: boolean; x: number; y: number }>
): number {
  let y = desiredY;
  for (let slot = 0; slot < 4; slot++) {
    let collides = false;
    for (let i = 0; i < existing.length; i++) {
      const other = existing[i];
      if (!other.active) continue;
      if (Math.abs(other.x - x) < 76 && Math.abs(other.y - y) < 16) {
        collides = true;
        break;
      }
    }
    if (!collides) break;
    y -= 16;
  }
  return Math.max(18, y);
}

// Classic 2x2 Bayer matrix for crisp 16-bit ordered pixel dithering
const BAYER_2X2 = [
  [0, 2],
  [3, 1],
];

const MINE_AURA_COLORS = [
  'rgba(250, 204, 21, 0.080)',
  'rgba(250, 204, 21, 0.135)',
  'rgba(250, 204, 21, 0.190)',
  'rgba(250, 204, 21, 0.245)',
] as const;

const TOWER_HALO_COLORS = [
  'rgba(125, 211, 252, 0.22)',
  'rgba(125, 211, 252, 0.42)',
] as const;

const FORGE_AURA_COLORS = [
  'rgba(249, 115, 22, 0.100)',
  'rgba(249, 115, 22, 0.165)',
  'rgba(249, 115, 22, 0.230)',
  'rgba(249, 115, 22, 0.295)',
] as const;

const PORT_GLOW_COLORS = [
  'rgba(250, 204, 21, 0.14)',
  'rgba(250, 204, 21, 0.18)',
  'rgba(250, 204, 21, 0.22)',
  'rgba(250, 204, 21, 0.26)',
  'rgba(250, 204, 21, 0.28)',
] as const;

const GRAND_AURA_COLORS = [
  'rgba(250, 204, 21, 0.07)',
  'rgba(250, 204, 21, 0.11)',
  'rgba(250, 204, 21, 0.15)',
  'rgba(250, 204, 21, 0.19)',
  'rgba(250, 204, 21, 0.23)',
  'rgba(250, 204, 21, 0.27)',
] as const;

const BEAT_RIM_COLORS = [
  'rgba(255, 193, 197, 0.08)',
  'rgba(255, 193, 197, 0.13)',
  'rgba(255, 193, 197, 0.18)',
  'rgba(255, 193, 197, 0.22)',
] as const;

const SEA_RIPPLE_COLORS = [
  'rgba(148, 224, 240, 0.48)',
  'rgba(148, 224, 240, 0.38)',
  'rgba(148, 224, 240, 0.28)',
  'rgba(148, 224, 240, 0.18)',
  'rgba(148, 224, 240, 0.09)',
] as const;

export interface ViewportTransform {
  width: number;
  height: number;
  scale: number;
  offsetX: number;
  offsetY: number;
  dpr: number;
}

export class GameRenderer {
  private bgCanvas: HTMLCanvasElement;
  private bgCtx: CanvasRenderingContext2D;
  private overlayCanvas: HTMLCanvasElement;
  private overlayCtx: CanvasRenderingContext2D;
  private viewportBackdropCanvas: HTMLCanvasElement;
  private viewportBackdropCtx: CanvasRenderingContext2D;
  private cachedBackdropKey = '';
  private fogCanvas: HTMLCanvasElement;
  private fogCtx: CanvasRenderingContext2D;
  private fogImageData: ImageData | null = null;
  private cachedFogKey = '';
  private bgImageData: ImageData;
  private cachedMapSeed: number | null = null;
  private cachedCellsRef: Int16Array | null = null;
  private cachedTerritoriesRef: Territory[] | null = null;
  private cachedOwners: number[] = [];
  private cachedFogVisibilityKey = '';
  private dirtyTerritoryMask = new Uint8Array(64);
  private sortedTerritories: Territory[] = [];
  private sortedTroops: GameSimulation['troops'] = [];
  private threatenedIds = new Set<number>();
  private validTargetIds = new Set<number>();
  private navalTargetIds = new Set<number>();
  private castlePlaques = new Map<
    number,
    { key: string; canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }
  >();
  private troopBadges = new Map<string, HTMLCanvasElement>();
  private castleNameplates = new Map<string, HTMLCanvasElement>();
  private atlas: PixelSpriteAtlas;
  private vfx: ParticleSystem;
  private texts: FloatingText[];
  private textCursor = 0;
  private fallenSoldiers: FallenSoldier[];
  private fallenCursor = 0;
  private marchAnimTime = 0;
  private oceanSparkles: Array<{ x: number; y: number; phase: number }> = [];
  private animatedWindmills: Array<{ x: number; y: number; phase: number }> = [];
  private animatedVillages: Array<{ x: number; y: number; phase: number }> = [];
  private birdFlocks: Array<{
    baseX: number;
    baseY: number;
    vx: number;
    vy: number;
    phase: number;
    count: number;
  }> = [];
  private clouds: Array<{
    baseX: number;
    baseY: number;
    speed: number;
    w: number;
    h: number;
  }> = [];

  public viewport: ViewportTransform = {
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    scale: 1,
    offsetX: 0,
    offsetY: 0,
    dpr: 1,
  };
  private cameraZoom = 1;
  private cameraPanX = 0;
  private cameraPanY = 0;

  constructor() {
    this.bgCanvas = document.createElement('canvas');
    this.bgCanvas.width = WORLD_WIDTH;
    this.bgCanvas.height = WORLD_HEIGHT;
    this.bgCtx = this.bgCanvas.getContext('2d')!;
    this.bgCtx.imageSmoothingEnabled = false;
    this.bgImageData = this.bgCtx.createImageData(WORLD_WIDTH, WORLD_HEIGHT);

    this.overlayCanvas = document.createElement('canvas');
    this.overlayCanvas.width = WORLD_WIDTH;
    this.overlayCanvas.height = WORLD_HEIGHT;
    this.overlayCtx = this.overlayCanvas.getContext('2d')!;
    this.overlayCtx.imageSmoothingEnabled = false;

    this.viewportBackdropCanvas = document.createElement('canvas');
    this.viewportBackdropCtx = this.viewportBackdropCanvas.getContext('2d')!;
    this.viewportBackdropCtx.imageSmoothingEnabled = false;

    this.fogCanvas = document.createElement('canvas');
    this.fogCtx = this.fogCanvas.getContext('2d')!;
    this.fogCtx.imageSmoothingEnabled = false;

    this.atlas = new PixelSpriteAtlas();
    this.vfx = new ParticleSystem();

    this.texts = Array.from({ length: 44 }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -24,
      life: 0,
      maxLife: 1,
      text: '',
      color: '#ffffff',
    }));

    this.fallenSoldiers = Array.from({ length: 48 }, () => ({
      active: false,
      owner: 0,
      isElite: false,
      facingLeft: false,
      x: 0,
      y: 0,
      life: 0,
      maxLife: 2.6,
    }));
  }

  public clearEffects() {
    this.vfx.clear();
    this.marchAnimTime = 0;
    for (const t of this.texts) t.active = false;
    for (const f of this.fallenSoldiers) f.active = false;
  }

  private spawnFallenSoldier(
    x: number,
    y: number,
    owner: Exclude<FactionId, -1>,
    facingLeft: boolean,
    isElite: boolean
  ) {
    const f = this.fallenSoldiers[this.fallenCursor];
    this.fallenCursor = (this.fallenCursor + 1) % this.fallenSoldiers.length;
    f.active = true;
    f.owner = owner;
    f.isElite = isElite;
    f.facingLeft = facingLeft;
    f.x = x + (Math.random() - 0.5) * 18;
    f.y = y + (Math.random() - 0.5) * 14;
    f.life = 0;
    f.maxLife = 2.6;
  }

  public spawnFloatingText(x: number, y: number, text: string, color: string) {
    const f = this.texts[this.textCursor];
    this.textCursor = (this.textCursor + 1) % this.texts.length;
    const targetX = x + (Math.random() - 0.5) * 12;
    const targetY = resolveFloatingTextY(targetX, y - 22, this.texts);
    f.active = true;
    f.x = targetX;
    f.y = targetY;
    f.vy = -28;
    f.life = 0;
    f.maxLife = 1.15;
    f.text = text;
    f.color = color;
  }

  private filterVisibleEvents(events: SimEvent[], sim?: GameSimulation): SimEvent[] {
    if (!sim || sim.mode !== 'classic') return events;
    const visible = computePlayerVision(sim);
    if (visible.size === sim.territories.length) return events;

    return events.filter((ev) => {
      if (
        ev.type === 'victory' ||
        ev.type === 'defeat' ||
        ev.type === 'supply_set' ||
        ev.type === 'supply_clear'
      ) {
        return true;
      }
      if (ev.owner === 0 || ev.previousOwner === 0) return true;
      if (ev.territoryId !== undefined && visible.has(ev.territoryId)) return true;
      if (ev.targetId !== undefined && visible.has(ev.targetId)) return true;
      return false;
    });
  }

  public consumeEvents(events: SimEvent[], sim?: GameSimulation) {
    const visibleEvents = this.filterVisibleEvents(events, sim);
    this.vfx.consumeEvents(visibleEvents);

    for (const ev of visibleEvents) {
      if (ev.type === 'build' && ev.building) {
        const lvl = ev.buildingLevel ?? 1;
        const tierName = BUILDINGS[ev.building].levelNames[Math.max(0, Math.min(2, lvl - 1))];
        const label =
          lvl >= 3
            ? `★ ${tierName} (حداکثر)`
            : lvl === 2
              ? `ارتقا به ${tierName} (سطح ۲)`
              : `${tierName} ساخته شد`;
        const color =
          lvl >= 3
            ? '#fef08a'
            : ev.building === 'port'
              ? '#7dd3fc'
              : '#fde68a';
        this.spawnFloatingText(ev.x, ev.y - 14, label, color);
      } else if (ev.type === 'power') {
        if (ev.power === 'mobilize') {
          this.spawnFloatingText(ev.x, ev.y - 14, `بسیج +${ev.amount ?? 0}`, '#fde047');
        } else if (ev.power === 'blitz') {
          this.spawnFloatingText(ev.x, ev.y - 16, 'یورش برق‌آسا ۲×', '#7dd3fc');
        } else if (ev.power === 'shield') {
          this.spawnFloatingText(ev.x, ev.y - 16, 'سپر سلطنتی فعال شد', '#93c5fd');
        }
      } else if (ev.type === 'clash') {
        if (ev.amount) {
          this.spawnFloatingText(ev.x, ev.y, `-${ev.amount}`, '#fca5a5');
        }
      } else if (ev.type === 'tower_block') {
        if (ev.amount && ev.amount > 0) {
          this.spawnFloatingText(ev.x, ev.y - 24, `دفع ${ev.amount}`, '#7dd3fc');
        }
      } else if (ev.type === 'capture') {
        this.spawnFloatingText(
          ev.x,
          ev.y - 12,
          ev.capturedByPlayer ? 'قلعه فتح شد!' : 'سقوط قلعه',
          ev.capturedByPlayer ? '#fde047' : '#fda4af'
        );
      } else if (ev.type === 'skirmish_casualty' && ev.owner >= 0) {
        const owner = ev.owner as Exclude<FactionId, -1>;
        const facingLeft = (ev.fromX ?? 0) < 0;
        const dirOffset = facingLeft ? 10 : -10;
        this.spawnFallenSoldier(
          ev.x + dirOffset,
          ev.y,
          owner,
          facingLeft,
          Boolean(ev.isElite)
        );
      } else if (ev.type === 'skirmish_end') {
        if (ev.amount && ev.amount > 0 && ev.owner === 0) {
          this.spawnFloatingText(ev.x, ev.y - 16, `+${ev.amount} پیشروی`, '#86efac');
        }
      } else if (ev.type === 'reinforce' && ev.owner === 0 && ev.amount) {
        this.spawnFloatingText(ev.x, ev.y, `+${Math.round(ev.amount)}`, '#86efac');
      }
    }
  }

  public updateEffects(
    dt: number,
    sim?: GameSimulation,
    isTitleBackdrop = false,
    troopSpeedScale = 1.0
  ) {
    this.marchAnimTime = advanceMarchClock(this.marchAnimTime, dt, troopSpeedScale);
    if (sim) {
      const visibleIds =
        !isTitleBackdrop && sim.mode === 'classic' ? computePlayerVision(sim) : undefined;
      this.vfx.emitAmbient(sim, dt, isTitleBackdrop, visibleIds);
    }
    this.vfx.update(dt);

    for (const f of this.texts) {
      if (!f.active) continue;
      f.life += dt;
      if (f.life >= f.maxLife) {
        f.active = false;
        continue;
      }
      f.y += f.vy * dt;
      f.vy *= 0.97;
    }

    for (const f of this.fallenSoldiers) {
      if (!f.active) continue;
      f.life += dt;
      if (f.life >= f.maxLife) {
        f.active = false;
      }
    }
  }

  /** Re-renders the 16-bit pixel-art ocean, 2.5D hillshaded continent, rivers, biome props, sea chart, and roads */
  public rebuildTerrainBuffer(sim: GameSimulation, visibleIds: Set<number> | null = null) {
    const { map, territories } = sim;
    const { width, height, step, cols, rows, cells, elevation, riverMask, oceanFeatures, props, preset } = map;
    if (this.bgImageData.width !== width || this.bgImageData.height !== height) {
      this.bgImageData = this.bgCtx.createImageData(width, height);
    }
    const data = this.bgImageData.data;
    const isNewMap = this.cachedMapSeed !== map.seed || this.cachedCellsRef !== cells;
    const getDisplayedOwner = (id: number): number => {
      const t = territories[id];
      if (!t) return -1;
      if (visibleIds !== null && !visibleIds.has(t.id)) return -1;
      return t.owner;
    };

    if (isNewMap) {
      this.oceanSparkles = [];
      this.animatedWindmills = [];
      this.animatedVillages = [];
      this.cachedMapSeed = map.seed;
      this.cachedCellsRef = cells;
      this.cachedOwners = territories.map((t) => getDisplayedOwner(t.id));
      for (const entry of this.castlePlaques.values()) {
        entry.key = '';
      }

      // Deterministic atmospheric flocks & cloud shadows per seed
      const s = map.seed;
      this.birdFlocks = [
        { baseX: (s * 37) % width, baseY: 130 + ((s * 17) % 190), vx: 19, vy: 5.5, phase: 0.4, count: 3 },
        { baseX: (s * 71 + 420) % width, baseY: 320 + ((s * 29) % 220), vx: 15, vy: -4.2, phase: 2.1, count: 3 },
        { baseX: (s * 113 + 780) % width, baseY: 200 + ((s * 43) % 280), vx: -17, vy: 3.8, phase: 4.0, count: 2 },
      ];
      this.clouds = [
        { baseX: (s * 53) % (width + 260), baseY: 105, speed: 9.5, w: 156, h: 48 },
        { baseX: (s * 97 + 340) % (width + 260), baseY: 275, speed: 7.2, w: 192, h: 56 },
        { baseX: (s * 139 + 690) % (width + 260), baseY: 455, speed: 11.0, w: 168, h: 46 },
        { baseX: (s * 181 + 980) % (width + 260), baseY: 600, speed: 8.4, w: 144, h: 42 },
      ];

      // Bake static sea chart, ocean coral reefs/rocks, roads/bridges, biome props, and Persian compass once per map seed
      if (this.overlayCanvas.width !== width || this.overlayCanvas.height !== height) {
        this.overlayCanvas.width = width;
        this.overlayCanvas.height = height;
      }
      this.overlayCtx.clearRect(0, 0, width, height);
      this.overlayCtx.imageSmoothingEnabled = false;

      // 1. Ocean Coral Reefs & Rocky Sea Stacks (full-viewport nautical chart grid is drawn seamlessly in render())
      for (const feat of oceanFeatures) {
        if (feat.kind === 'reef') {
          this.drawCoralReef(this.overlayCtx, feat.x, feat.y, feat.scale, preset);
        } else if (feat.kind === 'sea_rock') {
          const spr = this.atlas.seaRock;
          const dw = Math.round(spr.width * 2 * feat.scale);
          const dh = Math.round(spr.height * 2 * feat.scale);
          this.overlayCtx.save();
          // Directional SE cast water shadow + soft translucent surf ring
          this.overlayCtx.fillStyle = 'rgba(8, 18, 34, 0.42)';
          this.overlayCtx.beginPath();
          this.overlayCtx.ellipse(
            Math.round(feat.x + 4),
            Math.round(feat.y + dh * 0.22),
            Math.round(dw * 0.48),
            Math.max(4, Math.round(dh * 0.17)),
            0.1,
            0,
            Math.PI * 2
          );
          this.overlayCtx.fill();
          this.overlayCtx.strokeStyle = 'rgba(186, 230, 253, 0.34)';
          this.overlayCtx.lineWidth = 1.25;
          this.overlayCtx.beginPath();
          this.overlayCtx.ellipse(
            Math.round(feat.x),
            Math.round(feat.y + dh * 0.20),
            Math.round(dw * 0.46),
            Math.max(3.5, Math.round(dh * 0.15)),
            0,
            0,
            Math.PI * 2
          );
          this.overlayCtx.stroke();
          this.overlayCtx.restore();
          this.overlayCtx.drawImage(
            spr,
            Math.round(feat.x - dw * 0.5),
            Math.round(feat.y - dh * 0.68),
            dw,
            dh
          );
        } else if (feat.kind === 'ship_ambient' && feat.route && feat.route.length >= 2) {
          const route = feat.route;
          this.overlayCtx.fillStyle = 'rgba(148, 224, 240, 0.28)';
          for (let i = 0; i < route.length - 1; i++) {
            const a = route[i];
            const b = route[i + 1];
            const segLen = Math.hypot(b.x - a.x, b.y - a.y);
            const dots = Math.max(2, Math.floor(segLen / 14));
            for (let d = 1; d < dots; d++) {
              const u = d / dots;
              this.overlayCtx.fillRect(
                Math.round(a.x + (b.x - a.x) * u) - 1,
                Math.round(a.y + (b.y - a.y) * u) - 1,
                2,
                2
              );
            }
          }
          const p0 = route[0];
          const pEnd = route[route.length - 1];
          this.overlayCtx.fillStyle = 'rgba(186, 230, 253, 0.55)';
          this.overlayCtx.fillRect(Math.round(p0.x) - 2, Math.round(p0.y) - 2, 4, 4);
          this.overlayCtx.fillRect(Math.round(pEnd.x) - 2, Math.round(pEnd.y) - 2, 4, 4);
        }
      }

      // 3. Cobbled Imperial Roads, Automatic Stone River Bridges & Wooden Sea Bridges
      this.overlayCtx.save();
      for (const t of territories) {
        for (const nId of t.neighbors) {
          if (t.id >= nId) continue;
          const n = territories[nId];
          const via = t.borderCrossings[nId] ?? {
            x: (t.x + n.x) * 0.5,
            y: (t.y + n.y) * 0.5,
          };
          if (t.bridgeNeighbors.includes(nId)) {
            this.drawPixelBridge(this.overlayCtx, t.x, t.y, via.x, via.y, n.x, n.y);
          } else {
            this.drawPixelRoad(this.overlayCtx, map, t.x, t.y, via.x, via.y, n.x, n.y);
          }
        }
      }
      this.overlayCtx.restore();

      // 4. 2.5D Sculpted Biome & World Landmarks (Depth-Sorted with Synchronized NW->SE Cast Shadows)
      const drawDirectionalShadow = (
        sx: number,
        sy: number,
        rx: number,
        ry: number,
        alpha = 0.26,
        rot = 0.12
      ) => {
        this.overlayCtx.save();
        this.overlayCtx.fillStyle = `rgba(18, 24, 22, ${alpha})`;
        this.overlayCtx.beginPath();
        this.overlayCtx.ellipse(Math.round(sx), Math.round(sy), rx, ry, rot, 0, Math.PI * 2);
        this.overlayCtx.fill();
        this.overlayCtx.restore();
      };

      const drawLandmarkTerrace = (sx: number, sy: number, rx: number, ry: number) => {
        this.overlayCtx.save();
        // Directional SE cast shadow
        this.overlayCtx.fillStyle = 'rgba(16, 20, 22, 0.36)';
        this.overlayCtx.beginPath();
        this.overlayCtx.ellipse(Math.round(sx + 4), Math.round(sy + 1.5), rx + 2, ry + 0.8, 0.12, 0, Math.PI * 2);
        this.overlayCtx.fill();
        // Warm 2.5D stone/earth terrace plinth
        const grad = this.overlayCtx.createLinearGradient(sx - rx, sy - ry, sx + rx, sy + ry);
        grad.addColorStop(0, 'rgba(224, 210, 178, 0.56)');
        grad.addColorStop(1, 'rgba(110, 96, 74, 0.62)');
        this.overlayCtx.fillStyle = grad;
        this.overlayCtx.beginPath();
        this.overlayCtx.ellipse(Math.round(sx), Math.round(sy), rx, ry, 0, 0, Math.PI * 2);
        this.overlayCtx.fill();
        this.overlayCtx.restore();
      };

      for (const prop of props) {
        if (prop.kind === 'windmill') {
          const spr = this.atlas.windmillBase;
          const dw = spr.width * 2;
          const dh = spr.height * 2;
          drawLandmarkTerrace(prop.x, prop.y + dh * 0.21, Math.round(dw * 0.46), 4.8);
          this.overlayCtx.drawImage(spr, Math.round(prop.x - dw * 0.5), Math.round(prop.y - dh * 0.72), dw, dh);
          this.animatedWindmills.push({
            x: Math.round(prop.x),
            y: Math.round(prop.y - dh * 0.39),
            phase: (prop.x * 0.05 + prop.y * 0.03) % (Math.PI * 2),
          });
          continue;
        }

        if (prop.kind === 'village') {
          const spr = this.atlas.village;
          const dw = spr.width * 2;
          const dh = spr.height * 2;
          drawLandmarkTerrace(prop.x, prop.y + dh * 0.23, Math.round(dw * 0.50), 5.2);
          this.overlayCtx.drawImage(spr, Math.round(prop.x - dw * 0.5), Math.round(prop.y - dh * 0.68), dw, dh);
          this.animatedVillages.push({
            x: prop.x,
            y: prop.y,
            phase: (prop.x * 0.09 + prop.y * 0.07) % (Math.PI * 2),
          });
          continue;
        }

        const vIdx = Math.abs(prop.variant) % 3;
        let sprite: HTMLCanvasElement;
        let scale: number;
        let anchorY = 0.72;

        if (prop.kind === 'mountain') {
          // Keep consistent NW-to-SE sunlight on all mountain variants (never mirror light direction)
          sprite = this.atlas.mountainVariants[vIdx];
          scale = vIdx === 0 ? 1.98 : vIdx === 1 ? 1.9 : 1.86;
          anchorY = 0.70;
        } else if (prop.kind === 'wheat') {
          sprite = this.atlas.wheatVariants[vIdx];
          scale = 2.02;
          anchorY = 0.54;
        } else if (prop.kind === 'pine') {
          sprite = vIdx === 0 ? this.atlas.pineCluster : this.atlas.pine;
          scale = vIdx === 0 ? 1.65 : 1.74;
          anchorY = 0.76;
        } else if (prop.kind === 'cypress') {
          sprite = this.atlas.cypress;
          scale = 1.76;
          anchorY = 0.76;
        } else if (prop.kind === 'palm') {
          sprite = this.atlas.palm;
          scale = 1.86;
          anchorY = 0.76;
        } else if (prop.kind === 'ruin') {
          sprite = this.atlas.ruin;
          scale = 1.95;
          anchorY = 0.70;
        } else if (prop.kind === 'oasis') {
          sprite = this.atlas.oasis;
          scale = 2.0;
          anchorY = 0.56;
        } else {
          sprite = this.atlas.oak;
          scale = 1.70;
          anchorY = 0.75;
        }

        const dw = Math.round(sprite.width * scale);
        const dh = Math.round(sprite.height * scale);
        const drawX = Math.round(prop.x - dw * 0.5);
        const drawY = Math.round(prop.y - dh * anchorY);

        if (prop.kind === 'mountain') {
          drawDirectionalShadow(
            prop.x + 6,
            drawY + dh - 4,
            Math.round(dw * 0.44),
            Math.max(5.5, Math.round(dh * 0.18)),
            0.28,
            0.14
          );
        } else if (prop.kind === 'ruin') {
          drawLandmarkTerrace(prop.x, drawY + dh - 3, Math.round(dw * 0.44), 4.6);
        } else if (prop.kind === 'wheat') {
          drawDirectionalShadow(
            prop.x + 2.5,
            drawY + dh - 5,
            Math.round(dw * 0.40),
            Math.max(4, Math.round(dh * 0.20)),
            0.14,
            0.06
          );
        } else if (prop.kind !== 'oasis') {
          // 2.5D tree SE cast shadow grounding foliage on the sunlit Voronoi hills
          drawDirectionalShadow(
            prop.x + 3.5,
            drawY + dh - 2.5,
            Math.round(dw * 0.36),
            Math.max(3.0, Math.round(dh * 0.13)),
            0.24,
            0.14
          );
        }

        this.overlayCtx.drawImage(sprite, drawX, drawY, dw, dh);
      }

      // Compass rose & nautical chart grid are drawn in viewport space inside render() so they align flush on any screen ratio
    }

    // Preset-specific ocean & terrain warmth tuning
    const isMiddleEast = preset === 'middle_east';
    const isArchipelago = preset === 'archipelago';
    const isStrait = preset === 'strait';

    if (this.dirtyTerritoryMask.length < territories.length) {
      this.dirtyTerritoryMask = new Uint8Array(territories.length);
    }
    const dirtyMask = this.dirtyTerritoryMask;
    if (!isNewMap) {
      dirtyMask.fill(0);
      let anyDirty = false;
      for (let i = 0; i < territories.length; i++) {
        const t = territories[i];
        const nextDisplayedOwner = getDisplayedOwner(t.id);
        if (this.cachedOwners[i] !== nextDisplayedOwner) {
          anyDirty = true;
          dirtyMask[t.id] = 1;
          for (let j = 0; j < t.neighbors.length; j++) {
            dirtyMask[t.neighbors[j]] = 1;
          }
        }
      }
      for (let i = 0; i < territories.length; i++) {
        this.cachedOwners[i] = getDisplayedOwner(territories[i].id);
      }
      if (!anyDirty) {
        sim.mapDirty = false;
        return;
      }
    }

    let minGx = cols;
    let minGy = rows;
    let maxGx = -1;
    let maxGy = -1;

    for (let gy = 0; gy < rows; gy++) {
      for (let gx = 0; gx < cols; gx++) {
        const idx = gy * cols + gx;
        const cellId = cells[idx];

        // Ocean pixels never change mid-match; on capture re-tints also skip unaffected provinces
        if (!isNewMap && (cellId === -1 || dirtyMask[cellId] === 0)) continue;
        if (!isNewMap) {
          if (gx < minGx) minGx = gx;
          if (gx > maxGx) maxGx = gx;
          if (gy < minGy) minGy = gy;
          if (gy > maxGy) maxGy = gy;
        }

        const elev = elevation[idx];
        const dither = BAYER_2X2[gy & 1][gx & 1];

        let r = 10;
        let g = 26;
        let b = 48;
        let a = 255;

        if (cellId === -1) {
          // Check if directly south of a landmass to cast a crisp 2.5D island drop shadow into the water
          const land1North = gy > 0 && cells[idx - cols] >= 0;
          const land2North = gy > 1 && cells[idx - cols * 2] >= 0;
          const land3North = gy > 2 && cells[idx - cols * 3] >= 0;

          // Smooth outer-edge fade so bathymetry dithers invisibly into the full-viewport ocean on every aspect ratio
          const edgeRatio = Math.min(
            1,
            gx / 22,
            (cols - 1 - gx) / 22,
            gy / 14,
            (rows - 1 - gy) / 14
          );
          const smoothEdge = edgeRatio * edgeRatio * (3 - 2 * edgeRatio);
          const effectiveElev = elev * smoothEdge;

          // Sunlit 16-bit Mediterranean turquoise-cerulean ocean with ordered Bayer dithering
          const val = effectiveElev + dither * 5;
          if (val > 113) {
            // Crisp foaming sea-spray ring hugging golden beaches
            r = isArchipelago ? 196 : isMiddleEast ? 194 : 188;
            g = isArchipelago ? 238 : isMiddleEast ? 234 : 234;
            b = isArchipelago ? 244 : isMiddleEast ? 238 : 242;
          } else if (val > 95) {
            // Luminous turquoise coastal shallows
            r = isArchipelago ? 84 : isMiddleEast ? 88 : isStrait ? 78 : 86;
            g = isArchipelago ? 188 : isMiddleEast ? 182 : isStrait ? 168 : 180;
            b = isArchipelago ? 208 : isMiddleEast ? 200 : isStrait ? 194 : 204;
          } else if (val > 72) {
            // Bright marine azure shelf
            r = isArchipelago ? 54 : isStrait ? 50 : 56;
            g = isArchipelago ? 142 : isStrait ? 124 : 134;
            b = isArchipelago ? 180 : isStrait ? 164 : 176;
          } else if (val > 46) {
            // Sunlit deep cerulean mid-sea
            r = 40;
            g = isArchipelago ? 106 : 98;
            b = isArchipelago ? 152 : 144;
          } else {
            // Transparent deep cerulean — blends seamlessly into sunlit full-viewport ocean
            a = 0;
          }

          // Subtle coastal water depth shadow beneath southern shorelines
          if (a > 0) {
            if (land1North) {
              r = Math.round(r * 0.68);
              g = Math.round(g * 0.74);
              b = Math.round(b * 0.80);
            } else if (land2North) {
              r = Math.round(r * 0.82);
              g = Math.round(g * 0.86);
              b = Math.round(b * 0.90);
            } else if (land3North && (dither & 1) === 0) {
              r = Math.round(r * 0.92);
              g = Math.round(g * 0.94);
              b = Math.round(b * 0.96);
            }
          }

          if (
            effectiveElev < 90 &&
            effectiveElev > 20 &&
            ((gx * 73 + gy * 131 + map.seed) & 511) === 7
          ) {
            this.oceanSparkles.push({
              x: gx * step,
              y: gy * step,
              phase: ((gx + gy) * 0.45) % (Math.PI * 2),
            });
          }
        } else {
          const terr = territories[cellId];
          const owner = getDisplayedOwner(cellId);
          const fColor = owner === -1 ? NEUTRAL_LAND_RGB : FACTION_COLOR_RGB[owner];

          let [br, bg, bb] = computeBiomePoliticalBase(terr.biome, owner, preset);

          const right = gx + 1 < cols ? cells[idx + 1] : -1;
          const down = gy + 1 < rows ? cells[idx + cols] : -1;
          const left = gx > 0 ? cells[idx - 1] : -1;
          const up = gy > 0 ? cells[idx - cols] : -1;

          const isCoast = right === -1 || down === -1 || left === -1 || up === -1;
          const isSouthCliffBase = down === -1;
          const isSouthCliffUpper = !isSouthCliffBase && gy + 2 < rows && cells[idx + cols * 2] === -1;
          const isBeach =
            !isCoast &&
            !isSouthCliffUpper &&
            ((gx + 2 < cols && cells[idx + 2] === -1) ||
              (gx > 1 && cells[idx - 2] === -1) ||
              (gy + 2 < rows && cells[idx + cols * 2] === -1) ||
              (gy > 1 && cells[idx - cols * 2] === -1));

          // Classify frontier distance (1..3) and wide biome transition (1..4) without harsh cutouts
          let diffOwnerDist = 0;
          let otherOwnerSample = owner;
          let sameOwnerNeighborCell = -1;
          let sameOwnerNeighborDist = 0;

          const inspectNeighbor = (nCell: number, distStep: 1 | 2 | 3 | 4) => {
            if (nCell < 0 || nCell === cellId) return;
            const nOwner = getDisplayedOwner(nCell);
            if (nOwner !== owner) {
              if (distStep <= 3) {
                if (diffOwnerDist === 0 || distStep < diffOwnerDist) {
                  diffOwnerDist = distStep as 1 | 2 | 3;
                  otherOwnerSample = nOwner;
                } else if (distStep === diffOwnerDist && owner >= 0 && nOwner >= 0) {
                  otherOwnerSample = nOwner;
                }
              }
            } else if (sameOwnerNeighborCell === -1) {
              sameOwnerNeighborCell = nCell;
              sameOwnerNeighborDist = distStep;
            }
          };

          // 1-step cardinal neighbors
          inspectNeighbor(right, 1);
          inspectNeighbor(down, 1);
          inspectNeighbor(left, 1);
          inspectNeighbor(up, 1);

          // 2-step cardinal neighbors
          if (gx + 2 < cols) inspectNeighbor(cells[idx + 2], 2);
          if (gx > 1) inspectNeighbor(cells[idx - 2], 2);
          if (gy + 2 < rows) inspectNeighbor(cells[idx + cols * 2], 2);
          if (gy > 1) inspectNeighbor(cells[idx - cols * 2], 2);

          // 3-step & 4-step wide watercolor biome blending + outer faction fade
          if (gx + 3 < cols) inspectNeighbor(cells[idx + 3], 3);
          if (gx > 2) inspectNeighbor(cells[idx - 3], 3);
          if (gy + 3 < rows) inspectNeighbor(cells[idx + cols * 3], 3);
          if (gy > 2) inspectNeighbor(cells[idx - cols * 3], 3);
          if (sameOwnerNeighborCell === -1) {
            if (gx + 4 < cols) inspectNeighbor(cells[idx + 4], 4);
            if (gx > 3) inspectNeighbor(cells[idx - 4], 4);
            if (gy + 4 < rows) inspectNeighbor(cells[idx + cols * 4], 4);
            if (gy > 3) inspectNeighbor(cells[idx - cols * 4], 4);
          }

          // Wide organic 4-step Bayer-feathered biome blend across shared-owner / neutral provinces
          if (sameOwnerNeighborCell >= 0) {
            const nTerr = territories[sameOwnerNeighborCell];
            if (nTerr && nTerr.biome !== terr.biome) {
              const [nr, ng, nb] = computeBiomePoliticalBase(nTerr.biome, owner, preset);
              const feather =
                sameOwnerNeighborDist === 1
                  ? dither >= 2
                    ? 0.44
                    : 0.36
                  : sameOwnerNeighborDist === 2
                    ? dither >= 2
                      ? 0.28
                      : 0.20
                    : sameOwnerNeighborDist === 3
                      ? dither >= 2
                        ? 0.16
                        : 0.10
                      : dither >= 2
                        ? 0.08
                        : 0.03;
              br = Math.round(br * (1 - feather) + nr * feather);
              bg = Math.round(bg * (1 - feather) + ng * feather);
              bb = Math.round(bb * (1 - feather) + nb * feather);
            }
          }

          // Also gently feather natural ground across owned<->neutral edges so the island feels unified
          if (diffOwnerDist >= 1 && diffOwnerDist <= 2 && (owner === -1 || otherOwnerSample === -1)) {
            const adjCell =
              right >= 0 && right !== cellId
                ? right
                : down >= 0 && down !== cellId
                  ? down
                  : left >= 0 && left !== cellId
                    ? left
                    : up >= 0 && up !== cellId
                      ? up
                      : -1;
            if (adjCell >= 0) {
              const adjTerr = territories[adjCell];
              if (adjTerr && adjTerr.biome !== terr.biome) {
                const [nr, ng, nb] = computeBiomePoliticalBase(adjTerr.biome, owner, preset);
                const w = diffOwnerDist === 1 ? 0.24 : 0.10;
                br = Math.round(br * (1 - w) + nr * w);
                bg = Math.round(bg * (1 - w) + ng * w);
                bb = Math.round(bb * (1 - w) + nb * w);
              }
            }
          }

          const isInternalSeam =
            diffOwnerDist === 0 &&
            ((right >= 0 && right !== cellId) || (down >= 0 && down !== cellId));

          const riverVal = riverMask[idx];
          const isRiverBank =
            riverVal === 0 &&
            ((gx + 1 < cols && riverMask[idx + 1] > 0) ||
              (gx > 0 && riverMask[idx - 1] > 0) ||
              (gy + 1 < rows && riverMask[idx + cols] > 0) ||
              (gy > 0 && riverMask[idx - cols] > 0));

          if (isSouthCliffBase) {
            // Warm sunlit sandstone coastal embankment
            const strata = (gx & 2) === 0 ? 0.94 : 1.04;
            r = Math.round((isMiddleEast ? 168 : 152) * strata);
            g = Math.round((isMiddleEast ? 142 : 132) * strata);
            b = Math.round((isMiddleEast ? 102 : 96) * strata);
          } else if (isSouthCliffUpper) {
            // Sunlit golden beach lip above southern edge
            r = isMiddleEast ? 232 : 224;
            g = isMiddleEast ? 212 : 206;
            b = isMiddleEast ? 162 : 158;
          } else if (riverVal > 0) {
            // Bright sky-blue procedural pixel river channel
            const isCenter = riverVal >= 2 || ((gx + gy) & 1) === 0;
            if (isCenter) {
              r = 104;
              g = 204;
              b = 242;
            } else {
              r = 56;
              g = 156;
              b = 204;
            }
          } else if (isCoast) {
            // Luminous warm golden-cream sandy shoreline
            r = isMiddleEast ? 240 : 234;
            g = isMiddleEast ? 222 : 218;
            b = isMiddleEast ? 172 : 172;
          } else {
            // NW Directional Sun Hillshade + Ordered Bayer Elevation Contouring
            const eRight = gx + 1 < cols ? elevation[idx + 1] : elev;
            const eLeft = gx > 0 ? elevation[idx - 1] : elev;
            const eDown = gy + 1 < rows ? elevation[idx + cols] : elev;
            const eUp = gy > 0 ? elevation[idx - cols] : elev;
            const slope = (eLeft - eRight) * 0.48 + (eUp - eDown) * 0.52;
            const hillShade = Math.max(-0.15, Math.min(0.18, slope * 0.013));

            const eNorm = (elev - 128) / 127 + (dither - 1.5) * 0.065;
            const band = (eNorm > 0.58 ? 1.13 : eNorm > 0.3 ? 1.0 : 0.9) + hillShade;

            // Smooth painted terrain mottling & gentle biome micro-texture (zero harsh salt-and-pepper noise)
            const mottle =
              Math.sin(gx * 0.14 + gy * 0.09) * Math.cos(gx * 0.07 - gy * 0.12) * 6.5;
            const hash = (gx * 41 + gy * 29) ^ (gx * 7);
            let speck = mottle + ((hash & 31) === 0 ? 5 : (hash & 63) === 19 ? -4 : 0);
            if (terr.biome === 'fertile' && ((gx + gy) & 3) === 0) {
              speck += 4; // Subtle sunlit agricultural warmth
            } else if (terr.biome === 'forest' && (hash & 15) === 3) {
              speck -= 7; // Soft woodland canopy shadow
            } else if (terr.biome === 'mountain' && eNorm > 0.62) {
              speck += 10; // Sunlit limestone highland ridge
            }

            if (isBeach) {
              // Subtle coastal faction trim along owned shorelines
              const coastTint = owner === -1 ? 0 : 0.18;
              r = Math.min(255, (br * 0.58 + 94) * (1 - coastTint) + fColor[0] * coastTint);
              g = Math.min(255, (bg * 0.58 + 84) * (1 - coastTint) + fColor[1] * coastTint);
              b = Math.min(255, (bb * 0.58 + 56) * (1 - coastTint) + fColor[2] * coastTint);
            } else if (isRiverBank) {
              // Lush fertile green-tinted riverbank accent
              r = Math.min(255, Math.max(0, br * 0.84 + 10));
              g = Math.min(255, Math.max(0, bg * 0.88 + 22));
              b = Math.min(255, Math.max(0, bb * 0.84 + 12));
            } else {
              r = Math.min(255, Math.max(0, br * band + speck));
              g = Math.min(255, Math.max(0, bg * band + speck));
              b = Math.min(255, Math.max(0, bb * band + speck * 0.7));
            }

            // Apply seamless painterly border blending (no harsh black outlines!)
            let relation: FrontierRelation = 'none';
            let borderDist: 1 | 2 | 3 = 1;
            if (diffOwnerDist > 0) {
              borderDist = diffOwnerDist as 1 | 2 | 3;
              if (owner === -1) {
                relation = 'neutral_to_owned';
              } else if (otherOwnerSample === -1) {
                relation = 'owned_to_neutral';
              } else {
                relation = 'rival';
              }
            } else if (isInternalSeam) {
              relation = 'internal';
              borderDist = 1;
            }

            if (relation !== 'none') {
              const [fr, fg, fb] = resolveSeamlessBorderColor(
                [r, g, b],
                owner,
                relation,
                borderDist,
                dither,
                (gx + gy) % 7,
                otherOwnerSample
              );
              r = fr;
              g = fg;
              b = fb;
            }
          }
        }

        const startX = gx * step;
        const startY = gy * step;
        for (let dy = 0; dy < step && startY + dy < height; dy++) {
          let rowOffset = ((startY + dy) * width + startX) * 4;
          for (let dx = 0; dx < step && startX + dx < width; dx++) {
            data[rowOffset] = r;
            data[rowOffset + 1] = g;
            data[rowOffset + 2] = b;
            data[rowOffset + 3] = a;
            rowOffset += 4;
          }
        }
      }
    }

    if (isNewMap) {
      this.bgCtx.putImageData(this.bgImageData, 0, 0);
      this.bgCtx.imageSmoothingEnabled = false;
      this.bgCtx.drawImage(this.overlayCanvas, 0, 0);
    } else if (maxGx >= minGx && maxGy >= minGy) {
      const dirtyX = minGx * step;
      const dirtyY = minGy * step;
      const dirtyW = Math.min(width - dirtyX, (maxGx - minGx + 1) * step);
      const dirtyH = Math.min(height - dirtyY, (maxGy - minGy + 1) * step);
      this.bgCtx.putImageData(this.bgImageData, 0, 0, dirtyX, dirtyY, dirtyW, dirtyH);
      this.bgCtx.imageSmoothingEnabled = false;
      this.bgCtx.drawImage(
        this.overlayCanvas,
        dirtyX,
        dirtyY,
        dirtyW,
        dirtyH,
        dirtyX,
        dirtyY,
        dirtyW,
        dirtyH
      );
    }

    sim.mapDirty = false;
  }

  /** Full-viewport antique Persian nautical chart grid & rhumb lines drawn seamlessly under the island */
  private drawViewportSeaChart(ctx: CanvasRenderingContext2D, w: number, h: number) {
    ctx.save();
    ctx.fillStyle = 'rgba(214, 185, 130, 0.065)';

    const spacing = 120;
    for (let x = spacing; x < w - 14; x += spacing) {
      for (let y = 14; y < h - 14; y += 6) {
        ctx.fillRect(x, y, 1, 2);
      }
    }
    for (let y = spacing; y < h - 14; y += spacing) {
      for (let x = 14; x < w - 14; x += 6) {
        ctx.fillRect(x, y, 2, 1);
      }
    }

    // Radiating rhumb lines from the bottom-right compass anchor across open sea
    const cx = w - 54;
    const cy = h - 54;
    const angles = [Math.PI, Math.PI * 1.16, Math.PI * 1.25, Math.PI * 1.34, Math.PI * 1.5];
    ctx.fillStyle = 'rgba(214, 185, 130, 0.08)';
    const maxDist = Math.hypot(w, h);
    for (const ang of angles) {
      const dx = Math.cos(ang);
      const dy = Math.sin(ang);
      for (let dist = 38; dist < maxDist; dist += 6) {
        const px = Math.round(cx + dx * dist);
        const py = Math.round(cy + dy * dist);
        if (px < 12 || py < 12 || px >= w - 12 || py >= h - 12) break;
        ctx.fillRect(px, py, 2, 1);
      }
    }
    ctx.restore();
  }

  /** Dappled shallow turquoise coral shoals in coastal lagoons */
  private drawCoralReef(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    scale: number,
    preset: GameSimulation['preset']
  ) {
    ctx.save();
    const r = Math.round(14 * scale);
    ctx.fillStyle =
      preset === 'archipelago'
        ? 'rgba(56, 206, 212, 0.24)'
        : preset === 'middle_east'
          ? 'rgba(72, 198, 204, 0.2)'
          : 'rgba(62, 178, 198, 0.17)';
    ctx.fillRect(cx - r, cy - Math.round(r * 0.45), r * 2, Math.round(r * 0.9));
    ctx.fillRect(cx - Math.round(r * 0.65), cy - Math.round(r * 0.7), Math.round(r * 1.3), Math.round(r * 1.4));

    ctx.fillStyle = 'rgba(130, 234, 238, 0.3)';
    ctx.fillRect(cx - Math.round(r * 0.45), cy - 3, Math.round(r * 0.9), 4);
    ctx.fillRect(cx + 2, cy - 6, 4, 3);
    ctx.fillRect(cx - 7, cy + 2, 5, 3);
    ctx.restore();
  }

  private drawPixelRoad(
    ctx: CanvasRenderingContext2D,
    map: GameSimulation['map'],
    x0: number,
    y0: number,
    cx: number,
    cy: number,
    x1: number,
    y1: number
  ) {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(26, Math.min(72, Math.round(dist / 2.6)));
    const { step, cols, rows, riverMask } = map;

    // Pass 1: Soft continuous packed-earth verge along the trade route
    ctx.fillStyle = 'rgba(84, 66, 40, 0.34)';
    for (let i = 4; i < steps - 3; i++) {
      const t = i / steps;
      const mt = 1 - t;
      const fx = mt * mt * x0 + 2 * mt * t * cx + t * t * x1;
      const fy = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
      const px = Math.round(fx / 2) * 2;
      const py = Math.round(fy / 2) * 2;
      ctx.fillRect(px - 2, py - 2, 5, 5);
    }

    // Pass 2: Warm sunlit sandstone/dirt trail + miniature stone river bridges
    for (let i = 4; i < steps - 3; i++) {
      const t = i / steps;
      const mt = 1 - t;
      const fx = mt * mt * x0 + 2 * mt * t * cx + t * t * x1;
      const fy = mt * mt * y0 + 2 * mt * t * cy + t * t * y1;
      const px = Math.round(fx / 2) * 2;
      const py = Math.round(fy / 2) * 2;

      const gx = Math.floor(px / step);
      const gy = Math.floor(py / step);
      const overRiver =
        gx >= 0 && gy >= 0 && gx < cols && gy < rows && riverMask[gy * cols + gx] > 0;

      if (overRiver) {
        ctx.fillStyle = '#241a10';
        ctx.fillRect(px - 4, py - 4, 9, 9);
        ctx.fillStyle = '#dfd4be';
        ctx.fillRect(px - 3, py - 3, 7, 7);
        ctx.fillStyle = '#a89a82';
        ctx.fillRect(px - 2, py - 1, 5, 3);
      } else {
        ctx.fillStyle = i % 3 === 0 ? 'rgba(232, 218, 184, 0.86)' : 'rgba(212, 194, 154, 0.80)';
        ctx.fillRect(px - 1, py - 1, 3, 3);
      }
    }
  }

  private drawPixelBridge(
    ctx: CanvasRenderingContext2D,
    x0: number,
    y0: number,
    cx: number,
    cy: number,
    x1: number,
    y1: number
  ) {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const steps = Math.max(14, Math.min(44, Math.round(dist / 7)));
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;

    // Pass 1: Soft dark shadow cast onto the ocean directly underneath the bridge + support pilings
    for (let i = 2; i < steps - 1; i++) {
      const t = i / steps;
      const mt = 1 - t;
      const px = Math.round(mt * mt * x0 + 2 * mt * t * cx + t * t * x1);
      const py = Math.round(mt * mt * y0 + 2 * mt * t * cy + t * t * y1);

      ctx.fillStyle = 'rgba(6, 12, 24, 0.48)';
      ctx.fillRect(px - 4, py + 3, 9, 5);

      // Timber water pilings every 4 steps with tiny white water splash collar
      if (i % 4 === 0) {
        ctx.fillStyle = '#3b2412';
        ctx.fillRect(px - 2, py + 3, 4, 6);
        ctx.fillStyle = 'rgba(186, 230, 253, 0.55)';
        ctx.fillRect(px - 3, py + 8, 6, 2);
      }
    }

    // Pass 2: Timber planks & gilded side railings
    for (let i = 2; i < steps - 1; i++) {
      const t = i / steps;
      const mt = 1 - t;
      const px = Math.round(mt * mt * x0 + 2 * mt * t * cx + t * t * x1);
      const py = Math.round(mt * mt * y0 + 2 * mt * t * cy + t * t * y1);

      ctx.fillStyle = '#090e18';
      ctx.fillRect(px - 4, py - 4, 8, 8);
      ctx.fillStyle = i % 2 === 0 ? '#a86919' : '#854d0e';
      ctx.fillRect(px - 3, py - 3, 6, 6);
      ctx.fillStyle = '#e2c27f';
      ctx.fillRect(Math.round(px + nx * 3) - 1, Math.round(py + ny * 3) - 1, 2, 2);
      ctx.fillRect(Math.round(px - nx * 3) - 1, Math.round(py - ny * 3) - 1, 2, 2);
    }
  }

  /** Gleaming Golden 8-Point Nautical Compass Rose matching reference artwork */
  private drawPixelCompass(ctx: CanvasRenderingContext2D, cx: number, cy: number) {
    ctx.save();
    // Soft nautical shadow disc
    ctx.fillStyle = 'rgba(10, 26, 48, 0.34)';
    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fill();

    // Outer gilded brass circle
    ctx.strokeStyle = 'rgba(240, 198, 108, 0.78)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, 17, 0, Math.PI * 2);
    ctx.stroke();

    // Diagonal minor star points
    ctx.fillStyle = '#c9933b';
    for (let i = 0; i < 4; i++) {
      const ang = (Math.PI / 4) + i * (Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang - 0.25) * 6, cy + Math.sin(ang - 0.25) * 6);
      ctx.lineTo(cx + Math.cos(ang) * 18, cy + Math.sin(ang) * 18);
      ctx.lineTo(cx + Math.cos(ang + 0.25) * 6, cy + Math.sin(ang + 0.25) * 6);
      ctx.closePath();
      ctx.fill();
    }

    // Cardinal major golden star points with two-tone facets
    for (let i = 0; i < 4; i++) {
      const ang = -Math.PI / 2 + i * (Math.PI / 2);
      // Bright facet
      ctx.fillStyle = i === 0 ? '#fef08a' : '#f3c65f';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang - 0.32) * 7, cy + Math.sin(ang - 0.32) * 7);
      ctx.lineTo(cx + Math.cos(ang) * 26, cy + Math.sin(ang) * 26);
      ctx.closePath();
      ctx.fill();
      // Shaded facet
      ctx.fillStyle = '#9e6216';
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang + 0.32) * 7, cy + Math.sin(ang + 0.32) * 7);
      ctx.lineTo(cx + Math.cos(ang) * 26, cy + Math.sin(ang) * 26);
      ctx.closePath();
      ctx.fill();
    }

    // Center golden boss jewel
    ctx.fillStyle = '#291406';
    ctx.beginPath();
    ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
    ctx.fill();

    // Crisp cardinal letters (N/S/E/W)
    ctx.font = '800 9px "JetBrains Mono", sans-serif';
    ctx.fillStyle = '#fde68a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', cx, cy - 33);
    ctx.fillText('S', cx, cy + 33);
    ctx.fillText('E', cx + 33, cy);
    ctx.fillText('W', cx - 33, cy);
    ctx.restore();
  }

  public getCameraZoom(): number {
    return this.cameraZoom;
  }

  public setCameraZoom(
    zoom: number,
    anchorClientX?: number,
    anchorClientY?: number,
    canvas?: HTMLCanvasElement
  ): number {
    const nextZoom = Math.max(1, Math.min(3, zoom));
    if (nextZoom === 1) {
      this.cameraZoom = 1;
      this.cameraPanX = 0;
      this.cameraPanY = 0;
      return 1;
    }

    if (
      canvas &&
      anchorClientX !== undefined &&
      anchorClientY !== undefined &&
      this.viewport.width > 0
    ) {
      const rect = canvas.getBoundingClientRect();
      const localX = anchorClientX - rect.left;
      const localY = anchorClientY - rect.top;
      const worldX = (localX - this.viewport.offsetX) / this.viewport.scale;
      const worldY = (localY - this.viewport.offsetY) / this.viewport.scale;
      const nextScale =
        Math.min(this.viewport.width / WORLD_WIDTH, this.viewport.height / WORLD_HEIGHT) *
        nextZoom;
      const baseOffsetX = (this.viewport.width - WORLD_WIDTH * nextScale) * 0.5;
      const baseOffsetY = (this.viewport.height - WORLD_HEIGHT * nextScale) * 0.5;
      this.cameraPanX = localX - worldX * nextScale - baseOffsetX;
      this.cameraPanY = localY - worldY * nextScale - baseOffsetY;
    }

    this.cameraZoom = nextZoom;
    this.clampCameraPan();
    return this.cameraZoom;
  }

  public panCameraBy(dx: number, dy: number) {
    if (this.cameraZoom <= 1) return;
    this.cameraPanX += dx;
    this.cameraPanY += dy;
    this.clampCameraPan();
  }

  public resetCamera() {
    this.cameraZoom = 1;
    this.cameraPanX = 0;
    this.cameraPanY = 0;
  }

  private clampCameraPan() {
    const w = this.viewport.width;
    const h = this.viewport.height;
    if (w <= 0 || h <= 0) return;
    const baseScale = Math.min(w / WORLD_WIDTH, h / WORLD_HEIGHT);
    const zoomedW = WORLD_WIDTH * baseScale * this.cameraZoom;
    const zoomedH = WORLD_HEIGHT * baseScale * this.cameraZoom;
    const maxPanX = Math.max(0, (zoomedW - w) * 0.5 + 80);
    const maxPanY = Math.max(0, (zoomedH - h) * 0.5 + 80);
    this.cameraPanX = Math.max(-maxPanX, Math.min(maxPanX, this.cameraPanX));
    this.cameraPanY = Math.max(-maxPanY, Math.min(maxPanY, this.cameraPanY));
  }

  public updateViewportSize(
    canvas: HTMLCanvasElement,
    cssWidth: number,
    cssHeight: number
  ): ViewportTransform {
    const w = Math.max(1, cssWidth);
    const h = Math.max(1, cssHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, w < 960 ? 1.5 : 2);
    const targetW = Math.max(1, Math.round(w * dpr));
    const targetH = Math.max(1, Math.round(h * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    // Reserve graceful open-ocean headroom beneath floating winged top HUD on desktop
    const hudTopBias = w >= 768 && h >= 560 ? 22 : 8;
    const fitH = Math.max(200, h - hudTopBias * 1.4);
    const scale = Math.min(w / WORLD_WIDTH, fitH / WORLD_HEIGHT) * this.cameraZoom;
    const baseOffsetX = (w - WORLD_WIDTH * scale) * 0.5;
    const baseOffsetY = (h - WORLD_HEIGHT * scale) * 0.5 + (this.cameraZoom <= 1.05 ? hudTopBias : 0);

    this.viewport = {
      width: w,
      height: h,
      scale,
      offsetX: baseOffsetX + this.cameraPanX,
      offsetY: baseOffsetY + this.cameraPanY,
      dpr,
    };
    this.clampCameraPan();
    this.viewport.offsetX = baseOffsetX + this.cameraPanX;
    this.viewport.offsetY = baseOffsetY + this.cameraPanY;
    return this.viewport;
  }

  public syncViewportFromRect(canvas: HTMLCanvasElement): ViewportTransform {
    const rect = canvas.getBoundingClientRect();
    return this.updateViewportSize(canvas, rect.width, rect.height);
  }

  public screenToWorld(canvas: HTMLCanvasElement, clientX: number, clientY: number) {
    const rect = canvas.getBoundingClientRect();
    const { scale, offsetX, offsetY } = this.viewport;
    return {
      x: (clientX - rect.left - offsetX) / scale,
      y: (clientY - rect.top - offsetY) / scale,
    };
  }

  public render(
    canvas: HTMLCanvasElement,
    sim: GameSimulation,
    selectedId: number | null,
    hoveredId: number | null,
    timeSec: number,
    isTitleBackdrop = false,
    dragAim: DragAimState | null = null,
    sendRatio = 0.5,
    musicSync: MusicSyncState = NEUTRAL_MUSIC_SYNC
  ) {
    const visibleIds =
      !isTitleBackdrop && sim.mode === 'classic' ? computePlayerVision(sim) : null;
    let visKey = `${isTitleBackdrop ? 1 : 0}|${sim.mode}|`;
    if (visibleIds !== null) {
      for (let i = 0; i < sim.territories.length; i++) {
        visKey += visibleIds.has(sim.territories[i].id) ? '1' : '0';
      }
    }
    if (sim.mapDirty || this.cachedFogVisibilityKey !== visKey) {
      this.cachedFogVisibilityKey = visKey;
      this.rebuildTerrainBuffer(sim, visibleIds);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { width: viewW, height: viewH, scale, offsetX, offsetY, dpr } = this.viewport;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.imageSmoothingEnabled = false;

    // Blit cached full-viewport deep ocean + nautical chart grid + brass frame + compass rose (rebuilt only on resize)
    const backdropKey = `${Math.round(viewW)}x${Math.round(viewH)}:${isTitleBackdrop ? 1 : 0}`;
    if (this.cachedBackdropKey !== backdropKey) {
      this.cachedBackdropKey = backdropKey;
      const bw = Math.max(1, Math.round(viewW));
      const bh = Math.max(1, Math.round(viewH));
      this.viewportBackdropCanvas.width = bw;
      this.viewportBackdropCanvas.height = bh;
      const bctx = this.viewportBackdropCtx;
      bctx.imageSmoothingEnabled = false;

      // Sunlit Mediterranean Cerulean Ocean backdrop matching reference artwork
      bctx.fillStyle = '#1d5280';
      bctx.fillRect(0, 0, bw, bh);
      // Warm sunlit central sea basin + richer cobalt horizon vignette
      const oceanGlow = bctx.createRadialGradient(
        bw * 0.48,
        bh * 0.46,
        Math.min(bw, bh) * 0.08,
        bw * 0.5,
        bh * 0.5,
        Math.max(bw, bh) * 0.72
      );
      oceanGlow.addColorStop(0, 'rgba(66, 152, 202, 0.52)');
      oceanGlow.addColorStop(0.55, 'rgba(38, 102, 154, 0.25)');
      oceanGlow.addColorStop(1, 'rgba(14, 42, 74, 0.48)');
      bctx.fillStyle = oceanGlow;
      bctx.fillRect(0, 0, bw, bh);

      // Gentle sunlit NW daylight sheen across the upper-left ocean horizon
      const nwSun = bctx.createLinearGradient(0, 0, bw * 0.75, bh * 0.75);
      nwSun.addColorStop(0, 'rgba(255, 245, 210, 0.09)');
      nwSun.addColorStop(0.45, 'rgba(255, 245, 210, 0.02)');
      nwSun.addColorStop(1, 'rgba(12, 34, 62, 0.16)');
      bctx.fillStyle = nwSun;
      bctx.fillRect(0, 0, bw, bh);

      this.drawViewportSeaChart(bctx, bw, bh);
      if (!isTitleBackdrop) {
        if (bw >= 720 && bh >= 320) {
          this.drawPixelCompass(bctx, bw - 56, bh - 54);
        }
      }
    }
    ctx.drawImage(this.viewportBackdropCanvas, 0, 0, viewW, viewH);

    let shakeX = 0;
    let shakeY = 0;
    if (sim.shakeTrauma > 0.01 && !isTitleBackdrop) {
      const mag = sim.shakeTrauma * sim.shakeTrauma * 7;
      shakeX = Math.round((Math.sin(timeSec * 67) * 0.7 + Math.cos(timeSec * 43) * 0.3) * mag);
      shakeY = Math.round((Math.cos(timeSec * 59) * 0.7 + Math.sin(timeSec * 51) * 0.3) * mag);
    }

    const titleFrameDesktop = isTitleBackdrop && viewW >= 1024;
    const titleScale = titleFrameDesktop ? 0.88 : 1;
    const titleCenterOffsetX = titleFrameDesktop
      ? Math.round((viewW - 412 - WORLD_WIDTH * scale * titleScale) * 0.5) - offsetX
      : 0;
    const titleCenterOffsetY = titleFrameDesktop
      ? Math.round((viewH - WORLD_HEIGHT * scale * titleScale) * 0.5) - offsetY
      : 0;

    ctx.translate(offsetX + shakeX + titleCenterOffsetX, offsetY + shakeY + titleCenterOffsetY);
    ctx.scale(scale * titleScale, scale * titleScale);
    ctx.imageSmoothingEnabled = false;

    // 1. Cached 16-bit Pixel Continent + 2.5D Cliffs + Rivers + Biome Landmarks + Sea Chart
    ctx.drawImage(this.bgCanvas, 0, 0);

    // 2. Animated Living Ocean (Wave Glints, Rolling Shoreline Surf, Ambient Boats & Sea Life) + River Shimmer
    this.drawLivingWorldDetails(ctx, sim, timeSec, musicSync);

    if (visibleIds !== null && visibleIds.size < sim.territories.length) {
      this.drawFogOfWarOverlay(ctx, sim, visibleIds);
    }

    // Determine active player origin (either currently dragging or selected)
    const activeOriginId = dragAim?.active ? dragAim.originId : selectedId;
    const activeOrigin = activeOriginId !== null ? sim.territories[activeOriginId] : null;
    const activeHoverId = dragAim?.active ? dragAim.hoverTargetId : hoveredId;

    // 3. Incoming Enemy Threat Sightlines toward Player Castles
    const threatenedPlayerIds = this.threatenedIds;
    threatenedPlayerIds.clear();
    if (!isTitleBackdrop) {
      this.drawIncomingThreats(ctx, sim, timeSec, threatenedPlayerIds);
    }

    // 3b. Active Player Auto-Supply Routes
    if (!isTitleBackdrop) {
      this.drawAutoSupplyRoutes(ctx, sim, timeSec);
    }

    // 4. Highlight Valid Border Attack / Reinforce / Naval Routes when a player castle is selected
    if (activeOrigin && activeOrigin.owner === 0 && !isTitleBackdrop) {
      this.drawSelectedRoutes(ctx, sim, activeOrigin, activeHoverId, timeSec);
    }

    // Precompute valid/naval target sets once per frame so future dispatch rules stay in sync
    this.validTargetIds.clear();
    this.navalTargetIds.clear();
    if (!isTitleBackdrop && activeOrigin && activeOrigin.owner === 0) {
      for (let i = 0; i < sim.territories.length; i++) {
        const target = sim.territories[i];
        const check = canDispatchTo(sim, activeOrigin.id, target.id);
        if (check.allowed) {
          this.validTargetIds.add(target.id);
          if (check.isNaval) {
            this.navalTargetIds.add(target.id);
          }
        }
      }
    }

    // 5. Pixel Hover Target Corner Brackets
    if (activeHoverId !== null && activeHoverId !== activeOriginId && !isTitleBackdrop) {
      const hov = sim.territories[activeHoverId];
      if (hov) {
        const isValidHover = this.validTargetIds.has(hov.id);
        const isNavalHover = this.navalTargetIds.has(hov.id);
        const col = isValidHover
          ? isNavalHover
            ? '#38bdf8'
            : hov.owner === 0
              ? '#4ade80'
              : '#fde047'
          : 'rgba(237, 231, 217, 0.6)';
        this.drawPixelBrackets(ctx, hov.x, hov.y - 4, 34, col);
      }
    }

    // 6. Render Pixel-Art Castles, Coastal Ports & Annex Buildings (cached top-to-bottom depth order)
    if (this.cachedTerritoriesRef !== sim.territories) {
      this.cachedTerritoriesRef = sim.territories;
      this.sortedTerritories = [...sim.territories].sort((a, b) => a.y - b.y);
    }
    for (const t of this.sortedTerritories) {
      const isValidTarget = this.validTargetIds.has(t.id);
      const isNavalTarget = isValidTarget && this.navalTargetIds.has(t.id);
      const isScouted = visibleIds === null || visibleIds.has(t.id);
      this.drawPixelCastle(
        ctx,
        sim,
        t,
        !isTitleBackdrop && activeOriginId === t.id,
        isValidTarget,
        isNavalTarget,
        !isTitleBackdrop && threatenedPlayerIds.has(t.id),
        isScouted,
        timeSec,
        isTitleBackdrop,
        musicSync
      );
    }

    // 6b. Render 6-frame gradual Death -> Fallen soldier bodies on border roads
    this.drawFallenSoldiers(ctx);

    // 7. Render Animated Marching Pixel-Art Soldier Squads & Naval Warships (sorted top-to-bottom)
    const troopCount = sim.troops.length;
    if (troopCount > 0) {
      this.sortedTroops.length = troopCount;
      for (let i = 0; i < troopCount; i++) {
        this.sortedTroops[i] = sim.troops[i];
      }
      if (troopCount > 1) {
        this.sortedTroops.sort((a, b) => a.y - b.y);
      }
      const blitzActive = sim.powers.blitzTimer > 0;
      for (let i = 0; i < troopCount; i++) {
        const tr = this.sortedTroops[i];
        if (
          visibleIds !== null &&
          tr.owner !== 0 &&
          !visibleIds.has(tr.fromId) &&
          !visibleIds.has(tr.toId)
        ) {
          continue;
        }
        if (tr.isNaval) {
          this.drawPixelWarship(ctx, tr, blitzActive && tr.owner === 0, musicSync);
        } else {
          this.drawPixelSoldierSquad(ctx, tr, blitzActive && tr.owner === 0, musicSync);
        }
      }
      this.sortedTroops.length = 0;
    }

    // 7b. Render Active Mid-Road Skirmishes (6-frame swordplay duels & clash plates)
    for (const sk of sim.skirmishes) {
      if (
        visibleIds !== null &&
        sk.sideA.owner !== 0 &&
        sk.sideB.owner !== 0 &&
        !visibleIds.has(sk.nodeA) &&
        !visibleIds.has(sk.nodeB)
      ) {
        continue;
      }
      this.drawRoadSkirmish(ctx, sk);
    }

    // 8. Live Drag-to-Attack Tapered Chevron Arrow & Target Outcome Ring
    if (dragAim?.active && !isTitleBackdrop) {
      this.drawDragAimLine(ctx, sim, dragAim, timeSec, sendRatio);
    }

    // 9. Zoom-Aware LOD Province Nameplates + Live Tactical Attack/Reinforce Preview Tooltip
    if (!isTitleBackdrop) {
      const hoverDispatch =
        activeOrigin && activeOrigin.owner === 0 && activeHoverId !== null && activeHoverId !== activeOrigin.id
          ? canDispatchTo(sim, activeOrigin.id, activeHoverId)
          : { allowed: false, isNaval: false };

      // At zoom >= 1.35x, reveal compact non-overlapping province tags across scouted territories
      if (this.cameraZoom >= 1.35) {
        for (const t of this.sortedTerritories) {
          const isScouted = visibleIds === null || visibleIds.has(t.id);
          if (!isScouted) continue;
          if (t.id === activeHoverId || t.id === activeOriginId) continue;
          // Suppress passive nameplate while floating combat/capture text occupies the space above this castle
          let hasNearbyText = false;
          for (let ti = 0; ti < this.texts.length; ti++) {
            const ft = this.texts[ti];
            if (
              ft.active &&
              Math.abs(ft.x - t.x) < 68 &&
              Math.abs(ft.y - (t.y - 36)) < 52
            ) {
              hasNearbyText = true;
              break;
            }
          }
          if (hasNearbyText) continue;
          this.drawCastleNameplate(ctx, t, true);
        }
      }

      if (activeOrigin && activeHoverId !== null && hoverDispatch.allowed) {
        this.drawTacticalPreview(ctx, sim, activeOrigin.id, activeHoverId, sendRatio);
      } else if (activeHoverId !== null) {
        const hov = sim.territories[activeHoverId];
        if (hov) this.drawCastleNameplate(ctx, hov);
      } else if (activeOrigin) {
        this.drawCastleNameplate(ctx, activeOrigin);
      }
    }

    // 10. Pixel Shockwave Rings, Directional Dispatch Plumes, Combat Particles & Floating Numbers
    this.drawPixelRings(ctx);
    this.drawParticles(ctx);

    // 11. High-Altitude Atmospheric Layer (Soaring Bird Flocks, Drifting Cloud Shadows & Subtle Sun Vignette)
    this.drawAtmosphericSky(ctx, timeSec);

    if (!isTitleBackdrop) {
      this.drawFloatingTexts(ctx);
    }

    ctx.restore();
  }

  /** Renders animated surf foam, river glints, spinning windmills, cozy village hearth lights, ambient dhows & sea life */
  private drawLivingWorldDetails(
    ctx: CanvasRenderingContext2D,
    sim: GameSimulation,
    timeSec: number,
    musicSync: MusicSyncState = NEUTRAL_MUSIC_SYNC
  ) {
    const { map } = sim;
    const glintBoost = musicSync.active ? musicSync.beatPulse * 0.14 + musicSync.energy * 0.1 : 0;

    // 2a. Open-ocean wave glints
    for (const sp of this.oceanSparkles) {
      const wave = Math.sin(timeSec * 2.3 + sp.phase);
      if (wave > 0.42 - glintBoost * 0.4) {
        ctx.fillStyle =
          glintBoost > 0.12 ? 'rgba(186, 238, 250, 0.56)' : 'rgba(148, 224, 240, 0.46)';
        ctx.fillRect(sp.x, sp.y, 6, 2);
        ctx.fillRect(sp.x + 2, sp.y - 2, 2, 2);
      }
    }

    // 2b. Rolling animated pixel shoreline surf foam lapping around every island & coast
    for (const s of map.coastSurf) {
      const cycle = Math.sin(timeSec * 2.1 + s.phase);
      if (cycle < -0.15) continue;
      const shift = Math.round((1 - cycle) * 2.5);
      const sx = Math.round(s.x + s.nx * shift);
      const sy = Math.round(s.y + s.ny * shift);
      ctx.fillStyle = cycle > 0.55 ? 'rgba(224, 247, 252, 0.62)' : 'rgba(154, 226, 238, 0.36)';
      if (Math.abs(s.nx) >= Math.abs(s.ny)) {
        ctx.fillRect(sx, sy - 2, 2, 5);
      } else {
        ctx.fillRect(sx - 2, sy, 5, 2);
      }
    }

    // 2c. Sparkling animated river currents
    for (const rs of map.riverSparkles) {
      const shimmer = Math.sin(timeSec * 4.2 + rs.phase);
      if (shimmer > 0.3) {
        ctx.fillStyle = shimmer > 0.72 ? 'rgba(224, 249, 255, 0.85)' : 'rgba(147, 226, 248, 0.55)';
        ctx.fillRect(rs.x, rs.y, 3, 2);
      }
    }

    // 2d. Ambient ocean merchant dhows & surfacing deep-sea creature ripples
    for (const feat of map.oceanFeatures) {
      if (feat.kind === 'ship_ambient') {
        const route = feat.route;
        let sx = feat.x;
        let sy = feat.y;
        let facingLeft = feat.dir < 0;

        if (route && route.length >= 2) {
          let totalLen = 0;
          for (let i = 0; i < route.length - 1; i++) {
            const a = route[i];
            const b = route[i + 1];
            totalLen += Math.hypot(b.x - a.x, b.y - a.y);
          }

          const speedPx = 20;
          const cycle = ((timeSec * speedPx) / Math.max(40, totalLen) + feat.phase / (Math.PI * 2)) % 2;
          const forward = cycle <= 1;
          const distTarget = (forward ? cycle : 2 - cycle) * totalLen;

          let acc = 0;
          for (let i = 0; i < route.length - 1; i++) {
            const a = route[i];
            const b = route[i + 1];
            const segLen = Math.hypot(b.x - a.x, b.y - a.y) || 1;
            if (acc + segLen >= distTarget || i === route.length - 2) {
              const localU = Math.max(0, Math.min(1, (distTarget - acc) / segLen));
              sx = Math.round(a.x + (b.x - a.x) * localU);
              sy = Math.round(a.y + (b.y - a.y) * localU + Math.sin(timeSec * 2.6 + feat.phase) * 1.2);
              const dirX = forward ? b.x - a.x : a.x - b.x;
              if (Math.abs(dirX) > 0.5) {
                facingLeft = dirX < 0;
              }
              break;
            }
            acc += segLen;
          }
        } else {
          const drift = Math.sin(timeSec * 0.24 + feat.phase) * 24;
          const bob = Math.round(Math.sin(timeSec * 2.6 + feat.phase) * 1.4);
          sx = Math.round(feat.x + drift * feat.dir);
          sy = Math.round(feat.y + bob);
          facingLeft = Math.cos(timeSec * 0.24 + feat.phase) * feat.dir < 0;
        }

        const spr = facingLeft ? this.atlas.merchantDhowLeft : this.atlas.merchantDhow;
        const dw = Math.round(spr.width * 1.65);
        const dh = Math.round(spr.height * 1.65);

        // 2.5D SE ocean shadow + trailing sea wake foam
        ctx.save();
        ctx.fillStyle = 'rgba(8, 18, 34, 0.34)';
        ctx.beginPath();
        ctx.ellipse(sx + 3, sy + 6, dw * 0.38, 3.2, 0.08, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        const wakeDir = facingLeft ? 1 : -1;
        ctx.fillStyle = 'rgba(186, 230, 253, 0.42)';
        ctx.fillRect(sx + wakeDir * 9, sy + 5, 6, 2);
        ctx.fillRect(sx + wakeDir * 14, sy + 7, 4, 1);

        ctx.drawImage(spr, sx - Math.round(dw * 0.5), sy - Math.round(dh * 0.58), dw, dh);
      } else if (feat.kind === 'sea_creature') {
        // Periodic deep-ocean whale breach / concentric ripple rings
        const period = (timeSec * 0.38 + feat.phase) % 4.5;
        if (period < 1.8) {
          const p = period / 1.8;
          const rad = Math.round(4 + p * 14);
          const colorIdx = Math.min(SEA_RIPPLE_COLORS.length - 1, Math.floor(p * SEA_RIPPLE_COLORS.length));
          ctx.strokeStyle = SEA_RIPPLE_COLORS[colorIdx];
          ctx.lineWidth = 1.5;
          ctx.strokeRect(feat.x - rad, feat.y - Math.round(rad * 0.55), rad * 2, Math.round(rad * 1.1));
          if (p > 0.15 && p < 0.7) {
            // Subtle pixel whale fluke silhouette rising & dipping
            const rise = Math.round(Math.sin(((p - 0.15) / 0.55) * Math.PI) * 5);
            ctx.fillStyle = '#1b3a5c';
            ctx.fillRect(feat.x - 5, feat.y - rise - 2, 4, 3);
            ctx.fillRect(feat.x + 1, feat.y - rise - 2, 4, 3);
            ctx.fillRect(feat.x - 2, feat.y - rise, 4, 3);
            ctx.fillStyle = 'rgba(186, 230, 253, 0.7)';
            ctx.fillRect(feat.x - 4, feat.y - rise - 3, 2, 1);
            ctx.fillRect(feat.x + 2, feat.y - rise - 3, 2, 1);
          }
        }
      }
    }

    // 2e. Spinning 2.5D Windmill Sails on Fertile Provinces
    for (const wm of this.animatedWindmills) {
      const frame = Math.floor(timeSec * 2.6 + wm.phase) % 2;
      const sail = frame === 0 ? this.atlas.windmillSailA : this.atlas.windmillSailB;
      const sw = sail.width * 2;
      const sh = sail.height * 2;
      ctx.drawImage(sail, Math.round(wm.x - sw * 0.5), Math.round(wm.y - sh * 0.5), sw, sh);
    }

    // 2f. Subtle Warm Hearth Window Twinkle aligned to 2.5D Staggered Village Cottages
    for (const vil of this.animatedVillages) {
      const glow = Math.sin(timeSec * 3.4 + vil.phase);
      if (glow > 0.25) {
        ctx.fillStyle = glow > 0.7 ? 'rgba(254, 240, 138, 0.70)' : 'rgba(251, 191, 36, 0.44)';
        ctx.fillRect(vil.x - 8, vil.y - 3, 2, 2);
        ctx.fillRect(vil.x + 6, vil.y - 7, 2, 2);
      }
    }
  }

  /** Renders crisp fluffy coastal pixel clouds, soaring tiny bird flocks, and warm daylight sheen */
  private drawAtmosphericSky(ctx: CanvasRenderingContext2D, timeSec: number) {
    ctx.save();

    // 1. Hand-Crafted 16-Bit Billowing Coastal Cumulus Cloud Sprites (organic multi-dome puffs)
    ctx.imageSmoothingEnabled = false;
    for (let i = 0; i < this.clouds.length; i++) {
      const cl = this.clouds[i];
      const sprite = i % 2 === 0 ? this.atlas.cloudWide : this.atlas.cloudPuff;
      const scale = i % 2 === 0 ? 2.5 : 2.35;
      const dw = Math.round(sprite.width * scale);
      const dh = Math.round(sprite.height * scale);
      const span = WORLD_WIDTH + dw * 2 + 120;
      const cx = Math.round(((cl.baseX + timeSec * cl.speed) % span) - dw - 40);
      // Drift peacefully near upper/lower coastal margins so castles stay unobstructed
      const bandY = i % 2 === 0 ? 74 + ((i * 38) % 80) : WORLD_HEIGHT - 86 - ((i * 34) % 72);
      const cy = Math.round(bandY + Math.sin(timeSec * 0.22 + cl.baseX * 0.01) * 7);

      // Soft diffuse cast cloud shadow on water/coastline below-right
      ctx.fillStyle = 'rgba(10, 32, 58, 0.14)';
      ctx.beginPath();
      ctx.ellipse(cx + 8, cy + dh * 0.62, dw * 0.42, dh * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.drawImage(sprite, Math.round(cx - dw * 0.5), Math.round(cy - dh * 0.5), dw, dh);
    }

    // 2. Soaring Pixel Bird Flocks with 2-Frame Flapping Wings & Faint Ground Shadows
    for (const fl of this.birdFlocks) {
      const fx = ((fl.baseX + timeSec * fl.vx) % (WORLD_WIDTH + 80) + (WORLD_WIDTH + 80)) % (WORLD_WIDTH + 80) - 40;
      const fy = ((fl.baseY + timeSec * fl.vy) % (WORLD_HEIGHT + 60) + (WORLD_HEIGHT + 60)) % (WORLD_HEIGHT + 60) - 30;
      const flap = Math.floor(timeSec * 6.5 + fl.phase) % 2 === 0;

      for (let b = 0; b < fl.count; b++) {
        const bx = Math.round(fx - b * (fl.vx >= 0 ? 8 : -8));
        const by = Math.round(fy + (b === 1 ? -5 : b === 2 ? 6 : 0));

        ctx.fillStyle = 'rgba(12, 28, 48, 0.18)';
        ctx.fillRect(bx + 6, by + 16, 4, 2);

        ctx.fillStyle = '#fffdf7';
        if (flap) {
          ctx.fillRect(bx - 2, by - 1, 2, 1);
          ctx.fillRect(bx, by, 2, 1);
          ctx.fillRect(bx + 2, by - 1, 2, 1);
        } else {
          ctx.fillRect(bx - 2, by + 1, 2, 1);
          ctx.fillRect(bx, by, 2, 1);
          ctx.fillRect(bx + 2, by + 1, 2, 1);
        }
      }
    }

    // 3. Subtle NW-to-SE Warm Daylight Sunlight Wash
    const sunGrad = ctx.createLinearGradient(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
    sunGrad.addColorStop(0, 'rgba(255, 244, 206, 0.06)');
    sunGrad.addColorStop(0.5, 'rgba(255, 244, 206, 0)');
    sunGrad.addColorStop(1, 'rgba(14, 34, 62, 0.055)');
    ctx.fillStyle = sunGrad;
    ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);

    ctx.restore();
  }

  private drawIncomingThreats(
    ctx: CanvasRenderingContext2D,
    sim: GameSimulation,
    timeSec: number,
    threatenedIds: Set<number>
  ) {
    for (const tr of sim.troops) {
      if (tr.owner === 0) continue;
      const target = sim.territories[tr.toId];
      if (!target || target.owner !== 0) continue;
      threatenedIds.add(target.id);

      // Subtle flashing red danger dots from enemy army to player's threatened castle
      const steps = 6;
      const phase = (timeSec * 3.5) % 1;
      for (let i = 0; i < steps; i++) {
        const u = (i + phase) / steps;
        const px = Math.round(tr.x + (target.x - tr.x) * u);
        const py = Math.round(tr.y + (target.y - tr.y) * u);
        ctx.fillStyle = 'rgba(248, 113, 113, 0.72)';
        ctx.fillRect(px - 1, py - 1, 3, 3);
      }
    }
  }

  private drawDirectionalChevron(
    ctx: CanvasRenderingContext2D,
    px: number,
    py: number,
    angle: number,
    size: number,
    color: string
  ) {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(angle);
    ctx.fillStyle = '#090e18';
    ctx.beginPath();
    ctx.moveTo(size + 1.5, 0);
    ctx.lineTo(-size * 0.7 - 1, -size * 0.85 - 1);
    ctx.lineTo(-size * 0.15 - 1, 0);
    ctx.lineTo(-size * 0.7 - 1, size * 0.85 + 1);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(size, 0);
    ctx.lineTo(-size * 0.65, -size * 0.72);
    ctx.lineTo(-size * 0.15, 0);
    ctx.lineTo(-size * 0.65, size * 0.72);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  private drawDragAimLine(
    ctx: CanvasRenderingContext2D,
    sim: GameSimulation,
    dragAim: DragAimState,
    timeSec: number,
    sendRatio = 0.5
  ) {
    const origin = sim.territories[dragAim.originId];
    if (!origin) return;

    const target =
      dragAim.hoverTargetId !== null ? sim.territories[dragAim.hoverTargetId] : null;
    const endX = target && dragAim.isValidTarget ? target.x : dragAim.currentX;
    const endY = target && dragAim.isValidTarget ? target.y : dragAim.currentY;

    const dx = endX - origin.x;
    const dy = endY - origin.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 14) return;

    let lineColor = dragAim.isValidTarget
      ? dragAim.isNavalTarget
        ? '#38bdf8'
        : dragAim.isFriendlyTarget
          ? '#4ade80'
          : '#fde047'
      : dragAim.hoverTargetId !== null && dragAim.hoverTargetId !== dragAim.originId
        ? '#f87171'
        : '#cbd5e1';

    // Color-code valid enemy target trajectory & landing ring by tactical prediction
    if (target && dragAim.isValidTarget && !dragAim.isFriendlyTarget) {
      const preview = previewAttackOutcome(sim, origin.id, target.id, sendRatio);
      if (preview && !preview.isUnknownTarget) {
        if (preview.willConquer) {
          lineColor = dragAim.isNavalTarget ? '#38bdf8' : '#fde047';
        } else if (preview.advantageRatio >= 0.65) {
          lineColor = '#fb923c';
        } else {
          lineColor = '#f87171';
        }
      }
    }

    const angle = Math.atan2(dy, dx);
    const steps = Math.max(5, Math.min(18, Math.floor(dist / 18)));
    const phase = (timeSec * 2.8) % 1;

    ctx.save();
    // Pulsing outcome prediction landing ring around hovered valid target castle
    if (target && dragAim.isValidTarget) {
      const pulse = Math.sin(timeSec * 6.5) * 2.5;
      const rx = Math.round(35 + pulse);
      const ry = Math.round(25 + pulse * 0.7);
      ctx.strokeStyle = '#090e18';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(target.x, target.y - 2, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = lineColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(target.x, target.y - 2, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Tapered animated directional chevron trail growing larger toward the target
    for (let i = 1; i < steps; i++) {
      const u = (i + phase * 0.75) / steps;
      if (u >= 0.94) continue;
      const px = Math.round(origin.x + dx * u);
      const py = Math.round(origin.y + dy * u);
      const size = 3.2 + u * 3.4;
      this.drawDirectionalChevron(ctx, px, py, angle, size, lineColor);
    }

    // Crisp leading arrowhead at target/pointer endpoint
    const tipX = Math.round(endX - Math.cos(angle) * (dragAim.isValidTarget ? 20 : 2));
    const tipY = Math.round(endY - Math.sin(angle) * (dragAim.isValidTarget ? 20 : 2));
    this.drawDirectionalChevron(ctx, tipX, tipY, angle, 8.5, lineColor);
    ctx.restore();
  }

  private drawCastleNameplate(ctx: CanvasRenderingContext2D, t: Territory, compactLod = false) {
    const key = `${t.name}|${t.biome}|${t.isSacredCitadel ? 1 : 0}|${compactLod ? 'lod' : 'full'}`;
    let npCanvas = this.castleNameplates.get(key);
    if (!npCanvas) {
      if (this.castleNameplates.size > 96) {
        this.castleNameplates.clear();
      }
      const biome = BIOMES[t.biome];
      const label = compactLod
        ? t.isSacredCitadel
          ? 'تاج‌گاه مقدس'
          : t.name
        : t.isSacredCitadel
          ? `تاج‌گاه مقدس · ${t.name}`
          : `${t.name} · ${biome.name}`;
      const fontSpec = compactLod
        ? '700 9px "Vazirmatn", sans-serif'
        : '700 11px "Vazirmatn", sans-serif';
      npCanvas = document.createElement('canvas');
      const nctx = npCanvas.getContext('2d')!;
      nctx.direction = 'rtl';
      nctx.font = fontSpec;
      const textW = nctx.measureText(label).width;
      const boxW = Math.round(textW + (compactLod ? 12 : 16));
      const boxH = compactLod ? 15 : 20;
      npCanvas.width = boxW + 2;
      npCanvas.height = boxH + 2;

      const cctx = npCanvas.getContext('2d')!;
      cctx.imageSmoothingEnabled = false;
      cctx.fillStyle = compactLod ? 'rgba(9, 14, 24, 0.72)' : '#090e18';
      cctx.fillRect(0, 0, boxW + 2, boxH + 2);
      cctx.fillStyle = compactLod ? 'rgba(18, 26, 40, 0.80)' : 'rgba(16, 24, 39, 0.94)';
      cctx.fillRect(1, 1, boxW, boxH);
      cctx.fillStyle = compactLod ? 'rgba(180, 148, 92, 0.45)' : '#334866';
      cctx.fillRect(1, boxH, boxW, 1);

      cctx.direction = 'rtl';
      cctx.font = fontSpec;
      cctx.fillStyle = compactLod ? '#e8dcc4' : '#f2e8d5';
      cctx.textAlign = 'center';
      cctx.textBaseline = 'middle';
      cctx.fillText(label, 1 + boxW * 0.5, 1 + boxH * 0.5 + 0.5);
      this.castleNameplates.set(key, npCanvas);
    }

    const lodScale = compactLod ? Math.min(1, 1 / Math.sqrt(this.cameraZoom * 0.82)) : 1;
    const drawW = Math.round(npCanvas.width * lodScale);
    const drawH = Math.round(npCanvas.height * lodScale);
    const bx = Math.max(8, Math.min(WORLD_WIDTH - drawW - 8, Math.round(t.x - drawW * 0.5)));
    const yLift = t.isSacredCitadel ? 58 : compactLod ? 44 : 52;
    const by = Math.max(8, Math.round(t.y - yLift));
    ctx.drawImage(npCanvas, bx, by, drawW, drawH);
  }

  private drawTacticalPreview(
    ctx: CanvasRenderingContext2D,
    sim: GameSimulation,
    fromId: number,
    toId: number,
    sendRatio: number
  ) {
    const preview = previewAttackOutcome(sim, fromId, toId, sendRatio);
    const target = sim.territories[toId];
    if (!preview || !target) return;

    let label: string;
    let borderColor: string;
    let textColor: string;

    const modePrefix = preview.isNaval ? 'یورش دریایی' : 'حمله';
    const rawRounded = Math.round(preview.rawAttackPower);
    const attackLabel =
      rawRounded > preview.sendAmount
        ? `${modePrefix} ${preview.sendAmount} (قدرت ${rawRounded})`
        : `${modePrefix} ${preview.sendAmount}`;

    if (preview.sendAmount < 1) {
      label = 'نیرو کافی نیست';
      borderColor = '#64748b';
      textColor = '#cbd5e1';
    } else if (preview.isFriendly) {
      label = preview.isNaval
        ? `ناوگان کمکی +${preview.sendAmount}`
        : `پشتیبانی +${preview.sendAmount}`;
      borderColor = preview.isNaval ? '#38bdf8' : '#4ade80';
      textColor = preview.isNaval ? '#bae6fd' : '#bbf7d0';
    } else if (preview.isUnknownTarget) {
      label = `${attackLabel} · اطلاعات نامشخص (؟)`;
      borderColor = '#94a3b8';
      textColor = '#e2e8f0';
    } else if (preview.willConquer) {
      label = `${attackLabel} · پیروزی محتمل`;
      borderColor = preview.isNaval ? '#38bdf8' : '#fde047';
      textColor = preview.isNaval ? '#e0f2fe' : '#fef08a';
    } else if (preview.advantageRatio >= 0.65) {
      label = `${attackLabel} · نبرد نزدیک`;
      borderColor = '#fb923c';
      textColor = '#fed7aa';
    } else {
      label =
        preview.defenseBonusPct > 0
          ? `${attackLabel} · دفاع -${preview.defenseBonusPct}%`
          : `${attackLabel} · دفاع سنگین`;
      borderColor = '#f87171';
      textColor = '#fecaca';
    }

    ctx.save();
    ctx.direction = 'rtl';
    ctx.font = '700 11px "Vazirmatn", sans-serif';
    const textW = ctx.measureText(label).width;
    const boxW = Math.round(textW + 18);
    const boxH = 22;
    const bx = Math.max(8, Math.min(WORLD_WIDTH - boxW - 8, Math.round(target.x - boxW * 0.5)));
    const by = Math.max(8, Math.round(target.y - 56));

    ctx.fillStyle = '#090e18';
    ctx.fillRect(bx - 2, by - 2, boxW + 4, boxH + 4);
    ctx.fillStyle = borderColor;
    ctx.fillRect(bx - 1, by - 1, boxW + 2, boxH + 2);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(bx, by, boxW, boxH);

    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, bx + boxW * 0.5, by + boxH * 0.5 + 0.5);
    ctx.restore();
  }

  private drawPixelBrackets(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    r: number,
    color: string
  ) {
    const x0 = Math.round(cx - r);
    const y0 = Math.round(cy - r + 4);
    const x1 = Math.round(cx + r);
    const y1 = Math.round(cy + r - 6);
    const len = 9;
    const th = 3;

    ctx.fillStyle = '#0b101a';
    ctx.fillRect(x0 - 1, y0 - 1, len + 2, th + 2);
    ctx.fillRect(x0 - 1, y0 - 1, th + 2, len + 2);
    ctx.fillRect(x1 - len - 1, y0 - 1, len + 2, th + 2);
    ctx.fillRect(x1 - th - 1, y0 - 1, th + 2, len + 2);
    ctx.fillRect(x0 - 1, y1 - th - 1, len + 2, th + 2);
    ctx.fillRect(x0 - 1, y1 - len - 1, th + 2, len + 2);
    ctx.fillRect(x1 - len - 1, y1 - th - 1, len + 2, th + 2);
    ctx.fillRect(x1 - th - 1, y1 - len - 1, th + 2, len + 2);

    ctx.fillStyle = color;
    ctx.fillRect(x0, y0, len, th);
    ctx.fillRect(x0, y0, th, len);
    ctx.fillRect(x1 - len, y0, len, th);
    ctx.fillRect(x1 - th, y0, th, len);
    ctx.fillRect(x0, y1 - th, len, th);
    ctx.fillRect(x0, y1 - len, th, len);
    ctx.fillRect(x1 - len, y1 - th, len, th);
    ctx.fillRect(x1 - th, y1 - len, th, len);
  }

  private drawSelectedRoutes(
    ctx: CanvasRenderingContext2D,
    sim: GameSimulation,
    selected: Territory,
    hoveredId: number | null,
    timeSec: number
  ) {
    ctx.save();
    for (const nId of selected.neighbors) {
      const target = sim.territories[nId];
      const via = selected.borderCrossings[nId] ?? {
        x: (selected.x + target.x) * 0.5,
        y: (selected.y + target.y) * 0.5,
      };
      const isFriendly = target.owner === selected.owner;
      const isHovered = hoveredId === nId;

      const chevCount = 9;
      const phase = (timeSec * 1.25) % 1;
      const color = isFriendly
        ? isHovered
          ? '#86efac'
          : '#4ade80'
        : isHovered
          ? '#fef08a'
          : '#fbbf24';
      for (let i = 0; i < chevCount; i++) {
        const u = (i + phase) / chevCount;
        if (u < 0.1 || u > 0.9) continue;
        const mt = 1 - u;
        const px = Math.round(mt * mt * selected.x + 2 * mt * u * via.x + u * u * target.x);
        const py = Math.round(mt * mt * selected.y + 2 * mt * u * via.y + u * u * target.y);
        const tx = 2 * mt * (via.x - selected.x) + 2 * u * (target.x - via.x);
        const ty = 2 * mt * (via.y - selected.y) + 2 * u * (target.y - via.y);
        const ang = Math.atan2(ty, tx);
        const sz = (isHovered ? 4.4 : 3.4) + u * 1.4;
        this.drawDirectionalChevron(ctx, px, py, ang, sz, color);
      }

      const bx = Math.round(via.x);
      const by = Math.round(via.y);
      ctx.fillStyle = '#0b101a';
      ctx.fillRect(bx - 4, by - 4, 8, 8);
      ctx.fillStyle = isFriendly ? '#4ade80' : '#fbbf24';
      ctx.fillRect(bx - 2, by - 2, 4, 4);
    }
    ctx.restore();
  }

  private drawAutoSupplyRoutes(
    ctx: CanvasRenderingContext2D,
    sim: GameSimulation,
    timeSec: number
  ) {
    ctx.save();
    for (const t of sim.territories) {
      if (t.owner !== 0 || t.supplyTargetId === null) continue;
      const dest = sim.territories[t.supplyTargetId];
      if (!dest || dest.owner !== 0) continue;
      const via = t.borderCrossings[dest.id] ?? {
        x: (t.x + dest.x) * 0.5,
        y: (t.y + dest.y) * 0.5,
      };
      const chevCount = 7;
      const phase = (timeSec * 1.15) % 1;
      for (let i = 0; i < chevCount; i++) {
        const u = (i + phase) / chevCount;
        if (u < 0.12 || u > 0.88) continue;
        const mt = 1 - u;
        const px = Math.round(mt * mt * t.x + 2 * mt * u * via.x + u * u * dest.x);
        const py = Math.round(mt * mt * t.y + 2 * mt * u * via.y + u * u * dest.y);
        const tx = 2 * mt * (via.x - t.x) + 2 * u * (dest.x - via.x);
        const ty = 2 * mt * (via.y - t.y) + 2 * u * (dest.y - via.y);
        this.drawDirectionalChevron(ctx, px, py, Math.atan2(ty, tx), 3.6, '#34d399');
      }
    }
    ctx.restore();
  }

  private drawFogOfWarOverlay(
    ctx: CanvasRenderingContext2D,
    sim: GameSimulation,
    visibleIds: Set<number>
  ) {
    const { map, territories } = sim;
    let visKey = `${sim.seed}|`;
    for (let i = 0; i < territories.length; i++) {
      visKey += visibleIds.has(territories[i].id) ? '1' : '0';
    }

    if (this.cachedFogKey !== visKey) {
      this.cachedFogKey = visKey;
      if (this.fogCanvas.width !== map.cols || this.fogCanvas.height !== map.rows) {
        this.fogCanvas.width = map.cols;
        this.fogCanvas.height = map.rows;
        this.fogImageData = this.fogCtx.createImageData(map.cols, map.rows);
      } else if (!this.fogImageData) {
        this.fogImageData = this.fogCtx.createImageData(map.cols, map.rows);
      }

      const data = this.fogImageData.data;
      const cells = map.cells;
      const cols = map.cols;
      const rows = map.rows;

      // Stylized antique cartographic parchment cloud-mist with feathered exploration fringe
      for (let gy = 0; gy < rows; gy++) {
        const rowOff = gy * cols;
        const bRow = gy & 1;
        for (let gx = 0; gx < cols; gx++) {
          const idx = rowOff + gx;
          const p = idx * 4;
          const tid = cells[idx];
          if (tid >= 0 && !visibleIds.has(tid)) {
            const bayer = BAYER_2X2[bRow][gx & 1];
            // Soft cloud-bank wave modulation (no harsh screen-door checkerboard)
            const cloudWave =
              Math.sin(gx * 0.075 + gy * 0.045) * 0.5 +
              Math.cos(gx * 0.04 - gy * 0.085) * 0.5;
            const isNearVisible =
              (gx > 1 && cells[idx - 2] >= 0 && visibleIds.has(cells[idx - 2])) ||
              (gx + 2 < cols && cells[idx + 2] >= 0 && visibleIds.has(cells[idx + 2])) ||
              (gy > 1 && cells[idx - cols * 2] >= 0 && visibleIds.has(cells[idx - cols * 2])) ||
              (gy + 2 < rows && cells[idx + cols * 2] >= 0 && visibleIds.has(cells[idx + cols * 2]));

            // Warm antique slate-parchment mist tones with gentle billowing cloud ridges
            const brightRidge = cloudWave > 0.32;
            const softCloud = cloudWave > -0.05;
            const hatch = ((gx + gy) & 7) === 0;
            if (brightRidge) {
              data[p] = 74;
              data[p + 1] = 78;
              data[p + 2] = 84;
            } else if (softCloud) {
              data[p] = hatch ? 58 : 50;
              data[p + 1] = hatch ? 63 : 56;
              data[p + 2] = hatch ? 72 : 66;
            } else {
              data[p] = hatch ? 44 : 36;
              data[p + 1] = hatch ? 50 : 42;
              data[p + 2] = hatch ? 60 : 54;
            }
            const baseAlpha = isNearVisible
              ? bayer >= 2
                ? 136
                : 82
              : brightRidge
                ? 212
                : softCloud
                  ? 194
                  : 176;
            data[p + 3] = baseAlpha + (bayer >= 2 ? 10 : -6);
          } else {
            data[p + 3] = 0;
          }
        }
      }
      this.fogCtx.putImageData(this.fogImageData, 0, 0);
    }

    ctx.drawImage(this.fogCanvas, 0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  }

  private drawSacredCitadelCrown(
    ctx: CanvasRenderingContext2D,
    sim: GameSimulation,
    t: Territory,
    cx: number,
    cy: number,
    timeSec: number,
    isTitleBackdrop: boolean
  ) {
    const bob = Math.sin(timeSec * 3.5) > 0 ? -1 : 0;
    const kx = cx - 9;
    const ky = cy - 42 + bob;

    // 16-bit Pixel Golden Crown above Sacred Citadel
    ctx.fillStyle = '#090e18';
    ctx.fillRect(kx - 1, ky + 2, 20, 9);
    ctx.fillRect(kx, ky, 4, 3);
    ctx.fillRect(kx + 7, ky - 2, 4, 5);
    ctx.fillRect(kx + 14, ky, 4, 3);

    ctx.fillStyle = '#eab308';
    ctx.fillRect(kx, ky + 3, 18, 7);
    ctx.fillRect(kx + 1, ky + 1, 2, 3);
    ctx.fillRect(kx + 8, ky - 1, 2, 4);
    ctx.fillRect(kx + 15, ky + 1, 2, 3);

    ctx.fillStyle = '#fef08a';
    ctx.fillRect(kx + 1, ky + 1, 2, 1);
    ctx.fillRect(kx + 8, ky - 1, 2, 1);
    ctx.fillRect(kx + 15, ky + 1, 2, 1);
    ctx.fillRect(kx + 2, ky + 8, 14, 2);

    const jewelColor = t.owner >= 0 ? FACTIONS[t.owner].color : '#38bdf8';
    ctx.fillStyle = jewelColor;
    ctx.fillRect(kx + 8, ky + 4, 2, 3);

    // Live 90s Hold Progress Bar directly above the Crown
    if (!isTitleBackdrop && sim.mode === 'king_of_the_hill') {
      const holder = t.owner;
      const holdSec = holder >= 0 ? (sim.kingHoldTimes[holder] ?? 0) : 0;
      const ratio = Math.min(1, Math.max(0, holdSec / ECONOMY.KOTH_TARGET_SECONDS));
      const bw = 54;
      const bx = cx - Math.round(bw / 2);
      const by = ky - 11;

      ctx.fillStyle = '#090e18';
      ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(bx, by, bw, 5);
      if (ratio > 0 && holder >= 0) {
        ctx.fillStyle = FACTIONS[holder].color;
        ctx.fillRect(bx, by, Math.max(2, Math.round(bw * ratio)), 5);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.fillRect(bx, by, Math.max(2, Math.round(bw * ratio)), 1);
      }
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx - 0.5, by - 0.5, bw + 1, 6);
    }
  }

  private drawPixelCastle(
    ctx: CanvasRenderingContext2D,
    sim: GameSimulation,
    t: Territory,
    isSelected: boolean,
    isValidTarget: boolean,
    isNavalTarget: boolean,
    isThreatened: boolean,
    isScouted: boolean,
    timeSec: number,
    isTitleBackdrop: boolean,
    musicSync: MusicSyncState = NEUTRAL_MUSIC_SYNC
  ) {
    const displayedOwner = isScouted ? t.owner : -1;
    const faction = displayedOwner === -1 ? null : FACTIONS[displayedOwner];
    const glowColor = faction ? faction.borderGlow : NEUTRAL_STYLE.borderGlow;
    const sprites = this.atlas.getFaction(displayedOwner);

    const cx = Math.round(t.x);
    const cy = Math.round(t.y);

    const portLvl = isScouted ? getBuildingLevel(t, 'port') : 0;
    const mineLvl = isScouted ? getBuildingLevel(t, 'mine') : 0;
    const barracksLvl = isScouted ? getBuildingLevel(t, 'barracks') : 0;
    const towerLvl = isScouted ? getBuildingLevel(t, 'tower') : 0;
    const forgeLvl = isScouted ? getBuildingLevel(t, 'forge') : 0;

    // Helper: crisp warm-walnut & gold beveled 2.5D level pips under upgraded Lv.2 / Lv.3 buildings
    const drawLevelPips = (centerX: number, bottomY: number, lvl: number) => {
      if (lvl < 2) return;
      const totalW = lvl * 4 + (lvl - 1) * 2;
      const startX = Math.round(centerX - totalW * 0.5);
      const y0 = Math.round(bottomY);
      ctx.fillStyle = '#231c18';
      ctx.fillRect(startX - 2, y0 - 1, totalW + 4, 6);
      ctx.fillStyle = lvl === 3 ? '#7c5718' : '#574e44';
      ctx.fillRect(startX - 1, y0, totalW + 2, 4);
      const fill = lvl === 3 ? '#f5c242' : '#e2d9c8';
      const inner = lvl === 3 ? '#fffbeb' : '#ffffff';
      for (let i = 0; i < lvl; i++) {
        const px = startX + i * 6;
        ctx.fillStyle = fill;
        ctx.fillRect(px, y0, 4, 4);
        ctx.fillStyle = inner;
        ctx.fillRect(px, y0, 2, 2);
      }
    };

    // 0. Coastal 2.5D Port Quay & Lighthouse anchored at shoreline coastPoint (Lv.1 -> Lv.2 -> Lv.3)
    if (portLvl > 0 && t.coastPoint) {
      const portSpr = sprites.portLevels[portLvl - 1];
      const pw = portSpr.width * 2;
      const ph = portSpr.height * 2;
      const px = Math.round(t.coastPoint.x - pw * 0.5);
      const py = Math.round(t.coastPoint.y - ph * 0.64);

      // 2.5D directional SE water shadow + gentle coastal surf ring around pilings
      ctx.save();
      const surfPhase = 0.5 + 0.5 * Math.sin(timeSec * 3.1 + t.id * 1.3);
      ctx.fillStyle = 'rgba(10, 22, 38, 0.38)';
      ctx.beginPath();
      ctx.ellipse(
        t.coastPoint.x + 4,
        py + ph - 3,
        pw * 0.54,
        6.2,
        0.08,
        0,
        Math.PI * 2
      );
      ctx.fill();
      ctx.strokeStyle = `rgba(186, 230, 253, ${(0.28 + surfPhase * 0.24).toFixed(2)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(
        t.coastPoint.x,
        py + ph - 3,
        pw * (0.48 + surfPhase * 0.05),
        4.6 + surfPhase * 0.9,
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();

      if (portLvl === 3) {
        const gPulse = 0.5 + 0.5 * Math.sin(timeSec * 3.8 + t.id);
        const pIdx = Math.min(PORT_GLOW_COLORS.length - 1, Math.floor(gPulse * PORT_GLOW_COLORS.length));
        ctx.fillStyle = PORT_GLOW_COLORS[pIdx];
        ctx.beginPath();
        ctx.ellipse(t.coastPoint.x, py + ph - 4, pw * 0.54, 6.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      ctx.drawImage(portSpr, px, py, pw, ph);

      // Escalating warm lighthouse beacon aligned with the 2.5D port lantern cupola
      const lampOn = Math.floor(timeSec * (portLvl === 3 ? 4.5 : 3) + t.id) % 2 === 0;
      if (lampOn || portLvl === 3) {
        const bx = portLvl === 3 ? px + 7 : portLvl === 2 ? px + 6 : px + 4;
        const by = portLvl === 3 ? py + 4 : portLvl === 2 ? py + 4 : py + 2;
        ctx.fillStyle = portLvl === 3 ? 'rgba(254, 240, 138, 0.68)' : 'rgba(254, 240, 138, 0.50)';
        ctx.fillRect(bx - 3, by - 2, portLvl === 3 ? 12 : 8, portLvl === 3 ? 8 : 6);
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(bx, by, portLvl === 3 ? 6 : 4, 4);
      }
      drawLevelPips(t.coastPoint.x, py + ph + 1, portLvl);
    }

    // 1. Capture / Upgrade expanding pixel shockwave ring
    if (t.capturePulse > 0.01) {
      const prog = 1 - t.capturePulse;
      const rad = Math.round(24 + prog * 44);
      ctx.strokeStyle = glowColor;
      ctx.globalAlpha = t.capturePulse * 0.9;
      ctx.lineWidth = 3;
      ctx.strokeRect(cx - rad, cy - Math.round(rad * 0.78), rad * 2, Math.round(rad * 1.56));
      ctx.globalAlpha = 1;
    }

    // 2. Selection / Target / Threat pixel brackets + subtle beat-synced castle border breath
    if (isSelected) {
      const beatLift = musicSync.active && musicSync.beatPulse > 0.55 ? 1 : 0;
      const stepOffset = beatLift || (Math.sin(timeSec * 6) > 0 ? 1 : 0);
      this.drawPixelBrackets(ctx, cx, cy - 4, 34 + stepOffset, '#fde047');
    } else if (isThreatened) {
      const blink = musicSync.active
        ? musicSync.beatPulse > 0.5
        : Math.floor(timeSec * 6) % 2 === 0;
      this.drawPixelBrackets(ctx, cx, cy - 4, 34, blink ? '#ef4444' : '#fca5a5');
    } else if (isValidTarget) {
      this.drawPixelBrackets(
        ctx,
        cx,
        cy - 4,
        30,
        isNavalTarget
          ? 'rgba(56, 189, 248, 0.85)'
          : t.owner === 0
            ? 'rgba(74, 222, 128, 0.75)'
            : 'rgba(251, 191, 36, 0.75)'
      );
    } else if (musicSync.active && t.owner === 0 && !isTitleBackdrop && musicSync.beatPulse > 0.58) {
      const bIdx = Math.min(BEAT_RIM_COLORS.length - 1, Math.floor(musicSync.energy * BEAT_RIM_COLORS.length));
      ctx.fillStyle = BEAT_RIM_COLORS[bIdx];
      ctx.fillRect(cx - 25, cy + 8, 50, 2);
    }

    // 2b. Subtle 2.5D Perspective Ground Selection Halo hugging the Voronoi terrain plane
    if (isSelected) {
      const selPulse = 0.72 + 0.28 * Math.sin(timeSec * 5.2);
      ctx.save();
      ctx.strokeStyle = `rgba(253, 224, 71, ${selPulse.toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 7, 34, 14, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(253, 224, 71, 0.12)';
      ctx.fill();
      ctx.restore();
    }

    // 3. Royal Shield Commander Power Glowing 2.5D Dome & Ground Barrier
    if (isScouted && t.shieldTimer > 0) {
      const pulse = Math.sin(timeSec * 10) > 0 ? '#93c5fd' : '#38bdf8';
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.beginPath();
      ctx.ellipse(cx, cy - 6, 32, 24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = pulse;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 6, 32, 24, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Voronoi-Integrated 2.5D Hilltop Bailey Terrace, Cobblestone Plinth & Directional SE Cast Shadow
    const totalBuildingLevelsEarly = barracksLvl + towerLvl + mineLvl + forgeLvl + portLvl;
    const isGrandEarly =
      t.isSacredCitadel ||
      (isScouted && t.owner >= 0 && (t.military >= 45 || totalBuildingLevelsEarly >= 3));
    const isSmallEarly =
      !t.isSacredCitadel &&
      isScouted &&
      !isGrandEarly &&
      t.military < 18 &&
      totalBuildingLevelsEarly === 0;
    const padRx = isGrandEarly ? 31 : isSmallEarly ? 22 : 26;
    const padRy = isGrandEarly ? 12.5 : isSmallEarly ? 9 : 10.5;

    if (t.isSacredCitadel) {
      const sPulse = 0.5 + 0.5 * Math.sin(timeSec * 3.4);
      ctx.save();
      ctx.fillStyle = sPulse > 0.5 ? 'rgba(250, 204, 21, 0.24)' : 'rgba(250, 204, 21, 0.14)';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 6, 38, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = sPulse > 0.5 ? '#fde047' : '#eab308';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 6, 38, 16, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4a. Soft Voronoi-blended earthen hillside rise beneath castle (SE slope shaded, NW rim sunlit)
    ctx.save();
    ctx.fillStyle = 'rgba(26, 22, 16, 0.24)';
    ctx.beginPath();
    ctx.ellipse(cx + 3, cy + 9.5, padRx + 4, padRy + 2.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4b. Sculpted 2.5D limestone/cobblestone bailey terrace with raised front lip
    const terraceGrad = ctx.createLinearGradient(cx - padRx, cy - 2, cx + padRx, cy + 16);
    terraceGrad.addColorStop(0, 'rgba(232, 220, 192, 0.72)');
    terraceGrad.addColorStop(0.55, 'rgba(186, 172, 144, 0.68)');
    terraceGrad.addColorStop(1, 'rgba(104, 92, 74, 0.74)');
    ctx.fillStyle = terraceGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 7, padRx, padRy, 0, 0, Math.PI * 2);
    ctx.fill();

    // Subtle faction-tinted heraldic courtyard inlay rim on owned fortresses
    if (isScouted && t.owner >= 0 && faction) {
      ctx.strokeStyle = `${faction.color}66`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 7, padRx - 2.5, padRy - 1.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Crisp NW sunlit highlight arc + SE stone terrace edge shadow
    ctx.strokeStyle = 'rgba(252, 245, 224, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 6.5, padRx, padRy, 0, Math.PI * 1.05, Math.PI * 1.85);
    ctx.stroke();

    // 4c. Directional NW-to-SE 3D Cast Shadow thrown by the fortress across the terrace
    ctx.fillStyle = 'rgba(14, 18, 24, 0.44)';
    ctx.beginPath();
    ctx.ellipse(cx + 7, cy + 8.5, padRx * 0.88, padRy * 0.68, 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(12, 16, 22, 0.34)';
    ctx.beginPath();
    ctx.ellipse(cx + 2, cy + 7.5, padRx * 0.76, padRy * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Helper: grounded 2.5D sculpted hillside stone terrace + directional SE cast shadow matching the main castle
    const drawBuildingPad = (bx: number, by: number, bw: number, bh: number, isGilded = false) => {
      const pcx = bx + bw * 0.5;
      const pcy = by + bh - 2.5;
      const rx = bw * 0.54;
      const ry = Math.max(5.2, Math.min(8.2, bw * 0.21));
      ctx.save();
      // Soft Voronoi-blended earthen hillside mound rim
      ctx.fillStyle = 'rgba(26, 22, 16, 0.24)';
      ctx.beginPath();
      ctx.ellipse(pcx + 2, pcy + 2.2, rx + 2.5, ry + 1.5, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2.5D NW-sunlit to SE-shaded limestone terrace plinth
      const bGrad = ctx.createLinearGradient(pcx - rx, pcy - ry, pcx + rx, pcy + ry + 3);
      bGrad.addColorStop(0, isGilded ? 'rgba(245, 232, 198, 0.78)' : 'rgba(232, 220, 192, 0.70)');
      bGrad.addColorStop(0.55, 'rgba(186, 172, 144, 0.65)');
      bGrad.addColorStop(1, 'rgba(104, 92, 74, 0.74)');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.ellipse(pcx, pcy, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle faction-tinted or golden heraldic terrace inlay
      if (isGilded) {
        ctx.strokeStyle = 'rgba(234, 179, 56, 0.58)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(pcx, pcy, rx - 1.8, ry - 1.0, 0, 0, Math.PI * 2);
        ctx.stroke();
      } else if (isScouted && t.owner >= 0 && faction) {
        ctx.strokeStyle = `${faction.color}55`;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.ellipse(pcx, pcy, rx - 1.8, ry - 1.0, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Crisp NW sunlit lip highlight arc
      ctx.strokeStyle = 'rgba(252, 245, 224, 0.44)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(pcx, pcy - 0.4, rx, ry, 0, Math.PI * 1.05, Math.PI * 1.85);
      ctx.stroke();

      // Directional NW-to-SE 3D cast shadow thrown by the building onto its terrace
      ctx.fillStyle = 'rgba(14, 18, 24, 0.42)';
      ctx.beginPath();
      ctx.ellipse(pcx + 4.8, pcy + 1.4, rx * 0.86, ry * 0.68, 0.14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    // 5a. Back-Row 2.5D Constructed Buildings (Guard Tower NW & War Forge NE) — true painter's order behind castle
    if (towerLvl > 0) {
      const towerSpr = sprites.towerLevels[towerLvl - 1];
      const tw = towerSpr.width * 2;
      const th = towerSpr.height * 2;
      const tx = cx - 28 - Math.round(tw * 0.56);
      const ty = cy - 12 - th;
      const towerPulse = 0.5 + 0.5 * Math.sin(timeSec * (2.9 + towerLvl * 0.7) + t.id * 0.9);
      const towerStep = Math.floor(towerPulse * 4);

      drawBuildingPad(tx, ty, tw, th, towerLvl === 3);
      if (towerLvl === 3) {
        ctx.fillStyle =
          towerStep >= 2 ? 'rgba(56, 189, 248, 0.34)' : 'rgba(250, 204, 21, 0.24)';
        ctx.fillRect(tx + Math.round(tw * 0.44) - 5, ty - 1, 14, 11);
      }

      ctx.drawImage(towerSpr, tx, ty, tw, th);

      // Escalating Sentinel Crystal / Watch Brazier aligned at the 2.5D spire apex
      const beaconColors = ['#0369a1', '#0284c7', '#38bdf8', '#bae6fd'];
      const crownX = tx + Math.round(tw * (towerLvl === 1 ? 0.38 : 0.41));
      const crownY = towerLvl === 1 ? ty + 2 : ty + 3;
      if (towerLvl >= 2 || towerStep >= 2) {
        ctx.fillStyle =
          towerLvl === 1
            ? '#fef08a'
            : towerLvl === 3 && towerStep === 3
              ? '#fef9c3'
              : beaconColors[Math.min(3, towerStep)];
        ctx.fillRect(crownX, crownY, 4, towerLvl === 3 ? 5 : 4);
      }
      if (towerLvl >= 2 && (towerStep >= 2 || towerLvl === 3)) {
        ctx.fillStyle = TOWER_HALO_COLORS[towerStep === 3 || towerLvl === 3 ? 1 : 0];
        ctx.fillRect(crownX - 3, crownY - 2, 10, towerLvl === 3 ? 9 : 7);
      }
      if (t.towerFireTimer > 0) {
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(crownX + 4, crownY - 2, 8, 3);
        ctx.fillStyle = towerLvl === 3 ? '#fde047' : '#38bdf8';
        ctx.fillRect(crownX + 10, crownY - 5, 6, 3);
      }
      drawLevelPips(tx + tw * 0.5, ty + th - 1, towerLvl);
    }

    if (forgeLvl > 0) {
      const forgeSpr = this.atlas.forgeLevels[forgeLvl - 1];
      const fw = forgeSpr.width * 2;
      const fh = forgeSpr.height * 2;
      const fx = cx + 21;
      const fy = cy - 12 - fh;
      const forgePulse = 0.5 + 0.5 * Math.sin(timeSec * (4.3 + forgeLvl * 0.6) + t.id * 1.7);
      const forgeStep = Math.floor(forgePulse * 4);

      drawBuildingPad(fx, fy, fw, fh, forgeLvl === 3);
      // Warm molten forge spill onto the 2.5D stone terrace
      ctx.save();
      ctx.fillStyle =
        forgeLvl === 3
          ? 'rgba(249, 115, 22, 0.32)'
          : FORGE_AURA_COLORS[Math.min(3, forgeStep)];
      ctx.beginPath();
      ctx.ellipse(fx + fw * 0.46, fy + fh - 3, fw * 0.36, 4.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.drawImage(forgeSpr, fx, fy, fw, fh);

      // Blazing molten furnace core aligned inside the 2.5D arched smelter bay
      const hearthColors = ['#9a3412', '#ea580c', '#f59e0b', '#fde047'];
      ctx.fillStyle = hearthColors[Math.min(3, forgeStep)];
      const coreX = fx + Math.round(fw * (forgeLvl === 1 ? 0.31 : forgeLvl === 2 ? 0.44 : 0.40));
      const coreY = fy + Math.round(fh * (forgeLvl === 1 ? 0.68 : 0.62));
      ctx.fillRect(coreX, coreY, forgeLvl === 3 ? 10 : 6, 5);
      if (forgeStep >= 2 || forgeLvl === 3) {
        ctx.fillStyle = forgeStep === 3 ? '#fffbeb' : '#fde047';
        ctx.fillRect(coreX + 2, coreY + 1, forgeLvl === 3 ? 6 : 2, 3);
      }
      if (forgeLvl === 3) {
        // Pulsing molten volcanic crucible glow at top central chimney
        ctx.fillStyle = forgeStep >= 2 ? '#fef08a' : '#f97316';
        ctx.fillRect(fx + Math.round(fw * 0.42), fy + 2, 7, 3);
      }
      drawLevelPips(fx + fw * 0.5, fy + fh - 1, forgeLvl);
    }

    // 6. Tiered 16-Bit Pixel-Art Fortress Sprite (Outpost Keep -> Standard Fortress -> Grand Imperial Citadel!)
    const totalBuildingLevels = barracksLvl + towerLvl + mineLvl + forgeLvl + portLvl;
    const isGrand =
      t.isSacredCitadel ||
      (isScouted && t.owner >= 0 && (t.military >= 45 || totalBuildingLevels >= 3));
    const isSmall = !t.isSacredCitadel && isScouted && !isGrand && t.military < 18 && totalBuildingLevels === 0;

    const showHitFlash = isScouted && t.hitFlash > 0;
    const castleSprite = isGrand
      ? showHitFlash
        ? sprites.castleGrandFlash
        : sprites.castleGrand
      : isSmall
        ? showHitFlash
          ? sprites.castleSmallFlash
          : sprites.castleSmall
        : showHitFlash
          ? sprites.castleFlash
          : sprites.castle;

    const cw = castleSprite.width * 2;
    const ch = castleSprite.height * 2;
    const castleTopY = cy - Math.round(ch * 0.72);

    // Subtle gilded radial terrace aura under Grand Imperial Citadels
    if (isGrand && !showHitFlash) {
      const beatLift = musicSync.active ? musicSync.beatPulse * 0.055 : 0;
      const auraNorm = Math.min(0.99, Math.max(0, 0.35 + 0.35 * Math.sin(timeSec * 3.2 + t.id) + beatLift * 4));
      const aIdx = Math.floor(auraNorm * GRAND_AURA_COLORS.length);
      ctx.save();
      ctx.fillStyle = GRAND_AURA_COLORS[aIdx];
      ctx.beginPath();
      ctx.ellipse(cx, cy + 7, 32, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.drawImage(castleSprite, cx - Math.round(cw * 0.5), castleTopY, cw, ch);

    // 5b. Front-Flanking 2.5D Constructed Buildings (Mine SW & Barracks SE) — cleanly clear of plaque below
    if (mineLvl > 0) {
      const mineSpr = this.atlas.mineLevels[mineLvl - 1];
      const mw = mineSpr.width * 2;
      const mh = mineSpr.height * 2;
      const mx = cx - 32 - Math.round(mw * 0.58);
      const my = cy + 11 - mh;
      const minePulse = 0.5 + 0.5 * Math.sin(timeSec * (3.2 + mineLvl * 0.6) + t.id * 1.15);
      const mineStep = Math.floor(minePulse * 4);

      drawBuildingPad(mx, my, mw, mh, mineLvl === 3);
      if (mineStep >= 1 || mineLvl === 3) {
        ctx.save();
        ctx.fillStyle =
          mineLvl === 3
            ? 'rgba(250, 204, 21, 0.28)'
            : MINE_AURA_COLORS[Math.min(3, mineStep)];
        ctx.beginPath();
        ctx.ellipse(mx + mw * 0.48, my + mh - 3, mw * 0.40, 4.4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.drawImage(mineSpr, mx, my, mw, mh);

      // Pulsing golden ore / vault gleam aligned to the 2.5D mine tunnel & ore cart
      const lanternColors = ['#92400e', '#d97706', '#fbbf24', '#fef08a'];
      const gleamX = mx + Math.round(mw * 0.44);
      const gleamY = my + Math.round(mh * (mineLvl === 1 ? 0.54 : mineLvl === 2 ? 0.58 : 0.60));
      ctx.fillStyle = lanternColors[Math.min(3, mineStep)];
      ctx.fillRect(gleamX, gleamY, 4, 4);
      if (mineStep >= 2 || mineLvl >= 2) {
        ctx.fillStyle = '#fef9c3';
        ctx.fillRect(gleamX + 1, gleamY + 1, 2, 2);
      }
      if (mineLvl === 3 && mineStep >= 2) {
        ctx.fillStyle = '#fffbeb';
        ctx.fillRect(mx + Math.round(mw * 0.45), my + 4, 3, 3);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(mx + 4, my + mh - 7, 3, 2);
        ctx.fillRect(mx + mw - 8, my + mh - 7, 3, 2);
      } else if (mineStep === 3) {
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(mx + Math.round(mw * 0.38), my + mh - 6, 2, 2);
        ctx.fillRect(mx + Math.round(mw * 0.54), my + mh - 6, 2, 2);
      }
      drawLevelPips(mx + mw * 0.5, my + mh + 1, mineLvl);
    }

    if (barracksLvl > 0) {
      const barSpr = sprites.barracksLevels[barracksLvl - 1];
      const bw = barSpr.width * 2;
      const bh = barSpr.height * 2;
      const bx = cx + 24;
      const by = cy + 11 - bh;
      const barPulse = 0.5 + 0.5 * Math.sin(timeSec * (4.4 + barracksLvl * 0.5) + t.id * 1.4);
      const barStep = Math.floor(barPulse * 3);

      drawBuildingPad(bx, by, bw, bh, barracksLvl === 3);
      if (barracksLvl === 3) {
        ctx.save();
        ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
        ctx.beginPath();
        ctx.ellipse(bx + bw * 0.5, by + bh - 3, bw * 0.44, 4.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.drawImage(barSpr, bx, by, bw, bh);

      // Warm torch brazier(s) flanking the 2.5D barracks entrance — twin gilded beacons on Lv.3 War Academy
      ctx.fillStyle = barStep === 2 ? '#fef08a' : barStep === 1 ? '#fb923c' : '#ea580c';
      if (barracksLvl === 3) {
        const leftBrazierX = bx + 11;
        const rightBrazierX = bx + 25;
        const brazierY = by + 23;
        ctx.fillRect(leftBrazierX, brazierY, 3, 3);
        ctx.fillRect(rightBrazierX, brazierY, 3, 3);
        if (barStep >= 1) {
          ctx.fillStyle = 'rgba(254, 240, 138, 0.45)';
          ctx.fillRect(leftBrazierX - 1, brazierY - 1, 5, 5);
          ctx.fillRect(rightBrazierX - 1, brazierY - 1, 5, 5);
        }
      } else {
        const torchX = bx + Math.round(bw * (barracksLvl === 1 ? 0.48 : 0.44));
        const torchY = by + Math.round(bh * 0.72);
        ctx.fillRect(torchX, torchY, 3, 3);
        if (barStep === 2) {
          ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
          ctx.fillRect(torchX - 1, torchY - 1, 5, 5);
        }
      }
      // Fluttering pennant tip aligned to the 2.5D barracks flagpole
      const flagOffset = Math.floor(timeSec * 4 + t.id) % 2;
      ctx.fillStyle = barracksLvl === 3 ? '#fde047' : faction ? faction.borderGlow : '#f87171';
      ctx.fillRect(
        bx + Math.round(bw * (barracksLvl === 1 ? 0.47 : barracksLvl === 2 ? 0.48 : 0.48)) + flagOffset,
        by + 2,
        3,
        2
      );
      drawLevelPips(bx + bw * 0.5, by + bh + 1, barracksLvl);
    }

    // Subtle warm gate hearth pulse on active faction castles (living fortress feel)
    if (t.owner >= 0 && t.hitFlash <= 0) {
      const gateStep = Math.floor((0.5 + 0.5 * Math.sin(timeSec * 3.1 + t.id * 2.1)) * 3);
      const beatBright = musicSync.active && musicSync.beatPulse > 0.62 && musicSync.bassEnergy > 0.35;
      if (gateStep >= 1 || beatBright) {
        ctx.fillStyle =
          gateStep === 2 || beatBright ? 'rgba(253, 224, 71, 0.55)' : 'rgba(249, 115, 22, 0.34)';
        ctx.fillRect(cx - 2, cy - 1, 4, 4);
      }
    }

    // Subtle animated pixel banner wave overlay (twin banners on Grand Citadel!)
    const bannerFrame = Math.floor(timeSec * 5 + t.id) % 3;
    if (bannerFrame !== 0 && t.hitFlash <= 0) {
      ctx.fillStyle = faction ? faction.color : NEUTRAL_STYLE.color;
      ctx.fillRect(cx + 2, castleTopY + (bannerFrame === 1 ? 4 : 6), 4, 2);
      if (isGrand) {
        ctx.fillRect(cx - 18, castleTopY + (bannerFrame === 1 ? 14 : 16), 4, 2);
        ctx.fillRect(cx + 14, castleTopY + (bannerFrame === 1 ? 14 : 16), 4, 2);
      }
    }

    // Pulsing Pixel Threat Exclamation Badge on Player Castle under Attack
    if (isThreatened && !isTitleBackdrop) {
      const bob = Math.floor(timeSec * 8) % 2 === 0 ? -1 : 1;
      const ax = cx + 22;
      const ay = cy - 38 + bob;
      ctx.fillStyle = '#090e18';
      ctx.fillRect(ax - 7, ay - 7, 14, 14);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(ax - 6, ay - 6, 12, 12);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ax - 1, ay - 4, 2, 5);
      ctx.fillRect(ax - 1, ay + 2, 2, 2);
    }

    if (t.isSacredCitadel) {
      this.drawSacredCitadelCrown(ctx, sim, t, cx, cy, timeSec, isTitleBackdrop);
    }

    // 7. Crisp Pixel-Beveled Tactical Data Plaque below Castle (offset slightly lower so buildings never overlap)
    if (!isTitleBackdrop) {
      const plateW = 86;
      const px = cx - Math.round(plateW / 2);
      const py = cy + 16;
      const plaqueCanvas = this.getCastlePlaqueCanvas(
        t,
        isSelected,
        isThreatened,
        isScouted,
        glowColor
      );
      ctx.drawImage(plaqueCanvas, px - 2, py - 2);
    }
  }

  private getCastlePlaqueCanvas(
    t: Territory,
    isSelected: boolean,
    isThreatened: boolean,
    isScouted: boolean,
    glowColor: string
  ): HTMLCanvasElement {
    const plateW = 86;
    const plateH = 23;
    const mil = isScouted ? Math.floor(t.military) : -1;
    const mp = isScouted ? Math.floor(t.manpower) : -1;
    const maxMp = getTerritoryRates(t).maxManpower;
    const barW = isScouted ? Math.round((plateW - 4) * Math.min(1, t.manpower / maxMp)) : 0;
    const key = `${isScouted ? t.owner : -1}|${isScouted ? 1 : 0}|${mil}|${mp}|${isSelected ? 1 : 0}|${isThreatened ? 1 : 0}|${isScouted && t.hasBarracks ? 1 : 0}|${barW}`;

    let entry = this.castlePlaques.get(t.id);
    if (!entry) {
      const canvas = document.createElement('canvas');
      canvas.width = plateW + 4;
      canvas.height = plateH + 4;
      const pctx = canvas.getContext('2d')!;
      pctx.imageSmoothingEnabled = false;
      entry = { key: '', canvas, ctx: pctx };
      this.castlePlaques.set(t.id, entry);
    }

    if (entry.key === key) {
      return entry.canvas;
    }
    entry.key = key;

    const pctx = entry.ctx;
    const ox = 2;
    const oy = 2;
    const centerRelX = Math.round(plateW / 2) + ox;

    // Warm dark-walnut & antique-gold beveled plaque frame harmonizing with 2.5D castles & royal HUD
    pctx.fillStyle = '#120d0a';
    pctx.fillRect(0, 0, plateW + 4, plateH + 4);
    pctx.fillStyle = isSelected ? '#fde047' : isThreatened ? '#f87171' : '#b8883e';
    pctx.fillRect(1, 1, plateW + 2, plateH + 2);
    // Crisp faction color accent pip along top edge of plaque
    pctx.fillStyle = isSelected ? '#fef08a' : glowColor;
    pctx.fillRect(ox + 2, 1, plateW - 4, 1);
    pctx.fillStyle = '#111a2b';
    pctx.fillRect(ox, oy, plateW, plateH);
    // Subtle corner gold rivets
    pctx.fillStyle = isSelected ? '#fef08a' : '#e4b456';
    pctx.fillRect(1, 1, 2, 2);
    pctx.fillRect(plateW + 1, 1, 2, 2);
    pctx.fillRect(1, plateH + 1, 2, 2);
    pctx.fillRect(plateW + 1, plateH + 1, 2, 2);

    // Tiny pixel sword icon next to Military
    pctx.fillStyle = '#f87171';
    pctx.fillRect(ox + 6, oy + 11, 2, 2);
    pctx.fillRect(ox + 8, oy + 9, 2, 2);
    pctx.fillRect(ox + 10, oy + 7, 2, 2);
    pctx.fillRect(ox + 12, oy + 5, 2, 2);
    pctx.fillStyle = '#e2e8f0';
    pctx.fillRect(ox + 7, oy + 12, 2, 2);

    // Military Count (bold bright white, masked as ? under Fog of War)
    pctx.direction = 'ltr';
    pctx.font = '700 12px "JetBrains Mono", monospace';
    pctx.textAlign = 'center';
    pctx.textBaseline = 'middle';
    pctx.fillStyle = isScouted ? '#ffffff' : '#94a3b8';
    pctx.fillText(isScouted ? `${mil}` : '?', centerRelX - 13, oy + 10);

    // Pixel divider
    pctx.fillStyle = '#293852';
    pctx.fillRect(centerRelX + 2, oy + 3, 2, 13);

    // Tiny pixel helmet/person icon next to Manpower
    pctx.fillStyle = '#d6b472';
    pctx.fillRect(centerRelX + 9, oy + 6, 4, 4);
    pctx.fillRect(centerRelX + 7, oy + 11, 8, 4);

    // Manpower Count
    pctx.font = '500 11px "JetBrains Mono", monospace';
    pctx.fillStyle = isScouted ? '#cbd5e1' : '#94a3b8';
    pctx.fillText(isScouted ? `${mp}` : '?', centerRelX + 28, oy + 10);

    // Crisp Pixel Manpower Progress Strip along bottom of plaque
    pctx.fillStyle = '#1e293b';
    pctx.fillRect(ox + 2, oy + plateH - 4, plateW - 4, 3);
    if (isScouted) {
      pctx.fillStyle = t.hasBarracks ? '#fbbf24' : glowColor;
      pctx.fillRect(ox + 2, oy + plateH - 4, barW, 3);
    }

    return entry.canvas;
  }

  private getTroopBadgeCanvas(
    owner: number,
    isNaval: boolean,
    isElite: boolean,
    countInt: number,
    borderColor: string,
    fillColor: string
  ): HTMLCanvasElement {
    const key = `${owner}|${isNaval ? 1 : 0}|${isElite ? 1 : 0}|${countInt}`;
    let canvas = this.troopBadges.get(key);
    if (canvas) return canvas;

    if (this.troopBadges.size > 256) {
      this.troopBadges.clear();
    }

    const countText = `${countInt}`;
    const badgeW = Math.max(26, countText.length * 8 + 12);
    const badgeH = 15;
    const pointerH = 5;
    canvas = document.createElement('canvas');
    canvas.width = badgeW + 6;
    canvas.height = badgeH + pointerH + 4;
    const bctx = canvas.getContext('2d')!;
    bctx.imageSmoothingEnabled = false;

    const midX = Math.round((badgeW + 6) * 0.5);

    // Distinct heraldic marching pennant silhouette (pointed bottom tip & flagpole trim)
    bctx.fillStyle = '#090e18';
    bctx.beginPath();
    bctx.moveTo(0, 0);
    bctx.lineTo(badgeW + 6, 0);
    bctx.lineTo(badgeW + 6, badgeH + 3);
    bctx.lineTo(midX + 4, badgeH + 3);
    bctx.lineTo(midX, badgeH + pointerH + 3);
    bctx.lineTo(midX - 4, badgeH + 3);
    bctx.lineTo(0, badgeH + 3);
    bctx.closePath();
    bctx.fill();

    // Inner bright heraldic trim
    bctx.fillStyle = borderColor;
    bctx.beginPath();
    bctx.moveTo(1, 1);
    bctx.lineTo(badgeW + 5, 1);
    bctx.lineTo(badgeW + 5, badgeH + 2);
    bctx.lineTo(midX + 3, badgeH + 2);
    bctx.lineTo(midX, badgeH + pointerH + 1);
    bctx.lineTo(midX - 3, badgeH + 2);
    bctx.lineTo(1, badgeH + 2);
    bctx.closePath();
    bctx.fill();

    // Faction cloth body + top highlight & left golden spearhead stud
    bctx.fillStyle = fillColor;
    bctx.fillRect(2, 2, badgeW + 2, badgeH - 1);
    bctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    bctx.fillRect(2, 2, badgeW + 2, 2);
    bctx.fillStyle = isElite ? '#fde047' : isNaval ? '#bae6fd' : '#f5d08a';
    bctx.fillRect(2, 2, 2, badgeH - 1);

    bctx.fillStyle = '#ffffff';
    bctx.direction = 'ltr';
    bctx.font = '700 10px "JetBrains Mono", monospace';
    bctx.textAlign = 'center';
    bctx.textBaseline = 'middle';
    bctx.fillText(countText, 3 + badgeW * 0.5, 2 + badgeH * 0.5);

    this.troopBadges.set(key, canvas);
    return canvas;
  }

  /** Renders an animated 16-bit pixel-art marching soldier squad (2–4 animated warriors + marching dust + count badge) */
  private drawPixelSoldierSquad(
    ctx: CanvasRenderingContext2D,
    tr: GameSimulation['troops'][number],
    blitzBoost: boolean,
    musicSync: MusicSyncState = NEUTRAL_MUSIC_SYNC
  ) {
    const faction = FACTIONS[tr.owner];
    const sprites = this.atlas.getFaction(tr.owner);

    const cx = Math.round(tr.x);
    const cy = Math.round(tr.y);
    const animSpeed = blitzBoost ? 18 : 11;
    const frameIdx = Math.floor(this.marchAnimTime * animSpeed + tr.id * 1.7) % 4;
    const beatStepLift =
      musicSync.active && musicSync.bassEnergy > 0.28 && musicSync.beatPulse > 0.56 ? -1 : 0;

    const offsets: Array<{ ox: number; oy: number; elite: boolean; phase: number }> =
      tr.count >= 28 || tr.isElite
        ? [
            { ox: -10, oy: -5, elite: false, phase: 1 },
            { ox: 10, oy: -4, elite: false, phase: 0 },
            { ox: -7, oy: 7, elite: false, phase: 0 },
            { ox: 3, oy: 2, elite: true, phase: 1 },
          ]
        : tr.count >= 14
          ? [
              { ox: -9, oy: -4, elite: false, phase: 1 },
              { ox: 9, oy: -2, elite: false, phase: 0 },
              { ox: 0, oy: 5, elite: false, phase: 1 },
            ]
          : [
              { ox: -7, oy: -2, elite: false, phase: 0 },
              { ox: 7, oy: 3, elite: false, phase: 1 },
            ];

    const trailDir = tr.facingLeft ? 1 : -1;

    // Subtle marching dust pixel specks behind army boots (brighter & longer trail on kick surges)
    const dustPhase = Math.floor(this.marchAnimTime * 10 + tr.id) % 3;
    ctx.fillStyle =
      musicSync.troopSpeedScale > 1.15 ? 'rgba(244, 232, 200, 0.56)' : 'rgba(229, 214, 179, 0.38)';
    ctx.fillRect(cx + trailDir * (12 + dustPhase * 3), cy + 8, 3, 3);
    ctx.fillRect(cx + trailDir * (16 + ((dustPhase + 1) % 3) * 3), cy + 5, 2, 2);
    if (musicSync.troopSpeedScale > 1.18) {
      ctx.fillRect(cx + trailDir * (20 + dustPhase * 2), cy + 7, 2, 2);
    }

    // Speed-line pixel trail during Blitz Commander Power
    if (blitzBoost) {
      ctx.fillStyle = 'rgba(125, 211, 252, 0.78)';
      ctx.fillRect(cx + trailDir * 16, cy - 6, 10, 2);
      ctx.fillRect(cx + trailDir * 19, cy + 2, 12, 2);
      ctx.fillRect(cx + trailDir * 14, cy + 8, 8, 2);
    }

    // Draw each animated 4-frame walk pixel warrior in formation (pre-flipped sprites avoid save/scale/restore per unit)
    for (const unit of offsets) {
      const walkIdx = (frameIdx + unit.phase) % 4;
      const spr = unit.elite
        ? tr.facingLeft
          ? sprites.eliteWalkLeft[walkIdx]
          : sprites.eliteWalk[walkIdx]
        : tr.facingLeft
          ? sprites.soldierWalkLeft[walkIdx]
          : sprites.soldierWalk[walkIdx];

      const scale = 1.65;
      const dw = Math.round(spr.width * scale);
      const dh = Math.round(spr.height * scale);
      const ux = Math.round(cx + unit.ox);
      const uy = Math.round(cy + unit.oy + (unit.phase === 0 ? beatStepLift : 0));

      ctx.fillStyle = 'rgba(9, 13, 22, 0.52)';
      ctx.fillRect(ux - 6, uy + Math.round(dh * 0.34), 12, 3);

      ctx.drawImage(spr, ux - Math.round(dw * 0.5), uy - Math.round(dh * 0.55), dw, dh);
    }

    // Crisp cached Pixel Troop Count Plate floating directly above the squad
    const badgeCanvas = this.getTroopBadgeCanvas(
      tr.owner,
      false,
      tr.isElite,
      Math.floor(tr.count),
      tr.isElite ? '#fde047' : faction.borderGlow,
      faction.color
    );
    ctx.drawImage(badgeCanvas, cx - Math.round(badgeCanvas.width * 0.5), cy - 28);
  }

  /** Renders 6-frame gradual death collapse & lingering fallen soldiers on border roads */
  private drawFallenSoldiers(ctx: CanvasRenderingContext2D) {
    const scale = 1.65;
    for (const f of this.fallenSoldiers) {
      if (!f.active) continue;
      const sprites = this.atlas.getFaction(f.owner);
      const collapseProgress = Math.min(1, f.life / 0.85);
      const deathIdx = Math.min(5, Math.floor(collapseProgress * 6));
      const spr = f.isElite
        ? f.facingLeft
          ? sprites.eliteDeathLeft[deathIdx]
          : sprites.eliteDeath[deathIdx]
        : f.facingLeft
          ? sprites.soldierDeathLeft[deathIdx]
          : sprites.soldierDeath[deathIdx];

      const fadeProgress = f.life > 1.7 ? (f.life - 1.7) / (f.maxLife - 1.7) : 0;
      const alpha = Math.max(0, 1 - fadeProgress) * 0.92;
      const dw = Math.round(spr.width * scale);
      const dh = Math.round(spr.height * scale);

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.drawImage(spr, Math.round(f.x - dw * 0.5), Math.round(f.y - dh * 0.5), dw, dh);
      ctx.restore();
    }
  }

  /** Renders two opposing pixel-art squads locked in a 6-frame attack duel on the border road */
  private drawRoadSkirmish(ctx: CanvasRenderingContext2D, sk: RoadSkirmish) {
    const cx = Math.round(sk.x);
    const cy = Math.round(sk.y);
    const dirA = sk.facingLeftA ? -1 : 1;
    const scale = 1.65;

    const drawSide = (
      side: RoadSkirmish['sideA'],
      facingLeft: boolean,
      sideDir: number
    ) => {
      const sprites = this.atlas.getFaction(side.owner);
      const hasCaptain = side.count >= 28 || side.isElite;
      const visCount = Math.min(4, Math.max(1, Math.ceil(side.count / 10)));
      const slots = [
        { ox: -13 * sideDir, oy: -4, elite: hasCaptain, phase: 0 },
        { ox: -13 * sideDir, oy: 7, elite: false, phase: 2 },
        { ox: -25 * sideDir, oy: -2, elite: false, phase: 4 },
        { ox: -24 * sideDir, oy: 9, elite: false, phase: 1 },
      ];

      for (let i = 0; i < visCount; i++) {
        const slot = slots[i];
        const atkFloat = (this.marchAnimTime * 9.5 + slot.phase + sk.id * 0.7) % 6;
        const atkIdx = Math.floor(atkFloat);
        const isHit = i === 0 && side.hitFlashTimer > 0;
        const spr = isHit
          ? slot.elite
            ? facingLeft
              ? sprites.eliteFlashLeft
              : sprites.eliteFlash
            : facingLeft
              ? sprites.soldierFlashLeft
              : sprites.soldierFlash
          : slot.elite
            ? facingLeft
              ? sprites.eliteAtkLeft[atkIdx]
              : sprites.eliteAtk[atkIdx]
            : facingLeft
              ? sprites.soldierAtkLeft[atkIdx]
              : sprites.soldierAtk[atkIdx];

        const lunge = atkIdx === 3 ? sideDir * 3 : atkIdx === 2 ? sideDir * 1.5 : 0;
        const ux = Math.round(cx + slot.ox + lunge);
        const uy = Math.round(cy + slot.oy);
        const dw = Math.round(spr.width * scale);
        const dh = Math.round(spr.height * scale);

        ctx.fillStyle = 'rgba(9, 13, 22, 0.52)';
        ctx.fillRect(ux - 6, uy + Math.round(dh * 0.34), 12, 3);
        ctx.drawImage(spr, ux - Math.round(dw * 0.5), uy - Math.round(dh * 0.55), dw, dh);
      }
    };

    drawSide(sk.sideA, sk.facingLeftA, dirA);
    drawSide(sk.sideB, !sk.facingLeftA, -dirA);

    // Compact 16-bit skirmish clash plate with tug-of-war bar
    const countA = Math.max(0, Math.floor(sk.sideA.count));
    const countB = Math.max(0, Math.floor(sk.sideB.count));
    const total = Math.max(1, countA + countB);
    const fA = FACTIONS[sk.sideA.owner];
    const fB = FACTIONS[sk.sideB.owner];
    const pw = 56;
    const ph = 18;
    const px = cx - Math.round(pw * 0.5);
    const py = cy - 34;

    ctx.save();
    ctx.fillStyle = 'rgba(11, 16, 26, 0.92)';
    ctx.fillRect(px, py, pw, ph);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px, py, pw, ph);

    ctx.font = 'bold 10px "Vazirmatn", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = fA.borderGlow;
    ctx.fillText(String(countA), cx - 15, py + 6.5);
    ctx.fillStyle = '#fde047';
    ctx.fillText('⚔', cx, py + 7);
    ctx.fillStyle = fB.borderGlow;
    ctx.fillText(String(countB), cx + 15, py + 6.5);

    const barW = pw - 8;
    const barX = px + 4;
    const barY = py + 12;
    ctx.fillStyle = fB.color;
    ctx.fillRect(barX, barY, barW, 3);
    ctx.fillStyle = fA.color;
    ctx.fillRect(barX, barY, Math.round(barW * (countA / total)), 3);
    ctx.restore();
  }

  /** Renders an animated 16-bit pixel-art medieval warship for Naval Raids */
  private drawPixelWarship(
    ctx: CanvasRenderingContext2D,
    tr: GameSimulation['troops'][number],
    blitzBoost: boolean,
    musicSync: MusicSyncState = NEUTRAL_MUSIC_SYNC
  ) {
    const faction = FACTIONS[tr.owner];
    const sprites = this.atlas.getFaction(tr.owner);
    const cx = Math.round(tr.x);
    const waveLift = musicSync.active && musicSync.beatPulse > 0.58 ? -1 : 0;
    const cy = Math.round(tr.y + waveLift);
    const animSpeed = blitzBoost ? 10 : 5;
    const useA = Math.floor(this.marchAnimTime * animSpeed + tr.id * 1.3) % 2 === 0;
    const spr = tr.isElite
      ? tr.facingLeft
        ? useA
          ? sprites.eliteShipALeft
          : sprites.eliteShipBLeft
        : useA
          ? sprites.eliteShipA
          : sprites.eliteShipB
      : tr.facingLeft
        ? useA
          ? sprites.shipALeft
          : sprites.shipBLeft
        : useA
          ? sprites.shipA
          : sprites.shipB;

    const scale = 2.0;
    const dw = Math.round(spr.width * scale);
    const dh = Math.round(spr.height * scale);

    const trailDir = tr.facingLeft ? 1 : -1;
    ctx.fillStyle = 'rgba(186, 230, 253, 0.65)';
    ctx.fillRect(cx + trailDir * 14, cy + 7, 8, 2);
    ctx.fillRect(cx + trailDir * 20, cy + 10, 6, 2);

    ctx.drawImage(spr, cx - Math.round(dw * 0.5), cy - Math.round(dh * 0.6), dw, dh);

    const badgeCanvas = this.getTroopBadgeCanvas(
      tr.owner,
      true,
      tr.isElite,
      Math.floor(tr.count),
      '#38bdf8',
      faction.color
    );
    ctx.drawImage(badgeCanvas, cx - Math.round(badgeCanvas.width * 0.5), cy - 30);
  }

  private drawPixelRings(ctx: CanvasRenderingContext2D) {
    ctx.save();
    for (const r of this.vfx.rings) {
      if (!r.active) continue;
      const t = Math.min(1, r.life / r.maxLife);
      const easeOut = 1 - (1 - t) * (1 - t);
      const rad = Math.round(r.startRadius + (r.maxRadius - r.startRadius) * easeOut);
      const alpha = Math.max(0, 1 - t * t);
      const rx = Math.round(r.x);
      const ry = Math.round(r.y);

      if (r.kind === 'dispatch') {
        // Directional pixel wave & marching chevron surging along dispatch vector
        const tipX = Math.round(rx + r.dx * rad);
        const tipY = Math.round(ry + r.dy * rad);
        const perpX = -r.dy;
        const perpY = r.dx;

        ctx.globalAlpha = alpha * 0.85;
        ctx.fillStyle = '#090e18';
        ctx.fillRect(tipX - 3, tipY - 3, 6, 6);
        ctx.fillStyle = r.color;
        ctx.fillRect(tipX - 2, tipY - 2, 4, 4);

        // Two chevron wings trailing behind the leading tip
        for (const side of [-1, 1]) {
          const wx = Math.round(tipX - r.dx * 5 + perpX * side * 5);
          const wy = Math.round(tipY - r.dy * 5 + perpY * side * 5);
          ctx.fillStyle = '#090e18';
          ctx.fillRect(wx - 2, wy - 2, 5, 5);
          ctx.fillStyle = r.color;
          ctx.fillRect(wx - 1, wy - 1, 3, 3);
        }

        // Subtle gate muster square ripple
        ctx.globalAlpha = alpha * 0.45;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = r.lineWidth;
        const gateR = Math.round(rad * 0.65);
        ctx.strokeRect(rx - gateR, ry - Math.round(gateR * 0.75), gateR * 2, Math.round(gateR * 1.5));
      } else {
        // Stepped 16-bit impact / shield-block / capture shockwave ring
        const halfW = rad;
        const halfH = Math.round(rad * 0.78);

        ctx.globalAlpha = alpha * 0.55;
        ctx.strokeStyle = '#090e18';
        ctx.lineWidth = r.lineWidth + 2;
        ctx.strokeRect(rx - halfW, ry - halfH, halfW * 2, halfH * 2);

        ctx.globalAlpha = alpha * 0.92;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = r.lineWidth;
        ctx.strokeRect(rx - halfW, ry - halfH, halfW * 2, halfH * 2);
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  private drawParticles(ctx: CanvasRenderingContext2D) {
    ctx.save();
    for (const p of this.vfx.particles) {
      if (!p.active) continue;
      const progress = Math.min(1, p.life / p.maxLife);
      const alpha = Math.max(0, 1 - progress * progress);
      const px = Math.round(p.x);
      const py = Math.round(p.y);
      const s = Math.round(p.size);

      if (p.kind === 'spark') {
        // High-speed directional sword/muster spark with bright head & hot tail
        ctx.globalAlpha = alpha;
        const speed = Math.hypot(p.vx, p.vy) || 1;
        const tx = Math.round(px - (p.vx / speed) * (s + 2));
        const ty = Math.round(py - (p.vy / speed) * (s + 2));
        ctx.fillStyle = p.secondaryColor;
        ctx.fillRect(tx, ty, Math.max(2, s - 1), Math.max(2, s - 1));
        ctx.fillStyle = '#090e18';
        ctx.fillRect(px - 1, py - 1, s + 2, s + 2);
        ctx.fillStyle = progress < 0.45 ? p.color : p.secondaryColor;
        ctx.fillRect(px, py, s, s);
      } else if (p.kind === 'dust') {
        // Expanding pixel boot-dust / siege smoke cloud
        const puffSize = s + (progress > 0.45 ? 2 : progress > 0.2 ? 1 : 0);
        const half = Math.floor(puffSize * 0.5);
        ctx.globalAlpha = alpha * 0.72;
        ctx.fillStyle = progress > 0.55 ? p.secondaryColor : p.color;
        ctx.fillRect(px - half, py - half, puffSize, puffSize);
        if (puffSize >= 4) {
          ctx.globalAlpha = alpha * 0.42;
          ctx.fillRect(px - half - 1, py - half + 1, puffSize + 2, puffSize - 2);
        }
      } else if (p.kind === 'debris') {
        // Outlined tumbling castle masonry stone chunk
        ctx.globalAlpha = Math.min(1, alpha * 1.25);
        ctx.fillStyle = '#090e18';
        ctx.fillRect(px - 1, py - 1, s + 2, s + 2);
        ctx.fillStyle = p.color;
        ctx.fillRect(px, py, s, s);
        if (s >= 3) {
          ctx.fillStyle = p.secondaryColor;
          ctx.fillRect(px + s - 1, py + s - 1, 1, 1);
        }
      } else if (p.kind === 'ember') {
        // Glowing drifting ember pixel
        ctx.globalAlpha = alpha * 0.95;
        ctx.fillStyle = progress < 0.5 ? p.color : p.secondaryColor;
        ctx.fillRect(px, py, s, s);
      } else {
        // Crisp 16-bit '+' diamond glint sparkle
        ctx.globalAlpha = alpha;
        const arm = Math.max(2, s);
        ctx.fillStyle = p.secondaryColor;
        ctx.fillRect(px - arm, py, arm * 2 + 1, 1);
        ctx.fillRect(px, py - arm, 1, arm * 2 + 1);
        ctx.fillStyle = p.color;
        ctx.fillRect(px - 1, py - 1, 3, 3);
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  private drawFloatingTexts(ctx: CanvasRenderingContext2D) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 12px "Vazirmatn", sans-serif';
    for (const f of this.texts) {
      if (!f.active) continue;
      const alpha = Math.max(0, 1 - Math.pow(f.life / f.maxLife, 1.8));
      ctx.direction = /^[+-]\d/.test(f.text) ? 'ltr' : 'rtl';
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 3;
      ctx.strokeStyle = 'rgba(9, 14, 24, 0.95)';
      ctx.strokeText(f.text, Math.round(f.x), Math.round(f.y));
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, Math.round(f.x), Math.round(f.y));
    }
    ctx.restore();
  }
}
