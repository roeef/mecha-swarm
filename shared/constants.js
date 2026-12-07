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
    name: 'בסיס ראשי',
    short: 'בסיס',
    hotkey: '1',
    desc: 'מרכז הפיקוד הראשי. נדרש לבנייה; אובדן כל הבסיסים משבית בנייה ומפעיל ספירה לתבוסה.'
  },
  {
    id: 'offense',
    name: 'התקפה',
    short: 'התקפה',
    hotkey: '2',
    desc: 'צריחים אוטומטיים, ארטילריה, מלכודות והגנות אוויריות.'
  },
  {
    id: 'production',
    name: 'ייצור יחידות',
    short: 'ייצור',
    hotkey: '3',
    desc: 'מפעלים לייצור יחידות איסוף, לוחמים, כלי מצור ויחידות עילית.'
  },
  {
    id: 'tech',
    name: 'מחקר טכנולוגי',
    short: 'מחקר',
    hotkey: '4',
    desc: 'מעבדות הפותחות מבנים ויחידות מדרגות 2 ו-3 ושדרוגי קרב.'
  },
  {
    id: 'control',
    name: 'שליטה',
    short: 'שליטה',
    hotkey: '5',
    desc: 'ממסרי פיקוד המגדילים את תקרת נקודות השליטה לצבא ולמבנים.'
  },
  {
    id: 'storage',
    name: 'אחסון',
    short: 'אחסון',
    hotkey: '6',
    desc: 'מחסני משאבים המגדילים את הקיבולת של Scrap Alloy, Volt-Plasma ו-Bio-Quartz.'
  },
  {
    id: 'defense',
    name: 'הגנה',
    short: 'הגנה',
    hotkey: '7',
    desc: 'חומות מבוצרות, בונקרים לאיוש בטוח של יחידות ומעוזי מגן.'
  },
  {
    id: 'support',
    name: 'ריפוי וחיזוקים',
    short: 'תמיכה',
    hotkey: '8',
    desc: 'עמדות תיקון, טעינת מגנים ומשדרי האצת קרב ליחידות סמוכות.'
  },
  {
    id: 'ability',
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
  easy: {
    id: 'easy',
    name: 'קל',
    decisionInterval: 2.2,
    targetHarvesters: 5,
    attackWaveSize: 5,
    microLevel: 0.25,
    expandAggression: 0.3,
    resourceMultiplier: 0.9
  },
  normal: {
    id: 'normal',
    name: 'רגיל',
    decisionInterval: 1.3,
    targetHarvesters: 7,
    attackWaveSize: 8,
    microLevel: 0.55,
    expandAggression: 0.55,
    resourceMultiplier: 1.0
  },
  hard: {
    id: 'hard',
    name: 'קשה',
    decisionInterval: 0.75,
    targetHarvesters: 9,
    attackWaveSize: 11,
    microLevel: 0.85,
    expandAggression: 0.8,
    resourceMultiplier: 1.05
  },
  brutal: {
    id: 'brutal',
    name: 'אכזרי',
    decisionInterval: 0.45,
    targetHarvesters: 11,
    attackWaveSize: 14,
    microLevel: 1.0,
    expandAggression: 1.0,
    resourceMultiplier: 1.15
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
