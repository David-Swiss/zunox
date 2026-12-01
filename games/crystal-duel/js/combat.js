export function swing(player, world, notify, target, weapon = "sword") {
  if (player.cooldown > 0) return false;
  player.cooldown = weapon === "axe" ? .56 : .4;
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
  const blockDistance = block
    ? Math.hypot(block.x - origin.x, block.y - origin.y, block.z - origin.z)
    : Infinity;
  const targetDistance = target?.hitDistance(origin, direction, 3.35);

  if (targetDistance !== null && targetDistance !== undefined && targetDistance < blockDistance) {
    const damage = weapon === "axe" ? 6 : 4;
    target.damage(damage);
    notify((weapon === "axe" ? "Axt" : "Schwert") + " trifft! -" + damage + " HP");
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
