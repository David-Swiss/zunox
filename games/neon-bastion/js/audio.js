/* ZUNOX Neon Bastion — lightweight procedural sound effects. */
export class AudioFX{
  constructor(){
    let enabled=true;
    try{enabled=localStorage.getItem("zunox-neon-bastion-sound")!=="off";}catch{}
    this.enabled=enabled;this.ctx=null;this.master=null;
  }
  unlock(){
    if(!this.enabled)return;
    const Ctx=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(!Ctx)return;
    try{
      if(!this.ctx){this.ctx=new Ctx();this.master=this.ctx.createGain();this.master.gain.value=.22;this.master.connect(this.ctx.destination);}
      if(this.ctx.state==="suspended")this.ctx.resume().catch(()=>{});
    }catch(error){console.warn("Neon Bastion audio unavailable:",error);}
  }
  toggle(){
    this.enabled=!this.enabled;
    try{localStorage.setItem("zunox-neon-bastion-sound",this.enabled?"on":"off");}catch{}
    if(!this.enabled&&this.master&&this.ctx){this.master.gain.setTargetAtTime(0,this.ctx.currentTime,.025);}
    else if(this.enabled&&this.master&&this.ctx){this.master.gain.setTargetAtTime(.22,this.ctx.currentTime,.04);}
    return this.enabled;
  }
  play(kind="select"){
    if(!this.enabled)return;
    this.unlock();if(!this.ctx||!this.master)return;if(this.ctx.state==="suspended"){this.ctx.resume().then(()=>this.play(kind)).catch(()=>{});return;}if(this.ctx.state!=="running")return;
    const patterns={
      select:[[520,.055,"sine",.13]],
      start:[[260,.08,"triangle",.16],[390,.11,"triangle",.13]],
      place:[[340,.055,"square",.07],[510,.08,"sine",.1]],
      upgrade:[[440,.07,"triangle",.1],[660,.09,"triangle",.12],[880,.12,"sine",.09]],
      undo:[[460,.07,"sine",.08],[310,.08,"triangle",.07]],
      wave:[[330,.1,"triangle",.12],[440,.1,"triangle",.12],[660,.16,"sine",.1]],
      pause:[[300,.07,"sine",.08]],
      resume:[[440,.09,"sine",.1]],
      victory:[[523,.13,"triangle",.13],[659,.13,"triangle",.13],[784,.22,"sine",.14],[1046,.3,"sine",.1]],
      defeat:[[330,.16,"triangle",.12],[247,.2,"triangle",.1],[165,.3,"sine",.09]]
    };
    const notes=patterns[kind]||patterns.select;let at=this.ctx.currentTime;
    for(const [hz,duration,wave,volume] of notes){
      const osc=this.ctx.createOscillator(),gain=this.ctx.createGain();
      osc.type=wave;osc.frequency.setValueAtTime(hz,at);
      gain.gain.setValueAtTime(.0001,at);
      gain.gain.exponentialRampToValueAtTime(Math.max(.001,volume),at+.012);
      gain.gain.exponentialRampToValueAtTime(.0001,at+duration);
      osc.connect(gain);gain.connect(this.master);
      osc.start(at);osc.stop(at+duration+.015);at+=duration*.72;
    }
  }
}
