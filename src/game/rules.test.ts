import test from 'node:test';
import assert from 'node:assert/strict';
import { MISSIONS, VEHICLE_MAP } from './catalog';
import {
  calculateNearMissBonus,
  calculateRunPayout,
  canClaimDailyReward,
  checkVehicleCollision,
  claimAchievement,
  claimDailyReward,
  evaluateMissionStatus,
  getEffectiveVehicleStats,
  getLevelInfo,
  isNearMiss,
  pickSafeTrafficLane,
  purchaseUpgrade,
  purchaseVehicle,
  stepVehicleKinematics,
  unlockEnvironment,
} from './rules';
import { createDefaultSave, sanitizePlayerSave } from './storage';

test('upgrades meaningfully increase vehicle top speed, acceleration, handling, brakes, and nitro', () => {
  const hatch = VEHICLE_MAP.hatchback;
  const base = getEffectiveVehicleStats(hatch, {
    engine: 0,
    acceleration: 0,
    handling: 0,
    brakes: 0,
    nitro: 0,
  });
  const upgraded = getEffectiveVehicleStats(hatch, {
    engine: 3,
    acceleration: 3,
    handling: 3,
    brakes: 3,
    nitro: 3,
  });

  assert.ok(upgraded.topSpeedKmh > base.topSpeedKmh);
  assert.ok(upgraded.acceleration > base.acceleration);
  assert.ok(upgraded.handling > base.handling);
  assert.ok(upgraded.braking > base.braking);
  assert.ok(upgraded.nitroPower > base.nitroPower);
});

test('driving kinematics accelerate, steer within road bounds, and boost with nitro', () => {
  const stats = VEHICLE_MAP.coupe.baseStats;
  let state = {
    speedMs: 25,
    lateralX: 0,
    lateralVel: 0,
    nitro: 80,
    nitroActive: false,
  };

  for (let i = 0; i < 40; i++) {
    const out = stepVehicleKinematics({
      ...state,
      accelerate: true,
      brake: false,
      steerAxis: 1,
      sensitivity: 1,
      stats,
      carHalfWidth: 0.97,
      dt: 0.033,
    });
    state = {
      speedMs: out.speedMs,
      lateralX: out.lateralX,
      lateralVel: out.lateralVel,
      nitro: out.nitro,
      nitroActive: out.nitroActive,
    };
  }
  assert.ok(state.speedMs > 38, 'Accelerating should raise vehicle speed');
  assert.ok(state.lateralX > 2, 'Steering right should move lateralX right');

  // Nitro boost pushes past regular top speed and drains nitro
  const preNitro = state.nitro;
  const boostOut = stepVehicleKinematics({
    ...state,
    speedMs: stats.topSpeedKmh / 3.6,
    accelerate: true,
    brake: false,
    steerAxis: 0,
    sensitivity: 1,
    stats,
    carHalfWidth: 0.97,
    nitroActive: true,
    dt: 0.05,
  });
  assert.ok(boostOut.nitroActive);
  assert.ok(boostOut.nitro < preNitro);
  assert.ok(boostOut.speedKmh > stats.topSpeedKmh);
});

test('collision and near-miss detection distinguish impacts from close passes', () => {
  const player = { x: 0, z: 0, halfWidth: 0.9, halfLength: 2.1 };
  const hitCar = { x: 0.6, z: 1.5, halfWidth: 0.9, halfLength: 2.1 };
  const closeCar = { x: 2.4, z: 0.2, halfWidth: 0.9, halfLength: 2.1 };
  const farCar = { x: 6.0, z: 0.0, halfWidth: 0.9, halfLength: 2.1 };

  assert.equal(checkVehicleCollision(player, hitCar), true);
  assert.equal(checkVehicleCollision(player, closeCar), false);
  assert.equal(isNearMiss(player, closeCar, 150), true);
  assert.equal(isNearMiss(player, farCar, 150), false);
  assert.equal(isNearMiss(player, hitCar, 150), false);
});

test('traffic lane picker avoids overlapping vehicles and never creates a 4-lane wall', () => {
  const existing = [
    { lane: 0, z: 120, speedMs: 22 },
    { lane: 1, z: 124, speedMs: 25 },
    { lane: 2, z: 118, speedMs: 20 },
  ];
  // 3 lanes already occupied in the band -> refuse to block the 4th escape lane
  assert.equal(pickSafeTrafficLane(120, existing), null);

  const twoOccupied = existing.slice(0, 2);
  const chosen = pickSafeTrafficLane(120, twoOccupied);
  assert.ok(chosen === 2 || chosen === 3);
});

test('purchasing cars, upgrades, environments, and daily rewards updates coins and state accurately', () => {
  let save = createDefaultSave();
  save.coins = 5000;

  const buyRes = purchaseVehicle(save, 'sedan');
  assert.equal(buyRes.ok, true);
  save = buyRes.save;
  assert.equal(save.ownedVehicles.includes('sedan'), true);
  assert.equal(save.selectedVehicleId, 'sedan');
  assert.equal(save.coins, 5000 - VEHICLE_MAP.sedan.price);

  const upgRes = purchaseUpgrade(save, 'sedan', 'engine');
  assert.equal(upgRes.ok, true);
  save = upgRes.save;
  assert.equal(save.upgrades.sedan.engine, 1);

  const envRes = unlockEnvironment(save, 'mountain_road');
  assert.equal(envRes.ok, true);
  save = envRes.save;
  assert.equal(save.unlockedEnvironments.includes('mountain_road'), true);

  assert.equal(canClaimDailyReward(save, '2026-12-15'), true);
  const daily1 = claimDailyReward(save, '2026-12-15');
  assert.equal(daily1.ok, true);
  assert.ok(daily1.save.coins > save.coins);
  assert.equal(canClaimDailyReward(daily1.save, '2026-12-15'), false);
});

test('missions, payouts, XP leveling, and achievements evaluate cleanly', () => {
  const mission = MISSIONS[0];
  const pass = evaluateMissionStatus(mission, {
    distanceM: mission.targetDistanceM + 10,
    coinsCollected: mission.targetCoins,
    nearMisses: mission.targetNearMisses,
    collisions: 1,
    timeRemainingSec: 12,
  });
  assert.equal(pass.completed, true);
  assert.equal(pass.failed, false);

  const fail = evaluateMissionStatus(mission, {
    distanceM: 500,
    coinsCollected: 3,
    nearMisses: 0,
    collisions: mission.maxCollisions + 1,
    timeRemainingSec: 30,
  });
  assert.equal(fail.failed, true);

  const payout = calculateRunPayout({
    mode: 'endless',
    distanceM: 2000,
    coinsCollected: 10,
    nearMisses: 4,
    victory: false,
  });
  assert.ok(payout.totalCoinsEarned > 400);
  assert.ok(payout.xpEarned > 100);

  const lvl = getLevelInfo(800);
  assert.ok(lvl.level >= 2);

  const save = createDefaultSave();
  save.totalRaces = 1;
  const achRes = claimAchievement(save, 'ach_first_race');
  assert.equal(achRes.ok, true);
  assert.equal(achRes.save.coins, save.coins + 300);
});

test('near-miss streak multiplier scales score & nitro up to 4x cap', () => {
  const s1 = calculateNearMissBonus('endless', 1);
  const s3 = calculateNearMissBonus('endless', 3);
  const s6 = calculateNearMissBonus('endless', 6);
  const tc2 = calculateNearMissBonus('traffic_challenge', 2);

  assert.equal(s1.multiplier, 1);
  assert.equal(s1.scoreBonus, 250);
  assert.equal(s3.multiplier, 3);
  assert.equal(s3.scoreBonus, 750);
  assert.equal(s6.multiplier, 4);
  assert.equal(s6.scoreBonus, 1000);
  assert.equal(tc2.scoreBonus, 900);
  assert.ok(s3.nitroGain > s1.nitroGain);
});

test('sanitizePlayerSave repairs corrupted IDs, negative/NaN numbers, and out-of-range upgrades/settings', () => {
  const repaired = sanitizePlayerSave({
    coins: -999,
    xp: Number.NaN,
    totalRaces: 3.9,
    selectedVehicleId: 'flying_saucer',
    selectedEnvironmentId: 'mars_canyon',
    selectedMode: 'battle_royale',
    selectedMissionId: 'm_fake',
    ownedVehicles: ['invalid_car', 'sedan'],
    unlockedEnvironments: ['fake_env', 'night_city'],
    upgrades: {
      hatchback: { engine: 99, acceleration: -5, handling: 2.7, brakes: 'bad', nitro: 4 },
    },
    customizations: {
      hatchback: { windowTint: 5.0, rimStyle: 'square_wheels', spoiler: 'jetpack' },
    },
    settings: {
      graphicsQuality: 'ultra_16k',
      musicVolume: 9,
      sfxVolume: -1,
      controlSensitivity: 0.1,
      cameraMode: 'drone',
      steeringMode: 'mind',
    },
  });

  assert.equal(repaired.coins, 0);
  assert.equal(repaired.xp, 0);
  assert.equal(repaired.totalRaces, 3);
  assert.equal(repaired.selectedVehicleId, 'hatchback');
  assert.equal(repaired.selectedEnvironmentId, 'city_highway');
  assert.equal(repaired.selectedMode, 'endless');
  assert.equal(repaired.selectedMissionId, MISSIONS[0].id);
  assert.deepEqual(repaired.ownedVehicles, ['hatchback', 'sedan']);
  assert.deepEqual(repaired.unlockedEnvironments, ['city_highway', 'desert_road', 'night_city']);
  assert.deepEqual(repaired.upgrades.hatchback, {
    engine: 5,
    acceleration: 0,
    handling: 2,
    brakes: 0,
    nitro: 4,
  });
  assert.equal(repaired.customizations.hatchback.windowTint, 0.92);
  assert.equal(repaired.customizations.hatchback.rimStyle, 'five_spoke');
  assert.equal(repaired.customizations.hatchback.spoiler, 'none');
  assert.equal(repaired.settings.graphicsQuality, 'high');
  assert.equal(repaired.settings.musicVolume, 1);
  assert.equal(repaired.settings.sfxVolume, 0);
  assert.equal(repaired.settings.controlSensitivity, 0.6);
  assert.equal(repaired.settings.cameraMode, 'chase');
  assert.equal(repaired.settings.steeringMode, 'buttons');
});

