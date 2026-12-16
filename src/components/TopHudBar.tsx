import { memo, useEffect, useRef, useState } from 'react';
import { FACTIONS } from '../game/constants';
import type { FactionPowerEntry, HudSnapshot } from '../game/types';
import { KeyboardIcon, LogScrollIcon, MapDiceIcon, MusicNoteIcon } from './GameIcons';
import {
  BalanceBarGemCap,
  GoldCoinStackIcon,
  GoldPeopleIcon,
  OrnateCornerFlourish,
  RoyalTerritoryCrest,
  RoyalTitleCrown,
  RoyalWingedCrest,
  WoodGearIcon,
  WoodMenuIcon,
  WoodPauseIcon,
  WoodSpeakerIcon,
} from './HudOrnaments';

interface TopHudBarProps {
  hud: HudSnapshot;
  compact: boolean;
  muted: boolean;
  musicMuted: boolean;
  musicVolume: number;
  sfxVolume: number;
  zoomLevel: number;
  battleLogOpen: boolean;
  gameSpeed: number;
  onCycleSpeed: () => void;
  onOpenShortcuts: () => void;
  onNewMap: () => void;
  onToggleMusic: () => void;
  onToggleMute: () => void;
  onChangeMusicVolume: (volume: number) => void;
  onChangeSfxVolume: (volume: number) => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onTogglePause: () => void;
  onToggleBattleLog: () => void;
}

function formatClock(sec: number): string {
  const total = Math.max(0, Math.floor(sec));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const TopHudBar = memo(function TopHudBar({
  hud,
  compact,
  muted,
  musicMuted,
  musicVolume,
  sfxVolume,
  zoomLevel,
  battleLogOpen,
  gameSpeed,
  onCycleSpeed,
  onOpenShortcuts,
  onNewMap,
  onToggleMusic,
  onToggleMute,
  onChangeMusicVolume,
  onChangeSfxVolume,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onTogglePause,
  onToggleBattleLog,
}: TopHudBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [soundMenuOpen, setSoundMenuOpen] = useState(false);
  const [hoveredFaction, setHoveredFaction] = useState<FactionPowerEntry | null>(null);
  const menuWrapRef = useRef<HTMLDivElement | null>(null);
  const totalTerr = Math.max(1, hud.totalTerritories);
  const speedLabel = gameSpeed === 1.5 ? '1.5×' : `${gameSpeed}×`;

  useEffect(() => {
    if (!menuOpen && !soundMenuOpen) return;
    const handlePointerDown = (e: PointerEvent) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setSoundMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setMenuOpen(false);
        setSoundMenuOpen(false);
      }
    };
    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKey, true);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKey, true);
    };
  }, [menuOpen, soundMenuOpen]);

  const btnSize = compact ? 'w-8 h-8' : 'w-10 h-10';
  const iconSize = compact ? 'w-4 h-4' : 'w-[18px] h-[18px]';

  return (
    <header
      className={`absolute top-0 inset-x-0 z-30 pointer-events-none select-none ${
        compact ? 'pt-1 px-2' : 'pt-2 px-3 lg:px-9 xl:px-11'
      }`}
      style={{
        paddingLeft: compact ? 'max(8px, env(safe-area-inset-left))' : undefined,
        paddingRight: compact ? 'max(8px, env(safe-area-inset-right))' : undefined,
      }}
    >
      <div className="w-full flex items-start justify-between gap-2 lg:gap-4">
        {/* RIGHT ZONE (first child in RTL): Territory Counter + Navy-Gold Stat Badge + Walnut Zoom Tray */}
        <div className="pointer-events-auto flex items-start gap-2 shrink-0">
          <div className="flex flex-col items-start">
            <div
              className={`hud-pixel-outline flex items-center gap-1.5 font-black text-[#fffbeb] leading-none ${
                compact ? 'text-xs mb-0.5' : 'text-sm lg:text-base mb-1'
              }`}
            >
              <RoyalTerritoryCrest className={compact ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4 shrink-0'} />
              <span>قلمرو</span>
              <span className="font-num text-[#fef08a]">
                {hud.playerTerritories}
                <span className="text-[#e2e8f0]/85 font-bold">/{hud.totalTerritories}</span>
              </span>
            </div>

            {/* Navy-Gold Recessed Empire Resource Plaque matching reference */}
            <div className="relative hud-stone-inset rounded-sm px-2.5 py-1 flex items-center gap-3">
              <div
                className="flex items-center gap-1.5"
                title="کل نیروی انسانی ذخیره در قلعه‌های شما"
                aria-label={`کل نیروی انسانی ذخیره: ${hud.playerManpower}`}
              >
                <GoldPeopleIcon className={compact ? 'w-4 h-4 shrink-0' : 'w-5 h-5 shrink-0'} />
                <div className="flex flex-col items-start leading-none">
                  <span
                    className={`font-num font-black text-[#fffbeb] ${
                      compact ? 'text-xs' : 'text-sm lg:text-[15px]'
                    }`}
                  >
                    {hud.playerManpower}
                  </span>
                  {!compact && (
                    <span className="text-[9px] text-[#cbd5e1] font-bold mt-0.5">انسانی</span>
                  )}
                </div>
              </div>

              <span className="w-px h-6 bg-[#c9963e]/40" aria-hidden="true" />

              <div
                className="flex items-center gap-1.5"
                title="کل نیروی نظامی امپراتوری شما"
                aria-label={`کل نیروی نظامی: ${hud.playerMilitary}`}
              >
                <GoldCoinStackIcon className={compact ? 'w-4 h-4 shrink-0' : 'w-5 h-5 shrink-0'} />
                <div className="flex flex-col items-start leading-none">
                  <span
                    className={`font-num font-black text-[#fef08a] ${
                      compact ? 'text-xs' : 'text-sm lg:text-[15px]'
                    }`}
                  >
                    {hud.playerMilitary}
                  </span>
                  {!compact && (
                    <span className="text-[9px] text-[#fde68a]/85 font-bold mt-0.5">نظامی</span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Warm Walnut & Gold Zoom Tray (- 1.0x +) */}
          <div className="relative hud-royal-frame rounded-sm p-1 mt-5 sm:mt-5">
            <div
              dir="ltr"
              className={`hud-wood-tray flex items-center ${
                compact ? 'gap-0.5 p-0.5' : 'gap-1 px-1 py-0.5'
              }`}
            >
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onZoomOut();
                }}
                aria-label="کوچک‌نمایی"
                title="کوچک‌نمایی"
                className={`${
                  compact ? 'w-6 h-6 text-xs' : 'w-7 h-7 text-sm'
                } hud-wood-btn font-black text-[#fde68a] flex items-center justify-center cursor-pointer`}
              >
                −
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onResetZoom();
                }}
                aria-label="بازنشانی زوم"
                title="بازنشانی زوم به ۱×"
                className={`${
                  compact ? 'h-6 px-1 text-[10px]' : 'h-7 px-2 text-xs'
                } hud-wood-btn font-num font-black flex items-center justify-center cursor-pointer ${
                  zoomLevel > 1.05 ? '!border-[#fde047] text-[#fef08a]' : 'text-[#f6e8c8]'
                }`}
              >
                {zoomLevel.toFixed(1)}×
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onZoomIn();
                }}
                aria-label="بزرگ‌نمایی"
                title="بزرگ‌نمایی"
                className={`${
                  compact ? 'w-6 h-6 text-xs' : 'w-7 h-7 text-sm'
                } hud-wood-btn font-black text-[#fde68a] flex items-center justify-center cursor-pointer`}
              >
                +
              </button>
            </div>
          </div>
        </div>

        {/* CENTER ZONE: Royal Winged Crown Banner + Jeweled Glossy Balance Bar + Ornate KOTH Sub-Bar */}
        <div className="pointer-events-auto flex-1 min-w-0 flex flex-col items-center justify-start">
          {/* Top Winged Crimson-Gold Crest Banner */}
          <div className="relative flex items-center justify-center">
            {!compact && (
              <RoyalWingedCrest
                side="left"
                className="w-14 h-8 -ml-3 -mt-1 z-10 drop-shadow-[0_3px_4px_rgba(0,0,0,0.6)]"
              />
            )}

            <div className="relative flex flex-col items-center z-20">
              {/* Royal Crown Perched Directly Above Cartouche */}
              <RoyalTitleCrown
                className={`${
                  compact ? 'w-6 h-2.5 -mb-0.5' : 'w-10 h-4 -mb-1'
                } drop-shadow-[0_2px_4px_rgba(0,0,0,0.75)]`}
              />
              {/* Crimson & Gold Cartouche Banner */}
              <div
                className={`hud-royal-banner rounded-sm flex items-center justify-center gap-2.5 ${
                  compact ? 'px-3 py-0.5' : 'px-5 py-1'
                }`}
              >
                <h1
                  className={`hud-gold-wordmark font-black leading-none whitespace-nowrap ${
                    compact ? 'text-xs' : 'text-base sm:text-lg'
                  }`}
                >
                  فتح قلمرو
                </h1>
                <span
                  className={`font-num font-black text-[#fde68a] bg-[#2a0c09]/80 border border-[#d4a34b]/60 px-1.5 py-0.5 rounded-sm leading-none ${
                    compact ? 'text-[10px]' : 'text-xs'
                  }`}
                  title="زمان سپری‌شده نبرد"
                >
                  {formatClock(hud.elapsedSeconds)}
                </span>
              </div>
            </div>

            {!compact && (
              <RoyalWingedCrest
                side="right"
                className="w-14 h-8 -mr-3 -mt-1 z-10 drop-shadow-[0_3px_4px_rgba(0,0,0,0.6)]"
              />
            )}
          </div>

          {/* Glossy Gem-Capped Territorial Power Balance Bar */}
          <div
            className={`relative w-full ${
              compact ? 'max-w-[250px] -mt-0.5' : 'max-w-[510px] lg:max-w-[540px] -mt-0.5'
            }`}
            aria-label="توازن قدرت کشورها"
            onMouseLeave={() => setHoveredFaction(null)}
          >
            <div className="relative w-full">
              {!compact && (
                <>
                  <BalanceBarGemCap
                    side="left"
                    className="absolute -left-5 top-1/2 -translate-y-1/2 w-8 h-9 z-20 drop-shadow-[0_3px_5px_rgba(0,0,0,0.65)]"
                  />
                  <BalanceBarGemCap
                    side="right"
                    className="absolute -right-5 top-1/2 -translate-y-1/2 w-8 h-9 z-20 drop-shadow-[0_3px_5px_rgba(0,0,0,0.65)]"
                  />
                </>
              )}

              <div className="hud-gem-bar-frame rounded-sm p-[3px]">
                <div
                  className={`relative w-full overflow-hidden bg-[#172234] border border-[#2a1608] flex ${
                    compact ? 'h-2.5' : 'h-[16px]'
                  }`}
                >
                  {hud.factionPowers.map((fp) => {
                    if (fp.territories === 0) return null;
                    const pct = (fp.territories / totalTerr) * 100;
                    const isHovered = hoveredFaction?.id === fp.id;
                    return (
                      <div
                        key={fp.id}
                        onMouseEnter={() => setHoveredFaction(fp)}
                        style={{
                          width: `${pct}%`,
                          backgroundColor: fp.color,
                          boxShadow: isHovered
                            ? 'inset 0 0 0 1.5px #fef08a'
                            : 'inset -1px 0 0 rgba(20, 12, 6, 0.45)',
                        }}
                        title={`${fp.name}: ${fp.territories} قلعه · ${fp.totalMilitary !== null ? `${fp.totalMilitary} نظامی` : 'قدرت در مه'}`}
                        className="h-full transition-[width] duration-300 cursor-help relative"
                      />
                    );
                  })}
                  {/* Glossy Crystal Specular Sheen Overlay */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(255,255,255,0.52) 0%, rgba(255,255,255,0.14) 44%, rgba(0,0,0,0.12) 52%, rgba(0,0,0,0.28) 100%)',
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Golden Star Faction Tally Ribbon OR Spyglass Hover Readout */}
            {!compact && (
              <div className="mt-0.5 flex items-center justify-center">
                <div className="bg-[#3d2111]/92 border border-[#c9963e]/80 px-3 py-0.5 rounded-sm shadow-[0_2px_8px_rgba(0,0,0,0.5)] flex items-center justify-center gap-2.5 text-[11px]">
                  {hoveredFaction ? (
                    <div className="flex items-center gap-2 text-[#fffbeb] font-bold">
                      <span
                        className="inline-block w-2.5 h-2.5 border border-black/80"
                        style={{ backgroundColor: hoveredFaction.color }}
                        aria-hidden="true"
                      />
                      <span>{hoveredFaction.name}</span>
                      <span className="text-[#c9963e]">·</span>
                      <span className="font-num text-[#fde68a]">
                        {hoveredFaction.territories} قلعه
                      </span>
                      <span className="text-[#c9963e]">·</span>
                      <span className="font-num text-[#fca5a5]">
                        {hoveredFaction.totalMilitary !== null
                          ? `${hoveredFaction.totalMilitary} نظامی`
                          : '؟ نظامی'}
                      </span>
                    </div>
                  ) : (
                    <div className="hidden md:flex items-center gap-2.5">
                      {hud.factionPowers.map((fp) => (
                        <span
                          key={fp.id}
                          onMouseEnter={() => setHoveredFaction(fp)}
                          className={`inline-flex items-center gap-1 cursor-help ${
                            fp.territories === 0 ? 'opacity-35 line-through' : ''
                          }`}
                        >
                          <span
                            className="text-[10px] leading-none"
                            style={{ color: fp.color, textShadow: '0 1px 2px #000' }}
                            aria-hidden="true"
                          >
                            ★
                          </span>
                          <span className="font-num font-black text-[#fffbeb]">{fp.territories}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Ornate Bronze-Gold King of the Hill Hold Timer Sub-Bar */}
            {hud.mode === 'king_of_the_hill' && (
              <div
                data-testid="koth-hud-bar"
                className={`mt-1 w-full hud-royal-frame rounded-sm px-3 py-1 flex items-center justify-between gap-2.5 ${
                  compact ? 'text-[10px]' : 'text-[11px]'
                }`}
              >
                {(() => {
                  const holder = hud.sacredHolderId;
                  const holderFaction = holder >= 0 ? FACTIONS[holder] : null;
                  const targetSec = Math.max(1, hud.kothTargetSeconds);
                  const playerHold = hud.kingHoldTimes[0] ?? 0;
                  let bestF = 0;
                  let bestHold = playerHold;
                  for (let i = 1; i < hud.kingHoldTimes.length; i++) {
                    if (hud.kingHoldTimes[i] > bestHold) {
                      bestHold = hud.kingHoldTimes[i];
                      bestF = i;
                    }
                  }
                  const activeHold = holder >= 0 ? hud.kingHoldTimes[holder] ?? 0 : bestHold;
                  const activeFaction = holder >= 0 ? FACTIONS[holder] : FACTIONS[bestF];
                  const pct = Math.min(100, Math.round((activeHold / targetSec) * 100));

                  return (
                    <>
                      <div className="flex items-center gap-1.5 min-w-0 shrink-0">
                        <RoyalTitleCrown className="w-4 h-2 shrink-0" />
                        <span
                          className="inline-block w-2 h-2 border border-black/80 shrink-0"
                          style={{ backgroundColor: holderFaction ? holderFaction.color : '#fde68a' }}
                          aria-hidden="true"
                        />
                        <span className="font-bold text-[#fffbeb] truncate">
                          {holderFaction ? `${holderFaction.shortName} (+۲۰٪ رشد)` : 'تاج بی‌طرف'}
                        </span>
                      </div>

                      <div className="flex-1 max-w-[170px] h-2 bg-[#1c0e06] border border-[#c9963e]/70 overflow-hidden rounded-xs">
                        <div
                          className="h-full transition-[width] duration-200"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: activeHold > 0 ? activeFaction.color : '#f59e0b',
                            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.45)',
                          }}
                        />
                      </div>

                      <div className="flex items-center gap-2 shrink-0 font-num font-black">
                        <span className="text-[#fca5a5]" title="زمان ذخیره‌شده شما">
                          شما {formatClock(playerHold)}
                        </span>
                        <span className="text-[#c9963e]">·</span>
                        <span className="text-[#fde047]" title="زمان پیشتاز تا ۹۰ ثانیه">
                          {formatClock(bestHold)}/{formatClock(targetSec)}
                        </span>
                      </div>
                    </>
                  );
                })()}
              </div>
            )}
          </div>
        </div>

        {/* LEFT ZONE (last child in RTL): Ornate Walnut-Gold 5-Button Utility Tray */}
        <div ref={menuWrapRef} className="pointer-events-auto relative shrink-0">
          <div className="relative hud-royal-frame rounded-sm p-1">
            {!compact && (
              <>
                <OrnateCornerFlourish className="absolute -top-1.5 -left-1.5 w-5 h-5 z-10" />
                <OrnateCornerFlourish flipX className="absolute -top-1.5 -right-1.5 w-5 h-5 z-10" />
              </>
            )}

            <div
              dir="ltr"
              className={`hud-wood-tray flex items-center ${compact ? 'gap-1 p-0.5' : 'gap-1.5 p-1'}`}
            >
              {/* 1. Pause [P] */}
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onTogglePause();
                }}
                aria-label="توقف بازی (P)"
                title="توقف بازی (کلید P)"
                className={`relative ${btnSize} hud-wood-btn rounded-xs flex items-center justify-center cursor-pointer`}
              >
                <WoodPauseIcon className={iconSize} />
                {!compact && (
                  <span className="hud-keycap absolute -bottom-1 -right-1 px-1 text-[8px] font-num font-bold leading-tight">
                    P
                  </span>
                )}
              </button>

              {/* 2. Sound Settings & Mute [M] */}
              <div className="relative">
                <button
                  type="button"
                  aria-pressed={soundMenuOpen || muted}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    setMenuOpen(false);
                    setSoundMenuOpen((prev) => !prev);
                  }}
                  aria-label="تنظیمات صدا"
                  title="تنظیم میزان صدا و قطع/وصل"
                  className={`relative ${btnSize} hud-wood-btn rounded-xs flex items-center justify-center cursor-pointer ${
                    muted ? '!border-[#f87171]/80' : soundMenuOpen ? '!border-[#fde047]' : ''
                  }`}
                >
                  <WoodSpeakerIcon muted={muted} className={iconSize} />
                  {!compact && (
                    <span className="hud-keycap absolute -bottom-1 -right-1 px-1 text-[8px] font-num font-bold leading-tight">
                      M
                    </span>
                  )}
                </button>

                {soundMenuOpen && (
                  <div className="absolute left-0 top-full mt-2 w-60 hud-royal-frame rounded-sm p-1 z-50">
                    <div className="hud-wood-tray p-2.5 flex flex-col gap-2.5 text-xs font-bold">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center justify-between text-[11px] text-[#f3ce72]">
                          <span>صدای موسیقی</span>
                          <span className="font-num text-[#fffbeb]">
                            {muted || musicMuted ? '۰٪ (قطع)' : `${Math.round(musicVolume * 100)}٪`}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={muted || musicMuted ? 0 : Math.round(musicVolume * 100)}
                          onChange={(e) => onChangeMusicVolume(Number(e.target.value) / 100)}
                          aria-label="تنظیم میزان صدای موسیقی"
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>

                      <div className="flex flex-col gap-1">
                        <div className="flex items-center justify-between text-[11px] text-[#f3ce72]">
                          <span>صدای افکت‌ها (SFX)</span>
                          <span className="font-num text-[#fffbeb]">
                            {muted ? '۰٪ (قطع)' : `${Math.round(sfxVolume * 100)}٪`}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={muted ? 0 : Math.round(sfxVolume * 100)}
                          onChange={(e) => onChangeSfxVolume(Number(e.target.value) / 100)}
                          aria-label="تنظیم میزان صدای افکت‌ها"
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                      </div>

                      <div className="flex items-center gap-1.5 pt-0.5 border-t border-[#c9963e]/25">
                        <button
                          type="button"
                          onClick={onToggleMute}
                          className="flex-1 min-h-[34px] hud-wood-btn px-2 py-1 text-[11px] text-[#f6efe0] cursor-pointer"
                        >
                          {muted ? 'وصل کل صدا' : 'قطع کل صدا'}
                        </button>
                        <button
                          type="button"
                          onClick={onToggleMusic}
                          className="flex-1 min-h-[34px] hud-wood-btn px-2 py-1 text-[11px] text-[#f6efe0] cursor-pointer"
                        >
                          موسیقی: {musicMuted || muted ? 'خاموش' : 'روشن'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Game Speed [F] */}
              <button
                type="button"
                aria-pressed={gameSpeed > 1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCycleSpeed();
                }}
                aria-label={`سرعت بازی ${speedLabel} (F)`}
                title="تغییر سرعت بازی: ۱× / ۱.۵× / ۲× (کلید F)"
                className={`relative ${btnSize} hud-wood-btn rounded-xs flex items-center justify-center cursor-pointer ${
                  gameSpeed > 1 ? '!border-[#fde047] hud-wood-btn-ready' : ''
                }`}
              >
                <span
                  className={`font-num font-black leading-none ${
                    compact ? 'text-[11px]' : 'text-sm'
                  } ${gameSpeed > 1 ? 'text-[#fef08a]' : 'text-[#f3ce72]'}`}
                >
                  {speedLabel}
                </span>
                {!compact && (
                  <span className="hud-keycap absolute -bottom-1 -right-1 px-1 text-[8px] font-num font-bold leading-tight">
                    F
                  </span>
                )}
              </button>

              {/* 4. Shortcuts & Controls Guide [H] */}
              <button
                type="button"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setMenuOpen(false);
                  onOpenShortcuts();
                }}
                aria-label="راهنمای کلیدهای میانبر و تنظیمات (H)"
                title="راهنمای کلیدهای میانبر (کلید H)"
                className={`relative ${btnSize} hud-wood-btn rounded-xs flex items-center justify-center cursor-pointer`}
              >
                <WoodGearIcon className={iconSize} />
                {!compact && (
                  <span className="hud-keycap absolute -bottom-1 -right-1 px-1 text-[8px] font-num font-bold leading-tight">
                    H
                  </span>
                )}
              </button>

              {/* 5. Quick Command Menu [☰] */}
              <button
                type="button"
                aria-expanded={menuOpen}
                aria-haspopup="menu"
                onClick={(e) => {
                  e.currentTarget.blur();
                  setMenuOpen((prev) => !prev);
                }}
                aria-label="منوی سریع بازی"
                title="منوی سریع: موسیقی، نقشه جدید و گزارش نبرد"
                className={`relative ${btnSize} hud-wood-btn rounded-xs flex items-center justify-center cursor-pointer ${
                  menuOpen ? '!border-[#fde047]' : ''
                }`}
              >
                <WoodMenuIcon className={iconSize} />
              </button>
            </div>
          </div>

          {/* Ornate Walnut-Gold Quick Menu Popover */}
          {menuOpen && (
            <div
              role="menu"
              aria-label="منوی ابزارهای بازی"
              className="absolute left-0 top-full mt-2 w-60 hud-royal-frame rounded-sm p-1 z-50"
            >
              <div className="hud-wood-tray p-2 flex flex-col gap-1.5 text-xs font-bold">
                <div className="flex items-center justify-between px-1 pb-1 border-b border-[#c9963e]/35 text-[11px] text-[#f3ce72]">
                  <span>ابزارهای فرماندهی</span>
                  <span className="font-num text-[#fffbeb]">{formatClock(hud.elapsedSeconds)}</span>
                </div>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onToggleMusic();
                    setMenuOpen(false);
                  }}
                  className="w-full min-h-[42px] hud-wood-btn px-3 py-2 flex items-center justify-between gap-2 text-[#f6efe0] cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <MusicNoteIcon
                      muted={musicMuted || muted}
                      className={`w-4 h-4 ${
                        !musicMuted && !muted ? 'text-[#fde047]' : 'text-[#94a3b8]'
                      }`}
                    />
                    <span>موسیقی ۱۶ بیتی</span>
                  </span>
                  <span className="text-[10px] font-num text-[#fde68a]">
                    {musicMuted || muted ? 'خاموش' : 'روشن'} [B]
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onNewMap();
                    setMenuOpen(false);
                  }}
                  className="w-full min-h-[42px] hud-wood-btn px-3 py-2 flex items-center justify-between gap-2 text-[#f6efe0] cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <MapDiceIcon className="w-4 h-4 text-[#f3bd59]" />
                    <span>نقشه تصادفی جدید</span>
                  </span>
                  <span className="text-[10px] font-num text-[#d6b472]">[N]</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onToggleBattleLog();
                    setMenuOpen(false);
                  }}
                  className="w-full min-h-[42px] hud-wood-btn px-3 py-2 flex items-center justify-between gap-2 text-[#f6efe0] cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <LogScrollIcon className="w-4 h-4 text-[#f3bd59]" />
                    <span>{battleLogOpen ? 'بستن گزارش نبرد' : 'باز کردن گزارش نبرد'}</span>
                  </span>
                  <span className="text-[10px] font-num text-[#d6b472]">[L]</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    onOpenShortcuts();
                    setMenuOpen(false);
                  }}
                  className="w-full min-h-[42px] hud-wood-btn px-3 py-2 flex items-center justify-between gap-2 text-[#f6efe0] cursor-pointer"
                >
                  <span className="flex items-center gap-2">
                    <KeyboardIcon className="w-4 h-4 text-[#f3bd59]" />
                    <span>راهنمای کلیدها</span>
                  </span>
                  <span className="text-[10px] font-num text-[#d6b472]">[H]</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
});
