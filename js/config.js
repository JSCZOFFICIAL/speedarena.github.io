// ============================================================
// SPEED ARENA Beta 4.0 - Configuration, Time & Settings System
// ============================================================

const APP_VERSION = 'Beta 4.0';
const WORLD_LIMIT = 4500;
const STORAGE_KEY = 'speed_arena_settings_v4';

const CAR_COLORS = [
    { name: '極光藍', hex: 0x00d4ff, css: '#00d4ff' },
    { name: '緋紅熾炎', hex: 0xff1744, css: '#ff1744' },
    { name: '霓虹洋紅', hex: 0xff007f, css: '#ff007f' },
    { name: '賽道翠綠', hex: 0x00e676, css: '#00e676' },
    { name: '太陽金橙', hex: 0xffab00, css: '#ffab00' },
    { name: '曜石銀白', hex: 0xe8eef5, css: '#e8eef5' },
    { name: '暗影星紫', hex: 0x8e24ff, css: '#8e24ff' },
    { name: '碳纖鈦黑', hex: 0x20252e, css: '#20252e' }
];

const PAINT_FINISHES = {
    metallic:    { label: '金屬烤漆', metalness: 0.85, roughness: 0.16, clearcoat: 1.0, clearcoatRoughness: 0.05 },
    pearlescent: { label: '珍珠變色', metalness: 0.92, roughness: 0.12, clearcoat: 1.0, clearcoatRoughness: 0.03 },
    matte:       { label: '消光戰術', metalness: 0.35, roughness: 0.58, clearcoat: 0.15, clearcoatRoughness: 0.45 },
    chrome:      { label: '鏡面電鍍', metalness: 1.0,  roughness: 0.04, clearcoat: 1.0, clearcoatRoughness: 0.02 }
};

const AI_PRESETS = {
    easy:   { label: '休閒', maxSpeedMul: 0.78, accelMul: 0.82, steerLerp: 0.045, mistakeScale: 105, nitroChance: 0.002 },
    normal: { label: '標準', maxSpeedMul: 0.92, accelMul: 0.95, steerLerp: 0.068, mistakeScale: 65,  nitroChance: 0.008 },
    pro:    { label: '專家', maxSpeedMul: 1.02, accelMul: 1.05, steerLerp: 0.095, mistakeScale: 30,  nitroChance: 0.018 },
    legend: { label: '傳奇', maxSpeedMul: 1.12, accelMul: 1.15, steerLerp: 0.13,  mistakeScale: 10,  nitroChance: 0.035 }
};

const GRAPHICS_PRESETS = {
    low:    { shadows: 'off',  shadowSize: 512,  glow: false, particles: false, speedFx: false, pixelRatio: 1.0, clouds: 14, buildings: 70  },
    medium: { shadows: 'med',  shadowSize: 1024, glow: true,  particles: true,  speedFx: true,  pixelRatio: 1.25, clouds: 24, buildings: 110 },
    high:   { shadows: 'high', shadowSize: 2048, glow: true,  particles: true,  speedFx: true,  pixelRatio: 1.5, clouds: 36, buildings: 150 },
    ultra:  { shadows: 'high', shadowSize: 2048, glow: true,  particles: true,  speedFx: true,  pixelRatio: 2.0, clouds: 48, buildings: 180 }
};

const DEFAULT_SETTINGS = {
    // Environment & Time
    timeMode: 'auto',      // 'auto' | 'cycle' | 'manual'
    manualHour: 12.0,      // 0.0 - 24.0
    weather: 'clear',      // 'clear' | 'mist' | 'rain'
    uiTheme: 'auto',       // 'auto' | 'dark' | 'light'

    // Graphics & Lighting
    graphicsPreset: 'high',
    shadowQuality: 'high', // 'off' | 'med' | 'high'
    glowEnabled: true,
    particlesEnabled: true,
    speedFxEnabled: true,
    renderScale: 'auto',   // '0.75' | '1.0' | '1.5' | 'auto'
    showFps: false,

    // Gameplay & Camera
    cameraMode: 'chase',   // 'chase' | 'far' | 'hood' | 'dynamic'
    baseFov: 68,
    aiDifficulty: 'normal',
    steerSensitivity: 1.0,
    driftAssist: true,
    speedUnit: 'kmh',      // 'kmh' | 'mph'

    // Car Finish
    paintFinish: 'metallic',

    // Audio
    master: 0.78,
    engine: 0.52,
    bgm: 0.34,
    sfx: 0.65,
    muted: false
};

const PersistedSettings = {
    ...DEFAULT_SETTINGS,

    load() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                Object.keys(DEFAULT_SETTINGS).forEach(k => {
                    if (parsed[k] !== undefined) this[k] = parsed[k];
                });
            }
        } catch (e) {
            console.warn('Settings load fallback:', e);
        }
        return this;
    },

    save() {
        try {
            const payload = {};
            Object.keys(DEFAULT_SETTINGS).forEach(k => { payload[k] = this[k]; });
            localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
        } catch (e) {
            console.warn('Settings save skipped:', e);
        }
    },

    reset() {
        Object.assign(this, DEFAULT_SETTINGS);
        this.save();
    }
};

// Atmospheric keyframes across 24 hours (0..24)
// Used for smooth continuous interpolation of sky, sun, fog, streetlights, and UI tone
const TIME_KEYFRAMES = [
    {
        h: 0.0, label: '深夜星穹', icon: '🌙', uiPhase: 'night',
        skyTop: 0x030712, skyMid: 0x0a152e, skyHorizon: 0x162447, groundColor: 0x070a12,
        fogColor: 0x0b1326, sunColor: 0x7ba4e8, sunIntensity: 0.38,
        hemiSky: 0x2a4578, hemiGround: 0x0b0d14, hemiIntensity: 0.45,
        cloudColor: 0x1e2c4a, starOpacity: 1.0, nightFactor: 1.0, exposure: 1.15
    },
    {
        h: 4.8, label: '黎明前夕', icon: '🌌', uiPhase: 'night',
        skyTop: 0x081026, skyMid: 0x1c2548, skyHorizon: 0x3b2c4e, groundColor: 0x0b0e18,
        fogColor: 0x1a1e38, sunColor: 0xff8a65, sunIntensity: 0.42,
        hemiSky: 0x3c4575, hemiGround: 0x11131d, hemiIntensity: 0.5,
        cloudColor: 0x3f3757, starOpacity: 0.85, nightFactor: 0.88, exposure: 1.15
    },
    {
        h: 6.2, label: '破曉晨曦', icon: '🌅', uiPhase: 'dawn',
        skyTop: 0x264b8c, skyMid: 0x8a6494, skyHorizon: 0xff9a62, groundColor: 0x2a242c,
        fogColor: 0xe69578, sunColor: 0xffb370, sunIntensity: 1.35,
        hemiSky: 0xffc699, hemiGround: 0x2c2938, hemiIntensity: 0.72,
        cloudColor: 0xffc79e, starOpacity: 0.12, nightFactor: 0.28, exposure: 1.12
    },
    {
        h: 8.5, label: '晴朗早晨', icon: '🌤️', uiPhase: 'day',
        skyTop: 0x1c7ed6, skyMid: 0x62b4f2, skyHorizon: 0xcbe8ff, groundColor: 0x454f5e,
        fogColor: 0xb7d9f7, sunColor: 0xfff4e0, sunIntensity: 1.75,
        hemiSky: 0xbbe0ff, hemiGround: 0x4b535e, hemiIntensity: 0.85,
        cloudColor: 0xffffff, starOpacity: 0.0, nightFactor: 0.0, exposure: 1.05
    },
    {
        h: 12.5, label: '正午烈陽', icon: '☀️', uiPhase: 'day',
        skyTop: 0x1268c4, skyMid: 0x4da6eb, skyHorizon: 0xd4eeff, groundColor: 0x525d6b,
        fogColor: 0xc4e3fa, sunColor: 0xffffff, sunIntensity: 1.95,
        hemiSky: 0xd0ecff, hemiGround: 0x5a6270, hemiIntensity: 0.95,
        cloudColor: 0xffffff, starOpacity: 0.0, nightFactor: 0.0, exposure: 1.02
    },
    {
        h: 16.2, label: '暖陽午後', icon: '🌤️', uiPhase: 'day',
        skyTop: 0x1d6ec2, skyMid: 0x63a4de, skyHorizon: 0xf7dfc4, groundColor: 0x4e4b4d,
        fogColor: 0xe2cfb9, sunColor: 0xffe4b8, sunIntensity: 1.7,
        hemiSky: 0xffe8cc, hemiGround: 0x4a4549, hemiIntensity: 0.82,
        cloudColor: 0xfff0db, starOpacity: 0.0, nightFactor: 0.05, exposure: 1.06
    },
    {
        h: 17.8, label: '黃金日落', icon: '🌇', uiPhase: 'sunset',
        skyTop: 0x1b2963, skyMid: 0x9c4268, skyHorizon: 0xff773d, groundColor: 0x261d24,
        fogColor: 0xd46952, sunColor: 0xff7b38, sunIntensity: 1.45,
        hemiSky: 0xff9b6b, hemiGround: 0x2a1f2d, hemiIntensity: 0.68,
        cloudColor: 0xff9666, starOpacity: 0.15, nightFactor: 0.35, exposure: 1.15
    },
    {
        h: 19.3, label: '暮色霓虹', icon: '🌆', uiPhase: 'night',
        skyTop: 0x0b102c, skyMid: 0x281e54, skyHorizon: 0x6a2c6b, groundColor: 0x0f0f1c,
        fogColor: 0x231b42, sunColor: 0x8ea8e6, sunIntensity: 0.55,
        hemiSky: 0x4e3c82, hemiGround: 0x121220, hemiIntensity: 0.52,
        cloudColor: 0x483266, starOpacity: 0.72, nightFactor: 0.82, exposure: 1.18
    },
    {
        h: 21.5, label: '霓虹深夜', icon: '🌙', uiPhase: 'night',
        skyTop: 0x030712, skyMid: 0x0a152e, skyHorizon: 0x162447, groundColor: 0x070a12,
        fogColor: 0x0b1326, sunColor: 0x7ba4e8, sunIntensity: 0.38,
        hemiSky: 0x2a4578, hemiGround: 0x0b0d14, hemiIntensity: 0.45,
        cloudColor: 0x1e2c4a, starOpacity: 1.0, nightFactor: 1.0, exposure: 1.15
    },
    {
        h: 24.0, label: '深夜星穹', icon: '🌙', uiPhase: 'night',
        skyTop: 0x030712, skyMid: 0x0a152e, skyHorizon: 0x162447, groundColor: 0x070a12,
        fogColor: 0x0b1326, sunColor: 0x7ba4e8, sunIntensity: 0.38,
        hemiSky: 0x2a4578, hemiGround: 0x0b0d14, hemiIntensity: 0.45,
        cloudColor: 0x1e2c4a, starOpacity: 1.0, nightFactor: 1.0, exposure: 1.15
    }
];

function sampleTimeAtmosphere(hour) {
    const h = ((hour % 24) + 24) % 24;
    let a = TIME_KEYFRAMES[0];
    let b = TIME_KEYFRAMES[TIME_KEYFRAMES.length - 1];
    for (let i = 0; i < TIME_KEYFRAMES.length - 1; i++) {
        if (h >= TIME_KEYFRAMES[i].h && h <= TIME_KEYFRAMES[i + 1].h) {
            a = TIME_KEYFRAMES[i];
            b = TIME_KEYFRAMES[i + 1];
            break;
        }
    }
    const span = Math.max(0.0001, b.h - a.h);
    const t = Math.min(1, Math.max(0, (h - a.h) / span));
    // Smoothstep easing for cinematic transitions
    const s = t * t * (3 - 2 * t);

    const lerpColor = (c1, c2) => new THREE.Color(c1).lerp(new THREE.Color(c2), s);
    const lerpNum = (n1, n2) => n1 + (n2 - n1) * s;

    const active = t < 0.5 ? a : b;
    return {
        hour: h,
        label: active.label,
        icon: active.icon,
        uiPhase: active.uiPhase,
        skyTop: lerpColor(a.skyTop, b.skyTop),
        skyMid: lerpColor(a.skyMid, b.skyMid),
        skyHorizon: lerpColor(a.skyHorizon, b.skyHorizon),
        groundColor: lerpColor(a.groundColor, b.groundColor),
        fogColor: lerpColor(a.fogColor, b.fogColor),
        sunColor: lerpColor(a.sunColor, b.sunColor),
        sunIntensity: lerpNum(a.sunIntensity, b.sunIntensity),
        hemiSky: lerpColor(a.hemiSky, b.hemiSky),
        hemiGround: lerpColor(a.hemiGround, b.hemiGround),
        hemiIntensity: lerpNum(a.hemiIntensity, b.hemiIntensity),
        cloudColor: lerpColor(a.cloudColor, b.cloudColor),
        starOpacity: lerpNum(a.starOpacity, b.starOpacity),
        nightFactor: lerpNum(a.nightFactor, b.nightFactor),
        exposure: lerpNum(a.exposure, b.exposure)
    };
}

function formatHourClock(hour) {
    const h = ((hour % 24) + 24) % 24;
    const totalMin = Math.round(h * 60) % (24 * 60);
    const hh = Math.floor(totalMin / 60);
    const mm = totalMin % 60;
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}
