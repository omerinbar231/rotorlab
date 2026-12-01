'use strict';
// Mesh colours are shared by the interactive view and the assembly review.
const aircraftFinishes={
  frame:'#39444a',aluminium:'#acb6bb',nylon:'#c4cfca',joint:'#394647',metal:'#aab7be',socket:'#171e22',
  guard:'#5eada0',frontRail:'#c15545',backRail:'#d8dfd9',pack:'#d8a93f',packEnd:'#9b772a',
  strap:'#273136',weave:'#485457',label:'#e4e5d9',ink:'#445457',bell:'#353e47',spoke:'#54626b',
  copper:'#ba713c',prop:'#40545c',tip:'#b0c5bb',pcb:'#246152',pad:'#d5b765',chip:'#263033',
  ceramic:'#c7b391',plug:'#d9a13b',positive:'#b14537',wire:'#333c41',glass:'#25687d',lens:'#132b35',soft:'#454e50'
};
function aircraftAssembly(b){
  const g=frameGeometry(b),meshes=frameMeshes(b,g),pins={},mounts={};
  const tau=2*Math.PI;
  let role='Frame',shift=0;
  for(const m of meshes){
    m.role=/Landing/.test(m.name)?'Landing gear':'Frame';
    if(m.material==='frame')m.material=({'Aluminium':'aluminium',Nylon:'nylon'})[b.material]||'frame';
  }
  function mesh(name,material,vertices,faces){
    meshes.push({role,name,material,vertices:shift?vertices.map(([x,y,z])=>[x,y,z+shift]):vertices,faces});
  }
  function loft(name,mat,rings,cap=true){
    const n=rings[0].length,faces=[];
    if(cap)faces.push(rings[0].map((_,i)=>n-1-i));
    for(let k=1;k<rings.length;k++)for(let i=0;i<n;i++){
      const j=(i+1)%n,a=(k-1)*n,d=k*n;faces.push([a+i,a+j,d+j,d+i]);
    }
    if(cap)faces.push(rings[0].map((_,i)=>(rings.length-1)*n+i));
    mesh(name,mat,rings.flat(),faces);
  }
  function box(name,mat,x,y,z,l,w,h,angle=0,round=1.4){
    const r=Math.min(round,l*.23,w*.23),bevel=Math.min(.65,r*.65,h*.22),c=Math.cos(angle),s=Math.sin(angle);
    const ring=(inset,level)=>{
      const pts=[];
      for(let k=0;k<4;k++){
        const sx=k===0||k===3?1:-1,sy=k<2?1:-1;
        for(let j=0;j<=3;j++){
          const a=(k+j/3)*Math.PI/2,u=sx*(l/2-r)+(r-inset)*Math.cos(a),v=sy*(w/2-r)+(r-inset)*Math.sin(a);
          pts.push([x+c*u-s*v,y+s*u+c*v,level]);
        }
      }
      return pts;
    };
    loft(name,mat,[ring(bevel,z),ring(0,z+bevel),ring(0,z+h-bevel),ring(bevel,z+h)]);
  }
  function lathe(name,mat,x,y,z,profile,n=32){
    loft(name,mat,profile.map(([r,h])=>Array.from({length:n},(_,i)=>[x+r*Math.cos(tau*i/n),y+r*Math.sin(tau*i/n),z+h])));
  }
  function rim(name,mat,x,y,z,profile,n=40){
    const ring=([r,h])=>Array.from({length:n},(_,i)=>[x+r*Math.cos(tau*i/n),y+r*Math.sin(tau*i/n),z+h]);
    loft(name,mat,[...profile,profile[0]].map(ring),false);
  }
  function rod(name,mat,a,d,r,n=10){
    const dx=d[0]-a[0],dy=d[1]-a[1],dz=d[2]-a[2],len=Math.hypot(dx,dy,dz);
    if(len<.001)return;
    const flat=Math.hypot(dx,dy),u=flat>1e-6?[-dy/flat,dx/flat,0]:[1,0,0];
    const v=[-dz*u[1]/len,dz*u[0]/len,(dx*u[1]-dy*u[0])/len];
    loft(name,mat,[a,d].map(p=>Array.from({length:n},(_,i)=>p.map((q,k)=>q+r*(u[k]*Math.cos(tau*i/n)+v[k]*Math.sin(tau*i/n))))));
  }
  function cable(name,mat,points,r){
    const [a,c,d,e]=points;let prev=a;
    for(let i=1;i<=8;i++){
      const t=i/8,v=1-t,next=a.map((n,k)=>v**3*n+3*v*v*t*c[k]+3*v*t*t*d[k]+t**3*e[k]);
      rod(name,mat,prev,next,r,6);prev=next;
    }
  }
  const top=g.top,compact=g.cage;
  const [bx,by,bh]=b.parts.Battery.size;
  const packX=Math.min(0,(compact?b.deck*.22:b.deck*.46)-bx/2);
  const batteryBase=[packX,0,top+.85];
  const nose=g.noseCamera;
  const payload=b.parts.Payload,loadZ=payload?-b.thickness-3-payload.size[2]:0;
  const rearEdge=Math.min(-b.deck*.5,packX+b.parts.Battery.offset[0]-bx/2);
  const positions={...g.bay,Battery:batteryBase,
    Payload:nose?[b.deck*.40,0,top+1]:[0,0,loadZ],
    GNSS:[rearEdge-(b.parts.GNSS?.size[0]||0)*.5-2,0,top+bh*.65+8],
    Antenna:[rearEdge-3,b.breadth*.44,top+2],
    Sensor:[b.deck*.45,0,-b.thickness-(b.parts.Sensor?.size[2]||0)-2],
    Mount:[b.deck*.12,0,loadZ-(b.parts.Mount?.size[2]||0)-2],
    Connector:[-b.deck*.45,-b.breadth*.36,top+2]};
  // Keep supplementary equipment on individual mounts. Offsets remain user-controlled.
  for(const [k,p] of Object.entries(positions)){
    const part=b.parts[k];if(!part)continue;
    positions[k]=p.map((v,i)=>v+part.offset[i]);
  }
  pins.Frame=[b.deck*.28,b.breadth*.38,top];
  if(b.study)return {meshes,pins,geometry:g,mounts};
  role='Landing gear';
  const legs=b.parts[role];
  if(b.buildType!=='utility'){
    const h=legs?.size[2]??b.gear,w=legs?.size[1]??Math.max(2.5,Math.min(6,b.arm*.28)),l=legs?.size[0]??b.deck*.81;
    if(h>0)for(const s of [-1,1]){
      const y=b.breadth*.35*s;
      for(const end of [-1,1])rod('Landing leg','joint',[end*l*.31,y,-b.thickness],[end*l*.39,y*1.18,-h-b.thickness],w*.42);
      rod('Skid runner','soft',[-l/2,y*1.18,-h-b.thickness],[l/2,y*1.18,-h-b.thickness],w*.52,16);
    }
  }
  pins[role]=[0,b.breadth*.41,-(legs?.size[2]??b.gear)];
  for(const [i,[x,y]] of g.axes.entries()){
    const [md,,mh]=b.parts.Motor.size,r=md/2,z=g.seat,dir=Math.atan2(y,x),c=Math.cos(dir),s=Math.sin(dir);
    const local=(u,v,h)=>[x+c*u-s*v,y+s*u+c*v,h];
    role='Motor';
    lathe('Motor mounting flange','metal',x,y,z,[[r*.72,0],[r*.91,mh*.07],[r*.87,mh*.18],[r*.66,mh*.21]]);
    lathe('Stator core','socket',x,y,z,[[r*.66,mh*.18],[r*.70,mh*.67]]);
    for(let j=0;j<12;j++){
      const a=j*tau/12,px=x+r*.68*Math.cos(a),py=y+r*.68*Math.sin(a);
      lathe('Copper winding','copper',px,py,z,[[r*.115,mh*.21],[r*.175,mh*.29],[r*.175,mh*.72],[r*.10,mh*.79]],12);
    }
    rim('Vented outrunner bell','bell',x,y,z,[[r*.93,mh*.46],[r,mh*.49],[r,mh*.81],[r*.94,mh*.86],[r*.81,mh*.86],[r*.86,mh*.48]]);
    for(let j=0;j<7;j++){
      const a=tau*j/7;
      box('Bell spoke','spoke',x+r*.49*Math.cos(a),y+r*.49*Math.sin(a),z+mh*.86,r*.83,r*.18,mh*.095,a+.21,r*.08);
    }
    lathe('Bearing boss','metal',x,y,z,[[r*.33,mh*.86],[r*.29,mh*.96],[r*.20,mh]],24);
    role='ESC';
    const [el,ew,eh]=b.parts.ESC.size;
    const root=g.members.find(m=>m.index===i).root;
    const reach=Math.hypot(x-root[0],y-root[1]);
    const station=Math.max(0,Math.min(reach*.50,Math.hypot(x,y)-r-el/2-2));
    const ex=x-c*station,ey=y-s*station;
    const mountWidth=Math.max(ew,b.family==='fork'?b.spread*station/(reach||1)+b.arm:b.family==='lattice'?b.railGap+b.arm:ew);
    box('ESC mounting saddle','soft',ex,ey,g.height,el*.78,mountWidth,1.1,dir);
    const ez=g.height+1.1;
    box('ESC heat shrink','chip',ex,ey,ez,el,ew,eh,dir,1.7);
    for(let j=0;j<5;j++)box('Cooling rib','spoke',ex+c*(j-2)*el*.10,ey+s*(j-2)*el*.10,ez+eh-.12,el*.052,ew*.69,.35,dir,.25);
    for(const side of [-1,1]){
      const ax=ex-c*el*.44-s*side,ay=ey-s*el*.44+c*side;
      const tail=[root[0]-s*side,root[1]+c*side,ez+1];
      cable('ESC supply lead',side>0?'positive':'wire',[[ax,ay,ez+1.6],[ax-c*7,ay-s*7,ez+3],
        [tail[0]+c*8,tail[1]+s*8,ez+1],tail],.65);
    }
    for(let j=-1;j<=1;j++){
      const start=[ex+c*el*.44-s*j*ew*.20,ey+s*el*.44+c*j*ew*.20,ez+eh*.48];
      cable('Motor phase lead','wire',[start,[start[0]+c*5,start[1]+s*5,start[2]+2],local(-r*1.3,j*2,z+mh*.13),local(-r*.62,j*1.6,z+mh*.16)],Math.min(.72,ew*.06));
    }
    role='Propeller';
    const hub=z+mh,br=b.diam/2,hand=i%2?1:-1;
    for(let blade=0;blade<b.blades;blade++){
      const a=blade*tau/b.blades+i*.73+.33,ca=Math.cos(a),sa=Math.sin(a);
      const stations=[[.025,.045,.02,25],[.12,.105,.03,24],[.32,.19,.07,19],[.56,.205,.105,14],[.79,.16,.12,10],[.95,.095,.13,7],[.998,.008,.12,5]];
      const rings=stations.map(([t,chord,sweep,twist])=>{
        const rad=t*br,ang=twist*Math.PI/180;
        return Array.from({length:12},(_,j)=>{
          const v=Math.cos(tau*j/12)*chord*.5,camber=(1-(v/(chord*.5))**2)*chord*.08;
          const tangent=hand*(sweep*.65+v*Math.cos(ang))*br;
          return [x+rad*ca-tangent*sa,y+rad*sa+tangent*ca,hub+1.8+br*(v*Math.sin(ang)+camber+Math.sin(tau*j/12)*chord*.065)];
        });
      });
      loft('Twisted propeller blade','prop',rings);
    }
    lathe('Propeller hub','prop',x,y,hub,[[r*.36,0],[r*.43,1],[r*.39,3],[r*.32,3.3]]);
    lathe('Prop locknut','metal',x,y,hub,[[r*.22,3.3],[r*.28,3.7],[r*.26,5],[r*.15,5.6]],6);
    if(i===0){pins.Motor=[x,y,z+mh*.6];pins.ESC=[ex,ey,ez+eh];pins.Propeller=[x,y,hub+4];}
  }
  const visible=Object.entries(positions).filter(([k])=>b.parts[k]);
  let stackTop=top+bh+10;
  for(const [category,pos] of visible){
    role=category;
    const [x,y,z]=pos,[l,w,h]=b.parts[role].size;
    shift=0;
    if(b.exploded){shift=stackTop-z;stackTop+=h+Math.min(30,b.span*.055);}
    mounts[role]={center:[x,y,z],size:[l,w,h]};
    pins[role]=[x,y,z+h+shift];
    if(role==='Battery'){
      box('Anti-slip pad','soft',x,y,z-.85,l*.87,w*.91,.85);
      box('Cell pack shrink wrap','pack',x,y,z,l,w,h,0,Math.min(4,w*.16));
      for(const end of [-1,1]){
        box('Folded end seal','packEnd',x+end*l*.484,y,z+h*.09,l*.032,w*.92,h*.81,0,1);
        const u=x+end*l*.27,sw=Math.min(9,l*.09);
        for(const side of [-1,1])box('Strap side','strap',u,y+side*(w/2+.28),z,sw,.8,h+.45);
        box('Woven battery strap','strap',u,y,z+h+.05,sw,w+1.4,.95,0,.55);
        for(let k=-2;k<=2;k++)box('Strap stitching','weave',u+k*sw*.16,y,z+h+1.02,.21,w*.87,.09);
        box('Strap keeper','metal',u,y+w*.29,z+h+1.05,sw+1.8,3.6,1.1);
        box('Keeper opening','strap',u,y+w*.29,z+h+2.15,sw-.6,1.55,.09);
      }
      box('Pack label','label',x,y,z+h+.03,l*.35,w*.69,.24);
      for(let j=0;j<4;j++)box('Label print','ink',x-l*.115+j*l*.04,y,z+h+.27,l*.018,w*(j===0?.42:.28),.07);
      if(!b.exploded){
        for(const side of [-1,1]){
          const zz=z+h*.30;
          cable('Battery pigtail',side>0?'positive':'wire',[[x-l*.47,y+side*2,zz],[x-l*.68,y+side*3,zz+5],[x-l*.64,y-w*.78,zz-1],[x-l*.42,y-w*.78+side*1.1,z+h*.13]],.95);
        }
        box('Pack power plug','plug',x-l*.37,y-w*.78,z+h*.13-2.4,8,5,5);
      }
    }else if(role==='Payload'){
      const forwardCamera=nose||b.parts.Payload.name?.match(/camera/i);
      box('Payload housing','bell',x-l*.07,y,z,l*.86,w,h,0,Math.min(3,h*.2));
      if(forwardCamera){
        const radius=Math.min(w,h)*.35;
        rod('Lens housing','socket',[x+l*.32,y,z+h*.54],[x+l*.49,y,z+h*.54],radius,28);
        rod('Optical glass','glass',[x+l*.49,y,z+h*.54],[x+l*.50,y,z+h*.54],radius*.80,32);
        rod('Lens aperture','lens',[x+l*.50+.01,y,z+h*.54],[x+l*.50+.04,y,z+h*.54],radius*.44,24);
      }
      if(!nose)box('Payload suspension pad','soft',x,y,z+h,l*.68,w*.75,3);
      else for(const side of [-1,1])rod('Camera pivot','metal',[x,side*g.cheekGap/2+y,z+h*.52],[x,side*(g.cheekGap/2+3)+y,z+h*.52],Math.min(2,h*.12));
    }else if(role==='GNSS'){
      if(!b.exploded){
        rod('Rear mast bracket','joint',[-b.deck*.42,0,g.top-2],[x,y,g.top-2],2.3);
        rod('GNSS mast','joint',[x,y,g.top-2],[x,y,z],2.2);
      }
      box('GNSS carrier','pcb',x,y,z,l,w,h*.43);
      box('Patch antenna','ceramic',x,y,z+h*.43,l*.82,w*.83,h*.57);
    }else if(role==='Antenna'){
      if(!b.exploded)rod('Antenna bracket','joint',[-b.deck*.40,b.breadth*.34,g.top],[x,y,z],2);
      rod('Antenna stem','soft',[x,y,z],[x,y,z+h*.80],Math.min(w,l)*.13);
      lathe('Antenna cap','bell',x,y,z,[[w*.25,h*.64],[w*.48,h*.73],[w*.48,h*.91],[w*.2,h]],24);
    }else if(role==='Connector'||role==='Mount'||role==='Sensor'){
      box(role,role==='Connector'?'plug':'joint',x,y,z,l,w,h);
      if(role==='Sensor')box('Sensor window','glass',x+l*.48,y,z+h*.32,l*.045,w*.6,h*.37);
    }else{
      const board=Math.min(1.6,h*.32);
      box('Printed circuit board','pcb',x,y,z,l,w,board,0,1.4);
      for(const sx of [-1,1])for(const sy of [-1,1]){
        const px=x+sx*l*.39,py=y+sy*w*.37,r=Math.min(2.2,w*.08);
        if(!b.exploded){
          let support=0;
          for(const [other,placement] of Object.entries(mounts)){
            if(other===role||!g.bay[other])continue;
            const [u,v,s]=placement.center,[ol,ow,oh]=placement.size;
            if(Math.abs(px-u)<ol/2&&Math.abs(py-v)<ow/2&&s+oh<=z-2.5)support=Math.max(support,s+oh);
          }
          if(z-2.5>support)rod('Board spacer','joint',[px,py,support],[px,py,z-2.5],r*.7,10);
        }
        lathe('Rubber isolator','soft',px,py,z-2.5,[[r,0],[r*1.12,.55],[r,2.5]],12);
        lathe('Mounting eyelet','pad',px,py,z+board,[[r,0],[r,.22]],14);
        lathe('Mount screw','socket',px,py,z+board+.22,[[r*.56,0],[r*.55,.32]],12);
      }
      box('Controller IC','chip',x,y,z+board,l*.34,w*.43,(h-board)*.67,.12,.6);
      box('Board connector','label',x-l*.32,y,z+board,l*.16,w*.44,h-board,0,.5);
      for(let j=0;j<4;j++)box('Surface mount capacitor','ceramic',x+l*.21,y+(j-1.5)*w*.15,z+board,l*.12,w*.057,Math.min(1.3,h-board));
    }
    shift=0;
  }
  return {meshes,pins,geometry:g,mounts};
}
