// Manufacturer specifications. Mass is per installed unit unless otherwise stated.
'use strict';

const tattuBrochure = 'https://www.genstattu.com/content/instock/Tattu-UAV-Product-Brochure.pdf#page=11';
const xrotorManual = 'https://www.hobbywing.com/en/uploads/file/20221019/e1956d3f4f07c5da23c3652a53a20c8c.pdf';
const mn2212Page = 'https://store.tmotor.com/product/mn2212-v2-motor-navigator-type.html';

const powerParts = [
  ...[
    {series:4, capacity:2600, pack:267, cRate:100},
    {series:4, capacity:3000, pack:290, cRate:100},
    {series:4, capacity:3700, pack:372, cRate:45},
    {series:4, capacity:5200, pack:437, cRate:35},
    {series:2, capacity:450, pack:28, cRate:75},
    {series:3, capacity:850, pack:74, cRate:45}
  ].map(pack => ({
    category:'Battery', vendor:'Tattu', name:pack.capacity+' mAh · '+pack.series+'S · '+pack.cRate+'C',
    url:tattuBrochure, specs:pack.series+'S1P LiPo · '+pack.pack+' g (±5 g)',
    inputs:{...pack, cellV:3.7}
  })),
  {
    category:'Battery', vendor:'Ovonic', name:'2200 mAh Short · 4S · 35C',
    url:'https://www.ovonicshop.com/products/ovonic-14-8v-4s-2200mah-35c-short-lipo-battery-pack-for-plane-fpv-drone-xt60-plug',
    specs:'XT60 · 77 × 34 × 34 mm · 182 g per pack (±20 g)',
    inputs:{series:4, capacity:2200, pack:182, cRate:35, cellV:3.7}
  },
  {
    category:'Battery', vendor:'Ovonic', name:'2200 mAh · 4S · 120C',
    url:'https://us.ovonicshop.com/products/ovonic-120c-4s-2200mah-14-8v-lipo-battery-pack-xt60-plug',
    specs:'XT60 · 107 × 34 × 31 mm · 240 g (±20 g)',
    inputs:{series:4, capacity:2200, pack:240, cRate:120, cellV:3.7}
  },
  {
    category:'Motor', vendor:'T-Motor', name:'MN2212 V2.0 · 780 KV', url:mn2212Page,
    specs:'2–4S · 65 g with leads · no-load current 0.4 A at 10 V',
    inputs:{kv:780, motorG:65, idle:0.4}
  },
  {
    category:'Motor', vendor:'T-Motor', name:'MN2212 V2.0 · 920 KV', url:mn2212Page,
    specs:'2–4S · 65 g with leads · no-load current 0.5 A at 10 V',
    inputs:{kv:920, motorG:65, idle:0.5}
  },
  {
    category:'Motor', vendor:'T-Motor', name:'MN4012 · 340 KV',
    url:'https://store.tmotor.com/product/mn4012-kv340-motor-navigator-type.html',
    specs:'4–8S · 155 g with leads · no-load current 0.9 A at 10 V',
    inputs:{kv:340, motorG:155, idle:0.9}
  },
  {
    category:'Motor', vendor:'BETAFPV', name:'1404 · 3800 KV',
    url:'https://betafpv.com/products/1404-3800kv-brushless-motors',
    specs:'3–4S LiPo · 9.66 g per motor',
    inputs:{kv:3800, motorG:9.66}
  },
  {
    category:'Motor', vendor:'BETAFPV', name:'1505 · 3600 KV',
    url:'https://betafpv.com/products/1505-3600kv-brushless-motors',
    specs:'3–4S LiPo · 13.08 g per motor',
    inputs:{kv:3600, motorG:13.08}
  },
  ...[
    // Single-propeller weights from the respective APC product pages (ounces).
    {diam:8, oz:0.32, ct:0.1232, cp:0.0518},
    {diam:10, oz:0.53, ct:0.1070, cp:0.0398},
    {diam:12, oz:0.78, ct:0.0903, cp:0.0303}
  ].map(({diam, oz, ct, cp}) => ({
    category:'Propeller', vendor:'APC', name:diam+' × 4.5 MR',
    url:'https://www.apcprop.com/files/PER3_'+diam+'x45MR.dat',
    productUrl:'https://www.apcprop.com/product/'+diam+'x4-5mr/',
    specs:'4.5 in pitch · '+oz+' oz per prop · APC simulated static coefficients at 5,000 rpm',
    inputs:{diam, propG:Number((oz*28.349523125).toFixed(2)), ct, cp}
  })),
  {
    category:'Propeller', vendor:'Gemfan', name:'Hurricane 51466 MCK V2',
    url:'https://www.gemfanhobby.com/hurricane-51466-v2-pc-3-blade.html',
    specs:'3 blades · 131.8 mm diameter · 3.6 in pitch · 4.2 g. Supply matched static coefficients.',
    inputs:{diam:131.8/25.4, propG:4.2}
  },
  {
    category:'Propeller', vendor:'Gemfan', name:'Hurricane 51366 MCK ReV3',
    url:'https://www.gemfanhobby.com/mck-51366-rev3-pc-3-blade.html',
    specs:'3 blades · 129.7 mm diameter · 2.8 in pitch · 4.2 g. Supply matched static coefficients.',
    inputs:{diam:129.7/25.4, propG:4.2}
  },
  ...[
    {amps:8, cells:'2S', escG:7},
    {amps:10, cells:'2–3S', escG:6.5},
    {amps:20, cells:'3–4S', escG:14},
    {amps:40, cells:'2–6S', escG:26}
  ].map(({amps, cells, escG}) => ({
    category:'ESC', vendor:'Hobbywing', name:'XRotor '+amps+'A',
    url:xrotorManual, specs:cells+' LiPo · '+amps+' A continuous · '+escG+' g per ESC · no BEC',
    inputs:{escG}
  })),
  {
    category:'ESC', vendor:'Scorpion', name:'Tribunus II 12-80A SBEC',
    url:'https://www.scorpionsystem.com/catalog/speed_controllers/12s_tribunus_sbec/II_12_80/',
    specs:'80 A continuous · 144 g excluding connectors · integrated BEC',
    inputs:{escG:144}
  }
];
