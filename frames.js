'use strict';
// Editable concept dimensions; each link identifies a construction reference, not a product replica.
const quadPresets={
  trainer:{name:'Open-lattice trainer',source:'DJI Flame Wheel F450',url:'https://www-v1.dji.com/product/flame-wheel-arf/spec.html',
    feature:'Colour-coded, ribbed arms between broad centre plates.',diam:10,
    geometry:{span:450,deck:135,breadth:108,gear:42,family:'lattice',layout:'X',material:'Nylon',railWidth:4,railHeight:13,railGap:17,thickness:2.5}},
  freestyle:{name:'Freestyle X',source:'TBS SOURCE ONE',url:'https://github.com/tbs-trappy/source_one',
    feature:'Low electronics stack, replaceable arms and a front camera cage.',diam:5,
    geometry:{span:226,deck:110,breadth:44,gear:6,family:'plate',layout:'X',arm:13,armHeight:5,thickness:2.5}},
  camera:{name:'Deadcat camera quad',source:'iFlight Nazgul DC5',url:'https://shop.iflight.com/Nazgul-DC5-O4-Frame-Kit-Pro2287',
    feature:'Wider front motor spacing opens the view from the camera nose.',diam:5,
    geometry:{span:240,deck:118,breadth:54,gear:8,family:'fork',layout:'Deadcat',sparWidth:6,sparHeight:6,spread:22,thickness:2.5}},
  cine:{name:'Guarded cinewhoop',source:'GEPRC CineLog35',url:'https://geprc.com/product/gep-cl35-frame/',
    feature:'A ring surrounds each propeller. Motor-to-ring struts support the guards.',diam:3.5,
    geometry:{span:145,deck:68,breadth:41,gear:4,family:'plate',layout:'X',arm:8,armHeight:3,thickness:2,guardGap:3.05,guardHeight:15}},
  utility:{name:'Skid utility quad',source:'Holybro X500 V2',url:'https://holybro.com/products/x500-v2-kits',
    feature:'Round booms, a broad equipment deck and tall landing skids.',diam:10,
    geometry:{span:500,deck:144,breadth:144,gear:145,family:'tube',layout:'X',outer:16,wall:1.5,thickness:2}}
};
// Coordinates and beam lengths are in mm. The section neutral axis runs from each clamp to its motor.
const frameTypes={
  lattice:{name:'Ribbed arm',path:'Motor shoe → paired side rails → arm root → hub plates',
    link:quadPresets.trainer.url,ref:'DJI Flame Wheel',section:'I = b h³ / 12 per rail. The ribs distribute load; their bending stiffness is omitted.'},
  plate:{name:'Plate spoke',path:'Motor shoe → flat arm → root retainer → hub plates',
    link:'https://geprc.com/product/gep-mk5x-o3-frame/',ref:'GEPRC MARK5',section:'I = b h³ / 12'},
  tube:{name:'Clamped tube',path:'Motor saddle → hollow boom → split collar → hub plates',
    link:'https://holybro.com/products/x500-v2-kits',ref:'Holybro X500 V2',section:'I = π [D⁴ − (D − 2t)⁴] / 64'},
  fork:{name:'Twin-spar fork',path:'Motor yoke → two angled spars → two root retainers → hub plates',
    link:'https://www.aos-rc.com/designs/aos-7-evo',ref:'AOS 7 EVO',section:'I = b h³ / 12 for each spar'}
};
function equipmentBay(b,armHeight){
  const locations={},occupied=[];
  // Low-current avionics share the protected space above the arm roots. Stack only
  // where horizontal footprints overlap, leaving room for isolators and connectors.
  const stations={'Power distribution':[0,0],'Flight controller':[0,0],
    Receiver:[-.29,.18],'Video transmitter':[-.28,-.16],'Voltage regulator':[.27,-.18],
    'Companion computer':[0,0],Telemetry:[-.25,.14],Accessory:[.27,.17]};
  let ceiling=Math.max(14,armHeight+4);
  for(const [role,[fx,fy]] of Object.entries(stations)){
    const part=b.parts?.[role];if(!part)continue;
    const [l,w,h]=part.size,x=fx*b.deck,y=fy*b.breadth;
    let seat=armHeight+3;
    for(const other of occupied){
      if(Math.abs(x-other.x)<(l+other.l)/2+2 && Math.abs(y-other.y)<(w+other.w)/2+2)seat=Math.max(seat,other.top+3);
    }
    locations[role]=[x,y,seat];occupied.push({x,y,l,w,top:seat+h});
    ceiling=Math.max(ceiling,seat+h+2);
  }
  return {locations,ceiling};
}
function frameGeometry(b){
  const {count,span,layout,deck,breadth,family}=b;
  const ring=Array.from({length:count},(_,i)=>{
    const a=2*Math.PI*i/count+(layout==='Plus'?0:Math.PI/count);
    const x=Math.cos(a),y=Math.sin(a);
    const stretch={'Squashed X':.74,'Stretched X':1.36}[layout]||1;
    return [x*stretch,y*(layout==='Deadcat'?(x>0?1.4:.78):1)];
  });
  const separation=Math.max(...ring.flatMap(([x,y])=>ring.map(([u,v])=>Math.hypot(x-u,y-v))));
  const axes=ring.map(p=>p.map(v=>v*span/separation));
  const members=[];
  for(const [index,[x,y]] of axes.entries()){
    const radius=Math.hypot(x,y),ux=x/radius,uy=y/radius;
    const rootRadius=.39/Math.hypot(ux/deck,uy/breadth);
    for(const side of ['fork','lattice'].includes(family)?[-1,1]:[0]){
      const offset=side*(family==='lattice'?b.railGap:b.spread)/2;
      const root=[rootRadius*ux-offset*uy,rootRadius*uy+offset*ux];
      const tip=family==='lattice'?[x-offset*uy,y+offset*ux]:[x,y];
      const length=Math.hypot(tip[0]-root[0],tip[1]-root[1]),grip=Math.min(length*.19,Math.min(deck,breadth)*.19);
      const anchor=root.map((v,i)=>v-grip*.5*(tip[i]-v)/(length||1));
      members.push({index,root,tip,length,grip,valid:rootRadius<radius &&
        Math.abs(anchor[0])<deck/2 && Math.abs(anchor[1])<breadth/2});
    }
  }
  const height=family==='tube'?b.outer:b.armHeight;
  const bay=equipmentBay(b,height);
  const cage=['camera','freestyle','cine'].includes(b.buildType);
  const payload=b.parts?.Payload;
  const noseCamera=cage && payload && payload.size[1]<=b.breadth*.74 && payload.size[0]<=b.deck*.45;
  const cheekGap=noseCamera?payload.size[1]+1.5:b.breadth*.48;
  const cheekHeight=noseCamera?payload.size[2]*.90+2:b.breadth*.28;
  return {axes,members,height,top:bay.ceiling+b.thickness,seat:height+2,bay:bay.locations,cage,noseCamera,cheekGap,cheekHeight};
}
// Distance inward from the motor to its ESC saddle, measured on the radial centreline.
function escMountInset(b,g,index){
  const [x,y]=g.axes[index],root=g.members.find(m=>m.index===index).root;
  const reach=Math.hypot(x-root[0],y-root[1]);
  return Math.max(0,Math.min(reach/2,Math.hypot(x,y)-(b.parts.Motor.size[0]+b.parts.ESC.size[0])/2-2));
}
function bendingMoment(beam,x){
  return beam.tipForce*(beam.length-x)-beam.escWeight*Math.max(0,beam.escStation-x);
}
// Integrated EI v'' = M, with displacement and slope zero at the clamp.
function beamDisplacement(beam,x,EI){
  function influence(a){
    const u=Math.min(x,a),v=Math.max(x,a);
    return u*u*(3*v-u)/(6*EI);
  }
  return beam.tipForce*influence(beam.length)-beam.escWeight*influence(beam.escStation);
}
function frameResponse(b,geometry){
  const {height,members,axes}=geometry;
  if(b.family==='tube' && b.wall*2>=b.outer)return {error:'Tube wall must be less than half the outer diameter.'};
  if(!members.length||members.some(m=>!m.valid||!(m.length>0)))return {error:'Place each clamp anchor inside the deck and inboard of its motor. Check deck size, span and root spacing.'};
  const inertia=b.family==='tube'?Math.PI*(b.outer**4-(b.outer-2*b.wall)**4)/64:b.arm*height**3/12;
  const EI=b.modulus*1000*inertia;
  const sharing=members.length/axes.length;
  const tipForce=(b.thrust-b.rotatingWeight)/sharing,escWeight=b.escWeight/sharing;
  if(![inertia,EI,height].every(v=>Number.isFinite(v)&&v>0)||![tipForce,escWeight].every(Number.isFinite))
    return {error:'Check the section dimensions, stiffness and worksheet masses.'};
  const beams=members.map(m=>{
    const [x,y]=axes[m.index],r=Math.hypot(x,y);
    const inset=escMountInset(b,geometry,m.index);
    // Project the radial ESC station onto each rail centreline (including splayed forks).
    const dx=(m.tip[0]-m.root[0])/m.length,dy=(m.tip[1]-m.root[1])/m.length;
    const position=(x*(1-inset/r)-m.root[0])*dx+(y*(1-inset/r)-m.root[1])*dy;
    return {...m,tipForce,escWeight,escStation:Math.max(0,Math.min(m.length,position))};
  });
  // For the workbook mass budget tipForce >= escWeight, so |M| peaks at the root.
  const member=beams.reduce((a,m)=>bendingMoment(m,0)>bendingMoment(a,0)?m:a);
  const L=member.length,moment=bendingMoment(member,0);
  const delta=Math.max(...beams.map(m=>beamDisplacement(m,m.length,EI)));
  return {member,beams,L,inertia,EI,moment,delta,stress:moment*height/(2*inertia),
    force:tipForce-escWeight,slender:Math.min(...beams.map(m=>m.length/height)),
    ratio:Math.max(...beams.map(m=>Math.abs(beamDisplacement(m,m.length,EI))/m.length))};
}
// Closed polygon meshes, shared by the studio and the Blender design review.
function frameMeshes(b,g){
  const meshes=[];
  function loft(name,material,a,d){
    const n=a.length,vertices=[...a,...d],faces=[Array.from({length:n},(_,i)=>n-1-i),Array.from({length:n},(_,i)=>n+i)];
    for(let i=0;i<n;i++)faces.push([i,(i+1)%n,(i+1)%n+n,i+n]);
    meshes.push({name,material,vertices,faces});
  }
  function slab(name,material,points,z,h){loft(name,material,points.map(p=>[...p,z]),points.map(p=>[...p,z+h]));}
  function disk(name,material,x,y,z,r,h){
    slab(name,material,Array.from({length:16},(_,i)=>[x+r*Math.cos(i*Math.PI/8),y+r*Math.sin(i*Math.PI/8)]),z,h);
  }
  function bar(name,mat,a,d,w,z,h){
    const dx=d[0]-a[0],dy=d[1]-a[1],len=Math.hypot(dx,dy)||1,nx=-dy*w/(2*len),ny=dx*w/(2*len);
    slab(name,mat,[[a[0]-nx,a[1]-ny],[d[0]-nx,d[1]-ny],[d[0]+nx,d[1]+ny],[a[0]+nx,a[1]+ny]],z,h);
  }
  function tubular(name,mat,a,d,r,inner,z){
    const dx=d[0]-a[0],dy=d[1]-a[1],len=Math.hypot(dx,dy)||1;
    const vertices=[],faces=[],n=16;
    for(const end of [a,d])for(const radius of [r,inner]){
      for(let i=0;i<n;i++){
        const theta=2*Math.PI*i/n,v=radius*Math.cos(theta);
        vertices.push([end[0]-v*dy/len,end[1]+v*dx/len,z+radius*Math.sin(theta)]);
      }
    }
    for(let i=0;i<n;i++){
      const j=(i+1)%n;
      faces.push([i,j,2*n+j,2*n+i],[n+j,n+i,3*n+i,3*n+j],[j,i,n+i,n+j],[2*n+i,2*n+j,3*n+j,3*n+i]);
    }
    meshes.push({name,material:mat,vertices,faces});
  }
  function deckPlate(name,z){
    const l=b.deck/2,w=b.breadth/2,c=Math.min(l,w)*.23;
    const outline=[[-l+c,-w],[l-c,-w],[l,-w+c],[l,w-c],[l-c,w],[-l+c,w],[-l,w-c],[-l,-w+c]];
    // Perimeter and through-slot walls, with planar strips spanning the solid material.
    const slots=[-.44,.44].flatMap(x=>[-.68,.68].map(y=>[l*x-l*.14,l*x+l*.14,w*y-w*.065,w*y+w*.065]));
    const xs=[...new Set([-l,-l+c,l-c,l,...slots.flatMap(s=>s.slice(0,2))])].sort((a,d)=>a-d);
    const vertices=[],faces=[],height=b.thickness;
    function polygon(pts){const start=vertices.length;vertices.push(...pts);faces.push(pts.map((_,i)=>start+i));}
    function wall(loop){loop.forEach(([x,y],i)=>{const [u,v]=loop[(i+1)%loop.length];polygon([[x,y,z],[u,v,z],[u,v,z+height],[x,y,z+height]]);});}
    wall(outline);
    for(const [a,d,lo,hi] of slots)wall([[a,lo],[a,hi],[d,hi],[d,lo]]);
    const half=x=>w-Math.max(0,Math.abs(x)-(l-c));
    for(let i=1;i<xs.length;i++){
      const a=xs[i-1],d=xs[i],mid=(a+d)/2;
      const cuts=slots.filter(s=>s[0]<mid&&s[1]>mid).sort((u,v)=>u[2]-v[2]);
      let lowA=-half(a),lowD=-half(d);
      for(const cut of [...cuts,null]){
        const xy=[[a,lowA],[d,lowD],[d,cut?cut[2]:half(d)],[a,cut?cut[2]:half(a)]];
        polygon(xy.map(p=>[...p,z+height]));polygon(xy.reverse().map(p=>[...p,z]));
        if(cut)lowA=lowD=cut[3];
      }
    }
    meshes.push({name,material:'frame',vertices,faces});
  }
  deckPlate('Lower hub plate',-b.thickness);deckPlate('Upper hub plate',g.top-b.thickness);
  for(const x of [-b.deck*.35,b.deck*.35])for(const y of [-b.breadth*.34,b.breadth*.34]){
    disk('Deck standoff','joint',x,y,0,Math.min(3,b.breadth*.06),g.top-b.thickness);
    disk('Deck screw head','metal',x,y,g.top,Math.min(2.3,b.breadth*.05),.65);
    disk('Hex socket','socket',x,y,g.top+.65,Math.min(1,b.breadth*.024),.04);
  }
  for(const [memberIndex,m] of g.members.entries()){
    const {root,tip,length}=m, ux=(tip[0]-root[0])/(length||1),uy=(tip[1]-root[1])/(length||1);
    const grip=m.grip;
    const inner=[root[0]-grip*ux,root[1]-grip*uy];
    const beam=b.stress&&b.response.beams?.[memberIndex];
    const name=b.family==='tube'?'Hollow boom':b.family==='fork'?'Fork spar':b.family==='lattice'?'Moulded side rail':'Plate arm';
    const mat=b.family==='lattice'?(tip[0]>0?'frontRail':'backRail'):'frame';
    function spanMesh(a,d){
      if(b.family==='tube')tubular(name,mat,a,d,b.outer/2,Math.max(.03,b.outer/2-b.wall),b.outer/2);
      else bar(name,mat,a,d,b.arm,0,b.armHeight);
      return meshes[meshes.length-1];
    }
    if(beam){
      spanMesh(inner,root);
      const stations=[0,beam.escStation,length].filter((x,i,a)=>i===0||x>a[i-1]+1e-9);
      const point=x=>[root[0]+x*ux,root[1]+x*uy];
      for(let j=1;j<stations.length;j++){
        const mesh=spanMesh(point(stations[j-1]),point(stations[j]));
        mesh.field=mesh.vertices.map(([x,y,z])=>{
          const station=Math.max(0,Math.min(length,(x-root[0])*ux+(y-root[1])*uy));
          return [bendingMoment(beam,station)*g.height/(2*b.response.inertia),2*z/g.height-1];
        });
      }
    }else spanMesh(inner,tip);
    if(b.family==='tube'){
      tubular('Root collar','joint',inner,root,b.outer*.62,b.outer*.5,b.outer/2);
      const end=[tip[0]-grip*ux,tip[1]-grip*uy];
      tubular('Motor saddle','joint',end,tip,b.outer*.60,b.outer*.50,b.outer/2);
    }else{
      bar('Root retainer','joint',inner,root,b.arm*1.24,b.armHeight,2);
      disk('Retainer fastener','metal',(inner[0]+root[0])/2,(inner[1]+root[1])/2,b.armHeight+2,Math.min(2.5,b.arm*.24),1);
    }
  }
  if(b.family==='lattice'){
    for(let i=0;i<g.members.length;i+=2){
      const rails=g.members.slice(i,i+2),pos=(m,t)=>m.root.map((v,k)=>v+(m.tip[k]-v)*t);
      const mat=rails[0].tip[0]>0?'frontRail':'backRail';
      for(let j=0;j<6;j++)bar('Diagonal rib',mat,pos(rails[j%2],j/6),pos(rails[(j+1)%2],(j+1)/6),b.arm*.75,0,b.armHeight*.78);
      bar('Motor bridge',mat,rails[0].tip,rails[1].tip,b.arm*2,0,b.armHeight);
    }
  }
  if(g.cage){
    for(const side of [-1,1]){
      const y=side*(g.cheekGap/2+1.25);
      bar('Camera cheek','joint',[b.deck*.26,y],[b.deck*.51,y],2.5,g.top,g.cheekHeight);
    }
  }
  if(b.buildType==='cine'){
    for(const [x,y] of g.axes){
      const inner=b.diam/2+b.guardGap,outer=inner+1.8;
      const z=g.seat+b.parts.Motor.size[2]-b.guardHeight*.5;
      const vertices=[],faces=[],n=40;
      for(const h of [z,z+b.guardHeight])for(const r of [inner,outer]){
        for(let i=0;i<n;i++)vertices.push([x+r*Math.cos(i*2*Math.PI/n),y+r*Math.sin(i*2*Math.PI/n),h]);
      }
      for(let i=0;i<n;i++){const j=(i+1)%n;faces.push([n+i,n+j,3*n+j,3*n+i],[j,i,2*n+i,2*n+j],[2*n+i,3*n+i,3*n+j,2*n+j],[i,j,n+j,n+i]);}
      meshes.push({name:'Prop guard',material:'guard',vertices,faces});
      for(let i=0;i<3;i++){
        const a=i*2*Math.PI/3,tip=[x+inner*Math.cos(a),y+inner*Math.sin(a)];
        bar('Guard strut','joint',[x,y],tip,2.4,g.height,1.5);
        disk('Guard post','joint',...tip,g.height,1.4,Math.max(1,z-g.height+1));
      }
    }
  }
  if(b.buildType==='utility'){
    const leg=b.parts['Landing gear'],h=leg?leg.size[2]:b.gear,w=leg?leg.size[1]:8,l=leg?leg.size[0]:b.deck*1.42;
    for(const side of [-1,1]){
      const y=side*b.breadth*.41;
      for(const x of [-l*.32,l*.32])disk('Landing strut','metal',x,y,-h,w*.42,h);
      bar('Landing skid','joint',[-l/2,y],[l/2,y],w,-h-w*.55,w*.55);
    }
  }
  for(const [x,y] of g.axes)disk(b.family==='fork'?'Motor yoke':'Motor shoe','joint',x,y,g.height,Math.max(5,b.parts.Motor.size[0]*.54),2);
  return meshes;
}
