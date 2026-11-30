'use strict';

const accessoryParts = [
  {
    category: 'Landing gear', name: 'X500 V2 single landing leg', vendor: 'Holybro',
    url: 'https://holybro.com/products/spare-parts-x500-v2-kit?variant=41591073571005',
    specs: 'SKU 31063. One carbon-fiber leg with plastic connectors for the X500 V2 frame.', inputs: {}
  },
  {
    category: 'Landing gear', name: 'X650 single landing leg', vendor: 'Holybro',
    url: 'https://holybro.com/products/spare-parts-x650-kit?variant=44351076761789',
    specs: 'SKU 510248. One carbon-fiber leg with plastic connectors for the X650 frame.', inputs: {}
  },
  {
    category: 'Mount', name: 'X500 V2 depth-camera mount', vendor: 'Holybro',
    url: 'https://holybro.com/products/spare-parts-x500-v2-kit?variant=41591073767613',
    specs: 'SKU 31110. Camera bracket listed with the X500 V2 kit spares.', inputs: {}
  },
  {
    category: 'Mount', name: '30° antenna mount', vendor: 'Holybro',
    url: 'https://holybro.com/products/30-antenna-mount',
    specs: 'Angled antenna support for GNSS hardware with an SMA connector.', inputs: {}
  },
  {
    category: 'Antenna', name: 'Triumph Pro RHCP MMCX 90°', vendor: 'Team BlackSheep',
    url: 'https://www.team-blacksheep.com/products/prod%3Atriumph_pro_mmcx90',
    specs: '5.5–6.0 GHz, right-hand circular polarization, 1.6 dBi gain. Right-angle MMCX, 85 mm cable.',
    massGrams: 3, inputs: {}
  },
  {
    category: 'Antenna', name: 'Triumph Pro LHCP U.FL', vendor: 'Team BlackSheep',
    url: 'https://www.team-blacksheep.com/products/prod%3Atriumphpro_lhcp_ufl',
    specs: '5.8 GHz circularly polarized video antenna. Left-hand polarization and a U.FL termination.', inputs: {}
  },
  {
    category: 'Video transmitter', name: 'Atlatl HV V2', vendor: 'Holybro',
    url: 'https://holybro.com/products/atlatl-hv-v2',
    specs: 'Analog video, 7–28 V input, MMCX antenna socket and 30.5 mm square mounting pattern.',
    massGrams: 9.3, inputs: {}
  },
  {
    category: 'Video transmitter', name: 'UNIFY PRO32 DP (MMCX)', vendor: 'Team BlackSheep',
    url: 'https://www.team-blacksheep.com/products/prod%3Apro32_dp',
    specs: 'Analog PAL/NTSC video, 6–25 V supply and MMCX connector. Board measures 37 × 28 × 10 mm.',
    massGrams: 8.7, inputs: {}
  },
  {
    category: 'Connector', name: 'GHR-04V-S housing', vendor: 'JST',
    url: 'https://www.jst-mfg.com/product/index.php?lang=2&series=105',
    specs: 'Four-position GH wire-to-board housing, 1.25 mm pitch. Series rated 1 A with 26 AWG wire.', inputs: {}
  },
  {
    category: 'Connector', name: 'XT60 male/female pair (PRT-10474)', vendor: 'SparkFun',
    url: 'https://cdn.sparkfun.com/datasheets/Prototyping/xt60.pdf',
    specs: 'Polarized power connector pair with nylon housings and gold-plated spring contacts.', inputs: {}
  }
];
