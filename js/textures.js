// ============================================================
// SPEED ARENA Beta 4.0 - Procedural High-Res PBR Texture Forge
// ============================================================

const TextureForge = {
    cache: {},

    init() {
        if (this.cache.ready) return this.cache;
        this.cache.asphaltDiffuse   = this.createAsphaltDiffuse();
        this.cache.asphaltRoughness = this.createAsphaltRoughness();
        this.cache.asphaltBump      = this.createAsphaltBump();
        this.cache.carbonFiber      = this.createCarbonFiber();
        this.cache.tireTread        = this.createTireTread();
        this.cache.brakeDisc        = this.createBrakeDisc();
        this.cache.buildingFacade   = this.createBuildingFacade(false);
        this.cache.buildingEmissive = this.createBuildingFacade(true);
        this.cache.radialGlow       = this.createRadialGlow();
        this.cache.cloudPuff        = this.createCloudPuff();
        this.cache.beaconGradient   = this.createBeaconGradient();
        this.cache.boostChevron     = this.createBoostChevron();
        this.cache.barrierStripe    = this.createBarrierStripe();
        this.cache.contactShadow    = this.createContactShadow();
        this.cache.anamorphicFlare  = this.createAnamorphicFlare();
        this.cache.lampPool         = this.createLampPool();
        this.cache.ready = true;
        return this.cache;
    },

    makeCanvas(w, h) {
        const c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        return { canvas: c, ctx: c.getContext('2d') };
    },

    createAsphaltDiffuse() {
        const { canvas, ctx } = this.makeCanvas(512, 512);
        ctx.fillStyle = '#252930';
        ctx.fillRect(0, 0, 512, 512);

        // Fine mineral aggregate noise
        const img = ctx.getImageData(0, 0, 512, 512);
        const d = img.data;
        for (let i = 0; i < d.length; i += 4) {
            const n = (Math.random() - 0.5) * 26;
            const speck = Math.random() > 0.96 ? 18 : 0;
            d[i]     = Math.max(0, Math.min(255, 36 + n + speck));
            d[i + 1] = Math.max(0, Math.min(255, 40 + n + speck));
            d[i + 2] = Math.max(0, Math.min(255, 47 + n + speck));
            d[i + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);

        // Subtle futuristic tech-grid seam lines embedded in tarmac
        ctx.strokeStyle = 'rgba(0, 212, 255, 0.14)';
        ctx.lineWidth = 2;
        ctx.strokeRect(1, 1, 510, 510);

        // Subtle tire wear streaks
        ctx.fillStyle = 'rgba(12, 14, 18, 0.25)';
        ctx.fillRect(110, 0, 52, 512);
        ctx.fillRect(350, 0, 52, 512);

        // Subtle crisp road lane dashes
        ctx.fillStyle = 'rgba(220, 232, 245, 0.18)';
        for (let y = 16; y < 512; y += 64) {
            ctx.fillRect(253, y, 6, 30);
        }

        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(96, 96);
        tex.anisotropy = 8;
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    },

    createAsphaltRoughness() {
        const { canvas, ctx } = this.makeCanvas(256, 256);
        ctx.fillStyle = '#b8b8b8';
        ctx.fillRect(0, 0, 256, 256);

        // Subtle smooth reflection patches (wet/polished asphalt feel)
        for (let i = 0; i < 45; i++) {
            const x = Math.random() * 256;
            const y = Math.random() * 256;
            const r = 14 + Math.random() * 44;
            const g = ctx.createRadialGradient(x, y, 2, x, y, r);
            g.addColorStop(0, 'rgba(65,65,65,0.45)');
            g.addColorStop(1, 'rgba(184,184,184,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(x, y, r, 0, Math.PI * 2);
            ctx.fill();
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(160, 160);
        tex.anisotropy = 8;
        return tex;
    },

    createAsphaltBump() {
        const { canvas, ctx } = this.makeCanvas(512, 512);
        const img = ctx.createImageData(512, 512);
        const d = img.data;
        for (let i = 0; i < d.length; i += 4) {
            const v = 112 + Math.random() * 32;
            d[i] = d[i + 1] = d[i + 2] = v;
            d[i + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(520, 520);
        tex.anisotropy = 8;
        return tex;
    },

    createCarbonFiber() {
        const { canvas, ctx } = this.makeCanvas(128, 128);
        ctx.fillStyle = '#14171c';
        ctx.fillRect(0, 0, 128, 128);
        const step = 16;
        for (let y = 0; y < 128; y += step) {
            for (let x = 0; x < 128; x += step) {
                const odd = ((x + y) / step) % 2 === 0;
                const grad = ctx.createLinearGradient(x, y, x + step, y + step);
                if (odd) {
                    grad.addColorStop(0, '#2a2f38');
                    grad.addColorStop(0.5, '#171a20');
                    grad.addColorStop(1, '#252a33');
                } else {
                    grad.addColorStop(0, '#121419');
                    grad.addColorStop(0.5, '#2d333d');
                    grad.addColorStop(1, '#101216');
                }
                ctx.fillStyle = grad;
                ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
            }
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(6, 6);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    },

    createTireTread() {
        const { canvas, ctx } = this.makeCanvas(256, 256);
        ctx.fillStyle = '#141518';
        ctx.fillRect(0, 0, 256, 256);
        ctx.strokeStyle = '#070809';
        ctx.lineWidth = 6;
        // Circumferential grooves
        [68, 128, 188].forEach(x => {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
        });
        // Diagonal performance tread sipes
        ctx.lineWidth = 4;
        for (let y = -32; y < 288; y += 24) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(124, y + 26); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(256, y); ctx.lineTo(132, y + 26); ctx.stroke();
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(1, 4);
        return tex;
    },

    createBrakeDisc() {
        const { canvas, ctx } = this.makeCanvas(256, 256);
        const cx = 128, cy = 128;
        ctx.fillStyle = '#222';
        ctx.fillRect(0, 0, 256, 256);
        const grad = ctx.createRadialGradient(cx, cy, 35, cx, cy, 122);
        grad.addColorStop(0, '#3a3f47');
        grad.addColorStop(0.35, '#8c939e');
        grad.addColorStop(0.7, '#b5bcc7');
        grad.addColorStop(1, '#686e78');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(cx, cy, 122, 0, Math.PI * 2); ctx.fill();

        // Cross-drilled ceramic rotor vents
        ctx.fillStyle = '#1b1d21';
        for (let a = 0; a < 12; a++) {
            const ang = (a / 12) * Math.PI * 2;
            [62, 82, 102].forEach((r, idx) => {
                const x = cx + Math.cos(ang + idx * 0.12) * r;
                const y = cy + Math.sin(ang + idx * 0.12) * r;
                ctx.beginPath(); ctx.arc(x, y, 3.5, 0, Math.PI * 2); ctx.fill();
            });
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    },

    createBuildingFacade(emissiveOnly) {
        const { canvas, ctx } = this.makeCanvas(256, 512);
        ctx.fillStyle = emissiveOnly ? '#000000' : '#1b2230';
        ctx.fillRect(0, 0, 256, 512);

        const cols = 8, rows = 24;
        const cw = 256 / cols, rh = 512 / rows;
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const seed = Math.sin(r * 127.1 + c * 311.7) * 43758.5453;
                const rnd = seed - Math.floor(seed);
                if (emissiveOnly) {
                    if (rnd > 0.56) {
                        const warm = rnd > 0.82 ? '#ffd9a0' : (rnd > 0.68 ? '#8ce8ff' : '#dceeff');
                        ctx.fillStyle = warm;
                        ctx.fillRect(c * cw + 4, r * rh + 4, cw - 8, rh - 7);
                    }
                } else {
                    ctx.fillStyle = rnd > 0.5 ? '#2a374f' : '#212b3d';
                    ctx.fillRect(c * cw + 3, r * rh + 3, cw - 6, rh - 5);
                }
            }
        }
        if (!emissiveOnly) {
            ctx.strokeStyle = '#111621';
            ctx.lineWidth = 3;
            for (let r = 0; r <= rows; r += 4) {
                ctx.beginPath(); ctx.moveTo(0, r * rh); ctx.lineTo(256, r * rh); ctx.stroke();
            }
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    },

    createRadialGlow() {
        const { canvas, ctx } = this.makeCanvas(256, 256);
        const grad = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
        grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
        grad.addColorStop(0.2, 'rgba(255, 255, 255, 0.72)');
        grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.22)');
        grad.addColorStop(1.0, 'rgba(255, 255, 255, 0.0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 256, 256);
        return new THREE.CanvasTexture(canvas);
    },

    createCloudPuff() {
        const { canvas, ctx } = this.makeCanvas(256, 256);
        const puffs = [
            { x: 128, y: 128, r: 95, a: 0.55 },
            { x: 86,  y: 136, r: 68, a: 0.45 },
            { x: 170, y: 138, r: 66, a: 0.45 },
            { x: 112, y: 98,  r: 62, a: 0.45 },
            { x: 152, y: 102, r: 58, a: 0.40 }
        ];
        puffs.forEach(p => {
            const g = ctx.createRadialGradient(p.x, p.y, 4, p.x, p.y, p.r);
            g.addColorStop(0, `rgba(255,255,255,${p.a})`);
            g.addColorStop(0.6, `rgba(255,255,255,${p.a * 0.4})`);
            g.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = g;
            ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        });
        return new THREE.CanvasTexture(canvas);
    },

    createBeaconGradient() {
        const { canvas, ctx } = this.makeCanvas(64, 512);
        const grad = ctx.createLinearGradient(0, 512, 0, 0);
        grad.addColorStop(0.0, 'rgba(255,255,255,0.85)');
        grad.addColorStop(0.15, 'rgba(255,255,255,0.55)');
        grad.addColorStop(0.55, 'rgba(255,255,255,0.18)');
        grad.addColorStop(1.0, 'rgba(255,255,255,0.0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, 64, 512);
        return new THREE.CanvasTexture(canvas);
    },

    createBoostChevron() {
        const { canvas, ctx } = this.makeCanvas(256, 512);
        ctx.fillStyle = 'rgba(5, 16, 28, 0.88)';
        ctx.fillRect(0, 0, 256, 512);

        // Glowing side rails
        ctx.fillStyle = '#00e5ff';
        ctx.fillRect(6, 0, 10, 512);
        ctx.fillRect(240, 0, 10, 512);

        // Triple neon forward chevrons
        for (let i = 0; i < 4; i++) {
            const y = 70 + i * 115;
            ctx.strokeStyle = i % 2 === 0 ? '#00f2ff' : '#7c4dff';
            ctx.lineWidth = 22;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.beginPath();
            ctx.moveTo(46, y + 65);
            ctx.lineTo(128, y);
            ctx.lineTo(210, y + 65);
            ctx.stroke();
        }
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    },

    createBarrierStripe() {
        const { canvas, ctx } = this.makeCanvas(256, 128);
        ctx.fillStyle = 'rgba(20, 8, 14, 0.45)';
        ctx.fillRect(0, 0, 256, 128);
        ctx.fillStyle = '#ff1744';
        for (let x = -128; x < 384; x += 64) {
            ctx.beginPath();
            ctx.moveTo(x, 128);
            ctx.lineTo(x + 32, 128);
            ctx.lineTo(x + 76, 0);
            ctx.lineTo(x + 44, 0);
            ctx.closePath();
            ctx.fill();
        }
        // Horizontal laser rail
        ctx.fillStyle = 'rgba(255, 120, 140, 0.85)';
        ctx.fillRect(0, 12, 256, 8);
        ctx.fillRect(0, 108, 256, 8);
        const tex = new THREE.CanvasTexture(canvas);
        tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(90, 1);
        tex.encoding = THREE.sRGBEncoding;
        return tex;
    },

    createContactShadow() {
        // Photorealistic baked Ambient Occlusion shadow directly beneath chassis & 4 tire patches
        const { canvas, ctx } = this.makeCanvas(256, 512);
        ctx.clearRect(0, 0, 256, 512);

        // Soft outer chassis penumbra
        ctx.save();
        ctx.translate(128, 256);
        ctx.scale(1.0, 1.85);
        const outer = ctx.createRadialGradient(0, 0, 18, 0, 0, 118);
        outer.addColorStop(0.0, 'rgba(0, 0, 0, 0.86)');
        outer.addColorStop(0.55, 'rgba(0, 0, 0, 0.56)');
        outer.addColorStop(0.82, 'rgba(0, 0, 0, 0.18)');
        outer.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
        ctx.fillStyle = outer;
        ctx.beginPath();
        ctx.arc(0, 0, 118, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Deep dark AO contact pockets under all 4 tires
        const wheels = [
            { x: 64, y: 122 }, { x: 192, y: 122 },
            { x: 62, y: 392 }, { x: 194, y: 392 }
        ];
        wheels.forEach(w => {
            const wg = ctx.createRadialGradient(w.x, w.y, 4, w.x, w.y, 38);
            wg.addColorStop(0.0, 'rgba(0, 0, 0, 0.92)');
            wg.addColorStop(0.5, 'rgba(0, 0, 0, 0.45)');
            wg.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
            ctx.fillStyle = wg;
            ctx.beginPath();
            ctx.arc(w.x, w.y, 38, 0, Math.PI * 2);
            ctx.fill();
        });

        return new THREE.CanvasTexture(canvas);
    },

    createAnamorphicFlare() {
        const { canvas, ctx } = this.makeCanvas(512, 128);
        ctx.clearRect(0, 0, 512, 128);
        const streak = ctx.createLinearGradient(0, 64, 512, 64);
        streak.addColorStop(0.0, 'rgba(255,255,255,0)');
        streak.addColorStop(0.32, 'rgba(200,235,255,0.22)');
        streak.addColorStop(0.5, 'rgba(255,255,255,0.95)');
        streak.addColorStop(0.68, 'rgba(200,235,255,0.22)');
        streak.addColorStop(1.0, 'rgba(255,255,255,0)');

        const vert = ctx.createRadialGradient(256, 64, 2, 256, 64, 62);
        vert.addColorStop(0, 'rgba(255,255,255,1)');
        vert.addColorStop(0.35, 'rgba(255,255,255,0.35)');
        vert.addColorStop(1, 'rgba(255,255,255,0)');

        ctx.fillStyle = streak;
        ctx.fillRect(0, 54, 512, 20);
        ctx.fillStyle = vert;
        ctx.beginPath();
        ctx.arc(256, 64, 62, 0, Math.PI * 2);
        ctx.fill();
        return new THREE.CanvasTexture(canvas);
    },

    createLampPool() {
        const { canvas, ctx } = this.makeCanvas(256, 256);
        const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 124);
        g.addColorStop(0.0, 'rgba(255, 255, 255, 0.72)');
        g.addColorStop(0.28, 'rgba(215, 240, 255, 0.36)');
        g.addColorStop(0.65, 'rgba(140, 210, 255, 0.11)');
        g.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, 256, 256);
        return new THREE.CanvasTexture(canvas);
    }
};
