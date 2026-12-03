'use strict';
// Both rasterizers consume the same triangles and orthographic camera. Depth is
// resolved per pixel, including when hardware acceleration is unavailable.
// Sequential viridis anchors. Both backends apply the transfer function after
// interpolating section moment and fibre height, so the neutral plane stays at zero.
const stressStops=['#440154','#3b528b','#21918c','#5ec962','#fde725'];
const stressRGB=stressStops.map(hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)));
function aircraftTriangles(assembly,focus){
  const raw=[],bounds={min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};
  const palette=Object.fromEntries(Object.entries(aircraftFinishes).map(([k,v])=>[k,[1,3,5].map(i=>parseInt(v.slice(i,i+2),16)/255)]));
  for(const mesh of assembly.meshes){
    const rgb=assembly.stress?[.57,.62,.64]:palette[mesh.material]||palette.frame;
    const selected=mesh.role===focus;
    const colour=selected?rgb.map((c,i)=>c*.76+[.12,.69,.6][i]*.24):rgb;
    const finish=assembly.stress?(mesh.field?-1:0):mesh.material==='frame'?1:mesh.material==='strap'?2:['metal','bell','copper','glass','lens','pad'].includes(mesh.material)?3:0;
    for(const v of mesh.vertices)for(let k=0;k<3;k++){bounds.min[k]=Math.min(bounds.min[k],v[k]);bounds.max[k]=Math.max(bounds.max[k],v[k]);}
    const smooth=mesh.name==='Twisted propeller blade';
    const normals=smooth?mesh.vertices.map(()=>[0,0,0]):null;
    if(smooth){
      for(const side of mesh.faces){
        const a=mesh.vertices[side[0]],b=mesh.vertices[side[1]],c=mesh.vertices[side[2]];
        const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
        const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,k=Math.hypot(nx,ny,nz)||1;
        for(const i of side){normals[i][0]+=nx/k;normals[i][1]+=ny/k;normals[i][2]+=nz/k;}
      }
      for(const normal of normals){const k=Math.hypot(...normal)||1;for(let i=0;i<3;i++)normal[i]/=k;}
    }
    for(const polygon of mesh.faces){
      const a=mesh.vertices[polygon[0]];
      for(let i=1;i<polygon.length-1;i++){
        const b=mesh.vertices[polygon[i]],c=mesh.vertices[polygon[i+1]];
        const u=b.map((v,k)=>v-a[k]),v=c.map((n,k)=>n-a[k]);
        const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
        const len=Math.hypot(...n);if(len<1e-8)continue;
        const normal=n.map(component=>component/len);
        for(const index of [polygon[0],polygon[i],polygon[i+1]]){
          const field=mesh.field?.[index];
          const tint=field?[field[0]/assembly.limit,field[1],0]:colour;
          raw.push(...mesh.vertices[index],...(smooth?normals[index]:normal),...tint,finish);
        }
      }
    }
  }
  return {vertices:new Float32Array(raw),bounds};
}
function aircraftRaster(onContextChange=()=>{}){
  const surface=document.createElement('canvas');
  let gl=surface.getContext('webgl',{alpha:true,depth:true,antialias:true,premultipliedAlpha:false});
  let triangles,hardware=null,software=null;
  if(gl){
    try{hardware=gpu(gl);}catch(e){console.warn('Using software depth renderer',e);gl=null;}
  }
  function fallback(){
    if(!software)software=document.createElement('canvas');
    return software;
  }
  surface.addEventListener('webglcontextlost',e=>{e.preventDefault();hardware=null;onContextChange();});
  surface.addEventListener('webglcontextrestored',()=>{try{hardware=gpu(gl);if(triangles)hardware.upload(triangles);}catch{hardware=null;}onContextChange();});
  return {
    get accelerated(){return !!hardware;},
    update(data){triangles=data;hardware?.upload(data);},
    render(w,h,cam){
      if(hardware&&!gl.isContextLost()){
        if(surface.width!==w||surface.height!==h){surface.width=w;surface.height=h;}
        hardware.paint(w,h,cam);return surface;
      }
      const output=fallback();if(output.width!==w||output.height!==h){output.width=w;output.height=h;}
      softwareDepth(output,triangles.vertices,cam);return output;
    }
  };
  function gpu(gl){
    function program(vs,fs){
      function shader(type,src){
        const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
        if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;
      }
      const p=gl.createProgram(),v=shader(gl.VERTEX_SHADER,vs),f=shader(gl.FRAGMENT_SHADER,fs);
      gl.attachShader(p,v);gl.attachShader(p,f);gl.bindAttribLocation(p,0,'pos');gl.bindAttribLocation(p,1,'normal');gl.bindAttribLocation(p,2,'tint');
      gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);
      if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;
    }
    const lit=program(`
      attribute vec3 pos,normal;attribute vec4 tint;
      uniform mat4 camera,sun;varying vec3 point,norm;varying vec4 paint,shadow;
      void main(){point=pos;norm=normal;paint=tint;shadow=sun*vec4(pos,1.);gl_Position=camera*vec4(pos,1.);}
    `,`precision highp float;
      uniform sampler2D shadowMap;uniform vec3 eye,light;uniform float texel,ground;
      varying vec3 point,norm;varying vec4 paint,shadow;
      void main(){
        if(paint.a<-.5){
          float u=clamp(abs(paint.r*paint.g),0.,1.)*4.;
          vec3 c=${stressRGB.map(rgb=>'vec3('+rgb.map(v=>(v/255).toFixed(7)).join(',')+')').reduce((acc,c,i)=>'mix('+acc+','+c+',clamp(u-'+(i-1)+'.0,0.,1.))')};
          gl_FragColor=vec4(c,1.);return;
        }
        vec3 n=normalize(norm);if(dot(n,eye)<0.)n=-n;
        vec3 uv=shadow.xyz*.5+.5;float shade=0.;
        if(uv.x>0.&&uv.x<1.&&uv.y>0.&&uv.y<1.){
          float bias=.0012+.001*(1.-abs(dot(n,light)));
          for(int x=-1;x<=1;x++){for(int y=-1;y<=1;y++){
            vec4 z=texture2D(shadowMap,uv.xy+vec2(float(x),float(y))*texel*1.25);
            shade+=step(z.r+z.g/255.+bias,uv.z)/9.;
          }}
        }
        if(ground>.5){gl_FragColor=vec4(.12,.18,.17,shade*.18);return;}
        float key=max(dot(n,light),0.),sky=.5+.5*n.z;
        float lightness=.58+.18*sky+.38*key*(1.-shade*.7)+.09*max(dot(n,normalize(vec3(.7,-.4,.6))),0.);
        vec3 col=paint.rgb;
        if(paint.a>.5&&paint.a<2.5){
          float weave=cos((point.x+point.y)*4.)*cos((point.x-point.y)*3.2);
          col*=1.+weave*.038;
        }
        float gloss=paint.a>2.5?.38:.065;
        float spec=pow(max(dot(n,normalize(light+eye)),0.),paint.a>2.5?38.:20.)*gloss;
        gl_FragColor=vec4(col*lightness+vec3(spec*(1.-shade*.75)),1.);
      }`);
    const shadowProgram=program('attribute vec3 pos;uniform mat4 sun;void main(){gl_Position=sun*vec4(pos,1.);}',
      'precision highp float;void main(){float z=gl_FragCoord.z;gl_FragColor=vec4(floor(z*255.)/255.,fract(z*255.),0.,1.);}');
    const buffer=gl.createBuffer(),floor=gl.createBuffer(),size=Math.min(1536,gl.getParameter(gl.MAX_TEXTURE_SIZE));
    const framebuffer=gl.createFramebuffer(),tex=gl.createTexture(),depth=gl.createRenderbuffer();
    gl.bindTexture(gl.TEXTURE_2D,tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    for(const key of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,key,gl.NEAREST);
    for(const key of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,key,gl.CLAMP_TO_EDGE);
    gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
    gl.bindRenderbuffer(gl.RENDERBUFFER,depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,size,size);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,depth);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Shadow buffer unavailable');
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    const sunDir=[-.424264,.565685,.707107],sunX=[.8,.6,0],sunY=[.424264,-.565685,.707107];
    const uni=(p,k)=>gl.getUniformLocation(p,k);
    const uniforms=Object.fromEntries(['camera','sun','eye','light','texel','ground','shadowMap'].map(k=>[k,uni(lit,k)]));
    const lightMatrix=uni(shadowProgram,'sun');
    let count=0,sun;
    function attributes(buf,all){
      gl.bindBuffer(gl.ARRAY_BUFFER,buf);
      gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,40,0);
      for(const [i,n,off] of [[1,3,12],[2,4,24]]){
        if(all){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,40,off);}else gl.disableVertexAttribArray(i);
      }
    }
    return {
      upload(data){
        const v=data.vertices;count=v.length/10;
        gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,v,gl.STATIC_DRAW);
        const mid=data.bounds.max.map((m,i)=>(m+data.bounds.min[i])/2),extent=Math.max(2,Math.hypot(...data.bounds.max.map((m,i)=>m-data.bounds.min[i]))*.60);
        sun=projection(sunX,sunY,sunDir,mid,1/extent,1/extent,1/extent,0,0);
        gl.bindFramebuffer(gl.FRAMEBUFFER,framebuffer);gl.viewport(0,0,size,size);
        gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);
        gl.useProgram(shadowProgram);gl.uniformMatrix4fv(lightMatrix,false,sun);attributes(buffer,false);gl.drawArrays(gl.TRIANGLES,0,count);
        gl.bindFramebuffer(gl.FRAMEBUFFER,null);
        const z=data.bounds.min[2]-.7,e=extent*3,f=[];
        for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]])f.push(mid[0]+x*e,mid[1]+y*e,z,0,0,1,1,1,1,0);
        gl.bindBuffer(gl.ARRAY_BUFFER,floor);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(f),gl.STATIC_DRAW);
      },
      paint(w,h,cam){
        gl.viewport(0,0,w,h);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);
        gl.useProgram(lit);gl.uniformMatrix4fv(uniforms.camera,false,cam.matrix);gl.uniformMatrix4fv(uniforms.sun,false,sun);
        gl.uniform3fv(uniforms.eye,cam.eye);gl.uniform3fv(uniforms.light,sunDir);gl.uniform1f(uniforms.texel,1/size);
        gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(uniforms.shadowMap,0);
        if(cam.eye[2]>.03){attributes(floor,true);gl.uniform1f(uniforms.ground,1);gl.drawArrays(gl.TRIANGLES,0,6);}
        attributes(buffer,true);gl.uniform1f(uniforms.ground,0);gl.drawArrays(gl.TRIANGLES,0,count);
      }
    };
  }
}
function projection(right,up,eye,center,sx,sy,sz,ox,oy){
  const dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  return new Float32Array([right[0]*sx,up[0]*sy,-eye[0]*sz,0,right[1]*sx,up[1]*sy,-eye[1]*sz,0,
    right[2]*sx,up[2]*sy,-eye[2]*sz,0,ox-dot(right,center)*sx,oy-dot(up,center)*sy,dot(eye,center)*sz,1]);
}
function softwareDepth(canvas,vertices,cam){
  const w=canvas.width,h=canvas.height,ctx=canvas.getContext('2d'),im=ctx.createImageData(w,h),out=im.data;
  const depth=new Float32Array(w*h);depth.fill(Infinity);
  const m=cam.matrix,pts=new Float64Array(9);
  for(let i=0;i<vertices.length;i+=30){
    for(let j=0;j<3;j++){
      const k=i+j*10,x=vertices[k],y=vertices[k+1],z=vertices[k+2];
      pts[j*3]=(1+x*m[0]+y*m[4]+z*m[8]+m[12])*w*.5;
      pts[j*3+1]=(1-x*m[1]-y*m[5]-z*m[9]-m[13])*h*.5;pts[j*3+2]=x*m[2]+y*m[6]+z*m[10]+m[14];
    }
    const [x,y,z,bx,by,bz,cx,cy,cz]=pts,dx=bx-x,dy=by-y,ex=cx-x,ey=cy-y,area=dx*ey-dy*ex;
    if(Math.abs(area)<.00001)continue;
    const x0=Math.max(0,Math.ceil(Math.min(x,bx,cx)-.5)),x1=Math.min(w-1,Math.floor(Math.max(x,bx,cx)-.5));
    const y0=Math.max(0,Math.ceil(Math.min(y,by,cy)-.5)),y1=Math.min(h-1,Math.floor(Math.max(y,by,cy)-.5));
    let nx=vertices[i+3],ny=vertices[i+4],nz=vertices[i+5];if(nx*cam.eye[0]+ny*cam.eye[1]+nz*cam.eye[2]<0){nx=-nx;ny=-ny;nz=-nz;}
    const shade=255*(.64+.13*nz+.36*Math.max(0,-.42*nx+.57*ny+.71*nz)),r=vertices[i+6]*shade,g=vertices[i+7]*shade,b=vertices[i+8]*shade;
    for(let py=y0;py<=y1;py++)for(let px=x0;px<=x1;px++){
      const u=((px+.5-x)*ey-(py+.5-y)*ex)/area,v=(dx*(py+.5-y)-dy*(px+.5-x))/area;
      if(u<0||v<0||u+v>1)continue;
      const index=py*w+px,d=z+u*(bz-z)+v*(cz-z);if(d>=depth[index])continue;
      depth[index]=d;const p=index*4;
      if(vertices[i+9]<0){
        const moment=(1-u-v)*vertices[i+6]+u*vertices[i+16]+v*vertices[i+26];
        const height=(1-u-v)*vertices[i+7]+u*vertices[i+17]+v*vertices[i+27];
        const t=Math.min(1,Math.abs(moment*height))*4,k=Math.min(3,Math.floor(t)),f=t-k;
        for(let j=0;j<3;j++)out[p+j]=stressRGB[k][j]*(1-f)+stressRGB[k+1][j]*f;
      }else{out[p]=r;out[p+1]=g;out[p+2]=b;}
      out[p+3]=255;
    }
  }
  ctx.putImageData(im,0,0);
}
