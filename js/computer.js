import * as THREE from 'three';

function createAgedPlasticTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#d4cab6';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 4500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 185 + Math.floor(Math.random() * 35);
    ctx.fillStyle = `rgba(${v}, ${v - 8}, ${v - 20}, 0.14)`;
    ctx.fillRect(x, y, 2, 2);
  }
  const grad = ctx.createRadialGradient(128, 128, 40, 128, 128, 150);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(70,62,48,0.2)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

export class RetroComputerScene {
  constructor(scene, camera, options = {}) {
    this.scene = scene;
    this.camera = camera;
    this.isLowPower = Boolean(options.isLowPower);
    this.onTypeChar = options.onTypeChar || null;
    this.onCrack = options.onCrack || null;
    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.elapsed = 0;
    this.duration = 12.2;
    this.finished = false;
    this.destructionStarted = false;
    this.lastScreenDraw = -1;
    this.lastTypedChars = 0;
    this.crackIndex = 0;

    this.pieces = [];
    this.keyMatrices = [];
    this.shatterData = [];

    this._initLights();
    this._initDust();
    this._initScreenTexture();
    this._buildComputer();
    this._buildDestructionFX();
  }

  _initLights() {
    this.ambient = new THREE.AmbientLight(0x1b1f1a, 0.65);

    this.keyLight = new THREE.DirectionalLight(0xfff0d4, 2.3);
    this.keyLight.position.set(4.5, 6.5, 5.5);
    this.keyLight.castShadow = true;

    this.rimLight = new THREE.DirectionalLight(0x4b755b, 1.35);
    this.rimLight.position.set(-5.5, 3.2, -4.5);

    this.screenLight = new THREE.PointLight(0x5cff7a, 0, 7.5);
    this.screenLight.position.set(0, 0.55, 1.4);

    this.redFlashLight = new THREE.PointLight(0xe03c3c, 0, 12);
    this.redFlashLight.position.set(0, 1.1, 1.6);

    // High-energy arc flash on initial physical rupture
    this.arcFlashLight = new THREE.PointLight(0xffe6b3, 0, 16);
    this.arcFlashLight.position.set(0, 0.65, 0.6);

    this.root.add(
      this.ambient,
      this.keyLight,
      this.rimLight,
      this.screenLight,
      this.redFlashLight,
      this.arcFlashLight
    );
  }

  _initDust() {
    const count = this.isLowPower ? 100 : 220;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 15;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 9;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 13;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xd6ccb8,
      size: 0.032,
      transparent: true,
      opacity: 0.42
    });
    this.dust = new THREE.Points(geo, mat);
    this.root.add(this.dust);
  }

  _initScreenTexture() {
    this.screenCanvas = document.createElement('canvas');
    this.screenCanvas.width = 512;
    this.screenCanvas.height = 384;
    this.sctx = this.screenCanvas.getContext('2d');
    this.screenTexture = new THREE.CanvasTexture(this.screenCanvas);
    this.screenTexture.minFilter = THREE.LinearFilter;
    this.screenTexture.magFilter = THREE.LinearFilter;
  }

  _registerPiece(mesh, vel, rotVel, delay = 0, drag = 0.85, gravity = -0.35) {
    this.pieces.push({
      mesh,
      vel: vel.clone(),
      rotVel: rotVel.clone(),
      delay,
      drag,
      gravity
    });
  }

  _buildComputer() {
    this.rig = new THREE.Group();
    this.root.add(this.rig);

    const plasticTex = createAgedPlasticTexture();
    const beigeMat = new THREE.MeshStandardMaterial({
      map: plasticTex,
      roughness: 0.66,
      metalness: 0.06
    });
    const darkBezelMat = new THREE.MeshStandardMaterial({
      color: 0x24231e,
      roughness: 0.72,
      metalness: 0.12
    });
    const pcbMat = new THREE.MeshStandardMaterial({
      color: 0x164a24,
      roughness: 0.48,
      metalness: 0.35
    });
    const copperMat = new THREE.MeshStandardMaterial({
      color: 0xb87333,
      roughness: 0.38,
      metalness: 0.85
    });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x8e9399,
      roughness: 0.32,
      metalness: 0.88
    });
    const chipMat = new THREE.MeshStandardMaterial({
      color: 0x18181a,
      roughness: 0.55,
      metalness: 0.2
    });
    const cableMat = new THREE.MeshStandardMaterial({
      color: 0x1b1c18,
      roughness: 0.85
    });

    // 1. Pre-separated monitor casing panels (staggered outward momentum)
    const panels = [
      { size: [2.52, 0.22, 1.52], pos: [0, 1.48, 0], vel: [0.25, 3.2, -0.7], rot: [1.9, 0.6, -1.1], delay: 0.06 },
      { size: [2.52, 0.26, 1.52], pos: [0, -0.26, 0], vel: [-0.35, -2.5, 0.6], rot: [-1.4, -0.5, 0.9], delay: 0.08 },
      { size: [0.22, 1.52, 1.52], pos: [-1.14, 0.61, 0], vel: [-3.8, 0.8, 0.5], rot: [0.8, -2.1, 1.4], delay: 0.05 },
      { size: [0.22, 1.52, 1.52], pos: [1.14, 0.61, 0], vel: [3.8, 0.6, -0.6], rot: [-0.9, 2.0, -1.3], delay: 0.05 },
      { size: [1.58, 1.24, 0.92], pos: [0, 0.61, -1.18], vel: [0.15, 0.7, -4.1], rot: [1.0, 1.1, -0.5], delay: 0.1 }
    ];

    panels.forEach((p) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(...p.size), beigeMat);
      m.position.set(...p.pos);
      m.castShadow = true;
      m.receiveShadow = true;
      this.rig.add(m);
      this._registerPiece(m, new THREE.Vector3(...p.vel), new THREE.Vector3(...p.rot), p.delay, 0.9, -0.25);
    });

    // Front bezel split into 4 separate strips so it fractures believably
    const bezelStrips = [
      { size: [2.06, 0.14, 0.14], pos: [0, 1.3, 0.68], vel: [0.1, 2.8, 2.4], rot: [2.2, 0.4, -0.6] },
      { size: [2.06, 0.14, 0.14], pos: [0, -0.08, 0.68], vel: [-0.2, -2.4, 2.2], rot: [-2.0, -0.5, 0.7] },
      { size: [0.14, 1.24, 0.14], pos: [-0.96, 0.61, 0.68], vel: [-2.9, 0.4, 2.5], rot: [0.7, -2.2, 1.5] },
      { size: [0.14, 1.24, 0.14], pos: [0.96, 0.61, 0.68], vel: [2.9, -0.3, 2.5], rot: [-0.8, 2.1, -1.4] }
    ];
    bezelStrips.forEach((b) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(...b.size), darkBezelMat);
      m.position.set(...b.pos);
      this.rig.add(m);
      this._registerPiece(m, new THREE.Vector3(...b.vel), new THREE.Vector3(...b.rot), 0.02, 0.75, -0.3);
    });

    // 2. Curved CRT screen (becomes the portal)
    const screenGeo = new THREE.PlaneGeometry(1.88, 1.36, 16, 12);
    const posAttr = screenGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i);
      const y = posAttr.getY(i);
      const bulge = Math.cos((x / 1.0) * 0.65) * Math.cos((y / 0.8) * 0.65) * 0.085;
      posAttr.setZ(i, bulge);
    }
    screenGeo.computeVertexNormals();

    this.screenMat = new THREE.MeshBasicMaterial({ map: this.screenTexture });
    this.screenMesh = new THREE.Mesh(screenGeo, this.screenMat);
    this.screenMesh.position.set(0, 0.61, 0.74);
    this.rig.add(this.screenMesh);

    // 3. Irregular 3D CRT glass shards (burst immediately at t=0 of destruction)
    this.glassShards = [];
    const shardMat = new THREE.MeshStandardMaterial({
      color: 0xa6ffbe,
      emissive: 0x26733b,
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.84,
      roughness: 0.1,
      metalness: 0.35,
      side: THREE.DoubleSide
    });
    for (let i = 0; i < 24; i++) {
      const r = 0.11 + Math.random() * 0.14;
      const shardGeo = new THREE.CylinderGeometry(r, r * 0.35, 0.025, 3);
      const shard = new THREE.Mesh(shardGeo, shardMat);
      const sx = (Math.random() - 0.5) * 1.65;
      const sy = 0.61 + (Math.random() - 0.5) * 1.15;
      shard.position.set(sx, sy, 0.8);
      shard.rotation.set(Math.PI / 2 + (Math.random() - 0.5) * 0.5, Math.random() * Math.PI, Math.random() * Math.PI);
      shard.visible = false;
      this.rig.add(shard);

      const radial = new THREE.Vector3(sx, sy - 0.61, 0.9).normalize();
      const v = new THREE.Vector3(
        radial.x * (2.6 + Math.random() * 3.0),
        radial.y * (2.2 + Math.random() * 2.5) + 0.5,
        2.2 + Math.random() * 3.6
      );
      const rv = new THREE.Vector3(
        (Math.random() - 0.5) * 9,
        (Math.random() - 0.5) * 9,
        (Math.random() - 0.5) * 9
      );
      this.glassShards.push(shard);
      this._registerPiece(shard, v, rv, 0, 0.65, -0.45);
    }

    // 4. Internal CRT electronics (PCB, copper yoke, flyback, capacitors, chips)
    const pcb = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.06, 1.02), pcbMat);
    pcb.position.set(0, 0.22, -0.12);
    this.rig.add(pcb);
    this._registerPiece(pcb, new THREE.Vector3(0.45, -1.4, -1.6), new THREE.Vector3(1.4, 0.9, -1.1), 0.11, 0.9, -0.3);

    const yoke = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.075, 10, 20), copperMat);
    yoke.position.set(0, 0.61, -0.42);
    this.rig.add(yoke);
    this._registerPiece(yoke, new THREE.Vector3(-0.6, 1.6, -2.6), new THREE.Vector3(2.4, -1.8, 1.6), 0.09, 0.85, -0.35);

    const flyback = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.28), darkBezelMat);
    flyback.position.set(-0.45, 0.42, -0.2);
    this.rig.add(flyback);
    this._registerPiece(flyback, new THREE.Vector3(-2.1, 1.8, -1.2), new THREE.Vector3(3.1, 1.5, -2.2), 0.1, 0.85, -0.4);

    for (let i = 0; i < 4; i++) {
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.22, 10), metalMat);
      cap.position.set(-0.3 + i * 0.24, 0.36, -0.05 + (i % 2) * 0.22);
      this.rig.add(cap);
      this._registerPiece(
        cap,
        new THREE.Vector3((Math.random() - 0.5) * 4.2, 2.0 + Math.random() * 2.2, (Math.random() - 0.5) * 2.6),
        new THREE.Vector3(4, 3, 5),
        0.12,
        0.75,
        -0.5
      );
    }

    for (let i = 0; i < 2; i++) {
      const chip = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.05, 0.16), chipMat);
      chip.position.set(0.35, 0.28, -0.25 + i * 0.28);
      this.rig.add(chip);
      this._registerPiece(
        chip,
        new THREE.Vector3(1.8 + i * 0.7, 1.6, 0.6 - i * 1.4),
        new THREE.Vector3(3.5, -2.8, 4.1),
        0.13,
        0.8,
        -0.45
      );
    }

    // 5. Keyboard casing & 56 instanced keys
    const kbCase = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.14, 0.88), beigeMat);
    kbCase.position.set(0, -0.68, 1.45);
    kbCase.rotation.x = 0.08;
    kbCase.castShadow = true;
    this.rig.add(kbCase);
    this._registerPiece(kbCase, new THREE.Vector3(-0.6, -2.6, 2.0), new THREE.Vector3(1.3, -0.9, 1.0), 0.08, 0.9, -0.35);

    const cols = 14;
    const rows = 4;
    this.keyCount = cols * rows;
    const keyGeo = new THREE.BoxGeometry(0.12, 0.07, 0.12);
    const keyMat = new THREE.MeshStandardMaterial({ color: 0xe6decb, roughness: 0.52 });
    this.keysMesh = new THREE.InstancedMesh(keyGeo, keyMat, this.keyCount);
    this.rig.add(this.keysMesh);

    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = -0.96 + c * 0.148;
        const y = -0.58 + (3 - r) * 0.012;
        const z = 1.2 + r * 0.16;
        dummy.position.set(x, y, z);
        dummy.rotation.set(0.08, 0, 0);
        dummy.updateMatrix();
        this.keysMesh.setMatrixAt(idx, dummy.matrix);

        this.keyMatrices.push({
          pos: new THREE.Vector3(x, y, z),
          rot: new THREE.Euler(0.08, 0, 0),
          vel: new THREE.Vector3(
            x * 2.4 + (Math.random() - 0.5) * 2.5,
            2.4 + Math.random() * 3.8,
            1.4 + Math.random() * 2.8
          ),
          rotVel: new THREE.Vector3(
            (Math.random() - 0.5) * 11,
            (Math.random() - 0.5) * 11,
            (Math.random() - 0.5) * 11
          ),
          delay: 0.04 + Math.random() * 0.08
        });
        idx++;
      }
    }
    this.keysMesh.instanceMatrix.needsUpdate = true;

    // 6. Vintage mouse & cables
    const mouseBody = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.14, 0.54), beigeMat);
    mouseBody.position.set(1.55, -0.7, 1.45);
    this.rig.add(mouseBody);
    this._registerPiece(mouseBody, new THREE.Vector3(3.4, -1.4, 2.3), new THREE.Vector3(1.8, 2.4, -1.5), 0.09, 0.85, -0.35);

    const kbCableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.68, 1.02),
      new THREE.Vector3(-0.22, -0.8, 0.5),
      new THREE.Vector3(-0.15, -0.35, -0.45)
    ]);
    const kbCable = new THREE.Mesh(new THREE.TubeGeometry(kbCableCurve, 18, 0.026, 8, false), cableMat);
    this.rig.add(kbCable);
    this._registerPiece(kbCable, new THREE.Vector3(-1.8, -1.9, 0.5), new THREE.Vector3(0.8, 1.5, 1.1), 0.1, 0.9, -0.3);

    const mouseCableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(1.55, -0.7, 1.18),
      new THREE.Vector3(1.45, -0.84, 0.4),
      new THREE.Vector3(0.55, -0.25, -0.75)
    ]);
    const mouseCable = new THREE.Mesh(new THREE.TubeGeometry(mouseCableCurve, 18, 0.021, 8, false), cableMat);
    this.rig.add(mouseCable);
    this._registerPiece(mouseCable, new THREE.Vector3(2.6, -1.7, -0.4), new THREE.Vector3(-1.0, 1.3, 1.6), 0.1, 0.9, -0.3);
  }

  _buildDestructionFX() {
    // Multi-scale irregular jagged plastic chunks along the bezel & casing edges
    const chunkCount = this.isLowPower ? 55 : 115;
    const chunkGeo = new THREE.DodecahedronGeometry(1, 0);
    const chunkMat = new THREE.MeshStandardMaterial({
      color: 0xc9c0ae,
      emissive: 0x164228,
      emissiveIntensity: 0.35,
      roughness: 0.58,
      metalness: 0.1
    });
    this.shatterMesh = new THREE.InstancedMesh(chunkGeo, chunkMat, chunkCount);
    this.shatterMesh.visible = false;
    this.rig.add(this.shatterMesh);

    const dummy = new THREE.Object3D();
    for (let i = 0; i < chunkCount; i++) {
      // Cluster 65% along the diagonal fracture line, 35% around outer monitor rim
      const onDiagonal = i < chunkCount * 0.65;
      const u = (Math.random() - 0.5) * 2.3;
      let cx, cy, cz;
      if (onDiagonal) {
        cx = u + (Math.random() - 0.5) * 0.45;
        cy = 0.61 + u * 0.78 + (Math.random() - 0.5) * 0.45;
        cz = 0.55 + (Math.random() - 0.5) * 0.75;
      } else {
        const angle = Math.random() * Math.PI * 2;
        cx = Math.cos(angle) * (1.05 + Math.random() * 0.3);
        cy = 0.61 + Math.sin(angle) * (0.8 + Math.random() * 0.25);
        cz = 0.4 + (Math.random() - 0.5) * 0.9;
      }

      const sx = 0.035 + Math.random() * 0.16;
      const sy = 0.035 + Math.random() * 0.14;
      const sz = 0.035 + Math.random() * 0.14;

      dummy.position.set(cx, cy, cz);
      dummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      this.shatterMesh.setMatrixAt(i, dummy.matrix);

      // Organic radial burst from the monitor center
      const waveDelay = Math.random() * 0.06;
      const radial = new THREE.Vector3(cx, cy - 0.61, cz - 0.1).normalize();
      const speed = 1.8 + Math.random() * 3.8;

      this.shatterData.push({
        pos: new THREE.Vector3(cx, cy, cz),
        rot: dummy.rotation.clone(),
        scale: new THREE.Vector3(sx, sy, sz),
        vel: radial.multiplyScalar(speed).add(new THREE.Vector3(0, 0.35, 0.8)),
        rotVel: new THREE.Vector3(
          (Math.random() - 0.5) * 7,
          (Math.random() - 0.5) * 7,
          (Math.random() - 0.5) * 7
        ),
        delay: waveDelay
      });
    }
    this.shatterMesh.instanceMatrix.needsUpdate = true;

    // Outer red shockwave ring
    const ringGeo = new THREE.RingGeometry(0.18, 0.36, 48);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xe03c3c,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide
    });
    this.shockwave = new THREE.Mesh(ringGeo, ringMat);
    this.shockwave.position.set(0, 0.61, 0.78);
    this.root.add(this.shockwave);

    // Inner amber-white flash ring
    const innerGeo = new THREE.RingGeometry(0.08, 0.24, 36);
    const innerMat = new THREE.MeshBasicMaterial({
      color: 0xffe0a3,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide
    });
    this.innerShockwave = new THREE.Mesh(innerGeo, innerMat);
    this.innerShockwave.position.set(0, 0.61, 0.8);
    this.root.add(this.innerShockwave);

    // High-velocity sparks
    const sparkCount = this.isLowPower ? 60 : 120;
    const sparkPos = new Float32Array(sparkCount * 3);
    this.sparkVels = [];
    for (let i = 0; i < sparkCount; i++) {
      sparkPos[i * 3] = (Math.random() - 0.5) * 0.4;
      sparkPos[i * 3 + 1] = 0.61 + (Math.random() - 0.5) * 0.4;
      sparkPos[i * 3 + 2] = 0.7;
      this.sparkVels.push(
        new THREE.Vector3(
          (Math.random() - 0.5) * 12,
          (Math.random() - 0.25) * 10,
          (Math.random() - 0.5) * 12
        )
      );
    }
    const sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkMat = new THREE.PointsMaterial({
      color: 0xffcf7b,
      size: 0.065,
      transparent: true,
      opacity: 0
    });
    this.sparkPoints = new THREE.Points(sparkGeo, sparkMat);
    this.root.add(this.sparkPoints);

    // Expanding dust cloud on impact
    const cloudCount = this.isLowPower ? 40 : 85;
    const cloudPos = new Float32Array(cloudCount * 3);
    this.cloudVels = [];
    for (let i = 0; i < cloudCount; i++) {
      cloudPos[i * 3] = (Math.random() - 0.5) * 1.1;
      cloudPos[i * 3 + 1] = 0.4 + (Math.random() - 0.5) * 0.9;
      cloudPos[i * 3 + 2] = 0.3 + (Math.random() - 0.5) * 0.8;
      this.cloudVels.push(
        new THREE.Vector3(
          (Math.random() - 0.5) * 3.8,
          (Math.random() - 0.3) * 2.6,
          (Math.random() - 0.5) * 3.8
        )
      );
    }
    const cloudGeo = new THREE.BufferGeometry();
    cloudGeo.setAttribute('position', new THREE.BufferAttribute(cloudPos, 3));
    const cloudMat = new THREE.PointsMaterial({
      color: 0x9b9585,
      size: 0.14,
      transparent: true,
      opacity: 0
    });
    this.impactDust = new THREE.Points(cloudGeo, cloudMat);
    this.root.add(this.impactDust);
  }

  _drawScreen(t) {
    const ctx = this.sctx;
    const w = 512;
    const h = 384;
    ctx.fillStyle = '#060a06';
    ctx.fillRect(0, 0, w, h);

    if (t < 2.0) {
      this.screenLight.intensity = 0;
      return;
    }

    if (t < 5.2) {
      const bt = t - 2.0;
      if (bt < 0.35) {
        const lineH = Math.max(3, (bt / 0.35) * h);
        ctx.fillStyle = '#8aff9e';
        ctx.fillRect(0, h / 2 - lineH / 2, w, lineH);
        this.screenLight.intensity = 1.9;
        return;
      }

      this.screenLight.intensity = 1.45 + Math.sin(t * 24) * 0.12;
      ctx.fillStyle = '#0b180d';
      ctx.fillRect(0, 0, w, h);

      const lines = [
        'SYSTEM BOOTING...',
        'SEARCHING FOR REQUESTED PAGE...',
        'FILE NOT FOUND.',
        'ERROR CODE: 404.'
      ];
      const totalLineChars = lines.reduce((sum, l) => sum + l.length, 0);
      const charsTotal = Math.min(totalLineChars, Math.floor((bt - 0.35) * 34));
      if (charsTotal > this.lastTypedChars) {
        this.lastTypedChars = charsTotal;
        if (this.onTypeChar) this.onTypeChar();
      }
      let remaining = charsTotal;

      ctx.font = 'bold 21px monospace';
      ctx.fillStyle = '#5cff7a';
      lines.forEach((line, idx) => {
        if (remaining <= 0) return;
        const slice = line.slice(0, remaining);
        remaining -= line.length;
        ctx.fillText(slice, 32, 84 + idx * 42);
      });
    } else if (t < 7.8) {
      const mt = t - 5.2;
      const flicker = Math.sin(t * 8) > -0.35;
      ctx.fillStyle = flicker ? '#190808' : '#090c09';
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 6; i++) {
        if (Math.random() < 0.55) {
          ctx.fillStyle = i % 2 === 0 ? 'rgba(224,60,60,0.42)' : 'rgba(92,255,122,0.28)';
          ctx.fillRect(Math.random() * 60, Math.random() * h, 260 + Math.random() * 200, 4 + Math.random() * 14);
        }
      }

      ctx.font = 'bold 23px monospace';
      ctx.fillStyle = '#ff5454';
      ctx.fillText('CRITICAL SYSTEM FAILURE.', 28, 120);
      ctx.fillStyle = '#ffcf7b';
      ctx.fillText('UNKNOWN ENTITY DETECTED.', 28, 168);

      const crackProgress = Math.min(1, mt / 2.2);
      ctx.strokeStyle = 'rgba(255, 240, 220, 0.88)';
      ctx.lineWidth = 2.5;
      const branches = [
        [[256, 192], [190, 120], [110, 60]],
        [[256, 192], [340, 135], [440, 85]],
        [[256, 192], [210, 290], [140, 355]],
        [[256, 192], [355, 275], [460, 330]]
      ];
      branches.forEach((pts) => {
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let i = 1; i < pts.length; i++) {
          const prev = pts[i - 1];
          const curr = pts[i];
          const px = prev[0] + (curr[0] - prev[0]) * crackProgress;
          const py = prev[1] + (curr[1] - prev[1]) * crackProgress;
          ctx.lineTo(px, py);
        }
        ctx.stroke();
      });

      this.screenLight.color.setHex(flicker ? 0xe03c3c : 0x5cff7a);
      this.screenLight.intensity = 2.4;
    } else {
      // Phase 4+: Luminous mint-green CRT half vs fractured black void (like reference)
      const grad = ctx.createRadialGradient(130, 140, 20, 180, 190, 320);
      grad.addColorStop(0, '#7dffb2');
      grad.addColorStop(0.55, '#2ae87d');
      grad.addColorStop(1, '#082615');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Jagged diagonal void tear across bottom-right
      ctx.fillStyle = '#040504';
      ctx.beginPath();
      ctx.moveTo(w, 0);
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      for (let step = 0; step <= 14; step++) {
        const u = step / 14;
        const jx = u * w + (Math.random() - 0.5) * 28;
        const jy = (1 - u) * h + (Math.random() - 0.5) * 28;
        ctx.lineTo(jx, jy);
      }
      ctx.closePath();
      ctx.fill();

      this.screenLight.color.setHex(0x4dff94);
      this.screenLight.intensity = 3.0;
    }

    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    for (let y = 0; y < h; y += 4) {
      ctx.fillRect(0, y, w, 1);
    }
    this.screenTexture.needsUpdate = true;
  }

  _stepPhysics(dt, timeScale, elapsedSinceBlast) {
    const dtPhys = dt * timeScale;
    this.pieces.forEach((p) => {
      if (elapsedSinceBlast < p.delay) return;
      const damp = Math.max(0, 1 - p.drag * dtPhys);
      p.vel.multiplyScalar(damp);
      p.vel.y += p.gravity * dtPhys;
      p.rotVel.multiplyScalar(Math.max(0, 1 - 0.45 * dtPhys));

      p.mesh.position.addScaledVector(p.vel, dtPhys);
      p.mesh.rotation.x += p.rotVel.x * dtPhys;
      p.mesh.rotation.y += p.rotVel.y * dtPhys;
      p.mesh.rotation.z += p.rotVel.z * dtPhys;
    });

    const dummy = new THREE.Object3D();
    this.keyMatrices.forEach((k, i) => {
      if (elapsedSinceBlast >= k.delay) {
        const damp = Math.max(0, 1 - 0.75 * dtPhys);
        k.vel.multiplyScalar(damp);
        k.vel.y -= 0.4 * dtPhys;
        k.rotVel.multiplyScalar(Math.max(0, 1 - 0.4 * dtPhys));

        k.pos.addScaledVector(k.vel, dtPhys);
        k.rot.x += k.rotVel.x * dtPhys;
        k.rot.y += k.rotVel.y * dtPhys;
        k.rot.z += k.rotVel.z * dtPhys;
      }
      dummy.position.copy(k.pos);
      dummy.rotation.copy(k.rot);
      dummy.updateMatrix();
      this.keysMesh.setMatrixAt(i, dummy.matrix);
    });
    this.keysMesh.instanceMatrix.needsUpdate = true;

    this.shatterData.forEach((s, i) => {
      if (elapsedSinceBlast >= s.delay) {
        const damp = Math.max(0, 1 - 0.8 * dtPhys);
        s.vel.multiplyScalar(damp);
        s.vel.y -= 0.25 * dtPhys;
        s.rotVel.multiplyScalar(Math.max(0, 1 - 0.4 * dtPhys));

        s.pos.addScaledVector(s.vel, dtPhys);
        s.rot.x += s.rotVel.x * dtPhys;
        s.rot.y += s.rotVel.y * dtPhys;
        s.rot.z += s.rotVel.z * dtPhys;
      }
      dummy.position.copy(s.pos);
      dummy.rotation.copy(s.rot);
      dummy.scale.copy(s.scale);
      dummy.updateMatrix();
      this.shatterMesh.setMatrixAt(i, dummy.matrix);
    });
    this.shatterMesh.instanceMatrix.needsUpdate = true;
  }

  update(dt, pointerX = 0, pointerY = 0) {
    if (this.finished) return { phase: 'DONE', caption: '' };
    this.elapsed += dt;
    const t = this.elapsed;

    this.dust.rotation.y += dt * 0.03;
    if (t - this.lastScreenDraw >= 0.05) {
      this.lastScreenDraw = t;
      this._drawScreen(t);
    }

    let caption = '';
    const portraitPullback = this.camera.aspect < 0.85 ? (0.85 - this.camera.aspect) * 4.5 : 0;

    if (t < 2.0) {
      // Phase 1: Awakening — curved camera push-in
      caption = 'PHASE 01 // AWAKENING';
      const p = t / 2.0;
      const ease = p * p * (3 - 2 * p);
      this.rig.position.y = Math.sin(t * 1.4) * 0.07 - (1 - ease) * 0.35;
      this.rig.rotation.y = -0.38 + ease * 0.31 + pointerX * 0.08;
      this.rig.rotation.x = pointerY * 0.04;
      this.camera.position.set(Math.sin(ease * 0.5) * -0.45, 0.78, 7.0 + portraitPullback - ease * 2.0);
      this.camera.lookAt(0, 0.45, 0);
    } else if (t < 5.2) {
      // Phase 2: Booting
      caption = 'PHASE 02 // BOOTING TERMINAL';
      const bp = (t - 2.0) / 3.2;
      this.rig.position.y = Math.sin(t * 1.5) * 0.05;
      this.rig.rotation.y = -0.07 + Math.sin(t * 0.7) * 0.05 + pointerX * 0.08;
      this.rig.rotation.x = pointerY * 0.04;
      this.camera.position.set(-0.22 * (1 - bp), 0.65, 5.0 + portraitPullback - bp * 0.85);
      this.camera.lookAt(0, 0.55, 0.3);
    } else if (t < 7.8) {
      // Phase 3: Malfunction — escalating vibration & Dutch tilt
      caption = 'PHASE 03 // CRITICAL MALFUNCTION';
      const mp = (t - 5.2) / 2.6;
      const shake = 0.02 + mp * 0.055;
      this.rig.position.set(
        (Math.random() - 0.5) * shake,
        Math.sin(t * 1.5) * 0.05 + (Math.random() - 0.5) * shake,
        (Math.random() - 0.5) * shake
      );
      this.redFlashLight.intensity = 2.0 + Math.sin(t * 7) * 1.2;
      this.keyLight.intensity = 2.3 - mp * 1.1;

      const crackTimes = [5.45, 6.05, 6.65, 7.25];
      if (this.crackIndex < crackTimes.length && t >= crackTimes[this.crackIndex]) {
        this.crackIndex++;
        if (this.onCrack) this.onCrack(this.crackIndex);
      }

      this.camera.position.set((Math.random() - 0.5) * 0.05, 0.62, 4.15 + portraitPullback - mp * 0.15);
      this.camera.lookAt(0, 0.58, 0.4);
      this.camera.rotation.z = Math.sin(t * 18) * 0.018 * mp;
    } else if (t < 10.6) {
      // Phase 4: Physical Destruction with bullet-time slow motion
      caption = 'PHASE 04 // HARDWARE BREACH';
      const bt = t - 7.8;

      if (!this.destructionStarted) {
        this.destructionStarted = true;
        this.screenMesh.visible = false;
        this.shatterMesh.visible = true;
        this.glassShards.forEach((s) => {
          s.visible = true;
        });
        this.sparkPoints.material.opacity = 1;
        this.impactDust.material.opacity = 0.65;
        this.arcFlashLight.intensity = 12.0;
      }

      // Fast rupture burst (0-0.34s) -> dramatic bullet-time slow motion (0.20x)
      const timeScale = bt < 0.34 ? 1.35 : 0.2;
      this._stepPhysics(dt, timeScale, bt);

      // Arc flash & internal emerald-amber glow illuminating tumbling shards
      this.arcFlashLight.intensity = Math.max(0, 12.0 * Math.exp(-bt * 3.8));
      this.screenLight.color.setHex(0x5cff9e);
      this.screenLight.intensity = Math.max(0, 6.5 * Math.exp(-bt * 2.4));
      this.redFlashLight.intensity = 3.2;

      // Dual shockwave expansion
      const shockP = Math.min(1, bt / 1.6);
      const scale = 1 + shockP * 16;
      this.shockwave.scale.set(scale, scale, 1);
      this.shockwave.material.opacity = (1 - shockP) * 0.85;

      const innerP = Math.min(1, bt / 0.8);
      this.innerShockwave.scale.setScalar(1 + innerP * 9);
      this.innerShockwave.material.opacity = (1 - innerP) * 0.9;

      // Sparks & impact dust
      const dtFx = dt * (bt < 0.28 ? 1.1 : 0.35);
      const sparkPos = this.sparkPoints.geometry.attributes.position;
      for (let i = 0; i < this.sparkVels.length; i++) {
        this.sparkVels[i].multiplyScalar(Math.max(0, 1 - 1.2 * dtFx));
        this.sparkVels[i].y -= 2.5 * dtFx;
        sparkPos.setXYZ(
          i,
          sparkPos.getX(i) + this.sparkVels[i].x * dtFx,
          sparkPos.getY(i) + this.sparkVels[i].y * dtFx,
          sparkPos.getZ(i) + this.sparkVels[i].z * dtFx
        );
      }
      sparkPos.needsUpdate = true;
      this.sparkPoints.material.opacity = Math.max(0, 1 - bt / 2.2);

      const cloudPos = this.impactDust.geometry.attributes.position;
      for (let i = 0; i < this.cloudVels.length; i++) {
        this.cloudVels[i].multiplyScalar(Math.max(0, 1 - 0.9 * dtFx));
        cloudPos.setXYZ(
          i,
          cloudPos.getX(i) + this.cloudVels[i].x * dtFx,
          cloudPos.getY(i) + this.cloudVels[i].y * dtFx,
          cloudPos.getZ(i) + this.cloudVels[i].z * dtFx
        );
      }
      cloudPos.needsUpdate = true;
      this.impactDust.material.opacity = Math.max(0, 0.55 * (1 - bt / 2.6));

      // Camera: punchy impact recoil, then slow-motion orbit push-in
      const recoil = bt < 0.25 ? Math.sin((bt / 0.25) * Math.PI) * 0.35 : 0;
      const shakeDecay = Math.max(0, 1 - bt / 1.1) * 0.14;
      const orbitAngle = bt * 0.14;
      this.camera.position.set(
        Math.sin(orbitAngle) * 0.55 + (Math.random() - 0.5) * shakeDecay,
        0.61 + (Math.random() - 0.5) * shakeDecay,
        4.0 + recoil - bt * 0.45
      );
      this.camera.lookAt(0, 0.61, 0.74);
      this.camera.rotation.z *= 0.9;
    } else if (t < this.duration) {
      // Phase 5: Portal Transition through the broken CRT screen
      caption = 'PHASE 05 // ENTERING CORRUPTED SECTOR';
      this._stepPhysics(dt, 0.12, t - 7.8);
      const p = (t - 10.6) / (this.duration - 10.6);
      const eased = p * p * (3 - 2 * p);
      this.camera.position.set(
        (1 - eased) * 0.22,
        0.61,
        2.74 - eased * 3.8
      );
      this.camera.lookAt(0, 0.61, -5);
    } else {
      this.finished = true;
      return { phase: 'DONE', caption: '' };
    }

    return { phase: 'INTRO', caption };
  }

  dispose() {
    this.root.visible = false;
  }

  show() {
    this.root.visible = true;
  }
}
