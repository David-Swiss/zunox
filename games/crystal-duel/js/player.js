import {clamp} from "./utils.js";
export class Player {
  constructor(camera, world) {
    this.camera=camera; this.world=world;
    this.position={x:0,y:2,z:14}; this.velocity={x:0,y:0,z:0};
    this.yaw=0; this.pitch=0; this.hp=20; this.grounded=false;
    this.keys=new Set(); this.selected=0;
    this.items=["sword","stone","wood","dark","grass","bow","axe","crystal","potion"];
    this.cooldown=0; this.touchMoveX=0; this.touchMoveY=0;
    this.stamina=100; this.dashTime=0; this.dashCooldown=0;
    this.invulnerableTime=0; this.parryTime=0; this.parryCooldown=0;
    this.dashDirection={x:0,z:-1};
    this.buildViewModel();
    this.armorPoints=20; this.armorToughness=8; this.crystals=12; this.apples=3; this.pearls=2; this.totems=1; this.absorption=0; this.regenTime=0; this.hurtCooldown=0; this.totemPopped=false; this.usingItem=null; this.knockback={x:0,y:0,z:0}; this.pearlCooldown=0;
  }
  buildViewModel(){
    const T=this.world.T,rig=new T.Group();
    const sleeve=new T.MeshStandardMaterial({color:"#365c83",roughness:.82});
    const trim=new T.MeshStandardMaterial({color:"#8bc6d8",metalness:.35,roughness:.4});
    const glove=new T.MeshStandardMaterial({color:"#172331",roughness:.72});
    for(const side of [-1,1]){
      const arm=new T.Mesh(new T.BoxGeometry(.2,.48,.22),sleeve);
      arm.position.set(side*.34,-.43,-.48);arm.rotation.z=side*-.2;rig.add(arm);
      const cuff=new T.Mesh(new T.BoxGeometry(.22,.1,.24),trim);
      cuff.position.set(side*.34,-.25,-.48);rig.add(cuff);
      const hand=new T.Mesh(new T.SphereGeometry(.105,12,10),glove);
      hand.position.set(side*.34,-.19,-.62);rig.add(hand);
    }
    this.camera.add(rig);this.viewModel=rig;
  }
  look(dx,dy,sensitivity=.002){this.yaw-=dx*sensitivity;this.pitch=clamp(this.pitch-dy*sensitivity,-1.48,1.48)}
  dash(){
    if(this.stamina<28||this.dashCooldown>0||this.dashTime>0)return false;
    const k=this.keys;
    let f=(k.has("KeyW")?1:0)-(k.has("KeyS")?1:0)+this.touchMoveY;
    let r=(k.has("KeyD")?1:0)-(k.has("KeyA")?1:0)+this.touchMoveX;
    const len=Math.hypot(f,r);
    if(len<.1){f=1;r=0}else{f/=len;r/=len}
    const sy=Math.sin(this.yaw),cy=Math.cos(this.yaw);
    this.dashDirection={x:(r*cy-f*sy),z:(r*sy-f*cy)};
    this.stamina-=28;this.dashTime=.19;this.dashCooldown=.62;this.invulnerableTime=.34;
    return true;
  }
  parry(){
    if(this.stamina<20||this.parryCooldown>0||this.parryTime>0)return false;
    this.stamina-=20;this.parryTime=.34;this.parryCooldown=.82;
    return true;
  }
  takeDamage(amount){
    if(this.invulnerableTime>0||this.hurtCooldown>0)return 0;
    const raw=Math.max(0,Number(amount)||0);if(raw<=0)return 0;this.usingItem=null;
    const armor=Math.max(0,this.armorPoints),toughness=Math.max(0,this.armorToughness);
    const reduction=Math.min(20,Math.max(armor/5,armor-raw/(2+toughness/4)))/25;
    let damage=Math.max(0,Math.ceil(raw*(1-reduction)));
    if(this.absorption>0){const used=Math.min(this.absorption,damage);this.absorption-=used;damage-=used;}
    this.hp=Math.max(0,this.hp-damage);this.hurtCooldown=.12;
    if(this.hp<=0&&this.totems>0){this.totems--;this.hp=1;this.absorption=8;this.regenTime=8;this.invulnerableTime=.8;this.totemPopped=true;}
    return damage;
  }
  beginConsume(kind="apple"){
    if(this.usingItem||this.hp>=20||kind!=="apple"||this.apples<=0)return false;
    this.usingItem={kind,time:1.6,total:1.6};return true;
  }
  finishConsume(){
    if(!this.usingItem)return;const kind=this.usingItem.kind;this.usingItem=null;
    if(kind==="apple"){this.apples--;this.hp=Math.min(20,this.hp+8);this.absorption=Math.min(8,this.absorption+4);this.regenTime=Math.max(this.regenTime,5);}
  }
  resetCombatLoadout(){this.hp=20;this.armorPoints=20;this.armorToughness=8;this.crystals=12;this.apples=3;this.pearls=2;this.totems=1;this.absorption=0;this.regenTime=0;this.hurtCooldown=0;this.totemPopped=false;this.usingItem=null;this.knockback={x:0,y:0,z:0};this.pearlCooldown=0;this.velocity={x:0,y:0,z:0};this.grounded=false;this.stamina=100;this.dashTime=0;this.dashCooldown=0;this.parryTime=0;this.parryCooldown=0;this.invulnerableTime=0;this.cooldown=0;}
  update(dt){
    const k=this.keys;
    this.dashTime=Math.max(0,this.dashTime-dt);
    this.dashCooldown=Math.max(0,this.dashCooldown-dt);
    this.invulnerableTime=Math.max(0,this.invulnerableTime-dt);
    this.parryTime=Math.max(0,this.parryTime-dt);
    this.parryCooldown=Math.max(0,this.parryCooldown-dt);
    this.stamina=Math.min(100,this.stamina+(this.dashTime>0?0:17)*dt);
    this.pearlCooldown=Math.max(0,this.pearlCooldown-dt);
    if(this.usingItem){this.usingItem.time-=dt;if(this.usingItem.time<=0)this.finishConsume();}
    this.knockback.x*=Math.exp(-7*dt);this.knockback.z*=Math.exp(-7*dt);
    this.hurtCooldown=Math.max(0,this.hurtCooldown-dt);
    if(this.regenTime>0){this.regenTime=Math.max(0,this.regenTime-dt);this.hp=Math.min(20,this.hp+dt*1.1);}
    const sprint=k.has("ShiftLeft")||k.has("ShiftRight"),sneak=k.has("ControlLeft")||k.has("ControlRight");
    const speed=this.usingItem?(sneak?1.2:2.2):(sneak?2.1:sprint?6.2:4.4);
    const f=(k.has("KeyW")?1:0)-(k.has("KeyS")?1:0)+this.touchMoveY;
    const r=(k.has("KeyD")?1:0)-(k.has("KeyA")?1:0)+this.touchMoveX;
    const len=Math.hypot(f,r)||1,sy=Math.sin(this.yaw),cy=Math.cos(this.yaw);
    if(this.dashTime>0){
      this.velocity.x=this.dashDirection.x*12;
      this.velocity.z=this.dashDirection.z*12;
    }else{
      this.velocity.x=((r*cy-f*sy)/len)*speed+this.knockback.x;
      this.velocity.z=((r*sy-f*cy)/len)*speed+this.knockback.z;
    }
    this.velocity.y+=this.knockback.y;this.knockback.y=0;this.velocity.y-=19*dt;
    if(k.has("Space")&&this.grounded){this.velocity.y=7.2;this.grounded=false;k.delete("Space")}
    const nx=this.position.x+this.velocity.x*dt,nz=this.position.z+this.velocity.z*dt,ny=this.position.y+this.velocity.y*dt;
    if(this.world.canOccupy(nx,this.position.y,nz)){this.position.x=nx;this.position.z=nz}else{this.velocity.x=0;this.velocity.z=0;this.dashTime=0}
    if(this.world.canOccupy(this.position.x,ny,this.position.z)){this.position.y=ny;this.grounded=false}else{if(this.velocity.y<0)this.grounded=true;this.velocity.y=0}
    if(this.position.y< -8){this.position={x:0,y:3,z:14};this.velocity={x:0,y:0,z:0};this.hp=Math.max(1,this.hp-4)}
    this.camera.position.set(this.position.x,this.position.y+1.55,this.position.z);
    this.camera.rotation.order="YXZ";this.camera.rotation.set(this.pitch,this.yaw,0);
  }
}