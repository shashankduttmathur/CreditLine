import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const dbdir=mkdtempSync(join(tmpdir(),'creditlens-test-'));
const PORT=process.env.TEST_API_PORT||'3101';
const ML_PORT=process.env.TEST_ML_PORT||'8101';
const root=new URL('../',import.meta.url);
const base='http://127.0.0.1:'+PORT;
const pythonBase='http://127.0.0.1:'+ML_PORT;
const SAMPLE={monthly_income:62000,monthly_debt:18000,employment_months:48,utilization_pct:40,late_payments_12m:1};
let apiProcess,mlProcess,record;
async function waitFor(url){
  for(let i=0;i<100;i++){
    try {const r=await fetch(url);if(r.ok)return;}
    catch{}
    await new Promise(r=>setTimeout(r,150));
  }
  throw new Error('Service did not become healthy: '+url);
}
function run(cmd,args,env={}){
  const proc=spawn(cmd,args,{cwd:root,env:{...process.env,...env},stdio:['ignore','pipe','pipe']});
  proc.stdout.on('data',d=>{});proc.stderr.on('data',d=>{});
  return proc;
}
async function request(path,opts={}){
  const response=await fetch(base+path,opts);
  return [response.status,await response.json()];
}
function post(input){return request('/api/assessments',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(input)});}
before(async()=>{
  mlProcess=run(process.env.PYTHON||'python',['-m','uvicorn','ml_service.app:app','--host','127.0.0.1','--port',ML_PORT],{OPENBLAS_NUM_THREADS:'1',OMP_NUM_THREADS:'1'});
  apiProcess=run(process.execPath,['server/index.mjs'],{PORT,ML_URL:pythonBase,DB_PATH:join(dbdir,'test.sqlite')});
  await waitFor(base+'/api/health');
});
after(async()=>{
  for(const p of [apiProcess,mlProcess]){if(p&&p.exitCode===null){p.kill('SIGTERM');await new Promise(r=>{p.once('exit',r);setTimeout(r,1500).unref();});}}
  rmSync(dbdir,{recursive:true,force:true});
});

test('health confirms Node, SQLite and Python',async()=>{
 const [status,h]=await request('/api/health');assert.equal(status,200);assert.equal(h.sqlite,'ok');assert.equal(h.python.educational_only,true);
});
test('model documents artificial data only',async()=>{
 const [status,m]=await request('/api/model');assert.equal(status,200);assert.equal(m.sample_count,6000);assert.equal(m.test_count,1200);assert.match(m.notice,/Synthetic/);
});
test('valid assessment returns synthetic probability, DTI and explanation',async()=>{
 const [status,r]=await post(SAMPLE);assert.equal(status,201);record=r;
 assert.match(r.id,/^[a-f0-9-]{36}$/);assert.equal(r.result.debt_to_income_pct,29.03);
 assert.equal(r.result.data_source,'synthetic_loan_demo');assert.equal(r.result.status,'educational_only_human_review_required');
 assert.ok(r.result.synthetic_event_probability>=0&&r.result.synthetic_event_probability<=1);assert.equal(r.result.factors.length,6);
});
test('history and detail retrieve the persisted SQLite record',async()=>{
 const [hs,h]=await request('/api/assessments');assert.equal(hs,200);assert.equal(h.items.length,1);assert.equal(h.items[0].id,record.id);
 const [ds,d]=await request('/api/assessments/'+record.id);assert.equal(ds,200);assert.deepEqual(d,record);
 assert.equal((await request('/api/assessments/00000000-0000-0000-0000-000000000000'))[0],404);
});
test('unknown demographic field, missing field and excessive DTI rejected without storage',async()=>{
 for(const input of [{...SAMPLE,age:40},{...SAMPLE,monthly_income:0},{...SAMPLE,monthly_debt:100000},{...SAMPLE,late_payments_12m:1.5},{...SAMPLE,monthly_income:'62000'}]){
  const [s,b]=await post(input);assert.equal(s,422);
 }
 const [s,h]=await request('/api/assessments');assert.equal(s,200);assert.equal(h.items.length,1);
});
test('malformed JSON and wrong content type rejected',async()=>{
 const [s]=await request('/api/assessments',{method:'POST',headers:{'content-type':'application/json'},body:'{'});assert.equal(s,400);
 const [w]=await request('/api/assessments',{method:'POST',headers:{'content-type':'text/plain'},body:'hello'});assert.equal(w,415);
});
test('audit event created atomically with exactly one valid assessment',async()=>{
 const [s,a]=await request('/api/audit');assert.equal(s,200);assert.equal(a.items.length,1);assert.equal(a.items[0].assessment_id,record.id);assert.equal(a.items[0].action,'synthetic_assessment_created');
});
test('API unknown route returns 404',async()=>{assert.equal((await request('/api/no-such-route'))[0],404);});
test('built React entry point is served',async(t)=>{
 if(!existsSync(new URL('../dist/index.html',import.meta.url))) {t.skip('Run npm run build first');return;}
 const r=await fetch(base+'/');assert.equal(r.status,200);assert.match(await r.text(),/CreditLens/);
});
