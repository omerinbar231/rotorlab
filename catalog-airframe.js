'use strict';

// Component masses apply to the product configuration named in each record.
// Installed wiring, mounts, power conversion and shared loads are build-specific.
const deckSpecifications = 'https://www.bitcraze.io/documentation/system/platform/cf2-expansiondecks/';
const holybroPowerSpecifications = 'https://docs.holybro.com/power-module-and-pdb/power-module-comparison';
const microGpsSpecifications = 'https://docs.holybro.com/gps-and-rtk-system/m8n-m9n-m10-gps/micro-m10-m9n-gps/overview';
const piZeroSpecifications = 'https://www.raspberrypi.com/news/what-can-you-build-with-raspberry-pi-zero/';

const airframeParts = [
  {
    category: 'Frame', name: 'GEP-MK5X O3 Standard', vendor: 'GEPRC', massGrams: 141.9,
    specs: '225 mm wheelbase, squashed-X geometry. Mass is for the Standard frame kit.',
    url: 'https://geprc.com/product/gep-mk5x-o3-frame/', inputs: {}
  },
  {
    category: 'Frame', name: 'GEP-MK5 O4 Pro DC', vendor: 'GEPRC', massGrams: 197,
    specs: '230 mm wheelbase, deadcat layout with an O4 Pro camera mount. Listed mass tolerance ±10 g.',
    url: 'https://geprc.com/product/gep-mk5-o4-pro-dc-frame/', inputs: {}
  },
  {
    category: 'Frame', name: 'Nazgul Evoque F7 O4 frame', vendor: 'iFlight', massGrams: 319,
    specs: '321 mm wheelbase, 6 mm arms and 19 × 19 mm motor mounting. Frame kit mass tolerance ±5 g.',
    url: 'https://shop.iflight.com/Evoque-F7-Frame-Kit-Pro3576', inputs: {}
  },
  {
    category: 'Frame', name: 'X500 V2 frame kit (30120)', vendor: 'Holybro',
    specs: '500 mm wheelbase, carbon-tube legs and 16 × 16 or 19 × 19 mm motor holes. Weigh the frame-only configuration separately from the ARF kit.',
    url: 'https://holybro.com/products/x500-v2-kits', inputs: {}
  },
  {
    category: 'Flight controller', name: 'Pixhawk 6C, plastic case', vendor: 'Holybro', massGrams: 34.6,
    specs: 'STM32H743 controller with two IMUs, two CAN buses and 16 PWM outputs. The plastic-cased unit measures 84.8 × 44 × 12.4 mm.',
    url: 'https://docs.holybro.com/autopilot/pixhawk-6c/technical-specification', inputs: {}
  },
  {
    category: 'Flight controller', name: 'F405 V4 flight controller', vendor: 'SpeedyBee', massGrams: 10.5,
    specs: '30.5 × 30.5 mm mounting pattern. This mass covers the flight-controller board alone in the F405 V4 stack.',
    url: 'https://www.speedybee.com/speedybee-f405-v4-bls-55a-30x30-fc-esc-stack/', inputs: {}
  },
  {
    category: 'GNSS', name: 'Micro M10 GPS, cased', vendor: 'Holybro', massGrams: 16,
    specs: 'Up to four concurrent constellations at 10 Hz, IST8310 compass, 4.7–5.2 V supply.',
    url: microGpsSpecifications, inputs: {}
  },
  {
    category: 'GNSS', name: 'Micro M9N GPS, cased', vendor: 'Holybro', massGrams: 16,
    specs: 'Up to four concurrent constellations at 25 Hz. Includes an IST8310 compass and 25 mm patch antenna.',
    url: microGpsSpecifications, inputs: {}
  },
  {
    category: 'GNSS', name: 'GOKU GM10 Mini V3', vendor: 'Flywoo', massGrams: 4.7,
    specs: '18 × 18 × 4.8 mm GNSS module with a four-pin connector. This version has no compass.',
    url: 'https://www.flywoo.net/products/goku-gm10-mini-v3-gps', inputs: {}
  },
  {
    category: 'Receiver', name: 'RP2 V2 Nano', vendor: 'RadioMaster', massGrams: 0.55,
    specs: '2.4 GHz ExpressLRS, onboard antenna and CRSF serial interface. Requires 5 V.',
    url: 'https://radiomasterrc.com/products/rp2-expresslrs-2-4ghz-nano-receiver', inputs: {}
  },
  {
    category: 'Receiver', name: 'ER4 PWM', vendor: 'RadioMaster', massGrams: 3,
    specs: '2.4 GHz ExpressLRS with four PWM channels. Board measures 30 × 15 × 5 mm.',
    url: 'https://radiomasterrc.com/collections/elrs-receivers/products/er4-2-4ghz-elrs-pwm-receiver', inputs: {}
  },
  {
    category: 'Telemetry', name: 'SiK V3, 100 mW', vendor: 'Holybro', massGrams: 23.5,
    specs: 'One airborne radio with antenna. 5 V input and 3.3 V serial interface. Order the matching regional frequency variant.',
    url: 'https://holybro.com/products/sik-telemetry-radio-v3', inputs: {}
  },
  {
    category: 'Sensor', name: 'TFmini-S', vendor: 'Benewake', massGrams: 5,
    specs: 'Single-point range sensor. Rated 0.1–12 m for a 90% reflective target. Unit mass tolerance ±0.3 g.',
    url: 'https://ai.benewake.com/en/resources/technical-documents/tfmini-s-datasheet/', inputs: {}
  },
  {
    category: 'Sensor', name: 'VL53L1X distance carrier', vendor: 'Pololu', massGrams: 0.5,
    specs: 'Time-of-flight ranging up to 4 m under suitable conditions. Bare board mass excludes header pins.',
    url: 'https://www.pololu.com/product/3415', inputs: {}
  },
  {
    category: 'Sensor', name: 'Flow deck V2', vendor: 'Bitcraze', massGrams: 1.6,
    specs: 'Crazyflie 2.x expansion board combining optical flow and downward time-of-flight distance measurement.',
    url: 'https://www.bitcraze.io/documentation/hardware/flow_deck_2/flow_deck_2-datasheet.pdf', inputs: {}
  },
  {
    category: 'Sensor', name: 'SF11/C altimeter', vendor: 'LightWare', massGrams: 35,
    specs: 'Up to 100 m on natural targets at 20 readings/s. Requires regulated 5 V. Sensor mass excludes cables.',
    url: 'https://lightwarelidar.com/wp-content/uploads/2025/07/SF11-Laser-Altimeter-Manual-Rev-10.pdf#page=4', inputs: {}
  },
  {
    category: 'Power distribution', name: 'PDB-XT60 with connector', vendor: 'Matek Systems', massGrams: 11,
    specs: 'Powers up to six ESCs, with 5 V and 12 V accessory rails. Mass includes the XT60 connector.',
    url: 'https://mateksys.com/downloads/PDB-XT60_Manual_EN.pdf', inputs: {}
  },
  {
    category: 'Power distribution', name: 'PM03D', vendor: 'Holybro', massGrams: 59,
    specs: '2–6S digital power module. PCB rated 60 A continuous. Regulated 5.2 V and selectable 8 or 12 V output.',
    url: holybroPowerSpecifications, inputs: {}
  },
  {
    category: 'Power distribution', name: 'PM06D', vendor: 'Holybro', massGrams: 24,
    specs: '2–14S digital power module. PCB rated 70 A continuous. Four positive solder pads and 5.2 V controller output.',
    url: holybroPowerSpecifications, inputs: {}
  },
  {
    category: 'Voltage regulator', name: 'D24V22F5', vendor: 'Pololu', massGrams: 2.3,
    specs: 'Fixed 5 V buck regulator. Maximum input 36 V. Board mass excludes optional headers.',
    url: 'https://www.pololu.com/product/2858/specs', inputs: {}
  },
  {
    category: 'Payload', name: 'Camera Module 3 Standard', vendor: 'Raspberry Pi', massGrams: 4,
    specs: '12 MP autofocus camera, 25 × 24 × 11.5 mm. Budget for its host computer and cable separately.',
    url: 'https://datasheets.raspberrypi.com/product/product-catalogue-2023.pdf#page=23', inputs: {}
  },
  {
    category: 'Payload', name: 'Global Shutter Camera', vendor: 'Raspberry Pi', massGrams: 34,
    specs: '1.58 MP global-shutter camera for a C/CS lens. Camera body mass excludes a lens, adapter and dust cap.',
    url: 'https://www.raspberrypi.com/products/gscam/', inputs: {}
  },
  {
    category: 'Payload', name: 'A8 mini gimbal camera', vendor: 'SIYI', massGrams: 95,
    specs: '4K imaging with three-axis mechanical stabilization. The 95 g unit includes both camera and gimbal.',
    url: 'https://siyi.biz/siyi_file/A8%20mini/A8%20mini%20User%20Manual%20v1.10.pdf#page=16', inputs: {}
  },
  {
    category: 'Companion computer', name: 'Zero 2 W', vendor: 'Raspberry Pi', massGrams: 12,
    specs: 'Quad-core single-board computer with wireless connectivity. Budget for its power supply, storage and mounting.',
    url: piZeroSpecifications, inputs: {}
  },
  {
    category: 'Companion computer', name: 'Zero', vendor: 'Raspberry Pi', massGrams: 9,
    specs: 'Original single-core Zero board. Host for lightweight logging and camera projects.',
    url: piZeroSpecifications, inputs: {}
  },
  {
    category: 'Accessory', name: 'Micro SD card deck', vendor: 'Bitcraze', massGrams: 1.7,
    specs: 'Removable-storage expansion deck for Crazyflie 2.x, mounted above or below the aircraft.',
    url: deckSpecifications, inputs: {}
  },
  {
    category: 'Accessory', name: 'Buzzer deck', vendor: 'Bitcraze', massGrams: 1.8,
    specs: 'Audible status feedback for Crazyflie 2.x. Listed board current 10 mA.',
    url: deckSpecifications, inputs: {}
  },
  {
    category: 'Accessory', name: 'LED-ring deck', vendor: 'Bitcraze', massGrams: 3.3,
    specs: 'Underside lighting for Crazyflie 2.x. Listed draw ranges from 0 to 700 mA depending on the light pattern.',
    url: deckSpecifications, inputs: {}
  }
];
