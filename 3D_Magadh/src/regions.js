// Change the project name here.
export const PROJECT = {
  name: 'Magadh',
  hindi: 'मगध',
  tagline: 'Where history, faith and enlightenment meet',
};

export const BIHAR = { center: [85.6, 25.7], zoom: 6.6, pitch: 0, bearing: 0 };

export const REGIONS = {
  all: { name: 'Explore all', view: { center: [85.25, 24.9], zoom: 9.7, pitch: 50, bearing: 0 } },
  rajgir: { name: 'Rajgir', view: { center: [85.432, 25.008], zoom: 13, pitch: 64, bearing: 8 } },
  nalanda: { name: 'Nalanda', view: { center: [85.444, 25.137], zoom: 15, pitch: 58, bearing: 0 } },
  gaya: { name: 'Gaya', view: { center: [85.006, 24.785], zoom: 13.6, pitch: 62, bearing: -20 } },
  'bodh-gaya': { name: 'Bodh Gaya', view: { center: [84.987, 24.6935], zoom: 15.2, pitch: 62, bearing: -25 } },
};

// Every place belongs to the nearest region centre.
export const regionOf = ([lng, lat]) =>
  Object.entries(REGIONS)
    .filter(([id]) => id !== 'all')
    .map(([id, { view }]) => [id, Math.hypot(lng - view.center[0], lat - view.center[1])])
    .sort((a, b) => a[1] - b[1])[0][0];

// These keep their labels when the whole region is in view.
export const MAJOR = ['shanti-stupa', 'nalanda', 'jal-mandir', 'vishnupad', 'mahabodhi', 'lomas-rishi'];

export const INTROS = {
  magadh: {
    ...PROJECT,
    shots: [
      { caption: 'The Magadh region, Bihar', center: [85.25, 24.92], zoom: 9.4, pitch: 45, bearing: 0, duration: 5000 },
      { caption: 'The Rajgir hills', center: [85.43, 25.005], zoom: 12.7, pitch: 70, bearing: -28, duration: 5000 },
      { caption: 'The ruins of Nalanda', center: [85.444, 25.1365], zoom: 15.6, pitch: 62, bearing: 20, duration: 5000 },
      { caption: 'Gaya and the Falgu River', center: [85.01, 24.785], zoom: 13.3, pitch: 62, bearing: -45, duration: 6500 },
      { caption: 'Vishnupad Mandir', center: [85.00925, 24.7774], zoom: 18, pitch: 68, bearing: -65, duration: 5500 },
      {
        caption: 'Mahabodhi Temple and the Bodhi Tree',
        center: [84.9913, 24.69593],
        zoom: 17.5,
        pitch: 66,
        bearing: -60,
        duration: 6500,
      },
      { caption: 'The Great Buddha', center: [84.98181, 24.69047], zoom: 18, pitch: 70, bearing: 15, duration: 5000 },
      { ...REGIONS.all.view, duration: 4500 },
    ],
  },
  rajgir: {
    name: 'Rajgir',
    hindi: 'राजगीर',
    tagline: 'The ancient city of hills, heritage and enlightenment',
    shots: [
      { caption: 'Nalanda district, Bihar', center: [85.42, 25.04], zoom: 10.2, pitch: 45, bearing: 0, duration: 6000 },
      { caption: 'The Rajgir hills', center: [85.425, 25.005], zoom: 12.7, pitch: 70, bearing: -28, duration: 6000 },
      {
        caption: 'Vishwa Shanti Stupa, Ratnagiri Hill',
        center: [85.44459, 25.0045],
        zoom: 17.2,
        pitch: 70,
        bearing: 40,
        duration: 7000,
      },
      { ...REGIONS.rajgir.view, duration: 5000 },
    ],
  },
};

export const TOURS = {
  magadh: {
    name: 'Complete Magadh',
    stops: [
      'shanti-stupa',
      'nalanda',
      'jal-mandir',
      'lomas-rishi',
      'vishnupad',
      'mahabodhi',
      'bodhi-tree',
      'great-buddha',
    ],
  },
  gaya: { name: 'Gaya spiritual heritage', stops: ['vishnupad', 'mangla-gauri'] },
  'bodh-gaya': { name: 'Bodh Gaya enlightenment', stops: ['mahabodhi', 'bodhi-tree', 'great-buddha'] },
  rajgir: {
    name: 'Rajgir',
    stops: ['shanti-stupa', 'vulture-peak', 'venuvana', 'son-bhandar', 'ghora-katora', 'glass-bridge'],
  },
};
