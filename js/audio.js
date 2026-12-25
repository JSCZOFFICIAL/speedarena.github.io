// ============================================================
// SPEED ARENA Beta 4.0 - Next-Gen Procedural Web Audio Engine
// ============================================================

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
    initialized: false,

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

            // Master compressor to prevent clipping with rich soundscapes
            const compressor = this.ctx.createDynamicsCompressor();
            compressor.threshold.value = -12;
            compressor.knee.value = 18;
            compressor.ratio.value = 4;
            compressor.connect(this.ctx.destination);

            this.masterGain = this.ctx.createGain();
            this.masterGain.connect(compressor);

            this.bgmGain = this.ctx.createGain();
            this.bgmGain.connect(this.masterGain);

            this.engineGain = this.ctx.createGain();
            this.engineGain.connect(this.masterGain);

            this.sfxGain = this.ctx.createGain();
            this.sfxGain.connect(this.masterGain);

            // Pre-generate white noise buffer for nitro roar, tire screech, wind
            const bufferSize = this.ctx.sampleRate * 2;
            this.noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
            const data = this.noiseBuffer.getChannelData(0);
            for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;

            this.p1Engine = this.createCarEngine();
            this.p2Engine = this.createCarEngine();

            this.startBGM();
            this.applySettings();
            this.initialized = true;
        } catch (e) {
            console.warn('WebAudio init failed:', e);
        }
    },

    createCarEngine() {
        const master = this.ctx.createGain();
        master.gain.value = 0;
        master.connect(this.engineGain);

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 280;
        filter.Q.value = 5.5;
        filter.connect(master);

        // V10 multi-harmonic engine stack
        const oscMain = this.ctx.createOscillator();
        oscMain.type = 'sawtooth';
        oscMain.frequency.value = 55;
        oscMain.connect(filter);
        oscMain.start();

        const oscSub = this.ctx.createOscillator();
        oscSub.type = 'triangle';
        oscSub.frequency.value = 28;
        const subGain = this.ctx.createGain();
        subGain.gain.value = 0.7;
        oscSub.connect(subGain);
        subGain.connect(filter);
        oscSub.start();

        const oscHarm = this.ctx.createOscillator();
        oscHarm.type = 'square';
        oscHarm.frequency.value = 110;
        const harmGain = this.ctx.createGain();
        harmGain.gain.value = 0.22;
        oscHarm.connect(harmGain);
        harmGain.connect(filter);
        oscHarm.start();

        // Turbo / Nitro jet whine
        const turboOsc = this.ctx.createOscillator();
        turboOsc.type = 'sine';
        turboOsc.frequency.value = 800;
        const turboGain = this.ctx.createGain();
        turboGain.gain.value = 0;
        turboOsc.connect(turboGain);
        turboGain.connect(master);
        turboOsc.start();

        // Tire drift screech channel
        const driftNoise = this.ctx.createBufferSource();
        driftNoise.buffer = this.noiseBuffer;
        driftNoise.loop = true;
        const driftFilter = this.ctx.createBiquadFilter();
        driftFilter.type = 'bandpass';
        driftFilter.frequency.value = 1450;
        driftFilter.Q.value = 7;
        const driftGain = this.ctx.createGain();
        driftGain.gain.value = 0;
        driftNoise.connect(driftFilter);
        driftFilter.connect(driftGain);
        driftGain.connect(master);
        driftNoise.start();

        return {
            master, filter, oscMain, oscSub, oscHarm,
            turboOsc, turboGain, driftGain, driftFilter
        };
    },

    updateEngine(engine, speed, rpmNorm, isBoosting, driftIntensity, active) {
        if (!this.ctx || !engine) return;
        const now = this.ctx.currentTime;
        if (!active) {
            engine.master.gain.setTargetAtTime(0, now, 0.15);
            engine.driftGain.gain.setTargetAtTime(0, now, 0.08);
            engine.turboGain.gain.setTargetAtTime(0, now, 0.08);
            return;
        }
        const absSpeed = Math.abs(speed);
        const baseFreq = 42 + rpmNorm * 145 + (isBoosting ? 28 : 0);
        engine.oscMain.frequency.setTargetAtTime(baseFreq, now, 0.04);
        engine.oscSub.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.04);
        engine.oscHarm.frequency.setTargetAtTime(baseFreq * 1.505, now, 0.04);
        engine.filter.frequency.setTargetAtTime(240 + rpmNorm * 1650 + (isBoosting ? 900 : 0), now, 0.06);

        const targetVol = Math.min(0.45, 0.09 + (absSpeed / 140) * 0.26 + (isBoosting ? 0.1 : 0));
        engine.master.gain.setTargetAtTime(targetVol, now, 0.07);

        // Turbo whine
        engine.turboOsc.frequency.setTargetAtTime(650 + rpmNorm * 1500 + (isBoosting ? 600 : 0), now, 0.06);
        engine.turboGain.gain.setTargetAtTime(isBoosting ? 0.12 : Math.max(0, (rpmNorm - 0.55) * 0.06), now, 0.06);

        // Drift screech
        const screechVol = Math.min(0.18, driftIntensity * 0.18);
        engine.driftGain.gain.setTargetAtTime(screechVol, now, 0.05);
        engine.driftFilter.frequency.setTargetAtTime(1200 + absSpeed * 4, now, 0.05);
    },

    silenceEngines() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        if (this.p1Engine) {
            this.p1Engine.master.gain.setTargetAtTime(0, now, 0.1);
            this.p1Engine.driftGain.gain.setTargetAtTime(0, now, 0.05);
        }
        if (this.p2Engine) {
            this.p2Engine.master.gain.setTargetAtTime(0, now, 0.1);
            this.p2Engine.driftGain.gain.setTargetAtTime(0, now, 0.05);
        }
    },

    startBGM() {
        if (this.bgmTimer) clearInterval(this.bgmTimer);
        // Driving synthwave bassline & arpeggio (125 BPM -> 120ms 16th steps)
        const bassNotes = [55, 55, 55, 65.41, 43.65, 43.65, 49.0, 49.0];
        const arpNotes  = [220, 261.63, 329.63, 392.0, 440, 392.0, 329.63, 261.63,
                           174.61, 220, 261.63, 349.23, 196.0, 246.94, 293.66, 392.0];

        this.bgmTimer = setInterval(() => {
            if (!this.ctx || PersistedSettings.muted || !window.gameRunning || this.ctx.state !== 'running') return;
            const now = this.ctx.currentTime;
            const step = this.bgmStep % 16;
            const bar  = Math.floor(this.bgmStep / 16) % 4;
            this.bgmStep++;

            // Kick on beats 0, 4, 8, 12
            if (step % 4 === 0) {
                const ko = this.ctx.createOscillator();
                const kg = this.ctx.createGain();
                ko.type = 'sine';
                ko.frequency.setValueAtTime(115, now);
                ko.frequency.exponentialRampToValueAtTime(32, now + 0.16);
                kg.gain.setValueAtTime(0.35, now);
                kg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
                ko.connect(kg);
                kg.connect(this.bgmGain);
                ko.start(now);
                ko.stop(now + 0.23);
            }

            // Rolling synth bass every 8th note
            if (step % 2 === 0) {
                const bassFreq = bassNotes[(bar * 2 + Math.floor(step / 8)) % bassNotes.length];
                const bo = this.ctx.createOscillator();
                const bf = this.ctx.createBiquadFilter();
                const bg = this.ctx.createGain();
                bo.type = 'sawtooth';
                bo.frequency.setValueAtTime(bassFreq, now);
                bf.type = 'lowpass';
                bf.frequency.setValueAtTime(520, now);
                bf.frequency.exponentialRampToValueAtTime(160, now + 0.18);
                bg.gain.setValueAtTime(0.16, now);
                bg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
                bo.connect(bf);
                bf.connect(bg);
                bg.connect(this.bgmGain);
                bo.start(now);
                bo.stop(now + 0.21);
            }

            // Shimmering synth arp
            const ao = this.ctx.createOscillator();
            const ag = this.ctx.createGain();
            ao.type = 'triangle';
            ao.frequency.setValueAtTime(arpNotes[step % arpNotes.length], now);
            ag.gain.setValueAtTime(0.055, now);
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
            g.gain.setValueAtTime(0.18, now + idx * 0.045);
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
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(180, now);
        o.frequency.exponentialRampToValueAtTime(920, now + 0.35);
        g.gain.setValueAtTime(0.16, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
        o.connect(g);
        g.connect(this.sfxGain);
        o.start(now);
        o.stop(now + 0.44);
    },

    playCountdownBeep(isGo) {
        if (!this.ctx || PersistedSettings.muted) return;
        const now = this.ctx.currentTime;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = isGo ? 'triangle' : 'sine';
        o.frequency.setValueAtTime(isGo ? 1046.5 : 523.25, now);
        g.gain.setValueAtTime(isGo ? 0.28 : 0.2, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.48 : 0.22));
        o.connect(g);
        g.connect(this.sfxGain);
        o.start(now);
        o.stop(now + (isGo ? 0.5 : 0.24));
    },

    playUIClick() {
        if (!this.ctx || PersistedSettings.muted) return;
        const now = this.ctx.currentTime;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(720, now);
        o.frequency.exponentialRampToValueAtTime(1180, now + 0.045);
        g.gain.setValueAtTime(0.08, now);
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
            g.gain.setValueAtTime(0.22, now + i * 0.09);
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
