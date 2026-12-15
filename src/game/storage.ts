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

export function loadPlayerSave(): PlayerSave {
  const fallback = createDefaultSave();
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PlayerSave>;

    const mergedCustomizations = { ...fallback.customizations };
    if (parsed.customizations) {
      for (const v of VEHICLES) {
        if (parsed.customizations[v.id]) {
          mergedCustomizations[v.id] = {
            ...fallback.customizations[v.id],
            ...parsed.customizations[v.id],
          };
        }
      }
    }

    const mergedUpgrades = { ...fallback.upgrades };
    if (parsed.upgrades) {
      for (const v of VEHICLES) {
        if (parsed.upgrades[v.id]) {
          mergedUpgrades[v.id] = {
            ...fallback.upgrades[v.id],
            ...parsed.upgrades[v.id],
          };
        }
      }
    }

    const ownedVehicles =
      Array.isArray(parsed.ownedVehicles) && parsed.ownedVehicles.length > 0
        ? Array.from(new Set(['hatchback' as VehicleId, ...parsed.ownedVehicles]))
        : fallback.ownedVehicles;

    const unlockedEnvironments =
      Array.isArray(parsed.unlockedEnvironments) && parsed.unlockedEnvironments.length > 0
        ? Array.from(new Set(['city_highway' as const, 'desert_road' as const, ...parsed.unlockedEnvironments]))
        : fallback.unlockedEnvironments;

    return {
      ...fallback,
      ...parsed,
      ownedVehicles,
      unlockedEnvironments,
      customizations: mergedCustomizations,
      upgrades: mergedUpgrades,
      settings: {
        ...fallback.settings,
        ...(parsed.settings ?? {}),
      },
    };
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
