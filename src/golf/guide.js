/** The aiming guide: dots from the ball along the line it will start on, and on along its first bounce off a rail. */
export function createGuide(GFX, scene) {
  const make = (c) => new GFX.Mesh(new GFX.CircleGeometry(0.018, 10), new GFX.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  const dots = Array.from({ length: 70 }, (_, i) => {
    const m = make(i < 45 ? '#7cf3ff' : '#ff9ad8');
    m.rotation.x = -Math.PI / 2;
    m.visible = false;
    scene.add(m);
    return m;
  });
  return {
    /**
     * Draws the path of a putt from `at` (world x, z) along `angle`: `ray(x, z, angle)` finds the first thing it meets (in the hole's
     * own coordinates) and `origin` is the hole's place in the world. Hidden if `at` is null.
     */
    update(at, angle, ray, origin, reach) {
      if (!at) { for (const d of dots) d.visible = false; return; }
      const lx = at[0] - origin[0], lz = at[1] - origin[1];
      const hit = ray(lx, lz, angle, reach);
      const run = hit ? hit.d : reach;
      let k = 0;
      const put = (x, z, op) => { if (k >= dots.length) return; const d = dots[k++]; d.visible = true; d.position.set(origin[0] + x, 0.036, origin[1] + z); d.material.opacity = op; };
      const dx = Math.cos(angle), dz = Math.sin(angle);
      for (let s = 0.12, i = 0; s < run && k < 45; s += 0.11, i++) put(lx + dx * s, lz + dz * s, Math.max(0.2, 0.9 - i * 0.012));
      if (hit) {
        // The first bounce: the way in reflected about the rail's normal.
        const dot = dx * hit.nx + dz * hit.nz;
        const rx = dx - 2 * dot * hit.nx, rz = dz - 2 * dot * hit.nz;
        for (let s = 0.12, i = 0; s < 1.6 && k < dots.length; s += 0.11, i++) put(hit.x + rx * s, hit.z + rz * s, Math.max(0.12, 0.6 - i * 0.04));
      }
      for (; k < dots.length; k++) dots[k].visible = false;
    },
  };
}
