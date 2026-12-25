import { createServer } from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomUUID } from 'node:crypto';
import { mkdirSync, existsSync, readFileSync, statSync } from 'node:fs';
import { resolve, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT || 3001);
const mlURL = process.env.ML_URL || 'http://127.0.0.1:8000';
const dbPath = process.env.DB_PATH || join(root, 'data', 'credit_demo.sqlite');
if (dbPath !== ':memory:') mkdirSync(dirname(dbPath), { recursive: true });
const db = new DatabaseSync(dbPath);
db.exec(`PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;
CREATE TABLE IF NOT EXISTS assessments (
  id TEXT PRIMARY KEY, created_at TEXT NOT NULL,
  input_json TEXT NOT NULL, result_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS audit_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  assessment_id TEXT NOT NULL REFERENCES assessments(id),
  action TEXT NOT NULL, created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS ix_assessments_created_at ON assessments(created_at DESC);
CREATE INDEX IF NOT EXISTS ix_audit_assessment_id ON audit_events(assessment_id);
`);
const bounds = {
  monthly_income:[10000,300000,false], monthly_debt:[0,450000,false],
  employment_months:[0,600,true], utilization_pct:[0,150,false],
  late_payments_12m:[0,12,true]
};
function httpError(status,message,details) {return Object.assign(new Error(message),{status,details});}
function validate(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw httpError(422,'Expected a JSON object');
  const unknown = Object.keys(input).filter(k=>!(k in bounds));
  if (unknown.length) throw httpError(422,'Unknown input fields',unknown);
  const result = {};
  const errors = [];
  for (const [key,[lo,hi,integer]] of Object.entries(bounds)) {
    const v=input[key];
    if (typeof v !== 'number' || !Number.isFinite(v) || (integer && !Number.isInteger(v)) || v<lo || v>hi)
      errors.push(`${key}: expected ${integer?'integer':'number'} in [${lo}, ${hi}]`);
    else result[key]=v;
  }
  if (!errors.length && result.monthly_debt > result.monthly_income*1.5)
    errors.push('monthly_debt: cannot exceed 150% of monthly income in the synthetic dataset');
  if (errors.length) throw httpError(422,'Invalid scenario',errors);
  return result;
}
function json(res,status,body) {
  res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'});
  res.end(JSON.stringify(body));
}
async function bodyJSON(req) {
  const type = req.headers['content-type'] || '';
  if (!type.toLowerCase().startsWith('application/json'))
    throw httpError(415,'Content-Type must be application/json');
  let body='';
  for await (const part of req) {
    body += part.toString();
    if (Buffer.byteLength(body)>16000) throw httpError(413,'JSON body too large');
  }
  try {return JSON.parse(body);} catch {throw httpError(400,'Invalid JSON');}
}
async function ml(path,opts={}) {
  let r;
  try {
    r=await fetch(mlURL+path,{...opts,signal:AbortSignal.timeout(10000)});
  } catch { throw httpError(503,'Python ML service unavailable; start it and try again'); }
  let obj;
  try {obj=await r.json();} catch {throw httpError(502,'Invalid Python ML response');}
  if(!r.ok) throw httpError(r.status===422?422:502,'Python ML service could not process this request',obj.detail);
  return obj;
}
function mapRow(row) {
  return {id:row.id,created_at:row.created_at,input:JSON.parse(row.input_json),result:JSON.parse(row.result_json)};
}
function persist(input,result) {
  const id=randomUUID(),created_at=new Date().toISOString();
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare('INSERT INTO assessments(id,created_at,input_json,result_json) VALUES(?,?,?,?)')
      .run(id,created_at,JSON.stringify(input),JSON.stringify(result));
    db.prepare('INSERT INTO audit_events(assessment_id,action,created_at) VALUES(?,?,?)')
      .run(id,'synthetic_assessment_created',created_at);
    db.exec('COMMIT');
    return {id,created_at,input,result};
  } catch(err) {db.exec('ROLLBACK'); throw err;}
}
const mime={'.html':'text/html; charset=utf-8','.js':'application/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.ico':'image/x-icon'};
const dist=join(root,'dist');
function serve(req,res,path) {
  if(req.method!=='GET' && req.method!=='HEAD') throw httpError(405,'Method not allowed');
  let file=resolve(dist,'.'+(path==='/'?'/index.html':path));
  if(file!==dist && !file.startsWith(dist+'/') && !file.startsWith(dist+'\\')) throw httpError(404,'Not found');
  if(!existsSync(file)||!statSync(file).isFile()) {
    if(path.includes('.')) throw httpError(404,'Not found');
    file=join(dist,'index.html');
  }
  if(!existsSync(file)) throw httpError(404,'React build not found. Run npm run build or use npm run dev.');
  res.writeHead(200,{'content-type':mime[extname(file)]||'application/octet-stream','x-content-type-options':'nosniff','cache-control':extname(file)==='.html'?'no-cache':'public,max-age=3600'});
  res.end(req.method==='HEAD'?undefined:readFileSync(file));
}
const server=createServer(async(req,res)=>{
  try {
    const url=new URL(req.url,'http://127.0.0.1');
    const path=decodeURIComponent(url.pathname);
    if(path==='/api/health'&&req.method==='GET') {
      const mlHealth=await ml('/health');
      db.prepare('SELECT 1').get();
      return json(res,200,{ok:true,node:'ok',sqlite:'ok',python:mlHealth});
    }
    if(path==='/api/model'&&req.method==='GET') return json(res,200,await ml('/model'));
    if(path==='/api/assessments'&&req.method==='POST') {
      const input=validate(await bodyJSON(req));
      const result=await ml('/score',{method:'POST',body:JSON.stringify(input),headers:{'content-type':'application/json'}});
      if (result.data_source!=='synthetic_loan_demo' || !Number.isFinite(result.synthetic_event_probability)
          || result.synthetic_event_probability<0 || result.synthetic_event_probability>1)
        throw httpError(502,'Unexpected ML model response');
      return json(res,201,persist(input,result));
    }
    if(path==='/api/assessments'&&req.method==='GET') {
      const rows=db.prepare('SELECT * FROM assessments ORDER BY created_at DESC LIMIT 100').all();
      return json(res,200,{items:rows.map(mapRow)});
    }
    const match=path.match(/^\/api\/assessments\/([a-fA-F0-9-]{36})$/);
    if(match&&req.method==='GET') {
      const row=db.prepare('SELECT * FROM assessments WHERE id=?').get(match[1]);
      if(!row) throw httpError(404,'Assessment not found');
      return json(res,200,mapRow(row));
    }
    if(path==='/api/audit'&&req.method==='GET') {
      return json(res,200,{items:db.prepare('SELECT * FROM audit_events ORDER BY id DESC LIMIT 100').all()});
    }
    if(path.startsWith('/api/')) throw httpError(404,'API route not found');
    serve(req,res,path);
  } catch(err) {
    if(!res.headersSent) json(res,err.status||500,{error:err.status?err.message:'Internal service error',...(err.details?{details:err.details}:{})});
    else res.end();
    if(!err.status) console.error(err);
  }
});
server.listen(port,'127.0.0.1',()=>console.log(`CreditLens API/UI http://127.0.0.1:${port} | SQLite ${dbPath}`));
for(const sig of ['SIGTERM','SIGINT']) process.on(sig,()=>server.close(()=>{db.close();process.exit(0);}));
