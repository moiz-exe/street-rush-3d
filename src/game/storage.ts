import { createDefaultCustomization, MISSIONS, VEHICLES } from './catalog';
import type { PlayerSave, UpgradeLevels, VehicleCustomization, VehicleId } from './types';

export const STORAGE_KEY = 'street_rush_3d_save_v1';

export function getTodayDateIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function createDefaultSave(): PlayerSave {
  const customizations = {} as Record<VehicleId, VehicleCustomization>;
  const upgrades = {} as Record<VehicleId, UpgradeLevels>;

  for (const v of VEHICLES) {
    customizations[v.id] = createDefaultCustomization(v);
    upgrades[v.id] = {
      engine: 0,
      acceleration: 0,
      handling: 0,
      brakes: 0,
      nitro: 0,
    };
  }

  return {
    playerName: 'STREET RACER',
    coins: 1500, // Starter balance so player can immediately try upgrades or buy Street Sedan
    xp: 0,
    bestDistanceM: 0,
    bestScore: 0,
    maxSpeedKmh: 0,
    totalRaces: 0,
    totalDistanceM: 0,
    totalNearMisses: 0,
    selectedVehicleId: 'hatchback',
    selectedEnvironmentId: 'city_highway',
    selectedMode: 'endless',
    selectedMissionId: MISSIONS[0].id,
    ownedVehicles: ['hatchback'],
    unlockedEnvironments: ['city_highway', 'desert_road'],
    customizations,
    upgrades,
    completedMissions: [],
    claimedAchievements: [],
    dailyRewardStreak: 0,
    lastDailyClaimDate: null,
    settings: {
      graphicsQuality: 'high',
      soundEnabled: true,
      musicVolume: 0.45,
      sfxVolume: 0.75,
      controlSensitivity: 1.0,
      cameraMode: 'chase',
      steeringMode: 'buttons',
    },
  };
}

const VALID_MODES = new Set(['endless', 'time_trial', 'traffic_challenge', 'free_drive', 'mission']);
const VALID_RIM_STYLES = new Set(['five_spoke', 'mesh', 'turbine', 'aero_disc']);
const VALID_SPOILERS = new Set(['none', 'lip', 'gt_wing', 'twin_blade']);
const VALID_QUALITIES = new Set(['low', 'medium', 'high']);
const VALID_CAMERAS = new Set(['chase', 'hood', 'far']);
const VALID_STEERING = new Set(['buttons', 'tilt']);
const VALID_VEHICLE_IDS = new Set<string>(VEHICLES.map((v) => v.id));
const VALID_ENV_IDS = new Set<string>(['city_highway', 'desert_road', 'mountain_road', 'night_city', 'coastal_highway']);
const VALID_MISSION_IDS = new Set<string>(MISSIONS.map((m) => m.id));

function clampFinite(value: unknown, fallback: number, min: number, max?: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  const floored = Math.max(min, value);
  return max !== undefined ? Math.min(max, floored) : floored;
}

export function sanitizePlayerSave(rawInput: unknown): PlayerSave {
  const fallback = createDefaultSave();
  if (!rawInput || typeof rawInput !== 'object') {
    return fallback;
  }
  const parsed = rawInput as Partial<PlayerSave>;

  const mergedCustomizations = { ...fallback.customizations };
  if (parsed.customizations && typeof parsed.customizations === 'object') {
    for (const v of VEHICLES) {
      const incoming = parsed.customizations[v.id];
      if (incoming && typeof incoming === 'object') {
        const def = fallback.customizations[v.id];
        mergedCustomizations[v.id] = {
          bodyColor: typeof incoming.bodyColor === 'string' && incoming.bodyColor.trim() ? incoming.bodyColor : def.bodyColor,
          wheelColor: typeof incoming.wheelColor === 'string' && incoming.wheelColor.trim() ? incoming.wheelColor : def.wheelColor,
          rimStyle: VALID_RIM_STYLES.has(incoming.rimStyle) ? incoming.rimStyle : def.rimStyle,
          neonColor: typeof incoming.neonColor === 'string' && incoming.neonColor.trim() ? incoming.neonColor : def.neonColor,
          spoiler: VALID_SPOILERS.has(incoming.spoiler) ? incoming.spoiler : def.spoiler,
          windowTint: clampFinite(incoming.windowTint, def.windowTint, 0.15, 0.92),
        };
      }
    }
  }

  const mergedUpgrades = { ...fallback.upgrades };
  if (parsed.upgrades && typeof parsed.upgrades === 'object') {
    for (const v of VEHICLES) {
      const incoming = parsed.upgrades[v.id];
      if (incoming && typeof incoming === 'object') {
        mergedUpgrades[v.id] = {
          engine: Math.floor(clampFinite(incoming.engine, 0, 0, 5)),
          acceleration: Math.floor(clampFinite(incoming.acceleration, 0, 0, 5)),
          handling: Math.floor(clampFinite(incoming.handling, 0, 0, 5)),
          brakes: Math.floor(clampFinite(incoming.brakes, 0, 0, 5)),
          nitro: Math.floor(clampFinite(incoming.nitro, 0, 0, 5)),
        };
      }
    }
  }

  const ownedVehicles = Array.isArray(parsed.ownedVehicles)
    ? (Array.from(
        new Set(['hatchback', ...parsed.ownedVehicles.filter((id) => typeof id === 'string' && VALID_VEHICLE_IDS.has(id))]),
      ) as VehicleId[])
    : fallback.ownedVehicles;

  const unlockedEnvironments = Array.isArray(parsed.unlockedEnvironments)
    ? Array.from(
        new Set([
          'city_highway' as const,
          'desert_road' as const,
          ...parsed.unlockedEnvironments.filter((id) => typeof id === 'string' && VALID_ENV_IDS.has(id)),
        ]),
      )
    : fallback.unlockedEnvironments;

  const selectedVehicleId =
    typeof parsed.selectedVehicleId === 'string' &&
    VALID_VEHICLE_IDS.has(parsed.selectedVehicleId) &&
    ownedVehicles.includes(parsed.selectedVehicleId as VehicleId)
      ? (parsed.selectedVehicleId as VehicleId)
      : fallback.selectedVehicleId;

  const selectedEnvironmentId =
    typeof parsed.selectedEnvironmentId === 'string' &&
    VALID_ENV_IDS.has(parsed.selectedEnvironmentId) &&
    unlockedEnvironments.includes(parsed.selectedEnvironmentId)
      ? parsed.selectedEnvironmentId
      : fallback.selectedEnvironmentId;

  const selectedMode =
    typeof parsed.selectedMode === 'string' && VALID_MODES.has(parsed.selectedMode)
      ? parsed.selectedMode
      : fallback.selectedMode;

  const selectedMissionId =
    typeof parsed.selectedMissionId === 'string' && VALID_MISSION_IDS.has(parsed.selectedMissionId)
      ? parsed.selectedMissionId
      : fallback.selectedMissionId;

  const incomingSettings = parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : undefined;

  return {
    playerName:
      typeof parsed.playerName === 'string' && parsed.playerName.trim()
        ? parsed.playerName.trim().slice(0, 24)
        : fallback.playerName,
    coins: Math.floor(clampFinite(parsed.coins, fallback.coins, 0)),
    xp: Math.floor(clampFinite(parsed.xp, fallback.xp, 0)),
    bestDistanceM: clampFinite(parsed.bestDistanceM, 0, 0),
    bestScore: Math.floor(clampFinite(parsed.bestScore, 0, 0)),
    maxSpeedKmh: clampFinite(parsed.maxSpeedKmh, 0, 0),
    totalRaces: Math.floor(clampFinite(parsed.totalRaces, 0, 0)),
    totalDistanceM: clampFinite(parsed.totalDistanceM, 0, 0),
    totalNearMisses: Math.floor(clampFinite(parsed.totalNearMisses, 0, 0)),
    selectedVehicleId,
    selectedEnvironmentId,
    selectedMode,
    selectedMissionId,
    ownedVehicles,
    unlockedEnvironments,
    customizations: mergedCustomizations,
    upgrades: mergedUpgrades,
    completedMissions: Array.isArray(parsed.completedMissions)
      ? Array.from(new Set(parsed.completedMissions.filter((id) => typeof id === 'string' && VALID_MISSION_IDS.has(id))))
      : [],
    claimedAchievements: Array.isArray(parsed.claimedAchievements)
      ? Array.from(new Set(parsed.claimedAchievements.filter((id) => typeof id === 'string')))
      : [],
    dailyRewardStreak: Math.floor(clampFinite(parsed.dailyRewardStreak, 0, 0)),
    lastDailyClaimDate:
      typeof parsed.lastDailyClaimDate === 'string' || parsed.lastDailyClaimDate === null
        ? parsed.lastDailyClaimDate
        : null,
    settings: {
      graphicsQuality:
        incomingSettings && VALID_QUALITIES.has(incomingSettings.graphicsQuality)
          ? incomingSettings.graphicsQuality
          : fallback.settings.graphicsQuality,
      soundEnabled:
        incomingSettings && typeof incomingSettings.soundEnabled === 'boolean'
          ? incomingSettings.soundEnabled
          : fallback.settings.soundEnabled,
      musicVolume: clampFinite(incomingSettings?.musicVolume, fallback.settings.musicVolume, 0, 1),
      sfxVolume: clampFinite(incomingSettings?.sfxVolume, fallback.settings.sfxVolume, 0, 1),
      controlSensitivity: clampFinite(incomingSettings?.controlSensitivity, fallback.settings.controlSensitivity, 0.6, 1.6),
      cameraMode:
        incomingSettings && VALID_CAMERAS.has(incomingSettings.cameraMode)
          ? incomingSettings.cameraMode
          : fallback.settings.cameraMode,
      steeringMode:
        incomingSettings && VALID_STEERING.has(incomingSettings.steeringMode)
          ? incomingSettings.steeringMode
          : fallback.settings.steeringMode,
    },
  };
}

export function loadPlayerSave(): PlayerSave {
  const fallback = createDefaultSave();
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    return sanitizePlayerSave(JSON.parse(raw));
  } catch {
    return fallback;
  }
}

export function savePlayerSave(save: PlayerSave): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetPlayerSave(): PlayerSave {
  const fresh = createDefaultSave();
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
    } catch {
      // Ignore storage errors
    }
  }
  return fresh;
}
