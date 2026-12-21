const R = require("@dimforge/rapier3d-compat");
const fs = require("fs");
// Fixed 120 Hz integration makes the preview, reverse seeks and offline export agree.
(async () => {
  await R.init();
  const world = new R.World({ x: 0, y: -9.81, z: 0 });
  world.timestep = 1 / 120;
  world.numSolverIterations = 8;
  const base = world.createRigidBody(
    R.RigidBodyDesc.fixed().setTranslation(0, -0.12, 0),
  );
  world.createCollider(
    R.ColliderDesc.cuboid(12, 0.12, 4).setFriction(0.84),
    base,
  );
  const bodies = [];
  for (let i = 0; i < 16; i++) {
    const tile = world.createRigidBody(
      R.RigidBodyDesc.dynamic().setTranslation(-4.5 + i * 0.6, 0.68, 0),
    );
    world.createCollider(
      R.ColliderDesc.cuboid(0.095, 0.68, 0.345)
        .setDensity(1)
        .setFriction(0.72)
        .setRestitution(0.04),
      tile,
    );
    bodies.push(tile);
  }
  const ball = world.createRigidBody(
    R.RigidBodyDesc.dynamic()
      .setTranslation(-7, 1.34, 0)
      .setLinvel(5.3, 1.2, 0)
      .setCcdEnabled(true),
  );
  world.createCollider(
    R.ColliderDesc.ball(0.31).setDensity(2.5).setRestitution(0.21),
    ball,
  );
  bodies.push(ball);
  const frames = [];
  for (let i = 0; i <= 720; i++) {
    if (i % 4 === 0)
      frames.push(
        bodies.map((b) => {
          const p = b.translation(),
            q = b.rotation();
          return [p.x, p.y, p.z, q.x, q.y, q.z, q.w].map((n) => +n.toFixed(5));
        }),
      );
    world.step();
  }
  console.log("Final tile angle proxy", frames.at(-1)[15]);
  if (Math.abs(frames.at(-1)[15][5]) < 0.35)
    throw Error("Chain did not reach last tile");
  fs.writeFileSync("engine/physics.json", JSON.stringify(frames));
  world.free();
})();
