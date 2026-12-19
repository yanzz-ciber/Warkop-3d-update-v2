// Sistem Kamera 3D yang Halus dan Nyaman:
// Mendukung Third-Person Orbit dengan zoom in/out halus, mode chase mengikuti arah motor skutik
// (bisa digeser bebas & otomatis kembali sejajar setelah 4 detik), serta First-Person setinggi mata.

import * as THREE from '../vendor/three.module.min.js';

function wrapAngle(a) {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}

export class CameraController {
  constructor(camera) {
    this.camera = camera;
    this.mode = 'third_person'; // 'third_person' | 'first_person'
    this.yaw = 0.0;
    this.pitch = 0.48;
    this.targetYaw = 0.0;
    this.targetPitch = 0.48;

    this.distance = 8.2;
    this.targetDistance = 8.2;
    this.minDistance = 2.2;
    this.maxDistance = 16.0;

    this.sensMult = 1.0;

    // Timer auto-align kamera di belakang sekuter setelah 4 detik tidak digeser
    this.manualLookCooldown = 0;
    this.autoAlignDelay = 4.0;
    this.wasRiding = false;
    this.chasePitch = 0.30;

    this.currentPos = new THREE.Vector3(0, 5.2, 6.2);
    this.currentLook = new THREE.Vector3(0, 1.2, -1.5);
  }

  toggleMode() {
    this.mode = this.mode === 'third_person' ? 'first_person' : 'third_person';
    if (this.mode === 'first_person') {
      this.targetPitch = Math.max(-1.38, Math.min(1.38, this.targetPitch - 0.35));
    } else {
      this.targetPitch = 0.42;
    }
    return this.mode;
  }

  resetView(bikeState = null) {
    if (bikeState?.isRiding) {
      this.targetYaw = bikeState.bikeYaw - Math.PI / 2;
      this.targetPitch = this.mode === 'first_person' ? 0.0 : this.chasePitch;
      this.manualLookCooldown = 0;
    } else {
      this.targetYaw = 0.0;
      this.targetPitch = this.mode === 'first_person' ? 0.0 : 0.42;
    }
  }

  zoomBy(delta) {
    if (this.mode !== 'third_person') return this.targetDistance;
    this.targetDistance = Math.max(this.minDistance, Math.min(this.maxDistance, this.targetDistance + delta));
    return this.targetDistance;
  }

  zoomScale(factor) {
    if (this.mode !== 'third_person') return this.targetDistance;
    this.targetDistance = Math.max(this.minDistance, Math.min(this.maxDistance, this.targetDistance * factor));
    return this.targetDistance;
  }

  rotate(deltaX, deltaY) {
    const mult = this.sensMult || 1.0;
    const sens = (this.mode === 'first_person' ? 0.005 : 0.0058) * mult;
    // Geser kanan (deltaX > 0) -> kamera menoleh ke kanan (yaw mengecil)
    this.targetYaw -= deltaX * sens;
    if (this.mode === 'first_person') {
      // Geser atas (deltaY < 0) -> menoleh ke atas penuh hingga langit, geser bawah -> nunduk ke lantai
      this.targetPitch = Math.max(-1.38, Math.min(1.38, this.targetPitch - deltaY * 0.0052 * mult));
    } else {
      // Geser bawah (deltaY > 0) -> kamera naik hingga menengok lurus ke bawah;
      // Geser atas (deltaY < 0) -> kamera turun sejajar badan hingga menengok ke atas atap/langit
      this.targetPitch = Math.max(-0.45, Math.min(1.42, this.targetPitch + deltaY * 0.0055 * mult));
    }
    // Saat sedang mengendarai sekuter, tahan auto-align selama 4 detik setelah geser manual
    if (this.wasRiding) {
      this.manualLookCooldown = this.autoAlignDelay;
    }
  }

  update(dt, playerPos, bikeState = null) {
    const isRiding = !!bikeState?.isRiding;

    if (isRiding && !this.wasRiding) {
      // Baru naik sekuter -> langsung sejajarkan di belakang sekuter
      this.manualLookCooldown = 0;
      const desiredYaw = bikeState.bikeYaw - Math.PI / 2;
      if (this.mode === 'third_person') {
        this.targetPitch = this.chasePitch;
      } else {
        this.targetPitch = 0.02;
      }
      // Biarkan transisi halus jika sudut dekat, agar tidak menyentak
      this.targetYaw = this.yaw + wrapAngle(desiredYaw - this.yaw);
    }
    this.wasRiding = isRiding;

    // Logika Chase Camera & Auto-Align 4 detik saat mengendarai sekuter
    let speedZoomBoost = 0;
    let lookAheadX = 0;
    let lookAheadZ = 0;
    if (isRiding) {
      const fwdX = Math.cos(bikeState.bikeYaw);
      const fwdZ = -Math.sin(bikeState.bikeYaw);
      const spd = Math.abs(bikeState.bikeSpeed || 0);
      speedZoomBoost = Math.min(1.5, spd * 0.095);
      lookAheadX = fwdX * (1.1 + Math.min(1.2, spd * 0.08));
      lookAheadZ = fwdZ * (1.1 + Math.min(1.2, spd * 0.08));

      if (this.manualLookCooldown > 0) {
        this.manualLookCooldown = Math.max(0, this.manualLookCooldown - dt);
      } else {
        const behindYaw = bikeState.bikeYaw - Math.PI / 2;
        const alignSpeed = 1 - Math.exp(-(spd > 1.2 ? 5.2 : 3.2) * dt);
        this.targetYaw += wrapAngle(behindYaw - this.targetYaw) * alignSpeed;
        const desiredPitch = this.mode === 'first_person' ? 0.02 : this.chasePitch;
        this.targetPitch += (desiredPitch - this.targetPitch) * (1 - Math.exp(-3.6 * dt));
      }
    } else {
      this.manualLookCooldown = 0;
    }

    const rotSmooth = 1 - Math.exp(-15 * dt);
    this.yaw += wrapAngle(this.targetYaw - this.yaw) * rotSmooth;
    this.pitch += (this.targetPitch - this.pitch) * rotSmooth;

    const zoomSmooth = 1 - Math.exp(-15 * dt);
    this.distance += (this.targetDistance - this.distance) * zoomSmooth;

    const posSmooth = 1 - Math.exp(-(isRiding ? 13 : 11) * dt);

    if (this.mode === 'first_person') {
      const eyeHeight = isRiding ? 1.56 : 1.68;
      const eyePos = new THREE.Vector3(playerPos.x, playerPos.y + eyeHeight, playerPos.z);
      const lookDir = new THREE.Vector3(
        -Math.sin(this.yaw) * Math.cos(this.pitch),
        Math.sin(this.pitch),
        -Math.cos(this.yaw) * Math.cos(this.pitch)
      );
      this.currentPos.lerp(eyePos, 1 - Math.exp(-22 * dt));
      const targetLook = this.currentPos.clone().add(lookDir.multiplyScalar(5));
      this.currentLook.lerp(targetLook, 1 - Math.exp(-22 * dt));
    } else {
      const effectiveDist = Math.max(
        this.minDistance,
        Math.min(this.maxDistance + 1.5, this.distance + speedZoomBoost)
      );
      const horizDist = effectiveDist * Math.cos(this.pitch);
      const vertDist = effectiveDist * Math.sin(this.pitch);
      const baseHeight = isRiding ? 1.38 : 1.32;
      const desiredY = playerPos.y + baseHeight + vertDist;
      const clampedY = Math.max(0.5, desiredY);
      const lookLift = Math.max(0, 0.5 - desiredY);
      const targetPos = new THREE.Vector3(
        playerPos.x + Math.sin(this.yaw) * horizDist,
        clampedY,
        playerPos.z + Math.cos(this.yaw) * horizDist
      );
      const targetLook = new THREE.Vector3(
        playerPos.x + lookAheadX,
        playerPos.y + (isRiding ? 1.28 : 1.25) + lookLift * 1.15,
        playerPos.z + lookAheadZ
      );

      this.currentPos.lerp(targetPos, posSmooth);
      this.currentLook.lerp(targetLook, posSmooth);
    }

    this.camera.position.copy(this.currentPos);
    this.camera.lookAt(this.currentLook);
  }
}
