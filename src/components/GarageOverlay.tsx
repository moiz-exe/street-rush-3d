import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Lock,
  Paintbrush,
  Play,
  Wrench,
  Zap,
} from 'lucide-react';
import {
  BODY_PAINT_SWATCHES,
  MAX_UPGRADE_LEVEL,
  NEON_SWATCHES,
  RIM_STYLES,
  SPOILER_STYLES,
  UPGRADE_LABELS,
  VEHICLE_MAP,
  VEHICLES,
  WHEEL_COLOR_SWATCHES,
} from '../game/catalog';
import { getEffectiveVehicleStats, getUpgradeCost } from '../game/rules';
import type {
  PlayerSave,
  UpgradeKey,
  VehicleCustomization,
  VehicleId,
} from '../game/types';

interface GarageOverlayProps {
  save: PlayerSave;
  previewVehicleId: VehicleId;
  onPreviewVehicle: (id: VehicleId) => void;
  onSelectOrBuyVehicle: (id: VehicleId) => { ok: boolean; error?: string };
  onUpdateCustomization: (id: VehicleId, patch: Partial<VehicleCustomization>) => void;
  onBuyUpgrade: (id: VehicleId, key: UpgradeKey) => { ok: boolean; error?: string };
  onBack: () => void;
  onRaceNow: () => void;
}

type GarageTab = 'cars' | 'customize' | 'upgrades';

export function GarageOverlay({
  save,
  previewVehicleId,
  onPreviewVehicle,
  onSelectOrBuyVehicle,
  onUpdateCustomization,
  onBuyUpgrade,
  onBack,
  onRaceNow,
}: GarageOverlayProps) {
  const [tab, setTab] = useState<GarageTab>('cars');
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const feedbackTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) window.clearTimeout(feedbackTimerRef.current);
    };
  }, []);

  const spec = VEHICLE_MAP[previewVehicleId];
  const isOwned = save.ownedVehicles.includes(previewVehicleId);
  const isSelected = save.selectedVehicleId === previewVehicleId;
  const custom = save.customizations[previewVehicleId];
  const upgrades = save.upgrades[previewVehicleId];
  const stats = getEffectiveVehicleStats(spec, upgrades);

  const showNote = (msg: string) => {
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    setFeedback(msg);
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback(null);
      feedbackTimerRef.current = null;
    }, 2200);
  };

  const handlePrimaryCarAction = () => {
    const res = onSelectOrBuyVehicle(previewVehicleId);
    if (!res.ok && res.error) {
      showNote(res.error);
    } else if (!isOwned) {
      showNote(`Unlocked ${spec.name}!`);
    } else {
      showNote(`Selected ${spec.name}`);
    }
  };

  const handleUpgrade = (key: UpgradeKey) => {
    const res = onBuyUpgrade(previewVehicleId, key);
    if (!res.ok && res.error) {
      showNote(res.error);
    } else {
      showNote(`Upgraded ${key.toUpperCase()}!`);
    }
  };

  const statRows = [
    { label: 'Top Speed', shortLabel: 'SPEED', val: `${stats.topSpeedKmh} KM/H`, pct: Math.min(100, (stats.topSpeedKmh / 410) * 100), color: '#00d4ff' },
    { label: 'Acceleration', shortLabel: 'ACCEL', val: `${stats.acceleration}`, pct: stats.acceleration, color: '#ff6a00' },
    { label: 'Handling', shortLabel: 'GRIP', val: `${stats.handling}`, pct: stats.handling, color: '#22c55e' },
    { label: 'Braking', shortLabel: 'BRAKE', val: `${stats.braking}`, pct: stats.braking, color: '#facc15' },
    { label: 'Nitro', shortLabel: 'NITRO', val: `${stats.nitroPower}`, pct: stats.nitroPower, color: '#a855f7' },
  ];

  return (
    <div className="fixed inset-0 pointer-events-none flex flex-col justify-between p-3 sm:p-5 z-30">
      {/* Top Bar: Back + Vehicle Header + Coins + Race */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="pointer-events-auto flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="bg-[#0b1020]/95 hover:bg-[#17223d] border border-slate-700 text-white px-3.5 py-2 font-display font-bold text-sm uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4 text-[#00d4ff]" />
            Menu
          </button>

          <div className="bg-[#0b1020]/95 border border-slate-700/80 border-l-4 border-l-[#ff6a00] px-4 py-1.5">
            <div className="text-[10px] uppercase tracking-widest text-[#00d4ff] font-bold">
              {spec.category}
            </div>
            <div className="font-display font-bold text-base sm:text-lg text-white leading-tight">
              {spec.name}
            </div>
          </div>
        </div>

        {/* Compact Live Stats Badge (Top-Center/Right without obstructing central car) */}
        <div className="pointer-events-auto flex items-center gap-2 sm:gap-3">
          <div className="hidden lg:flex items-center gap-4 bg-[#0b1020]/95 border border-slate-700/80 px-4 py-2">
            {statRows.map((s) => (
              <div key={s.label} className="w-20">
                <div className="flex justify-between text-[10px] uppercase text-slate-400">
                  <span>{s.shortLabel}</span>
                  <span className="font-mono-num text-white font-bold">{s.val.replace(' KM/H', '')}</span>
                </div>
                <div className="mt-1 h-1.5 bg-slate-800 overflow-hidden">
                  <div className="h-full" style={{ width: `${s.pct}%`, backgroundColor: s.color }} />
                </div>
              </div>
            ))}
          </div>

          <div className="bg-[#0b1020]/95 border border-[#ff6a00]/70 px-3.5 py-2 flex items-center gap-1.5">
            <Coins className="w-4 h-4 text-amber-400" />
            <span className="font-mono-num font-bold text-amber-300 text-sm sm:text-base">
              {save.coins.toLocaleString()}
            </span>
          </div>

          <button
            type="button"
            onClick={onRaceNow}
            className="bg-[#ff6a00] hover:bg-[#ff7d20] text-slate-950 font-display font-bold text-sm uppercase tracking-wider px-4 py-2 flex items-center gap-1.5 cursor-pointer clip-slant"
          >
            <Play className="w-4 h-4 fill-current" />
            Race
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div className="self-center bg-[#0b1020]/95 border border-[#00d4ff] text-[#00d4ff] font-display font-bold text-sm uppercase tracking-wider px-5 py-2 shadow-lg">
          {feedback}
        </div>
      )}

      {/* Unified Collapsible Bottom Garage Dock (Zero Center Occlusion) */}
      <div className="pointer-events-auto mx-auto w-full max-w-[960px] flex flex-col items-center">
        {/* Collapse Toggle + Action Bar */}
        <div className="flex items-center gap-2 mb-1.5">
          <button
            type="button"
            onClick={() => setDockCollapsed((c) => !c)}
            className="bg-[#0b1020]/95 hover:bg-[#141d34] border border-slate-700 text-slate-300 text-xs font-semibold uppercase tracking-wider px-3 py-1 flex items-center gap-1 cursor-pointer"
          >
            {dockCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            {dockCollapsed ? 'Show Garage Dock' : 'Hide Dock'}
          </button>

          <button
            type="button"
            onClick={handlePrimaryCarAction}
            className={`px-4 py-1 font-display font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer border ${
              isSelected
                ? 'bg-emerald-950/95 border-emerald-500 text-emerald-300'
                : isOwned
                  ? 'bg-[#00d4ff] border-[#00d4ff] text-slate-950 hover:bg-[#38e0ff]'
                  : 'bg-[#ff6a00] border-[#ff6a00] text-slate-950 hover:bg-[#ff852e]'
            }`}
          >
            {isSelected ? (
              <>
                <Check className="w-3.5 h-3.5" /> Equipped
              </>
            ) : isOwned ? (
              'Select Car'
            ) : (
              <>
                <Coins className="w-3.5 h-3.5" /> Buy · {spec.price.toLocaleString()}
              </>
            )}
          </button>

          <span className="hidden sm:inline bg-[#0b1020]/90 border border-slate-800 px-2.5 py-1 text-[10px] uppercase tracking-wider text-slate-400">
            Drag Car to Orbit 360°
          </span>
        </div>

        {!dockCollapsed && (
          <div className="w-full bg-[#090d1b]/95 border border-slate-700/90 shadow-2xl p-3 sm:p-4">
            {/* Tabs + Mobile Stats Summary */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTab('cars')}
                  className={`px-3.5 py-1.5 font-display font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer ${
                    tab === 'cars'
                      ? 'bg-[#00d4ff] text-slate-950'
                      : 'bg-[#121a30] text-slate-300 hover:text-white'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5" /> Vehicles (8)
                </button>
                <button
                  type="button"
                  onClick={() => setTab('customize')}
                  className={`px-3.5 py-1.5 font-display font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer ${
                    tab === 'customize'
                      ? 'bg-[#9b5cff] text-white'
                      : 'bg-[#121a30] text-slate-300 hover:text-white'
                  }`}
                >
                  <Paintbrush className="w-3.5 h-3.5" /> Customize
                </button>
                <button
                  type="button"
                  onClick={() => setTab('upgrades')}
                  className={`px-3.5 py-1.5 font-display font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer ${
                    tab === 'upgrades'
                      ? 'bg-[#ff6a00] text-slate-950'
                      : 'bg-[#121a30] text-slate-300 hover:text-white'
                  }`}
                >
                  <Wrench className="w-3.5 h-3.5" /> Upgrades
                </button>
              </div>
              <div className="text-xs text-slate-400 truncate">
                {spec.tagline} · Top {stats.topSpeedKmh} KM/H
              </div>
            </div>

            {/* Compact Stats Row for Mobile & Tablet (< lg) */}
            <div className="lg:hidden grid grid-cols-5 gap-1.5 pb-2.5 mb-2.5 border-b border-slate-800/80">
              {statRows.map((s) => (
                <div key={s.label} className="bg-[#0e1526] px-2 py-1">
                  <div className="flex justify-between text-[9px] uppercase text-slate-400">
                    <span>{s.shortLabel}</span>
                    <span className="font-mono-num text-white font-bold">{s.val.replace(' KM/H', '')}</span>
                  </div>
                  <div className="mt-1 h-1 bg-slate-800 overflow-hidden">
                    <div className="h-full" style={{ width: `${s.pct}%`, backgroundColor: s.color }} />
                  </div>
                </div>
              ))}
            </div>

            {/* Tab 1: 8 Vehicles Carousel */}
            {tab === 'cars' && (
              <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-[168px] overflow-y-auto sr-scroll pr-1">
                {VEHICLES.map((v) => {
                  const owned = save.ownedVehicles.includes(v.id);
                  const active = v.id === previewVehicleId;
                  const equipped = v.id === save.selectedVehicleId;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onPreviewVehicle(v.id)}
                      className={`text-left p-2.5 border cursor-pointer ${
                        active
                          ? 'bg-[#13203d] border-[#00d4ff]'
                          : 'bg-[#0e1526] border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[10px] uppercase tracking-wider text-slate-400 truncate">
                          {v.category}
                        </span>
                        {equipped ? (
                          <span className="text-[9px] font-bold px-1.5 py-0.5 bg-emerald-500/20 text-emerald-300 uppercase">
                            Active
                          </span>
                        ) : !owned ? (
                          <Lock className="w-3 h-3 text-amber-400 shrink-0" />
                        ) : null}
                      </div>
                      <div className="font-display font-bold text-sm text-white truncate mt-0.5">
                        {v.name}
                      </div>
                      <div className="mt-1 flex items-center justify-between text-[11px] font-mono-num">
                        <span className="text-[#00d4ff]">{v.baseStats.topSpeedKmh} km/h</span>
                        <span className={owned ? 'text-emerald-400' : 'text-amber-300'}>
                          {owned ? 'OWNED' : `${v.price.toLocaleString()}c`}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Tab 2: Visual Customization (Paint, Wheels, Rims, Underglow, Spoiler, Window Tint) */}
            {tab === 'customize' && (
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[180px] overflow-y-auto sr-scroll pr-1">
                {/* Body Paint */}
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold mb-1.5">
                    Body Paint
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {BODY_PAINT_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        aria-label={`Body paint ${sw.name}`}
                        title={sw.name}
                        onClick={() => onUpdateCustomization(previewVehicleId, { bodyColor: sw.hex })}
                        className={`w-6 h-6 border-2 cursor-pointer ${
                          custom.bodyColor === sw.hex ? 'border-white scale-110' : 'border-slate-700'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>
                </div>

                {/* Wheel Color */}
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold mb-1.5">
                    Wheel Color
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {WHEEL_COLOR_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        aria-label={`Wheel color ${sw.name}`}
                        title={sw.name}
                        onClick={() => onUpdateCustomization(previewVehicleId, { wheelColor: sw.hex })}
                        className={`w-6 h-6 border-2 cursor-pointer ${
                          custom.wheelColor === sw.hex ? 'border-[#00d4ff] scale-110' : 'border-slate-700'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>
                </div>

                {/* Neon Underglow */}
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold mb-1.5">
                    Neon Underglow
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {NEON_SWATCHES.map((sw) => (
                      <button
                        key={sw.hex}
                        type="button"
                        aria-label={`Neon underglow ${sw.name}`}
                        title={sw.name}
                        onClick={() => onUpdateCustomization(previewVehicleId, { neonColor: sw.hex })}
                        className={`w-6 h-6 border-2 cursor-pointer flex items-center justify-center text-[9px] font-bold ${
                          custom.neonColor === sw.hex ? 'border-white scale-110' : 'border-slate-700'
                        }`}
                        style={{
                          backgroundColor: sw.hex === 'none' ? '#111827' : sw.hex,
                          color: sw.hex === 'none' ? '#94a3b8' : '#000',
                        }}
                      >
                        {sw.hex === 'none' ? 'X' : ''}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Rim Styles */}
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold mb-1.5">
                    Rim Style
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {RIM_STYLES.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => onUpdateCustomization(previewVehicleId, { rimStyle: r.id })}
                        className={`px-2 py-1 text-[11px] font-semibold border cursor-pointer ${
                          custom.rimStyle === r.id
                            ? 'bg-[#00d4ff] text-slate-950 border-[#00d4ff]'
                            : 'bg-[#10182b] text-slate-300 border-slate-700'
                        }`}
                      >
                        {r.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Spoilers */}
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-slate-400 font-bold mb-1.5">
                    Spoiler
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {SPOILER_STYLES.map((sp) => (
                      <button
                        key={sp.id}
                        type="button"
                        onClick={() => onUpdateCustomization(previewVehicleId, { spoiler: sp.id })}
                        className={`px-2 py-1 text-[11px] font-semibold border cursor-pointer ${
                          custom.spoiler === sp.id
                            ? 'bg-[#9b5cff] text-white border-[#9b5cff]'
                            : 'bg-[#10182b] text-slate-300 border-slate-700'
                        }`}
                      >
                        {sp.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Window Tint */}
                <div>
                  <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-slate-400 font-bold mb-1.5">
                    <label htmlFor="window-tint-slider">Window Tint</label>
                    <span className="font-mono-num text-white">{Math.round(custom.windowTint * 100)}%</span>
                  </div>
                  <input
                    id="window-tint-slider"
                    type="range"
                    min={0.15}
                    max={0.92}
                    step={0.05}
                    value={custom.windowTint}
                    onChange={(e) =>
                      onUpdateCustomization(previewVehicleId, { windowTint: Number(e.target.value) })
                    }
                    className="w-full accent-[#00d4ff] cursor-pointer"
                  />
                </div>
              </div>
            )}

            {/* Tab 3: Performance Upgrades (Engine, Acceleration, Handling, Brakes, Nitro) */}
            {tab === 'upgrades' && (
              <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
                {UPGRADE_LABELS.map((u) => {
                  const lvl = upgrades[u.key];
                  const maxed = lvl >= MAX_UPGRADE_LEVEL;
                  const cost = getUpgradeCost(spec, lvl);
                  const canAfford = save.coins >= cost;
                  return (
                    <div
                      key={u.key}
                      className="bg-[#0e1526] border border-slate-800 p-2.5 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <span className="font-display font-bold text-xs uppercase text-white">
                            {u.label}
                          </span>
                          <span className="font-mono-num text-[11px] text-[#00d4ff]">
                            {lvl}/{MAX_UPGRADE_LEVEL}
                          </span>
                        </div>
                        <div className="text-[10px] text-slate-400 mt-0.5">{u.desc}</div>
                        {/* 5 tier pips */}
                        <div className="mt-2 flex gap-1">
                          {Array.from({ length: MAX_UPGRADE_LEVEL }).map((_, idx) => (
                            <div
                              key={idx}
                              className={`h-1.5 flex-1 ${
                                idx < lvl ? 'bg-[#ff6a00]' : 'bg-slate-800'
                              }`}
                            />
                          ))}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!isOwned || maxed}
                        onClick={() => handleUpgrade(u.key)}
                        className={`mt-2.5 w-full py-1.5 text-[11px] font-display font-bold uppercase tracking-wider cursor-pointer disabled:cursor-not-allowed ${
                          !isOwned
                            ? 'bg-slate-800 text-slate-500'
                            : maxed
                              ? 'bg-emerald-950 text-emerald-400 border border-emerald-700'
                              : canAfford
                                ? 'bg-[#ff6a00] hover:bg-[#ff852e] text-slate-950'
                                : 'bg-slate-800 text-amber-300/70 border border-slate-700'
                        }`}
                      >
                        {!isOwned ? 'Locked' : maxed ? 'MAXED' : `${cost.toLocaleString()}c`}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
