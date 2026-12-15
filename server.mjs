import http from "node:http";
import {readFile,mkdtemp,rm,stat} from "node:fs/promises";
import {createReadStream,createWriteStream} from "node:fs";
import {pipeline} from "node:stream/promises";
import {Transform} from "node:stream";
import {spawn} from "node:child_process";
import {tmpdir} from "node:os";
import {join,dirname} from "node:path";
import {fileURLToPath} from "node:url";
const root=join(dirname(fileURLToPath(import.meta.url)),"studio");
const port=Number(process.env.PORT||4173),MAX=100*1024*1024;
const staticFiles=new Map([["/","index.html"],["/index.html","index.html"],["/style.css","style.css"],["/app.mjs","app.mjs"],["/engine.mjs","engine.mjs"]]);
const types={html:"text/html; charset=utf-8",css:"text/css; charset=utf-8",mjs:"text/javascript; charset=utf-8"};
let busy=false, directing=false;
const aiModel=process.env.MOTION_AI_MODEL||"";
async function direct(req,res){
 if(!aiModel)return reply(res,503,"Configure MOTION_AI_MODEL and start Ollama locally.");
 if(directing)return reply(res,429,"Director busy");
 directing=true;
 try{
  let body="";for await(const chunk of req){body+=chunk.toString();if(body.length>16000)throw Error("Too large")}
  const input=JSON.parse(body);if(typeof input.prompt!=="string"||input.prompt.length>2000)throw Error("Invalid brief");
  const r=await fetch("http://127.0.0.1:11434/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},signal:AbortSignal.timeout(90000),body:JSON.stringify({model:aiModel,stream:false,format:"json",messages:[{role:"system",content:"You are a French motion design creative director. Return only JSON object with keys lines (array of 3 to 8 short French scene titles, max 80 characters each), palette (one hex accent color), effects (array of scene entrance effects from slide,zoom,fade,spin,float,type). Never add claims not supplied. Do not include code."},{role:"user",content:JSON.stringify({brief:input.prompt,brand:String(input.brand||"").slice(0,32),duration:Number(input.duration)||16})}]})});
  if(!r.ok)throw Error("Local model unavailable");
  const data=JSON.parse((await r.json()).message.content);const lines=Array.isArray(data.lines)?data.lines.filter(x=>typeof x==="string"&&x.trim()).slice(0,8).map(x=>x.trim().slice(0,80)):[];
  if(lines.length<3)throw Error("Invalid response");
  const palette=typeof data.palette==="string"&&/^#[0-9a-f]{6}$/i.test(data.palette)?data.palette:null;
  const effects=Array.isArray(data.effects)?data.effects.slice(0,8).map(x=>["slide","zoom","fade","spin","float","type"].includes(x)?x:"slide"):[];
  res.writeHead(200,{"Content-Type":"application/json"});res.end(JSON.stringify({lines,palette,effects}));
 }catch{reply(res,502,"Local AI unavailable or invalid response")}finally{directing=false}
}
const reply=(res,code,text)=>{if(!res.headersSent)res.writeHead(code,{"Content-Type":"text/plain; charset=utf-8"});res.end(text)};
function ffmpeg(input,output){return new Promise((resolve,reject)=>{const child=spawn("ffmpeg",["-nostdin","-v","error","-y","-i",input,"-t","120","-map","0:v:0","-map","0:a?","-vf","scale=trunc(iw/2)*2:trunc(ih/2)*2","-c:v","libx264","-preset","fast","-crf","21","-pix_fmt","yuv420p","-c:a","aac","-movflags","+faststart",output],{stdio:"ignore"});const timer=setTimeout(()=>child.kill("SIGKILL"),180000);child.once("error",e=>{clearTimeout(timer);reject(e)});child.once("exit",code=>{clearTimeout(timer);code===0?resolve():reject(Error("FFmpeg failed"))})})}
const server=http.createServer(async(req,res)=>{
 res.setHeader("X-Content-Type-Options","nosniff");res.setHeader("Cache-Control","no-store");res.setHeader("Content-Security-Policy","default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; media-src 'self' blob:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'");
 const host=req.headers.host;if(!["127.0.0.1:"+port,"localhost:"+port].includes(host))return reply(res,403,"Local only");
 const path=new URL(req.url,"http://127.0.0.1").pathname;
 if(req.method==="GET"&&staticFiles.has(path)){try{const name=staticFiles.get(path),body=await readFile(join(root,name));res.writeHead(200,{"Content-Type":types[name.split(".").pop()]});return res.end(body)}catch{return reply(res,404,"Not found")}}
 if(req.method==="POST"&&path==="/api/direct"){if(req.headers.origin!=="http://"+host||!String(req.headers["content-type"]).startsWith("application/json"))return reply(res,403,"Invalid origin or format");return direct(req,res)}
 if(req.method!=="POST"||path!=="/api/export/mp4")return reply(res,404,"Not found");
 if(req.headers.origin!=="http://"+host||!String(req.headers["content-type"]).startsWith("video/webm"))return reply(res,403,"Invalid origin or format");
 if(busy)return reply(res,429,"Render already running");
 if(Number(req.headers["content-length"])>MAX)return reply(res,413,"Too large");
 busy=true;let dir;
 try{dir=await mkdtemp(join(tmpdir(),"5motion-"));const input=join(dir,"input.webm"),output=join(dir,"output.mp4");let count=0;await pipeline(req,new Transform({transform(chunk,enc,cb){count+=chunk.length;if(count>MAX)return cb(Error("Too large"));cb(null,chunk)}}),createWriteStream(input));await ffmpeg(input,output);const size=(await stat(output)).size;res.writeHead(200,{"Content-Type":"video/mp4","Content-Length":size});await pipeline(createReadStream(output),res)}catch{if(!res.destroyed)reply(res,500,"Conversion failed")}finally{busy=false;if(dir)await rm(dir,{recursive:true,force:true})}
});
server.requestTimeout=180000;server.listen(port,"127.0.0.1",()=>console.log("5MOTION Studio: http://127.0.0.1:"+port));
