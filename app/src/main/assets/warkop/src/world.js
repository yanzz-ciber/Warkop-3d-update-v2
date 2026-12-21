// Dunia 3D Warkop Indonesia: Lingkungan jalan raya, bangunan bertingkat, stasiun kerja, meja dinamis,
// kendaraan lalu-lalang, siklus waktu (Pagi/Siang/Sore/Malam), cuaca Hujan, serta optimasi LOD.

import * as THREE from '../vendor/three.module.min.js';
import {
  getAsphaltTexture,
  getBrickTexture,
  getGrassTexture,
  getKuotaSignTexture,
  getMenuBoardTexture,
  getPosScreenTexture,
  getQrisStandTexture,
  getRoofTexture,
  getTileFloorTexture,
  getWoodTexture,
} from './textures.js';
import {
  createRealisticHumanoid,
  createRealisticMotor,
  createRealisticCar,
  createDetailedEspressoMachine,
  createBlenderAndCooker,
  createNobarTV,
  createVintageRadio,
  createStringLights,
  createDirtyDishMesh,
  createServedMealMesh,
  createCatMesh,
  createArcadeMachine,
  createDishSinkStation,
  createPlushSofa,
  stdMat,
} from './models.js';
import { CUSTOMIZATION_OPTIONS } from './upgrade.js';
import { BRANCH_DEFINITIONS, GROSIR_POS } from './expansion.js';

function createSignTexture(text, bgColor, textColor, borderColor = '#f6c469') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 8;
  ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);
  ctx.fillStyle = textColor;
  ctx.font = 'bold 46px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class WarkopWorld {
  constructor(scene, upgradeManager, expansionManager = null) {
    this.scene = scene;
    this.upgradeManager = upgradeManager;
    this.expansionManager = expansionManager;
    this.quality = 'medium';

    // Grup utama
    this.envGroup = new THREE.Group();
    this.warkopGroup = new THREE.Group();
    this.tablesGroup = new THREE.Group();
    this.branchGroup = new THREE.Group();
    this.vehicleGroup = new THREE.Group();
    this.rainGroup = new THREE.Group();

    scene.add(this.envGroup);
    scene.add(this.warkopGroup);
    scene.add(this.tablesGroup);
    scene.add(this.branchGroup);
    scene.add(this.vehicleGroup);
    scene.add(this.rainGroup);

    this.playerBike = null;
    this.ojolScooter = null;
    this.ojolState = { active: false, phase: 'idle', timer: 0, targetX: 6.2, laneZ: 9.85, driverOut: false };
    this.cateringCar = null;
    this.cateringState = { active: false, phase: 'idle', timer: 0, targetX: -6.2, laneZ: 11.9, driverOut: false };
    this.groupCar = null;
    this.groupCarState = { active: false, phase: 'idle', timer: 0, targetX: 0.2, laneZ: 10.35 };
    this.cat = null;
    this.catState = { phase: 'walk', timer: 4, targetX: 1.5, targetZ: 6.3, animTime: 0 };
    this.arcadeMachine = null;
    this.sinkObj = null;
    this.dirtySinkCount = 0;
    this.aBoardGroup = null;
    this.aBoardMat = null;
    this._lastABoardKey = '';
    this.festiveBannerGroup = null;
    this.windLeafGroup = new THREE.Group();
    this.windLeafPoints = null;
    this.windLeafPositions = null;
    scene.add(this.windLeafGroup);
    this._lodAccum = 0;
    this.branchColliders = [];
    this.branchStations = {};
    this.branchFloors = [];
    this.branchRoofFades = [];
    this.branchAgents = [];
    this.tvScreens = [];

    // Koleksi objek dinamis
    this.tables = [];
    this.stations = {};
    this.ceilingFans = [];
    this.streetLampBulbs = [];
    this.streetLampLights = [];
    this.warkopLights = [];
    this.neonSignMat = null;
    this.openSignMat = null;
    this.vehicles = [];
    this.lodObjects = [];
    this.envColliders = [];
    this.colliders = []; // { minX, maxX, minZ, maxZ, floor?: 0 | 1 | 'all' }
    this.roofFadeMeshes = [];
    this.floor2FadeMeshes = [];
    this.steamPuffs = [];
    this.stairInfo = null;
    this.frontZ = 4.6;
    this.frontWidth = 18.6;
    this.wallHeight = 3.45;
    this.isShopOpen = true;
    this.isRestTime = false;

    // Pool geometri & material statis untuk mengurangi alokasi GPU dan draw-state
    this._unitBoxGeo = new THREE.BoxGeometry(1, 1, 1);
    this._matPool = new Map();
    this._skyColor = new THREE.Color(0x7ec8f2);
    this._lastLightKey = '';

    // Pencahayaan hangat & fill light untuk grafis lebih tajam dan hidup
    this.hemiLight = new THREE.HemisphereLight(0xfff6e5, 0x4b3a2e, 0.96);
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff3d6, 1.45);
    this.sunLight.position.set(18, 28, 16);
    this.sunLight.castShadow = true;
    // Resolusi bayangan hemat GPU (4x lebih ringan di WebView Android, tetap tajam)
    this.sunLight.shadow.mapSize.set(512, 512);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 75;
    const d = 24;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0008;
    scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(0xcbdfff, 0.42);
    this.fillLight.position.set(-16, 14, -14);
    scene.add(this.fillLight);

    // Waktu & Cuaca (cerah | panas | hujan)
    this.day = 1;
    this.timeOfDay = 7.0; // Jam 07:00 pagi
    this.weather = 'cerah';
    this.weatherTimer = 50;
    this.rainPoints = null;
    this.rainPositions = null;

    this._buildEnvironment();
    this._buildTokoGrosir();
    this._buildRainSystem();
    this._buildWindLeavesSystem();
    this.rebuildWarkop();
    this._spawnVehicles();
    this._spawnPlayerBike();
    this._spawnOjolScooter();
    this._spawnCateringCar();
    this._spawnGroupCar();
    this._spawnCat();
  }

  getCalendarEvent() {
    const d = this.day || 1;
    if (d % 10 === 0) {
      return { id: 'festival', label: '🎉 Festival Hari Raya', crowdMult: 1.5, tipBonus: 0.4, festive: true };
    }
    if (d % 7 === 6) {
      return { id: 'malam_minggu', label: '🎶 Malam Minggu', crowdMult: 1.35, tipBonus: 0.25, festive: true };
    }
    if (d % 7 === 0) {
      return { id: 'akhir_pekan', label: '👨‍👩‍👧 Akhir Pekan', crowdMult: 1.28, tipBonus: 0.15, festive: false };
    }
    return { id: 'normal', label: '', crowdMult: 1.0, tipBonus: 0, festive: false };
  }

  applyBikeColor(hex) {
    if (this.playerBike?.bodyMat && Number.isFinite(hex)) {
      this.playerBike.bodyMat.color.setHex(hex);
      this.playerBike.bodyMat.needsUpdate = true;
    }
  }

  addDirtyDishesToSink(count = 1) {
    this.dirtySinkCount = Math.min(18, (this.dirtySinkCount || 0) + count);
    this._refreshSinkVisual();
  }

  washSinkDishes(count = 1) {
    const washed = Math.min(this.dirtySinkCount || 0, count);
    this.dirtySinkCount = Math.max(0, (this.dirtySinkCount || 0) - washed);
    this._refreshSinkVisual();
    return washed;
  }

  _refreshSinkVisual() {
    const plates = this.sinkObj?.plates;
    if (!plates) return;
    const show = Math.min(plates.length, this.dirtySinkCount || 0);
    for (let i = 0; i < plates.length; i++) {
      plates[i].visible = i < show;
    }
  }

  updateABoard(headline, subline = '', borderHex = '#facc15') {
    if (!this.aBoardMat) return;
    const key = `${headline}|${subline}|${borderHex}`;
    if (key === this._lastABoardKey) return;
    this._lastABoardKey = key;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 320;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MENU & PROMO', canvas.width / 2, 54);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px sans-serif';
    const words = String(headline || 'WARKOP 3D BUKA').split(' ');
    let line = '';
    let y = 118;
    for (const w of words) {
      if ((line + ' ' + w).trim().length > 14) {
        ctx.fillText(line.trim(), canvas.width / 2, y);
        line = w;
        y += 32;
      } else {
        line += ' ' + w;
      }
    }
    if (line.trim()) ctx.fillText(line.trim(), canvas.width / 2, y);
    ctx.fillStyle = '#86efac';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText(String(subline || 'Kopi & Mie Hangat!').slice(0, 22), canvas.width / 2, 246);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '16px sans-serif';
    ctx.fillText('Silakan Masuk!', canvas.width / 2, 286);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    if (this.aBoardMat.map) this.aBoardMat.map.dispose();
    this.aBoardMat.map = tex;
    this.aBoardMat.needsUpdate = true;
  }

  // Fungsi akurat ketinggian lantai (Lantai 1 = 0.16, Luar = 0.0, Tangga linier, Lantai 2 = y2)
  getFloorHeightAt(x, z, curY = 0) {
    const st = this.stairInfo;
    if (st) {
      const onStairX = x >= st.minX - 0.12 && x <= st.maxX + 0.12;
      const onStairZ = z >= st.topZ - 0.15 && z <= st.bottomZ + 0.15;
      if (onStairX && onStairZ && (curY > 0.4 || Math.abs(x - st.centerX) <= (st.maxX - st.minX) * 0.52)) {
        const t = Math.max(0, Math.min(1, (st.bottomZ - z) / (st.bottomZ - st.topZ)));
        return (st.baseY ?? 0.16) + t * (st.topY - (st.baseY ?? 0.16));
      }
      const inCutout = x >= st.minX - 0.18 && z >= st.topZ && z <= st.bottomZ + 0.35;
      if (curY >= st.topY - 0.55 && !inCutout) {
        const f2 = st.floor2Bounds;
        if (!f2 || (x >= f2.minX - 0.6 && x <= f2.maxX + 0.6 && z >= f2.minZ - 0.6 && z <= f2.maxZ + 0.6)) {
          return st.topY;
        }
      }
    }
    const halfW = (this.frontWidth || 18.6) / 2;
    const insideMain = Math.abs(x) <= halfW && z >= -10.5 && z <= (this.frontZ ?? 4.6) + 0.15;
    const vip = this.upgradeManager.getLevel('vip_room') > 0;
    const insideVip = vip && x < -halfW && x >= -halfW - 5.2 && z >= -3.0 && z <= 2.8;
    if (insideMain || insideVip) return 0.16;
    if (this.branchFloors) {
      for (const bf of this.branchFloors) {
        if (x >= bf.minX && x <= bf.maxX && z >= bf.minZ && z <= bf.maxZ) {
          return bf.y;
        }
      }
    }
    return 0.0;
  }

  setQuality(quality) {
    this.quality = quality;
    const shadowsEnabled = quality !== 'low';
    this.sunLight.castShadow = shadowsEnabled;
    if (quality === 'high') {
      this.sunLight.shadow.mapSize.set(1536, 1536);
    } else if (quality === 'medium') {
      this.sunLight.shadow.mapSize.set(1024, 1024);
    }
    this._lastLightKey = '';
    for (const l of this.streetLampLights) {
      l.visible = quality !== 'low' && l.intensity > 0.01;
    }
    for (const wl of this.warkopLights) {
      wl.visible = quality !== 'low';
    }
  }

  _getPooledStdMat(color, roughness, metalness, emissive, emissiveIntensity) {
    const key = `${color}|${roughness}|${metalness}|${emissive}|${emissiveIntensity}`;
    let mat = this._matPool.get(key);
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        emissive,
        emissiveIntensity,
      });
      mat.userData.pooled = true;
      this._matPool.set(key, mat);
    }
    return mat;
  }

  _addBox(parent, w, h, d, color, x, y, z, options = {}) {
    const roughness = options.roughness ?? 0.78;
    const metalness = options.metalness ?? 0.08;
    const emissive = options.emissive ?? 0x000000;
    const emissiveIntensity = options.emissiveIntensity ?? 0;
    const usePool = !options.map && !options.transparent && !options.uniqueMat && (options.opacity ?? 1) >= 1;

    const mat = usePool
      ? this._getPooledStdMat(color, roughness, metalness, emissive, emissiveIntensity)
      : new THREE.MeshStandardMaterial({
          color: options.map ? 0xffffff : color,
          map: options.map ?? null,
          roughness,
          metalness,
          emissive,
          emissiveIntensity,
          transparent: options.transparent ?? false,
          opacity: options.opacity ?? 1,
        });

    const mesh = new THREE.Mesh(this._unitBoxGeo, mat);
    mesh.scale.set(w, h, d);
    mesh.position.set(x, y, z);
    mesh.castShadow = options.castShadow ?? true;
    mesh.receiveShadow = options.receiveShadow ?? true;
    if (options.rotY) mesh.rotation.y = options.rotY;
    if (options.rotX) mesh.rotation.x = options.rotX;
    if (options.rotZ) mesh.rotation.z = options.rotZ;
    if (options.static !== false) {
      mesh.updateMatrix();
      mesh.matrixAutoUpdate = false;
    }
    parent.add(mesh);
    return mesh;
  }

  _addCyl(parent, rt, rb, h, color, x, y, z, segs = 10, options = {}) {
    const geo = new THREE.CylinderGeometry(rt, rb, h, segs);
    const mat = this._getPooledStdMat(
      color,
      options.roughness ?? 0.75,
      options.metalness ?? 0.1,
      options.emissive ?? 0x000000,
      options.emissiveIntensity ?? 0
    );
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = options.castShadow ?? true;
    mesh.receiveShadow = options.receiveShadow ?? true;
    if (options.rotX) mesh.rotation.x = options.rotX;
    if (options.rotY) mesh.rotation.y = options.rotY;
    if (options.rotZ) mesh.rotation.z = options.rotZ;
    if (options.static !== false) {
      mesh.updateMatrix();
      mesh.matrixAutoUpdate = false;
    }
    parent.add(mesh);
    return mesh;
  }

  _buildEnvironment() {
    // Tanah rumput & komplek luas bertekstur (diperluas untuk cabang fisik & Toko Grosir)
    const groundGeo = new THREE.PlaneGeometry(170, 150);
    const groundMat = new THREE.MeshStandardMaterial({
      map: getGrassTexture(),
      roughness: 0.95,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    this.envGroup.add(ground);

    // Jalan Raya Aspal bertekstur (z = 9.7 .. 17.9)
    this._addBox(this.envGroup, 165, 0.08, 8.2, 0x2d3036, 0, 0.0, 13.8, {
      castShadow: false,
      roughness: 0.92,
      map: getAsphaltTexture(),
    });

    // Garis marka jalan putus-putus
    for (let x = -60; x <= 60; x += 6) {
      this._addBox(this.envGroup, 2.8, 0.02, 0.18, 0xf3f4f6, x, 0.05, 13.8, {
        castShadow: false,
      });
    }

    // Zebra Cross di depan Warkop
    for (let z = 10.4; z <= 17.2; z += 1.1) {
      this._addBox(this.envGroup, 2.4, 0.02, 0.48, 0xf8fafc, 0, 0.05, z, { castShadow: false });
    }

    // Trotoar depan (z = 7.1 .. 9.6)
    this._addBox(this.envGroup, 140, 0.16, 2.5, 0x9ca3af, 0, 0.06, 8.35, {
      castShadow: false,
      roughness: 0.88,
    });
    // Kanstin merah-putih khas Indonesia
    for (let x = -46; x <= 46; x += 2) {
      const isRed = Math.abs(x) % 4 === 0;
      this._addBox(this.envGroup, 1.95, 0.18, 0.22, isRed ? 0xc8372d : 0xf1f5f9, x, 0.08, 9.58, {
        castShadow: false,
      });
    }

    // Slot Parkir Skutik Pemain (bebas halangan, tidak tersangkut tembok/kanopi)
    this._addBox(this.envGroup, 3.6, 0.025, 2.0, 0x334155, -12.0, 0.145, 8.25, { castShadow: false });
    this._addBox(this.envGroup, 3.6, 0.03, 0.09, 0xfacc15, -12.0, 0.15, 7.28, { castShadow: false });
    this._addBox(this.envGroup, 3.6, 0.03, 0.09, 0xfacc15, -12.0, 0.15, 9.22, { castShadow: false });
    this._addBox(this.envGroup, 0.09, 0.03, 2.0, 0xfacc15, -13.78, 0.15, 8.25, { castShadow: false });
    this._addBox(this.envGroup, 0.09, 0.03, 2.0, 0xfacc15, -10.22, 0.15, 8.25, { castShadow: false });
    const pSignTex = createSignTexture('P MOTOR', '#0369a1', '#ffffff', '#facc15');
    const pSign = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.55, 0.08),
      new THREE.MeshStandardMaterial({ map: pSignTex, roughness: 0.5 })
    );
    pSign.position.set(-14.05, 1.35, 7.35);
    this.envGroup.add(pSign);
    this._addCyl(this.envGroup, 0.035, 0.04, 1.25, 0x475569, -14.05, 0.72, 7.35, 6);

    // Trotoar seberang jalan (z = 18.0 .. 20.5)
    this._addBox(this.envGroup, 140, 0.16, 2.5, 0x9ca3af, 0, 0.06, 19.25, {
      castShadow: false,
    });

    // === RUMAH WARGA (geser rapi agar tidak bentrok cabang fisik & Toko Grosir) ===
    this._buildIndonesianHouse(-24, -18, 0xfef3c7, 0xb45309);
    this._buildIndonesianHouse(0, -21, 0xd1fae5, 0x9a3412, 0);
    this._buildIndonesianHouse(24, -20, 0xe0f2fe, 0x991b1b, 0);
    this.envColliders.push(
      { minX: -28.0, maxX: -20.0, minZ: -21.5, maxZ: -14.2, floor: 'all' },
      { minX: -4.0, maxX: 4.0, minZ: -24.5, maxZ: -17.2, floor: 'all' },
      { minX: 20.0, maxX: 28.0, minZ: -23.5, maxZ: -16.2, floor: 'all' }
    );

    // === MINIMARKET (seberang jalan) ===
    this._buildMinimarket(0, 25.5);
    this.envColliders.push({ minX: -5.4, maxX: 5.4, minZ: 21.8, maxZ: 29.2, floor: 'all' });

    // === BANGKU TAMAN DESA ===
    this._buildParkBench(-13.5, 21.8);
    this._buildParkBench(13.5, 21.8);

    // === LAMPU JALAN ===
    const lampPositions = [
      [-18, 9.15],
      [-6, 9.15],
      [7, 9.15],
      [19, 9.15],
      [-11, 18.2],
      [11, 18.2],
    ];
    for (const [lx, lz] of lampPositions) {
      this._buildStreetLamp(lx, lz);
    }

    // === PEPOHONAN TROPIS ===
    const treePositions = [
      [-18.5, 7.3],
      [17.5, 7.3],
      [-32, 7.4],
      [31, 7.4],
      [-17, -14],
      [17, -14],
      [-10.5, 21.6],
      [9.5, 21.6],
      [-43, 21.5],
      [43, 21.5],
    ];
    for (const [tx, tz] of treePositions) {
      this._buildTree(tx, tz);
    }

    // Jalan setapak penghubung menuju cabang-cabang fisik
    this._addBox(this.envGroup, 6.5, 0.04, 16, 0xbcb3a3, -34, 0.01, 20.5, { castShadow: false });
    this._addBox(this.envGroup, 6.5, 0.04, 16, 0xbcb3a3, 34, 0.01, 20.5, { castShadow: false });
    this._addBox(this.envGroup, 5.5, 0.04, 20, 0xbcb3a3, -34, 0.01, 0, { castShadow: false });
    this._addBox(this.envGroup, 5.5, 0.04, 20, 0xbcb3a3, 34, 0.01, 0, { castShadow: false });
  }

  _buildTokoGrosir() {
    const gx = GROSIR_POS.x;
    const gz = GROSIR_POS.z;
    const g = new THREE.Group();
    g.position.set(gx, 0, gz);
    g.rotation.y = Math.PI;

    // Lantai keramik teras grosir
    this._addBox(g, 11.4, 0.14, 8.6, 0xd6d3d1, 0, 0.07, 0.4, { castShadow: false });
    // Bangunan utama gudang grosir
    this._addBox(g, 9.8, 3.8, 6.6, 0xfef3c7, 0, 1.9, -0.4);
    this._addBox(g, 10.2, 0.4, 7.0, 0x059669, 0, 3.9, -0.4);
    this._addBox(g, 10.4, 0.25, 7.2, 0xfacc15, 0, 3.55, -0.4);
    // Kanopi bergaris hijau-kuning
    this._addBox(g, 10.2, 0.14, 2.2, 0x047857, 0, 2.95, 3.8, { rotX: 0.22 });
    // Karung beras & peti bahan warkop di teras
    for (const [bx, bz, c] of [[-3.2, 3.2, 0xfde68a], [-2.1, 3.3, 0xf5f5f4], [-3.2, 2.4, 0xd6d3d1]]) {
      this._addCyl(g, 0.34, 0.38, 0.72, c, bx, 0.42, bz, 10);
    }
    this._addBox(g, 1.1, 0.72, 0.85, 0xb45309, 3.0, 0.42, 3.1);
    this._addBox(g, 1.0, 0.65, 0.8, 0xd97706, 3.0, 1.1, 3.1);
    // Pintu kaca terbuka
    this._addBox(g, 3.4, 2.4, 0.12, 0x1e293b, 0, 1.2, 2.92);
    this._addBox(g, 3.0, 2.2, 0.08, 0x7dd3fc, 0, 1.15, 2.96, { transparent: true, opacity: 0.45 });

    const signTex = createSignTexture('TOKO GROSIR -20%', '#065f46', '#fde047', '#34d399');
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 1.15, 0.22),
      new THREE.MeshStandardMaterial({ map: signTex, emissive: 0x059669, emissiveIntensity: 0.32 })
    );
    sign.position.set(0, 4.75, 2.98);
    g.add(sign);

    this.envGroup.add(g);
    this.envColliders.push({ minX: gx - 5.2, maxX: gx + 5.2, minZ: gz - 3.6, maxZ: gz + 3.2, floor: 'all' });
    this.lodObjects.push({ group: g, maxDist: 75 });
  }

  _buildPhysicalBranches() {
    this._clearGroup(this.branchGroup);
    this.branchColliders = [];
    this.branchStations = {};
    this.branchFloors = [];
    this.branchRoofFades = [];
    this.branchAgents = [];
    this.lodObjects = this.lodObjects.filter((entry) => !entry.isBranch);
    if (!this.expansionManager) return;

    const addBranchTable = (parent, lx, lz, accentColor, seatCount = 2, seed = 0) => {
      const tbl = new THREE.Group();
      tbl.position.set(lx, 0.16, lz);
      // Daun meja kayu
      this._addBox(tbl, 1.35, 0.07, 0.85, 0x8a5228, 0, 0.72, 0);
      this._addBox(tbl, 0.08, 0.72, 0.08, 0x334155, -0.56, 0.36, -0.32);
      this._addBox(tbl, 0.08, 0.72, 0.08, 0x334155, 0.56, 0.36, -0.32);
      this._addBox(tbl, 0.08, 0.72, 0.08, 0x334155, -0.56, 0.36, 0.32);
      this._addBox(tbl, 0.08, 0.72, 0.08, 0x334155, 0.56, 0.36, 0.32);

      // Gelas kopi & piring sajian di meja (tampil saat pembeli benar-benar duduk makan!)
      const meal = createServedMealMesh();
      meal.position.set(0, 0.76, 0);
      meal.scale.setScalar(0.85);
      meal.visible = false;
      tbl.add(meal);

      const stoolColors = [accentColor, 0xdc2626, 0x0f766e, 0xd97706];
      const seatOffsets = [
        { sx: -0.88, sz: 0, rot: Math.PI / 2 },
        { sx: 0.88, sz: 0, rot: -Math.PI / 2 },
      ];
      const seatList = [];
      for (let i = 0; i < Math.min(seatCount, seatOffsets.length); i++) {
        const { sx, sz, rot } = seatOffsets[i];
        this._addCyl(tbl, 0.21, 0.24, 0.06, stoolColors[(seed + i) % stoolColors.length], sx, 0.44, sz, 10);
        this._addCyl(tbl, 0.03, 0.04, 0.44, 0x1e293b, sx, 0.22, sz, 6);
        seatList.push({
          x: lx + sx,
          z: lz + sz,
          rot,
          isInner: (lx < 0 && sx > 0) || (lx > 0 && sx < 0),
          mealRef: meal,
          occupiedBy: null,
        });
      }
      parent.add(tbl);
      return seatList;
    };

    const branchColors = {
      gerobak_keliling: 0xb45309,
      warkop_kampus: 0xd97706,
      warkop_stasiun: 0x0284c7,
      warkop_mall: 0x1e293b,
      waralaba_nusantara: 0x7c2d12,
    };

    for (let idx = 0; idx < BRANCH_DEFINITIONS.length; idx++) {
      const def = BRANCH_DEFINITIONS[idx];
      const lvl = this.expansionManager.getBranchLevel(def.id);
      const bx = def.worldX;
      const bz = def.worldZ;
      const rotY = bz > 15 ? Math.PI : 0; // menghadap jalan raya
      const facing = rotY === Math.PI ? -1 : 1;
      const g = new THREE.Group();
      g.position.set(bx, 0, bz);
      g.rotation.y = rotY;

      const owned = lvl > 0;
      const accent = owned ? branchColors[def.id] || 0xb45309 : 0x64748b;
      const wallCol = owned ? 0xf5e9d6 : 0xd6d3d1;
      const tileTex = getTileFloorTexture('#e8dfd3', '#d4c6b2', 4, 3);

      // Konversi kotak lokal (lx, lz) ke koordinat dunia dengan memperhitungkan rotY
      const addLocalCollider = (lx1, lx2, lz1, lz2) => {
        const x1 = rotY === Math.PI ? bx - lx2 : bx + lx1;
        const x2 = rotY === Math.PI ? bx - lx1 : bx + lx2;
        const z1 = rotY === Math.PI ? bz - lz2 : bz + lz1;
        const z2 = rotY === Math.PI ? bz - lz1 : bz + lz2;
        this.branchColliders.push({
          minX: Math.min(x1, x2),
          maxX: Math.max(x1, x2),
          minZ: Math.min(z1, z2),
          maxZ: Math.max(z1, z2),
          floor: 0,
        });
      };

      const toWorldPoint = (lx, lz) => new THREE.Vector3(bx + lx * facing, 0.16, bz + lz * facing);

      const roofFadeMats = [];

      if (def.id === 'gerobak_keliling') {
        // === GEROBAK KOPI KELILING: Area Tenda Terbuka yang Bisa Dimasuki ===
        const bw = 6.2;
        const bd = 4.6;
        // Lantai paving/karpet tenda
        this._addBox(g, bw, 0.16, bd, 0xffffff, 0, 0.08, 0, { castShadow: false, map: tileTex });
        this.branchFloors.push({
          minX: bx - bw / 2,
          maxX: bx + bw / 2,
          minZ: bz - bd / 2,
          maxZ: bz + bd / 2,
          y: 0.16,
        });

        // 4 tiang tenda & atap terpal tinggi (bisa jalan di bawahnya!)
        for (const [px, pz] of [[-2.85, -2.0], [2.85, -2.0], [-2.85, 2.0], [2.85, 2.0]]) {
          this._addCyl(g, 0.06, 0.06, 2.95, 0x334155, px, 1.56, pz, 8);
        }
        const canopyMat = new THREE.MeshStandardMaterial({
          color: owned ? 0xb91c1c : 0x64748b,
          roughness: 0.72,
          transparent: true,
          opacity: 1,
        });
        const canopy = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.5, 0.14, bd + 0.5), canopyMat);
        canopy.position.set(0, 3.05, 0);
        canopy.castShadow = true;
        g.add(canopy);
        roofFadeMats.push(canopyMat);

        // Gerobak Kopi detail di sisi belakang area tenda
        const cart = new THREE.Group();
        cart.position.set(0, 0.16, -1.0);
        this._addBox(cart, 2.8, 0.92, 1.15, accent, 0, 0.78, 0);
        this._addBox(cart, 2.95, 0.09, 1.28, 0xfef3c7, 0, 1.28, 0);
        for (const wx of [-0.95, 0.95]) {
          for (const wz of [-0.62, 0.62]) {
            this._addCyl(cart, 0.36, 0.36, 0.09, 0x18181b, wx, 0.36, wz, 14, { rotX: Math.PI / 2 });
            this._addCyl(cart, 0.14, 0.14, 0.11, 0xd6d3d1, wx, 0.36, wz, 10, { rotX: Math.PI / 2 });
          }
        }
        const esp = createDetailedEspressoMachine();
        esp.position.set(-0.65, 1.32, 0);
        esp.scale.setScalar(0.85);
        cart.add(esp);
        const radio = createVintageRadio();
        radio.position.set(0.75, 1.32, 0.1);
        radio.scale.setScalar(0.8);
        cart.add(radio);
        g.add(cart);
        addLocalCollider(-1.45, 1.45, -1.65, -0.35);

        // 2 meja kopi kecil di bawah tenda (pengunjung asli bisa masuk, pesan & duduk!)
        const cartSeatsL = addBranchTable(g, -1.65, 1.05, accent, 2, 0).filter((s) => s.isInner);
        const cartSeatsR = addBranchTable(g, 1.65, 1.05, accent, 2, 1).filter((s) => s.isInner);

        if (owned) {
          const barista = createRealisticHumanoid({
            shirtColor: 0x1e293b,
            apronColor: accent,
            hatType: 'cap',
            hatColor: 0xf59e0b,
          });
          barista.group.position.set(0, 0.16, -1.85);
          g.add(barista.group);

          const lights = createStringLights(-bw / 2 + 0.5, bw / 2 - 0.5, 2.86, 2.0, 0xfde68a, 0xf59e0b);
          g.add(lights);

          this._registerBranchAgent({
            def,
            lvl,
            group: g,
            barista,
            seats: [...cartSeatsL, ...cartSeatsR],
            counterSpot: { x: 0, z: 0.25 },
            doorIn: { x: 0, z: 2.15 },
            doorOut: { x: 0, z: 3.15 },
            spawnPoints: [
              { x: -2.2, z: 3.9 },
              { x: 2.2, z: 3.9 },
            ],
            floorY: 0.16,
          });
        }

        const stash = this.expansionManager.getBranchStash?.(def.id) || 0;
        if (owned && stash > 0) {
          this._addBox(g, 0.42, 0.28, 0.34, 0x22c55e, 0.1, 1.58, -1.0, { emissive: 0x16a34a, emissiveIntensity: 0.7 });
        }

        const signTxt = owned ? `${def.name.replace('Cabang ', '')} Lv.${lvl}` : `DIJUAL • ${def.name.replace('Cabang ', '')}`;
        const signTex = createSignTexture(signTxt, owned ? '#065f46' : '#7f1d1d', owned ? '#fde047' : '#fca5a5', owned ? '#34d399' : '#f87171');
        const sign = new THREE.Mesh(
          new THREE.BoxGeometry(3.8, 0.82, 0.14),
          new THREE.MeshStandardMaterial({ map: signTex, emissive: owned ? 0x10b981 : 0x000000, emissiveIntensity: owned ? 0.3 : 0 })
        );
        sign.position.set(0, 3.55, 2.35);
        g.add(sign);

        this.branchRoofFades.push({
          minX: bx - bw / 2 - 0.3,
          maxX: bx + bw / 2 + 0.3,
          minZ: bz - bd / 2 - 0.3,
          maxZ: bz + bd / 2 + 0.3,
          mats: roofFadeMats,
        });

        this.branchStations[`branch_${def.id}`] = {
          id: `branch_${def.id}`,
          branchId: def.id,
          label: owned ? `${def.name} Lv.${lvl}` : `Beli ${def.name}`,
          pos: toWorldPoint(0, -0.3),
          doorPos: toWorldPoint(0, bd / 2 + 0.4),
          workPos: toWorldPoint(0, 0.2),
        };
      } else {
        // === BANGUNAN CABANG WARKOP 3D ASLI (BISA DIMASUKI, BERDINDING TERBUKA, INTERIOR LENGKAP) ===
        const isTwoStory = def.id === 'warkop_mall' || def.id === 'waralaba_nusantara';
        const bw = isTwoStory ? 9.4 : 7.6;
        const bd = isTwoStory ? 7.4 : 6.4;
        const bh = isTwoStory ? 3.8 : 3.4;
        const hw = bw / 2;
        const hd = bd / 2;
        const wt = 0.24; // ketebalan dinding
        const doorHalfW = 1.75; // pintu masuk lebar 3.5m agar nyaman jalan masuk

        // Lantai keramik dalam & teras depan
        this._addBox(g, bw + 0.8, 0.16, bd + 1.4, 0xffffff, 0, 0.08, 0.45, { castShadow: false, map: tileTex });
        // Pita alas dinding / plinth
        this._addBox(g, bw, 0.28, 0.26, accent, 0, 0.28, -hd + wt / 2);

        this.branchFloors.push({
          minX: bx - hw - 0.2,
          maxX: bx + hw + 0.2,
          minZ: bz - hd - 0.2,
          maxZ: bz + hd + 0.9,
          y: 0.16,
        });

        // Dinding belakang solid
        this._addBox(g, bw, bh, wt, wallCol, 0, bh / 2, -hd + wt / 2);
        // Lis kayu interior dinding belakang
        this._addBox(g, bw - 0.3, 1.05, 0.06, 0x6b3e1f, 0, 0.68, -hd + wt + 0.03);
        addLocalCollider(-hw - 0.1, hw + 0.1, -hd - 0.15, -hd + wt + 0.1);

        // Dinding kiri solid + jendela kaca
        this._addBox(g, wt, bh, bd, wallCol, -hw + wt / 2, bh / 2, 0);
        this._addBox(g, 0.08, 1.35, bd * 0.48, 0x7dd3fc, -hw + 0.04, 1.75, 0.4, { transparent: true, opacity: 0.42 });
        addLocalCollider(-hw - 0.15, -hw + wt + 0.1, -hd - 0.1, hd + 0.1);

        // Dinding kanan solid + jendela kaca
        this._addBox(g, wt, bh, bd, wallCol, hw - wt / 2, bh / 2, 0);
        this._addBox(g, 0.08, 1.35, bd * 0.48, 0x7dd3fc, hw - 0.04, 1.75, 0.4, { transparent: true, opacity: 0.42 });
        addLocalCollider(hw - wt - 0.1, hw + 0.15, -hd - 0.1, hd + 0.1);

        // Dinding depan terbelah dengan PINTU MASUK LEBAR 3.5m di tengah!
        const frontSegW = hw - doorHalfW;
        const leftFrontCx = -hw + frontSegW / 2;
        const rightFrontCx = hw - frontSegW / 2;
        // Bagian bawah dinding depan + kaca besar + kolom atas pintu
        this._addBox(g, frontSegW, 0.92, wt, accent, leftFrontCx, 0.54, hd - wt / 2);
        this._addBox(g, frontSegW - 0.2, 1.45, 0.08, 0x7dd3fc, leftFrontCx, 1.72, hd - wt / 2, { transparent: true, opacity: 0.4 });
        this._addBox(g, frontSegW, bh - 2.45, wt, wallCol, leftFrontCx, 2.45 + (bh - 2.45) / 2, hd - wt / 2);

        this._addBox(g, frontSegW, 0.92, wt, accent, rightFrontCx, 0.54, hd - wt / 2);
        this._addBox(g, frontSegW - 0.2, 1.45, 0.08, 0x7dd3fc, rightFrontCx, 1.72, hd - wt / 2, { transparent: true, opacity: 0.4 });
        this._addBox(g, frontSegW, bh - 2.45, wt, wallCol, rightFrontCx, 2.45 + (bh - 2.45) / 2, hd - wt / 2);

        // Kusen kayu pintu masuk + ambang atas
        this._addBox(g, 0.14, 2.55, 0.3, 0x451a03, -doorHalfW, 1.4, hd - wt / 2);
        this._addBox(g, 0.14, 2.55, 0.3, 0x451a03, doorHalfW, 1.4, hd - wt / 2);
        this._addBox(g, doorHalfW * 2 + 0.28, bh - 2.55, wt, wallCol, 0, 2.55 + (bh - 2.55) / 2, hd - wt / 2);
        // Keset pintu masuk bertulis "SELAMAT DATANG" visual
        this._addBox(g, 2.2, 0.03, 0.72, owned ? 0x059669 : 0x7f1d1d, 0, 0.175, hd - 0.12, { castShadow: false });

        // Collider HANYA pada segmen kiri & kanan pintu depan — PINTU TENGAH TERBUKA BEBAS!
        addLocalCollider(-hw - 0.1, -doorHalfW - 0.05, hd - wt - 0.1, hd + 0.12);
        addLocalCollider(doorHalfW + 0.05, hw + 0.1, hd - wt - 0.1, hd + 0.12);

        // Kanopi depan
        this._addBox(g, bw + 0.5, 0.14, 1.55, accent, 0, 2.95, hd + 0.65, { rotX: 0.2 });

        // Atap & Lantai 2 (auto transparan saat pemain masuk dalam mode 3P!)
        const roofMat = new THREE.MeshStandardMaterial({
          color: accent,
          roughness: 0.72,
          transparent: true,
          opacity: 1,
        });
        const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.5, 0.28, bd + 0.5), roofMat);
        roofSlab.position.set(0, bh + 0.14, 0);
        roofSlab.castShadow = true;
        g.add(roofSlab);
        roofFadeMats.push(roofMat);

        if (isTwoStory) {
          const upperMat = new THREE.MeshStandardMaterial({
            color: owned ? 0xe7d5bc : 0xcbd5e1,
            roughness: 0.78,
            transparent: true,
            opacity: 1,
          });
          const upperBody = new THREE.Mesh(new THREE.BoxGeometry(bw, 2.8, bd - 0.6), upperMat);
          upperBody.position.set(0, bh + 1.65, -0.3);
          upperBody.castShadow = true;
          g.add(upperBody);
          roofFadeMats.push(upperMat);

          const upperGlass = new THREE.MeshStandardMaterial({
            color: 0x7dd3fc,
            roughness: 0.15,
            transparent: true,
            opacity: 0.55,
          });
          const uWin = new THREE.Mesh(new THREE.BoxGeometry(bw - 1.4, 1.55, 0.1), upperGlass);
          uWin.position.set(0, bh + 1.75, hd - 0.58);
          g.add(uWin);
          roofFadeMats.push(upperGlass);

          // Pagar balkon lantai 2
          const rail = new THREE.Mesh(
            new THREE.BoxGeometry(bw - 0.2, 0.85, 0.1),
            new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, transparent: true, opacity: 0.75 })
          );
          rail.position.set(0, bh + 0.68, hd - 0.08);
          g.add(rail);
          roofFadeMats.push(rail.material);

          // Atap paling atas
          const topCap = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.6, 0.28, bd + 0.5), roofMat);
          topCap.position.set(0, bh + 3.15, -0.15);
          g.add(topCap);
        }

        // === INTERIOR WARKOP ASLI DI DALAM CABANG ===
        const counterZ = -hd + 1.25;
        // Meja Bar & Kasir kayu
        this._addBox(g, 4.4, 0.96, 0.92, 0x6b3e1f, 0, 0.64, counterZ);
        this._addBox(g, 4.55, 0.08, 1.04, 0xfef3c7, 0, 1.14, counterZ);
        addLocalCollider(-2.25, 2.25, counterZ - 0.5, counterZ + 0.5);

        // Papan Menu di dinding belakang
        const menuTex = getMenuBoardTexture();
        const menuBoard = new THREE.Mesh(
          new THREE.PlaneGeometry(3.2, 1.2),
          new THREE.MeshStandardMaterial({ map: menuTex, roughness: 0.4 })
        );
        menuBoard.position.set(0, 2.38, -hd + wt + 0.06);
        g.add(menuBoard);

        // Lampu gantung hangat di dalam ruangan (emissive agar ringan di semua GPU Android tanpa batas PointLight)
        for (const lx of [-hw * 0.48, 0, hw * 0.48]) {
          this._addCyl(g, 0.02, 0.02, 0.55, 0x1e293b, lx, bh - 0.3, 0.3, 6);
          this._addCyl(g, 0.22, 0.28, 0.16, 0xfde68a, lx, bh - 0.62, 0.3, 10, {
            emissive: owned ? 0xf59e0b : 0x64748b,
            emissiveIntensity: owned ? 1.0 : 0.15,
          });
        }

        if (owned) {
          // Peralatan kopi, blender, monitor kasir & QRIS di meja bar
          const esp = createDetailedEspressoMachine();
          esp.position.set(-1.35, 1.18, counterZ - 0.02);
          esp.scale.setScalar(0.9);
          g.add(esp);

          const bld = createBlenderAndCooker();
          bld.position.set(-0.25, 1.18, counterZ);
          bld.scale.setScalar(0.85);
          g.add(bld);

          // Monitor kasir + stand QRIS
          this._addBox(g, 0.5, 0.34, 0.05, 0x0f172a, 1.25, 1.38, counterZ);
          const scr = new THREE.Mesh(
            new THREE.PlaneGeometry(0.44, 0.28),
            new THREE.MeshStandardMaterial({ map: getPosScreenTexture(), emissive: 0x0284c7, emissiveIntensity: 0.3 })
          );
          scr.position.set(1.25, 1.38, counterZ + 0.03);
          g.add(scr);

          const qris = new THREE.Mesh(
            new THREE.BoxGeometry(0.18, 0.24, 0.04),
            new THREE.MeshStandardMaterial({ map: getQrisStandTexture() })
          );
          qris.position.set(1.78, 1.3, counterZ + 0.2);
          g.add(qris);

          // Kotak Setoran Uang Hijau menyala saat ada bonus inspeksi!
          const stash = this.expansionManager.getBranchStash?.(def.id) || 0;
          if (stash > 0) {
            this._addBox(g, 0.46, 0.3, 0.34, 0x22c55e, 0.62, 1.33, counterZ + 0.16, { emissive: 0x16a34a, emissiveIntensity: 0.85 });
          }

          // Radio vintage & TV Nobar di cabang
          const radio = createVintageRadio();
          radio.position.set(-hw + 0.65, 1.45, -hd + 0.55);
          radio.scale.setScalar(0.88);
          g.add(radio);

          if (isTwoStory || lvl >= 3) {
            const tv = createNobarTV();
            tv.group.position.set(hw - 0.32, 2.25, -0.3);
            tv.group.rotation.y = -Math.PI / 2;
            tv.group.scale.setScalar(0.75);
            g.add(tv.group);
          }

          // Lampu hias gantung di kanopi depan
          const festoon = createStringLights(-bw / 2 + 0.4, bw / 2 - 0.4, 2.66, hd + 1.15, 0xfde68a, 0xf59e0b);
          g.add(festoon);

          // Barista/Kasir NPC asli berdiri di belakang meja bar di dalam cabang!
          const clerk = createRealisticHumanoid({
            shirtColor: 0x1e293b,
            apronColor: accent,
            hatType: 'cap',
            hatColor: accent,
          });
          clerk.group.position.set(0.25, 0.16, counterZ - 0.72);
          g.add(clerk.group);

          // Meja makan & kursi untuk pembeli AI hidup di dalam cabang
          const leftTblX = -hw + 1.9;
          const rightTblX = hw - 1.9;
          const branchSeats = [
            ...addBranchTable(g, leftTblX, hd - 2.05, accent, 2, idx + 1).filter((s) => s.isInner),
            ...addBranchTable(g, rightTblX, hd - 2.05, accent, 2, idx + 3).filter((s) => s.isInner),
          ];
          if (isTwoStory) {
            branchSeats.push(
              ...addBranchTable(g, leftTblX, 0.15, accent, 2, idx + 2).filter((s) => s.isInner),
              ...addBranchTable(g, rightTblX, 0.15, accent, 2, idx + 4).filter((s) => s.isInner)
            );
          }

          this._registerBranchAgent({
            def,
            lvl,
            group: g,
            barista: clerk,
            seats: branchSeats,
            counterSpot: { x: 0, z: counterZ + 1.08 },
            doorIn: { x: 0, z: hd - 0.55 },
            doorOut: { x: 0, z: hd + 1.2 },
            spawnPoints: [
              { x: -2.8, z: hd + 2.5 },
              { x: 2.8, z: hd + 2.5 },
            ],
            floorY: 0.16,
          });
        } else {
          // Cabang belum dibeli: tetap bisa DIMASUKI sebagai ruko kosong untuk diinspeksi!
          addBranchTable(g, -hw + 2.0, hd - 2.1, 0x64748b, 1, idx);
          const saleBoardTex = createSignTexture('RUANG USAHA DIJUAL', '#7f1d1d', '#fde047', '#fca5a5');
          const saleBoard = new THREE.Mesh(
            new THREE.PlaneGeometry(2.8, 0.8),
            new THREE.MeshStandardMaterial({ map: saleBoardTex })
          );
          saleBoard.position.set(0, 1.85, counterZ + 0.5);
          g.add(saleBoard);
        }

        // Papan nama bercahaya di atas kanopi
        const signTxt = owned ? `${def.name.replace('Cabang ', '')} Lv.${lvl}` : `DIJUAL • ${def.name.replace('Cabang ', '')}`;
        const signTex = createSignTexture(signTxt, owned ? '#065f46' : '#7f1d1d', owned ? '#fde047' : '#fca5a5', owned ? '#34d399' : '#f87171');
        const signY = isTwoStory ? bh + 3.65 : bh + 0.82;
        const sign = new THREE.Mesh(
          new THREE.BoxGeometry(isTwoStory ? 6.6 : 5.6, 0.92, 0.16),
          new THREE.MeshStandardMaterial({
            map: signTex,
            emissive: owned ? 0x10b981 : 0x000000,
            emissiveIntensity: owned ? 0.35 : 0,
          })
        );
        sign.position.set(0, signY, hd + 0.2);
        g.add(sign);

        this.branchRoofFades.push({
          minX: bx - hw - 0.3,
          maxX: bx + hw + 0.3,
          minZ: bz - hd - 0.3,
          maxZ: bz + hd + 0.3,
          mats: roofFadeMats,
        });

        this.branchStations[`branch_${def.id}`] = {
          id: `branch_${def.id}`,
          branchId: def.id,
          label: owned ? `${def.name} Lv.${lvl}` : `Beli ${def.name}`,
          pos: toWorldPoint(0, counterZ + 0.95),
          doorPos: toWorldPoint(0, hd + 0.4),
          workPos: toWorldPoint(0, counterZ + 1.15),
        };
      }

      this.branchGroup.add(g);
      this.lodObjects.push({ group: g, maxDist: 95, isBranch: true });
    }
  }

  _rollBranchCrowdTarget(ctrl) {
    const seatCount = Math.max(2, ctrl.seats.length);
    const lvlBonus = Math.min(4, Math.floor((ctrl.lvl || 1) / 2));
    // Ombak keramaian acak (kadang sepi, kadang sedang, kadang ramai bungkus + makan di tempat!)
    const roll = Math.random();
    if (roll < 0.25) {
      return 1 + Math.floor(Math.random() * 2); // sepi santai
    }
    if (roll < 0.72) {
      return Math.max(2, Math.floor(Math.random() * (seatCount + 2)) + 1); // normal
    }
    return seatCount + 1 + Math.floor(Math.random() * (2 + lvlBonus)); // ramai / antre bungkus
  }

  _registerBranchAgent(cfg) {
    const controller = {
      ...cfg,
      customers: [],
      crowdTarget: 2,
      crowdWaveTimer: 16 + Math.random() * 18,
      spawnTimer: 0.8 + Math.random() * 3.0,
      baristaPhase: Math.random() * 10,
      stashMesh: null,
    };
    controller.crowdTarget = this._rollBranchCrowdTarget(controller);
    this.branchAgents.push(controller);
    // Langsung hadirkan pembeli awal acak agar cabang terasa hidup alami
    const initialCount = Math.min(controller.seats.length, 1 + Math.floor(Math.random() * Math.max(1, controller.seats.length)));
    for (let i = 0; i < initialCount; i++) {
      this._spawnBranchCustomer(controller, i < controller.seats.length && Math.random() < 0.75);
    }
  }

  _spawnBranchCustomer(ctrl, startSeated = false) {
    const shirts = [
      0x2563eb, 0x16a34a, 0xd97706, 0x9333ea, 0xe11d48, 0x0d9488,
      0xf97316, 0x4f46e5, 0xf8fafc, 0x0f766e, 0xb91c1c, 0x475569,
    ];
    const pants = [0x1e293b, 0x334155, 0x1f2937, 0x3b2f2f, 0x1e3a5f, 0x27272a];
    const shoes = [0x18181b, 0x3f2e21, 0x334155, 0xe2e8f0];
    const skins = ['#dba276', '#c68652', '#e8be98', '#b57645', '#d8a373'];
    const hairs = ['#1e1b18', '#362316', '#0f172a', '#4a3525'];
    const hatPool = [null, null, null, 'cap', 'hijab', 'peci'];
    const hatType = hatPool[Math.floor(Math.random() * hatPool.length)];
    const hatColor = [0x0f172a, 0xb91c1c, 0x065f46, 0x7e22ce, 0xf59e0b, 0x1d4ed8, 0x9d174d][Math.floor(Math.random() * 7)];
    const hairStyle = hatType === 'hijab' ? 'none' : Math.random() < 0.25 ? 'long' : 'short';
    const prop = Math.random() < 0.14 ? 'phone' : null;
    const scale = 0.93 + Math.random() * 0.14;

    const mesh = createRealisticHumanoid({
      shirtColor: shirts[Math.floor(Math.random() * shirts.length)],
      pantsColor: pants[Math.floor(Math.random() * pants.length)],
      shoeColor: shoes[Math.floor(Math.random() * shoes.length)],
      skinHex: skins[Math.floor(Math.random() * skins.length)],
      hairHex: hairs[Math.floor(Math.random() * hairs.length)],
      hairStyle,
      hatType,
      hatColor,
      glasses: Math.random() < 0.28,
      prop,
      scale,
    });

    const spawnPt = ctrl.spawnPoints[Math.floor(Math.random() * ctrl.spawnPoints.length)];
    const freeSeat = startSeated ? ctrl.seats.find((s) => !s.occupiedBy) : null;
    const jitterX = (Math.random() - 0.5) * 1.1;

    const cust = {
      mesh,
      state: 'entering', // 'entering' | 'to_counter' | 'ordering' | 'to_seat' | 'seated' | 'to_pay' | 'paying' | 'to_exit' | 'leaving'
      timer: 0,
      walkPhase: Math.random() * 6.28,
      sipPhase: Math.random() * 6.28,
      seat: null,
      exitPt: { x: spawnPt.x + jitterX, z: spawnPt.z },
      speed: 1.35 + Math.random() * 0.85,
      counterOffsetX: (Math.random() - 0.5) * 1.3,
      prefersTakeaway: Math.random() < 0.3,
      paid: false,
    };

    if (freeSeat) {
      freeSeat.occupiedBy = cust;
      if (freeSeat.mealRef) freeSeat.mealRef.visible = true;
      cust.seat = freeSeat;
      cust.state = 'seated';
      cust.timer = 4.5 + Math.random() * 9.5;
      mesh.group.position.set(freeSeat.x, ctrl.floorY, freeSeat.z);
      mesh.group.rotation.y = freeSeat.rot;
    } else {
      mesh.group.position.set(spawnPt.x + jitterX, 0.0, spawnPt.z);
    }

    ctrl.group.add(mesh.group);
    ctrl.customers.push(cust);
  }

  _moveBranchHumanoid(cust, tx, tz, floorY, dt) {
    const pos = cust.mesh.group.position;
    const dx = tx - pos.x;
    const dz = tz - pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.1) {
      pos.x = tx;
      pos.z = tz;
      pos.y = floorY;
      return true;
    }
    const step = Math.min(dist, cust.speed * dt);
    pos.x += (dx / dist) * step;
    pos.z += (dz / dist) * step;
    pos.y += (floorY - pos.y) * Math.min(1, dt * 10);

    const targetYaw = Math.atan2(dx, dz);
    let diff = targetYaw - cust.mesh.group.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    cust.mesh.group.rotation.y += diff * Math.min(1, dt * 10);
    return false;
  }

  _poseBranchWalk(mesh, phase) {
    const s = Math.sin(phase);
    mesh.body.position.y = 0.78 + Math.abs(Math.cos(phase)) * 0.04;
    mesh.leftLeg.rotation.x = s * 0.58;
    mesh.rightLeg.rotation.x = -s * 0.58;
    mesh.leftKnee.rotation.x = Math.max(0, -s * 0.52);
    mesh.rightKnee.rotation.x = Math.max(0, s * 0.52);
    mesh.leftArm.rotation.x = -s * 0.42;
    mesh.rightArm.rotation.x = s * 0.42;
    mesh.leftElbow.rotation.x = -0.25;
    mesh.rightElbow.rotation.x = -0.25;
    mesh.headGroup.rotation.x = 0;
  }

  _updateBranchAgents(dt, cameraPos) {
    if (!this.branchAgents || this.branchAgents.length === 0) return;
    for (const ctrl of this.branchAgents) {
      const distToCam = cameraPos ? ctrl.group.position.distanceTo(cameraPos) : 0;
      const animatePose = distToCam < 48;

      // Gelombang keramaian berubah secara acak agar pembeli benar-benar dinamis
      ctrl.crowdWaveTimer -= dt;
      if (ctrl.crowdWaveTimer <= 0) {
        ctrl.crowdTarget = this._rollBranchCrowdTarget(ctrl);
        ctrl.crowdWaveTimer = 18 + Math.random() * 20;
      }

      // Spawn pembeli baru secara acak sesuai suasana keramaian saat ini
      ctrl.spawnTimer -= dt;
      if (ctrl.spawnTimer <= 0) {
        if (ctrl.customers.length < ctrl.crowdTarget) {
          this._spawnBranchCustomer(ctrl, false);
          ctrl.spawnTimer = 1.8 + Math.random() * 4.2;
        } else {
          // Saat lagi ramai penuh, sesekali tetap ada pembeli mampir bungkus secara acak
          if (Math.random() < 0.22 && ctrl.customers.length < ctrl.seats.length + 5) {
            this._spawnBranchCustomer(ctrl, false);
          }
          ctrl.spawnTimer = 3.2 + Math.random() * 5.8;
        }
      }

      let someoneAtCounter = false;

      for (let i = ctrl.customers.length - 1; i >= 0; i--) {
        const cust = ctrl.customers[i];
        const m = cust.mesh;
        let walking = false;

        if (cust.state === 'entering') {
          walking = true;
          if (this._moveBranchHumanoid(cust, ctrl.doorIn.x, ctrl.doorIn.z, ctrl.floorY, dt)) {
            cust.state = 'to_counter';
          }
        } else if (cust.state === 'to_counter') {
          walking = true;
          const cx = ctrl.counterSpot.x + cust.counterOffsetX;
          if (this._moveBranchHumanoid(cust, cx, ctrl.counterSpot.z, ctrl.floorY, dt)) {
            cust.state = 'ordering';
            cust.timer = 1.8 + Math.random() * 2.2;
          }
        } else if (cust.state === 'ordering') {
          someoneAtCounter = true;
          m.group.rotation.y = Math.PI;
          cust.timer -= dt;
          if (animatePose) {
            const wave = Math.sin(cust.sipPhase * 2.2) * 0.14;
            m.body.position.y = 0.78;
            m.leftLeg.rotation.x = 0;
            m.rightLeg.rotation.x = 0;
            m.leftKnee.rotation.x = 0;
            m.rightKnee.rotation.x = 0;
            m.leftArm.rotation.x = -0.15;
            m.rightArm.rotation.x = -1.05 + wave;
            m.rightElbow.rotation.x = -0.65;
            m.headGroup.rotation.x = Math.sin(cust.sipPhase) * 0.08;
            cust.sipPhase += dt * 3.0;
          }
          if (cust.timer <= 0) {
            const freeSeat = !cust.prefersTakeaway ? ctrl.seats.find((s) => !s.occupiedBy) : null;
            if (freeSeat) {
              freeSeat.occupiedBy = cust;
              cust.seat = freeSeat;
              cust.state = 'to_seat';
            } else {
              // Bungkus atau kursi sedang penuh -> langsung bayar lalu keluar
              cust.state = 'paying';
              cust.timer = 1.2 + Math.random() * 0.8;
            }
          }
        } else if (cust.state === 'to_seat') {
          walking = true;
          const s = cust.seat;
          if (!s || this._moveBranchHumanoid(cust, s.x, s.z, ctrl.floorY, dt)) {
            if (s) {
              m.group.rotation.y = s.rot;
              if (s.mealRef) s.mealRef.visible = true;
            }
            cust.state = 'seated';
            cust.timer = 8.5 + Math.random() * 5.5;
          }
        } else if (cust.state === 'seated') {
          cust.timer -= dt;
          if (animatePose) {
            cust.sipPhase += dt * 2.1;
            const sipCycle = Math.max(0, Math.sin(cust.sipPhase));
            m.group.position.y = ctrl.floorY + 0.06;
            m.body.position.y = 0.54;
            m.leftLeg.rotation.x = -1.35;
            m.rightLeg.rotation.x = -1.35;
            m.leftKnee.rotation.x = 1.35;
            m.rightKnee.rotation.x = 1.35;
            m.leftArm.rotation.x = -0.62;
            m.leftElbow.rotation.x = -0.45;
            m.rightArm.rotation.x = -0.78 - sipCycle * 0.55;
            m.rightElbow.rotation.x = -0.55 - sipCycle * 0.65;
            m.headGroup.rotation.x = sipCycle * 0.16;
          }
          if (cust.timer <= 0) {
            if (cust.seat) {
              cust.seat.occupiedBy = null;
              if (cust.seat.mealRef) cust.seat.mealRef.visible = false;
              cust.seat = null;
            }
            m.group.position.y = ctrl.floorY;
            cust.state = 'to_pay';
          }
        } else if (cust.state === 'to_pay') {
          walking = true;
          const cx = ctrl.counterSpot.x + cust.counterOffsetX;
          if (this._moveBranchHumanoid(cust, cx, ctrl.counterSpot.z, ctrl.floorY, dt)) {
            cust.state = 'paying';
            cust.timer = 1.4;
          }
        } else if (cust.state === 'paying') {
          someoneAtCounter = true;
          m.group.rotation.y = Math.PI;
          cust.timer -= dt;
          if (animatePose) {
            m.body.position.y = 0.78;
            m.leftLeg.rotation.x = 0;
            m.rightLeg.rotation.x = 0;
            m.leftKnee.rotation.x = 0;
            m.rightKnee.rotation.x = 0;
            m.rightArm.rotation.x = -0.95;
            m.rightElbow.rotation.x = -0.35;
          }
          if (cust.timer <= 0) {
            if (!cust.paid && this.expansionManager?.branchStashes) {
              cust.paid = true;
              const bonus = Math.round((12000 + Math.random() * 14000) * Math.max(1, ctrl.lvl * 0.65));
              const cur = this.expansionManager.branchStashes[ctrl.def.id] || 0;
              this.expansionManager.branchStashes[ctrl.def.id] = Math.min(50000000, cur + bonus);
            }
            cust.state = 'to_exit';
          }
        } else if (cust.state === 'to_exit') {
          walking = true;
          if (this._moveBranchHumanoid(cust, ctrl.doorOut.x, ctrl.doorOut.z, 0.0, dt)) {
            cust.state = 'leaving';
          }
        } else if (cust.state === 'leaving') {
          walking = true;
          if (this._moveBranchHumanoid(cust, cust.exitPt.x, cust.exitPt.z, 0.0, dt)) {
            if (cust.seat) {
              cust.seat.occupiedBy = null;
              if (cust.seat.mealRef) cust.seat.mealRef.visible = false;
            }
            ctrl.group.remove(m.group);
            ctrl.customers.splice(i, 1);
            continue;
          }
        }

        if (walking && animatePose) {
          cust.walkPhase += dt * 7.2;
          this._poseBranchWalk(m, cust.walkPhase);
        }
      }

      // Animasi Barista cabang (bernapas santai / meracik saat ada pembeli di kasir)
      if (ctrl.barista && animatePose) {
        const b = ctrl.barista;
        ctrl.baristaPhase += dt * (someoneAtCounter ? 5.2 : 1.9);
        const s = Math.sin(ctrl.baristaPhase);
        b.body.position.y = 0.78 + Math.sin(ctrl.baristaPhase * 1.4) * 0.015;
        if (someoneAtCounter) {
          b.leftArm.rotation.x = -0.85 + s * 0.25;
          b.rightArm.rotation.x = -0.95 - s * 0.3;
          b.leftElbow.rotation.x = -0.6;
          b.rightElbow.rotation.x = -0.55;
        } else {
          b.leftArm.rotation.x = -0.15 + s * 0.06;
          b.rightArm.rotation.x = -0.15 - s * 0.06;
          b.leftElbow.rotation.x = -0.25;
          b.rightElbow.rotation.x = -0.25;
        }
      }
    }
  }

  _buildIndonesianHouse(x, z, wallColor, roofColor, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    this._addBox(g, 7.2, 3.2, 6.0, wallColor, 0, 1.6, 0);
    // Atap genteng limasan sederhana
    const roofGeo = new THREE.ConeGeometry(5.6, 2.2, 4);
    const roofMat = new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.85 });
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 4.3;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = true;
    g.add(roof);
    // Pintu & jendela
    this._addBox(g, 1.2, 2.1, 0.14, 0x5c3a21, -1.2, 1.05, 3.04);
    this._addBox(g, 1.4, 1.1, 0.14, 0x38bdf8, 1.3, 1.7, 3.04);
    // Pagar depan
    this._addBox(g, 7.6, 0.8, 0.2, 0x475569, 0, 0.4, 4.2);
    this.envGroup.add(g);
    this.lodObjects.push({ group: g, maxDist: 45 });
  }

  _buildMinimarket(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = Math.PI;
    this._addBox(g, 10.5, 4.2, 7.0, 0xf8fafc, 0, 2.1, 0);
    // Strip khas minimarket merah-biru-kuning
    this._addBox(g, 10.7, 0.4, 7.2, 0xdc2626, 0, 4.0, 0);
    this._addBox(g, 10.7, 0.35, 7.2, 0x2563eb, 0, 3.62, 0);
    this._addBox(g, 10.7, 0.25, 7.2, 0xfacc15, 0, 3.32, 0);
    // Pintu kaca
    this._addBox(g, 3.2, 2.4, 0.15, 0x7dd3fc, 0, 1.2, 3.55, { transparent: true, opacity: 0.78 });
    // Papan nama
    const signTex = createSignTexture('WARUNG MART 24J', '#1d4ed8', '#ffffff', '#facc15');
    const signMat = new THREE.MeshStandardMaterial({ map: signTex, emissive: 0x1e3a8a, emissiveIntensity: 0.3 });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.1, 0.2), signMat);
    sign.position.set(0, 4.9, 3.5);
    g.add(sign);
    this.envGroup.add(g);
    this.lodObjects.push({ group: g, maxDist: 52 });
  }

  _buildParkBench(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    this._addBox(g, 1.9, 0.08, 0.56, 0x92400e, 0, 0.44, 0);
    this._addBox(g, 1.9, 0.42, 0.08, 0x78350f, 0, 0.72, 0.24);
    this._addBox(g, 0.1, 0.44, 0.5, 0x334155, -0.78, 0.22, 0);
    this._addBox(g, 0.1, 0.44, 0.5, 0x334155, 0.78, 0.22, 0);
    this.envGroup.add(g);
    this.envColliders.push({ minX: x - 1.0, maxX: x + 1.0, minZ: z - 0.35, maxZ: z + 0.35, floor: 0 });
  }

  _buildSideWarung(width, vip, roofTex) {
    const sideLvl = this.expansionManager?.getSideWarungLevel?.() ?? 0;
    const sx = width / 2 + 6.6;
    const sz = -2.2;
    const g = new THREE.Group();
    g.position.set(sx, 0, sz);

    const wallColor = sideLvl === 0 ? 0xcbd5e1 : sideLvl >= 5 ? 0xfef3c7 : 0xbae6fd;
    const trimColor = sideLvl === 0 ? 0x64748b : sideLvl >= 3 ? 0x0f766e : 0x0369a1;
    const sideRoofTex = getRoofTexture(sideLvl === 0 ? '#64748b' : sideLvl >= 5 ? '#b45309' : '#0284c7', 3, 2);

    // Bangunan utama Warung Samping
    this._addBox(g, 5.4, 2.9, 4.8, wallColor, 0, 1.45, 0);
    this._addBox(g, 3.3, 0.14, 5.4, 0xffffff, -1.42, 3.4, 0, { rotZ: 0.42, map: sideRoofTex });
    this._addBox(g, 3.3, 0.14, 5.4, 0xffffff, 1.42, 3.4, 0, { rotZ: -0.42, map: sideRoofTex });
    this._addBox(g, 0.24, 0.22, 5.5, 0x0f172a, 0, 4.02, 0);

    // Etalase kaca / jendela depan warung samping
    if (sideLvl === 0) {
      // Masih tutup / dijual (rolling door tertutup)
      this._addBox(g, 3.2, 2.0, 0.1, 0x475569, 0, 1.0, 2.42);
    } else {
      // Aktif buka dengan etalase & kanopi depan
      this._addBox(g, 3.4, 1.15, 0.14, 0x7dd3fc, 0, 1.6, 2.42, { transparent: true, opacity: 0.5 });
      this._addBox(g, 3.4, 0.92, 0.65, trimColor, 0, 0.46, 2.58);
      this._addBox(g, 5.6, 0.12, 1.5, 0xffffff, 0, 2.65, 3.05, { rotX: 0.24, map: roofTex });
      // Meja luar tambahan di level 3+
      if (sideLvl >= 3) {
        this._addBox(g, 1.4, 0.08, 0.9, 0x92400e, 0, 0.72, 3.85);
        this._addBox(g, 0.45, 0.42, 0.45, 0xdc2626, -1.0, 0.21, 3.85);
        this._addBox(g, 0.45, 0.42, 0.45, 0xdc2626, 1.0, 0.21, 3.85);
      }
    }

    const signText = sideLvl === 0 ? 'DIJUAL • WARUNG SAMPING' : `WARUNG SAMPING Lv.${sideLvl}`;
    const signBg = sideLvl === 0 ? '#7f1d1d' : sideLvl >= 5 ? '#065f46' : '#0369a1';
    const signBorder = sideLvl === 0 ? '#fca5a5' : '#fde047';
    const signTex = createSignTexture(signText, signBg, '#ffffff', signBorder);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.88, 0.16),
      new THREE.MeshStandardMaterial({
        map: signTex,
        emissive: sideLvl >= 5 ? 0x10b981 : sideLvl > 0 ? 0x0284c7 : 0x000000,
        emissiveIntensity: sideLvl >= 5 ? 0.38 : sideLvl > 0 ? 0.16 : 0,
      })
    );
    sign.position.set(0, 3.45, 2.55);
    g.add(sign);

    this.warkopGroup.add(g);
    this.colliders.push({ minX: sx - 2.85, maxX: sx + 2.85, minZ: sz - 2.55, maxZ: sz + 2.75, floor: 'all' });
    this.stations.warung_samping = {
      id: 'warung_samping',
      label: sideLvl === 0 ? 'Beli Warung Samping' : `Upgrade Warung Samping Lv.${sideLvl}`,
      pos: new THREE.Vector3(sx, 0, sz + 2.95),
      workPos: new THREE.Vector3(sx, 0, sz + 3.8),
    };
  }

  setShopOpen(open) {
    this.isShopOpen = !!open;
    if (this.openSignMat) {
      const nextTex = this.isShopOpen
        ? createSignTexture('BUKA • OPEN', '#14532d', '#4ade80', '#22c55e')
        : createSignTexture('TUTUP • CLOSED', '#7f1d1d', '#fca5a5', '#ef4444');
      if (this.openSignMat.map) this.openSignMat.map.dispose();
      this.openSignMat.map = nextTex;
      this.openSignMat.emissive.setHex(this.isShopOpen ? 0x16a34a : 0xdc2626);
      this.openSignMat.emissiveIntensity = 0.38;
      this.openSignMat.needsUpdate = true;
    }
  }

  advanceToNextDay() {
    this.day += 1;
    this.timeOfDay = 6.5;
    this.isRestTime = false;
    this._lastLightKey = '';
  }

  _buildStreetLamp(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    this._addCyl(g, 0.09, 0.13, 4.6, 0x334155, 0, 2.3, 0, 8);
    this._addBox(g, 0.12, 0.1, 1.1, 0x334155, 0, 4.55, z < 10 ? 0.5 : -0.5);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.1,
    });
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.28), bulbMat);
    bulb.position.set(0, 4.46, z < 10 ? 0.95 : -0.95);
    g.add(bulb);
    this.streetLampBulbs.push(bulbMat);

    if (Math.abs(x) <= 8 && z < 12) {
      const light = new THREE.PointLight(0xffd27d, 0, 15, 1.8);
      light.position.set(x, 4.2, z + 0.95);
      light.visible = false;
      this.envGroup.add(light);
      this.streetLampLights.push(light);
    }
    this.envGroup.add(g);
  }

  _buildTree(x, z) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    this._addCyl(g, 0.22, 0.34, 2.6, 0x6b4226, 0, 1.3, 0, 7);
    const leafMat = this._getPooledStdMat(0x2f7d32, 0.85, 0.05, 0x000000, 0);
    const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5, 0), leafMat);
    c1.position.set(0, 3.2, 0);
    c1.castShadow = true;
    g.add(c1);
    const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1, 0), leafMat);
    c2.position.set(0.8, 2.7, 0.5);
    g.add(c2);
    this.envGroup.add(g);
    this.lodObjects.push({ group: g, maxDist: 48 });
  }

  _buildRainSystem() {
    // 140 partikel hujan ringan agar tetap realistis & mulus di Android WebView
    const count = 140;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 44;
      pos[i * 3 + 1] = Math.random() * 14 + 0.5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 38 + 4;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xbfe6ff,
      size: 0.16,
      transparent: true,
      opacity: 0.65,
    });
    this.rainPoints = new THREE.Points(geo, mat);
    this.rainPositions = pos;
    this.rainGroup.add(this.rainPoints);
    this.rainGroup.visible = false;
  }

  _buildWindLeavesSystem() {
    const count = 80;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 42;
      pos[i * 3 + 1] = Math.random() * 9 + 0.5;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 32 + 4;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xa3e635,
      size: 0.24,
      transparent: true,
      opacity: 0.85,
    });
    this.windLeafPoints = new THREE.Points(geo, mat);
    this.windLeafPositions = pos;
    this.windLeafGroup.add(this.windLeafPoints);
    this.windLeafGroup.visible = false;
  }

  _spawnVehicles() {
    const templates = [
      { type: 'motor', color: 0xdc2626, speed: 6.8, laneZ: 11.6, dir: -1, isOjol: false },
      { type: 'motor', color: 0x0284c7, speed: 7.4, laneZ: 15.6, dir: 1, isOjol: false },
      { type: 'motor', color: 0x16a34a, speed: 6.4, laneZ: 11.6, dir: -1, isOjol: true },
      { type: 'car', color: 0xf59e0b, speed: 5.5, laneZ: 15.6, dir: 1 },
      { type: 'car', color: 0xe2e8f0, speed: 5.9, laneZ: 11.6, dir: -1 },
    ];

    templates.forEach((tpl, idx) => {
      const built =
        tpl.type === 'motor'
          ? createRealisticMotor({
              bodyColor: tpl.color,
              withRider: true,
              riderJacket: tpl.isOjol ? 0x16a34a : idx % 2 === 0 ? 0x1e293b : 0x334155,
              helmetColor: tpl.isOjol ? 0x22c55e : 0xf8fafc,
              isOjol: tpl.isOjol,
            })
          : createRealisticCar({ bodyColor: tpl.color });

      const g = built.group;
      const startX = -38 + idx * 19;
      g.position.set(startX, 0, tpl.laneZ);
      g.rotation.y = tpl.dir === 1 ? 0 : Math.PI;
      this.vehicleGroup.add(g);
      this.vehicles.push({
        group: g,
        wheels: built.wheels,
        headlightMat: built.headlightMat,
        wheelRadius: tpl.type === 'motor' ? 0.27 : 0.32,
        speed: tpl.speed,
        dir: tpl.dir,
        type: tpl.type,
      });
    });
  }

  _spawnPlayerBike() {
    const customColor = this.upgradeManager?.customization?.bikeColor || 0x0ea5e9;
    this.playerBike = createRealisticMotor({
      bodyColor: customColor,
      accentColor: 0x0f172a,
      withRider: false,
      isPlayerBike: true,
    });
    // Parkir rapi di slot P MOTOR depan-kiri trotoar (bebas collider & kanopi)
    this.playerBike.group.position.set(-12.0, 0.15, 8.25);
    this.playerBike.group.rotation.y = 0;
    this.scene.add(this.playerBike.group);
  }

  _spawnOjolScooter() {
    this.ojolScooter = createRealisticMotor({
      bodyColor: 0x16a34a,
      accentColor: 0x14532d,
      withRider: true,
      isOjol: true,
    });
    this.ojolScooter.group.position.set(-55, 0, 9.85);
    this.ojolScooter.group.visible = false;
    this.scene.add(this.ojolScooter.group);
  }

  dispatchOjolScooter() {
    if (!this.ojolScooter) return;
    this.ojolScooter.group.visible = true;
    this.ojolScooter.group.position.set(26, 0, 9.85);
    this.ojolScooter.group.rotation.y = Math.PI;
    if (this.ojolScooter.rider) this.ojolScooter.rider.group.visible = true;
    this.ojolState = { active: true, phase: 'arriving', timer: 32, targetX: 6.2, laneZ: 9.85, driverOut: false };
  }

  setOjolDriverOut(isOut) {
    if (!this.ojolScooter?.rider) return;
    this.ojolScooter.rider.group.visible = !isOut;
    this.ojolState.driverOut = isOut;
  }

  releaseOjolScooter() {
    if (!this.ojolScooter || !this.ojolState.active) return;
    if (this.ojolScooter.rider) this.ojolScooter.rider.group.visible = true;
    this.ojolState.driverOut = false;
    this.ojolState.phase = 'leaving';
  }

  _spawnCateringCar() {
    this.cateringCar = createRealisticCar({
      bodyColor: 0xf8fafc,
      cabinColor: 0x0f766e,
    });
    // Tambah rak/kotak katering di atap & lambung agar terlihat seperti mobil pengambil pesanan asli
    this._addBox(this.cateringCar.group, 1.35, 0.34, 1.15, 0xf59e0b, -0.32, 1.62, 0);
    this._addBox(this.cateringCar.group, 1.4, 0.08, 1.2, 0x78350f, -0.32, 1.81, 0);
    const labelTex = createSignTexture('KATERING EXPRESS', '#0f766e', '#fef08a', '#f59e0b');
    for (const side of [-1, 1]) {
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(1.3, 0.3),
        new THREE.MeshStandardMaterial({ map: labelTex })
      );
      sign.position.set(-0.32, 0.72, side * 0.8);
      if (side === -1) sign.rotation.y = Math.PI;
      this.cateringCar.group.add(sign);
    }
    this.cateringCar.group.position.set(-58, 0, 11.9);
    this.cateringCar.group.visible = false;
    this.scene.add(this.cateringCar.group);
  }

  dispatchCateringCar() {
    if (!this.cateringCar) return;
    this.cateringCar.group.visible = true;
    this.cateringCar.group.position.set(-34, 0, 11.9);
    this.cateringCar.group.rotation.y = 0; // menghadap +X
    this.cateringState = { active: true, phase: 'arriving', timer: 42, targetX: -6.2, laneZ: 11.9, driverOut: false };
  }

  releaseCateringCar() {
    if (!this.cateringCar || !this.cateringState.active) return;
    this.cateringState.driverOut = false;
    this.cateringState.phase = 'leaving';
  }

  _spawnGroupCar() {
    this.groupCar = createRealisticCar({
      bodyColor: 0x2563eb,
      cabinColor: 0x1e293b,
    });
    this.groupCar.group.position.set(58, 0, 10.35);
    this.groupCar.group.rotation.y = Math.PI;
    this.groupCar.group.visible = false;
    this.scene.add(this.groupCar.group);
  }

  dispatchGroupCar() {
    if (!this.groupCar) return;
    this.groupCar.group.visible = true;
    this.groupCar.group.position.set(32, 0, 10.35);
    this.groupCar.group.rotation.y = Math.PI;
    this.groupCarState = { active: true, phase: 'arriving', timer: 24, targetX: 0.2, laneZ: 10.35 };
  }

  releaseGroupCar() {
    if (!this.groupCar || !this.groupCarState.active) return;
    this.groupCarState.phase = 'leaving';
  }

  _spawnCat() {
    this.cat = createCatMesh(0xf59e0b, 0xfef3c7);
    const startZ = (this.frontZ ?? 4.6) + 1.75;
    this.cat.group.position.set(1.6, 0.02, startZ);
    this.scene.add(this.cat.group);
    this.stations.kucing_warkop = {
      id: 'kucing_warkop',
      label: 'Elus Kucing Warkop',
      pos: this.cat.group.position,
      workPos: this.cat.group.position,
    };
  }

  _clearGroup(group) {
    group.traverse((obj) => {
      if (obj.geometry && obj.geometry !== this._unitBoxGeo && !obj.geometry.userData?.pooled) {
        obj.geometry.dispose();
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !m.userData?.pooled) {
            m.dispose();
          }
        }
      }
    });
    while (group.children.length > 0) {
      group.remove(group.children.pop());
    }
  }

  rebuildWarkop() {
    this._clearGroup(this.warkopGroup);
    this._clearGroup(this.tablesGroup);
    this.tables = [];
    this.stations = {};
    this.ceilingFans = [];
    this.warkopLights = [];
    this.tvScreens = [];
    this._buildPhysicalBranches();
    this.colliders = [...this.envColliders, ...this.branchColliders];
    this.roofFadeMeshes = [];
    this.floor2FadeMeshes = [];
    this.steamPuffs = [];
    this.stairInfo = null;
    this.openSignMat = null;

    // Registrasi Toko Grosir & Cabang Fisik ke stations
    this.stations.toko_grosir = {
      id: 'toko_grosir',
      label: 'Toko Grosir (-20%)',
      pos: new THREE.Vector3(GROSIR_POS.x, 0, GROSIR_POS.z - 4.2),
      workPos: new THREE.Vector3(GROSIR_POS.x, 0, GROSIR_POS.z - 4.8),
    };
    Object.assign(this.stations, this.branchStations);

    const tier = this.upgradeManager.getLevel('building_tier');
    const exp = this.upgradeManager.getLevel('area_expansion');
    const floor2 = this.upgradeManager.getLevel('second_floor');
    const decor = this.upgradeManager.getLevel('interior_decor');
    const neon = this.upgradeManager.getLevel('neon_sign');
    const parking = this.upgradeManager.getLevel('parking_area');
    const toilet = this.upgradeManager.getLevel('toilet_facility');
    const vip = this.upgradeManager.getLevel('vip_room');

    // Baca tema kustomisasi (diterapkan di LANTAI 1 DAN LANTAI 2!)
    const cust = this.upgradeManager.customization || {};
    const paintDef = CUSTOMIZATION_OPTIONS.wallPaint.find((p) => p.id === cust.wallPaint) || CUSTOMIZATION_OPTIONS.wallPaint[0];
    const lightDef = CUSTOMIZATION_OPTIONS.lightStyle.find((l) => l.id === cust.lightStyle) || CUSTOMIZATION_OPTIONS.lightStyle[0];
    const bannerDef = CUSTOMIZATION_OPTIONS.bannerStyle.find((b) => b.id === cust.bannerStyle) || CUSTOMIZATION_OPTIONS.bannerStyle[0];

    const width = 18.6 + exp * 2.4;
    const backZ = -10.4;
    const frontZ = 4.6 + exp * 1.2;
    const depth = frontZ - backZ;
    const centerZ = (frontZ + backZ) / 2;
    this.frontZ = frontZ;
    this.frontWidth = width;

    // Lantai Warkop bertekstur (permukaan atas = y: 0.16)
    const floorTex =
      tier === 1
        ? getWoodTexture('#7c5a40', '#583d29', 5, 5)
        : tier === 2
          ? getTileFloorTexture('#e8dfd3', '#d4c6b2', 7, 6)
          : getTileFloorTexture('#4b3a30', '#3a2c24', 7, 6);
    this._addBox(this.warkopGroup, width, 0.16, depth, 0xffffff, 0, 0.08, centerZ, {
      castShadow: false,
      roughness: tier === 3 ? 0.5 : 0.85,
      map: floorTex,
    });

    // Penanda lantai sirkulasi masuk (kanan) & keluar (kiri)
    this._addBox(this.warkopGroup, 1.0, 0.012, 2.2, 0x22c55e, 0.8, 0.168, frontZ - 1.1, { castShadow: false, transparent: true, opacity: 0.25 });
    this._addBox(this.warkopGroup, 1.0, 0.012, 2.2, 0xf97316, -0.8, 0.168, frontZ - 1.1, { castShadow: false, transparent: true, opacity: 0.25 });

    // Dinding belakang & samping sesuai tier DAN cat kustomisasi (Lantai 1 & 2 serasi!)
    const useCustomPaint = cust.wallPaint && cust.wallPaint !== 'klasik';
    const wallTex = useCustomPaint
      ? getTileFloorTexture(paintDef.hex, paintDef.f2Hex, 4, 2)
      : tier === 1
        ? getWoodTexture('#8a562f', '#5e371a', 4, 2)
        : tier === 2
          ? getBrickTexture('#b2523a', '#dfd6cc', 5, 2)
          : getWoodTexture('#3b2c25', '#231914', 5, 2);
    const wallHeight = tier === 1 ? 3.35 : 3.6;
    this.wallHeight = wallHeight;
    const pillarColor = tier === 1 ? 0x5c3a21 : tier === 2 ? 0x451a03 : 0x1c1917;
    const trimColor = tier === 1 ? 0x78350f : tier === 2 ? 0xe7e5e4 : 0xd6d3d1;
    const leftX = -width / 2 + 0.14;
    const rightX = width / 2 - 0.14;

    // 1. Dinding belakang penuh
    this._addBox(this.warkopGroup, width, wallHeight, 0.3, 0xffffff, 0, wallHeight / 2, backZ, {
      map: wallTex,
    });
    this.colliders.push({ minX: -width / 2, maxX: width / 2, minZ: backZ - 0.25, maxZ: backZ + 0.25, floor: 'all' });

    // Papan Menu Warkop di dinding belakang
    const menuMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 1.85, 0.08),
      new THREE.MeshStandardMaterial({ map: getMenuBoardTexture(), roughness: 0.6 })
    );
    menuMesh.position.set(2.4, 2.3, backZ + 0.19);
    this.warkopGroup.add(menuMesh);

    // 2. Dinding kiri penuh (berubah jadi pintu penghubung lebar ke RUANG VIP — bebas dari tangga!)
    if (vip === 0) {
      this._buildWindowedSideWall(leftX, backZ, frontZ, wallHeight, wallTex, pillarColor, trimColor, false);
      this.colliders.push({
        minX: leftX - 0.28,
        maxX: leftX + 0.28,
        minZ: backZ - 0.2,
        maxZ: frontZ + 0.2,
        floor: 'all',
      });
    } else {
      // Dinding kiri terbagi: tengah terbuka jadi lorong VIP lebar 3.8m (z = -2.2 .. 1.6)
      const doorMinZ = -2.2;
      const doorMaxZ = 1.6;
      const backSegD = doorMinZ - backZ;
      if (backSegD > 0.2) {
        this._addBox(this.warkopGroup, 0.28, wallHeight, backSegD, 0xffffff, leftX, wallHeight / 2, backZ + backSegD / 2, {
          map: wallTex,
        });
        this.colliders.push({ minX: leftX - 0.28, maxX: leftX + 0.28, minZ: backZ, maxZ: doorMinZ, floor: 0 });
      }
      const frontSegD = frontZ - doorMaxZ;
      if (frontSegD > 0.2) {
        this._addBox(this.warkopGroup, 0.28, wallHeight, frontSegD, 0xffffff, leftX, wallHeight / 2, doorMaxZ + frontSegD / 2, {
          map: wallTex,
        });
        this.colliders.push({ minX: leftX - 0.28, maxX: leftX + 0.28, minZ: doorMaxZ, maxZ: frontZ, floor: 0 });
      }
      // Balok atas pintu VIP + kusen + papan petunjuk VIP
      this._addBox(this.warkopGroup, 0.3, wallHeight - 2.45, doorMaxZ - doorMinZ, 0xffffff, leftX, 2.45 + (wallHeight - 2.45) / 2, (doorMinZ + doorMaxZ) / 2, {
        map: wallTex,
      });
      this._addBox(this.warkopGroup, 0.34, 2.45, 0.16, 0xfbbf24, leftX, 1.225, doorMinZ);
      this._addBox(this.warkopGroup, 0.34, 2.45, 0.16, 0xfbbf24, leftX, 1.225, doorMaxZ);
      const vipSignTex = createSignTexture('RUANG VIP', '#1e1b4b', '#fde047', '#fbbf24');
      const vipSign = new THREE.Mesh(
        new THREE.BoxGeometry(0.12, 0.56, 2.1),
        new THREE.MeshStandardMaterial({ map: vipSignTex, emissive: 0x78350f, emissiveIntensity: 0.28 })
      );
      vipSign.position.set(leftX + 0.16, 2.82, (doorMinZ + doorMaxZ) / 2);
      this.warkopGroup.add(vipSign);
    }

    // 3. Dinding kanan penuh dengan jendela (tangga Lantai 2 berada aman di sisi kanan)
    this._buildWindowedSideWall(rightX, backZ, frontZ, wallHeight, wallTex, pillarColor, trimColor, false);
    this.colliders.push({
      minX: rightX - 0.28,
      maxX: rightX + 0.28,
      minZ: backZ - 0.2,
      maxZ: frontZ + 0.2,
      floor: 'all',
    });

    // 4. Fasad depan: Pintu masuk lebar terbuka rapi (-2.6..2.6)
    const doorHalf = 2.6;
    const wingW = width / 2 - doorHalf;
    if (wingW > 0.3) {
      const leftWingX = -width / 2 + wingW / 2;
      const rightWingX = width / 2 - wingW / 2;
      for (const wx of [leftWingX, rightWingX]) {
        // Dinding bawah sayap depan
        this._addBox(this.warkopGroup, wingW, 1.08, 0.26, 0xffffff, wx, 0.54, frontZ, { map: wallTex });
        // Kusen & jendela kaca depan
        this._addBox(this.warkopGroup, wingW, 0.08, 0.3, trimColor, wx, 1.1, frontZ);
        this._addBox(this.warkopGroup, wingW - 0.2, 1.35, 0.08, 0xbae6fd, wx, 1.82, frontZ, {
          transparent: true,
          opacity: 0.34,
        });
        // Balok dinding atas sayap depan
        this._addBox(this.warkopGroup, wingW, wallHeight - 2.5, 0.28, 0xffffff, wx, 2.5 + (wallHeight - 2.5) / 2, frontZ, {
          map: wallTex,
        });
      }
      this.colliders.push({ minX: -width / 2, maxX: -doorHalf, minZ: frontZ - 0.25, maxZ: frontZ + 0.25, floor: 0 });
      this.colliders.push({ minX: doorHalf, maxX: width / 2, minZ: frontZ - 0.25, maxZ: frontZ + 0.25, floor: 0 });
    }
    // Balok atas pintu masuk depan
    this._addBox(this.warkopGroup, doorHalf * 2, wallHeight - 2.5, 0.28, 0xffffff, 0, 2.5 + (wallHeight - 2.5) / 2, frontZ, {
      map: wallTex,
    });

    // Tiang-tiang sudut & pintu masuk kokoh
    const pillarXs = [leftX, -doorHalf, doorHalf, rightX];
    for (const px of pillarXs) {
      this._addBox(this.warkopGroup, 0.32, wallHeight, 0.32, pillarColor, px, wallHeight / 2, frontZ);
    }
    this._addBox(this.warkopGroup, 0.34, wallHeight, 0.34, pillarColor, leftX, wallHeight / 2, backZ);
    this._addBox(this.warkopGroup, 0.34, wallHeight, 0.34, pillarColor, rightX, wallHeight / 2, backZ);

    // Atap genteng pelana / limasan realistis dengan bubungan & kanopi teras depan
    const roofTex =
      tier === 1
        ? getRoofTexture('#9e4228', 6, 4)
        : tier === 2
          ? getRoofTexture('#8c351e', 6, 4)
          : getRoofTexture('#3f3b39', 6, 4);
    const ridgeColor = tier === 1 ? 0x5c2516 : tier === 2 ? 0x451a03 : 0x18181b;

    if (floor2 === 0) {
      this._buildPitchedRoof(width, depth, wallHeight, centerZ, roofTex, ridgeColor, trimColor, true);
    }
    // Kanopi teras depan di atas pintu masuk
    this._addBox(this.warkopGroup, width + 0.4, 0.12, 1.55, 0xffffff, 0, wallHeight - 0.12, frontZ + 0.72, {
      rotX: 0.24,
      map: roofTex,
      roughness: 0.75,
    });
    this._addBox(this.warkopGroup, 0.14, 0.85, 0.14, pillarColor, -doorHalf - 0.2, wallHeight - 0.52, frontZ + 1.1, {
      rotX: -0.5,
    });
    this._addBox(this.warkopGroup, 0.14, 0.85, 0.14, pillarColor, doorHalf + 0.2, wallHeight - 0.52, frontZ + 1.1, {
      rotX: -0.5,
    });

    // Lampu gantung interior hangat
    const bulbPositions = [
      [-3.5, -3.5],
      [3.2, -1.8],
      [0, 0.5],
    ];
    for (const [bx, bz] of bulbPositions) {
      this._addCyl(this.warkopGroup, 0.03, 0.03, 0.6, 0x1e293b, bx, wallHeight - 0.25, bz, 6);
      this._addBox(this.warkopGroup, 0.35, 0.22, 0.35, 0xfbbf24, bx, wallHeight - 0.6, bz, {
        emissive: 0xf59e0b,
        emissiveIntensity: 0.75,
      });
      if (this.quality !== 'low') {
        const pl = new THREE.PointLight(0xffcf87, 0.9, 12, 1.7);
        pl.position.set(bx, wallHeight - 0.7, bz);
        this.warkopGroup.add(pl);
        this.warkopLights.push(pl);
      }
    }

    // Papan Nama Warkop (+ Neon upgrade) di atas kanopi depan
    const signBg = neon > 0 ? '#1e1b4b' : tier === 1 ? '#5c3a21' : '#78350f';
    const signTxt = tier === 1 ? 'WARUNG KOPI' : tier === 2 ? 'WARKOP NUSANTARA' : 'WARKOP MODERN 3D';
    const signTex = createSignTexture(signTxt, signBg, '#fde047', neon > 0 ? '#f43f5e' : '#f59e0b');
    this.neonSignMat = new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: neon > 0 ? 0xf59e0b : 0x422006,
      emissiveIntensity: neon > 0 ? 0.68 + neon * 0.32 : 0.14,
    });
    const signMesh = new THREE.Mesh(new THREE.BoxGeometry(5.8, 1.12, 0.22), this.neonSignMat);
    signMesh.position.set(0, wallHeight + 0.78, frontZ + 0.25);
    this.warkopGroup.add(signMesh);

    // Lampu Gantung Festoon / Neon Kafe (Lantai 1)
    if (cust.lightStyle && cust.lightStyle !== 'standar') {
      const f1Lights = createStringLights(-width / 2 + 0.6, width / 2 - 0.6, wallHeight - 0.32, frontZ + 1.38, lightDef.color, lightDef.emissive);
      this.warkopGroup.add(f1Lights);
    }

    // Spanduk Promo di fasad depan
    if (bannerDef.id !== 'polos' && bannerDef.text) {
      const bTex = createSignTexture(bannerDef.text, bannerDef.bg, '#fde047', '#f59e0b');
      const bMesh = new THREE.Mesh(
        new THREE.BoxGeometry(7.6, 0.85, 0.08),
        new THREE.MeshStandardMaterial({ map: bTex, roughness: 0.65 })
      );
      bMesh.position.set(5.4, 2.75, frontZ + 0.18);
      this.warkopGroup.add(bMesh);
    }

    // TV Nobar 55" di dinding samping kiri (dan lantai 2 bila dibangun!)
    if (cust.tvNobar === 'installed') {
      const tv1 = createNobarTV(true);
      tv1.group.position.set(leftX + 0.25, 2.35, -1.2);
      tv1.group.rotation.y = Math.PI / 2;
      this.warkopGroup.add(tv1.group);
      this.tvScreens.push(tv1.screenMat);
    }

    // Papan Interaktif BUKA / TUTUP tepat di depan pintu warung
    const openSignPos = new THREE.Vector3(-3.3, 0, frontZ + 0.85);
    this._addBox(this.warkopGroup, 0.12, 1.55, 0.12, 0x334155, openSignPos.x - 0.65, 0.78, openSignPos.z);
    this._addBox(this.warkopGroup, 0.12, 1.55, 0.12, 0x334155, openSignPos.x + 0.65, 0.78, openSignPos.z);
    const openTex = this.isShopOpen
      ? createSignTexture('BUKA • OPEN', '#14532d', '#4ade80', '#22c55e')
      : createSignTexture('TUTUP • CLOSED', '#7f1d1d', '#fca5a5', '#ef4444');
    this.openSignMat = new THREE.MeshStandardMaterial({
      map: openTex,
      emissive: this.isShopOpen ? 0x16a34a : 0xdc2626,
      emissiveIntensity: 0.38,
    });
    const openBoard = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.58, 0.1), this.openSignMat);
    openBoard.position.set(openSignPos.x, 1.38, openSignPos.z);
    this.warkopGroup.add(openBoard);
    this.colliders.push({ minX: openSignPos.x - 0.82, maxX: openSignPos.x + 0.82, minZ: openSignPos.z - 0.22, maxZ: openSignPos.z + 0.22, floor: 0 });
    this.stations.papan_buka = {
      id: 'papan_buka',
      label: 'Papan Buka / Tutup',
      pos: openSignPos,
      workPos: new THREE.Vector3(openSignPos.x, 0, openSignPos.z + 0.85),
    };

    // === PAPAN TULIS PROMO & MENU HARIAN FISIK (A-BOARD) ===
    const abX = 3.35;
    const abZ = frontZ + 0.92;
    this.aBoardGroup = new THREE.Group();
    this.aBoardGroup.position.set(abX, 0, abZ);
    this._addBox(this.aBoardGroup, 0.88, 1.18, 0.07, 0x78350f, 0, 0.62, -0.06, { rotX: -0.14 });
    this._addBox(this.aBoardGroup, 0.88, 1.18, 0.07, 0x78350f, 0, 0.62, 0.14, { rotX: 0.14 });
    this.aBoardMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
    const abFront = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.96), this.aBoardMat);
    abFront.position.set(0, 0.66, 0.19);
    abFront.rotation.x = 0.14;
    this.aBoardGroup.add(abFront);
    this.warkopGroup.add(this.aBoardGroup);
    this._lastABoardKey = '';
    this.updateABoard('WARKOP 3D BUKA', 'Kopi & Mie Hangat!', '#facc15');
    this.colliders.push({ minX: abX - 0.5, maxX: abX + 0.5, minZ: abZ - 0.25, maxZ: abZ + 0.3, floor: 0 });

    // === MESIN CAPIT / ARCADE MINI KOIN (PENDAPATAN PASIF OTOMATIS) ===
    const arcX = width / 2 - 2.1;
    const arcZ = frontZ - 0.78;
    this.arcadeMachine = createArcadeMachine();
    this.arcadeMachine.group.position.set(arcX, 0.16, arcZ);
    this.arcadeMachine.group.rotation.y = Math.PI;
    this.warkopGroup.add(this.arcadeMachine.group);
    this.colliders.push({ minX: arcX - 0.52, maxX: arcX + 0.52, minZ: arcZ - 0.48, maxZ: arcZ + 0.48, floor: 0 });

    // === DEKORASI FESTIVAL HARI BESAR / MALAM MINGGU OTOMATIS ===
    const calEv = this.getCalendarEvent();
    this.festiveBannerGroup = null;
    if (calEv.festive) {
      this.festiveBannerGroup = new THREE.Group();
      const festiveColors = [0xf43f5e, 0xfacc15, 0x38bdf8, 0x4ade80];
      for (let i = -3; i <= 3; i++) {
        const lantern = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 7, 7),
          new THREE.MeshStandardMaterial({
            color: festiveColors[Math.abs(i) % festiveColors.length],
            emissive: festiveColors[Math.abs(i) % festiveColors.length],
            emissiveIntensity: 0.72,
          })
        );
        lantern.position.set(i * 1.4, wallHeight - 0.58, frontZ + 1.38);
        this.festiveBannerGroup.add(lantern);
      }
      this.warkopGroup.add(this.festiveBannerGroup);
    }

    // === WARUNG SAMPING (DAPAT DIBELI & DI-UPGRADE) ===
    this._buildSideWarung(width, vip, roofTex);

    // === STASIUN KERJA WARKOP ===
    this._buildStations(tier);

    // === DEKORASI INTERIOR ===
    if (decor > 0) {
      this._buildPotPlant(-width / 2 + 1.0, frontZ - 0.55);
      this._buildPotPlant(width / 2 - 1.0, frontZ - 0.55);
      const fanGroup = new THREE.Group();
      fanGroup.position.set(0, wallHeight - 0.35, -1.2);
      this._addCyl(fanGroup, 0.14, 0.14, 0.22, 0x1e293b, 0, 0, 0, 8);
      this._addBox(fanGroup, 1.9, 0.04, 0.18, 0x78350f, 0, -0.05, 0);
      this._addBox(fanGroup, 0.18, 0.04, 1.9, 0x78350f, 0, -0.05, 0);
      this.warkopGroup.add(fanGroup);
      this.ceilingFans.push(fanGroup);
      if (decor >= 2) {
        this._addBox(this.warkopGroup, 1.8, 1.1, 0.08, 0x92400e, -1.5, 2.1, backZ + 0.18);
        this._addBox(this.warkopGroup, 1.8, 1.1, 0.08, 0x065f46, 1.6, 2.1, backZ + 0.18);
      }
    }

    // === AREA PARKIR (geser rapi menjauh jika VIP Room aktif di sisi kiri) ===
    if (parking > 0) {
      const px = -width / 2 - (vip > 0 ? 8.4 : 3.6);
      this._addBox(this.warkopGroup, 5.4, 0.08, 7.6, 0x334155, px, 0.04, -0.2, { castShadow: false });
      for (let pz = -2.4; pz <= 2.2; pz += 2.2) {
        this._addBox(this.warkopGroup, 4.0, 0.02, 0.1, 0xf8fafc, px, 0.09, pz, { castShadow: false });
      }
      const bikeCount = parking >= 2 ? 3 : 2;
      for (let i = 0; i < bikeCount; i++) {
        const bz = -1.5 + i * 2.0;
        this._addBox(this.warkopGroup, 1.25, 0.5, 0.42, i % 2 === 0 ? 0xef4444 : 0x0ea5e9, px, 0.42, bz);
        this._addCyl(this.warkopGroup, 0.22, 0.22, 0.12, 0x0f172a, px - 0.4, 0.22, bz, 8, {
          rotX: Math.PI / 2,
        });
        this._addCyl(this.warkopGroup, 0.22, 0.22, 0.12, 0x0f172a, px + 0.4, 0.22, bz, 8, {
          rotX: Math.PI / 2,
        });
      }
    }

    // === TOILET ===
    if (toilet > 0) {
      this._addBox(this.warkopGroup, 3.2, 2.7, 2.6, 0xe2e8f0, -5.2, 1.35, backZ - 1.35);
      this._addBox(this.warkopGroup, 3.5, 0.18, 2.9, 0x475569, -5.2, 2.75, backZ - 1.35);
      this._addBox(this.warkopGroup, 0.9, 2.0, 0.12, 0x0284c7, -5.2, 1.0, backZ - 0.05);
    }

    // === RUANGAN VIP (dipindah ke sisi kiri — bebas dari tangga, pintu lebar 3.8m) ===
    if (vip > 0) {
      const vipW = 5.2;
      const vipMinZ = -3.0;
      const vipMaxZ = 2.8;
      const vipD = vipMaxZ - vipMinZ;
      const vipCenterZ = (vipMinZ + vipMaxZ) / 2;
      const vx = -width / 2 - vipW / 2;
      this._addBox(this.warkopGroup, vipW, 0.16, vipD, 0x1e293b, vx, 0.08, vipCenterZ, { castShadow: false });
      this._addBox(this.warkopGroup, vipW, wallHeight, 0.24, 0x334155, vx, wallHeight / 2, vipMinZ);
      this._addBox(this.warkopGroup, vipW, wallHeight, 0.24, 0x334155, vx, wallHeight / 2, vipMaxZ);
      this._addBox(this.warkopGroup, 0.24, wallHeight, vipD + 0.24, 0x334155, vx - vipW / 2 + 0.05, wallHeight / 2, vipCenterZ);
      // Karpet merah elegan menuju VIP
      this._addBox(this.warkopGroup, 4.6, 0.018, 2.2, 0x991b1b, vx + 0.6, 0.172, -0.3, { castShadow: false });
      // Atap pelana ruangan VIP
      const vipRoofMat = new THREE.MeshStandardMaterial({
        map: roofTex,
        roughness: 0.72,
        transparent: true,
        opacity: 1,
      });
      const vipSlopeL = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.14, vipD + 0.7), vipRoofMat);
      vipSlopeL.position.set(vx - 1.32, wallHeight + 0.56, vipCenterZ);
      vipSlopeL.rotation.z = 0.42;
      vipSlopeL.castShadow = true;
      const vipSlopeR = new THREE.Mesh(new THREE.BoxGeometry(3.15, 0.14, vipD + 0.7), vipRoofMat);
      vipSlopeR.position.set(vx + 1.32, wallHeight + 0.56, vipCenterZ);
      vipSlopeR.rotation.z = -0.42;
      vipSlopeR.castShadow = true;
      this.warkopGroup.add(vipSlopeL, vipSlopeR);
      this.roofFadeMeshes.push(vipRoofMat);
      this._addBox(this.warkopGroup, 0.22, 0.22, vipD + 0.8, ridgeColor, vx, wallHeight + 1.15, vipCenterZ);

      // AC, lampu hangat, sofa kulit mewah, TV mini, & hiasan dinding VIP
      this._addBox(this.warkopGroup, 1.4, 0.4, 0.32, 0xf8fafc, vx, wallHeight - 0.52, vipMinZ + 0.26);
      this._addBox(this.warkopGroup, 0.4, 0.18, 0.4, 0xfbbf24, vx, wallHeight - 0.42, vipCenterZ, { emissive: 0xf59e0b, emissiveIntensity: 0.85 });
      const vipSofa = createPlushSofa(0x7c2d12, 0xfbbf24);
      vipSofa.scale.setScalar(0.82);
      vipSofa.position.set(vx - 2.15, 0.16, vipCenterZ);
      vipSofa.rotation.y = Math.PI / 2;
      this.warkopGroup.add(vipSofa);
      this.colliders.push({ minX: vx - 2.55, maxX: vx - 1.75, minZ: vipCenterZ - 0.85, maxZ: vipCenterZ + 0.85, floor: 0 });
      // Lampu lantai hangat VIP (pojok utara-barat, bebas sofa)
      this._addCyl(this.warkopGroup, 0.04, 0.18, 1.55, 0xd97706, vx - 2.15, 0.94, vipMinZ + 0.5, 8);
      this._addCyl(this.warkopGroup, 0.24, 0.3, 0.32, 0xfef3c7, vx - 2.15, 1.82, vipMinZ + 0.5, 8, { emissive: 0xf59e0b, emissiveIntensity: 0.72 });
      // TV Mini VIP di dinding selatan VIP
      const vipTv = createNobarTV(false);
      vipTv.group.scale.setScalar(0.55);
      vipTv.group.position.set(vx, 1.85, vipMaxZ - 0.22);
      vipTv.group.rotation.y = Math.PI;
      this.warkopGroup.add(vipTv.group);
      this.tvScreens.push(vipTv.screenMat);
      // Lukisan emas dinding VIP
      this._addBox(this.warkopGroup, 1.45, 0.92, 0.06, 0xfbbf24, vx + 0.1, 1.95, vipMinZ + 0.16);
      this._addBox(this.warkopGroup, 1.28, 0.74, 0.07, 0x0f766e, vx + 0.1, 1.95, vipMinZ + 0.18);
      this.colliders.push({ minX: vx - vipW / 2 - 0.2, maxX: vx - vipW / 2 + 0.25, minZ: vipMinZ - 0.15, maxZ: vipMaxZ + 0.15, floor: 0 });
      this.colliders.push({ minX: vx - vipW / 2, maxX: vx + vipW / 2, minZ: vipMinZ - 0.2, maxZ: vipMinZ + 0.2, floor: 0 });
      this.colliders.push({ minX: vx - vipW / 2, maxX: vx + vipW / 2, minZ: vipMaxZ - 0.2, maxZ: vipMaxZ + 0.2, floor: 0 });
    }

    // === LANTAI 2 & TANGGA NAIK (HANYA DIBANGUN JIKA SUDAH UPGRADE second_floor) ===
    const y2 = wallHeight + 0.22;
    if (floor2 > 0) {
      const h2 = 3.15;
      const stairX = width / 2 - 1.35;
      const stairW = 1.9;
      const stairMinX = stairX - stairW / 2;
      const stairMaxX = stairX + stairW / 2;
      const stairBottomZ = 1.8;
      const stairTopZ = -5.6;

      this.stairInfo = {
        centerX: stairX,
        minX: stairMinX,
        maxX: stairMaxX,
        bottomZ: stairBottomZ,
        topZ: stairTopZ,
        topY: y2,
        floor2Bounds: {
          minX: -width / 2 + 0.45,
          maxX: width / 2 - 0.45,
          minZ: backZ + 0.45,
          maxZ: frontZ - 0.45,
        },
      };

      // Dek lantai 2 berlubang rapi di area tangga (berubah transparan saat pemain ada di lantai 1 mode 3P)
      const floor2Mat = new THREE.MeshStandardMaterial({
        map: getWoodTexture('#8a522a', '#5f3416', 5, 4),
        roughness: 0.78,
        transparent: true,
        opacity: 1.0,
      });
      const cutoutLeftX = stairMinX - 0.12;
      const leftDeckW = cutoutLeftX - (-width / 2);
      if (leftDeckW > 0.2) {
        const leftDeck = new THREE.Mesh(new THREE.BoxGeometry(leftDeckW, 0.2, depth), floor2Mat);
        leftDeck.position.set(-width / 2 + leftDeckW / 2, y2 - 0.1, centerZ);
        leftDeck.receiveShadow = true;
        this.warkopGroup.add(leftDeck);
      }
      const rightDeckW = width / 2 - cutoutLeftX;
      const backLandingD = stairTopZ - backZ;
      if (rightDeckW > 0.2 && backLandingD > 0.2) {
        const backLanding = new THREE.Mesh(new THREE.BoxGeometry(rightDeckW, 0.2, backLandingD), floor2Mat);
        backLanding.position.set(cutoutLeftX + rightDeckW / 2, y2 - 0.1, backZ + backLandingD / 2);
        backLanding.receiveShadow = true;
        this.warkopGroup.add(backLanding);
      }
      const frontLandingD = frontZ - (stairBottomZ + 0.35);
      if (rightDeckW > 0.2 && frontLandingD > 0.2) {
        const frontLanding = new THREE.Mesh(new THREE.BoxGeometry(rightDeckW, 0.2, frontLandingD), floor2Mat);
        frontLanding.position.set(
          cutoutLeftX + rightDeckW / 2,
          y2 - 0.1,
          stairBottomZ + 0.35 + frontLandingD / 2
        );
        frontLanding.receiveShadow = true;
        this.warkopGroup.add(frontLanding);
      }
      this.floor2FadeMeshes.push(floor2Mat);

      // === RENOVASI LANTAI 2 SETARA LANTAI 1 (Cat, Kusen, Balkon Kaca, AC, Neon, TV Nobar, Lounge) ===
      this._addBox(this.warkopGroup, width, h2, 0.26, 0xffffff, 0, y2 + h2 / 2, backZ, { map: wallTex });
      this._buildWindowedSideWall(leftX, backZ, frontZ, h2, wallTex, pillarColor, trimColor, true, y2);
      this._buildWindowedSideWall(rightX, backZ, frontZ, h2, wallTex, pillarColor, trimColor, true, y2);

      // Railing balkon kaca + besi krom/kayu modern sesuai tier
      const railColor = tier >= 3 ? 0xe2e8f0 : tier === 2 ? 0x0f172a : 0x78350f;
      this._addBox(this.warkopGroup, width, 0.88, 0.08, tier >= 2 ? 0x7dd3fc : 0x92400e, 0, y2 + 0.48, frontZ, {
        transparent: tier >= 2,
        opacity: tier >= 2 ? 0.52 : 1.0,
      });
      this._addBox(this.warkopGroup, width, 0.1, 0.16, railColor, 0, y2 + 0.96, frontZ, { metalness: tier >= 3 ? 0.75 : 0.2 });
      for (let rx = -width / 2 + 1.5; rx <= width / 2 - 1.5; rx += 3.0) {
        this._addBox(this.warkopGroup, 0.1, 0.98, 0.14, railColor, rx, y2 + 0.49, frontZ);
      }
      this._addBox(this.warkopGroup, 0.1, 0.95, stairBottomZ + 0.35 - stairTopZ, 0x78350f, cutoutLeftX, y2 + 0.48, (stairTopZ + stairBottomZ + 0.35) / 2);
      this._addBox(this.warkopGroup, rightDeckW, 0.95, 0.1, 0x78350f, cutoutLeftX + rightDeckW / 2, y2 + 0.48, stairBottomZ + 0.35);
      this._addBox(this.warkopGroup, 0.3, h2, 0.3, pillarColor, leftX, y2 + h2 / 2, frontZ);
      this._addBox(this.warkopGroup, 0.3, h2, 0.3, pillarColor, rightX, y2 + h2 / 2, frontZ);

      // Lampu gantung & Festoon/Neon juga menghiasi Lantai 2!
      const f2LightList = [[-5.0, -3.8], [0, -3.8]];
      for (const [bx, bz] of f2LightList) {
        this._addCyl(this.warkopGroup, 0.03, 0.03, 0.45, 0x1e293b, bx, y2 + h2 - 0.22, bz, 6);
        this._addBox(this.warkopGroup, 0.36, 0.2, 0.36, lightDef.color, bx, y2 + h2 - 0.48, bz, {
          emissive: lightDef.emissive,
          emissiveIntensity: 0.85,
        });
      }
      if (cust.lightStyle && cust.lightStyle !== 'standar') {
        const f2Lights = createStringLights(-width / 2 + 0.6, width / 2 - 0.6, y2 + h2 - 0.25, frontZ + 0.15, lightDef.color, lightDef.emissive);
        this.warkopGroup.add(f2Lights);
      }
      // Outdoor AC units & Signage Lantai 2 saat tier >= 2
      if (tier >= 2) {
        this._addBox(this.warkopGroup, 0.95, 0.65, 0.4, 0xe2e8f0, leftX + 0.28, y2 + 2.35, -3.5, { metalness: 0.3 });
        const f2SignTex = createSignTexture(tier >= 3 ? 'ROOFTOP LOUNGE & VIP' : 'LOUNGE LANTAI 2', '#0f172a', '#fde047', '#38bdf8');
        const f2Sign = new THREE.Mesh(
          new THREE.BoxGeometry(5.2, 0.86, 0.18),
          new THREE.MeshStandardMaterial({ map: f2SignTex, emissive: 0x0284c7, emissiveIntensity: 0.42 })
        );
        f2Sign.position.set(0, y2 + h2 + 0.4, frontZ + 0.22);
        this.warkopGroup.add(f2Sign);
      }
      // Dekorasi mewah Lantai 2: Sofa lounge, meja kopi mini, tanaman & TV Nobar
      this._buildPotPlant(-width / 2 + 1.0, frontZ - 0.9, y2);
      const f2Sofa = createPlushSofa(tier >= 3 ? 0x0f766e : 0x7c2d12, 0xfbbf24);
      f2Sofa.position.set(-width / 2 + 3.2, y2, frontZ - 1.0);
      f2Sofa.rotation.y = Math.PI;
      this.warkopGroup.add(f2Sofa);
      this._addBox(this.warkopGroup, 1.25, 0.42, 0.65, 0x334155, -width / 2 + 3.2, y2 + 0.21, frontZ - 2.0);
      this._addBox(this.warkopGroup, 1.35, 0.05, 0.72, 0xfbbf24, -width / 2 + 3.2, y2 + 0.43, frontZ - 2.0);
      if (cust.tvNobar === 'installed') {
        const tv2 = createNobarTV(true);
        tv2.group.position.set(-2.5, y2 + 1.9, backZ + 0.24);
        this.warkopGroup.add(tv2.group);
        this.tvScreens.push(tv2.screenMat);
      }
      if (decor > 0) {
        // Sofa santai & lukisan dinding Lantai 2
        this._addBox(this.warkopGroup, 2.2, 0.52, 0.85, tier >= 3 ? 0x0f766e : 0x7c2d12, -5.2, y2 + 0.26, backZ + 0.85);
        this._addBox(this.warkopGroup, 2.2, 0.72, 0.22, tier >= 3 ? 0x115e59 : 0x5c2516, -5.2, y2 + 0.65, backZ + 0.48);
        this._addBox(this.warkopGroup, 1.9, 1.05, 0.08, 0x0f766e, 2.2, y2 + 2.0, backZ + 0.18);
      }

      // Tangga kayu lebar 14 anak tangga yang bisa dinaiki langsung
      const stepCount = 14;
      const stepRun = (stairBottomZ - stairTopZ) / stepCount;
      for (let s = 0; s < stepCount; s++) {
        const sz = stairBottomZ - (s + 0.5) * stepRun;
        const sy = 0.16 + ((s + 0.5) / stepCount) * (y2 - 0.16);
        this._addBox(this.warkopGroup, stairW, 0.22, stepRun + 0.06, tier >= 3 ? 0x44403c : 0x92400e, stairX, sy, sz);
      }
      const stairLen = Math.hypot(stairBottomZ - stairTopZ, y2);
      const stairPitch = Math.atan2(y2, stairBottomZ - stairTopZ);
      this._addBox(this.warkopGroup, 0.08, 0.1, stairLen, 0x334155, stairMinX + 0.06, y2 / 2 + 0.85, (stairBottomZ + stairTopZ) / 2, { rotX: -stairPitch });
      this._addBox(this.warkopGroup, 0.08, 0.1, stairLen, 0x334155, stairMaxX - 0.06, y2 / 2 + 0.85, (stairBottomZ + stairTopZ) / 2, { rotX: -stairPitch });
      const stairSignTex = createSignTexture('NAIK LANTAI 2', '#0f172a', '#fde047', '#f59e0b');
      const stairSign = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.45, 0.08), new THREE.MeshStandardMaterial({ map: stairSignTex }));
      stairSign.position.set(stairX, 2.55, stairBottomZ - 0.3);
      this.warkopGroup.add(stairSign);

      this.colliders.push({ minX: stairMinX - 0.1, maxX: stairMaxX + 0.1, minZ: stairTopZ, maxZ: stairBottomZ - 3.0, floor: 0, allowOnStair: true });
      this.colliders.push({ minX: cutoutLeftX - 0.15, maxX: cutoutLeftX + 0.15, minZ: stairTopZ, maxZ: stairBottomZ + 0.45, floor: 1, allowOnStair: true });
      this.colliders.push({ minX: cutoutLeftX - 0.1, maxX: width / 2, minZ: stairBottomZ + 0.2, maxZ: stairBottomZ + 0.5, floor: 1, allowOnStair: true });

      // Atap pelana lantai 2
      this._buildPitchedRoof(width, depth, y2 + h2, centerZ, roofTex, ridgeColor, trimColor, true);
    }

    // === BANGUN MEJA & KURSI DINAMIS ===
    this._buildTables(width, vip, floor2, y2);

    // Pastikan skutik pemain tidak tersangkut di dalam dinding saat renovasi/ekspansi
    if (this.playerBike?.group) {
      const bp = this.playerBike.group.position;
      const hitWall = this.colliders.some(
        (c) =>
          (c.floor ?? 0) !== 1 &&
          bp.x + 0.55 > c.minX &&
          bp.x - 0.55 < c.maxX &&
          bp.z + 0.55 > c.minZ &&
          bp.z - 0.55 < c.maxZ
      );
      const insideExpandedMain = bp.x > -width / 2 - 0.4 && bp.x < width / 2 + 0.4 && bp.z > backZ && bp.z < frontZ + 0.6;
      if (hitWall || insideExpandedMain) {
        bp.set(-12.0, 0.15, 8.25);
        this.playerBike.group.rotation.set(0, 0, 0);
      }
    }

    // Pastikan stasiun kucing tetap terdaftar setelah renovasi/build ulang warkop
    if (this.cat) {
      this.stations.kucing_warkop = {
        id: 'kucing_warkop',
        label: 'Elus Kucing Warkop',
        pos: this.cat.group.position,
        workPos: this.cat.group.position,
      };
    }
  }

  _buildPitchedRoof(width, depth, baseY, centerZ, roofTex, ridgeColor, trimColor, registerFade = true) {
    const overhangW = width + 1.3;
    const overhangD = depth + 1.3;
    const ridgeH = 1.65;
    const halfW = overhangW / 2;
    const slopeLen = Math.hypot(halfW, ridgeH);
    const slopeAngle = Math.atan2(ridgeH, halfW);

    const roofMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: roofTex,
      roughness: 0.72,
      metalness: 0.08,
      transparent: true,
      opacity: 1.0,
    });

    const leftSlope = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.14, overhangD), roofMat);
    leftSlope.position.set(-halfW / 2, baseY + ridgeH / 2, centerZ);
    leftSlope.rotation.z = slopeAngle;
    leftSlope.castShadow = true;
    leftSlope.receiveShadow = true;

    const rightSlope = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.14, overhangD), roofMat);
    rightSlope.position.set(halfW / 2, baseY + ridgeH / 2, centerZ);
    rightSlope.rotation.z = -slopeAngle;
    rightSlope.castShadow = true;
    rightSlope.receiveShadow = true;

    // Segitiga penutup atap depan & belakang (gable)
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-width / 2, 0);
    gableShape.lineTo(width / 2, 0);
    gableShape.lineTo(0, ridgeH - 0.1);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.22, bevelEnabled: false });
    const gableMat = new THREE.MeshStandardMaterial({
      color: trimColor,
      roughness: 0.85,
      transparent: true,
      opacity: 1.0,
    });

    const frontGable = new THREE.Mesh(gableGeo, gableMat);
    frontGable.position.set(0, baseY, centerZ + depth / 2 - 0.14);
    const backGable = new THREE.Mesh(gableGeo, gableMat);
    backGable.position.set(0, baseY, centerZ - depth / 2 - 0.08);

    this.warkopGroup.add(leftSlope, rightSlope, frontGable, backGable);
    if (registerFade) {
      this.roofFadeMeshes.push(roofMat, gableMat);
    }

    // Bubungan atap tengah & lisplank sisi (selalu terlihat solid sebagai bingkai atap)
    this._addBox(this.warkopGroup, 0.34, 0.28, overhangD + 0.15, ridgeColor, 0, baseY + ridgeH + 0.04, centerZ);
    this._addBox(this.warkopGroup, 0.14, 0.24, overhangD, trimColor, -halfW, baseY - 0.02, centerZ);
    this._addBox(this.warkopGroup, 0.14, 0.24, overhangD, trimColor, halfW, baseY - 0.02, centerZ);
  }

  _buildWindowedSideWall(x, backZ, frontZ, wallHeight, wallTex, pillarColor, trimColor, isUpper = false, baseY = 0) {
    const span = frontZ - backZ;
    const midZ = (frontZ + backZ) / 2;
    const sillY = 1.15;
    const headY = 2.45;
    // Dinding bawah penuh
    this._addBox(this.warkopGroup, 0.28, sillY, span, 0xffffff, x, baseY + sillY / 2, midZ, { map: wallTex });
    // Dinding atas penuh
    const topH = Math.max(0.4, wallHeight - headY);
    this._addBox(this.warkopGroup, 0.28, topH, span, 0xffffff, x, baseY + headY + topH / 2, midZ, { map: wallTex });
    // Kaca jendela samping penuh
    this._addBox(this.warkopGroup, 0.08, headY - sillY, span - 0.3, 0xbae6fd, x, baseY + (sillY + headY) / 2, midZ, {
      transparent: true,
      opacity: isUpper ? 0.32 : 0.28,
    });
    // Lis kusen horizontal & tiang jendela vertikal
    this._addBox(this.warkopGroup, 0.32, 0.08, span, trimColor, x, baseY + sillY, midZ);
    this._addBox(this.warkopGroup, 0.32, 0.08, span, trimColor, x, baseY + headY, midZ);
    const dividers = 3;
    for (let i = 1; i < dividers; i++) {
      const dz = backZ + (span * i) / dividers;
      this._addBox(this.warkopGroup, 0.3, headY - sillY, 0.16, pillarColor, x, baseY + (sillY + headY) / 2, dz);
    }
  }

  _buildPotPlant(x, z, y = 0.16) {
    this._addCyl(this.warkopGroup, 0.32, 0.22, 0.5, 0x9a3412, x, y + 0.25, z, 8);
    this._addCyl(this.warkopGroup, 0.06, 0.06, 0.7, 0x15803d, x, y + 0.7, z, 6);
    const leaf = new THREE.Mesh(
      new THREE.DodecahedronGeometry(0.45, 0),
      stdMat(0x22c55e, 0.8)
    );
    leaf.position.set(x, y + 1.05, z);
    this.warkopGroup.add(leaf);
  }

  _buildStations(tier) {
    const stoveLvl = this.upgradeManager.getLevel('stove');
    const coffeeLvl = this.upgradeManager.getLevel('coffee_machine');
    const etalaseLvl = this.upgradeManager.getLevel('gorengan_display');
    const fridgeLvl = this.upgradeManager.getLevel('fridge');

    const exp = this.upgradeManager.getLevel('area_expansion');
    const width = 18.6 + exp * 2.4;
    const wallTex =
      tier === 1
        ? getWoodTexture('#8a562f', '#5e371a', 4, 2)
        : tier === 2
          ? getBrickTexture('#b2523a', '#dfd6cc', 5, 2)
          : getWoodTexture('#3b2c25', '#231914', 5, 2);
    const counterColor = tier === 1 ? 0x854d0e : tier === 2 ? 0x92400e : 0x27272a;
    const trimColor = tier === 1 ? 0x78350f : tier === 2 ? 0xe7e5e4 : 0x44403c;

    // === LANTAI KHUSUS RUANG DAPUR (z = -10.35 .. -5.75) AGAR TERPISAH NYATA DARI RUANG MAKAN ===
    this._addBox(this.warkopGroup, width - 0.35, 0.03, 4.55, 0xffffff, 0, 0.175, -8.05, {
      castShadow: false,
      map: getTileFloorTexture('#f1f5f9', '#cbd5e1', 8, 3),
      roughness: 0.55,
    });

    // === SEKAT DINDING DAPUR + JENDELA SAJI (z = -5.75) ALA KASIR DI DEPAN RUANG MASAK ===
    const partZ = -5.75;
    // Sayap kiri sampai pintu dapur (-width/2 .. -7.2)
    const leftPartW = Math.max(0.4, -7.2 - (-width / 2));
    this._addBox(this.warkopGroup, leftPartW, this.wallHeight, 0.24, 0xffffff, -width / 2 + leftPartW / 2, this.wallHeight / 2, partZ, {
      map: wallTex,
    });
    this.colliders.push({ minX: -width / 2, maxX: -7.2, minZ: partZ - 0.22, maxZ: partZ + 0.22, floor: 0 });

    // Kusen & balok atas Pintu Masuk Dapur (-7.2 .. -5.4)
    this._addBox(this.warkopGroup, 1.8, this.wallHeight - 2.35, 0.24, 0xffffff, -6.3, 2.35 + (this.wallHeight - 2.35) / 2, partZ, {
      map: wallTex,
    });
    this._addBox(this.warkopGroup, 0.14, 2.35, 0.28, trimColor, -7.18, 1.175, partZ);
    this._addBox(this.warkopGroup, 0.14, 2.35, 0.28, trimColor, -5.42, 1.175, partZ);

    // Dinding pembatas dapur utama (-5.4 .. 5.2) dengan Jendela Saji Lebar (-4.1 .. 3.4) tepat di belakang konter & kasir
    this._addBox(this.warkopGroup, 1.3, this.wallHeight, 0.24, 0xffffff, -4.75, this.wallHeight / 2, partZ, { map: wallTex });
    this._addBox(this.warkopGroup, 1.8, this.wallHeight, 0.24, 0xffffff, 4.3, this.wallHeight / 2, partZ, { map: wallTex });
    // Dinding bawah jendela saji (-4.1 .. 3.4)
    this._addBox(this.warkopGroup, 7.5, 1.02, 0.24, 0xffffff, -0.35, 0.51, partZ, { map: wallTex });
    // Meja pinggiran jendela stainless
    this._addBox(this.warkopGroup, 7.5, 0.08, 0.42, 0xcbd5e1, -0.35, 1.04, partZ, { metalness: 0.55, roughness: 0.3 });
    // Balok dinding di atas jendela saji
    this._addBox(this.warkopGroup, 7.5, this.wallHeight - 2.35, 0.24, 0xffffff, -0.35, 2.35 + (this.wallHeight - 2.35) / 2, partZ, {
      map: wallTex,
    });
    // Papan nama DAPUR MASAK di atas jendela saji
    const kitchenSign = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 0.46, 0.08),
      new THREE.MeshStandardMaterial({ map: createSignTexture('DAPUR MASAK', '#1e293b', '#fde047', '#f59e0b') })
    );
    kitchenSign.position.set(-0.35, 2.68, partZ + 0.16);
    this.warkopGroup.add(kitchenSign);

    this.colliders.push({ minX: -5.4, maxX: 5.2, minZ: partZ - 0.22, maxZ: partZ + 0.22, floor: 0 });

    // 1. KOMPOR MASAK REALISTIS DI DALAM RUANG DAPUR (x = -4.8, z = -8.9)
    const komporPos = new THREE.Vector3(-4.8, 0, -8.9);
    this._addBox(this.warkopGroup, 2.4, 0.9, 1.12, 0x475569, komporPos.x, 0.45, komporPos.z, {
      metalness: 0.45,
      roughness: 0.45,
    });
    this._addBox(
      this.warkopGroup,
      2.36,
      0.08,
      1.06,
      stoveLvl >= 3 ? 0xf1f5f9 : 0x94a3b8,
      komporPos.x,
      0.94,
      komporPos.z,
      { metalness: 0.6, roughness: 0.35 }
    );
    this._addBox(this.warkopGroup, 2.4, 0.65, 0.08, 0x94a3b8, komporPos.x, 1.3, komporPos.z - 0.52, {
      metalness: 0.5,
      roughness: 0.4,
    });
    this._addBox(this.warkopGroup, 2.45, 0.28, 1.15, 0x64748b, komporPos.x, 2.55, komporPos.z, {
      metalness: 0.6,
      roughness: 0.35,
    });
    this._addBox(this.warkopGroup, 0.55, 0.85, 0.55, 0x475569, komporPos.x, 3.05, komporPos.z - 0.2, {
      metalness: 0.5,
    });

    for (const offsetX of [-0.55, 0.45]) {
      this._addCyl(this.warkopGroup, 0.3, 0.32, 0.06, 0x0f172a, komporPos.x + offsetX, 1.0, komporPos.z, 10);
      this._addCyl(this.warkopGroup, 0.22, 0.22, 0.05, 0x38bdf8, komporPos.x + offsetX, 1.04, komporPos.z, 10, {
        emissive: 0x0284c7,
        emissiveIntensity: 0.95,
      });
    }
    this._addCyl(this.warkopGroup, 0.34, 0.3, 0.4, 0xe2e8f0, komporPos.x - 0.55, 1.24, komporPos.z, 12, {
      metalness: 0.55,
      roughness: 0.3,
    });
    this._addCyl(this.warkopGroup, 0.04, 0.04, 0.22, 0x1e293b, komporPos.x - 0.48, 1.48, komporPos.z + 0.05, 6);
    this._addCyl(this.warkopGroup, 0.4, 0.22, 0.2, 0x1e293b, komporPos.x + 0.45, 1.14, komporPos.z, 12, {
      metalness: 0.35,
      roughness: 0.5,
    });
    this._addBox(this.warkopGroup, 0.08, 0.06, 0.42, 0x78350f, komporPos.x + 0.45, 1.22, komporPos.z + 0.52, {
      rotX: -0.25,
    });
    this._addCyl(this.warkopGroup, 0.06, 0.06, 0.24, 0x1c1917, komporPos.x - 1.02, 1.1, komporPos.z - 0.22, 8);
    this._addCyl(this.warkopGroup, 0.055, 0.055, 0.22, 0xdc2626, komporPos.x - 1.02, 1.09, komporPos.z + 0.04, 8);
    this._addCyl(this.warkopGroup, 0.06, 0.06, 0.22, 0xfacc15, komporPos.x + 1.02, 1.09, komporPos.z - 0.12, 8);

    for (let i = 0; i < 6; i++) {
      const puffMat = new THREE.MeshBasicMaterial({
        color: 0xf8fafc,
        transparent: true,
        opacity: 0.42,
      });
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.11 + (i % 2) * 0.04, 7, 7), puffMat);
      const baseX = i < 3 ? komporPos.x - 0.55 : komporPos.x + 0.45;
      puff.position.set(baseX + (Math.random() - 0.5) * 0.14, 1.48 + (i % 3) * 0.28, komporPos.z);
      this.warkopGroup.add(puff);
      this.steamPuffs.push({
        mesh: puff,
        mat: puffMat,
        baseX,
        baseZ: komporPos.z,
        phase: i * 0.55,
      });
    }

    this.colliders.push({ minX: komporPos.x - 1.3, maxX: komporPos.x + 1.3, minZ: komporPos.z - 0.65, maxZ: komporPos.z + 0.65, floor: 0 });
    this.stations.kompor = {
      id: 'kompor',
      label: 'Kompor Masak',
      pos: komporPos,
      workPos: new THREE.Vector3(komporPos.x, 0, komporPos.z + 1.25),
    };

    // 2. BAR KOPI REALISTIS (Mesin Espresso Detail + Blender & Rice Cooker)
    const barPos = new THREE.Vector3(-1.0, 0.16, -8.9);
    this._addBox(this.warkopGroup, 2.4, 0.96, 1.1, counterColor, barPos.x, 0.48, barPos.z);
    const machineColor = coffeeLvl >= 3 ? 0xdc2626 : coffeeLvl === 2 ? 0x2563eb : 0x475569;
    const espMesh = createDetailedEspressoMachine(machineColor);
    espMesh.position.set(barPos.x - 0.55, 0.96, barPos.z);
    this.warkopGroup.add(espMesh);
    const toolsMesh = createBlenderAndCooker();
    toolsMesh.position.set(barPos.x + 0.55, 0.96, barPos.z);
    this.warkopGroup.add(toolsMesh);
    this.colliders.push({ minX: barPos.x - 1.3, maxX: barPos.x + 1.3, minZ: barPos.z - 0.65, maxZ: barPos.z + 0.65, floor: 0 });
    this.stations.bar_kopi = {
      id: 'bar_kopi',
      label: 'Bar Kopi & Minuman',
      pos: barPos,
      workPos: new THREE.Vector3(barPos.x, 0.16, barPos.z + 1.25),
    };

    // 3. ETALASE GORENGAN & DAGANGAN DI SAMPING DAPUR (x = 2.8, z = -8.9)
    const etalasePos = new THREE.Vector3(2.8, 0, -8.9);
    this._addBox(this.warkopGroup, 2.2, 0.9, 1.0, counterColor, etalasePos.x, 0.45, etalasePos.z);
    this._addBox(
      this.warkopGroup,
      2.0,
      0.72,
      0.85,
      etalaseLvl >= 2 ? 0xfef08a : 0xbae6fd,
      etalasePos.x,
      1.26,
      etalasePos.z,
      { transparent: true, opacity: 0.48 }
    );
    this._addBox(this.warkopGroup, 0.7, 0.18, 0.55, 0xd97706, etalasePos.x - 0.45, 1.02, etalasePos.z);
    this._addBox(this.warkopGroup, 0.7, 0.18, 0.55, 0xeab308, etalasePos.x + 0.42, 1.02, etalasePos.z);
    this.colliders.push({ minX: etalasePos.x - 1.2, maxX: etalasePos.x + 1.2, minZ: etalasePos.z - 0.65, maxZ: etalasePos.z + 0.65, floor: 0 });
    this.stations.etalase = {
      id: 'etalase',
      label: 'Etalase Gorengan',
      pos: etalasePos,
      workPos: new THREE.Vector3(etalasePos.x, 0, etalasePos.z + 1.25),
    };

    // 4. RAK STOK & KULKAS DI DALAM DAPUR KIRI (x = -8.1, z = -8.2)
    const rakPos = new THREE.Vector3(-8.1, 0, -8.2);
    this._addBox(
      this.warkopGroup,
      1.05,
      2.1,
      1.6,
      fridgeLvl >= 3 ? 0x38bdf8 : 0xf1f5f9,
      rakPos.x,
      1.05,
      rakPos.z
    );
    this._addBox(this.warkopGroup, 0.12, 1.7, 1.35, 0x7dd3fc, rakPos.x + 0.5, 1.05, rakPos.z, {
      transparent: true,
      opacity: 0.6,
    });
    this.colliders.push({ minX: rakPos.x - 0.65, maxX: rakPos.x + 0.65, minZ: rakPos.z - 0.9, maxZ: rakPos.z + 0.9, floor: 0 });
    this.stations.rak_stok = {
      id: 'rak_stok',
      label: 'Kulkas & Gudang Stok',
      pos: rakPos,
      workPos: new THREE.Vector3(rakPos.x + 1.2, 0, rakPos.z),
    };

    // 4b. BAK WASTAFEL CUCI PIRING DI SISI KANAN DAPUR (bebas kompor & etalase: x = 6.2, z = -8.9)
    const sinkX = 6.2;
    const sinkZ = -8.9;
    this.sinkObj = createDishSinkStation();
    this.sinkObj.group.position.set(sinkX, 0.16, sinkZ);
    this.warkopGroup.add(this.sinkObj.group);
    this._refreshSinkVisual();
    this.colliders.push({ minX: sinkX - 0.9, maxX: sinkX + 0.9, minZ: sinkZ - 0.45, maxZ: sinkZ + 0.45, floor: 0 });
    this.stations.wastafel_cuci = {
      id: 'wastafel_cuci',
      label: 'Wastafel Cuci Piring',
      pos: new THREE.Vector3(sinkX, 0.16, sinkZ),
      workPos: new THREE.Vector3(sinkX, 0.16, sinkZ + 1.25),
    };

    // === KONTER DEPAN TERPADU TEPAT DI DEPAN SEKAT DAPUR (z = -3.9, MENGHADAP RUANG MAKAN +Z) ===
    // 5. MEJA SAJI / PICKUP (x = -3.75, z = -3.9)
    const sajiPos = new THREE.Vector3(-3.75, 0, -3.9);
    this._addBox(this.warkopGroup, 2.5, 0.94, 1.05, counterColor, sajiPos.x, 0.47, sajiPos.z);
    this._addBox(this.warkopGroup, 2.6, 0.08, 1.14, 0xe7d4c0, sajiPos.x, 0.98, sajiPos.z);
    this.colliders.push({ minX: sajiPos.x - 1.3, maxX: sajiPos.x + 1.3, minZ: sajiPos.z - 0.58, maxZ: sajiPos.z + 0.58, floor: 0 });
    this.stations.meja_saji = {
      id: 'meja_saji',
      label: 'Meja Saji Pesanan',
      pos: sajiPos,
      workPos: new THREE.Vector3(-5.85, 0, -3.9), // Pelayan berjaga di samping akses keluar dapur
    };

    // 6. KONTER KUOTA INTERNET (x = -1.0, z = -3.9, tersambung rapi dengan meja saji & kasir)
    const kuotaPos = new THREE.Vector3(-1.0, 0, -3.9);
    this._addBox(this.warkopGroup, 3.0, 0.95, 1.05, 0x0f172a, kuotaPos.x, 0.475, kuotaPos.z);
    this._addBox(this.warkopGroup, 3.05, 0.08, 1.14, 0x38bdf8, kuotaPos.x, 0.99, kuotaPos.z, {
      emissive: 0x0284c7,
      emissiveIntensity: 0.25,
    });
    // Monitor & Router WiFi di atas Konter Kuota
    this._addBox(this.warkopGroup, 0.58, 0.38, 0.08, 0x38bdf8, kuotaPos.x - 0.35, 1.26, kuotaPos.z, {
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.55,
    });
    this._addBox(this.warkopGroup, 0.42, 0.1, 0.28, 0x1e293b, kuotaPos.x + 0.45, 1.08, kuotaPos.z);
    this._addCyl(this.warkopGroup, 0.02, 0.02, 0.32, 0xf8fafc, kuotaPos.x + 0.35, 1.24, kuotaPos.z - 0.08, 6);
    this._addCyl(this.warkopGroup, 0.02, 0.02, 0.32, 0xf8fafc, kuotaPos.x + 0.55, 1.24, kuotaPos.z - 0.08, 6);
    const kuotaFrontSign = new THREE.Mesh(
      new THREE.BoxGeometry(1.9, 0.65, 0.06),
      new THREE.MeshStandardMaterial({
        map: getKuotaSignTexture(),
        emissive: 0x0284c7,
        emissiveIntensity: 0.26,
      })
    );
    kuotaFrontSign.position.set(kuotaPos.x, 0.52, kuotaPos.z + 0.55);
    this.warkopGroup.add(kuotaFrontSign);

    this.colliders.push({ minX: kuotaPos.x - 1.5, maxX: kuotaPos.x + 1.5, minZ: kuotaPos.z - 0.58, maxZ: kuotaPos.z + 0.58, floor: 0 });
    this.stations.konter_kuota = {
      id: 'konter_kuota',
      label: 'Konter Kuota & WiFi',
      pos: kuotaPos,
      workPos: new THREE.Vector3(kuotaPos.x, 0, kuotaPos.z + 1.25),
      staffPos: new THREE.Vector3(kuotaPos.x, 0, kuotaPos.z - 1.02),
    };

    // 7. MEJA KASIR REALISTIS TERTUTUP DI DEPAN RUANG MASAK (x = 2.8, z = -3.9, tersambung sayap kanan sampai dinding dapur)
    const kasirPos = new THREE.Vector3(2.8, 0, -3.9);
    const kasirWoodTex = getWoodTexture('#693b1d', '#3e210e', 3, 1);

    // Meja kasir utama lebar + sayap penutup kanan (berbentuk konter L tertutup seperti kasir restoran asli)
    this._addBox(this.warkopGroup, 4.6, 0.96, 1.08, 0xffffff, kasirPos.x, 0.48, kasirPos.z, {
      map: kasirWoodTex,
      roughness: 0.72,
    });
    this._addBox(this.warkopGroup, 4.65, 0.09, 1.12, 0x334155, kasirPos.x, 0.045, kasirPos.z, {
      metalness: 0.5,
      roughness: 0.4,
    });
    this._addBox(this.warkopGroup, 4.7, 0.08, 1.18, 0x1e293b, kasirPos.x, 1.0, kasirPos.z, {
      roughness: 0.25,
      metalness: 0.2,
    });
    // Sayap kanan konter kasir (x = 4.95, z = -4.85) menempel ke dinding dapur z = -5.75
    this._addBox(this.warkopGroup, 0.55, 0.96, 1.85, 0xffffff, 4.82, 0.48, -4.82, { map: kasirWoodTex });
    this._addBox(this.warkopGroup, 0.62, 0.08, 1.92, 0x1e293b, 4.82, 1.0, -4.82, { roughness: 0.25, metalness: 0.2 });
    this.colliders.push({ minX: 4.5, maxX: 5.15, minZ: -5.75, maxZ: -3.4, floor: 0 });

    // Kaca pelindung kasir (sneeze guard) transparan dengan celah transaksi di tengah
    this._addBox(this.warkopGroup, 1.45, 0.66, 0.05, 0xbae6fd, kasirPos.x - 1.35, 1.37, kasirPos.z + 0.46, {
      transparent: true,
      opacity: 0.34,
    });
    this._addBox(this.warkopGroup, 1.45, 0.66, 0.05, 0xbae6fd, kasirPos.x + 1.35, 1.37, kasirPos.z + 0.46, {
      transparent: true,
      opacity: 0.34,
    });
    this._addBox(this.warkopGroup, 0.06, 0.68, 0.06, 0x94a3b8, kasirPos.x - 0.62, 1.38, kasirPos.z + 0.46, { metalness: 0.7 });
    this._addBox(this.warkopGroup, 0.06, 0.68, 0.06, 0x94a3b8, kasirPos.x + 0.62, 1.38, kasirPos.z + 0.46, { metalness: 0.7 });

    // Laci Uang Kasir (Cash Register)
    this._addBox(this.warkopGroup, 0.64, 0.16, 0.48, 0x0f172a, kasirPos.x + 0.35, 1.12, kasirPos.z - 0.06, {
      metalness: 0.45,
      roughness: 0.4,
    });
    this._addBox(this.warkopGroup, 0.56, 0.08, 0.04, 0x334155, kasirPos.x + 0.35, 1.11, kasirPos.z - 0.31);
    this._addBox(this.warkopGroup, 0.22, 0.03, 0.03, 0xe2e8f0, kasirPos.x + 0.35, 1.11, kasirPos.z - 0.335, {
      metalness: 0.85,
    });

    // Monitor POS Layar Sentuh menghadap Kasir (-Z)
    const posGroup = new THREE.Group();
    posGroup.position.set(kasirPos.x - 0.35, 1.04, kasirPos.z - 0.04);
    this._addBox(posGroup, 0.22, 0.04, 0.2, 0x334155, 0, 0.02, 0, { metalness: 0.5 });
    this._addBox(posGroup, 0.09, 0.22, 0.09, 0x475569, 0, 0.14, 0.02, { metalness: 0.5 });
    const monitorHead = new THREE.Group();
    monitorHead.position.set(0, 0.31, -0.02);
    monitorHead.rotation.x = 0.22;
    this._addBox(monitorHead, 0.66, 0.44, 0.05, 0x0f172a, 0, 0, 0);
    const posScreenMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(0.6, 0.38),
      new THREE.MeshStandardMaterial({
        map: getPosScreenTexture(),
        emissive: 0x0ea5e9,
        emissiveIntensity: 0.28,
      })
    );
    posScreenMesh.position.set(0, 0, -0.028);
    posScreenMesh.rotation.y = Math.PI;
    monitorHead.add(posScreenMesh);
    posGroup.add(monitorHead);
    this.warkopGroup.add(posGroup);

    // Layar harga pelanggan menghadap pembeli (+Z)
    this._addCyl(this.warkopGroup, 0.028, 0.028, 0.42, 0x94a3b8, kasirPos.x + 0.35, 1.4, kasirPos.z + 0.05, 8);
    this._addBox(this.warkopGroup, 0.38, 0.16, 0.05, 0x0f172a, kasirPos.x + 0.35, 1.58, kasirPos.z + 0.05);
    this._addBox(this.warkopGroup, 0.32, 0.1, 0.02, 0x22c55e, kasirPos.x + 0.35, 1.58, kasirPos.z + 0.08, {
      emissive: 0x16a34a,
      emissiveIntensity: 0.72,
    });

    // Printer struk thermal + EDC + Stand QRIS
    this._addBox(this.warkopGroup, 0.22, 0.16, 0.24, 0x1e293b, kasirPos.x - 0.9, 1.12, kasirPos.z + 0.02);
    this._addBox(this.warkopGroup, 0.12, 0.14, 0.02, 0xf8fafc, kasirPos.x - 0.9, 1.25, kasirPos.z + 0.02, {
      rotX: -0.2,
    });
    this._addBox(this.warkopGroup, 0.28, 0.03, 0.2, 0x475569, kasirPos.x - 0.25, 1.055, kasirPos.z + 0.34);

    const qrisGroup = new THREE.Group();
    qrisGroup.position.set(kasirPos.x + 0.95, 1.2, kasirPos.z + 0.3);
    qrisGroup.rotation.x = -0.18;
    this._addBox(qrisGroup, 0.26, 0.34, 0.03, 0xf1f5f9, 0, 0, 0);
    const qrisFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.24, 0.32),
      new THREE.MeshStandardMaterial({ map: getQrisStandTexture(), roughness: 0.45 })
    );
    qrisFace.position.set(0, 0, 0.018);
    qrisGroup.add(qrisFace);
    this.warkopGroup.add(qrisGroup);

    // Papan KASIR BAYAR menempel di depan meja kasir
    const kasirBadgeTex = createSignTexture('KASIR • ORDER & BAYAR', '#0f172a', '#fde047', '#38bdf8');
    const kasirBadge = new THREE.Mesh(
      new THREE.BoxGeometry(2.5, 0.5, 0.04),
      new THREE.MeshStandardMaterial({ map: kasirBadgeTex, emissive: 0x1e293b, emissiveIntensity: 0.18 })
    );
    kasirBadge.position.set(kasirPos.x, 0.54, kasirPos.z + 0.57);
    this.warkopGroup.add(kasirBadge);

    // Tiang pembatas antrean kasir (stanchion) + karpet antrean rapi di depan kasir
    for (const sz of [-2.45, -1.2, 0.05]) {
      this._addCyl(this.warkopGroup, 0.04, 0.11, 0.85, 0xd4af37, kasirPos.x + 0.85, 0.425, sz, 8, { metalness: 0.7 });
      this._addCyl(this.warkopGroup, 0.04, 0.11, 0.85, 0xd4af37, kasirPos.x - 0.85, 0.425, sz, 8, { metalness: 0.7 });
    }
    this._addBox(this.warkopGroup, 0.04, 0.04, 2.5, 0xdc2626, kasirPos.x + 0.85, 0.75, -1.2);
    this._addBox(this.warkopGroup, 0.04, 0.04, 2.5, 0xdc2626, kasirPos.x - 0.85, 0.75, -1.2);
    this._addBox(this.warkopGroup, 1.35, 0.02, 3.3, 0xf59e0b, kasirPos.x, 0.17, -1.3, {
      castShadow: false,
      transparent: true,
      opacity: 0.42,
    });

    // Radio Vintage Kafe di atas meja kasir (jika sudah dibeli)
    if (this.upgradeManager.customization?.radioCafe === 'installed') {
      const radio = createVintageRadio(true);
      radio.position.set(kasirPos.x - 1.65, 1.04, kasirPos.z + 0.12);
      this.warkopGroup.add(radio);
    }

    // KOMPUTER KASIR (Restock Otomatis Full + Buku Kasbon + Ojol) di sisi kanan meja kasir
    const pcX = kasirPos.x + 1.72;
    const pcZ = kasirPos.z - 0.05;
    this._addBox(this.warkopGroup, 0.18, 0.42, 0.42, 0x0f172a, pcX + 0.42, 1.25, pcZ);
    this._addBox(this.warkopGroup, 0.66, 0.46, 0.05, 0x0f172a, pcX - 0.05, 1.34, pcZ);
    this._addBox(this.warkopGroup, 0.58, 0.38, 0.02, 0x0284c7, pcX - 0.05, 1.34, pcZ + 0.03, { emissive: 0x38bdf8, emissiveIntensity: 0.72 });
    this._addBox(this.warkopGroup, 0.58, 0.38, 0.02, 0x0284c7, pcX - 0.05, 1.34, pcZ - 0.03, { emissive: 0x38bdf8, emissiveIntensity: 0.72 });
    this._addBox(this.warkopGroup, 0.46, 0.03, 0.18, 0x334155, pcX - 0.05, 1.06, pcZ - 0.24);
    this.stations.komputer_kasir = {
      id: 'komputer_kasir',
      label: 'Komputer Kasir (Beli Bahan Full)',
      pos: new THREE.Vector3(pcX, 0.16, pcZ),
      workPos: new THREE.Vector3(pcX, 0.16, pcZ - 1.02),
    };

    this.colliders.push({ minX: kasirPos.x - 2.3, maxX: kasirPos.x + 2.3, minZ: kasirPos.z - 0.58, maxZ: kasirPos.z + 0.58, floor: 0 });
    this.stations.meja_kasir = {
      id: 'meja_kasir',
      label: 'Meja Kasir',
      pos: kasirPos,
      workPos: new THREE.Vector3(kasirPos.x, 0.16, kasirPos.z + 1.35),
      staffPos: new THREE.Vector3(kasirPos.x, 0.16, kasirPos.z - 0.98),
    };
  }

  getCashierQueueSlot(index) {
    if (index < 4) {
      return new THREE.Vector3(2.8, 0.16, -2.55 + index * 0.9);
    }
    const row2 = index - 4;
    return new THREE.Vector3(4.2, 0.16, 0.15 - (row2 % 4) * 0.9);
  }

  getCounterWaitSlot(index) {
    return new THREE.Vector3(-0.8, 0.16, -2.55 + (index % 4) * 0.9);
  }

  _buildTables(width, vipLevel, floor2Level, yFloor2) {
    const maxTables = this.upgradeManager.getMaxTablesCount();
    const tier = this.upgradeManager.getLevel('building_tier');

    const groundSlots = [
      [3.0, 3.15],
      [-3.1, -1.2],
      [-6.5, 2.0],
      [-3.1, 2.0],
      [0.4, 2.0],
      [-4.8, 0.4],
      [5.1, 2.2],
      [-4.8, 3.25],
      [0.4, 3.35],
    ];

    const vipSlots = vipLevel > 0 ? [[-width / 2 - 2.25, -1.4], [-width / 2 - 2.25, 1.4]] : [];
    const upperSlots =
      floor2Level > 0
        ? [
            [-6.0, -6.2, yFloor2],
            [-1.6, -6.2, yFloor2],
            [2.8, -6.2, yFloor2],
            [-6.0, -1.6, yFloor2],
            [-1.6, -1.6, yFloor2],
            [2.8, -1.6, yFloor2],
          ]
        : [];

    let tableIndex = 0;
    const addTableMesh = (x, z, y = 0, isVip = false, isUpper = false) => {
      if (tableIndex >= maxTables) return;
      tableIndex += 1;

      const g = new THREE.Group();
      g.position.set(x, y, z);

      const topColor = isVip ? 0x1e293b : tier === 1 ? 0x92400e : tier === 2 ? 0xd97706 : 0x57534e;
      const legColor = isVip ? 0xfbbf24 : 0x334155;

      // Meja
      this._addBox(g, 1.35, 0.09, 0.95, topColor, 0, 0.74, 0);
      this._addBox(g, 0.12, 0.72, 0.12, legColor, -0.55, 0.36, -0.35);
      this._addBox(g, 0.12, 0.72, 0.12, legColor, 0.55, 0.36, -0.35);
      this._addBox(g, 0.12, 0.72, 0.12, legColor, -0.55, 0.36, 0.35);
      this._addBox(g, 0.12, 0.72, 0.12, legColor, 0.55, 0.36, 0.35);

      // 2 Kursi
      const chairColor = isVip ? 0x7c2d12 : tier === 1 ? 0xef4444 : 0x44403c;
      this._addBox(g, 0.46, 0.45, 0.46, chairColor, -0.95, 0.225, 0);
      this._addBox(g, 0.46, 0.45, 0.46, chairColor, 0.95, 0.225, 0);

      // Piring kotor / makanan di meja (diatur dinamis)
      const propGroup = new THREE.Group();
      propGroup.position.set(0, 0.82, 0);
      g.add(propGroup);

      this.tablesGroup.add(g);

      this.colliders.push({
        minX: x - 0.75,
        maxX: x + 0.75,
        minZ: z - 0.55,
        maxZ: z + 0.55,
        floor: isUpper ? 1 : 0,
      });

      this.tables.push({
        id: `table_${tableIndex}`,
        index: tableIndex,
        pos: new THREE.Vector3(x, y, z),
        seatPos: new THREE.Vector3(x - 0.95, y, z),
        servePos: new THREE.Vector3(x, y, z + 0.88),
        isVip,
        isUpper,
        state: 'clean', // 'clean' | 'occupied' | 'dirty'
        occupiedBy: null,
        propGroup,
      });
    };

    for (const [x, z] of vipSlots) addTableMesh(x, z, 0.16, true, false);
    for (let i = 0; i < 4 && i < groundSlots.length; i++) {
      addTableMesh(groundSlots[i][0], groundSlots[i][1], 0.16, false, false);
    }
    for (const [x, z, y] of upperSlots) addTableMesh(x, z, y, false, true);
    for (let i = 4; i < groundSlots.length; i++) {
      addTableMesh(groundSlots[i][0], groundSlots[i][1], 0.16, false, false);
    }
  }

  setTableVisualState(table, state, itemColor = 0xd97706) {
    while (table.propGroup.children.length > 0) {
      table.propGroup.remove(table.propGroup.children[0]);
    }
    if (state === 'serving') {
      table.propGroup.add(createServedMealMesh(itemColor));
    } else if (state === 'dirty') {
      table.propGroup.add(createDirtyDishMesh());
    }
  }

  getTimeLabel() {
    const h = Math.floor(this.timeOfDay);
    const m = Math.floor((this.timeOfDay - h) * 60);
    const hh = String(h).padStart(2, '0');
    const mm = String(m).padStart(2, '0');
    return `${hh}:${mm}`;
  }

  getTimePhase() {
    if (this.timeOfDay < 10.5) return 'Pagi';
    if (this.timeOfDay < 15.0) return 'Siang';
    if (this.timeOfDay < 18.2) return 'Sore';
    return 'Malam';
  }

  update(dt, cameraPos, playerPos = null, cameraMode = 'third_person') {
    // Siklus waktu berhenti di jam 22:00 malam (waktunya istirahat & laporan harian)
    let restTimeReached = false;
    if (!this.isRestTime) {
      this.timeOfDay += dt / 32.0;
      if (this.timeOfDay >= 22.0) {
        this.timeOfDay = 22.0;
        this.isRestTime = true;
        restTimeReached = true;
      }
    }

    // Update cuaca dinamis 4-arah (cerah -> panas -> hujan -> berangin)
    let weatherChanged = false;
    this.weatherTimer -= dt;
    if (this.weatherTimer <= 0) {
      const r = Math.random();
      const prev = this.weather;
      if (this.weather === 'hujan') this.weather = r < 0.45 ? 'cerah' : r < 0.78 ? 'berangin' : 'panas';
      else if (this.weather === 'berangin') this.weather = r < 0.45 ? 'hujan' : r < 0.8 ? 'cerah' : 'panas';
      else if (this.weather === 'panas') this.weather = r < 0.45 ? 'berangin' : r < 0.8 ? 'cerah' : 'hujan';
      else this.weather = r < 0.36 ? 'hujan' : r < 0.68 ? 'berangin' : 'panas';
      this.weatherTimer = this.weather === 'hujan' ? 40 + Math.random() * 18 : 48 + Math.random() * 24;
      this.rainGroup.visible = this.weather === 'hujan';
      this.windLeafGroup.visible = this.weather === 'berangin';
      weatherChanged = prev !== this.weather;
    }

    // Animasi hujan miring
    if (this.weather === 'hujan' && this.rainPositions) {
      for (let i = 0; i < this.rainPositions.length; i += 3) {
        this.rainPositions[i] -= dt * 2.1;
        this.rainPositions[i + 1] -= dt * 16.5;
        if (this.rainPositions[i + 1] < 0) {
          this.rainPositions[i] = (Math.random() - 0.5) * 44;
          this.rainPositions[i + 1] = 14;
        }
      }
      this.rainPoints.geometry.attributes.position.needsUpdate = true;
    }

    // Animasi daun berterbangan saat cuaca berangin + goyangan lembut A-board/lampion
    if (this.weather === 'berangin' && this.windLeafPositions) {
      for (let i = 0; i < this.windLeafPositions.length; i += 3) {
        this.windLeafPositions[i] += dt * 5.2;
        this.windLeafPositions[i + 1] -= dt * (0.9 + Math.sin(i + this.timeOfDay * 10) * 0.35);
        this.windLeafPositions[i + 2] += dt * 1.4;
        if (this.windLeafPositions[i] > 22 || this.windLeafPositions[i + 1] < 0.2) {
          this.windLeafPositions[i] = -22;
          this.windLeafPositions[i + 1] = 2 + Math.random() * 7;
          this.windLeafPositions[i + 2] = (Math.random() - 0.5) * 28 + 4;
        }
      }
      this.windLeafPoints.geometry.attributes.position.needsUpdate = true;
    }
    const windTime = (this._windAccum = (this._windAccum || 0) + dt * (this.weather === 'berangin' ? 4.8 : 1.2));
    if (this.aBoardGroup) {
      this.aBoardGroup.rotation.z = this.weather === 'berangin' ? Math.sin(windTime) * 0.045 : 0;
    }
    if (this.festiveBannerGroup) {
      this.festiveBannerGroup.position.y = Math.sin(windTime * 0.9) * (this.weather === 'berangin' ? 0.06 : 0.02);
    }

    // Transparansi atap & lantai 2 otomatis di mode 3P
    const insideX = playerPos && Math.abs(playerPos.x) < (this.frontWidth / 2 || 9.3);
    const playerInside =
      cameraMode === 'third_person' &&
      playerPos &&
      insideX &&
      playerPos.z < this.frontZ - 0.1 &&
      playerPos.z > -10.5;
    const targetRoofOpacity = playerInside ? 0.18 : 1.0;
    for (const mat of this.roofFadeMeshes) {
      mat.opacity += (targetRoofOpacity - mat.opacity) * Math.min(1, dt * 8);
      mat.depthWrite = mat.opacity > 0.7;
    }
    const onFloor1Inside = playerInside && playerPos.y < 1.25;
    const targetFloor2Opacity = onFloor1Inside ? 0.16 : 1.0;
    for (const mat of this.floor2FadeMeshes) {
      mat.opacity += (targetFloor2Opacity - mat.opacity) * Math.min(1, dt * 8);
      mat.depthWrite = mat.opacity > 0.7;
    }

    // Transparansi atap cabang otomatis saat pemain masuk ke dalam cabang di mode 3P
    if (this.branchRoofFades && this.branchRoofFades.length > 0) {
      for (const bf of this.branchRoofFades) {
        const insideBranch =
          cameraMode === 'third_person' &&
          playerPos &&
          playerPos.x >= bf.minX &&
          playerPos.x <= bf.maxX &&
          playerPos.z >= bf.minZ &&
          playerPos.z <= bf.maxZ;
        const targetOp = insideBranch ? 0.14 : 1.0;
        for (const m of bf.mats) {
          m.opacity += (targetOp - m.opacity) * Math.min(1, dt * 9);
          m.depthWrite = m.opacity > 0.7;
        }
      }
    }

    this._updateLighting();

    for (const fan of this.ceilingFans) {
      fan.rotation.y += dt * 4.5;
    }

    for (const sp of this.steamPuffs) {
      sp.phase += dt * 1.45;
      const t = sp.phase % 1.0;
      sp.mesh.position.y = 1.45 + t * 0.9;
      sp.mesh.position.x = sp.baseX + Math.sin(sp.phase * 4.2) * 0.07;
      sp.mesh.scale.setScalar(0.75 + t * 0.9);
      sp.mat.opacity = (1 - t) * 0.48;
    }

    // Update kendaraan lalu-lalang + putar roda realistis!
    let passedVehicleType = null;
    for (const v of this.vehicles) {
      const prevX = v.group.position.x;
      const move = v.speed * dt;
      v.group.position.x += v.dir * move;
      if (v.wheels) {
        for (const w of v.wheels) w.rotation.z -= move / (v.wheelRadius || 0.3);
      }
      if ((prevX < -1.5 && v.group.position.x >= -1.5) || (prevX > 1.5 && v.group.position.x <= 1.5)) {
        passedVehicleType = v.type;
      }
      if (v.dir === 1 && v.group.position.x > 52) v.group.position.x = -52;
      if (v.dir === -1 && v.group.position.x < -52) v.group.position.x = 52;
    }

    // Animasi motor Ojol realistis datang, parkir (driver turun), & berangkat kembali
    if (this.ojolScooter && this.ojolState.active) {
      const os = this.ojolState;
      const og = this.ojolScooter.group;
      if (os.phase === 'arriving') {
        const step = 9.2 * dt;
        og.position.x -= step;
        for (const w of this.ojolScooter.wheels) w.rotation.z -= step / 0.27;
        if (og.position.x <= os.targetX) {
          og.position.x = os.targetX;
          os.phase = 'parked';
          this.setOjolDriverOut(true);
        }
      } else if (os.phase === 'parked') {
        os.timer -= dt;
        if (os.timer <= 0) {
          this.releaseOjolScooter();
        }
      } else if (os.phase === 'leaving') {
        const step = 11.2 * dt;
        og.position.x -= step;
        for (const w of this.ojolScooter.wheels) w.rotation.z -= step / 0.27;
        if (og.position.x < -54) {
          og.visible = false;
          os.active = false;
        }
      }
    }

    // Animasi mobil Katering realistis datang, parkir (driver turun bawa dus), & berangkat
    if (this.cateringCar && this.cateringState.active) {
      const cs = this.cateringState;
      const cg = this.cateringCar.group;
      if (cs.phase === 'arriving') {
        const step = 8.4 * dt;
        cg.position.x += step;
        for (const w of this.cateringCar.wheels) w.rotation.z -= step / 0.32;
        if (cg.position.x >= cs.targetX) {
          cg.position.x = cs.targetX;
          cs.phase = 'parked';
          cs.driverOut = true;
        }
      } else if (cs.phase === 'parked') {
        cs.timer -= dt;
        if (cs.timer <= 0) {
          this.releaseCateringCar();
        }
      } else if (cs.phase === 'leaving') {
        const step = 10.5 * dt;
        cg.position.x += step;
        for (const w of this.cateringCar.wheels) w.rotation.z -= step / 0.32;
        if (cg.position.x > 54) {
          cg.visible = false;
          cs.active = false;
        }
      }
    }

    // Animasi mobil Rombongan keluarga datang parkir di depan warkop
    if (this.groupCar && this.groupCarState.active) {
      const gs = this.groupCarState;
      const gg = this.groupCar.group;
      if (gs.phase === 'arriving') {
        const step = 8.6 * dt;
        gg.position.x -= step;
        for (const w of this.groupCar.wheels) w.rotation.z -= step / 0.32;
        if (gg.position.x <= gs.targetX) {
          gg.position.x = gs.targetX;
          gs.phase = 'parked';
        }
      } else if (gs.phase === 'parked') {
        gs.timer -= dt;
        if (gs.timer <= 0) this.releaseGroupCar();
      } else if (gs.phase === 'leaving') {
        const step = 10.6 * dt;
        gg.position.x -= step;
        for (const w of this.groupCar.wheels) w.rotation.z -= step / 0.32;
        if (gg.position.x < -54) {
          gg.visible = false;
          gs.active = false;
        }
      }
    }

    // Animasi Kucing Kampung Warkop berkeliaran santai di teras depan
    if (this.cat) {
      const cs = this.catState;
      cs.animTime += dt;
      this.cat.tailGroup.rotation.z = Math.sin(cs.animTime * 4.2) * 0.45;
      this.cat.headGroup.rotation.y = Math.sin(cs.animTime * 1.4) * 0.25;
      if (cs.phase === 'walk') {
        const p = this.cat.group.position;
        const dx = cs.targetX - p.x;
        const dz = cs.targetZ - p.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.2) {
          cs.phase = 'rest';
          cs.timer = 4 + Math.random() * 5;
        } else {
          const sp = 0.85 * dt;
          p.x += (dx / dist) * sp;
          p.z += (dz / dist) * sp;
          p.y = 0.02;
          this.cat.group.rotation.y = Math.atan2(dx, dz);
          const sw = Math.sin(cs.animTime * 8) * 0.35;
          this.cat.paws.forEach((pw, idx) => { pw.rotation.x = idx % 2 === 0 ? sw : -sw; });
        }
      } else {
        cs.timer -= dt;
        this.cat.paws.forEach((pw) => { pw.rotation.x = 0; });
        if (cs.timer <= 0) {
          cs.phase = 'walk';
          cs.targetX = -1.5 + Math.random() * 7.2;
          cs.targetZ = (this.frontZ ?? 4.6) + 1.55 + Math.random() * 0.65;
        }
      }
      if (this.stations.kucing_warkop) {
        this.stations.kucing_warkop.pos = this.cat.group.position;
      }
    }

    // Pulsa halus lampu mesin capit
    if (this.arcadeMachine?.marqueeMat) {
      this.arcadeMachine.marqueeMat.emissiveIntensity = 0.65 + Math.sin(windTime * 2.2) * 0.22;
    }

    this._updateBranchAgents(dt, cameraPos);

    // Optimasi: cek jarak LOD setiap 0.25 detik, bukan tiap frame
    this._lodAccum += dt;
    if (cameraPos && this._lodAccum >= 0.25) {
      this._lodAccum = 0;
      const lodMult = this.quality === 'low' ? 0.72 : this.quality === 'medium' ? 1.0 : 1.35;
      for (const obj of this.lodObjects) {
        const dist = obj.group.position.distanceTo(cameraPos);
        obj.group.visible = dist < obj.maxDist * lodMult;
      }
    }

    return { restTimeReached, passedVehicleType, weatherChanged };
  }

  _updateLighting() {
    const t = this.timeOfDay;
    const isNight = t >= 18.2 || t < 6.0;
    const isDusk = t >= 16.5 && t < 18.2;
    const isMorning = t >= 6.0 && t < 9.5;
    const quantizedMinute = Math.floor(t * 20);
    const lightKey = `${isNight}|${isDusk}|${isMorning}|${this.weather}|${quantizedMinute}|${this.quality}`;
    if (lightKey === this._lastLightKey) return;
    this._lastLightKey = lightKey;

    let skyHex = 0x7ec8f2;
    let sunIntensity = 1.35;
    let sunColorHex = 0xfff3d6;
    let hemiIntensity = 0.9;

    if (isNight) {
      skyHex = 0x10182b;
      sunIntensity = 0.25;
      sunColorHex = 0x93c5fd;
      hemiIntensity = 0.38;
    } else if (isDusk) {
      skyHex = 0xe88a56;
      sunIntensity = 0.85;
      sunColorHex = 0xff9e5e;
      hemiIntensity = 0.65;
    } else if (isMorning) {
      skyHex = 0x9bd7f5;
      sunIntensity = 1.1;
      sunColorHex = 0xffe4b5;
      hemiIntensity = 0.82;
    }

    if (this.weather === 'hujan') {
      skyHex = isNight ? 0x0b1220 : 0x56687a;
      sunIntensity *= 0.55;
      hemiIntensity *= 0.78;
    } else if (this.weather === 'berangin' && !isNight) {
      skyHex = 0x94a3b8;
      sunIntensity *= 0.88;
      hemiIntensity *= 0.92;
    } else if (this.weather === 'panas' && !isNight) {
      skyHex = 0xfde68a;
      sunIntensity = Math.min(1.9, sunIntensity * 1.28);
      sunColorHex = 0xffd166;
      hemiIntensity = 1.05;
    }

    this._skyColor.setHex(skyHex);
    this.scene.background = this._skyColor;
    if (this.scene.fog) this.scene.fog.color.copy(this._skyColor);

    this.sunLight.intensity = sunIntensity;
    this.sunLight.color.setHex(sunColorHex);
    this.hemiLight.intensity = hemiIntensity;

    const angle = ((t - 6) / 12) * Math.PI;
    this.sunLight.position.set(Math.cos(angle) * 26, Math.max(6, Math.sin(angle) * 28), 16);

    const lampOn = isNight || isDusk || this.weather === 'hujan';
    for (const mat of this.streetLampBulbs) {
      mat.emissiveIntensity = lampOn ? 1.4 : 0.08;
    }
    for (const l of this.streetLampLights) {
      l.visible = lampOn && this.quality !== 'low';
      l.intensity = lampOn ? 1.5 : 0;
    }
    for (const wl of this.warkopLights) {
      wl.visible = this.quality !== 'low';
      wl.intensity = lampOn ? 1.35 : 0.55;
    }
    for (const v of this.vehicles) {
      if (v.headlightMat) v.headlightMat.emissiveIntensity = lampOn ? 1.8 : 0.25;
    }
  }
}
