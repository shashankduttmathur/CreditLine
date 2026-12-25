"""Educational benchmark on the UCI Default of Credit Card Clients dataset.
Not a lending model. Requires pandas, numpy, scikit-learn, matplotlib, xlrd.
Download https://archive.ics.uci.edu/static/public/350/default+of+credit+card+clients.zip,
extract the XLS file, then run python credit_benchmark.py from the same directory.
"""
from pathlib import Path
import json
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.linear_model import LogisticRegression
from sklearn.ensemble import RandomForestClassifier, HistGradientBoostingClassifier
from sklearn.dummy import DummyClassifier
from sklearn.metrics import (roc_auc_score, average_precision_score, brier_score_loss,
    accuracy_score, precision_score, recall_score, f1_score, confusion_matrix, roc_curve, precision_recall_curve)
from sklearn.calibration import calibration_curve
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
ROOT=Path(__file__).resolve().parent
raw=pd.read_excel(ROOT/'default of credit card clients.xls',header=1)
target='default payment next month'
Y=raw[target].astype(int)
financial=['LIMIT_BAL','PAY_0','PAY_2','PAY_3','PAY_4','PAY_5','PAY_6']+[f'BILL_AMT{i}' for i in range(1,7)]+[f'PAY_AMT{i}' for i in range(1,7)]
X=raw[financial].copy()
assert not X.isna().any().any()
assert (X['LIMIT_BAL']>0).all()
X['recent_utilization']=X['BILL_AMT1']/X['LIMIT_BAL']
X['mean_utilization']=X[[f'BILL_AMT{i}' for i in range(1,7)]].mean(axis=1)/X['LIMIT_BAL']
X['late_months']=(X[['PAY_0','PAY_2','PAY_3','PAY_4','PAY_5','PAY_6']]>0).sum(axis=1)
assert set(Y.unique())=={0,1}
assert not {'SEX','AGE','MARRIAGE','EDUCATION','ID',target}.intersection(X.columns)
indices=np.arange(len(X))
train,hold=train_test_split(indices,test_size=.40,stratify=Y,random_state=42)
cal,rest=train_test_split(hold,train_size=.375,stratify=Y.iloc[hold],random_state=42)
val,test=train_test_split(rest,train_size=.40,stratify=Y.iloc[rest],random_state=42)
assert len(set(train)|set(cal)|set(val)|set(test))==len(X)
def logit(p):
    p=np.clip(p,1e-6,1-1e-6);return np.log(p/(1-p)).reshape(-1,1)
models={'Prevalence baseline':DummyClassifier(strategy='prior'),
 'Logistic regression':make_pipeline(StandardScaler(),LogisticRegression(max_iter=1000,random_state=42)),
 'Random forest':RandomForestClassifier(n_estimators=120,min_samples_leaf=15,max_depth=12,n_jobs=2,random_state=42),
 'Histogram gradient boosting':HistGradientBoostingClassifier(max_iter=120,learning_rate=.08,max_leaf_nodes=15,min_samples_leaf=30,random_state=42)}
def metrics(y,p):
    pred=p>=.5
    return dict(roc_auc=float(roc_auc_score(y,p)),pr_auc=float(average_precision_score(y,p)),brier=float(brier_score_loss(y,p)),
        accuracy=float(accuracy_score(y,pred)),precision=float(precision_score(y,pred,zero_division=0)),recall=float(recall_score(y,pred,zero_division=0)),f1=float(f1_score(y,pred,zero_division=0)),cm=confusion_matrix(y,pred,labels=[0,1]).tolist())
records={}; calibrated={}; val_p={};test_p={}
for name,m in models.items():
    m.fit(X.iloc[train],Y.iloc[train])
    if name=='Prevalence baseline':
        predict=lambda ids,m=m:m.predict_proba(X.iloc[ids])[:,1]
    else:
        c=LogisticRegression(C=1e6,max_iter=1000).fit(logit(m.predict_proba(X.iloc[cal])[:,1]),Y.iloc[cal])
        predict=lambda ids,m=m,c=c:c.predict_proba(logit(m.predict_proba(X.iloc[ids])[:,1]))[:,1]
    val_p[name]=predict(val); test_p[name]=predict(test)
    records[name]={'validation':metrics(Y.iloc[val],val_p[name]),'test':metrics(Y.iloc[test],test_p[name])}
selected=min(models,key=lambda n:records[n]['validation']['brier'])
rng=np.random.default_rng(42);ytest=Y.iloc[test].to_numpy();p=test_p[selected]
audit={}
for group in sorted(raw['SEX'].unique()):
    mask=raw.iloc[test]['SEX'].to_numpy()==group
    yy=ytest[mask];pp=p[mask];mm=metrics(yy,pp);tn,fp=mm['cm'][0];fn,tp=mm['cm'][1]
    audit[str(group)]={'n':int(mask.sum()),'default_rate':float(yy.mean()),'mean_pd':float(pp.mean()),'fpr':float(fp/(fp+tn)),'fnr':float(fn/(fn+tp)),'brier':mm['brier']}
result={'rows':len(X),'defaults':int(Y.sum()),'feature_count':len(X.columns),'missing_financial':int(raw[financial].isna().sum().sum()),'split':{k:{'n':len(v),'defaults':int(Y.iloc[v].sum())} for k,v in [('train',train),('calibration',cal),('validation',val),('test',test)]},'selected':selected,'models':records,'audit':audit,'example':{'rank_low_pd':float(np.quantile(p,.10)),'median_pd':float(np.median(p)),'rank_high_pd':float(np.quantile(p,.90))},'source':'UCI Default of Credit Card Clients, DOI 10.24432/C55S3H'}
(ROOT/'results.json').write_text(json.dumps(result,indent=2))
plt.rcParams.update({'font.size':11,'figure.dpi':150,'axes.spines.top':False,'axes.spines.right':False})
colors=['#8c98a2','#245984','#299d8f','#d67727']
def save(name):
    plt.tight_layout();plt.savefig(ROOT/name,bbox_inches='tight',dpi=180);plt.close()
plt.figure(figsize=(6.3,3.0));plt.bar(['No default','Default'],[(Y==0).sum(),(Y==1).sum()],color=['#245984','#d67727']);plt.ylabel('Records');plt.title('Class distribution: 30,000 historical records')
for i,n in enumerate([(Y==0).sum(),(Y==1).sum()]):plt.text(i,n+400,f'{n:,}',ha='center')
plt.ylim(0,27000);save('class_distribution.png')
plt.figure(figsize=(6.2,3.5))
for (name,pv),color in zip(test_p.items(),colors):
    fpr,tpr,_=roc_curve(ytest,pv);plt.plot(fpr,tpr,label=f"{name} ({records[name]['test']['roc_auc']:.3f})",color=color)
plt.xlabel('False-positive rate');plt.ylabel('True-positive rate');plt.title('ROC curves on held-out test data');plt.legend(fontsize=8,loc='lower right');save('roc.png')
plt.figure(figsize=(6.2,3.4))
for (name,pv),color in zip(test_p.items(),colors):
    pr,re,_=precision_recall_curve(ytest,pv);plt.plot(re,pr,label=f"{name} ({records[name]['test']['pr_auc']:.3f})",color=color)
plt.xlabel('Recall');plt.ylabel('Precision');plt.title('Precision–recall curves on held-out test data');plt.legend(fontsize=8);save('pr.png')
plt.figure(figsize=(6.2,3.4));plt.plot([0,1],[0,1],'--',color='#888',label='Ideal')
for name,color in zip(list(test_p)[1:],colors[1:]):
    obs,mean=calibration_curve(ytest,test_p[name],n_bins=8,strategy='quantile');plt.plot(mean,obs,'o-',color=color,label=name)
plt.xlabel('Mean predicted probability');plt.ylabel('Observed default frequency');plt.title('Calibration diagram (quantile bins)');plt.legend(fontsize=8);save('calibration.png')
cm=np.array(records[selected]['test']['cm']);fig,ax=plt.subplots(figsize=(4.7,3.2));im=ax.imshow(cm,cmap='Blues')
for (i,j),v in np.ndenumerate(cm):ax.text(j,i,f'{v:,}',ha='center',va='center',color='white' if v>cm.max()/2 else '#142c44',fontweight='bold')
ax.set_xticks([0,1],['No default','Default']);ax.set_yticks([0,1],['No default','Default']);ax.set_xlabel('Predicted label (0.50 threshold)');ax.set_ylabel('Observed label');ax.set_title('Selected model: confusion matrix');save('confusion.png')
plt.figure(figsize=(6.2,3.4));names=list(records);xx=np.arange(len(names));plt.bar(xx,[records[n]['test']['roc_auc'] for n in names],color=colors);plt.ylim(0,1);plt.xticks(xx,['Baseline','Logistic','Forest','Boosting']);plt.ylabel('ROC-AUC')
for j,n in enumerate(names):plt.text(j,records[n]['test']['roc_auc']+.025,f"{records[n]['test']['roc_auc']:.3f}",ha='center',fontsize=10)
plt.title('Test ranking performance');save('comparison.png')
print(json.dumps(result,indent=2))
