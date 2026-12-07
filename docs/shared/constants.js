export const RESOURCES = ['metal', 'energy', 'crystal'];

export const RESOURCE_INFO = {
  metal: {
    id: 'metal',
    name: 'Scrap Alloy',
    short: 'Alloy',
    color: '#d99b43',
    hex: 0xd99b43,
    icon: '⚙',
    desc: 'Primary structural metal for standard frames, armor, and basic structures.'
  },
  energy: {
    id: 'energy',
    name: 'Volt-Plasma',
    short: 'Plasma',
    color: '#38d9f5',
    hex: 0x38d9f5,
    icon: '⚡',
    desc: 'High-output energy for advanced weapons, shields, thrusters, and abilities.'
  },
  crystal: {
    id: 'crystal',
    name: 'Bio-Quartz',
    short: 'Quartz',
    color: '#e056fd',
    hex: 0xe056fd,
    icon: '❖',
    desc: 'Rare computational mineral for tech research, stealth, hijacking, and elite units.'
  }
};

export const BUILDING_CATEGORIES = [
  {
    id: 'base',
    name: 'Main Base',
    short: 'Base',
    hotkey: '1',
    desc: 'Central command hub. Required for construction; losing all Main Bases disables building and triggers defeat.'
  },
  {
    id: 'offense',
    name: 'Offense',
    short: 'Offense',
    hotkey: '2',
    desc: 'Automated turrets, artillery spires, traps, and area-denial hazards.'
  },
  {
    id: 'production',
    name: 'Production',
    short: 'Factory',
    hotkey: '3',
    desc: 'Manufacturing bays for harvesters, frontline swarms, heavy siege, and elite units.'
  },
  {
    id: 'tech',
    name: 'Tech Research',
    short: 'Tech',
    hotkey: '4',
    desc: 'Research labs that unlock Tier 2 & Tier 3 buildings, elite units, and combat upgrades.'
  },
  {
    id: 'control',
    name: 'Control',
    short: 'Control',
    hotkey: '5',
    desc: 'Command relays expanding maximum Control Points for both army and structures.'
  },
  {
    id: 'storage',
    name: 'Storage',
    short: 'Storage',
    hotkey: '6',
    desc: 'Resource depots raising maximum Scrap Alloy, Volt-Plasma, and Bio-Quartz caps.'
  },
  {
    id: 'defense',
    name: 'Defense',
    short: 'Defense',
    hotkey: '7',
    desc: 'Reinforced barriers, garrisonable bunkers for safe firing, and shield bastions.'
  },
  {
    id: 'support',
    name: 'Healing & Buffs',
    short: 'Support',
    hotkey: '8',
    desc: 'Repair bays, shield chargers, and combat overdrive pylons.'
  },
  {
    id: 'ability',
    name: 'Abilities',
    short: 'Ability',
    hotkey: '9',
    desc: 'Tactical command structures unlocking active faction powers on cooldown.'
  }
];

export const CATEGORY_BY_ID = Object.fromEntries(
  BUILDING_CATEGORIES.map((c) => [c.id, c])
);

export const DIFFICULTIES = {
  easy: {
    id: 'easy',
    name: 'Easy',
    decisionInterval: 2.2,
    targetHarvesters: 5,
    attackWaveSize: 5,
    microLevel: 0.25,
    expandAggression: 0.3,
    resourceMultiplier: 0.9
  },
  normal: {
    id: 'normal',
    name: 'Normal',
    decisionInterval: 1.3,
    targetHarvesters: 7,
    attackWaveSize: 8,
    microLevel: 0.55,
    expandAggression: 0.55,
    resourceMultiplier: 1.0
  },
  hard: {
    id: 'hard',
    name: 'Hard',
    decisionInterval: 0.75,
    targetHarvesters: 9,
    attackWaveSize: 11,
    microLevel: 0.85,
    expandAggression: 0.8,
    resourceMultiplier: 1.05
  },
  brutal: {
    id: 'brutal',
    name: 'Brutal',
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
