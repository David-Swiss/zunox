export class CrystalSystem {
  constructor(engine, handlers = {}) { this.engine=engine; this.T=engine.THREE; this.world=engine.world; this.handlers=handlers; this.crystals=[]; this.botCooldown=4; this.botFuse=null; }
  direction(p) { const d={x:-Math.sin(p.yaw),y:Math.sin(p.pitch),z:-Math.cos(p.yaw)},n=Math.hypot(d.x,d.y,d.z)||1; d.x/=n;d.y/=n;d.z/=n;return d; }
  makeCrystal(x,y,z,owner) {
    const T=this.T,g=new T.Group();
    const base=new T.Mesh(new T.CylinderGeometry(.31,.38,.12,6),new T.MeshStandardMaterial({color:"#242d3c",metalness:.65,roughness:.28,emissive:"#172c3c",emissiveIntensity:.5}));
    const gem=new T.Mesh(new T.OctahedronGeometry(.43,0),new T.MeshStandardMaterial({color:"#e5a7ff",emissive:"#a52bff",emissiveIntensity:1.4,metalness:.2,roughness:.18,transparent:true,opacity:.94}));
    const beam=new T.Mesh(new T.CylinderGeometry(.035,.035,1.15,6),new T.MeshBasicMaterial({color:"#c88cff",transparent:true,opacity:.32}));
    base.position.y=-.43;gem.position.y=.03;gem.rotation.y=.3;beam.position.y=-.02;g.add(base,gem,beam);g.position.set(x,y,z);this.engine.scene.add(g);
    const c={group:g,gem,owner,life:0};this.crystals.push(c);return c;
  }
  place(p) {
    if(p.crystals<=0){this.handlers.onNotice?.("Keine Energiekristalle mehr.");return false;}
    const hit=this.world.raycast(p.camera.position,this.direction(p),5.2);
    if(!hit||hit.type!=="dark"){this.handlers.onNotice?.("Kristalle benötigen einen Dunkelanker als Untergrund.");return false;}
    const x=hit.x,y=hit.y+1,z=hit.z;
    if(this.world.get(x,y,z)||this.world.get(x,y+1,z)){this.handlers.onNotice?.("Über dem Anker ist nicht genug Platz.");return false;}
    if(this.crystals.some(c=>Math.hypot(c.group.position.x-x,c.group.position.z-z)<.65)){this.handlers.onNotice?.("Hier liegt bereits ein Kristall.");return false;}
    this.makeCrystal(x,y+.48,z,"player");p.crystals--;this.handlers.onNotice?.("KRISTALL GESETZT · Linksklick zum Zünden");return true;
  }
  detonate(p,bot) {
    if(!this.crystals.length){this.handlers.onNotice?.("Kein Kristall in der Arena.");return false;}
    const o=p.camera.position,d=this.direction(p);let chosen=null,best=Infinity;
    for(const c of this.crystals){const v=c.group.position.clone().sub(o),along=v.x*d.x+v.y*d.y+v.z*d.z;if(along<=0||along>6.2)continue;const perp=Math.hypot(v.x-d.x*along,v.y-d.y*along,v.z-d.z*along);if(perp<.82&&along<best){chosen=c;best=along;}}
    if(!chosen){this.handlers.onNotice?.("Kein Kristall im Fadenkreuz.");return false;}this.explode(chosen,p,bot);return true;
  }
  exposure(from,to) { const delta=to.clone().sub(from),dist=delta.length();if(dist<.05)return 1;const d=delta.normalize(),hit=this.world.raycast({x:from.x,y:from.y,z:from.z},{x:d.x,y:d.y,z:d.z},Math.max(.05,dist-.38));return hit?(hit.type==="dark"?.55:.38):1; }
  explode(c,p,bot) {
    const T=this.T,center=c.group.position.clone(),radius=6.35,pp=new T.Vector3(p.position.x,p.position.y+1,p.position.z),pd=center.distanceTo(pp);
    if(pd<radius){const raw=Math.max(0,Math.ceil(21*Math.pow(1-pd/radius,2)*this.exposure(center,pp))),dealt=p.takeDamage?p.takeDamage(raw):(p.hp=Math.max(0,p.hp-raw),raw),push=pp.clone().sub(center).normalize(),force=(1-pd/radius)*10.5;p.velocity.x+=push.x*force;p.velocity.y+=Math.max(2.2,push.y*force+2.1);p.velocity.z+=push.z*force;if(dealt>0)this.handlers.onPlayerDamage?.(dealt,center);if(p.totemPopped){p.totemPopped=false;this.handlers.onTotem?.();}if(p.hp<=0)this.handlers.onPlayerDefeated?.();}
    if(bot?.alive){const bp=bot.group.position.clone().add(new T.Vector3(0,1,0)),dist=center.distanceTo(bp);if(dist<radius){const raw=Math.max(0,Math.ceil(21*Math.pow(1-dist/radius,2)*this.exposure(center,bp))),dealt=Math.max(0,Math.round(raw*.82));if(dealt>0)bot.damage(dealt);const push=bp.sub(center).normalize(),force=(1-dist/radius)*9;bot.knockback.x+=push.x*force;bot.knockback.y+=Math.max(1.5,push.y*force+1.5);bot.knockback.z+=push.z*force;}}
    this.engine.scene.remove(c.group);c.group.traverse(o=>{o.geometry?.dispose();if(o.material)o.material.dispose();});this.crystals=this.crystals.filter(v=>v!==c);this.handlers.onExplosion?.(center);this.handlers.onNotice?.("KRISTALL DETONIERT");
  }
  update(dt,p,bot) {
    for(const c of this.crystals){c.life+=dt;c.group.rotation.y+=dt*1.7;c.gem.scale.setScalar(1+Math.sin(c.life*7)*.055);}
    if(!bot?.alive||bot.profile.elo<1450)return;this.botCooldown-=dt;
    if(this.botFuse){this.botFuse.time-=dt;if(this.botFuse.time<=0){const c=this.botFuse.crystal;this.botFuse=null;if(this.crystals.includes(c))this.explode(c,p,bot);}return;}
    if(this.botCooldown>0)return;
    const spots=[];for(const [key,type] of this.world.grid){if(type!=="dark")continue;const [x,y,z]=key.split(",").map(Number),d=Math.hypot(p.position.x-x,p.position.z-z);if(d>1.25&&d<5.4&&!this.world.get(x,y+1,z)&&!this.world.get(x,y+2,z))spots.push({x,y:y+1.48,z,d});}
    spots.sort((a,b)=>a.d-b.d);const s=spots[0];
    if(s&&!this.crystals.some(c=>Math.hypot(c.group.position.x-s.x,c.group.position.z-s.z)<.7)){const c=this.makeCrystal(s.x,s.y,s.z,"bot");this.botFuse={crystal:c,time:.58};this.botCooldown=bot.profile.elo>=1900?4.2:6.1;this.handlers.onNotice?.(bot.profile.name+" setzt einen Kristall!");}else this.botCooldown=1.2;
  }
  clear(){for(const c of this.crystals){this.engine.scene.remove(c.group);c.group.traverse(o=>{o.geometry?.dispose();if(o.material)o.material.dispose();});}this.crystals.length=0;this.botFuse=null;}
}