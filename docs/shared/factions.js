import { BUILDING_CATEGORIES } from './constants.js';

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
      cost: c(160, 110, 60),
      time: 12,
      effect: 'unlock_t2',
      desc: 'Unlocks Tier 2 buildings across all 9 categories and Tier 2 combat units.'
    },
    {
      id: `${factionId}_unlock_t3`,
      name: `${prefix} Tier III Apex Core`,
      tier: 2,
      reqLabTier: 2,
      cost: c(280, 220, 150),
      time: 16,
      effect: 'unlock_t3',
      desc: 'Unlocks Tier 3 supreme structures, super-abilities, and Apex units.'
    },
    {
      id: `${factionId}_weapons`,
      name: `${prefix} Weapon Calibration`,
      tier: 1,
      reqLabTier: 1,
      cost: c(120, 90, 40),
      time: 10,
      effect: 'weapons',
      bonus: 0.18,
      desc: 'Increases all unit and turret attack damage by +18%.'
    },
    {
      id: `${factionId}_armor`,
      name: `${prefix} Carapace Alloying`,
      tier: 1,
      reqLabTier: 1,
      cost: c(130, 70, 40),
      time: 10,
      effect: 'armor',
      bonus: 2,
      desc: 'Increases armor by +2 and max HP by +12% for all units and structures.'
    },
    {
      id: `${factionId}_mobility`,
      name: `${prefix} Servo Overclock`,
      tier: 2,
      reqLabTier: 2,
      cost: c(140, 130, 60),
      time: 11,
      effect: 'mobility',
      bonus: 0.16,
      desc: 'Boosts unit movement speed and harvesting rate by +16%.'
    },
    {
      id: `${factionId}_protocol`,
      name: protocolName,
      tier: 3,
      reqLabTier: 3,
      cost: c(220, 200, 160),
      time: 14,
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
      const baseBuildTime = Math.max(3.5, +((raw.buildTime ?? (tier === 1 ? 6 : tier === 2 ? 9.5 : 13.5)) * (mod.buildTimeMult ?? 1)).toFixed(1));
      buildings.push({
        id,
        factionId,
        category: cat.id,
        tier,
        techReq: tier,
        name: raw.name,
        desc: raw.desc,
        cost: raw.cost,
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
        // Offense / Defense combat properties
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
        // Support properties
        healRate: raw.healRate ?? 0,
        shieldRegen: raw.shieldRegen ?? 0,
        buffRate: raw.buffRate ?? 0,
        buffSpeed: raw.buffSpeed ?? 0,
        buffArmor: raw.buffArmor ?? 0,
        supportRadius: raw.supportRadius ?? 0,
        // Ability unlock
        abilityIndex: cat.id === 'ability' ? idx : -1,
        // Production unlocks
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
    species: 'Ants & Termites',
    emblem: '🐜',
    playstyle: 'Rush / Hive-Mind Swarm',
    visualStyle: 'Industrial steel, exposed gears, synchronized amber LED hive-nodes, modular mound architecture.',
    architectureStyle: 'modular_hive',
    palette: { primary: '#56616e', secondary: '#2c333b', accent: '#f59e0b', emissive: '#ffaa00' },
    strengths: [
      'Fastest economy scaling & cheapest unit production',
      'Massive army size with rapid construction and reinforcement',
      'Hive-Mind Aura: nearby allies gain +15% fire rate'
    ],
    weaknesses: [
      'Individually fragile units with low per-unit HP',
      'Vulnerable to Area-of-Effect (AoE) splash and fortified chokepoints'
    ],
    passive: { id: 'hive_mind', name: 'Digital Hive-Mind', desc: 'Swarmer units near 2+ allies gain +15% fire rate.' },
    statMod: { hpMult: 0.9, armorBonus: 0, buildTimeMult: 0.8 },
    protocol: {
      name: 'Overmind Swarm Protocol',
      desc: 'Hive-Mind fire-rate bonus doubles to +30% and Factory training speed increases by +25%.'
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
        desc: 'Marks a target zone with digital pheromones, boosting allied speed & fire rate by +35% for 8s.'
      },
      {
        id: 'sw_ab2',
        name: 'Drop-Pod Brood',
        tier: 2,
        cost: c(90, 50, 20),
        cooldown: 36,
        targeting: 'point',
        radius: 6,
        desc: 'Launches a hive pod anywhere in vision, deploying 4 Robo-Ant Strikers immediately.'
      },
      {
        id: 'sw_ab3',
        name: 'Locust Protocol',
        tier: 3,
        cost: c(140, 120, 80),
        cooldown: 55,
        targeting: 'instant',
        duration: 12,
        desc: 'Global Hive overdrive: all Swarmers gain +40% movement speed and +30% attack speed for 12s.'
      }
    ],
    buildings: {
      base: [
        { name: 'Worker Ant Mound', cost: c(260, 0, 0), hp: 900, controlGain: 14, desc: 'Rapid-deploy starter hive node. Enables basic construction.' },
        { name: 'Gear-Mesh Colony Core', cost: c(380, 120, 60), hp: 1450, controlGain: 18, desc: 'Expanded modular command hub with +20% faster construction.' },
        { name: 'Supreme Queen Matrix', cost: c(540, 220, 140), hp: 2200, controlGain: 26, desc: 'Apex hive CPU core; +40% construction speed and massive sight.' }
      ],
      offense: [
        { name: 'Gear-Spit Sentry', cost: c(70, 20, 0), damage: 14, range: 17, fireRate: 2.2, hp: 260, desc: 'Rapid-fire rotary bolt turret built to shred light raiders.' },
        { name: 'Flak-Mandible AA Battery', cost: c(125, 65, 25), damage: 22, range: 22, fireRate: 1.8, aaMultiplier: 2.3, detectorRange: 22, hp: 420, desc: 'Dual anti-air autocannon with optical target scanner.' },
        { name: 'Termite Swarm Mortar', cost: c(190, 110, 60), damage: 44, range: 28, fireRate: 0.65, aoeRadius: 5.5, hp: 620, desc: 'Launches explosive shrapnel canisters that saturate enemy groups.' }
      ],
      production: [
        { name: 'Brood Assembly Bay', cost: c(120, 30, 0), hp: 420, desc: 'Fast-cycling factory for Drone Harvesters and basic Ant units.' },
        { name: 'Termite Chitin Foundry', cost: c(210, 95, 40), hp: 680, desc: 'Produces armored Termite Soldiers and AA Wasp-Hunters.' },
        { name: 'Apex Swarm Incubator', cost: c(310, 170, 100), hp: 980, desc: 'Mass-produces Siege Termites and Queen Guard Colossals.' }
      ],
      tech: [
        { name: 'Hive Signal Lab', cost: c(110, 50, 20), hp: 360, desc: 'Researches Hive weapons, armor, and Tier II Architecture.' },
        { name: 'Neural Link Array', cost: c(190, 120, 65), hp: 560, desc: 'Synchronizes swarm targeting and unlocks Tier III Apex Core.' },
        { name: 'Overmind Singularity', cost: c(290, 190, 130), hp: 820, desc: 'Unlocks the Overmind Swarm Protocol capstone.' }
      ],
      control: [
        { name: 'Pheromone Relay Post', cost: c(60, 15, 0), controlGain: 12, hp: 200, desc: 'Cheap command node adding +12 Control Points.' },
        { name: 'Synapse Booster Tower', cost: c(115, 45, 15), controlGain: 24, hp: 360, desc: 'Synchronized signal tower adding +24 Control Points.' },
        { name: 'Hive Bandwidth Spire', cost: c(185, 95, 50), controlGain: 40, hp: 560, desc: 'Massive swarm multiplexer adding +40 Control Points.' }
      ],
      storage: [
        { name: 'Scrap Granary Silo', cost: c(65, 10, 0), storageGain: { metal: 650, energy: 200, crystal: 120 }, hp: 280, desc: 'Modular scrap container expanding resource caps.' },
        { name: 'Pressurized Hive Vat', cost: c(110, 45, 20), storageGain: { metal: 950, energy: 550, crystal: 280 }, hp: 450, desc: 'High-density plasma & alloy reserve chamber.' },
        { name: 'Central Colony Vault', cost: c(175, 90, 55), storageGain: { metal: 1600, energy: 1000, crystal: 650 }, hp: 720, desc: 'Industrial subterranean vault for huge stockpiles.' }
      ],
      defense: [
        { name: 'Scrap-Mesh Barricade', cost: c(45, 0, 0), hp: 560, armor: 4, desc: 'Quick-weld steel wall that blocks ground movement.' },
        { name: 'Termite Pillbox Bunker', cost: c(115, 35, 10), hp: 740, armor: 5, bunkerSlots: 4, damage: 10, range: 17, fireRate: 1.5, desc: 'Garrisonable bunker holding 4 ground units that fire safely from inside.' },
        { name: 'Reinforced Hive Bastion', cost: c(195, 85, 45), hp: 1350, armor: 7, shieldAura: 15, desc: 'Heavy defensive fortress projecting armor-hardening fields.' }
      ],
      support: [
        { name: 'Drone Patch Station', cost: c(85, 40, 0), healRate: 14, supportRadius: 15, hp: 300, desc: 'Nanite-welder hub that repairs damaged Swarmers.' },
        { name: 'Amber Charge Node', cost: c(140, 80, 30), healRate: 16, buffRate: 0.18, supportRadius: 17, hp: 440, desc: 'Heals allies and accelerates fire rate by +18%.' },
        { name: 'Frenzy Hive Beacon', cost: c(220, 140, 75), healRate: 22, buffRate: 0.25, buffSpeed: 0.2, supportRadius: 20, hp: 620, desc: 'Apex support spire granting rapid repair, speed, and fire rate.' }
      ],
      ability: [
        { name: 'Pheromone Launcher', cost: c(100, 60, 20), hp: 320, desc: 'Unlocks Pheromone Surge tactical boost.' },
        { name: 'Orbit-Drop Catapult', cost: c(180, 110, 60), hp: 500, desc: 'Unlocks Drop-Pod Brood reinforcement strike.' },
        { name: 'Swarm Nexus Spire', cost: c(260, 180, 120), hp: 760, desc: 'Unlocks global Locust Protocol overdrive.' }
      ]
    },
    units: [
      { id: 'sw_harvester', name: 'Forager Drone', tier: 1, role: 'harvester', rig: 'ant', cost: c(45, 0, 0), controlCost: 1, hp: 65, armor: 0, speed: 9.2, damage: 4, range: 2.5, fireRate: 1.0, buildTime: 3.5, sight: 14, desc: 'Fast industrial ant worker for harvesting Scrap Alloy, Volt-Plasma, and Bio-Quartz.' },
      { id: 'sw_striker', name: 'Robo-Ant Striker', tier: 1, role: 'combat', rig: 'ant', cost: c(45, 10, 0), controlCost: 1, hp: 72, armor: 0, speed: 10.2, damage: 9, range: 4.5, fireRate: 1.8, buildTime: 3.0, sight: 15, desc: 'Ultra-cheap melee/short-range swarmer. Deadly in packs.' },
      { id: 'sw_spitter', name: 'Acid Termite', tier: 1, role: 'combat', rig: 'ant', cost: c(65, 25, 0), controlCost: 1, hp: 82, armor: 1, speed: 8.6, damage: 12, range: 13, fireRate: 1.35, buildTime: 4.0, sight: 17, desc: 'Ranged corrosive bolt unit effective behind frontliners.' },
      { id: 'sw_flak', name: 'Sky-Snapper Ant', tier: 2, role: 'antiair', rig: 'ant', cost: c(95, 55, 20), controlCost: 2, hp: 130, armor: 1, speed: 8.8, damage: 15, range: 18, fireRate: 1.7, aaMultiplier: 2.4, detectorRange: 18, buildTime: 5.5, sight: 20, desc: 'Dedicated anti-air & optical detector specialist.' },
      { id: 'sw_sapper', name: 'Saw-Gear Termite', tier: 2, role: 'combat', rig: 'beetle', cost: c(115, 50, 25), controlCost: 2, hp: 195, armor: 3, speed: 7.8, damage: 22, range: 3.5, fireRate: 1.4, siegeMult: 1.6, buildTime: 6.0, sight: 16, desc: 'Armored frontliner with rotary saws for cracking bunkers.' },
      { id: 'sw_artillery', name: 'Bombardier Termite', tier: 3, role: 'siege', rig: 'beetle', cost: c(165, 110, 65), controlCost: 3, hp: 230, armor: 2, speed: 6.4, damage: 38, range: 23, fireRate: 0.7, aoeRadius: 4.5, buildTime: 8.5, sight: 22, desc: 'Long-range AoE artillery insect saturating entrenched lines.' },
      { id: 'sw_queen', name: 'Titan Queen Mecha', tier: 3, role: 'apex', rig: 'ant', cost: c(240, 160, 110), controlCost: 4, hp: 520, armor: 5, speed: 7.4, damage: 34, range: 14, fireRate: 1.6, aoeRadius: 2.5, detectorRange: 20, buildTime: 11.0, sight: 24, desc: 'Command colossus radiating massive Hive-Mind firepower.' }
    ]
  },

  // 2. THE IRONCLADS
  {
    id: 'ironclads',
    name: 'The Ironclads',
    species: 'Rhinoceros & Dung Beetles',
    emblem: '🪲',
    playstyle: 'Turtle / Heavy Siege',
    visualStyle: 'Heavy riveted armor plates, hydraulic pincers, bulldozer blades, tank treads, bunker fortresses.',
    architectureStyle: 'armored_bunker',
    palette: { primary: '#4b5563', secondary: '#1f2937', accent: '#d97706', emissive: '#fb923c' },
    strengths: [
      'Highest armor and HP pool across units and fortifications',
      'Devastating siege damage against buildings and chokepoints',
      'Superior defensive bunkers, walls, and bastion shields'
    ],
    weaknesses: [
      'Very slow movement and longer production times',
      'Vulnerable to flanking, subterranean bypasses, and aerial hit-and-run'
    ],
    passive: { id: 'heavy_plating', name: 'Bulldozer Carapace', desc: 'All Ironclad units take 20% less splash damage and deal +25% vs buildings.' },
    statMod: { hpMult: 1.28, armorBonus: 2, buildTimeMult: 1.2 },
    protocol: {
      name: 'Juggernaut Hydraulic Forge',
      desc: 'All Ironclad units gain +150 bonus HP and +30% siege damage against structures.'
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
        desc: 'Hardens plating of allies in target area, granting +6 Armor for 8s.'
      },
      {
        id: 'ir_ab2',
        name: 'Siege Shell Barrage',
        tier: 2,
        cost: c(80, 90, 35),
        cooldown: 38,
        targeting: 'point',
        radius: 9,
        desc: 'Drops 3 heavy armor-piercing mortar shells at target coordinates.'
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
        desc: 'Deploys an impenetrable bastion energy shield absorbing 450 damage over allies for 10s.'
      }
    ],
    buildings: {
      base: [
        { name: 'Armored Shell Outpost', cost: c(300, 0, 0), hp: 1250, armor: 4, controlGain: 12, desc: 'Thick-plated command bunker resistant to early raids.' },
        { name: 'Iron Citadel Keep', cost: c(440, 130, 65), hp: 2050, armor: 6, controlGain: 16, desc: 'Fortified siege headquarters with +20% build speed.' },
        { name: 'Dreadnought Command Bastion', cost: c(620, 240, 150), hp: 3100, armor: 8, controlGain: 24, desc: 'Near-impregnable titanium command fortress.' }
      ],
      offense: [
        { name: 'Rivet Cannon Emplacement', cost: c(95, 25, 0), damage: 24, range: 18, fireRate: 1.1, hp: 460, armor: 4, desc: 'Heavy kinetic cannon punching through armored targets.' },
        { name: 'Flak-Beetle AA Turret', cost: c(145, 75, 30), damage: 26, range: 23, fireRate: 1.6, aaMultiplier: 2.5, detectorRange: 22, hp: 620, desc: 'Twin rotary sky-sweeper protecting slow Ironclads from air raids.' },
        { name: 'Goliath Siege Howitzer', cost: c(240, 130, 75), damage: 72, range: 32, fireRate: 0.45, aoeRadius: 6.5, hp: 850, desc: 'Long-range heavy artillery cannon obliterating enemy bases.' }
      ],
      production: [
        { name: 'Tread Assembly Garage', cost: c(145, 35, 0), hp: 620, desc: 'Builds Loader Beetles and Armored Scarab Tanks.' },
        { name: 'Hydraulic Siege Foundry', cost: c(245, 110, 45), hp: 920, desc: 'Produces Rhino Rams and Flak-Shell Walkers.' },
        { name: 'Titan Forge Hangar', cost: c(360, 195, 115), hp: 1320, desc: 'Manufactures Siege Bombardiers and Goliath Beetles.' }
      ],
      tech: [
        { name: 'Metallurgy Testing Lab', cost: c(130, 55, 25), hp: 500, desc: 'Researches composite armor and Tier II Architecture.' },
        { name: 'Ballistics Core Vault', cost: c(215, 130, 70), hp: 740, desc: 'Unlocks heavy siege artillery and Tier III Apex Core.' },
        { name: 'Juggernaut Crucible', cost: c(320, 210, 145), hp: 1050, desc: 'Unlocks Juggernaut Hydraulic Forge.' }
      ],
      control: [
        { name: 'Iron Beacon Pylon', cost: c(75, 20, 0), controlGain: 10, hp: 320, desc: 'Armored relay post adding +10 Control Points.' },
        { name: 'Bunker Command Relay', cost: c(135, 55, 20), controlGain: 20, hp: 540, desc: 'Fortified command bunker adding +20 Control Points.' },
        { name: 'Citadel War-Grid', cost: c(210, 105, 60), controlGain: 34, hp: 840, desc: 'High-capacity tactical command core (+34 Control).' }
      ],
      storage: [
        { name: 'Riveted Alloy Vault', cost: c(80, 15, 0), storageGain: { metal: 800, energy: 220, crystal: 140 }, hp: 460, desc: 'Thick-walled metal storage tank.' },
        { name: 'Armored Plasma Cistern', cost: c(135, 55, 25), storageGain: { metal: 1100, energy: 650, crystal: 320 }, hp: 720, desc: 'Reinforced pressurized energy & alloy bunker.' },
        { name: 'Fortress Reserve Depot', cost: c(210, 105, 65), storageGain: { metal: 1900, energy: 1100, crystal: 700 }, hp: 1100, desc: 'Massive armored logistics hub.' }
      ],
      defense: [
        { name: 'Bulldozer Steel Wall', cost: c(55, 0, 0), hp: 920, armor: 6, desc: 'Massive interlocking wall blocking enemy ground advances.' },
        { name: 'Rhino Fortress Bunker', cost: c(135, 45, 15), hp: 1150, armor: 7, bunkerSlots: 4, damage: 14, range: 18, fireRate: 1.4, desc: 'Ultra-tough bunker holding 4 combat units firing safely inside.' },
        { name: 'Titan Bastion Shieldwall', cost: c(230, 110, 60), hp: 1850, armor: 9, shieldAura: 25, desc: 'Imposing fortress projecting an aura of +40 shield absorption.' }
      ],
      support: [
        { name: 'Hydraulic Repair Bay', cost: c(105, 45, 0), healRate: 18, supportRadius: 15, hp: 460, desc: 'Heavy crane bay restoring thick Ironclad armor.' },
        { name: 'Plating Magnetizer', cost: c(165, 90, 35), healRate: 20, buffArmor: 3, supportRadius: 17, hp: 640, desc: 'Repairs units and reinforces nearby armor by +3.' },
        { name: 'Forge Overdrive Pylon', cost: c(245, 155, 85), healRate: 26, buffRate: 0.2, buffArmor: 4, supportRadius: 20, hp: 860, desc: 'Apex field workshop maximizing durability and firepower.' }
      ],
      ability: [
        { name: 'Brace Signal Tower', cost: c(115, 65, 25), hp: 420, desc: 'Unlocks Bulldozer Brace armor surge.' },
        { name: 'Siege Mortar Command', cost: c(200, 125, 70), hp: 660, desc: 'Unlocks Siege Shell Barrage strike.' },
        { name: 'Aegis Shield Generator', cost: c(290, 195, 130), hp: 980, desc: 'Unlocks Aegis Iron Dome tactical shield.' }
      ]
    },
    units: [
      { id: 'ir_harvester', name: 'Dung-Loader Beetle', tier: 1, role: 'harvester', rig: 'beetle', cost: c(55, 0, 0), controlCost: 1, hp: 110, armor: 2, speed: 7.4, damage: 6, range: 2.5, fireRate: 1.0, buildTime: 4.2, sight: 14, desc: 'Tough armored harvester able to survive raids.' },
      { id: 'ir_scarab', name: 'Rivet Scarab', tier: 1, role: 'combat', rig: 'beetle', cost: c(70, 20, 0), controlCost: 1, hp: 145, armor: 3, speed: 6.4, damage: 15, range: 11, fireRate: 1.1, siegeMult: 1.25, buildTime: 4.8, sight: 16, desc: 'Heavily plated frontline beetle with twin slug-throwers.' },
      { id: 'ir_ram', name: 'Rhino Ram-Tank', tier: 1, role: 'combat', rig: 'beetle', cost: c(85, 25, 0), controlCost: 1, hp: 190, armor: 4, speed: 6.0, damage: 22, range: 3.5, fireRate: 1.2, siegeMult: 1.5, buildTime: 5.5, sight: 15, desc: 'Hydraulic pincer brawler built to smash walls and turrets.' },
      { id: 'ir_flak', name: 'Iron Flak-Shell', tier: 2, role: 'antiair', rig: 'beetle', cost: c(120, 65, 25), controlCost: 2, hp: 210, armor: 4, speed: 6.2, damage: 18, range: 20, fireRate: 1.5, aaMultiplier: 2.5, detectorRange: 20, buildTime: 6.5, sight: 20, desc: 'Armored mobile AA & radar platform.' },
      { id: 'ir_bulwark', name: 'Bastion Tortoise', tier: 2, role: 'combat', rig: 'beetle', cost: c(145, 70, 35), controlCost: 2, hp: 310, armor: 6, speed: 5.4, damage: 26, range: 14, fireRate: 1.0, siegeMult: 1.4, buildTime: 7.5, sight: 17, desc: 'Walking fortress shrugging off small-arms fire.' },
      { id: 'ir_artillery', name: 'Dung-Bombardier', tier: 3, role: 'siege', rig: 'beetle', cost: c(200, 125, 70), controlCost: 3, hp: 340, armor: 5, speed: 4.8, damage: 55, range: 25, fireRate: 0.55, aoeRadius: 5.5, siegeMult: 1.7, buildTime: 9.8, sight: 22, desc: 'Launches superheated slag spheres dealing massive AoE siege damage.' },
      { id: 'ir_goliath', name: 'Goliath Rhinoceros', tier: 3, role: 'apex', rig: 'beetle', cost: c(290, 180, 120), controlCost: 4, hp: 780, armor: 8, speed: 5.0, damage: 58, range: 12, fireRate: 1.1, aoeRadius: 3.2, siegeMult: 1.85, detectorRange: 18, buildTime: 13.0, sight: 22, desc: 'Unstoppable siege juggernaut with hydraulic horn and siege cannon.' }
    ]
  },

  // 3. THE PHANTOMS
  {
    id: 'phantoms',
    name: 'The Phantoms',
    species: 'Praying Mantises & Spiders',
    emblem: '🕷️',
    playstyle: 'Stealth / Hit & Run Assassination',
    visualStyle: 'Sleek matte-black carbon frames, optical cloak panels, razor-blade limbs, web-like spires.',
    architectureStyle: 'web_spire',
    palette: { primary: '#18181b', secondary: '#27272a', accent: '#a855f7', emissive: '#22d3ee' },
    strengths: [
      'Active optical cloaking & lethal ambush burst damage',
      'Deployable laser-web traps and stealth assassination squads',
      'High agility for picking off harvesters and exposed cores'
    ],
    weaknesses: [
      'Low survivability once detected by enemy scanners',
      'Weak in prolonged head-on frontline brawls'
    ],
    passive: { id: 'ambush_cloak', name: 'Optical Shroud', desc: 'Cloaked units deal +40% ambush bonus damage on their first strike.' },
    statMod: { hpMult: 0.85, armorBonus: -1, buildTimeMult: 0.95 },
    protocol: {
      name: 'Zero-Signature Phantom Mesh',
      desc: 'Combat units gain passive auto-cloak out of combat and +25% movement speed.'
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
        desc: 'Deploys a cloaked laser-web hazard that slows enemies by 55% and deals damage over time.'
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
        desc: 'Cloaks all friendly units in target area and increases their speed by +25% for 12s.'
      },
      {
        id: 'ph_ab3',
        name: 'Shadow Execution Strike',
        tier: 3,
        cost: c(90, 140, 100),
        cooldown: 50,
        targeting: 'point',
        radius: 10,
        desc: 'Fires orbital prism blades dealing 240 instant burst damage to enemies in the zone.'
      }
    ],
    buildings: {
      base: [
        { name: 'Shadow Cocoon Hub', cost: c(275, 0, 0), hp: 880, controlGain: 12, desc: 'Stealth-shrouded command spire.' },
        { name: 'Widow Web Citadel', cost: c(400, 140, 75), hp: 1400, controlGain: 17, desc: 'Carbon-fiber command node with +20% construction speed.' },
        { name: 'Phantom Shadow Nexus', cost: c(560, 240, 160), hp: 2100, controlGain: 24, desc: 'Apex obsidian web spire coordinating stealth strikes.' }
      ],
      offense: [
        { name: 'Razor-Thread Needle', cost: c(80, 30, 10), damage: 19, range: 19, fireRate: 1.5, hp: 260, desc: 'High-velocity sniper spire targeting isolated raiders.' },
        { name: 'Widow AA Pulse-Web', cost: c(130, 75, 35), damage: 22, range: 23, fireRate: 1.6, aaMultiplier: 2.3, detectorRange: 24, hp: 390, desc: 'Anti-air interceptor with long-range stealth/burrow scanner.' },
        { name: 'Proximity Laser-Mine Spire', cost: c(195, 115, 70), damage: 46, range: 21, fireRate: 0.9, aoeRadius: 5.0, slowFactor: 0.45, hp: 540, desc: 'Fires explosive web-traps that slow and lacerate squads.' }
      ],
      production: [
        { name: 'Mantis Blade Assembly', cost: c(130, 40, 10), hp: 380, desc: 'Builds Silk-Harvesters, Stalker Spiders, and Blade Mantises.' },
        { name: 'Stealth Weaver Hangar', cost: c(220, 105, 55), hp: 620, desc: 'Constructs Cloaked Snipers and AA Interceptor Spiders.' },
        { name: 'Apex Assassin Crypt', cost: c(325, 185, 120), hp: 900, desc: 'Manufactures Phantom Reaper Mantises and Black-Widow Mechs.' }
      ],
      tech: [
        { name: 'Optic Refraction Lab', cost: c(115, 60, 30), hp: 340, desc: 'Researches active cloaking and Tier II Architecture.' },
        { name: 'Carbon Edge Foundry', cost: c(195, 130, 80), hp: 520, desc: 'Unlocks assassination optics and Tier III Apex Core.' },
        { name: 'Shadow Singularity Core', cost: c(300, 200, 150), hp: 780, desc: 'Unlocks Zero-Signature Phantom Mesh.' }
      ],
      control: [
        { name: 'Silk Thread Node', cost: c(65, 20, 5), controlGain: 10, hp: 190, desc: 'Lightweight carbon pylon adding +10 Control Points.' },
        { name: 'Stealth Mesh Relay', cost: c(120, 55, 25), controlGain: 21, hp: 340, desc: 'Encrypted stealth relay adding +21 Control Points.' },
        { name: 'Phantom Web Spire', cost: c(195, 100, 60), controlGain: 35, hp: 520, desc: 'Central tactical web matrix (+35 Control).' }
      ],
      storage: [
        { name: 'Obsidian Cache Pod', cost: c(70, 15, 5), storageGain: { metal: 650, energy: 300, crystal: 180 }, hp: 270, desc: 'Compact stealth storage pod.' },
        { name: 'Crystal Silk Vault', cost: c(120, 55, 30), storageGain: { metal: 950, energy: 650, crystal: 420 }, hp: 440, desc: 'High-capacity Bio-Quartz & Plasma vault.' },
        { name: 'Shadow Reservoir Spire', cost: c(185, 100, 70), storageGain: { metal: 1650, energy: 1150, crystal: 850 }, hp: 700, desc: 'Deep carbon depository for elite tech stockpiles.' }
      ],
      defense: [
        { name: 'Laser-Grid Web Wall', cost: c(45, 10, 0), hp: 520, armor: 3, desc: 'Barbed carbon barrier slowing nearby enemies.' },
        { name: 'Shadow Ambush Bunker', cost: c(120, 45, 20), hp: 700, armor: 4, bunkerSlots: 4, damage: 13, range: 19, fireRate: 1.5, desc: 'Concealed firing bunker holding 4 units safely inside.' },
        { name: 'Mirage Refraction Bastion', cost: c(200, 100, 60), hp: 1200, armor: 5, shieldAura: 18, detectorRange: 22, desc: 'Projects defensive shroud and detects enemy infiltrators.' }
      ],
      support: [
        { name: 'Nanite Silk Loom', cost: c(90, 45, 10), healRate: 14, supportRadius: 15, hp: 290, desc: 'Weaves carbon patches onto damaged Phantom units.' },
        { name: 'Adrenaline Blade Node', cost: c(145, 85, 40), healRate: 14, buffRate: 0.22, buffSpeed: 0.15, supportRadius: 17, hp: 420, desc: 'Boosts attack speed and movement agility of nearby assassins.' },
        { name: 'Phantom Resonance Spire', cost: c(225, 145, 85), healRate: 20, buffRate: 0.28, buffSpeed: 0.24, supportRadius: 20, hp: 600, desc: 'Apex support pylon maximizing speed and lethal burst.' }
      ],
      ability: [
        { name: 'Web-Trap Launcher', cost: c(105, 65, 25), hp: 310, desc: 'Unlocks Laser-Web Snare area trap.' },
        { name: 'Optical Shroud Tower', cost: c(185, 120, 70), hp: 490, desc: 'Unlocks Mass Veil Cloak field.' },
        { name: 'Orbital Blade Matrix', cost: c(275, 185, 130), hp: 740, desc: 'Unlocks Shadow Execution Strike.' }
      ]
    },
    units: [
      { id: 'ph_harvester', name: 'Silk-Spinner Drone', tier: 1, role: 'harvester', rig: 'spider', cost: c(50, 0, 0), controlCost: 1, hp: 68, armor: 0, speed: 9.0, damage: 5, range: 2.5, fireRate: 1.0, buildTime: 3.8, sight: 15, desc: 'Agile spider harvester gliding over rough terrain.' },
      { id: 'ph_stalker', name: 'Stalker Spider', tier: 1, role: 'combat', rig: 'spider', cost: c(60, 20, 10), controlCost: 1, hp: 78, armor: 1, speed: 10.6, damage: 14, range: 12, fireRate: 1.3, canCloak: true, buildTime: 4.0, sight: 17, desc: 'Fast skirmisher with active optical cloak.' },
      { id: 'ph_mantis', name: 'Razor Mantis', tier: 1, role: 'combat', rig: 'mantis', cost: c(75, 25, 15), controlCost: 1, hp: 92, armor: 1, speed: 10.8, damage: 24, range: 3.5, fireRate: 1.5, canCloak: true, buildTime: 4.5, sight: 16, desc: 'Cloaked melee assassin dealing devastating ambush crits.' },
      { id: 'ph_flak', name: 'Sky-Widow Hunter', tier: 2, role: 'antiair', rig: 'spider', cost: c(105, 60, 30), controlCost: 2, hp: 135, armor: 2, speed: 9.2, damage: 17, range: 20, fireRate: 1.6, aaMultiplier: 2.4, detectorRange: 22, buildTime: 5.8, sight: 22, desc: 'Anti-air interceptor with stealth/burrow sensor array.' },
      { id: 'ph_sniper', name: 'Prism-Needle Mantis', tier: 2, role: 'combat', rig: 'mantis', cost: c(125, 75, 45), controlCost: 2, hp: 140, armor: 1, speed: 8.8, damage: 38, range: 22, fireRate: 0.75, canCloak: true, buildTime: 6.5, sight: 22, desc: 'Cloaked long-range sniper ideal for picking off harvesters.' },
      { id: 'ph_trapweaver', name: 'Web-Weaver Matriarch', tier: 3, role: 'specialist', rig: 'spider', cost: c(175, 115, 75), controlCost: 3, hp: 240, armor: 3, speed: 8.5, damage: 28, range: 16, fireRate: 1.2, slowFactor: 0.45, canCloak: true, buildTime: 8.5, sight: 21, desc: 'Fires paralyzing laser-webs that slow targets by 45%.' },
      { id: 'ph_reaper', name: 'Phantom Apex Reaper', tier: 3, role: 'apex', rig: 'mantis', cost: c(255, 175, 130), controlCost: 4, hp: 410, armor: 4, speed: 11.0, damage: 54, range: 6, fireRate: 1.7, canCloak: true, detectorRange: 22, buildTime: 11.2, sight: 24, desc: 'Apex cloaked scythe-mantis tearing through priority targets.' }
    ]
  },

  // 4. THE SKY-PIERCERS
  {
    id: 'skypiercers',
    name: 'The Sky-Piercers',
    species: 'Wasps, Bees & Dragonflies',
    emblem: '🐝',
    playstyle: 'Air Superiority / High Mobility',
    visualStyle: 'Aerodynamic wasp fuselages, micro-jet turbines, spinning wings, plasma stingers, elevated spires.',
    architectureStyle: 'elevated_spire',
    palette: { primary: '#1e293b', secondary: '#0f172a', accent: '#eab308', emissive: '#38bdf8' },
    strengths: [
      'Complete aerial mobility flying directly over walls and canyons',
      'Unmatched speed and EMP shockwaves disabling turrets & shields',
      'Dominates map control and harassment across multiple fronts'
    ],
    weaknesses: [
      'Glass cannons with low armor and fragile airframes',
      'Highly vulnerable once the enemy deploys Anti-Air turrets and units'
    ],
    passive: { id: 'jet_wings', name: 'Turbine Dominance', desc: 'All combat units are airborne, bypassing ground obstacles with +15% speed.' },
    statMod: { hpMult: 0.84, armorBonus: -1, buildTimeMult: 0.92 },
    protocol: {
      name: 'Supersonic Afterburner Grid',
      desc: 'All aerial units gain +25% speed, +20% evasion, and EMP stingers deal double shield damage.'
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
        desc: 'Disables enemy turrets and drains enemy shields in target radius for 4.5s.'
      },
      {
        id: 'sk_ab2',
        name: 'Wasp Airlift Wing',
        tier: 2,
        cost: c(70, 95, 35),
        cooldown: 36,
        targeting: 'point',
        radius: 6,
        desc: 'Deploys 3 Hornet Interceptors rapidly from upper airspace.'
      },
      {
        id: 'sk_ab3',
        name: 'Ion Tempest Strike',
        tier: 3,
        cost: c(100, 165, 100),
        cooldown: 55,
        targeting: 'point',
        radius: 14,
        desc: 'Calls a sweeping plasma-EMP storm dealing heavy AoE damage and disabling defenses for 6s.'
      }
    ],
    buildings: {
      base: [
        { name: 'Aero-Spire Landing Pad', cost: c(275, 0, 0), hp: 890, controlGain: 12, desc: 'Elevated turbine hub managing aerial squadrons.' },
        { name: 'Sky-Citadel Aerodrome', cost: c(410, 145, 65), hp: 1420, controlGain: 17, desc: 'High-altitude command tower with +20% build speed.' },
        { name: 'Stratosphere Command Spire', cost: c(570, 250, 150), hp: 2150, controlGain: 24, desc: 'Supreme sky-fortress projecting radar across the map.' }
      ],
      offense: [
        { name: 'Stinger Pulse Turret', cost: c(80, 35, 0), damage: 17, range: 18, fireRate: 1.7, hp: 270, desc: 'High-rate plasma turret firing energized stingers.' },
        { name: 'Sky-Lock Flak Spire', cost: c(130, 80, 30), damage: 24, range: 24, fireRate: 1.8, aaMultiplier: 2.5, detectorRange: 24, hp: 410, desc: 'Long-range air-defense radar spire.' },
        { name: 'EMP Arc Discharger', cost: c(195, 130, 65), damage: 34, range: 22, fireRate: 0.9, aoeRadius: 4.5, empDuration: 2.2, hp: 560, desc: 'Fires arcing lightning that slows and disrupts enemy turrets.' }
      ],
      production: [
        { name: 'Micro-Jet Flight Deck', cost: c(135, 45, 0), hp: 400, desc: 'Launches Hover-Bees and Hornet Striker wings.' },
        { name: 'Turbine Wasp Hangar', cost: c(225, 115, 50), hp: 640, desc: 'Builds EMP Stinger Wasps and Sky-Interceptor Dragonflies.' },
        { name: 'Apex Raptor Sky-Dock', cost: c(330, 195, 115), hp: 920, desc: 'Constructs Plasma Bomber Wasps and Storm Dragonflies.' }
      ],
      tech: [
        { name: 'Aerodynamics Wind-Lab', cost: c(120, 60, 25), hp: 350, desc: 'Researches turbine propulsion and Tier II Architecture.' },
        { name: 'EMP Capacitor Spire', cost: c(200, 135, 75), hp: 540, desc: 'Unlocks electromagnetic disruption and Tier III Apex Core.' },
        { name: 'Supersonic Sky-Core', cost: c(305, 210, 145), hp: 800, desc: 'Unlocks Supersonic Afterburner Grid.' }
      ],
      control: [
        { name: 'Flight Beacon Tower', cost: c(65, 25, 0), controlGain: 10, hp: 210, desc: 'Air-traffic control beacon adding +10 Control Points.' },
        { name: 'Radar Vector Relay', cost: c(120, 60, 20), controlGain: 21, hp: 360, desc: 'Squadron guidance tower adding +21 Control Points.' },
        { name: 'Stratospheric Flight Hub', cost: c(195, 110, 55), controlGain: 35, hp: 540, desc: 'Fleet-wide airspace controller (+35 Control).' }
      ],
      storage: [
        { name: 'Fuel & Alloy Silo', cost: c(70, 20, 0), storageGain: { metal: 620, energy: 360, crystal: 160 }, hp: 280, desc: 'Aerospace depot optimized for Volt-Plasma fuel.' },
        { name: 'Pressurized Turbine Tank', cost: c(120, 60, 25), storageGain: { metal: 920, energy: 780, crystal: 360 }, hp: 450, desc: 'High-pressure plasma storage tower.' },
        { name: 'Sky-Vault Capacitor', cost: c(185, 110, 60), storageGain: { metal: 1550, energy: 1400, crystal: 750 }, hp: 700, desc: 'Mega-depot storing immense plasma & crystal reserves.' }
      ],
      defense: [
        { name: 'Elevated Blast Barrier', cost: c(50, 10, 0), hp: 540, armor: 3, desc: 'Grounded pylon wall protecting lower hangar pads.' },
        { name: 'Sky-Watch Turret Bunker', cost: c(120, 50, 15), hp: 720, armor: 4, bunkerSlots: 4, damage: 13, range: 19, fireRate: 1.5, aaMultiplier: 1.8, desc: 'Fortified shelter holding 4 units firing at ground & air foes.' },
        { name: 'Wind-Shear Shield Spire', cost: c(205, 110, 55), hp: 1220, armor: 5, shieldAura: 20, desc: 'Projects aerodynamic deflector shields over nearby assets.' }
      ],
      support: [
        { name: 'Flight Refuel Pad', cost: c(90, 45, 0), healRate: 15, supportRadius: 16, hp: 300, desc: 'Repairs hovering units mid-flight.' },
        { name: 'Plasma Capacitor Station', cost: c(145, 90, 35), healRate: 15, shieldRegen: 12, buffSpeed: 0.18, supportRadius: 18, hp: 430, desc: 'Boosts flight speed and recharges energy reserves.' },
        { name: 'Turbo-Overdrive Beacon', cost: c(225, 155, 80), healRate: 21, buffRate: 0.25, buffSpeed: 0.25, supportRadius: 21, hp: 610, desc: 'Maximizes aerial wing speed and fire rate.' }
      ],
      ability: [
        { name: 'EMP Beacon Emitter', cost: c(105, 70, 25), hp: 320, desc: 'Unlocks Micro-EMP Pulse strike.' },
        { name: 'Airlift Dispatch Tower', cost: c(185, 125, 65), hp: 500, desc: 'Unlocks Wasp Airlift Wing drop.' },
        { name: 'Ion Tempest Spire', cost: c(275, 195, 125), hp: 750, desc: 'Unlocks Ion Tempest Strike.' }
      ]
    },
    units: [
      { id: 'sk_harvester', name: 'Hover-Bee Gatherer', tier: 1, role: 'harvester', rig: 'wasp', cost: c(50, 10, 0), controlCost: 1, hp: 64, armor: 0, speed: 10.6, isAir: true, damage: 4, range: 2.5, fireRate: 1.0, buildTime: 3.8, sight: 16, desc: 'Airborne harvester flying straight over walls and cliffs.' },
      { id: 'sk_hornet', name: 'Jet-Hornet', tier: 1, role: 'combat', rig: 'wasp', cost: c(55, 30, 0), controlCost: 1, hp: 74, armor: 0, speed: 12.6, isAir: true, damage: 13, range: 13, fireRate: 1.6, buildTime: 3.8, sight: 19, desc: 'Ultra-fast airborne interceptor striking across obstacles.' },
      { id: 'sk_wasp', name: 'Acid-Stinger Wasp', tier: 1, role: 'combat', rig: 'wasp', cost: c(70, 35, 10), controlCost: 1, hp: 88, armor: 1, speed: 11.4, isAir: true, damage: 17, range: 14, fireRate: 1.3, buildTime: 4.3, sight: 19, desc: 'Versatile air-to-ground plasma stinger.' },
      { id: 'sk_interceptor', name: 'Dragonfly Interceptor', tier: 2, role: 'antiair', rig: 'dragonfly', cost: c(95, 70, 25), controlCost: 2, hp: 125, armor: 1, speed: 13.4, isAir: true, damage: 16, range: 20, fireRate: 1.8, aaMultiplier: 2.6, detectorRange: 24, buildTime: 5.5, sight: 24, desc: 'Dominates the skies with high AA damage and sensor sweep.' },
      { id: 'sk_empwasp', name: 'Volt-EMP Wasp', tier: 2, role: 'specialist', rig: 'wasp', cost: c(115, 85, 35), controlCost: 2, hp: 145, armor: 1, speed: 11.6, isAir: true, damage: 18, range: 16, fireRate: 1.1, empDuration: 2.5, buildTime: 6.2, sight: 21, desc: 'Disables enemy turrets and strips shields with EMP stingers.' },
      { id: 'sk_bomber', name: 'Plasma Hornet Bomber', tier: 3, role: 'siege', rig: 'wasp', cost: c(170, 130, 70), controlCost: 3, hp: 230, armor: 2, speed: 10.2, isAir: true, damage: 46, range: 16, fireRate: 0.65, aoeRadius: 5.0, buildTime: 8.5, sight: 22, desc: 'Drops volatile plasma payloads over fortified bases.' },
      { id: 'sk_dragonfly', name: 'Apex Storm-Dragonfly', tier: 3, role: 'apex', rig: 'dragonfly', cost: c(245, 190, 120), controlCost: 4, hp: 390, armor: 3, speed: 12.2, isAir: true, damage: 44, range: 20, fireRate: 1.6, aaMultiplier: 1.8, empDuration: 1.8, detectorRange: 25, buildTime: 11.0, sight: 26, desc: 'Supersonic aerial gunship shredding fleets and paralyzing turrets.' }
    ]
  },

  // 5. THE SUB-TERRANS
  {
    id: 'subterrans',
    name: 'The Sub-Terrans',
    species: 'Mole Crickets, Worms & Centipedes',
    emblem: '🪱',
    playstyle: 'Subterranean Flanking / Ambush',
    visualStyle: 'Titanium rotary drills, segmented armored hulls, glowing seismic sensors, bunker-shaft structures.',
    architectureStyle: 'drill_shaft',
    palette: { primary: '#57534e', secondary: '#292524', accent: '#f97316', emissive: '#fb7185' },
    strengths: [
      'Units burrow underground to bypass walls & chokepoints undetected',
      'Emergence seismic shockwaves slow foes & damage building foundations',
      'Exceptional flanking surprise directly inside enemy bases'
    ],
    weaknesses: [
      'Countered by seismic detection towers & scanner units',
      'Weaker in prolonged open-field brawls and anti-air defense'
    ],
    passive: { id: 'seismic_emergence', name: 'Seismic Breach', desc: 'Unburrowing triggers a shockwave slowing enemies and dealing bonus building damage.' },
    statMod: { hpMult: 1.05, armorBonus: 1, buildTimeMult: 1.02 },
    protocol: {
      name: 'Mantle-Breaker Drills',
      desc: 'Burrowed units move 35% faster and seismic shockwave damage doubles.'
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
        desc: 'Destabilizes terrain at target point, slowing ground enemies by 50% and damaging structures.'
      },
      {
        id: 'su_ab2',
        name: 'Subterranean Worm-Breach',
        tier: 2,
        cost: c(80, 60, 40),
        cooldown: 36,
        targeting: 'point',
        radius: 7,
        desc: 'Erupts a squad of 3 Drill-Moles directly from beneath target location.'
      },
      {
        id: 'su_ab3',
        name: 'Fault-Line Cataclysm',
        tier: 3,
        cost: c(130, 140, 100),
        cooldown: 55,
        targeting: 'point',
        radius: 15,
        desc: 'Splits the earth along a seismic fissure, dealing 280 damage (double to buildings) and stunning units.'
      }
    ],
    buildings: {
      base: [
        { name: 'Bore-Shaft Outpost', cost: c(285, 0, 0), hp: 1050, controlGain: 12, desc: 'Armored subterranean drill hub.' },
        { name: 'Deep-Core Excavation Citadel', cost: c(420, 130, 70), hp: 1680, controlGain: 17, desc: 'Deep-crust command shaft with +20% construction speed.' },
        { name: 'Tectonic Mantle Nexus', cost: c(590, 235, 155), hp: 2550, controlGain: 24, desc: 'Massive geothermal command complex.' }
      ],
      offense: [
        { name: 'Seismic Thumper Turret', cost: c(85, 25, 5), damage: 18, range: 17, fireRate: 1.3, slowFactor: 0.25, hp: 360, desc: 'Concussive drill turret shaking nearby ground units.' },
        { name: 'Magma-Flak Bore Spire', cost: c(140, 75, 30), damage: 22, range: 22, fireRate: 1.5, aaMultiplier: 2.3, detectorRange: 26, hp: 500, desc: 'Anti-air defense combined with deep seismic enemy detection.' },
        { name: 'Magma Eruption Mortar', cost: c(215, 120, 70), damage: 54, range: 28, fireRate: 0.55, aoeRadius: 6.0, hp: 740, desc: 'Fires molten core shells shattering enemy formations.' }
      ],
      production: [
        { name: 'Mole-Drill Tunnel Bay', cost: c(135, 35, 5), hp: 480, desc: 'Deploys Bore-Harvesters and Drill-Moles.' },
        { name: 'Segmented Crawler Shaft', cost: c(225, 105, 50), hp: 760, desc: 'Manufactures Tunneling Centipedes and AA Seismic Walkers.' },
        { name: 'Leviathan Core Foundry', cost: c(340, 185, 115), hp: 1120, desc: 'Builds Siege Wyrms and Tectonic Dread-Centipedes.' }
      ],
      tech: [
        { name: 'Seismic Sonar Lab', cost: c(120, 55, 25), hp: 410, desc: 'Researches deep-bore drills and Tier II Architecture.' },
        { name: 'Geothermal Pressure Vault', cost: c(205, 125, 75), hp: 620, desc: 'Unlocks shockwave tech and Tier III Apex Core.' },
        { name: 'Mantle-Breaker Core', cost: c(310, 200, 145), hp: 900, desc: 'Unlocks Mantle-Breaker Drills.' }
      ],
      control: [
        { name: 'Seismic Ping Stake', cost: c(65, 20, 0), controlGain: 10, hp: 250, desc: 'Underground acoustic beacon (+10 Control Points).' },
        { name: 'Tectonic Relay Shaft', cost: c(125, 55, 20), controlGain: 21, hp: 430, desc: 'Subterranean communications hub (+21 Control Points).' },
        { name: 'Mantle Command Array', cost: c(200, 100, 60), controlGain: 35, hp: 670, desc: 'Deep-earth command network (+35 Control Points).' }
      ],
      storage: [
        { name: 'Excavated Ore Bunker', cost: c(75, 15, 0), storageGain: { metal: 750, energy: 250, crystal: 180 }, hp: 360, desc: 'Reinforced underground mineral vault.' },
        { name: 'Thermal Crust Silo', cost: c(130, 50, 25), storageGain: { metal: 1050, energy: 650, crystal: 400 }, hp: 570, desc: 'Geothermal energy and Bio-Quartz chamber.' },
        { name: 'Deep-Vein Treasury', cost: c(200, 100, 65), storageGain: { metal: 1800, energy: 1100, crystal: 800 }, hp: 900, desc: 'Vast subterranean resource reservoir.' }
      ],
      defense: [
        { name: 'Titanium Trench Wall', cost: c(50, 0, 0), hp: 700, armor: 5, desc: 'Reinforced alloy trench wall blocking surface troops.' },
        { name: 'Sub-Surface Bunker Shaft', cost: c(125, 40, 15), hp: 880, armor: 5, bunkerSlots: 4, damage: 13, range: 18, fireRate: 1.4, desc: 'Subterranean firing bunker holding 4 units safely inside.' },
        { name: 'Crust-Shield Bastion', cost: c(215, 100, 55), hp: 1500, armor: 7, shieldAura: 20, detectorRange: 24, desc: 'Armored fortress with seismic detection and shield aura.' }
      ],
      support: [
        { name: 'Core Weld Pit', cost: c(95, 45, 0), healRate: 16, supportRadius: 15, hp: 360, desc: 'Repairs drill hulls and segmented armor.' },
        { name: 'Thermal Resonance Node', cost: c(155, 85, 35), healRate: 17, buffArmor: 2, buffSpeed: 0.15, supportRadius: 17, hp: 520, desc: 'Heals and hardens nearby subterranean crawlers.' },
        { name: 'Tectonic Overdrive Spire', cost: c(235, 145, 85), healRate: 23, buffRate: 0.22, buffArmor: 3, supportRadius: 20, hp: 740, desc: 'Empowers nearby units with geothermal combat surges.' }
      ],
      ability: [
        { name: 'Tremor Thumper Rig', cost: c(110, 65, 25), hp: 360, desc: 'Unlocks Tectonic Tremor terrain disruption.' },
        { name: 'Sub-Surface Breach Pod', cost: c(190, 120, 65), hp: 560, desc: 'Unlocks Subterranean Worm-Breach ambush.' },
        { name: 'Fault-Line Core', cost: c(280, 190, 130), hp: 850, desc: 'Unlocks Fault-Line Cataclysm.' }
      ]
    },
    units: [
      { id: 'su_harvester', name: 'Bore-Mole Worker', tier: 1, role: 'harvester', rig: 'worm', cost: c(50, 0, 0), controlCost: 1, hp: 82, armor: 1, speed: 8.2, canBurrow: true, damage: 5, range: 2.5, fireRate: 1.0, buildTime: 4.0, sight: 14, desc: 'Drill harvester able to burrow away from raiders.' },
      { id: 'su_mole', name: 'Drill-Mole Striker', tier: 1, role: 'combat', rig: 'worm', cost: c(65, 20, 0), controlCost: 1, hp: 115, armor: 2, speed: 8.4, canBurrow: true, damage: 16, range: 4.0, fireRate: 1.3, siegeMult: 1.35, buildTime: 4.4, sight: 15, desc: 'Burrowing melee borer that emerges behind enemy walls.' },
      { id: 'su_crawler', name: 'Seismic Worm-Spitter', tier: 1, role: 'combat', rig: 'worm', cost: c(75, 25, 10), controlCost: 1, hp: 105, armor: 1, speed: 7.8, canBurrow: true, damage: 15, range: 13, fireRate: 1.2, buildTime: 4.8, sight: 17, desc: 'Segmented worm firing superheated slag bolts.' },
      { id: 'su_flak', name: 'Sonar Cricket AA', tier: 2, role: 'antiair', rig: 'centipede', cost: c(110, 65, 25), controlCost: 2, hp: 160, armor: 2, speed: 7.6, damage: 16, range: 20, fireRate: 1.6, aaMultiplier: 2.3, detectorRange: 24, buildTime: 6.0, sight: 21, desc: 'Surface acoustic-AA walker revealing cloaked and burrowed foes.' },
      { id: 'su_centipede', name: 'Tunneling Centipede', tier: 2, role: 'combat', rig: 'centipede', cost: c(135, 70, 35), controlCost: 2, hp: 230, armor: 3, speed: 8.8, canBurrow: true, damage: 26, range: 11, fireRate: 1.3, siegeMult: 1.45, buildTime: 6.6, sight: 18, desc: 'Fast multi-segmented flanking crawler with rotary jaw cannons.' },
      { id: 'su_wyrm', name: 'Magma Siege-Wyrm', tier: 3, role: 'siege', rig: 'worm', cost: c(185, 120, 75), controlCost: 3, hp: 310, armor: 4, speed: 7.0, canBurrow: true, damage: 46, range: 20, fireRate: 0.65, aoeRadius: 5.0, siegeMult: 1.65, buildTime: 9.0, sight: 21, desc: 'Erupts beneath bases to bombard foundations with magma.' },
      { id: 'su_colossus', name: 'Tectonic Leviathan', tier: 3, role: 'apex', rig: 'centipede', cost: c(265, 175, 125), controlCost: 4, hp: 620, armor: 6, speed: 7.4, canBurrow: true, damage: 48, range: 12, fireRate: 1.3, aoeRadius: 3.5, siegeMult: 1.75, detectorRange: 22, buildTime: 11.8, sight: 22, desc: 'Colossal subterranean dreadnought crushing entire bases from below.' }
    ]
  },

  // 6. THE PARASITES
  {
    id: 'parasites',
    name: 'The Parasites',
    species: 'Mosquitoes, Fleas & Ticks',
    emblem: '🦟',
    playstyle: 'Debuff / Siphon / Unit Hijack',
    visualStyle: 'Needle-thin sinister silhouettes, glowing siphoning tubes, crimson/violet veins, extractor spires.',
    architectureStyle: 'siphon_spire',
    palette: { primary: '#1f1627', secondary: '#110b16', accent: '#e11d48', emissive: '#d946ef' },
    strengths: [
      'Life & resource siphoning drains enemy HP and feeds your economy',
      'Hacking viruses cripple enemy attack speed & movement',
      'Can remotely hijack enemy robotic units to switch sides'
    ],
    weaknesses: [
      'Weak raw standalone firepower without debuffs or hijacked allies',
      'Heavily reliant on latching onto enemy targets to sustain HP'
    ],
    passive: { id: 'siphon_drain', name: 'Bio-Tech Siphon', desc: 'Attacks heal the unit for 30% of damage dealt and steal Volt-Plasma.' },
    statMod: { hpMult: 0.92, armorBonus: 0, buildTimeMult: 0.95 },
    protocol: {
      name: 'Neural Hive-Virus',
      desc: 'Siphon healing rises to 50%, virus debuff doubles, and Hijack cooldown drops by 40%.'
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
        desc: 'Infects enemy robots in radius, cutting their speed and damage by 35% for 9s.'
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
        desc: 'Drains HP and energy from all enemies in the zone, transferring health to nearby Parasites.'
      },
      {
        id: 'pa_ab3',
        name: 'Override Plague',
        tier: 3,
        cost: c(90, 150, 120),
        cooldown: 55,
        targeting: 'point',
        radius: 12,
        desc: 'Hijacks up to 2 enemy combat units in the zone and scrambles nearby turrets for 7s.'
      }
    ],
    buildings: {
      base: [
        { name: 'Proboscis Host Node', cost: c(275, 0, 0), hp: 920, controlGain: 12, desc: 'Organic-tech extractor hub.' },
        { name: 'Crimson Vein Citadel', cost: c(410, 135, 75), hp: 1480, controlGain: 17, desc: 'Pulsing command spire with +20% build speed.' },
        { name: 'Overlord Parasite Nexus', cost: c(580, 240, 165), hp: 2280, controlGain: 24, desc: 'Supreme neural-hijack command core.' }
      ],
      offense: [
        { name: 'Leech Needle Turret', cost: c(80, 30, 10), damage: 15, range: 18, fireRate: 1.6, hp: 300, desc: 'Fires siphoning darts that slow and drain targets.' },
        { name: 'Tick-Flak Virus Spire', cost: c(135, 75, 35), damage: 21, range: 23, fireRate: 1.6, aaMultiplier: 2.3, detectorRange: 23, hp: 440, desc: 'Anti-air interceptor with bio-scanner detection.' },
        { name: 'Plague Siphon Tower', cost: c(205, 125, 75), damage: 36, range: 24, fireRate: 0.9, aoeRadius: 4.5, slowFactor: 0.35, hp: 620, desc: 'Emits viral arcs weakening whole enemy squads.' }
      ],
      production: [
        { name: 'Larva Leech Vat', cost: c(130, 40, 10), hp: 420, desc: 'Spawns Siphon-Ticks and Needle-Mosquitoes.' },
        { name: 'Virus Vector Foundry', cost: c(220, 110, 55), hp: 670, desc: 'Produces Virus-Fleas and AA Proboscis Strikers.' },
        { name: 'Mind-Flayer Spire', cost: c(330, 190, 125), hp: 980, desc: 'Manufactures Hijacker-Ticks and Blood-Queen Dreadnoughts.' }
      ],
      tech: [
        { name: 'Malware Synthesis Lab', cost: c(115, 60, 30), hp: 360, desc: 'Researches neural viruses and Tier II Architecture.' },
        { name: 'Vein-Link Bio-Core', cost: c(200, 130, 80), hp: 560, desc: 'Unlocks hijacking protocols and Tier III Apex Core.' },
        { name: 'Neural Plague Nexus', cost: c(305, 205, 155), hp: 820, desc: 'Unlocks Neural Hive-Virus.' }
      ],
      control: [
        { name: 'Host Antenna Post', cost: c(65, 20, 5), controlGain: 10, hp: 210, desc: 'Parasite signal spire (+10 Control Points).' },
        { name: 'Synapse Vein Tower', cost: c(120, 55, 25), controlGain: 21, hp: 370, desc: 'Neural network hub (+21 Control Points).' },
        { name: 'Mind-Web Cathedral', cost: c(195, 105, 65), controlGain: 35, hp: 560, desc: 'Massive swarm-control spire (+35 Control Points).' }
      ],
      storage: [
        { name: 'Vein Sac Silo', cost: c(70, 20, 5), storageGain: { metal: 620, energy: 340, crystal: 220 }, hp: 300, desc: 'Pressurized mineral & energy sac.' },
        { name: 'Crystal Siphon Vat', cost: c(125, 55, 30), storageGain: { metal: 920, energy: 700, crystal: 480 }, hp: 480, desc: 'Specialized Bio-Quartz & Plasma tank.' },
        { name: 'Crimson Vault Organ', cost: c(190, 105, 70), storageGain: { metal: 1600, energy: 1200, crystal: 920 }, hp: 740, desc: 'Massive organic-tech resource reserve.' }
      ],
      defense: [
        { name: 'Thorn-Vein Barrier', cost: c(45, 10, 0), hp: 560, armor: 3, desc: 'Barbed crimson wall blocking ground invaders.' },
        { name: 'Host Carapace Bunker', cost: c(120, 45, 20), hp: 760, armor: 4, bunkerSlots: 4, damage: 12, range: 18, fireRate: 1.5, desc: 'Siphon-linked bunker holding 4 combat units.' },
        { name: 'Bio-Barrier Bastion', cost: c(205, 105, 60), hp: 1300, armor: 5, shieldAura: 20, desc: 'Projects regenerative energy shielding over nearby structures.' }
      ],
      support: [
        { name: 'Transfusion Bay', cost: c(90, 45, 10), healRate: 16, supportRadius: 16, hp: 320, desc: 'Pumps salvaged energy into nearby Parasite hulls.' },
        { name: 'Virus Overclock Gland', cost: c(150, 90, 40), healRate: 16, buffRate: 0.2, supportRadius: 18, hp: 460, desc: 'Repairs allies and boosts attack speed by +20%.' },
        { name: 'Crimson Apex Shrine', cost: c(230, 150, 90), healRate: 24, buffRate: 0.25, buffSpeed: 0.18, supportRadius: 21, hp: 660, desc: 'Apex bio-tech pylon maximizing sustain and rate of fire.' }
      ],
      ability: [
        { name: 'Malware Broadcast Spire', cost: c(105, 65, 30), hp: 330, desc: 'Unlocks Malware Injection area debuff.' },
        { name: 'Vortex Siphon Tower', cost: c(185, 125, 75), hp: 520, desc: 'Unlocks Mass Siphon Cloud.' },
        { name: 'Override Plague Core', cost: c(280, 195, 140), hp: 780, desc: 'Unlocks Override Plague mass hijack.' }
      ]
    },
    units: [
      { id: 'pa_harvester', name: 'Siphon-Tick', tier: 1, role: 'harvester', rig: 'tick', cost: c(50, 5, 0), controlCost: 1, hp: 75, armor: 0, speed: 8.8, damage: 5, range: 2.5, fireRate: 1.0, lifeSteal: 0.3, buildTime: 3.8, sight: 14, desc: 'Extractor tick harvesting and draining enemy energy.' },
      { id: 'pa_mosquito', name: 'Needle Mosquito', tier: 1, role: 'combat', rig: 'mosquito', cost: c(60, 25, 5), controlCost: 1, hp: 82, armor: 0, speed: 10.6, isAir: true, damage: 11, range: 12, fireRate: 1.5, lifeSteal: 0.35, buildTime: 4.0, sight: 17, desc: 'Fast flying parasite that heals itself on every strike.' },
      { id: 'pa_flea', name: 'Virus Flea', tier: 1, role: 'combat', rig: 'tick', cost: c(65, 25, 10), controlCost: 1, hp: 96, armor: 1, speed: 9.8, damage: 13, range: 11, fireRate: 1.3, virusDebuff: true, buildTime: 4.3, sight: 16, desc: 'Applies a viral debuff reducing target speed and firepower.' },
      { id: 'pa_flak', name: 'Sky-Leech AA', tier: 2, role: 'antiair', rig: 'mosquito', cost: c(105, 65, 30), controlCost: 2, hp: 145, armor: 1, speed: 10.2, isAir: true, damage: 15, range: 20, fireRate: 1.6, aaMultiplier: 2.4, detectorRange: 22, lifeSteal: 0.25, buildTime: 5.8, sight: 22, desc: 'Aerial anti-air hunter with viral detection optics.' },
      { id: 'pa_leech', name: 'Vampiric Tick-Tank', tier: 2, role: 'combat', rig: 'tick', cost: c(125, 70, 40), controlCost: 2, hp: 205, armor: 3, speed: 7.8, damage: 22, range: 13, fireRate: 1.2, lifeSteal: 0.45, virusDebuff: true, buildTime: 6.4, sight: 18, desc: 'Sustains itself in combat by draining enemy energy.' },
      { id: 'pa_hijacker', name: 'Mind-Hijack Parasite', tier: 3, role: 'specialist', rig: 'mosquito', cost: c(175, 120, 85), controlCost: 3, hp: 220, armor: 2, speed: 9.2, damage: 18, range: 16, fireRate: 1.1, canHijack: true, lifeSteal: 0.35, buildTime: 8.5, sight: 21, desc: 'Latches onto enemy robots to hijack them to your side.' },
      { id: 'pa_queen', name: 'Crimson Overlord', tier: 3, role: 'apex', rig: 'tick', cost: c(255, 180, 130), controlCost: 4, hp: 460, armor: 4, speed: 8.6, damage: 38, range: 16, fireRate: 1.4, aoeRadius: 3.0, lifeSteal: 0.45, virusDebuff: true, canHijack: true, detectorRange: 22, buildTime: 11.2, sight: 23, desc: 'Sinister apex parasite draining entire squads and hijacking elites.' }
    ]
  },

  // 7. THE BIO-LUMES
  {
    id: 'biolumes',
    name: 'The Bio-Lumes',
    species: 'Fireflies & Butterflies',
    emblem: '🦋',
    playstyle: 'Long-Range Laser Artillery & Shields',
    visualStyle: 'Translucent crystalline wings, iridescent solar panels, polished mirrors, radiant prism towers.',
    architectureStyle: 'prism_tower',
    palette: { primary: '#e2e8f0', secondary: '#475569', accent: '#06b6d4', emissive: '#67e8f9' },
    strengths: [
      'Extreme long-range solar laser artillery & precision beams',
      'Strong regenerative energy shields on units and bases',
      'Blinding light flares reduce enemy targeting accuracy'
    ],
    weaknesses: [
      'Very weak in close-quarters melee combat',
      'Requires careful positioning and Volt-Plasma management'
    ],
    passive: { id: 'solar_shields', name: 'Prismatic Aegis', desc: 'All Bio-Lume units & buildings gain recharging energy shields (+30% HP buffer).' },
    statMod: { hpMult: 0.85, armorBonus: 0, baseShield: 0.35, buildTimeMult: 1.0 },
    protocol: {
      name: 'Harmonic Prism Convergence',
      desc: 'Shield capacity increases by +40% and solar laser range increases by +20%.'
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
        desc: 'Detonates a radiant flash blinding enemies (45% miss chance) for 8s.'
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
        desc: 'Instantly restores 180 shields to all allies in the target zone.'
      },
      {
        id: 'bi_ab3',
        name: 'Orbital Solar Beam',
        tier: 3,
        cost: c(85, 175, 115),
        cooldown: 55,
        targeting: 'point',
        radius: 10,
        desc: 'Focuses mirror satellites into a devastating 320-damage solar beam.'
      }
    ],
    buildings: {
      base: [
        { name: 'Solar Mirror Hub', cost: c(280, 0, 0), hp: 860, controlGain: 12, desc: 'Radiant solar command spire with protective shielding.' },
        { name: 'Prism Citadel Spire', cost: c(415, 145, 75), hp: 1380, controlGain: 17, desc: 'Crystalline command tower accelerating build speed by +20%.' },
        { name: 'Helios Monarch Nexus', cost: c(580, 250, 165), hp: 2150, controlGain: 24, desc: 'Monumental solar palace beaming power across the map.' }
      ],
      offense: [
        { name: 'Prism Focus Turret', cost: c(80, 40, 10), damage: 19, range: 21, fireRate: 1.3, hp: 280, desc: 'Long-range solar laser emitter.' },
        { name: 'Lumen AA Mirror Array', cost: c(135, 80, 35), damage: 23, range: 25, fireRate: 1.6, aaMultiplier: 2.4, detectorRange: 24, hp: 410, desc: 'Sweeping photon beam turret revealing stealth & downing aircraft.' },
        { name: 'Solar Lance Artillery', cost: c(210, 140, 80), damage: 60, range: 33, fireRate: 0.55, aoeRadius: 4.5, hp: 580, desc: 'Extreme-range orbital-mirror beam tower.' }
      ],
      production: [
        { name: 'Solar Wing Loom', cost: c(130, 45, 10), hp: 390, desc: 'Assembles Firefly Gatherers and Beam Fireflies.' },
        { name: 'Iridescent Mirror Bay', cost: c(220, 115, 55), hp: 630, desc: 'Constructs Prism Butterflies and AA Photon Gliders.' },
        { name: 'Radiant Monarch Hangar', cost: c(330, 195, 125), hp: 920, desc: 'Produces Solar Artillery Moths and Arch-Butterfly Cruisers.' }
      ],
      tech: [
        { name: 'Refraction Optics Lab', cost: c(120, 65, 30), hp: 350, desc: 'Researches solar lenses and Tier II Architecture.' },
        { name: 'Photon Capacitor Core', cost: c(200, 135, 80), hp: 540, desc: 'Unlocks prismatic shields and Tier III Apex Core.' },
        { name: 'Helios Harmonic Observatory', cost: c(305, 215, 155), hp: 800, desc: 'Unlocks Harmonic Prism Convergence.' }
      ],
      control: [
        { name: 'Lumen Beacon Crystal', cost: c(65, 25, 5), controlGain: 10, hp: 200, desc: 'Solar relay pylon (+10 Control Points).' },
        { name: 'Mirror Relay Spire', cost: c(120, 60, 25), controlGain: 21, hp: 350, desc: 'Focused light relay (+21 Control Points).' },
        { name: 'Prism Network Spire', cost: c(195, 110, 65), controlGain: 35, hp: 540, desc: 'Radiant command array (+35 Control Points).' }
      ],
      storage: [
        { name: 'Solar Cell Silo', cost: c(70, 20, 5), storageGain: { metal: 600, energy: 400, crystal: 220 }, hp: 280, desc: 'High-efficiency energy & crystal cell.' },
        { name: 'Crystalline Battery Vault', cost: c(120, 60, 30), storageGain: { metal: 900, energy: 850, crystal: 460 }, hp: 450, desc: 'Expanding mirror-lined energy chamber.' },
        { name: 'Helios Prism Treasury', cost: c(185, 110, 70), storageGain: { metal: 1550, energy: 1450, crystal: 900 }, hp: 700, desc: 'Massive solar capacitor & crystal vault.' }
      ],
      defense: [
        { name: 'Refractor Light Wall', cost: c(45, 15, 0), hp: 500, armor: 3, desc: 'Shielded crystal barrier blocking ground advances.' },
        { name: 'Prism Canopy Bunker', cost: c(120, 50, 20), hp: 680, armor: 4, bunkerSlots: 4, damage: 14, range: 21, fireRate: 1.4, desc: 'Shielded glass bunker holding 4 units safely inside.' },
        { name: 'Aegis Mirror Bastion', cost: c(210, 115, 65), hp: 1180, armor: 5, shieldAura: 28, desc: 'Radiates heavy protective energy shields to nearby units & towers.' }
      ],
      support: [
        { name: 'Solar Recharge Pad', cost: c(90, 50, 10), healRate: 12, shieldRegen: 16, supportRadius: 16, hp: 300, desc: 'Rapidly recharges shields and repairs hulls.' },
        { name: 'Blinding Beacon Node', cost: c(150, 95, 40), healRate: 14, shieldRegen: 20, buffRate: 0.16, supportRadius: 18, hp: 440, desc: 'Restores shields and accelerates beam fire rate.' },
        { name: 'Radiant Aura Pylon', cost: c(230, 160, 90), healRate: 18, shieldRegen: 28, buffRate: 0.24, supportRadius: 21, hp: 620, desc: 'Apex support crystal saturating allies in protective light.' }
      ],
      ability: [
        { name: 'Flare Projector Spire', cost: c(105, 70, 30), hp: 320, desc: 'Unlocks Blinding Solar Flare.' },
        { name: 'Prismatic Aegis Tower', cost: c(185, 130, 75), hp: 500, desc: 'Unlocks Prismatic Shield Dome.' },
        { name: 'Orbital Mirror Array', cost: c(280, 200, 140), hp: 760, desc: 'Unlocks Orbital Solar Beam.' }
      ]
    },
    units: [
      { id: 'bi_harvester', name: 'Solar Firefly Drone', tier: 1, role: 'harvester', rig: 'firefly', cost: c(50, 10, 0), controlCost: 1, hp: 62, shield: 28, armor: 0, speed: 9.2, damage: 4, range: 2.5, fireRate: 1.0, buildTime: 3.8, sight: 15, desc: 'Shielded harvester gathering resources with solar panels.' },
      { id: 'bi_firefly', name: 'Laser Firefly', tier: 1, role: 'combat', rig: 'firefly', cost: c(55, 30, 5), controlCost: 1, hp: 66, shield: 32, armor: 0, speed: 9.6, damage: 14, range: 17, fireRate: 1.25, buildTime: 4.0, sight: 19, desc: 'Long-range beam skirmisher fragile in melee.' },
      { id: 'bi_flare', name: 'Dazzler Firefly', tier: 1, role: 'combat', rig: 'firefly', cost: c(65, 35, 15), controlCost: 1, hp: 76, shield: 38, armor: 0, speed: 9.4, damage: 13, range: 16, fireRate: 1.2, blindDuration: 3.0, buildTime: 4.4, sight: 19, desc: 'Fires blinding flashes causing enemy attackers to miss.' },
      { id: 'bi_flak', name: 'Photon Glider AA', tier: 2, role: 'antiair', rig: 'butterfly', cost: c(100, 70, 30), controlCost: 2, hp: 115, shield: 55, armor: 1, speed: 10.4, isAir: true, damage: 17, range: 22, fireRate: 1.6, aaMultiplier: 2.4, detectorRange: 23, buildTime: 5.8, sight: 23, desc: 'Radiant air-defense butterfly with optical detection.' },
      { id: 'bi_butterfly', name: 'Prism Butterfly', tier: 2, role: 'combat', rig: 'butterfly', cost: c(120, 80, 40), controlCost: 2, hp: 135, shield: 75, armor: 1, speed: 9.0, isAir: true, damage: 24, range: 20, fireRate: 1.2, shieldAura: 15, buildTime: 6.4, sight: 21, desc: 'Projects shield pulses while slicing foes with prism beams.' },
      { id: 'bi_artillery', name: 'Solar Lance Moth', tier: 3, role: 'siege', rig: 'butterfly', cost: c(175, 135, 80), controlCost: 3, hp: 175, shield: 90, armor: 1, speed: 7.2, damage: 52, range: 29, fireRate: 0.55, aoeRadius: 4.2, buildTime: 8.8, sight: 26, desc: 'Extreme-range artillery butterfly sniping targets from afar.' },
      { id: 'bi_monarch', name: 'Helios Monarch', tier: 3, role: 'apex', rig: 'butterfly', cost: c(245, 195, 135), controlCost: 4, hp: 330, shield: 200, armor: 3, speed: 8.4, isAir: true, damage: 46, range: 24, fireRate: 1.35, aoeRadius: 3.0, blindDuration: 2.5, detectorRange: 24, buildTime: 11.4, sight: 26, desc: 'Radiant crystalline flagship blinding enemies and projecting shields.' }
    ]
  },

  // 8. THE JUNK-WEAVERS
  {
    id: 'junkweavers',
    name: 'The Junk-Weavers',
    species: 'Cockroaches & Flies',
    emblem: '🪳',
    playstyle: 'Attritional / Acid & Wreck Scavenging',
    visualStyle: 'Rusted scrapyard plating, welded spare parts, leaking green acid tanks, hazard stripes.',
    architectureStyle: 'scrap_mound',
    palette: { primary: '#785a3c', secondary: '#3f2e1e', accent: '#84cc16', emissive: '#a3e635' },
    strengths: [
      'Extreme durability and attritional staying power',
      'Destroyed units release toxic Acid Clouds damaging nearby enemies',
      'Scavenge battlefield wreckage to gain resources or assemble Scrap-Drones'
    ],
    weaknesses: [
      'Shorter weapon range and lower precision',
      'Relies on active combat debris and acid zones to reach peak efficiency'
    ],
    passive: { id: 'acid_scavenge', name: 'Toxic Salvage', desc: 'Dead Junk-Weavers burst into Acid Clouds; scavenged wrecks yield Alloy & drones.' },
    statMod: { hpMult: 1.16, armorBonus: 1, buildTimeMult: 0.96 },
    protocol: {
      name: 'Bio-Hazard Scrap Reactor',
      desc: 'Acid Cloud damage doubles and scavenging wrecks repairs nearby Junk-Weavers.'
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
        desc: 'Drops leaking acid drums creating a toxic pool damaging enemies over 12s.'
      },
      {
        id: 'ju_ab2',
        name: 'Scrap-Bot Reanimation',
        tier: 2,
        cost: c(50, 50, 30),
        cooldown: 34,
        targeting: 'point',
        radius: 18,
        desc: 'Converts nearby battlefield wreckage into improvised Roach Brawlers on the spot.'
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
        desc: 'Blankets a massive zone in radioactive sludge dealing heavy DPS and stripping armor.'
      }
    ],
    buildings: {
      base: [
        { name: 'Scrap-Heap Command Hub', cost: c(275, 0, 0), hp: 1150, armor: 3, controlGain: 12, desc: 'Welded scrapyard fortress stubbornly refusing to fall.' },
        { name: 'Rust-Fortress Reactor', cost: c(410, 125, 65), hp: 1850, armor: 5, controlGain: 17, desc: 'Refitted scrap foundry accelerating build speed by +20%.' },
        { name: 'Wasteland Overlord Mound', cost: c(575, 225, 145), hp: 2800, armor: 6, controlGain: 24, desc: 'Massive irradiated scrap citadel.' }
      ],
      offense: [
        { name: 'Nail-Spitter Scrap Turret', cost: c(75, 20, 0), damage: 16, range: 16, fireRate: 1.7, hp: 380, desc: 'Jury-rigged rivet sprayer shredding close attackers.' },
        { name: 'Hazard Flak-Fly Turret', cost: c(130, 70, 25), damage: 22, range: 22, fireRate: 1.6, aaMultiplier: 2.4, detectorRange: 22, hp: 520, desc: 'Scrap anti-air gun with salvaged radar dish.' },
        { name: 'Sludge Tank Catapult', cost: c(200, 115, 60), damage: 46, range: 26, fireRate: 0.6, aoeRadius: 6.0, hp: 760, desc: 'Flings explosive acid barrels leaving toxic hazards.' }
      ],
      production: [
        { name: 'Salvage Weld Yard', cost: c(125, 30, 0), hp: 500, desc: 'Welds Scavenger Flies and Scrap-Roach Brawlers.' },
        { name: 'Acid-Vat Chop-Shop', cost: c(215, 95, 45), hp: 780, desc: 'Assembles Acid Spit-Flies and AA Scrap-Walkers.' },
        { name: 'Junk-Titan Scrapyard', cost: c(325, 175, 105), hp: 1150, desc: 'Constructs Hazmat Siege-Roaches and Junkyard Colossals.' }
      ],
      tech: [
        { name: 'Junk-Hack Workshop', cost: c(115, 50, 20), hp: 420, desc: 'Researches welded plating and Tier II Architecture.' },
        { name: 'Toxic Refinery Lab', cost: c(195, 120, 65), hp: 640, desc: 'Unlocks acid weaponry and Tier III Apex Core.' },
        { name: 'Meltdown Salvage Reactor', cost: c(300, 195, 135), hp: 920, desc: 'Unlocks Bio-Hazard Scrap Reactor.' }
      ],
      control: [
        { name: 'Rust Antenna Pole', cost: c(60, 15, 0), controlGain: 11, hp: 260, desc: 'Jury-rigged radio tower (+11 Control Points).' },
        { name: 'Scrap Relay Shack', cost: c(115, 50, 20), controlGain: 22, hp: 440, desc: 'Salvaged comm bunker (+22 Control Points).' },
        { name: 'Wasteland Broadcast Rig', cost: c(190, 95, 55), controlGain: 36, hp: 680, desc: 'Towering scrapyard transmitter (+36 Control Points).' }
      ],
      storage: [
        { name: 'Welded Scrap Dumpster', cost: c(65, 10, 0), storageGain: { metal: 800, energy: 240, crystal: 140 }, hp: 380, desc: 'Overstuffed scrap bin.' },
        { name: 'Acid-Lined Fuel Silo', cost: c(120, 45, 20), storageGain: { metal: 1150, energy: 620, crystal: 340 }, hp: 580, desc: 'Reinforced scrap & plasma drum bank.' },
        { name: 'Mega-Junk Yard Depot', cost: c(185, 95, 60), storageGain: { metal: 1950, energy: 1050, crystal: 700 }, hp: 920, desc: 'Colossal salvage depository.' }
      ],
      defense: [
        { name: 'Rusted Plate Barricade', cost: c(45, 0, 0), hp: 740, armor: 5, desc: 'Thick welded junk wall soaking immense punishment.' },
        { name: 'Scrapyard Pillbox Bunker', cost: c(120, 35, 10), hp: 920, armor: 5, bunkerSlots: 4, damage: 13, range: 17, fireRate: 1.5, desc: 'Armored scrap bunker holding 4 units safely inside.' },
        { name: 'Hazard Containment Bastion', cost: c(205, 95, 50), hp: 1580, armor: 7, shieldAura: 20, desc: 'Heavy salvage bastion reinforcing surrounding defenses.' }
      ],
      support: [
        { name: 'Spare-Parts Weld Rig', cost: c(85, 40, 0), healRate: 18, supportRadius: 15, hp: 380, desc: 'Rapidly patches battle damage with scrap metal.' },
        { name: 'Sludge Stimulant Tank', cost: c(145, 80, 35), healRate: 19, buffArmor: 2, buffRate: 0.14, supportRadius: 17, hp: 540, desc: 'Heals and coats allies in hardened chemical residue.' },
        { name: 'Reactor Overdrive Rig', cost: c(225, 140, 80), healRate: 26, buffRate: 0.22, buffArmor: 3, supportRadius: 20, hp: 760, desc: 'Apex field chop-shop supercharging durability and firepower.' }
      ],
      ability: [
        { name: 'Acid Barrel Catapult', cost: c(100, 60, 20), hp: 380, desc: 'Unlocks Corrosive Barrel Drop.' },
        { name: 'Magnet Reclaimer Crane', cost: c(180, 115, 60), hp: 580, desc: 'Unlocks Scrap-Bot Reanimation from wrecks.' },
        { name: 'Meltdown Sludge Silo', cost: c(270, 185, 125), hp: 860, desc: 'Unlocks Meltdown Acid Rain.' }
      ]
    },
    units: [
      { id: 'ju_harvester', name: 'Scavenger Fly', tier: 1, role: 'harvester', rig: 'fly', cost: c(45, 0, 0), controlCost: 1, hp: 88, armor: 1, speed: 8.8, canScavenge: true, damage: 5, range: 2.5, fireRate: 1.0, buildTime: 3.8, sight: 14, desc: 'Durable harvester that also scavenges battlefield wrecks.' },
      { id: 'ju_roach', name: 'Scrap-Roach Brawler', tier: 1, role: 'combat', rig: 'roach', cost: c(60, 15, 0), controlCost: 1, hp: 135, armor: 3, speed: 8.0, acidOnDeath: true, canScavenge: true, damage: 15, range: 4.0, fireRate: 1.35, buildTime: 4.1, sight: 15, desc: 'Tough frontliner bursting into an acid cloud on death.' },
      { id: 'ju_fly', name: 'Acid Spit-Fly', tier: 1, role: 'combat', rig: 'fly', cost: c(70, 25, 5), controlCost: 1, hp: 110, armor: 1, speed: 8.6, isAir: true, acidOnDeath: true, damage: 14, range: 12, fireRate: 1.25, buildTime: 4.3, sight: 17, desc: 'Hovering toxic fly lobbing corrosive globules.' },
      { id: 'ju_flak', name: 'Scrap-Flak Roach', tier: 2, role: 'antiair', rig: 'roach', cost: c(105, 60, 25), controlCost: 2, hp: 185, armor: 3, speed: 7.4, acidOnDeath: true, damage: 17, range: 19, fireRate: 1.6, aaMultiplier: 2.4, detectorRange: 21, buildTime: 5.8, sight: 20, desc: 'Sturdy mobile anti-air platform with salvaged radar.' },
      { id: 'ju_welder', name: 'Junk-Welder Bruiser', tier: 2, role: 'combat', rig: 'roach', cost: c(130, 65, 30), controlCost: 2, hp: 260, armor: 4, speed: 7.2, acidOnDeath: true, canScavenge: true, damage: 24, range: 10, fireRate: 1.3, buildTime: 6.4, sight: 17, desc: 'Scavenges nearby wrecks into Scrap-Drones mid-battle.' },
      { id: 'ju_artillery', name: 'Sludge Mortar Roach', tier: 3, role: 'siege', rig: 'roach', cost: c(180, 115, 65), controlCost: 3, hp: 300, armor: 4, speed: 6.2, acidOnDeath: true, damage: 46, range: 22, fireRate: 0.6, aoeRadius: 5.2, buildTime: 8.8, sight: 21, desc: 'Lobs leaking acid canisters creating hazard pools.' },
      { id: 'ju_colossus', name: 'Junkyard Colossus', tier: 3, role: 'apex', rig: 'roach', cost: c(260, 165, 110), controlCost: 4, hp: 660, armor: 6, speed: 6.8, acidOnDeath: true, canScavenge: true, damage: 46, range: 12, fireRate: 1.25, aoeRadius: 3.5, detectorRange: 20, buildTime: 11.5, sight: 22, desc: 'Indestructible scrap titan turning wreckage into an endless swarm.' }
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
