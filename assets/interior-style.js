/* Jamie Burke finish and furnishing specification. Distances are metres. */
const JamieStyle = {
  textureResolution: {high:2048,medium:1024,low:512},
  bake: {lightMapIntensity:.72,aoMapIntensity:.85,joineryRadius:.004,upholsteryRadius:.028,
    skyStrength:1.15,neutralSunStrength:.18,ambientStrength:.28,fixtureScale:.13},
  lighting: ({
  exposureEV: .44, exposureFadeSeconds: .5,
  probeBakeIntensity: 2.15, environmentIntensity: .37, nightEnvironmentIntensity: .19, hemisphere: .068,
  nightHemisphere: .035, glassReflection: .39, mirrorReflection: .86,
  aoRadius: .48, aoIntensity: 2.05, aoDistanceFalloff: .82, aoThickness: .30,
  bloomStrength: .115, bloomRadius: .35, bloomThreshold: 1.24,
  emissiveDay: .15, emissiveNight: 2.5, lampMultiplier: .58, nightClockMinutes: 180,
  captures: [[5.83,1.56,-2.14],[6.02,4.75,-4.88]],
  quality: {
    high:   {dpr:1.5,  shadowSize:4096, probeSize:128, aoScale:1, aoSamples:16, bloom:true,  lamps:6},
    medium: {dpr:1.25, shadowSize:2048, probeSize:96,  aoScale:.5,aoSamples:8,  bloom:false, lamps:6},
    low:    {dpr:1,    shadowSize:2048, probeSize:64,  aoScale:0, aoSamples:0,  bloom:false, lamps:4}
  }
}),
  props: {
  "library": "materials/interior/props.glb",
  "materials": {
    "trim": {
      "binding": "ivory"
    },
    "fitting": {
      "binding": "charcoal"
    },
    "brass": {
      "binding": "brass"
    },
    "shade": {
      "binding": "linen",
      "double": true
    },
    "ceramic": {
      "binding": "white"
    },
    "plate": {
      "binding": "ivory"
    },
    "wood": {
      "binding": "oak"
    },
    "metal": {
      "binding": "steel"
    },
    "linen": {
      "binding": "linen",
      "double": true
    },
    "rug": {
      "binding": "soft"
    },
    "rugEdge": {
      "binding": "dark"
    },
    "throw": {
      "binding": "blue",
      "double": true
    },
    "cushion": {
      "binding": "sage",
      "double": true
    },
    "paper": {
      "color": "#ece4d2",
      "roughness": 0.76,
      "metalness": 0,
      "double": true
    },
    "bookA": {
      "color": "#29443f",
      "roughness": 0.76,
      "metalness": 0,
      "double": true
    },
    "bookB": {
      "color": "#824f42",
      "roughness": 0.76,
      "metalness": 0,
      "double": true
    },
    "bookC": {
      "color": "#aeaa91",
      "roughness": 0.76,
      "metalness": 0,
      "double": true
    },
    "artSky": {
      "color": "#c1ccca",
      "roughness": 0.76,
      "metalness": 0,
      "double": true
    },
    "artFar": {
      "color": "#83978f",
      "roughness": 0.76,
      "metalness": 0,
      "double": true
    },
    "artMid": {
      "color": "#66766a",
      "roughness": 0.76,
      "metalness": 0,
      "double": true
    },
    "artNear": {
      "color": "#535f50",
      "roughness": 0.76,
      "metalness": 0,
      "double": true
    },
    "leaf": {
      "color": "#385340",
      "roughness": 0.76,
      "metalness": 0,
      "double": true
    },
    "leafLight": {
      "color": "#6b8354",
      "roughness": 0.76,
      "metalness": 0,
      "double": true
    },
    "soil": {
      "color": "#3c3028",
      "roughness": 0.76,
      "metalness": 0,
      "double": true
    },
    "fruitA": {
      "color": "#a9543b",
      "roughness": 0.76,
      "metalness": 0,
      "double": true
    },
    "fruitB": {
      "color": "#cfad63",
      "roughness": 0.76,
      "metalness": 0,
      "double": true
    },
    "bottle": {
      "color": "#556b60",
      "roughness": 0.76,
      "metalness": 0,
      "double": true
    },
    "label": {
      "color": "#ded5bd",
      "roughness": 0.76,
      "metalness": 0,
      "double": true
    },
    "screen": {
      "color": "#1c2528",
      "roughness": 0.16,
      "metalness": 0.22
    },
    "mirror": {
      "color": "#f0f3f0",
      "roughness": 0.045,
      "metalness": 1,
      "mirror": true
    },
    "glow": {
      "color": "#fff0d6",
      "roughness": 0.4,
      "metalness": 0,
      "emissive": "#ffdaa1"
    }
  },
  "catalogue": {
    "downlight": "downlight",
    "pendant": "pendant",
    "tableLamp": "tableLamp",
    "floorLamp": "floorLamp",
    "romanBlind": "romanBlind",
    "switch": "switch",
    "socket": "socket",
    "rug": "rug",
    "cushion": "cushion",
    "throw": "throw",
    "duvet": "duvet",
    "bookStack": "bookStack",
    "art": "art",
    "plant": "plant",
    "coffeeTable": "coffeeTable",
    "tvUnit": "tvUnit",
    "stool": "stool",
    "kettle": "kettle",
    "toaster": "toaster",
    "board": "board",
    "fruit": "fruit",
    "mirror": "mirror",
    "towel": "towel",
    "toiletries": "toiletries",
    "roll": "roll",
    "lampShelf": "lampShelf"
  },
  "fittings": {
    "downlight": {"lumens":450,"halfAngle":29,"sourceDrop":0.009},
    "ip-downlight": {"lumens":450,"halfAngle":29,"sourceDrop":0.009},
    "opaque-pendant": {"lumens":800,"halfAngle":41,"sourceDrop":0.19},
    "opal-pendant": {"lumens":800,"sourceDrop":0.115},
    "flush": {"lumens":1100,"sourceDrop":0.10}
  },
  "roomTypes": {
    "lobby": {
      "ceiling": "downlight",
      "window": "romanBlind"
    },
    "kitchen": {
      "ceiling": "downlight",
      "accent": "pendant",
      "window": "romanBlind"
    },
    "living": {
      "ceiling": "downlight",
      "accent": "floorLamp",
      "window": "romanBlind"
    },
    "study": {
      "ceiling": "pendant",
      "window": "romanBlind"
    },
    "bedroom": {
      "ceiling": "pendant",
      "accent": "tableLamp",
      "window": "romanBlind"
    },
    "bathroom": {
      "ceiling": "downlight",
      "window": "romanBlind"
    },
    "service": {
      "ceiling": "downlight",
      "window": "romanBlind"
    }
  },
  "collisions": {
    "floorLamp": [
      0.3,
      0.3
    ],
    "plant": [
      0.23,
      0.23
    ],
    "stool": [
      0.34,
      0.34
    ],
    "coffeeTable": [
      1.02,
      0.51
    ],
    "tvUnit": [
      1.29,
      0.27
    ]
  },
  "rooms": [
    {
      "name": "Hall",
      "type": "lobby",
      "level": 0,
      "items": [
        [
          "ceiling",
          6.08,
          -0.63,
          3.257,
          0,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "ceiling",
          5.81,
          1.53,
          2.693,
          0,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "ceiling",
          5.83,
          3.68,
          2.693,
          0,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "socket",
          4.999,
          2.67,
          0.31,
          90,
          1,
          1,
          1,
          0,
          0
        ]
      ]
    },
    {
      "name": "Kitchen / Dining",
      "type": "kitchen",
      "level": 0,
      "items": [
        [
          "ceiling",
          4.49,
          5.49,
          2.694,
          0,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "ceiling",
          7.08,
          5.7,
          2.694,
          0,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "ceiling",
          4.32,
          8.69,
          2.694,
          0,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "ceiling",
          7.21,
          8.48,
          2.694,
          0,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "accent",
          6.02,
          6.65,
          2.696,
          0,
          0.72,
          0.9,
          0.72,
          0,
          0
        ],
        [
          "accent",
          6.02,
          7.58,
          2.696,
          0,
          0.72,
          0.9,
          0.72,
          0,
          0
        ],
        [
          "accent",
          2.356,
          7.415,
          2.697,
          0,
          1.08,
          1.06,
          1.08,
          0,
          0
        ],
        [
          "kettle",
          6.48,
          4.77,
          0.929,
          -21,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "toaster",
          6.89,
          4.77,
          0.929,
          0,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "board",
          7.31,
          4.83,
          0.929,
          -11,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "fruit",
          6.13,
          7.78,
          0.93,
          21,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "stool",
          5.2,
          6.67,
          0,
          0,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "stool",
          5.2,
          7.54,
          0,
          0,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "socket",
          6.57,
          4.535,
          1.104,
          180,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "socket",
          8.194,
          6.26,
          1.106,
          -90,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "socket",
          3.6,
          5.305,
          0.31,
          180,
          1,
          1,
          1,
          0,
          0
        ]
      ]
    },
    {
      "name": "Sitting Room",
      "type": "living",
      "level": 0,
      "items": [
        [
          "accent",
          0.74,
          4.57,
          0,
          0,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "rug",
          2.49,
          2.52,
          0.012,
          0,
          2.8,
          1,
          2.54,
          0,
          0
        ],
        [
          "cushion",
          1.57,
          0.82,
          0.648,
          6,
          0.86,
          0.92,
          1,
          8,
          -11
        ],
        [
          "cushion",
          2.83,
          0.83,
          0.66,
          -8,
          0.86,
          0.9,
          1,
          8,
          11
        ],
        [
          "cushion",
          0.746,
          2.73,
          0.65,
          -87,
          0.86,
          0.89,
          1,
          10,
          7
        ],
        [
          "throw",
          3,
          1.11,
          0.54,
          2,
          0.8,
          0.85,
          0.86,
          0,
          0
        ],
        [
          "bookStack",
          2.45,
          3.255,
          0.43,
          -6,
          0.9,
          0.9,
          0.9,
          0,
          0
        ],
        [
          "art",
          1.16,
          5.077,
          1.62,
          0,
          1.1,
          0.91,
          1,
          0,
          0
        ],
        [
          "plant",
          1.7,
          4.83,
          0,
          15,
          0.88,
          0.88,
          0.88,
          0,
          0
        ],
        [
          "socket",
          1.71,
          5.09,
          0.31,
          0,
          1,
          1,
          1,
          0,
          0
        ]
      ]
    },
    {
      "name": "Living Room",
      "type": "living",
      "level": 0,
      "items": [
        [
          "accent",
          0.9,
          14.96,
          0,
          0,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "ceiling",
          4.68,
          12.68,
          3.254,
          0,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "rug",
          2.34,
          12.65,
          0.014,
          -6,
          2.3,
          1,
          2.36,
          0,
          0
        ],
        [
          "cushion",
          1.18,
          13.2,
          0.66,
          -107,
          0.86,
          0.92,
          1,
          8,
          -5
        ],
        [
          "cushion",
          1.46,
          13.97,
          0.64,
          -104,
          0.89,
          0.92,
          1,
          8,
          11
        ],
        [
          "throw",
          1.59,
          13.91,
          0.54,
          253,
          0.83,
          0.9,
          0.82,
          0,
          0
        ],
        [
          "coffeeTable",
          2.85,
          12.52,
          0,
          -12,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "bookStack",
          2.7,
          12.5,
          0.436,
          -8,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "tvUnit",
          5,
          10.52,
          0,
          -90,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "plant",
          4.86,
          9.98,
          0,
          25,
          0.86,
          0.86,
          0.86,
          0,
          0
        ],
        [
          "art",
          0.656,
          12.93,
          1.76,
          90,
          0.98,
          0.89,
          1,
          0,
          0
        ],
        [
          "socket",
          5.175,
          10.52,
          0.31,
          -90,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "window",
          2.92,
          11.62,
          3.25,
          0,
          1.4,
          0.8,
          0.85,
          90,
          0
        ]
      ]
    },
    {
      "name": "Study",
      "type": "study",
      "level": 0,
      "items": [
        [
          "ceiling",
          9.4,
          2.44,
          2.699,
          0,
          0.79,
          0.8,
          0.79,
          0,
          0
        ],
        [
          "socket",
          11.435,
          3.95,
          0.99,
          -90,
          1,
          1,
          1,
          0,
          0
        ]
      ]
    },
    {
      "name": "Utility",
      "type": "service",
      "level": 0,
      "items": [
        [
          "ceiling",
          9.68,
          8.28,
          2.695,
          0,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "ceiling",
          10.06,
          10.3,
          3.255,
          0,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "socket",
          11.44,
          7.88,
          1.1,
          -90,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "socket",
          9.88,
          10.984,
          1.09,
          0,
          1,
          1,
          1,
          0,
          0
        ]
      ]
    },
    {
      "name": "Plant Room",
      "type": "service",
      "level": 0,
      "items": [
        [
          "ceiling",
          6.82,
          10.36,
          3.256,
          0,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "socket",
          6.58,
          9.853,
          0.31,
          180,
          1,
          1,
          1,
          0,
          0
        ]
      ]
    },
    {
      "name": "Pantry",
      "type": "service",
      "level": 0,
      "items": [
        [
          "ceiling",
          8.74,
          5.61,
          2.695,
          0,
          1,
          1,
          1,
          0,
          0
        ]
      ]
    },
    {
      "name": "WC",
      "type": "bathroom",
      "level": 0,
      "items": [
        [
          "ceiling",
          10.44,
          5.54,
          2.693,
          0,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "mirror",
          11.428,
          4.96,
          1.48,
          -90,
          0.75,
          0.88,
          1,
          0,
          0
        ],
        [
          "towel",
          10.87,
          4.535,
          1.12,
          180,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "toiletries",
          11.26,
          4.75,
          0.856,
          90,
          0.72,
          0.77,
          0.72,
          0,
          0
        ],
        [
          "roll",
          11.4,
          5.57,
          0.7,
          -90,
          1,
          1,
          1,
          0,
          0
        ]
      ]
    },
    {
      "name": "Landing",
      "type": "lobby",
      "level": 1,
      "items": [
        [
          "ceiling",
          6.16,
          4.6,
          2.596,
          0,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "socket",
          8.59,
          4.32,
          0.31,
          -90,
          1,
          1,
          1,
          0,
          0
        ]
      ]
    },
    {
      "name": "Dressing Lobby",
      "type": "lobby",
      "level": 1,
      "items": [
        [
          "ceiling",
          4.26,
          3.82,
          2.596,
          0,
          1,
          1,
          1,
          0,
          0
        ]
      ]
    },
    {
      "name": "Walk-in Wardrobe",
      "type": "service",
      "level": 1,
      "items": [
        [
          "ceiling",
          2.63,
          1.54,
          2.596,
          0,
          1,
          1,
          1,
          0,
          0
        ]
      ]
    },
    {
      "name": "Linen Cupboard",
      "type": "service",
      "level": 1,
      "items": [
        [
          "ceiling",
          5.34,
          6.18,
          2.596,
          0,
          0.76,
          0.76,
          0.76,
          0,
          0
        ]
      ]
    },
    {
      "name": "First-floor Plant Room",
      "type": "service",
      "level": 1,
      "items": [
        [
          "ceiling",
          10.16,
          5.02,
          2.596,
          0,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "socket",
          11.44,
          4.71,
          0.31,
          -90,
          1,
          1,
          1,
          0,
          0
        ]
      ]
    },
    {
      "name": "Master Bedroom",
      "type": "bedroom",
      "level": 1,
      "items": [
        [
          "ceiling",
          2.12,
          7.69,
          2.596,
          0,
          0.89,
          0.89,
          0.89,
          0,
          0
        ],
        [
          "duvet",
          3.35,
          7.66,
          0.483,
          90,
          1.775,
          1,
          1.725,
          0,
          0
        ],
        [
          "accent",
          4.2745,
          6.54,
          0.573,
          0,
          0.83,
          0.88,
          0.83,
          0,
          0
        ],
        [
          "accent",
          4.2745,
          8.780000000000001,
          0.573,
          0,
          0.83,
          0.88,
          0.83,
          0,
          0
        ],
        [
          "art",
          4.59,
          7.66,
          1.72,
          -90,
          1.02,
          0.86,
          1,
          0,
          0
        ],
        [
          "socket",
          4.59,
          8.89,
          0.3,
          -90,
          1,
          1,
          1,
          0,
          0
        ]
      ]
    },
    {
      "name": "Bedroom 3",
      "type": "bedroom",
      "level": 1,
      "items": [
        [
          "ceiling",
          9.49,
          2.36,
          2.596,
          0,
          0.89,
          0.89,
          0.89,
          0,
          0
        ],
        [
          "duvet",
          8.702,
          1.643,
          0.483,
          -90,
          1.47,
          1,
          1.7349999999999999,
          0,
          0
        ],
        [
          "accent",
          7.7725,
          2.6105,
          0.573,
          0,
          0.83,
          0.88,
          0.83,
          0,
          0
        ],
        [
          "accent",
          7.7725,
          0.6755,
          0.573,
          0,
          0.83,
          0.88,
          0.83,
          0,
          0
        ],
        [
          "art",
          7.505,
          1.643,
          1.67,
          90,
          1.02,
          0.86,
          1,
          0,
          0
        ],
        [
          "socket",
          7.505,
          2.72,
          0.3,
          90,
          1,
          1,
          1,
          0,
          0
        ]
      ]
    },
    {
      "name": "Bedroom 4",
      "type": "bedroom",
      "level": 1,
      "items": [
        [
          "ceiling",
          9.51,
          7.69,
          2.596,
          0,
          0.89,
          0.89,
          0.89,
          0,
          0
        ],
        [
          "duvet",
          10.206999999999999,
          7.98,
          0.483,
          90,
          1.47,
          1,
          1.7349999999999999,
          0,
          0
        ],
        [
          "accent",
          11.1365,
          7.0125,
          0.573,
          0,
          0.83,
          0.88,
          0.83,
          0,
          0
        ],
        [
          "accent",
          11.1365,
          8.9475,
          0.573,
          0,
          0.83,
          0.88,
          0.83,
          0,
          0
        ],
        [
          "art",
          11.44,
          7.98,
          1.67,
          -90,
          1.02,
          0.86,
          1,
          0,
          0
        ],
        [
          "socket",
          11.44,
          6.82,
          0.3,
          -90,
          1,
          1,
          1,
          0,
          0
        ]
      ]
    },
    {
      "name": "En Suite",
      "type": "bathroom",
      "level": 1,
      "items": [
        [
          "ceiling",
          1.81,
          4.07,
          2.596,
          0,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "mirror",
          2.12,
          2.925,
          1.48,
          180,
          1.35,
          0.9,
          1,
          0,
          0
        ],
        [
          "towel",
          2.03,
          5.025,
          1.15,
          0,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "toiletries",
          1.97,
          3.012,
          0.857,
          0,
          0.7,
          0.7,
          0.7,
          0,
          0
        ],
        [
          "roll",
          0.365,
          3.928,
          0.7,
          90,
          1,
          1,
          1,
          0,
          0
        ]
      ]
    },
    {
      "name": "Bathroom",
      "type": "bathroom",
      "level": 1,
      "items": [
        [
          "ceiling",
          6.33,
          7.61,
          2.596,
          0,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "ceiling",
          5.59,
          8.98,
          2.596,
          0,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "mirror",
          7.187,
          7.43,
          1.5,
          -90,
          0.87,
          0.94,
          1,
          0,
          0
        ],
        [
          "towel",
          4.71,
          6.997,
          1.12,
          90,
          1,
          1,
          1,
          0,
          0
        ],
        [
          "toiletries",
          7.11,
          7.265,
          0.854,
          90,
          0.72,
          0.77,
          0.72,
          0,
          0
        ],
        [
          "roll",
          5.95,
          9.73,
          0.7,
          0,
          1,
          1,
          1,
          0,
          0
        ]
      ]
    }
  ],
  "windows": [
    [
      "Sitting Room",
      2.25,
      0.354,
      2.15,
      180,
      1.04
    ],
    [
      "Study",
      9.55,
      0.354,
      2.15,
      180,
      1.04
    ],
    [
      "Sitting Room",
      0.355,
      2.415,
      2.124,
      90,
      2.76
    ],
    [
      "Hall",
      4.61,
      -0.65,
      2.13,
      90,
      0.62
    ],
    [
      "Hall",
      7.49,
      -0.65,
      2.13,
      -90,
      0.62
    ],
    [
      "Kitchen / Dining",
      0.355,
      7.63,
      2.22,
      90,
      2.76
    ],
    [
      "Living Room",
      0.656,
      11.395,
      2.12,
      90,
      0.64
    ],
    [
      "Living Room",
      0.656,
      14.145,
      2.12,
      90,
      0.64
    ],
    [
      "Living Room",
      3.575,
      15.137,
      2.23,
      0,
      4.07
    ],
    [
      "Living Room",
      5.245,
      13.495,
      2.23,
      -90,
      3.99
    ],
    [
      "WC",
      11.445,
      6.08,
      2.124,
      -90,
      0.93
    ],
    [
      "Utility",
      11.445,
      8.58,
      2.124,
      -90,
      0.93
    ],
    [
      "Utility",
      10.4,
      10.99,
      2.16,
      0,
      0.94
    ],
    [
      "Walk-in Wardrobe",
      2.25,
      0.354,
      2.335,
      180,
      1.04
    ],
    [
      "Landing",
      5.9,
      0.354,
      2.335,
      180,
      1.04
    ],
    [
      "Bedroom 3",
      9.55,
      0.354,
      2.335,
      180,
      1.04
    ],
    [
      "Master Bedroom",
      2.35,
      9.735,
      2.335,
      0,
      1.04
    ],
    [
      "Bathroom",
      5.626,
      9.735,
      2.335,
      0,
      0.88
    ],
    [
      "Bedroom 4",
      9.4,
      9.735,
      2.335,
      0,
      1.04
    ],
    [
      "En Suite",
      0.355,
      3.58,
      2.335,
      90,
      1.04
    ],
    [
      "Master Bedroom",
      0.355,
      6.245,
      2.335,
      90,
      1.04
    ],
    [
      "Master Bedroom",
      0.355,
      8.695,
      2.335,
      90,
      1.04
    ]
  ],
  "wallPanels": [
    [
      "WC",
      "tile",
      9.306,
      4.537,
      10.2,
      4.537,
      0,
      2.696
    ],
    [
      "WC",
      "tile",
      9.306,
      4.537,
      9.306,
      5.435,
      0,
      2.696
    ],
    [
      "WC",
      "tile",
      11.438,
      4.535,
      11.438,
      5.59,
      0,
      1.2
    ],
    [
      "WC",
      "tile",
      11.438,
      5.59,
      11.438,
      6.54,
      0,
      1.065
    ],
    [
      "En Suite",
      "tile",
      0.358,
      4.105,
      0.358,
      5.022,
      0,
      2.596
    ],
    [
      "En Suite",
      "tile",
      0.358,
      5.022,
      1.34,
      5.022,
      0,
      2.596
    ],
    [
      "En Suite",
      "tile",
      0.358,
      2.918,
      0.358,
      3.03,
      0,
      1.2
    ],
    [
      "En Suite",
      "tile",
      0.358,
      3.03,
      0.358,
      4.105,
      0,
      0.853
    ],
    [
      "En Suite",
      "tile",
      1.43,
      2.923,
      2.83,
      2.923,
      0,
      1.2
    ],
    [
      "Bathroom",
      "tile",
      6.272,
      9.732,
      7.192,
      9.732,
      0,
      2.596
    ],
    [
      "Bathroom",
      "tile",
      7.192,
      8.776,
      7.192,
      9.732,
      0,
      2.596
    ],
    [
      "Bathroom",
      "tile",
      5.02,
      9.733,
      6.15,
      9.733,
      0,
      0.855
    ],
    [
      "Bathroom",
      "tile",
      7.192,
      7,
      7.192,
      7.91,
      0,
      1.2
    ],
    [
      "Kitchen / Dining",
      "quartz",
      8.193,
      6.045,
      8.193,
      7.932,
      0.926,
      1.795
    ],
    [
      "Kitchen / Dining",
      "quartz",
      5.755,
      6.73,
      5.755,
      7.73,
      0.926,
      1.026
    ],
    [
      "Utility",
      "tile",
      9.607,
      10.987,
      10.987,
      10.987,
      0.926,
      1.143
    ]
  ],
  "switch": {
    "model": "switch",
    "height": 1.2
  },
  "switches": [
    [
      0,
      4.892,
      1.72,
      -90
    ],
    [
      0,
      6.27,
      4.31,
      0
    ],
    [
      0,
      7.51,
      3.17,
      90
    ],
    [
      0,
      8.19,
      6.17,
      -90
    ],
    [
      0,
      8.31,
      7.84,
      90
    ],
    [
      0,
      10.67,
      6.74,
      180
    ],
    [
      0,
      7.95,
      10.985,
      0
    ],
    [
      0,
      9.66,
      10.985,
      0
    ],
    [
      0,
      7.19,
      -1.242,
      180
    ],
    [
      1,
      4.888,
      4.44,
      -90
    ],
    [
      1,
      4.9,
      2.922,
      180
    ],
    [
      1,
      4.088,
      4.472,
      0
    ],
    [
      1,
      3.585,
      2.977,
      -90
    ],
    [
      1,
      5.974,
      5.783,
      0
    ],
    [
      1,
      6.143,
      5.902,
      180
    ],
    [
      1,
      8.397,
      5.903,
      180
    ],
    [
      1,
      8.586,
      4.188,
      0
    ],
    [
      1,
      8.711,
      5.46,
      90
    ],
    [
      0,
      0.36,
      6.03,
      90
    ],
    [
      0,
      1.22,
      15.137,
      0
    ],
    [
      0,
      5.235,
      11.414,
      -90
    ]
  ]
}
};
