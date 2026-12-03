export class PearlSystem{
  constructor(engine,handlers={}){this.engine=engine;this.T=engine.THREE;this.world=engine.world;this.handlers=handlers;this.projectiles=[];}
  launch(player){
    if(player.pearls<=0){this.handlers.onNotice?.("Keine Enderperlen mehr.");return false;}
    if(player.pearlCooldown>0){this.handlers.onNotice?.("Enderperle lädt noch.");return false;}
    const d={x:-Math.sin(player.yaw)*Math.cos(player.pitch),y:Math.sin(player.pitch),z:-Math.cos(player.yaw)*Math.cos(player.pitch)};
    const mesh=new this.T.Mesh(new this.T.SphereGeometry(.13,10,8),new this.T.MeshBasicMaterial({color:"#a987ff"})),origin=player.camera.position.clone();
    mesh.position.copy(origin);this.engine.scene.add(mesh);this.projectiles.push({mesh,position:origin,velocity:new this.T.Vector3(d.x*17,d.y*17,d.z*17),life:0,player});
    player.pearls--;player.pearlCooldown=1.1;this.handlers.onNotice?.("ENDERPERLE GEWORFEN");return true;
  }
  safeSpot(point){
    const offsets=[[0,0,0],[.6,0,0],[-.6,0,0],[0,0,.6],[0,0,-.6],[.6,0,.6],[-.6,0,-.6],[0,.8,0],[0,-.5,0]];
    for(const [ox,oy,oz] of offsets){const x=point.x+ox,y=Math.max(.5,point.y-1.55+oy),z=point.z+oz;if(Math.abs(x)>18||Math.abs(z)>18)continue;if(this.world.canOccupy(x,y,z,.28,1.7))return{x,y,z};}
    return null;
  }
  update(dt){
    for(const p of [...this.projectiles]){
      p.life+=dt;p.velocity.y-=11*dt;const delta=p.velocity.clone().multiplyScalar(dt),dist=delta.length(),dir=delta.clone().normalize(),hit=this.world.raycast(p.position,dir,Math.max(.01,dist));
      if(hit){const impact=p.position.clone().addScaledVector(dir,Math.max(0,hit.distance-.12)),spot=this.safeSpot(impact);
        if(spot){p.player.position=spot;p.player.velocity={x:0,y:0,z:0};p.player.knockback={x:0,y:1.8,z:0};p.player.takeDamage(5);this.handlers.onTeleport?.(spot);this.handlers.onNotice?.("ENDERPERLE · TELEPORT");}
        else this.handlers.onNotice?.("Teleport blockiert · kein freier Platz");this.remove(p);continue;
      }
      p.position.add(delta);p.mesh.position.copy(p.position);if(p.life>2.4||Math.abs(p.position.x)>22||Math.abs(p.position.z)>22)this.remove(p);
    }
  }
  remove(p){this.engine.scene.remove(p.mesh);p.mesh.geometry.dispose();p.mesh.material.dispose();this.projectiles=this.projectiles.filter(v=>v!==p);}
  clear(){for(const p of [...this.projectiles])this.remove(p);}
}