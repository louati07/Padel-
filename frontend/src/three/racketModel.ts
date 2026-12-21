import {
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Path,
  Shape,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";

/**
 * A padel racket built entirely in code (no 3D file, no brand).
 * 1 unit = about 9 cm: a real racket is 45.5 cm long, 26 cm wide and 3.8 cm thick.
 *
 * It is made of the same parts as a real one, so the page can pull them apart:
 * two perforated faces, a foam core, the frame and the grip.
 */

export type RacketStyle = "silver" | "lime" | "gold";

export interface Racket {
  group: Group;
  frontFace: Group;
  foam: Group;
  frame: Group; // frame + grip + wrist strap
  backFace: Group;
}

interface Paint {
  frame: string;
  frameMetalness: number;
  trim: string; // ring at the top of the grip
  grip: string;
  foam: string;
}

const PAINTS: Record<RacketStyle, Paint> = {
  silver: { frame: "#c3c9d1", frameMetalness: 0.75, trim: "#1747b5", grip: "#e9e6df", foam: "#f3f1ea" },
  lime: { frame: "#15161b", frameMetalness: 0.35, trim: "#c8ff00", grip: "#1b1c21", foam: "#c8ff00" },
  gold: { frame: "#a9842f", frameMetalness: 0.95, trim: "#d9b45a", grip: "#eeeae0", foam: "#23242a" },
};

const HALF_THICKNESS = 0.21;
const FACE_GROW = 0.055; // the faces almost reach the edge: only a thin frame shows around them
const HANDLE_TOP = -1.5;
const HANDLE_LENGTH = 1.32;

// ---------------------------------------------------------------- Outlines

/** Point on the egg-shaped head. angle 0 = bottom, PI = top; grow = distance added all around. */
function eggPoint(angle: number, grow: number): Vector2 {
  const width = 1 - 0.13 * Math.cos(angle); // wider near the top: "teardrop" head
  return new Vector2((1.15 + grow) * Math.sin(angle) * width, 0.88 - (1.3 + grow) * Math.cos(angle));
}

function eggPoints(from: number, to: number, grow: number, steps: number): Vector2[] {
  return Array.from({ length: steps + 1 }, (_, i) => eggPoint(from + ((to - from) * i) / steps, grow));
}

/** Centres of the holes: staggered rows, kept away from the edge. */
function holeCentres(): Vector2[] {
  const centres: Vector2[] = [];
  const margin = -0.27;
  const spacing = 0.235;
  for (let row = 0; row < 11; row += 1) {
    const y = -0.1 + row * 0.205;
    const cos = (0.88 - y) / (1.3 + margin);
    if (Math.abs(cos) >= 1) continue;
    const halfWidth = (1.15 + margin) * Math.sqrt(1 - cos * cos) * (1 - 0.13 * cos);
    const shift = row % 2 === 0 ? 0 : spacing / 2;
    for (let column = -6; column <= 6; column += 1) {
      const x = column * spacing + shift;
      if (Math.abs(x) <= halfWidth) centres.push(new Vector2(x, y));
    }
  }
  return centres;
}

function perforatedHead(grow: number): Shape {
  const shape = new Shape(eggPoints(0, Math.PI * 2, grow, 96));
  holeCentres().forEach(({ x, y }) => {
    const hole = new Path();
    hole.absarc(x, y, 0.062, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  });
  return shape;
}

/** Frame: around the head, then two arms that join at the top of the handle. */
function frameOutline(): Shape {
  const start = 0.85; // angle where the arms leave the head
  const right = eggPoint(start, 0.13);
  const slope = right.clone().sub(eggPoint(start + 0.02, 0.13)).normalize().multiplyScalar(0.5);
  const armEnd = new Vector2(0.18, HANDLE_TOP);

  const shape = new Shape();
  shape.moveTo(armEnd.x, armEnd.y);
  shape.bezierCurveTo(armEnd.x, armEnd.y + 0.5, right.x + slope.x, right.y + slope.y, right.x, right.y);
  eggPoints(start, Math.PI * 2 - start, 0.13, 90).slice(1).forEach((p) => shape.lineTo(p.x, p.y));
  shape.bezierCurveTo(-right.x - slope.x, right.y + slope.y, -armEnd.x, armEnd.y + 0.5, -armEnd.x, armEnd.y);
  shape.closePath();

  shape.holes.push(new Path(eggPoints(0, Math.PI * 2, FACE_GROW + 0.004, 96)));

  // The open triangle under the head ("heart" of the racket)
  const top = eggPoints(-0.38, 0.38, 0.17, 10);
  const throat = new Path(top);
  throat.quadraticCurveTo(0.2, -0.86, 0.05, -1.14);
  throat.quadraticCurveTo(0, -1.22, -0.05, -1.14);
  throat.quadraticCurveTo(-0.2, -0.86, top[0].x, top[0].y);
  shape.holes.push(throat);
  return shape;
}

/** Cylinder whose radius grows along a spiral, like a wrapped overgrip. */
function gripGeometry(): BufferGeometry {
  const geometry = new CylinderGeometry(0.2, 0.21, HANDLE_LENGTH, 48, 150);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const turn = y * 5.2 + Math.atan2(z, x) / (Math.PI * 2);
    const ridge = 1 + 0.07 * (turn - Math.floor(turn)) ** 3;
    position.setXYZ(i, x * ridge * 0.95, y, z * ridge * 1.05);
  }
  geometry.computeVertexNormals();
  return geometry;
}

// ---------------------------------------------------------------- Face artwork (drawn on a canvas)

const SIZE = 1024;
const UNITS = 3; // the canvas covers 3 x 3 units
const toX = (x: number) => (x / UNITS + 0.5) * SIZE;
const toY = (y: number) => (1 - (y + 0.62) / UNITS) * SIZE;

function drawCarbon(ctx: CanvasRenderingContext2D, dark: string, light: string): void {
  const cell = 8;
  for (let row = 0; row < SIZE / cell; row += 1) {
    for (let column = 0; column < SIZE / cell; column += 1) {
      ctx.fillStyle = (row + column) % 4 < 2 ? dark : light; // 2x2 twill weave
      ctx.fillRect(column * cell, row * cell, cell, cell);
    }
  }
}

/** Silver: the lines of a padel court, seen at an angle. */
function drawSilver(ctx: CanvasRenderingContext2D): void {
  const metal = ctx.createLinearGradient(0, 0, SIZE, SIZE);
  metal.addColorStop(0, "#eef1f4");
  metal.addColorStop(0.5, "#c9ced6");
  metal.addColorStop(1, "#e6e9ee");
  ctx.fillStyle = metal;
  ctx.fillRect(0, 0, SIZE, SIZE);

  ctx.save();
  ctx.translate(toX(0), toY(1.0));
  ctx.rotate(-0.6);
  ctx.fillStyle = "#1747b5";
  ctx.fillRect(-190, -900, 380, 900);
  ctx.strokeStyle = "#17191f";
  ctx.lineWidth = 26;
  ctx.strokeRect(-190, -900, 380, 1800); // outside walls
  ctx.beginPath();
  ctx.moveTo(-190, 190); // service lines
  ctx.lineTo(190, 190);
  ctx.moveTo(-190, -190);
  ctx.lineTo(190, -190);
  ctx.moveTo(0, -190);
  ctx.lineTo(0, 190);
  ctx.stroke();
  ctx.fillStyle = "#17191f";
  ctx.fillRect(-250, -13, 500, 26); // net
  ctx.restore();
}

/** Lime: stripes that get thinner, like a ball picking up speed. */
function drawLime(ctx: CanvasRenderingContext2D): void {
  drawCarbon(ctx, "#111216", "#1b1d23");
  ctx.save();
  ctx.translate(toX(0), toY(0.9));
  ctx.rotate(-0.62);
  ctx.fillStyle = "#c8ff00";
  let y = -330;
  [150, 96, 60, 36, 20, 10].forEach((height) => {
    ctx.fillRect(-700, y, 1400, height);
    y += height + 34;
  });
  ctx.restore();
}

/** Gold: the arcs of a lob, rising from the bottom of the racket. */
function drawGold(ctx: CanvasRenderingContext2D): void {
  drawCarbon(ctx, "#101013", "#1d1c1e");
  const gold = ctx.createLinearGradient(toX(-1), toY(2), toX(1), toY(0));
  gold.addColorStop(0, "#f3d98a");
  gold.addColorStop(0.5, "#b98f33");
  gold.addColorStop(1, "#ecce78");
  ctx.strokeStyle = gold;
  [250, 372, 478, 568, 642, 700].forEach((radius, i) => {
    ctx.lineWidth = 88 - i * 14;
    ctx.beginPath();
    ctx.arc(toX(1.05), toY(-0.15), radius, 0, Math.PI * 2);
    ctx.stroke();
  });
}

const DRAWINGS: Record<RacketStyle, (ctx: CanvasRenderingContext2D) => void> = {
  silver: drawSilver,
  lime: drawLime,
  gold: drawGold,
};

function faceTexture(style: RacketStyle): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    DRAWINGS[style](ctx);
    ctx.fillStyle = style === "silver" ? "#17191f" : "#f0f0f0";
    ctx.font = "50px 'Bebas Neue', Impact, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("P A D E L P R O", toX(0), toY(-0.31));
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 8;
  // ExtrudeGeometry uses the x,y position as texture coordinates: scale it to the canvas
  texture.repeat.set(1 / UNITS, 1 / UNITS);
  texture.offset.set(0.5, 0.62 / UNITS);
  return texture;
}

// ---------------------------------------------------------------- Assembly

/** The shapes are the same for every style: build them once and share them. */
function createGeometries() {
  const face = new ExtrudeGeometry(perforatedHead(FACE_GROW), { depth: 0.03, bevelEnabled: false, curveSegments: 9 });
  const foam = new ExtrudeGeometry(perforatedHead(FACE_GROW - 0.01), { depth: 0.32, bevelEnabled: false, curveSegments: 9 });
  foam.translate(0, 0, -0.16);
  const bevel = 0.055;
  const depth = HALF_THICKNESS * 2 - bevel * 2;
  const frame = new ExtrudeGeometry(frameOutline(), { depth, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelSegments: 5, curveSegments: 24 });
  frame.translate(0, 0, -depth / 2);
  return {
    face,
    foam,
    frame,
    grip: gripGeometry(),
    collar: new CylinderGeometry(0.245, 0.225, 0.17, 40),
    cap: new CylinderGeometry(0.24, 0.225, 0.1, 40),
    strap: new TubeGeometry(
      new CatmullRomCurve3([
        new Vector3(0, -2.85, 0),
        new Vector3(0.05, -3.1, 0.05),
        new Vector3(0.3, -3.38, 0.08),
        new Vector3(0.22, -3.72, 0),
        new Vector3(-0.08, -3.66, -0.08),
        new Vector3(-0.06, -3.36, -0.02),
        new Vector3(0.05, -3.12, 0.05),
      ]),
      70,
      0.032,
      8,
    ),
    knot: new TorusGeometry(0.05, 0.03, 8, 16),
  };
}

let geometries: ReturnType<typeof createGeometries> | null = null;

export function createRacket(style: RacketStyle): Racket {
  geometries ??= createGeometries();
  const shapes = geometries;
  const paint = PAINTS[style];

  const faceMaterial = new MeshPhysicalMaterial({
    map: faceTexture(style),
    roughness: 0.5,
    metalness: style === "lime" ? 0 : 0.3,
    clearcoat: 0.35,
    clearcoatRoughness: 0.3,
  });
  const frameMaterial = new MeshPhysicalMaterial({ color: paint.frame, roughness: 0.3, metalness: paint.frameMetalness, clearcoat: 0.8, clearcoatRoughness: 0.18 });
  const trimMaterial = new MeshStandardMaterial({ color: paint.trim, roughness: 0.4, metalness: 0.2 });
  const gripMaterial = new MeshStandardMaterial({ color: paint.grip, roughness: 0.92 });
  const blackMaterial = new MeshStandardMaterial({ color: "#121317", roughness: 0.75 });

  const frontFace = new Group();
  const front = new Mesh(shapes.face, faceMaterial);
  front.position.z = 0.172;
  frontFace.add(front);

  const backFace = new Group();
  const back = new Mesh(shapes.face, faceMaterial);
  back.rotation.y = Math.PI; // same drawing, readable from behind
  back.position.z = -0.172;
  backFace.add(back);

  const foam = new Group();
  foam.add(new Mesh(shapes.foam, new MeshStandardMaterial({ color: paint.foam, roughness: 0.95 })));

  const frame = new Group();
  const grip = new Mesh(shapes.grip, gripMaterial);
  grip.position.y = HANDLE_TOP - HANDLE_LENGTH / 2 + 0.04;
  const collar = new Mesh(shapes.collar, trimMaterial);
  collar.position.y = HANDLE_TOP;
  const cap = new Mesh(shapes.cap, blackMaterial);
  cap.position.y = HANDLE_TOP - HANDLE_LENGTH + 0.02;
  const knot = new Mesh(shapes.knot, blackMaterial);
  knot.position.set(0.05, -3.12, 0.05);
  frame.add(new Mesh(shapes.frame, frameMaterial), grip, collar, cap, knot, new Mesh(shapes.strap, blackMaterial));

  const group = new Group();
  group.add(frontFace, foam, frame, backFace);
  return { group, frontFace, foam, frame, backFace };
}
