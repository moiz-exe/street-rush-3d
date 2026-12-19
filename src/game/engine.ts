import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { SoundEngine } from './audio';
import { buildPlayerCar, buildTrafficVehicle, type BuiltPlayerCar, type BuiltTrafficVehicle } from './carBuilder';
import { ENVIRONMENT_MAP, LANE_CENTERS, MISSIONS, VEHICLE_MAP } from './catalog';
import {
  calculateNearMissBonus,
  calculateRunPayout,
  checkVehicleCollision,
  evaluateMissionStatus,
  getDifficultyProfile,
  getEffectiveVehicleStats,
  getLevelInfo,
  getRoadCurveX,
  isNearMiss,
  pickSafeTrafficLane,
  stepVehicleKinematics,
} from './rules';
import type {
  CameraMode,
  ControlInputState,
  EnvironmentId,
  GameMode,
  GameSettings,
  GraphicsQuality,
  HudSnapshot,
  MissionDef,
  PlayerSave,
  RunResult,
  TrafficVehicleType,
  VehicleCustomization,
  VehicleId,
  VehicleStats,
} from './types';
import { createContactShadowTexture } from './textures';
import { WorldManager } from './worldBuilder';

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onRunEnd: (result: RunResult) => void;
  onWebGLUnsupported: () => void;
}

interface TrafficEntity {
  active: boolean;
  mesh: BuiltTrafficVehicle;
  lane: number;
  targetLane: number;
  x: number;
  z: number; // relative to player: negative = ahead, positive = behind
  speedMs: number;
  nearMissed: boolean;
  laneChangeCooldown: number;
}

interface CoinEntity {
  active: boolean;
  mesh: THREE.Group;
  x: number;
  z: number;
}

interface ParticleEntity {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  stretchZ: number;
  color: THREE.Color;
}

// Reusable scratch objects to prevent per-frame GC allocations
const _mat4 = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _pos = new THREE.Vector3();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

function detectSoftwareWebGL(): { supported: boolean; isSoftwareGl: boolean } {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return { supported: false, isSoftwareGl: true };
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    return { supported: true, isSoftwareGl };
  } catch {
    return { supported: false, isSoftwareGl: true };
  }
}

export class StreetRushEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  public readonly sound: SoundEngine;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl = false;
  private disposed = false;

  private keyLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;
  private envMapTex: THREE.Texture | null = null;
  private contactShadowTex: THREE.CanvasTexture | null = null;

  private world: WorldManager | null = null;
  private playerCar: BuiltPlayerCar | null = null;

  private trafficPool: TrafficEntity[] = [];
  private coinPool: CoinEntity[] = [];
  private particleMesh!: THREE.InstancedMesh;
  private particles: ParticleEntity[] = [];
  private particleCursor = 0;

  // Frame loop management
  private frameId = 0;
  private lastTimestamp = 0;
  private elapsedSec = 0;
  private hudEmitAccum = 0;

  // Mode & showroom state
  private phase: 'showroom' | 'playing' | 'paused' | 'ended' = 'showroom';
  private showroomView: 'menu' | 'garage' = 'menu';
  private garageOrbitAngle = 2.48;
  private garageDragging = false;
  private lastPointerX = 0;

  // Current configured selections
  private currentEnvId: EnvironmentId = 'city_highway';
  private currentVehicleId: VehicleId = 'hatchback';
  private currentQuality: GraphicsQuality = 'high';
  private currentCameraMode: CameraMode = 'chase';
  private sensitivity = 1.0;

  // Live run state
  private runMode: GameMode = 'endless';
  private activeMission: MissionDef | null = null;
  private effectiveStats: VehicleStats = VEHICLE_MAP.hatchback.baseStats;
  private saveSnapshot!: PlayerSave;

  private speedMs = 26;
  private lateralX = 0;
  private lateralVel = 0;
  private yawAngle = 0;
  private rollAngle = 0;
  private distanceM = 0;
  private score = 0;
  private coinsCollected = 0;
  private nitro = 100;
  private nitroActive = false;
  private prevNitroActive = false;
  private health = 100;
  private collisions = 0;
  private nearMisses = 0;
  private nearMissStreak = 0;
  private nearMissStreakTimer = 0;
  private maxSpeedKmh = 0;
  private runElapsedSec = 0;
  private timeRemainingSec: number | null = null;
  private nextCheckpointM = 1200;
  private checkpointNumber = 1;
  private targetDistanceM: number | null = null;

  private spawnTimer = 0.6;
  private coinSpawnTimer = 0.9;
  private hitstopTimer = 0;
  private invulnTimer = 0;
  private shakeTrauma = 0;
  private damageFlash = 0;
  private brakeSoundCooldown = 0;
  private nearMissBanner: string | null = null;
  private nearMissBannerTimer = 0;
  private checkpointBanner: string | null = null;
  private checkpointBannerTimer = 0;

  private controls: ControlInputState = {
    accelerate: false,
    brake: false,
    left: false,
    right: false,
    nitro: false,
    tiltSteer: 0,
  };

  constructor(container: HTMLElement, initialSave: PlayerSave, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.sound = new SoundEngine();
    this.saveSnapshot = initialSave;
    this.currentEnvId = initialSave.selectedEnvironmentId;
    this.currentVehicleId = initialSave.selectedVehicleId;
    this.currentQuality = initialSave.settings.graphicsQuality;
    this.currentCameraMode = initialSave.settings.cameraMode;
    this.sensitivity = initialSave.settings.controlSensitivity;
    this.sound.setSettings(
      initialSave.settings.soundEnabled,
      initialSave.settings.musicVolume,
      initialSave.settings.sfxVolume,
    );

    const probe = detectSoftwareWebGL();
    if (!probe.supported) {
      this.callbacks.onWebGLUnsupported();
      return;
    }
    this.isSoftwareGl = probe.isSoftwareGl;

    this.initRendererAndScene();
    this.applyEnvironment(this.currentEnvId);
    this.rebuildPlayerCar(
      this.currentVehicleId,
      initialSave.customizations[this.currentVehicleId],
    );
    this.initPools();
    this.bindPointerOrbit();
    window.addEventListener('resize', this.handleResize);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.lastTimestamp = performance.now();
    this.tick();
  }

  private initRendererAndScene(): void {
    const width = Math.max(1, this.container.clientWidth || window.innerWidth);
    const height = Math.max(1, this.container.clientHeight || window.innerHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.currentQuality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.updatePixelRatio();
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.currentQuality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(width, height);

    this.container.innerHTML = '';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.onContextRestored);
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();

    // Procedural Studio IBL Environment Map for metallic paint & chrome reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envMapTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environment = this.envMapTex;
    pmrem.dispose();

    // Persistent contact shadow shared across player car and pooled traffic vehicles
    this.contactShadowTex = createContactShadowTexture();

    this.camera = new THREE.PerspectiveCamera(56, width / height, 0.2, 420);
    this.camera.position.set(4.5, 2.3, 6.2);
    this.camera.lookAt(0, 0.7, 0);

    // 3-point warm/cool outdoor + showcase lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x8bb8ff, 0x1c2436, 1.15);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xffd9a8, 2.05);
    this.keyLight.position.set(18, 28, -16);
    this.keyLight.castShadow = !this.isSoftwareGl && this.currentQuality !== 'low';
    this.keyLight.shadow.mapSize.set(1024, 1024);
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 90;
    const d = 24;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0x38bdf8, 0.85);
    this.rimLight.position.set(-18, 12, -16);
    this.scene.add(this.rimLight);
  }

  private updatePixelRatio(): void {
    if (!this.renderer) return;
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      return;
    }
    const maxDpr = this.currentQuality === 'low' ? 1 : this.currentQuality === 'medium' ? 1.5 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
  }

  private initPools(): void {
    const contactShadow = this.contactShadowTex!;

    // Pre-allocate 18 pooled traffic vehicles across all 4 types (car, suv, truck, bus)
    const types: TrafficVehicleType[] = [
      'car', 'suv', 'car', 'truck', 'car', 'suv', 'bus', 'car', 'suv',
      'car', 'truck', 'car', 'suv', 'car', 'bus', 'car', 'suv', 'truck',
    ];
    for (let i = 0; i < types.length; i++) {
      const built = buildTrafficVehicle(types[i], i, contactShadow);
      built.group.visible = false;
      this.scene.add(built.group);
      this.trafficPool.push({
        active: false,
        mesh: built,
        lane: 0,
        targetLane: 0,
        x: 0,
        z: -200,
        speedMs: 20,
        nearMissed: false,
        laneChangeCooldown: 3,
      });
    }

    // Pre-allocate 16 collectible glowing gold coins with recessed inner ring
    const coinGeo = new THREE.CylinderGeometry(0.56, 0.56, 0.13, 18);
    coinGeo.rotateX(Math.PI / 2);
    const coinMat = new THREE.MeshStandardMaterial({
      color: 0xffd700,
      emissive: new THREE.Color(0xff9900),
      emissiveIntensity: 0.78,
      metalness: 0.85,
      roughness: 0.18,
    });
    const coinRingGeo = new THREE.TorusGeometry(0.36, 0.045, 8, 18);
    const coinRingMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
    for (let i = 0; i < 16; i++) {
      const coinGroup = new THREE.Group();
      coinGroup.add(new THREE.Mesh(coinGeo, coinMat), new THREE.Mesh(coinRingGeo, coinRingMat));
      coinGroup.visible = false;
      this.scene.add(coinGroup);
      this.coinPool.push({ active: false, mesh: coinGroup, x: 0, z: -200 });
    }

    // Pre-allocate InstancedMesh particle ring buffer (sparks, dust, nitro streaks)
    const maxParticles = 140;
    const pGeo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    const pMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.88,
    });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, maxParticles);
    this.particleMesh.frustumCulled = false;
    this.particleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.scene.add(this.particleMesh);

    _mat4.makeScale(0, 0, 0);
    for (let i = 0; i < maxParticles; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.4,
        scale: 1,
        stretchZ: 1,
        color: new THREE.Color(0xffffff),
      });
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, _color.setHex(0xffffff));
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
  }

  private emitParticles(
    count: number,
    x: number,
    y: number,
    z: number,
    colorHex: number,
    spread: number,
    upVel: number,
    backVel: number,
    life = 0.42,
    scale = 1,
    stretchZ = 1,
  ): void {
    for (let i = 0; i < count; i++) {
      const p = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.4;
      p.y = y + Math.random() * 0.25;
      p.z = z + (Math.random() - 0.5) * 0.4;
      p.vx = (Math.random() - 0.5) * spread;
      p.vy = upVel * (0.4 + Math.random() * 0.8);
      p.vz = backVel + (Math.random() - 0.5) * 3;
      p.life = life * (0.7 + Math.random() * 0.5);
      p.maxLife = p.life;
      p.scale = scale * (0.7 + Math.random() * 0.7);
      p.stretchZ = stretchZ;
      p.color.setHex(colorHex);
    }
  }

  public applyEnvironment(envId: EnvironmentId): void {
    this.currentEnvId = envId;
    const env = ENVIRONMENT_MAP[envId];
    if (this.world) {
      this.scene.remove(this.world.root);
      this.world.dispose();
    }
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.world = new WorldManager(env, this.currentQuality, maxAniso);
    this.scene.add(this.world.root);

    this.scene.background = this.world.getSkyBackdrop();
    this.scene.fog = new THREE.Fog(env.fogColor, env.fogNear, env.fogFar);

    this.keyLight.color.set(env.sunColor);
    this.keyLight.intensity = env.sunIntensity;
    this.hemiLight.color.set(env.hemiSky);
    this.hemiLight.groundColor.set(env.hemiGround);
    this.hemiLight.intensity = env.hemiIntensity;
    this.rimLight.color.set(env.accentHex);
    this.rimLight.intensity = env.isNight ? 1.45 : 0.75;
  }

  public rebuildPlayerCar(vehicleId: VehicleId, customization: VehicleCustomization): void {
    this.currentVehicleId = vehicleId;
    if (this.playerCar) {
      this.scene.remove(this.playerCar.group);
      this.playerCar.dispose();
    }
    const spec = VEHICLE_MAP[vehicleId];
    const shadowTex = this.contactShadowTex!;
    this.playerCar = buildPlayerCar(spec, customization, shadowTex);
    this.scene.add(this.playerCar.group);
  }

  public applySettings(settings: GameSettings): void {
    const qualityChanged = settings.graphicsQuality !== this.currentQuality;
    this.currentQuality = settings.graphicsQuality;
    this.currentCameraMode = settings.cameraMode;
    this.sensitivity = settings.controlSensitivity;
    this.sound.setSettings(settings.soundEnabled, settings.musicVolume, settings.sfxVolume);

    if (this.renderer) {
      this.updatePixelRatio();
      const enableShadows = !this.isSoftwareGl && this.currentQuality !== 'low';
      this.renderer.shadowMap.enabled = enableShadows;
      if (this.keyLight) this.keyLight.castShadow = enableShadows;
      if (qualityChanged) {
        this.applyEnvironment(this.currentEnvId);
      }
    }
  }

  public setShowroomView(view: 'menu' | 'garage'): void {
    this.showroomView = view;
    if (this.phase !== 'showroom') {
      this.returnToShowroom();
    }
    this.updateCameraViewOffset();
  }

  private updateCameraViewOffset(): void {
    if (!this.camera || !this.renderer) return;
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    if (this.phase === 'showroom' && this.showroomView === 'menu' && w >= 900) {
      // Shift projection center right so the 3D car sits cleanly beside the left menu column
      this.camera.setViewOffset(w, h, -Math.round(w * 0.14), 0, w, h);
    } else if (this.phase === 'showroom' && this.showroomView === 'garage') {
      // Lift the 3D car cleanly into the upper-center showcase window above the bottom garage dock
      this.camera.setViewOffset(w, h, 0, Math.round(h * 0.12), w, h);
    } else {
      this.camera.clearViewOffset();
    }
    this.camera.updateProjectionMatrix();
  }

  public returnToShowroom(): void {
    this.phase = 'showroom';
    this.sound.stopEngine();
    this.sound.stopMusic();
    this.clearTrafficAndCoins();
    this.distanceM = 0;
    this.lateralX = 0;
    this.yawAngle = 0;
    this.rollAngle = 0;
    if (this.playerCar) {
      this.playerCar.group.position.set(0, 0, 0);
      this.playerCar.group.rotation.set(0, 0, 0);
      this.playerCar.group.visible = true;
      this.playerCar.nitroFlames.forEach((f) => (f.visible = false));
    }
  }

  public startRun(save: PlayerSave): void {
    this.saveSnapshot = save;
    this.runMode = save.selectedMode;
    this.activeMission =
      this.runMode === 'mission'
        ? MISSIONS.find((m) => m.id === save.selectedMissionId) ?? MISSIONS[0]
        : null;

    const targetEnv = this.activeMission ? this.activeMission.environment : save.selectedEnvironmentId;
    if (targetEnv !== this.currentEnvId) {
      this.applyEnvironment(targetEnv);
    }

    const vId = save.selectedVehicleId;
    this.rebuildPlayerCar(vId, save.customizations[vId]);
    this.effectiveStats = getEffectiveVehicleStats(VEHICLE_MAP[vId], save.upgrades[vId]);

    this.clearTrafficAndCoins();
    this.controls = {
      accelerate: false,
      brake: false,
      left: false,
      right: false,
      nitro: false,
      tiltSteer: 0,
    };

    this.speedMs = 24;
    this.lateralX = 0;
    this.lateralVel = 0;
    this.yawAngle = 0;
    this.rollAngle = 0;
    this.distanceM = 0;
    this.score = 0;
    this.coinsCollected = 0;
    this.nitro = 100;
    this.nitroActive = false;
    this.prevNitroActive = false;
    this.health = 100;
    this.collisions = 0;
    this.nearMisses = 0;
    this.nearMissStreak = 0;
    this.nearMissStreakTimer = 0;
    this.maxSpeedKmh = this.speedMs * 3.6;
    this.runElapsedSec = 0;
    this.hitstopTimer = 0;
    this.invulnTimer = 0;
    this.shakeTrauma = 0;
    this.damageFlash = 0;
    this.nearMissBanner = null;
    this.nearMissBannerTimer = 0;
    this.checkpointBanner = null;
    this.checkpointBannerTimer = 0;
    this.spawnTimer = 1.6; // Generous opening 2+ seconds so player survives opening cleanly
    this.coinSpawnTimer = 1.0;

    if (this.runMode === 'time_trial') {
      this.timeRemainingSec = 36;
      this.nextCheckpointM = 1200;
      this.checkpointNumber = 1;
      this.targetDistanceM = 4800;
    } else if (this.runMode === 'mission' && this.activeMission) {
      this.timeRemainingSec = this.activeMission.timeLimitSec;
      this.targetDistanceM = this.activeMission.targetDistanceM;
      this.checkpointNumber = 1;
    } else {
      this.timeRemainingSec = null;
      this.targetDistanceM = null;
    }

    if (this.playerCar) {
      this.playerCar.group.position.set(0, 0, 0);
      this.playerCar.group.rotation.set(0, 0, 0);
      this.playerCar.group.visible = true;
    }

    // Snap camera immediately to configured camera mode on race start
    this.camera.clearViewOffset();
    this.snapCameraToMode();

    this.phase = 'playing';
    this.sound.unlock();
    this.sound.startEngine(VEHICLE_MAP[vId].engineProfile);
    this.sound.startMusic();
    this.emitHud();
  }

  public setPaused(paused: boolean): void {
    if (this.phase !== 'playing' && this.phase !== 'paused') return;
    this.phase = paused ? 'paused' : 'playing';
    if (paused) {
      this.sound.stopEngine();
      this.sound.stopMusic();
      this.clearControls();
    } else {
      this.lastTimestamp = performance.now();
      this.sound.startEngine(VEHICLE_MAP[this.currentVehicleId].engineProfile);
      this.sound.startMusic();
    }
  }

  public cycleCamera(): CameraMode {
    const order: CameraMode[] = ['chase', 'hood', 'far'];
    const idx = order.indexOf(this.currentCameraMode);
    this.currentCameraMode = order[(idx + 1) % order.length];
    if (this.phase === 'playing' || this.phase === 'paused') {
      this.snapCameraToMode();
    }
    this.emitHud();
    return this.currentCameraMode;
  }

  public setCameraMode(mode: CameraMode): void {
    this.currentCameraMode = mode;
    if (this.phase === 'playing' || this.phase === 'paused') {
      this.snapCameraToMode();
    }
    this.emitHud();
  }

  private getHoodCameraOffsets(): { y: number; z: number; lookY: number } {
    const b = VEHICLE_MAP[this.currentVehicleId].body;
    const windshieldZ = b.cabinOffsetZ - b.cabinLength * 0.5;
    const y = b.groundClearance + b.bodyHeight + 0.34;
    const z = Math.max(-b.length * 0.42, Math.min(-0.92, windshieldZ - 0.18));
    return { y, z, lookY: y - 0.18 };
  }

  private snapCameraToMode(): void {
    if (!this.camera) return;
    const speedRatio = Math.min(1.2, (this.speedMs * 3.6) / 260);
    if (this.currentCameraMode === 'hood') {
      const hood = this.getHoodCameraOffsets();
      this.camera.position.set(this.lateralX, hood.y, hood.z);
      this.camera.fov = 66 + speedRatio * 8;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(this.lateralX * 0.65, hood.lookY, -42);
    } else if (this.currentCameraMode === 'far') {
      this.camera.position.set(this.lateralX * 0.72, 4.5, 10.6 + speedRatio * 1.1);
      this.camera.fov = 54 + speedRatio * 8;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(this.lateralX * 0.65, 1.0, -26);
    } else {
      this.camera.position.set(this.lateralX * 0.82, 3.15, 7.4 + speedRatio * 0.9);
      this.camera.fov = 58 + speedRatio * 10;
      this.camera.updateProjectionMatrix();
      this.camera.lookAt(this.lateralX * 0.65, 1.1, -22);
    }
  }

  public setControl(key: keyof Omit<ControlInputState, 'tiltSteer'>, active: boolean): void {
    this.controls[key] = active;
  }

  public setTiltSteer(value: number): void {
    this.controls.tiltSteer = Math.max(-1, Math.min(1, value));
  }

  public clearControls(): void {
    this.controls.accelerate = false;
    this.controls.brake = false;
    this.controls.left = false;
    this.controls.right = false;
    this.controls.nitro = false;
  }

  private clearTrafficAndCoins(): void {
    for (const t of this.trafficPool) {
      t.active = false;
      t.mesh.group.visible = false;
    }
    for (const c of this.coinPool) {
      c.active = false;
      c.mesh.visible = false;
    }
  }

  private bindPointerOrbit(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
  }

  private onPointerDown = (e: PointerEvent): void => {
    if (this.phase !== 'showroom') return;
    this.garageDragging = true;
    this.lastPointerX = e.clientX;
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.garageDragging || this.phase !== 'showroom') return;
    const dx = e.clientX - this.lastPointerX;
    this.lastPointerX = e.clientX;
    this.garageOrbitAngle -= dx * 0.009;
  };

  private onPointerUp = (): void => {
    this.garageDragging = false;
  };

  private onContextLost = (e: Event): void => {
    e.preventDefault();
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
  };

  private onContextRestored = (): void => {
    if (!this.disposed) {
      this.lastTimestamp = performance.now();
      this.tick();
    }
  };

  private handleResize = (): void => {
    if (this.disposed || !this.renderer) return;
    const w = Math.max(1, this.container.clientWidth || window.innerWidth);
    const h = Math.max(1, this.container.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.renderer.setSize(w, h);
    this.updatePixelRatio();
    this.updateCameraViewOffset();
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 100);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 8);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 95);
      }
    };
    this.frameId = window.setTimeout(poll, 8);
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private tick = (): void => {
    if (this.disposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimestamp) / 1000;
    this.lastTimestamp = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsedSec += dt;

    if (this.phase === 'showroom') {
      this.updateShowroom(dt);
    } else if (this.phase === 'playing') {
      this.updateGameplay(dt);
    }

    this.updateParticles(dt);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  };

  private updateShowroom(dt: number): void {
    if (!this.garageDragging) {
      this.garageOrbitAngle += dt * (this.showroomView === 'garage' ? 0.36 : 0.24);
    }
    const radius = this.showroomView === 'garage' ? 6.7 : 7.15;
    const camY = this.showroomView === 'garage' ? 2.15 : 2.25;

    const desiredX = Math.sin(this.garageOrbitAngle) * radius;
    const desiredZ = Math.cos(this.garageOrbitAngle) * radius;
    const alpha = 1 - Math.exp(-5 * dt);
    this.camera.position.x += (desiredX - this.camera.position.x) * alpha;
    this.camera.position.y += (camY - this.camera.position.y) * alpha;
    this.camera.position.z += (desiredZ - this.camera.position.z) * alpha;
    if (Math.abs(46 - this.camera.fov) > 0.02) {
      this.camera.fov += (46 - this.camera.fov) * alpha;
      this.camera.updateProjectionMatrix();
    } else if (this.camera.fov !== 46) {
      this.camera.fov = 46;
      this.camera.updateProjectionMatrix();
    }
    this.camera.lookAt(0, 0.78, 0);

    // Subtle idle breathing on car
    if (this.playerCar) {
      this.playerCar.group.position.set(0, Math.sin(this.elapsedSec * 2.5) * 0.012, 0);
      this.playerCar.group.rotation.set(0, 0, 0);
      for (const w of this.playerCar.wheels) {
        w.rotation.x -= dt * 0.6;
      }
    }

    this.world?.update(this.elapsedSec * 2.4, true, null, this.elapsedSec);
  }

  private updateGameplay(dt: number): void {
    // Visual timers always tick in real dt
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 1.9);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 2.6);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.brakeSoundCooldown = Math.max(0, this.brakeSoundCooldown - dt);

    if (this.nearMissStreakTimer > 0) {
      this.nearMissStreakTimer -= dt;
      if (this.nearMissStreakTimer <= 0) this.nearMissStreak = 0;
    }
    if (this.nearMissBannerTimer > 0) {
      this.nearMissBannerTimer -= dt;
      if (this.nearMissBannerTimer <= 0) this.nearMissBanner = null;
    }
    if (this.checkpointBannerTimer > 0) {
      this.checkpointBannerTimer -= dt;
      if (this.checkpointBannerTimer <= 0) this.checkpointBanner = null;
    }

    // Hitstop pauses physics briefly for visceral collision weight
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateCamera(dt);
      return;
    }

    this.runElapsedSec += dt;
    const spec = VEHICLE_MAP[this.currentVehicleId];
    const steerFromKeys = (this.controls.right ? 1 : 0) - (this.controls.left ? 1 : 0);
    const steerAxis =
      Math.abs(steerFromKeys) > 0.05 ? steerFromKeys : this.controls.tiltSteer;

    const kin = stepVehicleKinematics({
      speedMs: this.speedMs,
      lateralX: this.lateralX,
      lateralVel: this.lateralVel,
      nitro: this.nitro,
      nitroActive: this.controls.nitro,
      accelerate: this.controls.accelerate,
      brake: this.controls.brake,
      steerAxis,
      sensitivity: this.sensitivity,
      stats: this.effectiveStats,
      carHalfWidth: spec.body.width * 0.5,
      dt,
    });

    this.speedMs = kin.speedMs;
    this.lateralX = kin.lateralX;
    this.lateralVel = kin.lateralVel;
    this.yawAngle = kin.yawAngle;
    this.rollAngle = kin.rollAngle;
    this.nitro = kin.nitro;
    this.nitroActive = kin.nitroActive;
    this.distanceM += kin.distanceDeltaM;
    this.maxSpeedKmh = Math.max(this.maxSpeedKmh, kin.speedKmh);

    // Score increments with speed & nitro multiplier
    this.score += kin.distanceDeltaM * (this.nitroActive ? 2.4 : 1.2);

    // Audio & particle cues for nitro, braking, guardrail scrape
    if (this.nitroActive && !this.prevNitroActive) {
      this.sound.playNitro();
    }
    this.prevNitroActive = this.nitroActive;

    if (this.controls.brake && kin.speedKmh > 65) {
      if (this.brakeSoundCooldown <= 0) {
        this.sound.playBrakeScreech();
        this.brakeSoundCooldown = 0.55;
      }
      this.emitParticles(2, this.lateralX - 0.7, 0.14, 1.8, 0xdbe4ee, 1.4, 1.1, 6, 0.35, 1.4);
      this.emitParticles(2, this.lateralX + 0.7, 0.14, 1.8, 0xdbe4ee, 1.4, 1.1, 6, 0.35, 1.4);
    }

    if (this.nitroActive) {
      this.shakeTrauma = Math.max(this.shakeTrauma, 0.16);
      this.emitParticles(2, this.lateralX, 0.34, 2.5, 0x00e5ff, 1.1, 0.25, 22, 0.22, 0.72, 4.2);
    } else if (this.currentEnvId === 'desert_road' && kin.speedKmh > 70 && Math.random() < 0.35) {
      this.emitParticles(1, this.lateralX, 0.12, 2.2, 0xd99457, 2.2, 1.2, 8, 0.45, 1.8);
    }

    if (kin.hitGuardrail) {
      this.shakeTrauma = Math.max(this.shakeTrauma, 0.28);
      const side = this.lateralX > 0 ? 1 : -1;
      this.emitParticles(4, this.lateralX + side * 0.9, 0.45, 0, 0xffaa00, 4.5, 3.2, 4, 0.35, 0.8);
    }

    this.sound.updateEngine(
      kin.speedKmh,
      this.effectiveStats.topSpeedKmh,
      this.nitroActive,
      this.controls.brake,
    );

    // Animate player 3D car mesh
    if (this.playerCar) {
      this.playerCar.group.position.set(this.lateralX, 0, 0);
      this.playerCar.group.rotation.set(
        this.controls.brake ? 0.025 : this.nitroActive ? -0.025 : 0,
        this.yawAngle,
        this.rollAngle,
      );
      this.playerCar.brakeLightMat.emissiveIntensity = this.controls.brake ? 3.8 : 1.15;

      // Invulnerability flicker feedback after collision
      this.playerCar.group.visible =
        this.invulnTimer <= 0 || Math.floor(this.invulnTimer * 18) % 2 === 0;

      const wheelSpin = (this.speedMs / Math.max(0.25, spec.body.wheelRadius)) * dt;
      for (const w of this.playerCar.wheels) {
        w.rotation.x -= wheelSpin;
      }
      for (const p of this.playerCar.frontWheelPivots) {
        p.rotation.y = this.yawAngle * 1.45;
      }
      for (const f of this.playerCar.nitroFlames) {
        f.visible = this.nitroActive;
        if (this.nitroActive) {
          f.scale.set(0.9 + Math.random() * 0.3, 0.9 + Math.random() * 0.3, 0.8 + Math.random() * 0.8);
        }
      }
    }

    // Update traffic spawning, movement, lane changes, collisions & near misses
    this.updateTraffic(dt, spec.body.width * 0.5, spec.body.length * 0.5);
    this.updateCoins(dt, spec.body.width * 0.5, spec.body.length * 0.5);

    // Mode timers, checkpoints & win/loss checks
    let checkpointRelZ: number | null = null;
    if (this.runMode === 'time_trial' && this.timeRemainingSec !== null) {
      this.timeRemainingSec -= dt;
      checkpointRelZ = -(this.nextCheckpointM - this.distanceM);

      if (this.distanceM >= this.nextCheckpointM) {
        this.sound.playCheckpoint();
        if (this.targetDistanceM !== null && this.distanceM >= this.targetDistanceM) {
          this.finishRun(true, 'Time Trial Completed!');
          return;
        }
        this.checkpointNumber += 1;
        this.nextCheckpointM += 1200;
        this.timeRemainingSec = Math.min(60, this.timeRemainingSec + 20);
        this.score += 750;
        this.checkpointBanner = `CHECKPOINT ${this.checkpointNumber - 1} · +20s`;
        this.checkpointBannerTimer = 2.2;
      } else if (this.timeRemainingSec <= 0) {
        this.timeRemainingSec = 0;
        this.finishRun(false, 'Time Expired');
        return;
      }
    } else if (this.runMode === 'mission' && this.activeMission && this.timeRemainingSec !== null) {
      this.timeRemainingSec = Math.max(0, this.timeRemainingSec - dt);
      const status = evaluateMissionStatus(this.activeMission, {
        distanceM: this.distanceM,
        coinsCollected: this.coinsCollected,
        nearMisses: this.nearMisses,
        collisions: this.collisions,
        timeRemainingSec: this.timeRemainingSec,
      });
      if (status.completed) {
        this.sound.playCheckpoint();
        this.finishRun(true, status.reason);
        return;
      }
      if (status.failed) {
        this.finishRun(false, status.reason);
        return;
      }
    }

    if (this.health <= 0 && this.runMode !== 'free_drive') {
      this.finishRun(false, 'Vehicle Wrecked');
      return;
    }

    // Update curved scrolling world & camera
    this.world?.update(this.distanceM, false, checkpointRelZ, this.elapsedSec);
    this.updateCamera(dt);

    // Emit HUD snapshot at ~12Hz to keep React reconciliation light
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateTraffic(dt: number, playerHalfW: number, playerHalfL: number): void {
    const diff = getDifficultyProfile(this.runMode, this.distanceM);
    const activeEntities = this.trafficPool.filter((t) => t.active);

    // Spawn new traffic cleanly ahead of the player
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && activeEntities.length < diff.maxTrafficCount) {
      this.spawnTimer = diff.spawnIntervalSec * (0.75 + Math.random() * 0.5);
      const spawnZ = -195 - Math.random() * 35;
      const slots: { lane: number; z: number; speedMs: number }[] = [];
      for (const e of activeEntities) {
        slots.push({ lane: e.targetLane, z: e.z, speedMs: e.speedMs });
        if (e.lane !== e.targetLane) {
          slots.push({ lane: e.lane, z: e.z, speedMs: e.speedMs });
        }
      }
      const preferred = Math.floor(Math.random() * LANE_CENTERS.length);
      const lane = pickSafeTrafficLane(spawnZ, slots, 32, preferred);
      if (lane !== null) {
        const free = this.trafficPool.find((t) => !t.active);
        if (free) {
          free.active = true;
          free.lane = lane;
          free.targetLane = lane;
          free.x = LANE_CENTERS[lane];
          free.z = spawnZ;
          free.nearMissed = false;
          free.laneChangeCooldown = 2.5 + Math.random() * 3;
          const baseTypeSpeed =
            free.mesh.type === 'bus'
              ? 16
              : free.mesh.type === 'truck'
                ? 17.5
                : free.mesh.type === 'suv'
                  ? 21.5
                  : 23.5;
          free.speedMs = (baseTypeSpeed + Math.random() * 6) * diff.trafficSpeedScale;
          free.mesh.group.visible = true;
        }
      }
    }

    const env = ENVIRONMENT_MAP[this.currentEnvId];
    const baseCurveX = getRoadCurveX(this.distanceM, env.curveStrength);
    const playerBounds = {
      x: this.lateralX,
      z: 0,
      halfWidth: playerHalfW,
      halfLength: playerHalfL,
    };

    for (const t of this.trafficPool) {
      if (!t.active) continue;

      // Move traffic along highway relative to player forward speed
      const relSpeed = this.speedMs - t.speedMs;
      t.z += relSpeed * dt;

      // Prevent traffic from overlapping slower traffic in the same lane (bumper-to-bumper safe spacing)
      for (const other of this.trafficPool) {
        if (!other.active || other === t) continue;
        if (
          (other.targetLane === t.targetLane || other.lane === t.targetLane) &&
          other.z < t.z
        ) {
          const minGap = t.mesh.halfLength + other.mesh.halfLength + 6.5;
          const actualGap = t.z - other.z;
          if (actualGap < minGap) {
            t.speedMs = Math.min(t.speedMs, other.speedMs * 0.94);
            t.z = other.z + minGap;
          } else if (actualGap < minGap + 8) {
            t.speedMs = Math.min(t.speedMs, other.speedMs);
          }
        }
      }

      // Smart lane-change behavior when safely ahead of player and without creating a 4-lane wall
      t.laneChangeCooldown -= dt;
      if (
        t.laneChangeCooldown <= 0 &&
        t.z < -42 &&
        t.z > -140 &&
        Math.random() < diff.laneChangeChance
      ) {
        const dir = Math.random() < 0.5 ? -1 : 1;
        const candidate = t.lane + dir;
        if (candidate >= 0 && candidate < LANE_CENTERS.length) {
          const lanesOccupiedInBand = new Set<number>([candidate]);
          let blocked = false;
          for (const other of this.trafficPool) {
            if (!other.active || other === t) continue;
            if (Math.abs(other.z - t.z) < 24) {
              lanesOccupiedInBand.add(other.lane);
              lanesOccupiedInBand.add(other.targetLane);
              if (other.lane === candidate || other.targetLane === candidate) {
                blocked = true;
              }
            }
          }
          if (!blocked && lanesOccupiedInBand.size < LANE_CENTERS.length) {
            t.targetLane = candidate;
            t.laneChangeCooldown = 4.5;
          }
        }
      }

      // Smooth lateral interpolation to target lane
      const targetX = LANE_CENTERS[t.targetLane];
      const latDiff = targetX - t.x;
      if (Math.abs(latDiff) > 0.04) {
        const stepX = Math.sign(latDiff) * Math.min(Math.abs(latDiff), 4.2 * dt);
        t.x += stepX;
        t.mesh.group.rotation.y = -Math.sign(latDiff) * 0.08;
      } else {
        t.x = targetX;
        t.lane = t.targetLane;
        t.mesh.group.rotation.y *= 0.85;
      }

      // Position along curved road
      const aheadDist = Math.max(0, -t.z);
      const curveOffset = getRoadCurveX(this.distanceM + aheadDist, env.curveStrength) - baseCurveX;
      t.mesh.group.position.set(t.x + curveOffset, 0, t.z);

      // Spin traffic wheels
      const spin = (t.speedMs / 0.4) * dt;
      for (const w of t.mesh.wheels) {
        w.rotation.x -= spin;
      }

      // Collision & Near-Miss detection
      const trafficBounds = {
        x: t.x,
        z: t.z,
        halfWidth: t.mesh.halfWidth,
        halfLength: t.mesh.halfLength,
      };

      if (this.invulnTimer <= 0 && checkVehicleCollision(playerBounds, trafficBounds)) {
        this.handleTrafficCollision(t);
      } else if (!t.nearMissed && isNearMiss(playerBounds, trafficBounds, this.speedMs * 3.6)) {
        t.nearMissed = true;
        this.nearMisses += 1;
        this.nearMissStreak = Math.min(4, this.nearMissStreak + 1);
        this.nearMissStreakTimer = 3.5;
        const { scoreBonus, nitroGain, multiplier } = calculateNearMissBonus(
          this.runMode,
          this.nearMissStreak,
        );
        this.score += scoreBonus;
        this.nitro = Math.min(100, this.nitro + nitroGain);
        this.nearMissBanner =
          multiplier > 1 ? `NEAR MISS x${multiplier}! +${scoreBonus}` : `NEAR MISS! +${scoreBonus}`;
        this.nearMissBannerTimer = 1.45;
        this.sound.playNearMiss();
      }

      // Recycle once well behind player or way too far ahead
      if (t.z > 28 || t.z < -265) {
        t.active = false;
        t.mesh.group.visible = false;
      }
    }
  }

  private handleTrafficCollision(t: TrafficEntity): void {
    this.collisions += 1;
    this.nearMissStreak = 0;
    this.nearMissStreakTimer = 0;
    this.hitstopTimer = 0.05;
    this.invulnTimer = 1.15;
    this.shakeTrauma = 0.9;
    this.damageFlash = 1.0;

    // SUV shrugs off slightly more impact damage
    const damage = this.runMode === 'free_drive' ? 0 : this.currentVehicleId === 'suv' ? 20 : 28;
    this.health = Math.max(0, this.health - damage);

    // Knockback & speed drop
    const pushDir = this.lateralX >= t.x ? 1 : -1;
    this.lateralVel = pushDir * 8.5;
    this.speedMs = Math.max(12, this.speedMs * 0.55);

    // Knock traffic car forward slightly so player doesn't get trapped inside it
    t.z -= 5.5;
    t.speedMs = Math.max(t.speedMs, this.speedMs + 8);

    this.sound.playCollision(true);
    this.emitParticles(24, (this.lateralX + t.x) * 0.5, 0.9, t.z * 0.35, 0xffaa22, 11, 5.5, 6, 0.55, 1.1);
    this.emitParticles(12, (this.lateralX + t.x) * 0.5, 0.7, t.z * 0.35, 0xff4422, 8, 4.0, 5, 0.45, 0.9);
    this.emitHud();
  }

  private updateCoins(dt: number, playerHalfW: number, playerHalfL: number): void {
    this.coinSpawnTimer -= dt;
    if (this.coinSpawnTimer <= 0) {
      this.coinSpawnTimer = 0.85 + Math.random() * 0.55;
      const startZ = -165;
      // Pick a lane clear of traffic near the coin ribbon so coins don't spawn inside trucks/buses
      const preferred = Math.floor(Math.random() * LANE_CENTERS.length);
      let chosenLane = preferred;
      for (let offset = 0; offset < LANE_CENTERS.length; offset++) {
        const candidate = (preferred + offset) % LANE_CENTERS.length;
        const busy = this.trafficPool.some(
          (t) =>
            t.active &&
            (t.lane === candidate || t.targetLane === candidate) &&
            t.z < -138 &&
            t.z > -205,
        );
        if (!busy) {
          chosenLane = candidate;
          break;
        }
      }
      // Spawn a neat ribbon of 3 coins in that lane
      let spawned = 0;
      for (const c of this.coinPool) {
        if (!c.active) {
          c.active = true;
          c.x = LANE_CENTERS[chosenLane];
          c.z = startZ - spawned * 7.5;
          c.mesh.visible = true;
          spawned += 1;
          if (spawned >= 3) break;
        }
      }
    }

    const env = ENVIRONMENT_MAP[this.currentEnvId];
    const baseCurveX = getRoadCurveX(this.distanceM, env.curveStrength);

    for (const c of this.coinPool) {
      if (!c.active) continue;
      c.z += this.speedMs * dt;
      const aheadDist = Math.max(0, -c.z);
      const curveOffset = getRoadCurveX(this.distanceM + aheadDist, env.curveStrength) - baseCurveX;
      c.mesh.position.set(c.x + curveOffset, 0.95 + Math.sin(this.elapsedSec * 5 + c.z) * 0.14, c.z);
      c.mesh.rotation.y += dt * 3.8;

      if (
        Math.abs(c.x - this.lateralX) < playerHalfW + 0.95 &&
        Math.abs(c.z) < playerHalfL + 0.95
      ) {
        c.active = false;
        c.mesh.visible = false;
        this.coinsCollected += 1;
        this.score += 100;
        this.nitro = Math.min(100, this.nitro + 4);
        this.sound.playCoin();
        this.emitParticles(8, this.lateralX, 1.0, 0, 0xffd700, 5, 3.2, 2, 0.35, 0.8);
      } else if (c.z > 18) {
        c.active = false;
        c.mesh.visible = false;
      }
    }
  }

  private updateCamera(dt: number): void {
    const speedRatio = Math.min(1.2, (this.speedMs * 3.6) / 260);
    const alpha = 1 - Math.exp(-9 * dt);

    let desiredX = this.lateralX * 0.82;
    let desiredY = 3.15;
    let desiredZ = 7.4 + speedRatio * 0.9;
    let lookZ = -22;
    let lookY = 1.1;
    let targetFov = 58 + speedRatio * 10 + (this.nitroActive ? 11 : 0);

    if (this.currentCameraMode === 'hood') {
      const hood = this.getHoodCameraOffsets();
      desiredX = this.lateralX;
      desiredY = hood.y;
      desiredZ = hood.z;
      lookZ = -42;
      lookY = hood.lookY;
      targetFov = 66 + speedRatio * 8 + (this.nitroActive ? 10 : 0);
    } else if (this.currentCameraMode === 'far') {
      desiredX = this.lateralX * 0.72;
      desiredY = 4.5;
      desiredZ = 10.6 + speedRatio * 1.1;
      lookZ = -26;
      lookY = 1.0;
      targetFov = 54 + speedRatio * 8 + (this.nitroActive ? 9 : 0);
    }

    // Decaying trauma^2 camera shake
    const shake = this.shakeTrauma * this.shakeTrauma;
    const shakeX = (Math.random() - 0.5) * shake * 0.85;
    const shakeY = (Math.random() - 0.5) * shake * 0.65;

    this.camera.position.x += (desiredX - this.camera.position.x) * alpha + shakeX;
    this.camera.position.y += (desiredY - this.camera.position.y) * alpha + shakeY;
    this.camera.position.z += (desiredZ - this.camera.position.z) * alpha;
    if (Math.abs(targetFov - this.camera.fov) > 0.01) {
      this.camera.fov += (targetFov - this.camera.fov) * (1 - Math.exp(-7 * dt));
      this.camera.updateProjectionMatrix();
    }

    const env = ENVIRONMENT_MAP[this.currentEnvId];
    const curveAhead =
      getRoadCurveX(this.distanceM + 25, env.curveStrength) -
      getRoadCurveX(this.distanceM, env.curveStrength);
    this.camera.lookAt(this.lateralX * 0.65 + curveAhead * 0.45, lookY, lookZ);
  }

  private updateParticles(dt: number): void {
    let anyDirty = false;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyDirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        _mat4.makeScale(0, 0, 0);
        this.particleMesh.setMatrixAt(i, _mat4);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.vy -= 9.5 * dt;
      const ratio = p.life / p.maxLife;
      const s = p.scale * ratio;
      _pos.set(p.x, Math.max(0.05, p.y), p.z);
      _scale.set(s, s, s * p.stretchZ);
      _mat4.compose(_pos, _quat, _scale);
      this.particleMesh.setMatrixAt(i, _mat4);
      this.particleMesh.setColorAt(i, p.color);
    }
    if (anyDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private emitHud(): void {
    let missionProgressText: string | null = null;
    if (this.activeMission) {
      missionProgressText = `${Math.min(Math.round(this.distanceM), this.activeMission.targetDistanceM)}/${this.activeMission.targetDistanceM}m · ${Math.min(this.coinsCollected, this.activeMission.targetCoins)}/${this.activeMission.targetCoins} Coins · ${Math.min(this.nearMisses, this.activeMission.targetNearMisses)}/${this.activeMission.targetNearMisses} Near`;
    }
    this.callbacks.onHudUpdate({
      speedKmh: Math.round(this.speedMs * 3.6),
      maxSpeedKmh: Math.round(this.maxSpeedKmh),
      distanceM: Math.round(this.distanceM),
      coinsCollected: this.coinsCollected,
      score: Math.round(this.score),
      nitro: Math.round(this.nitro),
      nitroActive: this.nitroActive,
      health: Math.round(this.health),
      maxHealth: 100,
      collisions: this.collisions,
      nearMisses: this.nearMisses,
      nearMissStreak: this.nearMissStreak,
      nearMissBanner: this.nearMissBanner,
      checkpointBanner: this.checkpointBanner,
      timeRemainingSec: this.timeRemainingSec !== null ? Math.max(0, this.timeRemainingSec) : null,
      targetDistanceM: this.targetDistanceM,
      checkpointNumber: this.checkpointNumber,
      mode: this.runMode,
      environmentId: this.currentEnvId,
      missionLabel: this.activeMission ? this.activeMission.title : null,
      missionProgressText,
      cameraMode: this.currentCameraMode,
      damageFlash: this.damageFlash,
    });
  }

  public endFreeDriveRun(): void {
    if (this.phase === 'playing') {
      this.finishRun(true, 'Free Drive Session Complete');
    }
  }

  private finishRun(victory: boolean, reason: string): void {
    this.phase = 'ended';
    this.sound.stopEngine();
    this.sound.stopMusic();
    this.clearControls();
    if (this.playerCar) {
      this.playerCar.group.visible = true;
    }

    const missionCompleted = Boolean(this.activeMission && victory);
    const alreadyDone =
      this.activeMission && this.saveSnapshot.completedMissions.includes(this.activeMission.id);
    const payout = calculateRunPayout({
      mode: this.runMode,
      distanceM: this.distanceM,
      coinsCollected: this.coinsCollected,
      nearMisses: this.nearMisses,
      victory,
      missionRewardCoins: missionCompleted && !alreadyDone ? this.activeMission!.rewardCoins : missionCompleted ? 250 : 0,
      missionRewardXp: missionCompleted && !alreadyDone ? this.activeMission!.rewardXp : 0,
    });

    const finalScore = Math.round(this.score);
    const prevLevel = getLevelInfo(this.saveSnapshot.xp).level;
    const newLevel = getLevelInfo(this.saveSnapshot.xp + payout.xpEarned).level;

    this.emitHud();
    this.callbacks.onRunEnd({
      mode: this.runMode,
      environmentId: this.currentEnvId,
      victory,
      reason,
      score: finalScore,
      bestScore: Math.max(finalScore, this.saveSnapshot.bestScore),
      isNewBestScore: finalScore > this.saveSnapshot.bestScore,
      distanceM: Math.round(this.distanceM),
      bestDistanceM: Math.max(Math.round(this.distanceM), this.saveSnapshot.bestDistanceM),
      coinsFromRun: payout.coinsFromRun,
      coinsFromDistance: payout.coinsFromDistance,
      coinsFromMission: payout.coinsFromMission,
      totalCoinsEarned: payout.totalCoinsEarned,
      xpEarned: payout.xpEarned,
      nearMisses: this.nearMisses,
      collisions: this.collisions,
      maxSpeedKmh: Math.round(this.maxSpeedKmh),
      elapsedSec: Math.round(this.runElapsedSec),
      missionId: this.activeMission ? this.activeMission.id : null,
      missionCompleted,
      leveledUp: newLevel > prevLevel,
      newLevel,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    if (this.renderer?.domElement) {
      this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown);
      this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);
      this.renderer.domElement.removeEventListener('webglcontextrestored', this.onContextRestored);
    }
    this.sound.dispose();
    this.world?.dispose();
    this.playerCar?.dispose();

    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    for (const t of this.trafficPool) {
      t.mesh.group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          geos.add(m.geometry);
          if (Array.isArray(m.material)) m.material.forEach((mat) => mats.add(mat));
          else mats.add(m.material);
        }
      });
    }
    for (const c of this.coinPool) {
      c.mesh.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          geos.add(m.geometry);
          if (Array.isArray(m.material)) m.material.forEach((mat) => mats.add(mat));
          else mats.add(m.material);
        }
      });
    }
    if (this.particleMesh) {
      geos.add(this.particleMesh.geometry);
      if (Array.isArray(this.particleMesh.material)) {
        this.particleMesh.material.forEach((mat) => mats.add(mat));
      } else {
        mats.add(this.particleMesh.material);
      }
    }
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());

    this.contactShadowTex?.dispose();
    this.envMapTex?.dispose();
    this.renderer?.dispose();
  }
}
