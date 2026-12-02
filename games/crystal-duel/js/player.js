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
  update(dt){
    const k=this.keys;
    this.dashTime=Math.max(0,this.dashTime-dt);
    this.dashCooldown=Math.max(0,this.dashCooldown-dt);
    this.invulnerableTime=Math.max(0,this.invulnerableTime-dt);
    this.parryTime=Math.max(0,this.parryTime-dt);
    this.parryCooldown=Math.max(0,this.parryCooldown-dt);
    this.stamina=Math.min(100,this.stamina+(this.dashTime>0?0:17)*dt);
    const sprint=k.has("ShiftLeft")||k.has("ShiftRight"),sneak=k.has("ControlLeft")||k.has("ControlRight");
    const speed=sneak?2.1:sprint?7:4.4;
    const f=(k.has("KeyW")?1:0)-(k.has("KeyS")?1:0)+this.touchMoveY;
    const r=(k.has("KeyD")?1:0)-(k.has("KeyA")?1:0)+this.touchMoveX;
    const len=Math.hypot(f,r)||1,sy=Math.sin(this.yaw),cy=Math.cos(this.yaw);
    if(this.dashTime>0){
      this.velocity.x=this.dashDirection.x*12;
      this.velocity.z=this.dashDirection.z*12;
    }else{
      this.velocity.x=((r*cy-f*sy)/len)*speed;
      this.velocity.z=((r*sy-f*cy)/len)*speed;
    }
    this.velocity.y-=19*dt;
    if(k.has("Space")&&this.grounded){this.velocity.y=7.2;this.grounded=false;k.delete("Space")}
    const nx=this.position.x+this.velocity.x*dt,nz=this.position.z+this.velocity.z*dt,ny=this.position.y+this.velocity.y*dt;
    if(this.world.canOccupy(nx,this.position.y,nz)){this.position.x=nx;this.position.z=nz}else{this.velocity.x=0;this.velocity.z=0;this.dashTime=0}
    if(this.world.canOccupy(this.position.x,ny,this.position.z)){this.position.y=ny;this.grounded=false}else{if(this.velocity.y<0)this.grounded=true;this.velocity.y=0}
    if(this.position.y< -8){this.position={x:0,y:3,z:14};this.velocity={x:0,y:0,z:0};this.hp=Math.max(1,this.hp-4)}
    this.camera.position.set(this.position.x,this.position.y+1.55,this.position.z);
    this.camera.rotation.order="YXZ";this.camera.rotation.set(this.pitch,this.yaw,0);
  }
}