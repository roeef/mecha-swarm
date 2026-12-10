import { BUILDING_CATEGORIES } from './constants.js?v=12';

function c(metal, energy = 0, crystal = 0) {
  return { metal, energy, crystal };
}

function makeTechTree(factionId, prefix, protocolName, protocolDesc) {
  return [
    {
      id: `${factionId}_unlock_t2`,
      name: `${prefix} Tier II Architecture`,
      tier: 1,
      reqLabTier: 1,
      cost: c(95, 65, 30),
      time: 6,
      effect: 'unlock_t2',
      desc: 'פותח מבנים מדרגה 2 בכל 9 הקטגוריות ויחידות קרב מדרגה 2.'
    },
    {
      id: `${factionId}_unlock_t3`,
      name: `${prefix} Tier III Apex Core`,
      tier: 2,
      reqLabTier: 1,
      cost: c(165, 125, 75),
      time: 8,
      effect: 'unlock_t3',
      desc: 'פותח מבני עילית מדרגה 3, יכולות-על ויחידות קצה.'
    },
    {
      id: `${factionId}_weapons`,
      name: `${prefix} Weapon Calibration`,
      tier: 1,
      reqLabTier: 1,
      cost: c(75, 50, 20),
      time: 5.5,
      effect: 'weapons',
      bonus: 0.18,
      desc: 'מגדיל את נזק ההתקפה של כל היחידות והצריחים ב-18%.'
    },
    {
      id: `${factionId}_armor`,
      name: `${prefix} Carapace Alloying`,
      tier: 1,
      reqLabTier: 1,
      cost: c(80, 45, 20),
      time: 5.5,
      effect: 'armor',
      bonus: 2,
      desc: 'מוסיף +2 שריון ו-+12% נקודות חיים מרביות לכל היחידות והמבנים.'
    },
    {
      id: `${factionId}_mobility`,
      name: `${prefix} Servo Overclock`,
      tier: 2,
      reqLabTier: 1,
      cost: c(85, 75, 30),
      time: 6,
      effect: 'mobility',
      bonus: 0.16,
      desc: 'מאץ את מהירות התנועה של היחידות וקצב האיסוף ב-16%.'
    },
    {
      id: `${factionId}_protocol`,
      name: protocolName,
      tier: 3,
      reqLabTier: 1,
      cost: c(135, 115, 85),
      time: 7.5,
      effect: 'protocol',
      desc: protocolDesc
    }
  ];
}

function buildCategoryDefs(factionId, mod, specs) {
  const buildings = [];
  for (const cat of BUILDING_CATEGORIES) {
    const items = specs[cat.id];
    if (!items || items.length !== 3) {
      throw new Error(`Faction ${factionId} missing 3 variants for ${cat.id}`);
    }
    items.forEach((raw, idx) => {
      const tier = idx + 1;
      const id = `${factionId}_${cat.id}_t${tier}`;
      const baseHp = Math.round((raw.hp ?? (tier === 1 ? 380 : tier === 2 ? 680 : 1150)) * (mod.hpMult ?? 1));
      const baseArmor = Math.max(0, Math.round((raw.armor ?? (tier === 1 ? 1 : tier === 2 ? 3 : 5)) + (mod.armorBonus ?? 0)));
      const rawBuildTime = (raw.buildTime ?? (tier === 1 ? 6 : tier === 2 ? 9.5 : 13.5)) * (mod.buildTimeMult ?? 1);
      const baseBuildTime = Math.max(3.5, +(rawBuildTime * (cat.id === 'tech' ? 0.7 : 1)).toFixed(1));
      const cost = cat.id === 'tech'
        ? {
            metal: Math.round((raw.cost.metal * 0.65) / 5) * 5,
            energy: Math.round((raw.cost.energy * 0.65) / 5) * 5,
            crystal: Math.round((raw.cost.crystal * 0.65) / 5) * 5
          }
        : raw.cost;
      buildings.push({
        id,
        factionId,
        category: cat.id,
        tier,
        techReq: tier,
        name: raw.name,
        desc: raw.desc,
        cost,
        controlCost: cat.id === 'control' ? 0 : (raw.controlCost ?? (tier === 1 ? 1 : tier === 2 ? 2 : 3)),
        controlGain: cat.id === 'base' ? (raw.controlGain ?? (tier === 1 ? 12 : tier === 2 ? 16 : 22)) : cat.id === 'control' ? (raw.controlGain ?? (tier === 1 ? 10 : tier === 2 ? 20 : 34)) : 0,
        storageGain: cat.id === 'storage' ? raw.storageGain : (cat.id === 'base' ? raw.storageGain ?? { metal: 250 * tier, energy: 150 * tier, crystal: 100 * tier } : null),
        hp: baseHp,
        armor: baseArmor,
        shield: raw.shield ?? (mod.baseShield ? Math.round(baseHp * mod.baseShield) : 0),
        buildTime: baseBuildTime,
        radius: raw.radius ?? (cat.id === 'base' ? 4.2 : tier === 3 ? 3.2 : 2.5),
        sightRange: raw.sightRange ?? (cat.id === 'base' ? 28 : tier === 3 ? 24 : 18),
        buildSpeedBonus: raw.buildSpeedBonus ?? (cat.id === 'base' ? (tier - 1) * 0.2 : 0),
        researchSpeedBonus: cat.id === 'tech' ? (tier - 1) * 0.4 : 0,
        damage: raw.damage ?? 0,
        range: raw.range ?? 0,
        fireRate: raw.fireRate ?? 1.2,
        aaMultiplier: raw.aaMultiplier ?? 1.0,
        aoeRadius: raw.aoeRadius ?? 0,
        detectorRange: raw.detectorRange ?? 0,
        empDuration: raw.empDuration ?? 0,
        slowFactor: raw.slowFactor ?? 0,
        bunkerSlots: raw.bunkerSlots ?? 0,
        shieldAura: raw.shieldAura ?? 0,
        healRate: raw.healRate ?? 0,
        shieldRegen: raw.shieldRegen ?? 0,
        buffRate: raw.buffRate ?? 0,
        buffSpeed: raw.buffSpeed ?? 0,
        buffArmor: raw.buffArmor ?? 0,
        supportRadius: raw.supportRadius ?? 0,
        abilityIndex: cat.id === 'ability' ? idx : -1,
        producesTierMax: cat.id === 'production' ? tier : 0,
        modelStyle: raw.modelStyle ?? `${cat.id}_t${tier}`
      });
    });
  }
  return buildings;
}

const RAW_FACTIONS = [
  // 1. THE SWARMERS
  {
    id: 'swarmers',
    name: 'The Swarmers',
    species: 'נמלים וטרמיטים',
    emblem: '🐜',
    playstyle: 'מתקפת בזק / נחיל משותף',
    visualStyle: 'פלדה תעשייתית, גלגלי שיניים חשופים, צמתי תאורה כתומים וארכיטקטורת קן מודולרית.',
    architectureStyle: 'modular_hive',
    palette: { primary: '#56616e', secondary: '#2c333b', accent: '#f59e0b', emissive: '#ffaa00' },
    strengths: [
      'צמיחה כלכלית מהירה ביותר ועלות יחידות נמוכה',
      'צבא עצום עם בנייה ותגבורת מהירים במיוחד',
      'הילת Hive-Mind: יחידות סמוכות יורות ב-15% מהר יותר'
    ],
    weaknesses: [
      'כל יחידה פגיעה ושבירה יחסית לבדה',
      'רגישים לנזק סביבתי (AoE) ולמעברי חנק מבוצרים'
    ],
    passive: { id: 'hive_mind', name: 'Digital Hive-Mind', desc: 'יחידות ליד 2+ בעלי ברית זוכות לתוספת +15% קצב אש.' },
    statMod: { hpMult: 0.9, armorBonus: 0, buildTimeMult: 0.8 },
    protocol: {
      name: 'Overmind Swarm Protocol',
      desc: 'בונוס קצב האש של Hive-Mind מוכפל ל-+30% ומהירות הייצור במפעלים עולה ב-25%.'
    },
    abilities: [
      {
        id: 'sw_ab1',
        name: 'Pheromone Surge',
        tier: 1,
        cost: c(20, 35, 0),
        cooldown: 24,
        targeting: 'point',
        radius: 16,
        duration: 8,
        desc: 'מסמן אזור בפרומונים דיגיטליים ומאיץ מהירות וקצב אש של בעלי ברית ב-+35% ל-8 שניות.'
      },
      {
        id: 'sw_ab2',
        name: 'Drop-Pod Brood',
        tier: 2,
        cost: c(90, 50, 20),
        cooldown: 36,
        targeting: 'point',
        radius: 6,
        desc: 'משגר תא נחיתה לכל נקודה גלויה ומנחית מיד 4 יחידות Robo-Ant Striker.'
      },
      {
        id: 'sw_ab3',
        name: 'Locust Protocol',
        tier: 3,
        cost: c(140, 120, 80),
        cooldown: 55,
        targeting: 'instant',
        duration: 12,
        desc: 'האצת נחיל גלובלית: כל יחידות הנחיל מקבלות +40% מהירות תנועה ו-+30% קצב תקיפה ל-12 שניות.'
      }
    ],
    buildings: {
      base: [
        { name: 'Worker Ant Mound', cost: c(260, 0, 0), hp: 900, controlGain: 14, desc: 'מוצב קן התחלתי לפריסה מהירה. מאפשר בנייה בסיסית.' },
        { name: 'Gear-Mesh Colony Core', cost: c(380, 120, 60), hp: 1450, controlGain: 18, desc: 'מרכז פיקוד מורחב המאיץ את קצב הבנייה ב-+20%.' },
        { name: 'Supreme Queen Matrix', cost: c(540, 220, 140), hp: 2200, controlGain: 26, desc: 'ליבת מלכה עליונה עם +40% מהירות בנייה וטווח ראייה עצום.' }
      ],
      offense: [
        { name: 'Gear-Spit Sentry', cost: c(70, 20, 0), damage: 14, range: 17, fireRate: 2.2, hp: 260, desc: 'צריח קליעים מהיר המרסק פושטים קלים.' },
        { name: 'Flak-Mandible AA Battery', cost: c(125, 65, 25), damage: 22, range: 22, fireRate: 1.8, aaMultiplier: 2.3, detectorRange: 22, hp: 420, desc: 'סוללת נ"מ כפולה עם חיישן גילוי הסוואה והתחפרות.' },
        { name: 'Termite Swarm Mortar', cost: c(190, 110, 60), damage: 44, range: 28, fireRate: 0.65, aoeRadius: 5.5, hp: 620, desc: 'מרגמת רסיסים סביבתית המפציצה קבוצות אויב.' }
      ],
      production: [
        { name: 'Brood Assembly Bay', cost: c(120, 30, 0), hp: 420, desc: 'מפעל מהיר לייצור יחידות איסוף ולוחמי נמלים בסיסיים.' },
        { name: 'Termite Chitin Foundry', cost: c(210, 95, 40), hp: 680, desc: 'מייצר לוחמי טרמיטים משוריינים ויחידות נ"מ.' },
        { name: 'Apex Swarm Incubator', cost: c(310, 170, 100), hp: 980, desc: 'מדגרת ענק ליחידות ארטילריה ומלכות ענק.' }
      ],
      tech: [
        { name: 'Hive Signal Lab', cost: c(110, 50, 20), hp: 360, desc: 'חוקר נשק, שריון ופותח בנייה מדרגה 2.' },
        { name: 'Neural Link Array', cost: c(190, 120, 65), hp: 560, desc: 'מסנכרן כוונות נחיל ופותח טכנולוגיה מדרגה 3.' },
        { name: 'Overmind Singularity', cost: c(290, 190, 130), hp: 820, desc: 'פותח את פרוטוקול העל Overmind Swarm Protocol.' }
      ],
      control: [
        { name: 'Pheromone Relay Post', cost: c(60, 15, 0), controlGain: 12, hp: 200, desc: 'עמוד ממסר חסכוני המוסיף +12 נקודות שליטה.' },
        { name: 'Synapse Booster Tower', cost: c(115, 45, 15), controlGain: 24, hp: 360, desc: 'מגדל תקשורת סינפטי המוסיף +24 נקודות שליטה.' },
        { name: 'Hive Bandwidth Spire', cost: c(185, 95, 50), controlGain: 40, hp: 560, desc: 'מרכז שידור רחב-סרט המוסיף +40 נקודות שליטה.' }
      ],
      storage: [
        { name: 'Scrap Granary Silo', cost: c(65, 10, 0), storageGain: { metal: 650, energy: 200, crystal: 120 }, hp: 280, desc: 'מחסן מתכת מודולרי המגדיל תקרות משאבים.' },
        { name: 'Pressurized Hive Vat', cost: c(110, 45, 20), storageGain: { metal: 950, energy: 550, crystal: 280 }, hp: 450, desc: 'מיכל לחץ גבוה לאגירת אנרגיה ומתכת.' },
        { name: 'Central Colony Vault', cost: c(175, 90, 55), storageGain: { metal: 1600, energy: 1000, crystal: 650 }, hp: 720, desc: 'כספת תת-קרקעית תעשייתית למאגרי עתק.' }
      ],
      defense: [
        { name: 'Scrap-Mesh Barricade', cost: c(45, 0, 0), hp: 560, armor: 4, desc: 'מחסום פלדה מהיר-הקמה החוסם תנועה קרקעית.' },
        { name: 'Termite Pillbox Bunker', cost: c(115, 35, 10), hp: 740, armor: 5, bunkerSlots: 4, damage: 10, range: 17, fireRate: 1.5, desc: 'בונקר ל-4 יחידות קרקע היורות בבטחה מתוכו.' },
        { name: 'Reinforced Hive Bastion', cost: c(195, 85, 45), hp: 1350, armor: 7, shieldAura: 15, desc: 'מעוז כבד המקרין שדה חיזוק והגנה סביבתי.' }
      ],
      support: [
        { name: 'Drone Patch Station', cost: c(85, 40, 0), healRate: 14, supportRadius: 15, hp: 300, desc: 'תחנת ריתוך ננו-טכנולוגית המתקנת יחידות פגועות.' },
        { name: 'Amber Charge Node', cost: c(140, 80, 30), healRate: 16, buffRate: 0.18, supportRadius: 17, hp: 440, desc: 'מרפא יחידות סמוכות ומגביר קצב אש ב-+18%.' },
        { name: 'Frenzy Hive Beacon', cost: c(220, 140, 75), healRate: 22, buffRate: 0.25, buffSpeed: 0.2, supportRadius: 20, hp: 620, desc: 'מגדלור עילית המעניק ריפוי, מהירות וקצב אש מוגבר.' }
      ],
      ability: [
        { name: 'Pheromone Launcher', cost: c(100, 60, 20), hp: 320, desc: 'פותח את יכולת החיזוק Pheromone Surge.' },
        { name: 'Orbit-Drop Catapult', cost: c(180, 110, 60), hp: 500, desc: 'פותח הנחתת תגבורת Drop-Pod Brood.' },
        { name: 'Swarm Nexus Spire', cost: c(260, 180, 120), hp: 760, desc: 'פותח את יכולת העל Locust Protocol.' }
      ]
    },
    units: [
      { id: 'sw_harvester', name: 'Forager Drone', tier: 1, role: 'harvester', rig: 'ant', cost: c(45, 0, 0), controlCost: 1, hp: 65, armor: 0, speed: 9.2, damage: 4, range: 2.5, fireRate: 1.0, buildTime: 3.5, sight: 14, desc: 'פועלת נמלה מהירה לאיסוף Scrap Alloy, Volt-Plasma ו-Bio-Quartz.' },
      { id: 'sw_striker', name: 'Robo-Ant Striker', tier: 1, role: 'combat', rig: 'ant', cost: c(45, 10, 0), controlCost: 1, hp: 72, armor: 0, speed: 10.2, damage: 9, range: 4.5, fireRate: 1.8, buildTime: 3.0, sight: 15, desc: 'לוחם נחיל זול ומהיר במיוחד. קטלני בקבוצות גדולות.' },
      { id: 'sw_spitter', name: 'Acid Termite', tier: 1, role: 'combat', rig: 'ant', cost: c(65, 25, 0), controlCost: 1, hp: 82, armor: 1, speed: 8.6, damage: 12, range: 13, fireRate: 1.35, buildTime: 4.0, sight: 17, desc: 'יחידת טווח היורה קליעי חומצה מאחורי קו החזית.' },
      { id: 'sw_flak', name: 'Sky-Snapper Ant', tier: 2, role: 'antiair', rig: 'ant', cost: c(95, 55, 20), controlCost: 2, hp: 130, armor: 1, speed: 8.8, damage: 15, range: 18, fireRate: 1.7, aaMultiplier: 2.4, detectorRange: 18, buildTime: 5.5, sight: 20, desc: 'מומחה נ"מ נייד עם חיישן גילוי ליחידות מוסוות.' },
      { id: 'sw_sapper', name: 'Saw-Gear Termite', tier: 2, role: 'combat', rig: 'beetle', cost: c(115, 50, 25), controlCost: 2, hp: 195, armor: 3, speed: 7.8, damage: 22, range: 3.5, fireRate: 1.4, siegeMult: 1.6, buildTime: 6.0, sight: 16, desc: 'לוחם משוריין עם מסורים מסתובבים לפריצת ביצורים.' },
      { id: 'sw_artillery', name: 'Bombardier Termite', tier: 3, role: 'siege', rig: 'beetle', cost: c(165, 110, 65), controlCost: 3, hp: 230, armor: 2, speed: 6.4, damage: 38, range: 23, fireRate: 0.7, aoeRadius: 4.5, buildTime: 8.5, sight: 22, desc: 'ארטילריה ארוכת-טווח הפוגעת באזור שלם.' },
      { id: 'sw_queen', name: 'Titan Queen Mecha', tier: 3, role: 'apex', rig: 'ant', cost: c(240, 160, 110), controlCost: 4, hp: 520, armor: 5, speed: 7.4, damage: 34, range: 14, fireRate: 1.6, aoeRadius: 2.5, detectorRange: 20, buildTime: 11.0, sight: 24, desc: 'ענקית פיקוד משוריינת המקרינה עוצמת אש של נחיל שלם.' }
    ]
  },

  // 2. THE IRONCLADS
  {
    id: 'ironclads',
    name: 'The Ironclads',
    species: 'חיפושיות קרנף וחיפושיות זבל',
    emblem: '🪲',
    playstyle: 'ביצור כבד / הסתערות מצור',
    visualStyle: 'לוחות שריון מרותכים, צבתות הידראוליות, להבי דחפור, זחלי טנק ומבני בונקר מבוצרים.',
    architectureStyle: 'armored_bunker',
    palette: { primary: '#4b5563', secondary: '#1f2937', accent: '#d97706', emissive: '#fb923c' },
    strengths: [
      'השריון וכמות החיים הגבוהים ביותר במשחק ליחידות ולמבנים',
      'נזק מצור הרסני מול מבנים ונקודות חנק',
      'מערכי הגנה, חומות ובונקרים עליונים'
    ],
    weaknesses: [
      'תנועה איטית מאוד וזמני ייצור ארוכים',
      'פגיעים לאיגוף, חדירה תת-קרקעית ותקיפות אוויר מהירות'
    ],
    passive: { id: 'heavy_plating', name: 'Bulldozer Carapace', desc: 'סופגים 20% פחות נזק סביבתי וגורמים +25% נזק מול מבנים.' },
    statMod: { hpMult: 1.28, armorBonus: 2, buildTimeMult: 1.2 },
    protocol: {
      name: 'Juggernaut Hydraulic Forge',
      desc: 'כל יחידות הפלג זוכות ל-+150 חיים נוספים ו-+30% נזק מצור מול מבנים.'
    },
    abilities: [
      {
        id: 'ir_ab1',
        name: 'Bulldozer Brace',
        tier: 1,
        cost: c(25, 35, 0),
        cooldown: 25,
        targeting: 'point',
        radius: 14,
        duration: 8,
        desc: 'מקשה את שריון היחידות באזור המטרה ומעניק +6 שריון ל-8 שניות.'
      },
      {
        id: 'ir_ab2',
        name: 'Siege Shell Barrage',
        tier: 2,
        cost: c(80, 90, 35),
        cooldown: 38,
        targeting: 'point',
        radius: 9,
        desc: 'מנחית מטח פגזים חודרי-שריון בנקודת המטרה.'
      },
      {
        id: 'ir_ab3',
        name: 'Aegis Iron Dome',
        tier: 3,
        cost: c(120, 140, 90),
        cooldown: 55,
        targeting: 'point',
        radius: 18,
        duration: 10,
        desc: 'פורס כיפת מגן אנרגטית הסופגת נזק מעל בעלי ברית באזור.'
      }
    ],
    buildings: {
      base: [
        { name: 'Armored Shell Outpost', cost: c(300, 0, 0), hp: 1250, armor: 4, controlGain: 12, desc: 'בונקר פיקוד עבה-שריון העמיד בפני פשיטות מוקדמות.' },
        { name: 'Iron Citadel Keep', cost: c(440, 130, 65), hp: 2050, armor: 6, controlGain: 16, desc: 'מצודת מצור מבוצרת המאיצה בנייה ב-+20%.' },
        { name: 'Dreadnought Command Bastion', cost: c(620, 240, 150), hp: 3100, armor: 8, controlGain: 24, desc: 'מבצר פיקוד מטיטניום כמעט בלתי חדיר.' }
      ],
      offense: [
        { name: 'Rivet Cannon Emplacement', cost: c(95, 25, 0), damage: 24, range: 18, fireRate: 1.1, hp: 460, armor: 4, desc: 'תותח קינטי כבד החודר שריון אויב.' },
        { name: 'Flak-Beetle AA Turret', cost: c(145, 75, 30), damage: 26, range: 23, fireRate: 1.6, aaMultiplier: 2.5, detectorRange: 22, hp: 620, desc: 'תותח נ"מ כפול עם רדאר להגנה מפני פשיטות אוויריות.' },
        { name: 'Goliath Siege Howitzer', cost: c(240, 130, 75), damage: 72, range: 32, fireRate: 0.45, aoeRadius: 6.5, hp: 850, desc: 'תותח ארטילריה כבד המוחק בסיסים מרחוק.' }
      ],
      production: [
        { name: 'Tread Assembly Garage', cost: c(145, 35, 0), hp: 620, desc: 'מייצר יחידות איסוף משוריינות וטנקי חיפושית.' },
        { name: 'Hydraulic Siege Foundry', cost: c(245, 110, 45), hp: 920, desc: 'מפעל ליחידות פריצה הידראוליות ונ"מ משוריין.' },
        { name: 'Titan Forge Hangar', cost: c(360, 195, 115), hp: 1320, desc: 'האנגר ענק לייצור ארטילריה כבדה וטיטאני קרנף.' }
      ],
      tech: [
        { name: 'Metallurgy Testing Lab', cost: c(130, 55, 25), hp: 500, desc: 'חוקר מתכות משוריינות ופותח דרגה 2.' },
        { name: 'Ballistics Core Vault', cost: c(215, 130, 70), hp: 740, desc: 'פותח ארטילריית מצור ודרגה 3.' },
        { name: 'Juggernaut Crucible', cost: c(320, 210, 145), hp: 1050, desc: 'פותח את פרוטוקול העל Juggernaut Hydraulic Forge.' }
      ],
      control: [
        { name: 'Iron Beacon Pylon', cost: c(75, 20, 0), controlGain: 10, hp: 320, desc: 'עמוד ממסר משוריין המוסיף +10 נקודות שליטה.' },
        { name: 'Bunker Command Relay', cost: c(135, 55, 20), controlGain: 20, hp: 540, desc: 'בונקר תקשורת מבוצר המוסיף +20 נקודות שליטה.' },
        { name: 'Citadel War-Grid', cost: c(210, 105, 60), controlGain: 34, hp: 840, desc: 'ליבת שליטה טקטית מרכזית (+34 שליטה).' }
      ],
      storage: [
        { name: 'Riveted Alloy Vault', cost: c(80, 15, 0), storageGain: { metal: 800, energy: 220, crystal: 140 }, hp: 460, desc: 'מיכל מתכת עבה-דופן בעל קיבולת גבוהה.' },
        { name: 'Armored Plasma Cistern', cost: c(135, 55, 25), storageGain: { metal: 1100, energy: 650, crystal: 320 }, hp: 720, desc: 'מאגר אנרגיה ומתכת מבוצר בלחץ גבוה.' },
        { name: 'Fortress Reserve Depot', cost: c(210, 105, 65), storageGain: { metal: 1900, energy: 1100, crystal: 700 }, hp: 1100, desc: 'מרכז לוגיסטי משוריין למאגרי ענק.' }
      ],
      defense: [
        { name: 'Bulldozer Steel Wall', cost: c(55, 0, 0), hp: 920, armor: 6, desc: 'חומת פלדה מאסיבית החוסמת מעבר אויבים קרקעיים.' },
        { name: 'Rhino Fortress Bunker', cost: c(135, 45, 15), hp: 1150, armor: 7, bunkerSlots: 4, damage: 14, range: 18, fireRate: 1.4, desc: 'בונקר חזק במיוחד ל-4 לוחמים היורים מתוכו.' },
        { name: 'Titan Bastion Shieldwall', cost: c(230, 110, 60), hp: 1850, armor: 9, shieldAura: 25, desc: 'מבצר המקרין שדה מגן סביבתי למבנים ויחידות.' }
      ],
      support: [
        { name: 'Hydraulic Repair Bay', cost: c(105, 45, 0), healRate: 18, supportRadius: 15, hp: 460, desc: 'עמדת מנופים הידראולית המתקנת שריון פגוע.' },
        { name: 'Plating Magnetizer', cost: c(165, 90, 35), healRate: 20, buffArmor: 3, supportRadius: 17, hp: 640, desc: 'מרפא יחידות ומחזק שריון סמוך ב-+3.' },
        { name: 'Forge Overdrive Pylon', cost: c(245, 155, 85), healRate: 26, buffRate: 0.2, buffArmor: 4, supportRadius: 20, hp: 860, desc: 'סדנת שדה עילית הממקסמת עמידות ועוצמת אש.' }
      ],
      ability: [
        { name: 'Brace Signal Tower', cost: c(115, 65, 25), hp: 420, desc: 'פותח את יכולת השריון Bulldozer Brace.' },
        { name: 'Siege Mortar Command', cost: c(200, 125, 70), hp: 660, desc: 'פותח הפגזת Siege Shell Barrage.' },
        { name: 'Aegis Shield Generator', cost: c(290, 195, 130), hp: 980, desc: 'פותח כיפת הגנה Aegis Iron Dome.' }
      ]
    },
    units: [
      { id: 'ir_harvester', name: 'Dung-Loader Beetle', tier: 1, role: 'harvester', rig: 'beetle', cost: c(55, 0, 0), controlCost: 1, hp: 110, armor: 2, speed: 7.4, damage: 6, range: 2.5, fireRate: 1.0, buildTime: 4.2, sight: 14, desc: 'יחידת איסוף משוריינת השורדת פשיטות.' },
      { id: 'ir_scarab', name: 'Rivet Scarab', tier: 1, role: 'combat', rig: 'beetle', cost: c(70, 20, 0), controlCost: 1, hp: 145, armor: 3, speed: 6.4, damage: 15, range: 11, fireRate: 1.1, siegeMult: 1.25, buildTime: 4.8, sight: 16, desc: 'חיפושית קרב משוריינת עם תותחי קליעים כפולים.' },
      { id: 'ir_ram', name: 'Rhino Ram-Tank', tier: 1, role: 'combat', rig: 'beetle', cost: c(85, 25, 0), controlCost: 1, hp: 190, armor: 4, speed: 6.0, damage: 22, range: 3.5, fireRate: 1.2, siegeMult: 1.5, buildTime: 5.5, sight: 15, desc: 'טנק ניגוח הידראולי המיועד לשבירת חומות וצריחים.' },
      { id: 'ir_flak', name: 'Iron Flak-Shell', tier: 2, role: 'antiair', rig: 'beetle', cost: c(120, 65, 25), controlCost: 2, hp: 210, armor: 4, speed: 6.2, damage: 18, range: 20, fireRate: 1.5, aaMultiplier: 2.5, detectorRange: 20, buildTime: 6.5, sight: 20, desc: 'פלטפורמת נ"מ ורדאר משוריינת ניידת.' },
      { id: 'ir_bulwark', name: 'Bastion Tortoise', tier: 2, role: 'combat', rig: 'beetle', cost: c(145, 70, 35), controlCost: 2, hp: 310, armor: 6, speed: 5.4, damage: 26, range: 14, fireRate: 1.0, siegeMult: 1.4, buildTime: 7.5, sight: 17, desc: 'מבצר מהלך הסופג אש כבדה בקלות.' },
      { id: 'ir_artillery', name: 'Dung-Bombardier', tier: 3, role: 'siege', rig: 'beetle', cost: c(200, 125, 70), controlCost: 3, hp: 340, armor: 5, speed: 4.8, damage: 55, range: 25, fireRate: 0.55, aoeRadius: 5.5, siegeMult: 1.7, buildTime: 9.8, sight: 22, desc: 'משגר כדורי סיגים לוהטים לנזק מצור סביבתי כבד.' },
      { id: 'ir_goliath', name: 'Goliath Rhinoceros', tier: 3, role: 'apex', rig: 'beetle', cost: c(290, 180, 120), controlCost: 4, hp: 780, armor: 8, speed: 5.0, damage: 58, range: 12, fireRate: 1.1, aoeRadius: 3.2, siegeMult: 1.85, detectorRange: 18, buildTime: 13.0, sight: 22, desc: 'טיטאן מצור בלתי ניתן לעצירה עם קרן הידראולית ותותח כבד.' }
    ]
  },

  // 3. THE PHANTOMS
  {
    id: 'phantoms',
    name: 'The Phantoms',
    species: 'גמלי שלמה ועכבישים',
    emblem: '🕷️',
    playstyle: 'התגנבות / פגע וברח והתנקשות',
    visualStyle: 'שלדות קרבון שחורות וחדות, לוחות הסוואה אופטית, להבי חיתוך ומגדלי קורים זוהרים.',
    architectureStyle: 'web_spire',
    palette: { primary: '#18181b', secondary: '#27272a', accent: '#a855f7', emissive: '#22d3ee' },
    strengths: [
      'הסוואה אופטית אקטיבית ונזק מארב גבוה במכה ראשונה',
      'פריסת מלכודות רשת-לייזר וצוותי התנקשות חמקניים',
      'זריזות גבוהה לציד יחידות איסוף ומטרות חשופות'
    ],
    weaknesses: [
      'שרידות נמוכה ברגע שמתגלים על ידי חיישני אויב',
      'חלשים בקרבות חזית ממושכים'
    ],
    passive: { id: 'ambush_cloak', name: 'Optical Shroud', desc: 'יחידות מוסוות גורמות +40% נזק מארב במכת הפתיחה שלהן.' },
    statMod: { hpMult: 0.85, armorBonus: -1, buildTimeMult: 0.95 },
    protocol: {
      name: 'Zero-Signature Phantom Mesh',
      desc: 'יחידות קרב מוסוות אוטומטית מחוץ לקרב וזוכות ל-+25% מהירות תנועה.'
    },
    abilities: [
      {
        id: 'ph_ab1',
        name: 'Laser-Web Snare',
        tier: 1,
        cost: c(20, 40, 10),
        cooldown: 22,
        targeting: 'point',
        radius: 8,
        duration: 18,
        desc: 'מציב מלכודת רשת-לייזר המאטה אויבים ב-55% וגורמת נזק מתמשך.'
      },
      {
        id: 'ph_ab2',
        name: 'Mass Veil Cloak',
        tier: 2,
        cost: c(40, 85, 40),
        cooldown: 34,
        targeting: 'point',
        radius: 16,
        duration: 12,
        desc: 'מסווה את כל היחידות הידידותיות באזור המטרה ל-12 שניות.'
      },
      {
        id: 'ph_ab3',
        name: 'Shadow Execution Strike',
        tier: 3,
        cost: c(90, 140, 100),
        cooldown: 50,
        targeting: 'point',
        radius: 10,
        desc: 'מנחית מכת להבי פריזמה מסלוליים הגורמת 240 נזק מיידי באזור.'
      }
    ],
    buildings: {
      base: [
        { name: 'Shadow Cocoon Hub', cost: c(275, 0, 0), hp: 880, controlGain: 12, desc: 'מוצב פיקוד צללים חמקני.' },
        { name: 'Widow Web Citadel', cost: c(400, 140, 75), hp: 1400, controlGain: 17, desc: 'צומת פיקוד מסיבי פחמן עם +20% קצב בנייה.' },
        { name: 'Phantom Shadow Nexus', cost: c(560, 240, 160), hp: 2100, controlGain: 24, desc: 'מגדל רשת אפל המתאם תקיפות התנקשות.' }
      ],
      offense: [
        { name: 'Razor-Thread Needle', cost: c(80, 30, 10), damage: 19, range: 19, fireRate: 1.5, hp: 260, desc: 'צריח צלפים מהיר הפוגע במטרות בודדות.' },
        { name: 'Widow AA Pulse-Web', cost: c(130, 75, 35), damage: 22, range: 23, fireRate: 1.6, aaMultiplier: 2.3, detectorRange: 24, hp: 390, desc: 'מיירט נ"מ עם סורק גילוי מתקדם.' },
        { name: 'Proximity Laser-Mine Spire', cost: c(195, 115, 70), damage: 46, range: 21, fireRate: 0.9, aoeRadius: 5.0, slowFactor: 0.45, hp: 540, desc: 'יורה מטעני רשת המאטים ופוצעים כוחות מתקרבים.' }
      ],
      production: [
        { name: 'Mantis Blade Assembly', cost: c(130, 40, 10), hp: 380, desc: 'מייצר יחידות איסוף, עכבישי מארב וגמלי שלמה חותכים.' },
        { name: 'Stealth Weaver Hangar', cost: c(220, 105, 55), hp: 620, desc: 'מייצר צלפים מוסווים ומיירטי נ"מ.' },
        { name: 'Apex Assassin Crypt', cost: c(325, 185, 120), hp: 900, desc: 'מייצר לוכדי רשתות ומתנקשי על מוסווים.' }
      ],
      tech: [
        { name: 'Optic Refraction Lab', cost: c(115, 60, 30), hp: 340, desc: 'חוקר שבירת אור והסוואה ופותח דרגה 2.' },
        { name: 'Carbon Edge Foundry', cost: c(195, 130, 80), hp: 520, desc: 'פותח כוונות התנקשות ודרגה 3.' },
        { name: 'Shadow Singularity Core', cost: c(300, 200, 150), hp: 780, desc: 'פותח את פרוטוקול Zero-Signature Phantom Mesh.' }
      ],
      control: [
        { name: 'Silk Thread Node', cost: c(65, 20, 5), controlGain: 10, hp: 190, desc: 'עמוד פחמן קל המוסיף +10 נקודות שליטה.' },
        { name: 'Stealth Mesh Relay', cost: c(120, 55, 25), controlGain: 21, hp: 340, desc: 'ממסר מוצפן המוסיף +21 נקודות שליטה.' },
        { name: 'Phantom Web Spire', cost: c(195, 100, 60), controlGain: 35, hp: 520, desc: 'ליבת תקשורת מרכזית (+35 שליטה).' }
      ],
      storage: [
        { name: 'Obsidian Cache Pod', cost: c(70, 15, 5), storageGain: { metal: 650, energy: 300, crystal: 180 }, hp: 270, desc: 'תא אחסון חמקני וקומפקטי.' },
        { name: 'Crystal Silk Vault', cost: c(120, 55, 30), storageGain: { metal: 950, energy: 650, crystal: 420 }, hp: 440, desc: 'כספת מתקדמת לאגירת Bio-Quartz ו-Volt-Plasma.' },
        { name: 'Shadow Reservoir Spire', cost: c(185, 100, 70), storageGain: { metal: 1650, energy: 1150, crystal: 850 }, hp: 700, desc: 'מחסן פחמן עמוק למאגרי עילית.' }
      ],
      defense: [
        { name: 'Laser-Grid Web Wall', cost: c(45, 10, 0), hp: 520, armor: 3, desc: 'גדר לייזר דוקרנית החוסמת תנועת אויב.' },
        { name: 'Shadow Ambush Bunker', cost: c(120, 45, 20), hp: 700, armor: 4, bunkerSlots: 4, damage: 13, range: 19, fireRate: 1.5, desc: 'בונקר מארב ל-4 יחידות היורות מתוכו.' },
        { name: 'Mirage Refraction Bastion', cost: c(200, 100, 60), hp: 1200, armor: 5, shieldAura: 18, detectorRange: 22, desc: 'מעניק שדה הגנה וחושף מסתנני אויב.' }
      ],
      support: [
        { name: 'Nanite Silk Loom', cost: c(90, 45, 10), healRate: 14, supportRadius: 15, hp: 290, desc: 'אורג טלאי פחמן לתיקון יחידות פגועות.' },
        { name: 'Adrenaline Blade Node', cost: c(145, 85, 40), healRate: 14, buffRate: 0.22, buffSpeed: 0.15, supportRadius: 17, hp: 420, desc: 'מאיץ מהירות תנועה וקצב תקיפה למתנקשים סמוכים.' },
        { name: 'Phantom Resonance Spire', cost: c(225, 145, 85), healRate: 20, buffRate: 0.28, buffSpeed: 0.24, supportRadius: 20, hp: 600, desc: 'מגדל תמיכה עילית למהירות ונזק קטלני.' }
      ],
      ability: [
        { name: 'Web-Trap Launcher', cost: c(105, 65, 25), hp: 310, desc: 'פותח פריסת מלכודות Laser-Web Snare.' },
        { name: 'Optical Shroud Tower', cost: c(185, 120, 70), hp: 490, desc: 'פותח הסוואה אזורית Mass Veil Cloak.' },
        { name: 'Orbital Blade Matrix', cost: c(275, 185, 130), hp: 740, desc: 'פותח תקיפת עילית Shadow Execution Strike.' }
      ]
    },
    units: [
      { id: 'ph_harvester', name: 'Silk-Spinner Drone', tier: 1, role: 'harvester', rig: 'spider', cost: c(50, 0, 0), controlCost: 1, hp: 68, armor: 0, speed: 9.0, damage: 5, range: 2.5, fireRate: 1.0, buildTime: 3.8, sight: 15, desc: 'עכביש איסוף זריז הנע בקלות בשטח.' },
      { id: 'ph_stalker', name: 'Stalker Spider', tier: 1, role: 'combat', rig: 'spider', cost: c(60, 20, 10), controlCost: 1, hp: 78, armor: 1, speed: 10.6, damage: 14, range: 12, fireRate: 1.3, canCloak: true, buildTime: 4.0, sight: 17, desc: 'סייר מהיר בעל הסוואה אופטית אקטיבית.' },
      { id: 'ph_mantis', name: 'Razor Mantis', tier: 1, role: 'combat', rig: 'mantis', cost: c(75, 25, 15), controlCost: 1, hp: 92, armor: 1, speed: 10.8, damage: 24, range: 3.5, fireRate: 1.5, canCloak: true, buildTime: 4.5, sight: 16, desc: 'מתנקש פנים-אל-פנים מוסווה למכות מארב חזקות.' },
      { id: 'ph_flak', name: 'Sky-Widow Hunter', tier: 2, role: 'antiair', rig: 'spider', cost: c(105, 60, 30), controlCost: 2, hp: 135, armor: 2, speed: 9.2, damage: 17, range: 20, fireRate: 1.6, aaMultiplier: 2.4, detectorRange: 22, buildTime: 5.8, sight: 22, desc: 'מיירט נ"מ עם מערך חיישנים לגילוי הסוואה והתחפרות.' },
      { id: 'ph_sniper', name: 'Prism-Needle Mantis', tier: 2, role: 'combat', rig: 'mantis', cost: c(125, 75, 45), controlCost: 2, hp: 140, armor: 1, speed: 8.8, damage: 38, range: 22, fireRate: 0.75, canCloak: true, buildTime: 6.5, sight: 22, desc: 'צלף מוסווה ארוך-טווח לציד פועלי אויב.' },
      { id: 'ph_trapweaver', name: 'Web-Weaver Matriarch', tier: 3, role: 'specialist', rig: 'spider', cost: c(175, 115, 75), controlCost: 3, hp: 240, armor: 3, speed: 8.5, damage: 28, range: 16, fireRate: 1.2, slowFactor: 0.45, canCloak: true, buildTime: 8.5, sight: 21, desc: 'יורה רשתות לייזר משתקות המאטות אויבים ב-45%.' },
      { id: 'ph_reaper', name: 'Phantom Apex Reaper', tier: 3, role: 'apex', rig: 'mantis', cost: c(255, 175, 130), controlCost: 4, hp: 410, armor: 4, speed: 11.0, damage: 54, range: 6, fireRate: 1.7, canCloak: true, detectorRange: 22, buildTime: 11.2, sight: 24, desc: 'גמל שלמה עליון מוסווה הקוצר מטרות מפתח בשניות.' }
    ]
  },

  // 4. THE SKY-PIERCERS
  {
    id: 'skypiercers',
    name: 'The Sky-Piercers',
    species: 'צרעות, דבורים ושפיריות',
    emblem: '🐝',
    playstyle: 'עליונות אווירית / ניידות שיא',
    visualStyle: 'שלדות אווירודינמיות, מנועי סילון זעירים, כנפיים מסתובבות, עוקצי פלזמה ומגדלים מוגבהים.',
    architectureStyle: 'elevated_spire',
    palette: { primary: '#1e293b', secondary: '#0f172a', accent: '#eab308', emissive: '#38bdf8' },
    strengths: [
      'תעופה מלאה המדלגת בקלות מעל חומות ומכשולי שטח',
      'מהירות חסרת תקדים וגלי EMP המשביתים צריחים ומגנים',
      'שליטה מוחלטת בקצב המפה והטרדה בכמה חזיתות'
    ],
    weaknesses: [
      'שלדות שבירות עם שריון נמוך (Glass Cannons)',
      'פגיעים מאוד ברגע שהאויב מציב צריחי ויחידות נ"מ'
    ],
    passive: { id: 'jet_wings', name: 'Turbine Dominance', desc: 'כל יחידות הקרב מעופפות, עוקפות מכשולי קרקע וזוכות ל-+15% מהירות.' },
    statMod: { hpMult: 0.84, armorBonus: -1, buildTimeMult: 0.92 },
    protocol: {
      name: 'Supersonic Afterburner Grid',
      desc: 'כל היחידות האוויריות מקבלות +25% מהירות ועוקצי EMP כופלים נזק למגנים.'
    },
    abilities: [
      {
        id: 'sk_ab1',
        name: 'Micro-EMP Pulse',
        tier: 1,
        cost: c(20, 45, 10),
        cooldown: 24,
        targeting: 'point',
        radius: 10,
        duration: 4.5,
        desc: 'משבית צריחי אויב ומרוקן מגנים ברדיוס המטרה ל-4.5 שניות.'
      },
      {
        id: 'sk_ab2',
        name: 'Wasp Airlift Wing',
        tier: 2,
        cost: c(70, 95, 35),
        cooldown: 36,
        targeting: 'point',
        radius: 6,
        desc: 'מנחית כנף של 3 מיירטי Jet-Hornet במהירות מהאוויר.'
      },
      {
        id: 'sk_ab3',
        name: 'Ion Tempest Strike',
        tier: 3,
        cost: c(100, 165, 100),
        cooldown: 55,
        targeting: 'point',
        radius: 14,
        desc: 'מזמן סופת פלזמה ו-EMP הגורמת נזק כבד ומשתקת הגנות ל-6 שניות.'
      }
    ],
    buildings: {
      base: [
        { name: 'Aero-Spire Landing Pad', cost: c(275, 0, 0), hp: 890, controlGain: 12, desc: 'מנחת סילון מוגבה לניהול טייסות.' },
        { name: 'Sky-Citadel Aerodrome', cost: c(410, 145, 65), hp: 1420, controlGain: 17, desc: 'מגדל פיקוד אווירי עם +20% קצב בנייה.' },
        { name: 'Stratosphere Command Spire', cost: c(570, 250, 150), hp: 2150, controlGain: 24, desc: 'מבצר שחקים עליון עם טווח רדאר נרחב.' }
      ],
      offense: [
        { name: 'Stinger Pulse Turret', cost: c(80, 35, 0), damage: 17, range: 18, fireRate: 1.7, hp: 270, desc: 'צריח פלזמה מהיר היורה עוקצים אנרגטיים.' },
        { name: 'Sky-Lock Flak Spire', cost: c(130, 80, 30), damage: 24, range: 24, fireRate: 1.8, aaMultiplier: 2.5, detectorRange: 24, hp: 410, desc: 'צריח נ"מ ארוך-טווח עם מערך גילוי.' },
        { name: 'EMP Arc Discharger', cost: c(195, 130, 65), damage: 34, range: 22, fireRate: 0.9, aoeRadius: 4.5, empDuration: 2.2, hp: 560, desc: 'משחרר ברקי EMP המאטים ומשבשים מטרות.' }
      ],
      production: [
        { name: 'Micro-Jet Flight Deck', cost: c(135, 45, 0), hp: 400, desc: 'משגר רחפני איסוף ומיירטי צרעה מהירים.' },
        { name: 'Turbine Wasp Hangar', cost: c(225, 115, 50), hp: 640, desc: 'בונה צרעות EMP ושפיריות נ"מ.' },
        { name: 'Apex Raptor Sky-Dock', cost: c(330, 195, 115), hp: 920, desc: 'בונה מפציצי פלזמה ושפיריות קרב עליונות.' }
      ],
      tech: [
        { name: 'Aerodynamics Wind-Lab', cost: c(120, 60, 25), hp: 350, desc: 'חוקר מנועי טורבינה ופותח דרגה 2.' },
        { name: 'EMP Capacitor Spire', cost: c(200, 135, 75), hp: 540, desc: 'פותח נשק אלקטרומגנטי ודרגה 3.' },
        { name: 'Supersonic Sky-Core', cost: c(305, 210, 145), hp: 800, desc: 'פותח את פרוטוקול Supersonic Afterburner Grid.' }
      ],
      control: [
        { name: 'Flight Beacon Tower', cost: c(65, 25, 0), controlGain: 10, hp: 210, desc: 'משואת טיסה המוסיפה +10 נקודות שליטה.' },
        { name: 'Radar Vector Relay', cost: c(120, 60, 20), controlGain: 21, hp: 360, desc: 'מגדל ניווט טייסות המוסיף +21 נקודות שליטה.' },
        { name: 'Stratospheric Flight Hub', cost: c(195, 110, 55), controlGain: 35, hp: 540, desc: 'בקר אווירי מרכזי (+35 שליטה).' }
      ],
      storage: [
        { name: 'Fuel & Alloy Silo', cost: c(70, 20, 0), storageGain: { metal: 620, energy: 360, crystal: 160 }, hp: 280, desc: 'מחסן דלק פלזמה ומתכת אווירודינמי.' },
        { name: 'Pressurized Turbine Tank', cost: c(120, 60, 25), storageGain: { metal: 920, energy: 780, crystal: 360 }, hp: 450, desc: 'מגדל אגירת אנרגיה בלחץ גבוה.' },
        { name: 'Sky-Vault Capacitor', cost: c(185, 110, 60), storageGain: { metal: 1550, energy: 1400, crystal: 750 }, hp: 700, desc: 'מאגר ענק ל-Volt-Plasma ו-Bio-Quartz.' }
      ],
      defense: [
        { name: 'Elevated Blast Barrier', cost: c(50, 10, 0), hp: 540, armor: 3, desc: 'חומת הגנה קרקעית המגוננת על מנחתי הבסיס.' },
        { name: 'Sky-Watch Turret Bunker', cost: c(120, 50, 15), hp: 720, armor: 4, bunkerSlots: 4, damage: 13, range: 19, fireRate: 1.5, aaMultiplier: 1.8, desc: 'בונקר תצפית ל-4 יחידות היורות לקרקע ולאוויר.' },
        { name: 'Wind-Shear Shield Spire', cost: c(205, 110, 55), hp: 1220, armor: 5, shieldAura: 20, desc: 'מקרין שדות מגן סביבתיים על מבנים ויחידות.' }
      ],
      support: [
        { name: 'Flight Refuel Pad', cost: c(90, 45, 0), healRate: 15, supportRadius: 16, hp: 300, desc: 'מתקן טייסות מרחפות באוויר.' },
        { name: 'Plasma Capacitor Station', cost: c(145, 90, 35), healRate: 15, shieldRegen: 12, buffSpeed: 0.18, supportRadius: 18, hp: 430, desc: 'מאיץ מהירות טיסה ומטעין אנרגיה ומגנים.' },
        { name: 'Turbo-Overdrive Beacon', cost: c(225, 155, 80), healRate: 21, buffRate: 0.25, buffSpeed: 0.25, supportRadius: 21, hp: 610, desc: 'ממקסם מהירות וקצב אש לטייסת שלמה.' }
      ],
      ability: [
        { name: 'EMP Beacon Emitter', cost: c(105, 70, 25), hp: 320, desc: 'פותח את יכולת Micro-EMP Pulse.' },
        { name: 'Airlift Dispatch Tower', cost: c(185, 125, 65), hp: 500, desc: 'פותח תגבורת אווירית Wasp Airlift Wing.' },
        { name: 'Ion Tempest Spire', cost: c(275, 195, 125), hp: 750, desc: 'פותח מתקפת על Ion Tempest Strike.' }
      ]
    },
    units: [
      { id: 'sk_harvester', name: 'Hover-Bee Gatherer', tier: 1, role: 'harvester', rig: 'wasp', cost: c(50, 10, 0), controlCost: 1, hp: 64, armor: 0, speed: 10.6, isAir: true, damage: 4, range: 2.5, fireRate: 1.0, buildTime: 3.8, sight: 16, desc: 'אספן מעופף הטס ישירות מעל חומות ומצוקים.' },
      { id: 'sk_hornet', name: 'Jet-Hornet', tier: 1, role: 'combat', rig: 'wasp', cost: c(55, 30, 0), controlCost: 1, hp: 74, armor: 0, speed: 12.6, isAir: true, damage: 13, range: 13, fireRate: 1.6, buildTime: 3.8, sight: 19, desc: 'מיירט סילון מהיר במיוחד התוקף מעל כל מכשול.' },
      { id: 'sk_wasp', name: 'Acid-Stinger Wasp', tier: 1, role: 'combat', rig: 'wasp', cost: c(70, 35, 10), controlCost: 1, hp: 88, armor: 1, speed: 11.4, isAir: true, damage: 17, range: 14, fireRate: 1.3, buildTime: 4.3, sight: 19, desc: 'תוקף אוויר-קרקע רב-תכליתי עם עוקץ פלזמה.' },
      { id: 'sk_interceptor', name: 'Dragonfly Interceptor', tier: 2, role: 'antiair', rig: 'dragonfly', cost: c(95, 70, 25), controlCost: 2, hp: 125, armor: 1, speed: 13.4, isAir: true, damage: 16, range: 20, fireRate: 1.8, aaMultiplier: 2.6, detectorRange: 24, buildTime: 5.5, sight: 24, desc: 'שולט בשמיים עם נזק נ"מ גבוה וחיישן גילוי.' },
      { id: 'sk_empwasp', name: 'Volt-EMP Wasp', tier: 2, role: 'specialist', rig: 'wasp', cost: c(115, 85, 35), controlCost: 2, hp: 145, armor: 1, speed: 11.6, isAir: true, damage: 18, range: 16, fireRate: 1.1, empDuration: 2.5, buildTime: 6.2, sight: 21, desc: 'משתק צריחי אויב ומפשיט מגנים במכת EMP.' },
      { id: 'sk_bomber', name: 'Plasma Hornet Bomber', tier: 3, role: 'siege', rig: 'wasp', cost: c(170, 130, 70), controlCost: 3, hp: 230, armor: 2, speed: 10.2, isAir: true, damage: 46, range: 16, fireRate: 0.65, aoeRadius: 5.0, buildTime: 8.5, sight: 22, desc: 'מפיל מטעני פלזמה הרסניים על בסיסים מבוצרים.' },
      { id: 'sk_dragonfly', name: 'Apex Storm-Dragonfly', tier: 3, role: 'apex', rig: 'dragonfly', cost: c(245, 190, 120), controlCost: 4, hp: 390, armor: 3, speed: 12.2, isAir: true, damage: 44, range: 20, fireRate: 1.6, aaMultiplier: 1.8, empDuration: 1.8, detectorRange: 25, buildTime: 11.0, sight: 26, desc: 'ספינת קרב על-קולית המרסקת צבאות ומשתקת הגנות.' }
    ]
  },

  // 5. THE SUB-TERRANS
  {
    id: 'subterrans',
    name: 'The Sub-Terrans',
    species: 'ערצבים, תולעים ונדלים',
    emblem: '🪱',
    playstyle: 'חדירה תת-קרקעית / איגוף ומארב',
    visualStyle: 'מקדחי טיטניום מסתובבים, גוף מחולק-חוליות משוריין, חיישנים סיסמיים כתומים ופירי קידוח.',
    architectureStyle: 'drill_shaft',
    palette: { primary: '#57534e', secondary: '#292524', accent: '#f97316', emissive: '#fb7185' },
    strengths: [
      'יחידות מתחפרות מתחת לקרקע ועוקפות חומות ללא גילוי',
      'התפרצות ממעמקים משחררת גל הלם סיסמי המאט אויבים ופוגע במבנים',
      'אגף מפתיע ישירות בתוך בסיס האויב'
    ],
    weaknesses: [
      'נחשפים על ידי מגדלי ויחידות גילוי סיסמיים',
      'חלשים יותר בקרבות שדה פתוח ובהגנה אווירית'
    ],
    passive: { id: 'seismic_emergence', name: 'Seismic Breach', desc: 'יציאה מהתחפרות משחררת גל הלם המאט אויבים וגורם נזק מוגבר ליסודות מבנים.' },
    statMod: { hpMult: 1.05, armorBonus: 1, buildTimeMult: 1.02 },
    protocol: {
      name: 'Mantle-Breaker Drills',
      desc: 'יחידות מחופרות נעות ב-35% מהר יותר ונזק גל ההלם הסיסמי מוכפל.'
    },
    abilities: [
      {
        id: 'su_ab1',
        name: 'Tectonic Tremor',
        tier: 1,
        cost: c(25, 35, 10),
        cooldown: 24,
        targeting: 'point',
        radius: 12,
        duration: 6,
        desc: 'מערער את הקרקע באזור המטרה, מאט אויבים ב-50% ופוגע במבנים.'
      },
      {
        id: 'su_ab2',
        name: 'Subterranean Worm-Breach',
        tier: 2,
        cost: c(80, 60, 40),
        cooldown: 36,
        targeting: 'point',
        radius: 7,
        desc: 'מזנק 3 יחידות Drill-Mole ישירות מתחת לפני הקרקע באזור המטרה.'
      },
      {
        id: 'su_ab3',
        name: 'Fault-Line Cataclysm',
        tier: 3,
        cost: c(130, 140, 100),
        cooldown: 55,
        targeting: 'point',
        radius: 15,
        desc: 'בקע טקטוני הגורם 220 נזק ליחידות ו-420 נזק למבנים והאטה כבדה.'
      }
    ],
    buildings: {
      base: [
        { name: 'Bore-Shaft Outpost', cost: c(285, 0, 0), hp: 1050, controlGain: 12, desc: 'מוצב פיר קידוח תת-קרקעי משוריין.' },
        { name: 'Deep-Core Excavation Citadel', cost: c(420, 130, 70), hp: 1680, controlGain: 17, desc: 'מרכז חפירה עמוק עם +20% מהירות בנייה.' },
        { name: 'Tectonic Mantle Nexus', cost: c(590, 235, 155), hp: 2550, controlGain: 24, desc: 'מתחם פיקוד גיאותרמי עוצמתי.' }
      ],
      offense: [
        { name: 'Seismic Thumper Turret', cost: c(85, 25, 5), damage: 18, range: 17, fireRate: 1.3, slowFactor: 0.25, hp: 360, desc: 'צריח פטיש סיסמי המזעזע ומאט יחידות קרקע.' },
        { name: 'Magma-Flak Bore Spire', cost: c(140, 75, 30), damage: 22, range: 22, fireRate: 1.5, aaMultiplier: 2.3, detectorRange: 26, hp: 500, desc: 'הגנת נ"מ בשילוב חיישן סונאר סיסמי לטווח ארוך.' },
        { name: 'Magma Eruption Mortar', cost: c(215, 120, 70), damage: 54, range: 28, fireRate: 0.55, aoeRadius: 6.0, hp: 740, desc: 'מרגמת מאגמה המרסקת מערכי אויב.' }
      ],
      production: [
        { name: 'Mole-Drill Tunnel Bay', cost: c(135, 35, 5), hp: 480, desc: 'מייצר פועלי קידוח וחפרפרות תקיפה.' },
        { name: 'Segmented Crawler Shaft', cost: c(225, 105, 50), hp: 760, desc: 'מייצר נדלי מנהרות וסיירים נגד אוויר.' },
        { name: 'Leviathan Core Foundry', cost: c(340, 185, 115), hp: 1120, desc: 'מייצר תולעי מצור וענקים טקטוניים.' }
      ],
      tech: [
        { name: 'Seismic Sonar Lab', cost: c(120, 55, 25), hp: 410, desc: 'חוקר מקדחי עומק ופותח דרגה 2.' },
        { name: 'Geothermal Pressure Vault', cost: c(205, 125, 75), hp: 620, desc: 'פותח טכנולוגיית גלי הלם ודרגה 3.' },
        { name: 'Mantle-Breaker Core', cost: c(310, 200, 145), hp: 900, desc: 'פותח את פרוטוקול Mantle-Breaker Drills.' }
      ],
      control: [
        { name: 'Seismic Ping Stake', cost: c(65, 20, 0), controlGain: 10, hp: 250, desc: 'משדר אקוסטי תת-קרקעי (+10 נקודות שליטה).' },
        { name: 'Tectonic Relay Shaft', cost: c(125, 55, 20), controlGain: 21, hp: 430, desc: 'צומת תקשורת תת-קרקעי (+21 נקודות שליטה).' },
        { name: 'Mantle Command Array', cost: c(200, 100, 60), controlGain: 35, hp: 670, desc: 'רשת פיקוד עמוקה (+35 שליטה).' }
      ],
      storage: [
        { name: 'Excavated Ore Bunker', cost: c(75, 15, 0), storageGain: { metal: 750, energy: 250, crystal: 180 }, hp: 360, desc: 'מחסן מחצבים תת-קרקעי ממוגן.' },
        { name: 'Thermal Crust Silo', cost: c(130, 50, 25), storageGain: { metal: 1050, energy: 650, crystal: 400 }, hp: 570, desc: 'תא לחץ לאגירת אנרגיה וקריסטלים.' },
        { name: 'Deep-Vein Treasury', cost: c(200, 100, 65), storageGain: { metal: 1800, energy: 1100, crystal: 800 }, hp: 900, desc: 'מאגר משאבים אדיר במעמקי הקרקע.' }
      ],
      defense: [
        { name: 'Titanium Trench Wall', cost: c(50, 0, 0), hp: 700, armor: 5, desc: 'חומת שוחה מטיטניום החוסמת כוחות שטח.' },
        { name: 'Sub-Surface Bunker Shaft', cost: c(125, 40, 15), hp: 880, armor: 5, bunkerSlots: 4, damage: 13, range: 18, fireRate: 1.4, desc: 'בונקר תת-קרקעי המכיל 4 לוחמים היורים מתוכו.' },
        { name: 'Crust-Shield Bastion', cost: c(215, 100, 55), hp: 1500, armor: 7, shieldAura: 20, detectorRange: 24, desc: 'מבצר משוריין עם גילוי סיסמי והילת מגן.' }
      ],
      support: [
        { name: 'Core Weld Pit', cost: c(95, 45, 0), healRate: 16, supportRadius: 15, hp: 360, desc: 'מתקן שלדות קידוח ושריון חוליות.' },
        { name: 'Thermal Resonance Node', cost: c(155, 85, 35), healRate: 17, buffArmor: 2, buffSpeed: 0.15, supportRadius: 17, hp: 520, desc: 'מרפא ומחזק שריון ומהירות ליחידות סמוכות.' },
        { name: 'Tectonic Overdrive Spire', cost: c(235, 145, 85), healRate: 23, buffRate: 0.22, buffArmor: 3, supportRadius: 20, hp: 740, desc: 'מעצים בעלי ברית באנרגיה גיאותרמית לקרב.' }
      ],
      ability: [
        { name: 'Tremor Thumper Rig', cost: c(110, 65, 25), hp: 360, desc: 'פותח את יכולת Tectonic Tremor.' },
        { name: 'Sub-Surface Breach Pod', cost: c(190, 120, 65), hp: 560, desc: 'פותח מארב תת-קרקעי Subterranean Worm-Breach.' },
        { name: 'Fault-Line Core', cost: c(280, 190, 130), hp: 850, desc: 'פותח את מתקפת העל Fault-Line Cataclysm.' }
      ]
    },
    units: [
      { id: 'su_harvester', name: 'Bore-Mole Worker', tier: 1, role: 'harvester', rig: 'worm', cost: c(50, 0, 0), controlCost: 1, hp: 82, armor: 1, speed: 8.2, canBurrow: true, damage: 5, range: 2.5, fireRate: 1.0, buildTime: 4.0, sight: 14, desc: 'פועל קידוח המסוגל להתחפר ולהסתתר מפני פושטים.' },
      { id: 'su_mole', name: 'Drill-Mole Striker', tier: 1, role: 'combat', rig: 'worm', cost: c(65, 20, 0), controlCost: 1, hp: 115, armor: 2, speed: 8.4, canBurrow: true, damage: 16, range: 4.0, fireRate: 1.3, siegeMult: 1.35, buildTime: 4.4, sight: 15, desc: 'לוחם חופר המגיח מאחורי חומות האויב.' },
      { id: 'su_crawler', name: 'Seismic Worm-Spitter', tier: 1, role: 'combat', rig: 'worm', cost: c(75, 25, 10), controlCost: 1, hp: 105, armor: 1, speed: 7.8, canBurrow: true, damage: 15, range: 13, fireRate: 1.2, buildTime: 4.8, sight: 17, desc: 'תולעת משוריינת היורה מטחי סיגים לוהטים.' },
      { id: 'su_flak', name: 'Sonar Cricket AA', tier: 2, role: 'antiair', rig: 'centipede', cost: c(110, 65, 25), controlCost: 2, hp: 160, armor: 2, speed: 7.6, damage: 16, range: 20, fireRate: 1.6, aaMultiplier: 2.3, detectorRange: 24, buildTime: 6.0, sight: 21, desc: 'הלך נ"מ ואקוסטיקה החושף מוסווים ומחופרים.' },
      { id: 'su_centipede', name: 'Tunneling Centipede', tier: 2, role: 'combat', rig: 'centipede', cost: c(135, 70, 35), controlCost: 2, hp: 230, armor: 3, speed: 8.8, canBurrow: true, damage: 26, range: 11, fireRate: 1.3, siegeMult: 1.45, buildTime: 6.6, sight: 18, desc: 'זחל איגוף מהיר עם לסתות ירי מסתובבות.' },
      { id: 'su_wyrm', name: 'Magma Siege-Wyrm', tier: 3, role: 'siege', rig: 'worm', cost: c(185, 120, 75), controlCost: 3, hp: 310, armor: 4, speed: 7.0, canBurrow: true, damage: 46, range: 20, fireRate: 0.65, aoeRadius: 5.0, siegeMult: 1.65, buildTime: 9.0, sight: 21, desc: 'מגיח מתחת לבסיסים ומפציץ יסודות במאגמה.' },
      { id: 'su_colossus', name: 'Tectonic Leviathan', tier: 3, role: 'apex', rig: 'centipede', cost: c(265, 175, 125), controlCost: 4, hp: 620, armor: 6, speed: 7.4, canBurrow: true, damage: 48, range: 12, fireRate: 1.3, aoeRadius: 3.5, siegeMult: 1.75, detectorRange: 22, buildTime: 11.8, sight: 22, desc: 'ענק תת-קרקעי הממוטט בסיסים שלמים מלמטה.' }
    ]
  },

  // 6. THE PARASITES
  {
    id: 'parasites',
    name: 'The Parasites',
    species: 'יתושים, פרעושים וקרציות',
    emblem: '🦟',
    playstyle: 'החלשת אויב / שאיבה והשתלטות',
    visualStyle: 'צלליות חדות ומאיימות, צינוריות שאיבה זוהרות, עורקי אנרגיה סגולים-אדומים ומגדלי שאיבה.',
    architectureStyle: 'siphon_spire',
    palette: { primary: '#1f1627', secondary: '#110b16', accent: '#e11d48', emissive: '#d946ef' },
    strengths: [
      'שאיבת חיים ומשאבים מרפאה את היחידות וגוזלת Volt-Plasma מהאויב',
      'וירוסים מחלישים המורידים מהירות ונזק של אויבים',
      'יכולת השתלטות מרחוק (Hijack) ההופכת יחידות אויב לשלכם'
    ],
    weaknesses: [
      'כוח אש גולמי חלש יחסית ללא החלשות או יחידות מוחטפות',
      'תלויים בלחימה צמודה ובמגע עם אויבים כדי לשמר חיים'
    ],
    passive: { id: 'siphon_drain', name: 'Bio-Tech Siphon', desc: 'התקפות מרפאות את היחידה ב-30% מהנזק שנגרם ושואבות Volt-Plasma.' },
    statMod: { hpMult: 0.92, armorBonus: 0, buildTimeMult: 0.95 },
    protocol: {
      name: 'Neural Hive-Virus',
      desc: 'ריפוי השאיבה עולה ל-50%, משך הווירוס מתארך וזמן הטעינה של Hijack מתקצר ב-40%.'
    },
    abilities: [
      {
        id: 'pa_ab1',
        name: 'Malware Injection',
        tier: 1,
        cost: c(15, 40, 15),
        cooldown: 22,
        targeting: 'point',
        radius: 11,
        duration: 9,
        desc: 'מדביק Biobots של האויב באזור ומקצץ מהירות ונזק למשך 9 שניות.'
      },
      {
        id: 'pa_ab2',
        name: 'Mass Siphon Cloud',
        tier: 2,
        cost: c(40, 85, 50),
        cooldown: 35,
        targeting: 'point',
        radius: 13,
        duration: 8,
        desc: 'יוצר ענן השואב חיים מאויבים ומעביר בריאות לטפילים סמוכים.'
      },
      {
        id: 'pa_ab3',
        name: 'Override Plague',
        tier: 3,
        cost: c(90, 150, 120),
        cooldown: 55,
        targeting: 'point',
        radius: 12,
        desc: 'משתלט מיד על עד 2 יחידות קרב של האויב ומשבית צריחים סמוכים ל-7 שניות.'
      }
    ],
    buildings: {
      base: [
        { name: 'Proboscis Host Node', cost: c(275, 0, 0), hp: 920, controlGain: 12, desc: 'מוצב פיקוד ושאיבה ביו-מכני.' },
        { name: 'Crimson Vein Citadel', cost: c(410, 135, 75), hp: 1480, controlGain: 17, desc: 'מצודת עורקים פועמת עם +20% קצב בנייה.' },
        { name: 'Overlord Parasite Nexus', cost: c(580, 240, 165), hp: 2280, controlGain: 24, desc: 'ליבת שליטה עצבית עליונה.' }
      ],
      offense: [
        { name: 'Leech Needle Turret', cost: c(80, 30, 10), damage: 15, range: 18, fireRate: 1.6, hp: 300, desc: 'צריח מחטים מהיר היורה חצי שאיבה.' },
        { name: 'Tick-Flak Virus Spire', cost: c(135, 75, 35), damage: 21, range: 23, fireRate: 1.6, aaMultiplier: 2.3, detectorRange: 23, hp: 440, desc: 'מיירט נ"מ עם סורק ביו-אופטי לגילוי אויבים.' },
        { name: 'Plague Siphon Tower', cost: c(205, 125, 75), damage: 36, range: 24, fireRate: 0.9, aoeRadius: 4.5, slowFactor: 0.35, hp: 620, desc: 'מגדל ויראלי הפולט קשתות נזק והאטה אזוריות.' }
      ],
      production: [
        { name: 'Larva Leech Vat', cost: c(130, 40, 10), hp: 420, desc: 'מייצר קרציות שאיבה ויתושי מחט.' },
        { name: 'Virus Vector Foundry', cost: c(220, 110, 55), hp: 670, desc: 'מייצר פרעושי וירוס, טנקי-קרצייה ונ"מ.' },
        { name: 'Mind-Flayer Spire', cost: c(330, 190, 125), hp: 980, desc: 'מייצר יחידות Hijack ושליטי טפילים עליונים.' }
      ],
      tech: [
        { name: 'Malware Synthesis Lab', cost: c(115, 60, 30), hp: 360, desc: 'חוקר וירוסים עצביים ופותח דרגה 2.' },
        { name: 'Vein-Link Bio-Core', cost: c(200, 130, 80), hp: 560, desc: 'פותח פרוטוקולי השתלטות ודרגה 3.' },
        { name: 'Neural Plague Nexus', cost: c(305, 205, 155), hp: 820, desc: 'פותח את פרוטוקול Neural Hive-Virus.' }
      ],
      control: [
        { name: 'Host Antenna Post', cost: c(65, 20, 5), controlGain: 10, hp: 210, desc: 'אנטנת שידור טפילית (+10 נקודות שליטה).' },
        { name: 'Synapse Vein Tower', cost: c(120, 55, 25), controlGain: 21, hp: 370, desc: 'מגדל רשת עצבית (+21 נקודות שליטה).' },
        { name: 'Mind-Web Cathedral', cost: c(195, 105, 65), controlGain: 35, hp: 560, desc: 'צריח שליטת המונים (+35 שליטה).' }
      ],
      storage: [
        { name: 'Vein Sac Silo', cost: c(70, 20, 5), storageGain: { metal: 620, energy: 340, crystal: 220 }, hp: 300, desc: 'מכל אנרגיה ומינרלים בלחץ גבוה.' },
        { name: 'Crystal Siphon Vat', cost: c(125, 55, 30), storageGain: { metal: 920, energy: 700, crystal: 480 }, hp: 480, desc: 'מיכל ייעודי ל-Bio-Quartz ו-Volt-Plasma.' },
        { name: 'Crimson Vault Organ', cost: c(190, 105, 70), storageGain: { metal: 1600, energy: 1200, crystal: 920 }, hp: 740, desc: 'מאגר ענק ביו-מכני לכל המשאבים.' }
      ],
      defense: [
        { name: 'Thorn-Vein Barrier', cost: c(45, 10, 0), hp: 560, armor: 3, desc: 'חומת קוצים ארגמנית החוסמת פולשים.' },
        { name: 'Host Carapace Bunker', cost: c(120, 45, 20), hp: 760, armor: 4, bunkerSlots: 4, damage: 12, range: 18, fireRate: 1.5, desc: 'בונקר מקושר ל-4 לוחמים היורים בבטחה מתוכו.' },
        { name: 'Bio-Barrier Bastion', cost: c(205, 105, 60), hp: 1300, armor: 5, shieldAura: 20, desc: 'מקרין מגן אנרגיה משקם למבנים וליחידות.' }
      ],
      support: [
        { name: 'Transfusion Bay', cost: c(90, 45, 10), healRate: 16, supportRadius: 16, hp: 320, desc: 'מזרים אנרגיה לתיקון יחידות טפילים סמוכות.' },
        { name: 'Virus Overclock Gland', cost: c(150, 90, 40), healRate: 16, buffRate: 0.2, supportRadius: 18, hp: 460, desc: 'מרפא בעלי ברית ומאיץ קצב תקיפה ב-+20%.' },
        { name: 'Crimson Apex Shrine', cost: c(230, 150, 90), healRate: 24, buffRate: 0.25, buffSpeed: 0.18, supportRadius: 21, hp: 660, desc: 'צריח תמיכה עילית לשימור חיים ומהירות אש.' }
      ],
      ability: [
        { name: 'Malware Broadcast Spire', cost: c(105, 65, 30), hp: 330, desc: 'פותח את יכולת Malware Injection.' },
        { name: 'Vortex Siphon Tower', cost: c(185, 125, 75), hp: 520, desc: 'פותח ענן שאיבה Mass Siphon Cloud.' },
        { name: 'Override Plague Core', cost: c(280, 195, 140), hp: 780, desc: 'פותח השתלטות המונית Override Plague.' }
      ]
    },
    units: [
      { id: 'pa_harvester', name: 'Siphon-Tick', tier: 1, role: 'harvester', rig: 'tick', cost: c(50, 5, 0), controlCost: 1, hp: 75, armor: 0, speed: 8.8, damage: 5, range: 2.5, fireRate: 1.0, lifeSteal: 0.3, buildTime: 3.8, sight: 14, desc: 'קרציית איסוף החוצבת משאבים ושואבת אנרגיה.' },
      { id: 'pa_mosquito', name: 'Needle Mosquito', tier: 1, role: 'combat', rig: 'mosquito', cost: c(60, 25, 5), controlCost: 1, hp: 82, armor: 0, speed: 10.6, isAir: true, damage: 11, range: 12, fireRate: 1.5, lifeSteal: 0.35, buildTime: 4.0, sight: 17, desc: 'טפיל מעופף מהיר המרפא עצמו בכל פגיעה.' },
      { id: 'pa_flea', name: 'Virus Flea', tier: 1, role: 'combat', rig: 'tick', cost: c(65, 25, 10), controlCost: 1, hp: 96, armor: 1, speed: 9.8, damage: 13, range: 11, fireRate: 1.3, virusDebuff: true, buildTime: 4.3, sight: 16, desc: 'מדביק מטרות בווירוס המקצץ מהירות וכוח אש.' },
      { id: 'pa_flak', name: 'Sky-Leech AA', tier: 2, role: 'antiair', rig: 'mosquito', cost: c(105, 65, 30), controlCost: 2, hp: 145, armor: 1, speed: 10.2, isAir: true, damage: 15, range: 20, fireRate: 1.6, aaMultiplier: 2.4, detectorRange: 22, lifeSteal: 0.25, buildTime: 5.8, sight: 22, desc: 'צייד נ"מ מעופף עם אופטיקת גילוי.' },
      { id: 'pa_leech', name: 'Vampiric Tick-Tank', tier: 2, role: 'combat', rig: 'tick', cost: c(125, 70, 40), controlCost: 2, hp: 205, armor: 3, speed: 7.8, damage: 22, range: 13, fireRate: 1.2, lifeSteal: 0.45, virusDebuff: true, buildTime: 6.4, sight: 18, desc: 'משמר עצמו בלב הקרב באמצעות שאיבה אינטנסיבית.' },
      { id: 'pa_hijacker', name: 'Mind-Hijack Parasite', tier: 3, role: 'specialist', rig: 'mosquito', cost: c(175, 120, 85), controlCost: 3, hp: 220, armor: 2, speed: 9.2, damage: 18, range: 16, fireRate: 1.1, canHijack: true, lifeSteal: 0.35, buildTime: 8.5, sight: 21, desc: 'מתביית על Biobots של האויב ומשתלט עליהם לצד שלך.' },
      { id: 'pa_queen', name: 'Crimson Overlord', tier: 3, role: 'apex', rig: 'tick', cost: c(255, 180, 130), controlCost: 4, hp: 460, armor: 4, speed: 8.6, damage: 38, range: 16, fireRate: 1.4, aoeRadius: 3.0, lifeSteal: 0.45, virusDebuff: true, canHijack: true, detectorRange: 22, buildTime: 11.2, sight: 23, desc: 'שליט-על טפילי השואב מחלקות שלמות ומשתלט על מטרות עילית.' }
    ]
  },

  // 7. THE BIO-LUMES
  {
    id: 'biolumes',
    name: 'The Bio-Lumes',
    species: 'גחליליות ופרפרים',
    emblem: '🦋',
    playstyle: 'ארטילריית לייזר ארוכת-טווח ומגנים',
    visualStyle: 'כנפיים קריסטליות שקופות, לוחות סולאריים זוהרים, מראות מלוטשות ומגדלי פריזמה קורנים.',
    architectureStyle: 'prism_tower',
    palette: { primary: '#e2e8f0', secondary: '#475569', accent: '#06b6d4', emissive: '#67e8f9' },
    strengths: [
      'ארטילריית לייזר סולארית לטווח קיצוני ודיוק גבוה',
      'מגני אנרגיה מתחדשים על כל היחידות והמבנים',
      'הבזקי אור מסנוורים הגורמים לאויב להחטיא יריות'
    ],
    weaknesses: [
      'חלשים מאוד בקרב מגע צמוד',
      'דורשים מיקום מדויק וניהול קפדני של Volt-Plasma'
    ],
    passive: { id: 'solar_shields', name: 'Prismatic Aegis', desc: 'כל היחידות והמבנים מצוידים במגן אנרגיה נטען (+35% ספיגת נזק).' },
    statMod: { hpMult: 0.85, armorBonus: 0, baseShield: 0.35, buildTimeMult: 1.0 },
    protocol: {
      name: 'Harmonic Prism Convergence',
      desc: 'קיבולת המגנים עולה ב-+40% וטווח קרני הלייזר גדל ב-+20%.'
    },
    abilities: [
      {
        id: 'bi_ab1',
        name: 'Blinding Solar Flare',
        tier: 1,
        cost: c(15, 45, 15),
        cooldown: 22,
        targeting: 'point',
        radius: 12,
        duration: 8,
        desc: 'מפוצץ הבזק סולארי המסנוור אויבים (45% סיכוי החטאה) ל-8 שניות.'
      },
      {
        id: 'bi_ab2',
        name: 'Prismatic Shield Dome',
        tier: 2,
        cost: c(35, 95, 45),
        cooldown: 35,
        targeting: 'point',
        radius: 15,
        duration: 10,
        desc: 'טוען מיד 180 נקודות מגן לכל בעלי הברית באזור המטרה.'
      },
      {
        id: 'bi_ab3',
        name: 'Orbital Solar Beam',
        tier: 3,
        cost: c(85, 175, 115),
        cooldown: 55,
        targeting: 'point',
        radius: 10,
        desc: 'ממקד קרן שמש מסלולית הגורמת 320 נזק מיידי באזור.'
      }
    ],
    buildings: {
      base: [
        { name: 'Solar Mirror Hub', cost: c(280, 0, 0), hp: 860, controlGain: 12, desc: 'מוצב מראות סולארי מוגן במגן אנרגיה.' },
        { name: 'Prism Citadel Spire', cost: c(415, 145, 75), hp: 1380, controlGain: 17, desc: 'מגדל קריסטל המאיץ בנייה ב-+20%.' },
        { name: 'Helios Monarch Nexus', cost: c(580, 250, 165), hp: 2150, controlGain: 24, desc: 'ארמון שמש מונומנטלי המפיץ אנרגיה לכל המפה.' }
      ],
      offense: [
        { name: 'Prism Focus Turret', cost: c(80, 40, 10), damage: 19, range: 21, fireRate: 1.3, hp: 280, desc: 'צריח לייזר סולארי לטווח ארוך.' },
        { name: 'Lumen AA Mirror Array', cost: c(135, 80, 35), damage: 23, range: 25, fireRate: 1.6, aaMultiplier: 2.4, detectorRange: 24, hp: 410, desc: 'קרן פוטונים החושפת הסוואה ומפילה כלי טיס.' },
        { name: 'Solar Lance Artillery', cost: c(210, 140, 80), damage: 60, range: 33, fireRate: 0.55, aoeRadius: 4.5, hp: 580, desc: 'מגדל ארטילריה סולארית לטווח קיצוני.' }
      ],
      production: [
        { name: 'Solar Wing Loom', cost: c(130, 45, 10), hp: 390, desc: 'מייצר גחליליות איסוף וגחליליות לייזר וסנוור.' },
        { name: 'Iridescent Mirror Bay', cost: c(220, 115, 55), hp: 630, desc: 'מייצר פרפרי פריזמה ורחפני נ"מ.' },
        { name: 'Radiant Monarch Hangar', cost: c(330, 195, 125), hp: 920, desc: 'מייצר ארטילריית לייזר וספינות דגל זוהרות.' }
      ],
      tech: [
        { name: 'Refraction Optics Lab', cost: c(120, 65, 30), hp: 350, desc: 'חוקר עדשות סולאריות ופותח דרגה 2.' },
        { name: 'Photon Capacitor Core', cost: c(200, 135, 80), hp: 540, desc: 'פותח מגני פריזמה ודרגה 3.' },
        { name: 'Helios Harmonic Observatory', cost: c(305, 215, 155), hp: 800, desc: 'פותח את פרוטוקול Harmonic Prism Convergence.' }
      ],
      control: [
        { name: 'Lumen Beacon Crystal', cost: c(65, 25, 5), controlGain: 10, hp: 200, desc: 'עמוד קריסטל סולארי (+10 נקודות שליטה).' },
        { name: 'Mirror Relay Spire', cost: c(120, 60, 25), controlGain: 21, hp: 350, desc: 'ממסר מראה ממוקד (+21 נקודות שליטה).' },
        { name: 'Prism Network Spire', cost: c(195, 110, 65), controlGain: 35, hp: 540, desc: 'מערך פיקוד קורן (+35 שליטה).' }
      ],
      storage: [
        { name: 'Solar Cell Silo', cost: c(70, 20, 5), storageGain: { metal: 600, energy: 400, crystal: 220 }, hp: 280, desc: 'תא אגירה יעיל ל-Volt-Plasma ומינרלים.' },
        { name: 'Crystalline Battery Vault', cost: c(120, 60, 30), storageGain: { metal: 900, energy: 850, crystal: 460 }, hp: 450, desc: 'סוללת קריסטל להרחבת מאגרי אנרגיה.' },
        { name: 'Helios Prism Treasury', cost: c(185, 110, 70), storageGain: { metal: 1550, energy: 1450, crystal: 900 }, hp: 700, desc: 'כספת אנרגיה וקריסטל עצומה.' }
      ],
      defense: [
        { name: 'Refractor Light Wall', cost: c(45, 15, 0), hp: 500, armor: 3, desc: 'מחסום קריסטל ממוגן החוסם תנועה קרקעית.' },
        { name: 'Prism Canopy Bunker', cost: c(120, 50, 20), hp: 680, armor: 4, bunkerSlots: 4, damage: 14, range: 21, fireRate: 1.4, desc: 'בונקר ממוגן ל-4 יחידות היורות לטווח רחוק.' },
        { name: 'Aegis Mirror Bastion', cost: c(210, 115, 65), hp: 1180, armor: 5, shieldAura: 28, desc: 'מקרין מגני אנרגיה חזקים ליחידות ולמבנים סמוכים.' }
      ],
      support: [
        { name: 'Solar Recharge Pad', cost: c(90, 50, 10), healRate: 12, shieldRegen: 16, supportRadius: 16, hp: 300, desc: 'טוען מגני אנרגיה במהירות ומתקן שלדות.' },
        { name: 'Blinding Beacon Node', cost: c(150, 95, 40), healRate: 14, shieldRegen: 20, buffRate: 0.16, supportRadius: 18, hp: 440, desc: 'משקם מגנים ומאיץ קצב ירי של קרני לייזר.' },
        { name: 'Radiant Aura Pylon', cost: c(230, 160, 90), healRate: 18, shieldRegen: 28, buffRate: 0.24, supportRadius: 21, hp: 620, desc: 'קריסטל תמיכה עילית העוטף בעלי ברית באור מגן.' }
      ],
      ability: [
        { name: 'Flare Projector Spire', cost: c(105, 70, 30), hp: 320, desc: 'פותח את יכולת הסנוור Blinding Solar Flare.' },
        { name: 'Prismatic Aegis Tower', cost: c(185, 130, 75), hp: 500, desc: 'פותח טעינת מגנים Prismatic Shield Dome.' },
        { name: 'Orbital Mirror Array', cost: c(280, 200, 140), hp: 760, desc: 'פותח תקיפת-על Orbital Solar Beam.' }
      ]
    },
    units: [
      { id: 'bi_harvester', name: 'Solar Firefly Drone', tier: 1, role: 'harvester', rig: 'firefly', cost: c(50, 10, 0), controlCost: 1, hp: 62, shield: 28, armor: 0, speed: 9.2, damage: 4, range: 2.5, fireRate: 1.0, buildTime: 3.8, sight: 15, desc: 'גחלילית איסוף ממוגנת במגן סולארי.' },
      { id: 'bi_firefly', name: 'Laser Firefly', tier: 1, role: 'combat', rig: 'firefly', cost: c(55, 30, 5), controlCost: 1, hp: 66, shield: 32, armor: 0, speed: 9.6, damage: 14, range: 17, fireRate: 1.25, buildTime: 4.0, sight: 19, desc: 'לוחם קרן לייזר ארוכת-טווח; פגיע בקרב מגע.' },
      { id: 'bi_flare', name: 'Dazzler Firefly', tier: 1, role: 'combat', rig: 'firefly', cost: c(65, 35, 15), controlCost: 1, hp: 76, shield: 38, armor: 0, speed: 9.4, damage: 13, range: 16, fireRate: 1.2, blindDuration: 3.0, buildTime: 4.4, sight: 19, desc: 'יורה הבזקים מסנוורים הגורמים לתוקפים להחטיא.' },
      { id: 'bi_flak', name: 'Photon Glider AA', tier: 2, role: 'antiair', rig: 'butterfly', cost: c(100, 70, 30), controlCost: 2, hp: 115, shield: 55, armor: 1, speed: 10.4, isAir: true, damage: 17, range: 22, fireRate: 1.6, aaMultiplier: 2.4, detectorRange: 23, buildTime: 5.8, sight: 23, desc: 'פרפר הגנה אווירית עם אופטיקת גילוי.' },
      { id: 'bi_butterfly', name: 'Prism Butterfly', tier: 2, role: 'combat', rig: 'butterfly', cost: c(120, 80, 40), controlCost: 2, hp: 135, shield: 75, armor: 1, speed: 9.0, isAir: true, damage: 24, range: 20, fireRate: 1.2, shieldAura: 15, buildTime: 6.4, sight: 21, desc: 'מקרין פעימות מגן תוך חיתוך אויבים בקרני פריזמה.' },
      { id: 'bi_artillery', name: 'Solar Lance Moth', tier: 3, role: 'siege', rig: 'butterfly', cost: c(175, 135, 80), controlCost: 3, hp: 175, shield: 90, armor: 1, speed: 7.2, damage: 52, range: 29, fireRate: 0.55, aoeRadius: 4.2, buildTime: 8.8, sight: 26, desc: 'ארטילריית לייזר לטווח עצום הצולפת ממרחק בטוח.' },
      { id: 'bi_monarch', name: 'Helios Monarch', tier: 3, role: 'apex', rig: 'butterfly', cost: c(245, 195, 135), controlCost: 4, hp: 330, shield: 200, armor: 3, speed: 8.4, isAir: true, damage: 46, range: 24, fireRate: 1.35, aoeRadius: 3.0, blindDuration: 2.5, detectorRange: 24, buildTime: 11.4, sight: 26, desc: 'ספינת הדגל הקריסטלית המסנוורת אויבים ומקרינה מגנים.' }
    ]
  },

  // 8. THE JUNK-WEAVERS
  {
    id: 'junkweavers',
    name: 'The Junk-Weavers',
    species: 'תיקנים וזבובים',
    emblem: '🪳',
    playstyle: 'התשה / חומצה ומיחזור שרידים',
    visualStyle: 'לוחות גרוטאות מרותכים, חלקי חילוף מאולתרים, מיכלי חומצה ירוקה דולפים וסימוני סכנה.',
    architectureStyle: 'scrap_mound',
    palette: { primary: '#785a3c', secondary: '#3f2e1e', accent: '#84cc16', emissive: '#a3e635' },
    strengths: [
      'עמידות קיצונית ויכולת הישרדות בקרבות התשה',
      'יחידות מושמדות משחררות ענני חומצה רעילים הפוגעים באויבים',
      'ממחזרים שרידי Biobots בשדה הקרב ליצירת משאבים או יחידות מאולתרות'
    ],
    weaknesses: [
      'טווח נשק קצר יותר ודיוק נמוך יחסית',
      'מגיעים לשיא יעילותם רק כשיש הריסות ואזורי חומצה פעילים'
    ],
    passive: { id: 'acid_scavenge', name: 'Toxic Salvage', desc: 'במותן מתפוצצות היחידות לענני חומצה; מיחזור שרידים מניב משאבים ויחידות.' },
    statMod: { hpMult: 1.16, armorBonus: 1, buildTimeMult: 0.96 },
    protocol: {
      name: 'Bio-Hazard Scrap Reactor',
      desc: 'נזק ענני החומצה מוכפל ומיחזור שרידים מרפא יחידות סמוכות.'
    },
    abilities: [
      {
        id: 'ju_ab1',
        name: 'Corrosive Barrel Drop',
        tier: 1,
        cost: c(25, 30, 0),
        cooldown: 22,
        targeting: 'point',
        radius: 10,
        duration: 12,
        desc: 'מפיל חביות חומצה דולפות היוצרות שלולית רעילה ל-12 שניות.'
      },
      {
        id: 'ju_ab2',
        name: 'Scrap-Bot Reanimation',
        tier: 2,
        cost: c(50, 50, 30),
        cooldown: 34,
        targeting: 'point',
        radius: 18,
        desc: 'מרכיב מיד שרידי קרב סמוכים ליחידות Scrap-Roach Brawler.'
      },
      {
        id: 'ju_ab3',
        name: 'Meltdown Acid Rain',
        tier: 3,
        cost: c(120, 130, 90),
        cooldown: 55,
        targeting: 'point',
        radius: 16,
        duration: 14,
        desc: 'ממטיר גשם חומצי רדיואקטיבי הגורם נזק מתמשך כבד ל-14 שניות.'
      }
    ],
    buildings: {
      base: [
        { name: 'Scrap-Heap Command Hub', cost: c(275, 0, 0), hp: 1150, armor: 3, controlGain: 12, desc: 'מבצר גרוטאות מרותך שמסרב ליפול.' },
        { name: 'Rust-Fortress Reactor', cost: c(410, 125, 65), hp: 1850, armor: 5, controlGain: 17, desc: 'מפעל פיקוד מחוזק המאיץ בנייה ב-+20%.' },
        { name: 'Wasteland Overlord Mound', cost: c(575, 225, 145), hp: 2800, armor: 6, controlGain: 24, desc: 'מצודת גרוטאות רדיואקטיבית אדירה.' }
      ],
      offense: [
        { name: 'Nail-Spitter Scrap Turret', cost: c(75, 20, 0), damage: 16, range: 16, fireRate: 1.7, hp: 380, desc: 'צריח מסמרים מאולתר המרסס תוקפים קרובים.' },
        { name: 'Hazard Flak-Fly Turret', cost: c(130, 70, 25), damage: 22, range: 22, fireRate: 1.6, aaMultiplier: 2.4, detectorRange: 22, hp: 520, desc: 'תותח נ"מ מאולתר עם צלחת רדאר ממוחזרת.' },
        { name: 'Sludge Tank Catapult', cost: c(200, 115, 60), damage: 46, range: 26, fireRate: 0.6, aoeRadius: 6.0, hp: 760, desc: 'בליסטרה המשגרת חביות חומצה נפיצות.' }
      ],
      production: [
        { name: 'Salvage Weld Yard', cost: c(125, 30, 0), hp: 500, desc: 'מרתך זבובי איסוף ולוחמי Scrap-Roach.' },
        { name: 'Acid-Vat Chop-Shop', cost: c(215, 95, 45), hp: 780, desc: 'מרכיב יורקי חומצה ויחידות נ"מ משוריינות.' },
        { name: 'Junk-Titan Scrapyard', cost: c(325, 175, 105), hp: 1150, desc: 'בונה מרגמות בוצה רעילה וענקי גרוטאות.' }
      ],
      tech: [
        { name: 'Junk-Hack Workshop', cost: c(115, 50, 20), hp: 420, desc: 'חוקר לוחות מרותכים ופותח דרגה 2.' },
        { name: 'Toxic Refinery Lab', cost: c(195, 120, 65), hp: 640, desc: 'פותח נשק חומצי מתקדם ודרגה 3.' },
        { name: 'Meltdown Salvage Reactor', cost: c(300, 195, 135), hp: 920, desc: 'פותח את פרוטוקול Bio-Hazard Scrap Reactor.' }
      ],
      control: [
        { name: 'Rust Antenna Pole', cost: c(60, 15, 0), controlGain: 11, hp: 260, desc: 'אנטנת רדיו מאולתרת (+11 נקודות שליטה).' },
        { name: 'Scrap Relay Shack', cost: c(115, 50, 20), controlGain: 22, hp: 440, desc: 'צריף תקשורת ממוחזר (+22 נקודות שליטה).' },
        { name: 'Wasteland Broadcast Rig', cost: c(190, 95, 55), controlGain: 36, hp: 680, desc: 'מגדל שידור אדיר (+36 שליטה).' }
      ],
      storage: [
        { name: 'Welded Scrap Dumpster', cost: c(65, 10, 0), storageGain: { metal: 800, energy: 240, crystal: 140 }, hp: 380, desc: 'מכולת גרוטאות מרותכת וחסכונית.' },
        { name: 'Acid-Lined Fuel Silo', cost: c(120, 45, 20), storageGain: { metal: 1150, energy: 620, crystal: 340 }, hp: 580, desc: 'מגדל חביות אנרגיה ומתכת ממוגן.' },
        { name: 'Mega-Junk Yard Depot', cost: c(185, 95, 60), storageGain: { metal: 1950, energy: 1050, crystal: 700 }, hp: 920, desc: 'מאגר ענק לכל חומרי הגלם והגרוטאות.' }
      ],
      defense: [
        { name: 'Rusted Plate Barricade', cost: c(45, 0, 0), hp: 740, armor: 5, desc: 'חומת לוחות חלודים עבה הסופגת נזק רב.' },
        { name: 'Scrapyard Pillbox Bunker', cost: c(120, 35, 10), hp: 920, armor: 5, bunkerSlots: 4, damage: 13, range: 17, fireRate: 1.5, desc: 'בונקר ממוגן ל-4 יחידות היורות בבטחה מתוכו.' },
        { name: 'Hazard Containment Bastion', cost: c(205, 95, 50), hp: 1580, armor: 7, shieldAura: 20, desc: 'מבצר כבד המחזק את כל המגינים סביבו.' }
      ],
      support: [
        { name: 'Spare-Parts Weld Rig', cost: c(85, 40, 0), healRate: 18, supportRadius: 15, hp: 380, desc: 'מתקן במהירות נזקי קרב באמצעות חלקי חילוף.' },
        { name: 'Sludge Stimulant Tank', cost: c(145, 80, 35), healRate: 19, buffArmor: 2, buffRate: 0.14, supportRadius: 17, hp: 540, desc: 'מרפא ומצפה יחידות בשכבת שריון כימית.' },
        { name: 'Reactor Overdrive Rig', cost: c(225, 140, 80), healRate: 26, buffRate: 0.22, buffArmor: 3, supportRadius: 20, hp: 760, desc: 'סדנת שדה משודרגת הממקסמת עמידות וקצב אש.' }
      ],
      ability: [
        { name: 'Acid Barrel Catapult', cost: c(100, 60, 20), hp: 380, desc: 'פותח הטלת חביות Corrosive Barrel Drop.' },
        { name: 'Magnet Reclaimer Crane', cost: c(180, 115, 60), hp: 580, desc: 'פותח הנפשת גרוטאות Scrap-Bot Reanimation.' },
        { name: 'Meltdown Sludge Silo', cost: c(270, 185, 125), hp: 860, desc: 'פותח גשם חומצי Meltdown Acid Rain.' }
      ]
    },
    units: [
      { id: 'ju_harvester', name: 'Scavenger Fly', tier: 1, role: 'harvester', rig: 'fly', cost: c(45, 0, 0), controlCost: 1, hp: 88, armor: 1, speed: 8.8, canScavenge: true, damage: 5, range: 2.5, fireRate: 1.0, buildTime: 3.8, sight: 14, desc: 'זבוב איסוף עמיד המסוגל גם למחזר שרידים.' },
      { id: 'ju_roach', name: 'Scrap-Roach Brawler', tier: 1, role: 'combat', rig: 'roach', cost: c(60, 15, 0), controlCost: 1, hp: 135, armor: 3, speed: 8.0, acidOnDeath: true, canScavenge: true, damage: 15, range: 4.0, fireRate: 1.35, buildTime: 4.1, sight: 15, desc: 'לוחם חזית קשוח המתפוצץ לענן חומצה במותו.' },
      { id: 'ju_fly', name: 'Acid Spit-Fly', tier: 1, role: 'combat', rig: 'fly', cost: c(70, 25, 5), controlCost: 1, hp: 110, armor: 1, speed: 8.6, isAir: true, acidOnDeath: true, damage: 14, range: 12, fireRate: 1.25, buildTime: 4.3, sight: 17, desc: 'זבוב מרחף רעיל היורק כדורי חומצה.' },
      { id: 'ju_flak', name: 'Scrap-Flak Roach', tier: 2, role: 'antiair', rig: 'roach', cost: c(105, 60, 25), controlCost: 2, hp: 185, armor: 3, speed: 7.4, acidOnDeath: true, damage: 17, range: 19, fireRate: 1.6, aaMultiplier: 2.4, detectorRange: 21, buildTime: 5.8, sight: 20, desc: 'פלטפורמת נ"מ יציבה עם רדאר ממוחזר.' },
      { id: 'ju_welder', name: 'Junk-Welder Bruiser', tier: 2, role: 'combat', rig: 'roach', cost: c(130, 65, 30), controlCost: 2, hp: 260, armor: 4, speed: 7.2, acidOnDeath: true, canScavenge: true, damage: 24, range: 10, fireRate: 1.3, buildTime: 6.4, sight: 17, desc: 'ממחזר שרידים ליחידות נוספות באמצע הקרב.' },
      { id: 'ju_artillery', name: 'Sludge Mortar Roach', tier: 3, role: 'siege', rig: 'roach', cost: c(180, 115, 65), controlCost: 3, hp: 300, armor: 4, speed: 6.2, acidOnDeath: true, damage: 46, range: 22, fireRate: 0.6, aoeRadius: 5.2, buildTime: 8.8, sight: 21, desc: 'משגר מכלי חומצה דולפים היוצרים שלוליות רעילות.' },
      { id: 'ju_colossus', name: 'Junkyard Colossus', tier: 3, role: 'apex', rig: 'roach', cost: c(260, 165, 110), controlCost: 4, hp: 660, armor: 6, speed: 6.8, acidOnDeath: true, canScavenge: true, damage: 46, range: 12, fireRate: 1.25, aoeRadius: 3.5, detectorRange: 20, buildTime: 11.5, sight: 22, desc: 'טיטאן גרוטאות בלתי ניתן להשמדה הממחזר כל שדה קרב.' }
    ]
  }
];

export const FACTION_LIST = RAW_FACTIONS.map((raw) => {
  const buildings = buildCategoryDefs(raw.id, raw.statMod, raw.buildings);
  const units = raw.units.map((u) => ({
    ...u,
    factionId: raw.id,
    shield: u.shield ?? (raw.statMod.baseShield ? Math.round(u.hp * raw.statMod.baseShield) : 0),
    techReq: u.tier,
    aaMultiplier: u.aaMultiplier ?? 1.0,
    siegeMult: u.siegeMult ?? 1.0,
    aoeRadius: u.aoeRadius ?? 0,
    detectorRange: u.detectorRange ?? 0,
    empDuration: u.empDuration ?? 0,
    slowFactor: u.slowFactor ?? 0,
    blindDuration: u.blindDuration ?? 0,
    lifeSteal: u.lifeSteal ?? 0,
    isAir: Boolean(u.isAir),
    canCloak: Boolean(u.canCloak),
    canBurrow: Boolean(u.canBurrow),
    canHijack: Boolean(u.canHijack),
    canScavenge: Boolean(u.canScavenge),
    acidOnDeath: Boolean(u.acidOnDeath),
    virusDebuff: Boolean(u.virusDebuff)
  }));
  const techTree = makeTechTree(raw.id, raw.name.replace('The ', ''), raw.protocol.name, raw.protocol.desc);

  return {
    id: raw.id,
    name: raw.name,
    species: raw.species,
    emblem: raw.emblem,
    playstyle: raw.playstyle,
    visualStyle: raw.visualStyle,
    architectureStyle: raw.architectureStyle,
    palette: raw.palette,
    strengths: raw.strengths,
    weaknesses: raw.weaknesses,
    passive: raw.passive,
    abilities: raw.abilities,
    buildings,
    units,
    techTree,
    buildingsByCategory: Object.fromEntries(
      BUILDING_CATEGORIES.map((cat) => [
        cat.id,
        buildings.filter((b) => b.category === cat.id)
      ])
    ),
    buildingsById: Object.fromEntries(buildings.map((b) => [b.id, b])),
    unitsById: Object.fromEntries(units.map((u) => [u.id, u])),
    techById: Object.fromEntries(techTree.map((t) => [t.id, t]))
  };
});

export const FACTIONS_BY_ID = Object.fromEntries(
  FACTION_LIST.map((f) => [f.id, f])
);

export function getBuildingDef(factionId, buildingId) {
  return FACTIONS_BY_ID[factionId]?.buildingsById[buildingId] ?? null;
}

export function getUnitDef(factionId, unitId) {
  return FACTIONS_BY_ID[factionId]?.unitsById[unitId] ?? null;
}

export function getTechDef(factionId, techId) {
  return FACTIONS_BY_ID[factionId]?.techById[techId] ?? null;
}
