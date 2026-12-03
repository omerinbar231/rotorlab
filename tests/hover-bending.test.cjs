const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'../frames.js'),'utf8');
const {frameGeometry,frameResponse,frameMeshes,bendingMoment,beamDisplacement}=vm.runInNewContext(
  source+';({frameGeometry,frameResponse,frameMeshes,bendingMoment,beamDisplacement})'
);
function close(actual,expected){
  assert.ok(Math.abs(actual-expected)<1e-8*Math.max(1,Math.abs(expected)),actual+' ≠ '+expected);
}
const base={count:4,span:450,layout:'X',deck:149,breadth:81,thickness:3,
  arm:20,armHeight:5,outer:16,wall:1.5,railGap:17,spread:22,modulus:55,
  thrust:3.309744375,rotatingWeight:.61781895,escWeight:.1176798,
  parts:{Motor:{size:[28,28,24]},ESC:{size:[38,17,7]}}};
for(const family of ['plate','tube','fork','lattice']){
  test(family+' load balance, section stress and displacement',()=>{
    const b={...base,family},g=frameGeometry(b),r=frameResponse(b,g);
    assert.ok(!r.error);
    close(r.force*r.beams.length,4*(b.thrust-b.rotatingWeight-b.escWeight));
    const pairs=['fork','lattice'].includes(family)?2:1;
    const I=family==='tube'?Math.PI*(16**4-13**4)/64:20*5**3/12;
    const expectedMoment=Math.max(...r.beams.map(beam=>
      ((b.thrust-b.rotatingWeight)*beam.length-b.escWeight*beam.escStation)/pairs));
    close(r.inertia,I);close(r.stress,expectedMoment*g.height/(2*I));
    for(const beam of r.beams){
      const {length:L,escStation:a,tipForce:F,escWeight:W}=beam;
      close(bendingMoment(beam,L),0);
      close(bendingMoment(beam,a),F*(L-a));
      close(beamDisplacement(beam,0,r.EI),0);
      close(beamDisplacement(beam,L,r.EI),(F*L**3/3-W*a*a*(3*L-a)/6)/r.EI);
    }
    const stiffer=frameResponse({...b,modulus:2*b.modulus},g);
    close(stiffer.stress,r.stress);close(stiffer.delta,r.delta/2);
    const meshes=frameMeshes({...b,stress:true,response:r},g);
    const fields=meshes.filter(m=>m.field).flatMap(m=>m.field);
    close(Math.max(...fields.map(([stress,z])=>Math.abs(stress*z))),r.stress);
    assert.ok(meshes.filter(m=>m.name.includes('hub')).every(m=>!m.field));
  });
}
test('zero moment, elastic superposition and invalid input handling',()=>{
  const b={...base,family:'plate',escWeight:0},g=frameGeometry(b);
  const empty=frameResponse({...b,thrust:b.rotatingWeight},g);
  close(empty.stress,0);close(empty.delta,0);
  const tipOnly=frameResponse(b,g);
  close(tipOnly.delta,(b.thrust-b.rotatingWeight)*tipOnly.L**3/(3*tipOnly.EI));
  assert.ok(frameResponse({...b,modulus:0},g).error);
  assert.ok(frameResponse({...b,family:'tube',wall:8},g).error);
  const invalid={...b,breadth:1000,deck:1000};
  assert.ok(frameResponse(invalid,frameGeometry(invalid)).error);
});
