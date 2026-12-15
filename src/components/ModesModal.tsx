import { Check, Coins, Lock, MapPin, Play, X } from 'lucide-react';
import { ENVIRONMENTS, GAME_MODES, MISSIONS } from '../game/catalog';
import { getLevelInfo } from '../game/rules';
import type { EnvironmentId, GameMode, PlayerSave } from '../game/types';

interface ModesModalProps {
  save: PlayerSave;
  onSelectMode: (mode: GameMode) => void;
  onSelectOrUnlockEnv: (envId: EnvironmentId) => { ok: boolean; error?: string };
  onSelectMission: (missionId: string) => void;
  onStartRace: () => void;
  onClose: () => void;
}

export function ModesModal({
  save,
  onSelectMode,
  onSelectOrUnlockEnv,
  onSelectMission,
  onStartRace,
  onClose,
}: ModesModalProps) {
  const { level } = getLevelInfo(save.xp);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Game Modes and Environments"
    >
      <div className="w-full max-w-4xl max-h-[90vh] bg-[#0a0f1e] border border-slate-700 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-[#0d1428]">
          <div>
            <h2 className="font-display font-bold text-xl uppercase tracking-wider text-white">
              Game Modes & Environments
            </h2>
            <p className="text-xs text-slate-400">
              Choose how you race and where you burn rubber.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close Game Modes"
            onClick={onClose}
            className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 overflow-y-auto sr-scroll space-y-6">
          {/* 5 Game Modes */}
          <div>
            <h3 className="font-display font-bold text-xs uppercase tracking-widest text-[#00d4ff] mb-2.5">
              1. Select Game Mode
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {GAME_MODES.map((m) => {
                const selected = save.selectedMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => onSelectMode(m.id)}
                    className={`text-left p-3.5 border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#13203d] border-[#00d4ff]'
                        : 'bg-[#0e1526] border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-display font-bold text-base text-white">{m.name}</span>
                      {selected && <Check className="w-4 h-4 text-[#00d4ff]" />}
                    </div>
                    <p className="text-xs text-slate-300 mt-1">{m.shortDesc}</p>
                    <p className="text-[11px] text-slate-400 mt-1.5 leading-snug">{m.rules}</p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mission selector if Mission Mode is selected */}
          {save.selectedMode === 'mission' && (
            <div>
              <h3 className="font-display font-bold text-xs uppercase tracking-widest text-amber-400 mb-2.5">
                2. Select Mission Contract
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {MISSIONS.map((mission) => {
                  const selected = save.selectedMissionId === mission.id;
                  const completed = save.completedMissions.includes(mission.id);
                  return (
                    <button
                      key={mission.id}
                      type="button"
                      onClick={() => onSelectMission(mission.id)}
                      className={`text-left p-3 border cursor-pointer ${
                        selected
                          ? 'bg-[#1c1a2e] border-amber-400'
                          : 'bg-[#0e1526] border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-display font-bold text-sm text-white">
                          {mission.title}
                        </span>
                        <span className="text-[11px] font-mono-num text-amber-300">
                          {completed ? 'COMPLETED' : `+${mission.rewardCoins}c`}
                        </span>
                      </div>
                      <p className="text-xs text-slate-400 mt-1">{mission.description}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 5 Selectable Environments */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="font-display font-bold text-xs uppercase tracking-widest text-[#ff6a00]">
                {save.selectedMode === 'mission'
                  ? '3. Environments (Mission uses its assigned route)'
                  : '2. Select Environment'}
              </h3>
              <span className="text-xs text-slate-400 font-mono-num">
                Coins: {save.coins.toLocaleString()} · LVL {level}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {ENVIRONMENTS.map((env) => {
                const unlocked =
                  save.unlockedEnvironments.includes(env.id) || level >= env.unlockLevel;
                const selected = save.selectedEnvironmentId === env.id;
                return (
                  <button
                    key={env.id}
                    type="button"
                    onClick={() => onSelectOrUnlockEnv(env.id)}
                    className={`text-left p-3.5 border transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#13203d] border-[#ff6a00]'
                        : 'bg-[#0e1526] border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div
                      className="h-2 w-full mb-2.5"
                      style={{
                        background: `linear-gradient(90deg, ${env.skyTop}, ${env.skyHorizon}, ${env.accentHex})`,
                      }}
                    />
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display font-bold text-sm text-white flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5" style={{ color: env.accentHex }} />
                        {env.name}
                      </span>
                      {unlocked ? (
                        selected ? (
                          <span className="text-[10px] font-bold uppercase text-[#ff6a00]">
                            Selected
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold uppercase text-emerald-400">
                            Ready
                          </span>
                        )
                      ) : (
                        <span className="text-[11px] font-mono-num text-amber-300 flex items-center gap-1">
                          <Lock className="w-3 h-3" /> {env.unlockCost}c
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">{env.subtitle}</p>
                    {!unlocked && (
                      <div className="mt-1.5 text-[10px] text-slate-500 flex items-center gap-1">
                        <Coins className="w-3 h-3 text-amber-400" /> Unlock for {env.unlockCost}c or reach LVL {env.unlockLevel}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Footer CTA */}
        <div className="px-5 py-3.5 border-t border-slate-800 bg-[#0d1428] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 font-display font-semibold text-sm uppercase cursor-pointer"
          >
            Back
          </button>
          <button
            type="button"
            onClick={onStartRace}
            className="px-6 py-2 bg-[#ff6a00] hover:bg-[#ff7d20] text-slate-950 font-display font-bold text-sm uppercase tracking-wider flex items-center gap-2 cursor-pointer clip-slant"
          >
            <Play className="w-4 h-4 fill-current" /> Launch Race
          </button>
        </div>
      </div>
    </div>
  );
}
