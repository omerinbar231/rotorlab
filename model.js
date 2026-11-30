'use strict';

// Arithmetic expressions are parsed once. The same expression supplies the
// displayed equation, the dependency links, and the calculated value.
const sections = {
  mission: ['Flight requirements','Set the hover duration, mass ceiling, and static thrust requirement.'],
  mass: ['Mass budget','Account for shared equipment once and rotating equipment once per motor.'],
  battery: ['Battery','Describe the complete pack at nominal voltage, including its usable energy and mass.'],
  motor: ['Motors & propellers','Use one identical motor, propeller, and speed controller at each rotor.'],
  hover: ['Hover performance','Follow the operating point from weight through shaft power to electrical endurance.'],
  limits: ['Requirement checks','Positive margins meet their respective targets under the worksheet assumptions.']
};
const references = {
  aero:['SizingLab · propeller and hover equations','https://sizinglab.github.io/sizing_course/laboratories/Lab-package_delivery_UAV/3-sizing_scenarios.html'],
  electric:['SizingLab · integrated multirotor model','https://sizinglab.github.io/sizing_course/laboratories/Lab-package_delivery_UAV/7-system_sizing_code_optimization.html'],
  data:['UIUC · measured propeller data','https://m-selig.ae.illinois.edu/props/propDB.html']
};
const cells = {};
function given(group,id,label,symbol,unit,value,min,max,description,integer=false,source=null){
  cells[id]={group,id,label,symbol,unit,value,min,max,description,integer,source};
}
function result(group,id,label,symbol,unit,expr,description,source=null){
  cells[id]={group,id,label,symbol,unit,expr,description,source};
}
given('mission','duration','Required hover time','t_req','min',15,0.1,1440,'Time spent in stationary, level hover.');
given('mission','ceiling','Takeoff mass limit','m_lim','g',1800,1,200000,'Maximum permitted mass of the complete aircraft.');
given('mission','ratio','Required thrust-to-weight','k','×',1.8,1,5,'Static thrust requirement relative to aircraft weight. The checks evaluate motor voltage and current at this point.');
given('mission','rho','Air density','ρ','kg/m³',1.225,0.1,2,'Density at the intended operating conditions.');
given('mass','load','Payload mass','m_load','g',250,0,100000,'Carried equipment. Enter its electrical draw separately under Payload power.');
given('mass','frame','Frame & landing gear','m_frame','g',350,1,100000,'Shared mechanical structure, mounts, and landing gear.');
given('mass','systems','Avionics & wiring','m_sys','g',100,0,50000,'Controller, sensors, cables, and other fixed equipment.');
given('mass','payloadW','Payload power','P_load','W',3,0,1000,'Electrical demand of the payload at the pack, including any conversion losses.');
given('mass','aux','Avionics power','P_aux','W',5,0,1000,'Other continuous electrical demand at the pack.');
given('battery','pack','Pack mass','m_pack','g',350,1,50000,'Mass of the complete battery, including leads and connector. Update alongside capacity when changing packs.');
given('battery','series','Cells in series','S','cells',4,1,32,'Series cell count multiplies voltage.',true);
given('battery','cellV','Nominal cell voltage','V_cell','V',3.7,1,5,'Average nominal voltage per cell for the chosen chemistry.');
given('battery','capacity','Pack capacity','Q','mAh',4000,1,100000,'Capacity of the assembled pack, including parallel strings. Capacity and pack mass are independent specifications.');
given('battery','reserve','Energy reserve','r','%',20,0,99,'Percentage of nominal energy held back from the flight budget.');
given('battery','cRate','Continuous discharge rating','C_cont','C',20,0.1,200,'Continuous pack rating used for the current check.');
given('motor','count','Motor count','N','motors',4,2,16,'Number of identical, independently operating rotors sharing the load equally.',true);
given('motor','motorG','Motor mass','m_motor','g',50,1,5000,'Mass of a single motor.');
given('motor','escG','ESC mass','m_ESC','g',12,0.1,1000,'Speed-controller mass per motor. Divide a shared board’s mass by the rotor count.');
given('motor','propG','Propeller mass','m_prop','g',13,0.1,1000,'Mass of a single propeller.');
given('motor','diam','Propeller diameter','D','in',10,1,60,'Tip-to-tip diameter. Changing the propeller also requires matching static coefficients.');
given('motor','ct','Static thrust coefficient','C_T','',0.1125,0.001,1,'Use the coefficient for the selected propeller at the intended RPM. The example pair is the SizingLab APC 10 × 4.5 exercise.',false,'aero');
given('motor','cp','Static power coefficient','C_P','',0.0441,0.001,1,'Use a power coefficient from the same test as the thrust coefficient. The worksheet holds both constant across operating points.',false,'aero');
given('motor','kv','Motor speed constant','K_v','rpm/V',900,1,10000,'Equivalent DC motor speed constant. Match the conventions of the resistance and no-load current.');
given('motor','res','Motor resistance','R','Ω',0.12,0.001,10,'Equivalent DC winding resistance. Use compatible motor parameters.');
given('motor','idle','No-load current','I₀','A',0.6,0,20,'Constant equivalent loss current in the preliminary motor model.');
given('motor','ampLimit','Motor current limit','I_lim','A',20,0.01,300,'Per-motor continuous current limit expressed on the same basis as the equivalent motor current.');
given('motor','eff','ESC efficiency','η_ESC','%',95,1,100,'Assumed constant ratio of electrical motor input to ESC input power.');
result('mass','groupMass','All rotor assemblies','m_rot','g','count * (motorG + escG + propG)','Includes one motor, ESC, and propeller at every rotor location.');
result('mass','total','Takeoff mass','m','g','load + frame + systems + pack + groupMass','Sum of all carried and installed masses.');
result('mass','weight','Aircraft weight','W','N','total / 1000 * 9.80665','Converts grams to kilograms and applies standard gravity.');
result('battery','volts','Nominal pack voltage','V_pack','V','series * cellV','Series cell voltage at nominal conditions.');
result('battery','energy','Nominal pack energy','E_nom','Wh','volts * capacity / 1000','Voltage times pack capacity in ampere-hours.');
result('battery','usable','Usable energy','E_use','Wh','energy * (1 - reserve / 100)','Energy remaining after reserving the specified fraction.');
result('battery','packLimit','Continuous pack current','I_pack,lim','A','capacity / 1000 * cRate','Pack capacity in ampere-hours times its continuous C-rating.');
result('hover','thrust','Hover thrust per rotor','T_h','N','weight / count','Stationary hover with equal thrust on each rotor.','aero');
result('hover','speed','Propeller speed','n','rev/s','sqrt(thrust / (ct * rho * (diam * 0.0254)^4))','Static propeller equation solved for revolutions per second. The inch-to-metre factor is exact.','aero');
result('hover','rpm','Hover rotor speed','RPM_h','rpm','60 * speed','Revolutions per minute at the hover operating point.');
result('hover','shaft','Shaft power per rotor','P_s','W','cp * rho * speed^3 * (diam * 0.0254)^5','Mechanical power absorbed by one propeller in static air.','aero');
result('hover','torque','Shaft torque per rotor','τ','N·m','shaft / (2 * π * speed)','Shaft power divided by angular velocity.');
result('motor','kt','Torque constant','K_t','N·m/A','60 / (2 * π * kv)','Ideal SI conversion for a consistent equivalent DC motor model.','electric');
result('hover','motorI','Motor current at hover','I_m','A','torque / kt + idle','Torque-producing current plus the no-load loss current.','electric');
result('hover','motorV','Motor voltage at hover','V_m','V','rpm / kv + motorI * res','Back EMF plus the resistive voltage drop.','electric');
result('hover','power','Battery power at hover','P_h','W','count * motorI * motorV / (eff / 100) + aux + payloadW','All motor inputs, ESC losses, and continuous accessory loads.','electric');
result('hover','current','Pack current at hover','I_h','A','power / volts','Average battery current at nominal pack voltage.','electric');
result('hover','time','Energy-limited hover time','t_h','min','60 * usable / power','Predicted duration at constant hover power. Read alongside the electrical margins. Wind, voltage sag, heating, and transients are outside this model.','electric');
result('limits','massMargin','Takeoff mass margin','Δm','g','ceiling - total','Positive values indicate unused mass allowance.');
result('limits','timeMargin','Hover duration margin','Δt','min','time - duration','Energy-limited hover time minus the flight requirement.');
result('limits','designT','Required thrust per rotor','T_req','N','ratio * thrust','Static design point used by the electrical checks.');
result('limits','designI','Motor current at required thrust','I_req','A','ratio * torque / kt + idle','At fixed static coefficients, torque scales with thrust.');
result('limits','designV','Motor voltage at required thrust','V_req','V','sqrt(ratio) * rpm / kv + designI * res','Rotor speed scales with the square root of thrust at fixed density and propeller geometry.');
result('limits','designPackI','Pack current at required thrust','I_pack,req','A','(count * designV * designI / (eff / 100) + aux + payloadW) / volts','Pack-side current required by all motors and accessories at the thrust target.');
result('limits','voltageMargin','Motor voltage margin','ΔV','V','volts - designV','Nominal pack voltage available above the required motor voltage. Wiring and pack sag are excluded.');
result('limits','motorMargin','Motor current margin','ΔI_m','A','ampLimit - designI','Per-motor current allowance remaining at the required thrust.');
result('limits','packMargin','Battery current margin','ΔI_pack','A','packLimit - designPackI','Continuous discharge allowance remaining at the required thrust.');
const checks=['massMargin','timeMargin','voltageMargin','motorMargin','packMargin'];
const outcomes=['total','thrust','power','time',...checks];

function parseFormula(expression){
  const tokens=expression.match(/[\p{L}_][\p{L}\d_]*|\d+(?:\.\d+)?|[()+*/^\-]/gu);
  let at=0;
  function atom(){
    const token=tokens[at++];
    if(token==='(' || token==='sqrt'){
      if(token==='sqrt' && tokens[at++]!=='(') throw Error('Expected root argument');
      const arg=parse(0);
      if(tokens[at++]!==')') throw Error('Unclosed formula');
      return token==='sqrt'?{op:'sqrt',arg}:arg;
    }
    if(token==='π')return {value:Math.PI};
    if(Number.isFinite(Number(token)))return {value:Number(token)};
    if(!Object.hasOwn(cells,token))throw Error('Unknown variable '+token);
    return {id:token};
  }
  const precedence={'+':1,'-':1,'*':2,'/':2,'^':3};
  function parse(level){
    let left=atom();
    while(precedence[tokens[at]]>=level){
      const op=tokens[at++];
      const right=parse(precedence[op]+(op==='^'?0:1));
      left={op,left,right};
    }
    return left;
  }
  const root=parse(0);
  if(at!==tokens.length)throw Error('Invalid formula '+expression);
  return root;
}
const ops={'+':(a,b)=>a+b,'-':(a,b)=>a-b,'*':(a,b)=>a*b,'/':(a,b)=>a/b,'^':(a,b)=>a**b};
for(const cell of Object.values(cells)){
  cell.deps=cell.expr?[...new Set(cell.expr.match(/[A-Za-z]+/g).filter(id=>id!=='sqrt'))]:[];
  cell.tree=cell.expr?parseFormula(cell.expr):null;
}
function calculate(inputs){
  const values={};
  function visit(id){
    if(id in values)return values[id];
    function calc(node){
      if('id' in node)return visit(node.id);
      if('value' in node)return node.value;
      if(node.op==='sqrt')return Math.sqrt(calc(node.arg));
      return ops[node.op](calc(node.left),calc(node.right));
    }
    return values[id]=cells[id].expr?calc(cells[id].tree):inputs[id];
  }
  Object.keys(cells).forEach(visit);
  return values;
}
const defaults=Object.fromEntries(Object.values(cells).filter(c=>!c.expr).map(c=>[c.id,c.value]));
function valid(cell,n){
  return Number.isFinite(n)&&n>=cell.min&&n<=cell.max&&(!cell.integer||Number.isInteger(n));
}

