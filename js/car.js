// ============================================================
// SPEED ARENA Beta 4.0 - Photorealistic Procedural Hypercar
// ============================================================

function createHypercarModel(id, colorHex, textures) {
    const root = new THREE.Group();
    const bodyGroup = new THREE.Group(); // Suspends & rolls independently of wheels
    root.add(bodyGroup);

    const finish = PAINT_FINISHES[PersistedSettings.paintFinish] || PAINT_FINISHES.metallic;

    // 1. Photorealistic PBR Materials
    const paintMat = new THREE.MeshPhysicalMaterial({
        color: colorHex,
        metalness: finish.metalness,
        roughness: finish.roughness,
        clearcoat: finish.clearcoat,
        clearcoatRoughness: finish.clearcoatRoughness,
        reflectivity: 1.0,
        envMapIntensity: 1.4
    });

    const carbonMat = new THREE.MeshPhysicalMaterial({
        color: 0x1e222a,
        map: textures.carbonFiber,
        roughness: 0.34,
        metalness: 0.45,
        clearcoat: 0.65,
        clearcoatRoughness: 0.2,
        envMapIntensity: 1.0
    });

    const glassMat = new THREE.MeshPhysicalMaterial({
        color: 0x070d18,
        metalness: 0.85,
        roughness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        transparent: true,
        opacity: 0.82,
        envMapIntensity: 1.8
    });

    const chromeMat = new THREE.MeshStandardMaterial({
        color: 0xdce4f0,
        metalness: 0.98,
        roughness: 0.08,
        envMapIntensity: 1.6
    });

    const darkMetalMat = new THREE.MeshStandardMaterial({
        color: 0x13161d,
        metalness: 0.72,
        roughness: 0.42
    });

    const interiorMat = new THREE.MeshStandardMaterial({
        color: 0x1a1d24,
        roughness: 0.82,
        metalness: 0.1
    });

    const accentEmissiveMat = new THREE.MeshStandardMaterial({
        color: colorHex,
        emissive: new THREE.Color(colorHex),
        emissiveIntensity: 2.2,
        roughness: 0.2
    });

    const headlightMat = new THREE.MeshStandardMaterial({
        color: 0xf4fbff,
        emissive: new THREE.Color(0xdcf4ff),
        emissiveIntensity: 3.0,
        roughness: 0.1
    });

    const tailLightMat = new THREE.MeshStandardMaterial({
        color: 0xff102a,
        emissive: new THREE.Color(0xff0a22),
        emissiveIntensity: 1.8,
        roughness: 0.15
    });

    const caliperMat = new THREE.MeshStandardMaterial({
        color: colorHex,
        metalness: 0.6,
        roughness: 0.25,
        emissive: new THREE.Color(colorHex),
        emissiveIntensity: 0.25
    });

    // 2. Sculpted Aerodynamic Main Monocoque Silhouette (Extruded in YZ, rotated to +Z forward)
    const bodyShape = new THREE.Shape();
    bodyShape.moveTo(-3.45, 0.44);
    bodyShape.lineTo(3.55, 0.34);     // Lower belly to razor front nose
    bodyShape.quadraticCurveTo(3.72, 0.48, 3.48, 0.66); // Nose tip curve
    bodyShape.lineTo(2.55, 0.88);     // Sculpted low hood
    bodyShape.quadraticCurveTo(1.75, 0.98, 1.38, 1.04); // Base of windshield
    bodyShape.lineTo(0.45, 1.46);     // Steep raked windshield line
    bodyShape.quadraticCurveTo(-0.35, 1.54, -1.35, 1.34); // Roofline teardrop taper
    bodyShape.lineTo(-2.85, 1.08);    // Fastback engine deck
    bodyShape.lineTo(-3.58, 0.98);    // Rear deck edge
    bodyShape.lineTo(-3.62, 0.56);    // Rear fascia
    bodyShape.closePath();

    const mainBodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
        depth: 2.08,
        bevelEnabled: true,
        bevelSegments: 4,
        steps: 1,
        bevelSize: 0.13,
        bevelThickness: 0.13
    });
    mainBodyGeo.translate(0, 0, -1.04);
    mainBodyGeo.rotateY(-Math.PI / 2); // Maps shape +X -> +Z (forward)
    const mainBody = new THREE.Mesh(mainBodyGeo, paintMat);
    mainBody.castShadow = true;
    mainBody.receiveShadow = true;
    bodyGroup.add(mainBody);

    // 3. Sculpted Widebody Left & Right Fender Haunches
    const fenderShape = new THREE.Shape();
    fenderShape.moveTo(-3.42, 0.42);
    fenderShape.lineTo(-2.82, 0.42);
    fenderShape.quadraticCurveTo(-2.20, 1.22, -1.58, 0.42); // Rear wheel arch cutout
    fenderShape.lineTo(1.48, 0.40);
    fenderShape.quadraticCurveTo(2.10, 1.15, 2.72, 0.38);   // Front wheel arch cutout
    fenderShape.lineTo(3.45, 0.38);
    fenderShape.quadraticCurveTo(3.48, 0.72, 2.75, 0.96);   // Front fender crest
    fenderShape.quadraticCurveTo(2.08, 1.18, 1.25, 1.00);   // Hood shoulder
    fenderShape.lineTo(-1.15, 1.06);                        // Door waist
    fenderShape.quadraticCurveTo(-2.18, 1.32, -3.48, 1.05); // Muscular rear haunch
    fenderShape.closePath();

    const fenderGeo = new THREE.ExtrudeGeometry(fenderShape, {
        depth: 0.42,
        bevelEnabled: true,
        bevelSegments: 3,
        steps: 1,
        bevelSize: 0.08,
        bevelThickness: 0.09
    });
    fenderGeo.translate(0, 0, -0.21);
    fenderGeo.rotateY(-Math.PI / 2);

    [-1.42, 1.42].forEach(sideX => {
        const fender = new THREE.Mesh(fenderGeo, paintMat);
        fender.position.x = sideX;
        fender.castShadow = true;
        fender.receiveShadow = true;
        bodyGroup.add(fender);

        // Dark recessed wheel well arch liners (axis along X, arch over +Y)
        const linerMat = new THREE.MeshStandardMaterial({
            color: 0x0e1015,
            roughness: 0.85,
            metalness: 0.2,
            side: THREE.DoubleSide
        });
        [-2.2, 2.1].forEach(wheelZ => {
            const liner = new THREE.Mesh(
                new THREE.CylinderGeometry(0.66, 0.66, 0.56, 20, 1, true, 0, Math.PI),
                linerMat
            );
            liner.rotation.z = Math.PI / 2;
            liner.position.set(sideX * 0.96, 0.52, wheelZ);
            bodyGroup.add(liner);
        });

        // Side carbon air intake blades & sculpted door aero slash
        const intake = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.42, 1.45), carbonMat);
        intake.position.set(sideX * 1.06, 0.72, -0.58);
        bodyGroup.add(intake);

        const doorSlash = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 2.25), darkMetalMat);
        doorSlash.position.set(sideX * 1.15, 0.74, 0.15);
        doorSlash.rotation.x = -0.06;
        bodyGroup.add(doorSlash);

        // Sleek carbon side skirt
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 3.05), carbonMat);
        skirt.position.set(sideX * 1.12, 0.36, -0.05);
        skirt.castShadow = true;
        bodyGroup.add(skirt);

        // Illuminated side accent blade
        const sideGlow = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 2.6), accentEmissiveMat);
        sideGlow.position.set(sideX * 1.24, 0.36, -0.05);
        bodyGroup.add(sideGlow);

        // Aero carbon wing mirrors
        const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.12), carbonMat);
        mirrorArm.position.set(sideX * 1.02, 1.12, 0.98);
        mirrorArm.rotation.z = sideX > 0 ? 0.22 : -0.22;
        bodyGroup.add(mirrorArm);

        const mirrorPod = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.26), paintMat);
        mirrorPod.position.set(sideX * 1.18, 1.18, 0.96);
        bodyGroup.add(mirrorPod);
    });

    // 4. Panoramic Tinted Cockpit Canopy + Detailed Interior
    const canopyShape = new THREE.Shape();
    canopyShape.moveTo(-1.85, 1.06);
    canopyShape.lineTo(1.52, 0.98);
    canopyShape.lineTo(0.46, 1.50);
    canopyShape.quadraticCurveTo(-0.35, 1.59, -1.42, 1.38);
    canopyShape.closePath();

    const canopyGeo = new THREE.ExtrudeGeometry(canopyShape, {
        depth: 1.72,
        bevelEnabled: true,
        bevelSegments: 4,
        steps: 1,
        bevelSize: 0.11,
        bevelThickness: 0.14
    });
    canopyGeo.translate(0, 0, -0.86);
    canopyGeo.rotateY(-Math.PI / 2);
    const canopy = new THREE.Mesh(canopyGeo, glassMat);
    canopy.castShadow = true;
    bodyGroup.add(canopy);

    // Carbon Roof Spine / Air Scoop
    const roofScoop = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.14, 1.45), carbonMat);
    roofScoop.position.set(0, 1.56, -0.58);
    bodyGroup.add(roofScoop);

    // Visible Interior Bucket Seats & Glowing Telemetry Dash
    [-0.42, 0.42].forEach(sx => {
        const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.14), interiorMat);
        seatBack.position.set(sx, 1.08, -0.52);
        seatBack.rotation.x = -0.25;
        bodyGroup.add(seatBack);
    });
    const dashGlow = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.06, 0.08), accentEmissiveMat);
    dashGlow.position.set(0, 1.08, 0.85);
    bodyGroup.add(dashGlow);

    // 5. Front Carbon Splitter, Grille, Hood Vents & Angular LED Headlights
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(3.38, 0.10, 1.15), carbonMat);
    splitter.position.set(0, 0.30, 3.22);
    splitter.castShadow = true;
    bodyGroup.add(splitter);

    const frontGrille = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.28, 0.25), darkMetalMat);
    frontGrille.position.set(0, 0.46, 3.56);
    bodyGroup.add(frontGrille);

    // Sculpted hood air extractor vent
    const hoodVent = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.06, 0.92), carbonMat);
    hoodVent.position.set(0, 0.93, 2.28);
    hoodVent.rotation.x = 0.18;
    bodyGroup.add(hoodVent);

    // Dual angular LED DRL + Projector Headlights
    const headlightHaloSprites = [];
    [-1.12, 1.12].forEach(hx => {
        const hlHousing = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.16, 0.42), darkMetalMat);
        hlHousing.position.set(hx, 0.72, 3.36);
        hlHousing.rotation.y = hx > 0 ? 0.24 : -0.24;
        bodyGroup.add(hlHousing);

        const drl = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 0.12), headlightMat);
        drl.position.set(hx, 0.74, 3.55);
        drl.rotation.y = hx > 0 ? 0.24 : -0.24;
        bodyGroup.add(drl);

        // Sleek road-hugging volumetric additive headlight beam cone with smooth fade
        const beamGeo = new THREE.ConeGeometry(2.2, 22, 16, 1, true);
        beamGeo.translate(0, -11, 0);
        beamGeo.rotateX(-Math.PI / 2); // Point toward +Z
        const beamMat = new THREE.MeshBasicMaterial({
            map: textures.beaconGradient,
            color: 0xdaf2ff,
            transparent: true,
            opacity: 0.10,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            side: THREE.DoubleSide
        });
        const beam = new THREE.Mesh(beamGeo, beamMat);
        beam.position.set(hx, 0.46, 3.58);
        beam.scale.set(0.95, 0.16, 1.0); // Ultra-low road-hugging projector spread
        beam.rotation.x = 0.025;
        bodyGroup.add(beam);
        headlightHaloSprites.push(beam);

        // Headlight lens flare sprite + subtle anamorphic cinema streak
        const flare = new THREE.Sprite(new THREE.SpriteMaterial({
            map: textures.anamorphicFlare,
            color: 0xe6f7ff,
            transparent: true,
            opacity: 0.65,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        }));
        flare.position.set(hx, 0.74, 3.64);
        flare.scale.set(3.2, 0.85, 1);
        bodyGroup.add(flare);
        headlightHaloSprites.push(flare);
    });

    // 6. Rear Engine Louvers, Active GT Wing, Full-Width LED Tail Bar, Diffuser & Quad Exhausts
    for (let i = 0; i < 4; i++) {
        const louver = new THREE.Mesh(new THREE.BoxGeometry(1.55 - i * 0.06, 0.05, 0.24), carbonMat);
        louver.position.set(0, 1.32 - i * 0.07, -1.65 - i * 0.38);
        louver.rotation.x = -0.22;
        bodyGroup.add(louver);
    }
    // Subtle glowing twin-turbo engine bay heart
    const engineCore = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 1.25), accentEmissiveMat);
    engineCore.position.set(0, 1.10, -2.18);
    bodyGroup.add(engineCore);

    // Active GT Rear Wing Group (tilts under braking!)
    const wingPivot = new THREE.Group();
    wingPivot.position.set(0, 1.54, -3.28);
    bodyGroup.add(wingPivot);

    const wingMain = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.09, 0.56), carbonMat);
    wingMain.castShadow = true;
    wingPivot.add(wingMain);

    [-1.63, 1.63].forEach(wx => {
        const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.44, 0.72), paintMat);
        endplate.position.set(wx, -0.04, 0.02);
        wingPivot.add(endplate);
    });

    // Twin swan-neck carbon wing struts
    [-0.78, 0.78].forEach(sx => {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.56, 0.28), carbonMat);
        strut.position.set(sx, 1.28, -3.22);
        strut.rotation.x = 0.22;
        strut.castShadow = true;
        bodyGroup.add(strut);
    });

    // Full-Width Cyber LED Taillight Bar
    const tailHousing = new THREE.Mesh(new THREE.BoxGeometry(2.96, 0.24, 0.18), darkMetalMat);
    tailHousing.position.set(0, 0.90, -3.58);
    bodyGroup.add(tailHousing);

    const tailBar = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.09, 0.08), tailLightMat);
    tailBar.position.set(0, 0.92, -3.65);
    bodyGroup.add(tailBar);

    const tailGlowSprites = [];
    [-1.12, 1.12].forEach(tx => {
        const tFlare = new THREE.Sprite(new THREE.SpriteMaterial({
            map: textures.radialGlow,
            color: 0xff1133,
            transparent: true,
            opacity: 0.55,
            blending: THREE.AdditiveBlending,
            depthWrite: false
        }));
        tFlare.position.set(tx, 0.92, -3.72);
        tFlare.scale.set(2.2, 1.1, 1);
        bodyGroup.add(tFlare);
        tailGlowSprites.push(tFlare);
    });

    // Aggressive Rear Diffuser with Vertical Aero Fins
    const diffuserBase = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.30, 0.55), carbonMat);
    diffuserBase.position.set(0, 0.42, -3.45);
    bodyGroup.add(diffuserBase);
    for (let f = -4; f <= 4; f++) {
        if (f === 0) continue;
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.58), carbonMat);
        fin.position.set(f * 0.28, 0.40, -3.52);
        bodyGroup.add(fin);
    }

    // Quad Titanium Exhausts + Dynamic Nitro Afterburner Flames
    const exhaustFlames = [];
    const flameMat = new THREE.MeshBasicMaterial({
        color: 0x38d9ff,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const flameInnerMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });

    [-0.64, -0.42, 0.42, 0.64].forEach(ex => {
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.35, 14), chromeMat);
        pipe.rotation.x = Math.PI / 2;
        pipe.position.set(ex, 0.54, -3.62);
        bodyGroup.add(pipe);

        const outerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.16, 2.4, 10), flameMat);
        outerFlame.rotation.x = -Math.PI / 2; // Point backward (-Z)
        outerFlame.position.set(ex, 0.54, -4.85);
        bodyGroup.add(outerFlame);

        const innerFlame = new THREE.Mesh(new THREE.ConeGeometry(0.08, 1.35, 8), flameInnerMat);
        innerFlame.rotation.x = -Math.PI / 2;
        innerFlame.position.set(ex, 0.54, -4.35);
        bodyGroup.add(innerFlame);

        exhaustFlames.push({ outer: outerFlame, inner: innerFlame });
    });

    // 7. 4 Photorealistic Wheels (Front Steerable Knuckles, Spinning Rims, Static Brake Calipers)
    const wheels = [];
    const frontSteerPivots = [];

    const tireMat = new THREE.MeshStandardMaterial({
        color: 0x16181c,
        map: textures.tireTread,
        bumpMap: textures.tireTread,
        bumpScale: 0.04,
        roughness: 0.85,
        metalness: 0.08
    });
    const rimMat = new THREE.MeshStandardMaterial({
        color: 0xc2ccd9,
        metalness: 0.94,
        roughness: 0.16,
        envMapIntensity: 1.5
    });
    const discMat = new THREE.MeshStandardMaterial({
        map: textures.brakeDisc,
        metalness: 0.85,
        roughness: 0.30,
        emissive: new THREE.Color(0xff3800),
        emissiveIntensity: 0.0
    });

    const wheelSpecs = [
        { x:  1.48, y: 0.50, z:  2.10, isFront: true,  r: 0.50, w: 0.44 },
        { x: -1.48, y: 0.50, z:  2.10, isFront: true,  r: 0.50, w: 0.44 },
        { x:  1.52, y: 0.54, z: -2.20, isFront: false, r: 0.54, w: 0.54 },
        { x: -1.52, y: 0.54, z: -2.20, isFront: false, r: 0.54, w: 0.54 }
    ];

    wheelSpecs.forEach(spec => {
        const steerPivot = new THREE.Group();
        steerPivot.position.set(spec.x, spec.y, spec.z);
        root.add(steerPivot);
        if (spec.isFront) frontSteerPivots.push(steerPivot);

        const spinGroup = new THREE.Group();
        steerPivot.add(spinGroup);

        // Main rubber tire tread
        const tire = new THREE.Mesh(new THREE.CylinderGeometry(spec.r, spec.r, spec.w, 28), tireMat);
        tire.rotation.z = Math.PI / 2;
        tire.castShadow = true;
        spinGroup.add(tire);

        const sideSign = spec.x > 0 ? 1 : -1;

        // Recessed dark inner barrel (leaves outer face open to showcase alloy spokes & brake disc!)
        const barrel = new THREE.Mesh(
            new THREE.CylinderGeometry(spec.r * 0.71, spec.r * 0.71, spec.w * 0.62, 24),
            darkMetalMat
        );
        barrel.rotation.z = Math.PI / 2;
        barrel.position.x = -sideSign * (spec.w * 0.12);
        spinGroup.add(barrel);

        // Rim outer lip
        const lip = new THREE.Mesh(new THREE.TorusGeometry(spec.r * 0.70, 0.036, 8, 28), rimMat);
        lip.rotation.y = Math.PI / 2;
        lip.position.x = sideSign * (spec.w * 0.49);
        spinGroup.add(lip);

        // 5 Twin-Spoke Star Alloy Rim (proud of barrel so metallic spokes gleam!)
        for (let s = 0; s < 5; s++) {
            const ang = (s / 5) * Math.PI * 2;
            [-0.14, 0.14].forEach(off => {
                const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.055, spec.r * 0.68, 0.058), rimMat);
                const a = ang + off;
                spoke.position.set(
                    sideSign * (spec.w * 0.46),
                    Math.cos(a) * spec.r * 0.34,
                    Math.sin(a) * spec.r * 0.34
                );
                spoke.rotation.x = a;
                spinGroup.add(spoke);
            });
        }

        // Center-lock anodized hub nut
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.14, 14), caliperMat);
        hub.rotation.z = Math.PI / 2;
        hub.position.x = sideSign * (spec.w * 0.48);
        spinGroup.add(hub);

        // Cross-drilled ceramic brake disc visible behind spokes
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(spec.r * 0.56, spec.r * 0.56, 0.05, 22), discMat);
        disc.rotation.z = Math.PI / 2;
        disc.position.x = sideSign * (spec.w * 0.24);
        spinGroup.add(disc);

        // Static painted brake caliper (attached to steerPivot, NOT spinGroup!)
        const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.18), caliperMat);
        caliper.position.set(sideSign * (spec.w * 0.28), 0.12, spec.isFront ? -spec.r * 0.42 : spec.r * 0.42);
        steerPivot.add(caliper);

        wheels.push({ spinGroup, radius: spec.r });
    });

    // 8. Grounded Contact Ambient Occlusion Shadow + Neon Underglow + Dynamic Brake & Nitro Lights
    const aoShadowMat = new THREE.MeshBasicMaterial({
        map: textures.contactShadow,
        transparent: true,
        opacity: 0.78,
        depthWrite: false
    });
    const aoShadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 8.8), aoShadowMat);
    aoShadowPlane.rotation.x = -Math.PI / 2;
    aoShadowPlane.position.y = 0.025;
    root.add(aoShadowPlane);

    const underglowMat = new THREE.MeshBasicMaterial({
        map: textures.radialGlow,
        color: colorHex,
        transparent: true,
        opacity: 0.62,
        blending: THREE.AdditiveBlending,
        depthWrite: false
    });
    const underglowPlane = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 12.5), underglowMat);
    underglowPlane.rotation.x = -Math.PI / 2;
    underglowPlane.position.y = 0.04;
    root.add(underglowPlane);

    const underglowLight = new THREE.PointLight(colorHex, 1.8, 36, 1.6);
    underglowLight.position.set(0, 1.15, 0);
    root.add(underglowLight);

    // Unified Dynamic Rear Light (casts crimson glow on braking, vivid flickering cyan-blue on Nitro!)
    const rearActionLight = new THREE.PointLight(0xff1030, 0.4, 30, 1.6);
    rearActionLight.position.set(0, 0.82, -4.5);
    root.add(rearActionLight);

    // Real dynamic Headlight SpotLight (projects forward onto road & landmarks!)
    const headSpot = new THREE.SpotLight(0xe6f5ff, 0.0, 240, Math.PI / 4.0, 0.55, 1.25);
    headSpot.position.set(0, 1.15, 3.4);
    const headTarget = new THREE.Object3D();
    headTarget.position.set(0, 0.0, 44);
    root.add(headSpot);
    root.add(headTarget);
    headSpot.target = headTarget;

    let brakeHeat = 0;

    // Helper methods for live color/finish/animation updates
    const carVisuals = {
        root,
        bodyGroup,
        paintMat,
        accentEmissiveMat,
        caliperMat,
        tailLightMat,
        headlightMat,
        underglowMat,
        underglowLight,
        headSpot,
        headlightHaloSprites,
        tailGlowSprites,
        wingPivot,
        wheels,
        frontSteerPivots,
        exhaustFlames,
        flameMat,
        flameInnerMat,

        setColor(newHex) {
            paintMat.color.setHex(newHex);
            accentEmissiveMat.color.setHex(newHex);
            accentEmissiveMat.emissive.setHex(newHex);
            caliperMat.color.setHex(newHex);
            caliperMat.emissive.setHex(newHex);
            underglowMat.color.setHex(newHex);
            underglowLight.color.setHex(newHex);
        },

        setFinish(finishKey) {
            const f = PAINT_FINISHES[finishKey] || PAINT_FINISHES.metallic;
            paintMat.metalness = f.metalness;
            paintMat.roughness = f.roughness;
            paintMat.clearcoat = f.clearcoat;
            paintMat.clearcoatRoughness = f.clearcoatRoughness;
            paintMat.needsUpdate = true;
        },

        updateVisualState(delta, elapsed, vel, steerAngle, accelInput, brakeInput, isBoosting, nightFactor) {
            // 1. Wheel spin & steering
            const linearSpeed = vel * 2.0; // Matches position step vel * delta * 2
            for (let i = 0; i < wheels.length; i++) {
                wheels[i].spinGroup.rotation.x += (linearSpeed * delta) / wheels[i].radius;
            }
            const targetSteer = THREE.MathUtils.clamp(steerAngle * 0.45, -0.52, 0.52);
            for (let i = 0; i < frontSteerPivots.length; i++) {
                frontSteerPivots[i].rotation.y = THREE.MathUtils.lerp(
                    frontSteerPivots[i].rotation.y, targetSteer, Math.min(1, delta * 12)
                );
            }

            // 2. Suspension body pitch (nose-up on boost/accel, nose-dive on braking) & roll
            const targetPitch = brakeInput ? 0.045 : (isBoosting ? -0.048 : (accelInput ? -0.022 : 0));
            const targetRoll  = -steerAngle * Math.min(1, Math.abs(vel) / 80) * 0.068;
            const subtleIdle  = Math.sin(elapsed * 22) * (0.004 + Math.min(0.012, Math.abs(vel) * 0.0001));
            bodyGroup.rotation.x = THREE.MathUtils.lerp(bodyGroup.rotation.x, targetPitch, Math.min(1, delta * 8));
            bodyGroup.rotation.z = THREE.MathUtils.lerp(bodyGroup.rotation.z, targetRoll, Math.min(1, delta * 8));
            bodyGroup.position.y = subtleIdle;

            // 3. Active GT Wing Airbrake Tilt
            const targetWing = brakeInput ? -0.45 : (isBoosting ? 0.08 : -0.05);
            wingPivot.rotation.x = THREE.MathUtils.lerp(wingPivot.rotation.x, targetWing, Math.min(1, delta * 10));

            // 4. Tail / Brake light intensity + Ceramic Brake Rotor Thermal Glow
            const brakeIntensity = brakeInput ? 5.6 : (1.5 + nightFactor * 1.5);
            tailLightMat.emissiveIntensity = THREE.MathUtils.lerp(tailLightMat.emissiveIntensity, brakeIntensity, Math.min(1, delta * 14));

            // Ceramic rotors heat up & glow fiery ember-orange during hard high-speed braking!
            if (brakeInput && Math.abs(vel) > 25) {
                brakeHeat = Math.min(1, brakeHeat + delta * 1.8);
            } else {
                brakeHeat = Math.max(0, brakeHeat - delta * 0.45);
            }
            discMat.emissiveIntensity = brakeHeat * 3.5;

            // Ground Contact Ambient Occlusion adjusts naturally with daylight/night
            aoShadowMat.opacity = 0.76 - nightFactor * 0.24;

            tailGlowSprites.forEach(s => {
                s.material.opacity = PersistedSettings.glowEnabled
                    ? (brakeInput ? 0.94 : (0.34 + nightFactor * 0.44))
                    : 0.15;
                const sc = brakeInput ? 3.4 : 2.1;
                s.scale.set(sc, sc * 0.52, 1);
            });

            // 5. Headlights & Underglow auto-brighten at twilight/night/rain
            const isRain = PersistedSettings.weather === 'rain';
            const lightNeed = Math.max(nightFactor, isRain ? 0.65 : 0.0);
            headSpot.intensity = lightNeed * 4.4;
            headlightMat.emissiveIntensity = 1.6 + lightNeed * 3.5;

            headlightHaloSprites.forEach(obj => {
                if (obj.isMesh) {
                    obj.visible = PersistedSettings.glowEnabled && lightNeed > 0.18;
                    obj.material.opacity = lightNeed * 0.10;
                } else {
                    obj.visible = PersistedSettings.glowEnabled;
                    obj.material.opacity = 0.25 + lightNeed * 0.68;
                }
            });

            underglowPlane.visible = PersistedSettings.glowEnabled;
            underglowMat.opacity = 0.22 + lightNeed * 0.58 + (isBoosting ? 0.22 : 0);
            underglowLight.intensity = 0.6 + lightNeed * 2.4 + (isBoosting ? 1.4 : 0);

            // 6. Quad Exhaust Nitro Afterburner Flames + Unified Rear Dynamic Light (Nitro Cyan / Brake Crimson)
            const flameTarget = isBoosting ? 1.0 : 0.0;
            const flicker = 0.82 + Math.random() * 0.42;
            flameMat.opacity = THREE.MathUtils.lerp(flameMat.opacity, flameTarget * 0.88, Math.min(1, delta * 18));
            flameInnerMat.opacity = THREE.MathUtils.lerp(flameInnerMat.opacity, flameTarget * 0.96, Math.min(1, delta * 18));

            if (isBoosting) {
                rearActionLight.color.setHex(0x00e8ff);
                rearActionLight.intensity = 3.6 * flicker;
            } else if (brakeInput) {
                rearActionLight.color.setHex(0xff1030);
                rearActionLight.intensity = THREE.MathUtils.lerp(rearActionLight.intensity, 3.4, Math.min(1, delta * 14));
            } else {
                rearActionLight.color.setHex(0xff1030);
                rearActionLight.intensity = THREE.MathUtils.lerp(rearActionLight.intensity, 0.35 + nightFactor * 0.8, Math.min(1, delta * 10));
            }
            exhaustFlames.forEach(f => {
                const visible = flameMat.opacity > 0.03;
                f.outer.visible = visible;
                f.inner.visible = visible;
                if (visible) {
                    f.outer.scale.set(1, flicker * (0.9 + Math.min(0.6, Math.abs(vel) / 220)), 1);
                    f.inner.scale.set(1, flicker, 1);
                }
            });
        }
    };

    const camera = new THREE.PerspectiveCamera(PersistedSettings.baseFov, 1, 0.25, 13000);

    return {
        id,
        mesh: root,
        visuals: carVisuals,
        camera,
        pos: new THREE.Vector3(),
        rot: 0,
        vel: 0,
        lateralVel: 0,
        steerVisual: 0,
        nitro: 100,
        isBoosting: false,
        driftAmount: 0,
        topSpeedKmh: 0,
        gear: 1,
        lastGear: 1,
        engineRpm: 1150,
        throttleLoad: 0,
        rpmNorm: 0.15,
        shiftFlashTimer: 0,
        oobTimer: 0,
        targetIndex: 0,
        color: new THREE.Color(colorHex),
        aiTargetRot: 0,
        mistakeTimer: 0,
        lastMistakeOffset: new THREE.Vector3(),
        boostPadCooldown: 0,
        camShake: 0,
        smoothCamPos: new THREE.Vector3(),
        smoothCamLook: new THREE.Vector3(),
        smoothCamRot: 0,
        smoothBackDist: 14.5,
        smoothCamHeight: 4.9
    };
}
