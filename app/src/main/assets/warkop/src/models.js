// Shared High-Craft 3D Model Builder untuk Warkop 3D Indonesia
// Geometri di-cache & dibagi bersama agar grafik halus, realistis (non-kotak), namun tetap ringan di HP Android.

import * as THREE from '../vendor/three.module.min.js';
import { getFaceTexture } from './textures.js';

// === CACHE GEOMETRI & MATERIAL BERSAMA ===
const _geoCache = new Map();
const _matCache = new Map();

function geo(key, factory) {
  let g = _geoCache.get(key);
  if (!g) {
    g = factory();
    g.userData.pooled = true;
    _geoCache.set(key, g);
  }
  return g;
}

export function stdMat(color, roughness = 0.72, metalness = 0.08, emissive = 0x000000, emissiveIntensity = 0) {
  const key = `${color}|${roughness}|${metalness}|${emissive}|${emissiveIntensity}`;
  let m = _matCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive, emissiveIntensity });
    m.userData.pooled = true;
    _matCache.set(key, m);
  }
  return m;
}

// === MODEL MANUSIA ARTIKULASI REALISTIS (NON-KOTAK) ===
export function createRealisticHumanoid(opts = {}) {
  const {
    skinHex = '#d8a373',
    hairHex = '#1e1b18',
    shirtColor = 0x1e293b,
    pantsColor = 0x334155,
    shoeColor = 0x1e293b,
    apronColor = null,
    hatType = null, // 'cap' | 'chef' | 'helmet' | 'hijab' | 'peci' | null
    hatColor = 0x0f172a,
    hairStyle = 'short', // 'short' | 'long' | 'none'
    glasses = false,
    prop = null, // 'spatula' | 'broom' | 'phone' | 'camera' | 'pitcher' | 'tray_badge' | null
    lanyard = false,
    scale = 1.0,
    expression = 'happy',
  } = opts;

  const group = new THREE.Group();
  const skinMat = new THREE.MeshStandardMaterial({ color: skinHex, roughness: 0.68, metalness: 0.02 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.78 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.85 });
  const apronMat = apronColor !== null ? new THREE.MeshStandardMaterial({ color: apronColor, roughness: 0.72 }) : null;
  const shoeMat = stdMat(shoeColor, 0.55, 0.12);
  const hairMat = stdMat(hairHex, 0.78, 0.04);
  const faceMat = new THREE.MeshStandardMaterial({
    map: getFaceTexture(skinHex, expression, hairHex),
    roughness: 0.6,
  });

  // Hip/Root tubuh (memudahkan animasi duduk & berjalan alami)
  const body = new THREE.Group();
  body.position.y = 0.78;
  group.add(body);

  // Panggul (bulat)
  const pelvis = new THREE.Mesh(
    geo('human_pelvis', () => new THREE.CylinderGeometry(0.165, 0.155, 0.18, 12)),
    pantsMat
  );
  pelvis.position.y = 0.06;
  pelvis.scale.set(1.18, 1, 0.82);
  pelvis.castShadow = true;
  body.add(pelvis);

  // Sabuk / ikat pinggang
  const belt = new THREE.Mesh(
    geo('human_belt', () => new THREE.CylinderGeometry(0.172, 0.172, 0.045, 12)),
    stdMat(0x271c15, 0.48, 0.25)
  );
  belt.position.y = 0.14;
  belt.scale.set(1.18, 1, 0.84);
  body.add(belt);

  // Torso (dada meruncing ke pinggang, bentuk alami)
  const torso = new THREE.Mesh(
    geo('human_torso', () => new THREE.CylinderGeometry(0.205, 0.165, 0.46, 12)),
    shirtMat
  );
  torso.position.y = 0.37;
  torso.scale.set(1.15, 1, 0.78);
  torso.castShadow = true;
  body.add(torso);

  // Bahu membulat agar tidak patah kotak
  const shoulders = new THREE.Mesh(
    geo('human_shoulder_cap', () => new THREE.CapsuleGeometry(0.13, 0.30, 5, 10)),
    shirtMat
  );
  shoulders.rotation.z = Math.PI / 2;
  shoulders.position.set(0, 0.56, 0);
  shoulders.scale.set(0.95, 1, 1.02);
  shoulders.castShadow = true;
  body.add(shoulders);

  // Kerah baju
  const collar = new THREE.Mesh(
    geo('human_collar', () => new THREE.TorusGeometry(0.095, 0.024, 6, 12)),
    stdMat(0xf8fafc, 0.75)
  );
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.60;
  body.add(collar);

  // Tali ID card untuk kasir
  if (lanyard) {
    const strap = new THREE.Mesh(
      geo('human_lanyard', () => new THREE.TorusGeometry(0.11, 0.012, 4, 12, Math.PI)),
      stdMat(0xfacc15, 0.6)
    );
    strap.position.set(0, 0.56, 0.145);
    strap.rotation.z = Math.PI;
    body.add(strap);
    const idCard = new THREE.Mesh(
      geo('human_idcard', () => new THREE.BoxGeometry(0.085, 0.11, 0.012)),
      stdMat(0xf8fafc, 0.4)
    );
    idCard.position.set(0, 0.41, 0.165);
    body.add(idCard);
  }

  // Celemek / apron melengkung rapi
  if (apronMat) {
    const apronFront = new THREE.Mesh(
      geo('human_apron', () => new THREE.CylinderGeometry(0.17, 0.185, 0.52, 10, 1, true, -0.78, 1.56)),
      apronMat
    );
    apronFront.position.set(0, 0.2, 0.015);
    apronFront.scale.set(1.18, 1, 0.92);
    body.add(apronFront);
    const apronBib = new THREE.Mesh(
      geo('human_apron_bib', () => new THREE.BoxGeometry(0.24, 0.22, 0.028)),
      apronMat
    );
    apronBib.position.set(0, 0.46, 0.155);
    body.add(apronBib);
    const pocket = new THREE.Mesh(
      geo('human_apron_pocket', () => new THREE.BoxGeometry(0.16, 0.11, 0.022)),
      stdMat(0x1f2937, 0.8)
    );
    pocket.position.set(0, 0.22, 0.175);
    body.add(pocket);
  }

  // Leher
  const neck = new THREE.Mesh(
    geo('human_neck', () => new THREE.CylinderGeometry(0.072, 0.082, 0.12, 10)),
    skinMat
  );
  neck.position.y = 0.66;
  body.add(neck);

  // Grup Kepala (bisa menoleh halus)
  const headGroup = new THREE.Group();
  headGroup.position.y = 0.86;
  body.add(headGroup);

  const headSphere = new THREE.Mesh(
    geo('human_head', () => new THREE.SphereGeometry(0.195, 16, 14)),
    skinMat
  );
  headSphere.scale.set(0.95, 1.04, 0.98);
  headSphere.castShadow = true;
  headGroup.add(headSphere);

  // Panel wajah melengkung menempel di bagian depan kepala
  const facePanel = new THREE.Mesh(
    geo('human_face_patch', () => new THREE.SphereGeometry(0.197, 14, 12, Math.PI * 0.18, Math.PI * 0.64, Math.PI * 0.22, Math.PI * 0.56)),
    faceMat
  );
  // Orientasi sphere UV: phi=0.5*PI sudah menghadap +Z (sejajar hidung & mata)
  facePanel.rotation.y = 0;
  facePanel.scale.set(0.96, 1.04, 0.99);
  headGroup.add(facePanel);

  // Hidung kecil natural
  const nose = new THREE.Mesh(
    geo('human_nose', () => new THREE.SphereGeometry(0.024, 6, 6)),
    skinMat
  );
  nose.position.set(0, -0.012, 0.192);
  headGroup.add(nose);

  // Telinga kiri & kanan
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(
      geo('human_ear', () => new THREE.SphereGeometry(0.042, 6, 6)),
      skinMat
    );
    ear.position.set(sx * 0.185, 0.0, -0.01);
    ear.scale.set(0.55, 1.0, 0.78);
    headGroup.add(ear);
  }

  // Kacamata stylish (opsional)
  if (glasses) {
    const frameMat = stdMat(0x0f172a, 0.3, 0.5);
    const lensMat = stdMat(0x38bdf8, 0.15, 0.6, 0x0284c7, 0.18);
    for (const sx of [-0.065, 0.065]) {
      const rim = new THREE.Mesh(
        geo('human_glasses_rim', () => new THREE.TorusGeometry(0.046, 0.008, 6, 12)),
        frameMat
      );
      rim.position.set(sx, 0.025, 0.19);
      headGroup.add(rim);
      const lens = new THREE.Mesh(
        geo('human_glasses_lens', () => new THREE.CircleGeometry(0.042, 10)),
        lensMat
      );
      lens.position.set(sx, 0.025, 0.188);
      headGroup.add(lens);
    }
    const bridge = new THREE.Mesh(
      geo('human_glasses_bridge', () => new THREE.BoxGeometry(0.045, 0.01, 0.01)),
      frameMat
    );
    bridge.position.set(0, 0.025, 0.193);
    headGroup.add(bridge);
  }

  // Rambut / Hijab / Topi / Helm
  if (hatType === 'hijab') {
    const hMat = stdMat(hatColor, 0.82);
    const hood = new THREE.Mesh(
      geo('human_hijab_hood', () => new THREE.SphereGeometry(0.215, 14, 12)),
      hMat
    );
    hood.position.set(0, 0.02, -0.025);
    hood.scale.set(1.0, 1.04, 1.04);
    headGroup.add(hood);
    const drape = new THREE.Mesh(
      geo('human_hijab_drape', () => new THREE.CylinderGeometry(0.16, 0.24, 0.34, 12)),
      hMat
    );
    drape.position.set(0, -0.22, -0.02);
    headGroup.add(drape);
  } else {
    if (hairStyle !== 'none') {
      const hairCap = new THREE.Mesh(
        geo('human_hair_cap', () => new THREE.SphereGeometry(0.205, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56)),
        hairMat
      );
      hairCap.position.set(0, 0.025, -0.02);
      hairCap.scale.set(0.98, 1.03, 1.0);
      headGroup.add(hairCap);
      const hairBack = new THREE.Mesh(
        geo('human_hair_back', () => new THREE.SphereGeometry(0.165, 10, 8)),
        hairMat
      );
      hairBack.position.set(0, -0.01, -0.075);
      headGroup.add(hairBack);
      if (hairStyle === 'long') {
        const longTail = new THREE.Mesh(
          geo('human_hair_long', () => new THREE.CapsuleGeometry(0.12, 0.24, 4, 8)),
          hairMat
        );
        longTail.position.set(0, -0.14, -0.14);
        headGroup.add(longTail);
      }
    }

    if (hatType === 'cap') {
      const cMat = new THREE.MeshStandardMaterial({ color: hatColor, roughness: 0.65 });
      const crown = new THREE.Mesh(
        geo('human_cap_crown', () => new THREE.SphereGeometry(0.21, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.52)),
        cMat
      );
      crown.position.set(0, 0.06, 0);
      crown.scale.set(1.0, 0.9, 1.05);
      headGroup.add(crown);
      const brim = new THREE.Mesh(
        geo('human_cap_brim', () => new THREE.CylinderGeometry(0.2, 0.22, 0.028, 12, 1, false, -0.95, 1.9)),
        cMat
      );
      brim.position.set(0, 0.065, 0.13);
      brim.rotation.x = 0.08;
      headGroup.add(brim);
    } else if (hatType === 'chef') {
      const white = stdMat(0xf8fafc, 0.72);
      const band = new THREE.Mesh(
        geo('human_chef_band', () => new THREE.CylinderGeometry(0.2, 0.195, 0.12, 14)),
        white
      );
      band.position.y = 0.17;
      headGroup.add(band);
      const puff = new THREE.Mesh(
        geo('human_chef_puff', () => new THREE.SphereGeometry(0.23, 14, 10)),
        white
      );
      puff.position.y = 0.30;
      puff.scale.set(1.05, 0.72, 1.05);
      headGroup.add(puff);
    } else if (hatType === 'helmet') {
      const hMat = new THREE.MeshStandardMaterial({ color: hatColor, roughness: 0.22, metalness: 0.25 });
      const shell = new THREE.Mesh(
        geo('human_helmet', () => new THREE.SphereGeometry(0.235, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.66)),
        hMat
      );
      shell.position.set(0, 0.03, -0.01);
      headGroup.add(shell);
      const visor = new THREE.Mesh(
        geo('human_helmet_visor', () => new THREE.CylinderGeometry(0.242, 0.242, 0.11, 12, 1, true, -0.92, 1.84)),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1, metalness: 0.7, transparent: true, opacity: 0.72 })
      );
      visor.position.set(0, 0.03, 0.01);
      headGroup.add(visor);
    } else if (hatType === 'peci') {
      const pMat = stdMat(hatColor, 0.85);
      const peci = new THREE.Mesh(
        geo('human_peci', () => new THREE.CylinderGeometry(0.185, 0.195, 0.13, 14)),
        pMat
      );
      peci.position.set(0, 0.155, -0.005);
      peci.scale.set(0.95, 1, 1.06);
      headGroup.add(peci);
    }
  }

  // === LENGAN ARTIKULASI (BAHU -> LENGAN ATAS -> SIKU -> LENGAN BAWAH -> TANGAN) ===
  const buildArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.28, 0.55, 0);

    const upper = new THREE.Mesh(
      geo('human_upper_arm', () => new THREE.CapsuleGeometry(0.068, 0.21, 5, 8)),
      shirtMat
    );
    upper.position.y = -0.14;
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.y = -0.27;
    shoulder.add(elbow);

    const forearm = new THREE.Mesh(
      geo('human_forearm', () => new THREE.CapsuleGeometry(0.056, 0.19, 5, 8)),
      skinMat
    );
    forearm.position.y = -0.13;
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Mesh(
      geo('human_hand', () => new THREE.SphereGeometry(0.058, 8, 8)),
      skinMat
    );
    hand.position.y = -0.27;
    hand.scale.set(0.88, 1.08, 0.72);
    elbow.add(hand);

    body.add(shoulder);
    return { shoulder, elbow, hand };
  };

  const leftArmObj = buildArm(-1);
  const rightArmObj = buildArm(1);

  // Properti tangan sesuai profesi
  if (prop === 'spatula') {
    const handle = new THREE.Mesh(
      geo('prop_spatula_h', () => new THREE.CylinderGeometry(0.016, 0.018, 0.34, 6)),
      stdMat(0x78350f, 0.65)
    );
    handle.position.set(0, -0.32, 0.15);
    handle.rotation.x = Math.PI / 2 - 0.18;
    rightArmObj.elbow.add(handle);
    const blade = new THREE.Mesh(
      geo('prop_spatula_b', () => new THREE.BoxGeometry(0.095, 0.012, 0.12)),
      stdMat(0xe2e8f0, 0.28, 0.85)
    );
    blade.position.set(0, -0.35, 0.34);
    rightArmObj.elbow.add(blade);
  } else if (prop === 'broom') {
    const broomGroup = new THREE.Group();
    broomGroup.position.set(0, -0.27, 0.04);
    broomGroup.rotation.x = 0.34;
    const pole = new THREE.Mesh(
      geo('prop_broom_pole', () => new THREE.CylinderGeometry(0.017, 0.017, 1.12, 8)),
      stdMat(0x92400e, 0.7)
    );
    pole.position.set(0, -0.32, 0);
    broomGroup.add(pole);
    const ferrule = new THREE.Mesh(
      geo('prop_broom_collar', () => new THREE.CylinderGeometry(0.032, 0.048, 0.08, 8)),
      stdMat(0x334155, 0.55)
    );
    ferrule.position.set(0, -0.84, 0);
    broomGroup.add(ferrule);
    const bristles = new THREE.Mesh(
      geo('prop_broom_head', () => new THREE.ConeGeometry(0.145, 0.24, 10)),
      stdMat(0xd97706, 0.92)
    );
    bristles.scale.set(1.35, 1.0, 0.55);
    bristles.position.set(0, -0.96, 0);
    broomGroup.add(bristles);
    rightArmObj.elbow.add(broomGroup);
  } else if (prop === 'phone') {
    const phone = new THREE.Mesh(
      geo('prop_phone', () => new THREE.BoxGeometry(0.08, 0.14, 0.016)),
      stdMat(0x0f172a, 0.25, 0.6, 0x38bdf8, 0.35)
    );
    phone.position.set(0, -0.29, 0.06);
    rightArmObj.elbow.add(phone);
  } else if (prop === 'camera') {
    const cam = new THREE.Mesh(
      geo('prop_cam', () => new THREE.BoxGeometry(0.14, 0.1, 0.09)),
      stdMat(0x18181b, 0.35, 0.5)
    );
    cam.position.set(0, -0.29, 0.1);
    rightArmObj.elbow.add(cam);
    const lens = new THREE.Mesh(
      geo('prop_cam_lens', () => new THREE.CylinderGeometry(0.036, 0.036, 0.06, 10)),
      stdMat(0x38bdf8, 0.1, 0.8)
    );
    lens.rotation.x = Math.PI / 2;
    lens.position.set(0, -0.29, 0.16);
    rightArmObj.elbow.add(lens);
  } else if (prop === 'pitcher') {
    const pot = new THREE.Mesh(
      geo('prop_pitcher', () => new THREE.CylinderGeometry(0.055, 0.072, 0.14, 10)),
      stdMat(0xe2e8f0, 0.2, 0.9)
    );
    pot.position.set(0, -0.3, 0.08);
    rightArmObj.elbow.add(pot);
  }

  // === KAKI ARTIKULASI (PAHA -> LUTUT -> BETIS -> SEPATU) ===
  const buildLeg = (side) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.115, 0.78, 0);

    const thigh = new THREE.Mesh(
      geo('human_thigh', () => new THREE.CapsuleGeometry(0.082, 0.26, 5, 8)),
      pantsMat
    );
    thigh.position.y = -0.19;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.y = -0.38;
    hip.add(knee);

    const calf = new THREE.Mesh(
      geo('human_calf', () => new THREE.CapsuleGeometry(0.068, 0.25, 5, 8)),
      pantsMat
    );
    calf.position.y = -0.18;
    calf.castShadow = true;
    knee.add(calf);

    const shoe = new THREE.Mesh(
      geo('human_shoe', () => new THREE.CapsuleGeometry(0.066, 0.11, 5, 8)),
      shoeMat
    );
    shoe.rotation.x = Math.PI / 2;
    shoe.position.set(0, -0.34, 0.055);
    shoe.scale.set(0.95, 1.0, 0.78);
    shoe.castShadow = true;
    knee.add(shoe);

    group.add(hip);
    return { hip, knee };
  };

  const leftLegObj = buildLeg(-1);
  const rightLegObj = buildLeg(1);

  if (scale !== 1.0) group.scale.setScalar(scale);

  return {
    group,
    body,
    headGroup,
    torso,
    leftArm: leftArmObj.shoulder,
    rightArm: rightArmObj.shoulder,
    leftElbow: leftArmObj.elbow,
    rightElbow: rightArmObj.elbow,
    leftLeg: leftLegObj.hip,
    rightLeg: rightLegObj.hip,
    leftKnee: leftLegObj.knee,
    rightKnee: rightLegObj.knee,
    faceMat,
    skinMat,
    shirtMat,
    pantsMat,
    apronMat,
    skinHex,
    hairHex,
    expression,
  };
}

// Helper animasi ekspresi wajah
export function applyFaceExpression(mesh, expr) {
  if (!mesh || mesh.expression === expr) return;
  mesh.expression = expr;
  mesh.faceMat.map = getFaceTexture(mesh.skinHex, expr, mesh.hairHex);
  mesh.faceMat.needsUpdate = true;
}

// === RODA BERELLIPSE/VELG UNTUK MOTOR & MOBIL ===
function createWheel(radius, width, rimColor = 0xe2e8f0) {
  const wheel = new THREE.Group();
  const tire = new THREE.Mesh(
    geo(`tire_${radius}_${width}`, () => new THREE.TorusGeometry(radius * 0.76, radius * 0.26, 8, 18)),
    stdMat(0x111827, 0.88, 0.05)
  );
  tire.scale.set(1, 1, (width / (radius * 0.52)));
  tire.castShadow = true;
  wheel.add(tire);

  const rim = new THREE.Mesh(
    geo(`rim_${radius}`, () => new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width * 0.52, 12)),
    stdMat(rimColor, 0.28, 0.82)
  );
  rim.rotation.x = Math.PI / 2;
  wheel.add(rim);

  // Palang velg agar putaran roda terlihat jelas
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(
      geo(`spoke_${radius}`, () => new THREE.BoxGeometry(radius * 1.02, 0.032, width * 0.62)),
      stdMat(0x475569, 0.35, 0.75)
    );
    spoke.rotation.z = (i * Math.PI) / 3;
    wheel.add(spoke);
  }
  return wheel;
}

// === MODEL MOTOR SKUTIK REALISTIS (MENGHADAP +X) ===
export function createRealisticMotor(opts = {}) {
  const {
    bodyColor = 0xdc2626,
    accentColor = 0x1e293b,
    withRider = false,
    riderJacket = 0x1e293b,
    helmetColor = 0xf8fafc,
    isOjol = false,
    isPlayerBike = false,
  } = opts;

  const group = new THREE.Group();
  const bodyMat = isPlayerBike
    ? new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.28, metalness: 0.32 })
    : stdMat(bodyColor, 0.28, 0.32);
  const darkMat = stdMat(accentColor, 0.65, 0.15);
  const chromeMat = stdMat(0xe2e8f0, 0.2, 0.88);
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 0.9,
  });
  const tailMat = stdMat(0xef4444, 0.3, 0.1, 0xdc2626, 0.65);

  const wheels = [];
  // Roda belakang & depan (sepanjang sumbu X, hadap +X)
  const backWheel = createWheel(0.27, 0.12, 0xcbd5e1);
  backWheel.position.set(-0.56, 0.27, 0);
  const frontWheel = createWheel(0.27, 0.11, 0xcbd5e1);
  frontWheel.position.set(0.58, 0.27, 0);
  group.add(backWheel, frontWheel);
  wheels.push(backWheel, frontWheel);

  // Shock/Fork depan
  for (const sz of [-0.075, 0.075]) {
    const fork = new THREE.Mesh(
      geo('moto_fork', () => new THREE.CylinderGeometry(0.022, 0.02, 0.56, 8)),
      chromeMat
    );
    fork.position.set(0.49, 0.50, sz);
    fork.rotation.z = 0.28;
    group.add(fork);
  }

  // Spakbor depan
  const frontFender = new THREE.Mesh(
    geo('moto_fender', () => new THREE.CylinderGeometry(0.30, 0.30, 0.16, 12, 1, true, -0.7, 1.4)),
    bodyMat
  );
  frontFender.rotation.x = Math.PI / 2;
  frontFender.position.set(0.58, 0.28, 0);
  group.add(frontFender);

  // Dek kaki bawah (footboard skutik)
  const footboard = new THREE.Mesh(
    geo('moto_footboard', () => new THREE.BoxGeometry(0.58, 0.12, 0.38)),
    darkMat
  );
  footboard.position.set(0.02, 0.34, 0);
  footboard.castShadow = true;
  group.add(footboard);

  // Bodi belakang melengkung
  const rearBody = new THREE.Mesh(
    geo('moto_rear', () => new THREE.CapsuleGeometry(0.19, 0.44, 6, 12)),
    bodyMat
  );
  rearBody.rotation.z = Math.PI / 2 - 0.12;
  rearBody.position.set(-0.38, 0.56, 0);
  rearBody.scale.set(0.95, 1.0, 1.05);
  rearBody.castShadow = true;
  group.add(rearBody);

  // Tameng depan (front fairing)
  const frontFairing = new THREE.Mesh(
    geo('moto_fairing', () => new THREE.CapsuleGeometry(0.175, 0.36, 6, 12)),
    bodyMat
  );
  frontFairing.rotation.z = 0.32;
  frontFairing.position.set(0.38, 0.65, 0);
  frontFairing.scale.set(0.88, 1.0, 1.1);
  frontFairing.castShadow = true;
  group.add(frontFairing);

  // Jok empuk dua tingkat
  const seat = new THREE.Mesh(
    geo('moto_seat', () => new THREE.CapsuleGeometry(0.14, 0.48, 5, 10)),
    stdMat(0x18181b, 0.85)
  );
  seat.rotation.z = Math.PI / 2 + 0.05;
  seat.position.set(-0.28, 0.72, 0);
  seat.scale.set(0.6, 1.0, 1.08);
  group.add(seat);

  // Batok setang + lampu depan + speedometer + spion
  const cowl = new THREE.Mesh(
    geo('moto_cowl', () => new THREE.SphereGeometry(0.14, 10, 8)),
    bodyMat
  );
  cowl.position.set(0.36, 0.96, 0);
  cowl.scale.set(0.95, 0.82, 1.2);
  group.add(cowl);

  const headlamp = new THREE.Mesh(
    geo('moto_headlamp', () => new THREE.SphereGeometry(0.085, 8, 8)),
    headlightMat
  );
  headlamp.position.set(0.49, 0.94, 0);
  headlamp.scale.set(0.45, 0.75, 1.15);
  group.add(headlamp);

  // Setang kiri-kanan + grip + spion
  const bar = new THREE.Mesh(
    geo('moto_bar', () => new THREE.CylinderGeometry(0.018, 0.018, 0.68, 8)),
    chromeMat
  );
  bar.rotation.x = Math.PI / 2;
  bar.position.set(0.32, 0.96, 0);
  group.add(bar);

  for (const sz of [-0.32, 0.32]) {
    const grip = new THREE.Mesh(
      geo('moto_grip', () => new THREE.CylinderGeometry(0.026, 0.026, 0.14, 8)),
      darkMat
    );
    grip.rotation.x = Math.PI / 2;
    grip.position.set(0.32, 0.96, sz * 0.92);
    group.add(grip);

    const mirrorStem = new THREE.Mesh(
      geo('moto_mirror_stem', () => new THREE.CylinderGeometry(0.01, 0.01, 0.18, 6)),
      chromeMat
    );
    mirrorStem.position.set(0.34, 1.07, sz * 0.68);
    mirrorStem.rotation.x = sz > 0 ? -0.35 : 0.35;
    group.add(mirrorStem);

    const mirror = new THREE.Mesh(
      geo('moto_mirror', () => new THREE.BoxGeometry(0.04, 0.075, 0.11)),
      darkMat
    );
    mirror.position.set(0.34, 1.15, sz * 0.8);
    group.add(mirror);
  }

  // Lampu belakang & plat nomor
  const tail = new THREE.Mesh(
    geo('moto_tail', () => new THREE.BoxGeometry(0.05, 0.09, 0.22)),
    tailMat
  );
  tail.position.set(-0.74, 0.61, 0);
  group.add(tail);
  const plate = new THREE.Mesh(
    geo('moto_plate', () => new THREE.BoxGeometry(0.02, 0.1, 0.22)),
    stdMat(0x0f172a, 0.5)
  );
  plate.position.set(-0.77, 0.45, 0);
  group.add(plate);

  // Knalpot krom di samping kanan
  const exhaust = new THREE.Mesh(
    geo('moto_exhaust', () => new THREE.CylinderGeometry(0.045, 0.036, 0.54, 10)),
    chromeMat
  );
  exhaust.rotation.z = Math.PI / 2 - 0.16;
  exhaust.position.set(-0.46, 0.30, 0.17);
  group.add(exhaust);

  // Box pengantar makanan Ojol
  if (isOjol) {
    const box = new THREE.Mesh(
      geo('moto_ojol_box', () => new THREE.BoxGeometry(0.38, 0.34, 0.38)),
      stdMat(0x16a34a, 0.6)
    );
    box.position.set(-0.62, 0.96, 0);
    box.castShadow = true;
    group.add(box);
    const stripe = new THREE.Mesh(
      geo('moto_ojol_stripe', () => new THREE.BoxGeometry(0.39, 0.06, 0.39)),
      stdMat(0xfacc15, 0.5)
    );
    stripe.position.set(-0.62, 0.96, 0);
    group.add(stripe);
  }

  let rider = null;
  if (withRider) {
    rider = createRealisticHumanoid({
      shirtColor: isOjol ? 0x16a34a : riderJacket,
      pantsColor: 0x18181b,
      hatType: 'helmet',
      hatColor: isOjol ? 0x22c55e : helmetColor,
      hairStyle: 'none',
      scale: 0.88,
    });
    rider.group.rotation.y = Math.PI / 2;
    rider.group.position.set(-0.16, 0.18, 0);
    rider.body.position.y = 0.68;
    rider.leftLeg.rotation.x = -1.05;
    rider.rightLeg.rotation.x = -1.05;
    rider.leftKnee.rotation.x = 1.05;
    rider.rightKnee.rotation.x = 1.05;
    rider.leftArm.rotation.x = -0.95;
    rider.rightArm.rotation.x = -0.95;
    rider.leftElbow.rotation.x = -0.35;
    rider.rightElbow.rotation.x = -0.35;
    group.add(rider.group);
  }

  return { group, wheels, headlightMat, rider, bodyMat, darkMat };
}

// === MODEL MOBIL REALISTIS (MENGHADAP +X) ===
export function createRealisticCar(opts = {}) {
  const { bodyColor = 0xf59e0b, cabinColor = 0x1e293b } = opts;
  const group = new THREE.Group();

  const bodyMat = stdMat(bodyColor, 0.28, 0.36);
  const darkMat = stdMat(0x18181b, 0.72, 0.2);
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.12,
    metalness: 0.78,
    transparent: true,
    opacity: 0.84,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: 0.9,
  });
  const tailMat = stdMat(0xef4444, 0.25, 0.15, 0xdc2626, 0.7);

  // Roda 4 bervelg
  const wheels = [];
  const wheelPositions = [
    [-1.12, 0.32, 0.82],
    [1.12, 0.32, 0.82],
    [-1.12, 0.32, -0.82],
    [1.12, 0.32, -0.82],
  ];
  for (const [wx, wy, wz] of wheelPositions) {
    const w = createWheel(0.32, 0.2, 0xe2e8f0);
    w.position.set(wx, wy, wz);
    group.add(w);
    wheels.push(w);
  }

  // Sasis bawah & bodi utama
  const chassis = new THREE.Mesh(
    geo('car_chassis', () => new THREE.BoxGeometry(3.55, 0.22, 1.56)),
    darkMat
  );
  chassis.position.set(0, 0.38, 0);
  group.add(chassis);

  const lowerBody = new THREE.Mesh(
    geo('car_lower', () => new THREE.CapsuleGeometry(0.66, 2.35, 6, 12)),
    bodyMat
  );
  lowerBody.rotation.z = Math.PI / 2;
  lowerBody.position.set(0, 0.68, 0);
  lowerBody.scale.set(0.54, 1.0, 1.24);
  lowerBody.castShadow = true;
  lowerBody.receiveShadow = true;
  group.add(lowerBody);

  // Hood depan & bagasi belakang lebih tegas
  const hood = new THREE.Mesh(
    geo('car_hood', () => new THREE.BoxGeometry(1.15, 0.34, 1.52)),
    bodyMat
  );
  hood.position.set(1.12, 0.72, 0);
  hood.rotation.z = -0.1;
  hood.castShadow = true;
  group.add(hood);

  // Kabin atas aerodinamis
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-1.18, 0);
  roofShape.lineTo(-0.82, 0.56);
  roofShape.lineTo(0.45, 0.56);
  roofShape.lineTo(0.95, 0);
  roofShape.closePath();

  const cabin = new THREE.Mesh(
    geo('car_cabin_ext', () => {
      const g = new THREE.ExtrudeGeometry(roofShape, {
        depth: 1.38,
        bevelEnabled: true,
        bevelThickness: 0.06,
        bevelSize: 0.04,
        bevelSegments: 2,
      });
      g.center();
      return g;
    }),
    bodyMat
  );
  cabin.position.set(-0.14, 1.21, 0);
  cabin.castShadow = true;
  group.add(cabin);

  // Kaca depan, belakang & samping
  const sideGlass = new THREE.Mesh(
    geo('car_side_glass', () => new THREE.BoxGeometry(1.62, 0.42, 1.48)),
    glassMat
  );
  sideGlass.position.set(-0.16, 1.20, 0);
  group.add(sideGlass);

  const windshield = new THREE.Mesh(
    geo('car_windshield', () => new THREE.BoxGeometry(0.06, 0.54, 1.34)),
    glassMat
  );
  windshield.position.set(0.62, 1.18, 0);
  windshield.rotation.z = 0.74;
  group.add(windshield);

  const rearGlass = new THREE.Mesh(
    geo('car_rear_glass', () => new THREE.BoxGeometry(0.06, 0.50, 1.3)),
    glassMat
  );
  rearGlass.position.set(-1.05, 1.18, 0);
  rearGlass.rotation.z = -0.58;
  group.add(rearGlass);

  // Spion kiri-kanan
  for (const sz of [-0.88, 0.88]) {
    const mir = new THREE.Mesh(
      geo('car_mirror', () => new THREE.BoxGeometry(0.14, 0.09, 0.16)),
      stdMat(cabinColor, 0.35, 0.4)
    );
    mir.position.set(0.66, 0.98, sz);
    group.add(mir);
  }

  // Bumper depan, grille & lampu depan
  const frontBumper = new THREE.Mesh(
    geo('car_bumper', () => new THREE.BoxGeometry(0.22, 0.24, 1.62)),
    darkMat
  );
  frontBumper.position.set(1.76, 0.45, 0);
  group.add(frontBumper);

  const rearBumper = new THREE.Mesh(
    geo('car_bumper', () => new THREE.BoxGeometry(0.22, 0.24, 1.62)),
    darkMat
  );
  rearBumper.position.set(-1.76, 0.45, 0);
  group.add(rearBumper);

  const grille = new THREE.Mesh(
    geo('car_grille', () => new THREE.BoxGeometry(0.06, 0.16, 0.78)),
    stdMat(0x0f172a, 0.4, 0.65)
  );
  grille.position.set(1.76, 0.66, 0);
  group.add(grille);

  for (const sz of [-0.56, 0.56]) {
    const hl = new THREE.Mesh(
      geo('car_hl', () => new THREE.BoxGeometry(0.08, 0.16, 0.28)),
      headlightMat
    );
    hl.position.set(1.76, 0.71, sz);
    group.add(hl);

    const tl = new THREE.Mesh(
      geo('car_tl', () => new THREE.BoxGeometry(0.08, 0.16, 0.32)),
      tailMat
    );
    tl.position.set(-1.76, 0.72, sz);
    group.add(tl);
  }

  return { group, wheels, headlightMat };
}

// === PERALATAN WARKOP DETAIL (TV NOBAR, RADIO, MESIN KOPI, BLENDER, RICE COOKER) ===
export function createDetailedEspressoMachine(accentColor = 0xdc2626) {
  const g = new THREE.Group();
  const bodyMat = stdMat(accentColor, 0.26, 0.6);
  const chrome = stdMat(0xe2e8f0, 0.18, 0.9);
  const dark = stdMat(0x18181b, 0.55, 0.35);

  // Base drip tray
  const base = new THREE.Mesh(geo('esp_base', () => new THREE.BoxGeometry(0.86, 0.1, 0.62)), dark);
  base.position.y = 0.05;
  g.add(base);
  const grate = new THREE.Mesh(geo('esp_grate', () => new THREE.BoxGeometry(0.78, 0.02, 0.24)), chrome);
  grate.position.set(0, 0.11, 0.17);
  g.add(grate);

  // Back tower + side chrome panels
  const body = new THREE.Mesh(geo('esp_body', () => new THREE.BoxGeometry(0.82, 0.52, 0.42)), bodyMat);
  body.position.set(0, 0.36, -0.08);
  body.castShadow = true;
  g.add(body);
  const head = new THREE.Mesh(geo('esp_head', () => new THREE.BoxGeometry(0.82, 0.14, 0.54)), chrome);
  head.position.set(0, 0.58, 0.0);
  g.add(head);

  // Dual group head & portafilter handles
  for (const gx of [-0.2, 0.2]) {
    const gh = new THREE.Mesh(geo('esp_gh', () => new THREE.CylinderGeometry(0.068, 0.068, 0.08, 12)), chrome);
    gh.position.set(gx, 0.48, 0.18);
    g.add(gh);
    const handle = new THREE.Mesh(geo('esp_handle', () => new THREE.CylinderGeometry(0.018, 0.022, 0.22, 8)), dark);
    handle.rotation.x = Math.PI / 2 - 0.15;
    handle.position.set(gx, 0.44, 0.30);
    g.add(handle);
    // Cangkir espresso di bawahnya
    const cup = new THREE.Mesh(geo('esp_cup', () => new THREE.CylinderGeometry(0.048, 0.036, 0.08, 10)), stdMat(0xf8fafc, 0.35));
    cup.position.set(gx, 0.16, 0.18);
    g.add(cup);
  }
  // Steam wand
  const wand = new THREE.Mesh(geo('esp_wand', () => new THREE.CylinderGeometry(0.01, 0.01, 0.26, 6)), chrome);
  wand.position.set(0.36, 0.38, 0.2);
  wand.rotation.x = 0.2;
  g.add(wand);
  // Gauge tekanan
  const gauge = new THREE.Mesh(geo('esp_gauge', () => new THREE.CylinderGeometry(0.05, 0.05, 0.03, 12)), stdMat(0xfef9c3, 0.25));
  gauge.rotation.x = Math.PI / 2;
  gauge.position.set(0, 0.46, 0.14);
  g.add(gauge);
  // Cangkir tumpuk di atas mesin
  for (const cx of [-0.24, 0, 0.24]) {
    const topCup = new THREE.Mesh(geo('esp_topcup', () => new THREE.CylinderGeometry(0.05, 0.04, 0.08, 8)), stdMat(0xfef3c7, 0.4));
    topCup.position.set(cx, 0.69, -0.06);
    g.add(topCup);
  }
  return g;
}

export function createBlenderAndCooker() {
  const g = new THREE.Group();
  // Rice Cooker stainless
  const rc = new THREE.Mesh(geo('rc_body', () => new THREE.CylinderGeometry(0.18, 0.19, 0.28, 14)), stdMat(0xf8fafc, 0.35, 0.3));
  rc.position.set(-0.22, 0.14, 0);
  g.add(rc);
  const rcLid = new THREE.Mesh(geo('rc_lid', () => new THREE.SphereGeometry(0.18, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2)), stdMat(0xdc2626, 0.32));
  rcLid.position.set(-0.22, 0.27, 0);
  g.add(rcLid);

  // Blender kaca
  const bBase = new THREE.Mesh(geo('bl_base', () => new THREE.CylinderGeometry(0.095, 0.115, 0.14, 12)), stdMat(0x0f172a, 0.4, 0.35));
  bBase.position.set(0.24, 0.07, 0);
  g.add(bBase);
  const bJar = new THREE.Mesh(
    geo('bl_jar', () => new THREE.CylinderGeometry(0.1, 0.078, 0.26, 12)),
    new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.15, transparent: true, opacity: 0.58 })
  );
  bJar.position.set(0.24, 0.26, 0);
  g.add(bJar);
  const bLid = new THREE.Mesh(geo('bl_lid', () => new THREE.CylinderGeometry(0.105, 0.105, 0.04, 12)), stdMat(0x1e293b, 0.6));
  bLid.position.set(0.24, 0.40, 0);
  g.add(bLid);
  return g;
}

export function createNobarTV(isOn = true) {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(geo('tv_frame', () => new THREE.BoxGeometry(2.35, 1.32, 0.1)), stdMat(0x0f172a, 0.35, 0.5));
  g.add(frame);

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');
  if (isOn) {
    const grd = ctx.createLinearGradient(0, 0, 0, 144);
    grd.addColorStop(0, '#0c4a6e');
    grd.addColorStop(0.45, '#15803d');
    grd.addColorStop(1, '#166534');
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, 256, 144);
    // Garis lapangan nobar bola
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 3;
    ctx.strokeRect(20, 48, 216, 80);
    ctx.beginPath();
    ctx.arc(128, 88, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(10, 8, 122, 26);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('LIVE NOBAR 2 - 1', 18, 26);
  } else {
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, 256, 144);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const screenMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: isOn ? 0x22c55e : 0x000000,
    emissiveIntensity: isOn ? 0.35 : 0,
    roughness: 0.2,
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(2.18, 1.16), screenMat);
  screen.position.z = 0.056;
  g.add(screen);
  return { group: g, screenMat };
}

export function createVintageRadio(isOn = true) {
  const g = new THREE.Group();
  const wood = new THREE.Mesh(geo('radio_box', () => new THREE.BoxGeometry(0.56, 0.32, 0.26)), stdMat(0x78350f, 0.6));
  wood.position.y = 0.16;
  g.add(wood);
  const grille = new THREE.Mesh(geo('radio_grill', () => new THREE.BoxGeometry(0.28, 0.22, 0.04)), stdMat(0xd6d3d1, 0.78));
  grille.position.set(-0.1, 0.16, 0.12);
  g.add(grille);
  const dial = new THREE.Mesh(
    geo('radio_dial', () => new THREE.BoxGeometry(0.18, 0.1, 0.04)),
    stdMat(isOn ? 0xfef08a : 0x334155, 0.3, 0.1, isOn ? 0xf59e0b : 0x000000, isOn ? 0.85 : 0)
  );
  dial.position.set(0.14, 0.2, 0.12);
  g.add(dial);
  const antenna = new THREE.Mesh(geo('radio_ant', () => new THREE.CylinderGeometry(0.006, 0.008, 0.45, 5)), stdMat(0xe2e8f0, 0.2, 0.9));
  antenna.position.set(0.22, 0.48, -0.05);
  antenna.rotation.z = -0.25;
  g.add(antenna);
  return g;
}

export function createStringLights(startX, endX, y, z, colorHex = 0xfef08a, emissiveHex = 0xf59e0b) {
  const g = new THREE.Group();
  const sX = Number.isFinite(startX) ? startX : -4;
  const eX = Number.isFinite(endX) ? endX : 4;
  const posY = Number.isFinite(y) ? y : 2.6;
  const posZ = Number.isFinite(z) ? z : 0;
  const len = Math.max(1.0, Math.min(32, Math.abs(eX - sX)));
  const midX = (sX + eX) / 2;
  const cable = new THREE.Mesh(
    new THREE.CylinderGeometry(0.014, 0.014, len, 5),
    stdMat(0x18181b, 0.85)
  );
  cable.rotation.z = Math.PI / 2;
  cable.position.set(midX, posY, posZ);
  g.add(cable);

  const count = Math.min(24, Math.max(4, Math.floor(len / 1.15)));
  const bulbMat = stdMat(colorHex, 0.25, 0.05, emissiveHex, 1.1);
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const bx = sX + (eX - sX) * t;
    const sag = Math.sin(t * Math.PI) * 0.22;
    const bulb = new THREE.Mesh(geo('string_bulb', () => new THREE.SphereGeometry(0.068, 7, 7)), bulbMat);
    bulb.position.set(bx, posY - 0.09 - sag, posZ);
    g.add(bulb);
  }
  return g;
}

export function createDirtyDishMesh() {
  const g = new THREE.Group();
  // Piring bekas & sisa makanan
  const plate = new THREE.Mesh(geo('dirty_plate', () => new THREE.CylinderGeometry(0.21, 0.14, 0.045, 12)), stdMat(0xd6d3d1, 0.65));
  plate.position.set(-0.14, 0.024, 0.03);
  g.add(plate);
  const stain = new THREE.Mesh(geo('dirty_stain', () => new THREE.CylinderGeometry(0.11, 0.09, 0.018, 10)), stdMat(0x92400e, 0.9));
  stain.position.set(-0.14, 0.05, 0.03);
  g.add(stain);
  // Gelas kosong terguling
  const cup = new THREE.Mesh(geo('dirty_cup', () => new THREE.CylinderGeometry(0.06, 0.048, 0.15, 10)), stdMat(0xcbd5e1, 0.35, 0.1));
  cup.rotation.z = 1.25;
  cup.position.set(0.22, 0.055, -0.04);
  g.add(cup);
  // Tisu kusut
  const tissue = new THREE.Mesh(geo('dirty_tissue', () => new THREE.DodecahedronGeometry(0.055, 0)), stdMat(0xf8fafc, 0.95));
  tissue.position.set(0.06, 0.04, 0.18);
  g.add(tissue);
  return g;
}

export function createServedMealMesh(drinkColor = 0xd97706) {
  const g = new THREE.Group();
  // Mangkuk mie/bakso putih
  const bowl = new THREE.Mesh(geo('meal_bowl', () => new THREE.CylinderGeometry(0.19, 0.11, 0.11, 12)), stdMat(0xf8fafc, 0.32));
  bowl.position.set(-0.16, 0.055, 0.02);
  g.add(bowl);
  const broth = new THREE.Mesh(geo('meal_broth', () => new THREE.CylinderGeometry(0.17, 0.17, 0.016, 12)), stdMat(0xd97706, 0.35));
  broth.position.set(-0.16, 0.105, 0.02);
  g.add(broth);
  // Gelas minuman berwarna
  const cup = new THREE.Mesh(geo('meal_cup', () => new THREE.CylinderGeometry(0.072, 0.055, 0.2, 10)), stdMat(drinkColor, 0.25));
  cup.position.set(0.22, 0.10, -0.03);
  g.add(cup);
  const straw = new THREE.Mesh(geo('meal_straw', () => new THREE.CylinderGeometry(0.008, 0.008, 0.26, 6)), stdMat(0xef4444, 0.5));
  straw.position.set(0.24, 0.16, -0.03);
  straw.rotation.z = -0.18;
  g.add(straw);
  return g;
}

// === KUCING KAMPUNG LUCU WARKOP (RINGAN & ARTIKULASI EKOR/KEPALA) ===
export function createCatMesh(furColor = 0xf59e0b, bellyColor = 0xfef3c7) {
  const group = new THREE.Group();
  const furMat = stdMat(furColor, 0.85, 0.02);
  const bellyMat = stdMat(bellyColor, 0.9, 0.02);
  const noseMat = stdMat(0xf472b6, 0.5);
  const eyeMat = stdMat(0x111827, 0.2);

  const body = new THREE.Mesh(geo('cat_body', () => new THREE.CapsuleGeometry(0.11, 0.28, 4, 8)), furMat);
  body.rotation.x = Math.PI / 2;
  body.position.set(0, 0.2, 0);
  body.castShadow = true;
  group.add(body);

  const chest = new THREE.Mesh(geo('cat_chest', () => new THREE.SphereGeometry(0.085, 7, 7)), bellyMat);
  chest.position.set(0, 0.19, 0.16);
  group.add(chest);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.3, 0.22);
  const head = new THREE.Mesh(geo('cat_head', () => new THREE.SphereGeometry(0.115, 8, 8)), furMat);
  head.scale.set(1.06, 0.95, 1.0);
  headGroup.add(head);

  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(geo('cat_ear', () => new THREE.ConeGeometry(0.042, 0.08, 4)), furMat);
    ear.position.set(sx * 0.068, 0.1, 0.0);
    ear.rotation.z = -sx * 0.25;
    headGroup.add(ear);

    const eye = new THREE.Mesh(geo('cat_eye', () => new THREE.SphereGeometry(0.016, 6, 6)), eyeMat);
    eye.position.set(sx * 0.042, 0.02, 0.1);
    headGroup.add(eye);
  }
  const nose = new THREE.Mesh(geo('cat_nose', () => new THREE.SphereGeometry(0.014, 5, 5)), noseMat);
  nose.position.set(0, -0.01, 0.112);
  headGroup.add(nose);
  group.add(headGroup);

  const tailGroup = new THREE.Group();
  tailGroup.position.set(0, 0.24, -0.2);
  const tail = new THREE.Mesh(geo('cat_tail', () => new THREE.CapsuleGeometry(0.024, 0.24, 3, 6)), furMat);
  tail.position.set(0, 0.12, -0.06);
  tail.rotation.x = -0.45;
  tailGroup.add(tail);
  group.add(tailGroup);

  const pawOffsets = [[-0.06, 0.13], [0.06, 0.13], [-0.06, -0.13], [0.06, -0.13]];
  const paws = [];
  for (const [px, pz] of pawOffsets) {
    const paw = new THREE.Mesh(geo('cat_paw', () => new THREE.CylinderGeometry(0.028, 0.03, 0.14, 6)), bellyMat);
    paw.position.set(px, 0.07, pz);
    group.add(paw);
    paws.push(paw);
  }

  return { group, headGroup, tailGroup, paws, body };
}

// === MESIN CAPIT / ARCADE MINI KOIN ===
export function createArcadeMachine() {
  const group = new THREE.Group();
  const baseMat = stdMat(0x1e1b4b, 0.45, 0.25);
  const trimMat = stdMat(0xf59e0b, 0.35, 0.45);
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.34,
    roughness: 0.1,
  });
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.85,
  });

  const base = new THREE.Mesh(geo('arc_base', () => new THREE.BoxGeometry(0.92, 0.86, 0.82)), baseMat);
  base.position.y = 0.43;
  base.castShadow = true;
  group.add(base);

  const topCap = new THREE.Mesh(geo('arc_top', () => new THREE.BoxGeometry(0.96, 0.26, 0.86)), trimMat);
  topCap.position.y = 1.88;
  group.add(topCap);

  const marquee = new THREE.Mesh(geo('arc_marq', () => new THREE.BoxGeometry(0.84, 0.18, 0.06)), screenMat);
  marquee.position.set(0, 1.88, 0.42);
  group.add(marquee);

  for (const sx of [-0.42, 0.42]) {
    for (const sz of [-0.36, 0.36]) {
      const post = new THREE.Mesh(geo('arc_post', () => new THREE.BoxGeometry(0.06, 0.9, 0.06)), trimMat);
      post.position.set(sx, 1.31, sz);
      group.add(post);
    }
  }
  const glassBox = new THREE.Mesh(geo('arc_glass', () => new THREE.BoxGeometry(0.8, 0.86, 0.72)), glassMat);
  glassBox.position.y = 1.31;
  group.add(glassBox);

  const plushColors = [0xf43f5e, 0xfacc15, 0x38bdf8, 0x4ade80];
  plushColors.forEach((col, i) => {
    const p = new THREE.Mesh(geo('arc_plush', () => new THREE.SphereGeometry(0.11, 7, 7)), stdMat(col, 0.8));
    p.position.set(-0.22 + (i % 2) * 0.44, 0.96, -0.14 + Math.floor(i / 2) * 0.28);
    group.add(p);
  });

  const panel = new THREE.Mesh(geo('arc_panel', () => new THREE.BoxGeometry(0.76, 0.12, 0.22)), trimMat);
  panel.position.set(0, 0.84, 0.46);
  group.add(panel);
  const stick = new THREE.Mesh(geo('arc_stick', () => new THREE.SphereGeometry(0.04, 6, 6)), stdMat(0xef4444, 0.3));
  stick.position.set(-0.18, 0.96, 0.46);
  group.add(stick);

  return { group, marqueeMat: screenMat };
}

// === BAK WASTAFEL CUCI PIRING STAINLESS ===
export function createDishSinkStation() {
  const group = new THREE.Group();
  const steelMat = stdMat(0xcbd5e1, 0.26, 0.72);
  const darkSteel = stdMat(0x475569, 0.38, 0.65);

  const body = new THREE.Mesh(geo('sink_body', () => new THREE.BoxGeometry(1.65, 0.86, 0.78)), steelMat);
  body.position.y = 0.43;
  body.castShadow = true;
  group.add(body);

  const basin = new THREE.Mesh(geo('sink_basin', () => new THREE.BoxGeometry(1.38, 0.08, 0.56)), darkSteel);
  basin.position.set(0, 0.87, 0);
  group.add(basin);

  const water = new THREE.Mesh(
    geo('sink_water', () => new THREE.BoxGeometry(1.26, 0.03, 0.46)),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.62, roughness: 0.12 })
  );
  water.position.set(0, 0.89, 0);
  group.add(water);

  const spoutBase = new THREE.Mesh(geo('sink_tap', () => new THREE.CylinderGeometry(0.03, 0.035, 0.32, 6)), steelMat);
  spoutBase.position.set(0, 1.04, -0.28);
  const spoutTop = new THREE.Mesh(geo('sink_tap2', () => new THREE.BoxGeometry(0.05, 0.05, 0.24)), steelMat);
  spoutTop.position.set(0, 1.2, -0.18);
  group.add(spoutBase, spoutTop);

  const stackGroup = new THREE.Group();
  stackGroup.position.set(-0.22, 0.92, 0);
  group.add(stackGroup);

  const plates = [];
  const plateGeo = geo('sink_plate', () => new THREE.CylinderGeometry(0.16, 0.12, 0.032, 10));
  const plateMatA = stdMat(0xe2e8f0, 0.4);
  const plateMatB = stdMat(0xcbd5e1, 0.4);
  for (let i = 0; i < 8; i++) {
    const plate = new THREE.Mesh(plateGeo, i % 2 === 0 ? plateMatA : plateMatB);
    plate.position.set((i % 3) * 0.02 - 0.02, i * 0.032 + 0.02, 0);
    plate.visible = false;
    stackGroup.add(plate);
    plates.push(plate);
  }

  return { group, stackGroup, water, plates };
}

// === SOFA KULIT MEWAH (VIP & LANTAI 2) ===
export function createPlushSofa(color = 0x7c2d12, trimColor = 0xfbbf24) {
  const g = new THREE.Group();
  const mat = stdMat(color, 0.76);
  const trim = stdMat(trimColor, 0.35, 0.6);

  const seat = new THREE.Mesh(geo('sofa_seat', () => new THREE.BoxGeometry(2.0, 0.38, 0.84)), mat);
  seat.position.y = 0.26;
  seat.castShadow = true;
  const back = new THREE.Mesh(geo('sofa_back', () => new THREE.BoxGeometry(2.0, 0.64, 0.2)), mat);
  back.position.set(0, 0.56, -0.34);
  const armL = new THREE.Mesh(geo('sofa_arm', () => new THREE.BoxGeometry(0.2, 0.5, 0.84)), mat);
  armL.position.set(-0.92, 0.42, 0);
  const armR = armL.clone();
  armR.position.x = 0.92;
  const baseTrim = new THREE.Mesh(geo('sofa_trim', () => new THREE.BoxGeometry(2.04, 0.07, 0.86)), trim);
  baseTrim.position.y = 0.07;
  g.add(seat, back, armL, armR, baseTrim);
  return g;
}

