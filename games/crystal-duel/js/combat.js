export function swing(player, world, notify, target, weapon = "sword") {
  if (player.cooldown > 0) return false;
  player.cooldown = weapon === "axe" ? 1.0 : .625;
  player.usingItem = null;
  const origin = player.camera.position;
  const direction = {
    x: -Math.sin(player.yaw),
    y: Math.sin(player.pitch),
    z: -Math.cos(player.yaw)
  };
  const length = Math.hypot(direction.x, direction.y, direction.z) || 1;
  direction.x /= length;
  direction.y /= length;
  direction.z /= length;

  const block = world.raycast(origin, direction, 3.35);
  const blockDistance = block ? block.distance : Infinity;
  const targetDistance = target?.hitDistance(origin, direction, 3.35);

  if (targetDistance !== null && targetDistance !== undefined && targetDistance < blockDistance) {
    const critical = !player.grounded && player.velocity.y < -1 && !(player.keys.has("ShiftLeft")||player.keys.has("ShiftRight"));
    const baseDamage = weapon === "axe" ? 7 : 5;
    const damage = critical ? Math.ceil(baseDamage*1.5) : baseDamage;
    const landed = target.damage(damage,{x:direction.x,z:direction.z,crit:critical});
    notify(landed ? (critical ? "KRITISCHER TREFFER! -" : "Treffer! -") + damage + " HP" : "Gegner noch unverwundbar");
    return true;
  }

  if (block) {
    if (block.type === "wood" || block.type === "grass" || block.type === "stone") {
      world.set(block.x, block.y, block.z, null);
      notify(block.type + " abgebaut");
    } else {
      notify("Der Block hält stand.");
    }
    return true;
  }
  notify("Schlag ins Leere");
  return true;
}
