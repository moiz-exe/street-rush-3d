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
  const hubRecessGeo = new THREE.CylinderGeometry(rimRadius * 0.84, rimRadius * 0.84, width + 0.02, 16);
  hubRecessGeo.rotateZ(Math.PI / 2);
  const recessMat = new THREE.MeshStandardMaterial({
    color: 0x101319,
    roughness: 0.65,
    metalness: 0.3,
  });
  wheelGroup.add(new THREE.Mesh(hubRecessGeo, recessMat));

  if (rimStyle === 'aero_disc') {
    // Solid sculpted aero disc with subtle twin vents
    const discGeo = new THREE.CylinderGeometry(rimRadius * 0.88, rimRadius * 0.88, width + 0.026, 20);
    discGeo.rotateZ(Math.PI / 2);
    wheelGroup.add(new THREE.Mesh(discGeo, rimMat));
  } else {
    const spokeCount = rimStyle === 'five_spoke' ? 5 : rimStyle === 'mesh' ? 8 : 6;
    const spokeThickness = rimStyle === 'mesh' ? radius * 0.08 : radius * 0.11;

    for (let i = 0; i < spokeCount; i++) {
      const angle = (i / spokeCount) * Math.PI * 2;
      const spokeGeo = new THREE.BoxGeometry(width + 0.028, rimRadius * 1.6, spokeThickness);
      const spoke = new THREE.Mesh(spokeGeo, rimMat);
      spoke.rotation.x = angle + (rimStyle === 'turbine' ? 0.38 : 0);
      wheelGroup.add(spoke);
    }
  }

  // Subtle brake disc & colored caliper behind spoked rims
  if (rimStyle !== 'aero_disc') {
    const discGeo = new THREE.CylinderGeometry(radius * 0.46, radius * 0.46, width * 0.36, 14);
    discGeo.rotateZ(Math.PI / 2);
    const discMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      roughness: 0.4,
      metalness: 0.85,
    });
    wheelGroup.add(new THREE.Mesh(discGeo, discMat));

    const caliperMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(accentColor),
      roughness: 0.35,
      metalness: 0.55,
    });
    const caliper = new THREE.Mesh(
      new THREE.BoxGeometry(width * 0.52, radius * 0.32, radius * 0.24),
      caliperMat,
    );
    caliper.position.set(0, radius * 0.22, radius * 0.26);
    wheelGroup.add(caliper);
  }

  // Center cap accent
  const capGeo = new THREE.CylinderGeometry(radius * 0.17, radius * 0.17, width + 0.036, 12);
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
    const lipGeo = new THREE.BoxGeometry(width * 0.86, 0.08, 0.2);
    const lip = new THREE.Mesh(lipGeo, carbonMat);
    lip.position.set(0, deckY + 0.04, rearZ + 0.12);
    lip.rotation.x = -0.25;
    g.add(lip);
    return g;
  }

  // Struts
  const strutH = style === 'twin_blade' ? 0.34 : 0.28;
  const strutGeo = new THREE.BoxGeometry(0.06, strutH, 0.22);
  const leftStrut = new THREE.Mesh(strutGeo, carbonMat);
  leftStrut.position.set(-width * 0.3, deckY + strutH * 0.5, rearZ + 0.18);
  const rightStrut = leftStrut.clone();
  rightStrut.position.x = width * 0.3;
  g.add(leftStrut, rightStrut);

  // Main wing blade
  const wingGeo = new THREE.BoxGeometry(width * 0.98, 0.055, 0.28);
  const wing = new THREE.Mesh(wingGeo, carbonMat);
  wing.position.set(0, deckY + strutH + 0.01, rearZ + 0.15);
  wing.rotation.x = -0.14;
  g.add(wing);

  if (style === 'twin_blade') {
    const upperWing = new THREE.Mesh(new THREE.BoxGeometry(width * 0.92, 0.04, 0.18), bodyMat);
    upperWing.position.set(0, deckY + strutH + 0.12, rearZ + 0.1);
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
  leftPlate.position.set(-width * 0.49, deckY + strutH + 0.04, rearZ + 0.15);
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

  // Materials tuned for vivid, saturated paint without overhead envMap washout on sloped rear hatches
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(custom.bodyColor),
    metalness: 0.28,
    roughness: 0.42,
    clearcoat: 0.16,
    clearcoatRoughness: 0.28,
    envMapIntensity: 0.65,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x161922,
    roughness: 0.65,
    metalness: 0.22,
  });

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xdbe4f0,
    roughness: 0.18,
    metalness: 0.9,
  });

  const glassDarkness = Math.round((1 - custom.windowTint) * 110);
  const glassColor = new THREE.Color(
    `rgb(${Math.max(12, glassDarkness)}, ${Math.max(18, glassDarkness + 14)}, ${Math.max(26, glassDarkness + 28)})`,
  );
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: glassColor,
    metalness: 0.15,
    roughness: 0.1,
    clearcoat: 0.8,
    transparent: true,
    opacity: 0.58 + custom.windowTint * 0.38,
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
  sideProfile.moveTo(-halfL + 0.04, chassisBottom + 0.06);
  sideProfile.lineTo(-halfL + 0.16, chassisTop - b.hoodSlope * 1.1);
  // Hood line
  if (b.shapeClass === 'hyper' || b.shapeClass === 'super') {
    sideProfile.lineTo(-halfL * 0.35, chassisTop + 0.02);
  } else if (b.shapeClass === 'suv') {
    sideProfile.lineTo(-halfL * 0.42, chassisTop + 0.04);
  } else {
    sideProfile.lineTo(-halfL * 0.38, chassisTop);
  }
  // Beltline toward rear
  sideProfile.lineTo(halfL - 0.14, b.groundClearance + b.rearDeckHeight + 0.12);
  sideProfile.lineTo(halfL - 0.04, b.groundClearance + b.rearDeckHeight * 0.6);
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
  bodyGeo.translate(0, 0, -extrudeWidth * 0.5);
  bodyGeo.rotateY(-Math.PI / 2);
  const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  root.add(bodyMesh);

  // 2. Lower aerodynamic splitter, side skirts, front & rear dark carbon bumpers
  const skirtGeo = new THREE.BoxGeometry(b.width + 0.04, 0.11, b.length + 0.04);
  const skirtMesh = new THREE.Mesh(skirtGeo, carbonMat);
  skirtMesh.position.set(0, chassisBottom + 0.03, 0);
  root.add(skirtMesh);

  // Front lower bumper & recessed mesh grille (sits flush inside front nose)
  const frontLip = new THREE.Mesh(new THREE.BoxGeometry(b.width - 0.04, 0.12, 0.14), carbonMat);
  frontLip.position.set(0, chassisBottom + 0.1, -halfL + 0.01);
  root.add(frontLip);

  const grilleGeo = new THREE.BoxGeometry(b.width * 0.56, b.bodyHeight * 0.34, 0.08);
  const grille = new THREE.Mesh(grilleGeo, carbonMat);
  grille.position.set(0, chassisBottom + b.bodyHeight * 0.38, -halfL + 0.04);
  root.add(grille);

  // Rear diffuser + dark recessed tail fascia + subtle license recess
  const rearFascia = new THREE.Mesh(
    new THREE.BoxGeometry(b.width * 0.9, b.rearDeckHeight * 0.78, 0.08),
    carbonMat,
  );
  rearFascia.position.set(0, chassisBottom + b.rearDeckHeight * 0.44, halfL - 0.01);
  root.add(rearFascia);

  const rearDiffuser = new THREE.Mesh(
    new THREE.BoxGeometry(b.width * 0.74, 0.12, 0.14),
    carbonMat,
  );
  rearDiffuser.position.set(0, chassisBottom + 0.05, halfL + 0.01);
  root.add(rearDiffuser);

  const plateMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    emissive: new THREE.Color(spec.accentColor),
    emissiveIntensity: 0.35,
    roughness: 0.3,
  });
  const rearPlate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.14, 0.04), plateMat);
  rearPlate.position.set(0, chassisBottom + b.rearDeckHeight * 0.38, halfL + 0.035);
  root.add(rearPlate);

  // 3. Sculpted Greenhouse / Cabin (extruded profile with sloped windshield & rear glass)
  const cabinShape = new THREE.Shape();
  const cHalfL = b.cabinLength * 0.5;
  const cBaseY = chassisTop - 0.06;
  const cTopY = cBaseY + b.cabinHeight;
  const frontSlope = b.shapeClass === 'suv' ? 0.35 : b.shapeClass === 'hyper' ? 0.72 : 0.55;
  const rearSlope =
    b.shapeClass === 'suv'
      ? 0.22
      : b.shapeClass === 'hatch'
        ? 0.36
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
    // Supercharger hood scoop + intake
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.2, 0.78), chromeMat);
    scoop.position.set(0, chassisTop + 0.08, -halfL * 0.48);
    root.add(scoop);
    const intake = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.08), carbonMat);
    intake.position.set(0, chassisTop + 0.1, -halfL * 0.48 - 0.39);
    root.add(intake);
  } else if (b.shapeClass === 'suv') {
    // Roof rack rails + front bull bar
    const railGeo = new THREE.BoxGeometry(0.07, 0.09, b.cabinLength * 0.78);
    const leftRail = new THREE.Mesh(railGeo, carbonMat);
    leftRail.position.set(-b.cabinWidth * 0.42, cTopY + 0.08, b.cabinOffsetZ);
    const rightRail = leftRail.clone();
    rightRail.position.x = b.cabinWidth * 0.42;
    root.add(leftRail, rightRail);

    const bullBar = new THREE.Mesh(new THREE.BoxGeometry(b.width * 0.72, 0.2, 0.1), chromeMat);
    bullBar.position.set(0, chassisBottom + 0.28, -halfL - 0.03);
    root.add(bullBar);
  } else if (b.shapeClass === 'hyper' || b.shapeClass === 'super') {
    // Side air intake blades + central dorsal aero fin
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.85), carbonMat);
    fin.position.set(0, cTopY - 0.04, halfL * 0.44);
    root.add(fin);
    const sideIntakeGeo = new THREE.BoxGeometry(0.12, 0.24, 0.9);
    const lIn = new THREE.Mesh(sideIntakeGeo, carbonMat);
    lIn.position.set(-b.width * 0.49, chassisBottom + b.bodyHeight * 0.55, 0.35);
    const rIn = lIn.clone();
    rIn.position.x = b.width * 0.49;
    root.add(lIn, rIn);
  } else if (b.shapeClass === 'ev') {
    // Full-width flush glowing cyan front light blade
    const evBarMat = new THREE.MeshStandardMaterial({
      color: 0x00f5d4,
      emissive: new THREE.Color(0x00f5d4),
      emissiveIntensity: 2.0,
    });
    const frontBlade = new THREE.Mesh(new THREE.BoxGeometry(b.width * 0.82, 0.045, 0.06), evBarMat);
    frontBlade.position.set(0, chassisBottom + b.bodyHeight * 0.62, -halfL + 0.06);
    root.add(frontBlade);
  }

  if (b.shapeClass === 'hatch' || b.shapeClass === 'coupe' || b.shapeClass === 'sedan' || b.shapeClass === 'ev') {
    // Sleek side mirrors tucked near A-pillar
    const mirrorGeo = new THREE.BoxGeometry(0.18, 0.07, 0.13);
    const mirrorZ = b.cabinOffsetZ - b.cabinLength * 0.32;
    const leftM = new THREE.Mesh(mirrorGeo, paintMat);
    leftM.position.set(-b.width * 0.51, chassisTop + 0.04, mirrorZ);
    const rightM = leftM.clone();
    rightM.position.x = b.width * 0.51;
    root.add(leftM, rightM);
  }

  // 5. Flush Sleek Headlights (recessed inside sloped front corners) & Dynamic Brake Taillights
  const hlW = b.width * 0.21;
  const hlBezelGeo = new THREE.BoxGeometry(hlW + 0.05, 0.11, 0.09);
  const hlLensGeo = new THREE.BoxGeometry(hlW, 0.075, 0.08);
  const hlY = chassisBottom + b.bodyHeight * 0.56;
  const hlZ = -halfL + 0.08;
  for (const sx of [-1, 1]) {
    const bezel = new THREE.Mesh(hlBezelGeo, carbonMat);
    bezel.position.set(sx * b.width * 0.32, hlY, hlZ + 0.01);
    bezel.rotation.x = -0.25;
    const lens = new THREE.Mesh(hlLensGeo, headlightMat);
    lens.position.set(sx * b.width * 0.32, hlY, hlZ - 0.01);
    lens.rotation.x = -0.25;
    root.add(bezel, lens);
  }

  const tlW = b.shapeClass === 'ev' || b.shapeClass === 'hyper' ? b.width * 0.84 : b.width * 0.26;
  const tlY = chassisBottom + b.rearDeckHeight * 0.62;
  const tlZ = halfL + 0.02;
  if (b.shapeClass === 'ev' || b.shapeClass === 'hyper') {
    const tlBar = new THREE.Mesh(new THREE.BoxGeometry(tlW, 0.08, 0.06), brakeLightMat);
    tlBar.position.set(0, tlY, tlZ);
    root.add(tlBar);
  } else {
    const tlGeo = new THREE.BoxGeometry(tlW, 0.1, 0.06);
    const tlLeft = new THREE.Mesh(tlGeo, brakeLightMat);
    tlLeft.position.set(-b.width * 0.31, tlY, tlZ);
    const tlRight = tlLeft.clone();
    tlRight.position.x = b.width * 0.31;
    root.add(tlLeft, tlRight);
  }

  // 6. Spoiler (customizable)
  const spoiler = buildSpoiler(
    custom.spoiler,
    b.width,
    halfL - 0.28,
    b.groundClearance + b.rearDeckHeight + 0.08,
    paintMat,
    carbonMat,
    spec.accentColor,
  );
  if (spoiler) {
    root.add(spoiler);
  }

  // 7. Exhaust pipes & dual-layer animated Nitro Flame Cones (outer plume + bright core)
  const nitroFlames: THREE.Mesh[] = [];
  const exhaustOffsets = b.shapeClass === 'hyper' ? [-0.26, 0.26] : [-b.width * 0.26, b.width * 0.26];
  const flameGeo = new THREE.ConeGeometry(0.14, 1.25, 10);
  flameGeo.rotateX(Math.PI / 2);
  flameGeo.translate(0, 0, 0.6);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x00d4ff,
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const coreGeo = new THREE.ConeGeometry(0.07, 0.72, 8);
  coreGeo.rotateX(Math.PI / 2);
  coreGeo.translate(0, 0, 0.35);
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const pipeGeo = new THREE.CylinderGeometry(0.065, 0.075, 0.24, 10).rotateX(Math.PI / 2);
  for (const ex of exhaustOffsets) {
    const pipe = new THREE.Mesh(pipeGeo, chromeMat);
    pipe.position.set(ex, chassisBottom + 0.11, halfL + 0.04);
    root.add(pipe);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(ex, chassisBottom + 0.11, halfL + 0.09);
    flame.visible = false;
    const core = new THREE.Mesh(coreGeo, coreMat);
    flame.add(core);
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

  // Carbon wheel-arch fender flares sitting flush over all 4 wheels
  const archFlareGeo = new THREE.BoxGeometry(0.06, 0.065, b.wheelRadius * 2.05);
  for (const [wx, wz, isFront] of wheelCoords) {
    const flare = new THREE.Mesh(archFlareGeo, carbonMat);
    flare.position.set(Math.sign(wx) * (b.width * 0.49), b.wheelRadius * 1.88, wz);
    root.add(flare);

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
    const geos = new Set<THREE.BufferGeometry>();
    const mats = new Set<THREE.Material>();
    root.traverse((obj) => {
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

  // Headlights (-Z), Taillights (+Z) & Dark Bumper Trim
  const lightY = type === 'truck' || type === 'bus' ? 0.92 : 0.65;
  const lightGeo = new THREE.BoxGeometry(0.38, 0.16, 0.08);
  for (const sx of [-1, 1]) {
    const hl = new THREE.Mesh(lightGeo, headMat);
    hl.position.set(sx * width * 0.34, lightY, -length * 0.5 - 0.02);
    const tl = new THREE.Mesh(lightGeo, tailMat);
    tl.position.set(sx * width * 0.34, lightY, length * 0.5 + 0.02);
    group.add(hl, tl);
  }
  const bumperGeo = new THREE.BoxGeometry(width * 0.92, 0.18, 0.1);
  const rearBumper = new THREE.Mesh(bumperGeo, darkMat);
  rearBumper.position.set(0, 0.34, length * 0.5 + 0.01);
  const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(width * 0.48, 0.2, 0.08), darkMat);
  frontGrille.position.set(0, lightY - 0.12, -length * 0.5 - 0.01);
  group.add(rearBumper, frontGrille);

  // Wheels with silver alloy center hubs
  const wheelGeo = new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.3, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(wheelRadius * 0.52, wheelRadius * 0.52, 0.315, 10);
  hubGeo.rotateZ(Math.PI / 2);
  const hubMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.35, metalness: 0.75 });
  const wx = width * 0.5 - 0.1;
  for (const [x, z] of [
    [-wx, -wheelBase * 0.5],
    [wx, -wheelBase * 0.5],
    [-wx, wheelBase * 0.5],
    [wx, wheelBase * 0.5],
  ]) {
    const w = new THREE.Group();
    w.add(new THREE.Mesh(wheelGeo, wheelMat), new THREE.Mesh(hubGeo, hubMat));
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
