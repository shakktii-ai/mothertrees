/**
 * Maharashtra State Boundary + All 36 Districts (Census 2011 / MH Admin baseline)
 * plus sample Range & Beat polygons for immediate verification & map rendering.
 * Official department GeoJSON / Shapefile conversions can be imported via /admin/master.
 */

function boxPoly(minLng, minLat, maxLng, maxLat) {
  return {
    type: 'Polygon',
    coordinates: [
      [
        [minLng, minLat],
        [maxLng, minLat],
        [maxLng, maxLat],
        [minLng, maxLat],
        [minLng, minLat],
      ],
    ],
  };
}

function centerBox(lng, lat, halfW = 0.38, halfH = 0.34) {
  return boxPoly(
    Number((lng - halfW).toFixed(4)),
    Number((lat - halfH).toFixed(4)),
    Number((lng + halfW).toFixed(4)),
    Number((lat + halfH).toFixed(4))
  );
}

// Maharashtra State outer polygon (covers Konkan, Western Ghats, Marathwada, Khandesh, Vidarbha)
export const MAHARASHTRA_STATE_BOUNDARY = {
  level: 'STATE',
  code: 'MH-STATE',
  name: 'Maharashtra',
  nameMr: 'महाराष्ट्र',
  parentCode: '',
  districtName: '',
  geometry: {
    type: 'Polygon',
    coordinates: [
      [
        [72.6, 20.1],
        [73.5, 21.8],
        [74.4, 22.05],
        [76.2, 21.65],
        [77.8, 21.85],
        [79.6, 21.65],
        [80.95, 21.25],
        [80.95, 19.3],
        [80.35, 18.7],
        [79.5, 19.1],
        [78.0, 19.6],
        [77.4, 18.5],
        [76.7, 17.7],
        [75.8, 17.0],
        [74.4, 16.5],
        [73.7, 15.65],
        [73.2, 16.0],
        [72.75, 18.0],
        [72.6, 20.1],
      ],
    ],
  },
};

export const MAHARASHTRA_DISTRICTS_36 = [
  { code: 'MH-D01', name: 'Gadchiroli', nameMr: 'गडचिरोली', lat: 20.18, lng: 80.0, hw: 0.72, hh: 0.85 },
  { code: 'MH-D02', name: 'Chandrapur', nameMr: 'चंद्रपूर', lat: 19.96, lng: 79.3, hw: 0.48, hh: 0.48 },
  { code: 'MH-D03', name: 'Gondia', nameMr: 'गोंदिया', lat: 21.45, lng: 80.2, hw: 0.42, hh: 0.35 },
  { code: 'MH-D04', name: 'Bhandara', nameMr: 'भंडारा', lat: 21.17, lng: 79.65, hw: 0.34, hh: 0.3 },
  { code: 'MH-D05', name: 'Nagpur', nameMr: 'नागपूर', lat: 21.15, lng: 79.09, hw: 0.45, hh: 0.38 },
  { code: 'MH-D06', name: 'Wardha', nameMr: 'वर्धा', lat: 20.74, lng: 78.6, hw: 0.36, hh: 0.32 },
  { code: 'MH-D07', name: 'Yavatmal', nameMr: 'यवतमाळ', lat: 20.39, lng: 78.12, hw: 0.55, hh: 0.42 },
  { code: 'MH-D08', name: 'Amravati', nameMr: 'अमरावती', lat: 21.25, lng: 77.45, hw: 0.58, hh: 0.48 },
  { code: 'MH-D09', name: 'Akola', nameMr: 'अकोला', lat: 20.7, lng: 77.0, hw: 0.35, hh: 0.32 },
  { code: 'MH-D10', name: 'Washim', nameMr: 'वाशिम', lat: 20.11, lng: 77.13, hw: 0.35, hh: 0.32 },
  { code: 'MH-D11', name: 'Buldhana', nameMr: 'बुलढाणा', lat: 20.53, lng: 76.18, hw: 0.45, hh: 0.48 },
  { code: 'MH-D12', name: 'Jalgaon', nameMr: 'जळगाव', lat: 21.0, lng: 75.56, hw: 0.55, hh: 0.42 },
  { code: 'MH-D13', name: 'Dhule', nameMr: 'धुळे', lat: 20.9, lng: 74.77, hw: 0.42, hh: 0.38 },
  { code: 'MH-D14', name: 'Nandurbar', nameMr: 'नंदुरबार', lat: 21.55, lng: 74.24, hw: 0.48, hh: 0.42 },
  { code: 'MH-D15', name: 'Nashik', nameMr: 'नाशिक', lat: 20.0, lng: 73.79, hw: 0.58, hh: 0.5 },
  { code: 'MH-D16', name: 'Palghar', nameMr: 'पालघर', lat: 19.7, lng: 72.95, hw: 0.34, hh: 0.4 },
  { code: 'MH-D17', name: 'Thane', nameMr: 'ठाणे', lat: 19.35, lng: 73.3, hw: 0.35, hh: 0.32 },
  { code: 'MH-D18', name: 'Mumbai City', nameMr: 'मुंबई शहर', lat: 18.96, lng: 72.83, hw: 0.08, hh: 0.08 },
  { code: 'MH-D19', name: 'Mumbai Suburban', nameMr: 'मुंबई उपनगर', lat: 19.15, lng: 72.88, hw: 0.14, hh: 0.12 },
  { code: 'MH-D20', name: 'Raigad', nameMr: 'रायगड', lat: 18.51, lng: 73.18, hw: 0.35, hh: 0.45 },
  { code: 'MH-D21', name: 'Ratnagiri', nameMr: 'रत्नागिरी', lat: 17.25, lng: 73.45, hw: 0.35, hh: 0.68 },
  { code: 'MH-D22', name: 'Sindhudurg', nameMr: 'सिंधुदुर्ग', lat: 16.17, lng: 73.7, hw: 0.35, hh: 0.45 },
  { code: 'MH-D23', name: 'Pune', nameMr: 'पुणे', lat: 18.52, lng: 73.86, hw: 0.56, hh: 0.48 },
  { code: 'MH-D24', name: 'Satara', nameMr: 'सातारा', lat: 17.69, lng: 74.0, hw: 0.48, hh: 0.42 },
  { code: 'MH-D25', name: 'Sangli', nameMr: 'सांगली', lat: 16.85, lng: 74.58, hw: 0.45, hh: 0.32 },
  { code: 'MH-D26', name: 'Kolhapur', nameMr: 'कोल्हापूर', lat: 16.7, lng: 74.15, hw: 0.4, hh: 0.42 },
  { code: 'MH-D27', name: 'Solapur', nameMr: 'सोलापूर', lat: 17.66, lng: 75.91, hw: 0.56, hh: 0.45 },
  { code: 'MH-D28', name: 'Ahilyanagar', nameMr: 'अहिल्यानगर', lat: 19.1, lng: 74.75, hw: 0.58, hh: 0.52 },
  { code: 'MH-D29', name: 'Chhatrapati Sambhajinagar', nameMr: 'छत्रपती संभाजीनगर', lat: 19.88, lng: 75.34, hw: 0.48, hh: 0.42 },
  { code: 'MH-D30', name: 'Jalna', nameMr: 'जालना', lat: 19.84, lng: 75.88, hw: 0.38, hh: 0.38 },
  { code: 'MH-D31', name: 'Beed', nameMr: 'बीड', lat: 18.99, lng: 75.76, hw: 0.5, hh: 0.38 },
  { code: 'MH-D32', name: 'Dharashiv', nameMr: 'धाराशिव', lat: 18.18, lng: 76.04, hw: 0.4, hh: 0.38 },
  { code: 'MH-D33', name: 'Latur', nameMr: 'लातूर', lat: 18.4, lng: 76.56, hw: 0.38, hh: 0.34 },
  { code: 'MH-D34', name: 'Parbhani', nameMr: 'परभणी', lat: 19.27, lng: 76.77, hw: 0.36, hh: 0.34 },
  { code: 'MH-D35', name: 'Hingoli', nameMr: 'हिंगोली', lat: 19.72, lng: 77.15, hw: 0.32, hh: 0.3 },
  { code: 'MH-D36', name: 'Nanded', nameMr: 'नांदेड', lat: 19.14, lng: 77.32, hw: 0.45, hh: 0.48 },
].map((d) => ({
  level: 'DISTRICT',
  code: d.code,
  name: d.name,
  nameMr: d.nameMr,
  parentCode: 'MH-STATE',
  districtName: d.name,
  rangeName: '',
  lat: d.lat,
  lng: d.lng,
  geometry: centerBox(d.lng, d.lat, d.hw, d.hh),
}));

export const SAMPLE_RANGES_AND_BEATS = [
  {
    level: 'RANGE',
    code: 'MH-RNG-ALLAPALLI',
    name: 'Allapalli',
    nameMr: 'अल्लापल्ली',
    parentCode: 'MH-D01',
    districtName: 'Gadchiroli',
    rangeName: 'Allapalli',
    geometry: centerBox(80.03, 19.42, 0.45, 0.45),
    isSample: true,
  },
  {
    level: 'BEAT',
    code: 'MH-BT-ALLAPALLI-N',
    name: 'Allapalli North',
    nameMr: 'अल्लापल्ली उत्तर',
    parentCode: 'MH-RNG-ALLAPALLI',
    districtName: 'Gadchiroli',
    rangeName: 'Allapalli',
    geometry: centerBox(80.03, 19.45, 0.25, 0.25),
    isSample: true,
  },
  {
    level: 'RANGE',
    code: 'MH-RNG-TADOBA',
    name: 'Moharli',
    nameMr: 'मोहर्ली',
    parentCode: 'MH-D02',
    districtName: 'Chandrapur',
    rangeName: 'Moharli',
    geometry: centerBox(79.32, 20.18, 0.32, 0.32),
    isSample: true,
  },
  {
    level: 'BEAT',
    code: 'MH-BT-MOHARLI-1',
    name: 'Moharli East',
    nameMr: 'मोहर्ली पूर्व',
    parentCode: 'MH-RNG-TADOBA',
    districtName: 'Chandrapur',
    rangeName: 'Moharli',
    geometry: centerBox(79.34, 20.19, 0.16, 0.16),
    isSample: true,
  },
  {
    level: 'RANGE',
    code: 'MH-RNG-PAUD',
    name: 'Paud',
    nameMr: 'पौड',
    parentCode: 'MH-D23',
    districtName: 'Pune',
    rangeName: 'Paud',
    geometry: centerBox(73.62, 18.53, 0.28, 0.25),
    isSample: true,
  },
  {
    level: 'BEAT',
    code: 'MH-BT-MULSHI',
    name: 'Mulshi Beat',
    nameMr: 'मुळशी बीट',
    parentCode: 'MH-RNG-PAUD',
    districtName: 'Pune',
    rangeName: 'Paud',
    geometry: centerBox(73.55, 18.51, 0.16, 0.15),
    isSample: true,
  },
  {
    level: 'RANGE',
    code: 'MH-RNG-MELGHAT',
    name: 'Chikhaldara',
    nameMr: 'चिखलदरा',
    parentCode: 'MH-D08',
    districtName: 'Amravati',
    rangeName: 'Chikhaldara',
    geometry: centerBox(77.32, 21.4, 0.32, 0.3),
    isSample: true,
  },
];
