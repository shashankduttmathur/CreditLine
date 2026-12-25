import React, {useState, useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import './styles.css';

const SAMPLE={monthly_income:62000,monthly_debt:18000,employment_months:48,utilization_pct:40,late_payments_12m:1};
const fields=[
 ['monthly_income','Monthly income','₹','10000','300000','0.01','Gross monthly income of a fictional applicant.'],
 ['monthly_debt','Monthly debt obligations','₹','0','450000','0.01','Combined recurring debt instalments.'],
 ['employment_months','Employment history','mo','0','600','1','Months of employment in this artificial scenario.'],
 ['utilization_pct','Credit utilization','%','0','150','0.1','Outstanding revolving balance ÷ limit × 100.'],
 ['late_payments_12m','Late payments in last 12 months','count','0','12','1','Number of missed or late instalments.']
];
const currency=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:0}).format(n);
const time=s=>new Date(s).toLocaleString([], {dateStyle:'medium',timeStyle:'short'});
async function api(path,options={}){
 const r=await fetch('/api'+path,options);
 const j=await r.json();
 if(!r.ok) throw new Error(j.error+(j.details && Array.isArray(j.details)?': '+j.details.map(x=>typeof x==='string'?x:x.msg).join('; '):''));
 return j;
}
function App(){
 const [form,setForm]=useState({...SAMPLE}), [selected,setSelected]=useState(null),[history,setHistory]=useState([]),[model,setModel]=useState(null),[health,setHealth]=useState(false),[audit,setAudit]=useState([]),[tab,setTab]=useState('scoring'),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const dti=Number(form.monthly_income)>0?Number(form.monthly_debt)/Number(form.monthly_income)*100:NaN;
 async function refresh(){
    try{
      const [h,a,m,he]=await Promise.all([api('/assessments'),api('/audit'),api('/model'),api('/health')]);
      setHistory(h.items);setAudit(a.items);setModel(m);setHealth(he.ok);
    }catch(e){setHealth(false);setError(e.message);}
 }
 useEffect(()=>{refresh()},[]);
 async function submit(e){
   e.preventDefault();setError('');setBusy(true);
   try{
      if(Object.values(form).some(v=>v===''))throw new Error('All fields are required.');
      if(dti>150)throw new Error('Monthly debt must not exceed 150% of income for this teaching model.');
      const input=Object.fromEntries(Object.entries(form).map(([k,v])=>[k,Number(v)]));
      const record=await api('/assessments',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(input)});
      setSelected(record);await refresh();
   }catch(e){setError(e.message)}finally{setBusy(false)}
 }
 async function selectRecord(id){try{const item=await api('/assessments/'+id);setSelected(item);setForm(item.input);setTab('scoring');setError('')}catch(e){setError(e.message)}}
 const result=selected?.result;
 const percent=result?result.synthetic_event_probability*100:0;
 return <div className="app">
  <header className="topbar"><div className="brand"><span className="logo" aria-hidden="true">CL</span><div><strong>CreditLens</strong><small>INTELLIGENT CREDIT SCORING</small></div></div><div className="connection"><span className={'dot '+(health?'green':'amber')}></span>{health?'Services connected':'Services unavailable'}</div></header>
  <main className="shell">
   <div className="intro"><div><p className="eyebrow">MCA PROJECT · EDUCATIONAL PROTOTYPE</p><h1>A clearer view of credit risk.</h1><p className="lede">Explore how financial variables influence a synthetic machine-learning estimate, with transparent explanations and an audit trail.</p></div><div className="stamp">DEMO<span>NOT FOR LENDING</span></div></div>
   <div className="notice"><b>Teaching demonstration only.</b> Enter fictional scenarios, never real applicant information. Estimates use generated data and must not be used to approve, reject, price, or prioritize real loans.</div>
   <nav className="tabs" aria-label="Main navigation">{[['scoring','Assessment'],['history','History & audit'],['model','Model details']].map(([id,label])=><button key={id} className={tab===id?'active':''} onClick={()=>{setTab(id);setError('')}} aria-current={tab===id?'page':undefined}>{label}</button>)}</nav>
   {error&&<div className="error" role="alert">{error} <button aria-label="Dismiss error" onClick={()=>setError('')}>×</button></div>}
   {tab==='scoring'&&<div className="grid">
    <section className="card formCard"><div className="section-head"><span className="num">01</span><div><h2>Applicant scenario</h2><p>Financial characteristics only. No names or demographics.</p></div></div>
    <form onSubmit={submit}><div className="field-grid">
    {fields.map(([k,label,unit,min,max,step,help])=><label key={k} className={'field '+(k==='late_payments_12m'?'wide':'')}><span>{label}</span><div className="input-wrap"><input required type="number" min={min} max={max} step={step} value={form[k]} onChange={e=>setForm({...form,[k]:e.target.value})}/><span>{unit}</span></div><small>{help}</small></label>)}</div>
    <div className="dti"><div><strong>Debt-to-income ratio</strong><span>Calculated automatically</span></div><b>{Number.isFinite(dti)?dti.toFixed(1)+'%':'—'}</b></div>
    <div className="actions"><button type="submit" className="primary" disabled={busy}>{busy?'Analyzing…':'Run synthetic assessment'} <span aria-hidden="true">→</span></button><button type="button" className="secondary" onClick={()=>{setForm({...SAMPLE});setError('')}}>Reset example</button></div>
    </form></section>
    <section className="card resultCard"><div className="section-head"><span className="num">02</span><div><h2>Model explanation</h2><p>Simulated event probability and additive contributions.</p></div></div>
    {result?<><div className="result-top"><div><p className="eyebrow">SYNTHETIC EVENT PROBABILITY</p><div className="score">{percent.toFixed(1)}<span>%</span></div><p className="muted">Human review required · educational output</p></div><div className="gauge" style={{'--p':percent+'%'}} role="img" aria-label={'Synthetic probability '+percent.toFixed(1)+' percent'}><div><b>{percent.toFixed(0)}%</b><small>SIMULATED</small></div></div></div>
    <div className="rule"/><div className="factor-top"><h3>Influential factors</h3><small>Log-odds vs training mean</small></div>
    {result.factors.map(f=><div className="factor" key={f.feature}><span>{f.label}</span><div className="mini-bar"><i className={f.log_odds_contribution>=0?'positive':'negative'} style={{width:Math.min(100,Math.abs(f.log_odds_contribution)/Math.max(.1,...result.factors.map(x=>Math.abs(x.log_odds_contribution)))*100)+'%'}}/></div><b>{f.log_odds_contribution>0?'+':''}{f.log_odds_contribution.toFixed(2)}</b></div>)}
    <p className="tiny">Positive values increase the model's artificial event estimate; negative values decrease it. They are not causal explanations or lending advice.</p>
    <div className="record"><strong>Stored assessment</strong><small>{selected.id.slice(0,8)} · {time(selected.created_at)}</small></div></>:<div className="empty"><div className="circle-icon">↗</div><h3>Ready for a demonstration</h3><p>Run the example to view the generated probability, model contributions and a stored assessment record.</p></div>}
    </section></div>}
   {tab==='history'&&<div className="card full"><div className="section-head"><span className="num">03</span><div><h2>Assessment history</h2><p>Local SQLite records for up to 100 recent artificial scenarios.</p></div></div>
    <div className="table-wrap"><table><thead><tr><th>Reference</th><th>Created</th><th>Income / month</th><th>DTI</th><th>Simulated event</th><th>Action</th></tr></thead><tbody>{history.map(r=><tr key={r.id}><td>{r.id.slice(0,8)}</td><td>{time(r.created_at)}</td><td>{currency(r.input.monthly_income)}</td><td>{r.result.debt_to_income_pct}%</td><td>{(r.result.synthetic_event_probability*100).toFixed(1)}%</td><td><button className="textBtn" onClick={()=>selectRecord(r.id)}>View →</button></td></tr>)}{!history.length&&<tr><td colSpan="6">No recorded scenarios yet.</td></tr>}</tbody></table></div><h3 className="audit-head">Audit trail</h3><div className="table-wrap"><table><thead><tr><th>Event</th><th>Assessment</th><th>Time</th></tr></thead><tbody>{audit.map(a=><tr key={a.id}><td>Artificial assessment created</td><td>{a.assessment_id.slice(0,8)}</td><td>{time(a.created_at)}</td></tr>)}{!audit.length&&<tr><td colSpan="3">No audit records.</td></tr>}</tbody></table></div>
   </div>}
   {tab==='model'&&<div className="card full"><div className="section-head"><span className="num">04</span><div><h2>Model and data documentation</h2><p>Transparent experimental limitations and reproducibility.</p></div></div>
    {model?<><div className="stats">{[['Synthetic examples',model.sample_count.toLocaleString()],['Training / test',model.train_count+' / '+model.test_count],['Synthetic ROC-AUC',model.roc_auc],['Synthetic Brier',model.brier]].map(([label,val])=><div key={label}><small>{label}</small><b>{val}</b></div>)}</div>
    <div className="model-grid"><article><h3>How it works</h3><p>Deterministic artificial data (seed 42) → train/test split → standardized logistic regression → probability and log-odds contributions. The target is a randomly generated artificial event, not observed default.</p><p><b>Version:</b> {model.model_version}</p></article><article><h3>Not a production risk engine</h3><p>No real loan outcomes, no applicant identities, no demographic predictors and no automated lending decisions. Synthetic holdout metrics cannot establish real-world validity or fairness.</p><p><b>Separate research:</b> The accompanying UCI credit card analysis is an independent historical benchmark and not used by this app model.</p></article></div></>:<p>No model information available. Please start the Python service.</p>}</div>}
   <footer><span>CreditLens · MCA Summer Training Submission</span><span>React · Node.js · FastAPI · SQLite</span></footer>
  </main>
 </div>
}
createRoot(document.getElementById('root')).render(<App/>);
