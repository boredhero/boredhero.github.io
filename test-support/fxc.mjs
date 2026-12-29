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
const start=hlsl.indexOf('bool f_fruitingPlant');
const section=hlsl.slice(start);
function change(name,re,sub){
 const src=hlsl.slice(0,start)+section.replace(re,sub);
 if(src===hlsl) throw Error(name);
 return [name,src];
}
const tests={
 leaves:[change("omitLeaf",/^f_frTomatoLeaf.*$/m,""),change("omitStem",/^f_trussStem.*$/m,"")],
 truss:[change("omitTruss",/^f_frTruss.*$/m,""),change("removeTrussLoop",/\(\w+ < 3\); \(\w+\+\+\)\)/,"false; )")],
 inner:[["break",hlsl.replace(/(f_trussJoin[^\n]*;\nif \(\(\w+ < 1.0\)\)\n\{\n)return;/,"$1break;")],["noJoin",hlsl.replace(/^f_trussJoin.*;\n(?=if \(\(\w+ < 1.0\)\))/m,"")]],
 loop:[change("manual",/\{ for\(int ([a-z0-9]+) = \{0\}; \(\1 < 3\); \(\1\+\+\)\)/,"{ [unroll] for(int $1=0;$1<3;$1++)"),change("forced",/\{ for\(int ([a-z0-9]+) = \{0\}; \(\1 < 3\); \(\1\+\+\)\)/,"{ [loop] for(int $1=0;$1<3;$1++)")],
};
for(const [name,src] of tests[group]){
 writeFileSync(path+name+'.fx',src);
 const start=Date.now();
 const result=spawnSync(fxc,['/nologo','/T','ps_5_0','/E','main','/O2','/D','ANGLE_ENABLE_LOOP_FLATTEN=1','/Fc',path+name+'.asm','/Fo',path+'.cso',path+name+'.fx'],{encoding:'utf8',timeout:165000});
 const message=[key,name,Date.now()-start,result.status,result.stdout,result.stderr,result.error].join(" ");
 console.log(message);appendFileSync('garden-results/times.txt',message+'\n');
}
