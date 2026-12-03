import {findPath} from "./ai.js";

export class ArenaBot {
  constructor(engine, profile, id, handlers = {}) {
    this.engine = engine;
    this.T = engine.THREE;
    this.world = engine.world;
    this.profile = profile;
    this.id = id;
    this.handlers = handlers;
    this.hp = 20 + Math.floor(profile.elo / 500) * 2;
    this.maxHp = this.hp;
    this.speed = 2.15 + Math.min(.95, profile.elo / 2100);
    this.attackCooldown = 1.15;
    this.windup = 0;
    this.repath = 0;
    this.path = [];
    this.pathIndex = 0;
    this.alive = true;
    this.flash = 0;
    this.staggerTime = 0;
    this.knockback = {x:0,y:0,z:0};
    this.group = new this.T.Group();
    this.materials = [];
    this.buildModel();
    this.group.position.set(0, .5, -14);
    this.engine.scene.add(this.group);
  }

  material(color, emissive = "#000000") {
    const m = new this.T.MeshStandardMaterial({color, roughness: .72, emissive, emissiveIntensity: .45});
    this.materials.push(m);
    return m;
  }

  part(geometry, material, x, y, z) {
    const mesh = new this.T.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    this.group.add(mesh);
    return mesh;
  }

  buildModel() {
    const T = this.T;
    const armor = this.material("#5b91b8");
    const trim = this.material("#b6f4ff", "#287c9a");
    const dark = this.material("#18263a");
    const face = this.material("#dcecff");
    const blade = this.material("#9bf5c0", "#35d98b");
    this.body = this.part(new T.BoxGeometry(.72, .88, .38), armor, 0, 1.02, 0);
    this.part(new T.BoxGeometry(.84, .16, .43), trim, 0, 1.43, 0);
    this.part(new T.BoxGeometry(.48, .48, .44), dark, 0, 1.73, 0);
    this.part(new T.BoxGeometry(.31, .13, .035), face, 0, 1.78, -.235);
    this.leftArm = this.part(new T.BoxGeometry(.2, .68, .22), armor, -.49, 1.05, 0);
    this.rightArm = this.part(new T.BoxGeometry(.2, .68, .22), armor, .49, 1.05, 0);
    this.part(new T.BoxGeometry(.25, .52, .27), dark, -.2, .28, 0);
    this.part(new T.BoxGeometry(.25, .52, .27), dark, .2, .28, 0);
    this.weapon = this.part(new T.BoxGeometry(.12, .72, .12), blade, .57, .72, -.18);
    this.weapon.rotation.z = -.22;
  }

  update(dt, player) {
    if (!this.alive) return;
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.repath -= dt;
    this.flash = Math.max(0, this.flash - dt);
    this.staggerTime = Math.max(0, this.staggerTime - dt);
    if(this.knockback){const damp=Math.exp(-5.5*dt);this.group.position.x+=this.knockback.x*dt;this.group.position.y+=this.knockback.y*dt;this.group.position.z+=this.knockback.z*dt;this.knockback.x*=damp;this.knockback.y=(this.knockback.y-18*dt)*damp;this.knockback.z*=damp;if(this.group.position.y<.5){this.group.position.y=.5;this.knockback.y=0;}}
    if (this.staggerTime > 0) return;
    const dx = player.position.x - this.group.position.x;
    const dz = player.position.z - this.group.position.z;
    const distance = Math.hypot(dx, dz);
    this.group.rotation.y = Math.atan2(-dx, -dz);

    if (this.windup > 0) {
      this.windup -= dt;
      this.rightArm.rotation.x = -1.55 * Math.max(0, this.windup / .24);
      if (this.windup <= 0) {
        this.rightArm.rotation.x = 0;
        this.resolveAttack(player);
      }
      return;
    }

    if (distance <= 2.35 && this.attackCooldown <= 0) {
      this.windup = .24;
      this.rightArm.rotation.x = -1.25;
      this.handlers.onNotice?.(this.profile.name + " holt aus!");
      return;
    }

    if (distance > 1.95) this.moveToward(player, dt);
    if (this.body) this.body.material.emissiveIntensity = this.flash > 0 ? 1.7 : .45;
  }

  moveToward(player, dt) {
    const x = Math.round(this.group.position.x);
    const z = Math.round(this.group.position.z);
    const gx = Math.round(player.position.x);
    const gz = Math.round(player.position.z);
    if (this.repath <= 0 || !this.path.length) {
      this.path = findPath({x, z}, {x: gx, z: gz}, (bx, bz) =>
        bx < -18 || bx > 18 || bz < -18 || bz > 18 ||
        this.world.solid(bx, 1, bz) || this.world.solid(bx, 2, bz)
      );
      this.pathIndex = Math.min(1, Math.max(0, this.path.length - 1));
      this.repath = .58;
    }
    let waypoint = this.path[this.pathIndex];
    if (!waypoint) waypoint = {x: gx, z: gz};
    let wx = waypoint.x - this.group.position.x;
    let wz = waypoint.z - this.group.position.z;
    let length = Math.hypot(wx, wz);
    if (length < .24 && this.pathIndex < this.path.length - 1) {
      this.pathIndex++;
      waypoint = this.path[this.pathIndex];
      wx = waypoint.x - this.group.position.x;
      wz = waypoint.z - this.group.position.z;
      length = Math.hypot(wx, wz);
    }
    if (length < .001) return;
    const step = Math.min(length, this.speed * dt);
    const nx = this.group.position.x + wx / length * step;
    const nz = this.group.position.z + wz / length * step;
    if (this.world.canOccupy(nx, .5, nz, .31, 1.72)) {
      this.group.position.x = nx;
      this.group.position.z = nz;
    } else {
      this.repath = 0;
    }
  }

  clearShot(player) {
    const T = this.T;
    const origin = this.group.position.clone().add(new T.Vector3(0, 1.25, 0));
    const target = new T.Vector3(player.position.x, player.position.y + 1.05, player.position.z);
    const delta = target.sub(origin);
    const rayDistance = delta.length();
    const direction = delta.normalize();
    const hit = this.world.raycast(
      {x: origin.x, y: origin.y, z: origin.z},
      {x: direction.x, y: direction.y, z: direction.z},
      Math.max(.1, rayDistance - .55)
    );
    return !hit;
  }

  resolveAttack(player) {
    this.attackCooldown = .52 + Math.min(.68, this.profile.reaction / 1600);
    const distance = Math.hypot(player.position.x - this.group.position.x, player.position.z - this.group.position.z);
    if (player.parryTime > 0) {
      player.parryTime = 0;
      this.staggerTime = 1.05;
      this.rightArm.rotation.x = 0;
      this.attackCooldown = 1.25;
      this.handlers.onParry?.(this.group.position);
      return;
    }
    if (player.dashTime > 0 || player.invulnerableTime > 0) {
      this.handlers.onNotice?.("Ausgewichen!");
      return;
    }
    if (distance > 2.65 || !this.clearShot(player)) {
      this.handlers.onNotice?.(this.profile.name + " verfehlt dich.");
      return;
    }
    if (Math.random() < this.profile.errors) {
      this.handlers.onNotice?.(this.profile.name + " schlägt daneben.");
      return;
    }
    const damage = this.profile.elo >= 1500 ? 3 : 2;
    const dealt = player.takeDamage ? player.takeDamage(damage) : (player.hp = Math.max(0, player.hp - damage), damage);
    this.handlers.onPlayerHit?.(dealt, this.group.position);
    if(player.totemPopped){player.totemPopped=false;this.handlers.onTotem?.();}
    if (player.hp <= 0) this.handlers.onPlayerDefeated?.();
  }

  hitDistance(origin, direction, range) {
    if (!this.alive) return null;
    const center = this.group.position.clone().add(new this.T.Vector3(0, 1.05, 0));
    const to = center.sub(origin);
    const along = to.dot(direction);
    if (along <= 0 || along > range) return null;
    const perpendicular = to.addScaledVector(direction, -along).length();
    return perpendicular <= .78 ? along : null;
  }

  damage(amount) {
    if (!this.alive) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.flash = .16;
    this.handlers.onDamaged?.(amount, this.group.position);
    if (this.hp <= 0) {
      this.alive = false;
      this.handlers.onDefeated?.(this);
    }
    return true;
  }

  dispose() {
    this.engine.scene.remove(this.group);
    this.group.traverse(object => {
      if (object.geometry) object.geometry.dispose();
    });
    for (const material of this.materials) material.dispose();
  }
}
