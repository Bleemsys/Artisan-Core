import {isOpacity} from './object-opacity.js';
import {isGeometryColour} from './geometry-colours.js';
import {translate as t} from './i18n.js';
import * as THREE from './vendor/three.module.js';
import {indexedGroup,indexedDisplay,geometryMemoryBytes} from './indexed-geometry.mjs';
import {FreeOrbitControls} from './free-orbit-controls.js';

const DIRECTIONS={Front:[0,-1,0],Back:[0,1,0],Left:[-1,0,0],Right:[1,0,0],Top:[0,0,1],Bottom:[0,0,-1],Isometric:[1,-1,1]};
const DEFAULTS={background:'#567a9f',sourceColor:'#ededed',resultColor:'#ebbb68',right:'pan',sensitivity:1,invertZoom:false,units:'mm'};
function readStored(key,fallback){try{return JSON.parse(localStorage.getItem(key))||fallback;}catch{return fallback;}}
const fmt=n=>Number(n.toPrecision(6)).toString();

export class GeometryViewer{
  constructor(canvas,{toast=()=>{},exportImage=null,onLayerSelected=()=>{},onLayersChanged=()=>{},onLayerColorChanged=()=>{},onLayerOpacityChanged=()=>{}}={}){
    this.canvas=canvas;this.toast=toast;this.exportImage=exportImage;this.onLayerSelected=onLayerSelected;this.onLayersChanged=onLayersChanged;this.onLayerColorChanged=onLayerColorChanged;this.layerColors=new Map();this.layerOpacities=new Map();this.onLayerOpacityChanged=onLayerOpacityChanged;
    this.settings={...DEFAULTS,...readStored('artisan.viewer.preferences',{})};
    delete this.settings.left; // Left dragging is now set only by the navigation selector.
    this.savedViews=readStored('artisan.viewer.views',[]);if(!Array.isArray(this.savedViews))this.savedViews=[];
    this.fieldLayers=new Map();
    this.layers=new Map();this.activeLayer='source';this.origin=new THREE.Vector3();this.hasOrigin=false;
    this.scene=new THREE.Scene();this.scene.background=new THREE.Color(this.settings.background);
    this.projection='perspective';this.span=10;this.camera=new THREE.PerspectiveCamera(42,1,.001,1e9);
    this.camera.up.set(0,0,1);this.camera.position.set(6,-6,6);
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.5));
    this.controls=new FreeOrbitControls(this.camera,canvas);this.controls.enableDamping=false;
    this.controls.addEventListener('change',()=>this.render());
    this.controls.addEventListener('start',()=>{if(this.$('standard-view'))this.$('standard-view').value='';});
    this.display='solid';this.section={enabled:false,normal:[1,0,0],fraction:0,flip:false};this.plane=new THREE.Vector4(1,0,0,0);
    this.guides={grid:false,axes:true,box:false};this.helpers=new THREE.Group();this.scene.add(this.helpers);
    this.measurements=[];this.pending=[];this.measureMode='off';this.measureGroup=new THREE.Group();this.scene.add(this.measureGroup);
    this.labelHost=document.createElement('div');this.labelHost.className='measurement-labels';canvas.parentElement.append(this.labelHost);
    this.installTools();this.createCube();this.applyNavigation();
    // A click picks a measurement point; a drag retains the chosen navigation action.
    canvas.addEventListener('pointerdown',e=>{if(e.button===0&&e.isPrimary)this.pointerStart={id:e.pointerId,x:e.clientX,y:e.clientY,dragged:false};});
    canvas.addEventListener('pointermove',e=>{const p=this.pointerStart;if(p&&p.id===e.pointerId&&Math.hypot(e.clientX-p.x,e.clientY-p.y)>=5)p.dragged=true;});
    canvas.addEventListener('pointerup',e=>{const p=this.pointerStart;this.pointerStart=null;if(e.button===0&&p&&p.id===e.pointerId&&!p.dragged&&Math.hypot(e.clientX-p.x,e.clientY-p.y)<5){if(!this.pickPointCloud?.(e)&&!this.pickField?.(e))this.pick(e);}});
    canvas.addEventListener('pointercancel',()=>{this.pointerStart=null;});
    this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(canvas.parentElement);this.resize();
  }
  $(id){return document.getElementById(id);}
  persist(){try{localStorage.setItem('artisan.viewer.preferences',JSON.stringify(this.settings));}catch{this.toast('Viewer preferences could not be saved.');}}
  rebindControls(target=this.controls.target.clone()){
    this.controls.dispose();this.controls=new FreeOrbitControls(this.camera,this.canvas);
    this.controls.target.copy(target);this.controls.enableDamping=false;
    this.controls.addEventListener('change',()=>this.render());
    this.controls.addEventListener('start',()=>{this.$('standard-view').value='';});
    this.applyNavigation();this.controls.update();
  }
  installTools(){
    const host=this.$('viewer-toolbar');
    host.innerHTML=`
      <label>View <select id="standard-view"><option value="">Custom</option>${Object.keys(DIRECTIONS).map(n=>`<option>${n}</option>`).join('')}</select></label>
      <select id="projection-select" aria-label="Projection"><option value="perspective">Perspective</option><option value="orthographic">Orthographic</option></select>
      <select id="display-select" aria-label="Display mode"><option value="solid">Solid</option><option value="wireframe">Wireframe</option><option value="edges">Solid + edges</option></select>
      <select id="navigation-mode" aria-label="Navigation tool"><option value="rotate">Orbit</option><option value="pan">Pan</option><option value="zoom">Zoom</option></select>
      <details><summary>Section</summary><div class="viewer-menu">
        <label><input type="checkbox" id="section-enabled"> Enable section plane</label>
        <label>Direction <select id="section-axis"><option>X</option><option>Y</option><option>Z</option><option>Custom</option></select></label>
        <div id="section-custom" hidden class="viewer-vector">${['X','Y','Z'].map((a,i)=>`<label>${a}<input id="section-normal-${i}" aria-label="Section normal ${a}" type="number" step="any" value="${i===0?1:0}"></label>`).join('')}</div>
        <label>Position <input type="range" id="section-position" min="0" max="100" value="0"></label>
        <output id="section-readout"></output><label><input type="checkbox" id="section-flip"> Reverse visible side</label>
        <small>Display cut only. Cut surfaces are open; geometry is not modified.</small>
      </div></details>
      <details><summary>Visibility</summary><div class="viewer-menu" id="layer-controls"></div></details>
      <details><summary>Measure</summary><div class="viewer-menu">
        <label>Model <select id="measurement-layer"><option value="source">Source</option><option value="result">Result</option></select></label>
        <label>Tool <select id="measurement-mode"><option value="off">Off</option><option value="distance">Distance — 2 points</option><option value="angle">Angle — 3 points</option></select></label>
        <label><input type="checkbox" id="measurement-snap"> Snap to triangle vertices</label>
        <p id="measurement-status" role="status">Load full-detail geometry to measure.</p>
        <button id="clear-measurements" class="button">Clear measurements</button>
        <small>Angle: the second point is the vertex. Measurements use the selected full-detail mesh. Click to select points; drag to navigate. Press Esc to finish.</small>
      </div></details>
      <details><summary>More</summary><div class="viewer-menu viewer-more">
        <fieldset><legend>Reference guides</legend>${['grid','axes','box'].map(n=>`<label><input type="checkbox" id="guide-${n}" ${this.guides[n]?'checked':''}> ${n==='box'?'Bounding box & dimensions':n}</label>`).join('')}</fieldset>
        <label>Background <input type="color" id="viewer-background"></label>
        <label>Unit label <select id="viewer-units"><option>mm</option><option>cm</option><option>m</option><option>in</option><option>units</option></select></label><small>Choose the file’s units. This changes labels, not model scale.</small>
        <fieldset><legend>Mouse controls</legend><label>Right button <select id="mouse-right"><option value="pan">Pan</option><option value="rotate">Orbit</option><option value="zoom">Zoom</option></select></label><label>Sensitivity <input id="mouse-sensitivity" type="range" min="0.2" max="3" step="0.1"></label><label><input id="zoom-invert" type="checkbox"> Reverse scroll zoom</label><small>Left drag uses the selected Orbit, Pan or Zoom tool. Middle button zooms. Touch: one finger orbits; two fingers pan and zoom.</small></fieldset>
        <fieldset><legend>Saved camera views</legend><input id="saved-view-name" aria-label="View name" placeholder="View name" maxlength="60"><button id="save-camera" class="button">Save current view</button><select id="saved-view-list" aria-label="Saved views"></select><div><button id="restore-camera" class="button">Restore</button> <button id="delete-camera" class="button">Delete</button></div></fieldset>
        <fieldset><legend>Save image</legend><label><input id="image-transparent" type="checkbox"> Transparent background</label><label><input id="image-annotations" type="checkbox" checked> Include dimensions & measurements</label><button id="save-view-image" class="button">Save PNG…</button></fieldset>
      </div></details>`;
    host.querySelectorAll('details').forEach(d=>d.addEventListener('toggle',()=>{if(d.open)host.querySelectorAll('details').forEach(other=>{if(other!==d)other.open=false;});}));
    document.addEventListener('pointerdown',e=>{if(!host.contains(e.target))host.querySelectorAll('details').forEach(d=>d.open=false);});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'){host.querySelectorAll('details').forEach(d=>d.open=false);this.pending=[];this.setMeasureMode('off');this.redrawMeasurements();}});
    this.$('standard-view').onchange=e=>{if(e.target.value)this.standardView(e.target.value);};
    this.$('projection-select').onchange=e=>this.setProjection(e.target.value);
    this.$('display-select').onchange=e=>this.setDisplay(e.target.value);
    this.$('navigation-mode').onchange=()=>this.applyNavigation();
    this.$('section-enabled').onchange=e=>{this.section.enabled=e.target.checked;this.updateSection();};
    this.$('section-axis').onchange=e=>{this.$('section-custom').hidden=e.target.value!=='Custom';this.updateSectionNormal();};
    for(let i=0;i<3;i++)this.$(`section-normal-${i}`).onchange=()=>this.updateSectionNormal();
    this.$('section-position').oninput=e=>{this.section.fraction=Number(e.target.value)/100;this.updateSection();};
    this.$('section-flip').onchange=e=>{this.section.flip=e.target.checked;this.updateSection();};
    this.$('measurement-layer').onchange=e=>{this.setActiveLayer(e.target.value);this.pending=[];this.measureStatus();this.redrawMeasurements();};
    this.$('measurement-mode').onchange=e=>this.setMeasureMode(e.target.value);
    this.$('clear-measurements').onclick=()=>{this.measurements=[];this.pending=[];this.redrawMeasurements();this.measureStatus();};
    for(const n of ['grid','axes','box'])this.$(`guide-${n}`).onchange=e=>{this.guides[n]=e.target.checked;this.refreshHelpers();this.render();};
    this.$('viewer-background').value=this.settings.background;
    this.$('viewer-background').oninput=e=>{this.settings.background=e.target.value;this.scene.background.set(e.target.value);this.persist();this.render();};
    this.$('viewer-units').value=this.settings.units;
    this.$('viewer-units').onchange=e=>{this.settings.units=e.target.value;this.persist();this.redrawMeasurements();this.updateSection();this.onLayersChanged();};
    this.$('mouse-right').value=this.settings.right;
    this.$('mouse-right').onchange=e=>{this.settings.right=e.target.value;this.persist();this.applyNavigation();};
    this.$('mouse-sensitivity').value=this.settings.sensitivity;
    this.$('mouse-sensitivity').oninput=e=>{this.settings.sensitivity=Number(e.target.value);this.persist();this.applyNavigation();};
    this.$('zoom-invert').checked=this.settings.invertZoom;
    this.$('zoom-invert').onchange=e=>{this.settings.invertZoom=e.target.checked;this.persist();this.applyNavigation();};
    this.$('save-camera').onclick=()=>this.saveCamera();this.$('restore-camera').onclick=()=>this.restoreCamera();this.$('delete-camera').onclick=()=>this.deleteCamera();
    this.$('save-view-image').onclick=()=>this.saveImage().catch(e=>this.toast(`Image export failed: ${e.message||e}`));
    this.refreshSavedViews();this.refreshLayers();
  }
  material(color){return new THREE.ShaderMaterial({side:THREE.DoubleSide,transparent:false,uniforms:{tint:{value:new THREE.Color(color)},opacity:{value:1},displayMode:{value:0},sectionOn:{value:false},sectionPlane:{value:this.plane}},
    vertexShader:`varying vec3 vView;varying vec3 vWorld;varying vec3 vBary;void main(){int corner=gl_VertexID%3;vBary=corner==0?vec3(1.,0.,0.):corner==1?vec3(0.,1.,0.):vec3(0.,0.,1.);vec4 mv=modelViewMatrix*vec4(position,1.);vView=mv.xyz;vWorld=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform vec3 tint;uniform float opacity;uniform int displayMode;uniform bool sectionOn;uniform vec4 sectionPlane;varying vec3 vView;varying vec3 vWorld;varying vec3 vBary;void main(){if(sectionOn&&dot(vec4(vWorld,1.),sectionPlane)<0.)discard;vec3 n=normalize(cross(dFdx(vView),dFdy(vView)));float light=.3+.7*abs(dot(n,normalize(vec3(.4,.8,.6))));vec3 c=tint*light;if(displayMode!=0){vec3 e=smoothstep(vec3(0.),fwidth(vBary)*1.2,vBary);float edge=1.-min(min(e.x,e.y),e.z);if(displayMode==1){if(edge<.2)discard;c=tint;}else c=mix(c,vec3(.07,.1,.13),edge*.85);}gl_FragColor=vec4(c,opacity);}`});}
  lineMaterial(material,alpha=1,contrastEdges=false){return new THREE.ShaderMaterial({uniforms:material.uniforms,transparent:alpha<1,depthWrite:alpha>=1,
    vertexShader:`varying vec3 vWorld;void main(){vec4 p=modelMatrix*vec4(position,1.);vWorld=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
    fragmentShader:`uniform vec3 tint;uniform float opacity;uniform int displayMode;uniform bool sectionOn;uniform vec4 sectionPlane;varying vec3 vWorld;void main(){if(sectionOn&&dot(vec4(vWorld,1.),sectionPlane)<0.)discard;gl_FragColor=vec4(${contrastEdges?"displayMode==2?vec3(.07,.1,.13):tint":"tint"},opacity);}`});}
  setLayer(id,positions,{center=null,bounds=null,path='',mode='full',total=positions.length/9,lines=null,edges=null,metadata=null,topology=null,previewFactory=null,chunks=null,uploadValidated=false}={}){
    if(chunks){
      if(!chunks.length||!bounds||!center)throw Error('No complete indexed geometry in this model.');
      previewFactory=material=>indexedGroup(chunks,center,material,this.lineMaterial(material));
    }
    if((!positions.length&&!lines?.length&&!previewFactory)||positions.length%9)throw Error('No complete triangles in this model.');
    const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));geometry.computeBoundingBox();
    if(!positions.length&&lines?.length){geometry.boundingBox=new THREE.Box3().setFromArray(lines);}
    if(!positions.length&&previewFactory&&bounds){geometry.boundingBox=new THREE.Box3(new THREE.Vector3(...bounds[0]),new THREE.Vector3(...bounds[1]));if(center)geometry.boundingBox.translate(new THREE.Vector3(...center).negate());}
    if(![...geometry.boundingBox.min.toArray(),...geometry.boundingBox.max.toArray()].every(Number.isFinite)){geometry.dispose();throw Error('Model contains invalid coordinates.');}
    if(!center){center=geometry.boundingBox.getCenter(new THREE.Vector3()).toArray();geometry.translate(-center[0],-center[1],-center[2]);}
    geometry.computeBoundingSphere();
    if(!positions.length&&previewFactory)geometry.boundingSphere=geometry.boundingBox.getBoundingSphere(new THREE.Sphere());
    if(!this.hasOrigin){this.origin.fromArray(center);this.hasOrigin=true;}
    const previous=this.layers.get(id),visible=previous?.mesh.visible??true,alpha=previous?.material.uniforms.opacity.value??this.layerOpacity(id);
    const material=this.material(this.layerColor(id)),mesh=new THREE.Mesh(geometry,material);
    if(previewFactory)mesh.add(previewFactory(material));
    if(metadata||lines?.length||edges?.length){
      // FE edges follow element boundaries rather than triangulation diagonals.
      if(metadata){material.polygonOffset=true;material.polygonOffsetFactor=1;material.polygonOffsetUnits=1;
      material.fragmentShader=material.fragmentShader.replace('if(displayMode!=0){','if(displayMode==1)discard;if(false){');}
      for(const [role,values] of [['beams',lines],['edges',edges]]){
        if(!values?.length)continue;
        const lineGeometry=new THREE.BufferGeometry();lineGeometry.setAttribute('position',new THREE.BufferAttribute(values,3));
        const lineMaterial=this.lineMaterial(material,alpha,role==='edges');
        const child=new THREE.LineSegments(lineGeometry,lineMaterial);child.userData.role=role;mesh.add(child);
      }
    }
    mesh.position.fromArray(center).sub(this.origin);mesh.visible=visible;
    // Upload before replacing the existing layer. Allocation failure retains its preview.
    try{if(!uploadValidated)this.validateUpload(mesh);else if(this.renderer?.getContext().isContextLost())throw Error('Graphics context is unavailable.');}catch(error){this.disposeLayer({mesh});throw error;}
    if(previous){this.onLayerDisposed?.(id);this.scene.remove(previous.mesh);this.disposeLayer(previous);}
    const box=bounds?new THREE.Box3(new THREE.Vector3(...bounds[0]).sub(this.origin),new THREE.Vector3(...bounds[1]).sub(this.origin)):geometry.boundingBox.clone().translate(mesh.position);
    const layer={mesh,geometry,material,box,path,mode,total,shown:chunks||uploadValidated?total:positions.length/9,metadata,topology};this.layers.set(id,layer);this.scene.add(mesh);
    this.measurements=this.measurements.filter(m=>m.layer!==id);this.pending=[];
    this.setOpacity(id,alpha,{notify:false});this.setDisplay(this.display);this.setActiveLayer(id);this.refreshLayers();this.refreshHelpers();this.updateSection();this.redrawMeasurements();this.fit();
  }
  beginFullDetail(id,path){
    const viewer=this,root=new THREE.Group();let bytes=0,closed=false;
    function active(){if(closed)throw new DOMException('Full-detail stage is closed','AbortError');}
    const mode=()=>['solid','wireframe','edges'].includes(viewer.display)?viewer.display:'solid';
    const session={
      get bytes(){return bytes;},
      estimate(chunk){return chunk.positions.byteLength+chunk.indices.byteLength*(mode()==='solid'?1:3);},
      append(chunk){
        active();const base=viewer.material(viewer.layerColor(id));
        let batch;
        try{
          batch=indexedGroup([chunk],[0,0,0],base,viewer.lineMaterial(base));indexedDisplay(batch,mode());
          batch.userData.loadedDisplay=mode();viewer.validateUpload(batch);
          root.add(batch);bytes+=geometryMemoryBytes(batch);
        }catch(error){if(batch)viewer.disposeLayer({mesh:batch});throw error;}
        finally{base.dispose();}
      },
      async commit(result,{beforeAllocate=async()=>{},current=()=>true,yieldFrame=async()=>{}}={}){
        active();
        // A user can change display mode while loading. Budget/upload any added edges.
        while(true){
          if(!current())throw new DOMException('Loading cancelled','AbortError');
          const batch=root.children.find(item=>item.userData.loadedDisplay!==mode());if(!batch)break;
          const surface=batch.children[0],extra=mode()==='solid'?0:surface.geometry.index.array.byteLength*2;
          await beforeAllocate(extra);active();if(!current())throw new DOMException('Loading cancelled','AbortError');
          const previous=geometryMemoryBytes(batch);indexedDisplay(batch,mode());
          try{viewer.validateUpload(batch);}finally{root.add(batch);}
          bytes+=geometryMemoryBytes(batch)-previous;batch.userData.loadedDisplay=mode();
          await yieldFrame();active();
        }
        if(!current())throw new DOMException('Loading cancelled','AbortError');
        root.position.fromArray(result.center).negate();
        viewer.setLayer(id,new Float32Array(),{center:result.center,bounds:result.bounds,path,mode:'full',total:result.totalTriangles,previewFactory:material=>{root.traverse(obj=>{if(obj.material){obj.material.uniforms=material.uniforms;obj.material.needsUpdate=true;}if(obj.userData.edgeMaterial)obj.userData.edgeMaterial.uniforms=material.uniforms;});return root;},uploadValidated:true});
        closed=true;
      },
      dispose(){if(closed)return;closed=true;viewer.disposeLayer({mesh:root});root.clear();bytes=0;}
    };return session;
  }
  disposeLayer(layer){const materials=new Set();layer.mesh.traverse(obj=>{obj.geometry?.dispose();if(obj.material)materials.add(obj.material);if(obj.userData.edgeMaterial)materials.add(obj.userData.edgeMaterial);});for(const material of materials)material.dispose();}
  geometryBytes(){return geometryMemoryBytes(this.scene);}
  validateUpload(mesh){
    const gl=this.renderer.getContext();if(gl.isContextLost())throw Error('Graphics context is unavailable. The existing preview is retained.');
    for(let i=0;i<16&&gl.getError()!==gl.NO_ERROR;i++){}
    const scene=new THREE.Scene(),culling=new Map(),previous=this.renderer.getRenderTarget(),target=new THREE.WebGLRenderTarget(1,1,{depthBuffer:false,stencilBuffer:false});
    mesh.traverse(obj=>{culling.set(obj,obj.frustumCulled);obj.frustumCulled=false;});scene.add(mesh);
    try{
      this.renderer.setRenderTarget(target);this.renderer.render(scene,this.camera);
      const error=gl.getError();if(error!==gl.NO_ERROR||gl.isContextLost())throw Error('Graphics memory could not hold this detail level. Continue using Preview.');
    }finally{
      scene.remove(mesh);mesh.traverse(obj=>{obj.frustumCulled=culling.get(obj);});this.renderer.setRenderTarget(previous);target.dispose();
    }
  }

  removeLayer(id){const layer=this.layers.get(id);if(!layer)return;this.onLayerDisposed?.(id);this.scene.remove(layer.mesh);this.disposeLayer(layer);this.layers.delete(id);this.measurements=this.measurements.filter(m=>m.layer!==id);this.pending=[];if(this.activeLayer===id)this.activeLayer=this.layers.keys().next().value||'source';if(!this.layers.size&&!this.fieldLayers.size){this.hasOrigin=false;this.origin.set(0,0,0);}this.refreshLayers();this.refreshHelpers();this.updateSection();this.redrawMeasurements();}
  clear(){this.layerColors?.clear();this.layerOpacities?.clear();for(const layer of [...this.fieldLayers.values()])layer.dispose();for(const [id,layer] of this.layers){this.onLayerDisposed?.(id);this.scene.remove(layer.mesh);this.disposeLayer(layer);}this.layers.clear();this.hasOrigin=false;this.origin.set(0,0,0);this.measurements=[];this.pending=[];this.activeLayer='source';this.section.enabled=false;this.$('section-enabled').checked=false;this.setMeasureMode('off');this.refreshLayers();this.refreshHelpers();this.updateSection();this.render();}
  bounds(visible=true){const box=new THREE.Box3();for(const l of this.layers.values())if(!visible||l.mesh.visible)box.union(l.box);for(const l of this.fieldLayers.values())if(!visible||l.group.visible)box.union(l.box);if(this.regionOverlay)box.union(this.regionOverlay.getBounds());if(this.morphOverlay)box.union(this.morphOverlay.getBounds());if(this.spatialOverlay)box.union(this.spatialOverlay.getBounds());if(this.setupOverlay)box.union(this.setupOverlay.getBounds());if(this.primitiveMeshOverlay)box.union(this.primitiveMeshOverlay.getBounds());if(this.geometryFieldOverlay)box.union(this.geometryFieldOverlay.getBounds());if(this.fieldMergeOverlay)box.union(this.fieldMergeOverlay.getBounds());if(this.contourOverlay)box.union(this.contourOverlay.getBounds());if(this.slotOverlay)box.union(this.slotOverlay.getBounds());return box;}
  radius(){const box=this.bounds();return box.isEmpty()?1:Math.max(box.getSize(new THREE.Vector3()).length()/2,1e-6);}
  refreshHelpers(){
    for(const child of [...this.helpers.children]){child.traverse(obj=>{obj.geometry?.dispose();if(Array.isArray(obj.material))obj.material.forEach(m=>m.dispose());else obj.material?.dispose();});this.helpers.remove(child);}
    const box=this.bounds();if(box.isEmpty())return;const size=Math.max(box.getSize(new THREE.Vector3()).length(),1e-6),center=box.getCenter(new THREE.Vector3());
    if(this.guides.grid){const grid=new THREE.GridHelper(size*1.5,10,0x667788,0x394b5d);grid.rotation.x=Math.PI/2;grid.position.set(center.x,center.y,box.min.z);this.helpers.add(grid);}
    if(this.guides.axes){
      // Mesh shafts have real thickness on every WebGL platform.
      const length=size*.25,head=length*.2,shaft=length-head;
      for(const [name,direction,color] of [['X',[1,0,0],0xff5555],['Y',[0,1,0],0x55dd77],['Z',[0,0,1],0x5599ff]]){
        const arrow=new THREE.Group();arrow.name=`${name} axis`;arrow.position.copy(box.min);
        arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(...direction));
        const material=new THREE.MeshBasicMaterial({color,depthTest:false,depthWrite:false});
        const stem=new THREE.Mesh(new THREE.CylinderGeometry(length*.018,length*.018,shaft,12),material);
        stem.position.y=shaft/2;
        const tip=new THREE.Mesh(new THREE.ConeGeometry(length*.065,head,16),material.clone());
        tip.position.y=shaft+head/2;stem.renderOrder=tip.renderOrder=90;arrow.add(stem,tip);this.helpers.add(arrow);
      }
    }
    if(this.guides.box)this.helpers.add(new THREE.Box3Helper(box,0x91a9bc));
  }
  resize(){const b=this.canvas.parentElement.getBoundingClientRect();if(!b.width||!b.height)return;this.aspect=b.width/b.height;this.renderer.setSize(b.width,b.height,false);this.updateCamera();this.render();}
  updateCamera(){if(this.camera.isPerspectiveCamera)this.camera.aspect=this.aspect||1;else{this.camera.left=-this.span*(this.aspect||1)/2;this.camera.right=-this.camera.left;this.camera.top=this.span/2;this.camera.bottom=-this.camera.top;}this.camera.updateProjectionMatrix();}
  updateDepthRange(){const box=this.bounds(),seeds=this.seedPreviewBounds?.();if(seeds)box.union(seeds);if(box.isEmpty())return;const radius=box.getSize(new THREE.Vector3()).length()/2,center=box.getCenter(new THREE.Vector3());const near=Math.max(radius/100000,box.distanceToPoint(this.camera.position)*.05,1e-7),far=Math.max(this.camera.position.distanceTo(center)+radius*2,near*100);if(near!==this.camera.near||far!==this.camera.far){this.camera.near=near;this.camera.far=far;this.camera.updateProjectionMatrix();}}
  render(){if(!this.renderer)return;this.regionOverlay?.beforeRender();this.morphOverlay?.beforeRender();this.spatialOverlay?.beforeRender();this.setupOverlay?.beforeRender();this.primitiveMeshOverlay?.beforeRender();this.geometryFieldOverlay?.beforeRender();this.fieldMergeOverlay?.beforeRender();this.contourOverlay?.beforeRender();this.updateDepthRange();this.onBeforePreviewRender?.();this.onBeforePointCloudRender?.();this.onBeforeSeedRender?.();this.slotOverlay?.beforeRender();try{this.renderer.render(this.scene,this.camera);}finally{this.slotOverlay?.afterRender();}this.renderCube();this.positionLabels();const box=this.bounds();this.$('viewer-dimensions').textContent=this.guides.box&&!box.isEmpty()?`X ${fmt(box.max.x-box.min.x)} × Y ${fmt(box.max.y-box.min.y)} × Z ${fmt(box.max.z-box.min.z)} ${this.settings.units}`:'';this.$('projection-label').textContent=`${this.projection.toUpperCase()} · ${this.settings.units}`;this.onFieldRender?.();this.onPointCloudRender?.();this.onPreviewRender?.();this.regionOverlay?.afterRender();this.morphOverlay?.afterRender();this.spatialOverlay?.afterRender();this.setupOverlay?.afterRender();this.primitiveMeshOverlay?.afterRender();this.geometryFieldOverlay?.afterRender();this.fieldMergeOverlay?.afterRender();}
  fit(requestedBox){const box=requestedBox||this.bounds();if(box.isEmpty())return;const target=box.getCenter(new THREE.Vector3()),radius=requestedBox?Math.max(box.getSize(new THREE.Vector3()).length()/2,1e-6):this.radius();let dir=this.camera.position.clone().sub(this.controls.target).normalize();if(!dir.lengthSq())dir.set(1,-1,1).normalize();const halfFov=THREE.MathUtils.degToRad(21),angle=Math.min(halfFov,Math.atan(Math.tan(halfFov)*(this.aspect||1))),distance=radius/Math.sin(angle)*1.15;this.span=radius*2.3/Math.min(1,this.aspect||1);this.camera.zoom=1;this.camera.near=Math.max(radius/100000,1e-7);this.camera.far=Math.max(distance*100,radius*100);this.camera.position.copy(target).addScaledVector(dir,distance);this.controls.target.copy(target);this.updateCamera();this.controls.update();this.render();}
  standardView(name){const dir=DIRECTIONS[name];if(dir)this.setDirection(new THREE.Vector3(...dir));this.$('standard-view').value=name;}
  setDirection(dir){dir.normalize();this.camera.up.set(0,0,1);if(Math.abs(dir.z)>.999)this.camera.up.set(0,1,0);const target=this.controls.target.clone(),distance=Math.max(this.camera.position.distanceTo(target),this.radius()*2);this.camera.position.copy(target).addScaledVector(dir,distance);this.rebindControls(target);this.fit();this.render();}
  reset(){this.standardView('Isometric');}
  setProjection(mode){if(mode===this.projection)return;const old=this.camera,direction=old.position.clone().sub(this.controls.target).normalize(),distance=old.position.distanceTo(this.controls.target);if(mode==='orthographic'){this.span=2*distance*Math.tan(THREE.MathUtils.degToRad(21));this.camera=new THREE.OrthographicCamera(-1,1,1,-1,old.near,old.far);this.camera.position.copy(old.position);}else{const d=this.span/old.zoom/(2*Math.tan(THREE.MathUtils.degToRad(21)));this.camera=new THREE.PerspectiveCamera(42,this.aspect,old.near,Math.max(old.far,d*100));this.camera.position.copy(this.controls.target).addScaledVector(direction,d);}this.camera.up.copy(old.up);this.projection=mode;this.$('projection-select').value=mode;this.updateCamera();this.rebindControls();this.render();}
  setLayerVisible(id,visible){const layer=this.layers.get(id);if(!layer)return;layer.mesh.visible=visible;this.pending=[];this.refreshLayers();this.refreshHelpers();this.updateSection();this.redrawMeasurements();this.measureStatus();this.render();this.onLayersChanged();}
  setDisplay(mode){this.display=mode;this.primitiveMeshOverlay?.setDisplay(mode);for(const l of this.layers.values()){l.material.uniforms.displayMode.value=['solid','wireframe','edges'].indexOf(mode);for(const child of l.mesh.children)if(child.userData.role==='edges')child.visible=mode!=='solid';indexedDisplay(l.mesh,mode);}this.render();}
  layerColor(id){return this.layerColors?.get(id)||this.settings[id+'Color']||this.settings.sourceColor;}
  setLayerColor(id,colour,{notify=true}={}){
    if(!isGeometryColour(colour))throw Error('Invalid geometry display colour.');
    colour=colour.toLowerCase();this.layerColors ||= new Map();this.layerColors.set(id,colour);
    this.layers.get(id)?.material.uniforms.tint.value.set(colour);
    this.$('layer-controls')?.querySelectorAll('[data-layer-color]').forEach(input=>{if(input.dataset.layerColor===id)input.value=colour;});
    if(notify)this.onLayerColorChanged?.(id,colour);
    this.render();
  }
  layerOpacity(id){return this.layerOpacities?.get(id)??1;}
  setOpacity(id,alpha,{notify=true}={}){
    if(!isOpacity(alpha))throw Error('Invalid object opacity.');
    this.layerOpacities ||= new Map();this.layerOpacities.set(id,alpha);
    const layer=this.layers.get(id);
    if(layer)layer.mesh.traverse(child=>{
      for(const material of Array.isArray(child.material)?child.material:[child.material]){
        if(!material)continue;
        if(material.uniforms?.opacity)material.uniforms.opacity.value=alpha;
        material.transparent=alpha<1;material.depthWrite=alpha>=1;material.needsUpdate=true;
      }
    });
    // The base material can be separate from the uploaded surface-preview material.
    if(layer){layer.material.uniforms.opacity.value=alpha;layer.material.transparent=alpha<1;layer.material.depthWrite=alpha>=1;layer.material.needsUpdate=true;}
    this.$('layer-controls')?.querySelectorAll('[data-layer-opacity]').forEach(input=>{if(input.dataset.layerOpacity===id)input.value=alpha;});
    if(notify)this.onLayerOpacityChanged?.(id,alpha);
    this.render();
  }
  setActiveLayer(id){if(this.activeLayer!==id){this.pending=[];this.redrawMeasurements();}this.activeLayer=id;this.$('measurement-layer').value=id;this.onLayerSelected(id,this.layers.get(id));this.measureStatus();}
  refreshLayers(){const host=this.$('layer-controls');host.replaceChildren();for(const id of new Set(['source','result',...this.layers.keys()])){const l=this.layers.get(id),row=document.createElement('fieldset');row.innerHTML=`<legend>${id==='source'?'Source geometry':id==='result'?'Generated result':'Reference geometry'}</legend><label><input type="checkbox" data-layer-visible="${id}" ${l?.mesh.visible?'checked':''} ${!l?'disabled':''}> Visible</label><label>Opacity <input type="range" data-layer-opacity="${id}" min="0" max="1" step="0.05" value="${this.layerOpacity(id)}" ${!l?'disabled':''}></label><label>Colour <input type="color" data-layer-color="${id}" value="${this.layerColor(id)}"></label><button class="button" data-layer-active="${id}" ${!l?'disabled':''}>Make active</button>`;const note=document.createElement('small');note.textContent=l?`${l.path.split(/[\\/]/).pop()} · ${l.mode==='quick'?'Preview (automatic detail)':'Full detail'} · ${l.metadata?`${l.metadata.nodeCount.toLocaleString()} nodes · ${l.metadata.elementCount.toLocaleString()} elements`:l.shown.toLocaleString()+' triangles'}`:'Not loaded';row.append(note);host.append(row);}
    host.querySelectorAll('[data-layer-visible]').forEach(el=>el.onchange=()=>{this.layers.get(el.dataset.layerVisible).mesh.visible=el.checked;this.pending=[];this.refreshHelpers();this.updateSection();this.redrawMeasurements();this.measureStatus();this.render();this.onLayersChanged();});
    host.querySelectorAll('[data-layer-opacity]').forEach(el=>el.oninput=()=>this.setOpacity(el.dataset.layerOpacity,Number(el.value)));
    host.querySelectorAll('[data-layer-color]').forEach(el=>el.oninput=()=>this.setLayerColor(el.dataset.layerColor,el.value));
    host.querySelectorAll('[data-layer-active]').forEach(el=>el.onclick=()=>this.setActiveLayer(el.dataset.layerActive));
    const select=this.$('measurement-layer');select.replaceChildren();for(const id of new Set(['source','result',...this.layers.keys()])){const option=document.createElement('option');option.value=id;option.translate=['source','result'].includes(id);option.textContent=id==='source'?'Source':id==='result'?'Result':this.layers.get(id).path.split(/[\\/]/).pop();select.append(option);}select.value=this.activeLayer;
    this.measureStatus();this.onLayersChanged();
  }
  applyNavigation(){const actions={rotate:THREE.MOUSE.ROTATE,pan:THREE.MOUSE.PAN,zoom:THREE.MOUSE.DOLLY},mode=this.$('navigation-mode').value;this.controls.mouseButtons.LEFT=actions[mode]??THREE.MOUSE.ROTATE;this.controls.mouseButtons.MIDDLE=THREE.MOUSE.DOLLY;this.controls.mouseButtons.RIGHT=actions[this.settings.right];this.controls.rotateSpeed=this.controls.panSpeed=this.settings.sensitivity;this.controls.zoomSpeed=this.settings.sensitivity*(this.settings.invertZoom?-1:1);}
  updateSectionNormal(){const axis=this.$('section-axis').value,n=axis==='Custom'?[0,1,2].map(i=>Number(this.$(`section-normal-${i}`).value)):axis==='X'?[1,0,0]:axis==='Y'?[0,1,0]:[0,0,1];if(!n.every(Number.isFinite)||!Math.hypot(...n)){this.toast('The section normal must contain a nonzero direction.');return;}this.section.normal=n;this.updateSection();}
  updateSection(){const box=this.bounds(false),n=new THREE.Vector3(...this.section.normal).normalize();let min=Infinity,max=-Infinity;if(!box.isEmpty())for(const x of [box.min.x,box.max.x])for(const y of [box.min.y,box.max.y])for(const z of [box.min.z,box.max.z]){const d=n.dot(new THREE.Vector3(x,y,z));min=Math.min(min,d);max=Math.max(max,d);}if(!Number.isFinite(min)){min=-1;max=1;}const offset=min+(max-min)*this.section.fraction,sign=this.section.flip?-1:1;this.plane.set(n.x*sign,n.y*sign,n.z*sign,-offset*sign);for(const l of this.layers.values())l.material.uniforms.sectionOn.value=this.section.enabled;this.$('section-readout').textContent=`Plane offset ${fmt(offset+n.dot(this.origin))} ${this.settings.units}`;this.render();}
  createCube(){
    const canvas=this.$('orientation-cube');this.cubeRenderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true});this.cubeRenderer.setSize(116,116,false);this.cubeScene=new THREE.Scene();this.cubeCamera=new THREE.PerspectiveCamera(32,1,.1,20);
    const names=['Right','Left','Back','Front','Top','Bottom'];this.cube=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),names.map(name=>{const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d');ctx.fillStyle='#e1e9f1';ctx.fillRect(0,0,128,128);ctx.strokeStyle='#61788f';ctx.lineWidth=6;ctx.strokeRect(3,3,122,122);ctx.fillStyle='#20394e';ctx.font='bold 22px Segoe UI';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(t(name).toUpperCase(),64,64);return new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c)});}));this.cubeScene.add(this.cube);
    document.addEventListener('artgui:languagechange',()=>{
      this.cube.material.forEach((material,i)=>{
        const c=material.map.image,ctx=c.getContext('2d');
        ctx.fillStyle='#e1e9f1';ctx.fillRect(0,0,128,128);ctx.strokeStyle='#61788f';ctx.lineWidth=6;ctx.strokeRect(3,3,122,122);
        ctx.fillStyle='#20394e';ctx.font='bold 22px "Segoe UI", "Microsoft YaHei", sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillText(t(names[i]).toUpperCase(),64,64);material.map.needsUpdate=true;
      });this.renderCube();
    });
    canvas.onclick=e=>{const rect=canvas.getBoundingClientRect(),ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1),this.cubeCamera);const hit=ray.intersectObject(this.cube)[0];if(hit){const p=hit.point,dir=new THREE.Vector3(...p.toArray().map(v=>Math.abs(v)>.32?Math.sign(v):0));if(dir.lengthSq()){this.$('standard-view').value='';this.setDirection(dir);}}};canvas.title='Click a face, edge, or corner to orient the model';
  }
  renderCube(){if(!this.cubeRenderer)return;this.cubeCamera.up.copy(this.camera.up);this.cubeCamera.position.copy(this.camera.position).sub(this.controls.target).normalize().multiplyScalar(3.5);this.cubeCamera.lookAt(0,0,0);this.cubeRenderer.render(this.cubeScene,this.cubeCamera);}
  setMeasureMode(mode){this.measureMode=mode;this.$('measurement-mode').value=mode;this.pending=[];this.applyNavigation();this.measureStatus();this.redrawMeasurements();this.onMeasureModeChange?.(mode);}
  measureStatus(){const l=this.layers.get(this.activeLayer),status=this.$('measurement-status');if(!status)return;if(!l)status.textContent='Load the selected model first.';else if(l.mode==='quick')status.textContent='Measurements are unavailable in adaptive Preview. Load full detail for this model.';else if(!l.mesh.visible)status.textContent='Show the selected model to measure it.';else status.textContent=this.measureMode==='off'?'Select Distance or Angle to begin.':`Click ${this.measureMode==='angle'?3:2} points on ${this.activeLayer}. ${this.pending.length} selected. Drag to navigate; Esc to finish.`;}
  pick(event){if(this.measureMode==='off')return;const l=this.layers.get(this.activeLayer);if(!l||l.mode==='quick'||!l.mesh.visible||l.material.uniforms.opacity.value===0){this.measureStatus();this.toast('Select visible full-detail geometry for measurement.');return;}
    const rect=this.canvas.getBoundingClientRect(),ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2((event.clientX-rect.left)/rect.width*2-1,-(event.clientY-rect.top)/rect.height*2+1),this.camera);ray.params.Line.threshold=this.radius()*.008;const hit=ray.intersectObject(l.mesh,true).find(h=>h.object.userData.role!=='edges'&&h.object.userData.role!=='indexedEdges'&&(!this.section.enabled||this.plane.x*h.point.x+this.plane.y*h.point.y+this.plane.z*h.point.z+this.plane.w>=-1e-7));if(!hit)return;
    let point=hit.point.clone();if(this.$('measurement-snap').checked&&hit.face){const attr=hit.object.geometry.getAttribute('position'),vertices=[hit.face.a,hit.face.b,hit.face.c].map(i=>hit.object.localToWorld(new THREE.Vector3().fromBufferAttribute(attr,i)));vertices.sort((a,b)=>a.distanceToSquared(point)-b.distanceToSquared(point));point=vertices.find(p=>!this.section.enabled||this.plane.x*p.x+this.plane.y*p.y+this.plane.z*p.z+this.plane.w>=-1e-7)||point;}
    if(this.$('measurement-snap').checked&&hit.object.isLineSegments){const attr=hit.object.geometry.getAttribute('position'),index=hit.index;const points=[index,index+1].map(i=>hit.object.localToWorld(new THREE.Vector3().fromBufferAttribute(attr,i)));points.sort((a,b)=>a.distanceToSquared(point)-b.distanceToSquared(point));point=points.find(p=>!this.section.enabled||this.plane.x*p.x+this.plane.y*p.y+this.plane.z*p.z+this.plane.w>=-1e-7)||point;}
    if(this.pending.length&&point.distanceTo(this.pending.at(-1))<this.radius()*1e-10){this.toast('Choose a different point.');return;}this.pending.push(point);
    if(this.pending.length===(this.measureMode==='angle'?3:2)){const pts=this.pending;const value=this.measureMode==='distance'?pts[0].distanceTo(pts[1]):THREE.MathUtils.radToDeg(pts[0].clone().sub(pts[1]).angleTo(pts[2].clone().sub(pts[1])));this.measurements.push({type:this.measureMode,points:pts.map(p=>p.clone()),value,layer:this.activeLayer});this.pending=[];}this.measureStatus();this.redrawMeasurements();
  }
  measurementText(m){return `${m.type==='angle'?'Angle':'Distance'}: ${fmt(m.value)} ${m.type==='angle'?'°':this.settings.units}`;}
  redrawMeasurements(){for(const obj of [...this.measureGroup.children]){obj.geometry?.dispose();obj.material?.dispose();this.measureGroup.remove(obj);}this.labelHost.replaceChildren();this.labels=[];
    for(const m of [...this.measurements,{points:this.pending,layer:this.activeLayer}]){if(!this.layers.get(m.layer)?.mesh.visible)continue;const points=m.points;if(!points.length)continue;const geometry=new THREE.BufferGeometry().setFromPoints(points),line=new THREE.Line(geometry,new THREE.LineBasicMaterial({color:0xffd35e,depthTest:false}));line.renderOrder=100;this.measureGroup.add(line);const markers=new THREE.Points(geometry.clone(),new THREE.PointsMaterial({color:0xffd35e,size:8,sizeAttenuation:false,depthTest:false}));markers.renderOrder=101;this.measureGroup.add(markers);if(m.type){const label=document.createElement('span');label.textContent=this.measurementText(m);this.labelHost.append(label);const position=m.type==='angle'?points[1]:points[0].clone().lerp(points[1],.5);this.labels.push({label,position});}}
    this.render();
  }
  positionLabels(){const rect=this.canvas.getBoundingClientRect(),placed=[];for(const {label,position} of this.labels||[]){const p=position.clone().project(this.camera);label.hidden=p.z>1||p.z< -1||Math.abs(p.x)>1||Math.abs(p.y)>1;let x=(p.x+1)*rect.width/2,y=(1-p.y)*rect.height/2;const w=label.offsetWidth||150,h=label.offsetHeight||24;x=Math.max(w/2+4,Math.min(rect.width-w/2-4,x));for(let i=0;i<20&&placed.some(q=>Math.abs(q.x-x)<(q.w+w)/2&&Math.abs(q.y-y)<h+5);i++)y-=h+5;y=Math.max(h*1.4,y);placed.push({x,y,w});label.style.left=`${x}px`;label.style.top=`${y}px`;}}
  snapshot(){return {position:this.camera.position.toArray(),target:this.controls.target.toArray(),up:this.camera.up.toArray(),origin:this.origin.toArray(),projection:this.projection,span:this.span,zoom:this.camera.zoom,near:this.camera.near,far:this.camera.far};}
  saveCamera(){const name=this.$('saved-view-name').value.trim();if(!name){this.toast('Enter a name for this view.');return;}const view={name,...this.snapshot()},index=this.savedViews.findIndex(v=>v.name===name);if(index>=0)this.savedViews[index]=view;else this.savedViews.push(view);this.storeViews();this.refreshSavedViews();this.$('saved-view-list').value=name;this.toast('Camera view saved.');}
  storeViews(){try{localStorage.setItem('artisan.viewer.views',JSON.stringify(this.savedViews));}catch{this.toast('Saved views could not be stored.');}}
  refreshSavedViews(){const select=this.$('saved-view-list');select.replaceChildren();for(const v of this.savedViews){const option=document.createElement('option');option.value=option.textContent=v.name;select.append(option);}this.$('restore-camera').disabled=this.$('delete-camera').disabled=!this.savedViews.length;}
  restoreCamera(){const v=this.savedViews.find(v=>v.name===this.$('saved-view-list').value);if(!v)return;this.setProjection(v.projection);const shift=new THREE.Vector3(...v.origin).sub(this.origin);this.camera.position.fromArray(v.position).add(shift);this.camera.up.fromArray(v.up);this.controls.target.fromArray(v.target).add(shift);this.span=v.span;this.camera.zoom=v.zoom;this.camera.near=v.near;this.camera.far=v.far;this.updateCamera();this.rebindControls();this.$('standard-view').value='';this.render();}
  deleteCamera(){this.savedViews=this.savedViews.filter(v=>v.name!==this.$('saved-view-list').value);this.storeViews();this.refreshSavedViews();}
  async saveImage(){const transparent=this.$('image-transparent').checked,annotations=this.$('image-annotations').checked,background=this.scene.background,oldMeasure=this.measureGroup.visible;
    const out=document.createElement('canvas');out.width=this.canvas.width;out.height=this.canvas.height;const ctx=out.getContext('2d');
    try{if(transparent)this.scene.background=null;this.measureGroup.visible=annotations;this.renderer.setClearAlpha(transparent?0:1);this.renderer.render(this.scene,this.camera);ctx.drawImage(this.canvas,0,0);if(annotations){ctx.font=`${Math.max(12,Math.round(out.width/100))}px Segoe UI`;ctx.fillStyle=transparent?'#20394e':'#ffffff';const text=[`${this.projection} · ${this.settings.units}`,this.$('viewer-dimensions').textContent,...this.measurements.filter(m=>this.layers.get(m.layer)?.mesh.visible).map(m=>this.measurementText(m))].filter(Boolean);text.forEach((line,i)=>ctx.fillText(line,18,24+i*22));this.renderCube();ctx.drawImage(this.$('orientation-cube'),out.width-126,10,116,116);}}finally{this.scene.background=background;this.measureGroup.visible=oldMeasure;this.renderer.setClearAlpha(1);this.render();}
    const blob=await new Promise((resolve,reject)=>out.toBlob(b=>b?resolve(b):reject(Error('PNG encoding failed.')),'image/png'));
    if(this.exportImage)await this.exportImage(blob);else{const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='ArtGUI-view.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
  }
}

