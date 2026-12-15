import { Chess } from 'https://cdn.jsdelivr.net/npm/chess.js@1.4.0/+esm';

const BUILD='2026-12-15-player-labels-search-3';
let stopped=true, paused=false, stats=null;
const settings={moveDelay:260,maxPlies:100};
const INPUTS=773, HIDDEN=24, LR=0.00035, GAMMA=0.985, EXPLORATION=0.08, SEARCH_WIDTH=12;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const wait=ms=>new Promise(r=>setTimeout(r,ms));

function newBrain(){
  const scale=Math.sqrt(2/(INPUTS+HIDDEN));
  return {
    w1:Array.from({length:INPUTS*HIDDEN},()=>((Math.random()*2)-1)*scale),
    b1:Array(HIDDEN).fill(0),
    w2:Array.from({length:HIDDEN},()=>((Math.random()*2)-1)*0.08),
    b2:0
  };
}
function normalizeBrain(raw){
  if(!raw||!Array.isArray(raw.w1)||raw.w1.length!==INPUTS*HIDDEN||!Array.isArray(raw.b1)||raw.b1.length!==HIDDEN||!Array.isArray(raw.w2)||raw.w2.length!==HIDDEN)return newBrain();
  return {w1:raw.w1,b1:raw.b1,w2:raw.w2,b2:Number(raw.b2)||0};
}
function encode(chess){
  const x=new Array(INPUTS).fill(0), board=chess.board();
  const types={p:0,n:1,b:2,r:3,q:4,k:5};
  for(let r=0;r<8;r++)for(let c=0;c<8;c++){
    const p=board[r][c];if(!p)continue;
    const plane=types[p.type]+(p.color==='b'?6:0);
    x[plane*64+r*8+c]=1;
  }
  x[768]=chess.turn()==='w'?1:-1;
  const rights=chess.fen().split(' ')[2];
  x[769]=rights.includes('K')?1:0;x[770]=rights.includes('Q')?1:0;
  x[771]=rights.includes('k')?1:0;x[772]=rights.includes('q')?1:0;
  return x;
}
function forward(x,brain){
  const h=new Array(HIDDEN);
  for(let j=0;j<HIDDEN;j++){
    let z=brain.b1[j],base=j;
    for(let i=0;i<INPUTS;i++)z+=x[i]*brain.w1[i*HIDDEN+base];
    h[j]=Math.tanh(z);
  }
  let y=brain.b2;
  for(let j=0;j<HIDDEN;j++)y+=h[j]*brain.w2[j];
  return {value:Math.tanh(y),h};
}
function value(chess,brain){return forward(encode(chess),brain).value;}
function learn(x,target,brain){
  const {value:pred,h}=forward(x,brain);
  const delta=clamp(target-pred,-1,1)*(1-pred*pred);
  const oldW2=brain.w2.slice();
  for(let j=0;j<HIDDEN;j++){
    const dh=delta*oldW2[j]*(1-h[j]*h[j]);
    brain.w2[j]=clamp(brain.w2[j]+LR*delta*h[j],-2,2);
    brain.b1[j]=clamp(brain.b1[j]+LR*dh,-2,2);
    if(dh!==0){const off=j;for(let i=0;i<INPUTS;i++)brain.w1[i*HIDDEN+off]=clamp(brain.w1[i*HIDDEN+off]+LR*dh*x[i],-1,1);}
  }
  brain.b2=clamp(brain.b2+LR*delta,-2,2);
}
function scoreAfter(chess,m,brain){
  chess.move({from:m.from,to:m.to,promotion:m.promotion||'q'});
  const score=terminalReward(chess)??value(chess,brain);
  chess.undo();
  return score;
}
function chooseMove(chess,brain){
  const moves=chess.moves({verbose:true});if(!moves.length)return null;
  if(Math.random()<EXPLORATION)return moves[Math.floor(Math.random()*moves.length)];
  const maximizing=chess.turn()==='w';
  const ordered=moves.map(m=>({m,score:scoreAfter(chess,m,brain)}));
  ordered.sort((a,b)=>maximizing?b.score-a.score:a.score-b.score);
  const candidates=ordered.slice(0,Math.min(SEARCH_WIDTH,ordered.length));
  let best=maximizing?-Infinity:Infinity,choices=[];
  for(const candidate of candidates){
    chess.move({from:candidate.m.from,to:candidate.m.to,promotion:candidate.m.promotion||'q'});
    let replyScore;
    if(chess.isGameOver())replyScore=terminalReward(chess)??0;
    else{
      const replies=chess.moves({verbose:true}).map(m=>({m,score:scoreAfter(chess,m,brain)}));
      replies.sort((a,b)=>maximizing?a.score-b.score:b.score-a.score);
      replyScore=replies.length?replies.slice(0,SEARCH_WIDTH)[0].score:value(chess,brain);
    }
    chess.undo();
    if((maximizing&&replyScore>best)||(!maximizing&&replyScore<best)){best=replyScore;choices=[candidate.m];}
    else if(Math.abs(replyScore-best)<1e-8)choices.push(candidate.m);
  }
  return choices[Math.floor(Math.random()*choices.length)]||candidates[0]?.m||moves[0];
}
function terminalReward(game){
  if(!game.isGameOver())return null;
  if(game.isDraw())return 0;
  return game.turn()==='w'?-1:1;
}
async function loop(){
  postMessage({type:'ready',message:'Neurales Lernmodell bereit · Build '+BUILD+' · 773 Eingabewerte · 24 Neuronen · Start ohne Eröffnungswissen.'});
  while(!stopped){
    if(paused){await wait(200);continue;}
    try{
      const game=new Chess();let plies=0;
      while(!game.isGameOver()&&plies<settings.maxPlies&&!stopped){
        if(paused){await wait(200);continue;}
        const before=encode(game);
        const move=chooseMove(game,stats.brain);
        if(!move)break;
        const played=game.move({from:move.from,to:move.to,promotion:move.promotion||'q'});
        plies++;
        const reward=terminalReward(game);
        const nextValue=reward===null?GAMMA*value(game,stats.brain):reward;
        learn(before,nextValue,stats.brain);
        postMessage({type:'move',fen:game.fen(),from:played.from,to:played.to,san:played.san,turn:game.turn(),plies});
        if(plies%8===0)postMessage({type:'checkpoint',brain:stats.brain});
        await wait(settings.moveDelay);
      }
      if(stopped)break;
      const reward=terminalReward(game);
      const outcome=reward===null?'draw':reward>0?'win':reward<0?'loss':'draw';
      stats.games++;
      stats[outcome==='win'?'wins':outcome==='loss'?'losses':'draws']++;
      postMessage({type:'progress',stats:{games:stats.games,wins:stats.wins,draws:stats.draws,losses:stats.losses},brain:stats.brain,fen:game.fen(),plies,summary:'[PARTIE '+stats.games+'] '+outcome.toUpperCase()+' · '+plies+' Halbzüge · neuronale Gewichte per TD-Lernen aktualisiert.'});
      await wait(20);
    }catch(e){postMessage({type:'error',message:e.message});paused=true;}
  }
}
onmessage=e=>{
  const d=e.data;
  if(d.type==='start'){
    Object.assign(settings,d.settings||{});
    stats=d.stats||{games:0,wins:0,draws:0,losses:0};
    stats={...stats,brain:normalizeBrain(stats.brain)};
    stopped=false;paused=false;loop();
  }else if(d.type==='pause')paused=true;
  else if(d.type==='resume')paused=false;
  else if(d.type==='stop')stopped=true;
};
