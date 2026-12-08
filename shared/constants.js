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
    iq: 70,
    stars: '★☆☆☆☆',
    desc: 'ידידותי ללימוד — נשאר בדרגה 1 אך בונה צבא קבוע ותוקף בגלים קטנים.',
    decisionInterval: 2.2,
    targetHarvesters: 5,
    targetFactories: 1,
    attackWaveSize: 4,
    microLevel: 0.1,
    expandAggression: 0.2,
    resourceMultiplier: 0.9,
    maxTier: 1,
    useAbilities: false,
    useCounters: false,
    harassSize: 0
  },
  easy: {
    id: 'easy',
    name: 'קל',
    iq: 95,
    stars: '★★☆☆☆',
    desc: 'מתפתח בקצב יציב עם שני מפעלים ומתקדם עד דרגה 2.',
    decisionInterval: 1.5,
    targetHarvesters: 6,
    targetFactories: 2,
    attackWaveSize: 6,
    microLevel: 0.35,
    expandAggression: 0.45,
    resourceMultiplier: 1.0,
    maxTier: 2,
    useAbilities: false,
    useCounters: false,
    harassSize: 0
  },
  normal: {
    id: 'normal',
    name: 'רגיל',
    iq: 120,
    stars: '★★★☆☆',
    desc: 'טקטיקן חד — פושט מוקדם, חוקר עד דרגה 3, בונה קאונטרים ומשתמש ביכולות.',
    decisionInterval: 0.9,
    targetHarvesters: 8,
    targetFactories: 2,
    attackWaveSize: 7,
    microLevel: 0.65,
    expandAggression: 0.65,
    resourceMultiplier: 1.15,
    maxTier: 3,
    useAbilities: true,
    useCounters: true,
    harassSize: 3
  },
  hard: {
    id: 'hard',
    name: 'קשה',
    iq: 155,
    stars: '★★★★☆',
    desc: 'מפקד מאתגר — 3 מפעלים, לחץ מוקדם, הגנה חכמה ותגבורת רציפה.',
    decisionInterval: 0.55,
    targetHarvesters: 10,
    targetFactories: 3,
    attackWaveSize: 9,
    microLevel: 0.9,
    expandAggression: 0.85,
    resourceMultiplier: 1.3,
    maxTier: 3,
    useAbilities: true,
    useCounters: true,
    harassSize: 4
  },
  brutal: {
    id: 'brutal',
    name: 'גאון (אכזרי)',
    iq: 200,
    stars: '★★★★★',
    desc: 'מכונת מלחמה — 4 מפעלים, כלכלה מואצת, מיקרו מלא וגלי מצור בלתי פוסקים.',
    decisionInterval: 0.32,
    targetHarvesters: 12,
    targetFactories: 4,
    attackWaveSize: 11,
    microLevel: 1.0,
    expandAggression: 1.0,
    resourceMultiplier: 1.55,
    maxTier: 3,
    useAbilities: true,
    useCounters: true,
    harassSize: 4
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
