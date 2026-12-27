// Sketchbook-dan uyğunlaşdırılıb (src/ts/physics/spring_simulation), MIT, (c) 2020 swift502
export class Spring {
  constructor(fps, mass, damping) {
    this.frame = 1 / fps; this.mass = mass; this.damping = damping;
    this.position = 0; this.velocity = 0; this.target = 0; this.offset = 0;
  }
  simulate(dt) {
    this.offset += dt;
    while (this.offset >= this.frame) {
      this.offset -= this.frame;
      this.velocity = (this.velocity + (this.target - this.position) / this.mass) * this.damping;
      this.position += this.velocity;
    }
    return this.position;
  }
}
