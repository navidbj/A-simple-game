export type FactionId = -1 | 0 | 1 | 2 | 3 | 4 | 5;

export type BuildingType = 'barracks' | 'tower' | 'mine' | 'forge' | 'port';

export type BuildingLevel = 0 | 1 | 2 | 3;

export type BiomeType = 'plain' | 'forest' | 'mountain' | 'fertile';

export type PowerType = 'mobilize' | 'blitz' | 'shield';

export type Difficulty = 'normal' | 'hard' | 'master';

export type MapPreset = 'continent' | 'archipelago' | 'strait' | 'middle_east';

export type GameMode = 'classic' | 'king_of_the_hill';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type GameOutcome = 'none' | 'victory' | 'defeat';

export type AIPersonality = 'expander' | 'fortifier' | 'aggressor' | 'opportunist' | 'balanced';

export interface FactionConfig {
  id: Exclude<FactionId, -1>;
  name: string;
  shortName: string;
  color: string;
  landFill: string;
  landShade: string;
  borderGlow: string;
  bannerLight: string;
  isPlayer: boolean;
  personality?: AIPersonality;
}

export interface BuildingConfig {
  type: BuildingType;
  name: string;
  shortEffect: string;
  description: string;
  cost: number;
  levelCosts: readonly [number, number, number];
  levelNames: readonly [string, string, string];
  levelEffects: readonly [string, string, string];
  hotkey: string;
}

export interface BiomeConfig {
  type: BiomeType;
  name: string;
  shortBonus: string;
  manpowerGrowthMult: number;
  defenseDamageMult: number;
}

export interface PowerConfig {
  type: PowerType;
  name: string;
  shortEffect: string;
  cooldown: number;
  duration: number;
  hotkey: string;
  requiresSelectedOwnCastle: boolean;
}

export type MapPropKind =
  | 'tree'
  | 'pine'
  | 'cypress'
  | 'palm'
  | 'mountain'
  | 'wheat'
  | 'windmill'
  | 'ruin'
  | 'village'
  | 'oasis';

export interface MapProp {
  kind: MapPropKind;
  x: number;
  y: number;
  variant: number;
  territoryId: number;
}

export interface OceanFeature {
  kind: 'sea_rock' | 'reef' | 'ship_ambient' | 'sea_creature';
  x: number;
  y: number;
  phase: number;
  scale: number;
  dir: number;
  route?: Array<{ x: number; y: number }>;
}

export interface CoastSurfPoint {
  x: number;
  y: number;
  nx: number;
  ny: number;
  phase: number;
}

export interface Territory {
  id: number;
  name: string;
  biome: BiomeType;
  x: number;
  y: number;
  owner: FactionId;
  manpower: number;
  military: number;
  hasBarracks: boolean;
  hasTower: boolean;
  hasMine: boolean;
  hasForge: boolean;
  hasPort: boolean;
  buildingLevels: Record<BuildingType, BuildingLevel>;
  isCoastal: boolean;
  isSacredCitadel: boolean;
  coastPoint: { x: number; y: number } | null;
  neighbors: number[];
  bridgeNeighbors: number[];
  borderCrossings: Record<number, { x: number; y: number }>;
  hitFlash: number;
  capturePulse: number;
  towerFireTimer: number;
  shieldTimer: number;
  /** Target friendly neighbor id for Auto-Supply reinforcement line, or null */
  supplyTargetId: number | null;
  supplyTimer: number;
}

export interface TroopGroup {
  id: number;
  fromId: number;
  toId: number;
  startX: number;
  startY: number;
  viaX: number;
  viaY: number;
  targetX: number;
  targetY: number;
  x: number;
  y: number;
  facingLeft: boolean;
  progress: number;
  speed: number;
  count: number;
  owner: Exclude<FactionId, -1>;
  attackMultiplier: number;
  isElite: boolean;
  isNaval: boolean;
}

export interface RoadSkirmishSide {
  owner: Exclude<FactionId, -1>;
  fromId: number;
  toId: number;
  count: number;
  exactCount: number;
  initialCount: number;
  attackMultiplier: number;
  isElite: boolean;
  hitFlashTimer: number;
}

export interface RoadSkirmish {
  id: number;
  nodeA: number;
  nodeB: number;
  progressAB: number;
  startX: number;
  startY: number;
  viaX: number;
  viaY: number;
  targetX: number;
  targetY: number;
  x: number;
  y: number;
  facingLeftA: boolean;
  elapsed: number;
  sparkTimer: number;
  sideA: RoadSkirmishSide;
  sideB: RoadSkirmishSide;
}

export interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  text: string;
  color: string;
}

export interface MapGridData {
  width: number;
  height: number;
  step: number;
  cols: number;
  rows: number;
  /** -1 = ocean water, 0..N-1 = territory id */
  cells: Int16Array;
  /** Elevation / coastal distance value 0..255 for pixel cartography */
  elevation: Uint8Array;
  /** 0 = dry land/ocean, 1 = river stream, 2 = wide estuary/river */
  riverMask: Uint8Array;
  /** Animated sparkle points along procedural rivers */
  riverSparkles: Array<{ x: number; y: number; phase: number }>;
  /** Shoreline surf crest anchors for animated wave foam */
  coastSurf: CoastSurfPoint[];
  /** Living ocean decorations (sea stacks, coral reefs, merchant boats, sea life) */
  oceanFeatures: OceanFeature[];
  /** Procedural pixel biome props (trees, cypress, palms, windmills, ruins, villages, peaks, wheat) */
  props: MapProp[];
  seed: number;
  preset: MapPreset;
}

export interface SimEvent {
  type:
    | 'dispatch'
    | 'build'
    | 'power'
    | 'reinforce'
    | 'clash'
    | 'skirmish_start'
    | 'skirmish_casualty'
    | 'skirmish_end'
    | 'capture'
    | 'tower_block'
    | 'supply_set'
    | 'supply_clear'
    | 'victory'
    | 'defeat';
  x: number;
  y: number;
  fromX?: number;
  fromY?: number;
  toX?: number;
  toY?: number;
  owner: FactionId;
  previousOwner?: FactionId;
  territoryId?: number;
  targetId?: number;
  territoryName?: string;
  targetName?: string;
  amount?: number;
  isElite?: boolean;
  isNaval?: boolean;
  building?: BuildingType;
  buildingLevel?: BuildingLevel;
  power?: PowerType;
  capturedByPlayer?: boolean;
}

export interface TimelapseSnapshot {
  elapsed: number;
  owners: FactionId[];
}

export interface BattleLogEntry {
  id: number;
  timeText: string;
  text: string;
  tone: 'capture_player' | 'capture_enemy' | 'build' | 'power' | 'supply' | 'alert';
  accentColor: string;
}

export interface MatchStats {
  elapsedSeconds: number;
  territoriesCaptured: number;
  buildingsConstructed: number;
  battlesWon: number;
  troopsDispatched: number;
}

export interface CommanderPowersState {
  cooldowns: Record<PowerType, number>;
  blitzTimer: number;
}

export interface DragAimState {
  active: boolean;
  originId: number;
  currentX: number;
  currentY: number;
  hoverTargetId: number | null;
  isValidTarget: boolean;
  isFriendlyTarget: boolean;
  isNavalTarget: boolean;
}

export interface GameSimulation {
  seed: number;
  preset: MapPreset;
  mode: GameMode;
  difficulty: Difficulty;
  map: MapGridData;
  territories: Territory[];
  sacredCitadelId: number | null;
  kingHoldTimes: number[];
  kothWinnerId: Exclude<FactionId, -1> | null;
  troops: TroopGroup[];
  nextTroopId: number;
  skirmishes: RoadSkirmish[];
  nextSkirmishId: number;
  aiTimer: number;
  outcome: GameOutcome;
  stats: MatchStats;
  powers: CommanderPowersState;
  mapDirty: boolean;
  hitstopTimer: number;
  shakeTrauma: number;
  timelapse: TimelapseSnapshot[];
  timelapseTimer: number;
}

export interface FactionPowerEntry {
  id: Exclude<FactionId, -1>;
  name: string;
  color: string;
  territories: number;
  totalMilitary: number | null;
}

export interface MusicSyncState {
  active: boolean;
  energy: number;
  bassEnergy: number;
  beatPhase: number;
  beatPulse: number;
  tempoScale: number;
  troopSpeedScale: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  outcome: GameOutcome;
  difficulty: Difficulty;
  mapPreset: MapPreset;
  mode: GameMode;
  globalVision: boolean;
  sacredCitadelId: number | null;
  sacredHolderId: FactionId;
  kingHoldTimes: number[];
  kothTargetSeconds: number;
  kothWinnerId: Exclude<FactionId, -1> | null;
  sendRatio: number;
  selectedId: number | null;
  selectedTerritory: {
    id: number;
    name: string;
    biome: BiomeType;
    owner: FactionId;
    isScouted: boolean;
    isSacredCitadel: boolean;
    manpower: number;
    maxManpower: number;
    military: number;
    manpowerRate: number;
    conversionRate: number;
    hasBarracks: boolean;
    hasTower: boolean;
    hasMine: boolean;
    hasForge: boolean;
    hasPort: boolean;
    buildingLevels: Record<BuildingType, BuildingLevel>;
    isCoastal: boolean;
    shieldTimer: number;
    neighborCount: number;
    friendlyNeighborCount: number;
    supplyTargetId: number | null;
    supplyTargetName: string | null;
  } | null;
  powers: {
    cooldowns: Record<PowerType, number>;
    blitzTimer: number;
  };
  playerTerritories: number;
  totalTerritories: number;
  playerMilitary: number;
  playerManpower: number;
  elapsedSeconds: number;
  factionPowers: FactionPowerEntry[];
  stats: MatchStats;
  mapSeed: number;
}
