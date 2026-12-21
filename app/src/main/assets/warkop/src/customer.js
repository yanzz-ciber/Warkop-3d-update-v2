// Sistem Pembeli / Customer AI 3D Realistis (Non-Kotak)
// Sirkulasi masuk-keluar rapi (kanan masuk / kiri keluar), anti-melayang (floor-locked),
// anti-tumpuk, cuaca dinamis, Kasbon, Food Vlogger VIP, Anak Nobar, & Ojol Motor.

import * as THREE from '../vendor/three.module.min.js';
import { createRealisticHumanoid, applyFaceExpression } from './models.js';

export const CUSTOMER_TYPES = [
  {
    id: 'pelajar',
    label: 'Pelajar',
    shirtColor: 0xf8fafc,
    pantsColor: 0x1e3a8a,
    hatType: null,
    hatColor: null,
    speed: 2.8,
    patienceMax: 62,
    budgetMult: 1.0,
    canKasbon: true,
    preferCategories: ['mie_ayam', 'bakwan', 'tempe_goreng', 'es_teh', 'pisang_goreng', 'kuota_1gb_3d', 'kuota_2gb_7d'],
  },
  {
    id: 'kantoran',
    label: 'Pekerja Kantoran',
    shirtColor: 0x0f766e,
    pantsColor: 0x1e293b,
    hatType: null,
    glasses: true,
    speed: 3.1,
    patienceMax: 54,
    budgetMult: 1.25,
    preferCategories: ['kopi_susu', 'kopi_hitam', 'soto', 'bakso', 'tahu_isi', 'kuota_20gb'],
  },
  {
    id: 'ojol',
    label: 'Pengemudi Ojol',
    shirtColor: 0x16a34a,
    pantsColor: 0x18181b,
    hatType: 'helmet',
    hatColor: 0x22c55e,
    hairStyle: 'none',
    speed: 3.4,
    patienceMax: 58,
    budgetMult: 1.05,
    preferCategories: ['kopi_hitam', 'es_teh', 'bakwan', 'tempe_goreng', 'mie_ayam', 'kuota_2gb_7d', 'kuota_20gb'],
  },
  {
    id: 'warga',
    label: 'Warga Sekitar',
    shirtColor: 0xd97706,
    pantsColor: 0x451a03,
    hatType: 'peci',
    hatColor: 0x18181b,
    speed: 2.5,
    patienceMax: 66,
    budgetMult: 1.0,
    canKasbon: true,
    preferCategories: ['kopi_hitam', 'teh_hangat', 'bakwan', 'pisang_goreng', 'rokok_dagangan', 'kuota_2gb_7d'],
  },
  {
    id: 'keluarga',
    label: 'Keluarga',
    shirtColor: 0xdb2777,
    pantsColor: 0x334155,
    hatType: 'hijab',
    hatColor: 0x9d174d,
    hairStyle: 'none',
    speed: 2.4,
    patienceMax: 64,
    budgetMult: 1.35,
    minItems: 2,
    preferCategories: ['mie_ayam', 'bakso', 'soto', 'es_teh', 'kopi_susu', 'pisang_goreng'],
  },
  {
    id: 'tongkrongan',
    label: 'Anak Nobar',
    shirtColor: 0xb91c1c,
    pantsColor: 0x0f172a,
    hatType: 'cap',
    hatColor: 0xfacc15,
    speed: 2.95,
    patienceMax: 72,
    budgetMult: 1.3,
    minItems: 2,
    isNobarGuest: true,
    preferCategories: ['kopi_susu', 'indomie_telur', 'roti_bakar', 'es_teh', 'bakwan', 'susu_jahe'],
  },
  {
    id: 'minuman',
    label: 'Pembeli Minuman',
    shirtColor: 0x0284c7,
    pantsColor: 0x334155,
    hatType: null,
    hairStyle: 'long',
    speed: 3.0,
    patienceMax: 56,
    budgetMult: 1.0,
    drinksOnly: true,
    preferCategories: ['kopi_hitam', 'kopi_susu', 'es_teh', 'teh_hangat', 'susu_jahe', 'es_jeruk', 'air_mineral'],
  },
  {
    id: 'pembeli_kuota',
    label: 'Pembeli Kuota',
    shirtColor: 0x2563eb,
    pantsColor: 0x0f172a,
    hatType: 'cap',
    hatColor: 0x38bdf8,
    glasses: true,
    prop: 'phone',
    speed: 3.1,
    patienceMax: 60,
    budgetMult: 1.15,
    kuotaOnly: true,
    preferCategories: ['kuota_1gb_3d', 'kuota_2gb_7d', 'kuota_5gb', 'kuota_20gb', 'kuota_unlimited'],
  },
  {
    id: 'vlogger',
    label: 'Food Vlogger VIP',
    shirtColor: 0xf59e0b,
    pantsColor: 0x111827,
    hatType: 'cap',
    hatColor: 0x18181b,
    glasses: true,
    prop: 'camera',
    speed: 2.9,
    patienceMax: 62,
    budgetMult: 1.85,
    isVipGuest: true,
    minItems: 2,
    preferCategories: ['indomie_telur', 'nasi_goreng', 'kopi_susu', 'roti_bakar', 'es_jeruk', 'bakso', 'kuota_unlimited'],
  },
];

const WAITING_LINES = [
  'Mas, pesanan saya sudah jadi belum ya?',
  'Pelan-pelan mas, saya antre tertib kok!',
  'Masih nunggu pesanan dibuat ya mas!',
];

const EATING_LINES = [
  'Mantap banget rasanya mas!',
  'Enak banget masakannya mas!',
  'Harga kaki lima rasa bintang lima!',
  'Kopi sama makanannya pas banget mas!',
];

const RAIN_EATING_LINES = [
  'Hujan gini paling pas ngopi anget mas!',
  'Hangat dan nikmat banget makan pas hujan!',
];

const HOT_EATING_LINES = [
  'Segar banget es-nya pas panas terik gini!',
  'Adem rasanya minum dingin di sini!',
];

const PAYING_LINES = [
  'Mas, saya bayar pesanan ini ya!',
  'Ini uangnya mas, terima kasih banyak!',
  'Makasih ya mas, besok mampir lagi!',
  'Sudah lunas ya mas, laris terus warungnya!',
];

function _jitterHexColor(baseHex, amount = 0.16) {
  const c = new THREE.Color(baseHex);
  c.offsetHSL((Math.random() - 0.5) * amount * 0.4, (Math.random() - 0.5) * amount, (Math.random() - 0.5) * amount);
  return c.getHex();
}

function createHumanoidMesh(typeDef) {
  const skinTones = ['#d69e70', '#c78c5e', '#e2b187', '#b97e4f', '#dca97c'];
  const skinHex = skinTones[Math.floor(Math.random() * skinTones.length)];
  const hairColors = ['#1e1b18', '#362316', '#0f172a', '#4b3322'];
  const hairHex = hairColors[Math.floor(Math.random() * hairColors.length)];
  const shoeColors = [0x18181b, 0x3b2a1e, 0x334155, 0x475569];
  const keepUniform = typeDef.id === 'ojol' || typeDef.id === 'pelajar';
  const shirtPool = [0x0f766e, 0x2563eb, 0xd97706, 0xdb2777, 0x9333ea, 0xe11d48, 0x0284c7, 0x4f46e5, 0x15803d, 0xf97316];
  const shirtColor = keepUniform
    ? _jitterHexColor(typeDef.shirtColor, 0.05)
    : Math.random() < 0.65
      ? shirtPool[Math.floor(Math.random() * shirtPool.length)]
      : _jitterHexColor(typeDef.shirtColor, 0.18);
  const pantsColor = keepUniform
    ? typeDef.pantsColor
    : _jitterHexColor(typeDef.pantsColor, 0.12);
  const altHat = !keepUniform && !typeDef.hatType && Math.random() < 0.28
    ? (Math.random() < 0.5 ? 'cap' : 'peci')
    : typeDef.hatType || null;
  const hatColor = typeDef.hatColor
    ? _jitterHexColor(typeDef.hatColor, 0.12)
    : [0x0f172a, 0x1d4ed8, 0x9d174d, 0x065f46, 0xb45309][Math.floor(Math.random() * 5)];

  const mesh = createRealisticHumanoid({
    skinHex,
    hairHex,
    shirtColor,
    pantsColor,
    shoeColor: shoeColors[Math.floor(Math.random() * shoeColors.length)],
    hatType: altHat,
    hatColor,
    hairStyle: altHat === 'hijab' || altHat === 'helmet' ? 'none' : typeDef.hairStyle || (Math.random() < 0.22 ? 'long' : 'short'),
    glasses: typeDef.glasses ? true : Math.random() < 0.22,
    prop: typeDef.prop || (Math.random() < 0.12 ? 'phone' : null),
    scale: 0.94 + Math.random() * 0.12,
    expression: 'neutral',
  });

  const statusOrbMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const statusOrb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 8, 8), statusOrbMat);
  statusOrb.position.y = 2.18;
  statusOrb.visible = false;
  mesh.group.add(statusOrb);

  mesh.statusOrb = statusOrb;
  mesh.statusOrbMat = statusOrbMat;
  return mesh;
}

function attachCarryBox(mesh, kind = 'takeaway') {
  if (!mesh || !mesh.body || mesh.carryBox) return;
  const g = new THREE.Group();
  if (kind === 'ojol') {
    // Tas termal / boks delivery WarkopGo hijau dengan garis kuning
    const bag = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.36, 0.32),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.6 })
    );
    g.add(bag);
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.43, 0.055, 0.33),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 })
    );
    stripe.position.y = 0.06;
    g.add(stripe);
    const lid = new THREE.Mesh(
      new THREE.BoxGeometry(0.44, 0.06, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.7 })
    );
    lid.position.y = 0.19;
    g.add(lid);
    g.position.set(0, 0.24, 0.35);
  } else if (kind === 'catering') {
    // Tumpukan dus katering besar diikat pita merah
    const boxMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.65 });
    const ribbonMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.55 });
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.19, 0.4), boxMat);
    b1.position.y = -0.09;
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.19, 0.38), boxMat);
    b2.position.y = 0.1;
    const b3 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.36), trimMat);
    b3.position.y = 0.27;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.55, 0.41), ribbonMat);
    rib.position.y = 0.08;
    g.add(b1, b2, b3, rib);
    g.position.set(0, 0.28, 0.38);
  } else {
    // Kantong kresek / paper bag makanan bungkus
    const kraft = new THREE.Mesh(
      new THREE.BoxGeometry(0.26, 0.28, 0.17),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 })
    );
    const fold = new THREE.Mesh(
      new THREE.BoxGeometry(0.27, 0.05, 0.18),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.85 })
    );
    fold.position.y = 0.14;
    g.add(kraft, fold);
    g.position.set(0, 0.22, 0.32);
  }
  mesh.body.add(g);
  mesh.carryBox = g;
}

const CATERING_DRIVER_DEF = {
  id: 'kurir_katering',
  label: 'Kurir Katering',
  shirtColor: 0x0f766e,
  pantsColor: 0x1e293b,
  hatType: 'cap',
  hatColor: 0xf59e0b,
  speed: 2.65,
  patienceMax: 95,
  budgetMult: 1.0,
  preferCategories: [],
};

export class CustomerManager {
  constructor(scene, world, catalog, inventory, upgradeManager, missionManager, expansionManager = null) {
    this.scene = scene;
    this.world = world;
    this.catalog = catalog;
    this.inventory = inventory;
    this.upgradeManager = upgradeManager;
    this.missionManager = missionManager;
    this.expansionManager = expansionManager;

    this.customers = [];
    this.maxCustomers = 12;
    this.crowdWaveMult = 1.0;
    this.crowdWaveTimer = 22 + Math.random() * 20;
    this.spawnTimer = 1.2 + Math.random() * 2.2;
    this.nextCustomerId = 1;

    this.orders = [];
    this.cashierQueue = [];
    this.nextOrderId = 1;

    this.onlineOfferTimer = 14;
    this.cateringOfferTimer = 28;
    this.groupCarTimer = 46 + Math.random() * 22;
    this.pendingCateringOffer = null;
    this.rushEventTimer = 70;
    this.rushEventActive = false;
    this.rushEventRemaining = 0;
    this.viralBoostTimer = 0;
    this.dailySalesByProd = {};
    this.reviews = [];
  }

  getScheduledRushLabel() {
    const t = this.world.timeOfDay ?? 7;
    if (t >= 11.5 && t <= 13.5) return 'Jam Makan Siang';
    if (t >= 18.5 && t <= 21.0) return 'Jam Ramai Malam';
    return '';
  }

  getFavoriteMenuItem() {
    let bestId = null;
    let bestQty = 0;
    for (const [id, qty] of Object.entries(this.dailySalesByProd || {})) {
      if (qty > bestQty) {
        bestQty = qty;
        bestId = id;
      }
    }
    if (!bestId || bestQty <= 0) return null;
    const prod = this.catalog.get(bestId);
    return prod ? { id: bestId, name: prod.name, icon: prod.icon, qty: bestQty } : null;
  }

  getActivePromoLabel() {
    const t = this.world.timeOfDay ?? 7;
    if (this.world.weather === 'hujan') return { title: 'PROMO MUSIM HUJAN', sub: 'Kopi & Mie +20% Tip!', color: '#38bdf8' };
    if (this.world.weather === 'berangin') return { title: 'HANGATKAN BADAN', sub: 'Kopi Susu & Gorengan!', color: '#a3e635' };
    const cal = this.world.getCalendarEvent?.();
    if (cal?.id && cal.id !== 'normal') return { title: cal.label.replace(/^[^\w\s]+\s*/, ''), sub: `Bonus Tip +${Math.round(cal.tipBonus * 100)}%`, color: '#f43f5e' };
    if (t >= 18.0) return { title: 'PAKET BEGADANG', sub: 'Kopi + Gorengan Hemat', color: '#f59e0b' };
    const fav = this.getFavoriteMenuItem();
    if (fav) return { title: `FAVORIT: ${fav.name.toUpperCase()}`, sub: `Terjual ${fav.qty}x hari ini!`, color: '#facc15' };
    return { title: 'PAKET NONGKRONG', sub: 'Mie + Es Teh Spesial', color: '#facc15' };
  }

  _recordReview(customer, order, patienceRatio, isCombo) {
    const stars = patienceRatio > 0.65 ? 5 : patienceRatio > 0.38 ? 4 : patienceRatio > 0.18 ? 3 : 2;
    const goodNotes = [
      'Mantap banget, tempatnya nyaman & bersih!',
      'Kopi & mienya bikin nagih, bakal balik lagi.',
      'Pelayanan cepet, cocok buat nongkrong!',
      isCombo ? 'Paket kombonya hemat & ngenyangin!' : 'Porsinya pas, rasanya mantul!',
    ];
    const okNotes = [
      'Enak sih, tapi agak rame aja tadi.',
      'Lumayan buat ngopi santai sore.',
    ];
    const badNotes = [
      'Agak lama nunggunya, semoga makin cepat ya.',
    ];
    const text =
      stars >= 5
        ? goodNotes[Math.floor(Math.random() * goodNotes.length)]
        : stars >= 4
          ? okNotes[Math.floor(Math.random() * okNotes.length)]
          : badNotes[0];
    const firstItem = order.items?.[0]?.name || 'Menu Warkop';
    this.reviews.unshift({
      name: customer?.label || order.customerName || 'Pelanggan',
      stars,
      item: firstItem,
      text,
      time: this.world.getTimeLabel?.() || '12:00',
    });
    if (this.reviews.length > 15) this.reviews.length = 15;
  }

  _snapY(pos, forceFloor = null) {
    if (forceFloor !== null) {
      pos.y = forceFloor;
      return;
    }
    if (this.world.getFloorHeightAt) {
      pos.y = this.world.getFloorHeightAt(pos.x, pos.z, pos.y);
    } else if (pos.y > 0.2 && !this.world.stairInfo) {
      pos.y = 0.16;
    }
  }

  resnapAllCustomers() {
    for (const c of this.customers) {
      if (c.table && (c.state === 'browsing' || c.state === 'waiting_food' || c.state === 'eating') && !c.isTakeaway) {
        c.mesh.group.position.copy(c.table.seatPos);
      } else {
        this._snapY(c.mesh.group.position);
      }
    }
  }

  _enqueueCashier(c) {
    if (!this.cashierQueue.includes(c.id)) this.cashierQueue.push(c.id);
  }

  _dequeueCashier(customerId) {
    const idx = this.cashierQueue.indexOf(customerId);
    if (idx !== -1) this.cashierQueue.splice(idx, 1);
  }

  getFrontCashierCustomer() {
    this.cashierQueue = this.cashierQueue.filter((id) =>
      this.customers.some((c) => c.id === id && (c.state === 'going_to_pay' || c.state === 'waiting_pay'))
    );
    const slot0 = this.world.getCashierQueueSlot
      ? this.world.getCashierQueueSlot(0)
      : new THREE.Vector3(2.8, 0.16, -2.55);
    for (const id of this.cashierQueue) {
      const cust = this.customers.find((c) => c.id === id);
      if (cust && cust.state === 'waiting_pay' && Math.hypot(cust.mesh.group.position.x - slot0.x, cust.mesh.group.position.z - slot0.z) < 0.55) {
        return cust;
      }
    }
    return null;
  }

  getCashierQueueCount() {
    return this.cashierQueue.length;
  }

  _say(c, text, callbacks, speakVoice = true) {
    const frontZ = this.world.frontZ ?? 4.6;
    if (!c || c.state === 'leaving' || c.mesh.group.position.z > frontZ - 0.1) return;
    c.speechText = text;
    c.speechTimer = 3.4;
    if (speakVoice) callbacks?.onCustomerSpeak?.(c, text);
  }

  setMaxCustomers(maxN) {
    this.maxCustomers = Math.max(3, Math.min(18, maxN));
  }

  getActiveCustomerCount() {
    return this.customers.filter((c) => c.state !== 'leaving').length;
  }

  update(dt, callbacks) {
    const canAcceptNewCustomers = this.world.isShopOpen !== false && !this.world.isRestTime;

    if (this.viralBoostTimer > 0) {
      this.viralBoostTimer -= dt;
      if (this.viralBoostTimer <= 0) {
        callbacks.onToast?.('Efek viral Food Vlogger mereda.');
      }
    }

    if (this.rushEventActive) {
      this.rushEventRemaining -= dt;
      if (this.rushEventRemaining <= 0) {
        this.rushEventActive = false;
        callbacks.onToast?.('Jam ramai pengunjung selesai.');
      }
    } else if (canAcceptNewCustomers) {
      this.rushEventTimer -= dt;
      if (this.rushEventTimer <= 0) {
        this.rushEventActive = true;
        this.rushEventRemaining = 32;
        this.rushEventTimer = 92 + Math.random() * 40;
        callbacks.onToast?.('🔥 Event Ramai Pengunjung! Pelanggan berdatangan & bonus tips aktif!');
      }
    }

    if (canAcceptNewCustomers) {
      const skillAttract = this.expansionManager?.getAttractionBonus() ?? 0;
      const customAttract = this.upgradeManager.getCustomAttractionBonus?.() ?? 0;
      const attraction =
        1 +
        this.upgradeManager.getAttractionBonus() +
        customAttract +
        skillAttract +
        (this.missionManager.reputation - 3) * 0.15;
      const calEv = this.world.getCalendarEvent?.() || { crowdMult: 1.0, tipBonus: 0 };
      const schedRush = this.getScheduledRushLabel();
      const rushMult = this.rushEventActive ? 1.8 : schedRush ? 1.45 : 1.0;
      const weatherMult = this.world.weather === 'hujan' ? 1.18 : this.world.weather === 'berangin' ? 1.1 : 1.0;
      const viralMult = this.viralBoostTimer > 0 ? 1.65 : 1.0;
      // Ombak keramaian acak (kadang santai, kadang sedang, kadang ramai)
      this.crowdWaveTimer -= dt;
      if (this.crowdWaveTimer <= 0) {
        const wRoll = Math.random();
        this.crowdWaveMult = wRoll < 0.25 ? 0.62 : wRoll < 0.72 ? 1.05 : 1.55;
        this.crowdWaveTimer = 20 + Math.random() * 26;
      }

      const nightPenalty = this.world.timeOfDay >= 20.5 ? 0.62 : 1.0;
      this.spawnTimer -= dt * attraction * rushMult * weatherMult * calEv.crowdMult * viralMult * nightPenalty * this.crowdWaveMult;

      // Tanpa batas maksimal kaku: otomatis menyesuaikan meja kosong & antrean konter secara alami!
      const cleanTableCount = this.world.tables.filter((t) => t.state === 'clean').length;
      const waitingTakeawayCount = this.customers.filter((c) => c.isTakeaway && c.state !== 'leaving').length;
      const canAcceptWalkIn = cleanTableCount > 0 || waitingTakeawayCount < 5;
      if (this.spawnTimer <= 0 && canAcceptWalkIn) {
        this._trySpawnWalkIn(callbacks, cleanTableCount === 0);
        this.spawnTimer = 3.2 + Math.random() * 7.8;
      }

      // Parkir Mobil & Pengunjung Rombongan (2-3 orang turun bareng saat meja cukup!)
      this.groupCarTimer -= dt;
      if (this.groupCarTimer <= 0) {
        this.groupCarTimer = 54 + Math.random() * 34;
        if (cleanTableCount >= 2 && !this.world.groupCarState?.active) {
          this.world.dispatchGroupCar?.();
          const groupSize = Math.min(cleanTableCount, 2 + (Math.random() < 0.45 ? 1 : 0));
          for (let g = 0; g < groupSize; g++) {
            this._trySpawnWalkIn(callbacks, false, 0.2 + (g - 1) * 0.75, 8.95, true);
          }
          callbacks.onToast?.(`🚙 Mobil rombongan tiba! ${groupSize} tamu masuk bersama!`);
        }
      }

      // Pesanan Online Ojol OTOMATIS (motor Ojol datang & driver turun bawa tas pesanan!)
      this.onlineOfferTimer -= dt * (1 + (this.upgradeManager.getLevel('cashier_desk') - 1) * 0.25);
      if (this.onlineOfferTimer <= 0) {
        this.onlineOfferTimer = 18 + Math.random() * 18;
        const activeOjol = this.customers.some((c) => c.isOnline && c.state !== 'leaving');
        if (!activeOjol && !this.world.ojolState?.active) {
          this._spawnOnlineOrder(callbacks);
        }
      }

      // Pesanan Katering Besar OTOMATIS (mobil Katering datang & kurir ambil dus pesanan!)
      this.cateringOfferTimer -= dt;
      if (this.cateringOfferTimer <= 0) {
        this.cateringOfferTimer = 38 + Math.random() * 24;
        const activeCat = this.customers.some((c) => c.isCatering && c.state !== 'leaving');
        if (!activeCat && !this.world.cateringState?.active) {
          this._createCateringOffer(callbacks);
        }
      }
    }

    const dirtyCount = this.world.tables.filter((t) => t.state === 'dirty').length;

    for (let i = this.customers.length - 1; i >= 0; i--) {
      const c = this.customers[i];
      if (c.speechTimer > 0) {
        c.speechTimer -= dt;
        if (c.speechTimer <= 0) c.speechText = '';
      }
      this._updateCustomer(c, dt, callbacks, dirtyCount);
      if (c.removeMe) {
        this.scene.remove(c.mesh.group);
        this.customers.splice(i, 1);
      }
    }

    // Pisahkan sedikit NPC yang berjalan agar tidak saling menumpuk
    this._applySeparation(dt);
  }

  _applySeparation(dt) {
    const walkers = this.customers.filter(
      (c) => c.state === 'entering' || c.state === 'going_to_pay' || c.state === 'leaving'
    );
    for (let i = 0; i < walkers.length; i++) {
      for (let j = i + 1; j < walkers.length; j++) {
        const a = walkers[i].mesh.group.position;
        const b = walkers[j].mesh.group.position;
        if (Math.abs(a.y - b.y) > 0.6) continue;
        const dx = a.x - b.x;
        const dz = a.z - b.z;
        const d = Math.hypot(dx, dz);
        if (d > 0.01 && d < 0.72) {
          const push = ((0.72 - d) * 1.4) * dt;
          const nx = dx / d;
          const nz = dz / d;
          a.x += nx * push;
          a.z += nz * push;
          b.x -= nx * push;
          b.z -= nz * push;
          this._snapY(a);
          this._snapY(b);
        }
      }
    }
  }

  _pickType() {
    const hasParking = this.upgradeManager.getLevel('parking_area') > 0;
    const hasTV = this.upgradeManager.customization?.tvNobar === 'installed';
    const basePool = CUSTOMER_TYPES.filter((t) => !t.isVipGuest && !t.isNobarGuest);
    if (hasParking) basePool.push(basePool[1], basePool[4]);
    if (hasTV) {
      const nobarDef = CUSTOMER_TYPES.find((t) => t.isNobarGuest);
      if (nobarDef) basePool.push(nobarDef, nobarDef);
    }
    const vipChance = 0.08 + Math.max(0, (this.missionManager.reputation - 3.5) * 0.05);
    if (Math.random() < vipChance) {
      return CUSTOMER_TYPES.find((t) => t.isVipGuest) || basePool[0];
    }
    return basePool[Math.floor(Math.random() * basePool.length)];
  }

  _trySpawnWalkIn(callbacks, forceTakeaway = false, overrideX = null, overrideZ = null, awaitGroupCar = false) {
    const typeDef = this._pickType();
    const isTakeaway = forceTakeaway || typeDef.kuotaOnly ? true : !typeDef.isNobarGuest && overrideX === null && Math.random() < (0.18 + Math.random() * 0.24);
    const cleanTables = this.world.tables.filter((t) => t.state === 'clean');
    if (!isTakeaway && cleanTables.length === 0) return;

    const spawnSide = overrideX !== null ? overrideX : Math.random() < 0.5 ? -22 : 22;
    const spawnZ = overrideZ !== null ? overrideZ : (this.world.frontZ ?? 4.6) + 3.4;
    const mesh = createHumanoidMesh(typeDef);
    mesh.group.position.set(spawnSide, 0, spawnZ);
    if (awaitGroupCar) mesh.group.visible = false;
    this.scene.add(mesh.group);

    let targetTable = null;
    if (!isTakeaway) {
      const vipClean = cleanTables.filter((t) => t.isVip);
      if (vipClean.length > 0 && (typeDef.id === 'keluarga' || typeDef.id === 'kantoran' || Math.random() < 0.4)) {
        targetTable = vipClean[0];
      } else {
        targetTable = cleanTables[Math.floor(Math.random() * cleanTables.length)];
      }
      targetTable.state = 'occupied';
      targetTable.occupiedBy = this.nextCustomerId;
    }

    const skillPatience = this.expansionManager?.getPatienceBonusSeconds() ?? 0;
    const customPatience = this.upgradeManager.getCustomPatienceBonus?.() ?? 0;
    const maxPatience = typeDef.patienceMax + this.upgradeManager.getLevel('interior_decor') * 5 + skillPatience + customPatience;

    const counterWaitIdx = this.customers.filter((x) => x.isTakeaway && x.state !== 'leaving').length;
    const counterPos = this.world.getCounterWaitSlot
      ? this.world.getCounterWaitSlot(counterWaitIdx)
      : new THREE.Vector3(-0.8, 0.16, -2.55 + (counterWaitIdx % 4) * 0.9);

    const customer = {
      id: this.nextCustomerId++,
      typeDef,
      label: typeDef.kuotaOnly ? typeDef.label : isTakeaway ? `${typeDef.label} (Konter)` : typeDef.label,
      isTakeaway,
      isOnline: false,
      isCatering: false,
      isGroupGuest: !!awaitGroupCar,
      isVipGuest: !!typeDef.isVipGuest,
      isNobarGuest: !!typeDef.isNobarGuest,
      isKasbonRequest: false,
      mesh,
      table: targetTable,
      state: awaitGroupCar ? 'awaiting_vehicle' : 'entering',
      waypoints: this._buildPathToTarget(
        new THREE.Vector3(spawnSide, 0, spawnZ),
        isTakeaway ? counterPos : targetTable.seatPos,
        targetTable?.isUpper
      ),
      stateTimer: 0,
      patience: maxPatience,
      patienceMax: maxPatience,
      orderId: null,
      animTime: Math.random() * 5,
      speechText: '',
      speechTimer: 0,
      warnedSlow: false,
      removeMe: false,
    };

    if (typeDef.isVipGuest) {
      callbacks.onToast?.('📸 Food Vlogger VIP datang! Layani cepat untuk memicu Viral Hype!');
    } else if (typeDef.isNobarGuest) {
      callbacks.onToast?.('⚽ Anak Tongkrongan Nobar datang meramaikan TV Warkop!');
    }
    this.customers.push(customer);
  }

  _spawnOnlineOrder(callbacks) {
    const ojolDef = CUSTOMER_TYPES.find((t) => t.id === 'ojol');
    const items = this._generateOrderItems(ojolDef, 1, 3, true);
    if (items.length === 0) return;

    const totalPrice = items.reduce((s, it) => s + it.unitPrice * it.qty, 0);
    const mesh = createHumanoidMesh(ojolDef);
    // Disembunyikan sampai motor Ojol berhenti parkir di depan warkop
    mesh.group.position.set(6.2, 0, 8.95);
    mesh.group.visible = false;
    this.scene.add(mesh.group);

    // Panggil motor Ojol realistis datang di depan warkop
    this.world.dispatchOjolScooter?.();

    const orderId = this.nextOrderId++;
    const customerId = this.nextCustomerId++;
    this.orders.push({
      id: orderId,
      customerId,
      customerName: 'Ojol (WarkopGo)',
      tableId: null,
      items,
      status: 'pending',
      totalPrice,
      isTakeaway: true,
      isOnline: true,
      isCatering: false,
    });

    const waitIdx = this.customers.filter((x) => x.isTakeaway && x.state !== 'leaving').length;
    const pickupPos = this.world.getCounterWaitSlot
      ? this.world.getCounterWaitSlot(waitIdx)
      : new THREE.Vector3(-0.8, 0.16, -2.55);
    const doorZ = (this.world.frontZ ?? 4.6) + 0.85;

    this.customers.push({
      id: customerId,
      typeDef: ojolDef,
      label: 'Ojol WarkopGo',
      isTakeaway: true,
      isOnline: true,
      isCatering: false,
      isKasbonRequest: false,
      isCarrying: false,
      carryKind: 'ojol',
      mesh,
      table: null,
      state: 'awaiting_vehicle',
      waypoints: [
        new THREE.Vector3(6.2, 0, doorZ + 1.2),
        new THREE.Vector3(0.85, 0, doorZ),
        new THREE.Vector3(0.85, 0.16, (this.world.frontZ ?? 4.6) - 1.0),
        pickupPos,
      ],
      stateTimer: 0,
      autoFulfillTimer: 6.5 + Math.random() * 3.5,
      patience: 85,
      patienceMax: 85,
      orderId,
      animTime: 0,
      speechText: '',
      speechTimer: 0,
      warnedSlow: false,
      removeMe: false,
    });

    callbacks.onOjolArrived?.(items);
    callbacks.onToast?.(`🛵 Ojol WarkopGo datang otomatis! (${items.map((x) => `${x.qty}x ${x.name}`).join(', ')})`);
  }

  _createCateringOffer(callbacks) {
    const foods = this.catalog.getAll().filter((p) => p.station === 'kompor');
    const drinks = this.catalog.getAll().filter((p) => p.station === 'bar_kopi');
    const snacks = this.catalog.getAll().filter((p) => p.station === 'etalase');
    if (foods.length === 0 || drinks.length === 0) return;

    const f = foods[Math.floor(Math.random() * foods.length)];
    const d = drinks[Math.floor(Math.random() * drinks.length)];
    const fQty = 3 + Math.floor(Math.random() * 5); // 3..7 acak
    const dQty = 3 + Math.floor(Math.random() * 5); // 3..7 acak
    const items = [
      { id: f.id, name: f.name, station: f.station, qty: fQty, prepared: 0, unitPrice: f.sellPrice },
      { id: d.id, name: d.name, station: d.station, qty: dQty, prepared: 0, unitPrice: d.sellPrice },
    ];
    if (snacks.length > 0 && Math.random() < 0.7) {
      const sn = snacks[Math.floor(Math.random() * snacks.length)];
      const sQty = 2 + Math.floor(Math.random() * 5); // 2..6 acak
      items.push({ id: sn.id, name: sn.name, station: sn.station, qty: sQty, prepared: 0, unitPrice: sn.sellPrice });
    }
    const baseTotal = items.reduce((s, it) => s + it.unitPrice * it.qty, 0);
    const bonusTotal = Math.round(baseTotal * 1.18);
    const clientName = ['Kantor Kelurahan', 'Rapat Karang Taruna', 'Bengkel Maju Jaya', 'Klinik Sehat', 'Studio Kreatif'][
      Math.floor(Math.random() * 5)
    ];

    this.pendingCateringOffer = null;
    const orderId = this.nextOrderId++;
    const customerId = this.nextCustomerId++;
    this.orders.push({
      id: orderId,
      customerId,
      customerName: `Katering: ${clientName}`,
      tableId: null,
      items,
      status: 'pending',
      totalPrice: bonusTotal,
      isTakeaway: true,
      isOnline: false,
      isCatering: true,
    });

    // Panggil mobil Katering datang parkir di depan warkop
    this.world.dispatchCateringCar?.();

    const mesh = createHumanoidMesh(CATERING_DRIVER_DEF);
    mesh.group.position.set(-6.2, 0, 10.6);
    mesh.group.visible = false;
    this.scene.add(mesh.group);

    const waitIdx = this.customers.filter((x) => x.isTakeaway && x.state !== 'leaving').length;
    const pickupPos = this.world.getCounterWaitSlot
      ? this.world.getCounterWaitSlot(waitIdx)
      : new THREE.Vector3(-0.8, 0.16, -2.55);
    const doorZ = (this.world.frontZ ?? 4.6) + 0.85;

    this.customers.push({
      id: customerId,
      typeDef: CATERING_DRIVER_DEF,
      label: `Kurir Katering`,
      isTakeaway: true,
      isOnline: false,
      isCatering: true,
      isKasbonRequest: false,
      isCarrying: false,
      carryKind: 'catering',
      mesh,
      table: null,
      state: 'awaiting_vehicle',
      waypoints: [
        new THREE.Vector3(-6.2, 0, doorZ + 1.4),
        new THREE.Vector3(0.85, 0, doorZ),
        new THREE.Vector3(0.85, 0.16, (this.world.frontZ ?? 4.6) - 1.0),
        pickupPos,
      ],
      stateTimer: 0,
      autoFulfillTimer: 8.5 + Math.random() * 4.0,
      patience: 105,
      patienceMax: 105,
      orderId,
      animTime: 0,
      speechText: '',
      speechTimer: 0,
      warnedSlow: false,
      removeMe: false,
    });

    callbacks.onToast?.(`🚐 Mobil Katering (${clientName}) datang otomatis mengambil pesanan!`);
  }

  acceptCateringOffer() {
    return null;
  }

  _buildPathToTarget(start, target, isUpper = false) {
    const doorZ = (this.world.frontZ ?? 4.6) + 0.85;
    const entryX = 0.78; // Jalur kanan untuk MASUK (sirkulasi tertib)
    const pts = [
      new THREE.Vector3(entryX, 0.0, doorZ),
      new THREE.Vector3(entryX, 0.16, (this.world.frontZ ?? 4.6) - 1.0),
    ];
    if (isUpper && this.world.stairInfo) {
      const st = this.world.stairInfo;
      pts.push(new THREE.Vector3(st.centerX, 0.16, st.bottomZ + 0.45));
      pts.push(new THREE.Vector3(st.centerX, st.topY, st.topZ - 0.5));
    }
    pts.push(target.clone());
    return pts;
  }

  _rollRandomQty(typeDef, prod, isOnline = false) {
    const stock = this.inventory.getStock(prod.id);
    if (stock <= 0) return 0;
    let rolled = 1;
    const r = Math.random();
    if (prod.station === 'konter_kuota') {
      rolled = r < 0.65 ? 1 : 2;
    } else if (isOnline) {
      rolled = r < 0.25 ? 1 : r < 0.62 ? 2 : r < 0.88 ? 3 : 4;
    } else if (typeDef.isVipGuest || typeDef.isNobarGuest || typeDef.id === 'keluarga') {
      rolled = r < 0.22 ? 1 : r < 0.56 ? 2 : r < 0.84 ? 3 : 4;
    } else if (prod.station === 'etalase') {
      // Gorengan/cemilan sering beli lebih dari satu!
      rolled = r < 0.2 ? 1 : r < 0.5 ? 2 : r < 0.78 ? 3 : 4;
    } else {
      rolled = r < 0.42 ? 1 : r < 0.76 ? 2 : 3;
    }
    return Math.max(1, Math.min(rolled, stock));
  }

  _generateOrderItems(typeDef, minCount = null, maxCount = null, isOnline = false) {
    const available = this.inventory.getAvailableProducts();
    if (available.length === 0) return [];

    const isRain = this.world.weather === 'hujan';
    const isWind = this.world.weather === 'berangin';
    const isHot = this.world.weather === 'panas';
    const count =
      minCount && maxCount
        ? minCount + Math.floor(Math.random() * (maxCount - minCount + 1))
        : typeDef.minItems || (Math.random() < 0.52 ? 2 : Math.random() < 0.22 ? 3 : 1);

    const chosen = [];
    for (let i = 0; i < count; i++) {
      let pool = available;
      if (typeDef.kuotaOnly) {
        const kuotaPool = available.filter((p) => p.station === 'konter_kuota');
        if (kuotaPool.length > 0) pool = kuotaPool;
      } else if (typeDef.drinksOnly) {
        const drinks = available.filter((p) => p.category === 'Minuman');
        if (drinks.length > 0) pool = drinks;
      }

      const weighted = pool.map((p) => {
        let w = p.popularity;
        if (typeDef.preferCategories.includes(p.id)) w *= 2.1;
        if (isRain && p.warmPreference >= 0.7) w *= 2.4;
        if (isWind && p.warmPreference >= 0.6) w *= 1.85;
        if (isHot && p.warmPreference <= 0.35 && p.category === 'Minuman') w *= 2.4;
        if (!isRain && !isHot && !isWind && p.id === 'es_teh') w *= 1.3;
        return { p, w };
      });
      const totalW = weighted.reduce((s, x) => s + x.w, 0);
      let r = Math.random() * totalW;
      let picked = weighted[0].p;
      for (const item of weighted) {
        r -= item.w;
        if (r <= 0) {
          picked = item.p;
          break;
        }
      }

      const existing = chosen.find((c) => c.id === picked.id);
      if (existing) {
        const addQ = 1 + Math.floor(Math.random() * 2);
        const maxStock = this.inventory.getStock(picked.id);
        existing.qty = Math.min(maxStock, existing.qty + addQ);
      } else {
        const q = this._rollRandomQty(typeDef, picked, isOnline);
        if (q > 0) {
          chosen.push({
            id: picked.id,
            name: picked.name,
            station: picked.station,
            qty: q,
            prepared: 0,
            unitPrice: picked.sellPrice,
          });
        }
      }
    }

    if (!typeDef.drinksOnly && !typeDef.kuotaOnly && Math.random() < this.upgradeManager.getGorenganImpulseChance()) {
      const gorengan = available.filter((p) => p.station === 'etalase' && p.category === 'Makanan');
      if (gorengan.length > 0) {
        const g = gorengan[Math.floor(Math.random() * gorengan.length)];
        if (!chosen.some((x) => x.id === g.id)) {
          const q = this._rollRandomQty(typeDef, g, isOnline);
          if (q > 0) {
            chosen.push({
              id: g.id,
              name: g.name,
              station: g.station,
              qty: q,
              prepared: 0,
              unitPrice: g.sellPrice,
            });
          }
        }
      }
    }
    return chosen;
  }

  _updateCustomer(c, dt, callbacks, dirtyCount = 0) {
    c.animTime += dt;
    const dirtyDrainMult = 1 + dirtyCount * 0.12;

    if (c.state === 'awaiting_vehicle') {
      const ready = c.isOnline
        ? this.world.ojolState?.phase === 'parked'
        : c.isCatering
          ? this.world.cateringState?.phase === 'parked'
          : c.isGroupGuest
            ? this.world.groupCarState?.phase === 'parked'
            : true;
      if (ready) {
        c.mesh.group.visible = true;
        c.state = 'entering';
      }
      return;
    }

    if (c.state === 'entering') {
      c.mesh.statusOrbMat.color.setHex(0x38bdf8);
      applyFaceExpression(c.mesh, 'neutral');
      if (this._moveAlongWaypoints(c, dt)) {
        if (c.isOnline) {
          c.state = 'waiting_food';
          this._say(c, 'Mas, ambil pesanan WarkopGo di konter ya!', callbacks, true);
        } else if (c.isCatering) {
          c.state = 'waiting_food';
          this._say(c, 'Permisi mas, ambil pesanan katering!', callbacks, true);
        } else {
          c.state = 'browsing';
          c.stateTimer = 1.3;
          if (c.isVipGuest) this._say(c, 'Permisi mas, menu andalannya apa ya?', callbacks, true);
          else if (c.typeDef.kuotaOnly) this._say(c, 'Mas, mau beli paket kuota internet ya!', callbacks, true);
        }
      }
    } else if (c.state === 'browsing') {
      c.mesh.statusOrbMat.color.setHex(0xfacc15);
      applyFaceExpression(c.mesh, 'neutral');
      if (!c.isTakeaway) this._poseSitting(c);
      else this._poseIdle(c);
      c.stateTimer -= dt;
      if (c.stateTimer <= 0) {
        const items = this._generateOrderItems(c.typeDef);
        if (items.length === 0) {
          callbacks.onToast?.('⚠️ Stok habis! Pembeli pergi karena menu kosong.');
          this.missionManager.adjustReputation(-0.08);
          this._startLeaving(c);
          return;
        }
        const totalPrice = items.reduce((s, it) => s + it.unitPrice * it.qty, 0);
        const orderId = this.nextOrderId++;
        c.orderId = orderId;
        this.orders.push({
          id: orderId,
          customerId: c.id,
          customerName: c.label,
          tableId: c.table?.id || null,
          items,
          status: 'pending',
          totalPrice,
          isTakeaway: c.isTakeaway,
          isOnline: false,
          isCatering: false,
          isVipGuest: c.isVipGuest,
        });
        c.state = 'waiting_food';
        const firstOrder = items[0];
        const summary = items.slice(0, 2).map((it) => `${it.qty} ${it.name.toLowerCase()}`).join(' & ');
        const reqText =
          firstOrder.station === 'konter_kuota'
            ? `Mas, beli ${summary} ya!`
            : c.isTakeaway
              ? `Mas, bungkus ${summary} ya!`
              : `Mas, pesan ${summary} ya!`;
        this._say(c, reqText, callbacks, true);
      }
    } else if (c.state === 'waiting_food') {
      if (!c.isTakeaway) {
        if (c.table) c.mesh.group.position.copy(c.table.seatPos);
        this._poseSitting(c);
      } else {
        this._snapY(c.mesh.group.position);
        c.mesh.group.rotation.y = Math.PI;
        this._poseIdle(c);
      }

      // Pesanan Ojol & Katering diproses OTOMATIS agar kendaraan & kurir benar-benar jalan hidup!
      if ((c.isOnline || c.isCatering) && c.orderId != null) {
        c.autoFulfillTimer = (c.autoFulfillTimer ?? 6) - dt;
        if (c.autoFulfillTimer <= 0) {
          const ord = this.orders.find((o) => o.id === c.orderId);
          if (ord && ord.status !== 'paid') {
            for (const it of ord.items) it.prepared = it.qty;
            ord.status = 'served';
            c.isCarrying = true;
            attachCarryBox(c.mesh, c.isCatering ? 'catering' : 'ojol');
            this.completePayment(ord.id, callbacks);
            return;
          }
        }
      }

      if (!this.world.isRestTime) {
        c.patience -= dt * dirtyDrainMult;
      }
      const ratio = Math.max(0, c.patience / c.patienceMax);
      c.mesh.statusOrbMat.color.setHex(ratio > 0.4 ? 0xf59e0b : 0xef4444);
      applyFaceExpression(c.mesh, ratio < 0.3 ? 'angry' : ratio < 0.65 ? 'waiting' : 'neutral');

      if (!c.warnedSlow && ratio < 0.36) {
        c.warnedSlow = true;
        this._say(c, WAITING_LINES[Math.floor(Math.random() * WAITING_LINES.length)], callbacks, true);
      }

      if (c.patience <= 0) {
        this._removeOrder(c.orderId);
        this.missionManager.adjustReputation(-0.12);
        this._say(c, 'Lama banget mas, saya batalin pesanannya ya!', callbacks, true);
        callbacks.onToast?.(`😞 ${c.label} pergi karena terlalu lama menunggu!`);
        this._startLeaving(c);
      }
    } else if (c.state === 'eating') {
      if (c.table) c.mesh.group.position.copy(c.table.seatPos);
      c.mesh.statusOrbMat.color.setHex(0x22c55e);
      applyFaceExpression(c.mesh, 'eating');
      this._poseEating(c);
      c.stateTimer -= dt;
      if (c.stateTimer <= 0) {
        if (c.table) {
          c.table.state = 'dirty';
          c.table.occupiedBy = null;
          this.world.setTableVisualState(c.table, 'dirty');
        }
        this._routeToCashierQueue(c, callbacks);
      }
    } else if (c.state === 'going_to_pay') {
      c.mesh.statusOrbMat.color.setHex(0xa855f7);
      applyFaceExpression(c.mesh, 'happy');
      if (this._moveAlongWaypoints(c, dt)) {
        c.state = 'waiting_pay';
        this._snapY(c.mesh.group.position);
        c.mesh.group.rotation.y = Math.PI;
        // Peluang warga/pelajar minta Kasbon (dibayar besok +15%)
        if (c.typeDef.canKasbon && !c.isOnline && Math.random() < 0.22) {
          c.isKasbonRequest = true;
          this._say(c, 'Mas, boleh kasbon dulu? Besok saya bayar lebih 15%!', callbacks, true);
          callbacks.onToast?.(`📒 ${c.label} minta Kasbon! Layani di Kasir.`);
        } else {
          this._say(c, 'Mas kasir, saya mau bayar ya!', callbacks, true);
        }
      }
    } else if (c.state === 'waiting_pay') {
      c.mesh.statusOrbMat.color.setHex(c.isKasbonRequest ? 0xf59e0b : 0xa855f7);
      if (!this.world.isRestTime) {
        c.patience -= dt * 0.42;
      }
      const payRatio = Math.max(0, c.patience / c.patienceMax);
      applyFaceExpression(c.mesh, payRatio < 0.25 ? 'angry' : payRatio < 0.55 ? 'waiting' : 'happy');
      if (c.patience <= 0) {
        this._removeOrder(c.orderId);
        this.missionManager.adjustReputation(-0.1);
        this._say(c, 'Antre kasirnya lama sekali mas!', callbacks, true);
        callbacks.onToast?.(`😞 ${c.label} batal bayar karena antre lama!`);
        this._startLeaving(c);
        return;
      }
      const qIdx = Math.max(0, this.cashierQueue.indexOf(c.id));
      const slotPos = this.world.getCashierQueueSlot
        ? this.world.getCashierQueueSlot(qIdx)
        : new THREE.Vector3(2.8, 0.16, -2.55 + qIdx * 0.9);
      const dist = Math.hypot(c.mesh.group.position.x - slotPos.x, c.mesh.group.position.z - slotPos.z);
      if (dist > 0.16) {
        c.waypoints = [slotPos];
        this._moveAlongWaypoints(c, dt);
      } else {
        c.mesh.group.position.set(slotPos.x, 0.16, slotPos.z);
        c.mesh.group.rotation.y = Math.PI;
        this._poseIdle(c);
      }
    } else if (c.state === 'leaving') {
      c.mesh.statusOrbMat.color.setHex(0x94a3b8);
      if (c.mesh.group.position.z > (this.world.frontZ ?? 4.6) - 0.1) {
        c.speechText = '';
        c.speechTimer = 0;
      }
      if (this._moveAlongWaypoints(c, dt)) {
        if (c.isOnline) this.world.releaseOjolScooter?.();
        if (c.isCatering) this.world.releaseCateringCar?.();
        c.removeMe = true;
      }
    }
  }

  _routeToCashierQueue(c, callbacks) {
    this._enqueueCashier(c);
    const qIdx = Math.max(0, this.cashierQueue.indexOf(c.id));
    const slotPos = this.world.getCashierQueueSlot
      ? this.world.getCashierQueueSlot(qIdx)
      : new THREE.Vector3(2.8, 0.16, -2.55 + qIdx * 0.9);

    c.state = 'going_to_pay';
    this._say(c, qIdx === 0 ? 'Bayar di kasir ya mas!' : `Antre kasir urutan #${qIdx + 1}...`, callbacks, false);
    if (c.table?.isUpper && this.world.stairInfo) {
      const st = this.world.stairInfo;
      c.waypoints = [
        new THREE.Vector3(st.centerX, st.topY, st.topZ - 0.5),
        new THREE.Vector3(st.centerX, 0.16, st.bottomZ + 0.45),
        slotPos,
      ];
    } else {
      c.waypoints = [slotPos];
    }
  }

  serveOrder(orderId, callbacks) {
    const order = this.orders.find((o) => o.id === orderId);
    if (!order) return false;
    order.status = 'served';

    const c = this.customers.find((x) => x.id === order.customerId);
    if (!c) {
      if (order.isCatering) return this.completePayment(orderId, callbacks);
      this._removeOrder(orderId);
      return false;
    }

    c.patience = Math.min(c.patienceMax, c.patience + c.patienceMax * 0.35);

    if (c.isOnline || c.isCatering) {
      c.isCarrying = true;
      attachCarryBox(c.mesh, c.isCatering ? 'catering' : 'ojol');
      return this.completePayment(orderId, callbacks);
    }

    if (c.isTakeaway) {
      c.isCarrying = true;
      attachCarryBox(c.mesh, 'takeaway');
      this._routeToCashierQueue(c, callbacks);
      return true;
    }

    c.state = 'eating';
    c.stateTimer = 4.4 + Math.random() * 1.4;
    if (c.isVipGuest) {
      this._say(c, 'Wah mantap banget mas, rasanya juara!', callbacks, true);
    } else if (Math.random() < 0.72) {
      const pool =
        this.world.weather === 'hujan'
          ? RAIN_EATING_LINES
          : this.world.weather === 'panas'
            ? HOT_EATING_LINES
            : EATING_LINES;
      this._say(c, pool[Math.floor(Math.random() * pool.length)], callbacks, false);
    }
    if (c.table) {
      const firstItem = this.catalog.get(order.items[0]?.id);
      this.world.setTableVisualState(c.table, 'serving', firstItem?.meshColor ?? 0xd97706);
    }
    return true;
  }

  completePayment(orderId, callbacks, options = {}) {
    const order = this.orders.find((o) => o.id === orderId);
    if (!order || order.status === 'paid') return false;
    order.status = 'paid';

    const c = this.customers.find((x) => x.id === order.customerId);
    if (c) this._dequeueCashier(c.id);
    const patienceRatio = c ? Math.max(0, c.patience / c.patienceMax) : 0.8;
    const skillTipRate = this.expansionManager?.getTipBonusRate() ?? 0;
    const calTip = this.world.getCalendarEvent?.()?.tipBonus || 0;
    const rainHotBonus = this.world.weather === 'hujan' && order.items.some((it) => /kopi|mie|bakso|soto|jahe/i.test(it.name)) ? 0.2 : 0;
    const hasFood = order.items.some((it) => it.station === 'kompor' || it.station === 'etalase');
    const hasDrink = order.items.some((it) => it.station === 'bar_kopi');
    const isCombo = hasFood && hasDrink;
    const fav = this.getFavoriteMenuItem();
    const hasFav = fav && order.items.some((it) => it.id === fav.id);
    const comboAndFavBonus = (isCombo ? 0.1 : 0) + (hasFav ? 0.12 : 0);
    const tipRate =
      this.upgradeManager.getTipBonusRate() +
      skillTipRate +
      calTip +
      rainHotBonus +
      comboAndFavBonus +
      (patienceRatio > 0.55 ? 0.08 : 0) +
      (this.rushEventActive || this.getScheduledRushLabel() ? 0.1 : 0);
    const vipBonus = (c?.table?.isVip ? 0.25 : 0) + (c?.isVipGuest ? 0.65 : 0);
    const finalTotal = Math.round(order.totalPrice * (1 + tipRate + vipBonus));

    for (const item of order.items) {
      this.catalog.recordSale(item.id, item.qty, item.unitPrice);
      this.dailySalesByProd[item.id] = (this.dailySalesByProd[item.id] || 0) + item.qty;
    }

    if (!order.isOnline && !order.isCatering) {
      this._recordReview(c, order, patienceRatio, isCombo);
    }

    // Jika Food Vlogger VIP dilayani cepat -> Viral Hype!
    if (c?.isVipGuest && patienceRatio > 0.4) {
      this.viralBoostTimer = 38;
      callbacks.onToast?.('📱 Viral Review! Food Vlogger memuji warkopmu — pengunjung ramai!');
    }

    if (options.asKasbon && c) {
      callbacks.onKasbonApproved?.(c.label, finalTotal, order, patienceRatio);
      this._say(c, 'Makasih mas! Besok pasti saya lunasi plus bonus!', callbacks, true);
    } else {
      const label = order.isOnline
        ? 'WarkopGo Online'
        : order.isCatering
          ? 'Pesanan Katering'
          : c?.isVipGuest
            ? 'Tamu Vlogger VIP'
            : c?.isNobarGuest
              ? 'Anak Nobar'
              : c?.isTakeaway
                ? 'Pesanan Bungkus'
                : 'Penjualan Dine-In';
      callbacks.onPaymentCollected?.(finalTotal, label, order, patienceRatio);
      if (c && Math.random() < 0.78) {
        this._say(c, PAYING_LINES[Math.floor(Math.random() * PAYING_LINES.length)], callbacks, true);
      }
    }

    if (c) {
      c.isKasbonRequest = false;
      this._startLeaving(c);
    }
    this._removeOrder(orderId);
    return true;
  }

  _removeOrder(orderId) {
    const idx = this.orders.findIndex((o) => o.id === orderId);
    if (idx !== -1) this.orders.splice(idx, 1);
  }

  _startLeaving(c) {
    this._dequeueCashier(c.id);
    if (c.table && c.table.occupiedBy === c.id) {
      c.table.state = 'clean';
      c.table.occupiedBy = null;
    }
    c.state = 'leaving';
    const exitX = Math.random() < 0.5 ? -22 : 22;
    const doorZ = (this.world.frontZ ?? 4.6) + 0.85;
    const exitZ = (this.world.frontZ ?? 4.6) + 3.4;
    const exitLaneX = -0.78; // Jalur kiri untuk KELUAR (sirkulasi tertib)
    if (c.isOnline) {
      // Kembali tepat ke motor Ojol hijau yang parkir di depan warkop
      c.waypoints = [
        new THREE.Vector3(exitLaneX, 0.16, (this.world.frontZ ?? 4.6) - 0.9),
        new THREE.Vector3(exitLaneX, 0.0, doorZ),
        new THREE.Vector3(6.2, 0.0, doorZ + 1.4),
        new THREE.Vector3(6.2, 0.0, 9.0),
      ];
    } else if (c.isCatering) {
      // Kembali tepat ke mobil Katering Express yang parkir di depan warkop
      c.waypoints = [
        new THREE.Vector3(exitLaneX, 0.16, (this.world.frontZ ?? 4.6) - 0.9),
        new THREE.Vector3(exitLaneX, 0.0, doorZ),
        new THREE.Vector3(-6.2, 0.0, doorZ + 1.6),
        new THREE.Vector3(-6.2, 0.0, 10.6),
      ];
    } else if (c.table?.isUpper && this.world.stairInfo) {
      const st = this.world.stairInfo;
      c.waypoints = [
        new THREE.Vector3(st.centerX, st.topY, st.topZ - 0.5),
        new THREE.Vector3(st.centerX, 0.16, st.bottomZ + 0.45),
        new THREE.Vector3(exitLaneX, 0.16, (this.world.frontZ ?? 4.6) - 0.9),
        new THREE.Vector3(exitLaneX, 0.0, doorZ),
        new THREE.Vector3(exitX, 0.0, exitZ),
      ];
    } else {
      c.waypoints = [
        new THREE.Vector3(exitLaneX, 0.16, (this.world.frontZ ?? 4.6) - 0.9),
        new THREE.Vector3(exitLaneX, 0.0, doorZ),
        new THREE.Vector3(exitX, 0.0, exitZ),
      ];
    }
  }

  _moveAlongWaypoints(c, dt) {
    if (!c.waypoints || c.waypoints.length === 0) return true;
    const target = c.waypoints[0];
    const pos = c.mesh.group.position;
    const dx = target.x - pos.x;
    const dz = target.z - pos.z;
    const horizDist = Math.hypot(dx, dz);

    if (horizDist < 0.2) {
      pos.x = target.x;
      pos.z = target.z;
      this._snapY(pos, target.y > 1.2 ? target.y : null);
      c.waypoints.shift();
      return c.waypoints.length === 0;
    }

    const step = Math.min(horizDist, c.typeDef.speed * dt);
    pos.x += (dx / horizDist) * step;
    pos.z += (dz / horizDist) * step;

    // FIX BUG PEMBULATAN/MELAYANG: kunci Y tepat ke tinggi lantai atau kemiringan tangga!
    const onStairTarget = Math.abs(target.y - pos.y) > 0.35;
    if (this.world.getFloorHeightAt) {
      pos.y = this.world.getFloorHeightAt(pos.x, pos.z, onStairTarget ? (pos.y + target.y) * 0.5 : pos.y);
    } else {
      pos.y = pos.z < (this.world.frontZ ?? 4.6) ? 0.16 : 0.0;
    }

    c.mesh.group.rotation.y = Math.atan2(dx, dz);

    // Animasi jalan halus artikulasi lutut & siku (pose membawa barang jika sedang membawa dus/tas!)
    const swing = Math.sin(c.animTime * 9.2) * 0.5;
    c.mesh.body.position.y = 0.78 + Math.abs(Math.cos(c.animTime * 9.2)) * 0.035;
    c.mesh.leftLeg.rotation.x = swing;
    c.mesh.rightLeg.rotation.x = -swing;
    c.mesh.leftKnee.rotation.x = Math.max(0, -swing * 0.85);
    c.mesh.rightKnee.rotation.x = Math.max(0, swing * 0.85);
    if (c.isCarrying) {
      // Kedua lengan memeluk/membawa tas Ojol / dus Katering / kantong makanan di depan dada
      c.mesh.leftArm.rotation.x = -1.05;
      c.mesh.rightArm.rotation.x = -1.05;
      c.mesh.leftElbow.rotation.x = -0.62;
      c.mesh.rightElbow.rotation.x = -0.62;
    } else {
      c.mesh.leftArm.rotation.x = -swing * 0.65;
      c.mesh.rightArm.rotation.x = swing * 0.65;
      c.mesh.leftElbow.rotation.x = -0.25;
      c.mesh.rightElbow.rotation.x = -0.25;
    }
    return false;
  }

  _poseSitting(c) {
    if (c.table) c.mesh.group.rotation.y = Math.PI / 2;
    c.mesh.body.position.y = 0.45;
    c.mesh.leftLeg.rotation.x = -1.25;
    c.mesh.rightLeg.rotation.x = -1.25;
    c.mesh.leftKnee.rotation.x = 1.25;
    c.mesh.rightKnee.rotation.x = 1.25;
    c.mesh.leftArm.rotation.x = -0.32;
    c.mesh.rightArm.rotation.x = -0.32;
    c.mesh.leftElbow.rotation.x = -0.55;
    c.mesh.rightElbow.rotation.x = -0.55;
  }

  _poseEating(c) {
    this._poseSitting(c);
    c.mesh.rightArm.rotation.x = -0.88 + Math.sin(c.animTime * 5.6) * 0.25;
    c.mesh.rightElbow.rotation.x = -0.78 + Math.cos(c.animTime * 5.6) * 0.22;
    c.mesh.leftArm.rotation.x = -0.42;
    c.mesh.leftElbow.rotation.x = -0.55;
  }

  _poseIdle(c) {
    c.mesh.body.position.y = 0.78;
    c.mesh.leftLeg.rotation.x = 0;
    c.mesh.rightLeg.rotation.x = 0;
    c.mesh.leftKnee.rotation.x = 0;
    c.mesh.rightKnee.rotation.x = 0;
    if (c.isCarrying) {
      c.mesh.leftArm.rotation.x = -1.05;
      c.mesh.rightArm.rotation.x = -1.05;
      c.mesh.leftElbow.rotation.x = -0.62;
      c.mesh.rightElbow.rotation.x = -0.62;
    } else {
      c.mesh.leftArm.rotation.x = 0;
      c.mesh.rightArm.rotation.x = 0;
      c.mesh.leftElbow.rotation.x = -0.14;
      c.mesh.rightElbow.rotation.x = -0.14;
    }
  }
}
