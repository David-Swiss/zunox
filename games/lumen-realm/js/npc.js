export const NPCS=[
{id:"mira",name:"Mira",role:"Lichtwächterin",x:548,y:328,color:"#d6a7d8",text:"Die Leuchtsteine halten unser Land am Leben. Ohne sie verblasst das Licht."},
{id:"bram",name:"Bram",role:"Wegfinder",x:414,y:420,color:"#d6b078",text:"Die alten Wege sind gefährlich. Folge den grünen Wegmarken und bleib aufmerksam."},
{id:"lio",name:"Lio",role:"Händler",x:660,y:420,color:"#8fc7d6",text:"Willkommen! Ich tausche Münzen gegen nützliche Dinge."}
];
export function nearestNpc(x,y,maxDistance=54){let best=null,distance=maxDistance;for(const npc of NPCS){const d=Math.hypot(npc.x-x,npc.y-y);if(d<distance){best=npc;distance=d}}return best}
export function drawVillage(c,camera){c.save();const x=v=>v-camera.x,y=v=>v-camera.y;
const hut=(hx,hy,w,h,roof)=>{c.fillStyle="#79553a";c.fillRect(x(hx),y(hy),w,h);c.fillStyle="#4a3429";c.beginPath();c.moveTo(x(hx-8),y(hy+8));c.lineTo(x(hx+w/2),y(hy-28));c.lineTo(x(hx+w+8),y(hy+8));c.closePath();c.fill();c.fillStyle="#b9854d";c.fillRect(x(hx+w*.42),y(hy+h-34),w*.18,34);c.fillStyle="#f0cf83";c.fillRect(x(hx+12),y(hy+18),17,15);c.fillStyle=roof;c.fillRect(x(hx+4),y(hy+h-5),w-8,5)};
hut(365,250,88,76,"#5a4232");hut(560,250,96,80,"#526346");hut(540,390,94,72,"#594b37");
c.fillStyle="#bda06b";c.fillRect(x(450),y(350),110,18);c.fillStyle="#d4bd86";c.fillRect(x(470),y(358),75,5);
for(const npc of NPCS){const nx=x(npc.x),ny=y(npc.y),mira=npc.id==="mira",bram=npc.id==="bram";
c.fillStyle="#17251f88";c.beginPath();c.ellipse(nx,ny+18,14,5,0,0,Math.PI*2);c.fill();
c.fillStyle=mira?"#563e72":bram?"#77533a":"#315c70";c.beginPath();c.moveTo(nx-10,ny-3);c.lineTo(nx-13,ny+15);c.lineTo(nx+13,ny+15);c.lineTo(nx+10,ny-3);c.closePath();c.fill();
c.fillStyle=npc.color;c.fillRect(nx-8,ny-3,16,15);c.fillStyle="#e0bd7c";c.fillRect(nx-8,ny+9,16,3);
c.fillStyle="#e6b98a";c.beginPath();c.arc(nx,ny-10,8,0,Math.PI*2);c.fill();
c.fillStyle=mira?"#d9c8e8":bram?"#49372c":"#6b4c36";c.beginPath();c.arc(nx,ny-12,9,Math.PI,Math.PI*2);c.lineTo(nx+8,ny-7);c.lineTo(nx-8,ny-7);c.closePath();c.fill();
if(mira){c.fillStyle="#f3d889";c.beginPath();c.arc(nx,ny-2,3,0,Math.PI*2);c.fill();c.strokeStyle="#b9a4ed";c.lineWidth=2;c.beginPath();c.moveTo(nx+12,ny+12);c.lineTo(nx+15,ny-14);c.stroke();c.fillStyle="#c8f4ff";c.beginPath();c.arc(nx+15,ny-16,3,0,Math.PI*2);c.fill();}
else if(bram){c.fillStyle="#8b5b37";c.fillRect(nx-11,ny-16,22,4);c.fillStyle="#d2b27c";c.fillRect(nx-10,ny-18,20,3);c.strokeStyle="#8b633f";c.lineWidth=3;c.beginPath();c.moveTo(nx+12,ny+12);c.lineTo(nx+15,ny-12);c.stroke();}
else{c.fillStyle="#c9d9e1";c.fillRect(nx-5,ny-18,10,4);c.fillStyle="#6f9a8d";c.fillRect(nx+7,ny-1,7,10);c.fillStyle="#e2c477";c.beginPath();c.arc(nx+10,ny+2,2,0,Math.PI*2);c.fill();}
c.fillStyle="#292a2a";c.fillRect(nx-4,ny-11,2,2);c.fillRect(nx+3,ny-11,2,2);
c.fillStyle="#fff4c4";c.font="bold 11px system-ui";c.textAlign="center";c.fillText(npc.name,nx,ny-27)}
}