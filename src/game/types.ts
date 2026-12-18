export type GameState = 'title' | 'playing' | 'paused' | 'gameover';

export type MenuPanel =
  | 'home'
  | 'garage'
  | 'modes'
  | 'missions'
  | 'daily'
  | 'settings'
  | 'howto'
  | 'about';

export type GameMode =
  | 'endless'
  | 'time_trial'
  | 'traffic_challenge'
  | 'free_drive'
  | 'mission';

export type EnvironmentId =
  | 'city_highway'
  | 'desert_road'
  | 'mountain_road'
  | 'night_city'
  | 'coastal_highway';

export type VehicleId =
  | 'hatchback'
  | 'sedan'
  | 'coupe'
  | 'muscle'
  | 'supercar'
  | 'hypercar'
  | 'suv'
  | 'electric';

export type RimStyle = 'five_spoke' | 'mesh' | 'turbine' | 'aero_disc';
export type SpoilerStyle = 'none' | 'lip' | 'gt_wing' | 'twin_blade';
export type UpgradeKey = 'engine' | 'acceleration' | 'handling' | 'brakes' | 'nitro';
export type GraphicsQuality = 'low' | 'medium' | 'high';
export type CameraMode = 'chase' | 'hood' | 'far';
export type SteeringMode = 'buttons' | 'tilt';
export type EngineAcousticProfile = 'inline4' | 'sedan_v6' | 'sport_i6' | 'muscle_v8' | 'super_v10' | 'hyper_v12' | 'suv_v6' | 'ev_whine';
export type TrafficVehicleType = 'car' | 'suv' | 'truck' | 'bus';

export interface VehicleStats {
  topSpeedKmh: number;     // Max speed in km/h (e.g. 195 - 350)
  acceleration: number;    // 0-100 rating
  handling: number;        // 0-100 rating
  braking: number;         // 0-100 rating
  nitroPower: number;      // 0-100 rating
}

export interface VehicleBodyProfile {
  length: number;
  width: number;
  bodyHeight: number;
  cabinLength: number;
  cabinWidth: number;
  cabinHeight: number;
  cabinOffsetZ: number;
  wheelRadius: number;
  wheelWidth: number;
  wheelBase: number;
  groundClearance: number;
  hoodSlope: number;
  rearDeckHeight: number;
  shapeClass: 'hatch' | 'sedan' | 'coupe' | 'muscle' | 'super' | 'hyper' | 'suv' | 'ev';
}

export interface VehicleSpec {
  id: VehicleId;
  name: string;
  category: string;
  tagline: string;
  price: number;
  defaultColor: string;
  accentColor: string;
  engineProfile: EngineAcousticProfile;
  baseStats: VehicleStats;
  body: VehicleBodyProfile;
}

export interface VehicleCustomization {
  bodyColor: string;
  wheelColor: string;
  rimStyle: RimStyle;
  neonColor: string; // 'none' or hex string
  spoiler: SpoilerStyle;
  windowTint: number; // 0.15 (light) to 0.92 (limo dark)
}

export interface UpgradeLevels {
  engine: number;       // 0..5
  acceleration: number; // 0..5
  handling: number;     // 0..5
  brakes: number;       // 0..5
  nitro: number;        // 0..5
}

export interface EnvironmentSpec {
  id: EnvironmentId;
  name: string;
  subtitle: string;
  unlockCost: number;
  unlockLevel: number;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  sunColor: string;
  sunIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  roadBase: string;
  roadLine: string;
  roadShoulder: string;
  groundColor: string;
  isNight: boolean;
  curveStrength: number;
  accentHex: string;
}

export interface MissionDef {
  id: string;
  title: string;
  description: string;
  environment: EnvironmentId;
  targetDistanceM: number;
  targetCoins: number;
  targetNearMisses: number;
  timeLimitSec: number;
  maxCollisions: number;
  rewardCoins: number;
  rewardXp: number;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  rewardCoins: number;
  metric: 'totalDistanceM' | 'totalNearMisses' | 'totalRaces' | 'ownedCars' | 'maxSpeedKmh' | 'completedMissions';
  target: number;
}

export interface DailyRewardDef {
  day: number;
  label: string;
  coins: number;
  xp: number;
}

export interface GameSettings {
  graphicsQuality: GraphicsQuality;
  soundEnabled: boolean;
  musicVolume: number; // 0..1
  sfxVolume: number;   // 0..1
  controlSensitivity: number; // 0.5..1.8
  cameraMode: CameraMode;
  steeringMode: SteeringMode;
}

export interface PlayerSave {
  playerName: string;
  coins: number;
  xp: number;
  bestDistanceM: number;
  bestScore: number;
  maxSpeedKmh: number;
  totalRaces: number;
  totalDistanceM: number;
  totalNearMisses: number;
  selectedVehicleId: VehicleId;
  selectedEnvironmentId: EnvironmentId;
  selectedMode: GameMode;
  selectedMissionId: string;
  ownedVehicles: VehicleId[];
  unlockedEnvironments: EnvironmentId[];
  customizations: Record<VehicleId, VehicleCustomization>;
  upgrades: Record<VehicleId, UpgradeLevels>;
  completedMissions: string[];
  claimedAchievements: string[];
  dailyRewardStreak: number;
  lastDailyClaimDate: string | null; // YYYY-MM-DD
  settings: GameSettings;
}

export interface HudSnapshot {
  speedKmh: number;
  maxSpeedKmh: number;
  distanceM: number;
  coinsCollected: number;
  score: number;
  nitro: number; // 0..100
  nitroActive: boolean;
  health: number; // 0..100
  maxHealth: number;
  collisions: number;
  nearMisses: number;
  nearMissStreak: number;
  nearMissBanner: string | null;
  checkpointBanner: string | null;
  timeRemainingSec: number | null;
  targetDistanceM: number | null;
  checkpointNumber: number;
  mode: GameMode;
  environmentId: EnvironmentId;
  missionLabel: string | null;
  missionProgressText: string | null;
  cameraMode: CameraMode;
  damageFlash: number; // 0..1
}

export interface RunResult {
  mode: GameMode;
  environmentId: EnvironmentId;
  victory: boolean;
  reason: string;
  score: number;
  bestScore: number;
  isNewBestScore: boolean;
  distanceM: number;
  bestDistanceM: number;
  coinsFromRun: number;
  coinsFromDistance: number;
  coinsFromMission: number;
  totalCoinsEarned: number;
  xpEarned: number;
  nearMisses: number;
  collisions: number;
  maxSpeedKmh: number;
  elapsedSec: number;
  missionId: string | null;
  missionCompleted: boolean;
  leveledUp: boolean;
  newLevel: number;
}

export interface ControlInputState {
  accelerate: boolean;
  brake: boolean;
  left: boolean;
  right: boolean;
  nitro: boolean;
  tiltSteer: number; // -1..1
}
