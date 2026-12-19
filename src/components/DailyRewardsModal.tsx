import { Check, Coins, Gift, X } from 'lucide-react';
import { DAILY_REWARDS } from '../game/catalog';
import { canClaimDailyReward } from '../game/rules';
import { getTodayDateIso } from '../game/storage';
import type { PlayerSave } from '../game/types';

interface DailyRewardsModalProps {
  save: PlayerSave;
  onClaim: () => void;
  onClose: () => void;
}

export function DailyRewardsModal({ save, onClaim, onClose }: DailyRewardsModalProps) {
  const today = getTodayDateIso();
  const canClaim = canClaimDailyReward(save, today);
  const activeIndex = save.dailyRewardStreak % DAILY_REWARDS.length;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Daily Rewards"
    >
      <div className="w-full max-w-2xl bg-[#0a0f1e] border border-slate-700 shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-[#0d1428]">
          <div className="flex items-center gap-2.5">
            <Gift className="w-5 h-5 text-[#ff6a00]" />
            <div>
              <h2 className="font-display font-bold text-xl uppercase tracking-wider text-white">
                Daily Login Rewards
              </h2>
              <p className="text-xs text-slate-400">
                Streak Day {save.dailyRewardStreak} · Return every day for bigger coin drops.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Daily Rewards"
            onClick={onClose}
            className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {DAILY_REWARDS.map((r, idx) => {
              const lastClaimedIdx =
                save.dailyRewardStreak > 0
                  ? (save.dailyRewardStreak - 1) % DAILY_REWARDS.length
                  : -1;
              const isPast = canClaim ? idx < activeIndex : idx <= lastClaimedIdx;
              const isCurrent = canClaim && idx === activeIndex;
              return (
                <div
                  key={r.day}
                  className={`p-3 border flex flex-col justify-between ${
                    isCurrent
                      ? 'bg-[#17213d] border-[#ff6a00]'
                      : isPast
                        ? 'bg-[#0c1424] border-emerald-700/60 opacity-75'
                        : 'bg-[#0d1324] border-slate-800'
                  } ${idx === 6 ? 'col-span-2 sm:col-span-2' : ''}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-display font-bold uppercase tracking-wider text-slate-400">
                      Day {r.day}
                    </span>
                    {isPast && <Check className="w-4 h-4 text-emerald-400" />}
                  </div>
                  <div className="mt-2 font-display font-bold text-sm text-white">{r.label}</div>
                  <div className="mt-2 flex items-center justify-between font-mono-num text-xs">
                    <span className="text-amber-300 font-bold flex items-center gap-1">
                      <Coins className="w-3.5 h-3.5" /> {r.coins}
                    </span>
                    <span className="text-[#00d4ff]">+{r.xp} XP</span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex items-center justify-between gap-3 pt-4 border-t border-slate-800">
            <div className="text-xs text-slate-400">
              {canClaim
                ? `Day ${DAILY_REWARDS[activeIndex].day} crate is ready to claim!`
                : 'Today’s reward has already been claimed. Come back tomorrow!'}
            </div>
            <button
              type="button"
              disabled={!canClaim}
              onClick={onClaim}
              className={`px-6 py-2.5 font-display font-bold text-sm uppercase tracking-wider cursor-pointer disabled:cursor-not-allowed clip-slant ${
                canClaim
                  ? 'bg-[#ff6a00] hover:bg-[#ff7d20] text-slate-950'
                  : 'bg-slate-800 text-slate-500'
              }`}
            >
              {canClaim ? 'Claim Reward' : 'Claimed Today'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
