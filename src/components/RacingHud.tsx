import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Coins,
  Flame,
  Pause,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ENVIRONMENT_MAP, GAME_MODES } from '../game/catalog';
import type { ControlInputState, HudSnapshot } from '../game/types';

interface RacingHudProps {
  hud: HudSnapshot;
  soundEnabled: boolean;
  steeringMode: 'buttons' | 'tilt';
  onToggleSound: () => void;
  onCycleCamera: () => void;
  onPause: () => void;
  onFinishFreeDrive: () => void;
  onControlChange: (key: keyof Omit<ControlInputState, 'tiltSteer'>, active: boolean) => void;
}

export function RacingHud({
  hud,
  soundEnabled,
  steeringMode,
  onToggleSound,
  onCycleCamera,
  onPause,
  onFinishFreeDrive,
  onControlChange,
}: RacingHudProps) {
  const modeInfo = GAME_MODES.find((m) => m.id === hud.mode) ?? GAME_MODES[0];
  const envInfo = ENVIRONMENT_MAP[hud.environmentId];
  const speedRatio = Math.min(1, hud.speedKmh / 360);
  const arcTotal = 188;
  const arcOffset = arcTotal * (1 - speedRatio);

  // 4 discrete hull pips for instant peripheral reading
  const hullPips = 4;
  const filledPips = Math.ceil((hud.health / hud.maxHealth) * hullPips);

  const bindTouch = (key: keyof Omit<ControlInputState, 'tiltSteer'>) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture is unsupported
      }
      onControlChange(key, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
      onControlChange(key, false);
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
      onControlChange(key, false);
    },
  });

  return (
    <div className="fixed inset-0 pointer-events-none z-20 flex flex-col justify-between p-3 sm:p-5">
      {/* Screen-edge visual effects (pure opacity overlays, zero backdrop-filter) */}
      {hud.nitroActive && <div className="fixed inset-0 nitro-vignette pointer-events-none" />}
      {hud.damageFlash > 0.05 && (
        <div
          className="fixed inset-0 damage-vignette pointer-events-none"
          style={{ opacity: hud.damageFlash }}
        />
      )}

      {/* TOP ROW: Compact perimeter clusters leaving >=85% center unobstructed */}
      <div className="flex items-start justify-between gap-2 relative z-10">
        {/* Top-Left Cluster: Score, Mode/Mission, Timer */}
        <div className="bg-[#090d1b]/90 border border-slate-700/80 border-l-4 border-l-[#00d4ff] px-2.5 sm:px-3.5 py-1.5 sm:py-2 min-w-0 sm:min-w-[168px]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-display font-bold uppercase tracking-wider text-[#00d4ff] truncate">
              {modeInfo.name}
            </span>
            <span className="hidden sm:inline text-[10px] text-slate-400 uppercase">{envInfo.name}</span>
          </div>
          <div className="mt-0.5 flex items-baseline gap-1.5">
            <span className="font-mono-num font-bold text-xl sm:text-2xl text-white leading-none">
              {hud.score.toLocaleString()}
            </span>
            <span className="text-[10px] uppercase tracking-wider text-slate-400">PTS</span>
          </div>

          {/* Remaining time (Time Trial / Mission) */}
          {hud.timeRemainingSec !== null && (
            <div className="mt-1 flex items-center gap-1.5 text-xs font-mono-num">
              <span className="text-slate-400 uppercase text-[10px]">TIME</span>
              <span
                className={`font-bold text-sm ${
                  hud.timeRemainingSec < 10 ? 'text-rose-400' : 'text-amber-300'
                }`}
              >
                {hud.timeRemainingSec.toFixed(1)}s
              </span>
            </div>
          )}

          {/* Route / Target Distance Progress Bar (Time Trial / Mission) */}
          {hud.targetDistanceM !== null && hud.targetDistanceM > 0 && (
            <div className="mt-1.5">
              <div className="flex justify-between text-[9px] uppercase tracking-wider text-slate-400 font-mono-num">
                <span>{hud.mode === 'time_trial' ? `CP ${hud.checkpointNumber}` : 'GOAL'}</span>
                <span>{Math.min(100, Math.round((hud.distanceM / hud.targetDistanceM) * 100))}%</span>
              </div>
              <div className="mt-0.5 h-1 bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-[#ff6a00]"
                  style={{
                    width: `${Math.min(100, Math.round((hud.distanceM / hud.targetDistanceM) * 100))}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* Mission objective progress */}
          {hud.missionLabel && (
            <div className="mt-1 pt-1 border-t border-slate-800">
              <div className="text-[10px] font-bold uppercase text-amber-400">{hud.missionLabel}</div>
              <div className="text-[10px] sm:text-[11px] font-mono-num text-slate-200">{hud.missionProgressText}</div>
            </div>
          )}
        </div>

        {/* Center Top Callouts (Near Miss / Checkpoint banners - visible on both desktop & mobile) */}
        {(hud.nearMissBanner || hud.checkpointBanner) && (
          <div className="fixed top-18 sm:static left-1/2 -translate-x-1/2 sm:translate-x-0 flex flex-col items-center gap-1.5 z-20 pointer-events-none">
            {hud.nearMissBanner && (
              <div className="bg-[#0a1022]/95 border border-[#00d4ff] px-3 sm:px-4 py-1 font-display font-bold text-xs sm:text-sm tracking-widest text-[#00d4ff] uppercase shadow-lg whitespace-nowrap">
                {hud.nearMissBanner}
              </div>
            )}
            {hud.checkpointBanner && (
              <div className="bg-[#1b1108]/95 border border-[#ff6a00] px-3 sm:px-4 py-1 font-display font-bold text-xs sm:text-sm tracking-widest text-[#ff6a00] uppercase shadow-lg whitespace-nowrap">
                {hud.checkpointBanner}
              </div>
            )}
          </div>
        )}

        {/* Top-Right Cluster: Distance, Coins, Hull Integrity + Utility Buttons */}
        <div className="flex flex-col items-end gap-1.5 shrink-0">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className="hidden sm:flex bg-[#090d1b]/90 border border-slate-700/80 px-3 py-1.5 items-center gap-3">
              <div>
                <div className="text-[9px] uppercase tracking-widest text-slate-400">DIST</div>
                <div className="font-mono-num font-bold text-sm sm:text-base text-white">
                  {hud.distanceM.toLocaleString()}m
                </div>
              </div>
              <div className="w-px h-6 bg-slate-700" />
              <div>
                <div className="text-[9px] uppercase tracking-widest text-slate-400">COINS</div>
                <div className="font-mono-num font-bold text-sm sm:text-base text-amber-300 flex items-center gap-1">
                  <Coins className="w-3.5 h-3.5 text-amber-400" />
                  {hud.coinsCollected}
                </div>
              </div>
            </div>

            {/* Utility Icon Buttons (Mute, Camera, Pause) */}
            <div className="pointer-events-auto flex items-center gap-1 sm:gap-1.5">
              <button
                type="button"
                tabIndex={-1}
                aria-label={soundEnabled ? 'Mute sound' : 'Unmute sound'}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onToggleSound();
                }}
                className="w-8 h-8 sm:w-9 sm:h-9 bg-[#090d1b]/92 hover:bg-[#17223d] border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Change camera view"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onCycleCamera();
                }}
                className="w-8 h-8 sm:w-9 sm:h-9 bg-[#090d1b]/92 hover:bg-[#17223d] border border-slate-700 text-slate-200 flex items-center justify-center cursor-pointer"
              >
                <Camera className="w-4 h-4 text-[#00d4ff]" />
              </button>
              <button
                type="button"
                tabIndex={-1}
                aria-label="Pause race"
                onClick={(e) => {
                  e.currentTarget.blur();
                  onPause();
                }}
                className="w-8 h-8 sm:w-9 sm:h-9 bg-[#090d1b]/92 hover:bg-[#17223d] border border-[#ff6a00]/80 text-white flex items-center justify-center cursor-pointer"
              >
                <Pause className="w-4 h-4 text-[#ff6a00]" />
              </button>
            </div>
          </div>

          {/* Compact Mobile Distance + Coins + Hull row */}
          <div className="flex items-center gap-1.5">
            <div className="flex sm:hidden bg-[#090d1b]/90 border border-slate-700/80 px-2 py-1 items-center gap-2 text-xs font-mono-num">
              <span className="text-white font-bold">{hud.distanceM}m</span>
              <span className="text-amber-300 font-bold flex items-center gap-0.5">
                <Coins className="w-3 h-3 text-amber-400" />
                {hud.coinsCollected}
              </span>
            </div>

            {hud.mode === 'free_drive' ? (
              <button
                type="button"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onFinishFreeDrive();
                }}
                className="pointer-events-auto px-2.5 py-1 bg-[#090d1b]/90 hover:bg-[#15203a] border border-emerald-500/70 text-emerald-300 font-display font-bold text-[11px] uppercase tracking-wider cursor-pointer"
              >
                Finish Drive
              </button>
            ) : (
              <div
                className="bg-[#090d1b]/90 border border-slate-700/80 px-2 py-1 flex items-center gap-1.5"
                aria-label={`Vehicle hull ${hud.health}%`}
              >
                <span className="text-[9px] uppercase tracking-widest text-slate-400">HULL</span>
                <div className="flex gap-1">
                  {Array.from({ length: hullPips }).map((_, idx) => (
                    <div
                      key={idx}
                      className={`w-3 sm:w-4 h-2 border ${
                        idx < filledPips
                          ? hud.health <= 30
                            ? 'bg-rose-500 border-rose-300'
                            : 'bg-[#00d4ff] border-[#7ce8ff]'
                          : 'bg-slate-900 border-slate-700'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* BOTTOM SECTION: Mobile stacks Speedometer above Touch Controls; Desktop shows clean bottom corners */}
      <div className="flex flex-col gap-2.5 relative z-10">
        {/* Mobile-only compact Speedometer + Nitro strip above pedals */}
        <div className="flex md:hidden items-center justify-between bg-[#090d1b]/90 border border-slate-700/90 px-3 py-1.5">
          <div className="flex items-center gap-2.5 flex-1 mr-3">
            <span className="text-[10px] font-display font-bold uppercase text-[#00d4ff]">NITRO</span>
            <div className="flex-1 h-2 bg-slate-900 border border-slate-700 overflow-hidden">
              <div
                className="h-full"
                style={{
                  width: `${hud.nitro}%`,
                  backgroundColor: hud.nitroActive ? '#00f5d4' : '#00d4ff',
                }}
              />
            </div>
            <span className="font-mono-num text-xs text-white font-bold">{hud.nitro}%</span>
          </div>
          <div className="flex items-baseline gap-1 shrink-0">
            <span className="font-mono-num font-bold text-xl text-white leading-none">
              {hud.speedKmh}
            </span>
            <span className="text-[10px] font-display font-bold uppercase text-slate-400">KM/H</span>
          </div>
        </div>

        <div className="flex items-end justify-between gap-2">
          {/* Left Touch Controls (Mobile / Tablet steering) */}
          <div className="pointer-events-auto flex items-center gap-2 md:hidden">
            {steeringMode === 'buttons' ? (
              <>
                <button
                  type="button"
                  aria-label="Steer Left"
                  {...bindTouch('left')}
                  className="w-14 h-14 bg-[#0a0f1e]/92 active:bg-[#00d4ff] active:text-slate-950 border-2 border-[#00d4ff]/80 text-white flex items-center justify-center touch-none"
                >
                  <ArrowLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  aria-label="Steer Right"
                  {...bindTouch('right')}
                  className="w-14 h-14 bg-[#0a0f1e]/92 active:bg-[#00d4ff] active:text-slate-950 border-2 border-[#00d4ff]/80 text-white flex items-center justify-center touch-none"
                >
                  <ArrowRight className="w-6 h-6" />
                </button>
              </>
            ) : (
              <div className="bg-[#0a0f1e]/88 border border-slate-700 px-3 py-2 text-[11px] uppercase tracking-wider text-[#00d4ff] font-display font-bold">
                Tilt to Steer
              </div>
            )}
          </div>

          {/* Desktop subtle control key strip on bottom-left */}
          <div className="hidden md:flex items-center gap-3 bg-[#070b16]/80 px-3 py-1 text-[11px] uppercase tracking-wider text-slate-200 font-semibold">
            <span>WASD / Arrows Steer</span>
            <span>·</span>
            <span>Space Nitro</span>
            <span>·</span>
            <span>C Cam ({hud.cameraMode})</span>
            <span>·</span>
            <span>Esc Pause</span>
          </div>

          {/* Mobile Pedals (Right) */}
          <div className="pointer-events-auto flex items-end gap-1.5 md:hidden">
            <button
              type="button"
              aria-label="Brake"
              {...bindTouch('brake')}
              className="w-13 h-13 bg-[#1f0c12]/92 active:bg-rose-500 border-2 border-rose-500/80 text-rose-200 font-display font-bold text-xs uppercase touch-none"
            >
              BRK
            </button>
            <button
              type="button"
              aria-label="Nitro Boost"
              {...bindTouch('nitro')}
              className="w-13 h-13 bg-[#0b1630]/92 active:bg-[#00d4ff] active:text-slate-950 border-2 border-[#00d4ff] text-[#00d4ff] flex items-center justify-center touch-none"
            >
              <Flame className="w-5 h-5" />
            </button>
            <button
              type="button"
              aria-label="Accelerate"
              {...bindTouch('accelerate')}
              className="w-14 h-14 bg-[#241306]/92 active:bg-[#ff6a00] active:text-slate-950 border-2 border-[#ff6a00] text-[#ff6a00] font-display font-bold text-xs uppercase touch-none"
            >
              GAS
            </button>
          </div>

          {/* Desktop Speedometer & Nitro Gauge */}
          <div className="hidden md:flex bg-[#090d1b]/90 border border-slate-700/90 px-4 py-2.5 items-center gap-4">
            {/* Nitro Bar */}
            <div className="w-28">
              <div className="flex items-center justify-between text-[10px] font-display font-bold uppercase tracking-wider">
                <span className={hud.nitroActive ? 'text-[#00d4ff]' : 'text-slate-400'}>NITRO</span>
                <span className="font-mono-num text-white">{hud.nitro}%</span>
              </div>
              <div className="mt-1 h-2.5 bg-slate-900 border border-slate-700 overflow-hidden">
                <div
                  className="h-full transition-all duration-75"
                  style={{
                    width: `${hud.nitro}%`,
                    backgroundColor: hud.nitroActive ? '#00f5d4' : '#00d4ff',
                  }}
                />
              </div>
              <div className="mt-1 flex items-center justify-between text-[10px] text-slate-400 font-mono-num">
                <span>Near Miss: {hud.nearMisses}</span>
                {hud.nearMissStreak > 1 && (
                  <span className="text-[#9b5cff] font-bold">x{hud.nearMissStreak}</span>
                )}
              </div>
            </div>

            {/* Custom SVG Speedometer Dial */}
            <div className="relative w-24 h-16 flex flex-col items-center justify-end">
              <svg viewBox="0 0 120 72" className="w-24 h-16 overflow-visible" aria-hidden="true">
                <path
                  d="M 12 64 A 48 48 0 0 1 108 64"
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="8"
                  strokeLinecap="butt"
                />
                <path
                  d="M 12 64 A 48 48 0 0 1 108 64"
                  fill="none"
                  stroke={hud.nitroActive ? '#00f5d4' : '#ff6a00'}
                  strokeWidth="8"
                  strokeDasharray={arcTotal}
                  strokeDashoffset={arcOffset}
                  strokeLinecap="butt"
                />
              </svg>
              <div className="absolute bottom-0 text-center">
                <div
                  className="font-mono-num font-bold text-2xl text-white leading-none"
                  data-testid="hud-speed"
                >
                  {hud.speedKmh}
                </div>
                <div className="text-[9px] font-display font-bold uppercase tracking-widest text-slate-400">
                  KM/H
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
