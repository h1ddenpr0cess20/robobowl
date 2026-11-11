/**
 * The alley: the lane in lacquered wood, its gutters, the pin deck and the pit, the masking unit and sign behind
 * the pins, and the pins themselves. Metres, laid out as lane.js has it (the foul line at z = 0, the pins down -z).
 */
import { createBowlingBall } from 'madness-engine/props/bowling-ball';
import { createBowlingPin } from 'madness-engine/props/bowling-pin';
import { woodTexture } from 'madness-engine/textures/wood';
import { FLOORS, tiled } from 'madness-engine/textures/painters';
import { BALL, LANE, PIN, SPOTS } from './lane.js';

/** Seven lanes side by side, the player's in the middle. */
export const LANES = 7;
export const CENTER = 3;
export const PITCH = 1.95;
export const laneX = (i) => (i - CENTER) * PITCH;

const PIN_SEG = { widthSegments: 128, heightSegments: 192 };

function setWrap(GFX, tex) {
  if (!tex) return tex;
  tex.wrapS = tex.wrapT = GFX.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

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
  const span = (LANES * PITCH) / 2 + 1;

  // ——— the boards: lacquered wood, grain along the lane, a shiny coat of oil on top.
  const woodMaterial = (name, color, clearcoatRoughness) => new GFX.MeshPhysicalMaterial({
    name, color, roughness: 0.2, metalness: 0, clearcoat: 1, clearcoatRoughness, bumpScale: 0.3,
  });
  const laneMat = woodMaterial('lane', '#ffffff', 0.04);
  const approachMat = woodMaterial('approach', '#d9cfc2', 0.12);
  const BOARDS = 12;
  const laneUV = { u: 0.55, v: BOARDS / (LANE.half * 2) };
  function setLaneWood(species) {
    const tex = woodTexture(GFX, species, 'lacquered');
    for (const m of [laneMat, approachMat]) {
      m.map = setWrap(GFX, tex.map); m.bumpMap = setWrap(GFX, tex.bump);
      m.needsUpdate = true;
    }
  }
  setLaneWood(laneWood);

  const ink = new GFX.MeshStandardMaterial({ color: '#1a1410', roughness: 0.35, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const arrowGeo = new GFX.BufferGeometry();
  arrowGeo.setAttribute('position', new GFX.BufferAttribute(new Float32Array([0, 0.3, 0, -0.02, 0, 0, 0.02, 0, 0]), 3));
  arrowGeo.setAttribute('normal', new GFX.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1]), 3));
  arrowGeo.setIndex([0, 1, 2]);
  const dotGeo = new GFX.CircleGeometry(0.0095, 14);
  const foulGeo = new GFX.PlaneGeometry(LANE.width, 0.025);
  const gutterMat = new GFX.MeshPhysicalMaterial({ color: '#17161c', roughness: 0.3, metalness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.2 });
  const lipMat = dark('#2a2420', { roughness: 0.4 });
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
    const lane = new GFX.Mesh(floorRect(GFX, x - LANE.half, x + LANE.half, -length, 0, 0, laneUV), laneMat);
    const approach = new GFX.Mesh(floorRect(GFX, x - reach, x + reach, 0, LANE.approach, 0, laneUV), approachMat);
    lane.receiveShadow = approach.receiveShadow = true;
    group.add(lane, approach);
    flat(foulGeo, x, -0.0125);
    for (let k = -3; k <= 3; k++) {
      flat(arrowGeo, x + k * 0.1524, -4.6 - (3 - Math.abs(k)) * 0.43 + 0.2);
      flat(dotGeo, x + k * 0.1524, -2.4);
      flat(dotGeo, x + k * 0.1524, 2.9);
    }
    for (const s of [-1, 1]) {
      const x0 = x + s * LANE.half, x1 = x + s * reach;
      const g = new GFX.Mesh(floorRect(GFX, Math.min(x0, x1), Math.max(x0, x1), -length - 0.9, 0, -0.07), gutterMat);
      g.receiveShadow = true;
      const lip = new GFX.Mesh(new GFX.BoxGeometry(0.01, 0.07, length + 0.9), lipMat);
      lip.position.set(x0, -0.035, -length / 2 - 0.45);
      group.add(g, lip);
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
    const rail = new GFX.Mesh(new GFX.BoxGeometry(w, 0.1, length + 0.9), railMat);
    rail.position.set(x, 0.05 - 0.0, -length / 2 - 0.45);
    rail.receiveShadow = true;
    const ret = new GFX.Mesh(new GFX.BoxGeometry(w * 0.9, 0.26, 1.5), returnMat);
    ret.position.set(x, 0.13, 3.9);
    ret.castShadow = ret.receiveShadow = true;
    const hood = new GFX.Mesh(new GFX.CylinderGeometry(w * 0.3, w * 0.3, 1.5, 16, 1, false, 0, Math.PI), railMat);
    hood.rotation.set(Math.PI / 2, 0, Math.PI / 2);
    hood.position.set(x, 0.46, 1.7);
    hood.visible = false;
    group.add(rail, ret);
  }
  const carpet = FLOORS.carpet(GFX);
  const floorMat = new GFX.MeshStandardMaterial({ color: '#4a3a7a', roughness: 0.9, map: tiled(GFX, carpet.map, 1, 1), bumpMap: tiled(GFX, carpet.bump, 1, 1), bumpScale: 0.2 });
  const floorFront = new GFX.Mesh(floorRect(GFX, -span - 6, span + 6, LANE.approach - 0.01, 18, -0.01, { u: 0.5, v: 0.5, alongZ: false }), floorMat);
  const floorSide = (a, b) => new GFX.Mesh(floorRect(GFX, a, b, -26, LANE.approach, -0.01, { u: 0.5, v: 0.5, alongZ: false }), floorMat);
  const floorUnder = new GFX.Mesh(floorRect(GFX, -span, span, -26, LANE.approach, -0.11, { u: 0.5, v: 0.5, alongZ: false }), dark('#050507'));
  const sideL = floorSide(-span - 6, -span), sideR = floorSide(span, span + 6);
  for (const f of [floorFront, sideL, sideR]) { f.receiveShadow = true; group.add(f); }
  group.add(floorUnder);

  // ——— the masking unit and the walls.
  const wallMat = new GFX.MeshStandardMaterial({ color: '#0a0812', roughness: 0.7, metalness: 0.2 });
  const wallW = span * 2 + 12;
  const wall = new GFX.Mesh(new GFX.BoxGeometry(wallW, 6.5, 0.3), wallMat);
  wall.position.set(0, 3.25, LANE.backWall - 0.15);
  const masking = new GFX.Mesh(new GFX.BoxGeometry(span * 2, 0.7, 1.5), dark('#0d0b14', { roughness: 0.4, metalness: 0.4 }));
  masking.position.set(0, 1.95, LANE.deckEnd - 0.25);
  const board = new GFX.Mesh(new GFX.PlaneGeometry(7, 1.5), new GFX.MeshBasicMaterial({ map: textTexture(GFX, 'ROBOBOWL', { w: 1024, h: 220, size: 150 }), toneMapped: false }));
  board.position.set(0, 4.2, LANE.backWall + 0.02);
  group.add(wall, masking, board);
  for (const s of [-1, 1]) {
    const w = new GFX.Mesh(new GFX.BoxGeometry(0.3, 6.5, 50), wallMat);
    w.position.set(s * (span + 6), 3.25, -4);
    group.add(w);
  }
  const ceiling = new GFX.Mesh(new GFX.BoxGeometry(wallW, 0.3, 50), dark('#07060d', { roughness: 0.9 }));
  ceiling.position.set(0, 6.6, -4);
  group.add(ceiling);

  return {
    group, lanes, laneMat, setLaneWood, template, span,
    makeBall(options = {}) { return createBowlingBall(GFX, { radius: BALL.r, widthSegments: 256, heightSegments: 192, colors: ballPalette, design: ballDesign, ...options }); },
    setPinFinish({ palette, design }) { if (palette) template.setColors(palette); if (design) template.setDesign(design); },
  };
}
