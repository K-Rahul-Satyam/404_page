import * as THREE from 'three';
import { ARENA_RADIUS } from './battlefield.js';

export class ParticleSystem {
  constructor(scene) {
    this.root = new THREE.Group();
    scene.add(this.root);
    this.bursts = [];
  }

  spawn(pos, colorHex, count = 14, speed = 5.5) {
    const positions = new Float32Array(count * 3);
    const vels = [];
    for (let i = 0; i < count; i++) {
      positions[i * 3] = pos.x;
      positions[i * 3 + 1] = pos.y;
      positions[i * 3 + 2] = pos.z;
      vels.push(
        new THREE.Vector3(
          (Math.random() - 0.5) * speed * 2,
          Math.random() * speed,
          (Math.random() - 0.5) * speed * 2
        )
      );
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: colorHex,
      size: 0.12,
      transparent: true,
      opacity: 1
    });
    const points = new THREE.Points(geo, mat);
    this.root.add(points);
    this.bursts.push({ points, vels, life: 0.6, maxLife: 0.6 });
  }

  update(dt) {
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.root.remove(b.points);
        b.points.geometry.dispose();
        b.points.material.dispose();
        this.bursts.splice(i, 1);
        continue;
      }
      const posAttr = b.points.geometry.attributes.position;
      for (let j = 0; j < b.vels.length; j++) {
        posAttr.setXYZ(
          j,
          posAttr.getX(j) + b.vels[j].x * dt,
          posAttr.getY(j) + b.vels[j].y * dt,
          posAttr.getZ(j) + b.vels[j].z * dt
        );
      }
      posAttr.needsUpdate = true;
      b.points.material.opacity = b.life / b.maxLife;
    }
  }

  clear() {
    this.bursts.forEach((b) => {
      this.root.remove(b.points);
      b.points.geometry.dispose();
      b.points.material.dispose();
    });
    this.bursts = [];
  }
}

export class PlayerCharacter {
  constructor(scene) {
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);

    this.hp = 100;
    this.maxHp = 100;
    this.speed = 8.2;
    this.vel = new THREE.Vector3();
    this.dodgeTimer = 0;
    this.dodgeDuration = 0.24;
    this.dodgeCooldown = 0;
    this.attackCooldown = 0;
    this.attackRecoil = 0;
    this.invulnTimer = 0;
    this.dodgeDir = new THREE.Vector3(0, 0, -1);

    this._buildMesh();
  }

  _buildMesh() {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x4b5e64,
      emissive: 0x102818,
      emissiveIntensity: 0.45,
      roughness: 0.38,
      metalness: 0.32
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0xc8d8dc,
      emissive: 0x1a3324,
      emissiveIntensity: 0.3,
      roughness: 0.35,
      metalness: 0.28
    });
    const glowMat = new THREE.MeshBasicMaterial({ color: 0x6bff8b });

    // Sleek tapered armored torso
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.2, 0.88, 6), bodyMat);
    torso.position.y = 0.88;
    torso.castShadow = true;

    const chestCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), glowMat);
    chestCore.position.set(0, 1.0, -0.24);

    // Sculpted helmet + wrap-around visor
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.38, 6), trimMat);
    head.position.y = 1.54;
    head.castShadow = true;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.09, 0.14), glowMat);
    visor.position.set(0, 1.55, -0.17);

    // Swept-back cyber wing-blades
    const wingGeo = new THREE.BoxGeometry(0.1, 0.58, 0.24);
    const leftWing = new THREE.Mesh(wingGeo, trimMat);
    leftWing.position.set(-0.44, 1.15, 0.14);
    leftWing.rotation.set(0.25, 0.2, 0.38);
    const rightWing = new THREE.Mesh(wingGeo, trimMat);
    rightWing.position.set(0.44, 1.15, 0.14);
    rightWing.rotation.set(0.25, -0.2, -0.38);

    // Glowing blade edges
    const edgeGeo = new THREE.BoxGeometry(0.03, 0.54, 0.05);
    const leftEdge = new THREE.Mesh(edgeGeo, glowMat);
    leftEdge.position.set(-0.48, 1.15, 0.04);
    leftEdge.rotation.copy(leftWing.rotation);
    const rightEdge = new THREE.Mesh(edgeGeo, glowMat);
    rightEdge.position.set(0.48, 1.15, 0.04);
    rightEdge.rotation.copy(rightWing.rotation);

    this.hoverRing = new THREE.Mesh(
      new THREE.RingGeometry(0.48, 0.58, 28),
      new THREE.MeshBasicMaterial({ color: 0x5cff7a, transparent: true, opacity: 0.6, side: THREE.DoubleSide })
    );
    this.hoverRing.rotation.x = -Math.PI / 2;
    this.hoverRing.position.y = 0.04;

    this.coreGlow = new THREE.PointLight(0x5cff7a, 1.35, 5.2);
    this.coreGlow.position.y = 1.05;

    this.meshBody = new THREE.Group();
    this.meshBody.add(torso, chestCore, head, visor, leftWing, rightWing, leftEdge, rightEdge);
    this.group.add(this.meshBody, this.hoverRing, this.coreGlow);
  }

  reset() {
    this.hp = this.maxHp;
    this.vel.set(0, 0, 0);
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.attackCooldown = 0;
    this.attackRecoil = 0;
    this.invulnTimer = 0;
    this.group.position.set(0, 0, 5.5);
    this.group.rotation.set(0, 0, 0);
    this.meshBody.rotation.set(0, 0, 0);
  }

  show() {
    this.group.visible = true;
  }

  hide() {
    this.group.visible = false;
  }

  triggerAttackFeedback() {
    this.attackRecoil = 0.14;
  }

  triggerDodge(moveVec) {
    if (this.dodgeCooldown > 0 || this.dodgeTimer > 0) return false;
    this.dodgeTimer = this.dodgeDuration;
    this.dodgeCooldown = 0.72;
    this.invulnTimer = 0.38;
    if (moveVec.lengthSq() > 0.01) {
      this.dodgeDir.copy(moveVec).normalize();
    } else {
      this.dodgeDir.set(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.group.rotation.y);
    }
    return true;
  }

  takeDamage(amount) {
    if (this.invulnTimer > 0) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.invulnTimer = 0.65;
    return true;
  }

  update(dt, elapsed, moveInput, aimPoint) {
    if (this.dodgeCooldown > 0) this.dodgeCooldown -= dt;
    if (this.attackCooldown > 0) this.attackCooldown -= dt;
    if (this.attackRecoil > 0) this.attackRecoil = Math.max(0, this.attackRecoil - dt);
    if (this.invulnTimer > 0) this.invulnTimer -= dt;

    if (this.dodgeTimer > 0) {
      this.dodgeTimer -= dt;
      const dodgeProgress = 1 - this.dodgeTimer / this.dodgeDuration;
      this.group.position.addScaledVector(this.dodgeDir, 20.5 * dt);
      // 360-degree roll & ring flare during dodge
      this.meshBody.rotation.z = dodgeProgress * Math.PI * 2;
      this.hoverRing.material.color.setHex(0xffcf7b);
      this.hoverRing.scale.setScalar(1.35);
    } else {
      this.meshBody.rotation.z *= 0.78;
      this.hoverRing.material.color.setHex(0x5cff7a);
      this.hoverRing.scale.setScalar(1 + Math.sin(elapsed * 4) * 0.05);

      const targetVel = new THREE.Vector3();
      if (moveInput.lengthSq() > 0.001) {
        targetVel.copy(moveInput).normalize().multiplyScalar(this.speed);
      }
      // Snappy arcade acceleration/deceleration
      this.vel.lerp(targetVel, Math.min(1, dt * 16));
      this.group.position.addScaledVector(this.vel, dt);

      const speedRatio = this.vel.length() / this.speed;
      this.meshBody.position.y = speedRatio > 0.1
        ? Math.abs(Math.sin(elapsed * 14)) * 0.09
        : Math.sin(elapsed * 3) * 0.05;
      // Subtle forward lean + attack kickback
      this.meshBody.rotation.x = -speedRatio * 0.14 + this.attackRecoil * 1.1;
    }

    // Clamp inside arena
    const dist = Math.hypot(this.group.position.x, this.group.position.z);
    if (dist > ARENA_RADIUS - 0.7) {
      const scale = (ARENA_RADIUS - 0.7) / dist;
      this.group.position.x *= scale;
      this.group.position.z *= scale;
    }

    if (aimPoint) {
      const dx = aimPoint.x - this.group.position.x;
      const dz = aimPoint.z - this.group.position.z;
      this.group.rotation.y = Math.atan2(-dx, -dz);
    }

    this.meshBody.visible = this.invulnTimer > 0 && this.dodgeTimer <= 0
      ? Math.floor(elapsed * 24) % 2 === 0
      : true;
  }
}

export class BossEntity {
  constructor(scene, particles) {
    this.scene = scene;
    this.particles = particles;
    this.group = new THREE.Group();
    this.group.visible = false;
    scene.add(this.group);

    this.hp = 100;
    this.maxHp = 100;
    this.hitFlash = 0;
    this.hitRecoil = 0;
    this.state = 'IDLE';
    this.stateTimer = 0.15;
    this.attackIndex = 0;
    this.orbitShards = [];
    this.shockwaves = [];
    this.shockwaveGeo = new THREE.RingGeometry(0.6, 1.0, 36);
    this.lockedAimDir = new THREE.Vector3(0, 0, 1);

    this._buildMesh();
  }

  _buildMesh() {
    const darkMetal = new THREE.MeshStandardMaterial({
      color: 0x3b4850,
      emissive: 0x240909,
      emissiveIntensity: 0.35,
      roughness: 0.42,
      metalness: 0.35
    });
    const armorMat = new THREE.MeshStandardMaterial({
      color: 0xc5d6db,
      emissive: 0x182226,
      emissiveIntensity: 0.25,
      roughness: 0.4,
      metalness: 0.24
    });
    const visorMat = new THREE.MeshBasicMaterial({ color: 0xa6f9ff });
    const redGlowMat = new THREE.MeshBasicMaterial({ color: 0xff3b3b });
    const redWire = new THREE.MeshBasicMaterial({
      color: 0xe03c3c,
      wireframe: true
    });

    // Towering corrupted colossus core & shell
    this.core = new THREE.Mesh(new THREE.OctahedronGeometry(0.68, 1), redGlowMat);
    this.core.position.set(0, 0.45, 0.25);

    this.shell = new THREE.Mesh(new THREE.IcosahedronGeometry(1.45, 0), redWire);
    this.shell.position.set(0, 0.45, 0);

    // Armored torso + spiked chest plates
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.58, 1.95, 6), darkMetal);
    chest.position.set(0, 0.45, -0.05);
    chest.castShadow = true;
    const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.05, 0.42), armorMat);
    chestPlate.position.set(0, 0.62, 0.46);
    chestPlate.castShadow = true;

    // Massive spiked shoulder pauldrons + crimson vents
    const pauldronGeo = new THREE.BoxGeometry(1.1, 1.0, 1.25);
    const leftShoulder = new THREE.Mesh(pauldronGeo, armorMat);
    leftShoulder.position.set(-1.35, 1.15, 0);
    leftShoulder.rotation.z = 0.32;
    leftShoulder.castShadow = true;
    const rightShoulder = new THREE.Mesh(pauldronGeo, armorMat);
    rightShoulder.position.set(1.35, 1.15, 0);
    rightShoulder.rotation.z = -0.32;
    rightShoulder.castShadow = true;

    const ventGeo = new THREE.BoxGeometry(0.75, 0.14, 0.22);
    const leftVent = new THREE.Mesh(ventGeo, redGlowMat);
    leftVent.position.set(-1.35, 1.4, 0.56);
    leftVent.rotation.z = 0.32;
    const rightVent = new THREE.Mesh(ventGeo, redGlowMat);
    rightVent.position.set(1.35, 1.4, 0.56);
    rightVent.rotation.z = -0.32;

    // Flanking heavy claw/arm silhouettes
    const armGeo = new THREE.BoxGeometry(0.45, 1.35, 0.55);
    const leftArm = new THREE.Mesh(armGeo, darkMetal);
    leftArm.position.set(-1.55, 0.15, 0.2);
    leftArm.rotation.z = -0.15;
    const rightArm = new THREE.Mesh(armGeo, darkMetal);
    rightArm.position.set(1.55, 0.15, 0.2);
    rightArm.rotation.z = 0.15;

    // Swept armored head + horns + glowing optic slit
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.66, 1.48), armorMat);
    head.position.set(0, 1.72, 0.42);
    head.rotation.x = 0.2;
    head.castShadow = true;
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.15, 0.48), visorMat);
    optic.position.set(0, 1.74, 0.96);

    const hornGeo = new THREE.ConeGeometry(0.14, 0.85, 4);
    const leftHorn = new THREE.Mesh(hornGeo, darkMetal);
    leftHorn.position.set(-0.36, 2.2, 0.05);
    leftHorn.rotation.set(-0.45, 0, 0.28);
    const rightHorn = new THREE.Mesh(hornGeo, darkMetal);
    rightHorn.position.set(0.36, 2.2, 0.05);
    rightHorn.rotation.set(-0.45, 0, -0.28);

    // Rotating back circuit halo
    this.circuitRing = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.05, 8, 28), darkMetal);
    this.circuitRing.position.set(0, 0.55, -0.3);

    for (let i = 0; i < 8; i++) {
      const shardMat = darkMetal.clone();
      const shard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.56, 0.18), shardMat);
      const a = (i / 8) * Math.PI * 2;
      shard.position.set(Math.cos(a) * 2.15, 0.45 + Math.sin(a * 2) * 0.4, Math.sin(a) * 2.15);
      this.group.add(shard);
      this.orbitShards.push({ mesh: shard, angle: a, mat: shardMat });
    }

    // Menacing red ground aura
    const aura = new THREE.Mesh(
      new THREE.RingGeometry(1.3, 1.65, 36),
      new THREE.MeshBasicMaterial({ color: 0xe03c3c, transparent: true, opacity: 0.35, side: THREE.DoubleSide })
    );
    aura.rotation.x = -Math.PI / 2;
    aura.position.y = -1.9;

    // Ground telegraph ring (for Shockwave)
    this.telegraphRing = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.45, 40),
      new THREE.MeshBasicMaterial({ color: 0xffcf7b, transparent: true, opacity: 0, side: THREE.DoubleSide })
    );
    this.telegraphRing.rotation.x = -Math.PI / 2;
    this.telegraphRing.position.y = -1.88;

    // Laser sight telegraph line (for Digital Projectile)
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 1.0, 0),
      new THREE.Vector3(0, 1.0, 14)
    ]);
    this.aimLine = new THREE.Line(
      lineGeo,
      new THREE.LineBasicMaterial({ color: 0xff4444, transparent: true, opacity: 0 })
    );
    this.scene.add(this.aimLine);

    this.bossLight = new THREE.PointLight(0xe03c3c, 3.2, 14);
    this.bossLight.position.set(0, 0.7, 0.6);

    this.group.add(
      this.core,
      this.shell,
      chest,
      chestPlate,
      leftShoulder,
      rightShoulder,
      leftVent,
      rightVent,
      leftArm,
      rightArm,
      head,
      optic,
      leftHorn,
      rightHorn,
      this.circuitRing,
      aura,
      this.telegraphRing,
      this.bossLight
    );
  }

  reset() {
    this.hp = this.maxHp;
    this.hitFlash = 0;
    this.hitRecoil = 0;
    this.state = 'IDLE';
    this.stateTimer = 0.15;
    this.attackIndex = 0;
    this.group.position.set(0, 2.0, -4.5);
    this.telegraphRing.material.opacity = 0;
    this.aimLine.material.opacity = 0;
    this.clearShockwaves();
  }

  show() {
    this.group.visible = true;
  }

  hide() {
    this.group.visible = false;
    this.aimLine.material.opacity = 0;
  }

  takeDamage(amount) {
    this.hp = Math.max(0, this.hp - amount);
    this.hitFlash = 0.14;
    this.hitRecoil = 0.18;
    this.particles.spawn(this.group.position, 0xffcf7b, 12, 5.0);
    if (this.hp <= 0) {
      this.particles.spawn(this.group.position, 0xe03c3c, 60, 9.0);
      this.particles.spawn(this.group.position, 0x5cff7a, 40, 7.0);
      this.clearShockwaves();
      this.hide();
    }
  }

  clearShockwaves() {
    this.shockwaves.forEach((s) => {
      this.scene.remove(s.mesh);
      if (s.mats) s.mats.forEach((m) => m.dispose());
    });
    this.shockwaves = [];
  }

  _spawnShockwave() {
    const group = new THREE.Group();
    const flatMat = new THREE.MeshBasicMaterial({ color: 0xff2424, transparent: true, opacity: 0.95, side: THREE.DoubleSide });
    const flatRing = new THREE.Mesh(this.shockwaveGeo, flatMat);
    flatRing.rotation.x = -Math.PI / 2;

    const wallMat = new THREE.MeshBasicMaterial({ color: 0xff8a5c, transparent: true, opacity: 0.75 });
    const wallRing = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.08, 8, 36), wallMat);
    wallRing.rotation.x = Math.PI / 2;
    wallRing.position.y = 0.25;

    group.add(flatRing, wallRing);
    group.position.set(this.group.position.x, 0.08, this.group.position.z);
    this.scene.add(group);
    this.shockwaves.push({ mesh: group, mats: [flatMat, wallMat], radius: 0.8, speed: 9.4, hitPlayer: false });
  }

  update(dt, elapsed, player, spawnBossBullet, onPlayerHit) {
    if (!this.group.visible || this.hp <= 0) return;

    const pattern = this.attackIndex % 3;

    // Hover & hit reaction recoil
    this.group.position.y = 1.85 + Math.sin(elapsed * 2.4) * 0.2;
    this.shell.rotation.y += dt * 1.1;
    this.shell.rotation.x += dt * 0.6;
    this.circuitRing.rotation.x = Math.sin(elapsed) * 0.5;
    this.circuitRing.rotation.y += dt * 0.9;

    if (this.hitRecoil > 0) {
      this.hitRecoil = Math.max(0, this.hitRecoil - dt);
      const s = 1 + this.hitRecoil * 1.1;
      this.shell.scale.setScalar(s);
    } else {
      this.shell.scale.setScalar(1);
    }

    const chargingBurst = this.state === 'CHARGE' && pattern === 2;
    const shardRadius = chargingBurst ? 2.25 : 1.75;
    this.orbitShards.forEach((s, i) => {
      s.angle += dt * (chargingBurst ? 3.8 : 1.6);
      s.mesh.position.set(
        Math.cos(s.angle) * shardRadius,
        Math.sin(elapsed * 2 + i) * 0.35,
        Math.sin(s.angle) * shardRadius
      );
      s.mesh.lookAt(0, 0, 0);
      s.mat.emissive.setHex(chargingBurst ? 0xe03c3c : 0x000000);
      s.mat.emissiveIntensity = chargingBurst ? 0.9 : 0;
    });

    if (this.hitFlash > 0) {
      this.hitFlash -= dt;
      this.core.material.color.setHex(0xffffff);
    } else {
      this.core.material.color.setHex(this.state === 'CHARGE' ? 0xffcf7b : 0xff3b3b);
    }

    // Attack State Machine
    this.stateTimer -= dt;
    if (this.state === 'IDLE') {
      this.telegraphRing.material.opacity = 0;
      this.aimLine.material.opacity = 0;
      if (this.stateTimer <= 0) {
        this.state = 'CHARGE';
        this.stateTimer = 0.72;
      }
    } else if (this.state === 'CHARGE') {
      if (pattern === 0) {
        // Pattern 0 Telegraph: Aimed laser line locks on 0.18s before firing
        if (this.stateTimer > 0.18) {
          this.lockedAimDir.subVectors(player.group.position, this.group.position);
          this.lockedAimDir.y = 0;
          this.lockedAimDir.normalize();
        }
        const start = this.group.position.clone().setY(1.0);
        const end = start.clone().addScaledVector(this.lockedAimDir, 15);
        this.aimLine.geometry.setFromPoints([start, end]);
        this.aimLine.material.opacity = 0.75;
      } else if (pattern === 1) {
        // Pattern 1 Telegraph: Expanding/pulsing shockwave warning ring
        this.telegraphRing.material.opacity = 0.85;
        const pulse = 1 + Math.sin(elapsed * 28) * 0.22;
        this.telegraphRing.scale.set(pulse, pulse, 1);
      }

      if (this.stateTimer <= 0) {
        this.telegraphRing.material.opacity = 0;
        this.aimLine.material.opacity = 0;
        this.attackIndex++;

        if (pattern === 0) {
          // Attack 1: Digital Projectile
          spawnBossBullet(this.group.position.clone().setY(1.0), this.lockedAimDir, 13.5);
          if (this.hp <= 50) {
            // Enraged 2nd slightly angled bolt below 50% HP
            const spread = this.lockedAimDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.18);
            spawnBossBullet(this.group.position.clone().setY(1.0), spread, 12.5);
          }
        } else if (pattern === 1) {
          // Attack 2: Glitch Shockwave
          this._spawnShockwave();
        } else {
          // Attack 3: Fragment Burst
          const count = this.hp <= 50 ? 10 : 8;
          for (let i = 0; i < count; i++) {
            const a = (i / count) * Math.PI * 2 + elapsed * 0.3;
            const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
            spawnBossBullet(this.group.position.clone().setY(1.0), dir, 8.6);
          }
        }

        if (this.attackIndex % 2 === 0) {
          this.particles.spawn(this.group.position, 0xe03c3c, 16, 4);
          const angle = Math.random() * Math.PI * 2;
          const dist = 3.5 + Math.random() * 3.5;
          this.group.position.x = Math.cos(angle) * dist;
          this.group.position.z = Math.sin(angle) * dist;
          this.particles.spawn(this.group.position, 0xe03c3c, 16, 4);
        }

        this.state = 'IDLE';
        this.stateTimer = this.hp <= 50 ? 0.65 : 0.85;
      }
    }

    // Active Shockwave Collision
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.radius += sw.speed * dt;
      sw.mesh.scale.setScalar(sw.radius);
      const alpha = Math.max(0, 1 - sw.radius / 13);
      if (sw.mats) sw.mats.forEach((m) => { m.opacity = alpha; });

      const distToPlayer = Math.hypot(
        player.group.position.x - sw.mesh.position.x,
        player.group.position.z - sw.mesh.position.z
      );
      if (!sw.hitPlayer && Math.abs(distToPlayer - sw.radius) < 0.65) {
        sw.hitPlayer = true;
        if (player.takeDamage(16)) {
          this.particles.spawn(player.group.position.clone().setY(1), 0xff2a2a, 20, 5.5);
          if (onPlayerHit) onPlayerHit();
        }
      }

      if (sw.radius > 13) {
        this.scene.remove(sw.mesh);
        if (sw.mats) sw.mats.forEach((m) => m.dispose());
        this.shockwaves.splice(i, 1);
      }
    }
  }
}

export class ProjectileSystem {
  constructor(scene, particles) {
    this.scene = scene;
    this.particles = particles;
    this.bullets = [];
    this.impactRings = [];

    // Reuse shared geometries & materials for glorified, high-energy plasma lances
    this.playerCoreGeo = new THREE.CylinderGeometry(0.14, 0.24, 1.15, 8);
    this.playerCoreGeo.rotateX(Math.PI / 2);
    this.playerCoreMat = new THREE.MeshBasicMaterial({ color: 0xbaffc9 });
    this.playerHaloGeo = new THREE.TorusGeometry(0.42, 0.06, 6, 18);
    this.playerHaloMat = new THREE.MeshBasicMaterial({ color: 0x5cff7a, transparent: true, opacity: 0.9 });

    this.bossCoreGeo = new THREE.OctahedronGeometry(0.42, 0);
    this.bossCoreMat = new THREE.MeshBasicMaterial({ color: 0xff2e2e });
    this.bossHaloGeo = new THREE.IcosahedronGeometry(0.62, 0);
    this.bossHaloMat = new THREE.MeshBasicMaterial({ color: 0xffcf7b, wireframe: true, transparent: true, opacity: 0.88 });

    this.impactGeo = new THREE.RingGeometry(0.3, 0.55, 24);
  }

  spawn(origin, dir, speed, isPlayer) {
    const group = new THREE.Group();
    const core = new THREE.Mesh(
      isPlayer ? this.playerCoreGeo : this.bossCoreGeo,
      isPlayer ? this.playerCoreMat : this.bossCoreMat
    );
    const halo = new THREE.Mesh(
      isPlayer ? this.playerHaloGeo : this.bossHaloGeo,
      isPlayer ? this.playerHaloMat : this.bossHaloMat
    );
    group.add(core, halo);
    group.position.copy(origin);
    group.lookAt(origin.clone().add(dir));
    this.scene.add(group);
    this.bullets.push({
      mesh: group,
      halo,
      vel: dir.clone().multiplyScalar(speed),
      isPlayer,
      life: 2.5,
      trailTimer: 0
    });
  }

  _spawnImpactRing(pos, colorHex) {
    const mat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.95, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(this.impactGeo, mat);
    mesh.position.copy(pos);
    mesh.lookAt(pos.x, pos.y + 5, pos.z + 5);
    this.scene.add(mesh);
    this.impactRings.push({ mesh, mat, life: 0.28, maxLife: 0.28 });
  }

  update(dt, player, boss, onBossHit, onPlayerHit) {
    for (let i = this.impactRings.length - 1; i >= 0; i--) {
      const r = this.impactRings[i];
      r.life -= dt;
      const p = 1 - r.life / r.maxLife;
      r.mesh.scale.setScalar(1 + p * 4.5);
      r.mat.opacity = Math.max(0, r.life / r.maxLife);
      if (r.life <= 0) {
        this.scene.remove(r.mesh);
        r.mat.dispose();
        this.impactRings.splice(i, 1);
      }
    }

    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life -= dt;
      b.mesh.position.addScaledVector(b.vel, dt);
      b.halo.rotation.z += dt * 12;
      b.halo.rotation.x += dt * 8;

      // Subtle trailing energy wake
      b.trailTimer += dt;
      if (b.trailTimer >= 0.05) {
        b.trailTimer = 0;
        this.particles.spawn(b.mesh.position, b.isPlayer ? 0x5cff7a : 0xff3b3b, 2, 1.5);
      }

      let remove = b.life <= 0;
      if (b.isPlayer && boss.group.visible && boss.hp > 0) {
        const dx = b.mesh.position.x - boss.group.position.x;
        const dz = b.mesh.position.z - boss.group.position.z;
        if (Math.hypot(dx, dz) < 1.55) {
          boss.takeDamage(10);
          this.particles.spawn(b.mesh.position, 0x9dffb0, 26, 7.5);
          this._spawnImpactRing(b.mesh.position, 0x5cff7a);
          onBossHit();
          remove = true;
        }
      } else if (!b.isPlayer && player.group.visible) {
        const dx = b.mesh.position.x - player.group.position.x;
        const dz = b.mesh.position.z - player.group.position.z;
        if (Math.hypot(dx, dz) < 0.8) {
          if (player.takeDamage(14)) {
            this.particles.spawn(player.group.position.clone().setY(1), 0xff2e2e, 24, 6.5);
            this._spawnImpactRing(player.group.position.clone().setY(1), 0xff2e2e);
            onPlayerHit();
          }
          remove = true;
        }
      }

      if (remove) {
        this.scene.remove(b.mesh);
        this.bullets.splice(i, 1);
      }
    }
  }

  clear() {
    this.bullets.forEach((b) => {
      this.scene.remove(b.mesh);
    });
    this.bullets = [];
    this.impactRings.forEach((r) => {
      this.scene.remove(r.mesh);
      r.mat.dispose();
    });
    this.impactRings = [];
  }
}
