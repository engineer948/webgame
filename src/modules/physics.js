import * as CANNON from 'cannon-es';
export default {
  id: 'physics',
  init() {
    const world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.81, 0) });
    world.broadphase = new CANNON.SAPBroadphase(world);
    world.allowSleep = true;
    world.defaultContactMaterial.friction = 0.05;
    world.defaultContactMaterial.restitution = 0.15;
    const ground = new CANNON.Body({ type: CANNON.Body.STATIC, shape: new CANNON.Plane() });
    ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    world.addBody(ground);
    this.world = world;
    return { world, ground, CANNON };
  },
  fixed(dt) { this.world.step(dt); },
};
