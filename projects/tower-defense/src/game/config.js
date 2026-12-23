// ---------------------------------------------------------------------------
// Field & economy
// ---------------------------------------------------------------------------
export const COLS = 15;
export const ROWS = 10;
export const CELL = 64;
export const WIDTH = COLS * CELL; // 960
export const HEIGHT = ROWS * CELL; // 640

export const START_GOLD = 280;
export const START_LIVES = 20;
export const TOTAL_WAVES = 10;
export const SELL_RATIO = 0.7;
export const MAX_TOWER_LEVEL = 3;

// Route in grid coordinates. First and last points sit just outside the field.
export const WAYPOINTS = [
  [-1, 4],
  [2, 4],
  [2, 2],
  [6, 2],
  [6, 7],
  [10, 7],
  [10, 4],
  [13, 4],
  [13, 1],
  [15, 1],
];

export const cellKey = (col, row) => `${col},${row}`;

export const PATH_CELLS = (() => {
  const set = new Set();
  for (let i = 0; i < WAYPOINTS.length - 1; i += 1) {
    const [c1, r1] = WAYPOINTS[i];
    const [c2, r2] = WAYPOINTS[i + 1];
    const dc = Math.sign(c2 - c1);
    const dr = Math.sign(r2 - r1);
    let c = c1;
    let r = r1;
    set.add(cellKey(c, r));
    while (c !== c2 || r !== r2) {
      c += dc;
      r += dr;
      set.add(cellKey(c, r));
    }
  }
  return set;
})();

const center = (n) => (n + 0.5) * CELL;

export const PATH_POINTS = WAYPOINTS.map(([c, r]) => ({ x: center(c), y: center(r) }));

export const PATH_SEGMENTS = (() => {
  const segments = [];
  let total = 0;
  for (let i = 0; i < PATH_POINTS.length - 1; i += 1) {
    const a = PATH_POINTS[i];
    const b = PATH_POINTS[i + 1];
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    segments.push({ a, b, start: total, length });
    total += length;
  }
  return { segments, total };
})();

export const PATH_LENGTH = PATH_SEGMENTS.total;

export function pointAtDistance(distance) {
  const d = Math.max(0, Math.min(distance, PATH_LENGTH));
  const { segments } = PATH_SEGMENTS;
  for (let i = 0; i < segments.length; i += 1) {
    const seg = segments[i];
    if (d <= seg.start + seg.length || i === segments.length - 1) {
      const t = seg.length === 0 ? 0 : (d - seg.start) / seg.length;
      return {
        x: seg.a.x + (seg.b.x - seg.a.x) * t,
        y: seg.a.y + (seg.b.y - seg.a.y) * t,
      };
    }
  }
  const last = PATH_POINTS[PATH_POINTS.length - 1];
  return { x: last.x, y: last.y };
}

// ---------------------------------------------------------------------------
// Towers
// ---------------------------------------------------------------------------
export const TOWER_ORDER = ['basic', 'sniper', 'cannon'];

export const TOWER_TYPES = {
  basic: {
    id: 'basic',
    name: '펄스 포탑',
    en: 'PULSE TURRET',
    role: '단일 연사',
    cost: 60,
    range: 120,
    damage: 13,
    fireRate: 1.45,
    projectileSpeed: 700,
    color: '#4fe3d0',
    glow: 'rgba(79, 227, 208, 0.32)',
    hotkey: '1',
    desc: '빠른 연사와 균형 잡힌 사거리. 초반 방어선의 기본입니다.',
  },
  sniper: {
    id: 'sniper',
    name: '레일 스나이퍼',
    en: 'RAIL SNIPER',
    role: '장거리 저격',
    cost: 110,
    range: 258,
    damage: 52,
    fireRate: 0.55,
    projectileSpeed: 0,
    color: '#a78bfa',
    glow: 'rgba(167, 139, 250, 0.32)',
    hotkey: '2',
    desc: '맵 절반을 커버하는 사거리로 가장 강한 적을 즉시 저격합니다.',
  },
  cannon: {
    id: 'cannon',
    name: '모탈 캐논',
    en: 'MORTAR CANNON',
    role: '광역 폭발',
    cost: 130,
    range: 136,
    damage: 30,
    fireRate: 0.58,
    splash: 64,
    projectileSpeed: 330,
    color: '#ff9a4d',
    glow: 'rgba(255, 154, 77, 0.32)',
    hotkey: '3',
    desc: '포탄이 떨어진 자리의 적들을 한꺼번에 휩쓸어 버립니다.',
  },
};

export const DAMAGE_MULT = [1, 1.5, 2.1];
export const RANGE_MULT = [1, 1.08, 1.18];
export const RATE_MULT = [1, 1.12, 1.26];
export const SPLASH_MULT = [1, 1.12, 1.25];
export const UPGRADE_COST_MULT = [0.8, 1.3];

// ---------------------------------------------------------------------------
// Enemies & waves
// ---------------------------------------------------------------------------
export const ENEMY_ORDER = ['scout', 'grunt', 'brute', 'boss'];

export const ENEMY_TYPES = {
  scout: {
    id: 'scout',
    name: '정찰병',
    hp: 38,
    speed: 96,
    reward: 7,
    radius: 11,
    leak: 1,
    color: '#7ee8d0',
    spawnDelay: 0.42,
  },
  grunt: {
    id: 'grunt',
    name: '보병',
    hp: 88,
    speed: 64,
    reward: 11,
    radius: 14,
    leak: 1,
    color: '#f0c96a',
    spawnDelay: 0.58,
  },
  brute: {
    id: 'brute',
    name: '중갑병',
    hp: 250,
    speed: 43,
    reward: 24,
    radius: 19,
    leak: 2,
    color: '#f07f62',
    spawnDelay: 0.85,
  },
  boss: {
    id: 'boss',
    name: '오버로드',
    hp: 780,
    speed: 35,
    reward: 110,
    radius: 25,
    leak: 4,
    color: '#c59bff',
    spawnDelay: 1.15,
  },
};

export const HP_SCALE = 1.16;
export const SPEED_SCALE = 0.012;

export const WAVES = {
  1: { title: '첫 접촉', groups: [['scout', 6], ['grunt', 4]] },
  2: { title: '야간 순찰', groups: [['scout', 8], ['grunt', 6]] },
  3: { title: '혼성 부대', groups: [['grunt', 8], ['scout', 8]] },
  4: { title: '중갑병 등장', groups: [['brute', 3], ['grunt', 8], ['scout', 4]] },
  5: { title: '오버로드 강림', groups: [['boss', 1], ['brute', 2], ['scout', 8], ['grunt', 6]] },
  6: { title: '물량 공세', groups: [['scout', 12], ['grunt', 10]] },
  7: { title: '강철의 행진', groups: [['brute', 5], ['scout', 10], ['grunt', 4]] },
  8: { title: '포위망', groups: [['grunt', 12], ['brute', 6], ['scout', 6]] },
  9: { title: '총공세', groups: [['scout', 16], ['grunt', 10], ['brute', 4]] },
  10: { title: '최후의 밤', groups: [['boss', 2], ['brute', 4], ['grunt', 8]] },
};

export function getWaveDef(wave) {
  return WAVES[wave] || WAVES[TOTAL_WAVES];
}

export function getWaveComposition(wave) {
  return getWaveDef(wave).groups.map(([type, count]) => ({ ...ENEMY_TYPES[type], type, count }));
}

export function getWaveSize(wave) {
  return getWaveDef(wave).groups.reduce((sum, [, count]) => sum + count, 0);
}

// Interleave the groups so each wave mixes enemy types instead of dumping them
// one type at a time. Order is deterministic.
export function buildWaveQueue(wave) {
  const { groups } = getWaveDef(wave);
  const max = Math.max(...groups.map(([, count]) => count));
  const queue = [];
  for (let i = 0; i < max; i += 1) {
    for (const [type, count] of groups) {
      if (i < count) queue.push(type);
    }
  }
  return queue;
}

export function getSpawnDelay(type, wave) {
  const base = ENEMY_TYPES[type]?.spawnDelay ?? 0.6;
  return base * Math.max(0.72, 1 - (wave - 1) * 0.025);
}

// Decorative background stars (deterministic, no Math.random at module load).
export const STARS = Array.from({ length: 44 }, (_, i) => ({
  x: (i * 197 + 53) % WIDTH,
  y: (i * 353 + 29) % HEIGHT,
  r: i % 5 === 0 ? 1.7 : i % 3 === 0 ? 1.2 : 0.9,
  alpha: 0.12 + ((i * 37) % 30) / 100,
}));

export function hexToRgba(hex, alpha) {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
}
