import { Chess } from 'https://cdn.jsdelivr.net/npm/chess.js@1.4.0/+esm';
let stopped=true,paused=false,stats=null,settings={moveDelay:260,maxPlies:100,depth:1};
const defaults={material:100,center:18,mobility:8,king:14};
const values={p:100,n:320,b:335,r:500,q:900,k:0};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function evaluate(chess,w,side){let score=0;const board=chess.board();let mobility=0,center=0,kingSafety=0;
for(let r=0;r<8;r++)for(let c=0;c<8;c++){const p=board[r][c];if(!p)continue;const sign=p.color==='w'?1:-1;score+=sign*(values[p.type]||0)*w.material/100;
const dist=Math.abs(3.5-r)+Math.abs(3.5-c);if(p.type!=='k')center+=sign*(7-dist)*2;
if(p.type==='k'&&(r===0||r===7))kingSafety+=sign*2;}
const turn=chess.turn();mobility=chess.moves().length*(turn==='w'?1:-1);
score+=center*w.center/18+mobility*w.mobility/8+kingSafety*w.king/14;
return side==='w'?score:-score;}
function minimax(chess,depth,alpha,beta,side,w){if(chess.isCheckmate())return -100000-depth;if(chess.isDraw()||chess.isStalemate()||chess.isThreefoldRepetition())return 0;if(depth===0)return evaluate(chess,w,side);
const moves=chess.moves({verbose:true});if(!moves.length)return evaluate(chess,w,side);
let best=-Infinity;for(const m of moves){chess.move({from:m.from,to:m.to,promotion:m.promotion||'q'});const val=-minimax(chess,depth-1,-beta,-alpha,side==='w'?'b':'w',w);chess.undo();if(val>best)best=val;if(val>alpha)alpha=val;if(alpha>=beta)break;}return best;}
function choose(chess,w,depth,noise=0){const side=chess.turn(),moves=chess.moves({verbose:true});let best=-Infinity,choices=[];for(const m of moves){chess.move({from:m.from,to:m.to,promotion:m.promotion||'q'});let score=-minimax(chess,depth-1,-Infinity,Infinity,side==='w'?'b':'w',w);chess.undo();score+=(Math.random()-.5)*noise;if(score>best){best=score;choices=[m];}else if(score===best)choices.push(m);}return choices[Math.floor(Math.random()*choices.length)]||moves[Math.floor(Math.random()*moves.length)];}
function randomOpening(chess){const n=2+Math.floor(Math.random()*9);for(let i=0;i<n&&!chess.isGameOver();i++){const moves=chess.moves({verbose:true});if(!moves.length)break;const m=moves[Math.floor(Math.random()*moves.length)];chess.move({from:m.from,to:m.to,promotion:m.promotion||'q'});}}
function updateWeights(w,result){const rate=.025;const direction=result==='win'?1:result==='loss'?-1:0;w.material=clamp(w.material+direction*rate,85,115);w.center=clamp(w.center+direction*(Math.random()-.35)*rate*3,8,35);w.mobility=clamp(w.mobility+direction*(Math.random()-.35)*rate*2,3,18);w.king=clamp(w.king+direction*(Math.random()-.35)*rate*2,5,25);return w;}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function loop(){postMessage({type:'ready',message:'Selbst entwickelte Engine gestartet.'});while(!stopped){if(paused){await wait(200);continue;}try{const game=new Chess();randomOpening(game);let plies=0;while(!game.isGameOver()&&plies<settings.maxPlies&&!stopped&&!paused){const learner=game.turn()==='w';const move=choose(game,learner?stats.weights:defaults,settings.depth,learner?6:65);if(!move)break;const played=game.move({from:move.from,to:move.to,promotion:move.promotion||'q'});plies++;postMessage({type:'move',fen:game.fen(),from:played.from,to:played.to,san:played.san,turn:game.turn(),plies});await wait(settings.moveDelay);}if(stopped)break;if(paused)continue;
let outcome=game.isDraw()||!game.isGameOver()?'draw':game.turn()==='w'?'loss':'win';
stats.games++;stats[outcome==='win'?'wins':outcome==='loss'?'losses':'draws']++;stats.weights=updateWeights(stats.weights,outcome);
postMessage({type:'progress',stats:{games:stats.games,wins:stats.wins,draws:stats.draws,losses:stats.losses},weights:stats.weights,fen:game.fen(),summary:'[PARTIE '+stats.games+'] '+outcome.toUpperCase()+' · '+plies+' Halbzüge · Parameter angepasst.'});
await wait(10);
}catch(e){postMessage({type:'error',message:e.message});paused=true;}}}
onmessage=e=>{const d=e.data;if(d.type==='start'){settings={...settings,...(d.settings||{})};stats=d.stats||{games:0,wins:0,draws:0,losses:0,weights:{...defaults}};stats.weights={...defaults,...stats.weights};stopped=false;paused=false;loop();}else if(d.type==='pause')paused=true;else if(d.type==='resume')paused=false;else if(d.type==='stop')stopped=true;};
