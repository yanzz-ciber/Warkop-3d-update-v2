// Entry Point Utama WARKOP 3D INDONESIA
// Mengkoordinasikan Three.js, SoundFX kaya efek, Kamera nyaman, Simulator Memasak Sendiri, Auto-Save Perangkat, dan seluruh sistem bisnis.

import * as THREE from '../vendor/three.module.min.js';
import { ProductCatalog, RAW_INGREDIENTS } from './products.js';
import { InventoryManager } from './inventory.js';
import { EconomyManager, formatRupiah } from './economy.js';
import { UpgradeManager, CUSTOMIZATION_OPTIONS } from './upgrade.js';
import { MissionManager, MAX_SHOP_LEVEL } from './mission.js';
import { ExpansionManager, BRANCH_DEFINITIONS, BOSS_SKILL_DEFINITIONS, SIDE_WARUNG_DEF } from './expansion.js';
import { SaveManager } from './save.js';
import { WarkopWorld } from './world.js';
import { PlayerController } from './player.js';
import { CameraController } from './camera.js';
import { CustomerManager } from './customer.js';
import { EmployeeManager, EMPLOYEE_ROLES, ROLE_MAX_CAPS } from './employee.js';
import { UIManager } from './ui.js';
import { SoundFX } from './audio.js';

class WarkopGame {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.sfx = new SoundFX();
    this.saveManager = new SaveManager();

    this.settings = {
      quality: 'medium',
      targetFps: 30,
      maxNpc: 8,
      sound: true,
      sfxVolume: 1.0,
      motor: true,
      voice: true,
      voiceVolume: 1.0,
      voiceStyle: 'tiktok',
      music: true,
      musicVolume: 0.7,
      buttonSize: 'normal',
      camSens: 1.0,
      showBubbles: true,
      showFps: true,
    };

    this.moveInput = { x: 0, y: 0 };
    this.vehicleInput = { left: false, right: false, forward: false, backward: false };
    this.activePlayerTask = null;
    this.interactiveCook = null;
    this.activeKuotaSelector = null;
    this.pcDiscountRate = 0;
    this.autoSaveAccum = 0;
    this.lastFrameTime = performance.now();
    this.frameIntervalMs = 1000 / 30;
    this.prevCustomerCount = 0;
    this._fpsFrames = 0;
    this._fpsAccum = 0;
    this.currentFps = 0;
    this._revCooldown = 0;
    this._arcadeTimer = 14;
    this._aBoardTimer = 0.5;
    this._catPetCooldown = 0;
    this._hudAccum = 1;
    this._bubbleAccum = 1;
    this._lastPromptKey = '';
  }

  _setLoadingProgress(pct, text) {
    const fill = document.getElementById('loading-fill');
    const status = document.getElementById('loading-status');
    if (fill) fill.style.width = `${pct}%`;
    if (status) status.textContent = `${text} ${pct}%`;
  }

  _hideLoadingScreen() {
    const el = document.getElementById('loading-screen');
    if (!el) return;
    el.classList.add('fade-out');
    setTimeout(() => el.classList.add('hidden'), 480);
  }

  _syncAudioAndControlSettings() {
    this.sfx.enabled = this.settings.sound !== false;
    this.sfx.sfxVolume = Number(this.settings.sfxVolume ?? 1.0);
    this.sfx.motorEnabled = this.settings.motor !== false;
    this.sfx.voiceEnabled = this.settings.voice !== false;
    this.sfx.voiceVolume = Number(this.settings.voiceVolume ?? 1.0);
    this.sfx.musicEnabled = this.settings.music !== false;
    this.sfx.musicVolume = Number(this.settings.musicVolume ?? 0.7);
    this.sfx.syncMediaState();
    if (this.cameraController) {
      this.cameraController.sensMult = Number(this.settings.camSens ?? 1.0);
    }
    const root = document.getElementById('game-root');
    if (root) {
      root.classList.remove('controls-small', 'controls-normal', 'controls-large');
      root.classList.add(`controls-${this.settings.buttonSize || 'normal'}`);
    }
  }

  async start() {
    this._setLoadingProgress(18, 'Memuat data warkop dari perangkat...');
    await this.saveManager.init();
    const rawSaved = await this.saveManager.load();
    const saved = rawSaved?.freshZeroV4 ? rawSaved : null;

    if (rawSaved?.settings) {
      this.settings = { ...this.settings, ...rawSaved.settings };
    }
    this._syncAudioAndControlSettings();
    this.frameIntervalMs = 1000 / (this.settings.targetFps || 30);

    this._setLoadingProgress(38, 'Menyiapkan menu, stok & kuota internet...');

    this.catalog = new ProductCatalog(saved?.products);
    this.upgradeManager = new UpgradeManager(saved?.upgrades, saved?.upgradesCustom);
    this.inventory = new InventoryManager(this.catalog, saved?.inventory);
    this.inventory.setMaxCapacity(this.upgradeManager.getMaxStockPerItem());
    this.economy = new EconomyManager(saved?.economy);
    this.mission = new MissionManager(saved?.mission);
    this.expansion = new ExpansionManager(saved?.expansion);

    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.Fog(0x7ec8f2, 32, 95);

    this.camera = new THREE.PerspectiveCamera(54, window.innerWidth / window.innerHeight, 0.12, 120);
    this.scene.add(this.camera);
    this.renderer = null;
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: this.settings.quality === 'high',
        powerPreference: 'high-performance',
        stencil: false,
      });
    } catch {
      try {
        this.renderer = new THREE.WebGLRenderer({
          canvas: this.canvas,
          antialias: false,
          stencil: false,
        });
      } catch {
        this.renderer = null;
      }
    }
    if (this.renderer) {
      this.renderer.setClearColor(0x7ec8f2, 1);
      this.renderer.outputColorSpace = THREE.SRGBColorSpace;
      this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
      this.renderer.toneMappingExposure = 1.1;
      this.renderer.shadowMap.enabled = this.settings.quality !== 'low';
      this.renderer.shadowMap.type =
        this.settings.quality === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
    } else {
      this._init2DFallbackCanvas();
    }
    this._resizeRenderer();

    this._setLoadingProgress(62, 'Membangun Warkop & Kawasan Desa 3D...');
    this.world = new WarkopWorld(this.scene, this.upgradeManager, this.expansion);
    if (saved?.world) {
      this.world.day = saved.world.day ?? 1;
      this.world.timeOfDay = saved.world.timeOfDay ?? 7.0;
      this.world.isRestTime = !!saved.world.isRestTime;
      if (saved.world.weather) {
        this.world.weather = saved.world.weather;
        this.world.rainGroup.visible = this.world.weather === 'hujan';
        if (this.world.windLeafGroup) {
          this.world.windLeafGroup.visible = this.world.weather === 'berangin';
        }
      }
      if (saved.world.dirtySinkCount) {
        this.world.dirtySinkCount = saved.world.dirtySinkCount;
        this.world._refreshSinkVisual?.();
      }
      this.world.setShopOpen(saved.world.isShopOpen ?? true);
    }
    this.sfx.setRainActive(this.world.weather === 'hujan');
    this.world.setQuality(this.settings.quality);

    this.player = new PlayerController(this.scene, saved?.playerSkin || 'barista_klasik');
    this.player.attachFirstPersonToCamera(this.camera);
    this.cameraController = new CameraController(this.camera);
    this.cameraController.sensMult = Number(this.settings.camSens ?? 1.0);

    this._setLoadingProgress(82, 'Menyiapkan lingkungan & sistem pembeli...');
    this.customerManager = new CustomerManager(
      this.scene,
      this.world,
      this.catalog,
      this.inventory,
      this.upgradeManager,
      this.mission,
      this.expansion
    );
    this.customerManager.setMaxCustomers(this.settings.maxNpc);
    if (saved?.reviews && Array.isArray(saved.reviews)) {
      this.customerManager.reviews = saved.reviews.slice(0, 15);
    }
    if (saved?.dailySalesByProd && typeof saved.dailySalesByProd === 'object') {
      this.customerManager.dailySalesByProd = { ...saved.dailySalesByProd };
    }

    this.employeeManager = new EmployeeManager(
      this.scene,
      this.world,
      this.catalog,
      this.inventory,
      this.upgradeManager,
      this.customerManager,
      saved?.employees ?? []
    );

    this.ui = new UIManager(this);
    this._setupTouchControls();
    this._setupBridgeHooks();

    window.addEventListener('resize', () => this._resizeRenderer());

    this._setLoadingProgress(100, 'Warkop siap dibuka!');
    setTimeout(() => this._hideLoadingScreen(), 380);

    if (saved) {
      this.ui.showToast(`☕ Selamat datang kembali! Progres Hari ke-${this.world.day} dimuat.`);
      if (this.world.isRestTime) {
        this.openDaySummary();
      }
    } else {
      this.ui.showToast('☕ Merintis dari nol! Modal Rp4.500.000 siap, layani pembeli & rekrut timmu!');
    }

    if (window.AndroidBridge?.onGameReady) {
      window.AndroidBridge.onGameReady();
    }

    this._loop(performance.now());
  }

  _init2DFallbackCanvas() {
    const fallback = document.createElement('canvas');
    fallback.id = 'game-canvas-2d';
    fallback.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;';
    this.canvas.replaceWith(fallback);
    this.canvas = fallback;
    this.ctx2d = fallback.getContext('2d');
  }

  _resizeRenderer() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    if (this.renderer) {
      const maxDpr = this.settings.quality === 'low' ? 1.0 : this.settings.quality === 'medium' ? 1.2 : 1.5;
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
      this.renderer.setSize(w, h, false);
    } else if (this.ctx2d) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  _setupBridgeHooks() {
    window.__setSafeInsets = (top, bottom, left, right) => {
      const root = document.documentElement.style;
      root.setProperty('--safe-top', `${Math.max(8, top)}px`);
      root.setProperty('--safe-bottom', `${Math.max(8, bottom)}px`);
      root.setProperty('--safe-left', `${Math.max(8, left)}px`);
      root.setProperty('--safe-right', `${Math.max(8, right)}px`);
    };

    window.__onAndroidBack = () => {
      if (this.activeKuotaSelector) {
        this.cancelKuotaSelector();
        return 'handled';
      }
      if (this.interactiveCook) {
        this.cancelInteractiveCook();
        return 'handled';
      }
      if (this.ui.isPCModalOpen) {
        this.ui.closePCModal();
        return 'handled';
      }
      if (this.ui.isModalOpen) {
        this.ui.closeModal();
        return 'handled';
      }
      return 'exit';
    };

    window.__forceSave = () => {
      const payload = this._buildSavePayload();
      this.saveManager.saveSyncBackup(payload);
      this.saveManager.save(payload);
    };
  }

  _setupTouchControls() {
    // Buka AudioContext & audio HTML pada interaksi pertama
    window.addEventListener('pointerdown', () => this.sfx.unlock(), { once: true });
    window.addEventListener('keydown', () => this.sfx.unlock(), { once: true });

    const zone = document.getElementById('joystick-zone');
    const knob = document.getElementById('joystick-knob');
    let joyPointerId = null;
    let joyCenter = { x: 0, y: 0 };
    const maxRadius = 35;

    const updateJoystick = (clientX, clientY) => {
      const dx = clientX - joyCenter.x;
      const dy = clientY - joyCenter.y;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(maxRadius, dist);
      const angle = Math.atan2(dy, dx);
      const kx = Math.cos(angle) * clamped;
      const ky = Math.sin(angle) * clamped;
      knob.style.transform = `translate(${kx}px, ${ky}px)`;
      this.moveInput.x = kx / maxRadius;
      this.moveInput.y = ky / maxRadius;
    };

    zone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (joyPointerId !== null) return;
      joyPointerId = e.pointerId;
      try { zone.setPointerCapture(e.pointerId); } catch {}
      const rect = zone.getBoundingClientRect();
      joyCenter = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      updateJoystick(e.clientX, e.clientY);
    });

    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== joyPointerId) return;
      updateJoystick(e.clientX, e.clientY);
    });

    const resetJoy = (e) => {
      if (e.pointerId !== joyPointerId) return;
      joyPointerId = null;
      knob.style.transform = 'translate(0px, 0px)';
      this.moveInput.x = 0;
      this.moveInput.y = 0;
    };
    zone.addEventListener('pointerup', resetJoy);
    zone.addEventListener('pointercancel', resetJoy);
    this._resetJoyKnob = () => {
      joyPointerId = null;
      knob.style.transform = 'translate(0px, 0px)';
      this.moveInput.x = 0;
      this.moveInput.y = 0;
    };

    // Tombol setir & pedal kendaraan (multi-touch: Kiri/Kanan + Maju/Mundur)
    const bindHoldBtn = (id, key) => {
      const btn = document.getElementById(id);
      if (!btn) return;
      const activePointers = new Set();
      const setState = (pressed) => {
        this.vehicleInput[key] = pressed;
        btn.classList.toggle('pressed', pressed);
      };
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        activePointers.add(e.pointerId);
        try { btn.setPointerCapture(e.pointerId); } catch {}
        setState(true);
      });
      const release = (e) => {
        activePointers.delete(e.pointerId);
        if (activePointers.size === 0) setState(false);
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('pointerleave', (e) => {
        if (activePointers.has(e.pointerId) && !btn.hasPointerCapture?.(e.pointerId)) {
          release(e);
        }
      });
    };
    bindHoldBtn('btn-veh-left', 'left');
    bindHoldBtn('btn-veh-right', 'right');
    bindHoldBtn('btn-veh-gas', 'forward');
    bindHoldBtn('btn-veh-brake', 'backward');

    const camZone = document.getElementById('camera-touch-zone');
    const activeCamPointers = new Map();
    let isTouchPinching = false;
    let pinchJustEndedAt = 0;
    let lastTouchPinchDist = null;
    let lastPointerPinchDist = null;

    const getPointerPinchDist = () => {
      const pts = Array.from(activeCamPointers.values());
      if (pts.length < 2) return null;
      return Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    };

    const getTouchDist = (t0, t1) => Math.hypot(t1.clientX - t0.clientX, t1.clientY - t0.clientY);

    // Gunakan targetTouches agar jari di joystick/tombol lain TIDAK dianggap cubit zoom
    // Cubit layar (pinch) -> zoom out / menjauh, kebalikan cubit (buka 2 jari) -> zoom in / perbesar
    let pinchPairKey = '';
    const pairKey = (t0, t1) => (t0.identifier < t1.identifier ? `${t0.identifier}_${t1.identifier}` : `${t1.identifier}_${t0.identifier}`);

    camZone.addEventListener('touchstart', (e) => {
      const tt = e.targetTouches;
      if (tt.length >= 2) {
        e.preventDefault();
        isTouchPinching = true;
        pinchPairKey = pairKey(tt[0], tt[1]);
        lastTouchPinchDist = getTouchDist(tt[0], tt[1]);
      } else {
        isTouchPinching = false;
        pinchPairKey = '';
        lastTouchPinchDist = null;
      }
    }, { passive: false });

    camZone.addEventListener('touchmove', (e) => {
      const tt = e.targetTouches;
      if (tt.length >= 2) {
        e.preventDefault();
        isTouchPinching = true;
        const key = pairKey(tt[0], tt[1]);
        const curDist = getTouchDist(tt[0], tt[1]);
        if (key === pinchPairKey && lastTouchPinchDist && lastTouchPinchDist > 8 && curDist > 8) {
          const factor = Math.pow(lastTouchPinchDist / curDist, 1.15);
          this.cameraController.zoomScale(factor);
        }
        pinchPairKey = key;
        lastTouchPinchDist = curDist;
      } else if (isTouchPinching) {
        isTouchPinching = false;
        pinchPairKey = '';
        lastTouchPinchDist = null;
        pinchJustEndedAt = performance.now();
      }
    }, { passive: false });

    const endTouchPinch = (e) => {
      if (e.targetTouches.length < 2) {
        if (isTouchPinching) {
          isTouchPinching = false;
          pinchJustEndedAt = performance.now();
        }
        pinchPairKey = '';
        lastTouchPinchDist = null;
      }
    };
    camZone.addEventListener('touchend', endTouchPinch, { passive: true });
    camZone.addEventListener('touchcancel', endTouchPinch, { passive: true });

    camZone.addEventListener('pointerdown', (e) => {
      activeCamPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { camZone.setPointerCapture(e.pointerId); } catch {}
      if (activeCamPointers.size >= 2) {
        lastPointerPinchDist = getPointerPinchDist();
      }
    });

    camZone.addEventListener('pointermove', (e) => {
      const prev = activeCamPointers.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      prev.x = e.clientX;
      prev.y = e.clientY;

      if (isTouchPinching) return;
      if (activeCamPointers.size === 1) {
        if (performance.now() - pinchJustEndedAt < 140) return;
        this.cameraController.rotate(dx, dy);
      } else if (activeCamPointers.size >= 2 && e.pointerType !== 'touch') {
        const curDist = getPointerPinchDist();
        if (curDist && lastPointerPinchDist && curDist > 8 && lastPointerPinchDist > 8) {
          this.cameraController.zoomScale(Math.pow(lastPointerPinchDist / curDist, 1.15));
        }
        lastPointerPinchDist = curDist;
      }
    });

    const endCam = (e) => {
      activeCamPointers.delete(e.pointerId);
      if (activeCamPointers.size < 2) {
        lastPointerPinchDist = null;
      }
    };
    camZone.addEventListener('pointerup', endCam);
    camZone.addEventListener('pointercancel', endCam);

    camZone.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.cameraController.zoomBy(e.deltaY * 0.0085);
    }, { passive: false });

    const keys = new Set();
    this._heldKeys = keys;
    const syncKeys = () => {
      if (joyPointerId !== null) return;
      let kx = 0;
      let ky = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) kx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) kx += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) ky -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) ky += 1;
      this.moveInput.x = kx;
      this.moveInput.y = ky;
    };
    window.addEventListener('keydown', (e) => {
      keys.add(e.code);
      if (e.code === 'KeyE') this.triggerPlayerInteract();
      if (e.code === 'Space') {
        e.preventDefault();
        this.player.jump();
      }
      if (e.code === 'ShiftLeft') this.player.isRunning = true;
      syncKeys();
    });
    window.addEventListener('keyup', (e) => {
      keys.delete(e.code);
      if (e.code === 'ShiftLeft') this.player.isRunning = false;
      syncKeys();
    });
  }

  _syncVehicleControlMode() {
    const root = document.getElementById('game-root');
    if (!root) return;
    const riding = !!this.player.isRidingBike;
    root.classList.toggle('riding-bike', riding);
    this._resetJoyKnob?.();
    this.vehicleInput.left = false;
    this.vehicleInput.right = false;
    this.vehicleInput.forward = false;
    this.vehicleInput.backward = false;
    for (const id of ['btn-veh-left', 'btn-veh-right', 'btn-veh-gas', 'btn-veh-brake']) {
      document.getElementById(id)?.classList.remove('pressed');
    }
  }

  playTap() {
    this.sfx.tap();
  }

  // === SIMULATOR MEMASAK INTERAKTIF ===
  _startInteractiveCook(order, item, prod, stationId) {
    if (!this.inventory.hasStock(item.id, 1)) {
      this.ui.showToast(`⚠️ Bahan ${prod.name} habis! Beli di Menu -> Bahan & Menu.`);
      return;
    }

    const ingNames = prod.recipe
      .map((rid) => {
        const info = RAW_INGREDIENTS.find((r) => r.id === rid);
        const qty = this.inventory.getIngredientStock(rid);
        return `1x ${info?.name || rid} (sisa ${qty})`;
      })
      .join(' + ');

    const speedBonus =
      stationId === 'kompor'
        ? this.upgradeManager.getCookSpeedMultiplier()
        : stationId === 'bar_kopi'
          ? this.upgradeManager.getBrewSpeedMultiplier()
          : 1.0;

    this.player.setActionState('cook');
    if (stationId === 'kompor') this.sfx.sizzle();
    else if (stationId === 'konter_kuota') this.sfx.playTone(740, 0.1, 'sine', 0.08);
    else this.sfx.brew();

    const zoneBonus = this.expansion?.getPerfectZoneBonusPct() ?? 0;
    this.interactiveCook = {
      order,
      item,
      prod,
      stationId,
      posPct: 12,
      dir: 1,
      speed: 95 / Math.sqrt(speedBonus),
      zoneBonus,
    };

    const verb =
      stationId === 'kompor'
        ? '🍳 Masak'
        : stationId === 'bar_kopi'
          ? '☕ Seduh'
          : stationId === 'konter_kuota'
            ? '📶 Pasang'
            : '🥟 Siapkan';
    this.ui.showCookSim(`${verb} ${prod.name}`, `Bahan: ${ingNames}`, zoneBonus);
  }

  completeInteractiveCook() {
    const sim = this.interactiveCook;
    if (!sim) return;
    this.interactiveCook = null;
    this.ui.hideCookSim();
    this.player.setActionState('idle');

    if (!this.inventory.consume(sim.item.id, 1)) {
      this.ui.showToast(`⚠️ Bahan ${sim.prod.name} habis!`);
      return;
    }

    const widthPct = Math.min(44, 24 + (sim.zoneBonus || 0));
    const minPerfect = Math.max(28, 52 - widthPct / 2);
    const maxPerfect = minPerfect + widthPct;
    const isPerfect = sim.posPct >= minPerfect && sim.posPct <= maxPerfect;
    if (isPerfect) {
      sim.order.perfectBonus = (sim.order.perfectBonus || 0) + 0.15;
      this.sfx.perfectCook();
    } else {
      this.sfx.tap();
    }

    sim.item.prepared += 1;
    const allReady = sim.order.items.every((it) => it.prepared >= it.qty);
    if (allReady) {
      sim.order.status = 'ready';
      if (!this.player.carriedOrder) {
        this.player.carriedOrder = sim.order;
        this.ui.showToast(
          isPerfect
            ? `✨ ${sim.prod.name} SEMPURNA (+15% Tips)! Antar ke pembeli.`
            : `✅ ${sim.prod.name} siap! Antar ke pembeli.`
        );
      } else {
        this.ui.showToast(`✅ ${sim.prod.name} selesai di Meja Saji!`);
      }
    } else {
      this.ui.showToast(
        isPerfect
          ? `✨ ${sim.prod.name} sempurna! Lanjut siapkan item berikutnya.`
          : `✅ ${sim.prod.name} selesai!`
      );
    }
  }

  cancelInteractiveCook() {
    this.interactiveCook = null;
    this.ui.hideCookSim();
    this.player.setActionState('idle');
  }

  // === PILIH PAKET & MASA AKTIF KUOTA INTERNET ===
  _startKuotaSelector(order, item) {
    const kuotaProducts = this.catalog.getAll().filter((p) => p.station === 'konter_kuota');
    const packages = kuotaProducts.map((prod) => ({
      prod,
      stock: this.inventory.getStock(prod.id),
    }));
    this.activeKuotaSelector = { order, item };
    this.player.setActionState('cook');
    this.sfx.playTone(760, 0.08, 'sine', 0.07);
    this.ui.showKuotaModal(`Permintaan pembeli: ${item.name}`, packages, item.id);
  }

  selectKuotaPackage(prodId) {
    const sel = this.activeKuotaSelector;
    if (!sel) return;
    const prod = this.catalog.get(prodId);
    if (!prod || !this.inventory.consume(prodId, 1)) {
      this.ui.showToast('⚠️ Stok voucher paket ini habis! Beli di Menu -> Bahan.');
      return;
    }

    this.activeKuotaSelector = null;
    this.ui.hideKuotaModal();
    this.player.setActionState('idle');

    const { order, item } = sel;
    const isExact = prodId === item.id;
    const isUpgrade = prod.sellPrice > item.unitPrice;
    if (!isExact && isUpgrade) {
      const diff = prod.sellPrice - item.unitPrice;
      order.totalPrice += diff;
      order.perfectBonus = (order.perfectBonus || 0) + 0.1;
    } else if (isExact) {
      order.perfectBonus = (order.perfectBonus || 0) + 0.08;
    }
    item.name = prod.name;
    item.unitPrice = prod.sellPrice;
    item.prepared += 1;

    this.sfx.perfectCook();
    const allReady = order.items.every((it) => it.prepared >= it.qty);
    if (allReady) {
      order.status = 'ready';
      if (!this.player.carriedOrder) {
        this.player.carriedOrder = order;
      }
      this.ui.showToast(`📶 ${prod.name} aktif! Serahkan ke pembeli di konter.`);
    } else {
      this.ui.showToast(`📶 ${prod.name} aktif! Lanjutkan item berikutnya.`);
    }
  }

  cancelKuotaSelector() {
    this.activeKuotaSelector = null;
    this.ui.hideKuotaModal();
    this.player.setActionState('idle');
  }

  // === DETEKSI INTERAKSI KONTEKSTUAL PEMAIN ===
  _getNearestInteractPrompt() {
    if (this.activePlayerTask || this.interactiveCook || this.activeKuotaSelector) {
      return { available: false };
    }
    const pPos = this.player.group.position;

    // Jika sedang naik motor -> tombol turun motor
    if (this.player.isRidingBike) {
      const grosirSt = this.world.stations.toko_grosir;
      if (grosirSt && pPos.distanceTo(grosirSt.pos) < 5.2) {
        return {
          available: true,
          icon: '🏪',
          label: 'Belanja Grosir (-20%)',
          action: () => this.openCashierPC(0.2),
        };
      }
      return {
        available: true,
        icon: '🏍️',
        label: 'Turun dari Motor',
        action: () => this.toggleRideBike(),
      };
    }

    // Dekat Motor Skutik pribadi
    if (this.world.playerBike?.group) {
      const bp = this.world.playerBike.group.position;
      if (pPos.y < 1.2 && Math.hypot(pPos.x - bp.x, pPos.z - bp.z) < 2.6) {
        return {
          available: true,
          icon: '🏍️',
          label: 'Naik Motor Skutik',
          action: () => this.toggleRideBike(),
        };
      }
    }

    if (this.player.carriedOrder) {
      const ord = this.player.carriedOrder;
      const targetTable = this.world.tables.find((t) => t.id === ord.tableId);
      const destPos = targetTable
        ? targetTable.servePos
        : (this.world.stations.konter_kuota?.workPos || this.world.stations.meja_kasir.workPos);
      if (pPos.distanceTo(destPos) < 2.6) {
        return {
          available: true,
          icon: targetTable ? '🍽️' : '📶',
          label: targetTable ? `Sajikan Meja ${targetTable.index}` : 'Serahkan di Konter',
          action: () => {
            this.player.setActionState('serve');
            this.customerManager.serveOrder(ord.id, this._callbacks());
            this.player.carriedOrder = null;
            this.sfx.tap();
            this.ui.showToast(targetTable ? '✅ Pesanan disajikan ke meja!' : '✅ Pesanan diserahkan! Pembeli antre ke Kasir.');
            setTimeout(() => this.player.setActionState('idle'), 300);
          },
        };
      }
    }

    const readyOrder = this.customerManager.orders.find((o) => o.status === 'ready');
    if (
      !this.player.carriedOrder &&
      readyOrder &&
      pPos.y < 1.8 &&
      (pPos.distanceTo(this.world.stations.meja_saji.pos) < 2.8 ||
        pPos.distanceTo(this.world.stations.meja_saji.workPos) < 2.2)
    ) {
      return {
        available: true,
        icon: '📦',
        label: `Ambil: ${readyOrder.customerName}`,
        action: () => {
          this.player.carriedOrder = readyOrder;
          this.sfx.tap();
          this.ui.showToast(`Antar ke ${readyOrder.tableId ? readyOrder.tableId.replace('_', ' ') : 'Konter Dalam'}!`);
        },
      };
    }

    const waitingPayCust = this.customerManager.getFrontCashierCustomer
      ? this.customerManager.getFrontCashierCustomer()
      : this.customerManager.customers.find((c) => c.state === 'waiting_pay');
    if (
      waitingPayCust &&
      pPos.y < 1.8 &&
      (pPos.distanceTo(this.world.stations.meja_kasir.pos) < 3.1 ||
        pPos.distanceTo(this.world.stations.meja_kasir.staffPos) < 2.6 ||
        pPos.distanceTo(this.world.stations.meja_kasir.workPos) < 2.6)
    ) {
      return {
        available: true,
        icon: waitingPayCust.isKasbonRequest ? '📒' : '💳',
        label: waitingPayCust.isKasbonRequest ? `Kasbon: ${waitingPayCust.label}` : `Kasir: ${waitingPayCust.label}`,
        action: () => {
          if (waitingPayCust.isKasbonRequest) {
            this.approveFrontKasbon();
          } else {
            this.customerManager.completePayment(waitingPayCust.orderId, this._callbacks());
          }
        },
      };
    }

    const dirtyTable = this.world.tables.find(
      (t) => t.state === 'dirty' && Math.abs(pPos.y - t.pos.y) < 1.8 && pPos.distanceTo(t.pos) < 2.4
    );
    if (dirtyTable) {
      return {
        available: true,
        icon: '🧹',
        label: `Bersihkan Meja ${dirtyTable.index}`,
        action: () => {
          this._startPlayerTask('clean', `Membersihkan Meja ${dirtyTable.index}...`, 1.35, () => {
            dirtyTable.state = 'clean';
            this.world.setTableVisualState(dirtyTable, 'clean');
            this.world.addDirtyDishesToSink?.(1);
            this.sfx.cleanChime();
            this.mission.addXp(18);
            this.ui.showToast(`✨ Meja ${dirtyTable.index} bersih & piring ditaruh di wastafel (+18 XP)!`);
          });
        },
      };
    }

    const stationChecks = [
      { id: 'kompor', icon: '🍳', verb: 'Masak' },
      { id: 'bar_kopi', icon: '☕', verb: 'Seduh' },
      { id: 'etalase', icon: '🥟', verb: 'Siapkan' },
      { id: 'konter_kuota', icon: '📶', verb: 'Pilih Kuota' },
    ];

    if (pPos.y < 1.8) {
      for (const st of stationChecks) {
        const stationObj = this.world.stations[st.id];
        if (!stationObj) continue;
        const nearPos = pPos.distanceTo(stationObj.pos) <= 2.85;
        const nearStaff = stationObj.staffPos ? pPos.distanceTo(stationObj.staffPos) <= 2.3 : false;
        if (!nearPos && !nearStaff) continue;

        const pendingOrder = this.customerManager.orders.find(
          (o) => o.status === 'pending' && o.items.some((it) => it.station === st.id && it.prepared < it.qty)
        );

        if (pendingOrder) {
          const item = pendingOrder.items.find((it) => it.station === st.id && it.prepared < it.qty);
          const prod = this.catalog.get(item.id);
          return {
            available: true,
            icon: st.icon,
            label: st.id === 'konter_kuota' ? `Pilih Kuota (${item.name})` : `${st.verb} ${item.name}`,
            action: () =>
              st.id === 'konter_kuota'
                ? this._startKuotaSelector(pendingOrder, item)
                : this._startInteractiveCook(pendingOrder, item, prod, st.id),
          };
        }
      }

      if (this.world.stations.komputer_kasir && pPos.distanceTo(this.world.stations.komputer_kasir.pos) < 2.2) {
        return {
          available: true,
          icon: '💻',
          label: 'Komputer Kasir (Auto Full)',
          action: () => this.openCashierPC(0),
        };
      }

      if (pPos.distanceTo(this.world.stations.rak_stok.pos) < 2.5) {
        return {
          available: true,
          icon: '🛒',
          label: 'Beli Bahan & Stok',
          action: () => this.openCashierPC(0),
        };
      }

      const papan = this.world.stations.papan_buka;
      if (papan && pPos.distanceTo(papan.pos) < 2.7) {
        return {
          available: true,
          icon: this.world.isShopOpen ? '🔴' : '🟢',
          label: this.world.isShopOpen ? 'Tutup Warung' : 'Buka Warung',
          action: () => {
            const nextOpen = !this.world.isShopOpen;
            this.world.setShopOpen(nextOpen);
            this.sfx.doorBell();
            this.ui.showToast(
              nextOpen
                ? '🟢 Warung DIBUKA! Pembeli mulai berdatangan.'
                : '🔴 Warung DITUTUP! Pembeli baru tidak masuk lagi.'
            );
            this.saveGame(false);
          },
        };
      }

      const sinkSt = this.world.stations.wastafel_cuci;
      if (sinkSt && (this.world.dirtySinkCount || 0) > 0 && pPos.distanceTo(sinkSt.pos) < 2.2) {
        const cnt = this.world.dirtySinkCount;
        return {
          available: true,
          icon: '🧽',
          label: `Cuci Piring (${cnt})`,
          action: () => {
            this._startPlayerTask('clean', `Mencuci piring di wastafel...`, 1.4, () => {
              const washed = this.world.washSinkDishes?.(Math.min(3, this.world.dirtySinkCount || 0)) || 0;
              this.sfx.cleanChime();
              this.mission.addXp(16 * Math.max(1, washed));
              this.mission.adjustReputation(0.03);
              this.ui.showToast(`🧽 ${washed} piring bersih kinclong! (+${16 * Math.max(1, washed)} XP)`);
            });
          },
        };
      }

      const catSt = this.world.stations.kucing_warkop;
      if (catSt && pPos.distanceTo(catSt.pos) < 1.95 && this._catPetCooldown <= 0) {
        return {
          available: true,
          icon: '🐱',
          label: 'Elus Kucing Warkop',
          action: () => {
            this._catPetCooldown = 20;
            this.sfx.playTone(660, 0.09, 'triangle', 0.11);
            setTimeout(() => this.sfx.playTone(880, 0.12, 'triangle', 0.1), 90);
            this.mission.addXp(12);
            this.mission.adjustReputation(0.04);
            this.ui.showToast('🐱 Meong~ Kucing senang dielus! Daya tarik pembeli naik (+12 XP)');
          },
        };
      }

      const sideSt = this.world.stations.warung_samping;
      if (sideSt && pPos.distanceTo(sideSt.pos) < 3.4) {
        const sLvl = this.expansion.getSideWarungLevel();
        const sCost = this.expansion.getSideWarungNextCost();
        const maxed = sLvl >= SIDE_WARUNG_DEF.maxLevel;
        return {
          available: true,
          icon: '🏪',
          label: maxed
            ? 'Warung Samping (Max)'
            : sLvl === 0
              ? `Beli Warung (${formatRupiah(sCost)})`
              : `Upgrade Lv.${sLvl + 1} (${formatRupiah(sCost)})`,
          action: () => {
            if (maxed) {
              this.ui.showToast('🏪 Warung Samping sudah level maksimal!');
            } else {
              this.buySideWarung();
            }
          },
        };
      }

      // Toko Grosir di seberang jalan (Diskon -20%!)
      const grosirSt = this.world.stations.toko_grosir;
      if (grosirSt && pPos.distanceTo(grosirSt.pos) < 4.5) {
        return {
          available: true,
          icon: '🏪',
          label: 'Toko Grosir (-20% Full!)',
          action: () => this.openCashierPC(0.2),
        };
      }

      // Cabang Fisik 3D (bisa dimasuki lewat pintu depan & cek kasir di dalam!)
      for (const def of BRANCH_DEFINITIONS) {
        const bSt = this.world.stations[`branch_${def.id}`];
        if (!bSt) continue;
        const nearCounter = pPos.distanceTo(bSt.pos) <= 3.6;
        const nearDoor = bSt.doorPos ? pPos.distanceTo(bSt.doorPos) <= 2.6 : false;
        if (!nearCounter && !nearDoor) continue;
        const lvl = this.expansion.getBranchLevel(def.id);
        const stash = this.expansion.getBranchStash(def.id);
        if (lvl > 0 && stash > 0) {
          return {
            available: true,
            icon: '💰',
            label: `Ambil Setoran (${formatRupiah(stash)})`,
            action: () => this.collectBranch(def.id),
          };
        }
        return {
          available: true,
          icon: def.icon,
          label: lvl > 0 ? `Kelola ${def.name.replace('Cabang ', '')}` : `Beli ${def.name.replace('Cabang ', '')}`,
          action: () => this.buyBranch(def.id),
        };
      }
    }

    return { available: false };
  }

  _startPlayerTask(type, label, duration, onComplete) {
    this.player.setActionState(type === 'cook' ? 'cook' : 'serve');
    this.activePlayerTask = { type, label, duration, elapsed: 0, onComplete };
  }

  triggerPlayerInteract() {
    const prompt = this._getNearestInteractPrompt();
    if (prompt.available && prompt.action) {
      this.playTap();
      prompt.action();
    }
  }

  _callbacks() {
    return {
      onToast: (msg) => this.ui.showToast(msg),
      onCustomerSpeak: (c, text) => this.sfx.speakIndonesian(text),
      onTableCleaned: () => this.sfx.cleanChime(),
      onOjolArrived: () => this.sfx.ojolAlert(),
      onKasbonApproved: (name, amount, order) => {
        this.economy.addKasbon(name, amount, this.world.day + 1);
        this.mission.recordCustomerServed(order.items, 0, order.isTakeaway || order.isOnline, false);
        this.mission.adjustReputation(0.06);
        this.sfx.coin();
        this.ui.showToast(`📒 Kasbon ${name} ${formatRupiah(amount)} dicatat! Dibayar besok (+15%).`);
        this.saveGame(false);
      },
      getVoiceStyle: () => this.settings.voiceStyle || 'tiktok',
      onPaymentCollected: (amount, label, order, patienceRatio) => {
        const perfectMult = 1 + (order.perfectBonus || 0);
        const finalAmount = Math.round(amount * perfectMult);
        const cat = order.isOnline ? 'online' : order.isCatering ? 'catering' : 'sales';
        this.economy.addIncome(finalAmount, label, `${order.customerName}`, cat);
        this.sfx.coin();

        const repDelta = order.isVipGuest ? 0.12 : patienceRatio > 0.5 ? 0.05 : -0.03;
        this.mission.adjustReputation(repDelta);
        this.mission.recordCustomerServed(
          order.items,
          finalAmount,
          order.isTakeaway || order.isOnline,
          !!order.isVipGuest
        );
        if (order.isOnline) this.mission.stats.onlineCompleted += 1;
        if (order.isCatering) this.mission.stats.cateringCompleted += 1;

        const skillXpBonus = this.expansion?.getXpBonus() ?? 0;
        const vipXp = order.isVipGuest ? 80 : 0;
        const leveled = this.mission.addXp(36 + order.items.length * 14 + skillXpBonus + vipXp);
        if (leveled) {
          this._handleLevelUp();
        }

        const targetBonus = this.economy.checkDailyTargetBonus();
        if (targetBonus > 0) {
          this.sfx.levelUp();
          this.ui.showToast(`🎯 Target Harian tercapai! Bonus ${formatRupiah(targetBonus)}!`);
        }

        this.ui.showPaymentNotification(
          finalAmount,
          order.customerName || 'Pembeli'
        );
      },
    };
  }

  _handleLevelUp() {
    const lvl = this.mission.shopLevel;
    const lvlBonus = Math.min(2500000, 25000 + lvl * 2000);
    this.economy.addIncome(lvlBonus, 'Bonus Naik Level', `Naik ke Level ${lvl}`, 'bonus');
    this.sfx.levelUp();
    this.ui.showToast(`🎉 Naik Lv.${lvl}/${MAX_SHOP_LEVEL}! Bonus ${formatRupiah(lvlBonus)}`);
    if (lvl === 3) {
      this.ui.showToast('💳 Karyawan Kasir pengatur pembayaran kini terbuka di Menu -> Karyawan!');
    }
  }

  // === AKSI MANAJEMEN ===
  buyIngredient(ingId, qty) {
    const ing = RAW_INGREDIENTS.find((r) => r.id === ingId);
    if (!ing) return;
    const space = this.inventory.maxCapacityPerItem - this.inventory.getIngredientStock(ingId);
    const actualQty = Math.min(qty, space);
    if (actualQty <= 0) return;

    const cost = ing.unitCost * actualQty;
    if (!this.economy.spend(cost, 'Belanja Bahan', `Beli ${actualQty}x ${ing.name}`, 'stock')) {
      this.ui.showToast('Saldo tidak cukup untuk membeli bahan!');
      return;
    }
    this.inventory.addIngredientStock(ingId, actualQty);
    this.sfx.coin();
    this.ui.showToast(`🥬 +${actualQty} ${ing.name} masuk dapur.`);
    this.saveGame(false);
  }

  buyAllLowIngredients(qtyEach = 10) {
    const low = this.inventory.getLowIngredients(6);
    if (low.length === 0) {
      this.ui.showToast('Semua bahan baku masih cukup!');
      return;
    }
    let bought = 0;
    for (const ing of low) {
      const space = this.inventory.maxCapacityPerItem - ing.stock;
      const q = Math.min(qtyEach, space);
      if (q > 0 && this.economy.spend(ing.unitCost * q, 'Belanja Bahan', `Beli ${q}x ${ing.name}`, 'stock')) {
        this.inventory.addIngredientStock(ing.id, q);
        bought += 1;
      }
    }
    if (bought > 0) {
      this.sfx.coin();
      this.ui.showToast(`🛒 Berhasil beli ulang ${bought} bahan menipis.`);
      this.saveGame(false);
    } else {
      this.ui.showToast('Saldo tidak cukup!');
    }
  }

  buyAllIngredientsFull(discountRate = 0) {
    const plan = this.inventory.getFullRestockPlan(discountRate);
    if (plan.items.length === 0) {
      this.ui.showToast('✅ Semua bahan sudah penuh 100%!');
      return false;
    }
    if (!this.economy.spend(plan.totalCost, 'Belanja Bahan Full', `Restock penuh (${plan.items.length} bahan${discountRate > 0 ? ' • Grosir -20%' : ''})`, 'stock')) {
      this.ui.showToast(`Saldo tidak cukup! Butuh ${formatRupiah(plan.totalCost)}.`);
      return false;
    }
    this.inventory.fillAllToMax();
    this.sfx.coin();
    const saveTag = discountRate > 0 ? ' (Hemat 20% Grosir!)' : '';
    this.ui.showToast(`⚡ Semua bahan AUTO FULL${saveTag}! Total ${formatRupiah(plan.totalCost)}`);
    this.saveGame(false);
    return true;
  }

  openCashierPC(discountRate = 0) {
    this.pcDiscountRate = discountRate;
    this.ui.openPCModal(discountRate);
  }

  toggleRideBike() {
    if (!this.world.playerBike) return;
    if (this.player.isRidingBike) {
      this.player.dismountBike();
      this._syncVehicleControlMode();
      this.sfx.tap();
      this.ui.showToast('Turun dari motor.');
    } else {
      this.player.mountBike(this.world.playerBike);
      this._syncVehicleControlMode();
      this.sfx.playBikeRev(0.5);
      this.ui.showToast('🏍️ Naik motor! Pakai tombol Kiri/Kanan & Maju/Mundur untuk berkendara.');
    }
  }

  collectBranch(branchId) {
    const def = BRANCH_DEFINITIONS.find((b) => b.id === branchId);
    const amt = this.expansion.collectBranchStash(branchId, this.mission.shopLevel);
    if (amt > 0) {
      this.economy.addIncome(amt, 'Setoran Inspeksi Cabang', def?.name || branchId, 'cabang');
      this.sfx.coin();
      this.ui.showPaymentNotification(amt, `Inspeksi ${def?.name || 'Cabang'}`);
      this.ui.showToast(`💰 Bonus inspeksi ${formatRupiah(amt)} diambil dari ${def?.name}!`);
      this.saveGame(false);
    } else {
      this.ui.showToast('Setoran cabang masih kosong, cek lagi nanti.');
    }
  }

  buyCustomization(category, id) {
    const list = CUSTOMIZATION_OPTIONS[category];
    const opt = list?.find((o) => o.id === id);
    if (!opt) return;
    const owned = this.upgradeManager.hasCustomOwned(category, id);
    if (!owned) {
      if (!this.economy.spend(opt.cost, 'Kustomisasi Warkop', opt.name, 'upgrade')) {
        this.ui.showToast(`Saldo belum cukup! Butuh ${formatRupiah(opt.cost)}.`);
        return;
      }
      this.sfx.levelUp();
      this.ui.showToast(`🎨 ${opt.name} terpasang di Lantai 1 & Lantai 2!`);
    } else {
      this.sfx.tap();
      this.ui.showToast(`🎨 Tema diganti: ${opt.name}`);
    }
    this.upgradeManager.unlockAndEquipCustom(category, id);
    this._rebuildWorldAndRelink();
    this.saveGame(false);
  }

  approveFrontKasbon() {
    const front = this.customerManager.getFrontCashierCustomer?.();
    if (!front || !front.isKasbonRequest) return;
    this.customerManager.completePayment(front.orderId, this._callbacks(), { asKasbon: true });
  }

  rejectFrontKasbon() {
    const front = this.customerManager.getFrontCashierCustomer?.();
    if (!front || !front.isKasbonRequest) return;
    front.isKasbonRequest = false;
    this.customerManager.completePayment(front.orderId, this._callbacks(), { asKasbon: false });
  }

  toggleFps() {
    this.settings.showFps = !this.settings.showFps;
    this.ui.updateFpsVisibility?.(this.settings.showFps);
    this.saveGame(false);
  }

  _rebuildWorldAndRelink() {
    this.world.rebuildWarkop();
    for (const c of this.customerManager.customers) {
      if (c.table) {
        const matched = this.world.tables.find((t) => t.id === c.table.id);
        if (matched) {
          matched.state = c.table.state;
          matched.occupiedBy = c.id;
          c.table = matched;
          if (c.state === 'eating') {
            this.world.setTableVisualState(matched, 'serving');
          }
        }
      }
    }
    this.customerManager.resnapAllCustomers?.();
    this.employeeManager.refreshHomePositions();
  }

  buyUpgrade(id) {
    const cost = this.upgradeManager.getNextCost(id);
    if (!Number.isFinite(cost)) return;
    const def = this.upgradeManager.getDefinition(id);
    if (!this.economy.spend(cost, 'Upgrade Warkop', `Upgrade ${def.name}`, 'upgrade')) {
      this.ui.showToast('Saldo belum cukup untuk upgrade ini!');
      return;
    }
    this.upgradeManager.upgrade(id);
    this.inventory.setMaxCapacity(this.upgradeManager.getMaxStockPerItem());
    this._rebuildWorldAndRelink();
    this.mission.syncUpgrades(this.upgradeManager, this.employeeManager.employees.length);
    const leveled = this.mission.addXp(90);
    this.sfx.levelUp();
    this.ui.showToast(`🏗️ ${def.name} berhasil di-upgrade!`);
    if (leveled) {
      this._handleLevelUp();
    }
    this.saveGame(false);
  }

  buySideWarung() {
    const lvl = this.expansion.getSideWarungLevel();
    const cost = this.expansion.getSideWarungNextCost();
    if (!Number.isFinite(cost)) return;
    const actionLabel = lvl === 0 ? 'Beli Warung Samping' : `Upgrade Warung Samping Lv.${lvl + 1}`;
    if (!this.economy.spend(cost, 'Warung Samping', actionLabel, 'upgrade')) {
      this.ui.showToast('Saldo belum cukup untuk Warung Samping!');
      return;
    }
    this.expansion.upgradeSideWarung();
    const newLvl = this.expansion.getSideWarungLevel();
    this._rebuildWorldAndRelink();
    const leveled = this.mission.addXp(160);
    this.sfx.levelUp();
    this.ui.showToast(
      newLvl === 1
        ? '🏪 Warung Samping resmi dibeli! Penghasilan pasif bertambah!'
        : `🏪 Warung Samping naik ke Lv.${newLvl}! Penghasilan pasif naik!`
    );
    if (leveled) this._handleLevelUp();
    this.saveGame(false);
  }

  openDaySummary() {
    const wages = this.employeeManager.getTotalDailyWages();
    const elecDiscount = this.expansion.getElectricityDiscountFactor();
    const elec = Math.round(this.upgradeManager.getDailyElectricityCost() * elecDiscount);
    const revenue = this.economy.getTodayRevenue();
    const opSpent = this.economy.getTodayOperatingExpenses() + wages + elec;
    const totalSpent = opSpent + (this.economy.today.expenseUpgrade || 0);
    const netProfit = revenue - opSpent;
    const missions = this.mission.getDailyMissions();
    const missionsCompleted = missions.filter((m) => m.completed).length;

    this.ui.showDaySummary({
      day: this.world.day,
      timeLabel: this.world.getTimeLabel(),
      revenue,
      totalSpent,
      netProfit,
      expenseStock: this.economy.today.expenseStock || 0,
      expenseSalary: (this.economy.today.expenseSalary || 0) + wages,
      expenseElectricity: (this.economy.today.expenseElectricity || 0) + elec,
      expenseUpgrade: this.economy.today.expenseUpgrade || 0,
      targetMet: revenue >= this.economy.dailyTarget,
      missionsCompleted,
      missionsTotal: missions.length,
      transactionsCount: this.economy.today.transactionsCount || 0,
      shopLevel: this.mission.shopLevel,
      reputation: this.mission.reputation.toFixed(1),
    });
  }

  advanceToNextDay() {
    const wages = this.employeeManager.getTotalDailyWages();
    const elecDiscount = this.expansion.getElectricityDiscountFactor();
    const elec = Math.round(this.upgradeManager.getDailyElectricityCost() * elecDiscount);
    const report = this.economy.closeDay(this.world.day, wages, elec);
    this.mission.resetDailyMissions();
    this.customerManager.dailySalesByProd = {};
    this.world.advanceToNextDay();
    const kasbonPaid = this.economy.settleDueKasbon(this.world.day);
    this.world.setShopOpen(true);
    this.ui.hideDaySummary();
    this.sfx.levelUp();
    const calEv = this.world.getCalendarEvent?.();
    if (kasbonPaid.count > 0) {
      this.ui.showToast(`☀️ Hari ke-${this.world.day}! ${kasbonPaid.count} Kasbon lunas +${formatRupiah(kasbonPaid.repaid)}!`);
    } else if (calEv?.id && calEv.id !== 'normal') {
      this.ui.showToast(`☀️ Hari ke-${this.world.day}: ${calEv.label}! Pengunjung & tip meningkat!`);
    } else {
      this.ui.showToast(`☀️ Hari ke-${this.world.day} dimulai! Laba kemarin: ${formatRupiah(report.netProfit)}`);
    }
    this.saveGame(false);
  }

  setBikeColor(hex) {
    if (!Number.isFinite(hex)) return;
    this.upgradeManager.customization.bikeColor = hex;
    this.world.applyBikeColor?.(hex);
    this.sfx.cleanChime();
    this.ui.showToast('🛵 Warna skutik berhasil diganti!');
    this.saveGame(false);
  }

  setUniformColor(hex) {
    if (!Number.isFinite(hex)) return;
    this.upgradeManager.customization.uniformColor = hex;
    this.employeeManager.applyUniformColor?.(hex);
    this.sfx.cleanChime();
    this.ui.showToast(hex ? '👕 Seragam karyawan diperbarui!' : '👕 Seragam dikembalikan ke warna asli jabatan.');
    this.saveGame(false);
  }

  buyBranch(id) {
    const def = BRANCH_DEFINITIONS.find((b) => b.id === id);
    if (!def) return;
    if (this.mission.shopLevel < def.minShopLevel) {
      this.ui.showToast(`🔒 ${def.name} baru terbuka di Level ${def.minShopLevel}!`);
      return;
    }
    const cost = this.expansion.getBranchNextCost(id);
    if (!Number.isFinite(cost)) return;
    if (!this.economy.spend(cost, 'Ekspansi Cabang', `Cabang ${def.name}`, 'upgrade')) {
      this.ui.showToast('Saldo belum cukup untuk membuka/upgrade cabang!');
      return;
    }
    this.expansion.upgradeBranch(id);
    this._rebuildWorldAndRelink();
    const leveled = this.mission.addXp(180);
    this.sfx.levelUp();
    this.ui.showToast(`🏢 ${def.name} Lv.${this.expansion.getBranchLevel(id)} aktif secara fisik! Cek bangunannya!`);
    if (leveled) this._handleLevelUp();
    this.saveGame(false);
  }

  buyBossSkill(id) {
    const def = BOSS_SKILL_DEFINITIONS.find((s) => s.id === id);
    if (!def) return;
    const cost = this.expansion.getSkillNextCost(id);
    if (!Number.isFinite(cost)) return;
    if (!this.economy.spend(cost, 'Skill Pemilik', `Latih ${def.name}`, 'upgrade')) {
      this.ui.showToast('Saldo belum cukup untuk melatih skill ini!');
      return;
    }
    this.expansion.upgradeSkill(id);
    const leveled = this.mission.addXp(110);
    this.sfx.levelUp();
    this.ui.showToast(`⚡ ${def.name} naik ke Lv.${this.expansion.getSkillLevel(id)}!`);
    if (leveled) this._handleLevelUp();
    this.saveGame(false);
  }

  hireEmployee(roleId) {
    const roleDef = EMPLOYEE_ROLES.find((r) => r.id === roleId);
    if (!roleDef) return;
    const maxCap = ROLE_MAX_CAPS[roleId] ?? 1;
    if (!this.employeeManager.canHireRole(roleId)) {
      this.ui.showToast(`⚠️ Kuota ${roleDef.title} sudah maksimal (${maxCap}/${maxCap})!`);
      return;
    }
    const minLvl = roleDef.minLevel ?? 1;
    if (this.mission.shopLevel < minLvl) {
      this.ui.showToast(`🔒 ${roleDef.title} baru terbuka di Level ${minLvl}!`);
      return;
    }
    if (!this.economy.spend(roleDef.hireCost, 'Rekrut Karyawan', `Rekrut ${roleDef.title}`, 'upgrade')) {
      this.ui.showToast('Saldo tidak cukup untuk merekrut karyawan!');
      return;
    }
    const emp = this.employeeManager.hire(roleId);
    if (!emp) return;
    this.mission.syncUpgrades(this.upgradeManager, this.employeeManager.employees.length);
    this.sfx.levelUp();
    this.ui.showToast(`👥 ${emp.title} bergabung (${this.employeeManager.getRoleCount(roleId)}/${maxCap})!`);
    this.saveGame(false);
  }

  upgradeEmployee(empId) {
    const emp = this.employeeManager.employees.find((e) => e.id === empId);
    if (!emp) return;
    const cost = this.employeeManager.getUpgradeCost(emp);
    if (!this.economy.spend(cost, 'Pelatihan Karyawan', `Upgrade ${emp.title}`, 'upgrade')) {
      this.ui.showToast('Saldo tidak cukup!');
      return;
    }
    this.employeeManager.upgradeEmployee(empId);
    this.sfx.levelUp();
    this.ui.showToast(`⬆️ ${emp.title} naik ke Lv.${emp.level}!`);
    this.saveGame(false);
  }

  setPlayerSkin(skinId) {
    this.player.applySkin(skinId);
    this.sfx.tap();
    this.ui.showToast('👕 Skin karakter diperbarui!');
    this.saveGame(false);
  }

  triggerPromoRush() {
    if (this.customerManager.rushEventActive) return;
    if (!this.economy.spend(35000, 'Promo Event', 'Iklan Warkop Ramai Pengunjung', 'upgrade')) {
      this.ui.showToast('Saldo tidak cukup!');
      return;
    }
    this.customerManager.rushEventActive = true;
    this.customerManager.rushEventRemaining = 30;
    this.sfx.levelUp();
    this.ui.showToast('🔥 Promo aktif! Pengunjung ramai berdatangan!');
  }

  claimDailyMission(id) {
    const res = this.mission.claimDailyMission(id);
    if (!res) return;
    this.economy.addIncome(res.rewardMoney, 'Misi Harian', res.title, 'bonus');
    this.sfx.coin();
    this.ui.showToast(`🎁 Klaim ${formatRupiah(res.rewardMoney)} + ${res.rewardXp} XP!`);
    if (res.leveledUp) this._handleLevelUp();
    this.saveGame(false);
  }

  claimAchievement(id) {
    const res = this.mission.claimAchievement(id);
    if (!res) return;
    this.economy.addIncome(res.rewardMoney, 'Achievement', res.title, 'bonus');
    this.sfx.levelUp();
    this.ui.showToast(`🏆 Achievement "${res.title}" +${formatRupiah(res.rewardMoney)}!`);
    if (res.leveledUp) this._handleLevelUp();
    this.saveGame(false);
  }

  applySetting(key, val, persist = true) {
    if (key === 'quality') {
      this.settings.quality = val;
      this.world.setQuality(val);
      if (this.renderer) this.renderer.shadowMap.enabled = val !== 'low';
      this._resizeRenderer();
    } else if (key === 'targetFps') {
      this.settings.targetFps = parseInt(val, 10) || 30;
      this.frameIntervalMs = 1000 / this.settings.targetFps;
    } else if (key === 'maxNpc') {
      this.settings.maxNpc = parseInt(val, 10) || 8;
      this.customerManager.setMaxCustomers(this.settings.maxNpc);
    } else if (key === 'sound') {
      this.settings.sound = !!val;
    } else if (key === 'sfxVolume') {
      this.settings.sfxVolume = Number(val);
    } else if (key === 'motor') {
      this.settings.motor = !!val;
    } else if (key === 'voice') {
      this.settings.voice = !!val;
    } else if (key === 'voiceVolume') {
      this.settings.voiceVolume = Number(val);
    } else if (key === 'voiceStyle') {
      this.settings.voiceStyle = val;
    } else if (key === 'music') {
      this.settings.music = !!val;
    } else if (key === 'musicVolume') {
      this.settings.musicVolume = Number(val);
    } else if (key === 'buttonSize') {
      this.settings.buttonSize = val;
    } else if (key === 'camSens') {
      this.settings.camSens = Number(val);
    } else if (key === 'showBubbles') {
      this.settings.showBubbles = !!val;
    } else if (key === 'showFps') {
      this.settings.showFps = !!val;
      this.ui.updateFpsVisibility?.(this.settings.showFps);
    }
    this._syncAudioAndControlSettings();
    this.sfx.updateRainVolume?.();
    if (persist) this.saveGame(false);
  }

  _buildSavePayload() {
    return {
      freshZeroV4: true,
      settings: this.settings,
      playerSkin: this.player.skinId,
      products: this.catalog.serialize(),
      inventory: this.inventory.serialize(),
      economy: this.economy.serialize(),
      upgrades: this.upgradeManager.serialize(),
      upgradesCustom: this.upgradeManager.customization,
      mission: this.mission.serialize(),
      expansion: this.expansion.serialize(),
      employees: this.employeeManager.serialize(),
      reviews: (this.customerManager.reviews || []).slice(0, 15),
      dailySalesByProd: this.customerManager.dailySalesByProd || {},
      world: {
        day: this.world.day,
        timeOfDay: this.world.timeOfDay,
        weather: this.world.weather,
        isShopOpen: this.world.isShopOpen,
        isRestTime: this.world.isRestTime,
        dirtySinkCount: this.world.dirtySinkCount || 0,
      },
    };
  }

  async saveGame(showMsg = false) {
    await this.saveManager.save(this._buildSavePayload());
    if (showMsg) this.ui.showToast('💾 Tersimpan aman di perangkat!');
  }

  async resetGame() {
    await this.saveManager.clear();
    window.location.reload();
  }

  _loop(now) {
    requestAnimationFrame((t) => this._loop(t));

    const elapsedMs = now - this.lastFrameTime;
    if (elapsedMs < this.frameIntervalMs - 1) return;
    this.lastFrameTime = now;

    const dt = Math.min(0.08, elapsedMs / 1000);

    // Animasi jarum mini-game memasak sendiri
    if (this.interactiveCook) {
      this.interactiveCook.posPct += this.interactiveCook.dir * this.interactiveCook.speed * dt;
      if (this.interactiveCook.posPct >= 95) {
        this.interactiveCook.posPct = 95;
        this.interactiveCook.dir = -1;
      } else if (this.interactiveCook.posPct <= 5) {
        this.interactiveCook.posPct = 5;
        this.interactiveCook.dir = 1;
      }
      this.ui.updateCookNeedle(this.interactiveCook.posPct);
    }

    if (this.activePlayerTask) {
      this.activePlayerTask.elapsed += dt;
      if (this.activePlayerTask.elapsed >= this.activePlayerTask.duration) {
        const doneFn = this.activePlayerTask.onComplete;
        this.activePlayerTask = null;
        this.player.setActionState('idle');
        doneFn();
      }
    }

    // Area jelajah Open World Desa diperluas mencakup semua cabang fisik & Toko Grosir
    const bounds = {
      minX: -48,
      maxX: 48,
      minZ: -26,
      maxZ: 38,
    };

    // Saat naik motor, gunakan tombol setir Kiri/Kanan & pedal Maju/Mundur (tanpa analog)
    let activeInput = this.moveInput;
    if (this.player.isRidingBike) {
      const k = this._heldKeys;
      const steerR = (this.vehicleInput.right || k?.has('KeyD') || k?.has('ArrowRight')) ? 1 : 0;
      const steerL = (this.vehicleInput.left || k?.has('KeyA') || k?.has('ArrowLeft')) ? 1 : 0;
      const goFwd = (this.vehicleInput.forward || k?.has('KeyW') || k?.has('ArrowUp')) ? 1 : 0;
      const goBack = (this.vehicleInput.backward || k?.has('KeyS') || k?.has('ArrowDown')) ? 1 : 0;
      activeInput = {
        x: steerR - steerL,
        y: goBack - goFwd,
      };
    }

    this.player.update(
      dt,
      activeInput,
      this.cameraController.yaw,
      this.world.colliders,
      bounds,
      this.world.stairInfo,
      (x, z, y) => this.world.getFloorHeightAt(x, z, y)
    );
    if (this.player.isRidingBike) {
      const spdEl = document.getElementById('veh-speed-val');
      if (spdEl) {
        const kmh = Math.round(Math.abs(this.player.bikeSpeed) * 5.2);
        if (this._lastKmh !== kmh) {
          this._lastKmh = kmh;
          spdEl.textContent = String(kmh);
        }
      }
      if (Math.abs(this.player.bikeSpeed) > 1.5) {
        this._revCooldown -= dt;
        if (this._revCooldown <= 0) {
          this._revCooldown = 0.55;
          this.sfx.playBikeRev(Math.abs(this.player.bikeSpeed) / 14.5);
        }
      }
    }
    this.cameraController.update(dt, this.player.group.position, {
      isRiding: this.player.isRidingBike,
      bikeYaw: this.player.bikeYaw,
      bikeSpeed: this.player.bikeSpeed,
    });

    const worldEvents = this.world.update(
      dt,
      this.camera.position,
      this.player.group.position,
      this.cameraController.mode
    );
    if (worldEvents.weatherChanged) {
      this.sfx.setRainActive(this.world.weather === 'hujan');
      if (this.world.windLeafGroup) {
        this.world.windLeafGroup.visible = this.world.weather === 'berangin';
      }
      const wLabel =
        this.world.weather === 'hujan'
          ? '🌧️ Hujan turun! Kopi & mie hangat laris +20% tip!'
          : this.world.weather === 'berangin'
            ? '🍃 Angin sore berhembus! Daun beterbangan & kopi hangat laris!'
            : this.world.weather === 'panas'
              ? '🔥 Cuaca Panas Terik! Permintaan es teh & minuman dingin naik!'
              : '☀️ Cuaca kembali cerah.';
      this.ui.showToast(wLabel);
    }
    if (worldEvents.passedVehicleType) {
      this.sfx.playMotorPass(worldEvents.passedVehicleType === 'car');
    }
    if (worldEvents.restTimeReached) {
      this.sfx.playTone(520, 0.18, 'sine', 0.12);
      this.ui.showToast('🌙 Sudah jam 22:00 malam! Waktunya istirahat & lihat laporan hari ini.');
      this.openDaySummary();
      this.saveGame(false);
    }

    // Tracker FPS rolling setiap 0.4 detik
    this._fpsFrames += 1;
    this._fpsAccum += elapsedMs;
    if (this._fpsAccum >= 400) {
      this.currentFps = Math.round((this._fpsFrames * 1000) / this._fpsAccum);
      this._fpsFrames = 0;
      this._fpsAccum = 0;
      this.ui.updateFpsBadge?.(this.currentFps, this.settings.showFps !== false);
    }

    // Setoran pasif cabang warkop & Warung Samping setiap 22 detik (jeda saat jam istirahat)
    if (!this.world.isRestTime) {
      const passive = this.expansion.update(dt, this.mission.shopLevel);
      if (passive.totalIncome > 0) {
        if (passive.branchIncome > 0) {
          this.economy.addIncome(passive.branchIncome, 'Setoran Cabang', 'Pendapatan pasif cabang & waralaba', 'cabang');
        }
        if (passive.sideWarungIncome > 0) {
          this.economy.addIncome(passive.sideWarungIncome, 'Warung Samping', 'Pendapatan pasif Warung Samping', 'cabang');
        }
        this.sfx.coin();
        const label =
          passive.sideWarungIncome > 0 && passive.branchIncome > 0
            ? 'Cabang & Warung Samping'
            : passive.sideWarungIncome > 0
              ? 'Warung Samping'
              : 'Setoran Cabang';
        this.ui.showPaymentNotification(passive.totalIncome, label);
      }
    }

    // Lagu backsound kafe santai berulang otomatis
    this.sfx.updateBacksound(dt);

    const cb = this._callbacks();
    this.customerManager.update(dt, cb);
    this.employeeManager.update(dt, cb, this.expansion.getEmployeeSpeedBonus());

    // Bunyi bel pintu ketika pembeli baru datang
    const curCount = this.customerManager.customers.length;
    if (curCount > this.prevCustomerCount) {
      this.sfx.doorBell();
    }
    this.prevCustomerCount = curCount;

    // Cooldown elus kucing, pendapatan pasif Mesin Capit Arcade & update papan tulis A-board
    if (this._catPetCooldown > 0) this._catPetCooldown = Math.max(0, this._catPetCooldown - dt);
    if (!this.world.isRestTime && this.world.isShopOpen) {
      this._arcadeTimer -= dt;
      if (this._arcadeTimer <= 0) {
        this._arcadeTimer = 18;
        const coinIncome = Math.round((16000 + Math.random() * 14000) / 1000) * 1000;
        this.economy.addIncome(coinIncome, 'Mesin Capit Arcade', 'Pendapatan koin hiburan pengunjung', 'bonus');
        this.sfx.coin();
        this.ui.showPaymentNotification(coinIncome, 'Mesin Capit');
      }
    }
    this._aBoardTimer -= dt;
    if (this._aBoardTimer <= 0) {
      this._aBoardTimer = 2.5;
      const promo = this.customerManager.getActivePromoLabel?.();
      if (promo) {
        this.world.updateABoard?.(promo.title, promo.sub, promo.color || '#facc15');
      }
    }

    const promptInfo = this._getNearestInteractPrompt();
    const promptKey = `${!!promptInfo?.available}|${promptInfo?.label || ''}`;
    this._hudAccum += dt;
    if (this._hudAccum >= 0.2 || promptKey !== this._lastPromptKey) {
      this._hudAccum = 0;
      this._lastPromptKey = promptKey;
      this.ui.updateHUD(promptInfo);
    }
    this._bubbleAccum += dt;
    if (this._bubbleAccum >= 0.065) {
      this._bubbleAccum = 0;
      this.ui.updateSpeechBubbles(this.customerManager.customers, this.camera);
    }

    // Auto-save berkala setiap 10 detik ke perangkat
    this.autoSaveAccum += dt;
    if (this.autoSaveAccum >= 10) {
      this.autoSaveAccum = 0;
      this.saveGame(false);
    }

    if (this.renderer) {
      this.renderer.render(this.scene, this.camera);
    } else if (this.ctx2d) {
      this._render2DFallback();
    }
  }

  _render2DFallback() {
    const ctx = this.ctx2d;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.fillStyle = this.world.timeOfDay >= 18.2 ? '#141b2d' : '#588157';
    ctx.fillRect(0, 0, w, h);

    const scale = Math.min(w, h) / 24;
    const cx = w / 2;
    const cy = h / 2;
    const toScreen = (p) => [cx + p.x * scale, cy + p.z * scale];

    ctx.fillStyle = '#334155';
    ctx.fillRect(0, cy + 6.5 * scale, w, 8 * scale);
    ctx.fillStyle = '#7c5c43';
    ctx.fillRect(cx - 7 * scale, cy - 8 * scale, 14 * scale, 12 * scale);

    ctx.fillStyle = '#f59e0b';
    for (const st of Object.values(this.world.stations)) {
      const [sx, sy] = toScreen(st.pos);
      ctx.fillRect(sx - 12, sy - 8, 24, 16);
    }
    for (const t of this.world.tables) {
      const [tx, ty] = toScreen(t.pos);
      ctx.fillStyle = t.state === 'dirty' ? '#ef4444' : t.state === 'occupied' ? '#38bdf8' : '#d97706';
      ctx.fillRect(tx - 10, ty - 8, 20, 16);
    }
    ctx.fillStyle = '#22c55e';
    for (const c of this.customerManager.customers) {
      const [px, py] = toScreen(c.mesh.group.position);
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#60a5fa';
    for (const e of this.employeeManager.employees) {
      const [px, py] = toScreen(e.mesh.group.position);
      ctx.beginPath();
      ctx.arc(px, py, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    const [plx, ply] = toScreen(this.player.group.position);
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(plx, ply, 9, 0, Math.PI * 2);
    ctx.fill();
  }
}

function bootWarkopGame() {
  const game = new WarkopGame();
  game.start().catch((err) => {
    console.error('Warkop 3D startup error:', err);
    if (window.AndroidBridge?.onGameReady) {
      window.AndroidBridge.onGameReady();
    }
  });
}

if (document.readyState === 'loading') {
  window.addEventListener('DOMContentLoaded', bootWarkopGame);
} else {
  bootWarkopGame();
}
