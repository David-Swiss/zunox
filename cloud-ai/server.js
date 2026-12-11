"use strict";
const http = require("node:http");
const zlib = require("node:zlib");
const { promisify } = require("node:util");
const gzip = promisify(zlib.gzip), gunzip = promisify(zlib.gunzip);
const SUPABASE_URL = (process.env.SUPABASE_URL || "").replace(/\/$/, "");
const SUPABASE_PUBLISHABLE_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || "";
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const ADMIN_USER_ID = process.env.ADMIN_USER_ID || "882282c8-df8a-4015-b901-f5ac3f3353b1";
const BUCKET = "closed-model-backups";
const MODEL_PATH = "training-models/nano-v2-ordered.json.gz";
const PORT = Number(process.env.PORT || 10000);
const ORIGIN = "https://david-swiss.github.io";

class ZunoxNanoV2 {
 static FORMAT="ZunoxNanoV2Ordered";
 static CONFIG=Object.freeze({version:3,embedding:128,hidden:256,context:32,chunks:8,chunkSize:4,maxVocab:2048,padId:0});
 constructor(vocab,seed=73421){
  const C=ZunoxNanoV2.CONFIG;
  if(!Array.isArray(vocab)||vocab.length<4||vocab.length>C.maxVocab||new Set(vocab).size!==vocab.length)throw new Error("Nano V2: ungültiges Vokabular");
  this.vocab=vocab.slice();this.vocabMap=new Map(this.vocab.map((t,i)=>[t,i]));
  const V=vocab.length,E=C.embedding,H=C.hidden;let s=seed>>>0;
  const rand=()=>{s=(1664525*s+1013904223)>>>0;return (s/4294967296*2-1);};
  const init=(n,scale)=>Float32Array.from({length:n},()=>rand()*scale);
  this.E=init(V*E,0.035);this.P=init(C.context*E,0.02);
  this.W1=init(E*C.chunks*H,Math.sqrt(6/(E*C.chunks+H)));this.b1=new Float32Array(H);
  this.W2=init(H*V,Math.sqrt(6/(H+V)));this.b2=new Float32Array(V);
  this.steps=0;this.examples=0;
 }
 _context(ids){
  const C=ZunoxNanoV2.CONFIG,V=this.vocab.length,E=C.embedding;
  if(!Array.isArray(ids)||ids.length<1||ids.length>C.context)throw new Error("Nano V2: Kontext muss 1 bis 32 Tokens enthalten");
  const padded=Array(C.context).fill(C.padId),offset=C.context-ids.length;
  ids.forEach((id,i)=>{if(!Number.isInteger(id)||id<0||id>=V)throw new Error("Nano V2: Token-ID ungültig");padded[offset+i]=id;});
  const x=new Float32Array(C.chunks*E),groupScale=1/C.chunkSize;
  for(let g=0;g<C.chunks;g++)for(let j=0;j<C.chunkSize;j++){
   const p=g*C.chunkSize+j,id=padded[p],eb=id*E,pb=p*E,xb=g*E;
   for(let k=0;k<E;k++)x[xb+k]+=(this.E[eb+k]+this.P[pb+k])*groupScale;
  }
  return {padded,x};
 }
 _forward(ids){
  const C=ZunoxNanoV2.CONFIG,V=this.vocab.length,E=C.embedding,H=C.hidden,I=C.chunks*E;
  const {padded,x}=this._context(ids),h=new Float32Array(H);
  for(let j=0;j<H;j++){let z=this.b1[j];for(let k=0;k<I;k++)z+=x[k]*this.W1[k*H+j];h[j]=Math.tanh(z);}
  const logits=new Float32Array(V);let max=-Infinity;
  for(let v=0;v<V;v++){let z=this.b2[v];for(let j=0;j<H;j++)z+=h[j]*this.W2[j*V+v];logits[v]=z;if(z>max)max=z;}
  const probs=new Float32Array(V);let sum=0;
  for(let v=0;v<V;v++){const q=Math.exp(Math.max(-40,logits[v]-max));probs[v]=q;sum+=q;}
  for(let v=0;v<V;v++)probs[v]/=sum;
  return {padded,x,h,probs};
 }
 predict(ids){const p=this._forward(ids).probs;let best=0;for(let i=1;i<p.length;i++)if(p[i]>p[best])best=i;return {token:this.vocab[best],id:best,confidence:p[best]};}
 loss(ids,target){if(!Number.isInteger(target)||target<0||target>=this.vocab.length)throw new Error("Nano V2: Ziel-Token ungültig");return -Math.log(Math.max(1e-9,this._forward(ids).probs[target]));}
 trainExample(ids,target,learningRate=0.003){
  const C=ZunoxNanoV2.CONFIG,V=this.vocab.length,E=C.embedding,H=C.hidden,I=C.chunks*E;
  if(!Number.isFinite(learningRate)||learningRate<=0||learningRate>0.1)throw new Error("Nano V2: Lernrate ungültig");
  if(!Number.isInteger(target)||target<0||target>=V)throw new Error("Nano V2: Ziel-Token ungültig");
  const f=this._forward(ids),dlog=f.probs;const loss=-Math.log(Math.max(1e-9,dlog[target]));dlog[target]-=1;
  const dh=new Float32Array(H);
  for(let j=0;j<H;j++){let g=0;for(let v=0;v<V;v++){const ix=j*V+v;g+=this.W2[ix]*dlog[v];this.W2[ix]-=learningRate*f.h[j]*dlog[v];}dh[j]=g;}
  for(let v=0;v<V;v++)this.b2[v]-=learningRate*dlog[v];
  const dx=new Float32Array(I);
  for(let j=0;j<H;j++){const g=dh[j]*(1-f.h[j]*f.h[j]);this.b1[j]-=learningRate*g;for(let k=0;k<I;k++){const ix=k*H+j;dx[k]+=this.W1[ix]*g;this.W1[ix]-=learningRate*f.x[k]*g;}}
  const scale=learningRate/C.chunkSize;
  for(let p=0;p<C.context;p++){const group=Math.floor(p/C.chunkSize),id=f.padded[p],eb=id*E,pb=p*E,xb=group*E;for(let k=0;k<E;k++){const g=dx[xb+k]*scale;this.E[eb+k]-=learningRate*g;this.P[pb+k]-=learningRate*g;}}
  this.steps++;this.examples++;return loss;
 }
 generate(seedIds,maxTokens=24){
  const out=seedIds.slice(),C=ZunoxNanoV2.CONFIG,seen=new Map();
  for(let n=0;n<maxTokens;n++){
   const ctx=out.slice(-C.context),p=this._forward(ctx).probs,ranked=[];
   for(let id=0;id<p.length;id++){if(id===C.padId||id===3||(id===2&&n<3))continue;const count=seen.get(id)||0;ranked.push({id,score:p[id]/(count?Math.pow(2.2,count):1)});}
   ranked.sort((a,b)=>b.score-a.score);const top=ranked.slice(0,Math.min(4,ranked.length));if(!top.length)break;
   let total=0;for(const x of top)total+=Math.pow(Math.max(1e-12,x.score),.8);
   let pick=Math.random()*total,next=top[0].id;for(const x of top){pick-=Math.pow(Math.max(1e-12,x.score),.8);if(pick<=0){next=x.id;break;}}
   if(next===2)break;seen.set(next,(seen.get(next)||0)+1);out.push(next);if(out.length-seedIds.length>=4&&seen.get(next)>=3)break;
  }
  return out;
 }
 serialize(){const a=x=>Array.from(x);return {format:ZunoxNanoV2.FORMAT,config:{...ZunoxNanoV2.CONFIG},vocab:this.vocab.slice(),E:a(this.E),P:a(this.P),W1:a(this.W1),b1:a(this.b1),W2:a(this.W2),b2:a(this.b2),steps:this.steps,examples:this.examples};}
 static restore(raw){
  const C=ZunoxNanoV2.CONFIG;
  if(!raw||raw.format!==ZunoxNanoV2.FORMAT||!raw.config||raw.config.embedding!==C.embedding||raw.config.hidden!==C.hidden||raw.config.context!==C.context||raw.config.chunks!==C.chunks)throw new Error("Nano V2: inkompatibles Modellformat");
  const m=new ZunoxNanoV2(raw.vocab),V=m.vocab.length,E=C.embedding,H=C.hidden;
  const load=(key,n)=>{const a=raw[key];if(!Array.isArray(a)||a.length!==n||a.some(x=>!Number.isFinite(x)))throw new Error("Nano V2: beschädigte Modelldaten ("+key+")");return Float32Array.from(a);};
  m.E=load("E",V*E);m.P=load("P",C.context*E);m.W1=load("W1",C.chunks*E*H);m.b1=load("b1",H);m.W2=load("W2",H*V);m.b2=load("b2",V);
  m.steps=Number.isSafeInteger(raw.steps)&&raw.steps>=0?raw.steps:0;m.examples=Number.isSafeInteger(raw.examples)&&raw.examples>=0?raw.examples:0;return m;
 }
}


/* ZUNOX Nano 2 candidate: 1,024 hidden units; ordered 8 x 4-token context groups. */


const tokenize = s => (String(s || "").normalize("NFC").toLocaleLowerCase("de").match(/[\\p{L}\\p{N}]+(?:['’][\\p{L}]+)?|[…]|[.,!?;:—–()„“\"']/gu) || []);
const cors = {
  "Access-Control-Allow-Origin": ORIGIN,
  "Access-Control-Allow-Headers": "authorization, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Vary": "Origin"
};
function send(res, status, data) {
  res.writeHead(status, { ...cors, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}
async function readBody(req, maxBytes = 5_000_000) {
  const chunks = []; let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw Object.assign(new Error("Anfrage ist zu gross."), { status: 413 });
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString("utf8")); }
  catch { throw Object.assign(new Error("Ungültige JSON-Anfrage."), { status: 400 }); }
}
async function requireAdmin(req) {
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY || !SUPABASE_SERVICE_ROLE_KEY) throw Object.assign(new Error("Cloud-Server ist noch nicht vollständig konfiguriert."), { status: 503 });
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) throw Object.assign(new Error("Anmeldung erforderlich."), { status: 401 });
  const response = await fetch(SUPABASE_URL + "/auth/v1/user", {
    headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Authorization: auth }
  });
  if (!response.ok) throw Object.assign(new Error("Sitzung ungültig. Bitte neu anmelden."), { status: 401 });
  const user = await response.json();
  if (user.id !== ADMIN_USER_ID) throw Object.assign(new Error("Kein Admin-Zugriff."), { status: 403 });
  return user;
}
function storageHeaders() {
  return { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: "Bearer " + SUPABASE_SERVICE_ROLE_KEY };
}
async function loadModel() {
  const response = await fetch(SUPABASE_URL + "/storage/v1/object/" + BUCKET + "/" + MODEL_PATH, { headers: storageHeaders() });
  if (response.status === 404) return null;
  if (!response.ok) throw Object.assign(new Error("Cloud-Modell konnte nicht geladen werden."), { status: 502 });
  const raw = await gunzip(Buffer.from(await response.arrayBuffer()));
  return ZunoxNanoV2.restore(JSON.parse(raw.toString("utf8")));
}
async function saveModel(model) {
  const packed = await gzip(Buffer.from(JSON.stringify(model.serialize())));
  const response = await fetch(SUPABASE_URL + "/storage/v1/object/" + BUCKET + "/" + MODEL_PATH, {
    method: "POST",
    headers: { ...storageHeaders(), "Content-Type": "application/gzip", "x-upsert": "true" },
    body: packed
  });
  if (!response.ok) throw Object.assign(new Error("Cloud-Modell konnte nicht gespeichert werden."), { status: 502 });
}
function renderTokens(ids, model) {
  const words = ids.filter(id => id > 3 && id < model.vocab.length).map(id => model.vocab[id]);
  let out = "";
  for (const token of words) {
    if (",.;:!?…%)]}".includes(token)) out = out.trimEnd() + token;
    else if ("[({„\"'".includes(token)) out += (out ? " " : "") + token;
    else out += (out && !"[({„\"'".includes(out.slice(-1)) ? " " : "") + token;
  }
  return out.replace(/\\s+([,.;:!?])/g, "$1").trim();
}
function makeTrainingSamples(docs, model) {
  const samples = [];
  for (const doc of docs) {
    const parts = String(doc).split(/\\n+|(?<=[.!?])\\s+/u);
    for (const part of parts) {
      const tokens = tokenize(part);
      if (tokens.length < 2) continue;
      const ids = [3, ...tokens.map(t => model.vocabMap.get(t) ?? 1), 2];
      for (let i = 1; i < ids.length; i++) samples.push({ ctx: ids.slice(Math.max(0, i - 32), i), target: ids[i] });
    }
  }
  return samples;
}
function newModelFromDocs(docs) {
  const counts = new Map();
  for (const doc of docs) for (const token of tokenize(doc)) counts.set(token, (counts.get(token) || 0) + 1);
  const vocab = ["<pad>", "<unk>", "<eos>", "<bos>", ...Array.from(counts.entries()).sort((a,b) => b[1]-a[1]).slice(0, 2044).map(x => x[0])];
  if (vocab.length < 5) throw Object.assign(new Error("Zu wenig Trainingsmaterial."), { status: 400 });
  return new ZunoxNanoV2(vocab, 73421);
}
async function train(model, docs) {
  const samples = makeTrainingSamples(docs, model);
  if (!samples.length) throw Object.assign(new Error("Keine passenden Trainingsbeispiele gefunden."), { status: 400 });
  const limit = 160;
  const selected = samples.length <= limit ? samples : samples.filter((_,i) => i % Math.ceil(samples.length / limit) === 0).slice(0, limit);
  let loss = 0;
  for (let i = 0; i < selected.length; i++) {
    loss += model.trainExample(selected[i].ctx, selected[i].target, 0.003);
    if (i % 20 === 19) await new Promise(resolve => setImmediate(resolve));
  }
  await saveModel(model);
  return { examples: model.examples, steps: model.steps, batchExamples: selected.length, averageLoss: loss / selected.length };
}
async function route(req, res) {
  if (req.method === "OPTIONS") { res.writeHead(204, cors); return res.end(); }
  const url = new URL(req.url, "http://localhost");
  if (req.method === "GET" && url.pathname === "/health") return send(res, 200, { ok: true, service: "zunox-nano-cloud", version: "0.1.0" });
  try {
    await requireAdmin(req);
    if (req.method === "GET" && url.pathname === "/v1/model/status") {
      const model = await loadModel();
      return send(res, 200, { ready: !!model, architecture: "Nano V2 Ordered", embedding: 128, hidden: 256, context: 32, examples: model?.examples || 0, steps: model?.steps || 0, vocabulary: model?.vocab.length || 0 });
    }
    if (req.method === "POST" && url.pathname === "/v1/model/sync") {
      const body = await readBody(req);
      const model = ZunoxNanoV2.restore(body.model);
      await saveModel(model);
      return send(res, 200, { ok: true, examples: model.examples, steps: model.steps, vocabulary: model.vocab.length });
    }
    if (req.method === "POST" && url.pathname === "/v1/chat") {
      const body = await readBody(req, 100_000);
      const prompt = String(body.prompt || "").trim().slice(0, 2000);
      if (!prompt) return send(res, 400, { error: "Nachricht fehlt." });
      const model = await loadModel();
      if (!model) return send(res, 409, { error: "Noch kein Nano-Modell in der Cloud. Bitte zuerst das bestehende Modell synchronisieren." });
      const history = Array.isArray(body.history) ? body.history.slice(-6).map(x => String(x.text || "").slice(0, 1000)) : [];
      const seed = [...history.flatMap(tokenize), ...tokenize(prompt)].slice(-32).map(t => model.vocabMap.get(t) ?? 1);
      const generated = model.generate(seed, Math.max(8, Math.min(70, Number(body.maxTokens) || 35))).slice(seed.length);
      const reply = renderTokens(generated, model);
      return send(res, 200, { reply: reply || "Dazu habe ich noch keine passende Antwort gelernt.", model: "Nano V2 Ordered", source: "cloud" });
    }
    if (req.method === "POST" && url.pathname === "/v1/train") {
      const body = await readBody(req, 5_000_000);
      const docs = Array.isArray(body.documents) ? body.documents.map(x => String(x || "").trim()).filter(x => x.length >= 35).slice(0, 1000) : [];
      if (!docs.length) return send(res, 400, { error: "Keine Trainingsdokumente übergeben." });
      let model = await loadModel();
      if (!model) model = newModelFromDocs(docs);
      const result = await train(model, docs);
      return send(res, 200, { ok: true, ...result });
    }
    return send(res, 404, { error: "Route nicht gefunden." });
  } catch (error) {
    return send(res, error.status || 500, { error: error.message || "Interner Serverfehler." });
  }
}
const server = http.createServer(route);
server.listen(PORT, "0.0.0.0", () => process.stdout.write("ZUNOX Nano Cloud listening on " + PORT + "\\n"));
