import { useState } from 'react';
import { Award, CheckCircle2, Coins, Flag, Play, X } from 'lucide-react';
import { ACHIEVEMENTS, ENVIRONMENT_MAP, MISSIONS } from '../game/catalog';
import { getAchievementProgress } from '../game/rules';
import type { PlayerSave } from '../game/types';

interface MissionsModalProps {
  save: PlayerSave;
  onStartMission: (missionId: string) => void;
  onClaimAchievement: (achievementId: string) => void;
  onClose: () => void;
}

export function MissionsModal({
  save,
  onStartMission,
  onClaimAchievement,
  onClose,
}: MissionsModalProps) {
  const [tab, setTab] = useState<'missions' | 'achievements'>('missions');

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Missions and Achievements"
    >
      <div className="w-full max-w-3xl max-h-[88vh] bg-[#0a0f1e] border border-slate-700 shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-[#0d1428]">
          <div className="flex items-center gap-3">
            <h2 className="font-display font-bold text-xl uppercase tracking-wider text-white">
              Missions & Achievements
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close Missions"
            onClick={onClose}
            className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="px-5 pt-3 flex gap-2 border-b border-slate-800 bg-[#0b1122]">
          <button
            type="button"
            onClick={() => setTab('missions')}
            className={`px-4 py-2 font-display font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 border-b-2 cursor-pointer ${
              tab === 'missions'
                ? 'border-[#00d4ff] text-[#00d4ff]'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Flag className="w-3.5 h-3.5" /> Street Missions ({save.completedMissions.length}/{MISSIONS.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('achievements')}
            className={`px-4 py-2 font-display font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 border-b-2 cursor-pointer ${
              tab === 'achievements'
                ? 'border-[#ff6a00] text-[#ff6a00]'
                : 'border-transparent text-slate-400 hover:text-white'
            }`}
          >
            <Award className="w-3.5 h-3.5" /> Achievements ({save.claimedAchievements.length}/{ACHIEVEMENTS.length})
          </button>
        </div>

        <div className="p-5 overflow-y-auto sr-scroll space-y-3">
          {tab === 'missions' &&
            MISSIONS.map((m) => {
              const done = save.completedMissions.includes(m.id);
              const env = ENVIRONMENT_MAP[m.environment];
              return (
                <div
                  key={m.id}
                  className="bg-[#0e1526] border border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-base text-white">{m.title}</span>
                      <span
                        className="text-[10px] font-bold uppercase px-1.5 py-0.5 bg-slate-800 text-slate-300"
                        style={{ borderLeft: `3px solid ${env.accentHex}` }}
                      >
                        {env.name}
                      </span>
                      {done && (
                        <span className="text-[10px] font-bold uppercase text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Cleared
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-300">{m.description}</p>
                    <div className="flex flex-wrap gap-3 text-[11px] font-mono-num text-slate-400 pt-1">
                      <span>Target: {m.targetDistanceM}m</span>
                      <span>Coins: {m.targetCoins}</span>
                      <span>Near Miss: {m.targetNearMisses}</span>
                      <span>Max Hits: {m.maxCollisions}</span>
                      <span>Time: {m.timeLimitSec}s</span>
                    </div>
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0">
                    <div className="text-right font-mono-num">
                      <div className="text-amber-300 font-bold text-sm flex items-center gap-1">
                        <Coins className="w-3.5 h-3.5" /> +{m.rewardCoins}
                      </div>
                      <div className="text-[11px] text-[#00d4ff]">+{m.rewardXp} XP</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onStartMission(m.id)}
                      className="px-4 py-1.5 bg-[#ff6a00] hover:bg-[#ff7d20] text-slate-950 font-display font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer clip-slant"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      {done ? 'Replay' : 'Accept'}
                    </button>
                  </div>
                </div>
              );
            })}

          {tab === 'achievements' &&
            ACHIEVEMENTS.map((ach) => {
              const val = getAchievementProgress(save, ach);
              const pct = Math.min(100, Math.round((val / ach.target) * 100));
              const claimed = save.claimedAchievements.includes(ach.id);
              const ready = val >= ach.target && !claimed;

              return (
                <div
                  key={ach.id}
                  className="bg-[#0e1526] border border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-bold text-sm text-white">{ach.title}</span>
                      <span className="font-mono-num text-xs text-slate-400">
                        {Math.min(val, ach.target).toLocaleString()} / {ach.target.toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">{ach.description}</p>
                    <div className="mt-2 h-1.5 w-full bg-slate-800 overflow-hidden">
                      <div
                        className="h-full bg-[#00d4ff]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-3">
                    <span className="font-mono-num text-xs font-bold text-amber-300">
                      +{ach.rewardCoins}c
                    </span>
                    <button
                      type="button"
                      disabled={!ready}
                      onClick={() => onClaimAchievement(ach.id)}
                      className={`px-3.5 py-1.5 font-display font-bold text-xs uppercase tracking-wider cursor-pointer disabled:cursor-not-allowed ${
                        claimed
                          ? 'bg-emerald-950 text-emerald-400 border border-emerald-700'
                          : ready
                            ? 'bg-[#00d4ff] hover:bg-[#38e0ff] text-slate-950'
                            : 'bg-slate-800 text-slate-500'
                      }`}
                    >
                      {claimed ? 'Claimed' : ready ? 'Claim' : 'In Progress'}
                    </button>
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
