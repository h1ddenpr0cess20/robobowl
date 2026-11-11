/** The aiming guide: dots down the lane along the path the ball would take. */
import { HEAD_Z, trajectory } from './lane.js';

export function createGuide(GFX, scene, lane) {
  const dots = Array.from({ length: 44 }, () => {
    const m = new GFX.Mesh(new GFX.CircleGeometry(0.03, 12), new GFX.MeshBasicMaterial({ color: '#7cf3ff', transparent: true, opacity: 0.85, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    scene.add(m);
    return m;
  });
  return {
    /** Draw the path of `throwOf`, or hide the guide if it is null. */
    update(throwOf) {
      const pts = throwOf ? trajectory(throwOf, 0.45) : [];
      dots.forEach((d, i) => {
        const p = pts[i + 1];
        if (!p || p[1] < HEAD_Z - 0.5) { d.visible = false; return; }
        d.visible = true;
        d.position.set(lane.x + p[0], 0.006, p[1]);
        d.material.opacity = 0.85 - i * 0.012;
        d.scale.setScalar(i === pts.length - 2 ? 1.6 : 1);
      });
    },
  };
}
