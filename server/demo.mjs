import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const venv=join(root,'.venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');
const python=process.env.PYTHON || (existsSync(venv)?venv:'python');
if(!existsSync(join(root,'dist','index.html'))) {
  console.error('React build missing. Run npm ci && npm run build first.'); process.exit(1);
}
const children=[
 spawn(python,['-m','uvicorn','ml_service.app:app','--host','127.0.0.1','--port','8000'],{cwd:root,stdio:'inherit',env:{...process.env,OPENBLAS_NUM_THREADS:'1'}}),
 spawn(process.execPath,['server/index.mjs'],{cwd:root,stdio:'inherit'}),
];
let stopped=false;
function stop(code=0) {
 if(stopped)return;
 stopped=true;
 for(const child of children) if(child.exitCode===null)child.kill('SIGTERM');
 process.exitCode=code;
}
for(const child of children){
 child.on('error',e=>{console.error(e.message);stop(1)});
 child.on('exit',(code,signal)=>{if(!stopped) stop(code||0)});
}
process.on('SIGINT',()=>stop());process.on('SIGTERM',()=>stop());
