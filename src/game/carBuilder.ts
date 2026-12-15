import * as THREE from 'three';
import type {
  RimStyle,
  SpoilerStyle,
  TrafficVehicleType,
  VehicleCustomization,
  VehicleSpec,
} from './types';

export interface BuiltPlayerCar {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  frontWheelPivots: THREE.Object3D[];
  brakeLightMat: THREE.MeshStandardMaterial;
  nitroFlames: THREE.Mesh[];
  underglowMesh: THREE.Mesh;
  underglowLight: THREE.PointLight;
  dispose: () => void;
}

export interface BuiltTrafficVehicle {
  group: THREE.Group;
  wheels: THREE.Object3D[];
  halfWidth: number;
  halfLength: number;
  type: TrafficVehicleType;
}

function buildWheelAssembly(
  radius: number,
  width: number,
  wheelColor: string,
  rimStyle: RimStyle,
  accentColor: string,
): THREE.Group {
  const wheelGroup = new THREE.Group();

  // Tire cylinder rotated to roll around X axis
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 20);
  tireGeo.rotateZ(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x15171c,
    roughness: 0.88,
    metalness: 0.05,
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheelGroup.add(tire);

  // Outer alloy rim barrel
  const rimRadius = radius * 0.68;
  const rimGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, width + 0.015, 16);
  rimGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(wheelColor),
    roughness: 0.25,
    metalness: 0.85,
  });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  wheelGroup.add(rim);

  // Dark inner recess
  const hubRecessGeo = new THREE.CylinderGeometry(rimRadius * 0.82, rimRadius * 0.82, width + 0.02, 16);
  hubRecessGeo.rotateZ(Math.PI / 2);
  const recessMat = new THREE.MeshStandardMaterial({
    color: 0x101319,
    roughness: 0.65,
    metalness: 0.3,
  });
  wheelGroup.add(new THREE.Mesh(hubRecessGeo, recessMat));

  // Spoke pattern matching RimStyle
  const spokeCount =
    rimStyle === 'five_spoke' ? 5 : rimStyle === 'mesh' ? 8 : rimStyle === 'turbine' ? 6 : 3;
  const spokeThickness = rimStyle === 'aero_disc' ? radius * 0.36 : radius * 0.12;

  for (let i = 0; i < spokeCount; i++) {
    const angle = (i / spokeCount) * Math.PI * 2;
    const spokeGeo = new THREE.BoxGeometry(width + 0.03, rimRadius * 1.62, spokeThickness);
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.rotation.x = angle + (rimStyle === 'turbine' ? 0.35 : 0);
    wheelGroup.add(spoke);
  }

  // Center cap accent
  const capGeo = new THREE.CylinderGeometry(radius * 0.16, radius * 0.16, width + 0.04, 10);
  capGeo.rotateZ(Math.PI / 2);
  const capMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentColor),
    roughness: 0.25,
    metalness: 0.7,
  });
  wheelGroup.add(new THREE.Mesh(capGeo, capMat));

  return wheelGroup;
}

function buildSpoiler(
  style: SpoilerStyle,
  width: number,
  rearZ: number,
  deckY: number,
  bodyMat: THREE.Material,
  carbonMat: THREE.Material,
  accentColor: string,
): THREE.Group | null {
  if (style === 'none') return null;
  const g = new THREE.Group();

  if (style === 'lip') {
    const lipGeo = new THREE.BoxGeometry(width * 0.86, 0.09, 0.22);
    const lip = new THREE.Mesh(lipGeo, carbonMat);
    lip.position.set(0, deckY + 0.05, rearZ + 0.16);
    lip.rotation.x = -0.25;
    g.add(lip);
    return g;
  }

  // Struts
  const strutH = style === 'twin_blade' ? 0.34 : 0.28;
  const strutGeo = new THREE.BoxGeometry(0.06, strutH, 0.22);
  const leftStrut = new THREE.Mesh(strutGeo, carbonMat);
  leftStrut.position.set(-width * 0.3, deckY + strutH * 0.5, rearZ + 0.26);
  const rightStrut = leftStrut.clone();
  rightStrut.position.x = width * 0.3;
  g.add(leftStrut, rightStrut);

  // Main wing blade
  const wingGeo = new THREE.BoxGeometry(width * 0.98, 0.055, 0.28);
  const wing = new THREE.Mesh(wingGeo, carbonMat);
  wing.position.set(0, deckY + strutH + 0.01, rearZ + 0.22);
  wing.rotation.x = -0.14;
  g.add(wing);

  if (style === 'twin_blade') {
    const upperWing = new THREE.Mesh(new THREE.BoxGeometry(width * 0.92, 0.04, 0.18), bodyMat);
    upperWing.position.set(0, deckY + strutH + 0.12, rearZ + 0.16);
    upperWing.rotation.x = -0.22;
    g.add(upperWing);
  }

  // Wing endplates with subtle color accent
  const plateMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentColor),
    roughness: 0.3,
    metalness: 0.5,
  });
  const plateGeo = new THREE.BoxGeometry(0.045, style === 'twin_blade' ? 0.28 : 0.19, 0.34);
  const leftPlate = new THREE.Mesh(plateGeo, plateMat);
  leftPlate.position.set(-width * 0.49, deckY + strutH + 0.04, rearZ + 0.22);
  const rightPlate = leftPlate.clone();
  rightPlate.position.x = width * 0.49;
  g.add(leftPlate, rightPlate);

  return g;
}

/**
 * Build a sculpted composite 3D player vehicle (8 distinct silhouettes + full customization).
 * Forward direction is -Z (facing away from chase camera), bottom-center grounded at y = 0.
 */
export function buildPlayerCar(
  spec: VehicleSpec,
  custom: VehicleCustomization,
  contactShadowTex: THREE.Texture,
): BuiltPlayerCar {
  const root = new THREE.Group();
  const b = spec.body;

  // Materials with clear roughness/metalness contrast
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(custom.bodyColor),
    metalness: 0.62,
    roughness: 0.24,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x161922,
    roughness: 0.62,
    metalness: 0.25,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdbe4f0,
    roughness: 0.15,
    metalness: 0.92,
  });

  const glassDarkness = Math.round((1 - custom.windowTint) * 110);
  const glassColor = new THREE.Color(
    `rgb(${Math.max(12, glassDarkness)}, ${Math.max(18, glassDarkness + 14)}, ${Math.max(26, glassDarkness + 28)})`,
  );
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: glassColor,
    metalness: 0.15,
    roughness: 0.08,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.55 + custom.windowTint * 0.42,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0xdcf5ff),
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });

  const brakeLightMat = new THREE.MeshStandardMaterial({
    color: 0xaa1122,
    emissive: new THREE.Color(0xff1e38),
    emissiveIntensity: 1.15,
    roughness: 0.2,
  });

  // 1. Sculpted side-profile extruded main lower chassis (distinct per shapeClass)
  const halfL = b.length * 0.5;
  const chassisBottom = b.groundClearance;
  const chassisTop = b.groundClearance + b.bodyHeight;

  const sideProfile = new THREE.Shape();
  // X in shape = Z along car (-halfL is front nose, +halfL is rear tail), Y = height
  sideProfile.moveTo(-halfL, chassisBottom + 0.06);
  sideProfile.lineTo(-halfL + 0.18, chassisTop - b.hoodSlope * 1.1);
  // Hood line
  if (b.shapeClass === 'hyper' || b.shapeClass === 'super') {
    sideProfile.lineTo(-halfL * 0.35, chassisTop + 0.02);
  } else if (b.shapeClass === 'suv') {
    sideProfile.lineTo(-halfL * 0.42, chassisTop + 0.04);
  } else {
    sideProfile.lineTo(-halfL * 0.38, chassisTop);
  }
  // Beltline toward rear
  sideProfile.lineTo(halfL - 0.12, b.groundClearance + b.rearDeckHeight + 0.16);
  sideProfile.lineTo(halfL, b.groundClearance + b.rearDeckHeight * 0.65);
  sideProfile.lineTo(halfL - 0.08, chassisBottom + 0.04);
  sideProfile.closePath();

  const extrudeWidth = b.width - 0.14;
  const bodyGeo = new THREE.ExtrudeGeometry(sideProfile, {
    depth: extrudeWidth,
    bevelEnabled: true,
    bevelThickness: 0.07,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  // Rotate so profile X -> Z, extrusion depth -> X
  bodyGeo.translate(0, 0, -extrudeWidth * 0.5);
  bodyGeo.rotateY(-Math.PI / 2);
  const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  root.add(bodyMesh);

  // 2. Lower aerodynamic splitter, side skirts & rear diffuser (matte carbon contrast)
  const skirtGeo = new THREE.BoxGeometry(b.width + 0.06, 0.11, b.length + 0.08);
  const skirtMesh = new THREE.Mesh(skirtGeo, carbonMat);
  skirtMesh.position.set(0, chassisBottom + 0.03, 0);
  root.add(skirtMesh);

  // Front grille & intake
  const grilleGeo = new THREE.BoxGeometry(b.width * 0.68, b.bodyHeight * 0.36, 0.09);
  const grille = new THREE.Mesh(grilleGeo, carbonMat);
  grille.position.set(0, chassisBottom + b.bodyHeight * 0.35, -halfL - 0.03);
  root.add(grille);

  // 3. Sculpted Greenhouse / Cabin (extruded profile with sloped windshield & rear glass)
  const cabinShape = new THREE.Shape();
  const cHalfL = b.cabinLength * 0.5;
  const cBaseY = chassisTop - 0.06;
  const cTopY = cBaseY + b.cabinHeight;
  const frontSlope = b.shapeClass === 'suv' ? 0.35 : b.shapeClass === 'hyper' ? 0.72 : 0.55;
  const rearSlope =
    b.shapeClass === 'hatch' || b.shapeClass === 'suv'
      ? 0.25
      : b.shapeClass === 'coupe' || b.shapeClass === 'super' || b.shapeClass === 'hyper'
        ? 0.78
        : 0.45;

  cabinShape.moveTo(-cHalfL, cBaseY);
  cabinShape.lineTo(-cHalfL + frontSlope, cTopY);
  cabinShape.lineTo(cHalfL - rearSlope, cTopY - (b.shapeClass === 'coupe' ? 0.04 : 0));
  cabinShape.lineTo(cHalfL, cBaseY);
  cabinShape.closePath();

  const cabinGeo = new THREE.ExtrudeGeometry(cabinShape, {
    depth: b.cabinWidth - 0.12,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  cabinGeo.translate(0, 0, -(b.cabinWidth - 0.12) * 0.5);
  cabinGeo.rotateY(-Math.PI / 2);
  const cabinMesh = new THREE.Mesh(cabinGeo, glassMat);
  cabinMesh.position.set(0, 0, b.cabinOffsetZ);
  cabinMesh.castShadow = true;
  root.add(cabinMesh);

  // Painted roof panel sitting atop cabin glass
  const roofLen = Math.max(0.55, b.cabinLength - frontSlope - rearSlope + 0.1);
  const roofGeo = new THREE.BoxGeometry(b.cabinWidth - 0.1, 0.06, roofLen);
  const roofMesh = new THREE.Mesh(roofGeo, paintMat);
  roofMesh.position.set(
    0,
    cTopY + 0.03,
    b.cabinOffsetZ + (frontSlope - rearSlope) * 0.5,
  );
  root.add(roofMesh);

  // 4. Vehicle-Class Signature Silhouette Details (distinct visual identity per car!)
  if (b.shapeClass === 'muscle') {
    // Supercharger hood scoop + racing stripe
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.2, 0.78), chromeMat);
    scoop.position.set(0, chassisTop + 0.08, -halfL * 0.48);
    root.add(scoop);
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.08), carbonMat);
    intake.position.set(0, chassisTop + 0.1, -halfL * 0.48 - 0.39);
    root.add(intake);
  } else if (b.shapeClass === 'suv') {
    // Roof rack rails + front bull bar + spare wheel pod
    const railGeo = new THREE.BoxGeometry(0.07, 0.09, b.cabinLength * 0.78);
    const leftRail = new THREE.Mesh(railGeo, carbonMat);
    leftRail.position.set(-b.cabinWidth * 0.42, cTopY + 0.08, b.cabinOffsetZ);
    const rightRail = leftRail.clone();
    rightRail.position.x = b.cabinWidth * 0.42;
    root.add(leftRail, rightRail);

    const bullBar = new THREE.Mesh(new THREE.BoxGeometry(b.width * 0.72, 0.22, 0.12), chromeMat);
    bullBar.position.set(0, chassisBottom + 0.32, -halfL - 0.12);
    root.add(bullBar);
  } else if (b.shapeClass === 'hyper' || b.shapeClass === 'super') {
    // Side air intake blades + central dorsal aero fin
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.85), carbonMat);
    fin.position.set(0, cTopY - 0.04, halfL * 0.44);
    root.add(fin);
    const sideIntakeGeo = new THREE.BoxGeometry(0.12, 0.24, 0.9);
    const lIn = new THREE.Mesh(sideIntakeGeo, carbonMat);
    lIn.position.set(-b.width * 0.5, chassisBottom + b.bodyHeight * 0.55, 0.35);
    const rIn = lIn.clone();
    rIn.position.x = b.width * 0.5;
    root.add(lIn, rIn);
  } else if (b.shapeClass === 'ev') {
    // Full-width glowing cyan front & rear LED light blades
    const evBarMat = new THREE.MeshStandardMaterial({
      color: 0x00f5d4,
      emissive: new THREE.Color(0x00f5d4),
      emissiveIntensity: 2.0,
    });
    const frontBlade = new THREE.Mesh(new THREE.BoxGeometry(b.width * 0.88, 0.05, 0.06), evBarMat);
    frontBlade.position.set(0, chassisBottom + b.bodyHeight * 0.62, -halfL - 0.05);
    root.add(frontBlade);
  } else if (b.shapeClass === 'hatch' || b.shapeClass === 'coupe' || b.shapeClass === 'sedan') {
    // Sculpted side mirrors
    const mirrorGeo = new THREE.BoxGeometry(0.22, 0.09, 0.14);
    const leftM = new THREE.Mesh(mirrorGeo, paintMat);
    leftM.position.set(-b.width * 0.52, chassisTop + 0.08, b.cabinOffsetZ - b.cabinLength * 0.22);
    const rightM = leftM.clone();
    rightM.position.x = b.width * 0.52;
    root.add(leftM, rightM);
  }

  // 5. Headlights & Dynamic Brake Taillights
  const hlW = b.width * 0.22;
  const hlGeo = new THREE.BoxGeometry(hlW, 0.11, 0.08);
  const hlLeft = new THREE.Mesh(hlGeo, headlightMat);
  hlLeft.position.set(-b.width * 0.32, chassisBottom + b.bodyHeight * 0.58, -halfL - 0.04);
  const hlRight = hlLeft.clone();
  hlRight.position.x = b.width * 0.32;
  root.add(hlLeft, hlRight);

  const tlW = b.shapeClass === 'ev' || b.shapeClass === 'hyper' ? b.width * 0.86 : b.width * 0.28;
  if (b.shapeClass === 'ev' || b.shapeClass === 'hyper') {
    const tlBar = new THREE.Mesh(new THREE.BoxGeometry(tlW, 0.09, 0.08), brakeLightMat);
    tlBar.position.set(0, chassisBottom + b.rearDeckHeight * 0.72, halfL + 0.03);
    root.add(tlBar);
  } else {
    const tlGeo = new THREE.BoxGeometry(tlW, 0.12, 0.08);
    const tlLeft = new THREE.Mesh(tlGeo, brakeLightMat);
    tlLeft.position.set(-b.width * 0.31, chassisBottom + b.rearDeckHeight * 0.72, halfL + 0.03);
    const tlRight = tlLeft.clone();
    tlRight.position.x = b.width * 0.31;
    root.add(tlLeft, tlRight);
  }

  // 6. Spoiler (customizable)
  const spoiler = buildSpoiler(
    custom.spoiler,
    b.width,
    halfL - 0.32,
    b.groundClearance + b.rearDeckHeight + 0.12,
    paintMat,
    carbonMat,
    spec.accentColor,
  );
  if (spoiler) {
    root.add(spoiler);
  }

  // 7. Exhaust pipes & animated Nitro Flame Cones
  const nitroFlames: THREE.Mesh[] = [];
  const exhaustOffsets = b.shapeClass === 'hyper' ? [-0.26, 0.26] : [-b.width * 0.26, b.width * 0.26];
  const flameGeo = new THREE.ConeGeometry(0.11, 1.05, 10);
  flameGeo.rotateX(Math.PI / 2);
  flameGeo.translate(0, 0, 0.52);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x00e5ff,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  for (const ex of exhaustOffsets) {
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.075, 0.24, 10).rotateX(Math.PI / 2),
      chromeMat,
    );
    pipe.position.set(ex, chassisBottom + 0.12, halfL + 0.06);
    root.add(pipe);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(ex, chassisBottom + 0.12, halfL + 0.12);
    flame.visible = false;
    root.add(flame);
    nitroFlames.push(flame);
  }

  // 8. Customizable Neon Underglow plane + subtle local PointLight
  const hasNeon = custom.neonColor !== 'none';
  const neonHex = hasNeon ? custom.neonColor : '#00d4ff';
  const underglowMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(neonHex),
    transparent: true,
    opacity: hasNeon ? 0.55 : 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const underglowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(b.width * 1.18, b.length * 1.08),
    underglowMat,
  );
  underglowMesh.rotation.x = -Math.PI / 2;
  underglowMesh.position.y = 0.035;
  underglowMesh.visible = hasNeon;
  root.add(underglowMesh);

  const underglowLight = new THREE.PointLight(new THREE.Color(neonHex), hasNeon ? 2.6 : 0, 6.5, 1.8);
  underglowLight.position.set(0, 0.35, 0);
  root.add(underglowLight);

  // 9. Four Rotating Wheel Assemblies (front wheels have steering pivots)
  const wheels: THREE.Object3D[] = [];
  const frontWheelPivots: THREE.Object3D[] = [];
  const wheelX = b.width * 0.5 - b.wheelWidth * 0.22;
  const frontZ = -b.wheelBase * 0.5;
  const rearZ = b.wheelBase * 0.5;
  const wheelCoords: [number, number, boolean][] = [
    [-wheelX, frontZ, true],
    [wheelX, frontZ, true],
    [-wheelX, rearZ, false],
    [wheelX, rearZ, false],
  ];

  for (const [wx, wz, isFront] of wheelCoords) {
    const wheelMesh = buildWheelAssembly(
      b.wheelRadius,
      b.wheelWidth,
      custom.wheelColor,
      custom.rimStyle,
      spec.accentColor,
    );
    if (isFront) {
      const pivot = new THREE.Group();
      pivot.position.set(wx, b.wheelRadius, wz);
      pivot.add(wheelMesh);
      root.add(pivot);
      frontWheelPivots.push(pivot);
      wheels.push(wheelMesh);
    } else {
      wheelMesh.position.set(wx, b.wheelRadius, wz);
      root.add(wheelMesh);
      wheels.push(wheelMesh);
    }
  }

  // 10. Grounded Contact Shadow Plane beneath car
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(b.width * 1.45, b.length * 1.24),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.018;
  root.add(shadowPlane);

  const dispose = () => {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material.dispose();
        }
      }
    });
  };

  return {
    group: root,
    wheels,
    frontWheelPivots,
    brakeLightMat,
    nitroFlames,
    underglowMesh,
    underglowLight,
    dispose,
  };
}

const TRAFFIC_COLORS = [
  0xdbe4ee, 0x94a3b8, 0x3b82f6, 0xef4444, 0xf59e0b, 0x10b981, 0x6366f1, 0xec4899, 0xe2e8f0,
];

/** Build one of 4 multi-part traffic vehicle types (car, suv, truck, bus). */
export function buildTrafficVehicle(
  type: TrafficVehicleType,
  colorIndex: number,
  contactShadowTex: THREE.Texture,
): BuiltTrafficVehicle {
  const group = new THREE.Group();
  const wheels: THREE.Object3D[] = [];
  const mainColor = TRAFFIC_COLORS[colorIndex % TRAFFIC_COLORS.length];

  const paintMat = new THREE.MeshStandardMaterial({
    color: mainColor,
    roughness: 0.38,
    metalness: 0.45,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x1a1e29,
    roughness: 0.72,
    metalness: 0.2,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1c2c42,
    roughness: 0.14,
    metalness: 0.65,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffeeb0,
    emissiveIntensity: 1.5,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff2233,
    emissive: 0xff1e33,
    emissiveIntensity: 1.7,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.85 });

  let length = 4.3;
  let width = 1.9;
  let wheelRadius = 0.35;
  let wheelBase = 2.65;

  if (type === 'car') {
    length = 4.25;
    width = 1.88;
    const body = new THREE.Mesh(new THREE.BoxGeometry(width, 0.62, length), paintMat);
    body.position.y = 0.56;
    body.castShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(width * 0.84, 0.52, length * 0.52), glassMat);
    cabin.position.set(0, 1.08, -0.05);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(width * 0.82, 0.07, length * 0.44), paintMat);
    roof.position.set(0, 1.36, -0.05);
    group.add(body, cabin, roof);
  } else if (type === 'suv') {
    length = 4.65;
    width = 2.06;
    wheelRadius = 0.42;
    wheelBase = 2.85;
    const body = new THREE.Mesh(new THREE.BoxGeometry(width, 0.78, length), paintMat);
    body.position.y = 0.72;
    body.castShadow = true;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(width * 0.9, 0.64, length * 0.66), glassMat);
    cabin.position.set(0, 1.38, 0.25);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(width * 0.88, 0.08, length * 0.62), paintMat);
    roof.position.set(0, 1.72, 0.25);
    group.add(body, cabin, roof);
  } else if (type === 'truck') {
    length = 7.2;
    width = 2.38;
    wheelRadius = 0.48;
    wheelBase = 4.5;
    const cargoMat = new THREE.MeshStandardMaterial({
      color: 0xe6edf5,
      roughness: 0.6,
      metalness: 0.15,
    });
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(width, 2.25, 5.1), cargoMat);
    cargo.position.set(0, 1.85, 0.95);
    cargo.castShadow = true;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(width * 0.92, 1.55, 1.85), paintMat);
    cab.position.set(0, 1.32, -2.58);
    cab.castShadow = true;
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(width * 0.82, 0.65, 0.08), glassMat);
    windshield.position.set(0, 1.65, -3.52);
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(width * 0.88, 0.35, length * 0.96), darkMat);
    chassis.position.set(0, 0.62, 0);
    group.add(cargo, cab, windshield, chassis);
  } else {
    // Bus
    length = 8.4;
    width = 2.42;
    wheelRadius = 0.48;
    wheelBase = 5.2;
    const body = new THREE.Mesh(new THREE.BoxGeometry(width, 2.35, length), paintMat);
    body.position.y = 1.68;
    body.castShadow = true;
    const windowBand = new THREE.Mesh(new THREE.BoxGeometry(width + 0.04, 0.88, length * 0.88), glassMat);
    windowBand.position.y = 2.02;
    const ac1 = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.22, 1.5), darkMat);
    ac1.position.set(0, 2.95, -1.2);
    const ac2 = ac1.clone();
    ac2.position.z = 1.6;
    group.add(body, windowBand, ac1, ac2);
  }

  // Headlights (-Z) & Taillights (+Z)
  const lightY = type === 'truck' || type === 'bus' ? 0.92 : 0.65;
  const lightGeo = new THREE.BoxGeometry(0.38, 0.16, 0.08);
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(lightGeo, headMat);
    hl.position.set(sx * width * 0.34, lightY, -length * 0.5 - 0.02);
    const tl = new THREE.Mesh(lightGeo, tailMat);
    tl.position.set(sx * width * 0.34, lightY, length * 0.5 + 0.02);
    group.add(hl, tl);
  }

  // Wheels
  const wheelGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.3, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wx = width * 0.5 - 0.1;
  for (const [x, z] of [
    [-wx, -wheelBase * 0.5],
    [wx, -wheelBase * 0.5],
    [-wx, wheelBase * 0.5],
    [wx, wheelBase * 0.5],
  ]) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(x, wheelRadius, z);
    group.add(w);
    wheels.push(w);
  }

  // Contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 1.35, length * 1.15),
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.015;
  group.add(shadow);

  return {
    group,
    wheels,
    halfWidth: width * 0.5,
    halfLength: length * 0.5,
    type,
  };
}
