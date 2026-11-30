import * as THREE from 'three';

export const ARENA_RADIUS = 10.5;

function createBloodCircuitTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#070304';
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(255, 30, 30, 0.08)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= size; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  ctx.lineCap = 'round';
  for (let i = 0; i < 64; i++) {
    let x = Math.floor(Math.random() * 16) * 32;
    let y = Math.floor(Math.random() * 16) * 32;
    ctx.strokeStyle = i % 3 === 0 ? '#ff1f1f' : '#b80a0a';
    ctx.lineWidth = i % 4 === 0 ? 4.5 : 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const steps = 3 + Math.floor(Math.random() * 4);
    for (let s = 0; s < steps; s++) {
      const dir = Math.floor(Math.random() * 4);
      const len = (1 + Math.floor(Math.random() * 3)) * 32;
      if (dir === 0) x += len;
      else if (dir === 1) x -= len;
      else if (dir === 2) y += len;
      else y -= len;
      ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.fillStyle = '#ff4d4d';
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createSmokedGlassHexTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0a1418';
  ctx.fillRect(0, 0, size, size);

  const r = 42;
  const dx = r * 1.5;
  const dy = r * Math.sqrt(3);

  for (let row = -1; row < size / dy + 2; row++) {
    for (let col = -1; col < size / dx + 2; col++) {
      const cx = col * dx;
      const cy = row * dy + (col % 2 === 0 ? 0 : dy / 2);

      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i;
        const px = cx + r * Math.cos(a);
        const py = cy + r * Math.sin(a);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();

      // Subtle alternating smoked-glass tint
      ctx.fillStyle = (row + col) % 3 === 0 ? '#112228' : '#0b161b';
      ctx.fill();
      ctx.strokeStyle = 'rgba(92, 255, 122, 0.28)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createSkyGradientTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#040709');
  grad.addColorStop(0.45, '#0b1b22');
  grad.addColorStop(0.68, '#1b2e35');
  grad.addColorStop(0.82, '#301014'); // Subtle blood-red horizon glow
  grad.addColorStop(1.0, '#070a0c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, 256);
  return new THREE.CanvasTexture(canvas);
}

function createCreepyScreenTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#140304';
  ctx.fillRect(0, 0, 256, 192);

  // Scanlines + static
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255, 45, 45, 0.28)' : 'rgba(92, 255, 122, 0.12)';
    ctx.fillRect(Math.random() * 256, Math.random() * 192, 4 + Math.random() * 24, 2);
  }
  ctx.font = 'bold 24px monospace';
  ctx.fillStyle = '#ff3838';
  ctx.fillText('ERR // 404', 44, 92);
  ctx.font = 'bold 14px monospace';
  ctx.fillStyle = '#ff9a7a';
  ctx.fillText('SECTOR CORRUPTED', 48, 124);

  return new THREE.CanvasTexture(canvas);
}

export class DigitalBattlefield {
  constructor(scene, options = {}) {
    this.scene = scene;
    this.isLowPower = Boolean(options.isLowPower);
    this.root = new THREE.Group();
    this.root.visible = false;
    this.scene.add(this.root);

    this.floatingDebris = [];
    this.floatingCRTs = [];
    this.circuitMats = [];
    this.beaconMats = [];
    this.crtScreens = [];
    this.portalActive = false;
    this.gameOverActive = false;

    this._buildSkyDome();
    this._buildLights();
    this._buildGround();
    this._buildRuins();
    this._buildSkyArchitecture();
    this._buildAtmosphere();
    this._buildVictoryPortal();
    this._buildGameOverPortal();
    this._buildSecretRelic();
  }

  _buildSkyDome() {
    const skyGeo = new THREE.SphereGeometry(55, 24, 16);
    const skyMat = new THREE.MeshBasicMaterial({
      map: createSkyGradientTexture(),
      side: THREE.BackSide,
      fog: false
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.root.add(this.skyDome);
  }

  _buildLights() {
    this.hemiLight = new THREE.HemisphereLight(0x7fb4c2, 0x160a0c, 1.55);

    this.dirLight = new THREE.DirectionalLight(0xeef8fa, 2.2);
    this.dirLight.position.set(8, 15, 9);
    this.dirLight.castShadow = !this.isLowPower;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    this.dirLight.shadow.camera.near = 1;
    this.dirLight.shadow.camera.far = 42;
    const d = 16;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.dirLight.shadow.bias = -0.0005;

    this.redLight = new THREE.PointLight(0xff1e1e, 4.2, 38, 1.3);
    this.redLight.position.set(0, 5.2, -6.0);

    this.greenLight = new THREE.PointLight(0x5cff7a, 1.3, 26, 1.4);
    this.greenLight.position.set(0, 3.8, 6.0);

    this.root.add(this.hemiLight, this.dirLight, this.redLight, this.greenLight);
  }

  _buildGround() {
    this.circuitTex = createBloodCircuitTexture();
    const floorCircuitTex = this.circuitTex.clone();
    floorCircuitTex.repeat.set(4, 4);
    floorCircuitTex.needsUpdate = true;

    const groundMat = new THREE.MeshStandardMaterial({
      color: 0x1a1214,
      map: floorCircuitTex,
      emissive: 0xffffff,
      emissiveMap: floorCircuitTex,
      emissiveIntensity: 0.75,
      roughness: 0.34,
      metalness: 0.78
    });
    this.circuitMats.push(groundMat);

    const ground = new THREE.Mesh(new THREE.CircleGeometry(36, 64), groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.root.add(ground);

    // Smoked-glass hexagonal tactical floor for the combat zone
    const hexTex = createSmokedGlassHexTexture();
    const glassFloorMat = new THREE.MeshPhysicalMaterial({
      color: 0x162b32,
      map: hexTex,
      emissive: 0x0b221a,
      emissiveMap: hexTex,
      emissiveIntensity: 0.65,
      roughness: 0.08,
      metalness: 0.22,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      transparent: true,
      opacity: 0.86,
      reflectivity: 0.95
    });
    const glassArena = new THREE.Mesh(new THREE.CircleGeometry(ARENA_RADIUS, 64), glassFloorMat);
    glassArena.rotation.x = -Math.PI / 2;
    glassArena.position.y = 0.035;
    glassArena.receiveShadow = true;
    this.root.add(glassArena);

    // Glowing energy conduits snaking across the outer floor toward the boss
    const conduitMat = new THREE.MeshBasicMaterial({ color: 0xff1e1e, transparent: true, opacity: 0.85 });
    this.beaconMats.push(conduitMat);
    [-3.4, 3.4].forEach((offsetX) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(offsetX * 1.4, 0.08, 9.5),
        new THREE.Vector3(offsetX * 0.9, 0.08, 2.5),
        new THREE.Vector3(offsetX * 0.5, 0.08, -4.5),
        new THREE.Vector3(0, 0.08, -9.5)
      ]);
      const conduit = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.05, 6, false), conduitMat);
      this.root.add(conduit);
    });

    // Double containment boundary ring
    const outerRing = new THREE.Mesh(
      new THREE.RingGeometry(ARENA_RADIUS - 0.08, ARENA_RADIUS + 0.12, 84),
      new THREE.MeshBasicMaterial({ color: 0x5cff7a, transparent: true, opacity: 0.65, side: THREE.DoubleSide })
    );
    outerRing.rotation.x = -Math.PI / 2;
    outerRing.position.y = 0.09;

    this.innerRing = new THREE.Mesh(
      new THREE.RingGeometry(ARENA_RADIUS - 0.42, ARENA_RADIUS - 0.34, 48),
      new THREE.MeshBasicMaterial({ color: 0xff1e1e, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
    );
    this.innerRing.rotation.x = -Math.PI / 2;
    this.innerRing.position.y = 0.09;
    this.beaconMats.push(this.innerRing.material);

    this.root.add(outerRing, this.innerRing);
  }

  _buildRuins() {
    // Deep bloody-red glowing circuit monolith material
    const monolithMat = new THREE.MeshStandardMaterial({
      color: 0x260506,
      map: this.circuitTex,
      emissive: 0xff1e1e,
      emissiveMap: this.circuitTex,
      emissiveIntensity: 1.55,
      roughness: 0.32,
      metalness: 0.65
    });
    this.circuitMats.push(monolithMat);

    const spikeMat = new THREE.MeshBasicMaterial({
      color: 0xff1e1e,
      transparent: true,
      opacity: 0.9
    });
    this.beaconMats.push(spikeMat);

    // Massive tilted bloody-red circuit monoliths
    const monolithSpecs = [
      { pos: [-8.2, 1.4, 3.2], size: [3.1, 5.4, 2.6], rot: [0.35, 0.4, -0.45] },
      { pos: [-5.4, 2.6, -4.2], size: [1.9, 6.8, 1.9], rot: [-0.08, 0.25, 0.14] },
      { pos: [8.4, 1.5, 2.5], size: [3.2, 5.0, 2.6], rot: [0.25, -0.5, 0.48] },
      { pos: [6.0, 2.4, -5.5], size: [2.2, 6.4, 2.0], rot: [0.18, 0.6, -0.25] },
      { pos: [-11.5, 3.2, -8.5], size: [2.8, 8.2, 2.5], rot: [-0.22, 0.3, 0.32] },
      { pos: [11.5, 3.0, -9.0], size: [2.8, 7.8, 2.5], rot: [0.2, -0.35, -0.3] }
    ];

    monolithSpecs.forEach((spec) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...spec.size), monolithMat);
      mesh.position.set(...spec.pos);
      mesh.rotation.set(...spec.rot);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      this.root.add(mesh);
    });

    // Jagged crimson crystal spikes
    const spikeClusters = [
      [-11.2, 0, -2.5],
      [9.5, 0, -10.5],
      [-7.8, 0, -13.5],
      [12.2, 0, 0.5],
      [0, 0, -14.5]
    ];
    spikeClusters.forEach(([cx, cy, cz]) => {
      for (let j = 0; j < 6; j++) {
        const h = 1.4 + Math.random() * 2.2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(0.26 + Math.random() * 0.22, h, 4), spikeMat);
        spike.position.set(cx + (Math.random() - 0.5) * 1.8, cy + h * 0.4, cz + (Math.random() - 0.5) * 1.8);
        spike.rotation.set((Math.random() - 0.5) * 0.55, Math.random() * Math.PI, (Math.random() - 0.5) * 0.55);
        this.root.add(spike);
      }
    });

    // Detailed, attractive vintage CRT workstations in the outer ruins
    const crtBeigeMat = new THREE.MeshStandardMaterial({
      color: 0xc2b8a3,
      roughness: 0.62,
      metalness: 0.08
    });
    const darkBezelMat = new THREE.MeshStandardMaterial({
      color: 0x1d1f21,
      roughness: 0.7
    });
    const keybedMat = new THREE.MeshStandardMaterial({
      color: 0x3b3832,
      roughness: 0.65
    });
    const creepyScreenTex = createCreepyScreenTexture();
    const baseScreenMat = new THREE.MeshPhysicalMaterial({
      map: creepyScreenTex,
      emissive: 0xff2b2b,
      emissiveMap: creepyScreenTex,
      emissiveIntensity: 0.9,
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0
    });

    const crtCount = this.isLowPower ? 10 : 18;
    for (let i = 0; i < crtCount; i++) {
      const angle = (i / crtCount) * Math.PI * 2 + (i % 2) * 0.12;
      const dist = ARENA_RADIUS + 2.4 + (i % 3) * 3.2;
      const scale = 0.85 + (i % 4) * 0.32;

      const crtGroup = new THREE.Group();
      crtGroup.position.set(Math.cos(angle) * dist, 0.55 * scale, Math.sin(angle) * dist);
      crtGroup.lookAt(0, 0.6, 0);
      crtGroup.rotation.z = ((i % 5) - 2) * 0.14;
      crtGroup.rotation.x += ((i % 3) - 1) * 0.12;
      crtGroup.scale.setScalar(scale);

      // Front CRT shell + tapered rear CRT funnel + dark bezel + floppy slot
      const frontShell = new THREE.Mesh(new THREE.BoxGeometry(1.56, 1.28, 0.72), crtBeigeMat);
      frontShell.castShadow = true;
      frontShell.receiveShadow = true;

      const rearFunnel = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.86, 0.68), crtBeigeMat);
      rearFunnel.position.set(0, -0.05, -0.62);

      const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.02, 0.08), darkBezelMat);
      bezel.position.set(0, 0.05, 0.35);

      const screenMat = baseScreenMat.clone();
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.86), screenMat);
      screen.position.set(0, 0.05, 0.398);
      this.crtScreens.push({ mat: screenMat, phase: i * 1.3 });

      const floppySlot = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.04, 0.05), darkBezelMat);
      floppySlot.position.set(0.38, -0.52, 0.36);

      // Contoured retro keyboard with dark keybed
      const kbShell = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.11, 0.56), crtBeigeMat);
      kbShell.position.set(0, -0.58, 0.88);
      kbShell.rotation.y = ((i % 3) - 1) * 0.22;
      const keybed = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.04, 0.38), keybedMat);
      keybed.position.set(0, -0.51, 0.88);
      keybed.rotation.y = kbShell.rotation.y;

      crtGroup.add(frontShell, rearFunnel, bezel, screen, floppySlot, kbShell, keybed);
      this.root.add(crtGroup);
    }

    // Floating, drifting old CRT computers filling the upper sky behind the pillars
    const skyCrtCount = this.isLowPower ? 10 : 18;
    for (let i = 0; i < skyCrtCount; i++) {
      const floatGroup = new THREE.Group();
      const fx = (Math.random() - 0.5) * 32;
      const fy = 4.2 + Math.random() * 8.5;
      const fz = -9 - Math.random() * 19;
      const fScale = 0.75 + Math.random() * 0.75;

      floatGroup.position.set(fx, fy, fz);
      floatGroup.rotation.set(
        (Math.random() - 0.5) * 0.7,
        (Math.random() - 0.5) * 1.4,
        (Math.random() - 0.5) * 0.6
      );
      floatGroup.scale.setScalar(fScale);

      const frontShell = new THREE.Mesh(new THREE.BoxGeometry(1.56, 1.28, 0.72), crtBeigeMat);
      const rearFunnel = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.86, 0.68), crtBeigeMat);
      rearFunnel.position.set(0, -0.05, -0.62);
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.02, 0.08), darkBezelMat);
      bezel.position.set(0, 0.05, 0.35);

      const screenMat = baseScreenMat.clone();
      const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.16, 0.86), screenMat);
      screen.position.set(0, 0.05, 0.398);
      this.crtScreens.push({ mat: screenMat, phase: i * 0.9 + 5 });

      const kbShell = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.11, 0.56), crtBeigeMat);
      kbShell.position.set((Math.random() - 0.5) * 0.6, -0.95 - Math.random() * 0.3, 0.75);
      kbShell.rotation.set(0.35, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 0.3);

      floatGroup.add(frontShell, rearFunnel, bezel, screen, kbShell);
      this.root.add(floatGroup);
      this.floatingCRTs.push({
        mesh: floatGroup,
        baseX: fx,
        baseY: fy,
        speed: 0.35 + Math.random() * 0.45,
        rotSpeedX: (Math.random() - 0.5) * 0.22,
        rotSpeedY: (Math.random() - 0.5) * 0.28,
        phase: i * 1.1
      });
    }

    // Floating metallic debris in mid-ground
    const debrisMat = new THREE.MeshStandardMaterial({ color: 0x344046, roughness: 0.48, metalness: 0.6 });
    for (let i = 0; i < 14; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 11.8 + Math.random() * 5.2;
      const chunk = new THREE.Mesh(new THREE.OctahedronGeometry(0.24 + Math.random() * 0.24, 0), debrisMat);
      chunk.position.set(Math.cos(angle) * dist, 1.8 + Math.random() * 4.5, Math.sin(angle) * dist);
      this.root.add(chunk);
      this.floatingDebris.push({ mesh: chunk, baseY: chunk.position.y, speed: 0.45 + Math.random() * 0.65 });
    }
  }

  _buildSkyArchitecture() {
    const archMat = new THREE.MeshStandardMaterial({
      color: 0x1e2529,
      roughness: 0.5,
      metalness: 0.7
    });

    [-11, -16].forEach((zPos, idx) => {
      const arch = new THREE.Group();
      arch.position.set(0, 0, zPos);

      const leftPillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 12, 1.4), archMat);
      leftPillar.position.set(-8.5 - idx * 2, 6, 0);
      leftPillar.rotation.z = -0.08;

      const rightPillar = new THREE.Mesh(new THREE.BoxGeometry(1.4, 12, 1.4), archMat);
      rightPillar.position.set(8.5 + idx * 2, 6, 0);
      rightPillar.rotation.z = 0.08;

      const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(19 + idx * 4, 1.1, 1.2), archMat);
      crossBeam.position.set(0, 11.2, 0);
      crossBeam.rotation.z = idx === 0 ? 0.04 : -0.05;

      arch.add(leftPillar, rightPillar, crossBeam);
      this.root.add(arch);
    });

    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xff1e1e,
      transparent: true,
      opacity: 0.5,
      side: THREE.DoubleSide
    });
    this.beaconMats.push(haloMat);
    this.skyHalo = new THREE.Mesh(new THREE.RingGeometry(8.5, 8.75, 64), haloMat);
    this.skyHalo.rotation.x = Math.PI / 2 - 0.15;
    this.skyHalo.position.set(0, 10.5, -7);
    this.root.add(this.skyHalo);
  }

  _buildAtmosphere() {
    const count = this.isLowPower ? 100 : 220;
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 32;
      pos[i * 3 + 1] = Math.random() * 10;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 32;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({
      color: 0x8adbd0,
      size: 0.06,
      transparent: true,
      opacity: 0.42
    });
    this.pixels = new THREE.Points(geo, mat);
    this.root.add(this.pixels);

    const emberCount = this.isLowPower ? 35 : 85;
    const emberPos = new Float32Array(emberCount * 3);
    for (let i = 0; i < emberCount; i++) {
      emberPos[i * 3] = (Math.random() - 0.5) * 20;
      emberPos[i * 3 + 1] = Math.random() * 9;
      emberPos[i * 3 + 2] = -2 - Math.random() * 14;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPos, 3));
    this.emberMat = new THREE.PointsMaterial({
      color: 0xff2b2b,
      size: 0.08,
      transparent: true,
      opacity: 0.6
    });
    this.embers = new THREE.Points(emberGeo, this.emberMat);
    this.root.add(this.embers);
  }

  _buildVictoryPortal() {
    this.portalGroup = new THREE.Group();
    this.portalGroup.position.set(0, 3.2, -6.5);
    this.portalGroup.visible = false;

    const housingMat = new THREE.MeshStandardMaterial({ color: 0x16241d, roughness: 0.45, metalness: 0.78 });
    const ringMat = new THREE.MeshBasicMaterial({ color: 0x6bffad });
    const spokeMat = new THREE.MeshBasicMaterial({ color: 0x38d982, transparent: true, opacity: 0.85 });

    // Outer industrial turbine housing
    const housing = new THREE.Mesh(new THREE.TorusGeometry(3.45, 0.28, 12, 48), housingMat);
    this.portalGroup.add(housing);

    // Three counter-rotating concentric emerald rings + radial spokes
    this.portalOuterWheel = new THREE.Group();
    this.portalOuterWheel.add(new THREE.Mesh(new THREE.TorusGeometry(3.05, 0.08, 10, 56), ringMat));
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 0.06), spokeMat);
      spoke.position.set(Math.cos(a) * 2.55, Math.sin(a) * 2.55, 0);
      spoke.rotation.z = a - Math.PI / 2;
      this.portalOuterWheel.add(spoke);
    }

    this.portalInnerWheel = new THREE.Group();
    this.portalInnerWheel.add(new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.07, 10, 48), ringMat));
    this.portalInnerWheel.add(new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.06, 8, 36), ringMat));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.9, 0.05), spokeMat);
      strut.position.set(Math.cos(a) * 1.55, Math.sin(a) * 1.55, 0.05);
      strut.rotation.z = a - Math.PI / 2;
      this.portalInnerWheel.add(strut);
    }

    // Luminous emerald-white core disc
    const core = new THREE.Mesh(
      new THREE.CircleGeometry(3.0, 48),
      new THREE.MeshBasicMaterial({
        color: 0x5cffaa,
        transparent: true,
        opacity: 0.36,
        side: THREE.DoubleSide
      })
    );
    const innerCore = new THREE.Mesh(
      new THREE.CircleGeometry(0.95, 32),
      new THREE.MeshBasicMaterial({
        color: 0xd9ffea,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide
      })
    );
    innerCore.position.z = 0.06;

    // Glowing 3D "RETURN TO HOME" sign above portal threshold
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 128;
    const sctx = signCanvas.getContext('2d');
    sctx.fillStyle = 'rgba(6, 20, 14, 0.85)';
    sctx.fillRect(0, 0, 512, 128);
    sctx.strokeStyle = '#6bffad';
    sctx.lineWidth = 4;
    sctx.strokeRect(4, 4, 504, 120);
    sctx.font = 'bold 36px monospace';
    sctx.fillStyle = '#a6ffd0';
    sctx.textAlign = 'center';
    sctx.fillText('RETURN TO HOME', 256, 60);
    sctx.font = 'bold 20px monospace';
    sctx.fillStyle = '#6bffad';
    sctx.fillText('[ ENTER PORTAL OR CLICK ]', 256, 98);

    const signMat = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(signCanvas),
      transparent: true,
      side: THREE.DoubleSide
    });
    const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), signMat);
    signMesh.position.set(0, -2.55, 0.45);

    this.portalLight = new THREE.PointLight(0x5cff9e, 6.0, 32, 1.2);
    this.portalLight.position.set(0, 0, 2.0);

    this.portalGroup.add(
      this.portalOuterWheel,
      this.portalInnerWheel,
      core,
      innerCore,
      signMesh,
      this.portalLight
    );
    this.root.add(this.portalGroup);
  }

  _buildGameOverPortal() {
    this.gameOverGroup = new THREE.Group();
    this.gameOverGroup.position.set(0, 3.3, -6.5);
    this.gameOverGroup.visible = false;

    const housingMat = new THREE.MeshStandardMaterial({ color: 0x22080a, roughness: 0.45, metalness: 0.78 });
    const redRingMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
    const spokeMat = new THREE.MeshBasicMaterial({ color: 0xd91c1c, transparent: true, opacity: 0.85 });

    const housing = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.28, 12, 48), housingMat);
    this.gameOverGroup.add(housing);

    this.goOuterWheel = new THREE.Group();
    this.goOuterWheel.add(new THREE.Mesh(new THREE.TorusGeometry(3.2, 0.085, 10, 56), redRingMat));
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 0.06), spokeMat);
      spoke.position.set(Math.cos(a) * 2.7, Math.sin(a) * 2.7, 0);
      spoke.rotation.z = a - Math.PI / 2;
      this.goOuterWheel.add(spoke);
    }

    this.goInnerWheel = new THREE.Group();
    this.goInnerWheel.add(new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.07, 10, 48), redRingMat));
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.85, 0.05), spokeMat);
      strut.position.set(Math.cos(a) * 1.65, Math.sin(a) * 1.65, 0.05);
      strut.rotation.z = a - Math.PI / 2;
      this.goInnerWheel.add(strut);
    }

    const core = new THREE.Mesh(
      new THREE.CircleGeometry(3.1, 48),
      new THREE.MeshBasicMaterial({
        color: 0xb80b0b,
        transparent: true,
        opacity: 0.34,
        side: THREE.DoubleSide
      })
    );

    // HUGE glowing red 404 text + Retry prompt
    const goCanvas = document.createElement('canvas');
    goCanvas.width = 512;
    goCanvas.height = 256;
    const gctx = goCanvas.getContext('2d');
    gctx.clearRect(0, 0, 512, 256);
    gctx.shadowColor = '#ff1a1a';
    gctx.shadowBlur = 24;
    gctx.font = 'bold 148px monospace';
    gctx.fillStyle = '#ff3838';
    gctx.textAlign = 'center';
    gctx.fillText('404', 256, 148);
    gctx.shadowBlur = 10;
    gctx.font = 'bold 24px monospace';
    gctx.fillStyle = '#ff9a9a';
    gctx.fillText('PAGE NOT FOUND // CLICK TO RETRY', 256, 208);

    const goSignMat = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(goCanvas),
      transparent: true,
      side: THREE.DoubleSide
    });
    const goSignMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 2.4), goSignMat);
    goSignMesh.position.set(0, -0.1, 0.35);

    this.goLight = new THREE.PointLight(0xff1e1e, 6.5, 34, 1.2);
    this.goLight.position.set(0, 0, 2.2);

    this.gameOverGroup.add(this.goOuterWheel, this.goInnerWheel, core, goSignMesh, this.goLight);
    this.root.add(this.gameOverGroup);
  }

  _buildSecretRelic() {
    this.secretFound = false;
    this.secretAscend = 0;
    this.secretDisk = new THREE.Group();
    this.secretDisk.position.set(-6.6, 1.1, 3.6);

    const sleeve = new THREE.Mesh(
      new THREE.BoxGeometry(0.68, 0.72, 0.06),
      new THREE.MeshStandardMaterial({
        color: 0xffcf7b,
        emissive: 0x996b1f,
        emissiveIntensity: 0.6,
        roughness: 0.35,
        metalness: 0.45
      })
    );
    const shutter = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.24, 0.075),
      new THREE.MeshStandardMaterial({ color: 0x22221e, roughness: 0.3, metalness: 0.8 })
    );
    shutter.position.y = 0.2;

    const label = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.24, 0.07),
      new THREE.MeshBasicMaterial({ color: 0xfff0cc })
    );
    label.position.y = -0.16;

    this.secretLight = new THREE.PointLight(0xffcf7b, 1.4, 5.5);
    this.secretDisk.add(sleeve, shutter, label, this.secretLight);
    this.root.add(this.secretDisk);
  }

  triggerSecretDiscovery() {
    if (this.secretFound) return false;
    this.secretFound = true;
    return true;
  }

  resetSecret() {
    this.secretFound = false;
    this.secretAscend = 0;
    this.secretDisk.visible = true;
    this.secretDisk.position.set(-6.6, 1.1, 3.6);
    this.secretDisk.scale.setScalar(1);
    this.secretLight.intensity = 1.4;
  }

  setVictoryMode(active) {
    this.portalActive = active;
    this.portalGroup.visible = active;
    if (active) {
      this.gameOverActive = false;
      this.gameOverGroup.visible = false;
    }
  }

  setGameOverMode(active) {
    this.gameOverActive = active;
    this.gameOverGroup.visible = active;
    if (active) {
      this.portalActive = false;
      this.portalGroup.visible = false;
    }
  }

  show() {
    this.root.visible = true;
  }

  hide() {
    this.root.visible = false;
  }

  update(dt, elapsed) {
    if (!this.root.visible) return;

    this.pixels.rotation.y += dt * 0.025;

    const emberAttr = this.embers.geometry.attributes.position;
    for (let i = 0; i < emberAttr.count; i++) {
      let y = emberAttr.getY(i) + dt * 0.75;
      if (y > 9.5) y = 0.2;
      emberAttr.setY(i, y);
    }
    emberAttr.needsUpdate = true;

    this.skyHalo.rotation.z += dt * 0.18;

    if (this.secretDisk && this.secretDisk.visible) {
      if (this.secretFound) {
        this.secretAscend += dt;
        this.secretDisk.rotation.y += dt * 12;
        this.secretDisk.position.y += dt * 2.4;
        const s = Math.max(0.01, 1 - this.secretAscend * 0.85);
        this.secretDisk.scale.setScalar(s);
        if (this.secretAscend > 1.1) {
          this.secretDisk.visible = false;
        }
      } else {
        this.secretDisk.rotation.y += dt * 1.4;
        this.secretDisk.position.y = 1.1 + Math.sin(elapsed * 2.2) * 0.18;
      }
    }

    this.floatingDebris.forEach((d) => {
      d.mesh.position.y = d.baseY + Math.sin(elapsed * d.speed) * 0.35;
      d.mesh.rotation.x += dt * 0.4;
      d.mesh.rotation.y += dt * 0.55;
    });

    this.floatingCRTs.forEach((c) => {
      c.mesh.position.y = c.baseY + Math.sin(elapsed * c.speed + c.phase) * 0.65;
      c.mesh.position.x = c.baseX + Math.cos(elapsed * c.speed * 0.7 + c.phase) * 0.55;
      c.mesh.rotation.x += c.rotSpeedX * dt;
      c.mesh.rotation.y += c.rotSpeedY * dt;
    });

    if (this.portalActive) {
      this.redLight.intensity = Math.max(0, this.redLight.intensity - dt * 2.4);
      this.greenLight.intensity = Math.min(3.0, this.greenLight.intensity + dt * 1.8);
      this.emberMat.opacity = Math.max(0, this.emberMat.opacity - dt * 0.6);
      this.circuitMats.forEach((m) => {
        m.emissive.setHex(0x5cff7a);
        m.emissiveIntensity = 0.6;
      });
      this.beaconMats.forEach((m) => {
        m.color.setHex(0x5cff7a);
      });
      this.crtScreens.forEach((s) => {
        s.mat.emissive.setHex(0x5cff7a);
        s.mat.emissiveIntensity = 0.5;
      });
      this.portalOuterWheel.rotation.z += dt * 0.42;
      this.portalInnerWheel.rotation.z -= dt * 0.72;
      this.portalLight.intensity = 5.8 + Math.sin(elapsed * 3.2) * 0.6;
    } else if (this.gameOverActive) {
      this.redLight.intensity = 5.2 + Math.sin(elapsed * 4.5) * 0.8;
      this.greenLight.intensity = 0.25;
      this.emberMat.opacity = 0.8;
      this.circuitMats.forEach((m) => {
        m.emissive.setHex(0xff1414);
        m.emissiveIntensity = 1.6 + Math.sin(elapsed * 3.0) * 0.25;
      });
      this.beaconMats.forEach((m) => {
        m.color.setHex(0xff1414);
      });
      this.crtScreens.forEach((s) => {
        s.mat.emissive.setHex(0xff1a1a);
        s.mat.emissiveIntensity = 1.1;
      });
      this.goOuterWheel.rotation.z -= dt * 0.35;
      this.goInnerWheel.rotation.z += dt * 0.6;
      this.goLight.intensity = 6.2 + Math.sin(elapsed * 3.5) * 0.8;
    } else {
      this.redLight.intensity = 4.0 + Math.sin(elapsed * 4.2) * 0.6;
      this.greenLight.intensity = 1.3;
      this.emberMat.opacity = 0.6;
      this.circuitMats.forEach((m) => {
        m.emissive.setHex(0xff1e1e);
        m.emissiveIntensity = 1.35 + Math.sin(elapsed * 2.8) * 0.2;
      });
      this.beaconMats.forEach((m) => {
        m.color.setHex(0xff1e1e);
      });
      this.crtScreens.forEach((s) => {
        s.mat.emissive.setHex(0xff2b2b);
        const flicker = Math.sin(elapsed * 11 + s.phase) > -0.6 ? 0.95 : 0.2;
        s.mat.emissiveIntensity = flicker;
      });
    }
  }
}
