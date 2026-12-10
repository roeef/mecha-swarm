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
    iq: 75,
    stars: '★☆☆☆☆',
    desc: 'בסיס אחד ומפעל אחד בדרגה 1 — טכניקה בסיסית לאימון.',
    decisionInterval: 1.75,
    targetHarvesters: 5,
    targetFactories: 1,
    targetBases: 1,
    attackWaveSize: 5,
    microLevel: 0.15,
    expandAggression: 0.2,
    resourceMultiplier: 0.95,
    maxTier: 1,
    doctrineDepth: 0,
    useAbilities: false,
    useCounters: false,
    harassSize: 0,
    useBunkers: false,
    useRetreatMicro: false
  },
  easy: {
    id: 'easy',
    name: 'קל',
    iq: 105,
    stars: '★★☆☆☆',
    desc: 'בסיס אחד ממוקד, תמהיל יחידות מותאם לפלג והתקדמות לדרגה 2.',
    decisionInterval: 1.15,
    targetHarvesters: 7,
    targetFactories: 2,
    targetBases: 1,
    attackWaveSize: 6,
    microLevel: 0.35,
    expandAggression: 0.4,
    resourceMultiplier: 1.0,
    maxTier: 2,
    doctrineDepth: 1,
    useAbilities: false,
    useCounters: false,
    harassSize: 0,
    useBunkers: false,
    useRetreatMicro: false
  },
  normal: {
    id: 'normal',
    name: 'רגיל',
    iq: 135,
    stars: '★★★☆☆',
    desc: 'מפעיל את הטכניקה הייחודית של הפלג, מאייש בונקרים וחוקר עד דרגה 3.',
    decisionInterval: 0.7,
    targetHarvesters: 9,
    targetFactories: 2,
    targetBases: 2,
    attackWaveSize: 7,
    microLevel: 0.65,
    expandAggression: 0.65,
    resourceMultiplier: 1.05,
    maxTier: 3,
    doctrineDepth: 2,
    useAbilities: true,
    useCounters: false,
    harassSize: 3,
    useBunkers: true,
    useRetreatMicro: false
  },
  hard: {
    id: 'hard',
    name: 'קשה',
    iq: 170,
    stars: '★★★★☆',
    desc: 'תזמון שדרוגים חכם, התאמת יחידות נגד האויב, נסיגה לתיקון ויכולות ממוקדות.',
    decisionInterval: 0.45,
    targetHarvesters: 10,
    targetFactories: 2,
    targetBases: 2,
    attackWaveSize: 8,
    microLevel: 0.85,
    expandAggression: 0.8,
    resourceMultiplier: 1.15,
    maxTier: 3,
    doctrineDepth: 3,
    useAbilities: true,
    useCounters: true,
    harassSize: 4,
    useBunkers: true,
    useRetreatMicro: true
  },
  brutal: {
    id: 'brutal',
    name: 'גאון (אכזרי)',
    iq: 220,
    stars: '★★★★★',
    desc: 'שליטה גבוהה בטכניקת הפלג — לחץ מוקדם, בסיס קדמי, תגבור שוטף ומיקרו חד.',
    decisionInterval: 0.28,
    targetHarvesters: 12,
    targetFactories: 3,
    targetBases: 2,
    attackWaveSize: 9,
    microLevel: 1.0,
    expandAggression: 0.95,
    resourceMultiplier: 1.25,
    maxTier: 3,
    doctrineDepth: 4,
    useAbilities: true,
    useCounters: true,
    harassSize: 5,
    useBunkers: true,
    useRetreatMicro: true
  },
  megagenius: {
    id: 'megagenius',
    name: 'מגה גאון',
    iq: 280,
    stars: '★★★★★★',
    desc: 'מאסטר בטכניקת הפלג — 2–3 מפעלים יעילים, איגוף מתואם, נגד-טקטיקה וחיסול מטרות קריטיות.',
    decisionInterval: 0.2,
    targetHarvesters: 13,
    targetFactories: 3,
    targetBases: 3,
    attackWaveSize: 10,
    microLevel: 1.15,
    expandAggression: 1.05,
    resourceMultiplier: 1.35,
    maxTier: 3,
    doctrineDepth: 5,
    useAbilities: true,
    useCounters: true,
    harassSize: 5,
    useBunkers: true,
    useRetreatMicro: true,
    useFocusFire: true,
    usePincerAttack: true,
    useAdaptiveCounters: true
  },
  legendary: {
    id: 'legendary',
    name: 'גאון אסטרטגי אגדי',
    iq: 350,
    stars: '👑★★★★★★★',
    desc: 'גראנדמאסטר טקטי — שולט בשלמות בטכניקה הייחודית של כל פלג עם מיקרו עילאי, פשיטות חכמות ויכולות מדויקות.',
    decisionInterval: 0.15,
    targetHarvesters: 15,
    targetFactories: 3,
    targetBases: 3,
    attackWaveSize: 11,
    microLevel: 1.3,
    expandAggression: 1.15,
    resourceMultiplier: 1.5,
    maxTier: 3,
    doctrineDepth: 6,
    useAbilities: true,
    useCounters: true,
    harassSize: 6,
    useBunkers: true,
    useRetreatMicro: true,
    useFocusFire: true,
    usePincerAttack: true,
    useAdaptiveCounters: true,
    useRepeatedRaids: true,
    useSmartAbilities: true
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
