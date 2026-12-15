import {
  Car,
  Coins,
  Compass,
  Flag,
  Gift,
  HelpCircle,
  Info,
  Play,
  Settings,
  Trophy,
} from 'lucide-react';
import { ENVIRONMENT_MAP, GAME_MODES, VEHICLE_MAP } from '../game/catalog';
import { canClaimDailyReward, getLevelInfo } from '../game/rules';
import { getTodayDateIso } from '../game/storage';
import type { MenuPanel, PlayerSave } from '../game/types';
import { TitleLogo } from './TitleLogo';

interface MainMenuProps {
  save: PlayerSave;
  onStartRace: () => void;
  onOpenPanel: (panel: MenuPanel) => void;
}

export function MainMenu({ save, onStartRace, onOpenPanel }: MainMenuProps) {
  const levelInfo = getLevelInfo(save.xp);
  const selectedCar = VEHICLE_MAP[save.selectedVehicleId];
  const selectedEnv = ENVIRONMENT_MAP[save.selectedEnvironmentId];
  const selectedModeInfo = GAME_MODES.find((m) => m.id === save.selectedMode) ?? GAME_MODES[0];
  const dailyAvailable = canClaimDailyReward(save, getTodayDateIso());

  return (
    <div className="fixed inset-0 pointer-events-none flex flex-col justify-between p-4 sm:p-6 lg:p-8 z-20">
      {/* Top Bar: Profile + Coins + Progression (left-aligned + top-right coin bank) */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="pointer-events-auto bg-[#0a0f1e]/92 border border-slate-700/80 border-l-4 border-l-[#00d4ff] px-4 py-2.5 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#11192e] border border-[#00d4ff]/60 flex items-center justify-center font-display font-bold text-lg text-[#00d4ff] tabular-nums">
              {levelInfo.level}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display font-bold text-sm tracking-wider text-white">
                  {save.playerName}
                </span>
                <span className="text-[11px] font-bold uppercase tracking-widest text-[#00d4ff]">
                  LVL {levelInfo.level}
                </span>
              </div>
              <div className="mt-1 w-36 h-1.5 bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-[#00d4ff]"
                  style={{ width: `${Math.round(levelInfo.progress * 100)}%` }}
                />
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400 font-mono-num">
                {levelInfo.currentLevelXp} / {levelInfo.nextLevelXp} XP
              </div>
            </div>
          </div>
        </div>

        {/* Top-Right: Coins + Career Summary */}
        <div className="pointer-events-auto flex items-center gap-2 sm:gap-3">
          <div className="hidden md:flex items-center gap-4 bg-[#0a0f1e]/92 border border-slate-700/80 px-4 py-2 text-xs">
            <div>
              <div className="text-slate-400 uppercase tracking-wider text-[10px]">Best Dist</div>
              <div className="font-mono-num font-bold text-white text-sm">
                {Math.round(save.bestDistanceM).toLocaleString()}m
              </div>
            </div>
            <div className="w-px h-6 bg-slate-700" />
            <div>
              <div className="text-slate-400 uppercase tracking-wider text-[10px]">Races</div>
              <div className="font-mono-num font-bold text-white text-sm">{save.totalRaces}</div>
            </div>
            <div className="w-px h-6 bg-slate-700" />
            <div>
              <div className="text-slate-400 uppercase tracking-wider text-[10px]">Garage</div>
              <div className="font-mono-num font-bold text-[#9b5cff] text-sm">
                {save.ownedVehicles.length}/8
              </div>
            </div>
          </div>

          <div
            className="bg-[#0a0f1e]/92 border border-[#ff6a00]/70 px-4 py-2 flex items-center gap-2 shadow-lg"
            aria-label={`Coins balance ${save.coins}`}
          >
            <Coins className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="font-mono-num font-bold text-amber-300 text-base">
              {save.coins.toLocaleString()}
            </span>
          </div>
        </div>
      </div>

      {/* Main Middle Section: Left Command Column (leaving 60%+ right viewport open for live 3D car) */}
      <div className="flex flex-col justify-center my-auto max-w-[380px] w-full pointer-events-auto">
        <div className="bg-[#080c18]/88 border border-slate-800/90 p-5 sm:p-6 shadow-2xl clip-chamfer">
          <TitleLogo />

          {/* Current Setup Summary */}
          <div className="mt-4 bg-[#0e1528] border border-slate-700/70 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
            <div className="min-w-0">
              <div className="text-[10px] uppercase tracking-widest text-slate-400">Active Ride</div>
              <div className="font-display font-bold text-white truncate text-sm">
                {selectedCar.name}
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="text-[10px] uppercase tracking-widest text-[#00d4ff]">
                {selectedModeInfo.name}
              </div>
              <div className="text-slate-300 font-semibold">{selectedEnv.name}</div>
            </div>
          </div>

          {/* Primary Play CTA */}
          <button
            type="button"
            data-start="true"
            onClick={onStartRace}
            className="mt-4 w-full bg-[#ff6a00] hover:bg-[#ff7d20] active:bg-[#e55d00] text-slate-950 font-display font-bold text-xl tracking-widest uppercase py-3.5 px-6 flex items-center justify-center gap-3 transition-colors cursor-pointer clip-slant shadow-lg"
          >
            <Play className="w-6 h-6 fill-current" />
            PLAY RACE
          </button>

          {/* Primary Navigation Grid */}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onOpenPanel('garage')}
              className="bg-[#111930] hover:bg-[#192547] border border-[#00d4ff]/50 text-white font-display font-semibold text-sm tracking-wider uppercase py-2.5 px-3 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Car className="w-4 h-4 text-[#00d4ff] shrink-0" />
              Garage
            </button>
            <button
              type="button"
              onClick={() => onOpenPanel('modes')}
              className="bg-[#111930] hover:bg-[#192547] border border-[#9b5cff]/50 text-white font-display font-semibold text-sm tracking-wider uppercase py-2.5 px-3 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Compass className="w-4 h-4 text-[#9b5cff] shrink-0" />
              Game Modes
            </button>
            <button
              type="button"
              onClick={() => onOpenPanel('missions')}
              className="bg-[#111930] hover:bg-[#192547] border border-slate-700 text-slate-100 font-display font-semibold text-sm tracking-wider uppercase py-2.5 px-3 flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Flag className="w-4 h-4 text-amber-400 shrink-0" />
              Missions
            </button>
            <button
              type="button"
              onClick={() => onOpenPanel('daily')}
              className="bg-[#111930] hover:bg-[#192547] border border-slate-700 text-slate-100 font-display font-semibold text-sm tracking-wider uppercase py-2.5 px-3 flex items-center justify-between gap-2 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Gift className="w-4 h-4 text-[#ff6a00] shrink-0" />
                Daily
              </span>
              {dailyAvailable && (
                <span className="text-[10px] font-bold bg-[#ff6a00] text-slate-950 px-1.5 py-0.5 uppercase">
                  NEW
                </span>
              )}
            </button>
          </div>

          {/* Secondary Utility Actions */}
          <div className="mt-2.5 grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onOpenPanel('settings')}
              className="bg-[#0c1222] hover:bg-[#151e36] border border-slate-800 text-slate-300 hover:text-white text-xs font-semibold uppercase tracking-wider py-2 px-2 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-slate-400" />
              Settings
            </button>
            <button
              type="button"
              onClick={() => onOpenPanel('howto')}
              className="bg-[#0c1222] hover:bg-[#151e36] border border-slate-800 text-slate-300 hover:text-white text-xs font-semibold uppercase tracking-wider py-2 px-2 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
              Controls
            </button>
            <button
              type="button"
              onClick={() => onOpenPanel('about')}
              className="bg-[#0c1222] hover:bg-[#151e36] border border-slate-800 text-slate-300 hover:text-white text-xs font-semibold uppercase tracking-wider py-2 px-2 flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Info className="w-3.5 h-3.5 text-slate-400" />
              About
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Safe Margin: Flat Control Hint + Mobile Career Stats */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200">
        <div className="bg-[#070b16]/85 px-3 py-1 tracking-wider uppercase font-semibold">
          WASD / Arrows Drive · Space Nitro · C Camera · Esc Pause · Drag Car to Inspect
        </div>
        <div className="bg-[#070b16]/85 px-3 py-1 flex items-center gap-3 text-slate-200 font-mono-num">
          <span className="flex items-center gap-1">
            <Trophy className="w-3.5 h-3.5 text-amber-400" />
            Best Score: {save.bestScore.toLocaleString()}
          </span>
        </div>
      </div>
    </div>
  );
}
