export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const ease=(x,mode="smooth")=>{x=clamp(x);return mode==="linear"?x:mode==="out"?1-(1-x)**3:mode==="spring"?1+(1.7+1)*(x-1)**3+1.7*(x-1)**2:x*x*(3-2*x)};
export const uid=()=>globalThis.crypto?.randomUUID?.()??Math.random().toString(36).slice(2);
export const presets={vertical:[720,1280],landscape:[1280,720],square:[960,960]};
export const effects=["slide","zoom","fade","spin","float","type"];
export const palette=["#ff6500","#17191f","#f7f5ef","#ffffff"];
export function layer(type="text",props={}){
 return {id:uid(),type,name:type==="text"?"Texte":type==="shape"?"Forme":"Icône",text:"Nouveau texte",x:.5,y:.5,w:.72,h:.16,scale:1,rotation:0,opacity:1,color:"#ffffff",size:64,start:0,end:4,effect:"slide",easing:"out",icon:"spark",...props};
}
export function makeProject(prompt="",opts={}){
 const format=opts.format in presets?opts.format:"vertical";
 const raw=String(prompt).trim().slice(0,2000);
 const brand=(opts.brand||raw.match(/\b5[A-Z0-9]{2,15}\b/i)?.[0]||"5MOTION").trim().slice(0,32)||"5MOTION";
 const accent=/bleu|blue/i.test(raw)?"#3994ff":/vert|green/i.test(raw)?"#58cf95":/violet|purple/i.test(raw)?"#aa80ff":"#ff6500";
 const lines=Array.isArray(opts.lines)?opts.lines.filter(x=>typeof x==="string").slice(0,12):[];
 const copy=lines.length?lines:[raw?raw.split(/[.!?\n]/)[0].trim().slice(0,85)||"Une idée ?":"Une idée ?","Donne vie à tes idées.","Crée. Anime. Transforme.",brand];
 const duration=clamp(Number(opts.duration)||16,4,60);
 const d=duration/copy.length;
 const scenes=copy.map((s,i)=>({id:uid(),name:"Scène "+(i+1),duration:d,bg:i%2?"#f7f5ef":"#17191f",transition:"wipe",layers:[
 layer("shape",{name:"Accent 3D",x:.5,y:.57,w:.42,h:.32,color:accent,effect:"spin",end:d,icon:"layers"}),
 layer("icon",{name:"Icône flottante",x:.5,y:.56,w:.22,h:.18,color:i%2?"#17191f":"#ffffff",effect:"float",icon:["spark","layers","grid","pen"][i%4],end:d}),
 layer("text",{name:"Titre",text:s,x:.5,y:.22,size:72,color:i%2?"#17191f":"#ffffff",effect:"slide",end:d}),
 layer("text",{name:"Signature",text:brand,x:.5,y:.89,size:30,color:accent,effect:"fade",end:d})
 ]}));
 return {version:1,title:brand+" — Studio",prompt:raw,format,fps:30,accent,scenes};
}
export const total=p=>p.scenes.reduce((s,x)=>s+x.duration,0);
export function atTime(p,t){
 let time=clamp(t,0,Math.max(0,total(p)-.00001)),offset=0;
 for(let i=0;i<p.scenes.length;i++){const s=p.scenes[i];if(time<offset+s.duration)return {scene:s,index:i,local:time-offset};offset+=s.duration}
 return {scene:p.scenes[0],index:0,local:0};
}
export function validate(p){
 if(!p||p.version!==1||!Object.hasOwn(presets,p.format)||![24,30,60].includes(p.fps)||!Array.isArray(p.scenes)||!p.scenes.length||p.scenes.length>20||typeof p.title!=="string"||typeof p.accent!=="string")throw Error("Projet invalide");
 const ids=new Set();
 const unique=id=>{if(typeof id!=="string"||ids.has(id))throw Error("Identifiant invalide");ids.add(id)};
 const hex=x=>typeof x==="string"&&/^#[0-9a-f]{6}$/i.test(x);
 if(!hex(p.accent))throw Error("Palette invalide");
 for(const s of p.scenes){unique(s.id);if(!Number.isFinite(s.duration)||s.duration<.25||s.duration>60||!hex(s.bg)||!Array.isArray(s.layers)||s.layers.length>40)throw Error("Scène invalide");
 for(const l of s.layers){unique(l.id);if(!["text","shape","icon"].includes(l.type)||!effects.includes(l.effect)||!hex(l.color)||typeof l.text!=="string"||l.text.length>1000||typeof l.name!=="string"||!["linear","smooth","out","spring"].includes(l.easing)||!["spark","layers","grid","pen"].includes(l.icon))throw Error("Calque invalide");
 for(const k of ["x","y","w","h","scale","rotation","opacity","size","start","end"])if(!Number.isFinite(l[k]))throw Error("Propriété invalide : "+k);
 if(l.start<0||l.end<=l.start||l.end>s.duration+.00001||l.x<0||l.x>1||l.y<0||l.y>1||l.w<=0||l.w>2||l.h<=0||l.h>2||l.scale<=0||l.scale>4||Math.abs(l.rotation)>3600||l.opacity<0||l.opacity>1||l.size<8||l.size>250)throw Error("Calque hors limites");
 }}
 if(total(p)>120)throw Error("Durée maximale : 120 s");return p;
}
function icon(ctx,kind,s){
 ctx.lineWidth=s*.09;ctx.lineJoin="round";ctx.lineCap="round";
 if(kind==="layers"){for(let j=-1;j<=1;j++){const y=j*s*.25;ctx.beginPath();ctx.moveTo(-s*.6,y);ctx.lineTo(0,y-s*.27);ctx.lineTo(s*.6,y);ctx.lineTo(0,y+s*.27);ctx.closePath();ctx.stroke()}}
 else if(kind==="grid"){for(const x of [-.58,.08])for(const y of [-.58,.08])ctx.fillRect(x*s,y*s,.5*s,.5*s)}
 else if(kind==="pen"){ctx.beginPath();ctx.moveTo(-s*.48,s*.58);ctx.lineTo(-s*.27,-s*.16);ctx.lineTo(s*.38,-s*.65);ctx.lineTo(s*.67,-s*.35);ctx.lineTo(s*.19,s*.36);ctx.closePath();ctx.fill()}
 else {ctx.beginPath();for(let j=0;j<8;j++){const a=j*Math.PI/4,r=j%2?s*.23:s*.67;const x=Math.cos(a)*r,y=Math.sin(a)*r;j?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.closePath();ctx.fill()}
}
function wrap(ctx,text,max){const rows=[];let row="";for(const word of text.split(/\s+/)){const q=row?row+" "+word:word;if(row&&ctx.measureText(q).width>max){rows.push(row);row=word}else row=q}if(row)rows.push(row);return rows.slice(0,5)}
export function draw(ctx,p,t){
 const W=ctx.canvas.width,H=ctx.canvas.height,unit=Math.min(W,H)/720;
 const {scene:s,index,local}=atTime(p,t);ctx.save();ctx.clearRect(0,0,W,H);ctx.fillStyle=s.bg;ctx.fillRect(0,0,W,H);
 ctx.fillStyle=s.bg==="#f7f5ef"?"#17191f12":"#ffffff10";for(let x=22*unit;x<W;x+=46*unit)for(let y=22*unit;y<H;y+=46*unit)ctx.fillRect(x,y,2*unit,2*unit);
 for(const l of s.layers){if(local<l.start||local>=l.end)continue;const u=local-l.start,entry=ease(u/.55,l.easing),exit=clamp((l.end-local)/.22),a=clamp(entry),q=unit*l.scale;
 ctx.save();ctx.globalAlpha=clamp(l.opacity*exit*(l.effect==="fade"||l.effect==="slide"?a:1));ctx.translate(l.x*W+(l.effect==="slide"?(1-entry)*W*.15:0),l.y*H+(l.effect==="float"?Math.sin(u*3)*18*unit:0));ctx.rotate((l.rotation+(l.effect==="spin"?Math.sin(u*2)*16:0))*Math.PI/180);
 const sc=l.effect==="zoom"?Math.max(.01,entry):1;ctx.scale(sc,sc);
 ctx.fillStyle=l.color;ctx.strokeStyle=l.color;
 if(l.type==="shape"){const w=l.w*W*q/unit,h=l.h*H*q/unit,tilt=l.effect==="spin"?Math.cos(u*1.8)*.22:0;ctx.transform(1,tilt,tilt*.45,1,0,0);ctx.shadowColor="#00000055";ctx.shadowBlur=25*unit;ctx.shadowOffsetY=15*unit;ctx.fillStyle="#00000060";ctx.beginPath();ctx.roundRect(-w/2+13*unit,-h/2+18*unit,w,h,22*unit);ctx.fill();ctx.shadowBlur=0;ctx.shadowOffsetY=0;ctx.fillStyle=l.color;ctx.beginPath();ctx.roundRect(-w/2,-h/2,w,h,22*unit);ctx.fill();ctx.fillStyle="#ffffff28";ctx.fillRect(-w/2+12*unit,-h/2+12*unit,w-24*unit,3*unit)}
 else if(l.type==="icon"){icon(ctx,l.icon,Math.min(l.w*W,l.h*H)*q/unit*.6)}
 else{let val=l.text;if(l.effect==="type")val=val.slice(0,Math.ceil(val.length*clamp(u/1.3)));ctx.font="800 "+Math.round(l.size*q)+"px system-ui,sans-serif";ctx.textAlign="center";ctx.textBaseline="middle";const rows=wrap(ctx,val,l.w*W);rows.forEach((r,i)=>ctx.fillText(r,0,(i-(rows.length-1)/2)*l.size*q*1.08,l.w*W))}
 ctx.restore();
 }
 if(index>0&&local<.23&&s.transition==="wipe"){const x=W*ease(local/.23);ctx.fillStyle=p.accent;ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(W,0);ctx.lineTo(W,H);ctx.lineTo(Math.max(0,x-W*.16),H);ctx.closePath();ctx.fill()}
 ctx.restore();
}
