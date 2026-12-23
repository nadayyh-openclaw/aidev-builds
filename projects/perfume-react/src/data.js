export const products = [
  {
    id: 'velvet-ember',
    index: '01',
    name: 'VELVET EMBER',
    korean: '벨벳 엠버',
    family: 'Warm Amber',
    tagline: '잉걸불이 꺼지기 직전의 공기',
    description:
      '스모크 우드와 마다가스카르 바닐라가 감도는 따뜻한 앰버. 해가 진 뒤의 방처럼 깊고 부드럽게 피부에 남습니다.',
    price: '₩168,000',
    size: 'Eau de Parfum · 50ml',
    badge: 'BESTSELLER',
    longevity: '8–10 hours',
    sillage: 'Moderate — Intimate',
    cardNotes: '베르가못 · 스모크 우드 · 앰버',
    palette: {
      liquid: ['#d3925c', '#8f3f1f', '#37150d'],
      glow: 'rgba(211, 124, 66, 0.34)',
      accent: '#dca074',
    },
    notes: {
      top: [
        { ko: '베르가못', en: 'Bergamot' },
        { ko: '핑크 페퍼', en: 'Pink Pepper' },
        { ko: '카다멈', en: 'Cardamom' },
      ],
      heart: [
        { ko: '아이리스', en: 'Iris' },
        { ko: '스모크 우드', en: 'Smoked Wood' },
        { ko: '토바코 리프', en: 'Tobacco Leaf' },
      ],
      base: [
        { ko: '앰버', en: 'Amber' },
        { ko: '마다가스카르 바닐라', en: 'Madagascar Vanilla' },
        { ko: '벤조인', en: 'Benzoin' },
      ],
    },
  },
  {
    id: 'rose-noir',
    index: '02',
    name: 'ROSE NOIR',
    korean: '로즈 누아르',
    family: 'Floral Musk',
    tagline: '장미가 가장 어두워지는 순간',
    description:
      '다마스크 로즈의 풍성함에 핑크 페퍼의 날카로움과 화이트 머스크의 온기를 더한 플로럴. 우아하지만 결코 순종적이지 않습니다.',
    price: '₩178,000',
    size: 'Eau de Parfum · 50ml',
    badge: 'NEW',
    longevity: '7–9 hours',
    sillage: 'Moderate — Noticeable',
    cardNotes: '핑크 페퍼 · 다마스크 로즈 · 화이트 머스크',
    palette: {
      liquid: ['#d995a8', '#8e3f56', '#32121d'],
      glow: 'rgba(199, 99, 132, 0.30)',
      accent: '#e0a0b2',
    },
    notes: {
      top: [
        { ko: '핑크 페퍼', en: 'Pink Pepper' },
        { ko: '블랙커런트', en: 'Black Currant' },
        { ko: '레몬 제스트', en: 'Lemon Zest' },
      ],
      heart: [
        { ko: '다마스크 로즈', en: 'Damask Rose' },
        { ko: '피오니', en: 'Peony' },
        { ko: '바이올렛', en: 'Violet' },
      ],
      base: [
        { ko: '화이트 머스크', en: 'White Musk' },
        { ko: '캐시미어 우드', en: 'Cashmere Wood' },
        { ko: '앰브록스', en: 'Ambroxan' },
      ],
    },
  },
  {
    id: 'salt-cedar',
    index: '03',
    name: 'SALT & CEDAR',
    korean: '솔트 앤 시더',
    family: 'Woody Aromatic',
    tagline: '바다가 삼킨 숲의 가장자리',
    description:
      '소금기 어린 공기와 시더우드, 베티버가 만드는 깨끗하고 건조한 우디. 비 온 뒤의 해안 도로처럼 맑고 잔잔하게 이어집니다.',
    price: '₩162,000',
    size: 'Eau de Parfum · 50ml',
    badge: 'FRESH',
    longevity: '6–8 hours',
    sillage: 'Soft — Moderate',
    cardNotes: '씨 솔트 · 사이프러스 · 시더우드',
    palette: {
      liquid: ['#86b0a1', '#3c6b60', '#132824'],
      glow: 'rgba(87, 141, 125, 0.30)',
      accent: '#9fc8ba',
    },
    notes: {
      top: [
        { ko: '씨 솔트', en: 'Sea Salt' },
        { ko: '자몽', en: 'Grapefruit' },
        { ko: '주니퍼 베리', en: 'Juniper Berry' },
      ],
      heart: [
        { ko: '사이프러스', en: 'Cypress' },
        { ko: '세이지', en: 'Sage' },
        { ko: '오리스', en: 'Orris' },
      ],
      base: [
        { ko: '시더우드', en: 'Cedarwood' },
        { ko: '베티버', en: 'Vetiver' },
        { ko: '앰버그리스', en: 'Ambergris' },
      ],
    },
  },
];

export const tiers = [
  {
    key: 'top',
    label: 'TOP NOTES',
    ko: '탑 노트',
    time: '0 – 15 min',
    desc: '분사 직후 가장 먼저 퍼지는 인상. 가볍고 선명하게 시작해 다음 향을 이끕니다.',
  },
  {
    key: 'heart',
    label: 'HEART NOTES',
    ko: '하트 노트',
    time: '15 min – 2 hrs',
    desc: '퍼퓸의 중심이자 개성. 첫인상이 가라앉은 뒤 피부 온도와 만나 깊어집니다.',
  },
  {
    key: 'base',
    label: 'BASE NOTES',
    ko: '베이스 노트',
    time: '2 – 8 hrs',
    desc: '가장 오래 남는 잔향. 헤어와 옷깃에 은은하게 스며들어 하루의 끝까지 함께합니다.',
  },
];
