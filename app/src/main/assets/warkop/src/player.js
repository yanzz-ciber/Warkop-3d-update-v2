// Karakter Pemain 3D Realistis (Non-Kotak): Artikulasi Siku/Lutut, Skin Kustom, Loncat,
// Lengan First-Person Melengkung, Nampan Saji, & Mode Mengendarai Motor Skutik.

import * as THREE from '../vendor/three.module.min.js';
import { createRealisticHumanoid, applyFaceExpression, stdMat } from './models.js';

export const PLAYER_SKINS = [
  {
    id: 'barista_klasik',
    name: 'Barista Klasik',
    shirt: 0x1e293b,
    apron: 0xb45309,
    pants: 0x334155,
    cap: 0x78350f,
    hatType: 'cap',
    skin: '#d8a373',
    hair: '#1e1b18',
    icon: '☕',
  },
  {
    id: 'juragan_batik',
    name: 'Juragan Batik',
    shirt: 0x7c2d12,
    apron: 0xf59e0b,
    pants: 0x1c1917,
    cap: 0x0f172a,
    hatType: 'peci',
    skin: '#cf9663',
    hair: '#111827',
    icon: '🇮🇩',
  },
  {
    id: 'anak_senja',
    name: 'Anak Kopi Senja',
    shirt: 0x0f766e,
    apron: 0xfef3c7,
    pants: 0x1e293b,
    cap: 0xd97706,
    hatType: 'cap',
    skin: '#e0af82',
    hair: '#3b2416',
    glasses: true,
    icon: '🧢',
  },
  {
    id: 'koki_nusantara',
    name: 'Koki Nusantara',
    shirt: 0xf8fafc,
    apron: 0xdc2626,
    pants: 0x1f2937,
    cap: 0xf8fafc,
    hatType: 'chef',
    skin: '#d8a373',
    hair: '#1e1b18',
    icon: '👨‍🍳',
  },
];

export class PlayerController {
  constructor(scene, initialSkinId = 'barista_klasik') {
    this.scene = scene;
    this.group = new THREE.Group();
    this.group.position.set(0, 0.16, -1.2);
    scene.add(this.group);

    this.speedWalk = 5.1;
    this.speedRun = 8.4;
    this.isRunning = false;
    this.state = 'idle'; // 'idle' | 'walk' | 'run' | 'cook' | 'serve' | 'pickup' | 'clean' | 'ride'
    this.expression = 'happy';
    this.skinId = initialSkinId;
    this.animTime = 0;
    this.isFirstPerson = false;

    // Fisika loncat responsif
    this.vy = 0;
    this.isGrounded = true;
    this.jumpForce = 7.4;
    this.gravity = 21.0;
    this._coyoteTimer = 0;
    this._jumpBufferTimer = 0;
    this._stepTime = 0;

    // Mode Mengendarai Motor Skutik
    this.isRidingBike = false;
    this.bikeRef = null;
    this.bikeSpeed = 0;
    this.bikeYaw = 0;
    this.bikeLean = 0;

    this.carriedOrder = null;

    this._buildCharacterMesh(initialSkinId);
    this._buildFirstPersonRig();
    this.applySkin(this.skinId);
  }

  _buildCharacterMesh(skinId) {
    if (this.human && this.human.group) {
      this.group.remove(this.human.group);
    }
    const skin = PLAYER_SKINS.find((s) => s.id === skinId) || PLAYER_SKINS[0];
    this.human = createRealisticHumanoid({
      skinHex: skin.skin,
      hairHex: skin.hair,
      shirtColor: skin.shirt,
      pantsColor: skin.pants,
      apronColor: skin.apron,
      hatType: skin.hatType || 'cap',
      hatColor: skin.cap,
      glasses: !!skin.glasses,
      expression: this.expression,
    });
    this.group.add(this.human.group);

    // Nampan saji 3D di depan dada
    this.tray = this._createCarryTrayMesh();
    this.tray.position.set(0, 0.25, 0.48);
    this.tray.visible = false;
    this.human.body.add(this.tray);

    // Alias referensi untuk kompatibilitas
    this.body = this.human.body;
    this.torso = this.human.torso;
    this.leftArm = this.human.leftArm;
    this.rightArm = this.human.rightArm;
    this.leftElbow = this.human.leftElbow;
    this.rightElbow = this.human.rightElbow;
    this.leftLeg = this.human.leftLeg;
    this.rightLeg = this.human.rightLeg;
    this.leftKnee = this.human.leftKnee;
    this.rightKnee = this.human.rightKnee;
    this.skinMat = this.human.skinMat;
    this.shirtMat = this.human.shirtMat;
    this.apronMat = this.human.apronMat;
    this.pantsMat = this.human.pantsMat;
    this.faceMat = this.human.faceMat;
  }

  _createCarryTrayMesh() {
    const g = new THREE.Group();
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.24, 0.036, 16),
      stdMat(0xe2e8f0, 0.28, 0.55)
    );
    g.add(plate);

    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.27, 0.014, 6, 18),
      stdMat(0xcbd5e1, 0.25, 0.7)
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.018;
    g.add(rim);

    const bowlRim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.08, 0.09, 14),
      stdMat(0xf8fafc, 0.3)
    );
    bowlRim.position.set(-0.08, 0.06, 0.01);
    g.add(bowlRim);

    const foodObj = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 10, 8),
      stdMat(0xf59e0b, 0.65)
    );
    foodObj.scale.set(1.0, 0.55, 1.0);
    foodObj.position.set(-0.08, 0.09, 0.01);
    g.add(foodObj);

    const cupObj = new THREE.Mesh(
      new THREE.CylinderGeometry(0.065, 0.052, 0.16, 12),
      stdMat(0x78350f, 0.45)
    );
    cupObj.position.set(0.12, 0.10, -0.02);
    g.add(cupObj);

    const cardObj = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.02, 0.24),
      stdMat(0x0ea5e9, 0.35, 0.2, 0x0284c7, 0.35)
    );
    cardObj.position.set(0, 0.035, 0);
    cardObj.visible = false;
    g.add(cardObj);

    g.userData = { foodObj, bowlRim, cupObj, cardObj };
    return g;
  }

  _buildFirstPersonRig() {
    this.fpRig = new THREE.Group();
    this.fpRig.visible = false;

    this.fpShirtMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 });
    this.fpSkinMat = new THREE.MeshStandardMaterial({ color: 0xd8a373, roughness: 0.68 });

    const buildArm = (side) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.32, -0.32, -0.42);
      arm.rotation.set(0.48, side * -0.18, side * -0.08);

      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.18, 5, 10), this.fpShirtMat);
      sleeve.rotation.x = Math.PI / 2;
      sleeve.position.set(0, 0, 0.08);
      arm.add(sleeve);

      const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.22, 5, 10), this.fpSkinMat);
      forearm.rotation.x = Math.PI / 2;
      forearm.position.set(0, 0, -0.14);
      arm.add(forearm);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 10), this.fpSkinMat);
      hand.scale.set(0.95, 0.78, 1.15);
      hand.position.set(0, 0.006, -0.30);
      arm.add(hand);

      return arm;
    };

    this.fpLeftArm = buildArm(-1);
    this.fpRightArm = buildArm(1);
    this.fpRig.add(this.fpLeftArm, this.fpRightArm);

    this.fpTray = this._createCarryTrayMesh();
    this.fpTray.scale.setScalar(0.88);
    this.fpTray.position.set(0, -0.22, -0.58);
    this.fpTray.rotation.x = 0.14;
    this.fpTray.visible = false;
    this.fpRig.add(this.fpTray);
  }

  attachFirstPersonToCamera(camera) {
    if (camera && this.fpRig.parent !== camera) {
      camera.add(this.fpRig);
    }
  }

  applySkin(skinId) {
    const skin = PLAYER_SKINS.find((s) => s.id === skinId) || PLAYER_SKINS[0];
    const changed = this.skinId !== skin.id;
    this.skinId = skin.id;
    if (changed) {
      this._buildCharacterMesh(skin.id);
    }
    if (this.fpShirtMat) this.fpShirtMat.color.setHex(skin.shirt);
    if (this.fpSkinMat) this.fpSkinMat.color.set(skin.skin);
    applyFaceExpression(this.human, this.expression);
  }

  setExpression(expr) {
    if (this.expression === expr) return;
    this.expression = expr;
    applyFaceExpression(this.human, expr);
  }

  setActionState(actionState) {
    this.state = actionState;
    if (actionState === 'cook' || actionState === 'clean') this.setExpression('cooking');
    else this.setExpression('happy');
  }

  setVisibleForFirstPerson(isFirstPerson) {
    this.isFirstPerson = isFirstPerson;
    this.group.visible = !isFirstPerson;
    this.fpRig.visible = isFirstPerson;
  }

  mountBike(bikeObj) {
    if (!bikeObj || !bikeObj.group) return false;
    this.isRidingBike = true;
    this.bikeRef = bikeObj;
    this.bikeSpeed = 0;
    this.bikeYaw = bikeObj.group.rotation.y; // motor faces +X at yaw=0
    this.bikeLean = 0;
    this.isGrounded = true;
    this.vy = 0;
    this.state = 'ride';
    this.group.position.set(bikeObj.group.position.x, bikeObj.group.position.y, bikeObj.group.position.z);
    this.group.rotation.y = this.bikeYaw + Math.PI / 2;
    this.setExpression('happy');
    return true;
  }

  dismountBike() {
    if (!this.isRidingBike) return false;
    const b = this.bikeRef;
    this.isRidingBike = false;
    this.bikeSpeed = 0;
    this.bikeLean = 0;
    if (b && b.group) {
      b.group.rotation.x = 0;
      const sideX = Math.sin(this.bikeYaw);
      const sideZ = Math.cos(this.bikeYaw);
      this.group.position.set(
        b.group.position.x + sideX * 1.15,
        b.group.position.y,
        b.group.position.z + sideZ * 1.15
      );
    }
    this.bikeRef = null;
    this.state = 'idle';
    this.human.group.rotation.set(0, 0, 0);
    this.human.group.position.set(0, 0, 0);
    this.human.body.position.y = 0.78;
    return true;
  }

  jump() {
    if (this.isRidingBike || this.state === 'cook') return false;
    if (this.isGrounded || this._coyoteTimer > 0) {
      this.vy = this.jumpForce;
      this.isGrounded = false;
      this._coyoteTimer = 0;
      this._jumpBufferTimer = 0;
      return true;
    }
    this._jumpBufferTimer = 0.16;
    return false;
  }

  _syncCarriedVisual(trayGroup) {
    const ord = this.carriedOrder;
    trayGroup.visible = !!ord && !this.isRidingBike;
    if (!ord || !trayGroup.userData) return;
    const isKuota = ord.items?.some((it) => it.station === 'konter_kuota');
    const hasDrink = ord.items?.some((it) => it.station === 'bar_kopi');
    const hasFood = ord.items?.some((it) => it.station === 'kompor' || it.station === 'etalase');
    const { foodObj, bowlRim, cupObj, cardObj } = trayGroup.userData;
    if (cardObj) cardObj.visible = !!isKuota;
    if (foodObj) foodObj.visible = !isKuota && (hasFood || !hasDrink);
    if (bowlRim) bowlRim.visible = !isKuota && (hasFood || !hasDrink);
    if (cupObj) cupObj.visible = !isKuota && (hasDrink || !hasFood);
  }

  _computeGroundHeight(px, pz, curY, stairInfo, floorHeightFn) {
    if (floorHeightFn) return floorHeightFn(px, pz, curY);
    if (!stairInfo) return 0;
    const onStairX = px >= stairInfo.minX && px <= stairInfo.maxX;
    const onStairZ = pz >= stairInfo.topZ && pz <= stairInfo.bottomZ;
    if (onStairX && onStairZ) {
      const t = Math.max(0, Math.min(1, (stairInfo.bottomZ - pz) / (stairInfo.bottomZ - stairInfo.topZ)));
      return stairInfo.baseY + t * (stairInfo.topY - stairInfo.baseY);
    }
    const inCutoutHole = px >= stairInfo.minX - 0.14 && pz >= stairInfo.topZ && pz <= stairInfo.bottomZ + 0.35;
    if (curY >= stairInfo.topY - 0.45 && !inCutoutHole) {
      return stairInfo.topY;
    }
    return 0;
  }

  update(dt, moveInput, cameraYaw, colliders, worldBounds, stairInfo = null, floorHeightFn = null) {
    this.animTime += dt;

    // Mode Berkendara Motor Skutik
    if (this.isRidingBike && this.bikeRef) {
      this._updateBike(dt, moveInput, worldBounds, colliders);
      this._animate(dt);
      this._animateFirstPerson(dt, Math.abs(this.bikeSpeed) > 0.5);
      return;
    }

    const inputMag = Math.hypot(moveInput.x, moveInput.y);
    const isMoving = inputMag > 0.08 && this.state !== 'cook';
    const currentFloor = stairInfo && this.group.position.y > (stairInfo.topY * 0.5 + 0.2) ? 1 : 0;

    if (isMoving) {
      this._stepTime += dt * (this.isRunning ? 1.55 : 1.0);
      const speed = this.isRunning ? this.speedRun : this.speedWalk;
      const forwardX = -Math.sin(cameraYaw);
      const forwardZ = -Math.cos(cameraYaw);
      const rightX = Math.cos(cameraYaw);
      const rightZ = -Math.sin(cameraYaw);

      let vx = rightX * moveInput.x + forwardX * -moveInput.y;
      let vz = rightZ * moveInput.x + forwardZ * -moveInput.y;
      const len = Math.hypot(vx, vz) || 1;
      vx = (vx / len) * speed * Math.min(1, inputMag);
      vz = (vz / len) * speed * Math.min(1, inputMag);

      const curX = this.group.position.x;
      const curZ = this.group.position.z;
      const curY = this.group.position.y;
      const activeBounds = currentFloor === 1 && stairInfo?.floor2Bounds ? stairInfo.floor2Bounds : worldBounds;

      const nextX = curX + vx * dt;
      if (!this._hitsCollider(nextX, curZ, curY, colliders, activeBounds, currentFloor, stairInfo)) {
        this.group.position.x = nextX;
      }
      const nextZ = curZ + vz * dt;
      if (!this._hitsCollider(this.group.position.x, nextZ, curY, colliders, activeBounds, currentFloor, stairInfo)) {
        this.group.position.z = nextZ;
      }

      const targetRot = Math.atan2(vx, vz);
      let diff = targetRot - this.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.group.rotation.y += diff * Math.min(1, dt * 13);

      this.state = this.isRunning ? 'run' : 'walk';
      this.setExpression(this.isRunning ? 'waiting' : 'happy');
    } else if (this.state === 'walk' || this.state === 'run') {
      this.state = 'idle';
      this.setExpression('happy');
    }

    // Fisika gravitasi, coyote time & jump buffer agar loncat selalu responsif saat berjalan
    if (this._jumpBufferTimer > 0) this._jumpBufferTimer = Math.max(0, this._jumpBufferTimer - dt);
    if (this.isGrounded) {
      this._coyoteTimer = 0.16;
    } else {
      this._coyoteTimer = Math.max(0, this._coyoteTimer - dt);
    }

    const px = this.group.position.x;
    const pz = this.group.position.z;
    const groundY = this._computeGroundHeight(px, pz, this.group.position.y, stairInfo, floorHeightFn);

    if (!this.isGrounded || this.group.position.y > groundY + 0.03) {
      this.vy -= this.gravity * dt;
      this.group.position.y += this.vy * dt;
      if (this.group.position.y <= groundY) {
        this.group.position.y = groundY;
        this.vy = 0;
        this.isGrounded = true;
        this._coyoteTimer = 0.16;
      } else {
        this.isGrounded = false;
      }
    } else {
      this.group.position.y = groundY;
      this.vy = 0;
      this.isGrounded = true;
      this._coyoteTimer = 0.16;
    }

    if (this.isGrounded && this._jumpBufferTimer > 0 && this.state !== 'cook') {
      this.vy = this.jumpForce;
      this.isGrounded = false;
      this._coyoteTimer = 0;
      this._jumpBufferTimer = 0;
    }

    this._animate(dt);
    this._animateFirstPerson(dt, isMoving);
  }

  _updateBike(dt, moveInput, worldBounds, colliders = []) {
    const b = this.bikeRef;
    const throttle = -moveInput.y; // maju = +1, mundur = -1
    const steer = -moveInput.x;    // kiri = +1, kanan = -1

    const maxSpeed = 14.5;
    const accel = 12.0;
    const brake = 16.0;

    if (throttle > 0.05) {
      this.bikeSpeed = Math.min(maxSpeed, this.bikeSpeed + accel * throttle * dt);
    } else if (throttle < -0.05) {
      this.bikeSpeed = Math.max(-5.2, this.bikeSpeed + brake * throttle * dt);
    } else {
      this.bikeSpeed *= Math.pow(0.16, dt);
      if (Math.abs(this.bikeSpeed) < 0.06) this.bikeSpeed = 0;
    }

    // Tetap bisa belok responsif saat mulai jalan atau mundur
    const absSpd = Math.abs(this.bikeSpeed);
    const steerScale = absSpd > 0.12 ? Math.min(1, absSpd / 2.1) : Math.abs(throttle) > 0.05 ? 0.35 : 0;
    const dirSign = this.bikeSpeed >= -0.08 ? 1 : -1;
    const turnRate = steer * 2.25 * steerScale * dirSign;
    this.bikeYaw += turnRate * dt;

    // Kemiringan realistis saat berbelok
    const targetLean = -steer * steerScale * dirSign * 0.24;
    this.bikeLean += (targetLean - this.bikeLean) * Math.min(1, dt * 8);

    const dx = Math.cos(this.bikeYaw) * this.bikeSpeed * dt;
    const dz = -Math.sin(this.bikeYaw) * this.bikeSpeed * dt;

    let nx = b.group.position.x + dx;
    let nz = b.group.position.z + dz;
    nx = Math.max(worldBounds.minX + 1.2, Math.min(worldBounds.maxX - 1.2, nx));
    nz = Math.max(worldBounds.minZ + 1.2, Math.min(worldBounds.maxZ - 1.2, nz));

    // Cegah motor masuk ke dalam bangunan utama warkop
    if (nx > -8.6 && nx < 8.6 && nz > -7.2 && nz < 4.5) {
      nx = b.group.position.x;
      nz = b.group.position.z;
      this.bikeSpeed *= -0.25;
    } else if (colliders && colliders.length > 0) {
      // Cegah motor menembus dinding cabang/bangunan lain
      const br = 0.52;
      for (const c of colliders) {
        if ((c.floor ?? 0) === 1) continue;
        if (nx + br > c.minX && nx - br < c.maxX && nz + br > c.minZ && nz - br < c.maxZ) {
          nx = b.group.position.x;
          nz = b.group.position.z;
          this.bikeSpeed *= -0.22;
          break;
        }
      }
    }

    const moved = Math.hypot(nx - b.group.position.x, nz - b.group.position.z);
    const bikeGroundY = nz >= 7.1 && nz <= 9.6 ? 0.15 : 0.0;
    b.group.position.set(nx, bikeGroundY, nz);
    b.group.rotation.y = this.bikeYaw;
    b.group.rotation.x = this.bikeLean;

    // Putar kedua roda motor sesuai jarak tempuh
    const wheelDir = this.bikeSpeed >= 0 ? -1 : 1;
    if (b.wheels) {
      for (const w of b.wheels) {
        w.rotation.z += wheelDir * (moved / 0.27);
      }
    }

    // Tempatkan pemain duduk di jok motor
    this.group.position.set(nx, bikeGroundY + 0.14, nz);
    this.group.rotation.y = this.bikeYaw + Math.PI / 2;
    this.human.group.position.set(0, 0.02, -0.15);
    this.human.group.rotation.z = this.bikeLean;
    this.state = 'ride';
  }

  _hitsCollider(x, z, y, colliders, bounds, currentFloor = 0, stairInfo = null) {
    if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) return true;
    const inStair =
      stairInfo &&
      x >= stairInfo.minX - 0.1 &&
      x <= stairInfo.maxX + 0.1 &&
      z >= stairInfo.topZ - 0.2 &&
      z <= stairInfo.bottomZ + 0.2;

    const r = 0.34;
    for (const c of colliders) {
      const cFloor = c.floor ?? 0;
      if (cFloor !== 'all' && cFloor !== currentFloor) continue;
      if (inStair && c.allowOnStair) continue;
      if (x + r > c.minX && x - r < c.maxX && z + r > c.minZ && z - r < c.maxZ) {
        return true;
      }
    }
    return false;
  }

  _animate(dt) {
    this._syncCarriedVisual(this.tray);
    const lerp = (a, b, t) => a + (b - a) * Math.min(1, t);

    if (this.state === 'ride') {
      this.human.body.position.y = 0.65;
      this.leftLeg.rotation.x = -1.05;
      this.rightLeg.rotation.x = -1.05;
      this.leftKnee.rotation.x = 1.05;
      this.rightKnee.rotation.x = 1.05;
      this.leftArm.rotation.x = -0.95;
      this.rightArm.rotation.x = -0.95;
      this.leftElbow.rotation.x = -0.35;
      this.rightElbow.rotation.x = -0.35;
      return;
    }

    this.human.group.position.set(0, 0, 0);
    this.human.group.rotation.z = lerp(this.human.group.rotation.z, 0, dt * 10);

    if (!this.isGrounded) {
      this.leftLeg.rotation.x = lerp(this.leftLeg.rotation.x, 0.45, dt * 12);
      this.rightLeg.rotation.x = lerp(this.rightLeg.rotation.x, -0.38, dt * 12);
      this.leftKnee.rotation.x = lerp(this.leftKnee.rotation.x, 0.55, dt * 12);
      this.rightKnee.rotation.x = lerp(this.rightKnee.rotation.x, 0.45, dt * 12);
      const armT = this.carriedOrder ? -1.05 : -0.8;
      this.leftArm.rotation.x = lerp(this.leftArm.rotation.x, armT, dt * 12);
      this.rightArm.rotation.x = lerp(this.rightArm.rotation.x, armT, dt * 12);
      this.leftElbow.rotation.x = lerp(this.leftElbow.rotation.x, -0.45, dt * 12);
      this.rightElbow.rotation.x = lerp(this.rightElbow.rotation.x, -0.45, dt * 12);
      return;
    }

    if (this.state === 'walk' || this.state === 'run') {
      const freq = this.state === 'run' ? 12.5 : 8.5;
      const amp = this.state === 'run' ? 0.72 : 0.48;
      const swing = Math.sin(this.animTime * freq) * amp;

      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
      this.leftKnee.rotation.x = Math.max(0, -swing * 0.85);
      this.rightKnee.rotation.x = Math.max(0, swing * 0.85);

      if (this.carriedOrder) {
        this.leftArm.rotation.x = lerp(this.leftArm.rotation.x, -0.82, dt * 10);
        this.rightArm.rotation.x = lerp(this.rightArm.rotation.x, -0.82, dt * 10);
        this.leftElbow.rotation.x = lerp(this.leftElbow.rotation.x, -0.78, dt * 10);
        this.rightElbow.rotation.x = lerp(this.rightElbow.rotation.x, -0.78, dt * 10);
      } else {
        this.leftArm.rotation.x = -swing * 0.75;
        this.rightArm.rotation.x = swing * 0.75;
        this.leftElbow.rotation.x = -Math.max(0.18, Math.abs(swing) * 0.55);
        this.rightElbow.rotation.x = -Math.max(0.18, Math.abs(swing) * 0.55);
      }
      this.body.position.y = 0.78 + Math.abs(Math.cos(this.animTime * freq)) * 0.04;
    } else if (this.state === 'cook') {
      this.leftLeg.rotation.x = lerp(this.leftLeg.rotation.x, 0, dt * 8);
      this.rightLeg.rotation.x = lerp(this.rightLeg.rotation.x, 0, dt * 8);
      this.leftKnee.rotation.x = lerp(this.leftKnee.rotation.x, 0, dt * 8);
      this.rightKnee.rotation.x = lerp(this.rightKnee.rotation.x, 0, dt * 8);
      this.rightArm.rotation.x = -0.85 + Math.sin(this.animTime * 11) * 0.25;
      this.rightElbow.rotation.x = -0.55 + Math.cos(this.animTime * 11) * 0.2;
      this.leftArm.rotation.x = -0.6 + Math.cos(this.animTime * 9) * 0.16;
      this.leftElbow.rotation.x = -0.45;
      this.body.position.y = 0.76 + Math.sin(this.animTime * 8) * 0.016;
    } else if (this.state === 'clean') {
      this.leftArm.rotation.x = -0.72 + Math.sin(this.animTime * 9) * 0.25;
      this.rightArm.rotation.x = -0.85 + Math.cos(this.animTime * 9) * 0.28;
      this.leftElbow.rotation.x = -0.42;
      this.rightElbow.rotation.x = -0.48;
      this.leftLeg.rotation.x = lerp(this.leftLeg.rotation.x, 0.1, dt * 8);
      this.rightLeg.rotation.x = lerp(this.rightLeg.rotation.x, -0.1, dt * 8);
      this.body.position.y = 0.74 + Math.sin(this.animTime * 9) * 0.02;
    } else if (this.state === 'serve' || this.state === 'pickup') {
      this.rightArm.rotation.x = lerp(this.rightArm.rotation.x, -1.05, dt * 14);
      this.leftArm.rotation.x = lerp(this.leftArm.rotation.x, -0.65, dt * 14);
      this.rightElbow.rotation.x = lerp(this.rightElbow.rotation.x, -0.3, dt * 14);
      this.leftElbow.rotation.x = lerp(this.leftElbow.rotation.x, -0.35, dt * 14);
    } else {
      this.leftLeg.rotation.x = lerp(this.leftLeg.rotation.x, 0, dt * 10);
      this.rightLeg.rotation.x = lerp(this.rightLeg.rotation.x, 0, dt * 10);
      this.leftKnee.rotation.x = lerp(this.leftKnee.rotation.x, 0, dt * 10);
      this.rightKnee.rotation.x = lerp(this.rightKnee.rotation.x, 0, dt * 10);
      const armRest = this.carriedOrder ? -0.82 : 0;
      const elbRest = this.carriedOrder ? -0.78 : -0.12;
      this.leftArm.rotation.x = lerp(this.leftArm.rotation.x, armRest, dt * 10);
      this.rightArm.rotation.x = lerp(this.rightArm.rotation.x, armRest, dt * 10);
      this.leftElbow.rotation.x = lerp(this.leftElbow.rotation.x, elbRest, dt * 10);
      this.rightElbow.rotation.x = lerp(this.rightElbow.rotation.x, elbRest, dt * 10);
      this.body.position.y = 0.78 + Math.sin(this.animTime * 2.2) * 0.012;
    }
  }

  _animateFirstPerson(dt, isMoving) {
    if (!this.isFirstPerson) return;
    this._syncCarriedVisual(this.fpTray);
    const carrying = !!this.carriedOrder && !this.isRidingBike;
    const bobX = isMoving ? Math.sin(this._stepTime * 8) * 0.018 : Math.sin(this.animTime * 1.8) * 0.004;
    const bobY = isMoving ? Math.abs(Math.cos(this._stepTime * 8)) * 0.022 : Math.sin(this.animTime * 2.2) * 0.006;
    const jumpOff = this.isGrounded ? 0 : Math.max(-0.06, Math.min(0.05, -this.vy * 0.008));

    if (this.state === 'ride') {
      this.fpLeftArm.position.set(-0.34, -0.34 + bobY * 0.3, -0.44);
      this.fpRightArm.position.set(0.34, -0.34 + bobY * 0.3, -0.44);
      this.fpLeftArm.rotation.set(0.28, -0.12, 0.05 + this.bikeLean * 0.5);
      this.fpRightArm.rotation.set(0.28, 0.12, -0.05 + this.bikeLean * 0.5);
    } else if (carrying) {
      this.fpLeftArm.position.set(-0.24 + bobX, -0.26 + bobY + jumpOff, -0.36);
      this.fpRightArm.position.set(0.24 + bobX, -0.26 + bobY + jumpOff, -0.36);
      this.fpLeftArm.rotation.set(0.26, -0.24, 0.04);
      this.fpRightArm.rotation.set(0.26, 0.24, -0.04);
      this.fpTray.position.set(bobX, -0.21 + bobY + jumpOff, -0.58);
      this.fpTray.rotation.set(0.14, 0, bobX * 0.8);
    } else if (this.state === 'cook' || this.state === 'clean') {
      const stir = Math.sin(this.animTime * 11) * 0.06;
      this.fpLeftArm.position.set(-0.3, -0.31, -0.4);
      this.fpRightArm.position.set(0.26 + stir, -0.27 + Math.cos(this.animTime * 11) * 0.03, -0.44);
      this.fpLeftArm.rotation.set(0.42, -0.22, 0.05);
      this.fpRightArm.rotation.set(0.32 + stir, 0.2, -0.05);
    } else if (this.state === 'serve' || this.state === 'pickup') {
      this.fpLeftArm.position.set(-0.29, -0.28, -0.46);
      this.fpRightArm.position.set(0.29, -0.26, -0.48);
      this.fpLeftArm.rotation.set(0.18, -0.18, 0.05);
      this.fpRightArm.rotation.set(0.15, 0.18, -0.05);
    } else {
      const walkSwing = isMoving ? Math.sin(this._stepTime * 8) * 0.04 : 0;
      this.fpLeftArm.position.set(-0.31 + bobX * 0.7, -0.32 + bobY + jumpOff, -0.4 + walkSwing);
      this.fpRightArm.position.set(0.31 + bobX * 0.7, -0.32 + bobY + jumpOff, -0.4 - walkSwing);
      this.fpLeftArm.rotation.set(0.46 + walkSwing * 1.4, -0.16, 0.08);
      this.fpRightArm.rotation.set(0.46 - walkSwing * 1.4, 0.16, -0.08);
    }
  }
}
