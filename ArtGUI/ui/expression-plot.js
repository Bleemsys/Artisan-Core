import {compilePreview} from './expression-preview.js';

const axes = ['x','y','z'];
const blue = '#2867d8';
const finitePoint = point => point.every(Number.isFinite);

function trace(ctx, points) {
  ctx.beginPath();
  let continued = false;
  for (const point of points) {
    if (!finitePoint(point)) { continued = false; continue; }
    if (continued) ctx.lineTo(...point);
    else ctx.moveTo(...point);
    continued = true;
  }
  ctx.stroke();
}

function profile(ctx, width, height, evaluate, domain, axis, offset) {
  const [lo,hi] = domain[axis];
  const scope = Object.fromEntries(axes.map((key,i) => [key,domain[i][0]/2+domain[i][1]/2]));
  const values = Array.from({length:161}, (_,i) => {
    scope[axes[axis]] = lo+(hi-lo)*i/160;
    return evaluate(scope);
  });
  const finite = values.filter(Number.isFinite);
  if (!finite.length) throw Error('No finite values on this sampling line.');
  const min = Math.min(...finite), max = Math.max(...finite);
  const lower = offset ? Math.min(min,0) : min;
  const upper = offset ? Math.max(max,0) : max;
  const padding = upper === lower ? Math.max(Math.abs(lower)*0.05,0.1) : (upper-lower)*0.08;
  const y = value => height-20-(value-lower+padding)/(upper-lower+2*padding)*(height-32);
  ctx.strokeStyle = '#b8c5d3';
  trace(ctx, [[32,10],[32,height-20],[width-12,height-20]]);
  if (offset) {
    ctx.setLineDash([5,4]);
    trace(ctx, [[32,y(0)],[width-12,y(0)]]);
    ctx.setLineDash([]);
  }
  ctx.strokeStyle = blue;
  trace(ctx, values.map((value,i) => [32+(width-44)*i/160,y(value)]));
  ctx.fillStyle = '#435469';
  ctx.font = '11px Segoe UI, sans-serif';
  ctx.fillText(axes[axis].toUpperCase()+' position',width/2-22,height-4);
  const range = [min,max].map(value => Number(value.toPrecision(5))).join(' to ');
  return 'Sampled range '+range+(finite.length<values.length?' · gaps mark nonfinite values':'');
}

function curve(ctx, width, height, formulas, params) {
  const {t_min:lo,t_max:hi,n_points:count,step_size:step} = params;
  if (!Number.isFinite(lo)||!Number.isFinite(hi)||!(hi>lo)||!Number.isFinite(hi-lo)) throw Error('Enter a finite parameter range with end greater than start.');
  if (count !== undefined ? !Number.isSafeInteger(count)||count<2 : !Number.isFinite(step)||step<=0) {
    throw Error('Use a point count of at least 2 or a positive step size.');
  }
  const samples = Math.max(2,Math.min(360,count??Math.ceil((hi-lo)/step)+1));
  const points = Array.from({length:samples},(_,i) => {
    const [x,y,z] = formulas.map(formula => formula.evaluate({t:lo+(hi-lo)*i/(samples-1)}));
    return [(x-y)*0.866,(x+y)*0.5-z];
  });
  const valid = points.filter(finitePoint);
  if (!valid.length) throw Error('The curve has no finite preview points.');
  const xmin=Math.min(...valid.map(p=>p[0])), xmax=Math.max(...valid.map(p=>p[0]));
  const ymin=Math.min(...valid.map(p=>p[1])), ymax=Math.max(...valid.map(p=>p[1]));
  const scale=Math.min((width-32)/Math.max(xmax-xmin,1e-9),(height-28)/Math.max(ymax-ymin,1e-9));
  const projected=points.map(([x,y])=>[width/2+(x-(xmin/2+xmax/2))*scale,height/2+(y-(ymin/2+ymax/2))*scale]);
  const ends=[projected[0],projected.at(-1)];
  ctx.strokeStyle=blue;
  trace(ctx, (params.periodic??params.closedcurve) ? [...projected,projected[0]] : projected);
  ends.forEach(([x,y],index)=>{
    if (!finitePoint([x,y])) return;
    ctx.fillStyle=index?'#0e7490':blue;
    ctx.beginPath();ctx.arc(x,y,3.5,0,Math.PI*2);ctx.fill();
  });
  return 'Sampled curve · '+samples+' preview points'+(valid.length<samples?' · gaps mark nonfinite values':'');
}

function vector(ctx,width,height,formulas,domain,normal) {
  const [a,b]=[0,1,2].filter(i=>i!==normal);
  const centre=domain[normal][0]/2+domain[normal][1]/2;
  ctx.strokeStyle=blue;
  let valid=0, arrows=0;
  for(let row=0;row<5;row++){
    for(let col=0;col<11;col++){
      const fractions=[0,0,0];fractions[a]=(col+0.5)/11;fractions[b]=1-(row+0.5)/5;
      const scope=Object.fromEntries(axes.map((key,i)=>[key,i===normal?centre:domain[i][0]+(domain[i][1]-domain[i][0])*fractions[i]]));
      const values=formulas.map(formula=>formula.evaluate(scope));
      if(!finitePoint(values))continue;
      valid++;
      const magnitude=Math.hypot(values[a],values[b]);
      if(!magnitude)continue;
      const x=(col+0.5)*width/11,y=(row+0.5)*height/5;
      const dx=values[a]/magnitude*9,dy=-values[b]/magnitude*9;
      const tip=[x+dx,y+dy];
      trace(ctx,[[x-dx,y-dy],tip,[tip[0]-dx*0.65-dy*0.38,tip[1]-dy*0.65+dx*0.38]]);
      trace(ctx,[tip,[tip[0]-dx*0.65+dy*0.38,tip[1]-dy*0.65-dx*0.38]]);
      arrows++;
    }
  }
  if(!valid)throw Error('No finite vector values on this slice.');
  return arrows?axes[a].toUpperCase()+axes[b].toUpperCase()+' slice · raw vector directions':'No in-plane direction on this slice.';
}

export function drawExpressionPreview(canvas, {kind,params,domain,axis,fields}) {
  const width=440,height=150;
  const ratio=Math.min(2,globalThis.devicePixelRatio||1);
  if(canvas.width!==width*ratio||canvas.height!==height*ratio){
    canvas.width=width*ratio;canvas.height=height*ratio;
  }
  const ctx=canvas.getContext('2d');
  if(!ctx)return 'Preview canvas unavailable.';
  ctx.setTransform(ratio,0,0,ratio,0,0);
  ctx.clearRect(0,0,width,height);
  ctx.lineWidth=1.65;
  const variables=kind==='curve'?['t']:axes;
  const keys=kind==='grid'?['expression']:kind==='offset'?['expr']:['x_expr','y_expr','z_expr'];
  const formulas=keys.map(key=>compilePreview(params[key],variables,fields));
  const refs=[...new Set(formulas.flatMap(formula=>formula.references))];
  if(refs.length)return 'Uses '+refs.join(', ')+'. Generate and export a field snapshot in Artisan to inspect the actual values.';
  if(kind==='curve')return curve(ctx,width,height,formulas,params);
  const bounds=domain||[[-1,1],[-1,1],[-1,1]];
  const note=domain?'':' · example domain −1 to 1';
  if(kind==='vector')return vector(ctx,width,height,formulas,bounds,axis)+note;
  return profile(ctx,width,height,formulas[0].evaluate,bounds,axis,kind==='offset')+note;
}
