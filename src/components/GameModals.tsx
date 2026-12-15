import { Car, Coins, Home, Play, RotateCcw, Settings, Trophy } from 'lucide-react';
import { ENVIRONMENT_MAP, GAME_MODES } from '../game/catalog';
import type { RunResult } from '../game/types';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onOpenSettings: () => void;
  onMainMenu: () => void;
}

export function PauseModal({
  onResume,
  onRestart,
  onOpenSettings,
  onMainMenu,
}: PauseModalProps) {
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Race Paused"
    >
      <div className="w-full max-w-sm bg-[#0a0f1e] border border-slate-700 border-t-4 border-t-[#00d4ff] p-6 shadow-2xl">
        <h2 className="font-display font-bold text-2xl uppercase tracking-widest text-white text-center">
          RACE PAUSED
        </h2>
        <p className="text-xs text-slate-400 text-center mt-1">
          Press Escape or Resume to jump back onto the highway.
        </p>

        <div className="mt-5 space-y-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 bg-[#ff6a00] hover:bg-[#ff7d20] text-slate-950 font-display font-bold text-base uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer clip-slant"
          >
            <Play className="w-5 h-5 fill-current" /> Resume
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="w-full py-2.5 bg-[#121a30] hover:bg-[#1a2647] border border-[#00d4ff]/50 text-white font-display font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4 text-[#00d4ff]" /> Restart Race
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full py-2.5 bg-[#121a30] hover:bg-[#1a2647] border border-slate-700 text-slate-200 font-display font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
          >
            <Settings className="w-4 h-4 text-slate-400" /> Settings
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="w-full py-2.5 bg-[#0e1424] hover:bg-[#172038] border border-slate-800 text-slate-300 font-display font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4 text-slate-400" /> Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}

interface ResultsModalProps {
  result: RunResult;
  onReplay: () => void;
  onOpenGarage: () => void;
  onMainMenu: () => void;
}

export function ResultsModal({
  result,
  onReplay,
  onOpenGarage,
  onMainMenu,
}: ResultsModalProps) {
  const modeInfo = GAME_MODES.find((m) => m.id === result.mode) ?? GAME_MODES[0];
  const envInfo = ENVIRONMENT_MAP[result.environmentId];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Race Results"
    >
      <div
        className={`w-full max-w-lg bg-[#0a0f1e] border border-slate-700 border-t-4 p-6 shadow-2xl ${
          result.victory ? 'border-t-emerald-400' : 'border-t-[#ff6a00]'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-display font-bold uppercase tracking-widest text-[#00d4ff]">
              {modeInfo.name} · {envInfo.name}
            </div>
            <h2 className="font-display font-bold text-3xl uppercase tracking-wider text-white mt-0.5">
              {result.victory ? 'FINISH LINE!' : 'RACE OVER'}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">{result.reason}</p>
          </div>
          {result.isNewBestScore && (
            <div className="bg-amber-400/15 border border-amber-400 px-2.5 py-1 text-[11px] font-display font-bold uppercase text-amber-300 flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5" /> New Best
            </div>
          )}
        </div>

        {/* Primary Metrics Grid */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          <div className="bg-[#0e1526] border border-slate-800 p-3">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Final Score</div>
            <div className="font-mono-num font-bold text-xl text-white mt-0.5">
              {result.score.toLocaleString()}
            </div>
          </div>
          <div className="bg-[#0e1526] border border-slate-800 p-3">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Best Score</div>
            <div className="font-mono-num font-bold text-xl text-[#00d4ff] mt-0.5">
              {result.bestScore.toLocaleString()}
            </div>
          </div>
          <div className="bg-[#0e1526] border border-slate-800 p-3">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Distance</div>
            <div className="font-mono-num font-bold text-xl text-white mt-0.5">
              {result.distanceM.toLocaleString()}m
            </div>
          </div>
          <div className="bg-[#0e1526] border border-slate-800 p-3">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Top Speed</div>
            <div className="font-mono-num font-bold text-lg text-slate-200 mt-0.5">
              {result.maxSpeedKmh} KM/H
            </div>
          </div>
          <div className="bg-[#0e1526] border border-slate-800 p-3">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">Near Misses</div>
            <div className="font-mono-num font-bold text-lg text-[#9b5cff] mt-0.5">
              {result.nearMisses}
            </div>
          </div>
          <div className="bg-[#0e1526] border border-slate-800 p-3">
            <div className="text-[10px] uppercase tracking-wider text-slate-400">XP Earned</div>
            <div className="font-mono-num font-bold text-lg text-emerald-400 mt-0.5">
              +{result.xpEarned}
            </div>
          </div>
        </div>

        {/* Coins Breakdown Banner */}
        <div className="mt-4 bg-[#141b30] border border-amber-500/50 px-4 py-3 flex items-center justify-between">
          <div>
            <div className="text-[10px] uppercase tracking-widest text-amber-300 font-bold">
              Coins Earned
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5 font-mono-num">
              Distance +{result.coinsFromDistance} · Pickups/Misses +{result.coinsFromRun}
              {result.coinsFromMission > 0 ? ` · Bonus +${result.coinsFromMission}` : ''}
            </div>
          </div>
          <div className="font-mono-num font-bold text-2xl text-amber-300 flex items-center gap-1.5">
            <Coins className="w-5 h-5 text-amber-400" /> +{result.totalCoinsEarned.toLocaleString()}
          </div>
        </div>

        {result.leveledUp && (
          <div className="mt-3 bg-[#0e1d36] border border-[#00d4ff] px-4 py-2 text-xs font-display font-bold uppercase tracking-wider text-[#00d4ff] text-center">
            LEVEL UP! You reached Driver Level {result.newLevel}
          </div>
        )}

        {/* Action Buttons */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <button
            type="button"
            data-start="true"
            onClick={onReplay}
            className="sm:col-span-3 py-3 bg-[#ff6a00] hover:bg-[#ff7d20] text-slate-950 font-display font-bold text-base uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer clip-slant"
          >
            <RotateCcw className="w-5 h-5" /> Replay Race
          </button>
          <button
            type="button"
            onClick={onOpenGarage}
            className="sm:col-span-2 py-2.5 bg-[#121a30] hover:bg-[#1a2647] border border-[#00d4ff]/50 text-white font-display font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
          >
            <Car className="w-4 h-4 text-[#00d4ff]" /> Garage & Upgrades
          </button>
          <button
            type="button"
            onClick={onMainMenu}
            className="py-2.5 bg-[#0e1424] hover:bg-[#172038] border border-slate-700 text-slate-200 font-display font-bold text-sm uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
          >
            <Home className="w-4 h-4" /> Menu
          </button>
        </div>
      </div>
    </div>
  );
}
