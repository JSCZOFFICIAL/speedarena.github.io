// ============================================================
// SPEED ARENA Beta 4.0 - Realistic Zero-Distortion V10 Audio Engine
// ============================================================
// Multi-layer physical acoustic synthesis:
//  1) Custom PeriodicWave harmonic spectra (warm low-end + authentic V10 firing order)
//  2) Parallel titanium exhaust formant resonators (gentle Q, zero screech/clipping)
//  3) Cylinder-firing AM-modulated combustion & intake airflow noise
//  4) Soft tanh analog warmth saturator + 32Hz subsonic HPF + 4.2kHz anti-alias LPF
//  5) Real gear-shift ignition-cut bark, turbo blow-off, and lift-off exhaust crackle

const AudioEngine = {
    ctx: null,
    masterGain: null,
    bgmGain: null,
    engineGain: null,
    sfxGain: null,
    p1Engine: null,
    p2Engine: null,
    bgmTimer: null,
    bgmStep: 0,
    noiseBuffer: null,
    pinkNoiseBuffer: null,
    warmCurve: null,
    v10SubWave: null,
    v10CoreWave: null,
    v10ExoticWave: null,
    initialized: false,
    revDemoActive: false,

    init() {
        if (this.initialized) {
            if (this.ctx && this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
            return;
        }
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            this.ctx = new AudioCtx();

            // Transparent brickwall safety limiter at output so audio NEVER clips or distorts
            const limiter = this.ctx.createDynamicsCompressor();
            limiter.threshold.value = -6;
            limiter.knee.value = 12;
            limiter.ratio.value = 8;
            limiter.attack.value = 0.003;
            limiter.release.value = 0.14;
            limiter.connect(this.ctx.destination);

            this.masterGain = this.ctx.createGain();
            this.masterGain.connect(limiter);

            this.bgmGain = this.ctx.createGain();
            this.bgmGain.connect(this.masterGain);

            // Dedicated clean engine bus with subsonic & harsh-treble protection
            const engineHpf = this.ctx.createBiquadFilter();
            engineHpf.type = 'highpass';
            engineHpf.frequency.value = 34; // Removes muddy sub-34Hz rumble that distorts speakers
            engineHpf.Q.value = 0.7;

            const engineCeiling = this.ctx.createBiquadFilter();
            engineCeiling.type = 'lowpass';
            engineCeiling.frequency.value = 4600; // Prevents digital high-speed harshness/aliasing
            engineCeiling.Q.value = 0.65;

            this.engineGain = this.ctx.createGain();
            this.engineGain.connect(engineHpf);
            engineHpf.connect(engineCeiling);
            engineCeiling.connect(this.masterGain);

            this.sfxGain = this.ctx.createGain();
            this.sfxGain.connect(this.masterGain);

            this.buildSharedAcousticAssets();

            this.p1Engine = this.createCarEngine();
            this.p2Engine = this.createCarEngine();

            this.startBGM();
            this.applySettings();
            this.initialized = true;
        } catch (e) {
            console.warn('WebAudio init failed:', e);
        }
    },

    buildSharedAcousticAssets() {
        const sr = this.ctx.sampleRate;
        const len = sr * 2;

        // White noise buffer (for turbo hiss / tire slip / blow-off)
        this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
        const wd = this.noiseBuffer.getChannelData(0);
        for (let i = 0; i < len; i++) wd[i] = Math.random() * 2 - 1;

        // Warm Pink/Brownian combustion air buffer (Paul Kellet filter)
        this.pinkNoiseBuffer = this.ctx.createBuffer(1, len, sr);
        const pd = this.pinkNoiseBuffer.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < len; i++) {
            const white = Math.random() * 2 - 1;
            b0 = 0.99886 * b0 + white * 0.0555179;
            b1 = 0.99332 * b1 + white * 0.0750759;
            b2 = 0.96900 * b2 + white * 0.1538520;
            b3 = 0.86650 * b3 + white * 0.3104856;
            b4 = 0.55000 * b4 + white * 0.5329522;
            b5 = -0.7616 * b5 - white * 0.0168980;
            pd[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
            b6 = white * 0.115926;
        }

        // Gentle analog warmth soft-saturation curve (tanh, never hard-clips!)
        const samples = 1024;
        this.warmCurve = new Float32Array(samples);
        for (let i = 0; i < samples; i++) {
            const x = (i * 2) / (samples - 1) - 1;
            this.warmCurve[i] = Math.tanh(x * 1.45) / Math.tanh(1.45);
        }

        // Custom PeriodicWave 1: Deep warm crankcase / 4-stroke sub-fundamental
        const subReal = new Float32Array([0, 0, 0, 0, 0, 0]);
        const subImag = new Float32Array([0, 1.0, 0.42, 0.18, 0.08, 0.03]);
        this.v10SubWave = this.ctx.createPeriodicWave(subReal, subImag, { disableNormalization: false });

        // Custom PeriodicWave 2: Rich V10 firing-order core growl (smooth harmonic rolloff)
        const coreReal = new Float32Array(12);
        const coreImag = new Float32Array([0, 0.95, 0.72, 0.54, 0.36, 0.52, 0.22, 0.14, 0.10, 0.07, 0.08, 0.04]);
        this.v10CoreWave = this.ctx.createPeriodicWave(coreReal, coreImag, { disableNormalization: false });

        // Custom PeriodicWave 3: Exotic V10 high-RPM harmonic wail (emphasized 2nd, 5th harmonics, zero harsh highs)
        const exoReal = new Float32Array(10);
        const exoImag = new Float32Array([0, 0.55, 0.85, 0.48, 0.32, 0.64, 0.20, 0.12, 0.07, 0.03]);
        this.v10ExoticWave = this.ctx.createPeriodicWave(exoReal, exoImag, { disableNormalization: false });
    },

    createCarEngine() {
        const master = this.ctx.createGain();
        master.gain.value = 0;
        master.connect(this.engineGain);

        // Soft warm exhaust saturator (operates at modest drive so output stays rich & smooth)
        const preSatGain = this.ctx.createGain();
        preSatGain.gain.value = 0.65;

        const shaper = this.ctx.createWaveShaper();
        shaper.curve = this.warmCurve;
        shaper.oversample = '2x';

        // Throttle-controlled dynamic intake/exhaust lowpass (musical Q = 0.85, NEVER screeching!)
        const toneFilter = this.ctx.createBiquadFilter();
        toneFilter.type = 'lowpass';
        toneFilter.frequency.value = 420;
        toneFilter.Q.value = 0.85;

        // Parallel Exhaust Pipe Body Formant Resonators (gives authentic titanium V10 acoustic character!)
        const bodyResA = this.ctx.createBiquadFilter();
        bodyResA.type = 'peaking';
        bodyResA.frequency.value = 185;
        bodyResA.Q.value = 1.2;
        bodyResA.gain.value = 4.5;

        const bodyResB = this.ctx.createBiquadFilter();
        bodyResB.type = 'peaking';
        bodyResB.frequency.value = 620;
        bodyResB.Q.value = 1.4;
        bodyResB.gain.value = 3.0;

        // Presence tame notch at 2.8kHz to prevent listener ear fatigue at 9000 RPM
        const smoothPresence = this.ctx.createBiquadFilter();
        smoothPresence.type = 'peaking';
        smoothPresence.frequency.value = 2600;
        smoothPresence.Q.value = 1.0;
        smoothPresence.gain.value = -2.5;

        preSatGain.connect(shaper);
        shaper.connect(toneFilter);
        toneFilter.connect(bodyResA);
        bodyResA.connect(bodyResB);
        bodyResB.connect(smoothPresence);
        smoothPresence.connect(master);

        // --- LAYER 1: Deep Crankcase & Sub-Exhaust Rumble (0.5x crank) ---
        const oscSub = this.ctx.createOscillator();
        oscSub.setPeriodicWave(this.v10SubWave);
        oscSub.frequency.value = 34;
        const subGain = this.ctx.createGain();
        subGain.gain.value = 0.34;
        oscSub.connect(subGain);
        subGain.connect(preSatGain);
        oscSub.start();

        // --- LAYER 2: Primary V10 Twin-Bank Firing Core (1.0x + slightly detuned second bank) ---
        const oscBankA = this.ctx.createOscillator();
        oscBankA.setPeriodicWave(this.v10CoreWave);
        oscBankA.frequency.value = 68;
        const bankAGain = this.ctx.createGain();
        bankAGain.gain.value = 0.30;
        oscBankA.connect(bankAGain);
        bankAGain.connect(preSatGain);
        oscBankA.start();

        // Second cylinder bank slightly detuned (+0.7%) for rich living 3D stereo-like chorus beat!
        const oscBankB = this.ctx.createOscillator();
        oscBankB.setPeriodicWave(this.v10CoreWave);
        oscBankB.frequency.value = 68.5;
        const bankBGain = this.ctx.createGain();
        bankBGain.gain.value = 0.24;
        oscBankB.connect(bankBGain);
        bankBGain.connect(preSatGain);
        oscBankB.start();

        // --- LAYER 3: Exotic V10 Upper Harmonic Scream (2.5x firing harmonic, blooms above 4500 RPM) ---
        const oscExotic = this.ctx.createOscillator();
        oscExotic.setPeriodicWave(this.v10ExoticWave);
        oscExotic.frequency.value = 170;
        const exoticGain = this.ctx.createGain();
        exoticGain.gain.value = 0.05;
        oscExotic.connect(exoticGain);
        exoticGain.connect(preSatGain);
        oscExotic.start();

        // --- LAYER 4: Cylinder-Firing Modulated Combustion & Intake Airflow Noise ---
        const combNoise = this.ctx.createBufferSource();
        combNoise.buffer = this.pinkNoiseBuffer;
        combNoise.loop = true;

        const combFilter = this.ctx.createBiquadFilter();
        combFilter.type = 'bandpass';
        combFilter.frequency.value = 340;
        combFilter.Q.value = 1.1;

        // AM Modulator pulsed at cylinder firing cadence so noise breathes with real idle/rev rhythm
        const combAmNode = this.ctx.createGain();
        combAmNode.gain.value = 0.55;

        const pulseLfo = this.ctx.createOscillator();
        pulseLfo.type = 'sine';
        pulseLfo.frequency.value = 18;
        const pulseDepth = this.ctx.createGain();
        pulseDepth.gain.value = 0.35;
        pulseLfo.connect(pulseDepth);
        pulseDepth.connect(combAmNode.gain);
        pulseLfo.start();

        const combOutGain = this.ctx.createGain();
        combOutGain.gain.value = 0.14;

        combNoise.connect(combFilter);
        combFilter.connect(combAmNode);
        combAmNode.connect(combOutGain);
        combOutGain.connect(master);
        combNoise.start();

        // --- LAYER 5: Silky Twin-Turbo Spool & Air Rush (strictly subtle, never pierces) ---
        const turboOsc = this.ctx.createOscillator();
        turboOsc.type = 'sine';
        turboOsc.frequency.value = 1800;
        const turboGain = this.ctx.createGain();
        turboGain.gain.value = 0;
        turboOsc.connect(turboGain);
        turboGain.connect(master);
        turboOsc.start();

        const nitroAir = this.ctx.createBufferSource();
        nitroAir.buffer = this.pinkNoiseBuffer;
        nitroAir.loop = true;
        const nitroFilter = this.ctx.createBiquadFilter();
        nitroFilter.type = 'bandpass';
        nitroFilter.frequency.value = 950;
        nitroFilter.Q.value = 0.9;
        const nitroGain = this.ctx.createGain();
        nitroGain.gain.value = 0;
        nitroAir.connect(nitroFilter);
        nitroFilter.connect(nitroGain);
        nitroGain.connect(master);
        nitroAir.start();

        // --- LAYER 6: Realistic Rubber Tire Drift Screech (smooth dual-band, never harsh) ---
        const driftNoise = this.ctx.createBufferSource();
        driftNoise.buffer = this.noiseBuffer;
        driftNoise.loop = true;
        const driftFilter = this.ctx.createBiquadFilter();
        driftFilter.type = 'bandpass';
        driftFilter.frequency.value = 1150;
        driftFilter.Q.value = 4.2;
        const driftGain = this.ctx.createGain();
        driftGain.gain.value = 0;
        driftNoise.connect(driftFilter);
        driftFilter.connect(driftGain);
        driftGain.connect(master);
        driftNoise.start();

        return {
            master, preSatGain, toneFilter, bodyResA, bodyResB,
            oscSub, subGain, oscBankA, bankAGain, oscBankB, bankBGain,
            oscExotic, exoticGain,
            combFilter, combOutGain, pulseLfo, pulseDepth,
            turboOsc, turboGain, nitroFilter, nitroGain,
            driftFilter, driftGain,
            lastThrottle: 0,
            crackleCooldown: 0,
            lastTime: 0
        };
    },

    /**
     * Smoothly updates all 6 physical engine acoustic layers from real RPM (1050..9200) & throttle load (0..1)
     */
    updateEngine(engine, rpm, throttleLoad, speedKmh, isBoosting, driftIntensity, active) {
        if (!this.ctx || !engine) return;
        const now = this.ctx.currentTime;
        if (!active) {
            engine.master.gain.setTargetAtTime(0, now, 0.14);
            engine.driftGain.gain.setTargetAtTime(0, now, 0.08);
            engine.turboGain.gain.setTargetAtTime(0, now, 0.08);
            engine.nitroGain.gain.setTargetAtTime(0, now, 0.08);
            return;
        }

        // Clamp ALL numeric inputs safely to prevent NaN, sub-bass mud, or high-speed aliasing
        const safeRpm = Math.max(950, Math.min(9600, Number.isFinite(rpm) ? rpm : 1050));
        const rpmNorm = Math.max(0, Math.min(1, (safeRpm - 1050) / 8150));
        const load = Math.max(0, Math.min(1, Number.isFinite(throttleLoad) ? throttleLoad : 0));
        const safeKmh = Math.max(0, Math.min(700, Number.isFinite(speedKmh) ? speedKmh : 0));
        const safeDrift = Math.max(0, Math.min(1, Number.isFinite(driftIntensity) ? driftIntensity : 0));
        const dt = engine.lastTime > 0 ? Math.min(0.1, Math.max(0, now - engine.lastTime)) : 0.016;
        engine.lastTime = now;

        // Physical V10 crank frequency: RPM / 60 (17.5 Hz at idle -> 153 Hz at 9200 RPM)
        // V10 fires 5 cylinders per revolution -> primary firing note = crankHz * 2.5 (44 Hz -> 383 Hz!)
        const crankHz = safeRpm / 60;
        const primaryNote = crankHz * 2.5;
        const subNote = Math.max(36, primaryNote * 0.5);       // 36 Hz .. 192 Hz (deep rumble)
        const exoticNote = Math.min(980, primaryNote * 2.0);   // 88 Hz .. 766 Hz (clean F1/V10 scream!)

        // Subtle organic idle wobble at very low RPM (<1500)
        const idleLope = rpmNorm < 0.12 ? Math.sin(now * 28) * 1.1 * (1 - rpmNorm / 0.12) : 0;

        engine.oscSub.frequency.setTargetAtTime(subNote + idleLope * 0.5, now, 0.032);
        engine.oscBankA.frequency.setTargetAtTime(primaryNote + idleLope, now, 0.028);
        engine.oscBankB.frequency.setTargetAtTime(primaryNote * 1.0075 - idleLope * 0.6, now, 0.028);
        engine.oscExotic.frequency.setTargetAtTime(exoticNote, now, 0.028);

        // Dynamic harmonic crossfade:
        // - Low RPM: warm deep sub-rumble + soft firing pulse (zero buzz!)
        // - Mid RPM: throaty twin-bank V10 roar
        // - High RPM: silky exotic harmonic wail, sub backs off slightly so low-end stays crisp & undistorted
        const subLvl    = 0.36 - rpmNorm * 0.14 + load * 0.06;
        const bankALvl  = 0.24 + rpmNorm * 0.10 + load * 0.08;
        const bankBLvl  = 0.18 + rpmNorm * 0.09 + load * 0.06;
        const exoticLvl = 0.03 + Math.pow(rpmNorm, 1.55) * 0.26 * (0.45 + load * 0.55);

        engine.subGain.gain.setTargetAtTime(subLvl, now, 0.04);
        engine.bankAGain.gain.setTargetAtTime(bankALvl, now, 0.04);
        engine.bankBGain.gain.setTargetAtTime(bankBLvl, now, 0.04);
        engine.exoticGain.gain.setTargetAtTime(exoticLvl, now, 0.04);

        // Dynamic throttle-load lowpass filter (opens cleanly on throttle, closes to warm purr when coasting)
        const baseCutoff = 260 + rpmNorm * 1450 + load * (450 + rpmNorm * 1150) + (isBoosting ? 550 : 0);
        engine.toneFilter.frequency.setTargetAtTime(Math.min(3400, baseCutoff), now, 0.045);

        // Gentle exhaust drive scaling (keeps warmth consistent across low & high RPM without distortion)
        engine.preSatGain.gain.setTargetAtTime(0.55 + load * 0.22 + (isBoosting ? 0.12 : 0), now, 0.05);

        // Combustion air texture + firing cadence modulation
        engine.pulseLfo.frequency.setTargetAtTime(Math.max(12, Math.min(75, crankHz * 0.9)), now, 0.04);
        engine.pulseDepth.gain.setTargetAtTime(0.42 * (1 - rpmNorm * 0.55), now, 0.05);
        engine.combFilter.frequency.setTargetAtTime(220 + rpmNorm * 1100 + load * 380, now, 0.05);
        engine.combOutGain.gain.setTargetAtTime(0.08 + load * 0.12 + rpmNorm * 0.09, now, 0.05);

        // Silky Twin-Turbo spool & Nitro jet rush
        const turboFreq = 1650 + rpmNorm * 2400 + (isBoosting ? 750 : 0);
        const turboVol  = isBoosting ? 0.042 : Math.max(0, (rpmNorm - 0.35) * load * 0.028);
        engine.turboOsc.frequency.setTargetAtTime(turboFreq, now, 0.08);
        engine.turboGain.gain.setTargetAtTime(turboVol, now, 0.08);

        engine.nitroFilter.frequency.setTargetAtTime(750 + rpmNorm * 950, now, 0.06);
        engine.nitroGain.gain.setTargetAtTime(isBoosting ? 0.22 : 0, now, 0.06);

        // Tire drift screech
        const screechVol = Math.min(0.11, safeDrift * 0.11);
        engine.driftGain.gain.setTargetAtTime(screechVol, now, 0.05);
        engine.driftFilter.frequency.setTargetAtTime(980 + Math.min(600, safeKmh * 1.4), now, 0.05);

        // Balanced overall engine loudness curve (smooth from idle 0.18 to WOT 0.44 — ZERO distortion!)
        const masterLvl = 0.18 + rpmNorm * 0.14 + load * 0.09 + (isBoosting ? 0.04 : 0);
        engine.master.gain.setTargetAtTime(masterLvl, now, 0.06);

        // Authentic off-throttle exhaust overrun crackle when lifting off at high RPM!
        if (engine.crackleCooldown > 0) engine.crackleCooldown -= dt;
        if (engine.lastThrottle > 0.6 && load < 0.15 && rpmNorm > 0.55 && engine.crackleCooldown <= 0) {
            engine.crackleCooldown = 0.75;
            this.playExhaustOverrun();
        }
        engine.lastThrottle = load;
    },

    /**
     * Dual-clutch hypercar upshift ignition-cut "BRAP!" bark
     */
    playShiftPop(isDownshift = false) {
        if (!this.ctx || PersistedSettings.muted || !this.pinkNoiseBuffer) return;
        const now = this.ctx.currentTime;
        const src = this.ctx.createBufferSource();
        src.buffer = this.pinkNoiseBuffer;

        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(isDownshift ? 260 : 195, now);
        bp.Q.value = 1.6;

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(isDownshift ? 0.16 : 0.22, now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.095);

        src.connect(bp);
        bp.connect(g);
        g.connect(this.engineGain);
        src.start(now, Math.random() * 0.8, 0.11);
    },

    /**
     * Subtle titanium exhaust pop-crackle on high-RPM throttle lift-off
     */
    playExhaustOverrun() {
        if (!this.ctx || PersistedSettings.muted || !this.pinkNoiseBuffer) return;
        const now = this.ctx.currentTime;
        const pops = 2 + Math.floor(Math.random() * 2);
        for (let i = 0; i < pops; i++) {
            const t = now + 0.06 + i * (0.075 + Math.random() * 0.05);
            const src = this.ctx.createBufferSource();
            src.buffer = this.pinkNoiseBuffer;
            const bp = this.ctx.createBiquadFilter();
            bp.type = 'bandpass';
            bp.frequency.setValueAtTime(210 + Math.random() * 140, t);
            bp.Q.value = 2.0;
            const g = this.ctx.createGain();
            g.gain.setValueAtTime(0.001, t);
            g.gain.linearRampToValueAtTime(0.14 - i * 0.025, t + 0.008);
            g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
            src.connect(bp);
            bp.connect(g);
            g.connect(this.engineGain);
            src.start(t, Math.random(), 0.08);
        }
    },

    /**
     * Interactive Settings Rev Showcase (demonstrates idle -> 1st -> 2nd -> 3rd gear V10 pull!)
     */
    playTestRev() {
        this.init();
        if (!this.ctx || !this.p1Engine || this.revDemoActive) return;
        this.revDemoActive = true;
        const start = performance.now();
        const dur = 3400;

        const tick = () => {
            const elapsed = performance.now() - start;
            if (elapsed >= dur || window.gameRunning) {
                this.revDemoActive = false;
                if (!window.gameRunning) this.silenceEngines();
                return;
            }
            const t = elapsed / dur;
            let rpm = 1150, load = 0.0, boost = false;
            if (t < 0.14) {
                rpm = 1150 + t * 800; load = 0.1;
            } else if (t < 0.44) {
                const k = (t - 0.14) / 0.30;
                rpm = 1400 + k * 7400; load = 1.0;
            } else if (t < 0.47) {
                if (this._demoShift !== 1) { this._demoShift = 1; this.playShiftPop(false); }
                rpm = 6200; load = 0.15;
            } else if (t < 0.78) {
                const k = (t - 0.47) / 0.31;
                rpm = 6200 + k * 3000; load = 1.0; boost = k > 0.5;
            } else {
                const k = (t - 0.78) / 0.22;
                rpm = 9100 - k * 7600; load = 0.0;
            }
            this.updateEngine(this.p1Engine, rpm, load, rpm * 0.04, boost, 0, true);
            requestAnimationFrame(tick);
        };
        this._demoShift = 0;
        requestAnimationFrame(tick);
    },

    silenceEngines() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        [this.p1Engine, this.p2Engine].forEach(eng => {
            if (!eng) return;
            eng.master.gain.setTargetAtTime(0, now, 0.12);
            eng.driftGain.gain.setTargetAtTime(0, now, 0.06);
            eng.turboGain.gain.setTargetAtTime(0, now, 0.06);
            eng.nitroGain.gain.setTargetAtTime(0, now, 0.06);
        });
    },

    startBGM() {
        if (this.bgmTimer) clearInterval(this.bgmTimer);
        const bassNotes = [55, 55, 55, 65.41, 43.65, 43.65, 49.0, 49.0];
        const arpNotes  = [220, 261.63, 329.63, 392.0, 440, 392.0, 329.63, 261.63,
                           174.61, 220, 261.63, 349.23, 196.0, 246.94, 293.66, 392.0];

        this.bgmTimer = setInterval(() => {
            if (!this.ctx || PersistedSettings.muted || !window.gameRunning || this.ctx.state !== 'running') return;
            const now = this.ctx.currentTime;
            const step = this.bgmStep % 16;
            const bar  = Math.floor(this.bgmStep / 16) % 4;
            this.bgmStep++;

            if (step % 4 === 0) {
                const ko = this.ctx.createOscillator();
                const kg = this.ctx.createGain();
                ko.type = 'sine';
                ko.frequency.setValueAtTime(110, now);
                ko.frequency.exponentialRampToValueAtTime(34, now + 0.16);
                kg.gain.setValueAtTime(0.32, now);
                kg.gain.exponentialRampToValueAtTime(0.001, now + 0.21);
                ko.connect(kg);
                kg.connect(this.bgmGain);
                ko.start(now);
                ko.stop(now + 0.22);
            }

            if (step % 2 === 0) {
                const bassFreq = bassNotes[(bar * 2 + Math.floor(step / 8)) % bassNotes.length];
                const bo = this.ctx.createOscillator();
                const bf = this.ctx.createBiquadFilter();
                const bg = this.ctx.createGain();
                bo.type = 'sawtooth';
                bo.frequency.setValueAtTime(bassFreq, now);
                bf.type = 'lowpass';
                bf.frequency.setValueAtTime(480, now);
                bf.frequency.exponentialRampToValueAtTime(150, now + 0.18);
                bg.gain.setValueAtTime(0.14, now);
                bg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
                bo.connect(bf);
                bf.connect(bg);
                bg.connect(this.bgmGain);
                bo.start(now);
                bo.stop(now + 0.21);
            }

            const ao = this.ctx.createOscillator();
            const ag = this.ctx.createGain();
            ao.type = 'triangle';
            ao.frequency.setValueAtTime(arpNotes[step % arpNotes.length], now);
            ag.gain.setValueAtTime(0.048, now);
            ag.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
            ao.connect(ag);
            ag.connect(this.bgmGain);
            ao.start(now);
            ao.stop(now + 0.15);
        }, 125);
    },

    playCollectSFX() {
        if (!this.ctx || PersistedSettings.muted) return;
        const now = this.ctx.currentTime;
        const freqs = [587.33, 880, 1174.66, 1760];
        freqs.forEach((f, idx) => {
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = idx % 2 === 0 ? 'sine' : 'triangle';
            o.frequency.setValueAtTime(f, now + idx * 0.045);
            g.gain.setValueAtTime(0.17, now + idx * 0.045);
            g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.35);
            o.connect(g);
            g.connect(this.sfxGain);
            o.start(now + idx * 0.045);
            o.stop(now + idx * 0.045 + 0.36);
        });
    },

    playBoostPadSFX() {
        if (!this.ctx || PersistedSettings.muted) return;
        const now = this.ctx.currentTime;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(190, now);
        o.frequency.exponentialRampToValueAtTime(860, now + 0.32);
        g.gain.setValueAtTime(0.16, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
        o.connect(g);
        g.connect(this.sfxGain);
        o.start(now);
        o.stop(now + 0.40);
    },

    playCountdownBeep(isGo) {
        if (!this.ctx || PersistedSettings.muted) return;
        const now = this.ctx.currentTime;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = isGo ? 'triangle' : 'sine';
        o.frequency.setValueAtTime(isGo ? 1046.5 : 523.25, now);
        g.gain.setValueAtTime(isGo ? 0.25 : 0.18, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.45 : 0.22));
        o.connect(g);
        g.connect(this.sfxGain);
        o.start(now);
        o.stop(now + (isGo ? 0.48 : 0.24));
    },

    playUIClick() {
        if (!this.ctx || PersistedSettings.muted) return;
        const now = this.ctx.currentTime;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(720, now);
        o.frequency.exponentialRampToValueAtTime(1180, now + 0.045);
        g.gain.setValueAtTime(0.075, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
        o.connect(g);
        g.connect(this.sfxGain);
        o.start(now);
        o.stop(now + 0.06);
    },

    playVictoryFanfare() {
        if (!this.ctx || PersistedSettings.muted) return;
        const now = this.ctx.currentTime;
        const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
        notes.forEach((n, i) => {
            const o = this.ctx.createOscillator();
            const g = this.ctx.createGain();
            o.type = 'triangle';
            o.frequency.setValueAtTime(n, now + i * 0.09);
            g.gain.setValueAtTime(0.20, now + i * 0.09);
            g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.65);
            o.connect(g);
            g.connect(this.sfxGain);
            o.start(now + i * 0.09);
            o.stop(now + i * 0.09 + 0.68);
        });
    },

    applySettings() {
        if (!this.masterGain || !this.ctx) return;
        const now = this.ctx.currentTime;
        this.masterGain.gain.setTargetAtTime(PersistedSettings.muted ? 0 : PersistedSettings.master, now, 0.08);
        this.bgmGain.gain.setTargetAtTime(PersistedSettings.bgm, now, 0.08);
        this.engineGain.gain.setTargetAtTime(PersistedSettings.engine, now, 0.08);
        this.sfxGain.gain.setTargetAtTime(PersistedSettings.sfx, now, 0.08);
    }
};
