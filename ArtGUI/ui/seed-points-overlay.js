import * as THREE from './vendor/three.module.js';

export function showSeedOverlay(viewer,{preview,cloud},cloudId){
  const bounds=new THREE.Box3(),point=new THREE.Vector3();
  for(const values of [cloud,preview]){
    if(!values)continue;
    for(let i=0;i<values.length;i+=3)bounds.expandByPoint(point.fromArray(values,i));
  }
  if(bounds.isEmpty())return null;
  const center=bounds.getCenter(new THREE.Vector3());
  const group=new THREE.Group();
  const seedBounds=new THREE.Box3();
  for(let i=0;i<preview.length;i+=3)seedBounds.expandByPoint(point.fromArray(preview,i));
  function layer(values,color,size,order){
    if(!values?.length)return;
    const position=Float32Array.from(values,(value,i)=>value-center.getComponent(i%3));
    if(!position.every(Number.isFinite))throw Error('Seed coordinate extent exceeds the renderer range.');
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(position,3));
    const material=new THREE.ShaderMaterial({
      uniforms:{color:{value:new THREE.Color(color)},size:{value:size*viewer.renderer.getPixelRatio()}},
      vertexShader:'uniform float size; void main(){gl_PointSize=size;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
      fragmentShader:'uniform vec3 color; void main(){if(length(gl_PointCoord-vec2(0.5))>0.5)discard;gl_FragColor=vec4(color,1.0);}',
      depthTest:false,depthWrite:false,
    });
    const points=new THREE.Points(geometry,material);
    points.frustumCulled=false;
    points.renderOrder=order;
    group.add(points);
  }
  const disposeGeometry=()=>group.children.forEach(object=>{object.geometry.dispose();object.material.dispose();});
  try{
    layer(cloud,'#9ba7b6',2,50);
    layer(preview,'#1267d9',5,51);
  }catch(error){disposeGeometry();throw error;}
  const original=cloudId?viewer.fieldLayers.get(cloudId):null;
  if(original?.group)original.group.visible=false;
  group.position.copy(center).sub(viewer.origin);
  viewer.scene.add(group);
  function prepare(){group.position.copy(center).sub(viewer.origin);}
  viewer.onBeforeSeedRender=prepare;
  const getBounds=()=>bounds.clone().translate(viewer.origin.clone().negate());
  viewer.seedPreviewBounds=getBounds;
  const viewport=viewer.canvas.parentElement;
  viewport.classList.add('seed-overlay-visible');
  viewer.render();
  return {
    fit:()=>viewer.fit(seedBounds.clone().translate(viewer.origin.clone().negate())),
    dispose(){
      viewer.scene.remove(group);disposeGeometry();
      if(viewer.onBeforeSeedRender===prepare)viewer.onBeforeSeedRender=null;
      if(viewer.seedPreviewBounds===getBounds)viewer.seedPreviewBounds=null;
      if(original?.group)original.group.visible=original.style.visible;
      viewport.classList.remove('seed-overlay-visible');
      viewer.render();
    },
  };
}
