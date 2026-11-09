import {numberText,setNumber} from './numeric-json.js';
import {expressionFunctions} from './expression-preview.js';
import {drawExpressionPreview} from './expression-plot.js';
import {fieldMergeIsFile} from './field-merge-model.js';

const specs = {
  OP_ExprOperation_GridField: {kind:'grid', title:'Grid Field Expression', preview:'Field profile', keys:['expression']},
  OP_Expr_OffsetField: {kind:'offset', title:'Lattice Field Offset', preview:'Offset profile', keys:['expr']},
  Gen_ParametricLineMesh: {kind:'curve', title:'Parametric Line Mesh', preview:'Curve preview', keys:['x_expr','y_expr','z_expr']},
  Gen_SDFVectorFieldLineMesh: {kind:'vector', title:'SDF Vector Field Line Mesh', preview:'Vector field preview', keys:['x_expr','y_expr','z_expr']},
};
export const expressionSpec = keyword => Object.hasOwn(specs,keyword)?specs[keyword]:null;

const esc = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const outputModes = new WeakMap();
const outputValues = new WeakMap();
const curveModes = new WeakMap();
const previewAxes = new WeakMap();
const numericText = (params,key) => Number.isFinite(params[key])?numberText(params,key):'';
const number = (params,key,label,type='float') =>
  `<label class="expr-number"><span>${label}</span><input type="number" step="${type==='integer'?'1':'any'}" data-expr-number="${key}" data-numeric-kind="${type}" value="${esc(numericText(params,key))}"></label>`;
const check = (params,key,label) =>
  `<label class="expr-check"><input type="checkbox" data-expr-text="${key}" ${params[key]?'checked':''}> ${label}</label>`;
const pathInput = (params,key,label,browse) =>
  `<div class="expr-path"><label for="expr-${key}">${label}</label><div class="expr-path-row">
    <input type="text" translate="no" id="expr-${key}" data-expr-text="${key}" value="${esc(params[key])}">
    <button class="button" type="button" data-expr-browse="${key}" ${browse?'':'hidden'}>Browse…</button>
  </div></div>`;
const option = (value,label,active) => `<option value="${esc(value)}" ${value===active?'selected':''}>${esc(label)}</option>`;
const closedKey = p => Object.hasOwn(p,'closedcurve')&&!Object.hasOwn(p,'periodic')?'closedcurve':'periodic';
function defaultAxis(spec,params) {
  if(spec.kind==='vector')return 2;
  const text=params[spec.keys[0]];
  const variables=[...new Set(String(text??'').match(/\b[xyz]\b/g)||[])];
  return variables.length===1?'xyz'.indexOf(variables[0]):0;
}

export function renderExpressionEditor(keyword,params,earlierFields,presets,extraField) {
  const spec=expressionSpec(keyword),{kind,keys}=spec;
  const variables=kind==='curve'?['t','pi']:['x','y','z','pi'];
  const labels=kind==='curve'?['X(t)','Y(t)','Z(t)']:['Vx','Vy','Vz'];
  const axis=previewAxes.get(params)??defaultAxis(spec,params);
  const outputMode=outputModes.get(params)??(fieldMergeIsFile(params.out_gridFieldFile)?'file':'id');
  const curveMode=curveModes.get(params)??(!Object.hasOwn(params,'n_points')&&Object.hasOwn(params,'step_size')?'step_size':'n_points');
  const isScalar=keys.length===1;
  const consumed=new Set(keys);
  const use=(...names)=>names.forEach(name=>consumed.add(name));
  const gridOutput=()=>{
    use('out_gridFieldFile');
    return `<section><h3>Output</h3><label class="expr-inline">Destination
      <select data-expr-output>${option('id','Store as field ID',outputMode)}${option('file','Export to file',outputMode)}</select></label>
      ${pathInput(params,'out_gridFieldFile',outputMode==='id'?'Field ID':'CSV path',outputMode==='file')}
    </section>`;
  };
  const curveSettings=()=>{
    use('t_min','t_max','n_points','step_size','periodic','closedcurve');
    return `<section><h3>Parameter range</h3><div class="expr-pair">${number(params,'t_min','Start t')}${number(params,'t_max','End t')}</div></section>
      <section><h3>Sampling</h3><div class="expr-pair"><label class="expr-number"><span>Sampling method</span>
        <select data-expr-sampling>${option('n_points','Point count',curveMode)}${option('step_size','Step size',curveMode)}</select></label>
        ${number(params,curveMode,curveMode==='n_points'?'Points':'Step size',curveMode==='n_points'?'integer':'float')}</div>
        ${check(params,closedKey(params),'Close curve')}</section>`;
  };
  const vectorSettings=()=>{
    use('inp_meshfile','start_points','n_points','step_size','attraction_strength','projection_width','influence_width');
    const points=Array.isArray(params.start_points)?params.start_points:[];
    return `<section><h3>Geometry &amp; seeds</h3>
      ${pathInput(params,'inp_meshfile','Source geometry',true)}
      <div class="seed-summary"><span>${points.length.toLocaleString()} seed points</span>
        <button type="button" class="button" data-edit-seeds>Edit seed points…</button></div></section>
      <section><details><summary>Tracing &amp; surface interaction</summary>
        <div class="expr-pair">
          ${number(params,'step_size','Step size')}${number(params,'n_points','Point limit','integer')}
          ${number(params,'attraction_strength','Attraction strength')}${number(params,'projection_width','Projection width')}
          ${number(params,'influence_width','Influence width')}
        </div></details></section>`;
  };
  let settings;
  if(kind==='grid')settings=gridOutput();
  else if(kind==='offset'){
    use('Fill');
    settings=`<section><h3>Geometry clipping</h3>${check(params,'Fill','Clip to source geometry (Fill)')}<p class="field-help">Applies to the current lattice field.</p></section>`;
  }else{
    use('out_meshfile');
    settings=(kind==='curve'?curveSettings():vectorSettings())+
      `<section>${pathInput(params,'out_meshfile','Output mesh',true)}</section>`;
  }
  const extras=Object.entries(params).filter(([key])=>!consumed.has(key)).map(([key,value])=>extraField(key,value)).join('');
  const axisLabel=kind==='vector'?'Slice plane':'Profile axis';
  const axisChoices=kind==='vector'?['YZ','XZ','XY']:['X','Y','Z'];
  const picker=kind==='grid'?`<label class="expr-inline">Insert earlier field
    <select data-expr-insert-select ${earlierFields.length?'':'disabled'}><option value="">${earlierFields.length?'Choose a field':'No earlier fields'}</option>
    ${earlierFields.map(({id,key})=>option(id,id+' · Step '+key)).join('')}</select></label>`:'';

  return `<div class="expression-editor" data-expression-editor="${keyword}">
    <section class="expr-preview"><div class="expr-preview-head"><h3>${spec.preview}</h3>
      ${kind==='curve'?'':`<select data-expr-axis aria-label="${axisLabel}">${axisChoices.map((label,i)=>option(i,label,axis)).join('')}</select>`}</div>
      <canvas aria-label="${spec.preview}" role="img"></canvas>
      <p class="expr-preview-status" role="status"></p>
    </section>
    <section><h3>${isScalar?'Expression':kind==='curve'?'Coordinate expressions':'Vector components'}</h3>
      ${keys.map((key,i)=>{
        const label=isScalar?'Expression':labels[i];
        const input=isScalar
          ?`<textarea aria-label="${label}" rows="2" data-expression="${key}" spellcheck="false" translate="no">${esc(params[key])}</textarea>`
          :`<input type="text" aria-label="${label}" value="${esc(params[key])}" data-expression="${key}" spellcheck="false" translate="no">`;
        return `<label class="expr-formula">${isScalar?'':`<span translate="no">${label}</span>`}${input}</label>`;
      }).join('')}
      <div class="expr-insert"><span>Insert</span>
        ${variables.map(v=>`<button type="button" class="button" translate="no" data-expr-insert="${v}">${v}</button>`).join('')}
        <select aria-label="Insert function" data-expr-insert-select><option value="">Functions</option>
          ${expressionFunctions.map(fn=>option(fn+'()',fn+'()')).join('')}</select>
      </div>${picker}
    </section>
    ${settings}
    ${presets||extras?`<section><details><summary>Examples &amp; additional parameters</summary>${presets}${extras}</details></section>`:''}
  </div>`;
}

export function bindExpressionEditor(host,params,{domain,fields,changed,refresh,browse,notify,editSeeds}) {
  const spec=expressionSpec(host.dataset.expressionEditor);
  const query=selector=>host.querySelector(selector);
  const formulas=[...host.querySelectorAll('[data-expression]')];
  const status=query('.expr-preview-status');
  const axis=query('[data-expr-axis]');
  let active=formulas[0],frame=0;
  const paint=()=>{
    if(frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      if(!host.isConnected)return;
      try{
        status.textContent=drawExpressionPreview(query('canvas'),{
          kind:spec.kind,params,domain:domain(),axis:Number(axis?.value??0),fields:fields.map(field=>field.id)
        });
      }catch(error){status.textContent=error.message;}
    });
  };
  for(const input of formulas){
    input.onfocus=()=>{active=input;};
    input.oninput=()=>{params[input.dataset.expression]=input.value;changed();paint();};
  }
  function insert(value){
    const start=active.selectionStart,end=active.selectionEnd;
    const isFunction=value.endsWith('()');
    const text=isFunction?value.slice(0,-1)+active.value.slice(start,end)+')':value;
    active.setRangeText(text,start,end,'end');
    if(isFunction&&start===end)active.setSelectionRange(start+text.length-1,start+text.length-1);
    active.focus();
    active.dispatchEvent(new Event('input'));
  }
  host.querySelectorAll('[data-expr-insert]').forEach(button=>button.onclick=()=>insert(button.dataset.exprInsert));
  host.querySelectorAll('[data-expr-insert-select]').forEach(select=>select.onchange=()=>{
    if(select.value)insert(select.value);
    select.selectedIndex=0;
  });
  host.querySelectorAll('[data-expr-text]').forEach(input=>{
    const commit=()=>{
      params[input.dataset.exprText]=input.type==='checkbox'?input.checked:input.value;
      changed();paint();
    };
    if(input.type==='checkbox')input.onchange=commit;
    else input.oninput=commit;
  });
  host.querySelectorAll('[data-expr-number]').forEach(input=>input.onchange=()=>{
    const key=input.dataset.exprNumber;
    try{
      if(!input.value.trim())throw Error('Enter a number for '+input.closest('label').innerText.trim()+'.');
      const value=Number(input.value),type=input.dataset.numericKind;
      if(type==='integer'&&(!Number.isSafeInteger(value)||value<2))throw Error('Point count must be a whole number of at least 2.');
      if(key==='step_size'&&value<=0)throw Error('Step size must be positive.');
      setNumber(params,key,input.value,type);changed();paint();
    }catch(error){notify(error.message);}
    input.value=numericText(params,key);
  });
  if(axis)axis.onchange=()=>{previewAxes.set(params,Number(axis.value));paint();};
  const output=query('[data-expr-output]');
  if(output)output.onchange=()=>{
    const current=outputModes.get(params)??(fieldMergeIsFile(params.out_gridFieldFile)?'file':'id');
    if(current===output.value)return;
    const values=outputValues.get(params)||{};
    values[current]=params.out_gridFieldFile;
    outputValues.set(params,values);
    outputModes.set(params,output.value);
    params.out_gridFieldFile=values[output.value]??'';
    changed();refresh();
    document.getElementById('expr-out_gridFieldFile')?.focus();
  };
  const sampling=query('[data-expr-sampling]');
  if(sampling)sampling.onchange=()=>{
    const key=sampling.value,other=key==='n_points'?'step_size':'n_points';
    if(!Object.hasOwn(params,key)){
      const span=params.t_max-params.t_min;
      const count=params.n_points,step=params.step_size;
      const value=key==='n_points'?(span>0&&step>0?Math.min(1000000,Math.ceil(span/step)+1):100)
        :(span>0&&count>1?span/(count-1):0.1);
      setNumber(params,key,value,key==='n_points'?'integer':'float');
    }
    delete params[other];
    curveModes.set(params,key);
    changed();refresh();
  };
  host.querySelectorAll('[data-expr-browse]').forEach(button=>button.onclick=async()=>{
    const key=button.dataset.exprBrowse;
    try{
      const path=await browse(key,params[key]);
      if(path&&host.isConnected){params[key]=path;changed();refresh();}
    }catch(error){notify(error.message);}
  });
  const seedButton=query('[data-edit-seeds]');
  if(seedButton)seedButton.onclick=()=>editSeeds(params);
  paint();
}
