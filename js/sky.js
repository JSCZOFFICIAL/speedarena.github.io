// ============================================================
// SPEED ARENA Beta 4.0 - Dynamic Day-Night Sky, IBL & Weather
// ============================================================

class SkyLightingEngine {
    constructor(scene, renderer, textures) {
        this.scene = scene;
        this.renderer = renderer;
        this.textures = textures;

        this.currentHour = this.getRealHour();
        this.cycleHour = this.currentHour;
        this.atmosphere = sampleTimeAtmosphere(this.currentHour);
        this.sunDir = new THREE.Vector3(0.4, 0.7, 0.3).normalize();
        this.moonDir = new THREE.Vector3(-0.4, 0.5, -0.3).normalize();

        this.lastEnvHour = -999;
        this.envTarget = null;
        this.pmrem = null;
        this.envScene = null;
        this.envSkyMat = null;
        this.envSunOrb = null;

        this.clouds = [];
        this.rainSystem = null;
        this.rainPositions = null;
        this.starMat = null;
        this.lastUiClockText = '';
        this.lastUiPhase = '';

        this.initLights();
        this.initSkyDome();
        this.initCelestialBodies();
        this.initStars();
        this.initClouds();
        this.initRain();
        this.initIBL();

        this.applyTime(this.currentHour, true);
    }

    getRealHour() {
        const now = new Date();
        return now.getHours() + now.getMinutes() / 60 + now.getSeconds() / 3600;
    }

    initLights() {
        // Hemisphere sky/ground ambient bounce
        this.hemiLight = new THREE.HemisphereLight(0xd0ecff, 0x3a404d, 0.85);
        this.scene.add(this.hemiLight);

        // Primary Sun / Moon shadow-casting directional light (tight high-density shadow frustum!)
        this.sunLight = new THREE.DirectionalLight(0xffffff, 1.9);
        this.sunLight.position.set(160, 260, 120);
        this.sunLight.castShadow = true;
        this.sunLight.shadow.mapSize.set(2048, 2048);
        this.sunLight.shadow.camera.near = 25;
        this.sunLight.shadow.camera.far = 760;
        const d = 105;
        this.sunLight.shadow.camera.left = -d;
        this.sunLight.shadow.camera.right = d;
        this.sunLight.shadow.camera.top = d;
        this.sunLight.shadow.camera.bottom = -d;
        this.sunLight.shadow.bias = -0.00035;
        this.sunLight.shadow.normalBias = 0.035;
        this.scene.add(this.sunLight);
        this.scene.add(this.sunLight.target);

        // Cool counter-rim directional light for sculpted metallic edge highlights
        this.rimLight = new THREE.DirectionalLight(0x56b4ff, 0.55);
        this.rimLight.position.set(-140, 72, -170);
        this.scene.add(this.rimLight);

        // Subtle warm bounce fill from opposite horizon to reveal fender contours in shadow
        this.fillLight = new THREE.DirectionalLight(0xffcfa6, 0.28);
        this.fillLight.position.set(120, 42, -140);
        this.scene.add(this.fillLight);
    }

    initSkyDome() {
        this.skyUniforms = {
            uTopColor:     { value: new THREE.Color(0x1268c4) },
            uMidColor:     { value: new THREE.Color(0x4da6eb) },
            uHorizonColor: { value: new THREE.Color(0xd4eeff) },
            uGroundColor:  { value: new THREE.Color(0x3a4555) },
            uSunDir:       { value: new THREE.Vector3(0.4, 0.7, 0.3) },
            uSunColor:     { value: new THREE.Color(0xfff4d6) },
            uSunGlow:      { value: 1.0 }
        };

        const skyGeo = new THREE.SphereGeometry(9800, 40, 24);
        const skyMat = new THREE.ShaderMaterial({
            uniforms: this.skyUniforms,
            side: THREE.BackSide,
            depthWrite: false,
            fog: false,
            vertexShader: `
                varying vec3 vWorldDir;
                void main() {
                    vec4 wp = modelMatrix * vec4(position, 1.0);
                    vWorldDir = normalize(position);
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform vec3 uTopColor;
                uniform vec3 uMidColor;
                uniform vec3 uHorizonColor;
                uniform vec3 uGroundColor;
                uniform vec3 uSunDir;
                uniform vec3 uSunColor;
                uniform float uSunGlow;
                varying vec3 vWorldDir;

                void main() {
                    vec3 dir = normalize(vWorldDir);
                    float h = dir.y;
                    vec3 col;
                    if (h >= 0.0) {
                        float t1 = smoothstep(0.0, 0.24, h);
                        float t2 = smoothstep(0.18, 0.78, h);
                        col = mix(uHorizonColor, uMidColor, t1);
                        col = mix(col, uTopColor, t2);
                    } else {
                        col = mix(uHorizonColor, uGroundColor, smoothstep(0.0, -0.25, h));
                    }

                    // Atmospheric dual-lobe Rayleigh & Mie scattering glow around sun (NaN-safe pow base!)
                    float sunDot = max(dot(dir, normalize(uSunDir)), 0.0001);
                    float horizonBelt = exp(-abs(h) * 8.5) * 0.22 * uSunGlow;
                    float wideGlow = pow(sunDot, 4.0) * 0.42 * uSunGlow;
                    float tightGlow = pow(sunDot, 48.0) * 0.78 * uSunGlow;
                    float disc = smoothstep(0.9986, 0.9996, sunDot) * 1.65 * uSunGlow;
                    col += uSunColor * (horizonBelt + wideGlow + tightGlow + disc);

                    gl_FragColor = vec4(col, 1.0);
                }
            `
        });

        this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
        this.skyMesh.renderOrder = -10;
        this.scene.add(this.skyMesh);
    }

    initCelestialBodies() {
        // Sun optical flare halo + cinematic anamorphic lens streak
        const sunHaloMat = new THREE.SpriteMaterial({
            map: this.textures.radialGlow,
            color: 0xffe4b5,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false,
            opacity: 0.78
        });
        this.sunFlare = new THREE.Sprite(sunHaloMat);
        this.sunFlare.scale.set(2400, 2400, 1);
        this.scene.add(this.sunFlare);

        this.sunAnamorphic = new THREE.Sprite(new THREE.SpriteMaterial({
            map: this.textures.anamorphicFlare,
            color: 0xffddb0,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false,
            opacity: 0.65
        }));
        this.sunAnamorphic.scale.set(5200, 720, 1);
        this.scene.add(this.sunAnamorphic);

        // Glowing Moon disc + halo
        const moonGroup = new THREE.Group();
        const moonCore = new THREE.Mesh(
            new THREE.SphereGeometry(210, 24, 24),
            new THREE.MeshBasicMaterial({ color: 0xe8f2ff, fog: false })
        );
        moonGroup.add(moonCore);
        const moonHalo = new THREE.Sprite(new THREE.SpriteMaterial({
            map: this.textures.radialGlow,
            color: 0x8bb8ff,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false,
            opacity: 0.55
        }));
        moonHalo.scale.set(1350, 1350, 1);
        moonGroup.add(moonHalo);
        this.moonGroup = moonGroup;
        this.scene.add(moonGroup);
    }

    initStars() {
        const starCount = 1600;
        const positions = new Float32Array(starCount * 3);
        const colors = new Float32Array(starCount * 3);
        const c = new THREE.Color();

        for (let i = 0; i < starCount; i++) {
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(0.08 + Math.random() * 0.92); // upper hemisphere only
            const r = 8600;
            positions[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
            positions[i * 3 + 1] = r * Math.cos(phi);
            positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);

            // Slight star color temperature variation (blue-white to warm gold)
            const tint = Math.random();
            if (tint > 0.8) c.setHex(0x9fc5ff);
            else if (tint > 0.6) c.setHex(0xffe4bd);
            else c.setHex(0xffffff);
            colors[i * 3] = c.r;
            colors[i * 3 + 1] = c.g;
            colors[i * 3 + 2] = c.b;
        }

        const starGeo = new THREE.BufferGeometry();
        starGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        starGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

        this.starMat = new THREE.PointsMaterial({
            size: 32,
            vertexColors: true,
            transparent: true,
            opacity: 0,
            fog: false,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });

        this.stars = new THREE.Points(starGeo, this.starMat);
        this.scene.add(this.stars);
    }

    initClouds() {
        this.cloudGroup = new THREE.Group();
        this.cloudMat = new THREE.SpriteMaterial({
            map: this.textures.cloudPuff,
            color: 0xffffff,
            transparent: true,
            opacity: 0.45,
            depthWrite: false,
            fog: true
        });

        const count = 42;
        for (let i = 0; i < count; i++) {
            const sprite = new THREE.Sprite(this.cloudMat);
            const angle = (i / count) * Math.PI * 2 + Math.random() * 0.3;
            const dist = 1400 + Math.random() * 5200;
            const y = 780 + Math.random() * 820;
            sprite.position.set(Math.cos(angle) * dist, y, Math.sin(angle) * dist);
            const scaleX = 900 + Math.random() * 1400;
            const scaleY = scaleX * (0.38 + Math.random() * 0.18);
            sprite.scale.set(scaleX, scaleY, 1);
            sprite.userData = {
                speed: 8 + Math.random() * 14,
                baseY: y
            };
            this.cloudGroup.add(sprite);
            this.clouds.push(sprite);
        }
        this.scene.add(this.cloudGroup);
    }

    initRain() {
        const dropCount = 1800;
        const positions = new Float32Array(dropCount * 6); // line segments
        for (let i = 0; i < dropCount; i++) {
            const x = (Math.random() - 0.5) * 240;
            const y = Math.random() * 110;
            const z = (Math.random() - 0.5) * 240;
            positions[i * 6]     = x;
            positions[i * 6 + 1] = y;
            positions[i * 6 + 2] = z;
            positions[i * 6 + 3] = x - 0.4;
            positions[i * 6 + 4] = y - 4.8;
            positions[i * 6 + 5] = z - 0.4;
        }
        this.rainPositions = positions;
        const rainGeo = new THREE.BufferGeometry();
        rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        const rainMat = new THREE.LineBasicMaterial({
            color: 0xaad4ff,
            transparent: true,
            opacity: 0.42,
            depthWrite: false
        });
        this.rainSystem = new THREE.LineSegments(rainGeo, rainMat);
        this.rainSystem.visible = false;
        this.rainSystem.frustumCulled = false;
        this.scene.add(this.rainSystem);
    }

    initIBL() {
        try {
            this.pmrem = new THREE.PMREMGenerator(this.renderer);
            this.pmrem.compileEquirectangularShader();

            this.envScene = new THREE.Scene();

            // Procedural CanvasTexture Sky-Horizon-Ground IBL Dome using MeshBasicMaterial
            // (MeshBasicMaterial natively handles Three.js r128 PMREM RGBE encoding with zero NaN!)
            this.envCanvas = document.createElement('canvas');
            this.envCanvas.width = 256;
            this.envCanvas.height = 128;
            this.envCtx = this.envCanvas.getContext('2d');
            this.envTex = new THREE.CanvasTexture(this.envCanvas);
            this.envTex.encoding = THREE.sRGBEncoding;

            this.envSkyMat = new THREE.MeshBasicMaterial({
                map: this.envTex,
                side: THREE.BackSide
            });
            const envDome = new THREE.Mesh(new THREE.SphereGeometry(42, 24, 16), this.envSkyMat);
            this.envScene.add(envDome);

            // Brilliant Solar Specular Key Orb for clearcoat hotspot glint
            this.envSunOrb = new THREE.Mesh(
                new THREE.SphereGeometry(5.5, 12, 12),
                new THREE.MeshBasicMaterial({ color: 0xffffff })
            );
            this.envSunOrb.position.set(14, 22, 10);
            this.envScene.add(this.envSunOrb);

            // Overhead Automotive Studio Softboxes (sharp specular ribbons across hood & roof!)
            this.envAccentA = new THREE.Mesh(
                new THREE.BoxGeometry(34, 1.4, 3.8),
                new THREE.MeshBasicMaterial({ color: 0xd8f4ff })
            );
            this.envAccentA.position.set(0, 21, -15);
            this.envScene.add(this.envAccentA);

            this.envAccentB = new THREE.Mesh(
                new THREE.BoxGeometry(34, 1.4, 3.8),
                new THREE.MeshBasicMaterial({ color: 0xffe4c4 })
            );
            this.envAccentB.position.set(0, 17, 17);
            this.envScene.add(this.envAccentB);

            // Neon Horizon Ring strips (moody deep cyber reflections at dusk/night without horizon blowout!)
            this.envNeonRingA = new THREE.Mesh(
                new THREE.TorusGeometry(28, 0.55, 6, 36),
                new THREE.MeshBasicMaterial({ color: 0x0077b6 })
            );
            this.envNeonRingA.rotation.x = Math.PI / 2;
            this.envNeonRingA.position.y = 3.5;
            this.envScene.add(this.envNeonRingA);

            this.envNeonRingB = new THREE.Mesh(
                new THREE.BoxGeometry(3, 12, 16),
                new THREE.MeshBasicMaterial({ color: 0xb51763 })
            );
            this.envNeonRingB.position.set(-25, 8, 0);
            this.envScene.add(this.envNeonRingB);
        } catch (e) {
            console.warn('PMREM IBL unavailable:', e);
        }
    }

    rebuildIBL(atm) {
        if (!this.pmrem || !this.envScene || !this.envCtx) return;
        if (!PersistedSettings.glowEnabled) {
            this.scene.environment = null;
            return;
        }

        // Paint crisp spherical sky -> glowing horizon -> ground reflection gradient
        const ctx = this.envCtx;
        const grad = ctx.createLinearGradient(0, 0, 0, 128);
        grad.addColorStop(0.00, '#' + atm.skyTop.getHexString());
        grad.addColorStop(0.32, '#' + atm.skyMid.getHexString());
        grad.addColorStop(0.48, '#' + atm.skyHorizon.getHexString());
        grad.addColorStop(0.52, '#' + atm.skyHorizon.clone().lerp(new THREE.Color(0xffffff), 0.25).getHexString());
        grad.addColorStop(0.58, '#' + atm.groundColor.clone().lerp(atm.skyHorizon, 0.25).getHexString());
        grad.addColorStop(1.00, '#' + atm.groundColor.getHexString());
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 256, 128);

        // Add soft velvety bokeh city neon glow orbs into the reflection map at dusk/night (zero blocky pixels!)
        const nf = atm.nightFactor;
        if (nf > 0.35) {
            for (let i = 0; i < 10; i++) {
                const cx = i * 25.6 + 12;
                const cy = 58;
                const rg = ctx.createRadialGradient(cx, cy, 1, cx, cy, 14);
                const col = i % 2 === 0 ? '0, 195, 255' : '235, 35, 130';
                rg.addColorStop(0, `rgba(${col}, ${(nf * 0.65).toFixed(2)})`);
                rg.addColorStop(1, `rgba(${col}, 0)`);
                ctx.fillStyle = rg;
                ctx.beginPath();
                ctx.arc(cx, cy, 14, 0, Math.PI * 2);
                ctx.fill();
            }
        }
        this.envTex.needsUpdate = true;

        this.envSunOrb.material.color.copy(atm.sunColor);
        this.envSunOrb.position.copy(this.sunDir).multiplyScalar(26);

        if (nf > 0.45) {
            this.envAccentA.material.color.setHex(0x38e4ff);
            this.envAccentB.material.color.setHex(0xff3d9a);
            this.envNeonRingA.visible = true;
            this.envNeonRingB.visible = true;
        } else {
            this.envAccentA.material.color.copy(atm.skyHorizon).lerp(new THREE.Color(0xffffff), 0.55);
            this.envAccentB.material.color.copy(atm.sunColor).lerp(new THREE.Color(0xffffff), 0.4);
            this.envNeonRingA.visible = false;
            this.envNeonRingB.visible = false;
        }

        if (this.envTarget) this.envTarget.dispose();
        this.envTarget = this.pmrem.fromScene(this.envScene, 0.03);
        this.scene.environment = this.envTarget.texture;
        this.lastEnvHour = atm.hour;
    }

    applyShadowSettings() {
        const q = PersistedSettings.shadowQuality;
        if (q === 'off') {
            this.sunLight.castShadow = false;
            this.renderer.shadowMap.enabled = false;
        } else {
            const size = q === 'high' ? 2048 : 1024;
            this.renderer.shadowMap.enabled = true;
            this.sunLight.castShadow = true;
            if (this.sunLight.shadow.mapSize.width !== size) {
                this.sunLight.shadow.mapSize.set(size, size);
                if (this.sunLight.shadow.map) {
                    this.sunLight.shadow.map.dispose();
                    this.sunLight.shadow.map = null;
                }
            }
        }
    }

    applyTime(hour, forceIBL = false) {
        this.currentHour = ((hour % 24) + 24) % 24;
        const atm = sampleTimeAtmosphere(this.currentHour);
        this.atmosphere = atm;

        // Solar elevation angle: sunrise at 6:00, zenith at 12:00, sunset at 18:00
        const sunAngle = ((this.currentHour - 6) / 24) * Math.PI * 2;
        const sunElev = Math.sin(sunAngle);
        const sunHoriz = Math.cos(sunAngle);
        this.sunDir.set(sunHoriz * 0.85, sunElev, -0.45).normalize();
        this.moonDir.set(-sunHoriz * 0.75, Math.max(0.22, -sunElev), 0.45).normalize();

        // Update sky dome shader uniforms
        const weather = PersistedSettings.weather;
        const overcastMul = weather === 'rain' ? 0.58 : (weather === 'mist' ? 0.8 : 1.0);

        this.skyUniforms.uTopColor.value.copy(atm.skyTop).multiplyScalar(overcastMul);
        this.skyUniforms.uMidColor.value.copy(atm.skyMid).multiplyScalar(overcastMul);
        this.skyUniforms.uHorizonColor.value.copy(atm.skyHorizon).multiplyScalar(weather === 'rain' ? 0.65 : 1.0);
        this.skyUniforms.uGroundColor.value.copy(atm.groundColor);
        this.skyUniforms.uSunDir.value.copy(this.sunDir);
        this.skyUniforms.uSunColor.value.copy(atm.sunColor);
        const sunAboveHorizon = Math.max(0, Math.min(1, (sunElev + 0.12) * 3.2));
        this.skyUniforms.uSunGlow.value = sunAboveHorizon * (weather === 'rain' ? 0.25 : 1.0);

        // Fog density & tint by weather + time
        const fogColor = atm.fogColor.clone().multiplyScalar(weather === 'rain' ? 0.65 : 1.0);
        this.scene.background = fogColor;
        const fogNear = weather === 'mist' ? 180 : (weather === 'rain' ? 240 : 650);
        const fogFar  = weather === 'mist' ? 2800 : (weather === 'rain' ? 3200 : 6800);
        if (!this.scene.fog) {
            this.scene.fog = new THREE.Fog(fogColor, fogNear, fogFar);
        } else {
            this.scene.fog.color.copy(fogColor);
            this.scene.fog.near = fogNear;
            this.scene.fog.far = fogFar;
        }

        // Celestial sprites + cinematic anamorphic sun streak
        this.sunFlare.position.copy(this.sunDir).multiplyScalar(8200);
        this.sunFlare.material.color.copy(atm.sunColor);
        this.sunFlare.material.opacity = sunAboveHorizon * (PersistedSettings.glowEnabled ? 0.88 : 0.35) * (weather === 'rain' ? 0.18 : 1.0);
        this.sunFlare.visible = sunAboveHorizon > 0.02;

        if (this.sunAnamorphic) {
            this.sunAnamorphic.position.copy(this.sunFlare.position);
            this.sunAnamorphic.material.color.copy(atm.sunColor);
            this.sunAnamorphic.material.opacity = sunAboveHorizon * (PersistedSettings.glowEnabled ? 0.72 : 0.0) * (weather === 'clear' ? 1.0 : 0.25);
            this.sunAnamorphic.visible = PersistedSettings.glowEnabled && sunAboveHorizon > 0.02;
        }

        this.moonGroup.position.copy(this.moonDir).multiplyScalar(8000);
        this.moonGroup.visible = atm.nightFactor > 0.2 && weather !== 'rain';

        // Stars & Clouds
        this.starMat.opacity = atm.starOpacity * (weather === 'clear' ? 0.92 : 0.25);
        this.cloudMat.color.copy(atm.cloudColor).multiplyScalar(weather === 'rain' ? 0.55 : 1.0);
        this.cloudMat.opacity = weather === 'rain' ? 0.68 : (weather === 'mist' ? 0.58 : 0.42);

        // Lights (use sun during day/twilight, moon during deep night)
        const activeDir = sunElev > -0.05 ? this.sunDir : this.moonDir;
        this.activeLightDir = activeDir.clone();
        this.sunLight.color.copy(atm.sunColor);
        this.sunLight.intensity = atm.sunIntensity * (weather === 'rain' ? 0.65 : 1.0);
        this.hemiLight.color.copy(atm.hemiSky);
        this.hemiLight.groundColor.copy(atm.hemiGround);
        this.hemiLight.intensity = atm.hemiIntensity;

        // Rim & bounce fill lights shift organically across day, golden hour, and neon night
        this.rimLight.color.setHex(atm.nightFactor > 0.45 ? 0x00d8ff : 0x99d2ff);
        this.rimLight.intensity = atm.nightFactor > 0.45 ? 0.78 : 0.45;
        if (this.fillLight) {
            this.fillLight.color.setHex(atm.nightFactor > 0.45 ? 0xff2a85 : 0xffd2a8);
            this.fillLight.intensity = atm.nightFactor > 0.45 ? 0.42 : 0.28;
        }

        // Exposure
        this.renderer.toneMappingExposure = atm.exposure * (PersistedSettings.glowEnabled ? 1.08 : 0.96);

        // Rain visibility
        if (this.rainSystem) {
            this.rainSystem.visible = (weather === 'rain') && PersistedSettings.particlesEnabled;
        }

        // Update IBL reflection cubemap when hour shifts meaningfully
        if (forceIBL || Math.abs(this.currentHour - this.lastEnvHour) > 0.45) {
            this.rebuildIBL(atm);
        }

        // Sync Homepage / Global UI Day-Night Theme
        this.syncUITheme(atm);
    }

    syncUITheme(atm) {
        const pref = PersistedSettings.uiTheme;
        let phase = atm.uiPhase; // 'day' | 'dawn' | 'sunset' | 'night'
        if (pref === 'dark') phase = 'night';
        else if (pref === 'light') phase = 'day';

        if (phase !== this.lastUiPhase) {
            document.body.classList.remove('theme-day', 'theme-dawn', 'theme-sunset', 'theme-night');
            document.body.classList.add('theme-' + phase);
            this.lastUiPhase = phase;
        }

        const clockStr = formatHourClock(this.currentHour);
        const badgeText = `${atm.icon} ${clockStr} · ${atm.label}`;
        if (badgeText !== this.lastUiClockText) {
            this.lastUiClockText = badgeText;
            const badge = document.getElementById('sky-time-badge');
            if (badge) badge.textContent = badgeText;
            const sliderLabel = document.getElementById('time-slider-value');
            if (sliderLabel) sliderLabel.textContent = `${clockStr} (${atm.label})`;
        }
    }

    update(delta, elapsed, focusPos) {
        // Advance time according to Time Mode
        if (PersistedSettings.timeMode === 'auto') {
            this.applyTime(this.getRealHour(), false);
        } else if (PersistedSettings.timeMode === 'cycle') {
            // Complete 24h cycle every 96 seconds (0.25 hours/sec)
            this.cycleHour = (this.cycleHour + delta * 0.25) % 24;
            this.applyTime(this.cycleHour, false);
        } else {
            if (Math.abs(this.currentHour - PersistedSettings.manualHour) > 0.005) {
                this.applyTime(PersistedSettings.manualHour, false);
            }
        }

        // Keep sky dome & stars centered on focus so horizon never clips
        if (focusPos) {
            this.skyMesh.position.set(focusPos.x, 0, focusPos.z);
            this.stars.position.set(focusPos.x, 0, focusPos.z);

            // Move Sun/Moon directional shadow frustum cleanly with focus car
            const dir = this.activeLightDir || this.sunDir;
            this.sunLight.position.set(
                focusPos.x + dir.x * 260,
                Math.max(45, dir.y * 260),
                focusPos.z + dir.z * 260
            );
            this.sunLight.target.position.set(focusPos.x, 0, focusPos.z);
            this.sunLight.target.updateMatrixWorld();
        }

        // Gentle star twinkle & cloud drift
        if (this.stars.visible && this.starMat.opacity > 0.02) {
            this.stars.rotation.y = elapsed * 0.0025;
        }
        for (let i = 0; i < this.clouds.length; i++) {
            const cl = this.clouds[i];
            cl.position.x += cl.userData.speed * delta;
            if (cl.position.x > 6500) cl.position.x = -6500;
        }

        // Animate rain streaks around active focus position
        if (this.rainSystem && this.rainSystem.visible && focusPos) {
            this.rainSystem.position.set(focusPos.x, 0, focusPos.z);
            const pos = this.rainPositions;
            const dropSpeed = 145 * delta;
            for (let i = 0; i < pos.length; i += 6) {
                pos[i + 1] -= dropSpeed;
                pos[i + 4] -= dropSpeed;
                if (pos[i + 1] < 0) {
                    const ny = 95 + Math.random() * 25;
                    pos[i + 1] = ny;
                    pos[i + 4] = ny - 4.8;
                }
            }
            this.rainSystem.geometry.attributes.position.needsUpdate = true;
        }
    }
}
