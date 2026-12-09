import { memo } from 'react';
import {
  BIOMES,
  BUILDINGS,
  FACTIONS,
  MAX_BUILDING_LEVEL,
  NEUTRAL_STYLE,
  SEND_RATIOS,
} from '../game/constants';
import { getBuildingLevel, getNextBuildingCost } from '../game/simulation';
import type { BuildingType, HudSnapshot } from '../game/types';
import { RallyIcon, SupplyLineIcon } from './GameIcons';
import {
  MedallionSideWing,
  OrnateCornerFlourish,
  RedSwordPixelIcon,
  TierBuildingIcon,
} from './HudOrnaments';

interface BottomCommandDockProps {
  hud: HudSnapshot;
  compact: boolean;
  supplyMode: boolean;
  onChangeSendRatio: (ratio: number) => void;
  onCycleSendRatio: () => void;
  onCycleCastle: (reverse: boolean) => void;
  onQuickAttack: () => void;
  onBuild: (type: BuildingType) => void;
  onRally: () => void;
  onToggleSupply: () => void;
}

const BUILDING_ITEMS: Array<{ type: BuildingType; shortLabel: string; enamelClass: string }> = [
  { type: 'barracks', shortLabel: 'سربازخانه', enamelClass: 'hud-bcard-barracks' },
  { type: 'tower', shortLabel: 'برج', enamelClass: 'hud-bcard-tower' },
  { type: 'mine', shortLabel: 'معدن', enamelClass: 'hud-bcard-mine' },
  { type: 'forge', shortLabel: 'آهنگری', enamelClass: 'hud-bcard-forge' },
  { type: 'port', shortLabel: 'بندرگاه', enamelClass: 'hud-bcard-port' },
];

export const BottomCommandDock = memo(function BottomCommandDock({
  hud,
  compact,
  supplyMode,
  onChangeSendRatio,
  onCycleSendRatio,
  onCycleCastle,
  onQuickAttack,
  onBuild,
  onRally,
  onToggleSupply,
}: BottomCommandDockProps) {
  const sel = hud.selectedTerritory;
  const isPlayerOwned = sel !== null && sel.owner === 0;
  const canSwitchCastle = hud.playerTerritories >= 2;
  const ownerMeta =
    sel === null
      ? null
      : !sel.isScouted
        ? { name: 'سرزمین مه‌گرفته', color: NEUTRAL_STYLE.color }
        : sel.owner === -1
          ? { name: NEUTRAL_STYLE.name, color: NEUTRAL_STYLE.color }
          : { name: FACTIONS[sel.owner].shortName, color: FACTIONS[sel.owner].color };
  const biomeMeta = sel ? BIOMES[sel.biome] : null;
  const ratioPct = Math.round(hud.sendRatio * 100);

  return (
    <nav
      aria-label="نوار فرماندهی و ساخت‌وساز"
      className="relative z-30 shrink-0 select-none"
      style={{
        paddingBottom: 'env(safe-area-inset-bottom)',
      }}
    >
      {/* Full-Width Carved Walnut & Burnished Gold Bottom Command Dock */}
      <div className="relative hud-royal-dock pt-1.5 pb-2 px-2 sm:px-3 lg:px-10">
        {!compact && (
          <>
            <OrnateCornerFlourish className="absolute top-0.5 left-1 w-7 h-7 z-20" />
            <OrnateCornerFlourish flipX className="absolute top-0.5 right-1 w-7 h-7 z-20" />
          </>
        )}

        <div className="overflow-x-auto lg:overflow-visible no-scrollbar">
          <div className="mx-auto w-max min-w-full lg:min-w-0 flex items-center justify-between lg:justify-center gap-2 sm:gap-3">
            {/* ===============================================================
                1. FAR-RIGHT (RTL Start): Ornate Selected Castle Plaque + Tactical Trio
                =============================================================== */}
            <div className="flex items-stretch gap-2 shrink-0">
              <div
                className={`hud-wood-tray rounded-sm flex flex-col justify-between ${
                  compact
                    ? 'min-w-[146px] max-w-[180px] px-2 py-1'
                    : 'min-w-[238px] max-w-[266px] px-2.5 py-1.5'
                }`}
              >
                {sel && ownerMeta && biomeMeta ? (
                  <>
                    {/* Golden Scroll Header Strip: Castle Name + Biome + Switcher */}
                    <div className="flex items-center justify-between gap-1.5 min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0 flex-1 bg-gradient-to-l from-[#c9933b]/30 via-[#e8bc5c]/20 to-transparent border-b border-[#d4a34b]/45 pb-0.5">
                        <span
                          className="w-2.5 h-2.5 rounded-xs border border-black/85 shrink-0"
                          style={{ backgroundColor: ownerMeta.color }}
                          aria-hidden="true"
                        />
                        <span
                          className={`font-black text-[#fffbeb] truncate ${
                            compact ? 'text-[11px]' : 'text-sm'
                          }`}
                        >
                          {sel.isSacredCitadel ? `👑 ${sel.name}` : sel.name}
                        </span>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className={`font-bold text-[#f3ce72] ${
                            compact ? 'text-[9px]' : 'text-[11px]'
                          }`}
                          title={biomeMeta.shortBonus}
                        >
                          {biomeMeta.name}
                        </span>
                        {canSwitchCastle && (
                          <div className="inline-flex items-center gap-0.5 mr-0.5" dir="ltr">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.currentTarget.blur();
                                onCycleCastle(true);
                              }}
                              aria-label="قلعه قبلی (Shift+Tab)"
                              title="قلعه قبلی (Shift+Tab)"
                              className="w-5 h-5 hud-wood-btn rounded-xs text-[10px] text-[#fde68a] font-bold flex items-center justify-center cursor-pointer"
                            >
                              ‹
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.currentTarget.blur();
                                onCycleCastle(false);
                              }}
                              aria-label="قلعه بعدی (Tab)"
                              title="قلعه بعدی (Tab)"
                              className="w-5 h-5 hud-wood-btn rounded-xs text-[10px] text-[#fde68a] font-bold flex items-center justify-center cursor-pointer"
                            >
                              ›
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Live Military + Manpower Readouts */}
                    {sel.isScouted ? (
                      <>
                        <div
                          className={`mt-1 flex items-center justify-between gap-2 ${
                            compact ? 'text-[10px]' : 'text-xs'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1 text-[#fffbeb] font-num font-black">
                            <RedSwordPixelIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>{Math.floor(sel.military)}</span>
                            {!compact && sel.owner !== -1 && (
                              <span className="text-[10px] text-[#86efac] font-bold">
                                +{sel.conversionRate.toFixed(1)}/ث
                              </span>
                            )}
                          </span>

                          <span className="inline-flex items-center gap-1.5 font-num text-[#e2d4b7]">
                            {sel.shieldTimer > 0 && (
                              <span className="text-[10px] font-bold text-[#7dd3fc]">
                                سپر {Math.ceil(sel.shieldTimer)}ث
                              </span>
                            )}
                            <span>
                              <span className="text-[#fde68a] font-bold">
                                {Math.floor(sel.manpower)}
                              </span>
                              <span className="text-[10px] text-[#c7b494]">/{sel.maxManpower}</span>
                            </span>
                          </span>
                        </div>

                        {/* Warm Golden Manpower Capacity Bar */}
                        <div className="mt-1.5 h-1.5 w-full bg-[#1a0d06] border border-[#b58438]/65 rounded-xs overflow-hidden">
                          <div
                            className="h-full transition-[width] duration-200"
                            style={{
                              width: `${Math.min(100, (sel.manpower / sel.maxManpower) * 100)}%`,
                              background:
                                sel.shieldTimer > 0
                                  ? 'linear-gradient(90deg, #0284c7, #7dd3fc)'
                                  : 'linear-gradient(90deg, #b45309, #f59e0b, #fef08a)',
                            }}
                          />
                        </div>
                      </>
                    ) : (
                      <>
                        <div
                          className={`mt-1 flex items-center justify-between gap-2 ${
                            compact ? 'text-[10px]' : 'text-xs'
                          }`}
                        >
                          <span className="inline-flex items-center gap-1 text-[#b5a490] font-num font-black">
                            <RedSwordPixelIcon className="w-3.5 h-3.5 shrink-0 opacity-60" />
                            <span>؟</span>
                          </span>
                          <span className="text-[10px] font-bold text-[#c7b494] truncate">
                            خارج از محدوده دید
                          </span>
                          <span className="font-num font-bold text-[#b5a490]">؟</span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full bg-[#1a0d06] border border-[#8a5e27]/50 rounded-xs overflow-hidden" />
                      </>
                    )}
                  </>
                ) : (
                  <div className="text-center py-1">
                    <div
                      className={`font-black text-[#fffbeb] leading-tight ${
                        compact ? 'text-xs' : 'text-[14px]'
                      }`}
                    >
                      قلعه‌ای انتخاب کنید
                    </div>
                    <div
                      className={`mt-0.5 text-[#d6be96] leading-tight ${
                        compact ? 'text-[10px]' : 'text-xs'
                      }`}
                    >
                      بکشید یا لمس کنید
                    </div>
                  </div>
                )}
              </div>

              {/* Tactical Trio (Attack / Rally / Auto-Supply) */}
              {isPlayerOwned && (
                <div className="grid grid-cols-1 gap-1 shrink-0">
                  <div className="flex items-stretch gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onQuickAttack();
                      }}
                      disabled={sel.military < 2}
                      title="حمله سریع به ضعیف‌ترین همسایه دشمن (کلید Space)"
                      aria-label="حمله سریع به ضعیف‌ترین همسایه (Space)"
                      className={`hud-wood-btn rounded-xs ${
                        sel.military >= 2 ? 'hud-wood-crimson text-[#fff5f5]' : 'text-[#8c7866]'
                      } px-2.5 py-1 flex items-center justify-center gap-1 font-extrabold cursor-pointer disabled:cursor-not-allowed whitespace-nowrap ${
                        compact ? 'text-[10px]' : 'text-[11px]'
                      }`}
                    >
                      <RedSwordPixelIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>حمله</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onRally();
                      }}
                      title="فراخوانی ۵۰٪ نیروی کمکی از قلعه‌های هم‌مرز خودی (کلید A)"
                      aria-label="فراخوانی کمکی هم‌مرز (A)"
                      className={`hud-wood-btn hud-wood-emerald rounded-xs px-2.5 py-1 flex items-center justify-center gap-1 text-[#ecfdf5] font-extrabold cursor-pointer whitespace-nowrap ${
                        compact ? 'text-[10px]' : 'text-[11px]'
                      }`}
                    >
                      <RallyIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>کمکی</span>
                      {!compact && <span className="font-num text-[9px] opacity-80">[A]</span>}
                    </button>
                  </div>

                  <button
                    type="button"
                    aria-pressed={sel.supplyTargetId !== null || supplyMode}
                    disabled={sel.friendlyNeighborCount === 0 && sel.supplyTargetId === null}
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onToggleSupply();
                    }}
                    title={
                      sel.supplyTargetName
                        ? `لغو خط تأمین خودکار به ${sel.supplyTargetName} (کلید S)`
                        : 'ایجاد خط تأمین خودکار به قلعه هم‌مرز خودی (کلید S)'
                    }
                    aria-label="خط تأمین خودکار نیرو (S)"
                    className={`hud-wood-btn rounded-xs px-2.5 py-1 flex items-center justify-center gap-1.5 font-extrabold whitespace-nowrap ${
                      sel.supplyTargetId !== null || supplyMode
                        ? 'hud-wood-emerald text-[#6ee7b7] cursor-pointer'
                        : sel.friendlyNeighborCount > 0
                          ? 'text-[#f6e8c8] cursor-pointer'
                          : 'text-[#847260] cursor-not-allowed'
                    } ${compact ? 'text-[10px]' : 'text-[11px]'}`}
                  >
                    <SupplyLineIcon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate max-w-[96px]">
                      {supplyMode
                        ? 'انتخاب مقصد...'
                        : sel.supplyTargetName
                          ? `تأمین: ${sel.supplyTargetName}`
                          : 'خط تأمین'}
                    </span>
                    {!compact && <span className="font-num text-[9px] opacity-80">[S]</span>}
                  </button>
                </div>
              )}
            </div>

            {/* ===============================================================
                2. WINGED CIRCULAR GOLDEN SEND RATIO MEDALLION ("50% اعزام نیرو")
                =============================================================== */}
            {compact ? (
              <div className="hud-gold-tile rounded-sm shrink-0 flex flex-col justify-between relative overflow-hidden">
                <button
                  type="button"
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onCycleSendRatio();
                  }}
                  title="کلیک برای تغییر چرخشی نسبت اعزام"
                  aria-label={`نسبت اعزام سربازان ${ratioPct} درصد`}
                  className="hud-focus-ring flex-1 flex flex-col items-center justify-center cursor-pointer px-2 pt-1 pb-0.5 min-w-[68px]"
                >
                  <span className="font-num font-black text-[#2a1404] leading-none text-base">
                    {ratioPct}%
                  </span>
                  <span className="font-black text-[#3b1c06] leading-tight text-[9px]">
                    اعزام نیرو
                  </span>
                </button>
                <div
                  role="group"
                  aria-label="انتخاب مستقیم درصد اعزام"
                  dir="ltr"
                  className="grid grid-cols-4 border-t border-[#78350f]/80 bg-[#78350f]/25"
                >
                  {SEND_RATIOS.map((r) => {
                    const pct = Math.round(r * 100);
                    const active = Math.abs(hud.sendRatio - r) < 0.01;
                    return (
                      <button
                        key={r}
                        type="button"
                        aria-pressed={active}
                        aria-label={`اعزام ${pct} درصد`}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onChangeSendRatio(r);
                        }}
                        className={`hud-focus-ring font-num font-black cursor-pointer text-[8px] py-0.5 ${
                          active ? 'bg-[#3b1c04] text-[#fef08a]' : 'text-[#3b1c04]/85'
                        }`}
                      >
                        {pct === 100 ? 'کل' : pct}
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="relative flex flex-col items-center justify-end shrink-0 px-2">
                {/* Circular Golden Medallion flanked by Sweeping Golden Wings */}
                <div className="relative flex items-center justify-center -mt-4 mb-0.5">
                  <MedallionSideWing
                    side="left"
                    className="w-8 h-11 -mr-2.5 z-10 drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.currentTarget.blur();
                      onCycleSendRatio();
                    }}
                    title="کلیک برای تغییر چرخشی نسبت اعزام (یا انتخاب مستقیم از ردیف پایین / کلید ۱ تا ۴)"
                    aria-label={`نسبت اعزام سربازان ${ratioPct} درصد`}
                    className="hud-medallion-gold relative z-20 w-[68px] h-[68px] rounded-full flex flex-col items-center justify-center cursor-pointer"
                  >
                    <span className="font-num font-black text-[#2e1504] leading-none text-[20px]">
                      {ratioPct}%
                    </span>
                    <span className="font-black text-[#421f06] leading-tight text-[10px] mt-0.5">
                      اعزام نیرو
                    </span>
                  </button>
                  <MedallionSideWing
                    side="right"
                    className="w-8 h-11 -ml-2.5 z-10 drop-shadow-[0_2px_4px_rgba(0,0,0,0.65)]"
                  />
                </div>

                {/* Direct 1-Click Ratio Pills (25 / 50 / 75 / کل) */}
                <div
                  role="group"
                  aria-label="انتخاب مستقیم درصد اعزام"
                  dir="ltr"
                  className="grid grid-cols-4 gap-0.5 bg-[#241208] border border-[#c9963e]/80 p-0.5 rounded-xs shadow-[0_2px_6px_rgba(0,0,0,0.6)]"
                >
                  {SEND_RATIOS.map((r) => {
                    const pct = Math.round(r * 100);
                    const active = Math.abs(hud.sendRatio - r) < 0.01;
                    return (
                      <button
                        key={r}
                        type="button"
                        aria-pressed={active}
                        aria-label={`اعزام ${pct} درصد`}
                        onClick={(e) => {
                          e.currentTarget.blur();
                          onChangeSendRatio(r);
                        }}
                        className={`hud-focus-ring font-num font-black cursor-pointer text-[9px] px-1.5 py-0.5 rounded-xs transition-colors ${
                          active
                            ? 'bg-[#e6ad3a] text-[#261104]'
                            : 'text-[#e8d5b0] hover:bg-[#4b2b17]'
                        }`}
                      >
                        {pct === 100 ? 'کل' : pct}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ===============================================================
                3. FIVE ENAMEL-TINTED ORNATE GOLD-TRIMMED BUILDING CARDS
                =============================================================== */}
            <div className="flex items-stretch gap-1.5 sm:gap-2 shrink-0">
              {BUILDING_ITEMS.map(({ type, shortLabel, enamelClass }) => {
                const cfg = BUILDINGS[type];
                const level = sel !== null ? getBuildingLevel(sel, type) : 0;
                const isMaxed = level >= MAX_BUILDING_LEVEL;
                const nextCost = sel !== null ? getNextBuildingCost(sel, type) : cfg.levelCosts[0];
                const needsCoast = type === 'port' && sel !== null && !sel.isCoastal;
                const isSacredBlocked = sel !== null && sel.isSacredCitadel;
                const canAfford =
                  isPlayerOwned &&
                  !isSacredBlocked &&
                  sel !== null &&
                  nextCost !== null &&
                  sel.military >= nextCost;
                const disabled = !isPlayerOwned || isSacredBlocked || isMaxed || needsCoast || !canAfford;

                const affordProgress =
                  isPlayerOwned && !isSacredBlocked && sel !== null && nextCost !== null && !isMaxed && !needsCoast
                    ? Math.min(100, Math.max(0, (sel.military / nextCost) * 100))
                    : 0;

                const currentTierName = level > 0 ? cfg.levelNames[level - 1] : cfg.name;
                const tooltipEffect = isSacredBlocked
                  ? 'قلعه مرکزی مقدس غیرقابل ساخت‌وساز است'
                  : level === 3
                    ? `حداکثر سطح ۳ ★ · ${cfg.levelEffects[2]}`
                    : level === 1 || level === 2
                      ? `ارتقا به ${cfg.levelNames[level]} (${nextCost} نظامی) · ${cfg.levelEffects[level]}`
                      : needsCoast
                        ? 'فقط در قلعه‌های ساحلی قابل ساخت است'
                        : `${cfg.levelEffects[0]} (${nextCost} نظامی)`;

                const stateClass = isMaxed
                  ? 'hud-wood-btn hud-wood-btn-maxed text-[#fef08a] cursor-default'
                  : !disabled && level > 0
                    ? `hud-wood-btn ${enamelClass} hud-wood-btn-upgraded hud-wood-btn-ready text-[#fffbeb] cursor-pointer`
                    : !disabled
                      ? `hud-wood-btn ${enamelClass} hud-wood-btn-ready text-[#fffbeb] cursor-pointer`
                      : level > 0
                        ? `hud-wood-btn ${enamelClass} !border-[#a37835] text-[#e5d2ab] cursor-not-allowed`
                        : `hud-wood-btn ${enamelClass} opacity-80 text-[#c9baa4] cursor-not-allowed`;

                return (
                  <div key={type} className="relative group flex">
                    <button
                      type="button"
                      disabled={disabled}
                      data-building={type}
                      data-level={level}
                      onClick={(e) => {
                        e.currentTarget.blur();
                        onBuild(type);
                      }}
                      aria-label={`${currentTierName} سطح ${level} از ۳ [${cfg.hotkey}] — ${tooltipEffect}`}
                      className={`relative overflow-hidden rounded-sm ${stateClass} flex flex-col items-center justify-between ${
                        compact
                          ? 'min-w-[66px] px-1.5 py-1'
                          : 'min-w-[92px] lg:min-w-[100px] px-2.5 py-1.5'
                      }`}
                    >
                      {/* Engraved Brass Corner Keycap */}
                      {!compact && (
                        <span
                          aria-hidden="true"
                          className="hud-keycap absolute top-0.5 left-0.5 px-1 text-[8px] font-num font-bold leading-tight rounded-xs"
                        >
                          {cfg.hotkey}
                        </span>
                      )}

                      {/* Ready-to-Build Golden Spark */}
                      {!disabled && !isMaxed && (
                        <span
                          aria-hidden="true"
                          className="absolute top-0.5 right-1 text-[9px] font-black text-[#fde047] leading-none hud-pulse-soft"
                        >
                          ▲
                        </span>
                      )}

                      {/* Top Row: Evolving Pixel Building Icon + Bold Ivory Cost */}
                      <div className="flex items-center justify-center gap-1.5 pt-0.5">
                        <TierBuildingIcon
                          type={type}
                          level={level}
                          className={compact ? 'w-5 h-5 shrink-0' : 'w-6 h-6 shrink-0'}
                        />
                        <span
                          className={`font-num font-black leading-none ${
                            compact ? 'text-xs' : 'text-[15px]'
                          } ${
                            isMaxed
                              ? 'text-[#fde047]'
                              : needsCoast
                                ? 'text-[#a39480] text-[10px]'
                                : !disabled
                                  ? 'text-[#fef08a]'
                                  : 'text-[#e6d7be]'
                          }`}
                        >
                          {isMaxed ? '★' : needsCoast ? 'ساحل' : nextCost}
                        </span>
                      </div>

                      {/* Middle Row: Building Name */}
                      <span
                        className={`font-extrabold leading-tight whitespace-nowrap mt-0.5 ${
                          compact ? 'text-[10px]' : 'text-xs'
                        }`}
                      >
                        {shortLabel}
                      </span>

                      {/* Bottom Row: 3 Gem-Like Level Pips */}
                      <span
                        className="mt-0.5 inline-flex items-center gap-1 z-10"
                        aria-hidden="true"
                      >
                        {[1, 2, 3].map((pip) => (
                          <span
                            key={pip}
                            className={`inline-block border ${
                              compact ? 'w-1.5 h-1.5' : 'w-2 h-2'
                            } ${
                              pip <= level
                                ? isMaxed
                                  ? 'bg-[#fde047] border-[#fffbeb] shadow-[0_0_4px_rgba(253,224,71,0.7)]'
                                  : 'bg-[#4ade80] border-[#dcfce7] shadow-[0_0_3px_rgba(74,222,128,0.5)]'
                                : 'bg-[#1a0f08]/90 border-[#b58438]/60'
                            }`}
                          />
                        ))}
                      </span>

                      {/* Live Affordability Progress Fill */}
                      {disabled && !isMaxed && !needsCoast && affordProgress > 0 && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute bottom-0 left-0 h-[3px] bg-[#f5c352]/85 transition-[width] duration-200"
                          style={{ width: `${affordProgress}%` }}
                        />
                      )}
                    </button>

                    {/* Desktop Ornate Wood Tactical Hover Tooltip */}
                    {!compact && (
                      <div
                        role="tooltip"
                        className="pointer-events-none opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity duration-100 absolute bottom-full mb-2.5 left-1/2 -translate-x-1/2 w-60 hud-royal-frame rounded-sm p-1 z-50"
                      >
                        <div className="hud-wood-tray px-3 py-2 text-right">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-black text-[#fde68a] truncate">
                              {currentTierName}
                            </span>
                            <span className="font-num text-[10px] text-[#e2d4b7] shrink-0">
                              سطح {level}/3 [{cfg.hotkey}]
                            </span>
                          </div>
                          {level > 0 && level < 3 && (
                            <p className="mt-1 text-[10px] text-[#86efac]">
                              فعلی: {cfg.levelEffects[level - 1]}
                            </p>
                          )}
                          <p className="mt-1 text-[11px] leading-snug text-[#fffbeb]">
                            {tooltipEffect}
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </nav>
  );
});
