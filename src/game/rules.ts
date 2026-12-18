import {
  ACHIEVEMENTS,
  DAILY_REWARDS,
  ENVIRONMENT_MAP,
  LANE_CENTERS,
  MAX_UPGRADE_LEVEL,
  ROAD_WIDTH,
  VEHICLE_MAP,
} from './catalog';
import type {
  AchievementDef,
  EnvironmentId,
  GameMode,
  MissionDef,
  PlayerSave,
  UpgradeKey,
  UpgradeLevels,
  VehicleId,
  VehicleSpec,
  VehicleStats,
} from './types';

/** Compute effective vehicle stats after applying all 5 upgrade tiers (0..5). */
export function getEffectiveVehicleStats(
  spec: VehicleSpec,
  upgrades: UpgradeLevels,
): VehicleStats {
  const clamp100 = (n: number) => Math.min(100, Math.round(n));
  return {
    topSpeedKmh: Math.round(spec.baseStats.topSpeedKmh + upgrades.engine * 12),
    acceleration: clamp100(spec.baseStats.acceleration + upgrades.acceleration * 5),
    handling: clamp100(spec.baseStats.handling + upgrades.handling * 4.5),
    braking: clamp100(spec.baseStats.braking + upgrades.brakes * 4.5),
    nitroPower: clamp100(spec.baseStats.nitroPower + upgrades.nitro * 5),
  };
}

/** Upgrade cost scales with vehicle price tier and current level. */
export function getUpgradeCost(vehicle: VehicleSpec, currentLevel: number): number {
  if (currentLevel >= MAX_UPGRADE_LEVEL) return 0;
  const base = Math.max(250, Math.round(vehicle.price * 0.08 + 250));
  return Math.round(base * (1 + currentLevel * 0.65));
}

/** Convert player XP to level (Level 1 starts at 0 XP) + progress inside current level. */
export function getLevelInfo(xp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progress: number;
} {
  let level = 1;
  let remaining = Math.max(0, Math.floor(xp));
  let needed = 250;
  while (remaining >= needed) {
    remaining -= needed;
    level += 1;
    needed = Math.round(250 + (level - 1) * 180);
  }
  return {
    level,
    currentLevelXp: remaining,
    nextLevelXp: needed,
    progress: needed > 0 ? Math.min(1, remaining / needed) : 1,
  };
}

/** Road horizontal curvature offset along world distance z. */
export function getRoadCurveX(distanceM: number, curveStrength: number): number {
  if (curveStrength <= 0) return 0;
  return (
    Math.sin(distanceM * 0.0052) * 14 * (curveStrength / 0.00075) +
    Math.sin(distanceM * 0.0115 + 1.2) * 5.5 * (curveStrength / 0.00075)
  );
}

/** Derivative of road curvature (used to orient scenery & add gentle steering drift). */
export function getRoadCurveSlope(distanceM: number, curveStrength: number): number {
  if (curveStrength <= 0) return 0;
  const scale = curveStrength / 0.00075;
  return (
    Math.cos(distanceM * 0.0052) * 0.0052 * 14 * scale +
    Math.cos(distanceM * 0.0115 + 1.2) * 0.0115 * 5.5 * scale
  );
}

export interface KinematicsInput {
  speedMs: number;      // current forward speed in m/s
  lateralX: number;     // lane coordinate relative to road center
  lateralVel: number;   // m/s sideways velocity
  nitro: number;        // 0..100
  nitroActive: boolean;
  accelerate: boolean;
  brake: boolean;
  steerAxis: number;    // -1 (left) .. +1 (right)
  sensitivity: number;  // 0.5..1.8
  stats: VehicleStats;
  carHalfWidth: number;
  dt: number;
}

export interface KinematicsOutput {
  speedMs: number;
  speedKmh: number;
  lateralX: number;
  lateralVel: number;
  yawAngle: number;
  rollAngle: number;
  nitro: number;
  nitroActive: boolean;
  distanceDeltaM: number;
  hitGuardrail: boolean;
}

/** Pure driving kinematics step (frame-rate independent, clamped dt). */
export function stepVehicleKinematics(input: KinematicsInput): KinematicsOutput {
  const dt = Math.min(Math.max(input.dt, 0), 0.05);
  const baseTopMs = input.stats.topSpeedKmh / 3.6;
  const nitroBoostMult = 1.22 + (input.stats.nitroPower / 100) * 0.16;
  const canUseNitro = input.nitro > (input.nitroActive ? 0.5 : 8);
  const activeNitro = Boolean(input.nitroActive && canUseNitro);
  const targetMaxMs = activeNitro ? baseTopMs * nitroBoostMult : baseTopMs;

  // Forward acceleration / braking / aerodynamic drag
  const accelRate = 9.5 + (input.stats.acceleration / 100) * 14.5;
  const brakeRate = 18 + (input.stats.braking / 100) * 24;
  const nitroExtraAccel = activeNitro ? 14 + (input.stats.nitroPower / 100) * 10 : 0;

  let speedMs = input.speedMs;
  if (activeNitro) {
    speedMs += (accelRate + nitroExtraAccel) * dt;
  } else if (input.accelerate) {
    // Taper acceleration smoothly near top speed
    const ratio = Math.min(1, speedMs / Math.max(1, baseTopMs));
    const taper = 1 - ratio * 0.52;
    speedMs += accelRate * Math.max(0.25, taper) * dt;
  } else if (input.brake) {
    speedMs -= brakeRate * dt;
  } else {
    // Gentle coasting cruise floor so the car keeps flowing smoothly on the highway
    const minCruiseMs = 15;
    if (speedMs > minCruiseMs) {
      speedMs -= (3.8 + speedMs * 0.045) * dt;
      if (speedMs < minCruiseMs) speedMs = minCruiseMs;
    } else {
      speedMs += 6.5 * dt;
    }
  }

  // Clamp speed smoothly toward targetMaxMs when nitro turns off
  if (speedMs > targetMaxMs) {
    speedMs = Math.max(targetMaxMs, speedMs - 18 * dt);
  }
  speedMs = Math.max(0, speedMs);

  // Nitro drain & passive recharge
  let nitro = input.nitro;
  if (activeNitro) {
    const drainRate = 28 - (input.stats.nitroPower / 100) * 8; // 20..28 per sec
    nitro = Math.max(0, nitro - drainRate * dt);
  } else {
    // Slow passive recharge when moving fast
    const speedFactor = Math.min(1, speedMs / 40);
    nitro = Math.min(100, nitro + (3.2 + speedFactor * 3.8) * dt);
  }

  // Lateral steering with speed-dependent grip
  const maxLateralSpeed = (7.2 + (input.stats.handling / 100) * 6.5) * input.sensitivity;
  const steerResponse = 8.5 + (input.stats.handling / 100) * 8.0;
  const speedSteerScale = Math.min(1, Math.max(0.35, speedMs / 16));
  const desiredLatVel = input.steerAxis * maxLateralSpeed * speedSteerScale;
  const dampAlpha = 1 - Math.exp(-steerResponse * dt);
  let lateralVel = input.lateralVel + (desiredLatVel - input.lateralVel) * dampAlpha;

  let lateralX = input.lateralX + lateralVel * dt;
  const maxBound = ROAD_WIDTH * 0.5 - input.carHalfWidth - 0.35;
  let hitGuardrail = false;
  if (lateralX < -maxBound) {
    lateralX = -maxBound;
    lateralVel = Math.max(0, -lateralVel * 0.25);
    speedMs *= Math.max(0.85, 1 - 0.22 * dt);
    hitGuardrail = true;
  } else if (lateralX > maxBound) {
    lateralX = maxBound;
    lateralVel = Math.min(0, -lateralVel * 0.25);
    speedMs *= Math.max(0.85, 1 - 0.22 * dt);
    hitGuardrail = true;
  }

  const yawAngle = Math.max(-0.26, Math.min(0.26, -lateralVel * 0.022));
  const rollAngle = Math.max(-0.1, Math.min(0.1, lateralVel * 0.0085));

  return {
    speedMs,
    speedKmh: speedMs * 3.6,
    lateralX,
    lateralVel,
    yawAngle,
    rollAngle,
    nitro,
    nitroActive: activeNitro && nitro > 0,
    distanceDeltaM: speedMs * dt,
    hitGuardrail,
  };
}

export interface BoxBounds {
  x: number;
  z: number;
  halfWidth: number;
  halfLength: number;
}

/** AABB collision check with slight racing forgiveness margin. */
export function checkVehicleCollision(a: BoxBounds, b: BoxBounds, margin = 0.14): boolean {
  const dx = Math.abs(a.x - b.x);
  const dz = Math.abs(a.z - b.z);
  return dx < a.halfWidth + b.halfWidth - margin && dz < a.halfLength + b.halfLength - margin;
}

/** Near-miss detection: passed close laterally without colliding. */
export function isNearMiss(player: BoxBounds, traffic: BoxBounds, playerSpeedKmh: number): boolean {
  if (playerSpeedKmh < 75) return false;
  const dx = Math.abs(player.x - traffic.x);
  const dz = Math.abs(player.z - traffic.z);
  const combinedW = player.halfWidth + traffic.halfWidth;
  const combinedL = player.halfLength + traffic.halfLength;
  const collided = checkVehicleCollision(player, traffic);
  if (collided) return false;
  return dx < combinedW + 1.35 && dz < combinedL + 1.6;
}

export interface TrafficSlot {
  lane: number;
  z: number;
  speedMs: number;
}

/** Choose a safe traffic spawn lane so vehicles never spawn overlapping or forming an unpassable wall. */
export function pickSafeTrafficLane(
  spawnZ: number,
  existing: readonly TrafficSlot[],
  minSameLaneGap = 28,
  preferredLane?: number,
): number | null {
  const candidateLanes =
    preferredLane !== undefined
      ? [preferredLane, ...LANE_CENTERS.map((_, i) => i).filter((i) => i !== preferredLane)]
      : LANE_CENTERS.map((_, i) => i);

  // Never block all 4 lanes simultaneously within a 22m longitudinal band
  const blockedInBand = new Set<number>();
  for (const item of existing) {
    if (Math.abs(item.z - spawnZ) < 22) {
      blockedInBand.add(item.lane);
    }
  }
  if (blockedInBand.size >= LANE_CENTERS.length - 1) {
    return null;
  }

  for (const lane of candidateLanes) {
    const tooClose = existing.some(
      (item) => item.lane === lane && Math.abs(item.z - spawnZ) < minSameLaneGap,
    );
    if (!tooClose && !blockedInBand.has(lane)) {
      return lane;
    }
  }
  return null;
}

/** Dynamic traffic difficulty profile based on mode & distance driven. */
export function getDifficultyProfile(mode: GameMode, distanceM: number): {
  spawnIntervalSec: number;
  maxTrafficCount: number;
  laneChangeChance: number;
  trafficSpeedScale: number;
} {
  const progress = Math.min(1, distanceM / 5500);
  if (mode === 'free_drive') {
    return {
      spawnIntervalSec: 3.4,
      maxTrafficCount: 4,
      laneChangeChance: 0.04,
      trafficSpeedScale: 0.85,
    };
  }
  if (mode === 'traffic_challenge') {
    return {
      spawnIntervalSec: 0.85 - progress * 0.36,
      maxTrafficCount: Math.round(13 + progress * 8),
      laneChangeChance: 0.24 + progress * 0.16,
      trafficSpeedScale: 1.0 + progress * 0.25,
    };
  }
  return {
    spawnIntervalSec: 1.35 - progress * 0.55,
    maxTrafficCount: Math.round(9 + progress * 8),
    laneChangeChance: 0.14 + progress * 0.16,
    trafficSpeedScale: 0.92 + progress * 0.28,
  };
}

/** Check mission objective completion & failure states. */
export function evaluateMissionStatus(
  mission: MissionDef,
  stats: { distanceM: number; coinsCollected: number; nearMisses: number; collisions: number; timeRemainingSec: number },
): { completed: boolean; failed: boolean; reason: string } {
  if (stats.collisions > mission.maxCollisions) {
    return { completed: false, failed: true, reason: `Exceeded max collisions (${mission.maxCollisions})` };
  }
  const metDistance = stats.distanceM >= mission.targetDistanceM;
  const metCoins = stats.coinsCollected >= mission.targetCoins;
  const metNearMisses = stats.nearMisses >= mission.targetNearMisses;
  if (metDistance && metCoins && metNearMisses) {
    return { completed: true, failed: false, reason: 'All mission objectives completed!' };
  }
  if (stats.timeRemainingSec <= 0) {
    return { completed: false, failed: true, reason: 'Mission timer expired' };
  }
  return { completed: false, failed: false, reason: '' };
}

/** Compute score & nitro bonus for a near-miss pass, scaling with streak up to 4x. */
export function calculateNearMissBonus(
  mode: GameMode,
  streak: number,
): { scoreBonus: number; nitroGain: number; multiplier: number } {
  const multiplier = Math.max(1, Math.min(4, Math.floor(streak)));
  const base = mode === 'traffic_challenge' ? 450 : 250;
  return {
    scoreBonus: base * multiplier,
    nitroGain: Math.min(26, 12 + (multiplier - 1) * 4),
    multiplier,
  };
}

/** Calculate coin & XP payouts at end of a run. */
export function calculateRunPayout(params: {
  mode: GameMode;
  distanceM: number;
  coinsCollected: number;
  nearMisses: number;
  victory: boolean;
  missionRewardCoins?: number;
  missionRewardXp?: number;
}): {
  coinsFromRun: number;
  coinsFromDistance: number;
  coinsFromMission: number;
  totalCoinsEarned: number;
  xpEarned: number;
} {
  const modeMultiplier = params.mode === 'traffic_challenge' ? 1.35 : params.mode === 'free_drive' ? 0.5 : 1.0;
  const coinsFromRun = Math.round(params.coinsCollected * 15 + params.nearMisses * (params.mode === 'traffic_challenge' ? 30 : 15));
  const coinsFromDistance = Math.round((params.distanceM / 100) * 14 * modeMultiplier);
  const timeTrialBonus = params.mode === 'time_trial' && params.victory ? 450 : 0;
  const coinsFromMission = (params.missionRewardCoins ?? 0) + timeTrialBonus;
  const totalCoinsEarned = coinsFromRun + coinsFromDistance + coinsFromMission;
  const xpEarned = Math.round(
    (params.distanceM / 50) * 4 +
      params.nearMisses * 10 +
      (params.missionRewardXp ?? 0) +
      (params.victory ? 120 : 25),
  );
  return {
    coinsFromRun,
    coinsFromDistance,
    coinsFromMission,
    totalCoinsEarned,
    xpEarned,
  };
}

/** Purchase a locked car if affordable and not already owned. */
export function purchaseVehicle(
  save: PlayerSave,
  vehicleId: VehicleId,
): { ok: boolean; save: PlayerSave; error?: string } {
  const spec = VEHICLE_MAP[vehicleId];
  if (!spec) return { ok: false, save, error: 'Vehicle not found' };
  if (save.ownedVehicles.includes(vehicleId)) {
    return { ok: true, save: { ...save, selectedVehicleId: vehicleId } };
  }
  if (save.coins < spec.price) {
    return { ok: false, save, error: `Need ${spec.price - save.coins} more coins` };
  }
  return {
    ok: true,
    save: {
      ...save,
      coins: save.coins - spec.price,
      ownedVehicles: [...save.ownedVehicles, vehicleId],
      selectedVehicleId: vehicleId,
    },
  };
}

/** Purchase a vehicle upgrade tier. */
export function purchaseUpgrade(
  save: PlayerSave,
  vehicleId: VehicleId,
  key: UpgradeKey,
): { ok: boolean; save: PlayerSave; error?: string } {
  if (!save.ownedVehicles.includes(vehicleId)) {
    return { ok: false, save, error: 'Purchase vehicle first' };
  }
  const spec = VEHICLE_MAP[vehicleId];
  const current = save.upgrades[vehicleId][key];
  if (current >= MAX_UPGRADE_LEVEL) {
    return { ok: false, save, error: 'Already maxed' };
  }
  const cost = getUpgradeCost(spec, current);
  if (save.coins < cost) {
    return { ok: false, save, error: `Need ${cost - save.coins} more coins` };
  }
  return {
    ok: true,
    save: {
      ...save,
      coins: save.coins - cost,
      upgrades: {
        ...save.upgrades,
        [vehicleId]: {
          ...save.upgrades[vehicleId],
          [key]: current + 1,
        },
      },
    },
  };
}

/** Unlock an environment by coins (or auto-unlock if player level is sufficient). */
export function unlockEnvironment(
  save: PlayerSave,
  envId: EnvironmentId,
): { ok: boolean; save: PlayerSave; error?: string } {
  const env = ENVIRONMENT_MAP[envId];
  if (!env) return { ok: false, save, error: 'Environment not found' };
  if (save.unlockedEnvironments.includes(envId)) {
    return { ok: true, save: { ...save, selectedEnvironmentId: envId } };
  }
  const { level } = getLevelInfo(save.xp);
  if (level >= env.unlockLevel) {
    return {
      ok: true,
      save: {
        ...save,
        unlockedEnvironments: [...save.unlockedEnvironments, envId],
        selectedEnvironmentId: envId,
      },
    };
  }
  if (save.coins < env.unlockCost) {
    return { ok: false, save, error: `Need ${env.unlockCost - save.coins} more coins or Level ${env.unlockLevel}` };
  }
  return {
    ok: true,
    save: {
      ...save,
      coins: save.coins - env.unlockCost,
      unlockedEnvironments: [...save.unlockedEnvironments, envId],
      selectedEnvironmentId: envId,
    },
  };
}

/** Check daily reward availability for a YYYY-MM-DD date string. */
export function canClaimDailyReward(save: PlayerSave, todayIso: string): boolean {
  return save.lastDailyClaimDate !== todayIso;
}

/** Claim today's daily reward and advance 7-day streak. */
export function claimDailyReward(
  save: PlayerSave,
  todayIso: string,
): { ok: boolean; save: PlayerSave; reward: (typeof DAILY_REWARDS)[number] | null } {
  if (!canClaimDailyReward(save, todayIso)) {
    return { ok: false, save, reward: null };
  }
  const dayIndex = save.dailyRewardStreak % DAILY_REWARDS.length;
  const reward = DAILY_REWARDS[dayIndex];
  return {
    ok: true,
    reward,
    save: {
      ...save,
      coins: save.coins + reward.coins,
      xp: save.xp + reward.xp,
      dailyRewardStreak: save.dailyRewardStreak + 1,
      lastDailyClaimDate: todayIso,
    },
  };
}

/** Compute live progress value for an achievement. */
export function getAchievementProgress(save: PlayerSave, ach: AchievementDef): number {
  switch (ach.metric) {
    case 'totalDistanceM':
      return Math.round(save.totalDistanceM);
    case 'totalNearMisses':
      return save.totalNearMisses;
    case 'totalRaces':
      return save.totalRaces;
    case 'ownedCars':
      return save.ownedVehicles.length;
    case 'maxSpeedKmh':
      return Math.round(save.maxSpeedKmh);
    case 'completedMissions':
      return save.completedMissions.length;
  }
}

/** Claim an achievement coin reward if completed and not yet claimed. */
export function claimAchievement(
  save: PlayerSave,
  achievementId: string,
): { ok: boolean; save: PlayerSave } {
  const ach = ACHIEVEMENTS.find((a) => a.id === achievementId);
  if (!ach) return { ok: false, save };
  if (save.claimedAchievements.includes(achievementId)) return { ok: false, save };
  if (getAchievementProgress(save, ach) < ach.target) return { ok: false, save };
  return {
    ok: true,
    save: {
      ...save,
      coins: save.coins + ach.rewardCoins,
      claimedAchievements: [...save.claimedAchievements, achievementId],
    },
  };
}
