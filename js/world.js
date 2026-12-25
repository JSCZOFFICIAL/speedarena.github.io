// ============================================================
// SPEED ARENA Beta 4.0 - Rich 3D World, Landmarks & Particles
// ============================================================

class WorldBuilder {
    constructor(scene, textures) {
        this.scene = scene;
        this.textures = textures;
        this.checkpoints = [];
        this.boostPads = [];
        this.obstacles = []; // Soft-collision pillars / arches { x, z, r }
        this.lampLights = [];
        this.lampEmissiveMats = [];
        this.buildingMat = null;
        this.groundMat = null;
        this.gantryLights = [];
        this.plazaRing = null;
        this.plazaStudioLights = [];
        this.lampPoolMat = null;
        this.roadStudMat = null;
        this.holoPanels = [];
        this.particles = null;

        this.buildGroundAndRoads();
        this.buildCentralPlazaAndGantry();
        this.buildPerimeterBarrier();
        this.buildCitySkylineAndMountains();
        this.buildStreetlampsAndTrees();
        this.buildScenicArchesAndStructures();
        this.buildBoostPads();
        this.particles = new ParticleVFXEngine(scene, textures);
    }

    buildGroundAndRoads() {
        // High-res PBR Asphalt Arena Ground
        this.groundMat = new THREE.MeshStandardMaterial({
            map: this.textures.asphaltDiffuse,
            roughnessMap: this.textures.asphaltRoughness,
            bumpMap: this.textures.asphaltBump,
            bumpScale: 0.035,
            color: 0xffffff,
            roughness: 0.72,
            metalness: 0.18,
            envMapIntensity: 1.0
        });
        const ground = new THREE.Mesh(new THREE.PlaneGeometry(14000, 14000), this.groundMat);
        ground.rotation.x = -Math.PI / 2;
        ground.receiveShadow = true;
        this.scene.add(ground);

        // Glowing Neon Boulevard Strips along N-S and E-W Grand Avenues
        const stripMat = new THREE.MeshStandardMaterial({
            color: 0x00d4ff,
            emissive: new THREE.Color(0x00d4ff),
            emissiveIntensity: 1.2,
            roughness: 0.2
        });
        this.lampEmissiveMats.push(stripMat);

        [-34, 34].forEach(offset => {
            const nsStrip = new THREE.Mesh(new THREE.PlaneGeometry(1.1, WORLD_LIMIT * 1.94), stripMat);
            nsStrip.rotation.x = -Math.PI / 2;
            nsStrip.position.set(offset, 0.06, 0);
            this.scene.add(nsStrip);

            const ewStrip = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_LIMIT * 1.94, 1.1), stripMat);
            ewStrip.rotation.x = -Math.PI / 2;
            ewStrip.position.set(0, 0.06, offset);
            this.scene.add(ewStrip);
        });

        // Concentric Cyber Racing Circuit Rings at r = 1400 and r = 2900
        [1400, 2900].forEach((radius, idx) => {
            const ringMat = new THREE.MeshStandardMaterial({
                color: idx === 0 ? 0x00e5ff : 0xff007f,
                emissive: new THREE.Color(idx === 0 ? 0x00e5ff : 0xff007f),
                emissiveIntensity: 1.0,
                side: THREE.DoubleSide
            });
            this.lampEmissiveMats.push(ringMat);
            const ring = new THREE.Mesh(new THREE.RingGeometry(radius - 1.8, radius + 1.8, 128), ringMat);
            ring.rotation.x = -Math.PI / 2;
            ring.position.y = 0.07;
            this.scene.add(ring);
        });
    }

    buildCentralPlazaAndGantry() {
        // Sleek illuminated Showcase / Start Plaza Ring at (0, 0, 0) — flush with road so tires never sink!
        const plazaBase = new THREE.Mesh(
            new THREE.CylinderGeometry(42, 44, 0.04, 48),
            new THREE.MeshStandardMaterial({
                color: 0x161c28,
                metalness: 0.72,
                roughness: 0.22,
                envMapIntensity: 1.3
            })
        );
        plazaBase.position.y = -0.01;
        plazaBase.receiveShadow = true;
        this.scene.add(plazaBase);

        const ringMat = new THREE.MeshStandardMaterial({
            color: 0x00e5ff,
            emissive: new THREE.Color(0x00e5ff),
            emissiveIntensity: 2.0
        });
        this.lampEmissiveMats.push(ringMat);
        this.plazaRing = new THREE.Mesh(new THREE.TorusGeometry(42.5, 0.42, 12, 64), ringMat);
        this.plazaRing.rotation.x = Math.PI / 2;
        this.plazaRing.position.y = 0.18;
        this.scene.add(this.plazaRing);

        // 3-Point Automotive Showcase Studio Lights hovering over the Central Plaza
        const keySpot = new THREE.SpotLight(0xfff4e6, 1.4, 95, Math.PI / 3.2, 0.6, 1.2);
        keySpot.position.set(16, 22, 14);
        this.scene.add(keySpot);
        this.scene.add(keySpot.target);

        const cyanRim = new THREE.PointLight(0x00e5ff, 1.6, 70, 1.5);
        cyanRim.position.set(-18, 9, -12);
        this.scene.add(cyanRim);

        const warmRim = new THREE.PointLight(0xff3b9a, 1.1, 65, 1.5);
        warmRim.position.set(18, 7, -14);
        this.scene.add(warmRim);

        this.plazaStudioLights = [keySpot, cyanRim, warmRim];

        // Start/Finish Iconic Architectural Gantry Arch at Z = +45
        const gantry = new THREE.Group();
        gantry.position.set(0, 0, 48);

        const steelMat = new THREE.MeshStandardMaterial({
            color: 0x202736,
            metalness: 0.85,
            roughness: 0.28
        });
        const accentMat = new THREE.MeshStandardMaterial({
            color: 0x00d4ff,
            emissive: new THREE.Color(0x00d4ff),
            emissiveIntensity: 1.8
        });
        this.lampEmissiveMats.push(accentMat);

        [-38, 38].forEach(px => {
            const pillar = new THREE.Mesh(new THREE.BoxGeometry(4.2, 24, 5.2), steelMat);
            pillar.position.set(px, 12, 0);
            pillar.castShadow = true;
            pillar.receiveShadow = true;
            gantry.add(pillar);

            const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.6, 22, 5.5), accentMat);
            stripe.position.set(px > 0 ? px - 2.1 : px + 2.1, 12, 0);
            gantry.add(stripe);

            this.obstacles.push({ x: px, z: 48, r: 5.5 });
        });

        const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(82, 4.4, 5.8), steelMat);
        crossBeam.position.set(0, 23.5, 0);
        crossBeam.castShadow = true;
        gantry.add(crossBeam);

        const topGlow = new THREE.Mesh(new THREE.BoxGeometry(78, 0.55, 6.1), accentMat);
        topGlow.position.set(0, 25.8, 0);
        gantry.add(topGlow);

        // 5 F1-Style Countdown Start Lights on Gantry
        for (let i = -2; i <= 2; i++) {
            const lm = new THREE.MeshStandardMaterial({
                color: 0x222222,
                emissive: new THREE.Color(0x00d4ff),
                emissiveIntensity: 0.6
            });
            const pod = new THREE.Mesh(new THREE.SphereGeometry(1.1, 14, 14), lm);
            pod.position.set(i * 5.2, 21.6, -2.8);
            gantry.add(pod);
            this.gantryLights.push(lm);
        }

        this.scene.add(gantry);
    }

    setGantryCountdown(stage) {
        // stage: 'idle' | '3' | '2' | '1' | 'go'
        this.gantryLights.forEach((mat, i) => {
            if (stage === 'go') {
                mat.emissive.setHex(0x00ff7f);
                mat.emissiveIntensity = 4.0;
            } else if (stage === '3') {
                mat.emissive.setHex(0xff1744);
                mat.emissiveIntensity = i <= 1 ? 3.5 : 0.2;
            } else if (stage === '2') {
                mat.emissive.setHex(0xff1744);
                mat.emissiveIntensity = i <= 3 ? 3.5 : 0.2;
            } else if (stage === '1') {
                mat.emissive.setHex(0xffab00);
                mat.emissiveIntensity = 4.0;
            } else {
                mat.emissive.setHex(0x00d4ff);
                mat.emissiveIntensity = 0.8;
            }
        });
    }

    buildPerimeterBarrier() {
        // Translucent glowing holographic laser safety fence around WORLD_LIMIT
        const fenceGeo = new THREE.CylinderGeometry(WORLD_LIMIT, WORLD_LIMIT, 22, 96, 1, true);
        const fenceMat = new THREE.MeshBasicMaterial({
            map: this.textures.barrierStripe,
            transparent: true,
            opacity: 0.62,
            side: THREE.DoubleSide,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const fence = new THREE.Mesh(fenceGeo, fenceMat);
        fence.position.y = 11;
        this.scene.add(fence);

        // 64 Instanced heavy boundary energy pylons
        const count = 64;
        const pylonGeo = new THREE.BoxGeometry(7, 32, 7);
        const pylonMat = new THREE.MeshStandardMaterial({
            color: 0x1e2430,
            metalness: 0.8,
            roughness: 0.35
        });
        const pylons = new THREE.InstancedMesh(pylonGeo, pylonMat, count);
        const dummy = new THREE.Object3D();
        for (let i = 0; i < count; i++) {
            const ang = (i / count) * Math.PI * 2;
            dummy.position.set(Math.cos(ang) * (WORLD_LIMIT + 6), 16, Math.sin(ang) * (WORLD_LIMIT + 6));
            dummy.rotation.y = -ang;
            dummy.updateMatrix();
            pylons.setMatrixAt(i, dummy.matrix);
        }
        pylons.instanceMatrix.needsUpdate = true;
        this.scene.add(pylons);
    }

    buildCitySkylineAndMountains() {
        // 1. Futuristic Metropolis Skyline encircling outside WORLD_LIMIT
        this.buildingMat = new THREE.MeshStandardMaterial({
            map: this.textures.buildingFacade,
            emissiveMap: this.textures.buildingEmissive,
            emissive: new THREE.Color(0xffffff),
            emissiveIntensity: 0.1,
            roughness: 0.25,
            metalness: 0.72,
            envMapIntensity: 1.1
        });

        const count = 170;
        const boxGeo = new THREE.BoxGeometry(1, 1, 1);
        const cityMesh = new THREE.InstancedMesh(boxGeo, this.buildingMat, count);

        // Rooftop neon spire crowns
        const crownGeo = new THREE.BoxGeometry(1, 1, 1);
        const crownMat = new THREE.MeshStandardMaterial({
            color: 0x00e5ff,
            emissive: new THREE.Color(0x00e5ff),
            emissiveIntensity: 1.5
        });
        this.lampEmissiveMats.push(crownMat);
        const crownMesh = new THREE.InstancedMesh(crownGeo, crownMat, count);

        const dummy = new THREE.Object3D();
        for (let i = 0; i < count; i++) {
            const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.04;
            const radius = WORLD_LIMIT + 320 + Math.random() * 1950;
            const w = 110 + Math.random() * 170;
            const d = 110 + Math.random() * 170;
            const h = 240 + Math.pow(Math.random(), 1.3) * 1150;

            dummy.position.set(Math.cos(ang) * radius, h / 2, Math.sin(ang) * radius);
            dummy.rotation.set(0, -ang + (Math.random() - 0.5) * 0.5, 0);
            dummy.scale.set(w, h, d);
            dummy.updateMatrix();
            cityMesh.setMatrixAt(i, dummy.matrix);

            // Neon crown rim on rooftop
            dummy.position.set(Math.cos(ang) * radius, h + 4, Math.sin(ang) * radius);
            dummy.scale.set(w * 0.94, 7, d * 0.94);
            dummy.updateMatrix();
            crownMesh.setMatrixAt(i, dummy.matrix);
        }
        cityMesh.instanceMatrix.needsUpdate = true;
        crownMesh.instanceMatrix.needsUpdate = true;
        this.scene.add(cityMesh);
        this.scene.add(crownMesh);

        // 2. Distant Sculpted Mountain Range Silhouette Ring around the horizon
        const mtCount = 34;
        const mtGeo = new THREE.ConeGeometry(1, 1, 6);
        const mtMat = new THREE.MeshStandardMaterial({
            color: 0x2a364c,
            roughness: 0.92,
            metalness: 0.06,
            flatShading: true
        });
        const mtMesh = new THREE.InstancedMesh(mtGeo, mtMat, mtCount);
        for (let i = 0; i < mtCount; i++) {
            const ang = (i / mtCount) * Math.PI * 2;
            const rad = 7400 + Math.random() * 900;
            const mh = 950 + Math.random() * 1400;
            const mw = 1200 + Math.random() * 1100;
            dummy.position.set(Math.cos(ang) * rad, mh * 0.42, Math.sin(ang) * rad);
            dummy.rotation.set(0, Math.random() * Math.PI, 0);
            dummy.scale.set(mw, mh, mw * (0.7 + Math.random() * 0.5));
            dummy.updateMatrix();
            mtMesh.setMatrixAt(i, dummy.matrix);
        }
        mtMesh.instanceMatrix.needsUpdate = true;
        this.scene.add(mtMesh);
    }

    buildStreetlampsAndTrees() {
        // Place sleek futuristic highway streetlamps & palm trees along the 4 grand boulevards
        const lampPositions = [];
        const treePositions = [];

        const step = 280;
        for (let d = 220; d <= WORLD_LIMIT - 250; d += step) {
            // Along N-S Avenue (x = ±48)
            [-48, 48].forEach(side => {
                lampPositions.push({ x: side, z: d, rot: side > 0 ? Math.PI : 0 });
                lampPositions.push({ x: side, z: -d, rot: side > 0 ? Math.PI : 0 });
                if (d % (step * 2) !== 0) {
                    treePositions.push({ x: side * 1.42, z: d + 120 });
                    treePositions.push({ x: side * 1.42, z: -d - 120 });
                }
            });
            // Along E-W Avenue (z = ±48)
            [-48, 48].forEach(side => {
                lampPositions.push({ x: d, z: side, rot: side > 0 ? Math.PI / 2 : -Math.PI / 2 });
                lampPositions.push({ x: -d, z: side, rot: side > 0 ? Math.PI / 2 : -Math.PI / 2 });
                if (d % (step * 2) !== 0) {
                    treePositions.push({ x: d + 120, z: side * 1.42 });
                    treePositions.push({ x: -d - 120, z: side * 1.42 });
                }
            });
        }

        const dummy = new THREE.Object3D();

        // Instanced Lamp Poles
        const poleMat = new THREE.MeshStandardMaterial({ color: 0x252d3a, metalness: 0.82, roughness: 0.3 });
        const bulbMat = new THREE.MeshStandardMaterial({
            color: 0xdff6ff,
            emissive: new THREE.Color(0x9be6ff),
            emissiveIntensity: 1.5
        });
        this.lampEmissiveMats.push(bulbMat);

        const poleMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.35, 0.55, 22, 8), poleMat, lampPositions.length);
        const armMesh  = new THREE.InstancedMesh(new THREE.BoxGeometry(6.5, 0.45, 0.5), poleMat, lampPositions.length);
        const bulbMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(3.2, 0.42, 0.9), bulbMat, lampPositions.length);

        lampPositions.forEach((p, idx) => {
            dummy.position.set(p.x, 11, p.z);
            dummy.rotation.set(0, p.rot, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            poleMesh.setMatrixAt(idx, dummy.matrix);

            const armDx = Math.cos(p.rot) * 3.0;
            const armDz = -Math.sin(p.rot) * 3.0;
            dummy.position.set(p.x + armDx, 21.8, p.z + armDz);
            dummy.updateMatrix();
            armMesh.setMatrixAt(idx, dummy.matrix);

            dummy.position.set(p.x + armDx * 1.35, 21.35, p.z + armDz * 1.35);
            dummy.updateMatrix();
            bulbMesh.setMatrixAt(idx, dummy.matrix);
        });
        poleMesh.instanceMatrix.needsUpdate = true;
        armMesh.instanceMatrix.needsUpdate = true;
        bulbMesh.instanceMatrix.needsUpdate = true;
        this.scene.add(poleMesh, armMesh, bulbMesh);

        // Distinct Glowing Asphalt Streetlamp Light Pools beneath every boulevard streetlamp
        this.lampPoolMat = new THREE.MeshBasicMaterial({
            map: this.textures.lampPool,
            color: 0x7fd8ff,
            transparent: true,
            opacity: 0.0,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        });
        const poolGeo = new THREE.PlaneGeometry(26, 26);
        poolGeo.rotateX(-Math.PI / 2);
        const poolMesh = new THREE.InstancedMesh(poolGeo, this.lampPoolMat, lampPositions.length);
        lampPositions.forEach((p, idx) => {
            const armDx = Math.cos(p.rot) * 6.5;
            const armDz = -Math.sin(p.rot) * 6.5;
            dummy.position.set(p.x + armDx, 0.14, p.z + armDz);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            poolMesh.setMatrixAt(idx, dummy.matrix);
        });
        poolMesh.instanceMatrix.needsUpdate = true;
        this.scene.add(poolMesh);

        // Reflective Cat's-Eye Glowing Road Studs lining all 4 Grand Boulevards
        const studCoords = [];
        for (let d = 70; d <= WORLD_LIMIT - 120; d += 75) {
            [-32.5, 32.5].forEach(side => {
                studCoords.push({ x: side, z: d }, { x: side, z: -d });
                studCoords.push({ x: d, z: side }, { x: -d, z: side });
            });
        }
        this.roadStudMat = new THREE.MeshStandardMaterial({
            color: 0x00f0ff,
            emissive: new THREE.Color(0x00e5ff),
            emissiveIntensity: 1.6,
            roughness: 0.15
        });
        const studGeo = new THREE.BoxGeometry(0.9, 0.22, 1.5);
        const studMesh = new THREE.InstancedMesh(studGeo, this.roadStudMat, studCoords.length);
        studCoords.forEach((s, idx) => {
            dummy.position.set(s.x, 0.12, s.z);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            studMesh.setMatrixAt(idx, dummy.matrix);
        });
        studMesh.instanceMatrix.needsUpdate = true;
        this.scene.add(studMesh);

        // Instanced Stylized Trees (Trunks + Lush Multi-Tier Crowns)
        const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4636, roughness: 0.9 });
        const leafMat  = new THREE.MeshStandardMaterial({ color: 0x246b45, roughness: 0.72, metalness: 0.05 });

        const trunkMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.55, 0.9, 13, 7), trunkMat, treePositions.length);
        const crownA    = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(6.2, 1), leafMat, treePositions.length);
        const crownB    = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(4.4, 1), leafMat, treePositions.length);

        treePositions.forEach((t, idx) => {
            const sc = 0.85 + (idx % 5) * 0.12;
            dummy.position.set(t.x, 6.5 * sc, t.z);
            dummy.rotation.set(0, idx * 0.9, 0);
            dummy.scale.set(sc, sc, sc);
            dummy.updateMatrix();
            trunkMesh.setMatrixAt(idx, dummy.matrix);

            dummy.position.set(t.x, 14.5 * sc, t.z);
            dummy.scale.set(sc * 1.15, sc * 0.82, sc * 1.15);
            dummy.updateMatrix();
            crownA.setMatrixAt(idx, dummy.matrix);

            dummy.position.set(t.x, 18.8 * sc, t.z);
            dummy.scale.set(sc * 0.88, sc * 0.75, sc * 0.88);
            dummy.updateMatrix();
            crownB.setMatrixAt(idx, dummy.matrix);
        });
        trunkMesh.instanceMatrix.needsUpdate = true;
        crownA.instanceMatrix.needsUpdate = true;
        crownB.instanceMatrix.needsUpdate = true;
        this.scene.add(trunkMesh, crownA, crownB);
    }

    buildScenicArchesAndStructures() {
        // Futuristic Monumental Glowing Sector Arches placed along the main avenues
        const archMat = new THREE.MeshStandardMaterial({
            color: 0x1b2333,
            metalness: 0.84,
            roughness: 0.25
        });

        const archCoords = [
            { x: 0, z: 950, rotY: 0, color: 0x00e5ff },
            { x: 0, z: -950, rotY: 0, color: 0xff007f },
            { x: 950, z: 0, rotY: Math.PI / 2, color: 0x00e676 },
            { x: -950, z: 0, rotY: Math.PI / 2, color: 0xffab00 },
            { x: 0, z: 2450, rotY: 0, color: 0x8e24ff },
            { x: 0, z: -2450, rotY: 0, color: 0x00d4ff },
            { x: 2450, z: 0, rotY: Math.PI / 2, color: 0xff1744 },
            { x: -2450, z: 0, rotY: Math.PI / 2, color: 0x00e5ff }
        ];

        archCoords.forEach(a => {
            const group = new THREE.Group();
            group.position.set(a.x, 0, a.z);
            group.rotation.y = a.rotY;

            const archMesh = new THREE.Mesh(
                new THREE.TorusGeometry(46, 2.2, 12, 36, Math.PI),
                archMat
            );
            archMesh.castShadow = true;
            group.add(archMesh);

            const neonTubeMat = new THREE.MeshStandardMaterial({
                color: a.color,
                emissive: new THREE.Color(a.color),
                emissiveIntensity: 2.0
            });
            this.lampEmissiveMats.push(neonTubeMat);
            const neonRing = new THREE.Mesh(
                new THREE.TorusGeometry(43.2, 0.55, 8, 36, Math.PI),
                neonTubeMat
            );
            group.add(neonRing);

            this.scene.add(group);
        });

        // 8 Futuristic Arena Stadium Floodlight Pylons in outer open sectors
        const towerMat = new THREE.MeshStandardMaterial({ color: 0x242c3b, metalness: 0.78, roughness: 0.3 });
        const beaconMat = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            emissive: new THREE.Color(0x88e5ff),
            emissiveIntensity: 2.2
        });
        this.lampEmissiveMats.push(beaconMat);

        for (let i = 0; i < 8; i++) {
            const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
            const r = 1950;
            const tx = Math.cos(ang) * r;
            const tz = Math.sin(ang) * r;

            const tower = new THREE.Group();
            tower.position.set(tx, 0, tz);
            tower.rotation.y = -ang;

            const base = new THREE.Mesh(new THREE.CylinderGeometry(8, 12, 14, 8), towerMat);
            base.position.y = 7;
            tower.add(base);

            const mast = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 6.5, 110, 8), towerMat);
            mast.position.y = 65;
            tower.add(mast);

            const head = new THREE.Mesh(new THREE.BoxGeometry(10, 18, 36), towerMat);
            head.position.set(-4, 124, 0);
            head.rotation.z = 0.25;
            tower.add(head);

            const lampFace = new THREE.Mesh(new THREE.PlaneGeometry(32, 14), beaconMat);
            lampFace.position.set(-9.2, 122.5, 0);
            lampFace.rotation.y = -Math.PI / 2;
            lampFace.rotation.x = 0.25;
            tower.add(lampFace);

            this.scene.add(tower);
            this.obstacles.push({ x: tx, z: tz, r: 15 });
        }
    }

    buildBoostPads() {
        const padMat = new THREE.MeshBasicMaterial({
            map: this.textures.boostChevron,
            transparent: true,
            opacity: 0.92,
            side: THREE.DoubleSide
        });

        const coords = [
            { x: 0, z: 320, rot: 0 },
            { x: 0, z: -320, rot: Math.PI },
            { x: 320, z: 0, rot: Math.PI / 2 },
            { x: -320, z: 0, rot: -Math.PI / 2 },
            { x: 0, z: 1450, rot: 0 },
            { x: 0, z: -1450, rot: Math.PI },
            { x: 1450, z: 0, rot: Math.PI / 2 },
            { x: -1450, z: 0, rot: -Math.PI / 2 },
            { x: 980, z: 980, rot: Math.PI / 4 },
            { x: -980, z: 980, rot: -Math.PI / 4 },
            { x: 980, z: -980, rot: (3 * Math.PI) / 4 },
            { x: -980, z: -980, rot: -(3 * Math.PI) / 4 }
        ];

        coords.forEach(c => {
            const pad = new THREE.Mesh(new THREE.PlaneGeometry(18, 42), padMat);
            pad.rotation.x = -Math.PI / 2;
            pad.rotation.z = -c.rot;
            pad.position.set(c.x, 0.14, c.z);
            this.scene.add(pad);
            this.boostPads.push({ x: c.x, z: c.z, radius: 22, mesh: pad });
        });
    }

    buildCheckpoints(goalCount) {
        // Clear previous checkpoints cleanly
        this.checkpoints.forEach(cp => this.scene.remove(cp.mesh));
        this.checkpoints = [];

        const range = 3100;
        const padBaseGeo = new THREE.CylinderGeometry(28, 32, 0.6, 8);
        const padBaseMat = new THREE.MeshStandardMaterial({ color: 0x181f2c, metalness: 0.85, roughness: 0.25 });
        const ringGeo = new THREE.RingGeometry(24, 34, 48);
        const outerGyroGeo = new THREE.TorusGeometry(13, 0.75, 10, 36);
        const innerGyroGeo = new THREE.TorusGeometry(9, 0.55, 10, 32);
        const crystalGeo = new THREE.OctahedronGeometry(5.5, 0);
        const beamGeo = new THREE.CylinderGeometry(16, 22, 1300, 20, 1, true);

        for (let i = 0; i < goalCount; i++) {
            const group = new THREE.Group();

            // Pick a clean position well away from obstacles and start plaza
            let cx = 0, cz = 0;
            for (let tries = 0; tries < 25; tries++) {
                cx = (Math.random() - 0.5) * range * 2;
                cz = (Math.random() - 0.5) * range * 2;
                const distOrigin = Math.hypot(cx, cz);
                let bad = distOrigin < 360;
                if (!bad) {
                    for (let o = 0; o < this.obstacles.length; o++) {
                        if (Math.hypot(cx - this.obstacles[o].x, cz - this.obstacles[o].z) < this.obstacles[o].r + 70) {
                            bad = true; break;
                        }
                    }
                }
                if (!bad) break;
            }
            group.position.set(cx, 0, cz);

            const base = new THREE.Mesh(padBaseGeo, padBaseMat);
            base.position.y = 0.3;
            base.receiveShadow = true;
            group.add(base);

            const ringMat = new THREE.MeshStandardMaterial({
                color: 0x00d4ff,
                emissive: new THREE.Color(0x00d4ff),
                emissiveIntensity: 2.2,
                side: THREE.DoubleSide
            });
            const ring = new THREE.Mesh(ringGeo, ringMat);
            ring.rotation.x = -Math.PI / 2;
            ring.position.y = 0.75;
            group.add(ring);

            const crystalMat = new THREE.MeshPhysicalMaterial({
                color: 0xffffff,
                emissive: new THREE.Color(0x00d4ff),
                emissiveIntensity: 2.5,
                metalness: 0.3,
                roughness: 0.08,
                clearcoat: 1.0
            });
            const crystal = new THREE.Mesh(crystalGeo, crystalMat);
            crystal.position.y = 14;
            group.add(crystal);

            const gyroMat = new THREE.MeshStandardMaterial({
                color: 0xdceeff,
                emissive: new THREE.Color(0x00d4ff),
                emissiveIntensity: 1.4,
                metalness: 0.9,
                roughness: 0.15
            });
            const gyroOuter = new THREE.Mesh(outerGyroGeo, gyroMat);
            gyroOuter.position.y = 14;
            group.add(gyroOuter);

            const gyroInner = new THREE.Mesh(innerGyroGeo, gyroMat);
            gyroInner.position.y = 14;
            group.add(gyroInner);

            // Volumetric fading gradient beacon beam
            const beamMat = new THREE.MeshBasicMaterial({
                map: this.textures.beaconGradient,
                color: 0x00d4ff,
                transparent: true,
                opacity: 0.65,
                blending: THREE.AdditiveBlending,
                depthWrite: false,
                side: THREE.DoubleSide
            });
            const beam = new THREE.Mesh(beamGeo, beamMat);
            beam.position.y = 650;
            group.add(beam);

            const glowSprite = new THREE.Sprite(new THREE.SpriteMaterial({
                map: this.textures.radialGlow,
                color: 0x00d4ff,
                transparent: true,
                opacity: 0.8,
                blending: THREE.AdditiveBlending,
                depthWrite: false
            }));
            glowSprite.position.y = 14;
            glowSprite.scale.set(42, 42, 1);
            group.add(glowSprite);

            group.visible = false;
            this.scene.add(group);

            this.checkpoints.push({
                mesh: group,
                ring,
                ringMat,
                crystal,
                crystalMat,
                gyroOuter,
                gyroInner,
                gyroMat,
                beam,
                beamMat,
                glowSprite,
                pos: group.position.clone()
            });
        }
        return this.checkpoints;
    }

    update(delta, elapsed, nightFactor) {
        // Animate wet/dry asphalt reflectivity based on weather (smooth cinematic wetness without grazing blowout)
        const isRain = PersistedSettings.weather === 'rain';
        const targetRoughness = isRain ? 0.28 : 0.68;
        this.groundMat.roughness = THREE.MathUtils.lerp(this.groundMat.roughness, targetRoughness, Math.min(1, delta * 3));
        this.groundMat.envMapIntensity = isRain ? 1.38 : 1.05;

        // Skyscraper windows, streetlamps, glowing light pools & road studs respond vividly to dusk/night/rain!
        const nightBoost = 0.22 + nightFactor * 2.25;
        if (this.buildingMat) {
            this.buildingMat.emissiveIntensity = Math.max(0.02, nightFactor * 2.0);
        }
        for (let i = 0; i < this.lampEmissiveMats.length; i++) {
            this.lampEmissiveMats[i].emissiveIntensity = nightBoost;
        }
        if (this.lampPoolMat) {
            const poolAlpha = PersistedSettings.glowEnabled
                ? Math.max(0, (nightFactor - 0.15) * (isRain ? 0.44 : 0.34))
                : 0;
            this.lampPoolMat.opacity = poolAlpha;
        }
        if (this.roadStudMat) {
            this.roadStudMat.emissiveIntensity = 0.4 + nightFactor * 2.8 + (isRain ? 0.6 : 0);
        }
        // Central Plaza 3-point automotive studio showcase lights scale smoothly with time of day
        if (this.plazaStudioLights.length === 3) {
            const boost = 0.65 + nightFactor * 1.45;
            this.plazaStudioLights[0].intensity = 1.15 * boost;
            this.plazaStudioLights[1].intensity = (0.55 + nightFactor * 2.1) * (PersistedSettings.glowEnabled ? 1 : 0.4);
            this.plazaStudioLights[2].intensity = (0.40 + nightFactor * 1.6) * (PersistedSettings.glowEnabled ? 1 : 0.4);
        }

        // Scroll boost pad chevron texture smoothly
        if (this.textures.boostChevron) {
            this.textures.boostChevron.offset.y -= delta * 1.8;
        }

        // Animate visible checkpoints (rotating gyroscopic rings + levitating crystal + pulsing halo)
        for (let i = 0; i < this.checkpoints.length; i++) {
            const cp = this.checkpoints[i];
            if (!cp.mesh.visible) continue;
            cp.crystal.rotation.y = elapsed * 2.2;
            cp.crystal.position.y = 14 + Math.sin(elapsed * 3.0) * 2.2;
            cp.gyroOuter.rotation.x = elapsed * 1.4;
            cp.gyroOuter.rotation.y = elapsed * 0.9;
            cp.gyroInner.rotation.z = -elapsed * 2.1;
            cp.gyroInner.rotation.x = elapsed * 1.1;
            const pulse = 1.0 + Math.sin(elapsed * 4.5) * 0.12;
            cp.ring.scale.set(pulse, pulse, 1);
            cp.glowSprite.visible = PersistedSettings.glowEnabled;
        }

        // Update pooled particle VFX
        this.particles.update(delta);
    }
}

// ============================================================
// High-Performance Pooled 3D Particle & Shockwave VFX Engine
// ============================================================
class ParticleVFXEngine {
    constructor(scene, textures) {
        this.scene = scene;
        this.textures = textures;
        this.pool = [];
        this.shockwaves = [];

        const maxParticles = 240;
        for (let i = 0; i < maxParticles; i++) {
            const mat = new THREE.SpriteMaterial({
                map: textures.radialGlow,
                color: 0xffffff,
                transparent: true,
                opacity: 0,
                blending: THREE.AdditiveBlending,
                depthWrite: false
            });
            const sprite = new THREE.Sprite(mat);
            sprite.visible = false;
            scene.add(sprite);
            this.pool.push({
                sprite,
                mat,
                vel: new THREE.Vector3(),
                life: 0,
                maxLife: 1,
                startSize: 1,
                endSize: 4,
                gravity: 0
            });
        }
        this.cursor = 0;

        // Reusable shockwave rings for core collection / boost pad impacts
        for (let i = 0; i < 6; i++) {
            const swMat = new THREE.MeshBasicMaterial({
                color: 0x00e5ff,
                transparent: true,
                opacity: 0,
                blending: THREE.AdditiveBlending,
                side: THREE.DoubleSide,
                depthWrite: false
            });
            const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.0, 40), swMat);
            ring.rotation.x = -Math.PI / 2;
            ring.visible = false;
            scene.add(ring);
            this.shockwaves.push({ mesh: ring, mat: swMat, life: 0, maxLife: 0.7, maxScale: 95 });
        }
    }

    spawn(x, y, z, vx, vy, vz, colorHex, startSize, endSize, maxLife, gravity = 0, isSmoke = false) {
        if (!PersistedSettings.particlesEnabled) return;
        const p = this.pool[this.cursor];
        this.cursor = (this.cursor + 1) % this.pool.length;

        p.sprite.position.set(x, y, z);
        p.vel.set(vx, vy, vz);
        p.mat.color.setHex(colorHex);
        p.mat.blending = isSmoke ? THREE.NormalBlending : THREE.AdditiveBlending;
        p.mat.map = isSmoke ? this.textures.cloudPuff : this.textures.radialGlow;
        p.life = maxLife;
        p.maxLife = maxLife;
        p.startSize = startSize;
        p.endSize = endSize;
        p.gravity = gravity;
        p.isSmoke = isSmoke;
        p.sprite.scale.set(startSize, startSize, 1);
        p.mat.opacity = isSmoke ? 0.32 : 0.95;
        p.sprite.visible = true;
    }

    emitDriftSmoke(pos, rot, colorHex, intensity) {
        if (!PersistedSettings.particlesEnabled) return;
        const sinR = Math.sin(rot), cosR = Math.cos(rot);
        [-1.4, 1.4].forEach(side => {
            const wx = pos.x - sinR * 2.2 + cosR * side;
            const wz = pos.z - cosR * 2.2 - sinR * side;
            this.spawn(
                wx, 0.35, wz,
                (Math.random() - 0.5) * 4, 2.2 + Math.random() * 2, (Math.random() - 0.5) * 4,
                0xdbe8f5, 1.4, 5.2, 0.55, 0, true
            );
            if (intensity > 0.55 && Math.random() > 0.45) {
                this.spawn(
                    wx, 0.3, wz,
                    -sinR * 12 + (Math.random() - 0.5) * 9, 4 + Math.random() * 6, -cosR * 12 + (Math.random() - 0.5) * 9,
                    colorHex, 0.9, 0.2, 0.35, -18, false
                );
            }
        });
    }

    emitNitroSparks(pos, rot, colorHex) {
        if (!PersistedSettings.particlesEnabled) return;
        const sinR = Math.sin(rot), cosR = Math.cos(rot);
        const ex = pos.x - sinR * 4.2 + (Math.random() - 0.5) * 1.1;
        const ez = pos.z - cosR * 4.2 + (Math.random() - 0.5) * 1.1;
        this.spawn(
            ex, 0.55 + Math.random() * 0.25, ez,
            -sinR * 16 + (Math.random() - 0.5) * 6, 1.5 + Math.random() * 3, -cosR * 16 + (Math.random() - 0.5) * 6,
            Math.random() > 0.4 ? 0x00f0ff : colorHex,
            1.4, 0.25, 0.32, -4, false
        );
    }

    emitCoreBurst(pos, colorHex) {
        if (!PersistedSettings.particlesEnabled) return;
        for (let i = 0; i < 36; i++) {
            const ang = Math.random() * Math.PI * 2;
            const spd = 18 + Math.random() * 52;
            this.spawn(
                pos.x, 8 + Math.random() * 10, pos.z,
                Math.cos(ang) * spd, 12 + Math.random() * 38, Math.sin(ang) * spd,
                i % 3 === 0 ? 0xffffff : colorHex,
                3.8, 0.5, 0.85 + Math.random() * 0.45, -28, false
            );
        }
        // Trigger expanding ground shockwave ring
        const sw = this.shockwaves.find(s => s.life <= 0) || this.shockwaves[0];
        sw.mesh.position.set(pos.x, 1.2, pos.z);
        sw.mat.color.setHex(colorHex);
        sw.life = 0.75;
        sw.maxLife = 0.75;
        sw.maxScale = 110;
        sw.mesh.scale.set(2, 2, 1);
        sw.mesh.visible = true;
    }

    emitFirework(x, y, z, colorHex) {
        if (!PersistedSettings.particlesEnabled) return;
        for (let i = 0; i < 28; i++) {
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.random() * Math.PI;
            const spd = 20 + Math.random() * 36;
            this.spawn(
                x, y, z,
                Math.sin(phi) * Math.cos(theta) * spd,
                Math.cos(phi) * spd,
                Math.sin(phi) * Math.sin(theta) * spd,
                i % 4 === 0 ? 0xffffff : colorHex,
                3.6, 0.4, 1.1 + Math.random() * 0.5, -18, false
            );
        }
    }

    update(delta) {
        for (let i = 0; i < this.pool.length; i++) {
            const p = this.pool[i];
            if (p.life <= 0) continue;
            p.life -= delta;
            if (p.life <= 0) {
                p.sprite.visible = false;
                continue;
            }
            const t = 1 - p.life / p.maxLife;
            p.vel.y += p.gravity * delta;
            p.sprite.position.addScaledVector(p.vel, delta);
            const sz = p.startSize + (p.endSize - p.startSize) * t;
            p.sprite.scale.set(sz, sz, 1);
            p.mat.opacity = (p.isSmoke ? 0.3 : 0.95) * (1 - t);
        }

        for (let i = 0; i < this.shockwaves.length; i++) {
            const sw = this.shockwaves[i];
            if (sw.life <= 0) continue;
            sw.life -= delta;
            if (sw.life <= 0) {
                sw.mesh.visible = false;
                continue;
            }
            const t = 1 - sw.life / sw.maxLife;
            const sc = 4 + t * sw.maxScale;
            sw.mesh.scale.set(sc, sc, 1);
            sw.mat.opacity = (1 - t) * 0.85;
        }
    }
}
