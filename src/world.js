/**
 * The alley: the lane in lacquered wood, its gutters, the pin deck and the pit, the masking unit and sign behind
 * the pins, and the pins themselves. Metres, laid out as lane.js has it (the foul line at z = 0, the pins down -z).
 */
import { createBowlingBall } from 'madness-engine/props/bowling-ball';
import { createBowlingPin } from 'madness-engine/props/bowling-pin';
import { woodBoardMaterial } from 'madness-engine/props/wood-board';
import { FLOORS, tiled } from 'madness-engine/textures/painters';
import { BALL, LANE, PIN, SPOTS } from './lane.js';

/** Nine lanes side by side, wall to wall, the player's in the middle. */
export const LANES = 9;
export const CENTER = 4;
export const PITCH = 1.95;
export const laneX = (i) => (i - CENTER) * PITCH;
/** Half the width of the room: the lanes fill it. */
export const HALL = (LANES * PITCH) / 2;

const PIN_SEG = { widthSegments: 128, heightSegments: 192 };


/** A flat rectangle on the floor from x0..x1 and z0..z1 at height y, its texture coordinates running along the lane. */
function floorRect(GFX, x0, x1, z0, z1, y, { u = 1, v = 1, alongZ = true } = {}) {
  const g = new GFX.BufferGeometry();
  const pos = [x0, y, z0, x1, y, z0, x1, y, z1, x0, y, z1];
  g.setAttribute('position', new GFX.BufferAttribute(new Float32Array(pos), 3));
  const uv = [];
  for (let i = 0; i < 4; i++) {
    const x = pos[i * 3], z = pos[i * 3 + 2];
    uv.push(...(alongZ ? [-z * u, x * v] : [x * u, -z * v]));
  }
  g.setAttribute('uv', new GFX.BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute('normal', new GFX.BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
  g.setIndex([0, 2, 1, 0, 3, 2]);
  return g;
}

/** A cheap deterministic hash in [0, 1), so each board of a lane is cut from its own part of the wood. */
const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

/**
 * A strip of lane made of `boards` boards laid side by side along z. Each takes its own slice of the engine's wood map (one
 * repeat a meter, the grain running along the lane), so the floor reads as boards, not one sheet.
 */
function boardsGeometry(GFX, x0, x1, z0, z1, boards, seed) {
  const pos = [], uv = [], index = [], normal = [];
  const w = (x1 - x0) / boards;
  for (let i = 0; i < boards; i++) {
    const xa = x0 + i * w, xb = xa + w * 0.985; // a hair between boards
    const u0 = hash(i, seed) * 8, v0 = hash(seed, i + 3) * 4;
    const k = pos.length / 3;
    for (const [x, z] of [[xa, z0], [xb, z0], [xb, z1], [xa, z1]]) {
      pos.push(x, 0, z);
      normal.push(0, 1, 0);
      uv.push(u0 - z * 0.8, v0 + (x - xa) * 3.2);
    }
    index.push(k, k + 2, k + 1, k, k + 3, k + 2);
  }
  const g = new GFX.BufferGeometry();
  g.setAttribute('position', new GFX.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new GFX.BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute('normal', new GFX.BufferAttribute(new Float32Array(normal), 3));
  g.setIndex(index);
  return g;
}

/** A gutter: a smooth channel from the lane's edge, down and up again to the rail, running to the pit. */
const GUTTER_DEPTH = 0.07;
function gutterGeometry(GFX, side) {
  const steps = 14, z0 = 0, z1 = LANE.deckEnd;
  const pos = [], uv = [], index = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = side * (LANE.half + t * LANE.gutter);
    const y = -GUTTER_DEPTH * Math.sin(Math.PI * t) ** 0.8;
    pos.push(x, y, z0, x, y, z1);
    uv.push(t, 0, t, 1);
  }
  for (let i = 0; i < steps; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
    index.push(...(side > 0 ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
  }
  const g = new GFX.BufferGeometry();
  g.setAttribute('position', new GFX.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new GFX.BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function textTexture(GFX, text, { w = 512, h = 128, size = 90, color = '#ff6cc0', glow = '#ff2d95', border = '#2de2ff', bg = ['#120a24', '#07040f'] } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, bg[0]); grad.addColorStop(1, bg[1]);
  g.fillStyle = grad; g.fillRect(0, 0, w, h);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `900 ${size}px "Arial Black", Impact, system-ui, sans-serif`;
  for (const [blur, fill] of [[size * 0.28, color], [size * 0.12, color], [3, '#ffffff']]) {
    g.shadowColor = glow; g.shadowBlur = blur; g.fillStyle = fill;
    g.fillText(text, w / 2, h * 0.54);
  }
  g.shadowBlur = 0;
  g.strokeStyle = border; g.lineWidth = Math.max(3, h * 0.025); g.shadowColor = border; g.shadowBlur = h * 0.06;
  g.strokeRect(h * 0.06, h * 0.06, w - h * 0.12, h - h * 0.12);
  const t = new GFX.CanvasTexture(c);
  t.colorSpace = GFX.SRGBColorSpace;
  return t;
}

/** Sets a pin's group from its simulated state (x and z are the lane's own, `x0` its place across the alley). */
const AXIS = { x: 0, z: 0 };
export function posePin(GFX, group, pin, x0, time) {
  if (pin.state === 'gone') { group.visible = false; return; }
  group.visible = pin.y > -0.55;
  if (pin.state === 'up') {
    const w = pin.wobble * Math.sin(time * 38 + pin.id * 2.1);
    group.position.set(x0 + pin.x, 0, pin.z);
    group.rotation.set(w, 0, w * 0.7);
    return;
  }
  const t = pin.tilt, sin = Math.sin(t);
  // Tipped about its foot toward (dx, dz); the circle the physics moves is at the pin's middle, so the foot sits back from it.
  group.position.set(x0 + pin.x - pin.dx * sin * PIN.com, Math.max(pin.y, 0) + Math.abs(sin) * 0.05, pin.z - pin.dz * sin * PIN.com);
  AXIS.x = pin.dz; AXIS.z = -pin.dx;
  group.quaternion.setFromAxisAngle(new GFX.Vector3(AXIS.x, 0, AXIS.z), t);
}

export function createAlley(GFX, scene, { laneWood = 'maple', ballPalette, ballDesign = 'marble', pinPalette, pinDesign = 'classic' } = {}) {
  const group = new GFX.Group();
  group.name = 'alley';
  scene.add(group);
  const dark = (color, o = {}) => new GFX.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.1, ...o });
  const length = -LANE.deckEnd;
  const reach = LANE.half + LANE.gutter; // from a lane's middle to the edge of its gutter
  const span = HALL;

  // ——— the boards: the engine's lacquered wood, as it makes it for its tables and chairs.
  const boardMeshes = [];
  let laneMat = null;
  function setLaneWood(species) {
    const next = woodBoardMaterial(GFX, species, 'lacquered');
    for (const t of [next.map, next.bumpMap]) if (t) { t.wrapS = t.wrapT = GFX.RepeatWrapping; t.needsUpdate = true; }
    for (const m of boardMeshes) m.material = next;
    laneMat = next;
  }
  const BOARDS = 39;
  setLaneWood(laneWood);

  const ink = new GFX.MeshStandardMaterial({ color: '#1a1410', roughness: 0.35, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const arrowGeo = new GFX.BufferGeometry();
  arrowGeo.setAttribute('position', new GFX.BufferAttribute(new Float32Array([0, 0.3, 0, -0.02, 0, 0, 0.02, 0, 0]), 3));
  arrowGeo.setAttribute('normal', new GFX.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  arrowGeo.setIndex([0, 1, 2]);
  const dotGeo = new GFX.CircleGeometry(0.0095, 14);
  const foulGeo = new GFX.PlaneGeometry(LANE.width, 0.025);
  const gutterMat = new GFX.MeshPhysicalMaterial({ color: '#1a1920', roughness: 0.28, metalness: 0.3, clearcoat: 0.7, clearcoatRoughness: 0.15, side: GFX.DoubleSide });
  const railMat = new GFX.MeshPhysicalMaterial({ color: '#16131f', roughness: 0.22, metalness: 0.55, clearcoat: 0.8, clearcoatRoughness: 0.1 });
  const returnMat = new GFX.MeshPhysicalMaterial({ color: '#3b2a8a', roughness: 0.25, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08 });

  const flat = (geo, x, z, mat = ink) => { const m = new GFX.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.0015, z); group.add(m); return m; };

  // ——— the pins' sculpt: one, shared by every lane.
  const template = createBowlingPin(GFX, { ...PIN_SEG, height: PIN.height, radius: PIN.r, design: pinDesign, colors: pinPalette });
  const makePin = () => {
    const g = new GFX.Group();
    const m = new GFX.Mesh(template.shell.geometry, template.shell.material);
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
    scene.add(g);
    return g;
  };
  const placePin = (g, i, x) => g.position.set(x + SPOTS[i].x, 0, SPOTS[i].z);

  const lanes = [];
  for (let i = 0; i < LANES; i++) {
    const x = laneX(i);
    const lane = new GFX.Mesh(boardsGeometry(GFX, x - LANE.half, x + LANE.half, -length, 0, BOARDS, i * 2 + 1), laneMat);
    const approach = new GFX.Mesh(boardsGeometry(GFX, x - reach, x + reach, 0, LANE.approach, 49, i * 2 + 2), laneMat);
    lane.receiveShadow = approach.receiveShadow = true;
    boardMeshes.push(lane, approach);
    group.add(lane, approach);
    flat(foulGeo, x, -0.0125);
    for (let k = -3; k <= 3; k++) {
      flat(arrowGeo, x + k * 0.1524, -4.6 - (3 - Math.abs(k)) * 0.43 + 0.2);
      flat(dotGeo, x + k * 0.1524, -2.4);
      flat(dotGeo, x + k * 0.1524, 2.9);
    }
    for (const side of [-1, 1]) {
      const g = new GFX.Mesh(gutterGeometry(GFX, side), gutterMat);
      g.position.x = x;
      g.receiveShadow = true;
      group.add(g);
    }
    // The pit behind the deck, and the sign over it, a number for the lane.
    const pit = new GFX.Mesh(new GFX.BoxGeometry(reach * 2, 0.6, 1.1), dark('#050507', { roughness: 0.9 }));
    pit.position.set(x, -0.31, LANE.deckEnd - 0.55);
    const plate = new GFX.Mesh(new GFX.PlaneGeometry(1.1, 0.3), new GFX.MeshBasicMaterial({ map: textTexture(GFX, `LANE ${i + 1}`, { w: 512, h: 140, size: 74, color: i === CENTER ? '#7cffc4' : '#ff9ad8', glow: i === CENTER ? '#16e08c' : '#ff2d95' }), toneMapped: false }));
    plate.position.set(x, 1.5, LANE.deckEnd - 0.02);
    group.add(pit, plate);
    const pins = SPOTS.map(makePin);
    pins.forEach((g, k) => placePin(g, k, x));
    lanes.push({ index: i, x, pins });
  }

  // ——— between the lanes: the rail and a ball return; and the floor.
  for (let i = -1; i < LANES; i++) {
    const x = laneX(0) + (i + 0.5) * PITCH;
    const w = PITCH - reach * 2;
    const rail = new GFX.Mesh(new GFX.BoxGeometry(w, 0.07, -LANE.deckEnd), railMat);
    rail.position.set(x, 0.015, LANE.deckEnd / 2);
    rail.receiveShadow = true;
    const ret = new GFX.Mesh(new GFX.BoxGeometry(w * 0.9, 0.26, 1.5), returnMat);
    ret.position.set(x, 0.13, 3.9);
    ret.castShadow = ret.receiveShadow = true;
    group.add(rail, ret);
  }
  // Behind the approach, the concourse: carpet. Nothing at the sides: the lanes run wall to wall.
  const carpet = FLOORS.carpet(GFX);
  const floorMat = new GFX.MeshStandardMaterial({ color: '#4a3a7a', roughness: 0.9, map: tiled(GFX, carpet.map, 1, 1), bumpMap: tiled(GFX, carpet.bump, 1, 1), bumpScale: 0.2 });
  const floorFront = new GFX.Mesh(floorRect(GFX, -span - 0.3, span + 0.3, LANE.approach - 0.01, 18, -0.01, { u: 0.5, v: 0.5, alongZ: false }), floorMat);
  floorFront.receiveShadow = true;
  // The dark floor beneath the whole bed, and between the approaches.
  const floorUnder = new GFX.Mesh(floorRect(GFX, -span - 0.3, span + 0.3, -26, LANE.approach, -0.11, { u: 0.5, v: 0.5, alongZ: false }), dark('#050507'));
  const approachFill = new GFX.Mesh(floorRect(GFX, -span, span, 0, LANE.approach, -0.03, { u: 0.5, v: 0.5, alongZ: false }), dark('#17121f', { roughness: 0.4, metalness: 0.4 }));
  group.add(floorFront, floorUnder, approachFill);

  // ——— the masking unit and the walls.
  const wallMat = new GFX.MeshStandardMaterial({ color: '#0a0812', roughness: 0.7, metalness: 0.2 });
  const wallW = span * 2 + 0.6;
  const wall = new GFX.Mesh(new GFX.BoxGeometry(wallW, 6.5, 0.3), wallMat);
  wall.position.set(0, 3.25, LANE.backWall - 0.15);
  const masking = new GFX.Mesh(new GFX.BoxGeometry(span * 2, 0.7, 1.5), dark('#0d0b14', { roughness: 0.4, metalness: 0.4 }));
  masking.position.set(0, 1.95, LANE.deckEnd - 0.25);
  const board = new GFX.Mesh(new GFX.PlaneGeometry(7, 1.5), new GFX.MeshBasicMaterial({ map: textTexture(GFX, 'ROBOBOWL', { w: 1024, h: 220, size: 150 }), toneMapped: false }));
  board.position.set(0, 4.2, LANE.backWall + 0.02);
  group.add(wall, masking, board);
  for (const s of [-1, 1]) {
    const w = new GFX.Mesh(new GFX.BoxGeometry(0.3, 6.5, 50), wallMat);
    w.position.set(s * (span + 0.3), 3.25, -4);
    group.add(w);
  }
  const ceiling = new GFX.Mesh(new GFX.BoxGeometry(wallW, 0.3, 50), dark('#07060d', { roughness: 0.9 }));
  ceiling.position.set(0, 6.6, -4);
  group.add(ceiling);

  return {
    group, lanes, setLaneWood, template, span,
    makeBall(options = {}) { return createBowlingBall(GFX, { radius: BALL.r, widthSegments: 256, heightSegments: 192, colors: ballPalette, design: ballDesign, ...options }); },
    setPinFinish({ palette, design }) { if (palette) template.setColors(palette); if (design) template.setDesign(design); },
  };
}
