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
    desc: 'מתפתח בדרגה 1 עם 2 מפעלים וכלכלה יציבה — מצוין לאימון.',
    decisionInterval: 1.8,
    targetHarvesters: 6,
    targetFactories: 2,
    targetBases: 1,
    attackWaveSize: 5,
    microLevel: 0.15,
    expandAggression: 0.25,
    resourceMultiplier: 1.0,
    maxTier: 1,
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
    desc: 'פותח בסיס שני, פושט מוקדם ומתקדם עד דרגה 2.',
    decisionInterval: 1.2,
    targetHarvesters: 8,
    targetFactories: 2,
    targetBases: 2,
    attackWaveSize: 6,
    microLevel: 0.4,
    expandAggression: 0.5,
    resourceMultiplier: 1.15,
    maxTier: 2,
    useAbilities: false,
    useCounters: false,
    harassSize: 3,
    useBunkers: false,
    useRetreatMicro: false
  },
  normal: {
    id: 'normal',
    name: 'רגיל',
    iq: 135,
    stars: '★★★☆☆',
    desc: 'מקים בסיס מרוחק, תוקף משני אגפים, מאייש בונקרים וחוקר דרגה 3.',
    decisionInterval: 0.72,
    targetHarvesters: 11,
    targetFactories: 3,
    targetBases: 2,
    attackWaveSize: 8,
    microLevel: 0.7,
    expandAggression: 0.75,
    resourceMultiplier: 1.32,
    maxTier: 3,
    useAbilities: true,
    useCounters: true,
    harassSize: 4,
    useBunkers: true,
    useRetreatMicro: false
  },
  hard: {
    id: 'hard',
    name: 'קשה',
    iq: 170,
    stars: '★★★★☆',
    desc: 'כלכלה של 3 בסיסים, מפעלים קדמיים, נסיגה לתיקון ואיגוף קטלני.',
    decisionInterval: 0.45,
    targetHarvesters: 14,
    targetFactories: 4,
    targetBases: 3,
    attackWaveSize: 10,
    microLevel: 0.92,
    expandAggression: 0.9,
    resourceMultiplier: 1.5,
    maxTier: 3,
    useAbilities: true,
    useCounters: true,
    harassSize: 5,
    useBunkers: true,
    useRetreatMicro: true
  },
  brutal: {
    id: 'brutal',
    name: 'גאון (אכזרי)',
    iq: 220,
    stars: '★★★★★',
    desc: 'מוח אסטרטגי אכזרי — 3 בסיסים, 5 מפעלים, מתקפות מרובות כיוונים ומיקרו מלא.',
    decisionInterval: 0.28,
    targetHarvesters: 16,
    targetFactories: 5,
    targetBases: 3,
    attackWaveSize: 12,
    microLevel: 1.0,
    expandAggression: 1.0,
    resourceMultiplier: 1.75,
    maxTier: 3,
    useAbilities: true,
    useCounters: true,
    harassSize: 6,
    useBunkers: true,
    useRetreatMicro: true
  },
  megagenius: {
    id: 'megagenius',
    name: 'מגה גאון',
    iq: 280,
    stars: '★★★★★★',
    desc: '4 בסיסים כולל מאחז פרוקסי, 6 מפעלים, מיקוד אש על איומים והתקפת מלקחיים מתואמת.',
    decisionInterval: 0.2,
    targetHarvesters: 20,
    targetFactories: 6,
    targetBases: 4,
    attackWaveSize: 14,
    microLevel: 1.15,
    expandAggression: 1.15,
    resourceMultiplier: 2.05,
    maxTier: 3,
    useAbilities: true,
    useCounters: true,
    harassSize: 7,
    useBunkers: true,
    useRetreatMicro: true,
    useFocusFire: true,
    usePincerAttack: true,
    useProxyBase: true,
    useAdaptiveCounters: true,
    useRepeatedRaids: false,
    useTechRush: false,
    useSmartAbilities: false
  },
  legendary: {
    id: 'legendary',
    name: 'גאון אסטרטגי אגדי',
    iq: 350,
    stars: '👑★★★★★★★',
    desc: 'שליטה אסטרטגית מושלמת — 5 בסיסים, 7 מפעלים, פשיטות בלתי פוסקות על פועלים, מחקר כפול ומיקוד אש קטלני.',
    decisionInterval: 0.15,
    targetHarvesters: 24,
    targetFactories: 7,
    targetBases: 5,
    attackWaveSize: 16,
    microLevel: 1.3,
    expandAggression: 1.3,
    resourceMultiplier: 2.4,
    maxTier: 3,
    useAbilities: true,
    useCounters: true,
    harassSize: 8,
    useBunkers: true,
    useRetreatMicro: true,
    useFocusFire: true,
    usePincerAttack: true,
    useProxyBase: true,
    useAdaptiveCounters: true,
    useRepeatedRaids: true,
    useTechRush: true,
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
