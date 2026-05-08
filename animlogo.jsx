import { useState, useRef, useEffect, useCallback } from "react";

// ─── MATH ────────────────────────────────────────────────────────────────────
const PI2 = Math.PI * 2;
const EASE = {
  sine:    t => -(Math.cos(Math.PI*t)-1)/2,
  linear:  t => t,
  elastic: t => { if(t<=0)return 0;if(t>=1)return 1;return Math.pow(2,-10*t)*Math.sin((t*10-.75)*PI2/3)+1; },
  bounce:  t => { let n=t;if(n<1/2.75)return 7.5625*n*n;if(n<2/2.75){n-=1.5/2.75;return 7.5625*n*n+.75;}if(n<2.5/2.75){n-=2.25/2.75;return 7.5625*n*n+.9375;}n-=2.625/2.75;return 7.5625*n*n+.984375; },
};

function dl(ctx, img, W, H, {x=W/2,y=H/2,sx=1,sy=1,alpha=1,rot=0,glow=null}={}) {
  const ms=Math.min(W,H), mw=Math.min(img.width, ms*.6), iw=mw, ih=img.height*(mw/img.width);
  ctx.save(); ctx.globalAlpha=alpha;
  if(glow){ctx.shadowColor=glow.c;ctx.shadowBlur=glow.b;}
  ctx.translate(x,y); ctx.rotate(rot); ctx.scale(sx,sy);
  ctx.drawImage(img,-iw/2,-ih/2,iw,ih);
  ctx.restore();
}

// ─── ANIMATION ENGINES ───────────────────────────────────────────────────────
const ANIMS = {
  pulse: {
    label:"Pulse", cat:"Loop", icon:"◉", color:"#818cf8",
    desc:"Respiration rythmique — le logo bat comme un cœur",
    gradient:"linear-gradient(135deg,#4338ca,#818cf8)",
    defaults:{speed:1,amplitude:12,easing:"sine"},
    schema:[
      {id:"speed",    label:"Vitesse",     type:"range",  min:.2,  max:4,   step:.1,  unit:"x"},
      {id:"amplitude",label:"Amplitude",   type:"range",  min:2,   max:30,  step:1,   unit:"%"},
      {id:"easing",   label:"Easing",      type:"select", opts:["sine","elastic","bounce","linear"]},
    ],
    setup:()=>({}),
    frame:(ctx,img,W,H,p,t,_,bg)=>{
      const ph=(Math.sin(t*p.speed*PI2)+1)/2;
      const s=1+(EASE[p.easing](ph)-.5)*(p.amplitude/100)*2;
      bg(); dl(ctx,img,W,H,{sx:s,sy:s});
    },
    period:p=>1/p.speed,
  },
  float: {
    label:"Float", cat:"Loop", icon:"⬡", color:"#34d399",
    desc:"Lévitation douce avec légère rotation organique",
    gradient:"linear-gradient(135deg,#065f46,#34d399)",
    defaults:{speed:.6,amplitude:22,tilt:4},
    schema:[
      {id:"speed",    label:"Vitesse",      type:"range", min:.1, max:3,  step:.1, unit:"x"},
      {id:"amplitude",label:"Amplitude",    type:"range", min:3,  max:60, step:1,  unit:"px"},
      {id:"tilt",     label:"Inclinaison",  type:"range", min:0,  max:20, step:1,  unit:"°"},
    ],
    setup:()=>({}),
    frame:(ctx,img,W,H,p,t,_,bg)=>{
      const y=H/2+Math.sin(t*p.speed*PI2)*p.amplitude;
      const rot=Math.sin(t*p.speed*PI2*.7)*p.tilt*(Math.PI/180);
      bg(); dl(ctx,img,W,H,{y,rot});
    },
    period:p=>1/p.speed,
  },
  neon: {
    label:"Neon Glow", cat:"Lumière", icon:"✦", color:"#22d3ee",
    desc:"Halo lumineux multicouche qui pulse doucement",
    gradient:"linear-gradient(135deg,#164e63,#22d3ee)",
    defaults:{speed:.8,color:"#00f0ff",minBlur:8,maxBlur:50},
    schema:[
      {id:"speed",  label:"Vitesse",   type:"range",  min:.1, max:3,   step:.1, unit:"x"},
      {id:"color",  label:"Halo",      type:"color"},
      {id:"minBlur",label:"Blur min",  type:"range",  min:0,  max:30,  step:1,  unit:"px"},
      {id:"maxBlur",label:"Blur max",  type:"range",  min:10, max:120, step:1,  unit:"px"},
    ],
    setup:()=>({}),
    frame:(ctx,img,W,H,p,t,_,bg)=>{
      const ph=(Math.sin(t*p.speed*PI2)+1)/2;
      const blur=p.minBlur+(p.maxBlur-p.minBlur)*EASE.sine(ph);
      bg();
      for(let i=4;i>=1;i--) dl(ctx,img,W,H,{glow:{c:p.color,b:blur*i*.6},alpha:.15});
      dl(ctx,img,W,H,{glow:{c:p.color,b:blur*.2}});
    },
    period:p=>1/p.speed,
  },
  glitch: {
    label:"RGB Glitch", cat:"Glitch", icon:"▦", color:"#f472b6",
    desc:"Séparation des canaux RGB avec jitter aléatoire",
    gradient:"linear-gradient(135deg,#831843,#f472b6)",
    defaults:{split:8,frequency:35,speed:1},
    schema:[
      {id:"split",    label:"Décalage",    type:"range", min:1,  max:40,  step:1,  unit:"px"},
      {id:"frequency",label:"Fréquence",   type:"range", min:5,  max:100, step:5,  unit:"%"},
      {id:"speed",    label:"Vitesse",     type:"range", min:.2, max:5,   step:.1, unit:"x"},
    ],
    setup:(img,W,H)=>{
      const off=document.createElement('canvas');off.width=W;off.height=H;
      const oc=off.getContext('2d');
      const ms=Math.min(W,H),mw=Math.min(img.width,ms*.6),iw=mw,ih=img.height*(mw/img.width);
      oc.drawImage(img,W/2-iw/2,H/2-ih/2,iw,ih);
      const src=oc.getImageData(0,0,W,H).data;
      const chs=[0,1,2].map(ci=>{
        const c=document.createElement('canvas');c.width=W;c.height=H;
        const cc=c.getContext('2d');const id=cc.createImageData(W,H);
        for(let i=0;i<src.length;i+=4){id.data[i+ci]=src[i+ci];id.data[i+3]=src[i+3];}
        cc.putImageData(id,0,0);return c;
      });
      return {chs};
    },
    frame:(ctx,img,W,H,p,t,s,bg)=>{
      const glitch=Math.random()<p.frequency/100*.12;
      bg();
      if(!s?.chs){dl(ctx,img,W,H);return;}
      ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=.9;
      const jx=glitch?(Math.random()-.5)*p.split*2:0,jy=glitch?(Math.random()-.5)*8:0;
      ctx.drawImage(s.chs[0],-p.split+jx,jy);ctx.drawImage(s.chs[1],0,0);ctx.drawImage(s.chs[2],p.split-jx,-jy);
      ctx.restore();
      if(glitch&&Math.random()<.5){ctx.fillStyle='rgba(255,255,255,.045)';ctx.fillRect(0,Math.random()*H,W,2+Math.random()*9);}
    },
    period:p=>1/p.speed,
  },
  particles: {
    label:"Particles", cat:"Particules", icon:"⁘", color:"#a78bfa",
    desc:"Les pixels du logo orbitent autour de leur position d'origine",
    gradient:"linear-gradient(135deg,#4c1d95,#a78bfa)",
    defaults:{count:350,orbitRadius:18,speed:.8,color:"#7c5cfc"},
    schema:[
      {id:"count",      label:"Particules",  type:"range", min:50,  max:800, step:10, unit:""},
      {id:"orbitRadius",label:"Orbite",       type:"range", min:2,   max:60,  step:1,  unit:"px"},
      {id:"speed",      label:"Vitesse",      type:"range", min:.1,  max:3,   step:.1, unit:"x"},
      {id:"color",      label:"Couleur",      type:"color"},
    ],
    setup:(img,W,H,params)=>{
      const N=params.count||350;
      const off=document.createElement('canvas');off.width=W;off.height=H;
      const oc=off.getContext('2d');
      const ms=Math.min(W,H),mw=Math.min(img.width,ms*.6),iw=mw,ih=img.height*(mw/img.width);
      const ix=W/2-iw/2,iy=H/2-ih/2;
      oc.drawImage(img,ix,iy,iw,ih);
      const data=oc.getImageData(ix,iy,iw,ih).data;
      const step=Math.max(1,Math.floor(Math.sqrt(iw*ih/N)));
      const cands=[];
      for(let r=0;r<ih;r+=step)for(let c=0;c<iw;c+=step){
        const i=(r*iw+c)*4;if(data[i+3]>40)cands.push({hx:ix+c,hy:iy+r});
      }
      for(let i=cands.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[cands[i],cands[j]]=[cands[j],cands[i]];}
      return {pts:cands.slice(0,N).map(({hx,hy})=>({hx,hy,angle:Math.random()*PI2,phase:Math.random()*PI2,sp:.5+Math.random()*.8}))};
    },
    frame:(ctx,img,W,H,p,t,s,bg)=>{
      bg(); if(!s?.pts)return;
      dl(ctx,img,W,H,{alpha:.06});
      s.pts.forEach(pt=>{
        const angle=pt.angle+t*p.speed*pt.sp;
        const r=p.orbitRadius*(.4+.6*Math.abs(Math.sin(t*.6+pt.phase)));
        ctx.beginPath();ctx.arc(pt.hx+Math.cos(angle)*r,pt.hy+Math.sin(angle)*r,1.3,0,PI2);
        ctx.fillStyle=p.color+'dd';ctx.fill();
      });
    },
    period:p=>2/p.speed,
  },
  reveal: {
    label:"Reveal", cat:"Révèle", icon:"▶", color:"#fb923c",
    desc:"Apparition progressive avec flash de bord lumineux",
    gradient:"linear-gradient(135deg,#7c2d12,#fb923c)",
    defaults:{speed:.7,direction:"left",easing:"sine",hold:1.5},
    schema:[
      {id:"speed",    label:"Vitesse",    type:"range",  min:.1, max:3,  step:.1,  unit:"x"},
      {id:"hold",     label:"Pause",      type:"range",  min:0,  max:5,  step:.25, unit:"s"},
      {id:"easing",   label:"Easing",     type:"select", opts:["sine","elastic","bounce","linear"]},
      {id:"direction",label:"Direction",  type:"select", opts:["left","right","top","bottom","center"]},
    ],
    setup:()=>({}),
    frame:(ctx,img,W,H,p,t,_,bg)=>{
      const dur=1/p.speed,total=dur+p.hold+dur,ct=t%total;
      const prog=ct<dur?EASE[p.easing](ct/dur):ct<dur+p.hold?1:1-EASE[p.easing]((ct-dur-p.hold)/dur);
      bg(); ctx.save(); ctx.beginPath();
      const d=p.direction;
      if(d==='left')        ctx.rect(0,0,W*prog,H);
      else if(d==='right')  ctx.rect(W*(1-prog),0,W*prog,H);
      else if(d==='top')    ctx.rect(0,0,W,H*prog);
      else if(d==='bottom') ctx.rect(0,H*(1-prog),W,H*prog);
      else {const hw=W*prog/2,hh=H*prog/2;ctx.rect(W/2-hw,H/2-hh,W*prog,H*prog);}
      ctx.clip(); dl(ctx,img,W,H); ctx.restore();
      if(prog>.01&&prog<.99){
        const op=(1-Math.abs(prog-.5)*2)*.6; ctx.save(); ctx.globalAlpha=op;
        const isH=d==='left'||d==='right';
        const ex=d==='left'?W*prog:d==='right'?W*(1-prog):0;
        const ey=d==='top'?H*prog:d==='bottom'?H*(1-prog):0;
        const g=isH?ctx.createLinearGradient(ex-14,0,ex+14,0):ctx.createLinearGradient(0,ey-14,0,ey+14);
        g.addColorStop(0,'transparent');g.addColorStop(.5,'rgba(255,255,255,.85)');g.addColorStop(1,'transparent');
        ctx.fillStyle=g;
        if(isH)ctx.fillRect(ex-14,0,28,H);else ctx.fillRect(0,ey-14,W,28);
        ctx.restore();
      }
    },
    period:p=>2/p.speed+p.hold,
  },
};

const CATS = [
  {id:"Loop",      label:"Loop",       color:"#818cf8", desc:"Animations en boucle continue"},
  {id:"Lumière",   label:"Lumière",    color:"#22d3ee", desc:"Effets de lumière et de halo"},
  {id:"Glitch",    label:"Glitch",     color:"#f472b6", desc:"Distorsion et glitch visuel"},
  {id:"Particules",label:"Particules", color:"#a78bfa", desc:"Animations basées sur des particules"},
  {id:"Révèle",    label:"Révèle",     color:"#fb923c", desc:"Effets d'apparition et de transition"},
];
const CAT_MAP = {Loop:["pulse","float"],Lumière:["neon"],Glitch:["glitch"],Particules:["particles"],Révèle:["reveal"]};

// ─── MINI PREVIEW CARD ───────────────────────────────────────────────────────
function AnimCard({animId, img, onOpen}) {
  const canvasRef = useRef();
  const rafRef    = useRef();
  const anim      = ANIMS[animId];

  useEffect(()=>{
    const canvas=canvasRef.current; if(!canvas)return;
    const ctx=canvas.getContext('2d');
    const W=canvas.width,H=canvas.height;
    if(rafRef.current)cancelAnimationFrame(rafRef.current);

    if(!img){
      ctx.fillStyle="#0d0d18";ctx.fillRect(0,0,W,H);
      ctx.globalAlpha=.12;
      for(let i=0;i<6;i++){
        ctx.fillStyle=anim.color;
        ctx.beginPath();ctx.arc(W/2+(Math.cos(i/6*PI2)*W*.22),H/2+(Math.sin(i/6*PI2)*H*.22),3,0,PI2);ctx.fill();
      }
      ctx.globalAlpha=1;
      ctx.fillStyle=anim.color+"33";ctx.fillRect(W/2-30,H/2-14,60,28);
      ctx.fillStyle=anim.color+"88";ctx.font="10px monospace";ctx.textAlign="center";ctx.fillText(anim.icon+" "+anim.label,W/2,H/2+4);
      return;
    }

    const setup=anim.setup(img,W,H,anim.defaults);
    const start=performance.now();
    const tick=(now)=>{
      const t=(now-start)/1000;
      anim.frame(ctx,img,W,H,anim.defaults,t,setup,()=>{ctx.fillStyle="#0d0d18";ctx.fillRect(0,0,W,H);});
      rafRef.current=requestAnimationFrame(tick);
    };
    rafRef.current=requestAnimationFrame(tick);
    return()=>{if(rafRef.current)cancelAnimationFrame(rafRef.current);};
  },[img,animId]);

  return (
    <div
      onClick={onOpen}
      style={{
        borderRadius:12, overflow:"hidden", cursor:"pointer",
        border:`1px solid ${anim.color}22`,
        background:"#0d0d18",
        transition:"all .2s",
        position:"relative",
      }}
      onMouseEnter={e=>{e.currentTarget.style.transform="translateY(-3px)";e.currentTarget.style.borderColor=anim.color+"66";e.currentTarget.style.boxShadow=`0 8px 32px ${anim.color}22`;}}
      onMouseLeave={e=>{e.currentTarget.style.transform="";e.currentTarget.style.borderColor=anim.color+"22";e.currentTarget.style.boxShadow="";}}
    >
      <canvas ref={canvasRef} width={260} height={160} style={{display:"block",width:"100%"}}/>
      <div style={{padding:"12px 14px",borderTop:`1px solid ${anim.color}18`}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
          <span style={{fontSize:16,color:anim.color}}>{anim.icon}</span>
          <span style={{fontSize:12,fontWeight:600,color:"#e2e0f0"}}>{anim.label}</span>
          <span style={{marginLeft:"auto",fontSize:9,color:anim.color,background:anim.color+"18",border:`1px solid ${anim.color}33`,borderRadius:3,padding:"1px 6px"}}>LIVE</span>
        </div>
        <p style={{fontSize:10,color:"#333355",lineHeight:1.4}}>{anim.desc}</p>
      </div>
      <div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",opacity:0,transition:"opacity .2s",background:"rgba(0,0,0,.5)",backdropFilter:"blur(4px)"}}
        onMouseEnter={e=>e.currentTarget.style.opacity=1}
        onMouseLeave={e=>e.currentTarget.style.opacity=0}
      >
        <div style={{padding:"8px 20px",background:anim.gradient,borderRadius:8,fontSize:11,fontWeight:600,color:"#fff",letterSpacing:".04em"}}>
          Ouvrir →
        </div>
      </div>
    </div>
  );
}

// ─── HOME PAGE ───────────────────────────────────────────────────────────────
function HomePage({logo, img, onUpload, onSelect}) {
  const fileRef = useRef();

  return (
    <div style={{minHeight:"100vh",background:"#07070d",fontFamily:"'DM Mono','Fira Code',monospace",color:"#e2e0f0"}}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500;600&display=swap" rel="stylesheet"/>

      {/* ── HERO ── */}
      <div style={{padding:"48px 40px 32px",borderBottom:"1px solid #1a1a28"}}>
        <div style={{maxWidth:900,margin:"0 auto"}}>
          <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:20}}>
            <div style={{width:36,height:36,background:"linear-gradient(135deg,#7c5cfc,#c084fc)",borderRadius:10,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,fontWeight:700,color:"#fff"}}>A</div>
            <span style={{fontSize:16,fontWeight:600,letterSpacing:".06em"}}>AnimLogo</span>
            <span style={{fontSize:9,color:"#7c5cfc",background:"#7c5cfc18",border:"1px solid #7c5cfc33",borderRadius:3,padding:"2px 7px",letterSpacing:".1em",marginLeft:4}}>PHASE 1</span>
          </div>

          <h1 style={{fontSize:32,fontWeight:600,lineHeight:1.2,marginBottom:10,letterSpacing:"-.01em"}}>
            Anime ton logo<br/>
            <span style={{background:"linear-gradient(135deg,#7c5cfc,#c084fc,#22d3ee)",WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent"}}>en quelques secondes</span>
          </h1>
          <p style={{fontSize:13,color:"#4a4a70",marginBottom:28,lineHeight:1.6}}>
            Upload ton logo, choisis une animation, ajuste les paramètres.<br/>Export en HTML ou WebM. 100% client-side, zéro serveur.
          </p>

          {/* Upload zone */}
          <div
            onClick={()=>fileRef.current.click()}
            onDrop={e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f)onUpload(f);}}
            onDragOver={e=>e.preventDefault()}
            style={{
              border: logo?"1px solid #7c5cfc44":"1.5px dashed #252538",
              borderRadius:12, padding:"18px 24px",
              display:"flex", alignItems:"center", gap:16,
              cursor:"pointer", background: logo?"#0f0f1a":"transparent",
              maxWidth:480, transition:"all .2s",
            }}
          >
            {logo
              ? <><img src={logo} alt="" style={{width:52,height:52,objectFit:"contain",borderRadius:8,flexShrink:0}}/>
                  <div>
                    <p style={{fontSize:12,color:"#c084fc",fontWeight:600}}>Logo chargé ✓</p>
                    <p style={{fontSize:10,color:"#4a4a70",marginTop:2}}>Les previews sont actives — clique pour changer</p>
                  </div></>
              : <><div style={{width:44,height:44,border:"1.5px dashed #252538",borderRadius:8,display:"flex",alignItems:"center",justifyContent:"center",fontSize:20,color:"#252538",flexShrink:0}}>⬆</div>
                  <div>
                    <p style={{fontSize:12,color:"#5555aa"}}>Glisser-déposer ou cliquer</p>
                    <p style={{fontSize:10,color:"#333355",marginTop:2}}>PNG · SVG · JPG · WEBP</p>
                  </div></>
            }
          </div>
          <input ref={fileRef} type="file" accept="image/*" style={{display:"none"}} onChange={e=>{if(e.target.files[0])onUpload(e.target.files[0]);}}/>
        </div>
      </div>

      {/* ── CATEGORIES ── */}
      <div style={{maxWidth:900,margin:"0 auto",padding:"32px 40px 60px"}}>
        {CATS.map(cat=>{
          const animIds=CAT_MAP[cat.id]||[];
          return (
            <div key={cat.id} style={{marginBottom:44}}>
              <div style={{display:"flex",alignItems:"baseline",gap:12,marginBottom:16}}>
                <div style={{width:3,height:20,background:cat.color,borderRadius:2,flexShrink:0}}/>
                <div>
                  <h2 style={{fontSize:14,fontWeight:600,color:"#e2e0f0",letterSpacing:".04em",margin:0}}>{cat.label}</h2>
                  <p style={{fontSize:10,color:"#333355",marginTop:2}}>{cat.desc}</p>
                </div>
                <span style={{marginLeft:"auto",fontSize:9,color:cat.color+"88"}}>{animIds.length} animation{animIds.length>1?"s":""}</span>
              </div>
              <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fill,minmax(260px,1fr))",gap:14}}>
                {animIds.map(id=>(
                  <AnimCard key={id} animId={id} img={img} onOpen={()=>onSelect(id)}/>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ─── ANIM PAGE ───────────────────────────────────────────────────────────────
const BG_OPTS=[
  {id:"dark",  label:"Dark",  val:"#0d0d12"},
  {id:"black", label:"Black", val:"#000000"},
  {id:"deep",  label:"Deep",  val:"#050010"},
  {id:"white", label:"White", val:"#ffffff"},
  {id:"slate", label:"Slate", val:"#1e293b"},
  {id:"custom",label:"Custom",val:null},
];

function AnimPage({animId, img, logo, onBack, onUpload}) {
  const anim = ANIMS[animId];
  const canvasRef  = useRef();
  const engRef     = useRef({rafId:null,setup:null,startTime:0,paused:false});
  const paramsRef  = useRef({...anim.defaults});
  const bgRef      = useRef("#0d0d12");

  const [params,    setParams]    = useState({...anim.defaults});
  const [playing,   setPlaying]   = useState(false);
  const [progress,  setProgress]  = useState(0);
  const [panelOpen, setPanelOpen] = useState(true);
  const [bgId,      setBgId]      = useState("dark");
  const [bgCustom,  setBgCustom]  = useState("#1a0030");
  const [exporting, setExporting] = useState(false);
  const fileRef = useRef();

  const getBg=useCallback(()=>bgId==="custom"?bgCustom:(BG_OPTS.find(b=>b.id===bgId)?.val||"#0d0d12"),[bgId,bgCustom]);

  const resize=useCallback(()=>{
    const c=canvasRef.current;if(!c)return;
    c.width=window.innerWidth;c.height=window.innerHeight;
  },[]);

  useEffect(()=>{resize();window.addEventListener('resize',resize);return()=>window.removeEventListener('resize',resize);},[resize]);
  useEffect(()=>{paramsRef.current=params;},[params]);
  useEffect(()=>{bgRef.current=getBg();},[getBg]);

  const stopAnim=useCallback(()=>{
    const e=engRef.current;if(e.rafId){cancelAnimationFrame(e.rafId);e.rafId=null;}
  },[]);

  const startAnim=useCallback((overrideParams)=>{
    const canvas=canvasRef.current,image=img;
    if(!canvas||!image)return;
    stopAnim();
    const W=canvas.width,H=canvas.height;
    const ctx=canvas.getContext('2d');
    const p=overrideParams||paramsRef.current;
    const setup=anim.setup(image,W,H,p);
    engRef.current={rafId:null,setup,startTime:performance.now(),paused:false};
    const tick=(now)=>{
      const e=engRef.current;if(e.paused)return;
      const t=(now-e.startTime)/1000;
      const cp=paramsRef.current;
      const bg=()=>{ctx.fillStyle=bgRef.current;ctx.fillRect(0,0,W,H);};
      anim.frame(ctx,image,W,H,cp,t,e.setup,bg);
      setProgress((t%anim.period(cp))/anim.period(cp));
      e.rafId=requestAnimationFrame(tick);
    };
    engRef.current.rafId=requestAnimationFrame(tick);
    setPlaying(true);
  },[anim,img,stopAnim]);

  useEffect(()=>{if(img)startAnim();},[img]);
  useEffect(()=>{if(img)startAnim(params);},[animId]);

  const togglePlay=()=>{
    const e=engRef.current;
    if(playing){e.paused=true;if(e.rafId){cancelAnimationFrame(e.rafId);e.rafId=null;}setPlaying(false);}
    else{if(img){e.paused=false;startAnim();}}
  };

  const setParam=(key,val)=>{
    const np={...paramsRef.current,[key]:val};
    setParams(np); paramsRef.current=np;
    if(key==='count'){setTimeout(()=>startAnim(np),80);}
  };

  const exportHTML=()=>{
    if(!logo)return;
    const p=params,bg=getBg();
    const html=buildExportHTML(logo,animId,p,bg);
    const a=document.createElement('a');
    a.href='data:text/html;charset=utf-8,'+encodeURIComponent(html);
    a.download=`${animId}-fullscreen.html`;a.click();
  };

  const exportWebM=async()=>{
    const canvas=canvasRef.current;if(!canvas||exporting)return;
    setExporting(true);
    try{
      const stream=canvas.captureStream(30);
      const rec=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp9'});
      const chunks=[];
      rec.ondataavailable=e=>chunks.push(e.data);
      rec.onstop=()=>{
        const blob=new Blob(chunks,{type:'video/webm'});
        const url=URL.createObjectURL(blob);
        const a=document.createElement('a');a.href=url;a.download=`${animId}.webm`;a.click();
        URL.revokeObjectURL(url);setExporting(false);
      };
      rec.start();
      setTimeout(()=>rec.stop(),Math.min(anim.period(params)*2000+500,9000));
    }catch{setExporting(false);}
  };

  const bg=getBg();

  return (
    <div style={{position:"fixed",inset:0,overflow:"hidden",fontFamily:"'DM Mono','Fira Code',monospace"}}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500;600&display=swap" rel="stylesheet"/>

      {/* CANVAS */}
      <canvas ref={canvasRef} style={{position:"absolute",inset:0,display:"block"}}/>

      {/* No logo overlay */}
      {!img&&(
        <div style={{position:"absolute",inset:0,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:12,background:"#07070d",pointerEvents:"none"}}>
          <div style={{width:60,height:60,border:`2px dashed ${anim.color}44`,borderRadius:14,display:"flex",alignItems:"center",justifyContent:"center",fontSize:24,color:anim.color+"44"}}>{anim.icon}</div>
          <p style={{fontSize:12,color:"#333355"}}>Upload un logo pour voir l'animation</p>
        </div>
      )}

      {/* PANEL TOGGLE */}
      <button onClick={()=>setPanelOpen(o=>!o)} style={{
        position:"absolute",top:14,left:panelOpen?298:14,
        transition:"left .3s cubic-bezier(.4,0,.2,1)",
        width:34,height:34,borderRadius:9,
        background:"rgba(10,10,20,.9)",backdropFilter:"blur(12px)",
        border:"1px solid rgba(255,255,255,.07)",
        color:anim.color,fontSize:13,cursor:"pointer",
        display:"flex",alignItems:"center",justifyContent:"center",
        zIndex:200,boxShadow:"0 4px 20px rgba(0,0,0,.6)",
      }}>{panelOpen?"←":"☰"}</button>

      {/* FLOATING PANEL */}
      <div style={{
        position:"absolute",top:0,left:0,bottom:0,width:284,
        transform:panelOpen?"translateX(0)":"translateX(-100%)",
        transition:"transform .3s cubic-bezier(.4,0,.2,1)",
        background:"rgba(7,7,13,.94)",backdropFilter:"blur(20px)",
        borderRight:"1px solid rgba(255,255,255,.06)",
        display:"flex",flexDirection:"column",zIndex:199,
        overflowY:"auto",
      }}>
        {/* Panel header */}
        <div style={{padding:"14px 14px 12px",borderBottom:"1px solid rgba(255,255,255,.06)",flexShrink:0}}>
          <button onClick={onBack} style={{display:"flex",alignItems:"center",gap:6,background:"none",border:"none",cursor:"pointer",color:"#4a4a70",fontSize:10,fontFamily:"inherit",padding:0,marginBottom:12}}>
            ← Retour galerie
          </button>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <span style={{fontSize:22,color:anim.color}}>{anim.icon}</span>
            <div>
              <p style={{fontSize:13,fontWeight:600,color:"#e2e0f0",margin:0}}>{anim.label}</p>
              <p style={{fontSize:9,color:"#333355",marginTop:2,lineHeight:1.4}}>{anim.desc}</p>
            </div>
          </div>
          <div style={{marginTop:10,height:2,background:`linear-gradient(90deg,${anim.color},transparent)`,borderRadius:1,opacity:.4}}/>
        </div>

        <div style={{flex:1,padding:"14px",display:"flex",flexDirection:"column",gap:20,overflowY:"auto"}}>

          {/* Upload */}
          <div>
            <p style={{fontSize:8,letterSpacing:".15em",color:"#333355",textTransform:"uppercase",marginBottom:7}}>Logo</p>
            <div onClick={()=>fileRef.current.click()} onDrop={e=>{e.preventDefault();const f=e.dataTransfer.files[0];if(f)onUpload(f);}} onDragOver={e=>e.preventDefault()}
              style={{border:`1px dashed ${anim.color}33`,borderRadius:8,padding:"10px 12px",cursor:"pointer",display:"flex",alignItems:"center",gap:10}}>
              {logo
                ?<><img src={logo} alt="" style={{width:36,height:36,objectFit:"contain",borderRadius:6,flexShrink:0}}/>
                    <div><p style={{fontSize:10,color:anim.color}}>Logo chargé</p><p style={{fontSize:9,color:"#333355"}}>Cliquer pour changer</p></div></>
                :<><div style={{width:32,height:32,border:`1px dashed ${anim.color}33`,borderRadius:6,display:"flex",alignItems:"center",justifyContent:"center",fontSize:14,color:anim.color+"44",flexShrink:0}}>⬆</div>
                    <p style={{fontSize:10,color:"#333355"}}>Upload un logo</p></>
              }
            </div>
            <input ref={fileRef} type="file" accept="image/*" style={{display:"none"}} onChange={e=>{if(e.target.files[0])onUpload(e.target.files[0]);}}/>
          </div>

          {/* Params */}
          <div>
            <p style={{fontSize:8,letterSpacing:".15em",color:"#333355",textTransform:"uppercase",marginBottom:12}}>Paramètres</p>
            {anim.schema.map(s=>{
              const val=params[s.id];
              if(s.type==='range') return (
                <div key={s.id} style={{marginBottom:14}}>
                  <div style={{display:"flex",justifyContent:"space-between",marginBottom:5}}>
                    <span style={{fontSize:10,color:"#5a5a80"}}>{s.label}</span>
                    <span style={{fontSize:10,fontWeight:600,color:anim.color}}>
                      {typeof val==='number'?val.toFixed(val%1===0?0:1):val}{s.unit&&s.unit!==""?" "+s.unit:""}
                    </span>
                  </div>
                  <div style={{position:"relative"}}>
                    <div style={{position:"absolute",top:"50%",left:0,right:0,height:3,background:"#1a1a28",borderRadius:3,transform:"translateY(-50%)",pointerEvents:"none"}}/>
                    <div style={{position:"absolute",top:"50%",left:0,width:`${((val-s.min)/(s.max-s.min))*100}%`,height:3,background:anim.color,borderRadius:3,transform:"translateY(-50%)",pointerEvents:"none"}}/>
                    <input type="range" min={s.min} max={s.max} step={s.step} value={val}
                      onChange={e=>setParam(s.id,parseFloat(e.target.value))}
                      style={{position:"relative",width:"100%",appearance:"none",background:"transparent",height:16,outline:"none",cursor:"pointer",accentColor:anim.color}}/>
                  </div>
                </div>
              );
              if(s.type==='select') return (
                <div key={s.id} style={{marginBottom:14}}>
                  <p style={{fontSize:10,color:"#5a5a80",marginBottom:6}}>{s.label}</p>
                  <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
                    {s.opts.map(o=>(
                      <button key={o} onClick={()=>setParam(s.id,o)}
                        style={{padding:"4px 10px",border:val===o?`1px solid ${anim.color}`:"1px solid #1a1a28",borderRadius:5,cursor:"pointer",background:val===o?anim.color+"22":"transparent",color:val===o?anim.color:"#4a4a70",fontSize:9,fontFamily:"inherit"}}>
                        {o}
                      </button>
                    ))}
                  </div>
                </div>
              );
              if(s.type==='color') return (
                <div key={s.id} style={{marginBottom:14,display:"flex",alignItems:"center",gap:10}}>
                  <span style={{fontSize:10,color:"#5a5a80",flex:1}}>{s.label}</span>
                  <div style={{width:28,height:28,borderRadius:7,background:val,border:"2px solid rgba(255,255,255,.1)",cursor:"pointer",overflow:"hidden",position:"relative"}}>
                    <input type="color" value={val||'#ffffff'} style={{position:"absolute",inset:"-4px",width:"calc(100%+8px)",height:"calc(100%+8px)",opacity:0,cursor:"pointer"}}
                      onChange={e=>setParam(s.id,e.target.value)}/>
                  </div>
                  <span style={{fontSize:9,color:"#333355",fontFamily:"monospace"}}>{val}</span>
                </div>
              );
              return null;
            })}
          </div>

          {/* Background */}
          <div>
            <p style={{fontSize:8,letterSpacing:".15em",color:"#333355",textTransform:"uppercase",marginBottom:8}}>Fond</p>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:5}}>
              {BG_OPTS.map(b=>(
                <button key={b.id} onClick={()=>setBgId(b.id)}
                  style={{padding:"7px 10px",border:bgId===b.id?`1px solid ${anim.color}`:"1px solid #1a1a28",borderRadius:6,cursor:"pointer",background:bgId===b.id?anim.color+"18":"transparent",color:bgId===b.id?anim.color:"#4a4a70",fontSize:9,fontFamily:"inherit",display:"flex",alignItems:"center",gap:6}}>
                  {b.val&&<span style={{width:9,height:9,borderRadius:"50%",background:b.val,border:"1px solid rgba(255,255,255,.15)",flexShrink:0}}/>}
                  {b.label}
                </button>
              ))}
            </div>
            {bgId==="custom"&&(
              <div style={{display:"flex",alignItems:"center",gap:8,marginTop:8}}>
                <div style={{width:26,height:26,borderRadius:6,background:bgCustom,border:"1px solid rgba(255,255,255,.1)",overflow:"hidden",position:"relative"}}>
                  <input type="color" value={bgCustom} style={{position:"absolute",inset:"-4px",width:"calc(100%+8px)",height:"calc(100%+8px)",opacity:0,cursor:"pointer"}}
                    onChange={e=>setBgCustom(e.target.value)}/>
                </div>
                <span style={{fontSize:9,color:"#4a4a70",fontFamily:"monospace"}}>{bgCustom}</span>
              </div>
            )}
          </div>

        </div>

        {/* Panel footer */}
        <div style={{padding:"12px 14px",borderTop:"1px solid rgba(255,255,255,.06)",display:"flex",gap:6,flexShrink:0}}>
          <button onClick={exportHTML} style={{flex:1,padding:"8px",background:anim.color+"22",border:`1px solid ${anim.color}44`,borderRadius:6,color:anim.color,fontSize:9,cursor:"pointer",fontFamily:"inherit",fontWeight:600}}>
            ⬇ HTML
          </button>
          <button onClick={exportWebM} disabled={exporting||!img} style={{flex:1,padding:"8px",background:"transparent",border:"1px solid #1a1a28",borderRadius:6,color:exporting?"#333355":"#4a4a70",fontSize:9,cursor:exporting?"default":"pointer",fontFamily:"inherit"}}>
            {exporting?"⏳ ...":"⬇ WebM"}
          </button>
        </div>
      </div>

      {/* BOTTOM BAR */}
      <div style={{
        position:"absolute",bottom:0,left:0,right:0,height:46,
        background:"rgba(7,7,13,.9)",backdropFilter:"blur(16px)",
        borderTop:"1px solid rgba(255,255,255,.06)",
        display:"flex",alignItems:"center",padding:"0 14px",gap:10,zIndex:198,
      }}>
        <button onClick={togglePlay} style={{width:30,height:30,borderRadius:8,border:"none",background:playing?anim.color+"33":"#7c5cfc55",color:playing?anim.color:"#fff",cursor:"pointer",fontSize:12,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
          {playing?"⏸":"▶"}
        </button>
        <button onClick={()=>{if(img)startAnim(params);}} style={{width:30,height:30,borderRadius:8,border:"1px solid rgba(255,255,255,.07)",background:"transparent",color:"#4a4a70",cursor:"pointer",fontSize:11,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>↺</button>
        <span style={{fontSize:11,fontWeight:600,color:anim.color,minWidth:90,flexShrink:0}}>{anim.icon} {anim.label}</span>
        <div style={{flex:1,height:3,background:"rgba(255,255,255,.06)",borderRadius:3,overflow:"hidden"}}>
          <div style={{height:"100%",width:`${progress*100}%`,background:anim.gradient,borderRadius:3,transition:"width .05s linear"}}/>
        </div>
        <span style={{fontSize:9,color:"#333355",minWidth:28,textAlign:"right"}}>{Math.round(progress*100)}%</span>
      </div>

      <style>{`
        ::-webkit-scrollbar{width:3px;background:transparent}
        ::-webkit-scrollbar-thumb{background:#252538;border-radius:3px}
        input[type=range]{-webkit-appearance:none;appearance:none}
        input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:14px;border-radius:50%;background:${anim.color};cursor:pointer;border:2px solid rgba(0,0,0,.4)}
      `}</style>
    </div>
  );
}

// ─── ROOT APP (ROUTER) ────────────────────────────────────────────────────────
export default function App() {
  const [page,     setPage]     = useState("home");
  const [selAnim,  setSelAnim]  = useState(null);
  const [logo,     setLogo]     = useState(null);
  const [img,      setImg]      = useState(null);

  const handleUpload = (file) => {
    if(!file||!file.type.startsWith('image/'))return;
    const reader=new FileReader();
    reader.onload=e=>{
      const src=e.target.result;
      const image=new Image();
      image.onload=()=>{setLogo(src);setImg(image);};
      image.src=src;
    };
    reader.readAsDataURL(file);
  };

  const goAnim=(id)=>{setSelAnim(id);setPage("anim");};
  const goHome=()=>{setPage("home");};

  if(page==="anim"&&selAnim){
    return <AnimPage animId={selAnim} img={img} logo={logo} onBack={goHome} onUpload={handleUpload}/>;
  }
  return <HomePage logo={logo} img={img} onUpload={handleUpload} onSelect={goAnim}/>;
}

// ─── EXPORT HTML BUILDER ─────────────────────────────────────────────────────
function buildExportHTML(logoSrc, animId, params, bg) {
  const frames={
    pulse:`const ph=(Math.sin(t*p.speed*PI2)+1)/2;const s=1+(E[p.easing](ph)-.5)*(p.amplitude/100)*2;fill();draw(ctx,img,W,H,{sx:s,sy:s});`,
    float:`const y=H/2+Math.sin(t*p.speed*PI2)*p.amplitude;const rot=Math.sin(t*p.speed*PI2*.7)*p.tilt*(Math.PI/180);fill();draw(ctx,img,W,H,{y,rot});`,
    neon:`const ph=(Math.sin(t*p.speed*PI2)+1)/2;const bl=p.minBlur+(p.maxBlur-p.minBlur)*((1-Math.cos(Math.PI*ph))/2);fill();for(let i=4;i>=1;i--)draw(ctx,img,W,H,{glow:{c:p.color,b:bl*i*.6},alpha:.15});draw(ctx,img,W,H,{glow:{c:p.color,b:bl*.2}});`,
    glitch:`if(!_s){const o=document.createElement('canvas');o.width=W;o.height=H;const oc=o.getContext('2d');const ms=Math.min(W,H),mw=Math.min(img.width,ms*.6),iw=mw,ih=img.height*(mw/img.width);oc.drawImage(img,W/2-iw/2,H/2-ih/2,iw,ih);const src=oc.getImageData(0,0,W,H).data;_s=[0,1,2].map(ci=>{const c=document.createElement('canvas');c.width=W;c.height=H;const cc=c.getContext('2d');const id=cc.createImageData(W,H);for(let i=0;i<src.length;i+=4){id.data[i+ci]=src[i+ci];id.data[i+3]=src[i+3];}cc.putImageData(id,0,0);return c;});}const g=Math.random()<p.frequency/100*.12;fill();ctx.save();ctx.globalCompositeOperation='screen';ctx.globalAlpha=.9;const jx=g?(Math.random()-.5)*p.split*2:0,jy=g?(Math.random()-.5)*8:0;ctx.drawImage(_s[0],-p.split+jx,jy);ctx.drawImage(_s[1],0,0);ctx.drawImage(_s[2],p.split-jx,-jy);ctx.restore();`,
    particles:`if(!_pts){const N=p.count||350;const o=document.createElement('canvas');o.width=W;o.height=H;const oc=o.getContext('2d');const ms=Math.min(W,H),mw=Math.min(img.width,ms*.6),iw=mw,ih=img.height*(mw/img.width);const ix=W/2-iw/2,iy=H/2-ih/2;oc.drawImage(img,ix,iy,iw,ih);const data=oc.getImageData(ix,iy,iw,ih).data;const step=Math.max(1,Math.floor(Math.sqrt(iw*ih/N)));const ca=[];for(let r=0;r<ih;r+=step)for(let c=0;c<iw;c+=step){const i=(r*iw+c)*4;if(data[i+3]>40)ca.push({hx:ix+c,hy:iy+r});}for(let i=ca.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[ca[i],ca[j]]=[ca[j],ca[i]];}_pts=ca.slice(0,N).map(({hx,hy})=>({hx,hy,angle:Math.random()*PI2,phase:Math.random()*PI2,sp:.5+Math.random()*.8}));}fill();draw(ctx,img,W,H,{alpha:.06});_pts.forEach(pt=>{const angle=pt.angle+t*p.speed*pt.sp;const r=p.orbitRadius*(.4+.6*Math.abs(Math.sin(t*.6+pt.phase)));ctx.beginPath();ctx.arc(pt.hx+Math.cos(angle)*r,pt.hy+Math.sin(angle)*r,1.3,0,PI2);ctx.fillStyle=p.color+'dd';ctx.fill();});`,
    reveal:`const dur=1/p.speed,total=dur+p.hold+dur,ct=t%total;const ef=E[p.easing]||E.sine;const prog=ct<dur?ef(ct/dur):ct<dur+p.hold?1:1-ef((ct-dur-p.hold)/dur);fill();ctx.save();ctx.beginPath();const d=p.direction;if(d==='left')ctx.rect(0,0,W*prog,H);else if(d==='right')ctx.rect(W*(1-prog),0,W*prog,H);else if(d==='top')ctx.rect(0,0,W,H*prog);else if(d==='bottom')ctx.rect(0,H*(1-prog),W,H*prog);else{ctx.rect(W/2-W*prog/2,H/2-H*prog/2,W*prog,H*prog);}ctx.clip();draw(ctx,img,W,H);ctx.restore();`,
  };
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>${animId}</title>
<style>*{margin:0;padding:0}body,html{background:${bg};overflow:hidden;width:100%;height:100%}canvas{display:block}</style>
</head><body><canvas id="c"></canvas>
<script>
const PI2=Math.PI*2,BG="${bg}",p=${JSON.stringify(params)};
let _s=null,_pts=null;
const E={sine:t=>-(Math.cos(Math.PI*t)-1)/2,linear:t=>t,elastic:t=>t<=0?0:t>=1?1:Math.pow(2,-10*t)*Math.sin((t*10-.75)*PI2/3)+1,bounce:t=>{let n=t;if(n<1/2.75)return 7.5625*n*n;if(n<2/2.75){n-=1.5/2.75;return 7.5625*n*n+.75;}if(n<2.5/2.75){n-=2.25/2.75;return 7.5625*n*n+.9375;}n-=2.625/2.75;return 7.5625*n*n+.984375;}};
function draw(ctx,img,W,H,{x=W/2,y=H/2,sx=1,sy=1,alpha=1,rot=0,glow=null}={}){const ms=Math.min(W,H),mw=Math.min(img.width,ms*.6),iw=mw,ih=img.height*(mw/img.width);ctx.save();ctx.globalAlpha=alpha;if(glow){ctx.shadowColor=glow.c;ctx.shadowBlur=glow.b;}ctx.translate(x,y);ctx.rotate(rot);ctx.scale(sx,sy);ctx.drawImage(img,-iw/2,-ih/2,iw,ih);ctx.restore();}
const canvas=document.getElementById('c');
function resize(){canvas.width=innerWidth;canvas.height=innerHeight;}resize();
window.addEventListener('resize',resize);
const img=new Image();
img.onload=function(){
  const ctx=canvas.getContext('2d');
  const start=performance.now();
  function fill(){ctx.fillStyle=BG;ctx.fillRect(0,0,canvas.width,canvas.height);}
  function tick(now){
    const t=(now-start)/1000,W=canvas.width,H=canvas.height;
    ${frames[animId]||frames.pulse}
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
};
img.src="${logoSrc}";
</script></body></html>`;
}