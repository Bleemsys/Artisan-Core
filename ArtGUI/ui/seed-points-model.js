import {csvNumber,validatePointMapping} from './csv-points.mjs';

export const maxSeeds=100000;
export const seedPreviewLimit=1000;
const isPoint=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);

export function seedInteger(value,label,max=Number.MAX_SAFE_INTEGER){
  if(!Number.isSafeInteger(value)||value<1||value>max)throw Error(label+' must be a whole number between 1 and '+max.toLocaleString()+'.');
  return value;
}

export function manualSeeds(value){
  if(!Array.isArray(value)||!value.length||!value.every(isPoint))throw Error('Enter at least one [x, y, z] point with finite coordinates.');
  if(value.length>maxSeeds)throw Error('Use at most '+maxSeeds.toLocaleString()+' seeds.');
  return value;
}

export function lineSeeds(start,end,count){
  if(!isPoint(start)||!isPoint(end))throw Error('Enter finite start and end coordinates.');
  seedInteger(count,'Point count',maxSeeds);
  return Array.from({length:count},(_,i)=>{
    const fraction=count===1?0:i/(count-1);
    return start.map((value,axis)=>value*(1-fraction)+end[axis]*fraction);
  });
}

export function planeSeeds({center,plane,width,height,mode,u,v}){
  if(!isPoint(center))throw Error('Enter finite center coordinates.');
  if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)throw Error('Width and height must be positive.');
  if(!['XY','XZ','YZ'].includes(plane))throw Error('Choose a plane.');
  if(mode==='spacing'){
    if(!Number.isFinite(u)||!Number.isFinite(v)||u<=0||v<=0)throw Error('Spacing must be positive.');
  }
  const columns=mode==='spacing'?Math.floor(width/u)+1:u;
  const rows=mode==='spacing'?Math.floor(height/v)+1:v;
  seedInteger(columns,'Column count',maxSeeds);
  seedInteger(rows,'Row count',maxSeeds);
  if(columns*rows>maxSeeds)throw Error('The grid exceeds '+maxSeeds.toLocaleString()+' seeds. Reduce its density.');
  const [a,b]=[...'XYZ'].map((_,i)=>i).filter(i=>plane.includes('XYZ'[i]));
  const distance=(index,count,span,spacing)=>mode==='spacing'?(index-(count-1)/2)*spacing:count===1?0:span*(index/(count-1)-0.5);
  const points=Array.from({length:columns*rows},(_,i)=>{
    const point=center.slice();
    point[a]+=distance(i%columns,columns,width,u);
    point[b]+=distance(Math.floor(i/columns),rows,height,v);
    return point;
  });
  return manualSeeds(points);
}

class Sample {
  constructor(limit,seed){this.limit=limit;this.seed=seed;this.points=[];this.seen=0;}
  add(point){
    const index=this.seen++;
    if(index<this.limit){this.points.push({index,point});return;}
    let seed=this.seed;
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
    this.seed=seed>>>0;
    const slot=Math.floor(this.seed/4294967296*this.seen);
    if(slot<this.limit)this.points[slot]={index,point};
  }
  flat(){return Float64Array.from(this.points.sort((a,b)=>a.index-b.index).flatMap(entry=>entry.point));}
}

export class CloudSeedCollector {
  constructor(config,columns,{mode,n}){
    validatePointMapping(config,columns);
    if(!['all','stride','limit'].includes(mode))throw Error('Choose a sampling method.');
    this.config=config;this.columns=columns;this.mode=mode;
    this.n=mode==='all'?1:seedInteger(n,'N',mode==='limit'?maxSeeds:Number.MAX_SAFE_INTEGER);
    this.valid=0;this.invalid=0;this.selected=0;
    this.source=new Sample(2000,0x12345678);
    this.preview=new Sample(seedPreviewLimit,0xa31f57bd);
    this.limited=mode==='limit'?new Sample(this.n,0x661f2cab):null;
    this.points=[];
  }
  accept(row,record){
    if(this.config.header&&record===1)return;
    const point=this.config.axes.map(axis=>csvNumber(row[axis]));
    if(row.length!==this.columns||!isPoint(point)){this.invalid++;return;}
    const index=this.valid++;
    this.source.add(point);
    if(this.limited){this.limited.add(point);return;}
    if(index%this.n)return;
    this.selected++;
    this.preview.add(point);
    if(this.selected<=maxSeeds)this.points.push(point);
    else if(this.selected===maxSeeds+1)this.points.length=0;
  }
  finish(){
    const coordinates=this.limited?this.limited.flat():Float64Array.from(this.points.flat());
    const selected=this.limited?coordinates.length/3:this.selected;
    const preview=this.limited?sampleFlat(coordinates,seedPreviewLimit):this.preview.flat();
    return {coordinates,preview,cloud:this.source.flat(),selected,total:this.valid,invalid:this.invalid};
  }
}

export function sampleFlat(points,limit){
  const count=points.length/3,shown=Math.min(count,limit);
  const output=new Float64Array(shown*3);
  for(let i=0;i<shown;i++){
    const index=shown===1?0:Math.round(i*(count-1)/(shown-1));
    output.set(points.subarray(index*3,index*3+3),i*3);
  }
  return output;
}
