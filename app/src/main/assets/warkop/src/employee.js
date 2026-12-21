// Sistem Karyawan 3D Otomatis Realistis (Non-Kotak)
// Batas tegas per jabatan: Barista 1, Koki 2, Kasir 1, Pelayan 3, Penjaga Internet/Kuota 1, Kebersihan 4.

import * as THREE from '../vendor/three.module.min.js';
import { createRealisticHumanoid, applyFaceExpression } from './models.js';

export const ROLE_MAX_CAPS = {
  kasir: 1,
  teknisi_kuota: 1,
  koki: 2,
  barista: 1,
  pelayan: 3,
  kebersihan: 4,
};

export const EMPLOYEE_ROLES = [
  {
    id: 'kasir',
    title: 'Kasir (Meja Transaksi)',
    description: 'Berjaga di meja kasir depan & melayani pembayaran antrean pembeli secara berurutan.',
    minLevel: 1,
    maxCount: ROLE_MAX_CAPS.kasir,
    hireCost: 140000,
    dailyWage: 35000,
    shirtColor: 0x2563eb,
    apronColor: 0xf8fafc,
    icon: '💳',
  },
  {
    id: 'teknisi_kuota',
    title: 'Penjaga Internet & Kuota',
    description: 'Memasang paket Kuota Internet & menyiapkan pesanan etalase sesuai permintaan pembeli.',
    minLevel: 1,
    maxCount: ROLE_MAX_CAPS.teknisi_kuota,
    hireCost: 135000,
    dailyWage: 36000,
    shirtColor: 0x0ea5e9,
    apronColor: 0x1e293b,
    icon: '📶',
  },
  {
    id: 'koki',
    title: 'Koki Dapur',
    description: 'Memasak Mie Ayam, Indomie, Nasgor, Bakso, dan Soto otomatis di kompor.',
    maxCount: ROLE_MAX_CAPS.koki,
    hireCost: 150000,
    dailyWage: 45000,
    shirtColor: 0xf8fafc,
    apronColor: 0xdc2626,
    icon: '👨‍🍳',
  },
  {
    id: 'barista',
    title: 'Barista Kopi',
    description: 'Menyeduh Kopi Hitam, Kopi Susu, Susu Jahe, dan Es Teh otomatis di bar.',
    maxCount: ROLE_MAX_CAPS.barista,
    hireCost: 140000,
    dailyWage: 42000,
    shirtColor: 0x27272a,
    apronColor: 0xb45309,
    icon: '☕',
  },
  {
    id: 'pelayan',
    title: 'Pelayan',
    description: 'Mengantar makanan & minuman siap saji ke meja pembeli atau loket pickup.',
    maxCount: ROLE_MAX_CAPS.pelayan,
    hireCost: 110000,
    dailyWage: 32000,
    shirtColor: 0x059669,
    apronColor: 0x1e293b,
    icon: '🍽️',
  },
  {
    id: 'kebersihan',
    title: 'Petugas Kebersihan',
    description: 'Membersihkan meja kotor otomatis agar pembeli nyaman & reputasi terjaga.',
    maxCount: ROLE_MAX_CAPS.kebersihan,
    hireCost: 95000,
    dailyWage: 28000,
    shirtColor: 0x0284c7,
    apronColor: 0xfacc15,
    icon: '🧹',
  },
];

function createEmployeeMesh(roleDef, slotIndex = 0) {
  let hatType = null;
  let hatColor = 0x0f172a;
  let prop = null;
  let glasses = false;
  let lanyard = false;
  let hairStyle = 'short';

  if (roleDef.id === 'koki') {
    hatType = 'chef';
    prop = 'spatula';
  } else if (roleDef.id === 'barista') {
    hatType = 'cap';
    hatColor = 0x451a03;
    prop = 'pitcher';
  } else if (roleDef.id === 'kasir') {
    hatType = 'cap';
    hatColor = 0x1e3a8a;
    lanyard = true;
  } else if (roleDef.id === 'teknisi_kuota') {
    hatType = 'cap';
    hatColor = 0x0369a1;
    glasses = true;
    prop = 'phone';
  } else if (roleDef.id === 'pelayan') {
    if (slotIndex % 2 === 1) {
      hatType = 'hijab';
      hatColor = 0x065f46;
      hairStyle = 'none';
    }
  } else if (roleDef.id === 'kebersihan') {
    hatType = 'cap';
    hatColor = 0x0369a1;
    prop = 'broom';
  }

  const mesh = createRealisticHumanoid({
    skinHex: slotIndex % 2 === 0 ? '#d69e70' : '#c98e5e',
    hairHex: '#1e1b18',
    shirtColor: roleDef.shirtColor,
    apronColor: roleDef.apronColor,
    pantsColor: 0x1e293b,
    hatType,
    hatColor,
    hairStyle,
    glasses,
    lanyard,
    prop,
    expression: 'happy',
  });
  // Clone material baju agar penggantian warna seragam tidak ikut mengubah baju pembeli
  if (mesh.shirtMat && mesh.torso) {
    const clonedShirt = mesh.shirtMat.clone();
    mesh.group.traverse((child) => {
      if (child.isMesh && child.material === mesh.shirtMat) {
        child.material = clonedShirt;
      }
    });
    mesh.shirtMat = clonedShirt;
  }
  return mesh;
}

function createWaiterTray() {
  const g = new THREE.Group();
  g.position.set(0, 0.24, 0.42);

  const tray = new THREE.Mesh(
    new THREE.BoxGeometry(0.56, 0.032, 0.4),
    new THREE.MeshStandardMaterial({ color: 0x5c3415, roughness: 0.65 })
  );
  g.add(tray);

  // Lis pinggiran nampan
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x3b1f0b, roughness: 0.55 });
  const rimF = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.05, 0.025), rimMat);
  rimF.position.set(0, 0.015, 0.19);
  const rimB = rimF.clone();
  rimB.position.z = -0.19;
  const rimL = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.05, 0.4), rimMat);
  rimL.position.set(-0.275, 0.015, 0);
  const rimR = rimL.clone();
  rimR.position.x = 0.275;
  g.add(rimF, rimB, rimL, rimR);

  // Mangkuk / piring makanan
  const bowlRim = new THREE.Mesh(
    new THREE.CylinderGeometry(0.125, 0.082, 0.082, 12),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
  );
  bowlRim.position.set(-0.1, 0.056, 0);
  const foodMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 });
  const foodObj = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.032, 12), foodMat);
  foodObj.position.set(-0.1, 0.086, 0);
  g.add(bowlRim, foodObj);

  // Gelas kopi / minuman
  const cupObj = new THREE.Mesh(
    new THREE.CylinderGeometry(0.052, 0.044, 0.125, 10),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.4 })
  );
  cupObj.position.set(0.15, 0.078, -0.02);
  const lid = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.056, 0.018, 10),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.4 })
  );
  lid.position.set(0, 0.068, 0);
  cupObj.add(lid);
  g.add(cupObj);

  // Kartu paket Kuota / WiFi (muncul jika pesanan kuota)
  const cardObj = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.018, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x0ea5e9, emissive: 0x0284c7, emissiveIntensity: 0.35, roughness: 0.3 })
  );
  cardObj.position.set(0, 0.032, 0.02);
  cardObj.visible = false;
  g.add(cardObj);

  g.visible = false;
  g.userData = { foodObj, foodMat, bowlRim, cupObj, cardObj };
  return g;
}

export class EmployeeManager {
  constructor(scene, world, catalog, inventory, upgradeManager, customerManager, savedEmployees = null) {
    this.scene = scene;
    this.world = world;
    this.catalog = catalog;
    this.inventory = inventory;
    this.upgradeManager = upgradeManager;
    this.customerManager = customerManager;

    this.employees = [];
    this.nextId = 1;

    if (Array.isArray(savedEmployees)) {
      for (const s of savedEmployees) {
        if (this.canHireRole(s.role)) {
          this._spawnEmployee(s.role, s.level ?? 1, s.stamina ?? 100);
        }
      }
    }
  }

  getRoleCount(roleId) {
    return this.employees.filter((e) => e.role === roleId).length;
  }

  getRoleMax(roleId) {
    return ROLE_MAX_CAPS[roleId] ?? 1;
  }

  canHireRole(roleId) {
    return this.getRoleCount(roleId) < this.getRoleMax(roleId);
  }

  _snapY(pos) {
    if (this.world.getFloorHeightAt) {
      pos.y = this.world.getFloorHeightAt(pos.x, pos.z, pos.y);
    }
  }

  refreshHomePositions() {
    for (const emp of this.employees) {
      emp.homePos = this._getHomePos(emp.role, emp.slotIndex);
      if (this._isStationaryRole(emp.role) || emp.state === 'idle') {
        emp.mesh.group.position.copy(emp.homePos);
        this._snapY(emp.mesh.group.position);
        emp.mesh.group.rotation.y = this._getStationFacing(emp.role);
      } else {
        this._snapY(emp.mesh.group.position);
      }
    }
  }

  _getHomePos(role, slotIndex = 0) {
    const dx = slotIndex === 0 ? 0 : (slotIndex % 2 === 1 ? 0.72 : -0.72) * Math.ceil(slotIndex / 2);
    const floorY = 0.16;
    if (role === 'kebersihan') {
      const cleanerSpots = [
        new THREE.Vector3(-6.2, floorY, 0.5),
        new THREE.Vector3(4.9, floorY, 0.5),
        new THREE.Vector3(-1.4, floorY, 3.2),
        new THREE.Vector3(2.8, floorY, 1.4),
      ];
      return cleanerSpots[slotIndex % cleanerSpots.length].clone();
    }
    let base;
    if (role === 'koki') base = this.world.stations.kompor.workPos.clone();
    else if (role === 'barista') base = this.world.stations.bar_kopi.workPos.clone();
    else if (role === 'kasir') base = this.world.stations.meja_kasir.staffPos.clone();
    else if (role === 'teknisi_kuota') base = (this.world.stations.konter_kuota?.staffPos || this.world.stations.etalase.workPos).clone();
    else if (role === 'pelayan') base = this.world.stations.meja_saji.workPos.clone();
    else base = new THREE.Vector3(-3.2, floorY, -2.5);
    base.x += dx;
    this._snapY(base);
    return base;
  }

  _getStationFacing(role) {
    if (role === 'kasir' || role === 'teknisi_kuota' || role === 'pelayan') return 0; // menghadap +Z (pembeli)
    if (role === 'koki' || role === 'barista') return Math.PI; // menghadap -Z (kompor / mesin kopi)
    return 0;
  }

  _isStationaryRole(role) {
    return role === 'koki' || role === 'barista' || role === 'teknisi_kuota' || role === 'kasir';
  }

  _spawnEmployee(roleId, level = 1, stamina = 100) {
    const def = EMPLOYEE_ROLES.find((r) => r.id === roleId);
    if (!def) return null;
    if (!this.canHireRole(roleId)) return null;
    const sameRoleCount = this.getRoleCount(roleId);
    const mesh = createEmployeeMesh(def, sameRoleCount);
    let carryTray = null;
    if (roleId === 'pelayan') {
      carryTray = createWaiterTray();
      mesh.body.add(carryTray);
    }
    const home = this._getHomePos(roleId, sameRoleCount);
    mesh.group.position.copy(home);
    mesh.group.rotation.y = this._getStationFacing(roleId);
    this.scene.add(mesh.group);

    const emp = {
      id: this.nextId++,
      role: roleId,
      slotIndex: sameRoleCount,
      homePos: home,
      title: def.title,
      icon: def.icon,
      level,
      stamina,
      dailyWage: def.dailyWage + (level - 1) * 12000,
      state: 'idle',
      targetPos: null,
      waypoints: [],
      workTimer: 0,
      activeTask: null,
      animTime: Math.random() * 4,
      mesh,
      carryTray,
      defaultShirtColor: def.shirtColor,
    };
    const customUniform = this.upgradeManager?.customization?.uniformColor || 0;
    if (customUniform && mesh.shirtMat) {
      mesh.shirtMat.color.setHex(customUniform);
    }
    this.employees.push(emp);
    return emp;
  }

  applyUniformColor(hex) {
    for (const emp of this.employees) {
      if (emp.mesh?.shirtMat) {
        emp.mesh.shirtMat.color.setHex(hex && hex > 0 ? hex : emp.defaultShirtColor);
        emp.mesh.shirtMat.needsUpdate = true;
      }
    }
  }

  getLowStaminaCount() {
    return this.employees.filter((e) => e.stamina <= 32).length;
  }

  _syncWaiterTray(emp, order) {
    if (!emp.carryTray) return;
    if (!order) {
      emp.carryTray.visible = false;
      return;
    }
    emp.carryTray.visible = true;
    const { foodObj, foodMat, bowlRim, cupObj, cardObj } = emp.carryTray.userData || {};
    const isKuota = order.items?.some((it) => it.station === 'konter_kuota');
    const hasDrink = order.items?.some((it) => it.station === 'bar_kopi');
    const hasFood = order.items?.some((it) => it.station === 'kompor' || it.station === 'etalase');
    if (foodMat) {
      const firstFood = order.items?.find((it) => it.station === 'kompor' || it.station === 'etalase');
      foodMat.color.setHex(firstFood?.meshColor ?? 0xd97706);
    }
    if (cardObj) cardObj.visible = !!isKuota;
    if (foodObj) foodObj.visible = !isKuota && (hasFood || !hasDrink);
    if (bowlRim) bowlRim.visible = !isKuota && (hasFood || !hasDrink);
    if (cupObj) cupObj.visible = !isKuota && (hasDrink || !hasFood);
  }

  _abortTaskToHome(emp) {
    emp.activeTask = null;
    this._syncWaiterTray(emp, null);
    if (emp.mesh.group.position.distanceTo(emp.homePos) > 0.25) {
      emp.state = 'returning';
      emp.waypoints = this._buildEmpWaypoints(emp.mesh.group.position, emp.homePos, false);
      emp.targetPos = emp.waypoints[0] || emp.homePos.clone();
    } else {
      emp.targetPos = null;
      emp.waypoints = [];
      emp.state = 'idle';
    }
  }

  hire(roleId) {
    if (!this.canHireRole(roleId)) return null;
    return this._spawnEmployee(roleId, 1, 100);
  }

  fire(empId) {
    const idx = this.employees.findIndex((e) => e.id === empId);
    if (idx === -1) return false;
    const [removed] = this.employees.splice(idx, 1);
    this.scene.remove(removed.mesh.group);
    // Re-index slot agar posisi tetap rapi
    const sameRole = this.employees.filter((e) => e.role === removed.role);
    sameRole.forEach((e, i) => {
      e.slotIndex = i;
      e.homePos = this._getHomePos(e.role, i);
    });
    return true;
  }

  upgradeEmployee(empId) {
    const emp = this.employees.find((e) => e.id === empId);
    if (!emp || emp.level >= 20) return false;
    emp.level += 1;
    emp.dailyWage += 10000;
    emp.stamina = 100;
    return true;
  }

  getUpgradeCost(emp) {
    return Math.round(95000 * Math.pow(1.22, emp.level - 1) / 1000) * 1000;
  }

  getTotalDailyWages() {
    return this.employees.reduce((s, e) => s + e.dailyWage, 0);
  }

  update(dt, callbacks, skillMult = 1.0) {
    for (const emp of this.employees) {
      emp.animTime += dt;
      const stationary = this._isStationaryRole(emp.role);

      if (stationary) {
        emp.mesh.group.position.copy(emp.homePos);
        this._snapY(emp.mesh.group.position);
        emp.mesh.group.rotation.y = this._getStationFacing(emp.role);
      }

      if (emp.state === 'working') {
        // Jika meja sudah bersih (dibersihkan pemain/petugas lain), batalkan langsung agar tidak menyapu ulang
        if (emp.activeTask?.type === 'clean') {
          const table = this.world.tables.find((t) => t.id === emp.activeTask.tableId);
          if (!table || table.state !== 'dirty') {
            this._abortTaskToHome(emp);
            continue;
          }
        }
        emp.stamina = Math.max(20, emp.stamina - dt * 1.4);
        emp.workTimer -= dt * skillMult;
        if (!stationary && emp.activeTask?.type === 'deliver') {
          // hadap meja pembeli
        } else {
          emp.mesh.group.rotation.y = this._getStationFacing(emp.role);
        }
        applyFaceExpression(emp.mesh, 'cooking');
        this._poseWork(emp, dt);
        if (emp.workTimer <= 0) {
          this._finishTask(emp, callbacks);
          emp.activeTask = null;
          this._syncWaiterTray(emp, null);
          if (!stationary && emp.mesh.group.position.distanceTo(emp.homePos) > 0.25) {
            emp.state = 'returning';
            emp.waypoints = this._buildEmpWaypoints(emp.mesh.group.position, emp.homePos, false);
            emp.targetPos = emp.waypoints[0] || emp.homePos.clone();
          } else {
            emp.state = 'idle';
          }
        }
        continue;
      }

      if (!stationary && (emp.state === 'moving' || emp.state === 'returning') && emp.targetPos) {
        // Batal jalan ke meja yang sudah bersih sebelum sempat menyapu ulang
        if (emp.state === 'moving' && emp.activeTask?.type === 'clean') {
          const table = this.world.tables.find((t) => t.id === emp.activeTask.tableId);
          if (!table || table.state !== 'dirty') {
            this._abortTaskToHome(emp);
            continue;
          }
        }
        emp.stamina = Math.max(20, emp.stamina - dt * 1.0);
        applyFaceExpression(emp.mesh, 'neutral');
        const speed = (3.4 + (emp.level - 1) * 0.35) * skillMult;
        if (this._moveToward(emp, emp.targetPos, speed, dt)) {
          if (emp.waypoints && emp.waypoints.length > 0) emp.waypoints.shift();
          if (emp.waypoints && emp.waypoints.length > 0) {
            emp.targetPos = emp.waypoints[0];
          } else if (emp.state === 'returning') {
            emp.mesh.group.position.copy(emp.homePos);
            this._snapY(emp.mesh.group.position);
            emp.mesh.group.rotation.y = this._getStationFacing(emp.role);
            emp.targetPos = null;
            emp.state = 'idle';
            this._syncWaiterTray(emp, null);
          } else {
            emp.targetPos = null;
            this._onArrivedAtTarget(emp, callbacks);
          }
        }
        continue;
      }

      this._syncWaiterTray(emp, null);
      emp.stamina = Math.min(100, emp.stamina + dt * 3.5);
      emp.mesh.group.rotation.y = this._getStationFacing(emp.role);
      applyFaceExpression(emp.mesh, emp.role === 'koki' ? 'cooking' : 'happy');
      if (emp.role === 'koki') this._poseCookIdle(emp);
      else this._poseIdle(emp);
      this._assignNextTask(emp);
    }
  }

  _assignNextTask(emp) {
    const speedFactor = 1 + (emp.level - 1) * 0.22;

    if (emp.role === 'koki') {
      const order = this.customerManager.orders.find(
        (o) => o.status === 'pending' && o.items.some((it) => it.station === 'kompor' && it.prepared < it.qty)
      );
      if (order) {
        const item = order.items.find((it) => it.station === 'kompor' && it.prepared < it.qty);
        if (!this.inventory.hasStock(item.id, 1)) return;
        const prod = this.catalog.get(item.id);
        emp.activeTask = { type: 'cook', orderId: order.id, item };
        emp.workTimer = (prod.prepTime / this.upgradeManager.getCookSpeedMultiplier()) / speedFactor;
        emp.state = 'working';
      }
    } else if (emp.role === 'barista') {
      const order = this.customerManager.orders.find(
        (o) => o.status === 'pending' && o.items.some((it) => it.station === 'bar_kopi' && it.prepared < it.qty)
      );
      if (order) {
        const item = order.items.find((it) => it.station === 'bar_kopi' && it.prepared < it.qty);
        if (!this.inventory.hasStock(item.id, 1)) return;
        const prod = this.catalog.get(item.id);
        emp.activeTask = { type: 'brew', orderId: order.id, item };
        emp.workTimer = (prod.prepTime / this.upgradeManager.getBrewSpeedMultiplier()) / speedFactor;
        emp.state = 'working';
      }
    } else if (emp.role === 'teknisi_kuota') {
      const kuotaOrder = this.customerManager.orders.find(
        (o) =>
          o.status === 'pending' &&
          o.items.some((it) => (it.station === 'konter_kuota' || it.station === 'etalase') && it.prepared < it.qty)
      );
      if (kuotaOrder) {
        const item = kuotaOrder.items.find(
          (it) => (it.station === 'konter_kuota' || it.station === 'etalase') && it.prepared < it.qty
        );
        if (this.inventory.hasStock(item.id, 1)) {
          const prod = this.catalog.get(item.id);
          emp.activeTask = { type: item.station === 'konter_kuota' ? 'kuota' : 'etalase', orderId: kuotaOrder.id, item };
          emp.workTimer = (prod?.prepTime || 1.2) / speedFactor;
          emp.state = 'working';
        }
      }
    } else if (emp.role === 'pelayan') {
      const readyOrder = this.customerManager.orders.find(
        (o) => o.status === 'ready' && !this.employees.some((other) => other.activeTask?.type === 'deliver' && other.activeTask.orderId === o.id)
      );
      if (readyOrder) {
        const table = this.world.tables.find((t) => t.id === readyOrder.tableId);
        const dest = table
          ? table.servePos.clone()
          : (this.world.stations.konter_kuota?.staffPos || this.world.stations.meja_saji.workPos).clone();
        emp.activeTask = { type: 'deliver', orderId: readyOrder.id };
        this._syncWaiterTray(emp, readyOrder);
        emp.waypoints = this._buildEmpWaypoints(emp.mesh.group.position, dest, !!table?.isUpper);
        emp.targetPos = emp.waypoints[0];
        emp.workDuration = (0.65 / this.upgradeManager.getServeSpeedMultiplier()) / speedFactor;
        emp.state = 'moving';
      }
    } else if (emp.role === 'kasir') {
      const frontCustomer = this.customerManager.getFrontCashierCustomer
        ? this.customerManager.getFrontCashierCustomer()
        : this.customerManager.customers.find((c) => c.state === 'waiting_pay');
      if (frontCustomer && frontCustomer.orderId) {
        emp.activeTask = { type: 'cashier', orderId: frontCustomer.orderId };
        emp.workTimer = 0.72 / speedFactor;
        emp.state = 'working';
      }
    } else if (emp.role === 'kebersihan') {
      const dirtyTable = this.world.tables.find(
        (t) =>
          t.state === 'dirty' &&
          !t.occupiedBy &&
          !this.employees.some((other) => other.activeTask?.type === 'clean' && other.activeTask.tableId === t.id)
      );
      if (dirtyTable) {
        emp.activeTask = { type: 'clean', tableId: dirtyTable.id };
        emp.waypoints = this._buildEmpWaypoints(emp.mesh.group.position, dirtyTable.servePos.clone(), !!dirtyTable.isUpper);
        emp.targetPos = emp.waypoints[0];
        emp.workDuration = 1.45 / speedFactor;
        emp.state = 'moving';
      } else if ((this.world.dirtySinkCount || 0) > 0 && this.world.stations.wastafel_cuci) {
        const alreadyWashing = this.employees.some((other) => other.activeTask?.type === 'wash_sink');
        if (!alreadyWashing) {
          emp.activeTask = { type: 'wash_sink' };
          const sinkWp = this.world.stations.wastafel_cuci.workPos.clone();
          emp.waypoints = this._buildEmpWaypoints(emp.mesh.group.position, sinkWp, false);
          emp.targetPos = emp.waypoints[0];
          emp.workDuration = 2.0 / speedFactor;
          emp.state = 'moving';
        }
      }
    }
  }

  _buildEmpWaypoints(fromPos, toPos, targetIsUpper = false) {
    const st = this.world.stairInfo;
    const fromUpper = fromPos.y > 1.3;
    const pts = [];
    if (st && !fromUpper && targetIsUpper) {
      if (fromPos.z < -5.85) {
        pts.push(new THREE.Vector3(-6.3, 0.16, -6.7));
        pts.push(new THREE.Vector3(-6.3, 0.16, -4.6));
      }
      pts.push(new THREE.Vector3(st.centerX, 0.16, st.bottomZ + 0.45));
      pts.push(new THREE.Vector3(st.centerX, st.topY, st.topZ - 0.5));
    } else if (st && fromUpper && !targetIsUpper) {
      pts.push(new THREE.Vector3(st.centerX, st.topY, st.topZ - 0.5));
      pts.push(new THREE.Vector3(st.centerX, 0.16, st.bottomZ + 0.45));
      if (toPos.z < -5.85) {
        pts.push(new THREE.Vector3(-6.3, 0.16, -4.6));
        pts.push(new THREE.Vector3(-6.3, 0.16, -6.7));
      }
    } else if (!fromUpper && !targetIsUpper) {
      // Lewati pintu dapur resmi saat menyeberangi sekat dapur (z = -5.75)
      const fromKitchen = fromPos.z < -5.85;
      const toKitchen = toPos.z < -5.85;
      if (!fromKitchen && toKitchen) {
        pts.push(new THREE.Vector3(-6.3, 0.16, -4.6));
        pts.push(new THREE.Vector3(-6.3, 0.16, -6.7));
      } else if (fromKitchen && !toKitchen) {
        pts.push(new THREE.Vector3(-6.3, 0.16, -6.7));
        pts.push(new THREE.Vector3(-6.3, 0.16, -4.6));
      }
    }
    pts.push(toPos.clone());
    return pts;
  }

  _onArrivedAtTarget(emp) {
    if (!emp.activeTask) {
      this._abortTaskToHome(emp);
      return;
    }
    if (emp.activeTask.type === 'clean') {
      const table = this.world.tables.find((t) => t.id === emp.activeTask.tableId);
      if (!table || table.state !== 'dirty') {
        this._abortTaskToHome(emp);
        return;
      }
    }
    emp.state = 'working';
    emp.workTimer = emp.workDuration || 1.0;
  }

  _finishTask(emp, callbacks) {
    const task = emp.activeTask;
    if (!task) return;

    if (task.type === 'cook' || task.type === 'brew' || task.type === 'etalase' || task.type === 'kuota') {
      const order = this.customerManager.orders.find((o) => o.id === task.orderId);
      if (order && task.item.prepared < task.item.qty) {
        if (this.inventory.consume(task.item.id, 1)) {
          task.item.prepared += 1;
          const allReady = order.items.every((it) => it.prepared >= it.qty);
          if (allReady) {
            order.status = 'ready';
            if (!order.tableId && emp.role === 'teknisi_kuota') {
              this.customerManager.serveOrder(order.id, callbacks);
            }
          }
        }
      }
    } else if (task.type === 'deliver') {
      this._syncWaiterTray(emp, null);
      this.customerManager.serveOrder(task.orderId, callbacks);
    } else if (task.type === 'cashier') {
      this.customerManager.completePayment(task.orderId, callbacks);
    } else if (task.type === 'clean') {
      const table = this.world.tables.find((t) => t.id === task.tableId);
      if (table && table.state === 'dirty') {
        table.state = 'clean';
        this.world.setTableVisualState(table, 'clean');
        this.world.addDirtyDishesToSink?.(1);
        if (callbacks?.onTableCleaned) callbacks.onTableCleaned(table);
      }
    } else if (task.type === 'wash_sink') {
      this.world.washSinkDishes?.(1);
    }
  }

  _moveToward(emp, target, speed, dt) {
    const pos = emp.mesh.group.position;
    const dx = target.x - pos.x;
    const dz = target.z - pos.z;
    const horizDist = Math.hypot(dx, dz);
    if (horizDist < 0.2) {
      pos.x = target.x;
      pos.z = target.z;
      this._snapY(pos);
      return true;
    }
    const step = Math.min(horizDist, speed * dt);
    pos.x += (dx / horizDist) * step;
    pos.z += (dz / horizDist) * step;
    this._snapY(pos);
    emp.mesh.group.rotation.y = Math.atan2(dx, dz);

    const swing = Math.sin(emp.animTime * 9.5) * 0.48;
    emp.mesh.leftLeg.rotation.x = swing;
    emp.mesh.rightLeg.rotation.x = -swing;
    emp.mesh.leftKnee.rotation.x = Math.max(0, -swing * 0.8);
    emp.mesh.rightKnee.rotation.x = Math.max(0, swing * 0.8);
    if (emp.carryTray?.visible) {
      emp.mesh.leftArm.rotation.x = -0.92;
      emp.mesh.rightArm.rotation.x = -0.92;
      emp.mesh.leftArm.rotation.z = 0;
      emp.mesh.rightArm.rotation.z = 0;
      emp.mesh.leftElbow.rotation.x = -0.68;
      emp.mesh.rightElbow.rotation.x = -0.68;
    } else {
      emp.mesh.leftArm.rotation.x = -swing * 0.65;
      emp.mesh.rightArm.rotation.x = swing * 0.65;
      emp.mesh.leftElbow.rotation.x = -0.3;
      emp.mesh.rightElbow.rotation.x = -0.3;
    }
    emp.mesh.body.position.y = 0.78 + Math.abs(Math.cos(emp.animTime * 9.5)) * 0.03;
    return false;
  }

  _poseWork(emp) {
    emp.mesh.leftLeg.rotation.x = 0;
    emp.mesh.rightLeg.rotation.x = 0;
    emp.mesh.leftKnee.rotation.x = 0;
    emp.mesh.rightKnee.rotation.x = 0;
    if (emp.role === 'kebersihan') {
      const sweep = Math.sin(emp.animTime * 7.5) * 0.45;
      emp.mesh.rightArm.rotation.x = -0.78;
      emp.mesh.rightArm.rotation.z = sweep * 0.6;
      emp.mesh.rightElbow.rotation.x = -0.45;
      emp.mesh.leftArm.rotation.x = -0.72;
      emp.mesh.leftArm.rotation.z = sweep * 0.4;
      emp.mesh.leftElbow.rotation.x = -0.4;
      emp.mesh.body.position.y = 0.76;
    } else if (emp.carryTray?.visible) {
      const dip = Math.sin(emp.animTime * 6.0) * 0.08;
      emp.mesh.rightArm.rotation.z = 0;
      emp.mesh.leftArm.rotation.z = 0;
      emp.mesh.rightArm.rotation.x = -0.82 + dip;
      emp.mesh.leftArm.rotation.x = -0.82 + dip;
      emp.mesh.rightElbow.rotation.x = -0.58;
      emp.mesh.leftElbow.rotation.x = -0.58;
      emp.mesh.body.position.y = 0.77;
    } else {
      emp.mesh.rightArm.rotation.z = 0;
      emp.mesh.leftArm.rotation.z = 0;
      emp.mesh.rightArm.rotation.x = -0.82 + Math.sin(emp.animTime * 10) * 0.25;
      emp.mesh.rightElbow.rotation.x = -0.58 + Math.cos(emp.animTime * 10) * 0.16;
      emp.mesh.leftArm.rotation.x = -0.58 + Math.cos(emp.animTime * 8) * 0.18;
      emp.mesh.leftElbow.rotation.x = -0.48;
      emp.mesh.body.position.y = 0.77 + Math.sin(emp.animTime * 8) * 0.012;
    }
  }

  _poseCookIdle(emp) {
    emp.mesh.body.position.y = 0.78 + Math.sin(emp.animTime * 3) * 0.014;
    emp.mesh.leftLeg.rotation.x = 0;
    emp.mesh.rightLeg.rotation.x = 0;
    emp.mesh.leftKnee.rotation.x = 0;
    emp.mesh.rightKnee.rotation.x = 0;
    emp.mesh.rightArm.rotation.x = -0.62 + Math.sin(emp.animTime * 3.8) * 0.14;
    emp.mesh.rightElbow.rotation.x = -0.52;
    emp.mesh.leftArm.rotation.x = -0.22;
    emp.mesh.leftElbow.rotation.x = -0.35;
  }

  _poseIdle(emp) {
    emp.mesh.body.position.y = 0.78 + Math.sin(emp.animTime * 2.2) * 0.01;
    emp.mesh.leftLeg.rotation.x = 0;
    emp.mesh.rightLeg.rotation.x = 0;
    emp.mesh.leftKnee.rotation.x = 0;
    emp.mesh.rightKnee.rotation.x = 0;
    emp.mesh.leftArm.rotation.x = 0;
    emp.mesh.rightArm.rotation.x = 0;
    emp.mesh.leftArm.rotation.z = 0;
    emp.mesh.rightArm.rotation.z = 0;
    emp.mesh.leftElbow.rotation.x = -0.15;
    emp.mesh.rightElbow.rotation.x = -0.15;
  }

  serialize() {
    return this.employees.map((e) => ({
      role: e.role,
      level: e.level,
      stamina: Math.round(e.stamina),
    }));
  }
}
