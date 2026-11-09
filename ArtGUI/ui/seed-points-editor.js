import {lineSeeds,manualSeeds,maxSeeds,planeSeeds,sampleFlat,seedPreviewLimit} from './seed-points-model.js';
import {parseNumericJson,setNumber,stringifyNumericJson} from './numeric-json.js';

const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const format=n=>n.toLocaleString();
const name=path=>path.split(/[\\/]/).at(-1);
const numeric=(key,label,value,step='any')=>`<label class="expr-number"><span>${label}</span><input type="number" step="${step}" data-seed-value="${key}" value="${escape(value)}"></label>`;
const vector=(key,label,values)=>`<fieldset class="seed-vector"><legend>${label}</legend>
  ${['X','Y','Z'].map((axis,i)=>numeric(key+i,axis,values[i])).join('')}</fieldset>`;
const flat=points=>Float64Array.from(points.flat());
const triples=values=>Array.from({length:values.length/3},(_,i)=>{
  const point=[];
  for(let axis=0;axis<3;axis++)setNumber(point,axis,values[3*i+axis],'float');
  return point;
});

export function createSeedPointsEditor({references,readCloud,getViewer,showOverlay,onCommit,onClose}){
  let state=null;
  function close(){
    if(!state)return;
    state.request?.abort();
    clearTimeout(state.timer);
    state.overlay?.dispose();
    state=null;
  }

  function open(host,params){
    close();
    const refs=references();
    const existing=Array.isArray(params.start_points)?params.start_points:[];
    const defaults=existing.length?existing:[[0,0,0]];
    state={
      host,params,refs,method:existing.length?'manual':refs.length?'cloud':'plane',
      cloud:{id:refs[0]?.id||'',mode:'stride',n:10},
      plane:{axis:'XY',center:[0,0,0],width:100,height:100,mode:'count',u:10,v:10},
      line:{start:[0,0,0],end:[100,0,0],count:10},
      manual:stringifyNumericJson(defaults),result:null
    };
    render();
    host.querySelector('[data-seed-value=method]').focus();
  }

  function render(){
    const s=state,host=s.host;
    const option=(value,label,active)=>`<option value="${escape(value)}" ${value===active?'selected':''}>${escape(label)}</option>`;
    const select=(key,label,choices,active)=>`<label class="expr-number"><span>${label}</span><select data-seed-value="${key}">
      ${choices.map(([value,text])=>option(value,text,active)).join('')}</select></label>`;
    let controls;
    if(s.method==='cloud'){
      const {id,mode,n}=s.cloud,ref=s.refs.find(item=>item.id===id);
      controls=select('cloud','Point cloud',s.refs.length?s.refs.map(item=>[item.id,name(item.path)]):[['','No project point clouds']],id)+
        (ref?`<p class="field-help">Mapped coordinates: <span translate="no">${escape(ref.config.axes.map(i=>ref.columns[i]).join(', '))}</span></p>`:'<p class="field-help">Import a CSV or TSV point cloud into the Project panel first.</p>')+
        `<div class="expr-pair">${select('sampling','Sampling',[['all','Use all points'],['stride','Every Nth point'],['limit','Limit to N points']],mode)}
        ${mode==='all'?'':numeric('n',mode==='limit'?'Maximum seeds':'N',n,1)}</div>`+
        (mode==='limit'?'<p class="field-help">Takes a repeatable sample across the full cloud.</p>':'');
    }else if(s.method==='plane'){
      const p=s.plane;
      controls=select('axis','Plane',[['XY','XY'],['XZ','XZ'],['YZ','YZ']],p.axis)+vector('center','Grid center',p.center)+
        `<div class="expr-pair">${numeric('width','Width',p.width)}${numeric('height','Height',p.height)}</div>`+
        select('density','Grid density',[['count','Point count'],['spacing','Spacing']],p.mode)+
        `<div class="expr-pair">${numeric('u',p.mode==='count'?'Columns':'Horizontal spacing',p.u,p.mode==='count'?1:'any')}
        ${numeric('v',p.mode==='count'?'Rows':'Vertical spacing',p.v,p.mode==='count'?1:'any')}</div>`;
    }else if(s.method==='line'){
      controls=vector('start','Start',s.line.start)+vector('end','End',s.line.end)+numeric('count','Point count',s.line.count,1);
    }else{
      controls=`<label class="expr-seeds"><span>Point coordinates as JSON</span>
        <textarea data-seed-value="manual" spellcheck="false" translate="no">${escape(s.manual)}</textarea></label>
        <p class="field-help">Enter an array of [x, y, z] coordinates.</p>`;
    }
    host.innerHTML=`<div class="expression-editor seed-editor">
      <div class="seed-navigation"><button type="button" class="button" data-seed-cancel>Back to operation</button>
      <button type="button" class="button" data-seed-fit disabled>Fit seeds</button></div>
      <section class="expr-preview"><div class="expr-preview-head"><h3>Seed preview</h3>
        <span class="seed-legend"><i></i>Selected seeds <span data-source-legend ${s.method==='cloud'?'':'hidden'}><i></i>Source cloud</span></span>
      </div><canvas width="440" height="150" role="img" aria-label="Seed positions"></canvas></section>
      <section>${select('method','Source method',[['cloud','Project point cloud'],['plane','Plane grid'],['line','Line'],['manual','Manual points']],s.method)}
      <div class="seed-controls">${controls}</div></section>
      <div class="seed-totals" aria-live="polite"></div>
      <p class="expr-preview-status" role="status"></p>
      <p class="field-help seed-budget"></p>
      <div class="seed-buttons"><button type="button" class="button" data-seed-cancel>Cancel</button>
      <button type="button" class="button primary" data-seed-apply disabled>Apply seeds</button></div>
    </div>`;
    host.querySelectorAll('[data-seed-cancel]').forEach(button=>button.onclick=onClose);
    host.querySelector('[data-seed-fit]').onclick=()=>s.overlay?.fit();
    host.querySelector('[data-seed-apply]').onclick=()=>{
      if(s!==state||!s.result?.coordinates.length)return;
      onCommit(s.params,triples(s.result.coordinates));
      onClose();
    };
    for(const input of host.querySelectorAll('[data-seed-value]')){
      const key=input.dataset.seedValue;
      input.addEventListener(input.tagName==='SELECT'?'change':'input',()=>{
        const rerender=()=>{
          render();
          host.querySelector(`[data-seed-value="${key}"]`).focus();
        };
        const val=input.type==='number'?input.valueAsNumber:input.value;
        if(key==='method'){s.method=val;rerender();return;}
        if(key==='sampling'){s.cloud.mode=val;rerender();return;}
        if(key==='density'){s.plane.mode=val;rerender();return;}
        if(key==='cloud'){s.cloud.id=val;rerender();return;}
        else if(key==='manual')s.manual=val;
        else if(s.method==='cloud')s.cloud.n=val;
        else if(s.method==='plane'){
          if(key.startsWith('center'))s.plane.center[Number(key.at(-1))]=val;
          else s.plane[key]=val;
        }else if(key==='count')s.line.count=val;
        else s.line[key.slice(0,-1)][Number(key.at(-1))]=val;
        update(250);
      });
    }
    update(0);
  }

  function update(delay){
    const s=state,host=s.host;
    s.request?.abort();
    clearTimeout(s.timer);
    s.result=null;
    const status=host.querySelector('[role=status]');
    const canvas=host.querySelector('canvas');
    const apply=host.querySelector('[data-seed-apply]');
    apply.disabled=true;
    apply.textContent='Apply seeds';
    host.querySelector('.seed-totals').textContent='';
    host.querySelector('.seed-budget').textContent='';
    host.querySelector('[data-seed-fit]').disabled=true;
    canvas.getContext('2d')?.clearRect(0,0,canvas.width,canvas.height);
    s.overlay?.dispose();s.overlay=null;
    status.textContent=s.method==='cloud'&&s.cloud.id?'Reading project point cloud…':'';
    const controller=new AbortController();
    s.request=controller;
    const current=()=>s===state&&!controller.signal.aborted&&host.isConnected;
    s.timer=setTimeout(async()=>{
      try{
        let result;
        if(s.method==='cloud'){
          result=await readCloud(s.cloud.id,{mode:s.cloud.mode,n:s.cloud.n},controller.signal,progress=>{
            if(current())status.textContent='Reading point cloud · '+format(progress.valid)+' valid points';
          });
        }else{
          const {plane,line}=s;
          const points=s.method==='plane'?planeSeeds({...plane,plane:plane.axis}):s.method==='line'?lineSeeds(line.start,line.end,line.count):manualSeeds(parseNumericJson(s.manual));
          const coordinates=flat(points);
          result={coordinates,preview:sampleFlat(coordinates,seedPreviewLimit),selected:points.length};
        }
        if(!current())return;
        paint(canvas,result);
        host.querySelector('.seed-totals').textContent=(result.total!==undefined?format(result.total)+' cloud points · ':'')+format(result.selected)+' selected seeds';
        const over=result.selected>maxSeeds;
        status.textContent=over?'More than '+format(maxSeeds)+' seeds. Increase N or use Limit to N points.':!result.selected?'No valid seeds.':
          'Showing '+format(result.preview.length/3)+' of '+format(result.selected)+' seeds'+(result.invalid?' · '+format(result.invalid)+' invalid CSV rows skipped':'');
        const limit=s.params.n_points;
        if(Number.isSafeInteger(limit)&&limit>0&&result.selected){
          host.querySelector('.seed-budget').textContent=format(limit)+' trace points per seed · up to '+format(BigInt(limit)*BigInt(result.selected))+' trace points';
        }
        s.result=result;
        apply.disabled=over||!result.selected;
        if(!apply.disabled)apply.textContent='Apply '+format(result.selected)+' seeds';
        if(getViewer()&&result.preview.length){
          try{
            const overlay=await showOverlay(result,s.method==='cloud'?s.cloud.id:null,current);
            if(!current()){overlay?.dispose();return;}
            s.overlay=overlay;
            host.querySelector('[data-seed-fit]').disabled=!overlay;
          }catch{status.textContent+=' · 3D markers unavailable';}
        }
      }catch(error){if(current())status.textContent=error.message;}
    },delay);
  }
  return {open,close,activeFor:params=>state?.params===params&&!!state,active:()=>!!state};
}

function paint(canvas,result){
  const ctx=canvas.getContext('2d');
  if(!ctx||!result.preview.length)return;
  const {width,height}=canvas;
  const groups=[[result.cloud,'#a3adbb',1.4],[result.preview,'#1267d9',2.2]];
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(const [points] of groups)if(points)for(let i=0;i<points.length;i++){
    const axis=i%3;
    lo[axis]=Math.min(lo[axis],points[i]);hi[axis]=Math.max(hi[axis],points[i]);
  }
  const [a,b]=[0,1,2].sort((i,j)=>(hi[j]-lo[j])-(hi[i]-lo[i]));
  const scale=Math.min((width-24)/Math.max(hi[a]-lo[a],1e-9),(height-24)/Math.max(hi[b]-lo[b],1e-9));
  for(const [points,color,radius] of groups)if(points){
    ctx.fillStyle=color;
    ctx.beginPath();
    for(let i=0;i<points.length;i+=3){
      const x=width/2+(points[i+a]-(lo[a]/2+hi[a]/2))*scale;
      const y=height/2-(points[i+b]-(lo[b]/2+hi[b]/2))*scale;
      if(!Number.isFinite(x)||!Number.isFinite(y))continue;
      ctx.moveTo(x+radius,y);ctx.arc(x,y,radius,0,2*Math.PI);
    }
    ctx.fill();
  }
}
