// Compile ANGLE's translated HLSL outside the browser so FXC can report diagnostics.
// The three @@ placeholders are generated at link/draw time. Supply test I/O here.
import { readFileSync,writeFileSync,appendFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
const [key, fxc]=process.argv.slice(2);
const path='garden-results/'+key;
const src=readFileSync(path+'.hlsl','utf8');
const names=[...src.matchAll(/^static float4 (out_out\w+) =/gm)].map(m=>m[1]);
let inputs="float4 pos:SV_Position",assign="gl_FragCoord=pos;", slot=0;
for(const [,spec,name,len] of src.matchAll(/^static ((?:nointerpolation)? \w+) (_uv\w+)(?:\[(\d+)\])? =/gm)) {
 for(let i=0;i<Number(len||1);++i) {
   inputs+=', '+spec+' var'+slot+' : TEXCOORD'+slot;
   assign+=name+(len?'['+i+']':'')+'=var'+slot+';';
   slot++;
 }
}
if(names.length!==3)throw Error('missing outputs '+key+names);
const out='struct PS_OUTPUT {'+names.map((_,i)=>'float4 c'+i+': SV_Target'+i+';').join('')+'};\nPS_OUTPUT generateOutput(){PS_OUTPUT o;'+names.map((n,i)=>'o.c'+i+'='+n+';').join('')+'return o;}';
const hlsl=src.replace('@@ PIXEL OUTPUT @@',out).replace('@@ PIXEL MAIN PARAMETERS @@',inputs).replace('@@ MAIN PROLOGUE @@',assign);
writeFileSync(path+'.fx',hlsl);
for(const opt of ['/O2','/Od']) {
 const start=Date.now();
 const result=spawnSync(fxc,['/nologo','/T','ps_5_0','/E','main',opt,'/D','ANGLE_ENABLE_LOOP_FLATTEN=1','/Fc',path+opt.slice(1)+'.asm','/Fo',path+'.cso',path+'.fx'],{encoding:'utf8',timeout:300000});
 const message=[key,opt,Date.now()-start,result.status,result.stdout,result.stderr,result.error].join(" ");
 console.log(message);appendFileSync('garden-results/times.txt',message+'\n');
 if(result.status===0) break;
}
