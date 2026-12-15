import * as CANNON from 'cannon-es';
import type { TrayBounds } from './scene';

const CEILING = 9;

export class Physics {
  readonly world: CANNON.World;
  readonly diceMat = new CANNON.Material('dice');
  private floorMat = new CANNON.Material('floor');
  private wallMat = new CANNON.Material('wall');
  private walls: CANNON.Body[] = [];

  constructor() {
    this.world = new CANNON.World({ gravity: new CANNON.Vec3(0, -30, 0) });
    this.world.allowSleep = true;
    (this.world.solver as CANNON.GSSolver).iterations = 20;

    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.diceMat, this.floorMat, { friction: 0.35, restitution: 0.35 }),
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.diceMat, this.wallMat, { friction: 0.05, restitution: 0.6 }),
    );
    this.world.addContactMaterial(
      new CANNON.ContactMaterial(this.diceMat, this.diceMat, { friction: 0.15, restitution: 0.45 }),
    );

    const floor = new CANNON.Body({ type: CANNON.Body.STATIC, material: this.floorMat });
    floor.addShape(new CANNON.Plane());
    floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.world.addBody(floor);
  }

  /** Bangun ulang dinding (bidang setengah-ruang) sesuai batas nampan. */
  setBounds(b: TrayBounds) {
    for (const w of this.walls) this.world.removeBody(w);
    this.walls = [];

    const add = (pos: CANNON.Vec3, euler: [number, number, number]) => {
      const body = new CANNON.Body({ type: CANNON.Body.STATIC, material: this.wallMat });
      body.addShape(new CANNON.Plane());
      body.position.copy(pos);
      body.quaternion.setFromEuler(...euler);
      this.world.addBody(body);
      this.walls.push(body);
    };

    add(new CANNON.Vec3(-b.halfWidth, 0, 0), [0, Math.PI / 2, 0]); // normal +X
    add(new CANNON.Vec3(b.halfWidth, 0, 0), [0, -Math.PI / 2, 0]); // normal -X
    add(new CANNON.Vec3(0, 0, b.zFar), [0, 0, 0]); // normal +Z
    add(new CANNON.Vec3(0, 0, b.zNear), [0, Math.PI, 0]); // normal -Z
    add(new CANNON.Vec3(0, CEILING, 0), [Math.PI / 2, 0, 0]); // normal -Y
  }

  step(dt: number) {
    this.world.step(1 / 60, dt, 5);
  }
}
