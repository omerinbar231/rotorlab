'use strict';
function aircraftPreview(canvas,onOrbit){
  const ctx=canvas.getContext('2d'),pointers=new Map();
  let build,assembly,data,raster,pending=false,dirty=true,zoom=1,yaw=.57,pitch=.52,panX=0,panY=0;
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
  function schedule(){
    if(pending)return;pending=true;
    requestAnimationFrame(()=>{pending=false;draw();});
  }
  function draw(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!build||!w||!h)return;
    if(!raster)raster=aircraftRaster(schedule);
    if(dirty){assembly=aircraftAssembly(build);data=aircraftTriangles(assembly,build.focus);raster.update(data);dirty=false;}
    const dpr=raster.accelerated?Math.min(2,Math.max(1.5,devicePixelRatio||1)):Math.min(1.5,devicePixelRatio||1);
    const pw=Math.round(w*dpr),ph=Math.round(h*dpr);
    if(canvas.width!==pw||canvas.height!==ph){canvas.width=pw;canvas.height=ph;}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    const ca=Math.cos(yaw),sa=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const right=[ca,-sa,0],up=[-sa*sp,-ca*sp,cp],eye=[sa*cp,ca*cp,sp];
    let lo=Infinity,hi=-Infinity,bot=Infinity,top=-Infinity;
    for(const m of assembly.meshes)for(const p of m.vertices){
      const x=dot(p,right),y=dot(p,up);lo=Math.min(lo,x);hi=Math.max(hi,x);bot=Math.min(bot,y);top=Math.max(top,y);
    }
    const dim=data.bounds.max.map((v,i)=>v-data.bounds.min[i]),radius=Math.max(2,Math.hypot(...dim));
    const mid=data.bounds.max.map((v,i)=>(v+data.bounds.min[i])/2);
    const scale=Math.min(w*.88/Math.max(hi-lo,1),Math.max(55,h-112)*.92/Math.max(top-bot,1))*zoom;
    const cx=w/2-(hi+lo)*scale/2+panX,cy=h/2+5+(top+bot)*scale/2+panY;
    const project=p=>[cx+dot(p,right)*scale,cy-dot(p,up)*scale];
    const matrix=projection(right,up,eye,mid,scale*2/w,scale*2/h,1/radius,
      (cx+dot(mid,right)*scale)*2/w-1,1-(cy-dot(mid,up)*scale)*2/h);
    function path(points,colour,width=1){
      ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.strokeStyle=colour;ctx.lineWidth=width;ctx.stroke();
    }
    if(sp>.04){
      const plane=data.bounds.min[2]-1,mag=10**Math.floor(Math.log10(Math.max(build.span,10)/8));
      const step=mag*(build.span/mag>45?5:2),extent=step*22;
      for(let i=-22;i<=22;i++){
        const colour=i%5?'#92aba421':'#8ca69f39';
        path([project([i*step,-extent,plane]),project([i*step,extent,plane])],colour,.75);
        path([project([-extent,i*step,plane]),project([extent,i*step,plane])],colour,.75);
      }
      const [x,y]=project([mid[0],mid[1],plane]),r=Math.max(4,build.span*scale*.54);
      ctx.save();ctx.translate(x,y);ctx.scale(1,Math.max(.06,sp));
      const shadow=ctx.createRadialGradient(0,0,0,0,0,r);shadow.addColorStop(0,'#28403730');shadow.addColorStop(1,'#28403700');
      ctx.fillStyle=shadow;ctx.fillRect(-r,-r,r*2,r*2);ctx.restore();
    }
    ctx.drawImage(raster.render(pw,ph,{matrix,eye}),0,0,w,h);
    if(build.study&&!build.stress&&!build.response.error){
      const {member,L,EI}=build.response,z=assembly.geometry.height/2;
      for(const m of build.response.beams.filter(v=>v.index===member.index)){
        const curve=Array.from({length:25},(_,j)=>{
          const t=j/24,x=t*m.length,d=beamDisplacement(m,x,EI);
          return project([m.root[0]+(m.tip[0]-m.root[0])*t,m.root[1]+(m.tip[1]-m.root[1])*t,z+build.amplification*d]);
        });
        path(curve,'#be581c',2.8);const [x,y]=curve[0];ctx.fillStyle='#6a391f';ctx.fillRect(x-3,y-3,6,6);
      }
      const a=project([...member.tip,z]),e=project([...member.tip,z+L*.24]);
      path([a,e],'#147e75',3);if(Math.abs(e[1]-a[1])>4)path([[e[0]-4,e[1]+5],e,[e[0]+4,e[1]+5]],'#147e75',2);
    }
    if(build.stress&&!build.response.error){
      const beam=build.response.member,t=build.probe,z=assembly.geometry.height;
      for(const [x,y] of assembly.geometry.axes){
        const a=project([x,y,z+2]),e=project([x,y,z+2+build.span*.063]);
        if(a[1]-e[1]>5){
          path([a,e],'#116d7a',2);path([[e[0]-3.5,e[1]+5],e,[e[0]+3.5,e[1]+5]],'#116d7a',2);
        }else{
          ctx.beginPath();ctx.arc(...a,4,0,2*Math.PI);ctx.strokeStyle='#116d7a';ctx.stroke();
          ctx.fillStyle='#116d7a';ctx.fillRect(a[0]-1,a[1]-1,2,2);
        }
      }
      const [px,py]=project([beam.root[0]+(beam.tip[0]-beam.root[0])*t,beam.root[1]+(beam.tip[1]-beam.root[1])*t,z]);
      ctx.beginPath();ctx.arc(px,py,4,0,Math.PI*2);ctx.fillStyle='#203540';ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke();
    }
    if(build.focus&&assembly.pins[build.focus]){
      const [x,y]=project(assembly.pins[build.focus]);ctx.font='600 12px system-ui';
      const width=ctx.measureText(build.focus).width+12,tx=Math.max(3,Math.min(w-width-3,x+25)),ty=Math.max(38,Math.min(h-32,y-26));
      path([[x,y],[tx+4,ty]],'#31776e',1.2);ctx.fillStyle='#f6fbf8';ctx.fillRect(tx,ty-10,width,20);
      ctx.fillStyle='#25594e';ctx.fillText(build.focus,tx+6,ty+4);
    }
  }
  function rotate(dx,dy){yaw+=dx;pitch=Math.max(-Math.PI/2,Math.min(Math.PI/2,pitch+dy));onOrbit();schedule();}
  function magnify(f){zoom=Math.max(.35,Math.min(5,zoom*f));schedule();}
  function fit(){zoom=1;panX=0;panY=0;schedule();}
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY]);};
  canvas.onpointermove=e=>{
    const last=pointers.get(e.pointerId);if(!last)return;
    const pos=[e.clientX,e.clientY],dx=pos[0]-last[0],dy=pos[1]-last[1];pointers.set(e.pointerId,pos);
    const other=[...pointers].find(([id])=>id!==e.pointerId)?.[1];
    if(other){
      const before=Math.hypot(last[0]-other[0],last[1]-other[1]),after=Math.hypot(pos[0]-other[0],pos[1]-other[1]);
      if(before>2&&after>2)magnify(after/before);panX+=dx/2;panY+=dy/2;schedule();
    }else if(e.shiftKey||(e.buttons&4)){panX+=dx;panY+=dy;schedule();}
    else rotate(dx*.009,dy*.008);
  };
  canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>pointers.delete(e.pointerId);
  canvas.onwheel=e=>{e.preventDefault();magnify(Math.exp(-Math.max(-240,Math.min(240,e.deltaY))*.0015));};
  canvas.ondblclick=fit;
  canvas.onkeydown=e=>{
    const keys={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]};
    if(keys[e.key]){e.preventDefault();rotate(...keys[e.key]);}
    if(e.key==='+'||e.key==='=')magnify(1.15);if(e.key==='-')magnify(1/1.15);
  };
  new ResizeObserver(schedule).observe(canvas);
  return {update(b){build=b;dirty=true;schedule();},magnify,fit,
    camera(name){[yaw,pitch]=name==='Top'?[0,Math.PI/2]:name==='Front'?[Math.PI/2,0]:[.57,.52];fit();}};
}
