(() => {
  const canvas = document.querySelector('#wood-model');
  const gl = canvas.getContext('webgl', {alpha:true, antialias:true, premultipliedAlpha:false});
  if (!gl) return;
  const vertexSource = `
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    uniform vec2 uRotation;
    uniform vec2 uCamera;
    uniform vec2 uScale;
    uniform float uCenter;
    varying vec3 vWood;
    varying vec3 vNormal;
    vec3 rotate(vec3 p) {
      p.yz=mat2(uRotation.x,uRotation.y,-uRotation.y,uRotation.x)*p.yz;
      float depth=p.x*uCamera.y+p.z*uCamera.x;
      return vec3(p.x*uCamera.x-p.z*uCamera.y,
                  p.y*.97+depth*.243,
                  depth*.97-p.y*.243);
    }
    void main(){
      vec3 p=rotate(aPosition);
      float w=1.-p.z/830.;
      gl_Position=vec4(p.x*uScale.x,p.y*uScale.y+uCenter*w,-p.z/420.,w);
      vWood=aPosition;
      vNormal=rotate(aNormal);
    }`;
  const fragmentSource = `
    precision highp float;
    varying vec3 vWood;
    varying vec3 vNormal;
    float hash(vec3 p) {
      p=fract(p*.1031);
      p+=dot(p,p.yzx+33.33);
      return fract((p.x+p.y)*p.z);
    }
    float noise(vec3 p) {
      vec3 i=floor(p), f=fract(p);
      f=f*f*(3.-2.*f);
      return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),
                     mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                 mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),
                     mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);
    }
    void main(){
      vec3 p=vWood;
      // The grain is sampled in stock space. The longitudinal axis is X,
      // so a transversal cut reveals rings in its YZ plane.
      vec2 crossSection=(p.yz+vec2(22.,-31.))*vec2(1.,.82);
      float warp=noise(p*vec3(.012,.048,.048));
      float rings=length(crossSection+vec2(p.x*.026,4.*warp));
      float growth=rings*.37+warp*.87+noise(p*vec3(.027,.11,.11))*.18;
      float lateWood=smoothstep(.6,.92,sin(growth*6.283)*.5+.5);
      float pores=noise(p*vec3(.09,1.45,1.45));
      float fiber=noise(p*vec3(.018,.32,.32));
      float speck=noise(p*.9);
      vec3 honey=vec3(.49,.29,.15)+fiber*vec3(.21,.15,.09);
      vec3 wood=honey-lateWood*vec3(.105,.075,.042)-(1.-pores)*.10;
      wood+=(speck-.5)*.034;
      vec3 n=normalize(vNormal);
      vec3 key=normalize(vec3(-.72,.87,.61));
      float diffuse=max(0.,dot(n,key));
      float rim=pow(max(0.,dot(n,normalize(vec3(.45,.68,-.67)))),2.5);
      float spec=pow(max(0.,dot(n,normalize(key+vec3(0,0,1)))),20.);
      vec3 color=wood*(.5+.87*diffuse)+rim*vec3(.17,.12,.08)+spec*.13;
      gl_FragColor=vec4(color,1.);
    }`;
  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    return shader;
  }
  const program=gl.createProgram();
  try {
    gl.attachShader(program, compile(gl.VERTEX_SHADER,vertexSource));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER,fragmentSource));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  } catch(error) {
    console.warn('POINT 3D:',error.message);
    return;
  }
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const locations = Object.fromEntries(['uRotation','uCamera','uScale','uCenter'].map(key=>[key,gl.getUniformLocation(program,key)]));
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  for (const [name,offset] of [['aPosition',0],['aNormal',12]]) {
    const attribute=gl.getAttribLocation(program,name);
    gl.enableVertexAttribArray(attribute);
    gl.vertexAttribPointer(attribute,3,gl.FLOAT,false,24,offset);
  }

  const sample=window.pointSample;
  const sideCount=96;
  const rows=sample.profile.filter((_,i)=>i%3===0||i===sample.profile.length-1);
  const length=rows.at(-1).x;
  const stockHalf=Math.ceil((Math.max(...sample.offsets[0].map(p=>p.y))+6)/5)*5;
  const rough=rows.map(p=>sample.offsets[0][Math.round(p.x/length*(sample.offsets[0].length-1))].y);
  const rings=Array.from({length:sideCount},(_,i)=>{
    const angle=i/sideCount*Math.PI*2, y=Math.cos(angle), z=Math.sin(angle);
    return {y,z,stock:stockHalf/Math.max(Math.abs(y),Math.abs(z))};
  });
  const points=new Float32Array(rows.length*sideCount*3);
  const vertices=new Float32Array((rows.length*sideCount+2*(sideCount+1))*6);
  const indices=[];
  for (let i=0;i<rows.length-1;i++) for(let j=0;j<sideCount;j++){
    const a=i*sideCount+j,b=i*sideCount+(j+1)%sideCount;
    indices.push(a,b,a+sideCount,b,b+sideCount,a+sideCount);
  }
  const sides=rows.length*sideCount;
  for (let j=0;j<sideCount;j++){
    const k=(j+1)%sideCount, left=sides, right=left+sideCount+1;
    indices.push(left,left+1+k,left+1+j,right,right+1+j,right+1+k);
  }
  const indexBuffer=gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indexBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);

  const clamp = value=>Math.min(1,Math.max(0,value));
  const smooth=value=>{const t=clamp(value);return t*t*(3-2*t);};
  const blend=(a,b,t)=>a+(b-a)*t;
  const finishTop=Math.max(...rough);
  const finishBottom=Math.min(...rows.map(p=>p.y));
  const finishPasses=Math.max(1,Math.ceil((finishTop-finishBottom)/3));
  const finishingStart=.43;
  const finishLevel=pass=>blend(finishTop,finishBottom,pass/finishPasses);
  function cutAt(progress) {
    if (progress<.075) return {stage:0, pass:0, x:0, direction:1, distance:0, active:false};
    if (progress<finishingStart){
      const position=(progress-.075)/(finishingStart-.075)*3;
      const pass=Math.min(2,Math.floor(position)), fraction=position-pass;
      const direction=pass%2?-1:1;
      return {stage:1,pass,x:(direction===1?fraction:1-fraction)*length,direction,
              distance:0,active:true};
    }
    if(progress<.495){
      const change=(progress-finishingStart)/(.495-finishingStart);
      return {stage:2,pass:-1,x:length*(1-smooth(change)),direction:-1,
              active:false,change};
    }
    if(progress>=.965)return {stage:3,pass:finishPasses-1,x:length,direction:1,distance:0,active:false};
    const position=(progress-.495)/(.965-.495)*finishPasses;
    const pass=Math.min(finishPasses-1,Math.floor(position)),fraction=position-pass;
    const direction=pass%2?-1:1;
    return {stage:2,pass,x:(direction===1?fraction:1-fraction)*length,direction,
            level:finishLevel(pass+1),active:true};
  }
  function crossSection(i, stock, cut) {
    if(cut.stage===0)return stock;
    const final=rows[i].y;
    if(cut.stage===3)return final;
    const roughRadius=rough[i];
    if(cut.stage===2&&cut.pass===-1)return roughRadius;
    const mask=smooth((cut.direction*(cut.x-rows[i].x)+2.2)/4.4);
    if(cut.stage===1){
      const levels=[stock,stockHalf,blend(stockHalf,roughRadius,.55),roughRadius];
      return blend(levels[cut.pass],levels[cut.pass+1],mask);
    }
    const previous=Math.min(roughRadius,Math.max(final,finishLevel(cut.pass)));
    const next=Math.min(roughRadius,Math.max(final,cut.level));
    return blend(previous,next,mask);
  }
  function updateMesh(cut) {
    for(let i=0;i<rows.length;i++)for(let j=0;j<sideCount;j++){
      const ring=rings[j], radius=crossSection(i,ring.stock,cut), k=(i*sideCount+j)*3;
      points[k]=rows[i].x-length/2;
      points[k+1]=radius*ring.y;
      points[k+2]=radius*ring.z;
    }
    for(let i=0;i<rows.length;i++)for(let j=0;j<sideCount;j++){
      const k=(i*sideCount+j)*3;
      const a=(Math.max(0,i-1)*sideCount+j)*3,b=(Math.min(rows.length-1,i+1)*sideCount+j)*3;
      const c=(i*sideCount+(j+sideCount-1)%sideCount)*3,d=(i*sideCount+(j+1)%sideCount)*3;
      const dx=points[b]-points[a],dy=points[b+1]-points[a+1],dz=points[b+2]-points[a+2];
      const ty=points[d+1]-points[c+1],tz=points[d+2]-points[c+2];
      const nx=ty*dz-tz*dy,ny=tz*dx,nz=-ty*dx;
      const norm=Math.hypot(nx,ny,nz)||1;
      vertices.set([points[k],points[k+1],points[k+2],nx/norm,ny/norm,nz/norm],k*2);
    }
    for (let side=0;side<2;side++){
      const base=sides+side*(sideCount+1), row=side?rows.length-1:0, normal=side?1:-1;
      vertices.set([rows[row].x-length/2,0,0,normal,0,0],base*6);
      for(let j=0;j<sideCount;j++){
        const k=(row*sideCount+j)*3;
        vertices.set([points[k],points[k+1],points[k+2],normal,0,0],(base+1+j)*6);
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.DYNAMIC_DRAW);
  }
  let meshProgress;
  function draw(progress,width,height,pointer) {
    const cut=cutAt(progress);
    const yaw=.35-progress*.62-smooth((progress-.965)/.035)*.19+pointer*.18;
    const spin=.17+smooth((progress-.08)/.85)*Math.PI*14;
    const center=-.022;
    const scale=Math.min(width/(width<640?275:345),height/207);
    const cx=Math.cos(yaw),sx=Math.sin(yaw),cr=Math.cos(spin),sr=Math.sin(spin);
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clearColor(0,0,0,0);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(locations.uRotation,cr,sr);
    gl.uniform2f(locations.uCamera,cx,sx);
    gl.uniform2f(locations.uScale,2*scale/width,2*scale/height);
    gl.uniform1f(locations.uCenter,center);
    if(meshProgress!==progress){updateMesh(cut);meshProgress=progress;}
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
    const row=Math.min(rows.length-1,Math.round(cut.x/length*(rows.length-1)));
    const angle=.95, localAngle=angle-spin;
    const stock=stockHalf/Math.max(Math.abs(Math.cos(localAngle)),Math.abs(Math.sin(localAngle)));
    const surface=crossSection(row,stock,cut);
    const radius=cut.stage===2&&cut.active?Math.max(surface,cut.level):surface;
    const biting=cut.stage===1||cut.active&&
      Math.min(rough[row],Math.max(rows[row].y,finishLevel(cut.pass)))>
      Math.min(rough[row],Math.max(rows[row].y,cut.level))+.05;
    const z=radius*Math.sin(angle),y=radius*Math.cos(angle),x=cut.x-length/2;
    const depth=x*sx+z*cx;
    const perspective=1/(1-(depth*.97-y*.243)/830);
    return {cut,biting,finishPasses,x:width/2+(x*cx-z*sx)*scale*perspective,
            y:height*(1-center)/2-(y*.97+depth*.243)*scale*perspective};
  }
  window.pointWoodModel={draw,finishingStart};
})();
