import { DIFFICULTIES, GAME_MODES, MAP_PRESETS } from '../game/constants';
import type { Difficulty, GameMode, MapPreset } from '../game/types';
import { CitadelCrestSvg, MapDiceIcon } from './GameIcons';
import {
  MapPresetThumbSvg,
  OrnateCornerFlourish,
  PixelSparkle,
  RoyalTitleCrown,
} from './HudOrnaments';

interface TitleOverlayProps {
  difficulty: Difficulty;
  mapPreset: MapPreset;
  mode: GameMode;
  isShortLandscape?: boolean;
  onSelectDifficulty: (d: Difficulty) => void;
  onSelectMapPreset: (p: MapPreset) => void;
  onSelectMode: (m: GameMode) => void;
  onStart: () => void;
  onPreviewNewMap: () => void;
}

const DIFF_LIST: Difficulty[] = ['normal', 'hard', 'master'];
const PRESET_LIST: MapPreset[] = ['continent', 'archipelago', 'strait', 'middle_east'];
const MODE_LIST: GameMode[] = ['classic', 'king_of_the_hill'];

export function TitleOverlay({
  difficulty,
  mapPreset,
  mode,
  isShortLandscape = false,
  onSelectDifficulty,
  onSelectMapPreset,
  onSelectMode,
  onStart,
  onPreviewNewMap,
}: TitleOverlayProps) {
  if (isShortLandscape) {
    return (
      <div
        className="fixed inset-0 z-30 flex items-center justify-start p-2.5"
        style={{
          background:
            'linear-gradient(270deg, rgba(6, 13, 24, 0.86) 0%, rgba(6, 13, 24, 0.52) 55%, rgba(6, 13, 24, 0.18) 100%)',
          paddingLeft: 'max(14px, env(safe-area-inset-left))',
          paddingRight: 'max(14px, env(safe-area-inset-right))',
        }}
      >
        <div className="relative w-full max-w-2xl hud-royal-frame rounded-sm p-1">
          <OrnateCornerFlourish className="absolute -top-1.5 -left-1.5 w-6 h-6 z-20" />
          <OrnateCornerFlourish flipX className="absolute -top-1.5 -right-1.5 w-6 h-6 z-20" />
          <OrnateCornerFlourish flipY className="absolute -bottom-1.5 -left-1.5 w-6 h-6 z-20" />
          <OrnateCornerFlourish flipX flipY className="absolute -bottom-1.5 -right-1.5 w-6 h-6 z-20" />
          <main className="hud-wood-tray px-3.5 py-2.5 grid grid-cols-12 gap-3.5 items-center">
            {/* Brand Column */}
            <div className="col-span-4 flex flex-col items-center text-center border-l border-[#573b27]/70 pl-3">
              <RoyalTitleCrown className="w-7 h-3 mb-0.5" />
              <CitadelCrestSvg className="w-12 h-12 mb-1 drop-shadow-[0_4px_10px_rgba(0,0,0,0.65)]" />
              <h1 className="text-2xl font-black hud-gold-wordmark leading-tight">فتح قلمرو</h1>
              <p className="mt-1 text-[10px] text-[#d6c5ad] leading-relaxed">
                ۶ کشور رقیب · نبرد استراتژیک مرزی
              </p>
            </div>

            {/* Controls Column */}
            <div className="col-span-8 flex flex-col gap-2">
              {/* Game Mode Row */}
              <div>
                <div className="text-[10px] font-bold text-[#d6b472] mb-1">حالت نبرد</div>
                <div
                  role="group"
                  aria-label="انتخاب حالت بازی"
                  className="grid grid-cols-2 gap-1.5"
                >
                  {MODE_LIST.map((key) => {
                    const cfg = GAME_MODES[key];
                    const active = mode === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        data-mode-option={key}
                        onClick={() => onSelectMode(key)}
                        aria-pressed={active}
                        className={`hud-wood-btn py-1 px-2 text-[10px] font-extrabold truncate cursor-pointer ${
                          active ? 'hud-wood-btn-active text-[#fef08a]' : 'text-[#e5d9c3]'
                        }`}
                      >
                        {cfg.label} · {cfg.shortTag}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Map Preset Row */}
              <div>
                <div className="text-[10px] font-bold text-[#d6b472] mb-1">نقشه نبرد</div>
                <div
                  role="group"
                  aria-label="انتخاب نوع نقشه"
                  className="grid grid-cols-4 gap-1.5"
                >
                  {PRESET_LIST.map((key) => {
                    const cfg = MAP_PRESETS[key];
                    const active = mapPreset === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => onSelectMapPreset(key)}
                        aria-pressed={active}
                        className={`hud-wood-btn py-1 px-1 text-[10px] font-extrabold truncate cursor-pointer flex flex-col items-center gap-0.5 ${
                          active ? 'hud-wood-btn-active text-[#fef08a]' : 'text-[#e5d9c3]'
                        }`}
                      >
                        <MapPresetThumbSvg preset={key} active={active} className="w-8 h-5" />
                        <span className="truncate max-w-full">{cfg.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Difficulty Row */}
              <div>
                <div className="flex items-center justify-between text-[10px] mb-1">
                  <span className="font-bold text-[#d6b472]">سطح هوش مصنوعی</span>
                  <span className="text-[#c5b59d] truncate max-w-[60%]">
                    {DIFFICULTIES[difficulty].description}
                  </span>
                </div>
                <div
                  role="group"
                  aria-label="انتخاب سطح سختی"
                  className="grid grid-cols-3 gap-1.5"
                >
                  {DIFF_LIST.map((key) => {
                    const cfg = DIFFICULTIES[key];
                    const active = difficulty === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => onSelectDifficulty(key)}
                        aria-pressed={active}
                        className={`hud-wood-btn py-1 px-2 text-xs font-extrabold whitespace-nowrap cursor-pointer ${
                          active ? 'hud-wood-btn-active text-[#fef08a]' : 'text-[#e5d9c3]'
                        }`}
                      >
                        {cfg.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  data-start="true"
                  onClick={onStart}
                  className="flex-1 min-h-[40px] py-2 px-4 hud-crimson-cta text-[#fffbeb] font-black text-sm cursor-pointer whitespace-nowrap"
                >
                  شروع نبرد
                </button>

                <button
                  type="button"
                  onClick={onPreviewNewMap}
                  className="min-h-[40px] py-2 px-3 hud-wood-btn text-[#f5eedc] font-extrabold text-xs flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <MapDiceIcon className="w-4 h-4 text-[#f3bd59]" />
                  <span>نقشه دیگر</span>
                </button>
              </div>
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col lg:flex-row items-center lg:items-stretch justify-between p-3 sm:p-5 lg:p-6 overflow-y-auto lg:overflow-hidden pointer-events-none"
      style={{
        background:
          'linear-gradient(270deg, rgba(6, 13, 24, 0.84) 0%, rgba(6, 13, 24, 0.44) 36%, rgba(6, 13, 24, 0.08) 68%, rgba(6, 13, 24, 0.22) 100%)',
      }}
    >
      {/* RIGHT-DOCKED (RTL Start) Sculpted Stone & Walnut War-Room Command Panel */}
      <div className="pointer-events-auto relative w-full max-w-[408px] lg:w-[392px] lg:max-w-[392px] my-auto shrink-0 hud-royal-frame rounded-sm p-1.5">
        <OrnateCornerFlourish className="absolute -top-1.5 -left-1.5 w-7 h-7 z-20" />
        <OrnateCornerFlourish flipX className="absolute -top-1.5 -right-1.5 w-7 h-7 z-20" />
        <OrnateCornerFlourish flipY className="absolute -bottom-1.5 -left-1.5 w-7 h-7 z-20" />
        <OrnateCornerFlourish flipX flipY className="absolute -bottom-1.5 -right-1.5 w-7 h-7 z-20" />

        <main className="hud-wood-tray px-4 py-4 sm:px-5 sm:py-5 flex flex-col items-center text-center max-h-[calc(100dvh-32px)] overflow-y-auto no-scrollbar">
          {/* Royal Emblem & Connected Embossed Persian Wordmark */}
          <div className="flex flex-col items-center">
            <RoyalTitleCrown className="w-9 h-3.5 -mb-0.5 drop-shadow-[0_2px_5px_rgba(0,0,0,0.8)]" />
            <div className="flex items-center justify-center gap-2.5 mt-0.5">
              <PixelSparkle className="w-3 h-3 opacity-90 shrink-0" />
              <h1 className="text-3xl sm:text-[38px] font-black hud-gold-wordmark leading-tight whitespace-nowrap">
                فتح قلمرو
              </h1>
              <PixelSparkle className="w-3 h-3 opacity-90 shrink-0" />
            </div>
            <div className="mt-1.5 flex items-center gap-2 text-xs text-[#dfd0b8]">
              <CitadelCrestSvg className="w-6 h-6 shrink-0" />
              <span>۶ کشور رقیب · نبرد استراتژیک قلعه‌ها و مرزها</span>
            </div>
          </div>

          <div className="w-full h-px bg-[#573b27]/75 my-3.5" aria-hidden="true" />

          {/* Game Mode Selector */}
          <div className="w-full text-right">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-extrabold text-[#f3bd59]">حالت نبرد</span>
              <span className="text-[11px] text-[#c7b79e]">{GAME_MODES[mode].shortTag}</span>
            </div>
            <div
              role="group"
              aria-label="انتخاب حالت بازی"
              className="grid grid-cols-2 gap-1.5"
            >
              {MODE_LIST.map((key) => {
                const cfg = GAME_MODES[key];
                const active = mode === key;
                return (
                  <button
                    key={key}
                    type="button"
                    data-mode-option={key}
                    onClick={() => onSelectMode(key)}
                    aria-pressed={active}
                    className={`hud-wood-btn py-2 px-2.5 text-xs font-extrabold cursor-pointer flex flex-col items-center gap-0.5 ${
                      active ? 'hud-wood-btn-active text-[#fef08a]' : 'text-[#ece1cc]'
                    }`}
                  >
                    <span className="truncate max-w-full">{cfg.label}</span>
                    <span
                      className={`text-[10px] font-semibold ${
                        active ? 'text-[#fde68a]/90' : 'text-[#bba98e]'
                      }`}
                    >
                      {cfg.shortTag}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11px] text-[#cbbba2] leading-relaxed text-pretty">
              {GAME_MODES[mode].description}
            </p>
          </div>

          {/* Map Preset Selector with Live Miniature Silhouettes */}
          <div className="w-full mt-3.5 text-right">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-extrabold text-[#f3bd59]">نقشه نبرد</span>
              <span className="text-[11px] text-[#c7b79e]">پیش‌نمایش زنده</span>
            </div>
            <div
              role="group"
              aria-label="انتخاب نوع نقشه"
              className="grid grid-cols-2 gap-1.5"
            >
              {PRESET_LIST.map((key) => {
                const cfg = MAP_PRESETS[key];
                const active = mapPreset === key;
                return (
                  <button
                    key={key}
                    type="button"
                    data-preset-option={key}
                    onClick={() => onSelectMapPreset(key)}
                    aria-pressed={active}
                    className={`hud-wood-btn p-2 text-right cursor-pointer flex items-center gap-2 ${
                      active ? 'hud-wood-btn-active text-[#fef08a]' : 'text-[#ece1cc]'
                    }`}
                  >
                    <MapPresetThumbSvg preset={key} active={active} className="w-10 h-6 shrink-0" />
                    <div className="min-w-0 flex flex-col">
                      <span className="text-xs font-extrabold truncate">{cfg.label}</span>
                      <span
                        className={`text-[10px] font-semibold truncate ${
                          active ? 'text-[#fde68a]/90' : 'text-[#bba98e]'
                        }`}
                      >
                        {cfg.shortTag}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11px] text-[#cbbba2] leading-relaxed">
              {MAP_PRESETS[mapPreset].description}
            </p>
          </div>

          {/* Difficulty Selector */}
          <div className="w-full mt-3.5 text-right">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-extrabold text-[#f3bd59]">سطح هوش مصنوعی</span>
            </div>
            <div
              role="group"
              aria-label="انتخاب سطح سختی"
              className="grid grid-cols-3 gap-1.5"
            >
              {DIFF_LIST.map((key) => {
                const cfg = DIFFICULTIES[key];
                const active = difficulty === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onSelectDifficulty(key)}
                    aria-pressed={active}
                    className={`hud-wood-btn py-2 px-2 text-xs font-extrabold whitespace-nowrap cursor-pointer ${
                      active ? 'hud-wood-btn-active text-[#fef08a]' : 'text-[#ece1cc]'
                    }`}
                  >
                    {cfg.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11px] text-[#cbbba2]">
              {DIFFICULTIES[difficulty].description}
            </p>
          </div>

          {/* Primary & Secondary Actions */}
          <div className="w-full mt-4 flex flex-col gap-2">
            <button
              type="button"
              data-start="true"
              onClick={onStart}
              className="w-full min-h-[48px] py-3 px-6 hud-crimson-cta text-[#fffbeb] font-black text-base cursor-pointer whitespace-nowrap"
            >
              شروع نبرد
            </button>

            <button
              type="button"
              onClick={onPreviewNewMap}
              className="w-full min-h-[40px] py-2 px-4 hud-wood-btn text-[#f5eedc] font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <MapDiceIcon className="w-4 h-4 text-[#f3bd59]" />
              <span>نقشه تصادفی دیگر</span>
            </button>
          </div>
        </main>
      </div>

      {/* LEFT SIDE (Open Live Map Showcase): Quiet Single-Line Control Hint pinned cleanly to bottom */}
      <div className="flex-1 flex flex-col items-center lg:items-end justify-end mt-3 lg:mt-0 lg:px-4 lg:pb-1">
        <div className="text-xs font-semibold text-[#e2d6c1] hud-pixel-outline text-center lg:text-left shrink-0">
          کشیدن برای حمله · Shift+کلیک خط تأمین · دابل‌کلیک فراخوانی کمکی · کلید H راهنما
        </div>
      </div>
    </div>
  );
}
