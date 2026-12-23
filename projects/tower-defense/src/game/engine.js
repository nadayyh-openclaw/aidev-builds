import {
  CELL,
  COLS,
  ROWS,
  WIDTH,
  HEIGHT,
  START_GOLD,
  START_LIVES,
  TOTAL_WAVES,
  SELL_RATIO,
  MAX_TOWER_LEVEL,
  PATH_CELLS,
  PATH_POINTS,
  PATH_LENGTH,
  STARS,
  TOWER_TYPES,
  ENEMY_TYPES,
  DAMAGE_MULT,
  RANGE_MULT,
  RATE_MULT,
  SPLASH_MULT,
  UPGRADE_COST_MULT,
  HP_SCALE,
  SPEED_SCALE,
  cellKey,
  pointAtDistance,
  getWaveDef,
  getWaveSize,
  buildWaveQueue,
  getSpawnDelay,
  hexToRgba,
} from './config.js';

const TAU = Math.PI * 2;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);

function angleDelta(from, to) {
  let diff = (to - from) % TAU;
  if (diff > Math.PI) diff -= TAU;
  if (diff < -Math.PI) diff += TAU;
  return diff;
}

function normalizeAngle(angle) {
  let a = angle % TAU;
  if (a > Math.PI) a -= TAU;
  if (a < -Math.PI) a += TAU;
  return a;
}

function traceRoundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function tracePolygon(ctx, sides, radius, rotation = 0) {
  ctx.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const a = rotation + (i / sides) * TAU;
    const px = Math.cos(a) * radius;
    const py = Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

export class TowerDefenseEngine {
  constructor() {
    this.reset();
  }

  reset() {
    this.gold = START_GOLD;
    this.lives = START_LIVES;
    this.wave = 1;
    this.phase = 'ready'; // ready | wave | won | lost
    this.paused = false;
    this.speed = 1;
    this.score = 0;
    this.kills = 0;

    this.towers = [];
    this.enemies = [];
    this.projectiles = [];
    this.particles = [];
    this.beams = [];
    this.blasts = [];
    this.texts = [];

    this.buildType = null;
    this.selectedTowerId = null;
    this.hover = { x: 0, y: 0, col: -1, row: -1, inside: false };

    this.nextId = 1;
    this.queue = [];
    this.spawned = 0;
    this.waveTotal = 0;
    this.spawnTimer = 0;

    this.time = 0;
    this.shake = 0;
    this.screenFlash = 0;
    this.message = '방어선을 구축하고 웨이브를 시작하세요';
    this.messageTimer = 4;
  }

  // -------------------------------------------------------------------------
  // UI / interaction API
  // -------------------------------------------------------------------------
  setMessage(text, duration = 2.2) {
    this.message = text;
    this.messageTimer = duration;
  }

  setBuildType(type) {
    if (this.phase === 'lost' || this.phase === 'won') return;
    if (type !== null && !TOWER_TYPES[type]) return;
    if (type === this.buildType) {
      this.buildType = null;
      return;
    }
    if (type) {
      const def = TOWER_TYPES[type];
      if (this.gold < def.cost) {
        this.setMessage('골드가 부족합니다');
        return;
      }
      this.buildType = type;
      this.selectedTowerId = null;
    } else {
      this.buildType = null;
    }
  }

  cancelSelection() {
    this.buildType = null;
    this.selectedTowerId = null;
  }

  getSelectedTower() {
    if (this.selectedTowerId === null) return null;
    return this.towers.find((tower) => tower.id === this.selectedTowerId) || null;
  }

  getTowerStats(tower) {
    const def = TOWER_TYPES[tower.type];
    const levelIndex = clamp(tower.level - 1, 0, MAX_TOWER_LEVEL - 1);
    return {
      damage: def.damage * DAMAGE_MULT[levelIndex],
      range: def.range * RANGE_MULT[levelIndex],
      fireRate: def.fireRate * RATE_MULT[levelIndex],
      splash: def.splash ? def.splash * SPLASH_MULT[levelIndex] : 0,
    };
  }

  getUpgradeCost(tower) {
    if (!tower || tower.level >= MAX_TOWER_LEVEL) return null;
    const def = TOWER_TYPES[tower.type];
    return Math.round((def.cost * UPGRADE_COST_MULT[tower.level - 1]) / 5) * 5;
  }

  towerAt(col, row) {
    return this.towers.find((tower) => tower.col === col && tower.row === row) || null;
  }

  canPlaceAt(col, row) {
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return false;
    if (PATH_CELLS.has(cellKey(col, row))) return false;
    if (this.towerAt(col, row)) return false;
    return true;
  }

  placeTower(col, row, type) {
    const def = TOWER_TYPES[type];
    if (!def) return false;
    if (!this.canPlaceAt(col, row)) {
      this.setMessage('이 타일에는 설치할 수 없습니다');
      return false;
    }
    if (this.gold < def.cost) {
      this.setMessage('골드가 부족합니다');
      return false;
    }

    const x = (col + 0.5) * CELL;
    const y = (row + 0.5) * CELL;
    const tower = {
      id: this.nextId,
      type,
      col,
      row,
      x,
      y,
      level: 1,
      cooldown: 0.15,
      angle: -Math.PI / 2,
      pulse: 1,
      invested: def.cost,
      kills: 0,
      shots: 0,
    };
    this.nextId += 1;
    this.gold -= def.cost;
    this.towers.push(tower);
    this.selectedTowerId = tower.id;
    this.buildType = null;
    this.pulseRing(x, y, def.color);
    this.addParticles(x, y, def.color, 10, 130, 0.45, 2.4);
    this.setMessage(`${def.name} 설치 완료`);
    return true;
  }

  upgradeSelected() {
    if (this.phase === 'lost' || this.phase === 'won') return;
    const tower = this.getSelectedTower();
    if (!tower) return;
    const def = TOWER_TYPES[tower.type];
    const cost = this.getUpgradeCost(tower);
    if (cost === null) {
      this.setMessage('이미 최대 레벨입니다');
      return;
    }
    if (this.gold < cost) {
      this.setMessage('업그레이드 골드가 부족합니다');
      return;
    }
    this.gold -= cost;
    tower.invested += cost;
    tower.level += 1;
    tower.pulse = 1;
    this.pulseRing(tower.x, tower.y, def.color);
    this.addParticles(tower.x, tower.y, def.color, 14, 150, 0.55, 2.6);
    this.setMessage(`${def.name} Lv.${tower.level} 강화 완료`);
  }

  sellSelected() {
    if (this.phase === 'lost' || this.phase === 'won') return;
    const tower = this.getSelectedTower();
    if (!tower) return;
    const def = TOWER_TYPES[tower.type];
    const refund = Math.round(tower.invested * SELL_RATIO);
    this.gold += refund;
    this.towers = this.towers.filter((item) => item.id !== tower.id);
    this.selectedTowerId = null;
    this.addParticles(tower.x, tower.y, '#ffd479', 10, 120, 0.45, 2.2);
    this.addText(tower.x, tower.y - 16, `+${refund} G`, '#ffd479', 0.9, 13);
    this.setMessage(`${def.name} 판매 · +${refund}G`);
  }

  startWave() {
    if (this.phase !== 'ready') return;
    this.queue = buildWaveQueue(this.wave);
    this.waveTotal = this.queue.length;
    this.spawned = 0;
    this.spawnTimer = 0.25;
    this.phase = 'wave';
    this.paused = false;
    this.setMessage(`웨이브 ${this.wave} 시작 — ${getWaveDef(this.wave).title}`);
  }

  togglePause() {
    if (this.phase !== 'wave') return;
    this.paused = !this.paused;
  }

  setSpeed(speed) {
    this.speed = speed === 2 ? 2 : 1;
  }

  setHover(x, y) {
    const inside = x >= 0 && x < WIDTH && y >= 0 && y < HEIGHT;
    this.hover = {
      x,
      y,
      inside,
      col: inside ? Math.floor(x / CELL) : -1,
      row: inside ? Math.floor(y / CELL) : -1,
    };
  }

  handleClick(x, y) {
    if (this.phase === 'lost' || this.phase === 'won') return;
    if (x < 0 || x >= WIDTH || y < 0 || y >= HEIGHT) return;
    const col = Math.floor(x / CELL);
    const row = Math.floor(y / CELL);

    if (this.buildType) {
      this.placeTower(col, row, this.buildType);
      return;
    }

    const tower = this.towerAt(col, row);
    this.selectedTowerId = tower ? tower.id : null;
  }

  getSnapshot() {
    const selected = this.getSelectedTower();
    let selectedTower = null;
    if (selected) {
      const def = TOWER_TYPES[selected.type];
      const stats = this.getTowerStats(selected);
      const upgradeCost = this.getUpgradeCost(selected);
      selectedTower = {
        id: selected.id,
        type: selected.type,
        name: def.name,
        en: def.en,
        role: def.role,
        color: def.color,
        level: selected.level,
        maxLevel: MAX_TOWER_LEVEL,
        damage: Math.round(stats.damage),
        range: Math.round(stats.range),
        fireRate: stats.fireRate,
        splash: stats.splash ? Math.round(stats.splash) : 0,
        kills: selected.kills,
        upgradeCost,
        sellValue: Math.round(selected.invested * SELL_RATIO),
        isMax: selected.level >= MAX_TOWER_LEVEL,
      };
    }

    const queued = Math.max(0, this.queue.length - this.spawned);
    const aliveCount = this.enemies.reduce((count, enemy) => count + (enemy.alive ? 1 : 0), 0);
    const waveSize = getWaveSize(this.wave);
    let enemiesLeft = 0;
    let progress = 0;

    if (this.phase === 'wave' || this.phase === 'lost') {
      enemiesLeft = aliveCount + queued;
      progress = this.waveTotal > 0 ? clamp(1 - enemiesLeft / this.waveTotal, 0, 1) : 0;
    } else if (this.phase === 'won') {
      enemiesLeft = 0;
      progress = 1;
    }

    return {
      gold: Math.floor(this.gold),
      lives: this.lives,
      maxLives: START_LIVES,
      wave: this.wave,
      totalWaves: TOTAL_WAVES,
      score: Math.floor(this.score),
      kills: this.kills,
      phase: this.phase,
      paused: this.paused,
      speed: this.speed,
      buildType: this.buildType,
      message: this.message,
      selectedTower,
      enemiesLeft,
      waveSize,
      progress,
      towerCount: this.towers.length,
    };
  }

  // -------------------------------------------------------------------------
  // Simulation
  // -------------------------------------------------------------------------
  update(dtRaw) {
    const dt = clamp(dtRaw, 0, 0.05);

    if (this.messageTimer > 0) {
      this.messageTimer -= dt;
      if (this.messageTimer <= 0) this.message = '';
    }
    this.shake = Math.max(0, this.shake - dt * 32);
    this.screenFlash = Math.max(0, this.screenFlash - dt * 2.8);

    if (this.phase === 'ready') {
      this.time += dt;
      this.updateTowerPulses(dt);
      this.updateVisuals(dt);
      return;
    }

    if (this.paused || this.phase === 'lost' || this.phase === 'won') return;

    let remaining = dt * this.speed;
    let guard = 0;
    while (remaining > 0.0001 && guard < 8 && this.phase !== 'lost' && this.phase !== 'won') {
      const step = Math.min(remaining, 0.034);
      this.step(step);
      remaining -= step;
      guard += 1;
    }
  }

  updateTowerPulses(dt) {
    for (const tower of this.towers) {
      tower.pulse = Math.max(0, tower.pulse - dt * 4.5);
    }
  }

  step(dt) {
    this.time += dt;

    if (this.phase === 'wave') this.updateSpawning(dt);
    this.updateEnemies(dt);
    this.updateTowers(dt);
    this.updateProjectiles(dt);
    this.updateVisuals(dt);
    this.enemies = this.enemies.filter((enemy) => enemy.alive);

    if (this.phase !== 'lost') this.checkWaveClear();
  }

  updateSpawning(dt) {
    if (this.spawned >= this.queue.length) return;
    this.spawnTimer -= dt;
    let guard = 0;
    while (this.spawnTimer <= 0 && this.spawned < this.queue.length && guard < 6) {
      const type = this.queue[this.spawned];
      this.spawnEnemy(type);
      this.spawned += 1;
      this.spawnTimer += getSpawnDelay(type, this.wave);
      guard += 1;
    }
  }

  spawnEnemy(type) {
    const base = ENEMY_TYPES[type];
    const hp = Math.round(base.hp * Math.pow(HP_SCALE, this.wave - 1));
    const start = pointAtDistance(0);
    this.enemies.push({
      id: this.nextId,
      type,
      hp,
      maxHp: hp,
      speed: base.speed * (1 + (this.wave - 1) * SPEED_SCALE),
      reward: Math.round(base.reward * (1 + (this.wave - 1) * 0.03)),
      radius: base.radius,
      leak: base.leak,
      color: base.color,
      dist: 0,
      x: start.x,
      y: start.y,
      heading: 0,
      hitFlash: 0,
      wobble: Math.random() * TAU,
      alive: true,
    });
    this.nextId += 1;
  }

  updateEnemies(dt) {
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      enemy.hitFlash = Math.max(0, enemy.hitFlash - dt * 5);
      enemy.wobble += dt * 7;
      enemy.dist += enemy.speed * dt;

      if (enemy.dist >= PATH_LENGTH) {
        enemy.alive = false;
        this.lives = Math.max(0, this.lives - enemy.leak);
        this.shake = Math.max(this.shake, 8);
        this.screenFlash = Math.max(this.screenFlash, enemy.type === 'boss' ? 1 : 0.75);
        this.addText(900, 68, `-${enemy.leak} LIFE`, '#ff6b7a', 1.05, 15);
        this.addParticles(944, 96, '#ff6b7a', 12, 160, 0.5, 2.6);
        if (this.lives <= 0) {
          this.phase = 'lost';
          this.paused = false;
          this.setMessage('방어선이 무너졌습니다', 4);
        }
        continue;
      }

      const pos = pointAtDistance(enemy.dist);
      const dx = pos.x - enemy.x;
      const dy = pos.y - enemy.y;
      if (Math.hypot(dx, dy) > 0.001) enemy.heading = Math.atan2(dy, dx);
      enemy.x = pos.x;
      enemy.y = pos.y;
    }
  }

  pickTarget(tower, range) {
    let best = null;
    let bestScore = -Infinity;
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const distance = Math.hypot(enemy.x - tower.x, enemy.y - tower.y);
      if (distance > range + enemy.radius * 0.5) continue;
      let score;
      if (tower.type === 'sniper') {
        score = enemy.hp * 10000 + enemy.dist;
      } else {
        score = enemy.dist + (enemy.type === 'boss' ? 36 : 0);
      }
      if (score > bestScore) {
        bestScore = score;
        best = enemy;
      }
    }
    return best;
  }

  getMuzzle(tower, distance) {
    return {
      x: tower.x + Math.cos(tower.angle) * distance,
      y: tower.y + Math.sin(tower.angle) * distance,
    };
  }

  updateTowers(dt) {
    for (const tower of this.towers) {
      tower.pulse = Math.max(0, tower.pulse - dt * 4.5);
      tower.cooldown = Math.max(0, tower.cooldown - dt);

      const def = TOWER_TYPES[tower.type];
      const stats = this.getTowerStats(tower);
      const target = this.pickTarget(tower, stats.range);
      if (!target) continue;

      const desired = Math.atan2(target.y - tower.y, target.x - tower.x);
      const diff = angleDelta(tower.angle, desired);
      const turnSpeed = tower.type === 'sniper' ? 24 : 9;
      const maxTurn = turnSpeed * dt;
      tower.angle = normalizeAngle(tower.angle + Math.sign(diff) * Math.min(Math.abs(diff), maxTurn));

      if (tower.cooldown > 0) continue;
      if (Math.abs(angleDelta(tower.angle, desired)) > 0.35) continue;

      tower.cooldown = 1 / stats.fireRate;
      tower.shots += 1;
      tower.pulse = 1;

      if (tower.type === 'basic') {
        const muzzle = this.getMuzzle(tower, 24);
        this.projectiles.push({
          type: 'bolt',
          x: muzzle.x,
          y: muzzle.y,
          tx: target.x,
          ty: target.y,
          targetId: target.id,
          towerId: tower.id,
          speed: def.projectileSpeed,
          damage: stats.damage,
          color: def.color,
          angle: tower.angle,
          alive: true,
        });
        this.addParticles(muzzle.x, muzzle.y, def.color, 2, 70, 0.22, 1.8);
      } else if (tower.type === 'sniper') {
        const muzzle = this.getMuzzle(tower, 38);
        this.beams.push({
          x1: muzzle.x,
          y1: muzzle.y,
          x2: target.x,
          y2: target.y,
          life: 0.16,
          maxLife: 0.16,
          color: def.color,
        });
        this.addParticles(target.x, target.y, def.color, 5, 130, 0.35, 2.2);
        this.damageEnemy(target, stats.damage, tower);
        this.shake = Math.max(this.shake, 0.8);
      } else {
        const muzzle = this.getMuzzle(tower, 28);
        this.projectiles.push({
          type: 'shell',
          x: muzzle.x,
          y: muzzle.y,
          tx: target.x,
          ty: target.y,
          targetId: target.id,
          towerId: tower.id,
          speed: def.projectileSpeed,
          damage: stats.damage,
          splash: stats.splash,
          color: def.color,
          angle: tower.angle,
          alive: true,
        });
        this.addParticles(muzzle.x, muzzle.y, '#ffd08a', 5, 90, 0.3, 2.2);
        this.shake = Math.max(this.shake, 1.2);
      }
    }
  }

  updateProjectiles(dt) {
    for (const projectile of this.projectiles) {
      if (!projectile.alive) continue;
      const target = this.enemies.find((enemy) => enemy.id === projectile.targetId && enemy.alive);

      if (projectile.type === 'bolt' && !target) {
        projectile.alive = false;
        continue;
      }
      if (target) {
        projectile.tx = target.x;
        projectile.ty = target.y;
      }

      const dx = projectile.tx - projectile.x;
      const dy = projectile.ty - projectile.y;
      const distance = Math.hypot(dx, dy);
      const step = projectile.speed * dt;
      if (distance > 0.001) projectile.angle = Math.atan2(dy, dx);

      const hitPadding = projectile.type === 'shell' ? 4 : 6;
      if (distance <= step + hitPadding) {
        projectile.x = projectile.tx;
        projectile.y = projectile.ty;

        if (projectile.type === 'bolt') {
          if (target && target.alive) {
            const tower = this.towers.find((item) => item.id === projectile.towerId);
            this.damageEnemy(target, projectile.damage, tower);
            this.addParticles(projectile.x, projectile.y, projectile.color, 3, 95, 0.28, 2);
          }
        } else {
          const tower = this.towers.find((item) => item.id === projectile.towerId);
          this.detonateShell(projectile, tower);
        }
        projectile.alive = false;
      } else {
        projectile.x += (dx / distance) * step;
        projectile.y += (dy / distance) * step;
      }
    }
    this.projectiles = this.projectiles.filter((projectile) => projectile.alive);
  }

  detonateShell(projectile, tower) {
    const { x, y, splash, damage, color } = projectile;
    this.blasts.push({ x, y, maxR: splash, life: 0.38, maxLife: 0.38, color });
    this.pulseRing(x, y, color);
    this.addParticles(x, y, '#ffd08a', 14, 190, 0.6, 2.8);
    this.shake = Math.max(this.shake, 3);

    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const distance = Math.hypot(enemy.x - x, enemy.y - y);
      if (distance > splash + enemy.radius * 0.35) continue;
      const falloff = distance <= splash * 0.6 ? 1 : 0.65;
      this.damageEnemy(enemy, damage * falloff, tower);
    }
  }

  damageEnemy(enemy, amount, tower) {
    if (!enemy.alive) return;
    enemy.hp -= amount;
    enemy.hitFlash = 1;
    if (enemy.hp <= 0) this.killEnemy(enemy, tower);
  }

  killEnemy(enemy, tower) {
    enemy.alive = false;
    enemy.hp = 0;
    this.gold += enemy.reward;
    this.score += enemy.reward * 10;
    this.kills += 1;
    if (tower) tower.kills += 1;

    if (enemy.type === 'boss') {
      this.addParticles(enemy.x, enemy.y, enemy.color, 26, 240, 0.8, 3.4);
      this.addParticles(enemy.x, enemy.y, '#ffd479', 14, 180, 0.65, 2.8);
      this.pulseRing(enemy.x, enemy.y, '#ffd479');
      this.shake = Math.max(this.shake, 10);
      this.screenFlash = Math.max(this.screenFlash, 0.45);
      this.addText(enemy.x, enemy.y - 26, `+${enemy.reward} G`, '#ffd479', 1.2, 17);
    } else {
      this.addParticles(enemy.x, enemy.y, enemy.color, 11, 155, 0.48, 2.5);
      this.addText(enemy.x, enemy.y - 12, `+${enemy.reward}`, '#ffd479', 0.8, 12);
    }

    if (this.texts.length > 40) this.texts.splice(0, this.texts.length - 40);
    if (this.particles.length > 420) this.particles.splice(0, this.particles.length - 420);
  }

  checkWaveClear() {
    if (this.phase !== 'wave') return;
    if (this.spawned < this.queue.length) return;
    if (this.enemies.length > 0) return;

    if (this.wave >= TOTAL_WAVES) {
      this.phase = 'won';
      this.paused = false;
      this.score += this.lives * 120 + 500;
      this.queue = [];
      this.projectiles = [];
      this.addParticles(944, 96, '#4fe3d0', 30, 240, 0.9, 3.2);
      this.addParticles(944, 96, '#ffd479', 20, 200, 0.8, 2.8);
      this.pulseRing(944, 96, '#4fe3d0');
      this.setMessage('모든 웨이브 방어 성공!', 4);
      return;
    }

    const cleared = this.wave;
    const bonus = 30 + cleared * 10;
    this.gold += bonus;
    this.score += 150;
    this.wave += 1;
    this.phase = 'ready';
    this.queue = [];
    this.spawned = 0;
    this.waveTotal = 0;
    this.paused = false;
    this.projectiles = [];
    this.setMessage(`웨이브 ${cleared} 클리어 · 보너스 +${bonus}G`, 2.8);
  }

  // -------------------------------------------------------------------------
  // Visual effects data
  // -------------------------------------------------------------------------
  pulseRing(x, y, color) {
    this.blasts.push({ x, y, maxR: 42, life: 0.42, maxLife: 0.42, color, thin: true });
  }

  addParticles(x, y, color, count, speed = 150, life = 0.5, size = 2.6) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * TAU;
      const velocity = speed * (0.35 + Math.random() * 0.75);
      const particleLife = life * (0.65 + Math.random() * 0.55);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * velocity,
        vy: Math.sin(angle) * velocity,
        life: particleLife,
        maxLife: particleLife,
        size: size * (0.65 + Math.random() * 0.65),
        color,
      });
    }
  }

  addText(x, y, text, color, life = 0.9, size = 13) {
    this.texts.push({ x, y, text, color, life, maxLife: life, size });
  }

  updateVisuals(dt) {
    const drag = Math.exp(-2.2 * dt);
    for (const particle of this.particles) {
      particle.life -= dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= drag;
      particle.vy *= drag;
    }
    this.particles = this.particles.filter((particle) => particle.life > 0);

    for (const beam of this.beams) beam.life -= dt;
    this.beams = this.beams.filter((beam) => beam.life > 0);

    for (const blast of this.blasts) blast.life -= dt;
    this.blasts = this.blasts.filter((blast) => blast.life > 0);

    for (const text of this.texts) {
      text.life -= dt;
      text.y -= 28 * dt;
    }
    this.texts = this.texts.filter((text) => text.life > 0);
  }

  // -------------------------------------------------------------------------
  // Rendering (all coordinates are in the fixed 960 x 640 logical space)
  // -------------------------------------------------------------------------
  render(ctx) {
    ctx.save();
    if (this.shake > 0.3) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
    }

    this.drawBackground(ctx);
    this.drawPath(ctx);
    this.drawSelectionRange(ctx);
    this.drawPlacement(ctx);
    this.drawTowers(ctx);
    this.drawBlasts(ctx);
    this.drawEnemies(ctx);
    this.drawProjectiles(ctx);
    this.drawBeams(ctx);
    this.drawParticles(ctx);
    this.drawTexts(ctx);

    ctx.restore();

    if (this.screenFlash > 0.01) {
      const vignette = ctx.createRadialGradient(
        WIDTH / 2,
        HEIGHT / 2,
        HEIGHT * 0.25,
        WIDTH / 2,
        HEIGHT / 2,
        WIDTH * 0.7
      );
      vignette.addColorStop(0, 'rgba(255, 70, 90, 0)');
      vignette.addColorStop(1, `rgba(255, 70, 90, ${this.screenFlash * 0.3})`);
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }
  }

  drawBackground(ctx) {
    const base = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT);
    base.addColorStop(0, '#07111f');
    base.addColorStop(0.55, '#081221');
    base.addColorStop(1, '#060b16');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    let glow = ctx.createRadialGradient(110, 70, 0, 110, 70, 360);
    glow.addColorStop(0, 'rgba(79, 227, 208, 0.09)');
    glow.addColorStop(1, 'rgba(79, 227, 208, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    glow = ctx.createRadialGradient(880, 610, 0, 880, 610, 390);
    glow.addColorStop(0, 'rgba(167, 139, 250, 0.11)');
    glow.addColorStop(1, 'rgba(167, 139, 250, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    // Distant stars
    for (const star of STARS) {
      ctx.fillStyle = `rgba(196, 224, 255, ${star.alpha})`;
      ctx.beginPath();
      ctx.arc(star.x, star.y, star.r, 0, TAU);
      ctx.fill();
    }

    // Fine grid
    ctx.strokeStyle = 'rgba(142, 177, 214, 0.055)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 0; c <= COLS; c += 1) {
      ctx.moveTo(c * CELL, 0);
      ctx.lineTo(c * CELL, HEIGHT);
    }
    for (let r = 0; r <= ROWS; r += 1) {
      ctx.moveTo(0, r * CELL);
      ctx.lineTo(WIDTH, r * CELL);
    }
    ctx.stroke();

    // Build pads (every non-path cell)
    for (let row = 0; row < ROWS; row += 1) {
      for (let col = 0; col < COLS; col += 1) {
        if (PATH_CELLS.has(cellKey(col, row))) continue;
        const x = col * CELL + 4;
        const y = row * CELL + 4;
        traceRoundRect(ctx, x, y, CELL - 8, CELL - 8, 9);
        ctx.fillStyle = 'rgba(141, 177, 216, 0.026)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(141, 177, 216, 0.075)';
        ctx.lineWidth = 1;
        ctx.stroke();

        const cx = col * CELL + CELL / 2;
        const cy = row * CELL + CELL / 2;
        ctx.fillStyle = 'rgba(141, 177, 216, 0.12)';
        ctx.fillRect(cx - 3, cy - 0.5, 6, 1);
        ctx.fillRect(cx - 0.5, cy - 3, 1, 6);
      }
    }

    // Subtle tactical watermarks
    ctx.save();
    ctx.font = '700 9px "Space Mono", monospace';
    ctx.fillStyle = 'rgba(142, 177, 214, 0.32)';
    ctx.textBaseline = 'alphabetic';
    ctx.textAlign = 'left';
    ctx.fillText('SECTOR 07 // DEFENSE GRID', 20, 25);
    ctx.textAlign = 'right';
    ctx.fillText('NIGHTWATCH OS v2.6', WIDTH - 20, HEIGHT - 15);
    ctx.restore();
  }

  tracePath(ctx) {
    ctx.beginPath();
    PATH_POINTS.forEach((point, index) => {
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
  }

  drawPath(ctx) {
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    this.tracePath(ctx);
    ctx.strokeStyle = 'rgba(79, 227, 208, 0.10)';
    ctx.lineWidth = 80;
    ctx.stroke();

    this.tracePath(ctx);
    ctx.strokeStyle = '#0a1626';
    ctx.lineWidth = 62;
    ctx.stroke();

    this.tracePath(ctx);
    ctx.strokeStyle = 'rgba(111, 171, 216, 0.28)';
    ctx.lineWidth = 54;
    ctx.stroke();

    this.tracePath(ctx);
    ctx.strokeStyle = '#122135';
    ctx.lineWidth = 50;
    ctx.stroke();

    this.tracePath(ctx);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
    ctx.lineWidth = 38;
    ctx.stroke();

    // Animated dashed guide
    this.tracePath(ctx);
    ctx.setLineDash([10, 16]);
    ctx.lineDashOffset = -this.time * 26;
    ctx.strokeStyle = 'rgba(111, 231, 216, 0.34)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.setLineDash([]);

    // Direction chevrons drifting along the lane
    const spacing = 148;
    const offset = (this.time * 28) % spacing;
    for (let d = offset + 34; d < PATH_LENGTH - 6; d += spacing) {
      const pos = pointAtDistance(d);
      const ahead = pointAtDistance(Math.min(d + 4, PATH_LENGTH));
      const angle = Math.atan2(ahead.y - pos.y, ahead.x - pos.x);
      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.rotate(angle);
      ctx.strokeStyle = 'rgba(124, 231, 218, 0.24)';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-5, -5);
      ctx.lineTo(2, 0);
      ctx.lineTo(-5, 5);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
    this.drawPortals(ctx);
  }

  drawPortals(ctx) {
    const pulse = (Math.sin(this.time * 3.2) + 1) / 2;

    // Entry gate (left)
    ctx.save();
    let g = ctx.createRadialGradient(16, 288, 0, 16, 288, 36);
    g.addColorStop(0, 'rgba(79, 227, 208, 0.3)');
    g.addColorStop(1, 'rgba(79, 227, 208, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(16, 288, 36, 0, TAU);
    ctx.fill();

    ctx.strokeStyle = hexToRgba('#4fe3d0', 0.55 + pulse * 0.35);
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(16, 288, 15 + pulse * 2.5, 0, TAU);
    ctx.stroke();

    ctx.fillStyle = hexToRgba('#bdf8ef', 0.85);
    ctx.beginPath();
    ctx.moveTo(11, 281);
    ctx.lineTo(23, 288);
    ctx.lineTo(11, 295);
    ctx.closePath();
    ctx.fill();

    ctx.font = '700 8px "Space Mono", monospace';
    ctx.fillStyle = 'rgba(160, 240, 230, 0.62)';
    ctx.textAlign = 'left';
    ctx.fillText('ENTRY', 14, 258);
    ctx.restore();

    // Core gate (right / top)
    ctx.save();
    g = ctx.createRadialGradient(942, 96, 0, 942, 96, 40);
    g.addColorStop(0, 'rgba(255, 107, 122, 0.32)');
    g.addColorStop(1, 'rgba(255, 107, 122, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(942, 96, 40, 0, TAU);
    ctx.fill();

    ctx.translate(942, 96);
    ctx.save();
    ctx.rotate(this.time * 0.9);
    tracePolygon(ctx, 4, 18 + pulse * 1.5, Math.PI / 4);
    ctx.strokeStyle = hexToRgba('#ff8f7a', 0.7);
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(0, 0, 11, 0, TAU);
    ctx.fillStyle = 'rgba(255, 107, 122, 0.28)';
    ctx.fill();
    ctx.strokeStyle = hexToRgba('#ffd0c4', 0.9);
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 4.5, 0, TAU);
    ctx.fillStyle = '#ffd9cf';
    ctx.fill();

    ctx.font = '700 8px "Space Mono", monospace';
    ctx.fillStyle = 'rgba(255, 176, 160, 0.7)';
    ctx.textAlign = 'center';
    ctx.fillText('CORE', 0, -30);
    ctx.restore();
  }

  drawRangeCircle(ctx, x, y, range, color, selected = false) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, range, 0, TAU);
    ctx.fillStyle = hexToRgba(color, selected ? 0.075 : 0.055);
    ctx.fill();

    ctx.setLineDash(selected ? [7, 7] : [3, 6]);
    ctx.lineDashOffset = selected ? -this.time * 18 : -this.time * 10;
    ctx.strokeStyle = hexToRgba(color, selected ? 0.7 : 0.45);
    ctx.lineWidth = selected ? 1.8 : 1.4;
    ctx.stroke();
    ctx.setLineDash([]);

    if (selected) {
      ctx.beginPath();
      ctx.arc(x, y, range - 5, 0, TAU);
      ctx.strokeStyle = hexToRgba(color, 0.14);
      ctx.lineWidth = 1;
      ctx.stroke();
    }
    ctx.restore();
  }

  drawSelectionRange(ctx) {
    if (this.buildType) return;
    const tower = this.getSelectedTower();
    if (!tower) return;
    const def = TOWER_TYPES[tower.type];
    const stats = this.getTowerStats(tower);
    this.drawRangeCircle(ctx, tower.x, tower.y, stats.range, def.color, true);
  }

  drawPlacement(ctx) {
    if (!this.buildType) return;
    const { col, row, inside } = this.hover;
    if (!inside || col < 0 || row < 0 || col >= COLS || row >= ROWS) return;

    const def = TOWER_TYPES[this.buildType];
    const affordable = this.gold >= def.cost;
    const valid = this.canPlaceAt(col, row) && affordable;
    const color = valid ? def.color : '#ff6b7a';
    const cx = (col + 0.5) * CELL;
    const cy = (row + 0.5) * CELL;

    ctx.save();
    this.drawRangeCircle(ctx, cx, cy, def.range, color, false);

    const x = col * CELL;
    const y = row * CELL;
    traceRoundRect(ctx, x + 3, y + 3, CELL - 6, CELL - 6, 10);
    ctx.fillStyle = valid ? 'rgba(79, 227, 208, 0.14)' : 'rgba(255, 107, 122, 0.18)';
    ctx.fill();
    ctx.setLineDash([7, 5]);
    ctx.strokeStyle = hexToRgba(color, 0.9);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.setLineDash([]);

    if (valid) {
      ctx.globalAlpha = 0.74;
      this.drawTowerSprite(ctx, def, cx, cy, -Math.PI / 2, 1, { ghost: true });
      ctx.globalAlpha = 1;
    } else {
      ctx.strokeStyle = 'rgba(255, 107, 122, 0.92)';
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x + 22, y + 22);
      ctx.lineTo(x + 42, y + 42);
      ctx.moveTo(x + 42, y + 22);
      ctx.lineTo(x + 22, y + 42);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawTowerSprite(ctx, def, x, y, angle, level, options = {}) {
    const pulse = options.pulse || 0;
    ctx.save();
    ctx.translate(x, y);
    const scale = 1 + pulse * 0.055;
    ctx.scale(scale, scale);

    if (!options.ghost) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.beginPath();
      ctx.ellipse(0, 13, 22, 8, 0, 0, TAU);
      ctx.fill();
    }

    if (def.id === 'basic') {
      ctx.beginPath();
      ctx.arc(0, 0, 21, 0, TAU);
      ctx.fillStyle = '#0b1826';
      ctx.fill();
      ctx.strokeStyle = hexToRgba(def.color, 0.62);
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, 15.5, 0, TAU);
      ctx.fillStyle = '#123042';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, 21, -Math.PI * 0.8, -Math.PI * 0.2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.save();
      ctx.rotate(angle);
      ctx.shadowColor = def.color;
      ctx.shadowBlur = pulse * 16;
      traceRoundRect(ctx, 2, -4, 28, 8, 4);
      ctx.fillStyle = '#8fded3';
      ctx.fill();
      ctx.strokeStyle = 'rgba(4, 12, 20, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      traceRoundRect(ctx, 24, -2.5, 6, 5, 2);
      ctx.fillStyle = '#e9fffb';
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, TAU);
      ctx.fillStyle = '#1b3d4f';
      ctx.fill();
      ctx.strokeStyle = hexToRgba(def.color, 0.9);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 3.6, 0, TAU);
      ctx.fillStyle = def.color;
      ctx.fill();
      ctx.restore();
    } else if (def.id === 'sniper') {
      tracePolygon(ctx, 8, 21, Math.PI / 8);
      ctx.fillStyle = '#111326';
      ctx.fill();
      ctx.strokeStyle = hexToRgba(def.color, 0.62);
      ctx.lineWidth = 1.8;
      ctx.stroke();

      tracePolygon(ctx, 8, 14.5, Math.PI / 8);
      ctx.fillStyle = '#1b1b38';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.save();
      ctx.rotate(angle);
      ctx.shadowColor = def.color;
      ctx.shadowBlur = pulse * 18;
      traceRoundRect(ctx, 3, -3, 39, 6, 2.5);
      ctx.fillStyle = '#d5c9ff';
      ctx.fill();
      ctx.strokeStyle = 'rgba(8, 8, 22, 0.5)';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      traceRoundRect(ctx, 35, -5, 8, 10, 2.5);
      ctx.fillStyle = def.color;
      ctx.fill();
      traceRoundRect(ctx, 7, -8.5, 13, 3.5, 1.7);
      ctx.fillStyle = hexToRgba(def.color, 0.75);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.beginPath();
      ctx.arc(0, 0, 8.5, 0, TAU);
      ctx.fillStyle = '#2b2656';
      ctx.fill();
      ctx.strokeStyle = hexToRgba(def.color, 0.9);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 3.2, 0, TAU);
      ctx.fillStyle = '#e4dcff';
      ctx.fill();
      ctx.restore();
    } else {
      tracePolygon(ctx, 6, 23, Math.PI / 6);
      ctx.fillStyle = '#1c150f';
      ctx.fill();
      ctx.strokeStyle = hexToRgba(def.color, 0.62);
      ctx.lineWidth = 1.8;
      ctx.stroke();

      tracePolygon(ctx, 6, 15.5, Math.PI / 6);
      ctx.fillStyle = '#2e2014';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.save();
      ctx.rotate(angle);
      ctx.shadowColor = def.color;
      ctx.shadowBlur = pulse * 16;
      traceRoundRect(ctx, -1, -7, 30, 14, 4.5);
      ctx.fillStyle = '#a5622f';
      ctx.fill();
      ctx.strokeStyle = 'rgba(20, 8, 2, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      traceRoundRect(ctx, 24, -9, 9, 18, 3);
      ctx.fillStyle = '#ffb066';
      ctx.fill();
      ctx.strokeStyle = 'rgba(20, 8, 2, 0.5)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      traceRoundRect(ctx, 29.5, -3.5, 3.5, 7, 1.5);
      ctx.fillStyle = '#2a1608';
      ctx.fill();
      traceRoundRect(ctx, 2, -5, 20, 3, 1.5);
      ctx.fillStyle = 'rgba(255, 224, 180, 0.35)';
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, TAU);
      ctx.fillStyle = '#3b2818';
      ctx.fill();
      ctx.strokeStyle = hexToRgba(def.color, 0.9);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, 3.8, 0, TAU);
      ctx.fillStyle = '#ffd08a';
      ctx.fill();
      ctx.restore();
    }

    if (!options.ghost) {
      for (let i = 0; i < MAX_TOWER_LEVEL; i += 1) {
        ctx.beginPath();
        ctx.arc((i - 1) * 8, 27.5, 2.1, 0, TAU);
        ctx.fillStyle = i < level ? def.color : 'rgba(255, 255, 255, 0.16)';
        ctx.fill();
      }
    }

    ctx.restore();
  }

  drawTowers(ctx) {
    for (const tower of this.towers) {
      const def = TOWER_TYPES[tower.type];
      const selected = tower.id === this.selectedTowerId && !this.buildType;

      if (selected) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(tower.x, tower.y, 30, 0, TAU);
        ctx.strokeStyle = hexToRgba(def.color, 0.85);
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 5]);
        ctx.lineDashOffset = -this.time * 22;
        ctx.stroke();
        ctx.restore();
      }

      this.drawTowerSprite(ctx, def, tower.x, tower.y, tower.angle, tower.level, {
        pulse: tower.pulse,
      });
    }
  }

  drawEnemies(ctx) {
    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const r = enemy.radius;
      const bob = enemy.type === 'scout' ? Math.sin(enemy.wobble) * 1.2 : 0;

      ctx.save();
      ctx.translate(enemy.x, enemy.y);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
      ctx.beginPath();
      ctx.ellipse(0, r * 0.82 + bob * 0.2, r, r * 0.42, 0, 0, TAU);
      ctx.fill();

      ctx.translate(0, bob);
      ctx.rotate(enemy.heading);
      const flash = enemy.hitFlash > 0.3;
      const body = flash ? '#fff6e6' : enemy.color;

      if (enemy.type === 'scout') {
        ctx.beginPath();
        ctx.moveTo(r * 1.45, 0);
        ctx.lineTo(-r * 0.15, -r * 0.95);
        ctx.lineTo(-r * 0.95, 0);
        ctx.lineTo(-r * 0.15, r * 0.95);
        ctx.closePath();
        ctx.fillStyle = body;
        ctx.fill();
        ctx.strokeStyle = 'rgba(4, 10, 18, 0.72)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(r * 0.65, 0);
        ctx.lineTo(-r * 0.2, -r * 0.35);
        ctx.lineTo(-r * 0.2, r * 0.35);
        ctx.closePath();
        ctx.fillStyle = 'rgba(5, 13, 22, 0.42)';
        ctx.fill();
      } else if (enemy.type === 'grunt') {
        tracePolygon(ctx, 6, r * 1.12, 0);
        ctx.fillStyle = body;
        ctx.fill();
        ctx.strokeStyle = 'rgba(4, 10, 18, 0.72)';
        ctx.lineWidth = 2;
        ctx.stroke();

        tracePolygon(ctx, 6, r * 0.62, Math.PI / 6);
        ctx.fillStyle = 'rgba(5, 13, 22, 0.36)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(r * 0.25, 0, r * 0.26, 0, TAU);
        ctx.fillStyle = flash ? '#ffd479' : 'rgba(11, 21, 35, 0.7)';
        ctx.fill();
      } else if (enemy.type === 'brute') {
        traceRoundRect(ctx, -r * 0.98, -r * 0.82, r * 1.96, r * 1.64, 5);
        ctx.fillStyle = body;
        ctx.fill();
        ctx.strokeStyle = 'rgba(4, 10, 18, 0.75)';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        ctx.fillStyle = 'rgba(6, 12, 22, 0.38)';
        ctx.fillRect(-r * 0.38, -r * 0.76, 4.5, r * 1.52);
        ctx.fillRect(r * 0.16, -r * 0.76, 4.5, r * 1.52);

        traceRoundRect(ctx, r * 0.42, -r * 0.42, r * 0.45, r * 0.84, 2.5);
        ctx.fillStyle = 'rgba(8, 14, 24, 0.55)';
        ctx.fill();
      } else {
        tracePolygon(ctx, 8, r * 1.1, Math.PI / 8);
        ctx.fillStyle = body;
        ctx.fill();
        ctx.strokeStyle = 'rgba(20, 8, 38, 0.8)';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([5, 6]);
        ctx.lineDashOffset = -this.time * 14;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.8, 0, TAU);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.beginPath();
        ctx.arc(0, 0, r * 0.46, 0, TAU);
        ctx.fillStyle = 'rgba(26, 10, 46, 0.65)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, r * 0.18, 0, TAU);
        ctx.fillStyle = flash ? '#ffffff' : '#f4e8ff';
        ctx.fill();
      }

      ctx.restore();

      const ratio = clamp(enemy.hp / enemy.maxHp, 0, 1);
      const showBar = ratio < 0.999 || enemy.type === 'boss';
      if (showBar) {
        const bw = enemy.type === 'boss' ? 48 : Math.max(26, r * 2.15);
        const bh = enemy.type === 'boss' ? 5 : 4;
        const bx = enemy.x - bw / 2;
        const by = enemy.y - r - (enemy.type === 'boss' ? 19 : 12) + bob;

        traceRoundRect(ctx, bx - 1, by - 1, bw + 2, bh + 2, 3);
        ctx.fillStyle = 'rgba(4, 8, 15, 0.78)';
        ctx.fill();

        const barColor = ratio > 0.5 ? '#6ee7b7' : ratio > 0.25 ? '#fbbf24' : '#ff6b7a';
        ctx.fillStyle = barColor;
        traceRoundRect(ctx, bx, by, Math.max(0.1, bw * ratio), bh, 2);
        ctx.fill();
      }
    }
  }

  drawBlasts(ctx) {
    for (const blast of this.blasts) {
      const progress = clamp(1 - blast.life / blast.maxLife, 0, 1);
      const eased = easeOutCubic(progress);
      const alpha = clamp(1 - progress, 0, 1);
      const startRadius = blast.thin ? 8 : 4;
      const radius = startRadius + (blast.maxR - startRadius) * eased;

      ctx.save();
      if (!blast.thin) {
        ctx.beginPath();
        ctx.arc(blast.x, blast.y, radius, 0, TAU);
        ctx.fillStyle = hexToRgba(blast.color, alpha * 0.13);
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(blast.x, blast.y, radius, 0, TAU);
      ctx.strokeStyle = hexToRgba(blast.color, alpha * 0.85);
      ctx.lineWidth = blast.thin ? 2 : 3.5 * alpha + 0.8;
      ctx.stroke();

      if (!blast.thin) {
        ctx.beginPath();
        ctx.arc(blast.x, blast.y, radius * 0.55, 0, TAU);
        ctx.strokeStyle = hexToRgba('#ffe2b0', alpha * 0.5);
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawProjectiles(ctx) {
    for (const projectile of this.projectiles) {
      if (!projectile.alive) continue;
      ctx.save();
      ctx.translate(projectile.x, projectile.y);
      ctx.rotate(projectile.angle || 0);

      if (projectile.type === 'bolt') {
        ctx.lineCap = 'round';
        ctx.shadowColor = projectile.color;
        ctx.shadowBlur = 12;
        ctx.strokeStyle = projectile.color;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-15, 0);
        ctx.lineTo(4, 0);
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-7, 0);
        ctx.lineTo(5, 0);
        ctx.stroke();
      } else {
        const trail = ctx.createLinearGradient(-24, 0, 0, 0);
        trail.addColorStop(0, 'rgba(255, 154, 77, 0)');
        trail.addColorStop(1, hexToRgba(projectile.color, 0.65));
        ctx.strokeStyle = trail;
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.lineTo(0, 0);
        ctx.stroke();

        ctx.shadowColor = projectile.color;
        ctx.shadowBlur = 16;
        ctx.beginPath();
        ctx.arc(0, 0, 5.5, 0, TAU);
        ctx.fillStyle = '#ff9a4d';
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = 'rgba(45, 18, 4, 0.8)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(-1, -1, 2, 0, TAU);
        ctx.fillStyle = '#fff0d0';
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawBeams(ctx) {
    for (const beam of this.beams) {
      const alpha = clamp(beam.life / beam.maxLife, 0, 1);
      ctx.save();
      ctx.lineCap = 'round';
      ctx.shadowColor = beam.color;
      ctx.shadowBlur = 18;
      ctx.strokeStyle = hexToRgba(beam.color, alpha);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(beam.x1, beam.y1);
      ctx.lineTo(beam.x2, beam.y2);
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = hexToRgba('#ffffff', alpha * 0.95);
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.moveTo(beam.x1, beam.y1);
      ctx.lineTo(beam.x2, beam.y2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawParticles(ctx) {
    for (const particle of this.particles) {
      const alpha = clamp(particle.life / particle.maxLife, 0, 1);
      ctx.fillStyle = hexToRgba(particle.color, alpha * 0.9);
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, Math.max(0.4, particle.size * (0.35 + 0.65 * alpha)), 0, TAU);
      ctx.fill();
    }
  }

  drawTexts(ctx) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (const text of this.texts) {
      const alpha = clamp((text.life / text.maxLife) * 1.6, 0, 1);
      ctx.globalAlpha = alpha;
      ctx.font = `700 ${text.size}px "Rajdhani", "Noto Sans KR", sans-serif`;
      ctx.strokeStyle = 'rgba(4, 9, 17, 0.9)';
      ctx.lineWidth = 3.5;
      ctx.strokeText(text.text, text.x, text.y);
      ctx.fillStyle = text.color;
      ctx.fillText(text.text, text.x, text.y);
    }
    ctx.restore();
  }
}
