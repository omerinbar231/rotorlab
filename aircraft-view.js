// Geometry is expressed in millimetres, then projected into an orthographic camera.
function aircraftPreview(canvas, onOrbit) {
  const ctx=canvas.getContext('2d'), tau=2*Math.PI;
  let build, zoom=1, yaw=-.53, pitch=.64, viewSize=0, drag=null, pending=false;
  let framing=null;
  function schedule(){
    if(pending)return;
    pending=true;
    requestAnimationFrame(()=>{pending=false;draw();});
  }
  function draw(){
    if(!build)return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const dpr=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const {span,count,diam,layout,deck,breadth,arm,thickness,gear,blades,parts,focus}=build;
    const ca=Math.cos(yaw),sa=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch);
    const geometry=frameGeometry(build),axes=geometry.axes;
    const fixedParts=['Motor','ESC','Landing gear'];
    const stack=Object.entries(parts).filter(([c])=>!fixedParts.includes(c));
    let tier=0;
    const lift={};
    if(build.exploded){
      for(const [c,p] of stack){
        lift[c]=tier+p.size[2]+span*.055;
        tier=lift[c];
      }
    }
    if(!viewSize){
      const bodyExtent=Math.max(...Object.values(parts).map(p=>Math.hypot(...p.size)+2*Math.hypot(...p.offset)));
      viewSize=Math.max(span+diam,deck,breadth,gear*2,bodyExtent,tier*1.5);
    }
    const fitNeeded=!framing||framing.w!==w||framing.h!==h;
    const scale=(framing?.scale||1)*zoom;
    const cx=w/2-(framing?.x||0)*scale,cy=h/2+5-(framing?.y||0)*scale;
    function project([x,y,z]){
      const depth=sa*x+ca*y;
      return [cx+scale*(ca*x-sa*y),cy+scale*(depth*sp-z*cp),depth*cp+z*sp];
    }
    function path(points, close=true) {
      ctx.beginPath();
      points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
      if (close) ctx.closePath();
    }
    function line(a,b,color,width) {
      path([project(a),project(b)],false); ctx.strokeStyle=color; ctx.lineWidth=width; ctx.stroke();
    }
    const faces=[];
    function face(points, color, bias=0) {
      const p=points.map(project);
      faces.push({p,color,depth:p.reduce((s,v)=>s+v[2],0)/p.length+bias});
    }
    function prism(points,z0,z1,top,light,dark) {
      const layer=z=>points.map(([x,y])=>[x,y,z]);
      if (pitch < 0) face(layer(z0),dark);
      points.forEach(([x,y],i)=>{
        const [u,v]=points[(i+1)%points.length];
        const facing=(v-y)*sa-(u-x)*ca;
        if (facing<=0) return;
        face([[x,y,z0],[u,v,z0],[u,v,z1],[x,y,z1]],v-y>0?light:dark);
      });
      if(pitch>=0)face(layer(z1),top,.04);
    }
    function plate(x,y,l,b,cut,z0,z1,colors) {
      const a=l/2,d=b/2,k=Math.min(cut,a,d);
      const pts=[[-a+k,-d],[a-k,-d],[a,-d+k],[a,d-k],[a-k,d],[-a+k,d],[-a,d-k],[-a,-d+k]];
      prism(pts.map(([u,v])=>[x+u,y+v]),z0,z1,...colors);
    }
    function circle(x,y,r,z0,z1,colors,n=24) {
      const pts=Array.from({length:n},(_,i)=>[x+r*Math.cos(i*tau/n),y+r*Math.sin(i*tau/n)]);
      prism(pts,z0,z1,...colors);
    }
    function beam(x,y,u,v,width,z0,z1,colors) {
      const length=Math.hypot(u-x,v-y), nx=-(v-y)/length*width/2, ny=(u-x)/length*width/2;
      prism([[x-nx,y-ny],[u-nx,v-ny],[u+nx,v+ny],[x+nx,y+ny]],z0,z1,...colors);
    }

    const gridStep=10**Math.floor(Math.log10(viewSize/8));
    const step=gridStep*(viewSize/gridStep>50?5:2), extent=step*32;
    const ground=-gear-4;
    for(let i=-32;i<=32;i++){
      const c=i%5?'#a7b9b435':'#94aba953';
      line([i*step,-extent,ground],[i*step,extent,ground],c,.8);
      line([-extent,i*step,ground],[extent,i*step,ground],c,.8);
    }
    const [sx,sy]=project([0,0,ground]),radius=(span+diam)*scale*.48;
    ctx.save();ctx.translate(sx,sy);ctx.scale(1,Math.max(.12,sp));
    const shadow=ctx.createRadialGradient(0,0,0,0,0,radius);
    shadow.addColorStop(0,'#263a3747');shadow.addColorStop(1,'#263a3700');
    ctx.fillStyle=shadow;ctx.fillRect(-radius,-radius,radius*2,radius*2);ctx.restore();
    const carbon=['#425156','#2c393b','#1d2a2e'],metal=['#b3c1ba','#81968d','#566862'];
    const black=['#293637','#202e31','#132024'],gold=['#e0b858','#b8913d','#92702c'];
    const teal=['#4d8e82','#33786d','#22564f'],copper=['#bc8557','#a4754d','#835b3d'];
    const frame=({'Aluminium':metal,'Nylon':['#ccddd3','#a3b9ac','#71897f']})[build.material]||carbon;
    const accent=['#56b8aa','#3a9485','#28796e'];
    const tint=(category,normal)=>focus===category?accent:normal;
    const chassis=tint('Frame',frame), top=geometry.top;
    const finishes={frame:chassis,metal,frontRail:['#bc5946','#9d4738','#783b30'],backRail:['#ccd5cc','#a2b3a6','#829387'],guard:['#71ada0','#509182','#367364'],joint:['#718783','#526762','#394d4b']};
    for(const mesh of frameMeshes(build,geometry)){
      for(const side of mesh.faces){
        const points=side.map(i=>mesh.vertices[i]),p=points.map(project);
        const area=p.reduce((sum,[x,y],i)=>{const [u,v]=p[(i+1)%p.length];return sum+x*v-y*u;},0);
        if(area<=0)continue;
        const z=points[0][2],flat=points.every(v=>Math.abs(v[2]-z)<.0001);
        face(points,finishes[mesh.material][flat?0:points[1][1]>points[0][1]?1:2]);
      }
    }
    const leg=parts['Landing gear'];
    for(const sign of build.study||build.buildType==='utility'?[]:[-1,1]){
      const length=leg?leg.size[0]:deck*.83, y=sign*breadth*.43;
      const height=leg?leg.size[2]:gear, width=leg?leg.size[1]:Math.max(3,arm*.25);
      if(height>0){
        for(const end of [-1,1])circle(end*length*.38,y,width*.34,-height,0,tint('Landing gear',metal),10);
        plate(0,y,length,width,width*.4,-height-width*.4,-height,tint('Landing gear',black));
      }
    }
    for(const [i,[x,y]] of axes.entries()){
      if(build.study)continue;
      const [md,,mh]=parts.Motor.size,r=md/2,z=geometry.seat;
      circle(x,y,r,z,z+mh*.2,tint('Motor',metal));
      circle(x,y,r*.91,z+mh*.2,z+mh*.45,copper);
      circle(x,y,r,z+mh*.45,z+mh*.89,tint('Motor',black));
      circle(x,y,r*.79,z+mh*.89,z+mh,tint('Motor',metal));
      const esc=parts.ESC, [l,b,eh]=esc.size,dir=Math.atan2(y,x);
      const ex=x*.57,ey=y*.57,dx=Math.cos(dir)*l/2,dy=Math.sin(dir)*l/2;
      beam(ex-dx,ey-dy,ex+dx,ey+dy,b,z,z+eh,tint('ESC',teal));
      const bladeZ=z+mh,bladeR=diam/2, bladeH=Math.max(1,diam*.011);
      for(let n=0;n<blades;n++){
        const a=tau*n/blades+i*.83+.24,c=Math.cos(a),s=Math.sin(a);
        const place=([u,v])=>[x+(u*c-v*s)*bladeR,y+(u*s+v*c)*bladeR];
        const outline=[[.025,-.028],[.39,-.105],[.73,-.094],[.99,-.014],[.995,.06],[.90,.103],[.52,.105],[.20,.047],[.025,.028]];
        prism(outline.map(place),bladeZ,bladeZ+bladeH,...tint('Propeller',black));
        face([[.81,-.062],[.86,-.047],[.82,.106],[.77,.106]].map(p=>[...place(p),bladeZ+bladeH+.1]),'#a2bdb1',.1);
      }
      circle(x,y,r*.32,bladeZ+bladeH,bladeZ+bladeH+2,metal,12);
    }
    const positions={'Battery':[-deck*.16,0,top],'Flight controller':[deck*.25,0,thickness],
      'Payload':[deck*.36,0,0],'GNSS':[deck*.35,0,top+10],'Receiver':[0,breadth*.36,top],
      'Sensor':[deck*.48,0,top],'Antenna':[-deck*.45,0,top],'Mount':[deck*.39,0,0],
      'Companion computer':[0,0,thickness],'Video transmitter':[-deck*.32,0,thickness],
      'Voltage regulator':[0,-breadth*.37,thickness],'Telemetry':[0,breadth*.38,top],
      'Power distribution':[0,0,0],'Connector':[-deck*.48,0,top],'Accessory':[0,-breadth*.4,top]};
    let pin;
    const [rx,ry]=axes[0];
    if(focus==='Motor')pin=project([rx,ry,thickness+parts.Motor.size[2]]);
    if(focus==='Propeller')pin=project([rx+.24*diam,ry+.06*diam,thickness+parts.Motor.size[2]]);
    if(focus==='ESC')pin=project([rx*.57,ry*.57,thickness+parts.ESC.size[2]]);
    if(focus==='Frame')pin=project([deck*.32,breadth*.45,top]);
    if(focus==='Landing gear' && leg)pin=project([0,breadth*.43,-leg.size[2]]);
    for(const [category,base] of Object.entries(positions)){
      const p=parts[category];if(!p||build.study)continue;
      const [l,b,hp]=p.size,[ox,oy,oz]=p.offset;
      const x=base[0]+ox,y=base[1]+oy,z=base[2]+oz+(lift[category]||0)-(category==='Payload'||category==='Mount'?hp:0);
      const colors=tint(category,category==='Battery'?gold:category==='Payload'?metal:teal);
      plate(x,y,l,b,Math.min(l,b)*.09,z,z+hp,colors);
      if(category==='Battery'){
        for(const end of [-1,1])plate(x+end*l*.27,y,l*.065,b+.6,1,z,z+hp+.65,black);
        plate(x,y,l*.29,b*.56,1,z+hp,z+hp+.45,metal);
      }else if(category==='Payload'){
        const side=Math.min(l*.33,b*.52,hp*.68);
        plate(x+l*.5,y,side*.13,side,1,z+hp*.18,z+hp*.18+side,black);
      }else{
        plate(x,y,l*.33,b*.40,1,z+hp*.94,z+hp+.3,black);
      }
      if(category===focus)pin=project([x,y,z+hp]);
    }
    if(fitNeeded){
      const vertices=faces.flatMap(f=>f.p);
      const xs=vertices.map(p=>(p[0]-cx)/scale),ys=vertices.map(p=>(p[1]-cy)/scale);
      const left=Math.min(...xs),right=Math.max(...xs),topY=Math.min(...ys),bottom=Math.max(...ys);
      framing={w,h,x:(right+left)/2,y:(bottom+topY)/2,scale:Math.min(w*.85/(right-left),Math.max(60,h-116)*.93/(bottom-topY))};
      draw();return;
    }
    faces.sort((a,b)=>a.depth-b.depth);
    for(const f of faces){path(f.p);ctx.fillStyle=f.color;ctx.fill();ctx.strokeStyle=f.color;ctx.lineWidth=.45;ctx.stroke();}
    if(build.study && !build.response.error){
      const {member,L,force,inertia,delta}=build.response;
      const gain=build.amplification;
      const z=geometry.height/2;
      for(const m of geometry.members.filter(v=>v.index===member.index)){
        const curve=Array.from({length:25},(_,j)=>{
          const t=j/24,x=t*m.length,deflection=force*x*x*(3*m.length-x)/(6*build.modulus*1000*inertia);
          return project([m.root[0]+(m.tip[0]-m.root[0])*t,m.root[1]+(m.tip[1]-m.root[1])*t,z+gain*deflection]);
        });
        ctx.strokeStyle='#bc5916';ctx.lineWidth=2.7;path(curve,false);ctx.stroke();
        const p=project([...m.root,z]);ctx.fillStyle='#693a20';ctx.fillRect(p[0]-3,p[1]-3,6,6);
      }
      const start=project([...member.tip,z]),end=project([...member.tip,z+L*.24]);
      ctx.strokeStyle='#127b76';ctx.fillStyle='#127b76';ctx.lineWidth=2.8;
      path([start,end],false);ctx.stroke();
      if(Math.hypot(start[0]-end[0],start[1]-end[1])>5){
        path([[end[0],end[1]-3],[end[0]-5,end[1]+6],[end[0]+5,end[1]+6]]);ctx.fill();
      }else{ctx.beginPath();ctx.arc(end[0],end[1],4,0,tau);ctx.fill();}
    }
    if(pin && pin[0]>20 && pin[0]<w-20 && pin[1]>35 && pin[1]<h-25){
      const [x,y]=pin,end=Math.min(w-68,x+32);
      ctx.strokeStyle='#176b61';ctx.lineWidth=1.4;path([[x,y],[end,y-26],[end+12,y-26]],false);ctx.stroke();
      ctx.fillStyle='#f5faf5';ctx.font='600 12px system-ui';
      const labelX=Math.min(w-ctx.measureText(focus).width-9,end+12);
      ctx.fillRect(labelX-3,y-36,ctx.measureText(focus).width+6,18);
      ctx.fillStyle='#215d54';ctx.fillText(focus,labelX,y-23);
    }
  }
  function rotate(dx,dy){yaw+=dx;pitch=Math.max(-Math.PI/2,Math.min(Math.PI/2,pitch+dy));onOrbit();schedule();}
  function magnify(factor){zoom=Math.max(.55,Math.min(2.4,zoom*factor));schedule();}
  canvas.onpointerdown=e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);};
  canvas.onpointermove=e=>{if(!drag)return;rotate((e.clientX-drag[0])*.009,(e.clientY-drag[1])*.008);drag=[e.clientX,e.clientY];};
  canvas.onlostpointercapture=()=>{drag=null;};
  canvas.onwheel=e=>{e.preventDefault();magnify(e.deltaY>0?.91:1.1);};
  canvas.onkeydown=e=>{
    const keys={ArrowLeft:[-.12,0],ArrowRight:[.12,0],ArrowUp:[0,.12],ArrowDown:[0,-.12]};
    if(keys[e.key]){e.preventDefault();rotate(...keys[e.key]);}
    if(e.key==='+'||e.key==='=')magnify(1.15);
    if(e.key==='-')magnify(1/1.15);
  };
  new ResizeObserver(schedule).observe(canvas);
  return {
    update(value){build=value;schedule();},magnify,
    camera(name){[yaw,pitch]=name==='Top'?[0,Math.PI/2]:name==='Front'?[Math.PI/2,0]:[-.53,.64];framing=null;schedule();},
    fit(){zoom=1;viewSize=0;framing=null;schedule();}
  };
}
