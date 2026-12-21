const R = require("@dimforge/rapier3d-compat"),
  fs = require("node:fs");
(async () => {
  await R.init();
  const w = new R.World({ x: 0, y: -9.81, z: 0 });
  w.timestep = 1 / 120;
  const fixed = w.createRigidBody(R.RigidBodyDesc.fixed());
  const pins = [];
  for (let j = 0; j < 5; j++)
    for (let i = -4; i <= 4; i++) {
      const x = (i + (j % 2) * 0.5) * 0.99,
        y = 1.63 - j * 0.88;
      pins.push([x, y]);
      w.createCollider(
        R.ColliderDesc.ball(0.145).setTranslation(x, y, 0).setRestitution(0.57),
        fixed,
      );
    }
  for (const x of [-4.83, 4.83])
    w.createCollider(
      R.ColliderDesc.cuboid(0.08, 4, 1).setTranslation(x, 0, 0),
      fixed,
    );
  w.createCollider(
    R.ColliderDesc.cuboid(5, 0.09, 1).setTranslation(0, -2.75, 0),
    fixed,
  );
  const ball = w.createRigidBody(
    R.RigidBodyDesc.dynamic()
      .setTranslation(-0.86, 2.65, 0)
      .enabledTranslations(true, true, false)
      .setCcdEnabled(true),
  );
  w.createCollider(R.ColliderDesc.ball(0.21).setRestitution(0.52), ball);
  const samples = [];
  for (let j = 0; j < 600; j++) {
    w.step();
    const { x, y } = ball.translation();
    samples.push([+x.toFixed(5), +y.toFixed(5)]);
  }
  console.log(samples.filter((_, i) => i % 60 === 0));
  fs.writeFileSync("engine/pins.json", JSON.stringify({ pins, samples }));
  w.free();
})();
