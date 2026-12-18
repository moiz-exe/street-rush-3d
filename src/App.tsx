import { useCallback, useEffect, useRef, useState } from 'react';
import { DailyRewardsModal } from './components/DailyRewardsModal';
import { PauseModal, ResultsModal } from './components/GameModals';
import { GarageOverlay } from './components/GarageOverlay';
import { AboutModal, HowToPlayModal } from './components/InfoModals';
import { MainMenu } from './components/MainMenu';
import { MissionsModal } from './components/MissionsModal';
import { ModesModal } from './components/ModesModal';
import { RacingHud } from './components/RacingHud';
import { SettingsModal } from './components/SettingsModal';
import { TitleLogo } from './components/TitleLogo';
import { MISSIONS, VEHICLE_MAP } from './game/catalog';
import { StreetRushEngine } from './game/engine';
import {
  claimAchievement,
  claimDailyReward,
  purchaseUpgrade,
  purchaseVehicle,
  unlockEnvironment,
} from './game/rules';
import {
  getTodayDateIso,
  loadPlayerSave,
  resetPlayerSave,
  savePlayerSave,
} from './game/storage';
import type {
  ControlInputState,
  EnvironmentId,
  GameMode,
  GameSettings,
  GameState,
  HudSnapshot,
  MenuPanel,
  PlayerSave,
  RunResult,
  UpgradeKey,
  VehicleCustomization,
  VehicleId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  speedKmh: 0,
  maxSpeedKmh: 0,
  distanceM: 0,
  coinsCollected: 0,
  score: 0,
  nitro: 100,
  nitroActive: false,
  health: 100,
  maxHealth: 100,
  collisions: 0,
  nearMisses: 0,
  nearMissStreak: 0,
  nearMissBanner: null,
  checkpointBanner: null,
  timeRemainingSec: null,
  targetDistanceM: null,
  checkpointNumber: 1,
  mode: 'endless',
  environmentId: 'city_highway',
  missionLabel: null,
  missionProgressText: null,
  cameraMode: 'chase',
  damageFlash: 0,
};

export default function App() {
  const [save, setSave] = useState<PlayerSave>(() => loadPlayerSave());
  const [gameState, setGameState] = useState<GameState>('title');
  const [menuPanel, setMenuPanel] = useState<MenuPanel>('home');
  const [pauseSettingsOpen, setPauseSettingsOpen] = useState(false);
  const [previewVehicleId, setPreviewVehicleId] = useState<VehicleId>(() => loadPlayerSave().selectedVehicleId);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [lastResult, setLastResult] = useState<RunResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [webglUnsupported, setWebglUnsupported] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<StreetRushEngine | null>(null);
  const saveRef = useRef<PlayerSave>(save);
  const gameStateRef = useRef<GameState>(gameState);
  const menuPanelRef = useRef<MenuPanel>(menuPanel);
  const pauseSettingsOpenRef = useRef<boolean>(pauseSettingsOpen);
  const toastTimerRef = useRef<number | null>(null);

  saveRef.current = save;
  gameStateRef.current = gameState;
  menuPanelRef.current = menuPanel;
  pauseSettingsOpenRef.current = pauseSettingsOpen;

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  const commitSave = useCallback((next: PlayerSave) => {
    saveRef.current = next;
    setSave(next);
    savePlayerSave(next);
  }, []);

  // Sync gameState to document.body.dataset.state
  useEffect(() => {
    document.body.dataset.state = gameState;
  }, [gameState]);

  const handleRunEnd = useCallback(
    (result: RunResult) => {
      const prev = saveRef.current;
      const completedMissions =
        result.missionCompleted && result.missionId && !prev.completedMissions.includes(result.missionId)
          ? [...prev.completedMissions, result.missionId]
          : prev.completedMissions;

      const updated: PlayerSave = {
        ...prev,
        coins: prev.coins + result.totalCoinsEarned,
        xp: prev.xp + result.xpEarned,
        bestDistanceM: Math.max(prev.bestDistanceM, result.distanceM),
        bestScore: Math.max(prev.bestScore, result.score),
        maxSpeedKmh: Math.max(prev.maxSpeedKmh, result.maxSpeedKmh),
        totalRaces: prev.totalRaces + 1,
        totalDistanceM: prev.totalDistanceM + result.distanceM,
        totalNearMisses: prev.totalNearMisses + result.nearMisses,
        completedMissions,
      };
      commitSave(updated);
      setLastResult(result);
      document.body.dataset.state = 'gameover';
      setGameState('gameover');
    },
    [commitSave],
  );

  const handleStartRace = useCallback((overrideSave?: PlayerSave) => {
    const activeSave = overrideSave ?? saveRef.current;
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    document.body.dataset.state = 'playing';
    setMenuPanel('home');
    setPauseSettingsOpen(false);
    setLastResult(null);
    setGameState('playing');
    engineRef.current?.sound.playClick();
    engineRef.current?.startRun(activeSave);
  }, []);

  const handleStartRaceRef = useRef(handleStartRace);
  handleStartRaceRef.current = handleStartRace;
  const handleRunEndRef = useRef(handleRunEnd);
  handleRunEndRef.current = handleRunEnd;

  // Mount Three.js engine ONCE in isolated canvas mount container
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const engine = new StreetRushEngine(mount, saveRef.current, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onRunEnd: (result) => handleRunEndRef.current(result),
      onWebGLUnsupported: () => {
        setWebglUnsupported(true);
        setLoading(false);
      },
    });
    engineRef.current = engine;

    const timer = window.setTimeout(() => {
      setLoading(false);
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') {
        handleStartRaceRef.current();
      }
    }, 260);

    return () => {
      window.clearTimeout(timer);
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Unified Keyboard Input + Blur Hygiene
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const code = e.code;
      const state = gameStateRef.current;

      // Title screen quick start via Enter / Space
      if (state === 'title' && menuPanelRef.current === 'home') {
        if (code === 'Enter' || code === 'Space') {
          e.preventDefault();
          handleStartRaceRef.current();
        }
        return;
      }

      // Close submenu modals on Escape
      if (state === 'title' && menuPanelRef.current !== 'home' && code === 'Escape') {
        e.preventDefault();
        setMenuPanel('home');
        engineRef.current?.setShowroomView('menu');
        engineRef.current?.rebuildPlayerCar(
          saveRef.current.selectedVehicleId,
          saveRef.current.customizations[saveRef.current.selectedVehicleId],
        );
        return;
      }

      if (state === 'playing') {
        if (code === 'KeyW' || code === 'ArrowUp') {
          e.preventDefault();
          engineRef.current?.setControl('accelerate', true);
        } else if (code === 'KeyS' || code === 'ArrowDown') {
          e.preventDefault();
          engineRef.current?.setControl('brake', true);
        } else if (code === 'KeyA' || code === 'ArrowLeft') {
          e.preventDefault();
          engineRef.current?.setControl('left', true);
        } else if (code === 'KeyD' || code === 'ArrowRight') {
          e.preventDefault();
          engineRef.current?.setControl('right', true);
        } else if (code === 'Space') {
          e.preventDefault();
          engineRef.current?.setControl('nitro', true);
        } else if (code === 'KeyC' && !e.repeat) {
          e.preventDefault();
          const nextCam = engineRef.current?.cycleCamera();
          if (nextCam) {
            const nextSave = {
              ...saveRef.current,
              settings: { ...saveRef.current.settings, cameraMode: nextCam },
            };
            commitSave(nextSave);
          }
        } else if (code === 'KeyM' && !e.repeat) {
          e.preventDefault();
          const nextEnabled = !saveRef.current.settings.soundEnabled;
          const nextSettings = { ...saveRef.current.settings, soundEnabled: nextEnabled };
          engineRef.current?.applySettings(nextSettings);
          commitSave({ ...saveRef.current, settings: nextSettings });
        } else if ((code === 'Escape' || code === 'KeyP') && !e.repeat) {
          e.preventDefault();
          engineRef.current?.setPaused(true);
          document.body.dataset.state = 'paused';
          setGameState('paused');
        }
      } else if (state === 'paused') {
        if (code === 'Escape' && pauseSettingsOpenRef.current && !e.repeat) {
          e.preventDefault();
          setPauseSettingsOpen(false);
          return;
        }
        if ((code === 'Escape' || code === 'KeyP') && !e.repeat) {
          e.preventDefault();
          setPauseSettingsOpen(false);
          engineRef.current?.setPaused(false);
          document.body.dataset.state = 'playing';
          setGameState('playing');
        }
      } else if (state === 'gameover') {
        if (code === 'Enter' && !e.repeat && document.activeElement?.tagName !== 'BUTTON') {
          e.preventDefault();
          handleStartRaceRef.current();
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      if (code === 'KeyW' || code === 'ArrowUp') engineRef.current?.setControl('accelerate', false);
      else if (code === 'KeyS' || code === 'ArrowDown') engineRef.current?.setControl('brake', false);
      else if (code === 'KeyA' || code === 'ArrowLeft') engineRef.current?.setControl('left', false);
      else if (code === 'KeyD' || code === 'ArrowRight') engineRef.current?.setControl('right', false);
      else if (code === 'Space') engineRef.current?.setControl('nitro', false);
    };

    const onBlurOrHide = () => {
      engineRef.current?.clearControls();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlurOrHide);
    document.addEventListener('visibilitychange', onBlurOrHide);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlurOrHide);
      document.removeEventListener('visibilitychange', onBlurOrHide);
    };
  }, [commitSave]);

  // Mobile Tilt Steering support when enabled in Settings
  useEffect(() => {
    if (gameState !== 'playing' || save.settings.steeringMode !== 'tilt') {
      engineRef.current?.setTiltSteer(0);
      return;
    }
    const onOrientation = (e: DeviceOrientationEvent) => {
      if (e.gamma === null) return;
      // Tilt gamma (-30..30 deg) maps to -1..1 steering
      const normalized = Math.max(-1, Math.min(1, e.gamma / 24));
      engineRef.current?.setTiltSteer(Math.abs(normalized) < 0.08 ? 0 : normalized);
    };
    window.addEventListener('deviceorientation', onOrientation);
    return () => {
      window.removeEventListener('deviceorientation', onOrientation);
      engineRef.current?.setTiltSteer(0);
    };
  }, [gameState, save.settings.steeringMode]);

  // Menu & Garage handlers
  const handleOpenPanel = (panel: MenuPanel) => {
    engineRef.current?.sound.unlock();
    engineRef.current?.sound.playClick();
    setMenuPanel(panel);
    if (panel === 'garage') {
      setPreviewVehicleId(save.selectedVehicleId);
      engineRef.current?.setShowroomView('garage');
    } else {
      engineRef.current?.setShowroomView('menu');
    }
  };

  const handleClosePanel = () => {
    engineRef.current?.sound.playClick();
    setMenuPanel('home');
    engineRef.current?.setShowroomView('menu');
    // Restore equipped vehicle in showroom
    engineRef.current?.rebuildPlayerCar(
      save.selectedVehicleId,
      save.customizations[save.selectedVehicleId],
    );
  };

  const handlePreviewVehicle = (id: VehicleId) => {
    engineRef.current?.sound.playClick();
    setPreviewVehicleId(id);
    engineRef.current?.rebuildPlayerCar(id, save.customizations[id]);
  };

  const handleSelectOrBuyVehicle = (id: VehicleId) => {
    engineRef.current?.sound.playClick();
    const res = purchaseVehicle(save, id);
    if (res.ok) {
      commitSave(res.save);
      engineRef.current?.rebuildPlayerCar(id, res.save.customizations[id]);
    }
    return { ok: res.ok, error: res.error };
  };

  const handleUpdateCustomization = (id: VehicleId, patch: Partial<VehicleCustomization>) => {
    const nextCustom = {
      ...save.customizations[id],
      ...patch,
    };
    const nextSave: PlayerSave = {
      ...save,
      customizations: {
        ...save.customizations,
        [id]: nextCustom,
      },
    };
    commitSave(nextSave);
    engineRef.current?.rebuildPlayerCar(id, nextCustom);
  };

  const handleBuyUpgrade = (id: VehicleId, key: UpgradeKey) => {
    engineRef.current?.sound.playClick();
    const res = purchaseUpgrade(save, id, key);
    if (res.ok) {
      commitSave(res.save);
    }
    return { ok: res.ok, error: res.error };
  };

  const handleSelectMode = (mode: GameMode) => {
    engineRef.current?.sound.playClick();
    commitSave({ ...save, selectedMode: mode });
  };

  const handleSelectOrUnlockEnv = (envId: EnvironmentId) => {
    engineRef.current?.sound.playClick();
    const res = unlockEnvironment(save, envId);
    if (res.ok) {
      commitSave(res.save);
      engineRef.current?.applyEnvironment(envId);
      showToast(`Route set to ${envId.replace('_', ' ').toUpperCase()}`);
    } else if (res.error) {
      showToast(res.error);
    }
    return { ok: res.ok, error: res.error };
  };

  const handleSelectMission = (missionId: string) => {
    engineRef.current?.sound.playClick();
    const m = MISSIONS.find((item) => item.id === missionId);
    const nextSave: PlayerSave = {
      ...save,
      selectedMode: 'mission',
      selectedMissionId: missionId,
      selectedEnvironmentId: m ? m.environment : save.selectedEnvironmentId,
    };
    commitSave(nextSave);
    if (m) engineRef.current?.applyEnvironment(m.environment);
  };

  const handleAcceptMission = (missionId: string) => {
    const m = MISSIONS.find((item) => item.id === missionId);
    const nextSave: PlayerSave = {
      ...save,
      selectedMode: 'mission',
      selectedMissionId: missionId,
      selectedEnvironmentId: m ? m.environment : save.selectedEnvironmentId,
    };
    commitSave(nextSave);
    handleStartRace(nextSave);
  };

  const handleClaimAchievement = (achievementId: string) => {
    engineRef.current?.sound.playCoin();
    const res = claimAchievement(save, achievementId);
    if (res.ok) {
      commitSave(res.save);
      showToast('Achievement reward claimed!');
    }
  };

  const handleClaimDaily = () => {
    const res = claimDailyReward(save, getTodayDateIso());
    if (res.ok && res.reward) {
      engineRef.current?.sound.playCheckpoint();
      commitSave(res.save);
      showToast(`Claimed +${res.reward.coins} Coins & +${res.reward.xp} XP!`);
    }
  };

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    const nextSettings: GameSettings = {
      ...save.settings,
      ...patch,
    };
    engineRef.current?.applySettings(nextSettings);
    commitSave({ ...save, settings: nextSettings });
  };

  const handleResetProgress = () => {
    const fresh = resetPlayerSave();
    saveRef.current = fresh;
    setSave(fresh);
    setPreviewVehicleId(fresh.selectedVehicleId);
    engineRef.current?.applySettings(fresh.settings);
    engineRef.current?.applyEnvironment(fresh.selectedEnvironmentId);
    engineRef.current?.rebuildPlayerCar(
      fresh.selectedVehicleId,
      fresh.customizations[fresh.selectedVehicleId],
    );
    showToast('Progress reset to fresh career');
  };

  const handlePause = () => {
    engineRef.current?.setPaused(true);
    document.body.dataset.state = 'paused';
    setGameState('paused');
  };

  const handleResume = () => {
    setPauseSettingsOpen(false);
    engineRef.current?.setPaused(false);
    document.body.dataset.state = 'playing';
    setGameState('playing');
  };

  const handleReturnToMenu = () => {
    setPauseSettingsOpen(false);
    setLastResult(null);
    setMenuPanel('home');
    document.body.dataset.state = 'title';
    setGameState('title');
    engineRef.current?.returnToShowroom();
    engineRef.current?.setShowroomView('menu');
    engineRef.current?.applyEnvironment(saveRef.current.selectedEnvironmentId);
    engineRef.current?.rebuildPlayerCar(
      saveRef.current.selectedVehicleId,
      saveRef.current.customizations[saveRef.current.selectedVehicleId],
    );
  };

  const handleOpenGarageFromResults = () => {
    setLastResult(null);
    document.body.dataset.state = 'title';
    setGameState('title');
    setMenuPanel('garage');
    setPreviewVehicleId(saveRef.current.selectedVehicleId);
    engineRef.current?.returnToShowroom();
    engineRef.current?.setShowroomView('garage');
    engineRef.current?.applyEnvironment(saveRef.current.selectedEnvironmentId);
    engineRef.current?.rebuildPlayerCar(
      saveRef.current.selectedVehicleId,
      saveRef.current.customizations[saveRef.current.selectedVehicleId],
    );
  };

  const handleHudControl = (key: keyof Omit<ControlInputState, 'tiltSteer'>, active: boolean) => {
    engineRef.current?.setControl(key, active);
  };

  return (
    <main className="relative w-full h-full overflow-hidden bg-[#070911]">
      {/* Isolated WebGL Canvas Mount Container (never re-rendered by HUD state) */}
      <div
        ref={canvasMountRef}
        data-testid="webgl-canvas-mount"
        className="fixed inset-0 z-0"
      />

      {/* WebGL Unavailable Fallback */}
      {webglUnsupported && (
        <div className="fixed inset-0 z-50 bg-[#070911] flex items-center justify-center p-6">
          <div className="max-w-md bg-[#0d1428] border border-slate-700 p-6 text-center space-y-4">
            <TitleLogo compact />
            <h1 className="font-display font-bold text-xl text-white uppercase">
              WebGL Required for 3D Rendering
            </h1>
            <p className="text-sm text-slate-300">
              Your browser does not currently have WebGL enabled. Please enable hardware
              acceleration or switch to a modern Chromium, Firefox, or Safari browser to race in
              STREET RUSH 3D.
            </p>
          </div>
        </div>
      )}

      {/* Initial Procedural Loading Overlay */}
      {loading && !webglUnsupported && (
        <div className="fixed inset-0 z-50 bg-[#070911] flex flex-col items-center justify-center p-6 gap-5">
          <TitleLogo />
          <div className="w-64 h-1.5 bg-slate-800 overflow-hidden">
            <div className="h-full w-3/4 bg-[#00d4ff]" />
          </div>
          <div className="text-xs font-display font-bold uppercase tracking-widest text-slate-400">
            Initializing 3D Garage & Highway Engine...
          </div>
        </div>
      )}

      {/* Global Toast Notification (positioned below top HUD/Garage bar) */}
      {toast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-[#0a1022] border border-[#00d4ff] text-[#00d4ff] font-display font-bold text-xs uppercase tracking-wider px-5 py-2 shadow-xl pointer-events-none">
          {toast}
        </div>
      )}

      {/* TITLE / MENU / GARAGE OVERLAYS */}
      {gameState === 'title' && !loading && !webglUnsupported && (
        <>
          {menuPanel === 'home' && (
            <MainMenu
              save={save}
              onStartRace={() => handleStartRace()}
              onOpenPanel={handleOpenPanel}
            />
          )}

          {menuPanel === 'garage' && (
            <GarageOverlay
              save={save}
              previewVehicleId={previewVehicleId}
              onPreviewVehicle={handlePreviewVehicle}
              onSelectOrBuyVehicle={handleSelectOrBuyVehicle}
              onUpdateCustomization={handleUpdateCustomization}
              onBuyUpgrade={handleBuyUpgrade}
              onBack={handleClosePanel}
              onRaceNow={() => {
                // If user is previewing an owned car, equip it before racing
                if (save.ownedVehicles.includes(previewVehicleId)) {
                  if (save.selectedVehicleId !== previewVehicleId) {
                    const next = { ...save, selectedVehicleId: previewVehicleId };
                    commitSave(next);
                    handleStartRace(next);
                  } else {
                    handleStartRace();
                  }
                } else {
                  showToast(`Racing in equipped ${VEHICLE_MAP[save.selectedVehicleId].name}`);
                  handleStartRace();
                }
              }}
            />
          )}

          {menuPanel === 'modes' && (
            <ModesModal
              save={save}
              onSelectMode={handleSelectMode}
              onSelectOrUnlockEnv={handleSelectOrUnlockEnv}
              onSelectMission={handleSelectMission}
              onStartRace={() => handleStartRace()}
              onClose={handleClosePanel}
            />
          )}

          {menuPanel === 'missions' && (
            <MissionsModal
              save={save}
              onStartMission={handleAcceptMission}
              onClaimAchievement={handleClaimAchievement}
              onClose={handleClosePanel}
            />
          )}

          {menuPanel === 'daily' && (
            <DailyRewardsModal
              save={save}
              onClaim={handleClaimDaily}
              onClose={handleClosePanel}
            />
          )}

          {menuPanel === 'settings' && (
            <SettingsModal
              settings={save.settings}
              onUpdateSettings={handleUpdateSettings}
              onResetProgress={handleResetProgress}
              onClose={handleClosePanel}
            />
          )}

          {menuPanel === 'howto' && <HowToPlayModal onClose={handleClosePanel} />}
          {menuPanel === 'about' && <AboutModal onClose={handleClosePanel} />}
        </>
      )}

      {/* ACTIVE RACING HUD */}
      {(gameState === 'playing' || gameState === 'paused') && !webglUnsupported && (
        <RacingHud
          hud={hud}
          soundEnabled={save.settings.soundEnabled}
          steeringMode={save.settings.steeringMode}
          onToggleSound={() =>
            handleUpdateSettings({ soundEnabled: !save.settings.soundEnabled })
          }
          onCycleCamera={() => {
            const nextCam = engineRef.current?.cycleCamera();
            if (nextCam) handleUpdateSettings({ cameraMode: nextCam });
          }}
          onPause={handlePause}
          onFinishFreeDrive={() => engineRef.current?.endFreeDriveRun()}
          onControlChange={handleHudControl}
        />
      )}

      {/* PAUSE MODAL */}
      {gameState === 'paused' && !pauseSettingsOpen && (
        <PauseModal
          onResume={handleResume}
          onRestart={() => handleStartRace()}
          onOpenSettings={() => setPauseSettingsOpen(true)}
          onMainMenu={handleReturnToMenu}
        />
      )}

      {gameState === 'paused' && pauseSettingsOpen && (
        <SettingsModal
          settings={save.settings}
          onUpdateSettings={handleUpdateSettings}
          onResetProgress={handleResetProgress}
          onClose={() => setPauseSettingsOpen(false)}
        />
      )}

      {/* GAME OVER / RESULTS MODAL */}
      {gameState === 'gameover' && lastResult && (
        <ResultsModal
          result={lastResult}
          onReplay={() => handleStartRace()}
          onOpenGarage={handleOpenGarageFromResults}
          onMainMenu={handleReturnToMenu}
        />
      )}
    </main>
  );
}
