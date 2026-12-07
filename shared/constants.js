export const RESOURCES = ['metal', 'energy', 'crystal'];

export const RESOURCE_INFO = {
  metal: {
    id: 'metal',
    name: 'Scrap Alloy',
    short: 'Alloy',
    color: '#d99b43',
    hex: 0xd99b43,
    icon: '⚙',
    desc: 'מתכת מבנית עיקרית לשלדות בסיסיות, שריון ומבנים רגילים.'
  },
  energy: {
    id: 'energy',
    name: 'Volt-Plasma',
    short: 'Plasma',
    color: '#38d9f5',
    hex: 0x38d9f5,
    icon: '⚡',
    desc: 'אנרגיה בעוצמה גבוהה לנשק מתקדם, מגנים, מנועי תעופה ויכולות.'
  },
  crystal: {
    id: 'crystal',
    name: 'Bio-Quartz',
    short: 'Quartz',
    color: '#e056fd',
    hex: 0xe056fd,
    icon: '❖',
    desc: 'מינרל נדיר למחקר טכנולוגי, הסוואה, השתלטות ויחידות עילית.'
  }
};

export const BUILDING_CATEGORIES = [
  {
    id: 'base',
    icon: '🏛',
    name: 'בסיס ראשי',
    short: 'בסיס',
    hotkey: '1',
    desc: 'מרכז הפיקוד הראשי. נדרש לבנייה; אובדן כל הבסיסים משבית בנייה ומפעיל ספירה לתבוסה.'
  },
  {
    id: 'offense',
    icon: '🔫',
    name: 'התקפה',
    short: 'התקפה',
    hotkey: '2',
    desc: 'צריחים אוטומטיים, ארטילריה, מלכודות והגנות אוויריות.'
  },
  {
    id: 'production',
    icon: '🏭',
    name: 'ייצור יחידות',
    short: 'ייצור',
    hotkey: '3',
    desc: 'מפעלים לייצור יחידות איסוף, לוחמים, כלי מצור ויחידות עילית.'
  },
  {
    id: 'tech',
    icon: '🧪',
    name: 'מחקר טכנולוגי',
    short: 'מחקר',
    hotkey: '4',
    desc: 'מעבדות הפותחות מבנים ויחידות מדרגות 2 ו-3 ושדרוגי קרב.'
  },
  {
    id: 'control',
    icon: '📡',
    name: 'שליטה',
    short: 'שליטה',
    hotkey: '5',
    desc: 'ממסרי פיקוד המגדילים את תקרת נקודות השליטה לצבא ולמבנים.'
  },
  {
    id: 'storage',
    icon: '📦',
    name: 'אחסון',
    short: 'אחסון',
    hotkey: '6',
    desc: 'מחסני משאבים המגדילים את הקיבולת של Scrap Alloy, Volt-Plasma ו-Bio-Quartz.'
  },
  {
    id: 'defense',
    icon: '🛡',
    name: 'הגנה',
    short: 'הגנה',
    hotkey: '7',
    desc: 'חומות מבוצרות, בונקרים לאיוש בטוח של יחידות ומעוזי מגן.'
  },
  {
    id: 'support',
    icon: '💚',
    name: 'ריפוי וחיזוקים',
    short: 'תמיכה',
    hotkey: '8',
    desc: 'עמדות תיקון, טעינת מגנים ומשדרי האצת קרב ליחידות סמוכות.'
  },
  {
    id: 'ability',
    icon: '⚡',
    name: 'יכולות טקטיות',
    short: 'יכולות',
    hotkey: '9',
    desc: 'מבני פיקוד הפותחים יכולות טקטיות אקטיביות בזמן טעינה.'
  }
];

export const CATEGORY_BY_ID = Object.fromEntries(
  BUILDING_CATEGORIES.map((c) => [c.id, c])
);

export const DIFFICULTIES = {
  beginner: {
    id: 'beginner',
    name: 'מתחיל',
    iq: 60,
    stars: '★☆☆☆☆',
    desc: 'איטי וידידותי — נשאר בדרגה 1 ללא יכולות מיוחדות, מושלם ללמידה.',
    decisionInterval: 3.6,
    targetHarvesters: 3,
    attackWaveSize: 4,
    microLevel: 0.0,
    expandAggression: 0.1,
    resourceMultiplier: 0.7,
    maxTier: 1,
    useAbilities: false,
    useCounters: false
  },
  easy: {
    id: 'easy',
    name: 'קל',
    iq: 85,
    stars: '★★☆☆☆',
    desc: 'מתפתח ברוגע, מתקדם עד דרגה 2 וממעט להשתמש ביכולות.',
    decisionInterval: 2.4,
    targetHarvesters: 5,
    attackWaveSize: 6,
    microLevel: 0.25,
    expandAggression: 0.3,
    resourceMultiplier: 0.85,
    maxTier: 2,
    useAbilities: false,
    useCounters: false
  },
  normal: {
    id: 'normal',
    name: 'רגיל',
    iq: 110,
    stars: '★★★☆☆',
    desc: 'טקטיקן מאוזן — מגן על הבסיס, חוקר עד דרגה 3 ותוקף בגלים.',
    decisionInterval: 1.35,
    targetHarvesters: 7,
    attackWaveSize: 8,
    microLevel: 0.55,
    expandAggression: 0.55,
    resourceMultiplier: 1.0,
    maxTier: 3,
    useAbilities: true,
    useCounters: false
  },
  hard: {
    id: 'hard',
    name: 'קשה',
    iq: 140,
    stars: '★★★★☆',
    desc: 'מפקד חכם — בונה קאונטרים (נ"מ וגלאים) ומנצל יכולות פלג.',
    decisionInterval: 0.75,
    targetHarvesters: 9,
    attackWaveSize: 11,
    microLevel: 0.85,
    expandAggression: 0.8,
    resourceMultiplier: 1.05,
    maxTier: 3,
    useAbilities: true,
    useCounters: true
  },
  brutal: {
    id: 'brutal',
    name: 'גאון (אכזרי)',
    iq: 180,
    stars: '★★★★★',
    desc: 'בינה מלאכותית אגרסיבית — מיקרו מלא, מחקר מהיר וגלי מצור.',
    decisionInterval: 0.42,
    targetHarvesters: 11,
    attackWaveSize: 14,
    microLevel: 1.0,
    expandAggression: 1.0,
    resourceMultiplier: 1.15,
    maxTier: 3,
    useAbilities: true,
    useCounters: true
  }
};

export const MAP_SIZE = 200;
export const HALF_MAP = MAP_SIZE / 2;
export const FOG_GRID = 64;
export const SIM_HZ = 20;
export const SIM_DT = 1 / SIM_HZ;

export const STARTING_RESOURCES = {
  metal: 500,
  energy: 240,
  crystal: 140
};

export const BASE_STORAGE_CAP = {
  metal: 800,
  energy: 500,
  crystal: 350
};

export const BASE_CONTROL_CAP = 12;
export const MAIN_BASE_LOST_COUNTDOWN = 45;
export const HARVESTER_CARRY_CAP = 20;
export const HARVEST_RATE = 10; // per second
