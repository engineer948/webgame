import * as CANNON from 'cannon-es';
export default {
  id: 'physics',
  init() {
    const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.81, 0) });
    world.broadphase = new CANNON.SAPBroadphase(world);
    world.allowSleep = true;
    world.defaultContactMaterial.friction = 0.05;
    world.defaultContactMaterial.restitution = 0.15;
    this.world = world;
    return { world, CANNON }; // yerlə təmas vehicles modulundadır: relyefi city.height verir
  },
  fixed(dt) { this.world.step(dt); },
};
