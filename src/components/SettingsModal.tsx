import { useState } from 'react';
import { Maximize2, RotateCcw, Settings, Volume2, VolumeX, X } from 'lucide-react';
import type {
  CameraMode,
  GameSettings,
  GraphicsQuality,
  SteeringMode,
} from '../game/types';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  onUpdateSettings,
  onResetProgress,
  onClose,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [tiltStatus, setTiltStatus] = useState<string | null>(null);

  const handleToggleFullscreen = () => {
    if (typeof document === 'undefined') return;
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  const handleSteeringMode = async (mode: SteeringMode) => {
    if (mode === 'tilt') {
      const hasGyro = typeof window !== 'undefined' && 'DeviceOrientationEvent' in window;
      if (!hasGyro) {
        setTiltStatus('Tilt sensor unavailable on this device — keeping touch button steering.');
        return;
      } else {
        const DevOrient = window.DeviceOrientationEvent as unknown as {
          requestPermission?: () => Promise<string>;
        };
        if (typeof DevOrient.requestPermission === 'function') {
          try {
            const res = await DevOrient.requestPermission();
            if (res !== 'granted') {
              setTiltStatus('Motion permission denied — keeping button steering.');
              return;
            }
          } catch {
            setTiltStatus('Could not request motion sensor permission.');
            return;
          }
        }
        setTiltStatus('Tilt steering enabled (mobile devices with accelerometer).');
      }
    } else {
      setTiltStatus(null);
    }
    onUpdateSettings({ steeringMode: mode });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Game Settings"
    >
      <div className="w-full max-w-xl max-h-[90vh] bg-[#0a0f1e] border border-slate-700 shadow-2xl flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800 bg-[#0d1428]">
          <div className="flex items-center gap-2">
            <Settings className="w-5 h-5 text-[#00d4ff]" />
            <h2 className="font-display font-bold text-xl uppercase tracking-wider text-white">
              Settings
            </h2>
          </div>
          <button
            type="button"
            aria-label="Close Settings"
            onClick={onClose}
            className="p-2 bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto sr-scroll space-y-5 text-sm">
          {/* Graphics Quality */}
          <div>
            <div className="text-xs font-display font-bold uppercase tracking-wider text-slate-300 mb-2">
              Graphics Quality
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['low', 'medium', 'high'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onUpdateSettings({ graphicsQuality: q })}
                  className={`py-2 font-display font-bold uppercase text-xs border cursor-pointer ${
                    settings.graphicsQuality === q
                      ? 'bg-[#00d4ff] text-slate-950 border-[#00d4ff]'
                      : 'bg-[#10182b] text-slate-300 border-slate-700 hover:border-slate-500'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          {/* Audio Controls */}
          <div className="space-y-3 pt-2 border-t border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-display font-bold uppercase tracking-wider text-slate-300">
                Master Sound
              </span>
              <button
                type="button"
                onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
                className={`px-4 py-1.5 font-display font-bold text-xs uppercase flex items-center gap-1.5 border cursor-pointer ${
                  settings.soundEnabled
                    ? 'bg-emerald-950 border-emerald-500 text-emerald-300'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
              >
                {settings.soundEnabled ? (
                  <>
                    <Volume2 className="w-4 h-4" /> On
                  </>
                ) : (
                  <>
                    <VolumeX className="w-4 h-4" /> Off
                  </>
                )}
              </button>
            </div>

            <div>
              <div className="flex justify-between text-xs text-slate-400 mb-1">
                <label htmlFor="music-vol-slider">Music Volume</label>
                <span className="font-mono-num text-white">{Math.round(settings.musicVolume * 100)}%</span>
              </div>
              <input
                id="music-vol-slider"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.musicVolume}
                onChange={(e) => onUpdateSettings({ musicVolume: Number(e.target.value) })}
                className="w-full accent-[#9b5cff] cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs text-slate-400 mb-1">
                <label htmlFor="sfx-vol-slider">Effects & Engine Volume</label>
                <span className="font-mono-num text-white">{Math.round(settings.sfxVolume * 100)}%</span>
              </div>
              <input
                id="sfx-vol-slider"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => onUpdateSettings({ sfxVolume: Number(e.target.value) })}
                className="w-full accent-[#ff6a00] cursor-pointer"
              />
            </div>
          </div>

          {/* Controls, Camera & Steering */}
          <div className="space-y-3 pt-2 border-t border-slate-800">
            <div>
              <div className="flex justify-between text-xs text-slate-400 mb-1">
                <label htmlFor="sensitivity-slider">Control Sensitivity</label>
                <span className="font-mono-num text-white">{settings.controlSensitivity.toFixed(1)}x</span>
              </div>
              <input
                id="sensitivity-slider"
                type="range"
                min={0.6}
                max={1.6}
                step={0.1}
                value={settings.controlSensitivity}
                onChange={(e) => onUpdateSettings({ controlSensitivity: Number(e.target.value) })}
                className="w-full accent-[#00d4ff] cursor-pointer"
              />
            </div>

            <div>
              <div className="text-xs font-display font-bold uppercase tracking-wider text-slate-300 mb-2">
                Default Camera Mode
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'chase', label: 'Chase' },
                    { id: 'hood', label: 'Hood' },
                    { id: 'far', label: 'Wide' },
                  ] as { id: CameraMode; label: string }[]
                ).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => onUpdateSettings({ cameraMode: c.id })}
                    className={`py-2 font-display font-bold uppercase text-xs border cursor-pointer ${
                      settings.cameraMode === c.id
                        ? 'bg-[#9b5cff] text-white border-[#9b5cff]'
                        : 'bg-[#10182b] text-slate-300 border-slate-700'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-display font-bold uppercase tracking-wider text-slate-300 mb-2">
                Mobile Steering Mode
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleSteeringMode('buttons')}
                  className={`py-2 font-display font-bold uppercase text-xs border cursor-pointer ${
                    settings.steeringMode === 'buttons'
                      ? 'bg-[#00d4ff] text-slate-950 border-[#00d4ff]'
                      : 'bg-[#10182b] text-slate-300 border-slate-700'
                  }`}
                >
                  Touch Buttons
                </button>
                <button
                  type="button"
                  onClick={() => handleSteeringMode('tilt')}
                  className={`py-2 font-display font-bold uppercase text-xs border cursor-pointer ${
                    settings.steeringMode === 'tilt'
                      ? 'bg-[#00d4ff] text-slate-950 border-[#00d4ff]'
                      : 'bg-[#10182b] text-slate-300 border-slate-700'
                  }`}
                >
                  Tilt Steering
                </button>
              </div>
              {tiltStatus && <p className="text-[11px] text-amber-300 mt-1">{tiltStatus}</p>}
            </div>
          </div>

          {/* Fullscreen & Reset Progress */}
          <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="px-4 py-2 bg-[#111930] hover:bg-[#1a2647] border border-slate-700 text-slate-200 font-display font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5 text-[#00d4ff]" /> Toggle Fullscreen
            </button>

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="px-4 py-2 bg-rose-950/80 hover:bg-rose-900 border border-rose-700 text-rose-200 font-display font-bold text-xs uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset Progress
              </button>
            ) : (
              <div className="flex items-center gap-2 bg-rose-950 border border-rose-600 px-3 py-1.5">
                <span className="text-xs text-rose-200 font-semibold">Wipe all save data?</span>
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold uppercase cursor-pointer"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="px-2.5 py-1 bg-slate-800 text-slate-300 text-xs font-bold uppercase cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
