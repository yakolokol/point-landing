// All source geometry and transforms are stored in millimetres. Sampling is
// derived data only: it never replaces the editable control points.
export const COLORS=['#16e5b0','#ed2451','#9480ff','#5dbdff','#f2ca60','#ec82d2'];
export function bezier(points,t){let a=points.map(p=>({...p}));for(let n=a.length-1;n>0;n--)for(let i=0;i<n;i++)a[i]={x:a[i].x*(1-t)+a[i+1].x*t,y:a[i].y*(1-t)+a[i+1].y*t};return a[0];}
export function transform(p,o){const a=o.angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);return{x:o.x+p.x*c-p.y*s,y:o.y+p.x*s+p.y*c};}
export function inverse(p,o){const a=-o.angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a),x=p.x-o.x,y=p.y-o.y;return{x:x*c-y*s,y:x*s+y*c};}
export function roundedPolyline(points,radius=0){
 if(!radius||points.length<3)return points.map(p=>({...p}));const out=[{...points[0]}];
 for(let i=1;i<points.length-1;i++){const a=points[i-1],b=points[i],c=points[i+1],la=Math.hypot(a.x-b.x,a.y-b.y),lc=Math.hypot(c.x-b.x,c.y-b.y);if(la<1e-9||lc<1e-9){out.push({...b});continue;}const u={x:(a.x-b.x)/la,y:(a.y-b.y)/la},v={x:(c.x-b.x)/lc,y:(c.y-b.y)/lc},theta=Math.acos(Math.max(-1,Math.min(1,u.x*v.x+u.y*v.y)));if(theta<1e-5||Math.PI-theta<1e-5){out.push({...b});continue;}const tangent=Math.min(radius/Math.tan(theta/2),la*.49,lc*.49),r=tangent*Math.tan(theta/2),bisector=Math.hypot(u.x+v.x,u.y+v.y),d=r/Math.sin(theta/2),center={x:b.x+(u.x+v.x)/bisector*d,y:b.y+(u.y+v.y)/bisector*d},p={x:b.x+u.x*tangent,y:b.y+u.y*tangent},q={x:b.x+v.x*tangent,y:b.y+v.y*tangent},start=Math.atan2(p.y-center.y,p.x-center.x),end=Math.atan2(q.y-center.y,q.x-center.x);let sweep=end-start;while(sweep>Math.PI)sweep-=Math.PI*2;while(sweep<-Math.PI)sweep+=Math.PI*2;const steps=Math.max(4,Math.ceil(Math.abs(sweep)/(.12)));for(let j=0;j<=steps;j++){const angle=start+sweep*j/steps;out.push({x:center.x+Math.cos(angle)*r,y:center.y+Math.sin(angle)*r});}}
 out.push({...points.at(-1)});return out;
}
export function localPoints(o,steps=160){if(o.type==='circle')return Array.from({length:steps+1},(_,i)=>({x:Math.cos(i/steps*Math.PI*2)*o.w/2,y:Math.sin(i/steps*Math.PI*2)*o.h/2}));if(o.type==='bezier')return Array.from({length:steps+1},(_,i)=>bezier(o.points,i/steps));return roundedPolyline(o.points,o.cornerEnabled===false?0:o.cornerRadius||0);}
export function objectPoints(o,steps=160){return localPoints(o,steps).map(p=>transform(p,o));}
export function bounds(o){if(o.type==='circle')return{minX:-o.w/2,maxX:o.w/2,minY:-o.h/2,maxY:o.h/2};const p=o.points;return{minX:Math.min(...p.map(p=>p.x)),maxX:Math.max(...p.map(p=>p.x)),minY:Math.min(...p.map(p=>p.y)),maxY:Math.max(...p.map(p=>p.y))};}
export function smoothMin(a,b,k){if(k<=0)return Math.min(a,b);const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;}
export function smoothMax(a,b,k){return -smoothMin(-a,-b,k);}
export function circlePlacement(center,target,snapRadius=false){const dx=target.x-center.x,dy=target.y-center.y,length=Math.hypot(dx,dy),radius=snapRadius?Math.round(length):length,f=length?radius/length:0;return{radius,edge:{x:center.x+dx*f,y:center.y+dy*f}};}
function polygonDistance(x,y,p){let d=Infinity,inside=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const a=p[j],b=p[i],vx=b.x-a.x,vy=b.y-a.y,t=Math.max(0,Math.min(1,((x-a.x)*vx+(y-a.y)*vy)/(vx*vx+vy*vy||1)));d=Math.min(d,(x-a.x-vx*t)**2+(y-a.y-vy*t)**2);if((a.y>y)!==(b.y>y)&&x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x)inside=!inside;}return Math.sqrt(d)*(inside?-1:1);}
export function prepareScene(project){const sources=project.objects.filter(o=>o.visible).map(o=>({o,points:objectPoints(o,Math.max(64,Math.min(256,(o.points?.length||4)*24)))})),ceiling=sources.reduce((max,s)=>s.points.reduce((max,p)=>Math.max(max,p.y),max),project.base)+sources.reduce((sum,s)=>sum+(s.o.smooth?s.o.softness:0),0)+2;return sources.map(({o,points})=>{if(o.type!=='circle'){// Addition fills below an open path; subtraction removes above it.
const closure=o.mode==='subtract'?ceiling:0;points.push({x:points.at(-1).x,y:closure},{x:points[0].x,y:closure});}
return {...o,polygon:points,minX:Math.min(...points.map(p=>p.x)),maxX:Math.max(...points.map(p=>p.x))};});}
export function sceneDistance(x,y,project,objects){let d=y-project.base;for(const o of objects){let q;if(o.type==='circle'&&Math.abs(o.w-o.h)<1e-8)q=Math.hypot(x-o.x,y-o.y)-o.w/2;else q=polygonDistance(x,y,o.polygon);const k=o.smooth?o.softness:0;d=o.mode==='add'?smoothMin(d,q,k):smoothMax(d,-q,k);}return d;}
export function computeProfile(project,{step=.4}={}){
 const all=prepareScene(project),pmax=all.reduce((max,o)=>o.polygon.reduce((max,p)=>Math.max(max,p.y),max),project.base),soft=all.reduce((s,o)=>s+(o.smooth?o.softness:0),0),top=pmax+soft+2,n=Math.min(12000,Math.max(2,Math.ceil(project.length/step))),scanStep=Math.max(.35,top/120),result=[];
 for(let i=0;i<=n;i++){
  const x=i/n*project.length,objects=all.filter(o=>x>=o.minX-soft&&x<=o.maxX+soft);
  // Boundary intersections and interval midpoints keep thin source features
  // detectable even when they fall between coarse vertical scan samples.
  const breaks=[0,project.base,top];
  for(const o of objects){if(o.type==='circle'&&Math.abs(o.w-o.h)<1e-8){const sq=(o.w/2)**2-(x-o.x)**2;if(sq>=0){const dy=Math.sqrt(sq);breaks.push(o.y-dy,o.y+dy);}}else for(let k=0,j=o.polygon.length-1;k<o.polygon.length;j=k++){const a=o.polygon[j],b=o.polygon[k];if((a.x>x)!==(b.x>x))breaks.push(a.y+(x-a.x)/(b.x-a.x)*(b.y-a.y));}}
  breaks.sort((a,b)=>a-b);const samples=[...breaks];for(let k=1;k<breaks.length;k++)samples.push((breaks[k]+breaks[k-1])/2);for(let y=top;y>=0;y-=scanStep)samples.push(y);samples.sort((a,b)=>b-a);
  let outside=top,inside=null;for(const y of samples){if(y<0||y>top)continue;if(sceneDistance(x,y,project,objects)<=0){inside=y;break;}outside=y;}
  if(inside===null){result.push({x,y:0});continue;}
  for(let j=0;j<19;j++){const m=(outside+inside)/2;if(sceneDistance(x,m,project,objects)<=0)inside=m;else outside=m;}
  result.push({x,y:Math.max(0,(inside+outside)/2)});
 }
 return result;
}
// Upper boundary of the union of disks centred on the sampled profile.
function upperOffset(heights, spacing, distance) {
 const radius=Math.min(heights.length-1,Math.floor(distance/spacing+1e-9));
 const arc=Array.from({length:radius+1},(_,i)=>Math.sqrt(Math.max(0,distance**2-(i*spacing)**2)));
 return heights.map((y,i)=>{
  let top=y+distance;
  for(let j=Math.max(0,i-radius);j<=Math.min(heights.length-1,i+radius);j++){
   top=Math.max(top,heights[j]+arc[Math.abs(j-i)]);
  }
  return top;
 });
}

export function offsetProfile(profile,distance,preserve=false) {
 if(!Number.isFinite(distance)||distance<0)throw Error('Invalid offset');
 if(distance===0||profile.length<2)return profile.map(p=>({...p}));
 const spacing=profile[1].x-profile[0].x;
 const source=profile.map(p=>p.y);
 const normal=upperOffset(source,spacing,distance);
 const heights=preserve?progressiveValleys(source,normal,spacing,distance):normal;
 return profile.map((p,i)=>({x:p.x,y:heights[i]}));
}

function findValleys(source) {
 const extrema=[];
 let direction=0,last=0;
 for(let i=1;i<source.length;i++){
  const delta=source[i]-source[i-1];
  if(Math.abs(delta)<1e-5)continue;
  const next=Math.sign(delta);
  if(direction&&next!==direction)extrema.push({index:Math.round((last+i-1)/2),minimum:next>0});
  direction=next;
  last=i;
 }
 return extrema.flatMap(({index:middle,minimum},i)=>{
  if(!minimum)return [];
  const left=extrema[i-1]?.index??0,right=extrema[i+1]?.index??source.length-1;
  const depth=Math.min(source[left],source[right])-source[middle];
  if(depth<.1||middle-left<2||right-middle<2)return [];
  const width=Math.max(2,Math.min(middle-left,right-middle)*.25);
  const blend=Array.from({length:right-left+1},(_,i)=>{
   const t=Math.min(1,i/width,(right-left-i)/width);
   return t**3*(t*(6*t-15)+10);
  });
  return [{left,middle,right,depth,blend}];
 });
}

function progressiveValleys(source,normal,spacing,distance) {
 const valleys=findValleys(source);
 if(!valleys.length)return normal;
 // Each pass offsets the previously carved contour. The original minima and
 // shoulders stay fixed as landmarks even when an intermediate offset flattens them.
 const passes=Math.min(64,Math.max(2,Math.ceil(distance/Math.max(1,spacing*4))));
 const increment=distance/passes;
 let heights=source;
 for(let pass=1;pass<=passes;pass++){
  const lift=increment*pass;
  const expanded=upperOffset(heights,spacing,increment);
  for(const {left,middle,right,depth,blend} of valleys){
   const strength=2.5*lift/(lift+Math.max(depth,1));
   for(let i=left+1;i<right;i++){
    const edge=i<=middle?left:right,span=Math.abs(edge-middle);
    const t=Math.abs(i-middle)/span;
    const mapped=Math.max(left,Math.min(right,middle+Math.sign(i-middle)*(t+strength*t*(1-t)**2)*span));
    const j=Math.floor(mapped),f=mapped-j;
    const raised=source[j]*(1-f)+source[Math.min(j+1,right)]*f+lift;
    const shoulder=expanded[edge]-source[edge]-lift;
    const ceiling=raised+shoulder*t*t*(3-2*t);
    expanded[i]=Math.max(source[i]+lift,expanded[i]-blend[i-left]*Math.max(0,expanded[i]-ceiling));
   }
  }
  heights=expanded;
 }

 // Smooth only the final carved contour, then join it to the regular offset.
 const result=normal.slice();
 for(const {left,middle,right,depth,blend} of valleys){
  let low=middle,high=middle;
  while(low>left&&source[low]-source[middle]<depth*.5)low--;
  while(high<right&&source[high]-source[middle]<depth*.5)high++;
  const sigma=Math.max(.6,Math.min((high-low)*.04,distance/spacing*.025));
  const radius=Math.ceil(sigma*3);
  const weights=Array.from({length:2*radius+1},(_,i)=>Math.exp(-.5*((i-radius)/sigma)**2));
  const total=weights.reduce((sum,w)=>sum+w,0);
  for(let i=left+1;i<right;i++){
   let smoothed=0;
   for(let k=-radius;k<=radius;k++)smoothed+=weights[k+radius]*heights[Math.max(left,Math.min(right,i+k))];
   const weight=blend[i-left];
   result[i]=Math.max(source[i],normal[i]*(1-weight)+weight*smoothed/total);
  }
 }
 return result;
}
export function evaluateProject(project,step=.5){const profile=computeProfile(project,{step});return{profile,offsets:project.offsetEnabled?project.offsets.map(o=>offsetProfile(profile,o.distance,o.preserve)):[]};}
export function toDXF(curves){const a=['0','SECTION','2','HEADER','9','$ACADVER','1','AC1015','9','$INSUNITS','70','4','0','ENDSEC','0','SECTION','2','ENTITIES'];curves.forEach((p,i)=>{a.push('0','LWPOLYLINE','100','AcDbEntity','8',i?'OFFSET_'+i:'PROFILE','62',String(i?3+i:30),'100','AcDbPolyline','90',String(p.length),'70','0');for(const q of p)a.push('10',q.x.toFixed(6),'20',q.y.toFixed(6));});a.push('0','ENDSEC','0','EOF');return a.join('\r\n');}
export function validateProject(p){const num=(v,min,max)=>Number.isFinite(v)&&v>=min&&v<=max;if(p?.format!=='point'||p.version!==1||typeof p.id!=='string'||!/^[a-zA-Z0-9-]{1,80}$/.test(p.id)||typeof p.name!=='string'||p.name.length>200||!num(p.length,1,10000)||!num(p.base,0,1000)||!Array.isArray(p.objects)||p.objects.length>250||!Array.isArray(p.offsets)||p.offsets.length<1||p.offsets.length>12||typeof p.offsetEnabled!=='boolean')throw Error('Некорректный файл POINT');if(p.material!==undefined&&!['birch','oak','lacquer'].includes(p.material))throw Error('Неизвестный материал');for(const o of p.objects){if(typeof o.id!=='string'||typeof o.name!=='string'||!['circle','bezier','line'].includes(o.type)||!['add','subtract'].includes(o.mode)||typeof o.visible!=='boolean'||typeof o.smooth!=='boolean'||!num(o.x,-20000,20000)||!num(o.y,-20000,20000)||!num(o.angle,-36000,36000)||!num(o.softness,0,1000)||!num(o.w,.01,20000)||!num(o.h,.01,20000))throw Error('Некорректный объект');if(o.cornerEnabled!==undefined&&typeof o.cornerEnabled!=='boolean')throw Error('Некорректное состояние скругления');if(o.cornerRadius!==undefined&&!num(o.cornerRadius,0,1000))throw Error('Некорректный радиус полилинии');if(o.type!=='circle'&&(!Array.isArray(o.points)||o.points.length<2||o.points.length>64||o.points.some(q=>!num(q.x,-20000,20000)||!num(q.y,-20000,20000))))throw Error('Некорректные точки');}if(p.offsets.some(o=>!num(o.distance,0,200)||typeof o.preserve!=='boolean'))throw Error('Некорректный оффсет');return p;}
