import { MeshBuilder } from "./renderer.js";

// Helper to create all reusable low-poly cartoon meshes
export function createModels(renderer) {
  return {
    truckBody: renderer.createMesh(buildTruckBody()),
    plowBlade: renderer.createMesh(buildPlowBlade()),
    wheel: renderer.createMesh(buildWheel()),
    beacon: renderer.createMesh(buildBeacon()),

    mailboxNormal: renderer.createMesh(buildMailboxNormal()),
    mailboxDeluxe: renderer.createMesh(buildMailboxDeluxe()),
    mailboxPostbox: renderer.createMesh(buildMailboxPostbox()),
    mailboxReinforced: renderer.createMesh(buildMailboxReinforced()),

    homeowner: renderer.createMesh(buildHomeowner(false)),
    homeownerSnowed: renderer.createMesh(buildHomeowner(true)),

    parkedCar: renderer.createMesh(buildParkedCar(false)),
    parkedCarBuried: renderer.createMesh(buildParkedCar(true)),

    houseA: renderer.createMesh(buildHouse(0)),
    houseB: renderer.createMesh(buildHouse(1)),
    pineTree: renderer.createMesh(buildPineTree()),
    streetLight: renderer.createMesh(buildStreetLight()),
    fencePost: renderer.createMesh(buildFenceSegment()),
    snowman: renderer.createMesh(buildSnowman()),

    snowDrift: renderer.createMesh(buildSnowDrift()),
    snowball: renderer.createMesh(buildSnowball()),
    repairCrate: renderer.createMesh(buildRepairCrate()),

    cube: renderer.createMesh(buildUnitCube()),
    shadow: renderer.createMesh(buildShadowDisc()),
  };
}

function buildTruckBody() {
  const b = new MeshBuilder();
  const orange = [0.95, 0.36, 0.1];
  const brightOrange = [1.0, 0.48, 0.12];
  const yellow = [0.98, 0.78, 0.14];
  const darkMetal = [0.18, 0.21, 0.26];
  const steel = [0.58, 0.64, 0.72];
  const glass = [0.14, 0.24, 0.36];
  const redGlow = [1.0, 0.18, 0.16];
  const headGlow = [1.0, 0.96, 0.75];
  const salt = [0.78, 0.82, 0.86];
  const white = [0.98, 0.98, 1.0];
  const black = [0.06, 0.06, 0.08];

  // Chassis frame
  b.addBox(0, 0.62, 0.05, 1.85, 0.42, 4.3, darkMetal, 0.25);

  // Rear salt/dump bed
  b.addBox(0, 1.32, 0.92, 1.98, 0.96, 2.35, yellow, 0.2);
  // Side ribs on dump bed
  b.addBox(-1.01, 1.32, 0.3, 0.08, 0.88, 0.18, orange, 0.2);
  b.addBox(-1.01, 1.32, 1.05, 0.08, 0.88, 0.18, orange, 0.2);
  b.addBox(-1.01, 1.32, 1.75, 0.08, 0.88, 0.18, orange, 0.2);
  b.addBox(1.01, 1.32, 0.3, 0.08, 0.88, 0.18, orange, 0.2);
  b.addBox(1.01, 1.32, 1.05, 0.08, 0.88, 0.18, orange, 0.2);
  b.addBox(1.01, 1.32, 1.75, 0.08, 0.88, 0.18, orange, 0.2);
  // Salt mound inside bed
  b.addBox(0, 1.85, 0.92, 1.68, 0.28, 2.0, salt, 0.05);
  // Rear tailgate bumper + warning stripes
  b.addBox(0, 0.68, 2.18, 1.96, 0.28, 0.22, darkMetal, 0.3);
  // Glowing red taillights
  b.addBox(-0.74, 0.92, 2.12, 0.34, 0.2, 0.12, redGlow, -1.0);
  b.addBox(0.74, 0.92, 2.12, 0.34, 0.2, 0.12, redGlow, -1.0);
  // License plate
  b.addBox(0, 0.92, 2.13, 0.56, 0.22, 0.08, white, 0.1);

  // Cab (forward of dump bed)
  b.addBox(0, 1.48, -0.92, 1.92, 1.34, 1.52, orange, 0.25);
  // Cab roof cap
  b.addBox(0, 2.2, -0.92, 1.82, 0.18, 1.42, brightOrange, 0.25);
  // Angry cab visor over windshield (angled downward menacingly!)
  b.addBox(0, 2.05, -1.68, 1.92, 0.2, 0.36, darkMetal, 0.3, 0, 0.25, 0);

  // Rear cab window
  b.addBox(0, 1.66, -0.15, 1.46, 0.56, 0.08, glass, 0.6);
  // Side windows
  b.addBox(-0.97, 1.66, -0.92, 0.06, 0.56, 1.05, glass, 0.6);
  b.addBox(0.97, 1.66, -0.92, 0.06, 0.56, 1.05, glass, 0.6);
  // Front windshield
  b.addBox(0, 1.66, -1.69, 1.56, 0.58, 0.08, glass, 0.6);

  // Expressive Angry Eyes on rear cab decal + front windshield so player feels the attitude!
  // Front angry eyes
  b.addBox(-0.42, 1.62, -1.75, 0.36, 0.26, 0.05, white, -1.0);
  b.addBox(0.42, 1.62, -1.75, 0.36, 0.26, 0.05, white, -1.0);
  b.addBox(-0.38, 1.6, -1.78, 0.14, 0.14, 0.05, black, 0.1);
  b.addBox(0.38, 1.6, -1.78, 0.14, 0.14, 0.05, black, 0.1);
  // Angry V-eyebrows on front
  b.addBox(-0.4, 1.82, -1.78, 0.5, 0.12, 0.08, black, 0.1, 0, 0, -0.32);
  b.addBox(0.4, 1.82, -1.78, 0.5, 0.12, 0.08, black, 0.1, 0, 0, 0.32);

  // Chunky hood
  b.addBox(0, 1.08, -2.02, 1.72, 0.72, 0.96, brightOrange, 0.25);
  // Grille
  b.addBox(0, 1.02, -2.51, 1.38, 0.52, 0.08, steel, 0.7);
  // Headlights (emissive!)
  b.addBox(-0.68, 1.05, -2.52, 0.3, 0.24, 0.1, headGlow, -1.0);
  b.addBox(0.68, 1.05, -2.52, 0.3, 0.24, 0.1, headGlow, -1.0);

  // Vertical chrome exhaust pipes behind cab
  b.addCylinder(-0.98, 1.88, -0.14, 0.09, 0.09, 1.5, 8, steel, 0.75, "y");
  b.addCylinder(0.98, 1.88, -0.14, 0.09, 0.09, 1.5, 8, steel, 0.75, "y");

  // Side mirrors
  b.addBox(-1.14, 1.62, -1.32, 0.14, 0.36, 0.12, darkMetal, 0.3);
  b.addBox(1.14, 1.62, -1.32, 0.14, 0.36, 0.12, darkMetal, 0.3);

  // Angry sticker on rear tailgate (visible directly to the player!)
  b.addBox(-0.34, 1.44, 2.11, 0.38, 0.24, 0.04, white, 0.1);
  b.addBox(0.34, 1.44, 2.11, 0.38, 0.24, 0.04, white, 0.1);
  b.addBox(-0.3, 1.42, 2.13, 0.14, 0.14, 0.04, black, 0.1);
  b.addBox(0.3, 1.42, 2.13, 0.14, 0.14, 0.04, black, 0.1);
  b.addBox(-0.34, 1.6, 2.14, 0.48, 0.1, 0.05, black, 0.1, 0, 0, -0.34);
  b.addBox(0.34, 1.6, 2.14, 0.48, 0.1, 0.05, black, 0.1, 0, 0, 0.34);

  return b.toFloat32Array();
}

function buildPlowBlade() {
  const b = new MeshBuilder();
  const yellow = [1.0, 0.78, 0.08];
  const darkYellow = [0.88, 0.62, 0.04];
  const steel = [0.68, 0.74, 0.8];
  const darkMetal = [0.16, 0.19, 0.24];
  const red = [0.95, 0.18, 0.18];

  // Hydraulic push frame connecting to front of truck
  b.addBox(-0.55, 0.56, 0.42, 0.18, 0.18, 0.9, darkMetal, 0.35);
  b.addBox(0.55, 0.56, 0.42, 0.18, 0.18, 0.9, darkMetal, 0.35);
  b.addBox(0, 0.62, 0.24, 1.45, 0.2, 0.2, darkMetal, 0.35);

  // Curved multi-panel steel snowplow blade (wide enough to feel mighty!)
  const width = 3.25;
  // Lower scraping edge (shiny steel)
  b.addBox(0, 0.24, -0.22, width, 0.22, 0.16, steel, 0.8, 0, -0.22, 0);
  // Main lower-mid curved plate
  b.addBox(0, 0.6, -0.14, width, 0.54, 0.16, yellow, 0.35, 0, -0.1, 0);
  // Upper forward-curling snow hood
  b.addBox(0, 1.06, -0.26, width, 0.46, 0.18, darkYellow, 0.3, 0, 0.32, 0);
  // Black rubber top snow deflector strip
  b.addBox(0, 1.32, -0.4, width, 0.12, 0.2, darkMetal, 0.1, 0, 0.45, 0);

  // Vertical reinforcing ribs on back of blade
  for (const x of [-1.25, -0.62, 0, 0.62, 1.25]) {
    b.addBox(x, 0.66, 0.0, 0.1, 0.88, 0.18, darkMetal, 0.35);
  }

  // Bright red side marker poles on outer tips of blade (helps player judge exact blade width!)
  b.addCylinder(-width * 0.49, 1.56, -0.28, 0.045, 0.045, 0.72, 6, red, -1.0, "y");
  b.addCylinder(width * 0.49, 1.56, -0.28, 0.045, 0.045, 0.72, 6, red, -1.0, "y");

  return b.toFloat32Array();
}

function buildWheel() {
  const b = new MeshBuilder();
  const tire = [0.12, 0.13, 0.16];
  const hub = [0.72, 0.76, 0.82];
  b.addCylinder(0, 0, 0, 0.48, 0.48, 0.36, 12, tire, 0.1, "x");
  b.addCylinder(0, 0, 0, 0.24, 0.24, 0.4, 8, hub, 0.6, "x");
  // Subtle lug cross to make wheel rotation visibly pop
  b.addBox(0, 0, 0, 0.42, 0.32, 0.08, [0.28, 0.3, 0.34], 0.3);
  return b.toFloat32Array();
}

function buildBeacon() {
  const b = new MeshBuilder();
  b.addCylinder(0, 0.08, 0, 0.22, 0.22, 0.14, 8, [0.18, 0.2, 0.24], 0.3, "y");
  b.addCylinder(0, 0.26, 0, 0.18, 0.15, 0.26, 8, [1.0, 0.68, 0.08], -1.0, "y");
  return b.toFloat32Array();
}

function buildMailboxNormal() {
  const b = new MeshBuilder();
  const wood = [0.55, 0.36, 0.2];
  const boxCol = [0.22, 0.42, 0.64];
  const boxTop = [0.28, 0.48, 0.72];
  const red = [0.95, 0.18, 0.18];
  const snow = [0.95, 0.98, 1.0];

  // Wooden post + cross support
  b.addBox(0, 0.68, 0, 0.16, 1.36, 0.16, wood, 0.05);
  b.addBox(0, 1.24, 0, 0.56, 0.12, 0.22, wood, 0.05);
  // Classic rounded-top rural mailbox
  b.addBox(0, 1.48, 0, 0.44, 0.36, 0.76, boxCol, 0.25);
  b.addCylinder(0, 1.66, 0, 0.22, 0.22, 0.76, 8, boxTop, 0.25, "z");
  // Snow dusting on top
  b.addBox(0, 1.88, 0, 0.34, 0.09, 0.7, snow, 0.05);
  // Front door handle lip
  b.addBox(0, 1.5, -0.4, 0.38, 0.3, 0.06, [0.85, 0.88, 0.92], 0.3);
  // Little red flag on side
  b.addBox(0.26, 1.62, 0.08, 0.05, 0.34, 0.07, red, 0.1);
  b.addBox(0.26, 1.76, -0.04, 0.05, 0.12, 0.2, red, 0.1);

  return b.toFloat32Array();
}

function buildMailboxDeluxe() {
  const b = new MeshBuilder();
  const whiteWood = [0.9, 0.92, 0.94];
  const crimson = [0.84, 0.18, 0.22];
  const teal = [0.12, 0.62, 0.66];
  const gold = [1.0, 0.82, 0.2];
  const snow = [0.96, 0.98, 1.0];

  // Fancy painted white post + T-bar
  b.addBox(0, 0.72, 0, 0.2, 1.44, 0.2, whiteWood, 0.1);
  b.addBox(0, 1.32, 0, 1.12, 0.14, 0.24, whiteWood, 0.1);
  // Two side-by-side colorful boxes
  b.addBox(-0.34, 1.58, 0, 0.4, 0.36, 0.76, crimson, 0.3);
  b.addCylinder(-0.34, 1.76, 0, 0.2, 0.2, 0.76, 8, crimson, 0.3, "z");
  b.addBox(0.34, 1.58, 0, 0.4, 0.36, 0.76, teal, 0.3);
  b.addCylinder(0.34, 1.76, 0, 0.2, 0.2, 0.76, 8, teal, 0.3, "z");
  // Gold flags + snow caps
  b.addBox(-0.57, 1.74, 0, 0.05, 0.28, 0.14, gold, 0.5);
  b.addBox(0.57, 1.74, 0, 0.05, 0.28, 0.14, gold, 0.5);
  b.addBox(-0.34, 1.97, 0, 0.32, 0.09, 0.7, snow, 0.05);
  b.addBox(0.34, 1.97, 0, 0.32, 0.09, 0.7, snow, 0.05);

  return b.toFloat32Array();
}

function buildMailboxPostbox() {
  const b = new MeshBuilder();
  const navy = [0.1, 0.28, 0.68];
  const blue = [0.14, 0.38, 0.84];
  const darkBlue = [0.06, 0.16, 0.4];
  const stripe = [0.96, 0.84, 0.26];
  const white = [0.96, 0.98, 1.0];

  // Four sturdy corner legs
  for (const lx of [-0.42, 0.42]) {
    for (const lz of [-0.42, 0.42]) {
      b.addBox(lx, 0.28, lz, 0.16, 0.56, 0.16, darkBlue, 0.3);
    }
  }
  // Main chunky USPS-style post office box body
  b.addBox(0, 1.15, 0, 1.12, 1.26, 1.12, blue, 0.35);
  // Domed curved roof
  b.addCylinder(0, 1.78, 0, 0.56, 0.56, 1.12, 10, navy, 0.35, "x");
  // Snow blanket on roof
  b.addBox(0, 2.34, 0, 0.98, 0.12, 0.82, white, 0.05);
  // Mail drop chute hood on front & sides
  b.addBox(0, 1.62, -0.6, 0.82, 0.28, 0.18, darkBlue, 0.4, 0, -0.22, 0);
  // Bright emblem stripes
  b.addBox(0, 1.12, -0.57, 0.9, 0.18, 0.05, stripe, 0.2);
  b.addBox(0, 1.12, 0.57, 0.9, 0.18, 0.05, stripe, 0.2);
  b.addBox(-0.57, 1.12, 0, 0.05, 0.18, 0.9, stripe, 0.2);
  b.addBox(0.57, 1.12, 0, 0.05, 0.18, 0.9, stripe, 0.2);

  return b.toFloat32Array();
}

// SUBTLY DIFFERENT REINFORCED MAILBOX:
// Same general size/shape as a normal rural mailbox, so reckless players hit it,
// while attentive players spot:
// 1. Concrete footing collar at ground level
// 2. Brushed dark steel I-beam/pipe post instead of wood (metallic glint)
// 3. Riveted dark-iron reinforcement bands wrapped around the box & post
function buildMailboxReinforced() {
  const b = new MeshBuilder();
  const concrete = [0.64, 0.66, 0.68];
  const steelPost = [0.34, 0.38, 0.44];
  const ironBand = [0.22, 0.25, 0.3];
  const boxCol = [0.28, 0.42, 0.56]; // Subtle steel-blue tint, close to normal!
  const boxTop = [0.34, 0.48, 0.62];
  const red = [0.85, 0.2, 0.2];
  const snow = [0.95, 0.98, 1.0];

  // Tell #1: Concrete anchor collar at the base!
  b.addBox(0, 0.18, 0, 0.54, 0.36, 0.54, concrete, 0.1);
  b.addBox(0, 0.39, 0, 0.38, 0.08, 0.38, [0.54, 0.56, 0.58], 0.15);

  // Tell #2: Thicker dark metallic steel post (shiny!)
  b.addBox(0, 0.72, 0, 0.24, 1.38, 0.24, steelPost, 0.85);
  // Steel collar ring around middle of post
  b.addBox(0, 0.78, 0, 0.3, 0.14, 0.3, ironBand, 0.9);
  b.addBox(0, 1.24, 0, 0.6, 0.15, 0.28, steelPost, 0.85);

  // Same silhouette mailbox body, slightly more metallic
  b.addBox(0, 1.48, 0, 0.46, 0.38, 0.78, boxCol, 0.75);
  b.addCylinder(0, 1.67, 0, 0.23, 0.23, 0.78, 8, boxTop, 0.75, "z");

  // Tell #3: Two bolted iron reinforcement straps wrapped around the mailbox!
  b.addBox(0, 1.54, -0.22, 0.52, 0.44, 0.1, ironBand, 0.92);
  b.addBox(0, 1.54, 0.22, 0.52, 0.44, 0.1, ironBand, 0.92);
  // Little bright steel bolt rivets on the straps
  b.addBox(-0.27, 1.54, -0.22, 0.05, 0.08, 0.08, [0.82, 0.86, 0.92], 1.0);
  b.addBox(0.27, 1.54, -0.22, 0.05, 0.08, 0.08, [0.82, 0.86, 0.92], 1.0);
  b.addBox(-0.27, 1.54, 0.22, 0.05, 0.08, 0.08, [0.82, 0.86, 0.92], 1.0);
  b.addBox(0.27, 1.54, 0.22, 0.05, 0.08, 0.08, [0.82, 0.86, 0.92], 1.0);

  // Snow dusting & red flag (keeps the silhouette convincingly mailbox-like!)
  b.addBox(0, 1.9, 0, 0.34, 0.08, 0.68, snow, 0.05);
  b.addBox(0, 1.5, -0.41, 0.38, 0.3, 0.06, [0.76, 0.8, 0.85], 0.8);
  b.addBox(0.27, 1.62, 0.08, 0.05, 0.34, 0.07, red, 0.1);
  b.addBox(0.27, 1.76, -0.04, 0.05, 0.12, 0.2, red, 0.1);

  return b.toFloat32Array();
}

function buildHomeowner(snowed) {
  const b = new MeshBuilder();
  const coat = snowed ? [0.88, 0.94, 0.99] : [0.86, 0.2, 0.24];
  const pants = snowed ? [0.78, 0.86, 0.94] : [0.18, 0.24, 0.38];
  const boots = [0.22, 0.16, 0.12];
  const skin = [0.98, 0.78, 0.66];
  const scarf = snowed ? [0.92, 0.97, 1.0] : [0.98, 0.78, 0.14];
  const hat = snowed ? [0.94, 0.98, 1.0] : [0.14, 0.56, 0.42];
  const white = [0.98, 0.99, 1.0];
  const black = [0.08, 0.08, 0.1];

  // Boots & legs
  b.addBox(-0.16, 0.12, 0, 0.2, 0.24, 0.28, boots, 0.1);
  b.addBox(0.16, 0.12, 0, 0.2, 0.24, 0.28, boots, 0.1);
  b.addBox(-0.16, 0.44, 0, 0.22, 0.46, 0.22, pants, 0.05);
  b.addBox(0.16, 0.44, 0, 0.22, 0.46, 0.22, pants, 0.05);

  // Puffy winter parka torso
  b.addBox(0, 1.04, 0, 0.74, 0.82, 0.5, coat, 0.08);
  // Scarf
  b.addBox(0, 1.46, 0, 0.62, 0.18, 0.46, scarf, 0.05);

  // Head
  b.addBox(0, 1.76, 0, 0.48, 0.48, 0.46, skin, 0.05);
  // Angry eyes & brow (facing -Z toward road when rotated)
  b.addBox(-0.11, 1.78, 0.24, 0.08, 0.08, 0.04, black, 0.05);
  b.addBox(0.11, 1.78, 0.24, 0.08, 0.08, 0.04, black, 0.05);
  b.addBox(-0.11, 1.86, 0.25, 0.16, 0.05, 0.04, black, 0.05, 0, 0, -0.3);
  b.addBox(0.11, 1.86, 0.25, 0.16, 0.05, 0.04, black, 0.05, 0, 0, 0.3);

  // Knit beanie + pom-pom
  b.addBox(0, 2.04, 0, 0.52, 0.24, 0.5, hat, 0.05);
  b.addSphere(0, 2.24, 0, 0.13, 5, 6, white, 0.05);

  if (snowed) {
    // Comically covered in snow tufts, arms thrown up in surprise ("BRRR!")
    b.addBox(-0.52, 1.54, 0, 0.2, 0.62, 0.2, coat, 0.05, 0, 0, 0.45);
    b.addBox(0.52, 1.54, 0, 0.2, 0.62, 0.2, coat, 0.05, 0, 0, -0.45);
    b.addSphere(0, 1.52, 0.22, 0.28, 5, 6, white, 0.05);
    b.addSphere(-0.22, 2.1, 0.08, 0.18, 5, 6, white, 0.05);
    b.addSphere(0.24, 1.24, -0.18, 0.22, 5, 6, white, 0.05);
  } else {
    // Left arm on hip, right arm cocked back with snowball!
    b.addBox(-0.48, 1.06, 0, 0.2, 0.58, 0.2, coat, 0.05, 0, 0, 0.22);
    b.addBox(0.5, 1.38, 0.12, 0.2, 0.58, 0.2, coat, 0.05, -0.5, 0, -0.5);
    b.addSphere(0.66, 1.66, 0.28, 0.16, 5, 6, white, 0.1);
  }

  return b.toFloat32Array();
}

function buildParkedCar(buried) {
  const b = new MeshBuilder();
  // Neutral bright base body color so per-car tint creates colorful sedans!
  const body = buried ? [0.76, 0.84, 0.92] : [0.94, 0.94, 0.96];
  const roof = buried ? [0.85, 0.92, 0.98] : [0.88, 0.88, 0.92];
  const glass = [0.14, 0.22, 0.34];
  const bumper = [0.18, 0.2, 0.24];
  const tire = [0.1, 0.11, 0.14];
  const rim = [0.74, 0.78, 0.84];
  const headGlow = [1.0, 0.94, 0.68];
  const tailGlow = [1.0, 0.2, 0.18];
  const hazardGlow = [1.0, 0.68, 0.08];
  const snow = [0.96, 0.99, 1.0];
  const icySnow = [0.88, 0.95, 1.0];

  // 4 chunky wheels
  for (const wx of [-0.88, 0.88]) {
    for (const wz of [-1.25, 1.25]) {
      b.addCylinder(wx, 0.34, wz, 0.34, 0.34, 0.26, 8, tire, 0.1, "x");
      b.addCylinder(wx, 0.34, wz, 0.16, 0.16, 0.29, 6, rim, 0.6, "x");
    }
  }

  // Lower body chassis & bumpers
  b.addBox(0, 0.66, 0, 1.84, 0.62, 3.86, body, 0.32);
  b.addBox(0, 0.44, -1.96, 1.88, 0.24, 0.18, bumper, 0.2);
  b.addBox(0, 0.44, 1.96, 1.88, 0.24, 0.18, bumper, 0.2);

  // Upper cabin & windows
  b.addBox(0, 1.22, 0.12, 1.56, 0.56, 1.92, roof, 0.3);
  // Front & rear windshields
  b.addBox(0, 1.22, -0.86, 1.38, 0.44, 0.08, glass, 0.65);
  b.addBox(0, 1.22, 1.1, 1.38, 0.44, 0.08, glass, 0.65);
  // Side windows
  b.addBox(-0.8, 1.22, 0.12, 0.06, 0.4, 1.58, glass, 0.65);
  b.addBox(0.8, 1.22, 0.12, 0.06, 0.4, 1.58, glass, 0.65);

  // Headlights, taillights & hazard blinkers (illegally parked!)
  b.addBox(-0.62, 0.72, -1.95, 0.32, 0.18, 0.08, headGlow, -1.0);
  b.addBox(0.62, 0.72, -1.95, 0.32, 0.18, 0.08, headGlow, -1.0);
  b.addBox(-0.62, 0.72, 1.95, 0.34, 0.18, 0.08, tailGlow, -1.0);
  b.addBox(0.62, 0.72, 1.95, 0.34, 0.18, 0.08, tailGlow, -1.0);
  // Flashing amber hazard corners
  b.addBox(-0.84, 0.74, 1.93, 0.18, 0.16, 0.1, hazardGlow, -1.0);
  b.addBox(0.84, 0.74, 1.93, 0.18, 0.16, 0.1, hazardGlow, -1.0);
  b.addBox(-0.84, 0.74, -1.93, 0.18, 0.16, 0.1, hazardGlow, -1.0);
  b.addBox(0.84, 0.74, -1.93, 0.18, 0.16, 0.1, hazardGlow, -1.0);

  if (buried) {
    // Giant comical snowbank heaped right on top & around the illegally parked car!
    b.addBox(0, 0.82, 0, 2.28, 0.96, 4.18, snow, 0.08);
    b.addBox(0, 1.48, 0.06, 1.96, 0.74, 2.75, snow, 0.08);
    b.addBox(-0.22, 1.88, 0.16, 1.42, 0.42, 1.85, icySnow, 0.1);
    b.addBox(0.28, 1.76, -0.35, 1.25, 0.38, 1.65, snow, 0.08);
    b.addBox(0, 1.22, -1.45, 1.75, 0.56, 1.15, icySnow, 0.08);
    b.addBox(0, 1.22, 1.52, 1.75, 0.52, 1.1, snow, 0.08);
  } else {
    // Light dusting of snow on roof & hood before getting buried
    b.addBox(0, 1.53, 0.12, 1.38, 0.08, 1.72, snow, 0.05);
    b.addBox(0, 1.0, -1.38, 1.52, 0.07, 0.88, snow, 0.05);
  }

  return b.toFloat32Array();
}

function buildHouse(variant) {
  const b = new MeshBuilder();
  const wall = variant === 0 ? [0.78, 0.36, 0.28] : [0.32, 0.52, 0.66];
  const trim = [0.94, 0.94, 0.92];
  const roof = [0.94, 0.97, 1.0]; // Snow-blanketed roof!
  const roofUnder = [0.28, 0.24, 0.24];
  const door = [0.42, 0.22, 0.12];
  const winGlow = [1.0, 0.86, 0.44];
  const chimney = [0.56, 0.28, 0.24];

  // Foundation
  b.addBox(0, 0.3, 0, 7.6, 0.6, 6.4, [0.46, 0.48, 0.52], 0.05);
  // Main house walls
  b.addBox(0, 2.4, 0, 7.2, 3.6, 6.0, wall, 0.08);
  // Corner trim boards
  b.addBox(-3.62, 2.4, -3.02, 0.24, 3.6, 0.24, trim, 0.05);
  b.addBox(3.62, 2.4, -3.02, 0.24, 3.6, 0.24, trim, 0.05);
  b.addBox(-3.62, 2.4, 3.02, 0.24, 3.6, 0.24, trim, 0.05);
  b.addBox(3.62, 2.4, 3.02, 0.24, 3.6, 0.24, trim, 0.05);

  // Pitched snowy gable roof (built from two angled roof slabs + gable triangles)
  b.addBox(0, 5.25, -1.78, 7.9, 0.36, 4.3, roof, 0.1, 0, -0.54, 0);
  b.addBox(0, 5.25, 1.78, 7.9, 0.36, 4.3, roof, 0.1, 0, 0.54, 0);
  b.addBox(0, 5.02, -1.78, 7.7, 0.2, 4.1, roofUnder, 0.05, 0, -0.54, 0);
  b.addBox(0, 5.02, 1.78, 7.7, 0.2, 4.1, roofUnder, 0.05, 0, 0.54, 0);
  // Gable ends (+X and -X)
  b.addTriangle([-3.6, 4.2, -3.0], [-3.6, 4.2, 3.0], [-3.6, 6.35, 0], wall, 0.08);
  b.addTriangle([3.6, 4.2, 3.0], [3.6, 4.2, -3.0], [3.6, 6.35, 0], wall, 0.08);

  // Chimney + snow rim
  b.addBox(-2.0, 6.1, -1.4, 0.95, 2.2, 0.95, chimney, 0.08);
  b.addBox(-2.0, 7.25, -1.4, 1.12, 0.18, 1.12, roof, 0.05);

  // Front door facing +X (we rotate house toward road)
  b.addBox(3.65, 1.55, 0, 0.18, 2.2, 1.25, door, 0.1);
  // Porch awning
  b.addBox(4.2, 2.86, 0, 1.35, 0.22, 2.1, roof, 0.08, 0, 0, -0.2);

  // Warm glowing windows on front (+X) and sides (-Z, +Z)
  for (const wz of [-1.85, 1.85]) {
    b.addBox(3.64, 2.35, wz, 0.14, 1.15, 1.15, trim, 0.05);
    b.addBox(3.69, 2.35, wz, 0.08, 0.92, 0.92, winGlow, -1.0);
  }
  for (const wx of [-1.6, 1.6]) {
    b.addBox(wx, 2.35, -3.04, 1.15, 1.15, 0.14, trim, 0.05);
    b.addBox(wx, 2.35, -3.09, 0.92, 0.92, 0.08, winGlow, -1.0);
    b.addBox(wx, 2.35, 3.04, 1.15, 1.15, 0.14, trim, 0.05);
    b.addBox(wx, 2.35, 3.09, 0.92, 0.92, 0.08, winGlow, -1.0);
  }

  return b.toFloat32Array();
}

function buildPineTree() {
  const b = new MeshBuilder();
  const trunk = [0.42, 0.26, 0.14];
  const green1 = [0.1, 0.38, 0.22];
  const green2 = [0.14, 0.46, 0.26];
  const snow = [0.94, 0.97, 1.0];

  b.addCylinder(0, 0.75, 0, 0.34, 0.26, 1.5, 7, trunk, 0.05, "y");
  b.addCone(0, 2.2, 0, 1.75, 2.2, 7, green1, 0.05);
  b.addCone(0, 2.48, 0, 1.48, 1.65, 7, snow, 0.08);
  b.addCone(0, 3.65, 0, 1.38, 2.0, 7, green2, 0.05);
  b.addCone(0, 3.92, 0, 1.1, 1.45, 7, snow, 0.08);
  b.addCone(0, 4.95, 0, 0.92, 1.7, 7, green1, 0.05);
  b.addCone(0, 5.2, 0, 0.68, 1.25, 7, snow, 0.08);

  return b.toFloat32Array();
}

function buildStreetLight() {
  const b = new MeshBuilder();
  const pole = [0.24, 0.28, 0.34];
  const lamp = [1.0, 0.92, 0.62];
  b.addCylinder(0, 3.1, 0, 0.14, 0.1, 6.2, 6, pole, 0.5, "y");
  b.addBox(0.85, 6.1, 0, 1.8, 0.14, 0.14, pole, 0.5);
  b.addBox(1.55, 5.95, 0, 0.55, 0.2, 0.35, lamp, -1.0);
  return b.toFloat32Array();
}

function buildFenceSegment() {
  const b = new MeshBuilder();
  const wood = [0.64, 0.48, 0.32];
  const snow = [0.95, 0.98, 1.0];
  b.addBox(0, 0.58, -1.6, 0.18, 1.16, 0.18, wood, 0.05);
  b.addBox(0, 0.58, 1.6, 0.18, 1.16, 0.18, wood, 0.05);
  b.addBox(0, 0.86, 0, 0.1, 0.16, 3.4, wood, 0.05);
  b.addBox(0, 0.42, 0, 0.1, 0.16, 3.4, wood, 0.05);
  b.addBox(0, 0.97, 0, 0.12, 0.08, 3.36, snow, 0.05);
  return b.toFloat32Array();
}

function buildSnowman() {
  const b = new MeshBuilder();
  const snow = [0.96, 0.98, 1.0];
  const carrot = [1.0, 0.46, 0.08];
  const scarf = [0.88, 0.16, 0.22];
  const hat = [0.12, 0.14, 0.18];

  b.addSphere(0, 0.55, 0, 0.62, 6, 8, snow, 0.05);
  b.addSphere(0, 1.32, 0, 0.44, 6, 8, snow, 0.05);
  b.addCylinder(0, 1.66, 0, 0.32, 0.32, 0.12, 8, scarf, 0.05, "y");
  b.addSphere(0, 1.94, 0, 0.3, 6, 8, snow, 0.05);
  b.addBox(0, 1.94, 0.35, 0.1, 0.1, 0.36, carrot, 0.1);
  b.addCylinder(0, 2.22, 0, 0.38, 0.38, 0.07, 8, hat, 0.1, "y");
  b.addCylinder(0, 2.44, 0, 0.24, 0.26, 0.42, 8, hat, 0.1, "y");
  return b.toFloat32Array();
}

function buildSnowDrift() {
  const b = new MeshBuilder();
  const snow = [0.95, 0.98, 1.0];
  const icy = [0.84, 0.93, 1.0];
  b.addBox(0, 0.24, 0, 2.1, 0.46, 1.5, snow, 0.12);
  b.addBox(-0.4, 0.48, 0.08, 1.2, 0.38, 1.0, icy, 0.12);
  b.addBox(0.45, 0.44, -0.06, 1.15, 0.34, 0.95, snow, 0.12);
  return b.toFloat32Array();
}

function buildSnowball() {
  const b = new MeshBuilder();
  b.addSphere(0, 0, 0, 0.28, 5, 7, [0.97, 0.99, 1.0], 0.15);
  return b.toFloat32Array();
}

function buildRepairCrate() {
  const b = new MeshBuilder();
  const green = [0.16, 0.78, 0.42];
  const white = [0.98, 1.0, 0.98];
  b.addBox(0, 0.55, 0, 0.92, 0.92, 0.92, green, 0.3);
  // Glowing white cross on sides
  b.addBox(0, 0.55, -0.47, 0.56, 0.18, 0.06, white, -1.0);
  b.addBox(0, 0.55, -0.47, 0.18, 0.56, 0.06, white, -1.0);
  b.addBox(0, 0.55, 0.47, 0.56, 0.18, 0.06, white, -1.0);
  b.addBox(0, 0.55, 0.47, 0.18, 0.56, 0.06, white, -1.0);
  b.addBox(-0.47, 0.55, 0, 0.06, 0.18, 0.56, white, -1.0);
  b.addBox(-0.47, 0.55, 0, 0.06, 0.56, 0.18, white, -1.0);
  b.addBox(0.47, 0.55, 0, 0.06, 0.18, 0.56, white, -1.0);
  b.addBox(0.47, 0.55, 0, 0.06, 0.56, 0.18, white, -1.0);
  return b.toFloat32Array();
}

function buildUnitCube() {
  const b = new MeshBuilder();
  b.addBox(0, 0, 0, 1, 1, 1, [1, 1, 1], 0.1);
  return b.toFloat32Array();
}

function buildShadowDisc() {
  const b = new MeshBuilder();
  const c = [0.22, 0.3, 0.42];
  const segs = 10;
  for (let i = 0; i < segs; i++) {
    const a1 = (i / segs) * Math.PI * 2;
    const a2 = ((i + 1) / segs) * Math.PI * 2;
    b.addTriangle(
      [0, 0.02, 0],
      [Math.cos(a1), 0.02, -Math.sin(a1)],
      [Math.cos(a2), 0.02, -Math.sin(a2)],
      c,
      0.0
    );
  }
  return b.toFloat32Array();
}
