/**
 * Core Game Engine for Burger Panic Mobile
 * Original Indie Retro Arcade Platformer
 */
class BurgerPanicGame {
  get sprites() {
    return window.spriteManager ? window.spriteManager.sprites : {};
  }
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.renderScale = 2;
    this.canvas.width = 240 * this.renderScale;
    this.canvas.height = 320 * this.renderScale;
    this.ctx = this.canvas.getContext('2d');
    this.ctx.imageSmoothingEnabled = false;
    this.gfxEngine = window.Godot2DGraphicsEngine ? new window.Godot2DGraphicsEngine(this) : null;

    this.levelMap = new window.LevelMap();
    this.stageIndex = 0;
    this.score = 0;
    this.highScore = parseInt(localStorage.getItem('burgerpanic_highscore') || '0', 10);

    // States: 'TITLE', 'READY', 'PLAYING', 'DYING', 'STAGE_CLEAR', 'GAME_OVER', 'PAUSED', 'MAP'
    this.state = 'TITLE';
    this.stateTimer = 0;
    this.previousState = 'TITLE';

    this.player = null;
    this.enemies = [];
    this.burgers = [];
    this.pepperClouds = [];
    this.bonusItems = [];
    this.popups = [];
    this.particles = [];
    this.screenShake = 0;
    this.cameraX = 0;
    this.blowtorches = [];
    this.flameProjectiles = [];

    this.bonusSpawnTimer = 350;
    this.stageBonusItemsSpawned = 0;
    this.stageBonusItemsCollected = 0;
    this.stageLifeItemSpawned = false;
    this.stageLifeItemCollected = false;
    this.stageTotalItemsSpawned = 0;
    this.stageEarnedStars = 0;
    this.devMode = localStorage.getItem('burgerpanic_dev_mode') === 'true';
    this.toastTimeout = null;

    this.spriteManager = window.spriteManager;
    this.mapSelectedStage = 1;
    this.mapNavLock = false;
    this.mapScrollY = 730;
    this.mapTargetScrollY = 730;
    this.mapNodes = [
      { level: 1,  x: 75,  y: 880, name: 'LA COCINA CLÁSICA' },
      { level: 2,  x: 130, y: 825, name: 'LA DESPENSA DE ESPECIAS' },
      { level: 3,  x: 175, y: 770, name: 'EL COLOSO KILOBURNER', isBoss: true },
      { level: 4,  x: 145, y: 715, name: 'EL GRAN BISTRÓ GOURMET' },
      { level: 5,  x: 90,  y: 660, name: 'LA MARISQUERÍA DEL PULPO' },
      { level: 6,  x: 65,  y: 605, name: 'LA ESTACIÓN DE CAFÉ & BARISTA' },
      { level: 7,  x: 85,  y: 550, name: 'LA PASTELERÍA FELINA' },
      { level: 8,  x: 145, y: 495, name: 'EL ASADOR DEL CASTILLO' },
      { level: 9,  x: 175, y: 440, name: 'EL HORNO DEL DRAGÓN' },
      { level: 10, x: 140, y: 385, name: 'LA COCINA DE ALTA MAR' },
      { level: 11, x: 85,  y: 330, name: 'LA HELADERÍA BAJO CERO' },
      { level: 12, x: 65,  y: 275, name: 'LA PANADERÍA CRUJIENTE' },
      { level: 13, x: 115, y: 220, name: 'EL WOK DEL PANDA GOURMET' },
      { level: 14, x: 170, y: 165, name: 'EL COMEDOR CÓSMICO' },
      { level: 15, x: 135, y: 110, name: 'EL MESÓN JURÁSICO DE CARNES' },
      { level: 16, x: 95,  y: 55,  name: 'EL BANQUETE IMPERIAL DEL CHEF' },
      { level: 17, x: 175, y: 54,  name: 'EL HANGAR INDUSTRIAL' }
    ];

    this.controls = new window.ControlsManager();
    this.setupControlHooks();

    // Boot sequence: Splash Screen -> Main Menu -> Level Select (MAP)
    this.state = 'SPLASH';
    this.isInitialBoot = true;
    this.stateTimer = 110; // ~1.8s splash screen, or tap/Enter to advance immediately
    const resumeStage = this.getLastPlayedStage();
    this.mapSelectedStage = resumeStage;
    this.centerMapOnStage(resumeStage, true);

    this.updateControlsVisibility();

    this.lastTime = performance.now();
    this.startLoop();
  }

  setupControlHooks() {
    this.controls.onPepperPress = () => {
      if (this.state === 'MAP') {
        this.state = (this.player && !this.player.isDead) ? 'PAUSED' : 'MENU';
        if (this.state === 'PAUSED') this.updatePauseButtonUI(true);
        return;
      }
      if (['PROFILE', 'SHOP', 'SETTINGS', 'LEADERBOARD'].includes(this.state)) {
        this.state = 'MENU';
        return;
      }
      if (this.state === 'STAGE_CLEAR') {
        this.openMap();
        return;
      }
      if (this.state === 'SPLASH') {
        this.isInitialBoot = false;
        this.state = 'MENU';
      } else if (this.state === 'MENU' || this.state === 'TITLE') {
        this.isInitialBoot = false;
        const resumeStage = this.getLastPlayedStage();
        this.openMap(resumeStage);
      } else if (this.state === 'GAME_OVER') {
        const lostStage = (this.stageIndex || 0) + 1;
        this.saveCurrentStage(lostStage);
        this.openMap(lostStage);
      } else if (this.state === 'PLAYING') {
        if (this.player) {
          if (this.levelData && this.levelData.blowtorches && this.levelData.blowtorches.length > 0) {
            if (this.player.hasBlowtorch && this.player.blowtorchFuel > 0) {
              this.player.fireBlowtorch(this.flameProjectiles, this.controls.input);
              this.updatePepperUI();
              return;
            } else if (this.player.peppers > 0) {
              const tossed = this.player.throwPepper(this.pepperClouds, this.controls.input);
              if (tossed) this.updatePepperUI();
              return;
            } else {
              this.popups.push(new window.ScorePopup('¡BUSCA UN SOPLETE!', this.player.x - 30, this.player.y - 14));
              if (window.soundManager && window.soundManager.playGasEmpty) {
                window.soundManager.playGasEmpty();
              }
              return;
            }
          }
          if (this.kiloburnerBoss) {
            this.player.fireCryoExtinguisher(this.cryoProjectiles, this.controls.input);
          } else {
            const tossed = this.player.throwPepper(this.pepperClouds, this.controls.input);
            if (tossed) this.updatePepperUI();
          }
        }
      }
    };

    this.controls.onJumpPress = () => {
      if (this.state === 'MAP') {
        this.startStage(this.mapSelectedStage);
        return;
      }
      if (this.state === 'STAGE_CLEAR') {
        this.advanceNextStage();
        return;
      }
      if (this.state === 'PLAYING') {
        if (this.player) {
          this.player.jump(null, this.controls.input);
        }
      }
    };

    this.controls.onPausePress = () => {
      this.togglePause();
    };
  }

  togglePause() {
    if (this.state === 'PLAYING') {
      this.state = 'PAUSED';
      if (window.soundManager && window.soundManager.playArcadeClick) {
        window.soundManager.playArcadeClick();
      }
      if (window.soundManager && window.soundManager.ctx && window.soundManager.ctx.state === 'running') {
        window.soundManager.ctx.suspend().catch(() => {});
      }
      this.updatePauseButtonUI(true);
    } else if (this.state === 'PAUSED') {
      this.state = 'PLAYING';
      if (window.soundManager && window.soundManager.playArcadeClick) {
        window.soundManager.playArcadeClick();
      }
      if (window.soundManager && window.soundManager.ctx && window.soundManager.ctx.state === 'suspended') {
        window.soundManager.ctx.resume().catch(() => {});
      }
      this.updatePauseButtonUI(false);
    }
  }

  updatePauseButtonUI(isPaused) {
    const pauseBtn = document.getElementById('btn-pause');
    if (!pauseBtn) return;
    if (isPaused) {
      pauseBtn.classList.add('paused');
      const label = pauseBtn.querySelector('.pause-label');
      if (label) label.textContent = 'RESUME';
      const icon = pauseBtn.querySelector('.pause-icon');
      if (icon) icon.textContent = '▶';
      pauseBtn.setAttribute('title', 'Reanudar Juego');
    } else {
      pauseBtn.classList.remove('paused');
      const label = pauseBtn.querySelector('.pause-label');
      if (label) label.textContent = 'PAUSE';
      const icon = pauseBtn.querySelector('.pause-icon');
      if (icon) icon.textContent = '⏸';
      pauseBtn.setAttribute('title', 'Pausar Juego');
    }
  }

  startGame() {
    this.stageIndex = 0;
    this.score = 0;
    this.loadStage(this.stageIndex);
    this.player.lives = 3;
    this.player.peppers = 5;
    this.updatePepperUI();
    this.state = 'READY';
    this.stateTimer = 100;
  }

  startStage(stageNumber) {
    const unlocked = this.getUnlockedLevel();
    if (stageNumber > unlocked) {
      return;
    }
    const totalStages = (this.levelMap && this.levelMap.levels) ? this.levelMap.levels.length : 16;
    if (stageNumber > totalStages) {
      return;
    }
    this.saveCurrentStage(stageNumber);
    this.stageIndex = stageNumber - 1;
    this.loadStage(this.stageIndex);
    if (!this.player || this.player.lives <= 0) {
      this.score = 0;
    }
    this.player.lives = 3;
    this.player.peppers = 5;
    this.updatePepperUI();
    this.state = 'READY';
    this.stateTimer = 100;
    if (window.soundManager) {
      window.soundManager.init();
      window.soundManager.resume();
    }
  }

  advanceNextStage() {
    const totalStages = (this.levelMap && this.levelMap.levels) ? this.levelMap.levels.length : 16;
    if (this.stageIndex + 1 < totalStages) {
      this.stageIndex++;
      this.saveCurrentStage(this.stageIndex + 1);
      this.loadStage(this.stageIndex);
      this.state = 'READY';
      this.stateTimer = 100;
    } else {
      this.saveCurrentStage(totalStages);
      this.openMap(totalStages);
    }
  }

  openMap(stageToFocus = null) {
    if (this.state === 'DYING') return;
    if (window.soundManager) window.soundManager.stopBGM();
    this.updatePauseButtonUI(false);
    this.previousState = this.state;
    this.state = 'MAP';
    this.stateTimer = 0;
    const totalStages = (this.levelMap && this.levelMap.levels) ? this.levelMap.levels.length : 17;
    const unlocked = this.getUnlockedLevel();
    if (stageToFocus) {
      this.mapSelectedStage = Math.max(1, Math.min(stageToFocus, Math.min(unlocked, totalStages)));
    } else if (!this.mapSelectedStage || this.mapSelectedStage < 1 || this.mapSelectedStage > totalStages) {
      this.mapSelectedStage = this.getLastPlayedStage();
    }
    this.saveCurrentStage(this.mapSelectedStage);
    this.centerMapOnStage(this.mapSelectedStage, true);
  }

  centerMapOnStage(stageNum, immediate = false) {
    const node = this.mapNodes ? this.mapNodes.find((n) => n.level === stageNum) : null;
    if (node) {
      // Center node in the open map area (between top header y=36 and bottom drawer y=260: center is ~148)
      const target = node.y - 148;
      const maxScroll = 1100 - 320; // 780px allows full clearance past Node 1 (y=880)
      this.mapTargetScrollY = Math.max(0, Math.min(target, maxScroll));
      if (immediate) {
        this.mapScrollY = this.mapTargetScrollY;
      }
    }
  }

  calculateStageStars() {
    if (this.stageBonusItemsCollected === 3 && this.stageLifeItemCollected) {
      return 3;
    }
    if (this.stageBonusItemsCollected === 3) {
      return 2;
    }
    if (this.stageBonusItemsCollected === 1 || this.stageBonusItemsCollected === 2) {
      return 1.5;
    }
    return 1;
  }

  saveCurrentStage(stageNumber) {
    try {
      const totalStages = (this.levelMap && this.levelMap.levels) ? this.levelMap.levels.length : 16;
      const validStage = Math.max(1, Math.min(stageNumber, totalStages));
      localStorage.setItem('burgerpanic_current_stage', validStage.toString());
      localStorage.setItem('burgerpanic_has_played', 'true');
    } catch (e) {
      console.error('Error saving current stage:', e);
    }
  }

  getLastPlayedStage() {
    try {
      const saved = parseInt(localStorage.getItem('burgerpanic_current_stage'), 10);
      const unlocked = this.getUnlockedLevel();
      const totalStages = (this.levelMap && this.levelMap.levels) ? this.levelMap.levels.length : 16;
      if (!isNaN(saved) && saved >= 1) {
        return Math.max(1, Math.min(saved, Math.min(unlocked, totalStages)));
      }
      return unlocked;
    } catch (e) {
      return 1;
    }
  }

  saveStageProgress(stageNum, stars, score) {
    try {
      localStorage.setItem('burgerpanic_has_played', 'true');
      const starsData = JSON.parse(localStorage.getItem('burgerpanic_stars') || '{}');
      const currentStars = typeof starsData[stageNum] === 'number' ? starsData[stageNum] : 0;
      if (stars > currentStars) {
        starsData[stageNum] = stars;
        localStorage.setItem('burgerpanic_stars', JSON.stringify(starsData));
      }

      const currentUnlocked = parseInt(localStorage.getItem('burgerpanic_unlocked_level') || '1', 10);
      const nextLevel = Math.max(currentUnlocked, stageNum + 1);
      const totalStages = (this.levelMap && this.levelMap.levels) ? this.levelMap.levels.length : 16;
      localStorage.setItem('burgerpanic_unlocked_level', Math.min(nextLevel, totalStages).toString());
      this.saveCurrentStage(Math.min(nextLevel, totalStages));

      const scoresData = JSON.parse(localStorage.getItem('burgerpanic_level_scores') || '{}');
      const prevScore = scoresData[stageNum] || 0;
      if (score > prevScore) {
        scoresData[stageNum] = score;
        localStorage.setItem('burgerpanic_level_scores', JSON.stringify(scoresData));
      }
    } catch (e) {
      console.error('Error saving stage progress:', e);
    }
  }

  getStageStars(stageNum) {
    try {
      const starsData = JSON.parse(localStorage.getItem('burgerpanic_stars') || '{}');
      return typeof starsData[stageNum] === 'number' ? starsData[stageNum] : 0;
    } catch (e) {
      return 0;
    }
  }

  getUnlockedLevel() {
    const totalStages = (this.levelMap && this.levelMap.levels) ? this.levelMap.levels.length : 16;
    if (this.devMode) return totalStages;
    const val = parseInt(localStorage.getItem('burgerpanic_unlocked_level') || '1', 10);
    return Math.min(Math.max(1, val), totalStages);
  }

  toggleDevMode(forceState = null) {
    if (typeof forceState === 'boolean') {
      this.devMode = forceState;
    } else {
      this.devMode = !this.devMode;
    }
    localStorage.setItem('burgerpanic_dev_mode', this.devMode ? 'true' : 'false');
    this.applyDevModeUI();
    this.showDevToast(this.devMode ? '🛠️ MODO DEV: 15 NIVELES ABIERTOS' : '🛠️ MODO DEV: DESACTIVADO');
    if (window.soundManager) window.soundManager.playBonus();
  }

  applyDevModeUI() {
    const devToolbar = document.getElementById('dev-toolbar');
    const devBtn = document.getElementById('btn-dev');
    if (devToolbar) {
      devToolbar.classList.toggle('hidden', !this.devMode);
    }
    if (devBtn) {
      devBtn.classList.toggle('active', this.devMode);
      devBtn.style.background = this.devMode ? '#00e436' : '';
      devBtn.style.color = this.devMode ? '#000' : '';
    }
    this.updateDevSelect();
  }

  updateDevSelect() {
    const select = document.getElementById('dev-stage-select');
    if (select) {
      const currentStage = (this.stageIndex || 0) + 1;
      select.value = currentStage.toString();
    }
  }

  showDevToast(msg) {
    let toast = document.getElementById('dev-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'dev-toast';
      toast.className = 'dev-toast';
      const container = document.getElementById('app-container') || document.body;
      container.appendChild(toast);
    }
    toast.textContent = msg;
    toast.classList.remove('hidden');
    toast.style.opacity = '1';
    clearTimeout(this.toastTimeout);
    this.toastTimeout = setTimeout(() => {
      toast.style.opacity = '0';
      setTimeout(() => toast.classList.add('hidden'), 300);
    }, 2000);
  }

  jumpToStage(stageNum) {
    this.devMode = true;
    const totalStages = (this.levelMap && this.levelMap.levels) ? this.levelMap.levels.length : 16;
    const target = Math.max(1, Math.min(stageNum, totalStages));
    this.saveCurrentStage(target);
    this.stageIndex = target - 1;
    this.loadStage(this.stageIndex);
    if (this.player) {
      this.player.lives = 3;
      this.player.peppers = 5;
    }
    this.updatePepperUI();
    this.state = 'READY';
    this.stateTimer = 100;
    this.updateDevSelect();
    this.showDevToast(`CARGANDO NIVEL ${target}`);
  }

  getTotalStars() {
    let total = 0;
    const totalStages = (this.levelMap && this.levelMap.levels) ? this.levelMap.levels.length : 16;
    for (let i = 1; i <= totalStages; i++) {
      total += this.getStageStars(i);
    }
    return total;
  }

  loadStage(index) {
    if (window.soundManager) window.soundManager.stopBGM();
    this.updatePauseButtonUI(false);
    this.levelData = this.levelMap.getLevel(index);
    this.particles = [];
    this.screenShake = 0;

    // Initialize player (prioritize playerStart if defined in levelData)
    const bottomFloor = this.levelData.floors.find(f => f.y >= 280) || this.levelData.floors[this.levelData.floors.length - 1];
    const groundY = (this.levelData.playerStart && this.levelData.playerStart.y !== undefined)
      ? this.levelData.playerStart.y
      : (bottomFloor ? bottomFloor.y : 288);
    const groundX = (this.levelData.playerStart && this.levelData.playerStart.x !== undefined)
      ? this.levelData.playerStart.x
      : 112;

    if (!this.player) {
      this.player = new window.Player(groundX, groundY, this.levelData);
    } else {
      this.player.startX = groundX;
      this.player.startY = groundY;
      this.player.resetPosition();
      this.player.levelData = this.levelData;
    }

    if (this.levelData && this.levelData.autoScrollDir === -1 && this.player) {
      this.player.dir = -1;
      this.player.facingDir = 'left';
      this.player.lastTossDir = 'left';
    }

    // Apply Shop Upgrades for active run
    if (this.player && window.mobileScreensManager) {
      const shop = window.mobileScreensManager.getShopState();
      this.player.lives = Math.max(this.player.lives, 3 + (shop.extraLives || 0));
      this.player.peppers = Math.max(this.player.peppers, 5 + (shop.extraPeppers || 0) * 2);
      if (shop.speedBoost > 0) this.player.speed = 1.35 * 1.12;
      if (shop.startShield > 0) this.player.invulnerableTimer = Math.max(this.player.invulnerableTimer || 0, 180);
    }

    // Initialize burgers / stage-themed food layers
    const activeStage = index + 1;
    this.burgers = this.levelData.burgers.map((b) => new window.BurgerPiece(b, this.levelData, activeStage));

    // Initialize enemies (Safety: ensure all enemies spawn on upper floors far from chef)
    const MIN_SAFE_DIST = 170;
    this.enemies = this.levelData.enemies.map((e) => {
      let spawnX = e.x;
      let spawnY = e.y;
      const initialDist = Math.hypot((spawnX + 8) - (this.player.x + 8), (spawnY + 8) - (this.player.y + 8));

      // Guard: If enemy is placed near player or on low floors, find highest/furthest upper platform
      if (initialDist < MIN_SAFE_DIST || spawnY > this.player.y - 80) {
        let bestCandidate = { x: spawnX, y: spawnY };
        let maxDist = -1;
        if (this.levelData && this.levelData.floors) {
          const upperFloors = this.levelData.floors.filter((f) => f.y <= 120);
          const candidateFloors = upperFloors.length > 0 ? upperFloors : this.levelData.floors;
          for (const floor of candidateFloors) {
            const checkXs = [floor.x1 + 8, Math.floor((floor.x1 + floor.x2) / 2), floor.x2 - 8];
            for (const tx of checkXs) {
              const d = Math.hypot(tx - this.player.x, floor.y - this.player.y);
              if (d > maxDist) {
                maxDist = d;
                bestCandidate = { x: tx - 8, y: floor.y };
              }
            }
          }
        }
        spawnX = bestCandidate.x;
        spawnY = bestCandidate.y;
      }

      return new window.Enemy(e.type, spawnX, spawnY, this.levelData.enemySpeed, this.levelData);
    });

    this.pepperClouds = [];
    this.bonusItems = [];
    this.popups = [];
    this.bonusSpawnTimer = 350;
    const maxCamInitX = Math.max(0, (this.levelData.width || 240) - 240);
    if (this.levelData && this.levelData.autoScroll && this.levelData.autoScrollDir === -1) {
      this.cameraX = maxCamInitX;
    } else {
      this.cameraX = 0;
    }
    this.blowtorches = [];
    this.flameProjectiles = [];
    this.stageBonusItemsSpawned = 0;
    this.stageBonusItemsCollected = 0;
    this.stageLifeItemSpawned = false;
    this.stageLifeItemCollected = false;
    this.stageTotalItemsSpawned = 0;
    this.stageEarnedStars = 0;
    this.devMode = localStorage.getItem('burgerpanic_dev_mode') === 'true';
    this.toastTimeout = null;

    // Initialize Stage Boss if defined for this level
    if (this.levelData && this.levelData.boss && this.levelData.boss.type === 'kiloburner' && window.KiloburnerBoss) {
      const initialBossX = (this.levelData.autoScrollDir === -1)
        ? ((this.levelData.width || 2500) - 78) // ~2422 (fully visible on screen with right margin)
        : 275;
      this.kiloburnerBoss = new window.KiloburnerBoss(this.levelData.width || 1600, this.height, initialBossX);
      this.cryoProjectiles = [];
      this.bossProjectiles = [];
    } else {
      this.kiloburnerBoss = null;
      this.cryoProjectiles = [];
      this.bossProjectiles = [];
    }

    // Initialize Blowtorch stations for Level 3
    if (this.levelData && this.levelData.blowtorches && window.BlowtorchPickup) {
      this.blowtorches = this.levelData.blowtorches.map(b => new window.BlowtorchPickup(b.id, b.x, b.y));
    } else {
      this.blowtorches = [];
    }
    this.flameProjectiles = [];
    if (this.player) {
      this.player.hasBlowtorch = false;
      this.player.blowtorchFuel = 0;
    }
    this.boss = null;
    this.updatePepperUI();
  }

  updatePepperUI() {
    const badge = document.getElementById('pepper-count-badge');
    const pepperBtn = document.getElementById('btn-pepper');
    const labelSpan = pepperBtn ? pepperBtn.querySelector('.action-label') : null;
    const iconSpan = pepperBtn ? pepperBtn.querySelector('.action-icon') : null;
    const wrap = pepperBtn ? pepperBtn.closest('.arcade-button-wrapper') : null;
    const subLabel = wrap ? wrap.querySelector('.button-cpo-sublabel') : null;

    if (this.levelData && this.levelData.blowtorches && this.levelData.blowtorches.length > 0) {
      if (this.player && this.player.hasBlowtorch) {
        if (badge) badge.textContent = Math.round(this.player.blowtorchFuel) + '%';
        if (labelSpan) labelSpan.textContent = 'FUEGO';
        if (iconSpan) iconSpan.textContent = '🔥';
        if (subLabel) subLabel.textContent = 'SOPLETE';
      } else if (this.player && this.player.peppers > 0) {
        if (badge) badge.textContent = this.player.peppers;
        if (labelSpan) labelSpan.textContent = 'PIMIENTA';
        if (iconSpan) iconSpan.textContent = '🧂';
        if (subLabel) subLabel.textContent = 'CEGAR BOSS';
      } else {
        if (badge) badge.textContent = '0%';
        if (labelSpan) labelSpan.textContent = 'BUSCA';
        if (iconSpan) iconSpan.textContent = '🔍';
        if (subLabel) subLabel.textContent = 'SOPLETE';
      }
    } else if (this.kiloburnerBoss) {
      if (badge) badge.textContent = '∞';
      if (labelSpan) labelSpan.textContent = 'SPRAY';
      if (iconSpan) iconSpan.textContent = '🧪';
      if (subLabel) subLabel.textContent = 'ÁCIDO VERDE';
    } else {
      if (badge && this.player) badge.textContent = this.player.peppers;
      if (labelSpan) labelSpan.textContent = 'PEPPER';
      if (iconSpan) iconSpan.textContent = '🧂';
      if (subLabel) subLabel.textContent = 'PIMIENTA';
    }
  }

  addScore(pts, x, y) {
    this.score += pts;
    if (this.score > this.highScore) {
      this.highScore = this.score;
      localStorage.setItem('burgerpanic_highscore', this.highScore.toString());
    }
    if (x !== undefined && y !== undefined) {
      this.popups.push(new window.ScorePopup(`+${pts}`, x, y));
    }
  }

  awardComboLife(count, x, y) {
    if (this.player && !this.player.isDead) {
      this.player.lives++;
      window.soundManager.playLifeUp();
      this.popups.push(new window.ScorePopup(`1UP! COMBO x${count}!`, x, y - 10));
    }
  }

  addScreenShake(amount = 4.0) {
    this.screenShake = Math.max(this.screenShake, amount);
  }

  spawnBreadCrumbs(x, y) {
    const colors = ['#f5d061', '#e8b839', '#ffffff', '#ff8b3d'];
    for (let i = 0; i < 4; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
      const spd = Math.random() * 1.8 + 0.8;
      this.particles.push(new window.ArcadeParticle(
        x + (Math.random() - 0.5) * 6,
        y,
        Math.cos(angle) * spd,
        Math.sin(angle) * spd,
        colors[Math.floor(Math.random() * colors.length)],
        Math.random() < 0.5 ? 2 : 3,
        18,
        'rect'
      ));
    }
  }

  spawnLandingDust(x, y, width = 32) {
    if (this.gfxEngine) {
      this.gfxEngine.spawnShockwave(x + width / 2, y, '#fef08a', 22);
    }
    for (let i = 0; i < 6; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const px = side === -1 ? x + 2 : x + width - 2;
      this.particles.push(new window.ArcadeParticle(
        px,
        y,
        side * (Math.random() * 1.4 + 0.6),
        -(Math.random() * 0.8 + 0.2),
        '#f0e6df',
        Math.random() * 3 + 2.5,
        16,
        'smoke'
      ));
    }
  }

  spawnSquashSparks(x, y) {
    if (this.gfxEngine) {
      this.gfxEngine.spawnShockwave(x, y, '#f97316', 28);
      this.gfxEngine.spawnGlowingBurst(x, y, '#fef08a', 14);
    }
    const colors = ['#ffd700', '#ff3b30', '#ff9500', '#00f0ff', '#ffffff'];
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
      const spd = Math.random() * 2.8 + 1.2;
      this.particles.push(new window.ArcadeParticle(
        x,
        y,
        Math.cos(angle) * spd,
        Math.sin(angle) * spd,
        colors[i % colors.length],
        Math.random() < 0.6 ? 3 : 4,
        24,
        'star'
      ));
    }
    for (let i = 0; i < 5; i++) {
      this.particles.push(new window.ArcadeParticle(
        x + (Math.random() - 0.5) * 8,
        y + (Math.random() - 0.5) * 6,
        (Math.random() - 0.5) * 1.2,
        (Math.random() - 0.5) * 1.2,
        '#ffffff',
        4,
        16,
        'smoke'
      ));
    }
  }

  spawnJumpDust(x, y) {
    for (let i = 0; i < 4; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      this.particles.push(new window.ArcadeParticle(
        x + side * (Math.random() * 3 + 1),
        y - 1,
        side * (Math.random() * 0.8 + 0.4),
        -(Math.random() * 0.5 + 0.1),
        '#d0c8be',
        2.5,
        12,
        'smoke'
      ));
    }
  }

  updateControlsVisibility() {
    const deck = document.querySelector('.controls-deck');
    if (!deck) return;
    // Show buttons ONLY in the game (playing, ready, dying, paused, stage clear)
    // Hide buttons on all other screens (TITLE, MAP, GAME_OVER)
    const inGame = this.state === 'PLAYING' ||
                   this.state === 'READY' ||
                   this.state === 'DYING' ||
                   this.state === 'PAUSED' ||
                   this.state === 'STAGE_CLEAR';
    if (inGame) {
      deck.classList.remove('hidden');
    } else {
      deck.classList.add('hidden');
    }
  }

  update() {
    this.stateTimer--;

    // Keep controls zone visible ONLY during active gameplay
    if (this._lastControlsState !== this.state) {
      this._lastControlsState = this.state;
      this.updateControlsVisibility();
    }

    // Keep camera focused on player for wider stages (unless stage is auto-scrolling)
    const mapW = (this.levelData && this.levelData.width) ? this.levelData.width : 240;
    if (this.levelData && this.levelData.autoScroll) {
      // Handled continuously by auto-scroller
    } else if (mapW > 240 && this.player) {
      const targetCamX = this.player.x + 8 - 120;
      this.cameraX = Math.max(0, Math.min(targetCamX, mapW - 240));
    } else {
      this.cameraX = 0;
    }

    switch (this.state) {
      case 'SPLASH':
        if (this.isInitialBoot && this.stateTimer <= 0) {
          this.isInitialBoot = false;
          this.state = 'MENU';
        }
        break;

      case 'TITLE':
        if (this.isInitialBoot && this.stateTimer <= 0) {
          this.isInitialBoot = false;
          this.state = 'MENU';
        }
        break;

      case 'READY':
        if (this.stateTimer <= 0) {
          this.state = 'PLAYING';
          const currentStage = (this.levelData && this.levelData.stageNumber) ? this.levelData.stageNumber : (this.stageIndex + 1);
          if (window.soundManager) window.soundManager.startBGM(currentStage);
        }
        break;

      case 'PLAYING':
        this.updatePlaying();
        break;

      case 'DYING':
        if (this.stateTimer <= 0) {
          if (this.player.lives > 0) {
            this.player.resetPosition();
            if (this.levelData && this.levelData.autoScroll && this.levelData.autoScrollDir === -1) {
              this.cameraX = (this.levelData.width || 1600) - 240;
              if (this.kiloburnerBoss) {
                this.kiloburnerBoss.x = (this.levelData.width || 2500) - 78;
                this.kiloburnerBoss.baseY = 215;
                this.kiloburnerBoss.vy = 0;
                this.kiloburnerBoss.y = 215;
                this.kiloburnerBoss.state = 'idle';
              }
            }
            // Reset enemies to starting corners (farthest from player)
            this.enemies.forEach((e) => e.respawn(this.player));
            this.state = 'READY';
            this.stateTimer = 80;
          } else {
            this.state = 'GAME_OVER';
            this.stateTimer = 110;
          }
        }
        break;

      case 'MAP':
        this.mapScrollY += (this.mapTargetScrollY - this.mapScrollY) * 0.18;

        const navUp = (this.controls.input.y < 0 || this.controls.input.up || this.controls.input.x > 0 || this.controls.input.right);
        const navDown = (this.controls.input.y > 0 || this.controls.input.down || this.controls.input.x < 0 || this.controls.input.left);

        if (navUp && !this.mapNavLock) {
          const unlocked = this.getUnlockedLevel();
          const totalStages = (this.levelMap && this.levelMap.levels) ? this.levelMap.levels.length : 17;
          if (this.mapSelectedStage < Math.min(unlocked, totalStages)) {
            this.mapSelectedStage++;
            this.saveCurrentStage(this.mapSelectedStage);
            this.centerMapOnStage(this.mapSelectedStage);
            if (window.soundManager) window.soundManager.playStep();
          }
          this.mapNavLock = true;
        } else if (navDown && !this.mapNavLock) {
          if (this.mapSelectedStage > 1) {
            this.mapSelectedStage--;
            this.saveCurrentStage(this.mapSelectedStage);
            this.centerMapOnStage(this.mapSelectedStage);
            if (window.soundManager) window.soundManager.playStep();
          }
          this.mapNavLock = true;
        } else if (!navUp && !navDown) {
          this.mapNavLock = false;
        }
        break;

      case 'STAGE_CLEAR':
        if (this.stateTimer <= 0) {
          this.advanceNextStage();
        }
        break;

      case 'GAME_OVER':
        if (this.stateTimer <= 0) {
          const lostStage = (this.stageIndex || 0) + 1;
          this.saveCurrentStage(lostStage);
          this.openMap(lostStage);
        }
        break;

      case 'PAUSED':
        break;
    }
  }

  updateDynamicPlatforms() {
    if (!this.levelData || !this.levelData.floors) return;

    for (const f of this.levelData.floors) {
      if (f.type === 'elevator') {
        if (typeof f.phase === 'undefined') f.phase = f.initialPhase || 0;
        f.phase += f.speed || 0.025;
        const oldY = f.y;
        const midY = (f.minY + f.maxY) / 2;
        const ampY = (f.maxY - f.minY) / 2;
        f.y = Math.round(midY + Math.sin(f.phase) * ampY);
        f.vy = f.y - oldY;
        f.vx = 0;
      } else if (f.type === 'swaying') {
        if (typeof f.phase === 'undefined') f.phase = f.initialPhase || 0;
        f.phase += f.speed || 0.025;
        const oldX1 = f.x1;
        const offset = Math.round(Math.sin(f.phase) * (f.range || 35));
        f.x1 = f.baseX1 + offset;
        f.x2 = f.baseX2 + offset;
        f.vx = f.x1 - oldX1;
        f.vy = 0;
      } else if (f.type === 'swing') {
        if (typeof f.phase === 'undefined') f.phase = f.initialPhase || 0;
        f.phase += f.speed || 0.022;
        const maxAngle = f.maxAngle || 0.32;
        const angle = Math.sin(f.phase) * maxAngle;
        const oldX1 = f.x1;
        const oldY = f.y;
        const cx = f.pivotX + Math.sin(angle) * f.length;
        const cy = f.pivotY + Math.cos(angle) * f.length;
        const halfW = (f.width || 44) / 2;
        f.x1 = Math.round(cx - halfW);
        f.x2 = Math.round(cx + halfW);
        f.y = Math.round(cy);
        f.angle = angle;
        f.vx = f.x1 - oldX1;
        f.vy = f.y - oldY;
      }
    }
  }

  updatePlaying() {
    // 0. Update Dynamic Platforms (Elevators, Swaying, Swing platforms)
    this.updateDynamicPlatforms();

    // 1. Update Player
    this.player.update(this.controls.input, this.levelData.ladders, this.levelData.floors);

    // 2. Check Player stepping on burger pieces
    for (const b of this.burgers) {
      b.checkPlayerStep(this.player);
    }

    // 3. Update Burgers
    for (const b of this.burgers) {
      b.update(
        this.burgers,
        this.enemies,
        (pts, x, y) => this.addScore(pts, x, y),
        (count, x, y) => this.awardComboLife(count, x, y)
      );
    }

    // 4. Update Pepper clouds
    for (let i = this.pepperClouds.length - 1; i >= 0; i--) {
      const pc = this.pepperClouds[i];
      pc.update(this.enemies);
      if (pc.duration <= 0) {
        this.pepperClouds.splice(i, 1);
      }
    }

    // 5. Update Enemies
    for (let i = 0; i < this.enemies.length; i++) {
      const enemy = this.enemies[i];
      enemy.update(this.player, this.levelData.ladders, this.levelData.floors);

      // Soft anti-stacking separation (keeps enemies distinct and prevents clustering into a single sprite)
      for (let j = i + 1; j < this.enemies.length; j++) {
        const other = this.enemies[j];
        if (
          enemy.state === 'normal' && other.state === 'normal' &&
          !enemy.isClimbing && !other.isClimbing &&
          !enemy.isFalling && !other.isFalling
        ) {
          if (Math.abs(enemy.y - other.y) <= 4 && Math.abs(enemy.x - other.x) < 8) {
            const push = (enemy.x <= other.x) ? -0.35 : 0.35;
            enemy.x += push;
            other.x -= push;
          }
        }
      }

      // Check collision between enemy and player
      if (
        enemy.state === 'normal' &&
        !enemy.isFalling &&
        (!enemy.landCooldown || enemy.landCooldown <= 0) &&
        !this.player.isDead &&
        this.player.invulnerableTimer === 0
      ) {
        const dx = Math.abs((enemy.x + 8) - (this.player.x + 8));

        if (this.player.isJumping) {
          // Chef is leaping in the air: can vault over enemies!
          // Only collides if Chef's feet fail to clear the enemy's head
          const feetY = this.player.y + 14;
          const bodyY = this.player.y;
          if (dx < 11 && feetY > enemy.y + 2 && bodyY < enemy.y + 16) {
            this.player.die();
            this.state = 'DYING';
            this.stateTimer = 90;
            return;
          }
        } else {
          const dist = Math.hypot((enemy.x + 8) - (this.player.x + 8), (enemy.y + 8) - (this.player.y + 8));
          if (dist < 12) {
            // Player hit!
            this.player.die();
            this.state = 'DYING';
            this.stateTimer = 90;
            return;
          }
        }
      }
    }

    // 5.4. Auto-scrolling for Level 3 & Blowtorch mechanics
    if (this.levelData && this.levelData.autoScroll && (!this.kiloburnerBoss || !this.kiloburnerBoss.isDead)) {
      const scrollSpeed = this.levelData.autoScrollSpeed || 0.45;
      const maxCamX = (this.levelData.width || 1600) - 240;
      if (this.levelData.autoScrollDir === -1) {
        this.cameraX = Math.max(0, (this.cameraX !== undefined ? this.cameraX : maxCamX) - scrollSpeed);
      } else {
        this.cameraX = Math.min(maxCamX, (this.cameraX || 0) + scrollSpeed);
      }

      // Clamp player within visible scrolling bounds in front of pursuing boss
      if (this.player && !this.player.isDead) {
        if (this.player.x < this.cameraX + 6) {
          this.player.x = this.cameraX + 6;
        } else if (this.player.x > this.cameraX + 215) {
          this.player.x = this.cameraX + 215;
        }
      }
    }

    // Check Blowtorch pickup collisions
    if (this.blowtorches && this.player && !this.player.isDead) {
      for (const bt of this.blowtorches) {
        bt.update();
        if (bt.checkCollision(this.player)) {
          if (bt.collect) {
            bt.collect();
          } else {
            bt.collected = true;
          }
          this.player.hasBlowtorch = true;
          this.player.blowtorchFuel = 100;
          this.addScore(100, bt.x, bt.y - 10);
          this.popups.push(new window.ScorePopup('¡SOPLETE LISTO! 🔥', this.player.x - 20, this.player.y - 16));
          if (window.soundManager && window.soundManager.playIgnition) {
            window.soundManager.playIgnition();
          }
          for (let s = 0; s < 12; s++) {
            this.particles.push(new window.ArcadeParticle(
              bt.x, bt.y - 8,
              (Math.random() - 0.5) * 3,
              (Math.random() - 0.5) * 3,
              Math.random() < 0.5 ? '#f97316' : '#38bdf8',
              3, 20, 'star'
            ));
          }
          this.updatePepperUI();
        }
      }
    }

    // Continuous Blowtorch Firing while Pepper/Attack button is held down
    if (this.player && this.player.hasBlowtorch && !this.player.isDead) {
      const isFiring = (this.controls && this.controls.input && this.controls.input.pepper);
      if (isFiring) {
        const result = this.player.fireBlowtorch(this.flameProjectiles, this.controls.input);
        this.updatePepperUI();
        if (result === 'exhausted') {
          this.popups.push(new window.ScorePopup('¡SIN GAS! BUSCA OTRO', this.player.x - 30, this.player.y - 18));
          this.addScreenShake(2.0);
        }
      }
    }

    // 5.5. Update Kiloburner Giant Boss & Combat
    if (this.kiloburnerBoss) {
      this.kiloburnerBoss.update(this.player, this.levelData.floors, (proj) => {
        if (!this.bossProjectiles) this.bossProjectiles = [];
        this.bossProjectiles.push(proj);
      }, this.cameraX || 0);

      // Update Player Cryo Projectiles
      if (this.cryoProjectiles) {
        for (let i = this.cryoProjectiles.length - 1; i >= 0; i--) {
          const cp = this.cryoProjectiles[i];
          cp.update();

          // Hit check on Boss
          if (this.kiloburnerBoss.checkHitByCryo(cp)) {
            this.addScore(50, cp.x, cp.y);
            this.popups.push(new window.ScorePopup('+50', cp.x, cp.y - 8));
            for (let s = 0; s < 7; s++) {
              this.particles.push(new window.ArcadeParticle(
                cp.x, cp.y,
                (Math.random() - 0.5) * 3.2,
                (Math.random() - 0.5) * 3.2,
                Math.random() < 0.5 ? '#4ade80' : (Math.random() < 0.8 ? '#a3e635' : '#ffffff'),
                2.5, 18, 'spark'
              ));
            }
            if (window.soundManager && window.soundManager.playBlip) {
              window.soundManager.playBlip();
            }
            this.cryoProjectiles.splice(i, 1);
            continue;
          }

          if (cp.life <= 0 || cp.x < 0 || cp.x > (this.levelData.width || 300) + 20) {
            this.cryoProjectiles.splice(i, 1);
          }
        }
      }

      // Update Player Flame Projectiles (Level 3 Soplete)
      if (this.flameProjectiles) {
        for (let i = this.flameProjectiles.length - 1; i >= 0; i--) {
          const fp = this.flameProjectiles[i];
          fp.update();

          // Hit check on Boss
          if (this.kiloburnerBoss) {
            const hitResult = this.kiloburnerBoss.checkHitByFlame(fp);
            if (hitResult) {
              const isCrit = (hitResult === 'crit');
              const scoreVal = isCrit ? 120 : 40;
              this.addScore(scoreVal, fp.x, fp.y);
              if (isCrit) {
                this.popups.push(new window.ScorePopup('¡CRÍTICO! -26 HP', fp.x - 22, fp.y - 12));
                this.screenShake = Math.max(this.screenShake, 3);
              } else {
                this.popups.push(new window.ScorePopup('-12 HP', fp.x, fp.y - 8));
              }
              const sparkCount = isCrit ? 10 : 6;
              for (let s = 0; s < sparkCount; s++) {
                this.particles.push(new window.ArcadeParticle(
                  fp.x, fp.y,
                  (Math.random() - 0.5) * (isCrit ? 5 : 3.5),
                  (Math.random() - 0.5) * (isCrit ? 5 : 3.5),
                  isCrit ? (Math.random() < 0.5 ? '#fef08a' : '#00f0ff') : (Math.random() < 0.5 ? '#f97316' : '#fef08a'),
                  isCrit ? 3.5 : 2.5, 18, 'spark'
                ));
              }
              if (window.soundManager && window.soundManager.playBlip) {
                window.soundManager.playBlip();
              }
              this.flameProjectiles.splice(i, 1);
              continue;
            }
          }

          if (fp.life <= 0 || fp.x < 0 || fp.x > (this.levelData.width || 1600) + 40) {
            this.flameProjectiles.splice(i, 1);
          }
        }
      }

      // Update Boss Projectiles (Meatballs)
      if (this.bossProjectiles) {
        for (let i = this.bossProjectiles.length - 1; i >= 0; i--) {
          const bp = this.bossProjectiles[i];
          bp.update(this.levelData.floors);

          if (!this.player.isDead && this.player.invulnerableTimer === 0) {
            let hit = false;
            if (bp.checkPlayerHit) {
              hit = bp.checkPlayerHit(this.player);
            } else {
              const dist = Math.hypot((bp.x) - (this.player.x + 8), (bp.y) - (this.player.y + 8));
              hit = (dist < 12);
            }
            if (hit) {
              this.player.die();
              this.state = 'DYING';
              this.stateTimer = 90;
              return;
            }
          }

          if (bp.life <= 0 || (bp.bounces > bp.maxBounces) || bp.y > 330 || bp.x < -100 || bp.x > (this.levelData.width || 320) + 100) {
            this.bossProjectiles.splice(i, 1);
          }
        }
      }

      // Check Boss body/flame/claw damage against player
      if (this.kiloburnerBoss.checkPlayerDamage(this.player)) {
        this.screenShake = 16;
        this.player.die();
        this.state = 'DYING';
        this.stateTimer = 90;
        return;
      }

      // Check burger crush damage on boss
      for (const b of this.burgers) {
        const damageDealt = this.kiloburnerBoss.checkHitByBurgerPiece(b);
        if (damageDealt > 0) {
          this.addScore(500, this.kiloburnerBoss.x, this.kiloburnerBoss.y - 20);
          this.popups.push(new window.ScorePopup(`¡APLASTADO! -${damageDealt} HP`, this.kiloburnerBoss.x - 25, this.kiloburnerBoss.y - 30));
          this.screenShake = 14;
          if (window.soundManager && window.soundManager.playDrop) {
            window.soundManager.playDrop();
          }
        }
      }
    }

    // 6. Bonus items spawn & pickup (Max 3 regular items + 1 extra life item per level)
    this.bonusSpawnTimer--;
    if (this.bonusSpawnTimer <= 0 && this.bonusItems.length === 0) {
      const spots = (this.levelData && this.levelData.bonusSpots && this.levelData.bonusSpots.length > 0)
        ? this.levelData.bonusSpots
        : [{ x: 112, y: 148 }];

      if (this.stageBonusItemsSpawned < 3) {
        // Items 1, 2, 3: rich variety of retro arcade snacks (Ice Cream, Coffee, Fries, Donut)
        const regularPool = ['bonus_icecream', 'bonus_coffee', 'bonus_fries', 'bonus_donut'];
        const type = regularPool[Math.floor(Math.random() * regularPool.length)];
        const spot = spots[this.stageTotalItemsSpawned % spots.length];
        this.bonusItems.push(new window.BonusItem(spot.x, spot.y, type));
        this.stageBonusItemsSpawned++;
        this.stageTotalItemsSpawned++;
        this.bonusSpawnTimer = 650;
      } else if (
        this.stageBonusItemsSpawned === 3 &&
        this.stageBonusItemsCollected === 3 &&
        !this.stageLifeItemSpawned
      ) {
        // 4th Item: Golden Royale Chef Hat (Extra Life item ONLY after collecting all 3 initial items!)
        const spot = spots[this.stageTotalItemsSpawned % spots.length];
        this.bonusItems.push(new window.BonusItem(spot.x, spot.y, 'bonus_life'));
        this.stageLifeItemSpawned = true;
        this.stageTotalItemsSpawned++;
        this.bonusSpawnTimer = 999999; // No further items in this level
      } else {
        // Player missed an item or already spawned life item
        this.bonusSpawnTimer = 999999;
      }
    }

    for (let i = this.bonusItems.length - 1; i >= 0; i--) {
      const item = this.bonusItems[i];
      item.update(this.levelData.floors);
      // Player pickup check
      const dist = Math.hypot((item.x + 8) - (this.player.x + 8), (item.y + 8) - (this.player.y + 8));
      if (dist < 14) {
        // Spawn vibrant 16-bit arcade pickup sparkle particles
        const particleColor = item.type === 'bonus_life' ? '#fcb400' :
                              item.type === 'bonus_icecream' ? '#ff6097' :
                              item.type === 'bonus_coffee' ? '#00f0ff' :
                              item.type === 'bonus_fries' ? '#fcd018' : '#e8286a';

        for (let p = 0; p < 8; p++) {
          const angle = (p / 8) * Math.PI * 2 + (Math.random() * 0.4);
          const speed = 1.0 + Math.random() * 0.9;
          this.particles.push(new window.ArcadeParticle(
            item.x + 8, item.y + 8,
            Math.cos(angle) * speed, Math.sin(angle) * speed,
            particleColor, 2.5, 24, 'star'
          ));
        }

        if (item.type === 'bonus_life') {
          // Extra Life Item reward (awards 3rd star condition!)
          this.stageLifeItemCollected = true;
          this.player.lives++;
          this.addScore(1000, item.x, item.y);
          this.popups.push(new window.ScorePopup('+1 VIDA (★3)!', item.x, item.y - 12));
          window.soundManager.playLifeUp();
        } else {
          // Regular bonus item (helado, café, papas, dona)
          this.stageBonusItemsCollected++;
          window.soundManager.playBonus();
          this.addScore(500, item.x, item.y);
          this.player.peppers = Math.min(this.player.peppers + 1, 9);
          this.updatePepperUI();

          const itemLabels = {
            'bonus_icecream': 'HELADO',
            'bonus_coffee': 'CAFÉ',
            'bonus_fries': 'PAPAS',
            'bonus_donut': 'DONA'
          };
          const name = itemLabels[item.type] || 'SNACK';
          this.popups.push(new window.ScorePopup(`+1 PIMIENTA • ${name} (${this.stageBonusItemsCollected}/3)`, item.x, item.y - 12));
        }

        this.bonusItems.splice(i, 1);
        continue;
      }
      if (item.timer <= 0) {
        this.bonusItems.splice(i, 1);
      }
    }

    // 7. Popups
    for (let i = this.popups.length - 1; i >= 0; i--) {
      this.popups[i].update();
      if (this.popups[i].timer <= 0) {
        this.popups.splice(i, 1);
      }
    }

    // 7.5. Dynamic Juice Particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.update();
      if (p.life <= 0) {
        this.particles.splice(i, 1);
      }
    }

    // 8. Check Stage Victory:
    let isVictory = false;
    if (this.kiloburnerBoss) {
      if (this.kiloburnerBoss.isDead && this.kiloburnerBoss.defeatSequenceDone) {
        isVictory = true;
      }
    } else {
      isVictory = this.burgers.every((b) => b.landedOnPlate);
    }

    if (isVictory && this.state !== 'STAGE_CLEAR') {
      window.soundManager.playClear();
      this.addScore(1000, 100, 150);
      if (this.player) {
        this.player.lives++;
        window.soundManager.playLifeUp();
        this.popups.push(new window.ScorePopup('+1 VIDA!', this.player.x, this.player.y - 12));
      }

      const stageNum = (this.levelData && this.levelData.stageNumber) ? this.levelData.stageNumber : (this.stageIndex + 1);
      this.stageEarnedStars = this.calculateStageStars();
      this.saveStageProgress(stageNum, this.stageEarnedStars, this.score);
      if (window.mobileScreensManager) {
        const earnedCoins = this.stageEarnedStars * 25 + Math.floor(this.score / 250);
        this.stageEarnedCoins = earnedCoins;
        window.mobileScreensManager.addCoins(earnedCoins);
        window.mobileScreensManager.recordScore(this.score, stageNum);
      }

      setTimeout(() => {
        if (window.soundManager && window.soundManager.playStar) {
          window.soundManager.playStar();
        }
      }, 350);

      this.state = 'STAGE_CLEAR';
      this.stateTimer = 360;
    }

    // 9. Camera Tracking for wide levels (unless stage is auto-scrolling)
    const mapW = (this.levelData && this.levelData.width) ? this.levelData.width : 240;
    if (this.levelData && this.levelData.autoScroll) {
      // Auto-scrolling handled in 5.4 during playing state
    } else if (mapW > 240 && this.player) {
      const targetCamX = this.player.x + 8 - 120;
      this.cameraX = Math.max(0, Math.min(targetCamX, mapW - 240));
    } else {
      this.cameraX = 0;
    }
  }

  // ========================================================
  // RENDERING
  // ========================================================
  getStageBgCache(stageNum, theme) {
    if (!this._bgCache) this._bgCache = {};
    if (this._bgCache[stageNum]) return this._bgCache[stageNum];

    const off = document.createElement('canvas');
    off.width = 240;
    off.height = 320;
    const octx = off.getContext('2d');

    octx.fillStyle = theme.wallColor;
    octx.fillRect(0, 0, off.width, off.height);

    octx.fillStyle = theme.wallTileColor;
    for (let ty = 34; ty < 320; ty += 16) {
      for (let tx = 0; tx < off.width; tx += 16) {
        if ((Math.floor(tx / 16) + Math.floor(ty / 16)) % 2 === 0) {
          octx.fillRect(tx, ty, 15, 15);
        }
      }
    }

    this._bgCache[stageNum] = off;
    return off;
  }

  draw() {
    const scale = this.renderScale || 1;
    this.ctx.setTransform(scale, 0, 0, scale, 0, 0);
    this.ctx.imageSmoothingEnabled = false;

    const stageNum = (this.levelData && this.levelData.stageNumber) ? this.levelData.stageNumber : (this.stageIndex + 1);
    const theme = window.stageThemesManager ? window.stageThemesManager.getTheme(stageNum) : null;

    const fullScreenStates = ['SPLASH', 'MENU', 'TITLE', 'MAP', 'PROFILE', 'SHOP', 'SETTINGS', 'LEADERBOARD'];
    if (theme && !fullScreenStates.includes(this.state)) {
      this.ctx.fillStyle = theme.wallColor || '#050508';
      this.ctx.fillRect(0, 0, 240, 320);
    } else {
      this.ctx.fillStyle = '#050508';
      this.ctx.fillRect(0, 0, 240, 320);
    }

    if (window.mobileScreensManager) {
      if (this.state === 'SPLASH') {
        window.mobileScreensManager.drawSplashScreen(this.ctx, this);
        if (this.gfxEngine) this.gfxEngine.renderWebGLPass();
        return;
      }
      if (this.state === 'MENU' || this.state === 'TITLE') {
        window.mobileScreensManager.drawMainMenu(this.ctx, this);
        if (this.gfxEngine) this.gfxEngine.renderWebGLPass();
        return;
      }
      if (this.state === 'PROFILE') {
        window.mobileScreensManager.drawProfileScreen(this.ctx, this);
        if (this.gfxEngine) this.gfxEngine.renderWebGLPass();
        return;
      }
      if (this.state === 'SHOP') {
        window.mobileScreensManager.drawShopScreen(this.ctx, this);
        if (this.gfxEngine) this.gfxEngine.renderWebGLPass();
        return;
      }
      if (this.state === 'SETTINGS') {
        window.mobileScreensManager.drawSettingsScreen(this.ctx, this);
        if (this.gfxEngine) this.gfxEngine.renderWebGLPass();
        return;
      }
      if (this.state === 'LEADERBOARD') {
        window.mobileScreensManager.drawLeaderboardScreen(this.ctx, this);
        if (this.gfxEngine) this.gfxEngine.renderWebGLPass();
        return;
      }
    }

    if (this.state === 'MAP') {
      this.drawMapScreen();
      if (this.gfxEngine) this.gfxEngine.renderWebGLPass();
      return;
    }

    // World Rendering (translated by camera for wide maps + physical screen shake)
    this.ctx.save();
    let shakeX = 0;
    let shakeY = 0;
    if (this.screenShake > 0) {
      shakeX = (Math.random() - 0.5) * this.screenShake;
      shakeY = (Math.random() - 0.5) * this.screenShake;
      this.screenShake *= 0.82;
      if (this.screenShake < 0.25) this.screenShake = 0;
    }
    const camX = this.cameraX || 0;
    const viewL = camX - 40;
    const viewR = camX + 280;
    const camRenderX = (camX !== 0) ? -Math.round(camX) : 0;
    this.ctx.translate(camRenderX + Math.round(shakeX), Math.round(shakeY));

    // Dynamic High-Fidelity Kitchen Architecture & Live Animated Props
    const fullWorldW = (this.levelData && this.levelData.width) ? this.levelData.width : 240;
    const nowAnimTime = performance.now();
    if (theme && window.stageThemesManager) {
      window.stageThemesManager.drawStageBackdrop(this.ctx, stageNum, theme, fullWorldW, camX, nowAnimTime);
      window.stageThemesManager.drawAnimatedMapProps(this.ctx, stageNum, theme, fullWorldW, camX, nowAnimTime);
    }

    // Render Cyber Furnace Environment Details for Stage 3 (culled to camera viewport)
    if (stageNum === 3) {
      this.drawCyberFurnaceBossArena(camX, nowAnimTime);
    }

    // Godot 2.5D Atmospheric Rays & Projected Wall Shadows
    if (this.gfxEngine && this.gfxEngine.mode !== 2) {
      this.gfxEngine.drawBackdropAtmosphere(this.ctx);
      this.gfxEngine.drawWorldShadows25D(this.ctx);
    }

    // Draw Ladders
    this.drawLadders();

    // Draw Platforms
    this.drawPlatforms();
    if (this.gfxEngine && this.gfxEngine.mode !== 2) {
      this.gfxEngine.drawPlatformSpecular25D(this.ctx);
    }

    // Draw Plates
    this.drawPlates();

    // Godot 2.5D Contact Ground Shadows under Chef, Enemies & Items
    if (this.gfxEngine && this.gfxEngine.mode !== 2) {
      this.gfxEngine.drawEntityShadows25D(this.ctx);
    }

    // Draw Burgers (culled to camera viewport)
    for (const b of this.burgers) {
      if (b.x + 36 < viewL || b.x > viewR) continue;
      b.draw(this.ctx);
    }
    if (this.gfxEngine && this.gfxEngine.mode !== 2) {
      this.gfxEngine.drawBurgers25DEffects(this.ctx);
    }

    // Draw Bonus Items
    for (const item of this.bonusItems) {
      item.draw(this.ctx);
    }

    // Draw Enemies (culled to camera viewport)
    for (const enemy of this.enemies) {
      if (enemy.x + 24 < viewL || enemy.x > viewR) continue;
      enemy.draw(this.ctx);
    }

    // Draw Blowtorch pickup stations (culled to camera viewport)
    if (this.blowtorches) {
      for (const bt of this.blowtorches) {
        if (bt.x + 24 < viewL || bt.x - 24 > viewR) continue;
        bt.draw(this.ctx);
      }
    }

    // Draw Flame Projectiles
    if (this.flameProjectiles) {
      for (const fp of this.flameProjectiles) fp.draw(this.ctx);
    }

    // Draw Cryo Projectiles (Player Exclusive Weapon)
    if (this.cryoProjectiles) {
      for (const cp of this.cryoProjectiles) cp.draw(this.ctx);
    }

    // Draw Boss Projectiles (Meatballs)
    if (this.bossProjectiles) {
      for (const bp of this.bossProjectiles) bp.draw(this.ctx);
    }

    // Draw Kiloburner Giant Boss
    if (this.kiloburnerBoss) {
      this.kiloburnerBoss.draw(this.ctx, window.spriteManager);
    }

    // Draw Pepper Clouds
    for (const pc of this.pepperClouds) {
      pc.draw(this.ctx);
    }

    // Draw Player
    if (this.player) {
      this.player.draw(this.ctx);
    }

    // Draw Dynamic Juice Particles
    for (const p of this.particles) {
      p.draw(this.ctx);
    }
    if (this.gfxEngine) {
      this.gfxEngine.updateAndDrawParticles(this.ctx);
    }

    // Draw Popups
    for (const popup of this.popups) {
      popup.draw(this.ctx);
    }

    this.ctx.restore();

    // Draw HUD in screen coordinates (fixed overlay)
    this.drawHUD();

    // Render Boss Health Bar (Fixed screen coordinate overlay)
    if (this.kiloburnerBoss) {
      this.kiloburnerBoss.drawBossHealthBar(this.ctx, 240);
    // Render Blowtorch Fuel Gauge (Level 3 Soplete Top HUD)
    if (this.levelData && this.levelData.blowtorches && this.levelData.blowtorches.length > 0 && this.player) {
      const fuelPct = Math.max(0, Math.min(1, this.player.blowtorchFuel / this.player.maxBlowtorchFuel));
      const fuelBarW = 108;
      const fuelBarH = 4;
      const fuelBarX = Math.round((240 - fuelBarW) / 2); // 66
      const fuelBarY = 24;

      this.ctx.save();
      this.ctx.font = 'bold 5.5px "Press Start 2P", monospace, sans-serif';
      this.ctx.textBaseline = 'middle';

      // Status text above the fuel bar (y = 20)
      if (this.player.hasBlowtorch && fuelPct > 0) {
        this.ctx.textAlign = 'left';
        this.ctx.fillStyle = '#38bdf8';
        this.ctx.fillText('🔥 SOPLETE', fuelBarX, 20);
        this.ctx.textAlign = 'right';
        this.ctx.fillStyle = '#fef08a';
        this.ctx.fillText(`${Math.round(this.player.blowtorchFuel)}%`, fuelBarX + fuelBarW, 20);
      } else {
        this.ctx.textAlign = 'center';
        const blink = Math.floor(Date.now() / 250) % 2 === 0;
        this.ctx.fillStyle = blink ? '#ef4444' : '#f59e0b';
        this.ctx.fillText('¡BUSCA UN SOPLETE!', fuelBarX + fuelBarW / 2, 20);
      }

      // Fuel Bar Housing
      this.ctx.fillStyle = '#0f172a';
      this.ctx.fillRect(fuelBarX - 1, fuelBarY - 1, fuelBarW + 2, fuelBarH + 2);
      this.ctx.strokeStyle = '#334155';
      this.ctx.lineWidth = 1;
      this.ctx.strokeRect(fuelBarX - 1, fuelBarY - 1, fuelBarW + 2, fuelBarH + 2);

      // Track
      this.ctx.fillStyle = '#1e293b';
      this.ctx.fillRect(fuelBarX, fuelBarY, fuelBarW, fuelBarH);

      if (this.player.hasBlowtorch && fuelPct > 0) {
        const fillW = Math.round(fuelBarW * fuelPct);
        const grad = this.ctx.createLinearGradient(fuelBarX, fuelBarY, fuelBarX + fuelBarW, fuelBarY);
        grad.addColorStop(0, '#f97316');
        grad.addColorStop(0.6, '#eab308');
        grad.addColorStop(1, '#38bdf8');
        this.ctx.fillStyle = grad;
        this.ctx.fillRect(fuelBarX, fuelBarY, fillW, fuelBarH);
      } else {
        if (Math.floor(Date.now() / 250) % 2 === 0) {
          this.ctx.fillStyle = '#ef4444';
          this.ctx.fillRect(fuelBarX, fuelBarY, fuelBarW, fuelBarH);
        }
      }

      this.ctx.restore();
    }

    }

    // Overlays for specific states
    if (this.state === 'READY') {
      this.drawBanner(`STAGE ${this.levelData.stageNumber}`, 'GET READY!');
    } else if (this.state === 'STAGE_CLEAR') {
      this.drawStageClearOverlay();
    } else if (this.state === 'GAME_OVER') {
      this.drawBanner('GAME OVER', 'VOLVIENDO AL MAPA...');
    } else if (this.state === 'PAUSED') {
      this.drawBanner('PAUSED', 'TAP PAUSE TO RESUME');
    }

    // Execute Final Godot WebGL2 Shader Pass (xBR HD + PointLight2D + Bloom + ACES Tonemap)
    if (this.gfxEngine && this.gfxEngine.mode !== 2) {
      this.gfxEngine.renderWebGLPass();
    }
  }

  drawStageBackground() {
    // Background designs removed per user request to maintain clean classic arcade contrast
  }

  drawHUD() {
    this.ctx.fillStyle = '#fcfcfc';
    this.ctx.font = '7px "Press Start 2P", monospace';

    // 1UP Score (Left)
    this.ctx.fillStyle = '#e40058';
    this.ctx.textAlign = 'left';
    this.ctx.fillText('1UP', 10, 11);
    this.ctx.fillStyle = '#fcfcfc';
    this.ctx.fillText(this.score.toString().padStart(6, '0'), 10, 22);

    // Current Stage / Level (Center - only shown in non-boss stages)
    const stageNum = (this.levelData && this.levelData.stageNumber) ? this.levelData.stageNumber : (this.stageIndex + 1);
    if (!this.kiloburnerBoss) {
      this.ctx.fillStyle = '#fcb400'; // Arcade gold
      this.ctx.textAlign = 'center';
      this.ctx.fillText('STAGE', 120, 11);
      this.ctx.fillStyle = '#00f0ff'; // Retro cyan
      this.ctx.fillText(stageNum.toString().padStart(2, '0'), 120, 22);
    }

    if (this.devMode && !this.kiloburnerBoss) {
      this.ctx.fillStyle = '#00e436';
      this.ctx.font = '6px "Press Start 2P", monospace';
      this.ctx.fillText('[DEV]', 120, 34);
      this.ctx.font = '7px "Press Start 2P", monospace';
    }

    // High Score (Right)
    this.ctx.fillStyle = '#e40058';
    this.ctx.textAlign = 'right';
    this.ctx.fillText('HIGH', 230, 11);
    this.ctx.fillStyle = '#fcfcfc';
    this.ctx.fillText(this.highScore.toString().padStart(6, '0'), 230, 22);

    // Pepper shaker icons remaining (in standard levels)
    if (!this.kiloburnerBoss) {
      const pepperSpr = window.spriteManager.get('pepper_icon');
      if (pepperSpr && this.player) {
        for (let i = 0; i < this.player.peppers; i++) {
          this.ctx.drawImage(pepperSpr, 14 + i * 11, 33, 10, 10);
        }
      }
    }

    // Lives icons remaining
    const lifeSpr = window.spriteManager.get('player_walk1');
    if (lifeSpr && this.player) {
      if (this.player.lives <= 4) {
        for (let i = 0; i < this.player.lives; i++) {
          this.ctx.drawImage(lifeSpr, 180 + i * 12, 31, 11, 11);
        }
      } else {
        this.ctx.drawImage(lifeSpr, 178, 31, 12, 12);
        this.ctx.fillStyle = '#fcfcfc';
        this.ctx.font = '7px "Press Start 2P", monospace';
        this.ctx.textAlign = 'left';
        this.ctx.fillText(`x${this.player.lives}`, 194, 40);
      }
    }

    // Boss Health Bar in HUD (when on a Boss stage)
    if (this.boss && !this.boss.isDead && this.boss.drawHUDHealthBar) {
      this.boss.drawHUDHealthBar(this.ctx);
    }
  }

  // =========================================================================
  // STAGE 3: CYBER-FURNACE ARENA (EL COLOSO KILOBURNER)
  // Dynamic 2500px High-Density Industrial Architecture & Animated Hazards
  // =========================================================================
  drawCyberFurnaceBossArena(camX, nowAnimTime) {
    const ctx = this.ctx;
    const fullW = (this.levelData && this.levelData.width) ? this.levelData.width : 2500;
    const viewL = Math.max(0, camX - 40);
    const viewR = Math.min(fullW, camX + 280);
    const t = (nowAnimTime || performance.now()) * 0.001;

    ctx.save();

    // 1. Tiled High-Resolution Cyber-Furnace Backdrop
    const bg3 = window.spriteManager ? window.spriteManager.sprites.bg_stage_3 : null;
    if (bg3) {
      for (let bx = 0; bx < fullW; bx += 360) {
        if (bx + 360 < viewL || bx > viewR) continue;
        ctx.drawImage(bg3, bx, 0, 360, 320);
      }
    }

    // 2. Heavy Industrial Ceiling Gantry & Trolley Rail Track (y: 0 to 28)
    ctx.fillStyle = '#0f172a'; // Deep carbon steel backing
    ctx.fillRect(viewL, 0, viewR - viewL, 26);

    // Gantry top flange
    ctx.fillStyle = '#334155';
    ctx.fillRect(viewL, 0, viewR - viewL, 6);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(viewL, 5, viewR - viewL, 1);

    // Diagonal yellow/black hazard chevron stripes along the gantry beam
    ctx.save();
    ctx.beginPath();
    ctx.rect(viewL, 6, viewR - viewL, 14);
    ctx.clip();
    const stripeW = 16;
    const startStripe = Math.floor(viewL / stripeW) * stripeW - stripeW;
    for (let sx = startStripe; sx < viewR + stripeW; sx += stripeW * 2) {
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.moveTo(sx, 6);
      ctx.lineTo(sx + 10, 6);
      ctx.lineTo(sx + 22, 20);
      ctx.lineTo(sx + 12, 20);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Gantry lower flange & trolley guide rail
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(viewL, 20, viewR - viewL, 6);
    ctx.fillStyle = '#475569';
    ctx.fillRect(viewL, 20, viewR - viewL, 1);
    ctx.fillStyle = '#94a3b8';
    ctx.fillRect(viewL, 25, viewR - viewL, 1);

    // Flashing Industrial Emergency Warning Strobe Lights on Gantry every 120px
    const strobeSpacing = 120;
    const startStrobe = Math.floor(viewL / strobeSpacing) * strobeSpacing;
    for (let stX = startStrobe; stX < viewR + strobeSpacing; stX += strobeSpacing) {
      const isRed = Math.floor(stX / strobeSpacing) % 2 === 0;
      const flashSpeed = isRed ? 4.0 : 3.0;
      const flash = (Math.sin(t * flashSpeed + stX * 0.05) > 0.2);

      // Light housing bracket
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(stX - 4, 18, 8, 8);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1;
      ctx.strokeRect(stX - 4, 18, 8, 8);

      // Warning dome lens
      const lensColor = isRed ? (flash ? '#ef4444' : '#7f1d1d') : (flash ? '#f59e0b' : '#78350f');
      ctx.fillStyle = lensColor;
      ctx.fillRect(stX - 3, 20, 6, 5);

      // Halo flash aura
      if (flash) {
        ctx.fillStyle = isRed ? 'rgba(239, 68, 68, 0.35)' : 'rgba(245, 158, 11, 0.35)';
        ctx.fillRect(stX - 8, 15, 16, 14);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(stX - 1, 21, 2, 2);
      }
    }

    // 3. Structural Heavy Truss Lattice Pillars supporting platforms
    if (this.levelData && this.levelData.floors) {
      for (const f of this.levelData.floors) {
        if (f.y === 200) {
          // Mid platform: support pillars down to y = 288
          const legs = [f.x1 + 6, f.x2 - 14];
          for (const lx of legs) {
            if (lx + 10 < viewL || lx > viewR) continue;
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(lx, 206, 8, 82);
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(lx, 206, 8, 82);
            // Internal cross-braces
            ctx.lineWidth = 1;
            for (let ty = 206; ty + 16 <= 288; ty += 16) {
              ctx.beginPath();
              ctx.moveTo(lx, ty);
              ctx.lineTo(lx + 8, ty + 16);
              ctx.moveTo(lx + 8, ty);
              ctx.lineTo(lx, ty + 16);
              ctx.stroke();
            }
          }
        } else if (f.y === 120) {
          // High platform: support truss down to y = 200
          const lx = Math.round((f.x1 + f.x2) / 2 - 4);
          if (lx + 10 >= viewL && lx <= viewR) {
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(lx, 126, 8, 74);
            ctx.strokeStyle = '#334155';
            ctx.lineWidth = 1.2;
            ctx.strokeRect(lx, 126, 8, 74);
          }
        }
      }
    }

    // 4. Molten Cheese / Thermal Slag Vats & Drainage Pipes every ~270px
    const pipePoints = [220, 490, 760, 1030, 1300, 1570, 1840, 2110, 2380];
    for (const px of pipePoints) {
      if (px + 30 < viewL || px - 30 > viewR) continue;

      // Pipe descending from ceiling gantry
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(px - 5, 26, 10, 42);
      ctx.fillStyle = '#334155';
      ctx.fillRect(px - 3, 26, 3, 42);
      // Flange connector
      ctx.fillStyle = '#475569';
      ctx.fillRect(px - 7, 58, 14, 4);

      // Curved drainage spout
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(px - 4, 68, 8, 6);

      // Continuous dripping molten stream
      const dropTime = (t * 1.5 + px * 0.1) % 1;
      const dropY = 74 + dropTime * 120; // drops down toward mid platform / floor

      // Drip stream
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(px - 1, 74, 2, Math.min(18, dropY - 74));

      // Falling molten globule
      ctx.fillStyle = dropTime > 0.8 ? '#fef08a' : '#facc15';
      ctx.fillRect(px - 2, Math.round(dropY), 4, 4);

      // Splash embers when near impact
      if (dropTime > 0.92) {
        ctx.fillStyle = '#f97316';
        ctx.fillRect(px - 5, Math.round(dropY) - 1, 2, 2);
        ctx.fillRect(px + 4, Math.round(dropY) - 1, 2, 2);
      }
    }

    // 5. High-Pressure Steam Relief Vents on Platform Edges
    const ventPoints = [180, 440, 710, 980, 1250, 1510, 1780, 2050, 2320];
    for (const vx of ventPoints) {
      if (vx + 35 < viewL || vx - 35 > viewR) continue;
      const vy = 196; // platform level

      // Steam valve fitting
      ctx.fillStyle = '#475569';
      ctx.fillRect(vx - 3, vy - 4, 6, 6);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(vx - 2, vy - 5, 4, 2);

      // Periodic steam release burst
      const steamPhase = (t * 2.2 + vx * 0.08) % 1;
      if (steamPhase < 0.45) {
        const steamProgress = steamPhase / 0.45;
        const steamLen = steamProgress * 28;
        const steamH = 4 + steamProgress * 12;
        const alpha = Math.max(0, 1 - steamProgress);

        ctx.save();
        ctx.globalAlpha = alpha * 0.65;
        ctx.fillStyle = '#f1f5f9';
        ctx.beginPath();
        ctx.arc(vx + steamLen * 0.8, vy - 6 - steamProgress * 10, steamH * 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // 6. Molten Lava Grate Sub-Floor with Boiling Magma Bubbles (y: 296 to 320)
    const lavaGrad = ctx.createLinearGradient(0, 296, 0, 320);
    lavaGrad.addColorStop(0, '#ef4444');
    lavaGrad.addColorStop(0.4, '#ea580c');
    lavaGrad.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = lavaGrad;
    ctx.fillRect(viewL, 296, viewR - viewL, 24);

    // Glowing core heat line
    const corePulse = 0.75 + Math.sin(t * 3.0) * 0.25;
    ctx.fillStyle = `rgba(254, 240, 138, ${corePulse.toFixed(2)})`;
    ctx.fillRect(viewL, 297, viewR - viewL, 2);

    // Boiling magma bubbles bursting along floor
    const bubbleSpacing = 48;
    const startBubble = Math.floor(viewL / bubbleSpacing) * bubbleSpacing;
    for (let bx = startBubble; bx < viewR + bubbleSpacing; bx += bubbleSpacing) {
      const bPhase = (t * 1.8 + bx * 0.2) % 1;
      const bX = bx + Math.sin(t * 2 + bx) * 6;
      const bY = 312 - bPhase * 14;
      const bSize = (bPhase < 0.8) ? (2 + bPhase * 3) : (5 - (bPhase - 0.8) * 15);

      if (bSize > 1) {
        ctx.fillStyle = (bPhase > 0.6) ? '#fef08a' : '#f97316';
        ctx.beginPath();
        ctx.arc(bX, bY, Math.max(1, bSize), 0, Math.PI * 2);
        ctx.fill();
      }

      // Rising thermal ember spark
      const sparkY = 305 - ((t * 40 + bx * 12) % 60);
      const sparkX = bx + Math.sin(sparkY * 0.1) * 8;
      ctx.fillStyle = Math.random() < 0.5 ? '#fef08a' : '#f97316';
      ctx.fillRect(Math.round(sparkX), Math.round(sparkY), 2, 2);
    }

    // Metal Diamond Security Catwalk Grate over the lava
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    for (let gx = Math.floor(viewL / 8) * 8; gx < viewR + 8; gx += 8) {
      ctx.fillRect(gx, 296, 2, 24);
    }
    for (let gy = 296; gy < 320; gy += 6) {
      ctx.fillRect(viewL, gy, viewR - viewL, 1.5);
    }

    // 7. Holographic Cyber HUD Terminals on Back Wall
    const holoSignPosts = [
      { x: 2320, title: 'KILOBURNER SECTOR 03', sub: '⚠ DANGER: CORE ACTIVE ⚠', color: '#ef4444' },
      { x: 1720, title: 'HIGH THERMAL RADIATION', sub: 'TEMPERATURE: 980°C', color: '#f59e0b' },
      { x: 1040, title: 'FURNACE VENTILATION', sub: 'PRESSURE: CRITICAL', color: '#00f0ff' },
      { x: 380,  title: 'EMERGENCY SHUTDOWN', sub: 'BLOWTORCH OVERRIDE', color: '#ef4444' }
    ];

    for (const h of holoSignPosts) {
      if (h.x + 90 < viewL || h.x - 90 > viewR) continue;
      const hy = 80;

      // Terminal bracket
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(h.x - 42, hy - 14, 84, 26);
      ctx.strokeStyle = h.color;
      ctx.lineWidth = 1;
      ctx.strokeRect(h.x - 42, hy - 14, 84, 26);

      // Scanline glass
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(h.x - 41, hy - 13, 82, 24);

      // Pulsing holo text
      const hPulse = 0.75 + Math.sin(t * 4.0 + h.x) * 0.25;
      ctx.save();
      ctx.globalAlpha = hPulse;
      ctx.font = 'bold 4.5px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = h.color;
      ctx.fillText(h.title, h.x, hy - 3);
      ctx.fillStyle = '#ffffff';
      ctx.font = '4px monospace';
      ctx.fillText(h.sub, h.x, hy + 6);
      ctx.restore();
    }

    ctx.restore();
  }

  drawPlatforms() {
    if (this.levelData && this.levelData.hideProceduralGeometry) return;
    const stageNum = (this.levelData && this.levelData.stageNumber) ? this.levelData.stageNumber : (this.stageIndex + 1);
    const theme = window.stageThemesManager ? window.stageThemesManager.getTheme(stageNum) : null;
    const platSpr = window.spriteManager.get('platform');
    const camX = this.cameraX || 0;
    const viewL = camX - 40;
    const viewR = camX + 280;

    for (const f of this.levelData.floors) {
      if (f.x2 < viewL || f.x1 > viewR) continue;
      if (f.type === 'diagonal') {
        this.drawDiagonalPlatform(f, theme || platSpr);
      } else if (f.type === 'elevator') {
        this.drawElevatorPlatform(f, theme || platSpr);
      } else if (f.type === 'swaying') {
        this.drawSwayingPlatform(f, theme || platSpr);
      } else if (f.type === 'swing') {
        this.drawSwingPlatform(f, theme || platSpr);
      } else {
        if (theme && window.stageThemesManager) {
          window.stageThemesManager.drawPlatform(this.ctx, f, theme);
        } else if (platSpr) {
          for (let x = f.x1; x < f.x2; x += 16) {
            const w = Math.min(16, f.x2 - x);
            this.ctx.drawImage(platSpr, 0, 0, w, 8, x, f.y + 14, w, 8);
          }
        }
      }
    }
  }

  drawDiagonalPlatform(f, themeOrSpr) {
    const stageNum = (this.levelData && this.levelData.stageNumber) ? this.levelData.stageNumber : (this.stageIndex + 1);
    const theme = window.stageThemesManager ? window.stageThemesManager.getTheme(stageNum) : null;
    const p = theme ? theme.platform : null;

    const steps = Math.max(3, Math.floor((f.x2 - f.x1) / 12));
    const dx = (f.x2 - f.x1) / steps;
    const dy = (f.y2 - f.y1) / steps;

    // Metallic truss girder rail under the ramp matching stage theme
    this.ctx.strokeStyle = p ? p.trimColor : '#b87820';
    this.ctx.lineWidth = 3;
    this.ctx.beginPath();
    this.ctx.moveTo(f.x1, f.y1 + 18);
    this.ctx.lineTo(f.x2, f.y2 + 18);
    this.ctx.stroke();

    this.ctx.strokeStyle = p ? p.highlightColor : '#f8b800';
    this.ctx.lineWidth = 1;
    this.ctx.beginPath();
    this.ctx.moveTo(f.x1, f.y1 + 16);
    this.ctx.lineTo(f.x2, f.y2 + 16);
    this.ctx.stroke();

    // Stepped platform segments
    for (let i = 0; i < steps; i++) {
      const sx = Math.round(f.x1 + i * dx);
      const sy = Math.round(f.y1 + i * dy);
      const sw = Math.round(dx + 2);

      if (theme && window.stageThemesManager) {
        window.stageThemesManager.drawPlatform(this.ctx, { x1: sx, x2: sx + sw, y: sy }, theme);
      } else {
        this.ctx.fillStyle = p ? p.topColor : '#00a844';
        this.ctx.fillRect(sx, sy + 14, sw, 8);
      }
    }

    // Safety edge studs
    this.ctx.fillStyle = p ? p.highlightColor : '#fce4a0';
    this.ctx.fillRect(f.x1 - 2, f.y1 + 13, 3, 10);
    this.ctx.fillRect(f.x2 - 1, f.y2 + 13, 3, 10);
  }

  drawElevatorPlatform(f, themeOrSpr) {
    const stageNum = (this.levelData && this.levelData.stageNumber) ? this.levelData.stageNumber : (this.stageIndex + 1);
    const theme = window.stageThemesManager ? window.stageThemesManager.getTheme(stageNum) : null;
    const p = theme ? theme.platform : null;

    // 1. Draw vertical cables & shaft rails
    this.ctx.strokeStyle = p ? p.trimColor : '#445566';
    this.ctx.lineWidth = 2;
    this.ctx.beginPath();
    this.ctx.moveTo(f.x1 + 6, f.minY + 6);
    this.ctx.lineTo(f.x1 + 6, f.maxY + 22);
    this.ctx.moveTo(f.x2 - 6, f.minY + 6);
    this.ctx.lineTo(f.x2 - 6, f.maxY + 22);
    this.ctx.stroke();

    // 2. Draw pulley cogs at top
    this.ctx.fillStyle = p ? p.highlightColor : '#f8b800';
    this.ctx.fillRect(f.x1 + 4, f.minY + 2, 5, 5);
    this.ctx.fillRect(f.x2 - 8, f.minY + 2, 5, 5);

    // 3. Draw themed elevator platform
    const w = f.x2 - f.x1;
    if (theme && window.stageThemesManager) {
      window.stageThemesManager.drawPlatform(this.ctx, f, theme);
    } else {
      this.ctx.fillStyle = p ? p.bodyColor : '#203048';
      this.ctx.fillRect(f.x1, f.y + 14, w, 8);
    }

    // Flashing safety signal lamp on elevator
    const pulse = Math.floor(Date.now() / 250) % 2 === 0;
    this.ctx.fillStyle = pulse ? '#00e436' : '#fc5454';
    this.ctx.fillRect(f.x1 + Math.floor(w / 2) - 2, f.y + 16, 4, 4);

    // Side brackets
    this.ctx.fillStyle = p ? p.trimColor : '#83769c';
    this.ctx.fillRect(f.x1, f.y + 11, 4, 11);
    this.ctx.fillRect(f.x2 - 4, f.y + 11, 4, 11);
  }

  drawSwayingPlatform(f, themeOrSpr) {
    const stageNum = (this.levelData && this.levelData.stageNumber) ? this.levelData.stageNumber : (this.stageIndex + 1);
    const theme = window.stageThemesManager ? window.stageThemesManager.getTheme(stageNum) : null;
    const p = theme ? theme.platform : null;

    // 1. Draw sliding guide track behind platform
    const railX1 = (f.baseX1 || f.x1) - (f.range || 35);
    const railX2 = (f.baseX2 || f.x2) + (f.range || 35);
    this.ctx.strokeStyle = p ? p.trimColor : '#556677';
    this.ctx.lineWidth = 3;
    this.ctx.beginPath();
    this.ctx.moveTo(railX1, f.y + 18);
    this.ctx.lineTo(railX2, f.y + 18);
    this.ctx.stroke();

    // Track end bumpers
    this.ctx.fillStyle = p ? p.highlightColor : '#d82800';
    this.ctx.fillRect(railX1 - 2, f.y + 15, 3, 7);
    this.ctx.fillRect(railX2 - 1, f.y + 15, 3, 7);

    // 2. Platform body
    if (theme && window.stageThemesManager) {
      window.stageThemesManager.drawPlatform(this.ctx, f, theme);
    } else {
      this.ctx.fillStyle = p ? p.topColor : '#00a844';
      this.ctx.fillRect(f.x1, f.y + 14, f.x2 - f.x1, 8);
    }

    // Hazard accents on borders
    this.ctx.fillStyle = p ? p.highlightColor : '#fcb400';
    this.ctx.fillRect(f.x1, f.y + 14, 3, 8);
    this.ctx.fillRect(f.x2 - 3, f.y + 14, 3, 8);
  }

  drawSwingPlatform(f, themeOrSpr) {
    const stageNum = (this.levelData && this.levelData.stageNumber) ? this.levelData.stageNumber : (this.stageIndex + 1);
    const theme = window.stageThemesManager ? window.stageThemesManager.getTheme(stageNum) : null;
    const p = theme ? theme.platform : null;

    // 1. Pivot ring
    this.ctx.fillStyle = p ? p.highlightColor : '#fcb400';
    this.ctx.beginPath();
    this.ctx.arc(f.pivotX, f.pivotY, 3, 0, Math.PI * 2);
    this.ctx.fill();

    // 2. Tension chains / ropes to both ends of the platform
    const leftAnchorX = f.x1 + 4;
    const rightAnchorX = f.x2 - 4;
    const anchorY = f.y + 15;

    this.ctx.strokeStyle = p ? p.trimColor : '#a08050';
    this.ctx.lineWidth = 1.5;
    this.ctx.beginPath();
    this.ctx.moveTo(f.pivotX - 2, f.pivotY);
    this.ctx.lineTo(leftAnchorX, anchorY);
    this.ctx.moveTo(f.pivotX + 2, f.pivotY);
    this.ctx.lineTo(rightAnchorX, anchorY);
    this.ctx.stroke();

    // 3. Platform body
    if (theme && window.stageThemesManager) {
      window.stageThemesManager.drawPlatform(this.ctx, f, theme);
    } else {
      this.ctx.fillStyle = p ? p.bodyColor : '#8b5a2b';
      this.ctx.fillRect(f.x1, f.y + 14, f.x2 - f.x1, 8);
    }

    // Metallic ring fittings on ends
    this.ctx.fillStyle = p ? p.highlightColor : '#fcb400';
    this.ctx.fillRect(leftAnchorX - 2, anchorY - 2, 4, 4);
    this.ctx.fillRect(rightAnchorX - 2, anchorY - 2, 4, 4);
  }

  drawLadders() {
    if (this.levelData && this.levelData.hideProceduralGeometry) return;
    const stageNum = (this.levelData && this.levelData.stageNumber) ? this.levelData.stageNumber : (this.stageIndex + 1);
    const theme = window.stageThemesManager ? window.stageThemesManager.getTheme(stageNum) : null;
    const ladderSpr = window.spriteManager.get('ladder');
    const camX = this.cameraX || 0;
    const viewL = camX - 24;
    const viewR = camX + 264;

    for (const l of this.levelData.ladders) {
      if (l.x + 16 < viewL || l.x > viewR) continue;
      if (theme && window.stageThemesManager) {
        window.stageThemesManager.drawLadder(this.ctx, l, theme);
      } else if (ladderSpr) {
        for (let y = l.y1 + 4; y < l.y2 + 14; y += 16) {
          const h = Math.min(16, l.y2 + 14 - y);
          this.ctx.drawImage(ladderSpr, 0, 0, 16, h, l.x, y, 16, h);
        }
      }
    }
  }

  drawPlates() {
    const stageNum = (this.levelData && this.levelData.stageNumber) ? this.levelData.stageNumber : (this.stageIndex + 1);
    const theme = window.stageThemesManager ? window.stageThemesManager.getTheme(stageNum) : null;
    const plateSpr = window.spriteManager.get('plate');
    const camX = this.cameraX || 0;
    const viewL = camX - 40;
    const viewR = camX + 280;

    for (const p of this.levelData.plates) {
      if (p.x + 40 < viewL || p.x > viewR) continue;
      if (theme && window.stageThemesManager) {
        window.stageThemesManager.drawPlate(this.ctx, p, theme);
      } else if (plateSpr) {
        this.ctx.drawImage(plateSpr, p.x, p.y + 14);
      }
    }
  }

  drawBanner(line1, line2) {
    this.ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
    this.ctx.fillRect(20, 120, 200, 60);

    this.ctx.strokeStyle = '#fcb400';
    this.ctx.lineWidth = 2;
    this.ctx.strokeRect(20, 120, 200, 60);

    this.ctx.fillStyle = '#fcb400';
    this.ctx.font = '10px "Press Start 2P", monospace';
    this.ctx.textAlign = 'center';
    this.ctx.fillText(line1, 120, 144);

    this.ctx.fillStyle = '#fcfcfc';
    this.ctx.font = '7px "Press Start 2P", monospace';
    this.ctx.fillText(line2, 120, 164);
    this.ctx.textAlign = 'left';
  }

  drawTitleScreen() {
    this.ctx.textAlign = 'center';

    const coverImg = window.spriteManager.get('title_cover');
    if (coverImg && (coverImg.complete || coverImg.naturalWidth > 0)) {
      // 1. Draw Official Cover Illustration
      // Canvas is 240x320. Cover is 387x392.
      // Positioned cleanly from y = 14 to y = 256
      this.ctx.drawImage(coverImg, 0, 14, 240, 242);

      // Subtle top vignette gradient for title contrast
      const topGrad = this.ctx.createLinearGradient(0, 0, 0, 36);
      topGrad.addColorStop(0, 'rgba(5, 5, 8, 0.92)');
      topGrad.addColorStop(1, 'rgba(5, 5, 8, 0.0)');
      this.ctx.fillStyle = topGrad;
      this.ctx.fillRect(0, 0, 240, 36);

      // Subtle bottom gradient for drawer contrast
      const botGrad = this.ctx.createLinearGradient(0, 226, 0, 254);
      botGrad.addColorStop(0, 'rgba(5, 5, 8, 0.0)');
      botGrad.addColorStop(1, 'rgba(5, 5, 8, 0.95)');
      this.ctx.fillStyle = botGrad;
      this.ctx.fillRect(0, 226, 240, 28);

      // 2. Retro Title Header
      this.ctx.fillStyle = '#000000';
      this.ctx.font = '14px "Press Start 2P", monospace';
      this.ctx.fillText('CHEF PANIC', 121, 23);
      this.ctx.fillStyle = '#fcb400';
      this.ctx.fillText('CHEF PANIC', 120, 22);

      if (this.devMode) {
        this.ctx.fillStyle = '#00e436';
        this.ctx.font = '6px "Press Start 2P", monospace';
        this.ctx.fillText('🛠️ MODO DEV: 15 NIVELES', 120, 32);
      }

      // 3. Bottom Action Drawer
      this.ctx.fillStyle = '#080612';
      this.ctx.fillRect(0, 252, 240, 68);
      this.ctx.strokeStyle = '#00f0ff';
      this.ctx.lineWidth = 1;
      this.ctx.beginPath();
      this.ctx.moveTo(0, 252);
      this.ctx.lineTo(240, 252);
      this.ctx.stroke();

      // Pulsing Play Button
      const pulse = Math.floor(Date.now() / 380) % 2 === 0;
      this.ctx.fillStyle = pulse ? '#e40058' : '#c80045';
      this.ctx.beginPath();
      if (this.ctx.roundRect) {
        this.ctx.roundRect(32, 258, 176, 22, 4);
      } else {
        this.ctx.rect(32, 258, 176, 22);
      }
      this.ctx.fill();
      this.ctx.strokeStyle = pulse ? '#ffe870' : '#fcb400';
      this.ctx.lineWidth = 1;
      this.ctx.stroke();

      this.ctx.fillStyle = '#ffffff';
      this.ctx.font = '9px "Press Start 2P", monospace';
      this.ctx.fillText('▶ TAP TO PLAY', 120, 273);

      // Map Button Prompt
      this.ctx.fillStyle = '#00f0ff';
      this.ctx.font = '7px "Press Start 2P", monospace';
      this.ctx.fillText('🗺️ MAPA DE NIVELES', 120, 292);

      // Top Score
      this.ctx.fillStyle = '#747474';
      this.ctx.font = '6px "Press Start 2P", monospace';
      this.ctx.fillText(`TOP SCORE: ${this.highScore.toString().padStart(6, '0')}`, 120, 308);

    } else {
      // Fallback if image is still loading
      this.ctx.fillStyle = '#e40058';
      this.ctx.font = '16px "Press Start 2P", monospace';
      this.ctx.fillText('CHEF', 120, 60);
      this.ctx.fillStyle = '#fcb400';
      this.ctx.fillText('PANIC', 120, 84);

      this.ctx.fillStyle = '#00a8fc';
      this.ctx.font = '7px "Press Start 2P", monospace';
      this.ctx.fillText('RETRO ARCADE ADVENTURE', 120, 104);

      if (Math.floor(Date.now() / 450) % 2 === 0) {
        this.ctx.fillStyle = '#fce4a0';
        this.ctx.font = '9px "Press Start 2P", monospace';
        this.ctx.fillText('TAP TO PLAY', 120, 248);
      }
      this.ctx.fillStyle = '#00f0ff';
      this.ctx.font = '7px "Press Start 2P", monospace';
      this.ctx.fillText('🗺️ MAPA DE NIVELES', 120, 268);
      this.ctx.fillStyle = '#747474';
      this.ctx.font = '6px "Press Start 2P", monospace';
      this.ctx.fillText(`TOP SCORE: ${this.highScore.toString().padStart(6, '0')}`, 120, 288);
    }

    this.ctx.textAlign = 'left';
  }

  drawStars(ctx, stars, x, y, size = 16, spacing = 18) {
    const sprFull = window.spriteManager.get('star_full');
    const sprHalf = window.spriteManager.get('star_half');
    const sprEmpty = window.spriteManager.get('star_empty');

    for (let i = 0; i < 3; i++) {
      const starX = x + i * spacing;
      let sprite = sprEmpty;
      if (stars >= i + 1) {
        sprite = sprFull;
      } else if (stars >= i + 0.5) {
        sprite = sprHalf;
      }
      if (sprite) {
        ctx.drawImage(sprite, starX, y, size, size);
      }
    }
  }

  drawStageClearOverlay() {
    const stageNum = (this.levelData && this.levelData.stageNumber) ? this.levelData.stageNumber : (this.stageIndex + 1);

    this.ctx.fillStyle = 'rgba(5, 5, 12, 0.90)';
    this.ctx.fillRect(16, 36, 208, 248);

    this.ctx.strokeStyle = '#fcb400';
    this.ctx.lineWidth = 2;
    this.ctx.strokeRect(16, 36, 208, 248);

    this.ctx.textAlign = 'center';

    // Title
    this.ctx.fillStyle = '#00f0ff';
    this.ctx.font = '10px "Press Start 2P", monospace';
    this.ctx.fillText(`NIVEL ${stageNum} SUPERADO!`, 120, 62);

    this.ctx.fillStyle = '#fcb400';
    this.ctx.font = '7px "Press Start 2P", monospace';
    const stageName = (this.levelData && this.levelData.name) ? this.levelData.name : 'COCINA';
    this.ctx.fillText(stageName, 120, 78);

    // Big Stars Display
    const stars = this.stageEarnedStars || 1;
    const startX = 120 - (3 * 26) / 2 + 3;
    this.drawStars(this.ctx, stars, startX, 90, 20, 26);

    this.ctx.fillStyle = '#fcfcfc';
    this.ctx.font = '7px "Press Start 2P", monospace';
    this.ctx.fillText(`CALIFICACIÓN: ${stars} ★`, 120, 126);

    // Breakdown Table
    this.ctx.textAlign = 'left';
    this.ctx.font = '6px "Press Start 2P", monospace';

    // Level Clear
    this.ctx.fillStyle = '#00ff88';
    this.ctx.fillText('• SUPERAR NIVEL: 1★ OBTENIDA', 26, 148);

    // Items 1-3
    if (this.stageBonusItemsCollected === 3) {
      this.ctx.fillStyle = '#00ff88';
      this.ctx.fillText('• 3 ÍTEMS: 2★ ALCANZADAS!', 26, 164);
    } else if (this.stageBonusItemsCollected > 0) {
      this.ctx.fillStyle = '#fcb400';
      this.ctx.fillText(`• ${this.stageBonusItemsCollected}/3 ÍTEMS: 1.5★ OBTENIDAS`, 26, 164);
    } else {
      this.ctx.fillStyle = '#777777';
      this.ctx.fillText('• 0/3 ÍTEMS: (0★ ADICIONALES)', 26, 164);
    }

    // Extra life item
    if (this.stageLifeItemCollected) {
      this.ctx.fillStyle = '#00ff88';
      this.ctx.fillText('• VIDA EXTRA ÍTEM: 3★ TOTAL!', 26, 180);
    } else {
      this.ctx.fillStyle = '#777777';
      this.ctx.fillText('• VIDA EXTRA: NO OBTENIDA', 26, 180);
    }

    // Score & Coins
    this.ctx.fillStyle = '#fcb400';
    this.ctx.fillText(`• PUNTOS: ${this.score} (+${this.stageEarnedCoins || 25} MON.)`, 26, 198);

    // Action Buttons: Next Level & Level Select (MAP)
    if (window.mobileScreensManager) {
      window.mobileScreensManager.drawButton(this.ctx, 32, 212, 176, 26, '▶ SIGUIENTE NIVEL', '#059669', '#6ee7b7', '#ffffff', 6.5);
      window.mobileScreensManager.drawButton(this.ctx, 32, 244, 176, 26, '🗺️ SELECCIÓN DE NIVEL', '#1e293b', '#38bdf8', '#f8fafc', 6);
    } else {
      this.ctx.textAlign = 'center';
      if (Math.floor(Date.now() / 400) % 2 === 0) {
        this.ctx.fillStyle = '#00ff88';
        this.ctx.font = '7px "Press Start 2P", monospace';
        this.ctx.fillText('[ JUMP / TAP ] SIGUIENTE', 120, 234);
      }
      this.ctx.fillStyle = '#00f0ff';
      this.ctx.font = '6px "Press Start 2P", monospace';
      this.ctx.fillText('[ PEPPER ] VER MAPA', 120, 254);
    }
  }

  drawMapScreen() {
    const ctx = this.ctx;
    const now = Date.now();
    ctx.fillStyle = '#240d14';
    ctx.fillRect(0, 0, 240, 320);

    const unlocked = this.getUnlockedLevel();
    const scores = JSON.parse(localStorage.getItem('burgerpanic_level_scores') || '{}');
    const scrollY = Math.round(this.mapScrollY);

    ctx.save();
    ctx.translate(0, -scrollY);

    // 1. Culinary Biomes Gradient (1100px tall world matching Burger Panic's warm arcade palette)
    const bgGrad = ctx.createLinearGradient(0, 0, 0, 1100);
    bgGrad.addColorStop(0.00, '#1e0b36'); // Banquete Imperial (Purpura real)
    bgGrad.addColorStop(0.22, '#3b153d'); // Comedor Cosmico / Wok
    bgGrad.addColorStop(0.42, '#133a4f'); // Heladeria / Alta Mar
    bgGrad.addColorStop(0.60, '#5a1e16'); // Horno & Asador (Brasa)
    bgGrad.addColorStop(0.78, '#4a2314'); // Bistro & Cafeteria (Caramelo tostado)
    bgGrad.addColorStop(1.00, '#381118'); // Cocina Clasica Diner (Burdeos calido)
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 240, 1100);

    // Subtle Diner / Kitchen Checkerboard Tile Overlay
    const tileSize = 20;
    ctx.fillStyle = 'rgba(255, 232, 195, 0.038)';
    for (let ty = 0; ty < 1100; ty += tileSize) {
      const rowOffset = ((ty / tileSize) % 2) * tileSize;
      for (let tx = rowOffset; tx < 240; tx += tileSize * 2) {
        ctx.fillRect(tx, ty, tileSize, tileSize);
      }
    }

    // Soft Warm Ambient Spotlights along the zones
    const zoneGlows = [
      { x: 120, y: 900, r: 120, color: 'rgba(251, 146, 60, 0.14)' },
      { x: 60,  y: 650, r: 110, color: 'rgba(251, 191, 36, 0.12)' },
      { x: 185, y: 450, r: 110, color: 'rgba(239, 68, 68, 0.13)' },
      { x: 80,  y: 280, r: 105, color: 'rgba(56, 189, 248, 0.12)' },
      { x: 120, y: 95,  r: 120, color: 'rgba(244, 114, 182, 0.13)' }
    ];
    for (const g of zoneGlows) {
      const rg = ctx.createRadialGradient(g.x, g.y, 4, g.x, g.y, g.r);
      rg.addColorStop(0, g.color);
      rg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(g.x, g.y, g.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Side Diner Awning Stripes / Decorative Borders
    for (let y = 0; y < 1100; y += 24) {
      ctx.fillStyle = (y / 24) % 2 === 0 ? 'rgba(220, 38, 38, 0.28)' : 'rgba(254, 243, 199, 0.18)';
      ctx.fillRect(0, y, 5, 24);
      ctx.fillRect(235, y, 5, 24);
    }

    // Warm Floating Sparks / Steam Motes
    for (let sy = 25; sy < 1075; sy += 34) {
      const sx = ((sy * 47) % 204) + 18;
      const pulse = (Math.sin(now / 420 + sy) + 1) * 0.7 + 0.8;
      ctx.fillStyle = sy > 450 ? 'rgba(253, 224, 71, 0.35)' : 'rgba(255, 255, 255, 0.35)';
      ctx.fillRect(sx, sy, pulse, pulse);
    }

    // Decorative Culinary Plates with Real Game Ingredient Sprites
    const foodProps = [
      { x: 192, y: 905, spr: 'bun_top' },
      { x: 42,  y: 805, spr: 'cheese' },
      { x: 42,  y: 725, spr: 'tomato' },
      { x: 198, y: 635, spr: 'lettuce' },
      { x: 192, y: 545, spr: 'patty' },
      { x: 42,  y: 445, spr: 'bun_top' },
      { x: 196, y: 335, spr: 'cheese' },
      { x: 192, y: 235, spr: 'tomato' },
      { x: 44,  y: 165, spr: 'lettuce' },
      { x: 196, y: 75,  spr: 'bun_bottom' }
    ];
    for (const fp of foodProps) {
      ctx.beginPath();
      ctx.ellipse(fp.x, fp.y + 3, 21, 9, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(fp.x, fp.y, 20, 8, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(254, 243, 199, 0.14)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.28)';
      ctx.lineWidth = 1;
      ctx.stroke();

      const spr = this.spriteManager ? this.spriteManager.get(fp.spr) : null;
      if (spr) {
        ctx.drawImage(spr, Math.round(fp.x - 16), Math.round(fp.y - 5), 32, 8);
      }
    }

    // 2. Draw Golden Brioche & Cheddar Road Ribbons connecting nodes
    const nStart = this.mapNodes[0];
    if (nStart) {
      // Road shadow
      ctx.beginPath();
      ctx.moveTo(nStart.x, nStart.y);
      ctx.lineTo(nStart.x, nStart.y + 48);
      ctx.lineWidth = 15;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.lineCap = 'round';
      ctx.stroke();

      // Caramel crust border
      ctx.beginPath();
      ctx.moveTo(nStart.x, nStart.y);
      ctx.lineTo(nStart.x, nStart.y + 46);
      ctx.lineWidth = 13;
      ctx.strokeStyle = '#92400e';
      ctx.stroke();

      // Golden cheddar body
      ctx.lineWidth = 9;
      ctx.strokeStyle = '#fbbf24';
      ctx.stroke();

      // Sesame/cream center dashes
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#fef3c7';
      ctx.setLineDash([4, 6]);
      ctx.lineDashOffset = -(now / 60) % 10;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;

      // Diner-style Start Banner cleanly below the ribbon end
      const bx = nStart.x - 36;
      const by = nStart.y + 48;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(bx + 2, by + 2, 72, 18);
      ctx.fillStyle = '#5c141c';
      ctx.fillRect(bx, by, 72, 18);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx, by, 72, 18);
      ctx.fillStyle = '#fef3c7';
      ctx.font = 'bold 6.5px "Press Start 2P", monospace';
      ctx.textAlign = 'center';
      ctx.fillText('★ INICIO ★', nStart.x, by + 12);
    }

    for (let i = 0; i < this.mapNodes.length - 1; i++) {
      const n1 = this.mapNodes[i];
      const n2 = this.mapNodes[i + 1];
      const isSegmentUnlocked = n2.level <= unlocked;

      const steps = 16;
      const pts = [];
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const curveOffset = Math.sin(t * Math.PI) * 16 * (i % 2 === 0 ? 1 : -1);
        pts.push({
          x: n1.x + (n2.x - n1.x) * t + curveOffset,
          y: n1.y + (n2.y - n1.y) * t
        });
      }

      // Drop shadow under road
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y + 2);
      for (let p = 1; p < pts.length; p++) {
        ctx.lineTo(pts[p].x, pts[p].y + 2);
      }
      ctx.lineWidth = 14;
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();

      // Outer border (toasted bun vs dark cocoa)
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let p = 1; p < pts.length; p++) {
        ctx.lineTo(pts[p].x, pts[p].y);
      }
      ctx.lineWidth = 13;
      ctx.strokeStyle = isSegmentUnlocked ? '#92400e' : '#26141a';
      ctx.stroke();

      // Inner ribbon (cheddar gold vs warm slate)
      ctx.lineWidth = 9;
      ctx.strokeStyle = isSegmentUnlocked ? '#fbbf24' : '#4a323a';
      ctx.stroke();

      // Cream center dashes
      ctx.lineWidth = 2;
      ctx.strokeStyle = isSegmentUnlocked ? '#fef3c7' : '#785a64';
      ctx.setLineDash([4, 6]);
      if (isSegmentUnlocked) ctx.lineDashOffset = -(now / 60) % 10;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.lineDashOffset = 0;
    }

    // 3. Draw Level Nodes (Arcade Diner Medallions)
    for (let i = 0; i < this.mapNodes.length; i++) {
      const node = this.mapNodes[i];
      const isUnlocked = node.level <= unlocked;
      const isSelected = this.mapSelectedStage === node.level;
      const stars = this.getStageStars(node.level);

      // Warm glow behind selected node
      if (isSelected) {
        const selGlow = ctx.createRadialGradient(node.x, node.y, 8, node.x, node.y, 28);
        selGlow.addColorStop(0, 'rgba(253, 224, 71, 0.45)');
        selGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = selGlow;
        ctx.beginPath();
        ctx.arc(node.x, node.y, 28, 0, Math.PI * 2);
        ctx.fill();
      }

      // Node soft drop shadow
      ctx.beginPath();
      ctx.arc(node.x, node.y + 3, 17, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.fill();

      // Selected Ring (tight around medallion so it never clips stars or Chef)
      if (isSelected) {
        const pulse = 18.2 + Math.sin(now / 150) * 1.3;
        ctx.beginPath();
        ctx.arc(node.x, node.y, pulse, 0, Math.PI * 2);
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.stroke();
      }

      // Outer Cream / Metal Rim
      ctx.beginPath();
      ctx.arc(node.x, node.y, 16, 0, Math.PI * 2);
      ctx.fillStyle = isUnlocked
        ? (node.isBoss ? '#fca5a5' : (stars === 3 ? '#fef08a' : (stars > 0 ? '#a7f3d0' : '#fed7aa')))
        : '#3d2a31';
      ctx.fill();

      // Inner Candy Medallion
      const radGrad = ctx.createRadialGradient(node.x - 4, node.y - 5, 2, node.x, node.y, 14);
      if (isUnlocked) {
        if (node.isBoss) {
          radGrad.addColorStop(0, '#fca5a5');
          radGrad.addColorStop(0.5, '#dc2626');
          radGrad.addColorStop(1, '#7f1d1d');
        } else if (stars === 3) {
          radGrad.addColorStop(0, '#fef08a');
          radGrad.addColorStop(0.5, '#f59e0b');
          radGrad.addColorStop(1, '#b45309');
        } else if (stars > 0) {
          radGrad.addColorStop(0, '#6ee7b7');
          radGrad.addColorStop(0.5, '#10b981');
          radGrad.addColorStop(1, '#047857');
        } else {
          radGrad.addColorStop(0, '#fdba74');
          radGrad.addColorStop(0.5, '#f97316');
          radGrad.addColorStop(1, '#c2410c');
        }
      } else {
        radGrad.addColorStop(0, '#523b44');
        radGrad.addColorStop(1, '#26181e');
      }
      ctx.beginPath();
      ctx.arc(node.x, node.y, 13.8, 0, Math.PI * 2);
      ctx.fillStyle = radGrad;
      ctx.fill();

      // Glossy top crescent sheen
      ctx.beginPath();
      ctx.ellipse(node.x, node.y - 6, 7.5, 3, 0, 0, Math.PI * 2);
      ctx.fillStyle = isUnlocked ? 'rgba(255, 255, 255, 0.55)' : 'rgba(255, 255, 255, 0.16)';
      ctx.fill();

      // Level Number or Lock Icon
      ctx.textAlign = 'center';
      if (isUnlocked) {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.font = 'bold 9px "Press Start 2P", monospace';
        ctx.fillText(node.level.toString(), node.x + 1, node.y + 5);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(node.level.toString(), node.x, node.y + 4);

        // Dark pill backing so stars always pop cleanly
        ctx.fillStyle = 'rgba(20, 8, 12, 0.72)';
        if (ctx.roundRect) {
          ctx.beginPath();
          ctx.roundRect(node.x - 19, node.y + 18, 38, 12, 4);
          ctx.fill();
        } else {
          ctx.fillRect(node.x - 19, node.y + 18, 38, 12);
        }
        this.drawStars(ctx, stars, node.x - 17, node.y + 19, 10, 12);
      } else {
        ctx.fillStyle = '#cbd5e1';
        ctx.font = '8px "Press Start 2P", monospace';
        ctx.fillText('🔒', node.x, node.y + 3);
      }

      // Chef Avatar on Selected Level
      if (isSelected) {
        const bounce = Math.sin(now / 180) * 2;
        const idleBlink = Math.floor(now / 400) % 8 === 0;
        const atlasName = idleBlink ? 'detenido_2' : 'detenido_1';

        const info = window.spriteManager.getAtlasInfo(atlasName);
        const w = info ? info.w : 13;
        const h = info ? info.h : 28;
        const drawX = Math.round(node.x - w / 2);
        const drawY = Math.round(node.y - 15 - h + bounce);

        ctx.beginPath();
        ctx.ellipse(node.x, node.y - 14, 7, 2, 0, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.fill();

        const drawn = window.spriteManager.drawAtlas(ctx, atlasName, drawX, drawY, false);
        if (!drawn) {
          const chefSpr = window.spriteManager.get('player_walk1');
          if (chefSpr) {
            ctx.drawImage(chefSpr, node.x - 8, node.y - 33 + bounce, 16, 16);
          }
        }

        ctx.fillStyle = '#fde047';
        ctx.font = '7px "Press Start 2P", monospace';
        ctx.fillText('▼', node.x, drawY - 4);
      }
    }

    ctx.restore();

    // 4. Fixed Top Diner Header
    ctx.fillStyle = 'rgba(28, 11, 16, 0.94)';
    ctx.fillRect(0, 0, 240, 36);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(0, 34, 240, 1);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(0, 35, 240, 1.5);

    // Back pill button
    ctx.fillStyle = '#4c141d';
    if (ctx.roundRect) {
      ctx.beginPath();
      ctx.roundRect(6, 7, 74, 22, 6);
      ctx.fill();
    } else {
      ctx.fillRect(6, 7, 74, 22);
    }
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#fecdd3';
    ctx.font = '6.5px "Press Start 2P", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('◀ VOLVER', 12, 21);

    // Center title
    ctx.fillStyle = '#fef3c7';
    ctx.font = '7px "Press Start 2P", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('MAPA', 122, 21);

    // Total stars
    const totalStars = this.getTotalStars();
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(`★ ${totalStars.toFixed(1).replace('.0', '')}/45`, 232, 21);

    // 5. Fixed Bottom Action Drawer
    ctx.fillStyle = 'rgba(28, 11, 16, 0.96)';
    ctx.fillRect(0, 260, 240, 60);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(0, 260, 240, 1.5);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(0, 261.5, 240, 1);

    const selNode = this.mapNodes.find((n) => n.level === this.mapSelectedStage) || this.mapNodes[0];
    const isSelUnlocked = selNode.level <= unlocked;
    const availableStages = (this.levelMap && this.levelMap.levels) ? this.levelMap.levels.length : 16;
    const isImplemented = selNode.level <= availableStages;
    const selStars = this.getStageStars(selNode.level);
    const selScore = scores[selNode.level] || 0;

    // Stage Info
    ctx.textAlign = 'left';
    ctx.fillStyle = selNode.isBoss ? '#fca5a5' : '#fef3c7';
    ctx.font = '7px "Press Start 2P", monospace';
    const stagePrefix = selNode.isBoss ? '💥 JEFE' : `NIVEL ${selNode.level}`;
    ctx.fillText(`${stagePrefix}: ${selNode.name}`, 10, 278);

    if (isSelUnlocked) {
      if (isImplemented) {
        ctx.fillStyle = '#fbbf24';
        ctx.font = '6px "Press Start 2P", monospace';
        ctx.fillText(`RÉCORD: ${selScore.toString().padStart(6, '0')} | ${selStars}★`, 10, 296);

        // Glowing Lettuce-Emerald Arcade Play Pill
        const pulse = Math.floor(now / 350) % 2 === 0;
        ctx.fillStyle = pulse ? '#10b981' : '#059669';
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(162, 280, 68, 26, 8);
          ctx.fill();
        } else {
          ctx.fillRect(162, 280, 68, 26);
        }
        ctx.strokeStyle = '#a7f3d0';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px "Press Start 2P", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('JUGAR', 196, 297);
      } else {
        ctx.fillStyle = '#f59e0b';
        ctx.font = '6px "Press Start 2P", monospace';
        ctx.fillText('¡PRÓXIMAMENTE!', 10, 295);
      }
    } else {
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '6px "Press Start 2P", monospace';
      ctx.fillText('NIVEL BLOQUEADO', 10, 295);
      ctx.fillText(`🔒 Supera Nivel ${selNode.level - 1} para abrir`, 10, 308);
    }
  }

  startLoop() {
    const STEP_MS = 1000 / 60; // 16.667ms target (60 FPS)
    let lastTime = performance.now();
    let accumulator = 0;

    const loop = (timestamp) => {
      let dt = timestamp - lastTime;
      lastTime = timestamp;
      if (dt > 100) dt = STEP_MS;

      if (dt >= 14.0 && dt <= 19.5) {
        this.update();
        accumulator = 0;
      } else {
        accumulator += dt;
        let steps = 0;
        while (accumulator >= STEP_MS && steps < 3) {
          this.update();
          accumulator -= STEP_MS;
          steps++;
        }
      }

      this.draw();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

window.BurgerPanicGame = BurgerPanicGame;

window.addEventListener('DOMContentLoaded', () => {
  window.burgerPanicGame = new BurgerPanicGame();

  const canvas = document.getElementById('gameCanvas');

  function getCanvasCoords(canvas, e) {
    const rect = canvas.getBoundingClientRect();
    let clientX = e.clientX;
    let clientY = e.clientY;
    if (e.changedTouches && e.changedTouches.length > 0) {
      clientX = e.changedTouches[0].clientX;
      clientY = e.changedTouches[0].clientY;
    } else if (e.touches && e.touches.length > 0) {
      clientX = e.touches[0].clientX;
      clientY = e.touches[0].clientY;
    }

    const lockAngle = window.getPortraitLockAngle ? window.getPortraitLockAngle() : 0;
    if (lockAngle === -90) {
      return {
        x: ((rect.bottom - clientY) / Math.max(1, rect.height)) * 240,
        y: ((clientX - rect.left) / Math.max(1, rect.width)) * 320
      };
    } else if (lockAngle === 90) {
      return {
        x: ((clientY - rect.top) / Math.max(1, rect.height)) * 240,
        y: ((rect.right - clientX) / Math.max(1, rect.width)) * 320
      };
    }

    return {
      x: ((clientX - rect.left) / Math.max(1, rect.width)) * 240,
      y: ((clientY - rect.top) / Math.max(1, rect.height)) * 320
    };
  }

  let isTouchDragging = false;
  let dragStartY = 0;
  let dragStartScrollY = 0;
  let totalDragDist = 0;

  const handlePointerDown = (e) => {
    const game = window.burgerPanicGame;
    if (!game || game.state !== 'MAP') return;
    const coords = getCanvasCoords(canvas, e);
    isTouchDragging = true;
    dragStartY = coords.y;
    dragStartScrollY = game.mapScrollY;
    totalDragDist = 0;
  };

  const handlePointerMove = (e) => {
    const game = window.burgerPanicGame;
    if (!game || game.state !== 'MAP' || !isTouchDragging) return;
    const coords = getCanvasCoords(canvas, e);
    const dy = coords.y - dragStartY;
    totalDragDist += Math.abs(dy);
    if (totalDragDist > 3) {
      const maxScroll = 1100 - 320; // 780px
      game.mapTargetScrollY = Math.max(0, Math.min(dragStartScrollY - dy, maxScroll));
      game.mapScrollY = game.mapTargetScrollY;
    }
  };

  const handlePointerUp = () => {
    isTouchDragging = false;
  };

  canvas.addEventListener('mousedown', handlePointerDown);
  window.addEventListener('mousemove', handlePointerMove);
  window.addEventListener('mouseup', handlePointerUp);

  canvas.addEventListener('touchstart', handlePointerDown, { passive: true });
  window.addEventListener('touchmove', handlePointerMove, { passive: true });
  window.addEventListener('touchend', handlePointerUp, { passive: true });

  canvas.addEventListener('wheel', (e) => {
    const game = window.burgerPanicGame;
    if (!game || game.state !== 'MAP') return;
    e.preventDefault();
    const maxScroll = 1100 - 320;
    game.mapTargetScrollY = Math.max(0, Math.min(game.mapTargetScrollY + e.deltaY * 0.65, maxScroll));
  }, { passive: false });

  const handleCanvasInteraction = (e) => {
    if (window.soundManager) {
      window.soundManager.init();
      window.soundManager.resume();
    }

    const game = window.burgerPanicGame;
    if (!game) return;

    // Ignore taps if the user was actively dragging the map
    if (totalDragDist > 8) {
      return;
    }

    const coords = getCanvasCoords(canvas, e);

    if (window.mobileScreensManager && window.mobileScreensManager.handleTap(game, coords)) {
      return;
    }

    if (game.state === 'TITLE') {
      game.isInitialBoot = false;
      game.state = 'MENU';
    } else if (game.state === 'PAUSED') {
      game.togglePause();
    } else if (game.state === 'GAME_OVER') {
      const lostStage = (game.stageIndex || 0) + 1;
      game.saveCurrentStage(lostStage);
      game.openMap(lostStage);
    } else if (game.state === 'STAGE_CLEAR') {
      if (coords.y >= 242) {
        game.openMap();
      } else {
        game.advanceNextStage();
      }
    } else if (game.state === 'MAP') {
      const unlocked = game.getUnlockedLevel();
      const availableStages = (game.levelMap && game.levelMap.levels) ? game.levelMap.levels.length : 3;

      // 1. Top bar: [ ◀ VOLVER ] -> Main Menu (or resume if paused)
      if (coords.y <= 36) {
        game.isInitialBoot = false;
        game.state = (game.player && !game.player.isDead) ? 'PAUSED' : 'MENU';
        if (game.state === 'PAUSED') game.updatePauseButtonUI(true);
        return;
      }

      // 2. Bottom Drawer: [ JUGAR ]
      if (coords.y >= 264) {
        if (coords.x >= 150) {
          game.startStage(game.mapSelectedStage);
        }
        return;
      }

      // 3. Winding Map World Nodes
      const worldY = coords.y + game.mapScrollY;
      const worldX = coords.x;

      for (const node of game.mapNodes) {
        const dist = Math.hypot(node.x - worldX, node.y - worldY);
        if (dist < 22) {
          if (node.level <= unlocked) {
            if (game.mapSelectedStage === node.level && node.level <= availableStages) {
              game.startStage(node.level);
            } else {
              game.mapSelectedStage = node.level;
              game.saveCurrentStage(node.level);
              game.centerMapOnStage(node.level);
              if (window.soundManager) window.soundManager.playStep();
            }
          } else {
            game.mapSelectedStage = node.level;
            game.centerMapOnStage(node.level);
            if (window.soundManager) window.soundManager.playBlip();
          }
          break;
        }
      }
    }
  };

  canvas.addEventListener('click', handleCanvasInteraction);
  canvas.addEventListener('touchend', handleCanvasInteraction, { passive: true });

  // Map header button
  const mapBtn = document.getElementById('btn-map');
  if (mapBtn) {
    mapBtn.addEventListener('click', () => {
      if (window.burgerPanicGame.state === 'MAP') {
        if (window.burgerPanicGame.player && !window.burgerPanicGame.player.isDead) {
          window.burgerPanicGame.state = 'PLAYING';
        } else {
          window.burgerPanicGame.state = 'MENU';
        }
      } else {
        window.burgerPanicGame.openMap();
      }
    });
  }

  // Sound toggle button
  const soundBtn = document.getElementById('btn-sound');
  if (soundBtn) {
    soundBtn.addEventListener('click', () => {
      const isMuted = window.soundManager.toggleMute();
      soundBtn.textContent = isMuted ? '🔇' : '🔊';
    });
  }

  // Arcade Center Pause / Resume Button
  const pauseBtn = document.getElementById('btn-pause');
  if (pauseBtn) {
    pauseBtn.addEventListener('click', (e) => {
      e.preventDefault();
      if (window.burgerPanicGame) {
        window.burgerPanicGame.togglePause();
      }
    });
  }

  // Help Modal Toggle
  const helpBtn = document.getElementById('btn-help');
  const modal = document.getElementById('help-modal');
  const closeHelp = document.getElementById('btn-close-help');

  if (helpBtn && modal && closeHelp) {
    helpBtn.addEventListener('click', () => modal.classList.toggle('hidden'));
    closeHelp.addEventListener('click', () => modal.classList.add('hidden'));
  }

  // ----------------------------------------------------
  // DEVELOPER MODE & GRAPHICS ENGINE CONTROLS
  // ----------------------------------------------------
  const gfxBtn = document.getElementById('btn-gfx');
  if (gfxBtn) {
    gfxBtn.addEventListener('click', () => {
      if (window.burgerPanicGame && window.burgerPanicGame.gfxEngine) {
        const label = window.burgerPanicGame.gfxEngine.cycleGraphicsMode();
        window.burgerPanicGame.showDevToast(label);
      }
    });
  }

  const devBtn = document.getElementById('btn-dev');
  if (devBtn) {
    devBtn.addEventListener('click', () => {
      window.burgerPanicGame.toggleDevMode();
    });
  }

  const devStageSelect = document.getElementById('dev-stage-select');
  if (devStageSelect) {
    devStageSelect.addEventListener('change', (e) => {
      const stage = parseInt(e.target.value, 10);
      if (!isNaN(stage)) {
        window.burgerPanicGame.jumpToStage(stage);
      }
    });
  }

  const devPrevBtn = document.getElementById('dev-btn-prev');
  if (devPrevBtn) {
    devPrevBtn.addEventListener('click', () => {
      const current = (window.burgerPanicGame.stageIndex || 0) + 1;
      window.burgerPanicGame.jumpToStage(current - 1);
    });
  }

  const devNextBtn = document.getElementById('dev-btn-next');
  if (devNextBtn) {
    devNextBtn.addEventListener('click', () => {
      const current = (window.burgerPanicGame.stageIndex || 0) + 1;
      window.burgerPanicGame.jumpToStage(current + 1);
    });
  }

  const devPeppersBtn = document.getElementById('dev-btn-peppers');
  if (devPeppersBtn) {
    devPeppersBtn.addEventListener('click', () => {
      if (window.burgerPanicGame.player) {
        window.burgerPanicGame.player.peppers = 9;
        window.burgerPanicGame.updatePepperUI();
        window.burgerPanicGame.showDevToast('🧂 PIMIENTA RECARGADA: 9');
      }
    });
  }

  const devLivesBtn = document.getElementById('dev-btn-lives');
  if (devLivesBtn) {
    devLivesBtn.addEventListener('click', () => {
      if (window.burgerPanicGame.player) {
        window.burgerPanicGame.player.lives = 9;
        window.burgerPanicGame.showDevToast('❤️ VIDAS RECARGADAS: 9');
      }
    });
  }

  // Keyboard Shortcuts for Dev Mode & Inspection
  window.addEventListener('keydown', (e) => {
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;

    // Toggle Dev Mode with key 'D'
    if (e.key === 'd' || e.key === 'D') {
      window.burgerPanicGame.toggleDevMode();
      return;
    }

    if (window.burgerPanicGame.devMode) {
      if (e.key === ']' || e.key === 'PageDown' || e.key === '+' || e.key === 'n' || e.key === 'N') {
        const nextStage = ((window.burgerPanicGame.stageIndex || 0) + 1) + 1;
        window.burgerPanicGame.jumpToStage(nextStage);
      } else if (e.key === '[' || e.key === 'PageUp' || e.key === '-') {
        const prevStage = ((window.burgerPanicGame.stageIndex || 0) + 1) - 1;
        window.burgerPanicGame.jumpToStage(prevStage);
      } else if (e.key >= '1' && e.key <= '9') {
        window.burgerPanicGame.jumpToStage(parseInt(e.key, 10));
      } else if (e.key === '0') {
        window.burgerPanicGame.jumpToStage(10);
      } else if (e.key === 'l' || e.key === 'L') {
        if (window.burgerPanicGame.player) {
          window.burgerPanicGame.player.lives = 9;
          window.burgerPanicGame.showDevToast('❤️ VIDAS: 9');
        }
      } else if (e.key === 'k' || e.key === 'K') {
        if (window.burgerPanicGame.player) {
          window.burgerPanicGame.player.peppers = 9;
          window.burgerPanicGame.updatePepperUI();
          window.burgerPanicGame.showDevToast('🧂 PIMIENTA: 9');
        }
      }
    }
  });

  // Initial apply of dev mode UI state
  window.burgerPanicGame.applyDevModeUI();

  // Expose global dev helpers for console use
  window.game = window.burgerPanicGame;
  window.toggleDevMode = (force) => window.burgerPanicGame.toggleDevMode(force);
  window.unlockAllLevels = () => window.burgerPanicGame.toggleDevMode(true);
  window.jumpToStage = (n) => window.burgerPanicGame.jumpToStage(n);
});
