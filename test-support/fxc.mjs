// Compile ANGLE's translated HLSL outside the browser so FXC can report diagnostics.
// The three @@ placeholders are generated at link/draw time. Supply test I/O here.
import { readFileSync,writeFileSync,appendFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
const [key, fxc, group]=process.argv.slice(2);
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
const kind=hlsl.match(/bool f_fruitingPlant\w*\(in float2 \w+, in int (\w+)/)[1];
const branch = n => 'if (('+kind+' == '+n+'))';
const flavors = [1,20,24,23,22,21,10];
const tests = {
  target: [
    ["ink",hlsl.replace("o.c1=out_outDye;","o.c1=0;").replace("o.c2=out_outWho;","o.c2=0;")],
    ["noID",hlsl.replace("o.c2=out_outWho;","o.c2=0;")],
    ["noDye",hlsl.replace("o.c1=out_outDye;","o.c1=0;")],
  ],
  first: flavors.slice(0,4).map(n=>["omit"+n,hlsl.replace(branch(n),'if (false)')]),
  last: flavors.slice(4).map(n=>["omit"+n,hlsl.replace(branch(n),'if (false)')]),
  control: [
    ["independent",flavors.slice(1).reduce((s,n)=>s.replace("else\n{\n"+branch(n),"{\n"+branch(n)),hlsl)],
    ["floatID",hlsl.replace(/static int (\w+) = \{0\};/g,'static float $1 = {0};')],
    ["forceLoop",hlsl.replaceAll('for(int','[loop] for(int')],
    ["branch",hlsl.replaceAll('if (('+kind+' ==','[branch] if (('+kind+' ==')],
  ]
};
for(const [name,src] of tests[group]){
 writeFileSync(path+name+'.fx',src);
 const start=Date.now();
 const result=spawnSync(fxc,['/nologo','/T','ps_5_0','/E','main','/O2','/D','ANGLE_ENABLE_LOOP_FLATTEN=1','/Fc',path+name+'.asm','/Fo',path+'.cso',path+name+'.fx'],{encoding:'utf8',timeout:100000});
 const message=[key,name,Date.now()-start,result.status,result.stdout,result.stderr,result.error].join(" ");
 console.log(message);appendFileSync('garden-results/times.txt',message+'\n');
}
