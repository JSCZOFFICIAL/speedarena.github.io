// ============================================================
// SPEED ARENA Beta 4.0 - Core Engine, Physics, Camera & HUD
// ============================================================

let scene, renderer, textures, skyEngine, world;
let showcaseCamera, p1, p2;
let clock = new THREE.Clock();

let gameMode = 1;       // 1: 1P vs AI, 2: 2P Split, 3: AI Spectator
let goalCount = 10;
let p1Color = CAR_COLORS[0].hex;
let p2Color = CAR_COLORS[1].hex;

let appState = 'splash'; // 'splash' | 'menu' | 'countdown' | 'racing' | 'finished'
window.gameRunning = false;
let isFinished = false;
let raceStartTime = 0;
let countdownTimer = 0;
let lastCountdownInt = -1;
let showcaseAngle = 0.55;
let cameraFlyBlend = 1.0;
let victoryFireworkTimer = 0;
let winnerCar = null;
let fpsFrames = 0;
let fpsTimer = 0;
let currentFps = 60;

const keys = {};
const isPE = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) ||
             ('ontouchstart' in window && navigator.maxTouchPoints > 0 && window.innerWidth < 1024);
if (isPE) document.body.classList.replace('pc-mode', 'pe-mode');

// ============================================================
// Engine Bootstrap (Persistent Live 3D World from First Frame!)
// ============================================================
window.addEventListener('DOMContentLoaded', () => {
    PersistedSettings.load();
    initMenuControls();
    syncAllSettingsUI();
    initPersistent3DEngine();
    if (isPE) setupMobileEvents();

    // Cinematic Splash Progress & Smooth Reveal into Live 3D Showcase
    const splash = document.getElementById('splash-screen');
    const bar = document.getElementById('splash-progress-fill');
    const status = document.getElementById('splash-status');
    const menu = document.getElementById('start-menu');

    requestAnimationFrame(() => {
        if (bar) bar.style.width = '45%';
        if (status) status.textContent = 'INITIALIZING PBR SHADERS & IBL LIGHTING...';
    });

    setTimeout(() => {
        if (bar) bar.style.width = '82%';
        if (status) status.textContent = 'GENERATING SPEED ARENA METROPOLIS...';
    }, 600);

    setTimeout(() => {
        if (bar) bar.style.width = '100%';
        if (status) status.textContent = 'SYSTEMS ONLINE · READY FOR LAUNCH';
    }, 1150);

    setTimeout(() => {
        splash.style.opacity = '0';
        appState = 'menu';
        setTimeout(() => {
            splash.style.display = 'none';
            menu.style.display = 'flex';
            requestAnimationFrame(() => menu.classList.add('visible'));
        }, 650);
    }, 1650);
});

function initPersistent3DEngine() {
    scene = new THREE.Scene();

    renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: 'high-performance'
    });
    renderer.autoClear = false;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.outputEncoding = THREE.sRGBEncoding;
    document.body.insertBefore(renderer.domElement, document.getElementById('ui-layer'));

    applyRenderScale();

    textures = TextureForge.init();
    skyEngine = new SkyLightingEngine(scene, renderer, textures);
    skyEngine.applyShadowSettings();

    world = new WorldBuilder(scene, textures);

    // Create persistent hypercars (visible live on central Showcase Plaza!)
    p1 = createHypercarModel(1, p1Color, textures);
    p2 = createHypercarModel(2, p2Color, textures);
    scene.add(p1.mesh);
    scene.add(p2.mesh);

    positionCarsForShowcase();

    showcaseCamera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.25, 13000);
    window.addEventListener('resize', onWindowResize);
    onWindowResize();

    // Start single unified 60fps animation loop
    clock.start();
    animate();
}

function positionCarsForShowcase() {
    p1.pos.set(0, 0, 0);
    p1.rot = 0.25;
    p1.vel = 0;
    p1.steerVisual = -0.35;
    p1.mesh.position.copy(p1.pos);
    p1.mesh.rotation.y = p1.rot;

    // Park P2 hypercar stylishly nearby on the showcase plaza
    p2.pos.set(-14, 0, -9);
    p2.rot = 0.55;
    p2.vel = 0;
    p2.steerVisual = 0.25;
    p2.mesh.position.copy(p2.pos);
    p2.mesh.rotation.y = p2.rot;
    p2.mesh.visible = true;
}

// ============================================================
// Menu & Settings Binding
// ============================================================
function initMenuControls() {
    const p1G = document.getElementById('p1-colors');
    const p2G = document.getElementById('p2-colors');
    p1G.innerHTML = '';
    p2G.innerHTML = '';

    CAR_COLORS.forEach((c, idx) => {
        p1G.appendChild(createColorDot(c, idx === 0, () => {
            AudioEngine.init(); AudioEngine.playUIClick();
            p1Color = c.hex;
            updateColorDots(p1G, c.css);
            if (p1) {
                p1.color.setHex(c.hex);
                p1.visuals.setColor(c.hex);
            }
            updateHUDColors();
            flashShowcasePulse();
        }));

        p2G.appendChild(createColorDot(c, idx === 1, () => {
            AudioEngine.init(); AudioEngine.playUIClick();
            p2Color = c.hex;
            updateColorDots(p2G, c.css);
            if (p2) {
                p2.color.setHex(c.hex);
                p2.visuals.setColor(c.hex);
            }
            updateHUDColors();
        }));
    });
    updateHUDColors();
}

function createColorDot(colorObj, active, onClick) {
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = `color-dot ${active ? 'active' : ''}`;
    dot.title = colorObj.name;
    dot.dataset.css = colorObj.css;
    dot.style.backgroundColor = colorObj.css;
    dot.onclick = onClick;
    return dot;
}

function updateColorDots(container, css) {
    container.querySelectorAll('.color-dot').forEach(d => {
        d.classList.toggle('active', d.dataset.css === css);
    });
}

function flashShowcasePulse() {
    if (world && world.particles && p1 && appState === 'menu') {
        world.particles.emitCoreBurst(new THREE.Vector3(p1.pos.x, 1, p1.pos.z), p1Color);
    }
}

function updateHUDColors() {
    const c1 = '#' + p1Color.toString(16).padStart(6, '0');
    const c2 = '#' + p2Color.toString(16).padStart(6, '0');
    const a1 = document.getElementById('p1-arrow-path');
    const a2 = document.getElementById('p2-arrow-path');
    if (a1) a1.setAttribute('fill', c1);
    if (a2) a2.setAttribute('fill', c2);
    document.documentElement.style.setProperty('--p1-color', c1);
    document.documentElement.style.setProperty('--p2-color', c2);
}

function setMode(m) {
    AudioEngine.init(); AudioEngine.playUIClick();
    gameMode = m;
    ['mode-1p', 'mode-2p', 'mode-spec'].forEach((id, i) => {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('active', i === m - 1);
    });
    document.body.classList.toggle('mode-1p', m === 1);
    const p2Label = document.getElementById('p2-label');
    if (p2Label) p2Label.textContent = m === 2 ? 'P2 HYPERCAR' : (m === 3 ? 'AI 2 HYPERCAR' : 'AI RIVAL');
}

function setGoal(n) {
    AudioEngine.init(); AudioEngine.playUIClick();
    goalCount = n;
    document.querySelectorAll('#diff-opts .btn').forEach(b => {
        b.classList.toggle('active', parseInt(b.dataset.goal, 10) === n);
    });
}

function setPaintFinish(key) {
    AudioEngine.init(); AudioEngine.playUIClick();
    PersistedSettings.paintFinish = key;
    PersistedSettings.save();
    document.querySelectorAll('#finish-opts .btn').forEach(b => {
        b.classList.toggle('active', b.dataset.finish === key);
    });
    if (p1) p1.visuals.setFinish(key);
    if (p2) p2.visuals.setFinish(key);
}

// ============================================================
// Settings Modal & Live Configuration Controls
// ============================================================
function openSettings(defaultTab) {
    AudioEngine.init(); AudioEngine.playUIClick();
    const overlay = document.getElementById('settings-overlay');
    overlay.style.display = 'flex';
    requestAnimationFrame(() => overlay.classList.add('visible'));
    if (defaultTab) switchSettingsTab(defaultTab);
    syncAllSettingsUI();
}

function closeSettings() {
    AudioEngine.playUIClick();
    const overlay = document.getElementById('settings-overlay');
    overlay.classList.remove('visible');
    setTimeout(() => { overlay.style.display = 'none'; }, 280);
    PersistedSettings.save();
}

function switchSettingsTab(tabName) {
    AudioEngine.playUIClick();
    document.querySelectorAll('.settings-tab-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    document.querySelectorAll('.settings-pane').forEach(pane => {
        pane.classList.toggle('active', pane.id === 'pane-' + tabName);
    });
}

function setTimeMode(mode) {
    AudioEngine.init(); AudioEngine.playUIClick();
    PersistedSettings.timeMode = mode;
    if (mode === 'manual' && skyEngine) {
        PersistedSettings.manualHour = parseFloat(skyEngine.currentHour.toFixed(2));
    } else if (mode === 'cycle' && skyEngine) {
        skyEngine.cycleHour = skyEngine.currentHour;
    }
    PersistedSettings.save();
    syncAllSettingsUI();
    if (skyEngine) {
        const h = mode === 'auto' ? skyEngine.getRealHour() : PersistedSettings.manualHour;
        skyEngine.applyTime(h, true);
    }
}

function setManualHour(val) {
    const h = parseFloat(val);
    PersistedSettings.timeMode = 'manual';
    PersistedSettings.manualHour = h;
    PersistedSettings.save();
    if (skyEngine) skyEngine.applyTime(h, false);
    syncTimeControlsUI();
}

function setTimePreset(hour) {
    AudioEngine.init(); AudioEngine.playUIClick();
    PersistedSettings.timeMode = 'manual';
    PersistedSettings.manualHour = hour;
    PersistedSettings.save();
    if (skyEngine) skyEngine.applyTime(hour, true);
    syncAllSettingsUI();
}

function cycleQuickTime() {
    AudioEngine.init(); AudioEngine.playUIClick();
    // Cycles quick presets right from the homepage pill badge: Auto -> Dawn -> Day -> Sunset -> Night -> Cycle
    const order = [
        { mode: 'manual', h: 6.2 },
        { mode: 'manual', h: 12.5 },
        { mode: 'manual', h: 17.8 },
        { mode: 'manual', h: 22.5 },
        { mode: 'cycle',  h: 12.0 },
        { mode: 'auto',   h: 12.0 }
    ];
    let idx = 0;
    if (PersistedSettings.timeMode === 'auto') idx = 0;
    else if (PersistedSettings.timeMode === 'cycle') idx = 5;
    else {
        const cur = PersistedSettings.manualHour;
        if (cur < 9) idx = 1;
        else if (cur < 15.5) idx = 2;
        else if (cur < 20) idx = 3;
        else idx = 4;
    }
    const next = order[idx];
    PersistedSettings.timeMode = next.mode;
    if (next.mode === 'manual') PersistedSettings.manualHour = next.h;
    if (next.mode === 'cycle' && skyEngine) skyEngine.cycleHour = skyEngine.currentHour;
    PersistedSettings.save();
    if (skyEngine) {
        skyEngine.applyTime(next.mode === 'auto' ? skyEngine.getRealHour() : next.h, true);
    }
    syncAllSettingsUI();
    showToast(
        next.mode === 'auto' ? '時間模式：自動同步當地時間' :
        (next.mode === 'cycle' ? '時間模式：24小時動態流逝' : `已切換時刻：${formatHourClock(next.h)}`)
    );
}

function setWeather(w) {
    AudioEngine.init(); AudioEngine.playUIClick();
    PersistedSettings.weather = w;
    PersistedSettings.save();
    if (skyEngine) skyEngine.applyTime(skyEngine.currentHour, true);
    syncAllSettingsUI();
}

function setUITheme(t) {
    AudioEngine.init(); AudioEngine.playUIClick();
    PersistedSettings.uiTheme = t;
    PersistedSettings.save();
    if (skyEngine) skyEngine.syncUITheme(skyEngine.atmosphere);
    syncAllSettingsUI();
}

function setGraphicsPreset(preset) {
    AudioEngine.init(); AudioEngine.playUIClick();
    const cfg = GRAPHICS_PRESETS[preset];
    if (!cfg) return;
    PersistedSettings.graphicsPreset = preset;
    PersistedSettings.shadowQuality = cfg.shadows;
    PersistedSettings.glowEnabled = cfg.glow;
    PersistedSettings.particlesEnabled = cfg.particles;
    PersistedSettings.speedFxEnabled = cfg.speedFx;
    PersistedSettings.renderScale = preset === 'low' ? '0.75' : (preset === 'ultra' ? 'auto' : '1.0');
    PersistedSettings.save();
    applyGraphicsSettings();
    syncAllSettingsUI();
}

function setShadowQuality(q) {
    AudioEngine.playUIClick();
    PersistedSettings.shadowQuality = q;
    PersistedSettings.save();
    applyGraphicsSettings();
    syncAllSettingsUI();
}

function toggleSettingBool(key) {
    AudioEngine.playUIClick();
    PersistedSettings[key] = !PersistedSettings[key];
    PersistedSettings.save();
    applyGraphicsSettings();
    syncAllSettingsUI();
}

function setRenderScale(val) {
    AudioEngine.playUIClick();
    PersistedSettings.renderScale = val;
    PersistedSettings.save();
    applyRenderScale();
    syncAllSettingsUI();
}

function setCameraMode(mode) {
    AudioEngine.playUIClick();
    PersistedSettings.cameraMode = mode;
    PersistedSettings.save();
    syncAllSettingsUI();
    showToast(`視角模式：${{ chase: '動態追尾', far: '遠景廣角', hood: '引擎蓋第一人稱', dynamic: '電影動態' }[mode] || mode}`);
}

function cycleCameraMode() {
    const modes = ['chase', 'far', 'hood', 'dynamic'];
    const next = modes[(modes.indexOf(PersistedSettings.cameraMode) + 1) % modes.length];
    setCameraMode(next);
}

function setAIDifficulty(diff) {
    AudioEngine.playUIClick();
    PersistedSettings.aiDifficulty = diff;
    PersistedSettings.save();
    syncAllSettingsUI();
}

function setSpeedUnit(unit) {
    AudioEngine.playUIClick();
    PersistedSettings.speedUnit = unit;
    PersistedSettings.save();
    document.querySelectorAll('.unit-label').forEach(el => {
        el.textContent = unit === 'mph' ? 'MPH' : 'KM/H';
    });
    syncAllSettingsUI();
}

function updateRangeSetting(key, val, suffix = '') {
    PersistedSettings[key] = parseFloat(val);
    PersistedSettings.save();
    if (key === 'master' || key === 'engine' || key === 'bgm' || key === 'sfx') {
        AudioEngine.applySettings();
    }
    syncRangeLabels();
}

function toggleMute() {
    AudioEngine.init();
    PersistedSettings.muted = !PersistedSettings.muted;
    PersistedSettings.save();
    AudioEngine.applySettings();
    syncAllSettingsUI();
}

function resetAllSettings() {
    AudioEngine.playUIClick();
    PersistedSettings.reset();
    applyGraphicsSettings();
    if (skyEngine) skyEngine.applyTime(skyEngine.getRealHour(), true);
    if (p1) p1.visuals.setFinish(PersistedSettings.paintFinish);
    if (p2) p2.visuals.setFinish(PersistedSettings.paintFinish);
    AudioEngine.applySettings();
    syncAllSettingsUI();
    showToast('已恢復所有出廠預設設定');
}

function applyRenderScale() {
    if (!renderer) return;
    const dpr = window.devicePixelRatio || 1;
    let scale = Math.min(dpr, 2);
    if (PersistedSettings.renderScale !== 'auto') {
        scale = parseFloat(PersistedSettings.renderScale) || 1;
    }
    renderer.setPixelRatio(scale);
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function applyGraphicsSettings() {
    applyRenderScale();
    if (skyEngine) {
        skyEngine.applyShadowSettings();
        skyEngine.applyTime(skyEngine.currentHour, true);
    }
    const fpsBox = document.getElementById('fps-counter');
    if (fpsBox) fpsBox.style.display = PersistedSettings.showFps ? 'block' : 'none';
}

function syncTimeControlsUI() {
    const slider = document.getElementById('time-slider');
    if (slider) {
        const displayH = PersistedSettings.timeMode === 'manual'
            ? PersistedSettings.manualHour
            : (skyEngine ? skyEngine.currentHour : 12);
        slider.value = displayH.toFixed(2);
    }
    document.querySelectorAll('[data-timemode]').forEach(b => {
        b.classList.toggle('active', b.dataset.timemode === PersistedSettings.timeMode);
    });
}

function syncRangeLabels() {
    const setTxt = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setTxt('val-master', Math.round(PersistedSettings.master * 100) + '%');
    setTxt('val-engine', Math.round(PersistedSettings.engine * 100) + '%');
    setTxt('val-bgm',    Math.round(PersistedSettings.bgm * 100) + '%');
    setTxt('val-sfx',    Math.round(PersistedSettings.sfx * 100) + '%');
    setTxt('val-fov',    Math.round(PersistedSettings.baseFov) + '°');
    setTxt('val-steer',  PersistedSettings.steerSensitivity.toFixed(2) + 'x');
}

function syncAllSettingsUI() {
    syncTimeControlsUI();
    const bindGroup = (attr, currentVal) => {
        document.querySelectorAll(`[${attr}]`).forEach(el => {
            el.classList.toggle('active', el.getAttribute(attr) === String(currentVal));
        });
    };
    bindGroup('data-weather', PersistedSettings.weather);
    bindGroup('data-uitheme', PersistedSettings.uiTheme);
    bindGroup('data-graphics', PersistedSettings.graphicsPreset);
    bindGroup('data-shadow', PersistedSettings.shadowQuality);
    bindGroup('data-scale', PersistedSettings.renderScale);
    bindGroup('data-camera', PersistedSettings.cameraMode);
    bindGroup('data-aidiff', PersistedSettings.aiDifficulty);
    bindGroup('data-unit', PersistedSettings.speedUnit);
    bindGroup('data-finish', PersistedSettings.paintFinish);

    const bindToggle = (id, boolVal) => {
        const el = document.getElementById(id);
        if (el) {
            el.classList.toggle('active', !!boolVal);
            el.textContent = boolVal ? '開啟 ON' : '關閉 OFF';
        }
    };
    bindToggle('toggle-glow', PersistedSettings.glowEnabled);
    bindToggle('toggle-particles', PersistedSettings.particlesEnabled);
    bindToggle('toggle-speedfx', PersistedSettings.speedFxEnabled);
    bindToggle('toggle-fps', PersistedSettings.showFps);
    bindToggle('toggle-drift', PersistedSettings.driftAssist);

    const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    setVal('vol-master', PersistedSettings.master);
    setVal('vol-engine', PersistedSettings.engine);
    setVal('vol-bgm', PersistedSettings.bgm);
    setVal('vol-sfx', PersistedSettings.sfx);
    setVal('slider-fov', PersistedSettings.baseFov);
    setVal('slider-steer', PersistedSettings.steerSensitivity);
    syncRangeLabels();

    const audioBtn = document.getElementById('audio-btn');
    if (audioBtn) audioBtn.textContent = PersistedSettings.muted ? '🔇' : '🔊';
    const muteBtn = document.getElementById('btn-mute-setting');
    if (muteBtn) {
        muteBtn.classList.toggle('active', PersistedSettings.muted);
        muteBtn.textContent = PersistedSettings.muted ? '已靜音 MUTED' : '聲音正常 ACTIVE';
    }
    const fpsBox = document.getElementById('fps-counter');
    if (fpsBox) fpsBox.style.display = PersistedSettings.showFps ? 'block' : 'none';
    document.querySelectorAll('.unit-label').forEach(el => {
        el.textContent = PersistedSettings.speedUnit === 'mph' ? 'MPH' : 'KM/H';
    });
}

// ============================================================
// Input Controls (Keyboard + Mobile Touch)
// ============================================================
window.addEventListener('keydown', e => {
    keys[e.code] = true;
    if (e.code === 'Escape') {
        const settingsOpen = document.getElementById('settings-overlay').style.display === 'flex';
        if (settingsOpen) closeSettings();
        else if (appState === 'racing' || appState === 'countdown' || appState === 'finished') returnToMenu();
    } else if (e.code === 'KeyC' && (appState === 'racing' || appState === 'countdown')) {
        cycleCameraMode();
    }
});
window.addEventListener('keyup', e => { keys[e.code] = false; });

function setupMobileEvents() {
    const bind = (id, k) => {
        const el = document.getElementById(id);
        if (!el) return;
        const on = (e) => { e.preventDefault(); keys[k] = true; el.classList.add('pressed'); };
        const off = (e) => { e.preventDefault(); keys[k] = false; el.classList.remove('pressed'); };
        el.addEventListener('touchstart', on, { passive: false });
        el.addEventListener('touchend', off, { passive: false });
        el.addEventListener('touchcancel', off, { passive: false });
    };
    bind('p1-btn-up', 'KeyW');
    bind('p1-btn-down', 'KeyS');
    bind('p1-btn-left', 'KeyA');
    bind('p1-btn-right', 'KeyD');
    bind('p1-btn-nos', 'ShiftLeft');

    bind('p2-btn-up', 'ArrowUp');
    bind('p2-btn-down', 'ArrowDown');
    bind('p2-btn-left', 'ArrowLeft');
    bind('p2-btn-right', 'ArrowRight');
    bind('p2-btn-nos', 'ShiftRight');
}

// ============================================================
// Race Lifecycle (Start -> Countdown -> Racing -> Victory -> Menu)
// ============================================================
function startGame() {
    AudioEngine.init();
    AudioEngine.playUIClick();

    const menu = document.getElementById('start-menu');
    menu.classList.remove('visible');

    setTimeout(() => {
        menu.style.display = 'none';
        prepareRaceEntities();

        // Show appropriate HUD panels
        document.querySelectorAll('.hud-element').forEach(el => {
            const id = el.id;
            if (gameMode === 1 && (id.includes('p2') || id === 'divider')) {
                el.style.display = 'none';
                el.classList.remove('show');
                return;
            }
            if (id === 'mobile-controls-wrapper') {
                el.style.display = (isPE && gameMode !== 3) ? 'flex' : 'none';
            } else {
                el.style.display = (id === 'top-bar' || id === 'p1-hud' || id === 'p2-hud') ? 'flex' : 'block';
            }
            requestAnimationFrame(() => el.classList.add('show'));
        });

        document.getElementById('p1-total').textContent = goalCount;
        document.getElementById('p2-total').textContent = goalCount;
        document.getElementById('p1-collected').textContent = '0';
        document.getElementById('p2-collected').textContent = '0';
        document.getElementById('race-timer').textContent = '00:00.00';

        onWindowResize();

        appState = 'countdown';
        window.gameRunning = true;
        isFinished = false;
        winnerCar = null;
        countdownTimer = 3.2;
        lastCountdownInt = 4;
        cameraFlyBlend = 0.0;
        world.setGantryCountdown('3');
    }, 360);
}

function prepareRaceEntities() {
    world.buildCheckpoints(goalCount);

    const resetCar = (car, x, z) => {
        car.pos.set(x, 0, z);
        car.rot = 0; // Face +Z right through the iconic Start/Finish Gantry!
        car.vel = 0;
        car.lateralVel = 0;
        car.steerVisual = 0;
        car.nitro = 100;
        car.isBoosting = false;
        car.driftAmount = 0;
        car.topSpeedKmh = 0;
        car.gear = 1;
        car.lastGear = 1;
        car.engineRpm = 1150;
        car.throttleLoad = 0;
        car.rpmNorm = 0.08;
        car.oobTimer = 0;
        car.targetIndex = 0;
        car.aiTargetRot = 0;
        car.mistakeTimer = 0;
        car.boostPadCooldown = 0;
        car.camShake = 0;
        car.mesh.position.copy(car.pos);
        car.mesh.rotation.y = car.rot;
        car.smoothCamPos.copy(showcaseCamera.position);
        car.smoothCamLook.copy(car.pos).add(new THREE.Vector3(0, 1.5, 4));
        car.smoothCamRot = car.rot;
        car.smoothBackDist = 15.5;
        car.smoothCamHeight = 5.4;
    };

    resetCar(p1, -10, -8);
    resetCar(p2, 10, -8);
}

function returnToMenu() {
    AudioEngine.playUIClick();
    appState = 'menu';
    window.gameRunning = false;
    isFinished = false;
    winnerCar = null;

    for (let k in keys) delete keys[k];
    AudioEngine.silenceEngines();

    // Hide checkpoints & gantry countdown
    if (world) {
        world.checkpoints.forEach(cp => { cp.mesh.visible = false; });
        world.setGantryCountdown('idle');
    }

    // Hide HUD elements smoothly
    document.querySelectorAll('.hud-element').forEach(el => {
        el.classList.remove('show');
        setTimeout(() => { if (appState === 'menu') el.style.display = 'none'; }, 450);
    });
    document.getElementById('warning-box').classList.remove('show-warn');
    document.getElementById('countdown-overlay').classList.remove('show');
    document.getElementById('speed-lines-fx').style.opacity = '0';

    const winEl = document.getElementById('win-screen');
    winEl.classList.remove('visible');
    setTimeout(() => { winEl.style.display = 'none'; }, 300);

    positionCarsForShowcase();
    onWindowResize();

    const menu = document.getElementById('start-menu');
    menu.style.display = 'flex';
    requestAnimationFrame(() => menu.classList.add('visible'));
}

function restartRace() {
    AudioEngine.init();
    AudioEngine.playUIClick();
    const winEl = document.getElementById('win-screen');
    winEl.classList.remove('visible');
    setTimeout(() => { winEl.style.display = 'none'; }, 240);
    document.getElementById('warning-box').classList.remove('show-warn');

    prepareRaceEntities();
    document.getElementById('p1-total').textContent = goalCount;
    document.getElementById('p2-total').textContent = goalCount;
    document.getElementById('p1-collected').textContent = '0';
    document.getElementById('p2-collected').textContent = '0';
    document.getElementById('race-timer').textContent = '00:00.00';

    isFinished = false;
    winnerCar = null;
    appState = 'countdown';
    window.gameRunning = true;
    countdownTimer = 3.2;
    lastCountdownInt = 4;
    cameraFlyBlend = 0.0;
    world.setGantryCountdown('3');
    onWindowResize();
}

// ============================================================
// AI, Vehicle Arcade-Sim Physics & Collisions
// ============================================================
function updateAIInput(p, delta, elapsed) {
    if (p.targetIndex >= goalCount || !world.checkpoints[p.targetIndex]) {
        return { up: false, down: false, left: false, right: false, boost: false };
    }
    const ai = AI_PRESETS[PersistedSettings.aiDifficulty] || AI_PRESETS.normal;
    const target = world.checkpoints[p.targetIndex].pos;
    const toTarget = target.clone().sub(p.pos);
    const dist = toTarget.length();

    p.mistakeTimer += delta;
    if (p.mistakeTimer > 1.15) {
        p.mistakeTimer = 0;
        const s = Math.min(1, dist / 950) * ai.mistakeScale;
        p.lastMistakeOffset.set((Math.random() - 0.5) * s, 0, (Math.random() - 0.5) * s);
    }

    const wander = ai.mistakeScale * 0.35;
    const pt = target.clone().add(p.lastMistakeOffset).add(
        new THREE.Vector3(Math.sin(elapsed * 0.45 + p.id) * wander, 0, Math.cos(elapsed * 0.65 + p.id) * wander)
    );
    const desiredRot = Math.atan2(pt.x - p.pos.x, pt.z - p.pos.z);
    const forwardVec = new THREE.Vector3(Math.sin(p.rot), 0, Math.cos(p.rot));
    const dot = forwardVec.dot(toTarget.clone().normalize());

    let diff = desiredRot - p.rot;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    const decelerate = (Math.abs(diff) > 1.15 || dot < -0.35 || (dist < 130 && p.vel > 85));
    const wantsBoost = !decelerate && Math.abs(diff) < 0.22 && dist > 260 && p.nitro > 35 && Math.random() < ai.nitroChance * 60 * delta;

    return {
        up: !decelerate,
        down: decelerate,
        left: diff > 0.06,
        right: diff < -0.06,
        boost: wantsBoost || (p.isBoosting && p.nitro > 15 && Math.abs(diff) < 0.3 && dist > 180)
    };
}

function updateCarPhysics(p, delta, elapsed, nightFactor) {
    const isAI = (gameMode === 3) || (gameMode === 1 && p.id === 2);
    const aiCfg = AI_PRESETS[PersistedSettings.aiDifficulty] || AI_PRESETS.normal;
    let ctrl = { up: false, down: false, left: false, right: false, boost: false };

    if (appState === 'racing') {
        if (isAI) {
            ctrl = updateAIInput(p, delta, elapsed);
        } else if (p.id === 1) {
            ctrl = {
                up: !!keys['KeyW'],
                down: !!keys['KeyS'],
                left: !!keys['KeyA'],
                right: !!keys['KeyD'],
                boost: !!(keys['ShiftLeft'] || keys['Space'])
            };
        } else {
            ctrl = {
                up: !!keys['ArrowUp'],
                down: !!keys['ArrowDown'],
                left: !!keys['ArrowLeft'],
                right: !!keys['ArrowRight'],
                boost: !!(keys['ShiftRight'] || keys['Enter'])
            };
        }
    }

    // Nitro boost management
    const canBoost = appState === 'racing' && ctrl.boost && p.nitro > 1 && p.vel > 12;
    p.isBoosting = canBoost;
    if (canBoost) {
        p.nitro = Math.max(0, p.nitro - 28 * delta);
        if (Math.random() < 0.65) world.particles.emitNitroSparks(p.pos, p.rot, p.color.getHex());
    } else if (appState === 'racing') {
        p.nitro = Math.min(100, p.nitro + (p.driftAmount > 0.35 ? 16 : 6.5) * delta);
    }

    // Acceleration, top speed & aerodynamic drag
    const maxSpeed = (isAI ? 158 * aiCfg.maxSpeedMul : 162) * (canBoost ? 1.38 : 1.0);
    const accelPower = (isAI ? 1.85 * aiCfg.accelMul : 1.92) * (canBoost ? 1.75 : 1.0);

    if (ctrl.up) {
        if (p.vel < maxSpeed) p.vel += accelPower * delta * 60;
    } else if (ctrl.down) {
        if (p.vel > 2) p.vel -= 2.4 * delta * 60; // Strong ceramic brakes
        else p.vel = Math.max(-42, p.vel - 1.1 * delta * 60); // Reverse
    } else {
        p.vel *= Math.pow(0.988, delta * 60);
        if (Math.abs(p.vel) < 0.08) p.vel = 0;
    }

    // Soft speed cap resistance
    if (p.vel > maxSpeed) {
        p.vel = THREE.MathUtils.lerp(p.vel, maxSpeed, Math.min(1, delta * 2.5));
    }

    // Steering & Drift Dynamics
    const sens = isAI ? 1.0 : PersistedSettings.steerSensitivity;
    const rawSteer = (ctrl.left ? 1 : 0) - (ctrl.right ? 1 : 0);
    p.steerVisual = THREE.MathUtils.lerp(p.steerVisual, rawSteer, Math.min(1, delta * 10));

    const speedRatio = Math.min(1, Math.abs(p.vel) / 38);
    const dirSign = p.vel >= -0.5 ? 1 : -1;
    const turnRate = (isAI ? 0.025 * (0.85 + aiCfg.steerLerp * 4) : 0.0245 * sens) * (speedRatio + 0.25) * dirSign;

    if (Math.abs(p.vel) > 0.4) {
        p.rot += rawSteer * turnRate * delta * 60;
    }

    // Smooth drift slip feel
    const targetDrift = (Math.abs(rawSteer) > 0.1 && Math.abs(p.vel) > 65) ? Math.min(1, (Math.abs(p.vel) - 60) / 85) : 0;
    p.driftAmount = THREE.MathUtils.lerp(p.driftAmount, targetDrift, Math.min(1, delta * 6));
    const gripFactor = PersistedSettings.driftAssist ? 0.92 : 0.84;
    if (p.driftAmount > 0.25) {
        p.lateralVel = THREE.MathUtils.lerp(p.lateralVel, -rawSteer * p.vel * (1 - gripFactor) * 1.6, Math.min(1, delta * 6));
        if (Math.random() < 0.55) world.particles.emitDriftSmoke(p.pos, p.rot, p.color.getHex(), p.driftAmount);
    } else {
        p.lateralVel = THREE.MathUtils.lerp(p.lateralVel, 0, Math.min(1, delta * 10));
    }

    // Move car in world space (+Z forward, +X left)
    const sinR = Math.sin(p.rot), cosR = Math.cos(p.rot);
    p.pos.x += (sinR * p.vel + cosR * p.lateralVel) * delta * 2;
    p.pos.z += (cosR * p.vel - sinR * p.lateralVel) * delta * 2;

    // Soft collision with architectural obstacles (smooth slide deflection, never stuck!)
    for (let i = 0; i < world.obstacles.length; i++) {
        const ob = world.obstacles[i];
        const dx = p.pos.x - ob.x;
        const dz = p.pos.z - ob.z;
        const dist = Math.hypot(dx, dz);
        const minDist = ob.r + 3.2;
        if (dist < minDist && dist > 0.001) {
            const nx = dx / dist, nz = dz / dist;
            p.pos.x = ob.x + nx * minDist;
            p.pos.z = ob.z + nz * minDist;
            p.vel *= 0.65;
            p.camShake = Math.max(p.camShake, 0.85);
        }
    }

    // Speed Boost Pad Triggers
    if (p.boostPadCooldown > 0) p.boostPadCooldown -= delta;
    if (appState === 'racing' && p.boostPadCooldown <= 0) {
        for (let i = 0; i < world.boostPads.length; i++) {
            const pad = world.boostPads[i];
            if (Math.hypot(p.pos.x - pad.x, p.pos.z - pad.z) < pad.radius) {
                p.vel = Math.max(p.vel + 55, 195);
                p.nitro = Math.min(100, p.nitro + 35);
                p.boostPadCooldown = 1.6;
                p.camShake = 0.7;
                world.particles.emitCoreBurst(p.pos, 0x00f0ff);
                if (!isAI || p.id === 1) AudioEngine.playBoostPadSFX();
                if (p.id === 1 && gameMode !== 3) showToast('⚡ 渦輪加速帶啟動！TURBO SURGE');
                break;
            }
        }
    }

    // Boundary Enforcement
    const warnBox = document.getElementById('warning-box');
    const distFromCenter = Math.hypot(p.pos.x, p.pos.z);
    if (distFromCenter > WORLD_LIMIT) {
        if (p.id === 1 && gameMode !== 3) {
            warnBox.classList.add('show-warn');
            p.oobTimer += delta;
            document.getElementById('warn-timer').textContent = Math.max(1, Math.ceil(3.05 - p.oobTimer));
            if (p.oobTimer >= 3.0) {
                teleportCar(p);
                p.oobTimer = 0;
            }
        } else {
            teleportCar(p);
        }
    } else if (p.id === 1) {
        warnBox.classList.remove('show-warn');
        p.oobTimer = 0;
    }

    // Realistic 7-Speed Hypercar Gearbox, Smooth Flywheel RPM Inertia & Shift Bark
    const kmh = Math.abs(p.vel * 2.25);
    if (kmh > p.topSpeedKmh) p.topSpeedKmh = kmh;

    const countdownThrottle = (appState === 'countdown') && (
        (!isAI && p.id === 1 && !!keys['KeyW']) ||
        (!isAI && p.id === 2 && !!keys['ArrowUp'])
    );
    const activeThrottle = (appState === 'racing' && ctrl.up) || countdownThrottle;
    const targetLoad = activeThrottle ? (p.isBoosting ? 1.0 : 0.92) : 0.0;
    p.throttleLoad = THREE.MathUtils.lerp(p.throttleLoad, targetLoad, Math.min(1, delta * 9));

    let targetRpm = 1150;
    if (appState === 'countdown') {
        // Launch-control neutral revving on the start grid!
        p.gear = 'N';
        if (countdownThrottle) {
            targetRpm = 6850 + Math.sin(elapsed * 38) * 260;
        } else {
            targetRpm = 1150 + Math.sin(elapsed * 7) * 45;
        }
    } else if (p.vel < -1.0) {
        p.gear = 'R';
        targetRpm = 1350 + Math.min(1, kmh / 95) * 4200;
    } else {
        // Authentic overlapping hypercar gear ratios (upshifts drop cleanly to ~5800-7300 RPM, never stalling to idle!)
        const gearTops = [78, 138, 202, 270, 342, 420, 620];
        const gearDropRpm = [1150, 5600, 6050, 6400, 6750, 7050, 7250];
        let gIdx = 0;
        while (gIdx < gearTops.length - 1 && kmh > gearTops[gIdx]) gIdx++;

        const newGear = gIdx + 1;
        const lowKmh = gIdx === 0 ? 0 : gearTops[gIdx - 1];
        const highKmh = gearTops[gIdx];
        const gearFrac = THREE.MathUtils.clamp((kmh - lowKmh) / Math.max(1, highKmh - lowKmh), 0, 1);
        const floorRpm = gearDropRpm[gIdx];
        const peakRpm = gIdx === 6 ? 9250 : 9050;
        targetRpm = floorRpm + gearFrac * (peakRpm - floorRpm);

        // Trigger authentic dual-clutch shift bark & exhaust flame pop on gear changes!
        if (typeof p.lastGear === 'number' && newGear !== p.lastGear && appState === 'racing') {
            const isDown = newGear < p.lastGear;
            if (!isAI || p.id === 1) AudioEngine.playShiftPop(isDown);
            if (!isDown && PersistedSettings.particlesEnabled) {
                world.particles.emitNitroSparks(p.pos, p.rot, 0xffaa33);
            }
        }
        p.lastGear = newGear;
        p.gear = newGear;
    }

    // Smooth physical flywheel inertia (prevents abrupt pitch jumps or speaker clicks!)
    const rpmRate = targetRpm > p.engineRpm ? 11.5 : 7.0;
    p.engineRpm = THREE.MathUtils.lerp(p.engineRpm, targetRpm, Math.min(1, delta * rpmRate));
    p.rpmNorm = THREE.MathUtils.clamp((p.engineRpm - 1050) / 8150, 0.04, 1.0);

    // Sync 3D Mesh + Realistic Visual Animations
    p.mesh.position.copy(p.pos);
    p.mesh.rotation.y = p.rot + (p.driftAmount * p.steerVisual * 0.14);
    p.visuals.updateVisualState(
        delta, elapsed, p.vel, p.steerVisual,
        ctrl.up, ctrl.down && p.vel > 3, p.isBoosting, nightFactor
    );

    // Camera System (Chase / Far / Hood / Dynamic + Smooth Fly-In + Speed Shake)
    updateCarCamera(p, delta, elapsed);

    // Dynamic Realistic Zero-Distortion V10 Audio Engine
    const eng = p.id === 1 ? AudioEngine.p1Engine : AudioEngine.p2Engine;
    const audioActive = (appState === 'racing' || appState === 'countdown') &&
                        (p.id === 1 || gameMode === 2);
    if (eng) {
        AudioEngine.updateEngine(eng, p.engineRpm, p.throttleLoad, kmh, p.isBoosting, p.driftAmount, audioActive);
    }

    // HUD & Core Collection
    if (appState === 'racing' || appState === 'countdown') {
        updatePlayerHUD(p, kmh);
        if (appState === 'racing') handleCoreCollection(p);
    }
}

function updateCarCamera(p, delta, elapsed) {
    const mode = PersistedSettings.cameraMode;
    const speedNorm = Math.min(1, Math.abs(p.vel) / 185);
    const targetFov = PersistedSettings.baseFov + speedNorm * 20 + (p.isBoosting ? 10 : 0);
    p.camera.fov = THREE.MathUtils.lerp(p.camera.fov, targetFov, Math.min(1, delta * 7));
    p.camera.updateProjectionMatrix();

    // Smoothly track heading angle with spring lag (NOT world-space lag, so car NEVER shrinks at 500+ km/h!)
    let rotDiff = p.rot - p.smoothCamRot;
    while (rotDiff > Math.PI) rotDiff -= Math.PI * 2;
    while (rotDiff < -Math.PI) rotDiff += Math.PI * 2;
    p.smoothCamRot += rotDiff * Math.min(1, delta * 8.5);

    const sinC = Math.sin(p.smoothCamRot), cosC = Math.cos(p.smoothCamRot);
    const sinR = Math.sin(p.rot), cosR = Math.cos(p.rot);

    let anchoredPos = new THREE.Vector3();
    let anchoredLook = new THREE.Vector3();

    if (mode === 'hood') {
        anchoredPos.set(p.pos.x + sinR * 1.35, p.pos.y + 1.82, p.pos.z + cosR * 1.35);
        anchoredLook.set(p.pos.x + sinR * 45, p.pos.y + 1.55, p.pos.z + cosR * 45);
    } else {
        let targetBack = 14.5, targetHeight = 4.9, lookAhead = 15;
        if (mode === 'far') {
            targetBack = 20.5; targetHeight = 7.4; lookAhead = 18;
        } else if (mode === 'dynamic') {
            targetBack = 13.8 + speedNorm * 3.2 + (p.isBoosting ? 2.2 : 0);
            targetHeight = 4.6 + speedNorm * 0.9;
            lookAhead = 16;
        } else {
            // Chase mode: subtle exhilarating pullback on boost while staying locked tightly to car
            targetBack = 14.5 + speedNorm * 2.0 + (p.isBoosting ? 1.8 : 0);
            targetHeight = 4.8 + speedNorm * 0.6;
        }

        p.smoothBackDist = THREE.MathUtils.lerp(p.smoothBackDist, targetBack, Math.min(1, delta * 6));
        p.smoothCamHeight = THREE.MathUtils.lerp(p.smoothCamHeight, targetHeight, Math.min(1, delta * 6));

        const sideSwing = mode === 'dynamic' ? -p.steerVisual * 2.1 : -p.steerVisual * 0.7;
        anchoredPos.set(
            p.pos.x - sinC * p.smoothBackDist + cosC * sideSwing,
            p.pos.y + p.smoothCamHeight,
            p.pos.z - cosC * p.smoothBackDist - sinC * sideSwing
        );
        anchoredLook.set(
            p.pos.x + sinR * lookAhead,
            p.pos.y + 1.85,
            p.pos.z + cosR * lookAhead
        );
    }

    if (cameraFlyBlend < 0.995) {
        const ease = cameraFlyBlend * cameraFlyBlend * (3 - 2 * cameraFlyBlend);
        p.smoothCamPos.lerpVectors(showcaseCamera.position, anchoredPos, ease);
        p.smoothCamLook.lerp(anchoredLook, Math.min(1, delta * 8));
    } else {
        p.smoothCamPos.copy(anchoredPos);
        p.smoothCamLook.copy(anchoredLook);
    }

    // Subtle cinematic high-speed / boost / impact camera shake
    p.camShake = Math.max(0, p.camShake - delta * 2.5);
    let shakeAmt = 0;
    if (PersistedSettings.speedFxEnabled && appState === 'racing') {
        shakeAmt = p.camShake * 0.42 + (p.isBoosting ? 0.12 : 0) + (speedNorm > 0.8 ? (speedNorm - 0.8) * 0.3 : 0);
    }
    p.camera.position.set(
        p.smoothCamPos.x + (Math.random() - 0.5) * shakeAmt,
        p.smoothCamPos.y + (Math.random() - 0.5) * shakeAmt * 0.55,
        p.smoothCamPos.z + (Math.random() - 0.5) * shakeAmt
    );
    p.camera.lookAt(p.smoothCamLook);
}

function teleportCar(p) {
    const ang = Math.random() * Math.PI * 2;
    const rad = Math.random() * (WORLD_LIMIT * 0.55);
    p.pos.set(Math.cos(ang) * rad, 0, Math.sin(ang) * rad);
    p.vel *= 0.15;
    p.lateralVel = 0;
    p.aiTargetRot = p.rot;
}

function handleCoreCollection(p) {
    if (p.targetIndex >= goalCount) return;
    const cp = world.checkpoints[p.targetIndex];
    if (!cp) return;
    if (p.pos.distanceTo(cp.pos) < 58) {
        const collectedPos = cp.pos.clone();
        p.targetIndex++;
        p.nitro = Math.min(100, p.nitro + 30);
        world.particles.emitCoreBurst(collectedPos, p.color.getHex());
        AudioEngine.playCollectSFX();

        if (p.id === 1 && gameMode !== 3) {
            showToast(`⚡ 能量核心吸收！ ${p.targetIndex} / ${goalCount} (+30% NOS)`);
        }
        if (p.targetIndex >= goalCount) triggerVictory(p);
    }
}

function triggerVictory(winner) {
    if (isFinished) return;
    isFinished = true;
    appState = 'finished';
    winnerCar = winner;
    victoryFireworkTimer = 0;
    AudioEngine.playVictoryFanfare();
    AudioEngine.silenceEngines();

    const totalSec = (Date.now() - raceStartTime) / 1000;
    const timeStr = formatRaceTime(totalSec);

    const title = (gameMode === 3)
        ? (winner.id === 1 ? 'AI 1 奪得冠軍' : 'AI 2 奪得冠軍')
        : (winner.id === 1 ? 'P1 極速制霸！VICTORY' : (gameMode === 1 ? 'AI 勁敵搶先達陣' : 'P2 極速制霸！VICTORY'));

    const unit = PersistedSettings.speedUnit === 'mph' ? 'MPH' : 'KM/H';
    const topSpd = Math.round(PersistedSettings.speedUnit === 'mph' ? p1.topSpeedKmh * 0.621371 : p1.topSpeedKmh);
    const avgSecPerCore = totalSec / Math.max(1, goalCount);
    const rank = avgSecPerCore < 7.5 ? 'S+' : (avgSecPerCore < 10.5 ? 'S' : (avgSecPerCore < 14 ? 'A' : 'B'));

    document.getElementById('win-title').textContent = title;
    document.getElementById('win-rank').textContent = rank;
    document.getElementById('win-stat-time').textContent = timeStr;
    document.getElementById('win-stat-speed').textContent = `${topSpd} ${unit}`;
    document.getElementById('win-stat-p1').textContent = `${p1.targetIndex} / ${goalCount}`;
    document.getElementById('win-stat-p2').textContent = `${p2.targetIndex} / ${goalCount}`;

    const winEl = document.getElementById('win-screen');
    winEl.style.display = 'flex';
    requestAnimationFrame(() => winEl.classList.add('visible'));
}

// ============================================================
// Real-Time AAA HUD Telemetry & Visual FX Updates
// ============================================================
function updatePlayerHUD(p, kmh) {
    const displaySpeed = Math.round(PersistedSettings.speedUnit === 'mph' ? kmh * 0.621371 : kmh);
    const spdEl = document.getElementById(`p${p.id}-speed`);
    if (spdEl) spdEl.textContent = displaySpeed;

    const gearEl = document.getElementById(`p${p.id}-gear`);
    if (gearEl) gearEl.textContent = p.gear;

    const colEl = document.getElementById(`p${p.id}-collected`);
    if (colEl) colEl.textContent = p.targetIndex;

    // Animated SVG RPM Gauge Arc (circumference ~ 226)
    const rpmArc = document.getElementById(`p${p.id}-rpm-arc`);
    if (rpmArc) {
        const dashTotal = 226;
        rpmArc.style.strokeDashoffset = (dashTotal * (1 - p.rpmNorm)).toFixed(1);
        rpmArc.style.stroke = p.rpmNorm > 0.86 ? '#ff1744' : (p.isBoosting ? '#00f2ff' : '');
    }

    // Nitro Bar Fill
    const nosFill = document.getElementById(`p${p.id}-nos-fill`);
    if (nosFill) nosFill.style.width = `${Math.round(p.nitro)}%`;

    // Core Progress Bar
    const progFill = document.getElementById(`p${p.id}-core-prog`);
    if (progFill) progFill.style.width = `${Math.round((p.targetIndex / Math.max(1, goalCount)) * 100)}%`;

    // Speed Lines Screen FX (driven by P1 in 1P/Spec mode)
    if (p.id === 1) {
        const fx = document.getElementById('speed-lines-fx');
        if (fx) {
            const intensity = PersistedSettings.speedFxEnabled && appState === 'racing'
                ? Math.max(0, Math.min(1, (kmh - 210) / 160 + (p.isBoosting ? 0.45 : 0)))
                : 0;
            fx.style.opacity = intensity.toFixed(2);
        }
    }

    // Compass & Radar Minimap
    if (p.targetIndex < goalCount && world.checkpoints[p.targetIndex]) {
        const target = world.checkpoints[p.targetIndex].pos;
        const distMeters = Math.round(p.pos.distanceTo(target));
        const distEl = document.getElementById(`p${p.id}-target-dist`);
        if (distEl) distEl.textContent = `${distMeters}m`;

        const arrow = document.querySelector(`#p${p.id}-nav svg`);
        if (arrow) {
            const ta = Math.atan2(target.x - p.pos.x, target.z - p.pos.z);
            arrow.style.transform = `rotate(${(ta - p.rot) * (180 / Math.PI)}deg)`;
        }

        const radarEl = document.getElementById(`p${p.id}-radar-ui`);
        const mapSize = radarEl ? radarEl.clientWidth : (isPE ? 110 : 155);
        const scale = (mapSize * 0.84) / (WORLD_LIMIT * 2);

        const setDot = (id, pos) => {
            const el = document.getElementById(id);
            if (el) {
                el.style.left = (pos.x * scale + mapSize / 2) + 'px';
                el.style.top = (pos.z * scale + mapSize / 2) + 'px';
            }
        };
        const other = p.id === 1 ? p2 : p1;
        setDot(`p${p.id}-radar-self`, p.pos);
        setDot(`p${p.id}-radar-other`, other.pos);
        setDot(`p${p.id}-radar-target`, target);
    }
}

function updateCheckpointVisibilityForViewport(viewer, other) {
    world.checkpoints.forEach((cp, idx) => {
        const show = (idx === viewer.targetIndex) && (appState === 'racing' || appState === 'countdown');
        cp.mesh.visible = show;
        if (show) {
            let c;
            if (idx < other.targetIndex) {
                c = other.color;
            } else if (idx === other.targetIndex) {
                c = viewer.color.clone().lerp(other.color, 0.5);
            } else {
                c = viewer.color;
            }
            cp.ringMat.color.copy(c); cp.ringMat.emissive.copy(c);
            cp.crystalMat.emissive.copy(c);
            cp.gyroMat.emissive.copy(c);
            cp.beamMat.color.copy(c);
            cp.glowSprite.material.color.copy(c);
        }
    });
}

function formatRaceTime(sec) {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    const whole = Math.floor(rem);
    const ms = Math.floor((rem - whole) * 100);
    return `${String(mins).padStart(2, '0')}:${String(whole).padStart(2, '0')}.${String(ms).padStart(2, '0')}`;
}

let toastTimer = null;
function showToast(msg) {
    const el = document.getElementById('hud-toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.add('show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
}

// ============================================================
// Unified 60FPS Render Loop
// ============================================================
function animate() {
    requestAnimationFrame(animate);
    const delta = Math.min(clock.getDelta(), 0.05); // Cap delta for rock-solid physics
    const elapsed = clock.elapsedTime;

    // FPS telemetry
    fpsFrames++;
    fpsTimer += delta;
    if (fpsTimer >= 0.4) {
        currentFps = Math.round(fpsFrames / fpsTimer);
        fpsFrames = 0;
        fpsTimer = 0;
        if (PersistedSettings.showFps) {
            const fpsEl = document.getElementById('fps-counter');
            if (fpsEl) fpsEl.textContent = `${currentFps} FPS`;
        }
    }

    const focusPos = (appState === 'menu' || appState === 'splash')
        ? p1.pos
        : (winnerCar ? winnerCar.pos : p1.pos);

    skyEngine.update(delta, elapsed, focusPos);
    const nightFactor = skyEngine.atmosphere.nightFactor;
    world.update(delta, elapsed, nightFactor);

    const w = window.innerWidth;
    const h = window.innerHeight;

    if (appState === 'splash' || appState === 'menu') {
        // Live Cinematic 3D Showroom Orbit around Player's Hypercar!
        showcaseAngle += delta * 0.22;
        const radius = w < 820 ? 15.2 : 13.8;
        const camY = 3.1 + Math.sin(elapsed * 0.45) * 0.65;
        showcaseCamera.position.set(
            Math.sin(showcaseAngle) * radius,
            camY,
            Math.cos(showcaseAngle) * radius
        );
        // Offset camera frustum horizontally on desktop so hypercar sits cleanly in the open right 62% of screen!
        if (w >= 820) {
            showcaseCamera.setViewOffset(w, h, -Math.round(w * 0.18), 0, w, h);
        } else {
            showcaseCamera.clearViewOffset();
        }
        showcaseCamera.lookAt(0, 1.0, 0);

        // Idle subtle engine shimmer + live headlight/underglow showcase response
        p1.visuals.updateVisualState(delta, elapsed, 0, -0.35, false, false, false, nightFactor);
        p2.visuals.updateVisualState(delta, elapsed, 0, 0.25, false, false, false, nightFactor);

        renderer.setViewport(0, 0, w, h);
        renderer.setScissorTest(false);
        renderer.clear();
        renderer.render(scene, showcaseCamera);
        return;
    }

    // Countdown sequence (3 - 2 - 1 - GO!)
    if (appState === 'countdown') {
        cameraFlyBlend = Math.min(1, cameraFlyBlend + delta * 0.45);
        countdownTimer -= delta;
        const countInt = Math.ceil(countdownTimer);
        const cdEl = document.getElementById('countdown-overlay');
        const cdNum = document.getElementById('countdown-number');

        if (countInt !== lastCountdownInt && countInt >= 1 && countInt <= 3) {
            lastCountdownInt = countInt;
            cdEl.classList.add('show');
            cdNum.textContent = countInt;
            cdNum.classList.remove('pop');
            void cdNum.offsetWidth;
            cdNum.classList.add('pop');
            world.setGantryCountdown(String(countInt));
            AudioEngine.playCountdownBeep(false);
        }
        if (countdownTimer <= 0) {
            appState = 'racing';
            raceStartTime = Date.now();
            cdNum.textContent = 'GO!';
            cdNum.classList.remove('pop');
            void cdNum.offsetWidth;
            cdNum.classList.add('pop');
            world.setGantryCountdown('go');
            AudioEngine.playCountdownBeep(true);
            setTimeout(() => cdEl.classList.remove('show'), 750);
        }
    }

    if (appState === 'racing') {
        const timerEl = document.getElementById('race-timer');
        if (timerEl) timerEl.textContent = formatRaceTime((Date.now() - raceStartTime) / 1000);
    }

    // Victory orbiting celebration & sky fireworks
    if (appState === 'finished' && winnerCar) {
        showcaseAngle += delta * 0.55;
        winnerCar.camera.position.set(
            winnerCar.pos.x + Math.sin(showcaseAngle) * 16,
            winnerCar.pos.y + 5.2,
            winnerCar.pos.z + Math.cos(showcaseAngle) * 16
        );
        winnerCar.camera.lookAt(winnerCar.pos.x, winnerCar.pos.y + 1.5, winnerCar.pos.z);

        victoryFireworkTimer -= delta;
        if (victoryFireworkTimer <= 0) {
            victoryFireworkTimer = 0.55;
            const fCol = CAR_COLORS[Math.floor(Math.random() * CAR_COLORS.length)].hex;
            world.particles.emitFirework(
                winnerCar.pos.x + (Math.random() - 0.5) * 90,
                32 + Math.random() * 35,
                winnerCar.pos.z + (Math.random() - 0.5) * 90,
                fCol
            );
        }
        p1.visuals.updateVisualState(delta, elapsed, 0, 0, false, false, false, nightFactor);
        p2.visuals.updateVisualState(delta, elapsed, 0, 0, false, false, false, nightFactor);
    } else {
        updateCarPhysics(p1, delta, elapsed, nightFactor);
        updateCarPhysics(p2, delta, elapsed, nightFactor);
    }

    // Render Single-Screen or Split-Screen Viewports
    renderer.clear();
    const isSplit = (gameMode !== 1) && (appState !== 'finished');

    if (isSplit) {
        if (h > w) {
            updateCheckpointVisibilityForViewport(p1, p2);
            renderer.setViewport(0, h / 2, w, h / 2);
            renderer.setScissor(0, h / 2, w, h / 2);
            renderer.setScissorTest(true);
            renderer.render(scene, p1.camera);

            updateCheckpointVisibilityForViewport(p2, p1);
            renderer.setViewport(0, 0, w, h / 2);
            renderer.setScissor(0, 0, w, h / 2);
            renderer.setScissorTest(true);
            renderer.render(scene, p2.camera);
        } else {
            updateCheckpointVisibilityForViewport(p1, p2);
            renderer.setViewport(0, 0, w / 2, h);
            renderer.setScissor(0, 0, w / 2, h);
            renderer.setScissorTest(true);
            renderer.render(scene, p1.camera);

            updateCheckpointVisibilityForViewport(p2, p1);
            renderer.setViewport(w / 2, 0, w / 2, h);
            renderer.setScissor(w / 2, 0, w / 2, h);
            renderer.setScissorTest(true);
            renderer.render(scene, p2.camera);
        }
    } else {
        const activeCam = (appState === 'finished' && winnerCar) ? winnerCar.camera : p1.camera;
        updateCheckpointVisibilityForViewport(p1, p2);
        renderer.setViewport(0, 0, w, h);
        renderer.setScissorTest(false);
        renderer.render(scene, activeCam);
    }
}

function onWindowResize() {
    if (!renderer) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h);

    if (showcaseCamera) {
        showcaseCamera.aspect = w / h;
        showcaseCamera.updateProjectionMatrix();
    }
    if (!p1 || !p2) return;

    const isSplit = gameMode !== 1 && appState !== 'finished';
    const divider = document.getElementById('divider');

    if (isSplit) {
        if (h > w) {
            p1.camera.aspect = w / (h / 2);
            p2.camera.aspect = w / (h / 2);
            if (divider) divider.classList.add('horizontal');
        } else {
            p1.camera.aspect = (w / 2) / h;
            p2.camera.aspect = (w / 2) / h;
            if (divider) divider.classList.remove('horizontal');
        }
    } else {
        p1.camera.aspect = w / h;
        p2.camera.aspect = w / h;
    }

    p1.camera.updateProjectionMatrix();
    p2.camera.updateProjectionMatrix();
}
