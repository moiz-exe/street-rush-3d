import * as THREE from 'three';
import { ROAD_WIDTH } from './catalog';
import { getRoadCurveX } from './rules';
import { buildEnvironmentTextures, type ProceduralTexturePack } from './textures';
import type { EnvironmentSpec, GraphicsQuality } from './types';

interface SceneryChunk {
  group: THREE.Group;
  leftRail: THREE.Mesh;
  rightRail: THREE.Mesh;
  baseOffsetZ: number; // position along track relative to player
}

export class WorldManager {
  public readonly root = new THREE.Group();
  private env: EnvironmentSpec;
  private textures: ProceduralTexturePack;
  private roadMesh!: THREE.Mesh;
  private groundMesh!: THREE.Mesh;
  private oceanMesh: THREE.Mesh | null = null;
  private chunks: SceneryChunk[] = [];
  private checkpointArch!: THREE.Group;
  private showroomRing!: THREE.Group;
  private sunDisc: THREE.Mesh | null = null;
  private readonly chunkSpacing = 32;
  private readonly chunkCount: number;
  private readonly roadLength = 340;
  private maxAnisotropy: number;
  private roadIsStraight = true;
  private sharedGeos: THREE.BufferGeometry[] = [];
  private sharedMats: THREE.Material[] = [];

  constructor(env: EnvironmentSpec, quality: GraphicsQuality, maxAnisotropy: number) {
    this.env = env;
    this.maxAnisotropy = maxAnisotropy;
    this.chunkCount = quality === 'low' ? 7 : quality === 'medium' ? 9 : 11;
    this.textures = buildEnvironmentTextures(env, maxAnisotropy);
    this.buildWorld();
  }

  public getSkyBackdrop(): THREE.Texture {
    return this.textures.skyBackdrop;
  }

  private buildWorld(): void {
    // 1. Road mesh (segmented along Z so it curves smoothly with getRoadCurveX)
    const roadGeo = new THREE.PlaneGeometry(ROAD_WIDTH, this.roadLength, 4, 48);
    roadGeo.rotateX(-Math.PI / 2);
    const roadMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.roadMap,
      bumpMap: this.textures.roadBump,
      bumpScale: 0.04,
      roughness: this.env.isNight ? 0.34 : 0.72,
      metalness: this.env.isNight ? 0.25 : 0.05,
    });
    this.roadMesh = new THREE.Mesh(roadGeo, roadMat);
    this.roadMesh.receiveShadow = true;
    this.roadMesh.position.set(0, 0.0, -this.roadLength * 0.5 + 32);
    this.root.add(this.roadMesh);

    // 2. Extended ground terrain below road (offset by -0.08m to prevent Z-fighting)
    const groundGeo = new THREE.PlaneGeometry(420, 460, 1, 1);
    groundGeo.rotateX(-Math.PI / 2);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.groundMap,
      roughness: 0.92,
      metalness: 0.02,
    });
    this.groundMesh = new THREE.Mesh(groundGeo, groundMat);
    this.groundMesh.receiveShadow = true;
    this.groundMesh.position.set(0, -0.08, -140);
    this.root.add(this.groundMesh);

    // Coastal Highway Ocean on right side (shoreline starts safely outside roadside palms even on curves)
    if (this.env.id === 'coastal_highway') {
      const oceanGeo = new THREE.PlaneGeometry(240, 460, 1, 1);
      oceanGeo.rotateX(-Math.PI / 2);
      const oceanMat = new THREE.MeshStandardMaterial({
        color: 0x0ea5e9,
        roughness: 0.18,
        metalness: 0.55,
      });
      this.oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
      this.oceanMesh.position.set(155, -0.02, -140);
      this.root.add(this.oceanMesh);
    }

    // 3. Horizon sun / moon visual landmark
    const sunColor = this.env.isNight ? 0x93c5fd : this.env.id === 'desert_road' ? 0xff9e44 : 0xfff3c4;
    const sunGeo = new THREE.CircleGeometry(this.env.id === 'desert_road' ? 22 : 14, 24);
    const sunMat = new THREE.MeshBasicMaterial({
      color: sunColor,
      fog: false,
    });
    this.sunDisc = new THREE.Mesh(sunGeo, sunMat);
    this.sunDisc.position.set(
      this.env.id === 'coastal_highway' ? 68 : -32,
      this.env.id === 'desert_road' ? 38 : 66,
      -260,
    );
    this.root.add(this.sunDisc);

    // 4. Pooled roadside scenery chunks that recycle ahead of the player (sharing geometries & materials)
    const railGeo = new THREE.BoxGeometry(0.18, 0.56, this.chunkSpacing);
    const railMat = new THREE.MeshStandardMaterial({
      color: this.env.isNight ? 0x334155 : 0x94a3b8,
      roughness: 0.45,
      metalness: 0.65,
    });
    const postGeo = new THREE.BoxGeometry(0.16, 0.72, 0.16);
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.6,
      metalness: 0.5,
    });
    const markerGeo = new THREE.BoxGeometry(0.12, 0.16, 0.28);
    const markerMat = new THREE.MeshBasicMaterial({
      color: this.env.isNight ? 0x00e5ff : 0xff9f1c,
    });
    this.sharedGeos.push(railGeo, postGeo, markerGeo);
    this.sharedMats.push(railMat, postMat, markerMat);

    // Prebuild environment-specific shared materials/geometries
    const envShared = this.createEnvSharedAssets();
    envShared.postGeo = postGeo;
    envShared.postMat = postMat;
    envShared.markerGeo = markerGeo;
    envShared.markerMat = markerMat;

    for (let i = 0; i < this.chunkCount; i++) {
      const { chunk, leftRail, rightRail } = this.createSceneryChunk(i, railGeo, railMat, envShared);
      const baseOffsetZ = 24 - i * this.chunkSpacing;
      chunk.position.z = baseOffsetZ;
      this.root.add(chunk);
      this.chunks.push({ group: chunk, leftRail, rightRail, baseOffsetZ });
    }

    // 5. Glowing Checkpoint Arch (visible in Time Trial mode)
    this.checkpointArch = this.createCheckpointArch();
    this.checkpointArch.visible = false;
    this.root.add(this.checkpointArch);

    // 6. Subtle Illuminated Showroom Turntable Ring (visible only on Main Menu / Garage)
    this.showroomRing = this.createShowroomRing();
    this.root.add(this.showroomRing);
  }

  private createCheckpointArch(): THREE.Group {
    const g = new THREE.Group();
    const pillarMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.4,
      metalness: 0.7,
    });
    const glowMat = new THREE.MeshStandardMaterial({
      color: 0xff6a00,
      emissive: new THREE.Color(0xff6a00),
      emissiveIntensity: 2.4,
    });

    const pGeo = new THREE.BoxGeometry(0.65, 8.2, 0.65);
    const leftP = new THREE.Mesh(pGeo, pillarMat);
    leftP.position.set(-ROAD_WIDTH * 0.5 - 0.6, 4.1, 0);
    const rightP = leftP.clone();
    rightP.position.x = ROAD_WIDTH * 0.5 + 0.6;

    const beam = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 2.2, 1.1, 0.8), pillarMat);
    beam.position.set(0, 7.8, 0);

    const neonStrip = new THREE.Mesh(new THREE.BoxGeometry(ROAD_WIDTH + 1.4, 0.28, 0.86), glowMat);
    neonStrip.position.set(0, 7.55, 0);

    g.add(leftP, rightP, beam, neonStrip);
    return g;
  }

  private createShowroomRing(): THREE.Group {
    const g = new THREE.Group();
    const ringGeo = new THREE.RingGeometry(2.75, 2.95, 48);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(this.env.accentHex),
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.025;
    g.add(ring);

    const outerRingGeo = new THREE.RingGeometry(3.45, 3.52, 48);
    outerRingGeo.rotateX(-Math.PI / 2);
    const outerMat = new THREE.MeshBasicMaterial({
      color: 0xff6a00,
      transparent: true,
      opacity: 0.4,
      side: THREE.DoubleSide,
    });
    const outer = new THREE.Mesh(outerRingGeo, outerMat);
    outer.position.y = 0.022;
    g.add(outer);

    return g;
  }

  private createEnvSharedAssets(): Record<string, THREE.BufferGeometry | THREE.Material | THREE.Material[]> {
    const assets: Record<string, THREE.BufferGeometry | THREE.Material | THREE.Material[]> = {};
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.sharedGeos.push(g);
      return g;
    };
    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.sharedMats.push(m);
      return m;
    };

    if (this.env.id === 'city_highway' || this.env.id === 'night_city') {
      assets.poleGeo = trackGeo(new THREE.CylinderGeometry(0.1, 0.14, 7.6, 8));
      assets.armGeo = trackGeo(new THREE.BoxGeometry(2.4, 0.14, 0.14));
      assets.bulbGeo = trackGeo(new THREE.BoxGeometry(0.9, 0.12, 0.28));
      assets.gantryGeo = trackGeo(new THREE.BoxGeometry(ROAD_WIDTH + 2.4, 0.42, 0.45));
      assets.gantryLegGeo = trackGeo(new THREE.BoxGeometry(0.4, 7.7, 0.4));
      assets.signGeo = trackGeo(new THREE.BoxGeometry(6.2, 1.55, 0.18));

      assets.poleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.7 }));
      assets.lampMats = [
        trackMat(
          new THREE.MeshStandardMaterial({
            color: this.env.isNight ? 0x00e5ff : 0xffe8b5,
            emissive: new THREE.Color(this.env.isNight ? 0x00e5ff : 0xffe8b5),
            emissiveIntensity: this.env.isNight ? 2.6 : 1.5,
          }),
        ),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: this.env.isNight ? 0xc084fc : 0xffe8b5,
            emissive: new THREE.Color(this.env.isNight ? 0xc084fc : 0xffe8b5),
            emissiveIntensity: this.env.isNight ? 2.6 : 1.5,
          }),
        ),
      ];
      assets.archMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: this.env.isNight ? 0x00e5ff : 0x1e293b,
          emissive: this.env.isNight ? new THREE.Color(0x00e5ff) : new THREE.Color(0x000000),
          emissiveIntensity: this.env.isNight ? 1.4 : 0,
          roughness: 0.4,
          metalness: 0.7,
        }),
      );
      assets.signMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: this.textures.signMap,
          emissive: this.env.isNight ? new THREE.Color(0x3b1f7a) : new THREE.Color(0x064e3b),
          emissiveIntensity: this.env.isNight ? 0.55 : 0.25,
          roughness: 0.45,
        }),
      );
      assets.bldgMat = trackMat(
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          map: this.textures.buildingMap,
          roughness: 0.55,
          metalness: 0.25,
          emissive: this.env.isNight ? new THREE.Color(0x1f2a4d) : new THREE.Color(0x080c16),
          emissiveIntensity: this.env.isNight ? 0.65 : 0.2,
        }),
      );
      assets.trimMats = [0x00e5ff, 0xff6a00, 0xa855f7, 0xff2a7a].map((hex) =>
        trackMat(new THREE.MeshBasicMaterial({ color: hex })),
      );
    } else if (this.env.id === 'desert_road') {
      assets.mesaMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xb4532a, roughness: 0.92, metalness: 0.02 }));
      assets.duneMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd99457, roughness: 0.95 }));
      assets.cactusMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x2f6f3e, roughness: 0.85 }));
      assets.trunkGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.26, 3.2, 8));
      assets.armLGeo = trackGeo(new THREE.CylinderGeometry(0.15, 0.16, 1.2, 6));
      assets.armRGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 1.0, 6));
    } else if (this.env.id === 'mountain_road') {
      assets.trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x4a3322, roughness: 0.9 }));
      assets.foliageMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e4d32, roughness: 0.85 }));
      assets.peakMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88 }));
      assets.snowMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.65 }));
      assets.trunkGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.32, 1.6, 6));
      assets.cone1Geo = trackGeo(new THREE.ConeGeometry(1.6, 3.2, 7));
      assets.cone2Geo = trackGeo(new THREE.ConeGeometry(1.15, 2.5, 7));
    } else if (this.env.id === 'coastal_highway') {
      assets.cliffMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x8c7a6b, roughness: 0.9 }));
      assets.trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7c5333, roughness: 0.88 }));
      assets.frondMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.72 }));
      assets.trunkGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.32, 6.2, 7));
      assets.frondGeo = trackGeo(new THREE.BoxGeometry(0.55, 0.08, 2.8));
    }

    return assets;
  }

  private createSceneryChunk(
    index: number,
    railGeo: THREE.BufferGeometry,
    railMat: THREE.Material,
    assets: Record<string, THREE.BufferGeometry | THREE.Material | THREE.Material[]>,
  ): { chunk: THREE.Group; leftRail: THREE.Mesh; rightRail: THREE.Mesh } {
    const chunk = new THREE.Group();
    const railX = ROAD_WIDTH * 0.5 + 0.55;

    // Continuous guardrail segments on both sides + posts & reflective markers
    const leftRail = new THREE.Mesh(railGeo, railMat);
    leftRail.position.set(-railX, 0.44, 0);
    const rightRail = new THREE.Mesh(railGeo, railMat);
    rightRail.position.set(railX, 0.44, 0);
    chunk.add(leftRail, rightRail);

    const postGeo = assets.postGeo as THREE.BufferGeometry;
    const postMat = assets.postMat as THREE.Material;
    const markerGeo = assets.markerGeo as THREE.BufferGeometry;
    const markerMat = assets.markerMat as THREE.Material;
    for (const pz of [-10, 6]) {
      for (const side of [-1, 1]) {
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(side * (railX + 0.08), 0.34, pz);
        const marker = new THREE.Mesh(markerGeo, markerMat);
        marker.position.set(side * (railX - 0.09), 0.54, pz);
        chunk.add(post, marker);
      }
    }

    // Streetlights or Neon Light Arches
    if (this.env.id === 'city_highway' || this.env.id === 'night_city') {
      const poleGeo = assets.poleGeo as THREE.BufferGeometry;
      const armGeo = assets.armGeo as THREE.BufferGeometry;
      const bulbGeo = assets.bulbGeo as THREE.BufferGeometry;
      const poleMat = assets.poleMat as THREE.Material;
      const lampMats = assets.lampMats as THREE.Material[];
      const lampMat = lampMats[index % lampMats.length];

      for (const side of [-1, 1]) {
        const pole = new THREE.Mesh(poleGeo, poleMat);
        pole.position.set(side * (railX + 0.55), 3.8, 0);
        const arm = new THREE.Mesh(armGeo, poleMat);
        arm.position.set(side * (railX - 0.55), 7.55, 0);
        const bulb = new THREE.Mesh(bulbGeo, lampMat);
        bulb.position.set(side * (railX - 1.3), 7.45, 0);
        chunk.add(pole, arm, bulb);
      }

      // Occasional highway overhead gantry / neon arch with anchored legs
      if (index % 3 === 0) {
        const gantry = new THREE.Mesh(assets.gantryGeo as THREE.BufferGeometry, assets.archMat as THREE.Material);
        gantry.position.set(0, 7.6, 0);
        const leftLeg = new THREE.Mesh(assets.gantryLegGeo as THREE.BufferGeometry, assets.poleMat as THREE.Material);
        leftLeg.position.set(-(railX + 0.5), 3.85, 0);
        const rightLeg = leftLeg.clone();
        rightLeg.position.x = railX + 0.5;
        chunk.add(gantry, leftLeg, rightLeg);

        const sign = new THREE.Mesh(assets.signGeo as THREE.BufferGeometry, assets.signMat as THREE.Material);
        sign.position.set(index % 2 === 0 ? -3.1 : 3.1, 8.1, 0.25);
        chunk.add(sign);
      }

      const bldgMat = assets.bldgMat as THREE.Material;
      const trimMats = assets.trimMats as THREE.Material[];

      for (const side of [-1, 1]) {
        const seed = index * 7 + (side > 0 ? 3 : 1);
        const h1 = 18 + ((seed * 13) % 34);
        const w1 = 9 + ((seed * 5) % 8);
        const d1 = 10 + ((seed * 7) % 10);
        const b1 = new THREE.Mesh(new THREE.BoxGeometry(w1, h1, d1), bldgMat);
        b1.position.set(side * (railX + 9 + w1 * 0.5), h1 * 0.5 - 0.1, -6);
        chunk.add(b1);

        const trim = new THREE.Mesh(
          new THREE.BoxGeometry(w1 + 0.25, 0.38, d1 + 0.25),
          trimMats[seed % trimMats.length],
        );
        trim.position.set(b1.position.x, h1 - 0.5, b1.position.z);
        chunk.add(trim);

        const h2 = 30 + ((seed * 19) % 42);
        const b2 = new THREE.Mesh(new THREE.BoxGeometry(12, h2, 12), bldgMat);
        b2.position.set(side * (railX + 26 + ((seed * 3) % 10)), h2 * 0.5 - 0.1, 8);
        chunk.add(b2);
      }
    } else if (this.env.id === 'desert_road') {
      const mesaMat = assets.mesaMat as THREE.Material;
      const duneMat = assets.duneMat as THREE.Material;
      const cactusMat = assets.cactusMat as THREE.Material;

      for (const side of [-1, 1]) {
        const seed = index * 11 + (side > 0 ? 5 : 2);
        const cGroup = new THREE.Group();
        const trunk = new THREE.Mesh(assets.trunkGeo as THREE.BufferGeometry, cactusMat);
        trunk.position.y = 1.6;
        const armL = new THREE.Mesh(assets.armLGeo as THREE.BufferGeometry, cactusMat);
        armL.position.set(-0.48, 2.0, 0);
        armL.rotation.z = 0.5;
        const armR = new THREE.Mesh(assets.armRGeo as THREE.BufferGeometry, cactusMat);
        armR.position.set(0.44, 1.6, 0);
        armR.rotation.z = -0.5;
        cGroup.add(trunk, armL, armR);
        cGroup.position.set(side * (railX + 4.5 + (seed % 7)), -0.06, -4 + (seed % 12));
        chunk.add(cGroup);

        if (seed % 2 === 0) {
          const mesaH = 12 + (seed % 18);
          const mesa = new THREE.Mesh(new THREE.CylinderGeometry(8, 15, mesaH, 7), mesaMat);
          mesa.position.set(side * (railX + 34 + (seed % 16)), mesaH * 0.5 - 0.2, 4);
          chunk.add(mesa);
        } else {
          const dune = new THREE.Mesh(new THREE.ConeGeometry(16, 8 + (seed % 7), 6), duneMat);
          dune.position.set(side * (railX + 24 + (seed % 14)), 3.5, -6);
          chunk.add(dune);
        }
      }
    } else if (this.env.id === 'mountain_road') {
      const trunkMat = assets.trunkMat as THREE.Material;
      const foliageMat = assets.foliageMat as THREE.Material;
      const peakMat = assets.peakMat as THREE.Material;
      const snowMat = assets.snowMat as THREE.Material;

      for (const side of [-1, 1]) {
        const seed = index * 9 + (side > 0 ? 4 : 1);
        for (let t = 0; t < 2; t++) {
          const tree = new THREE.Group();
          const tr = new THREE.Mesh(assets.trunkGeo as THREE.BufferGeometry, trunkMat);
          tr.position.y = 0.8;
          const c1 = new THREE.Mesh(assets.cone1Geo as THREE.BufferGeometry, foliageMat);
          c1.position.y = 2.8;
          const c2 = new THREE.Mesh(assets.cone2Geo as THREE.BufferGeometry, foliageMat);
          c2.position.y = 4.6;
          tree.add(tr, c1, c2);
          const sc = 0.85 + ((seed + t * 3) % 5) * 0.12;
          tree.scale.setScalar(sc);
          tree.position.set(
            side * (railX + 4.5 + t * 6.5 + (seed % 4)),
            -0.06,
            -10 + t * 14,
          );
          chunk.add(tree);
        }

        const peakH = 26 + ((seed * 7) % 24);
        const peak = new THREE.Mesh(new THREE.ConeGeometry(22, peakH, 6), peakMat);
        peak.position.set(side * (railX + 38 + (seed % 12)), peakH * 0.5 - 0.5, 0);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(7.2, peakH * 0.32, 6), snowMat);
        cap.position.set(peak.position.x, peakH * 0.84 - 0.5, 0);
        chunk.add(peak, cap);
      }
    } else if (this.env.id === 'coastal_highway') {
      const cliffMat = assets.cliffMat as THREE.Material;
      const trunkMat = assets.trunkMat as THREE.Material;
      const frondMat = assets.frondMat as THREE.Material;

      const seed = index * 13;
      const cliffH = 16 + (seed % 18);
      const cliff = new THREE.Mesh(new THREE.CylinderGeometry(10, 18, cliffH, 7), cliffMat);
      cliff.position.set(-(railX + 24 + (seed % 10)), cliffH * 0.5 - 0.2, 0);
      chunk.add(cliff);

      const palm = new THREE.Group();
      const trunk = new THREE.Mesh(assets.trunkGeo as THREE.BufferGeometry, trunkMat);
      trunk.position.y = 3.1;
      trunk.rotation.z = -0.1;
      palm.add(trunk);

      for (let f = 0; f < 5; f++) {
        const angle = (f / 5) * Math.PI * 2;
        const frond = new THREE.Mesh(assets.frondGeo as THREE.BufferGeometry, frondMat);
        frond.position.set(Math.sin(angle) * 1.15 + 0.25, 6.1, Math.cos(angle) * 1.15);
        frond.rotation.y = angle;
        frond.rotation.x = 0.38;
        palm.add(frond);
      }
      palm.position.set(railX + 4.5 + (seed % 4), -0.06, -4 + (seed % 12));
      chunk.add(palm);

      const leftPalm = palm.clone();
      leftPalm.position.set(-(railX + 5.2), -0.06, 8);
      leftPalm.scale.setScalar(0.85);
      chunk.add(leftPalm);
    }

    return { chunk, leftRail, rightRail };
  }

  /** Update world scrolling, road curvature bending, and showroom ring visibility. */
  public update(
    distanceM: number,
    isShowroom: boolean,
    checkpointRelZ: number | null,
    elapsedSec: number,
  ): void {
    this.showroomRing.visible = isShowroom;
    if (isShowroom) {
      this.showroomRing.rotation.y = elapsedSec * 0.35;
    }

    // Scroll road texture & ground texture smoothly with distanceM
    const roadRepeatMeters = 15.5;
    this.textures.roadMap.offset.y = -(distanceM / roadRepeatMeters);
    this.textures.roadBump.offset.y = -(distanceM / roadRepeatMeters);
    this.textures.groundMap.offset.y = -(distanceM / 12.8);

    // Bend road vertices along Z when active highway curvature is non-zero; reset straight once when returning to showroom
    const curveStrength = isShowroom ? 0 : this.env.curveStrength;
    const baseCurveX = getRoadCurveX(distanceM, curveStrength);
    if (curveStrength > 0) {
      const posAttr = this.roadMesh.geometry.attributes.position as THREE.BufferAttribute;
      const uvAttr = this.roadMesh.geometry.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const u = uvAttr.getX(i);
        const localZ = posAttr.getZ(i);
        const worldZ = localZ + this.roadMesh.position.z;
        const aheadDist = Math.max(0, -worldZ);
        const curveOffset = getRoadCurveX(distanceM + aheadDist, curveStrength) - baseCurveX;
        posAttr.setX(i, (u - 0.5) * ROAD_WIDTH + curveOffset);
      }
      posAttr.needsUpdate = true;
      this.roadIsStraight = false;
    } else if (!this.roadIsStraight) {
      const posAttr = this.roadMesh.geometry.attributes.position as THREE.BufferAttribute;
      const uvAttr = this.roadMesh.geometry.attributes.uv as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        posAttr.setX(i, (uvAttr.getX(i) - 0.5) * ROAD_WIDTH);
      }
      posAttr.needsUpdate = true;
      this.roadIsStraight = true;
    }

    // Recycle scenery chunks endlessly ahead of player & align guardrails tangentially to curve
    const totalSpan = this.chunkCount * this.chunkSpacing;
    const wrapOffset = distanceM % this.chunkSpacing;
    const halfSpacing = this.chunkSpacing * 0.5;
    for (let i = 0; i < this.chunks.length; i++) {
      const c = this.chunks[i];
      let z = c.baseOffsetZ + wrapOffset;
      while (z > 36) z -= totalSpan;
      while (z < 36 - totalSpan) z += totalSpan;
      c.group.position.z = z;
      const ahead = Math.max(0, -z);
      c.group.position.x = getRoadCurveX(distanceM + ahead, curveStrength) - baseCurveX;

      if (curveStrength > 0) {
        const aheadNear = Math.max(0, -(z + halfSpacing));
        const aheadFar = Math.max(0, -(z - halfSpacing));
        const dx =
          getRoadCurveX(distanceM + aheadFar, curveStrength) -
          getRoadCurveX(distanceM + aheadNear, curveStrength);
        const yaw = -Math.atan2(dx, this.chunkSpacing);
        c.leftRail.rotation.y = yaw;
        c.rightRail.rotation.y = yaw;
      } else {
        c.leftRail.rotation.y = 0;
        c.rightRail.rotation.y = 0;
      }
    }

    // Position checkpoint arch if active (Time Trial)
    if (checkpointRelZ !== null && checkpointRelZ > -240 && checkpointRelZ < 24) {
      this.checkpointArch.visible = true;
      this.checkpointArch.position.z = checkpointRelZ;
      const ahead = Math.max(0, -checkpointRelZ);
      this.checkpointArch.position.x = getRoadCurveX(distanceM + ahead, curveStrength) - baseCurveX;
    } else {
      this.checkpointArch.visible = false;
    }
  }

  public dispose(): void {
    this.textures.dispose();
    const geos = new Set<THREE.BufferGeometry>(this.sharedGeos);
    const mats = new Set<THREE.Material>(this.sharedMats);
    this.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        geos.add(mesh.geometry);
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => mats.add(m));
        } else {
          mats.add(mesh.material);
        }
      }
    });
    geos.forEach((g) => g.dispose());
    mats.forEach((m) => m.dispose());
  }
}
