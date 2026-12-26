import * as T from 'https://cdn.jsdelivr.net/npm/three@0.169.0/build/three.module.js';
const host=document.querySelector('#scene');
try{
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-4,4,3,-3,.1,50);
 camera.position.set(5,3.4,10);camera.lookAt(0,0,0);
 const body=new T.Group(),shaft=new T.Group(),tool=new T.Group();
 scene.add(body);body.add(shaft,tool);
 scene.add(new T.HemisphereLight(0xffffff,0x829bde,1.9));
 for(const [x,y,z,c] of [[3,5,4,0xfffaff],[-4,1,-4,0x52eaff]]){
 const l=new T.DirectionalLight(c,3);l.position.set(x,y,z);scene.add(l)}
 const mat=color=>new T.MeshStandardMaterial({color,metalness:.37,roughness:.3});
 const blue=mat(0x1964e2),navy=mat(0x13294d),chrome=mat(0xbad7f2),gold=mat(0xff9c10),led=mat(0x26ffd2);
 function mesh(geo,m,x,y,z,parent=body){let o=new T.Mesh(geo,m);parent.add(o);o.position.set(x,y,z);return o}
 const box=(w,h,d,...args)=>mesh(new T.BoxGeometry(w,h,d),...args);
 function cyl(x,r,w,m,parent,y=0,z=0,end=r){const o=mesh(new T.CylinderGeometry(end,r,w,48),m,x,y,z,parent);o.rotation.z=-Math.PI/2;return o}
 box(3.7,.18,2.55,navy,-1,-1.31,0);
 for(const x of [-2,.05]){
 box(.46,.8,1.9,blue,x,-.87,0);
 box(.65,.11,2.3,chrome,x,-1.16,0)}
 cyl(-1.1,1,2.65,blue);
 for(let i=0;i<28;i++){
 const a=i*Math.PI/14;
 box(2.24,.17,.065,blue,-1.12,1.02*Math.cos(a),1.02*Math.sin(a)).rotation.x=a}
 for(const x of [-2.39,.18]){
 cyl(x,1.12,.19,navy);cyl(x+.094,1.09,.04,chrome)}
 cyl(-2.6,.96,.27,blue);
 box(1.14,.42,.94,blue,-1.18,1.14,0);
 box(1.2,.08,1,chrome,-1.18,1.38,0);
 box(.81,.22,.06,navy,-1.18,1.17,.48);
 box(.57,.055,.07,led,-1.18,1.17,.5);
 cyl(.34,1,.12,blue);cyl(.43,.8,.1,navy);cyl(.49,.7,.04,led);
 for(let i=0;i<10;i++){let a=i*Math.PI/5;cyl(.43,.059,.08,chrome,body,.9*Math.cos(a),.9*Math.sin(a))}
 cyl(.62,.59,.28,chrome,shaft);cyl(.8,.5,.15,gold,shaft);
 cyl(1.18,.3,.64,chrome,shaft);cyl(1.6,.42,.39,navy,shaft);cyl(1.84,.4,.15,chrome,shaft,0,0,.24);
 cyl(2.37,.17,.94,gold,tool);cyl(2.94,.17,.2,gold,tool,0,0,0);
 for(let i=0;i<3;i++){
 const path=Array.from({length:44},(_,j)=>new T.Vector3(2.08+j*.018,.15*Math.cos(i*2.094+j*.14),.15*Math.sin(i*2.094+j*.14)));
 mesh(new T.TubeGeometry(new T.CatmullRomCurve3(path),44,.041,8),navy,0,0,0,tool)}
 function resize(){let a=host.clientWidth/host.clientHeight;if(!isFinite(a)||!a)return;
 let h=Math.max(2.55,4.25/a);Object.assign(camera,{left:-h*a,right:h*a,top:h,bottom:-h});camera.updateProjectionMatrix();renderer.setSize(host.clientWidth,host.clientHeight,false)}
 new ResizeObserver(resize).observe(host);resize();
 let frame=0,t=0,last=0;
 function draw(now){
 frame=0;if(document.hidden||!host.offsetWidth)return;
 const dt=Math.min(50,now-last);last=now;
 const moving=!host.classList.contains('paused');
 if(moving)t+=dt*.001;
 body.rotation.y=.43*Math.sin(t*.68);tool.rotation.x=shaft.rotation.x=t*2.4;
 const split=host.classList.contains('split')?1:0;
 shaft.position.x=split*.65;tool.position.x=split*1.17;body.position.x=-.54*split;
 const risk=host.dataset.state==='risk';
 led.color.set(risk?0xff3021:0x21ffac);
 for(const [m,part] of [[blue,'cooling'],[chrome,'spindle'],[gold,'wear'],[led,'all']]){
 m.emissive.set(risk?0xff1400:0x00ff99);
 m.emissiveIntensity=part==='all'||host.dataset.part===part?(risk?.65+.32*Math.sin(t*5):.36):0}
 renderer.render(scene,camera);if(moving)frame=requestAnimationFrame(draw)}
 function start(){if(!frame)frame=requestAnimationFrame(draw)}
 new MutationObserver(start).observe(host,{attributes:true});
 document.addEventListener('visibilitychange',start);window.addEventListener('machine-tab',start);
 host.append(renderer.domElement);draw(0);host.querySelector('svg').style.display='none';
 new ResizeObserver(start).observe(host);
}catch{host.querySelector('canvas')?.remove()}
