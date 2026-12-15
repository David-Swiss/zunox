import { Chess } from 'https://cdn.jsdelivr.net/npm/chess.js@1.4.0/+esm';

const BUILD='2026-12-15-stats-immediate-save-1';
let stopped=true, paused=false, stats=null, trainRequestId=0;
const pendingTraining=new Map();
const settings={moveDelay:75,maxPlies:84};
const INPUTS=773, HIDDEN=24, LR=0.00035, GAMMA=0.985, EXPLORATION=0.08, SEARCH_WIDTH=6, OPPONENT_DEPTH=2, OPPONENT_NODE_LIMIT=1400;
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
// Engine A: the user's own learned neural model, playing White.
function chooseMoveAI(chess,brain){
  const moves=chess.moves({verbose:true});if(!moves.length)return null;
  if(Math.random()<EXPLORATION)return moves[Math.floor(Math.random()*moves.length)];
  const aiMaximizes=chess.turn()==='w';
  const ordered=moves.map(m=>({m,score:scoreAfter(chess,m,brain)}));
  ordered.sort((a,b)=>aiMaximizes?b.score-a.score:a.score-b.score);
  const candidates=ordered.slice(0,Math.min(SEARCH_WIDTH,ordered.length));
  let best=aiMaximizes?-Infinity:Infinity,choices=[];
  for(const candidate of candidates){
    chess.move({from:candidate.m.from,to:candidate.m.to,promotion:candidate.m.promotion||'q'});
    let replyScore;
    if(chess.isGameOver())replyScore=terminalReward(chess)??0;
    else{
      const replies=chess.moves({verbose:true}).map(m=>({m,score:scoreAfter(chess,m,brain)}));
      replies.sort((a,b)=>aiMaximizes?a.score-b.score:b.score-a.score);
      replyScore=replies.length?replies[0].score:value(chess,brain);
    }
    chess.undo();
    if((aiMaximizes&&replyScore>best)||(!aiMaximizes&&replyScore<best)){best=replyScore;choices=[candidate.m];}
    else if(Math.abs(replyScore-best)<1e-8)choices.push(candidate.m);
  }
  return choices[Math.floor(Math.random()*choices.length)]||candidates[0]?.m||moves[0];
}
const PIECE_VALUE={p:100,n:320,b:335,r:500,q:900,k:20000};
function evaluateOpponent(chess){
  if(chess.isCheckmate())return chess.turn()==='w'?-100000:100000;
  if(chess.isDraw())return 0;
  const board=chess.board();let score=0, bishops={w:0,b:0};
  for(let r=0;r<8;r++)for(let c=0;c<8;c++){
    const p=board[r][c];if(!p)continue;
    const sign=p.color==='w'?1:-1, type=p.type;
    let v=PIECE_VALUE[type]||0;
    const center=7-(Math.abs(3.5-r)+Math.abs(3.5-c));
    if(type==='n'||type==='b')v+=center*9;
    if(type==='q')v+=center*2;
    if(type==='p')v+=(p.color==='w'?(6-r):(r-1))*7+(c>0&&c<7?4:0);
    if(type==='r'&&(p.color==='w'?r===1:r===6))v+=18;
    if(type==='b')bishops[p.color]++;
    score+=sign*v;
  }
  if(bishops.w>=2)score+=28;
  if(bishops.b>=2)score-=28;
  return score;
}
function moveOrderScore(m){
  return (m.captured?(PIECE_VALUE[m.captured]||0)*10-(PIECE_VALUE[m.piece]||0):0)+(m.promotion?8000:0);
}
function chooseStrongOpponent(chess){
  const moves=chess.moves({verbose:true});if(!moves.length)return null;
  let nodes=0;
  const ordered=(list)=>list.sort((a,b)=>moveOrderScore(b)-moveOrderScore(a));
  function search(depth,alpha,beta){
    nodes++;
    if(chess.isGameOver())return evaluateOpponent(chess);
    if(depth===0||nodes>=OPPONENT_NODE_LIMIT)return evaluateOpponent(chess);
    const maximizing=chess.turn()==='w';
    const options=ordered(chess.moves({verbose:true}));
    if(maximizing){
      let best=-Infinity;
      for(const m of options){
        chess.move({from:m.from,to:m.to,promotion:m.promotion||'q'});
        const score=search(depth-1,alpha,beta);chess.undo();
        best=Math.max(best,score);alpha=Math.max(alpha,best);
        if(beta<=alpha||nodes>=OPPONENT_NODE_LIMIT)break;
      }
      return best;
    }else{
      let best=Infinity;
      for(const m of options){
        chess.move({from:m.from,to:m.to,promotion:m.promotion||'q'});
        const score=search(depth-1,alpha,beta);chess.undo();
        best=Math.min(best,score);beta=Math.min(beta,best);
        if(beta<=alpha||nodes>=OPPONENT_NODE_LIMIT)break;
      }
      return best;
    }
  }
  const maximizing=chess.turn()==='w';let best=maximizing?-Infinity:Infinity,choices=[];
  for(const m of ordered(moves)){
    chess.move({from:m.from,to:m.to,promotion:m.promotion||'q'});
    const score=search(OPPONENT_DEPTH-1,-Infinity,Infinity);chess.undo();
    if((maximizing&&score>best)||(!maximizing&&score<best)){best=score;choices=[m];}
    else if(score===best)choices.push(m);
    if(nodes>=OPPONENT_NODE_LIMIT)break;
  }
  return choices[Math.floor(Math.random()*choices.length)]||moves[0];
}
function requestSharedTraining(states,target){return new Promise(resolve=>{const requestId=++trainRequestId;pendingTraining.set(requestId,resolve);postMessage({type:'train-request',requestId,states,target});});}
function terminalReward(game){
  if(!game.isGameOver())return null;
  if(game.isDraw())return 0;
  return game.turn()==='w'?-1:1;
}
let playGame=null,playColor='w',playPlies=0;
function emitPlayMove(engine,move){playPlies++;postMessage({type:'play-move',fen:playGame.fen(),from:move.from,to:move.to,san:move.san,turn:playGame.turn(),plies:playPlies,engine});}
async function makePlayAIMove(){if(!playGame||playGame.isGameOver())return;await wait(1000);if(!playGame||playGame.isGameOver())return;const m=chooseMoveAI(playGame,stats.brain);if(!m)return;const played=playGame.move({from:m.from,to:m.to,promotion:m.promotion||'q'});emitPlayMove('A',played);if(playGame.isGameOver())postMessage({type:'play-over',fen:playGame.fen(),message:playGame.isCheckmate()?'Schachmatt! '+(playGame.turn()==='w'?'Schwarz':'Weiss')+' gewinnt.':'Remis.'});}
async function loop(){
  postMessage({type:'ready',message:'Engine A: lernendes neuronales Modell · Engine B: eigener Alpha-Beta-Gegner · Suchtiefe '+OPPONENT_DEPTH+' · Build '+BUILD+'. Kein Stockfish.'});
  while(!stopped){
    if(paused){await wait(200);continue;}
    try{
      const game=new Chess();let plies=0;const trainingStates=[];const aiColor=Math.random()<0.5?'w':'b';postMessage({type:'game-start',aiColor});
      while(!game.isGameOver()&&plies<settings.maxPlies&&!stopped){
        if(paused){await wait(200);continue;}
        const isAI=game.turn()===aiColor;
        const before=isAI?encode(game):null;
        if(isAI)trainingStates.push(before);
        const move=isAI?chooseMoveAI(game,stats.brain):chooseStrongOpponent(game);
        if(!move)break;
        const played=game.move({from:move.from,to:move.to,promotion:move.promotion||'q'});
        plies++;
        const reward=terminalReward(game);
        postMessage({type:'move',fen:game.fen(),from:played.from,to:played.to,san:played.san,turn:game.turn(),plies,engine:isAI?'A':'B'});
        await wait(settings.moveDelay);
      }
      if(stopped)break;
      const reward=terminalReward(game);
      const aiReward=reward===null?0:(aiColor==='w'?reward:-reward);
      const outcome=aiReward>0?'win':aiReward<0?'loss':'draw';
      const finalTarget=reward===null?0:(aiColor==='w'?reward:-reward);
      // Ergebnisse sofort melden und speichern, bevor die gemeinsame Modell-Synchronisierung wartet.
      stats.games++;
      stats[outcome==='win'?'wins':outcome==='loss'?'losses':'draws']++;
      postMessage({type:'progress',stats:{games:stats.games,wins:stats.wins,draws:stats.draws,losses:stats.losses},brain:stats.brain,fen:game.fen(),plies,summary:'[PARTIE '+stats.games+'] Engine A '+outcome.toUpperCase()+' · spielte '+(aiColor==='w'?'Weiss':'Schwarz')+' · '+plies+' Halbzüge · Ergebnis gespeichert; Modell-Sync läuft.'});
      await requestSharedTraining(trainingStates,finalTarget);
      postMessage({type:'checkpoint',brain:stats.brain});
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
  }else if(d.type==='play-start'){if(!stats)stats={games:0,wins:0,draws:0,losses:0,brain:normalizeBrain(d.brain)};else if(d.brain)stats.brain=normalizeBrain(d.brain);playGame=new Chess();playPlies=0;playColor=Math.random()<0.5?'w':'b';postMessage({type:'play-started',playerColor:playColor,fen:playGame.fen()});if(playColor==='b')makePlayAIMove();
  }else if(d.type==='human-move'){if(!playGame||playGame.isGameOver()||playGame.turn()!==playColor)return;try{const move=playGame.move({from:d.from,to:d.to,promotion:'q'});if(!move)throw new Error('Dieser Zug ist nicht erlaubt.');emitPlayMove('H',move);if(playGame.isGameOver()){postMessage({type:'play-over',fen:playGame.fen(),message:playGame.isCheckmate()?'Schachmatt! Du hast gewonnen.':'Remis.'});return;}makePlayAIMove();}catch(err){postMessage({type:'play-error',message:'Ungültiger Zug. Bitte wähle eine legale Bewegung.'});}
  }else if(d.type==='play-stop'){playGame=null;
  }else if(d.type==='train-now'){if(stats&&Array.isArray(d.states)){stats.brain=normalizeBrain(d.brain);for(let i=0;i<d.states.length;i++)learn(d.states[i],d.target*Math.pow(GAMMA,d.states.length-1-i),stats.brain);postMessage({type:'train-complete',requestId:d.requestId,brain:stats.brain});const done=pendingTraining.get(d.requestId);if(done){pendingTraining.delete(d.requestId);done(true);}}}
  else if(d.type==='sync'){if(stats&&d.brain)stats.brain=normalizeBrain(d.brain);if(stats&&d.stats)Object.assign(stats,d.stats);}
  else if(d.type==='pause')paused=true;
  else if(d.type==='resume')paused=false;
  else if(d.type==='stop')stopped=true;
};
