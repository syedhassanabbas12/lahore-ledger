// Every business in the walk is invented. The street plan and building footprints are real.
export type Place = { id: string; name: string; ur: string; kind: string; color: string; near: number; side: -1 | 1; hello: string; act: string; done: string };

/** `near` is metres along the road from the Mini Market end. side -1 is the left kerb going south. */
export const places: Place[] = [
  { id: 'chai', name: 'Kettle Chacha', ur: 'کیتلی چاچا', kind: 'Chai khana', color: '#1f6d5b', near: 330, side: 1, hello: 'Steam, clinking cups and a cricket argument in the corner.', act: 'Order a doodh patti', done: 'Strong, sweet and too hot to rush. Chacha says the first cup is for the guest.' },
  { id: 'books', name: 'Purani Kitab', ur: 'پرانی کتاب', kind: 'Bookshop', color: '#6a3b2a', near: 480, side: -1, hello: 'Old paper, a slow fan, and someone reading on the floor.', act: 'Open the street’s story', done: 'The road is named after Air Commodore Muhammad Mahmood Alam, a Pakistan Air Force flying ace.' },
  { id: 'cloth', name: 'Resham Tara', ur: 'ریشم تارا', kind: 'Boutique', color: '#a02f5d', near: 610, side: 1, hello: 'Bolts of lawn and khaddar in every colour.', act: 'Try a new colour', done: 'It suits you. Wear it out.' },
  { id: 'art', name: 'Rang Khana', ur: 'رنگ خانہ', kind: 'Art gallery', color: '#2f4f8f', near: 760, side: -1, hello: 'White walls, loud paintings.', act: 'Look closely', done: 'Kites over rooftops, painted from memory. The artist grew up near Bhati Gate.' },
  { id: 'kulfi', name: 'Kulfi Wali Gali', ur: 'قلفی والی گلی', kind: 'Kulfi and falooda', color: '#c2571f', near: 930, side: 1, hello: 'Cold marble, warm crowd.', act: 'Ask for a falooda', done: 'Rose syrup, basil seeds, noodles, kulfi. Eat it before it melts.' },
  { id: 'music', name: 'Sur Mandal', ur: 'سُر منڈل', kind: 'Music room', color: '#5a3480', near: 1080, side: -1, hello: 'A tabla, a harmonium and nobody watching.', act: 'Play something', done: 'Tap the pads. You are not bad at this.' },
  { id: 'cinema', name: 'Chand Cinema', ur: 'چاند سنیما', kind: 'Cinema', color: '#8f1f2b', near: 1240, side: -1, hello: 'Red seats, popcorn, the lights going down.', act: 'Take a seat', done: 'A lost kite, a long chase over rooftops, a happy ending.' },
  { id: 'roof', name: 'Chhat Karahi', ur: 'چھت کڑاہی', kind: 'Rooftop restaurant', color: '#8a5a14', near: 1385, side: 1, hello: 'Up the stairs to the roof. The whole road is below you.', act: 'Share a karahi', done: 'Hot naan, green chillies, and a view of the lights all the way down.' },
];
export const signs: [string, string, string][] = [
  ['Burger Adda', '#b3261e', '#fff'], ['Zaiqa Grill', '#3a2a1c', '#ffcf6b'], ['Libas', '#f4efe6', '#6d2b45'], ['Jutti Mahal', '#8b2f54', '#ffe6c2'],
  ['Sohni Jewels', '#14313d', '#f0cf86'], ['Karak & Co', '#1f6d49', '#fff'], ['Pizza Galli', '#d7651c', '#fff'], ['Ghar Decor', '#e9e2d3', '#27414f'],
  ['Khushbu', '#2f2550', '#f3c9e4'], ['Falooda Point', '#e2447b', '#fff'], ['Cafe Basant', '#f0b429', '#3a2410'], ['Mithas Bakers', '#7a3b1d', '#fff1d8'],
  ['Shawarma Stop', '#0f5a66', '#fff'], ['Naye Kapray', '#fff', '#9a1f3c'], ['Phone Dukaan', '#1c3f94', '#fff'], ['Chashma Ghar', '#232a33', '#9fe0e6'],
];
export const streets: { name: string; pts: [number, number][]; w: number }[] = [
  { name: 'Javed Iqbal Street', w: 9, pts: [[-160, -1355], [-90, -1335], [30, -1322], [160, -1345], [262, -1395], [350, -1440]] },
  { name: 'Spice Bazaar street', w: 9, pts: [[-200, -1190], [5, -1158], [100, -1178], [190, -1200], [400, -1180]] },
  { name: 'Aylanto corner', w: 9, pts: [[-60, -1032], [-5, -1030], [105, -995], [195, -968], [400, -950]] },
  { name: 'Umar Saeed Road', w: 9, pts: [[-200, -760], [-140, -730], [20, -698], [145, -688], [400, -665]] },
  { name: 'Ghalib Road', w: 16, pts: [[-200, -625], [-80, -583], [120, -556], [400, -535]] },
  { name: 'Park Lane', w: 9, pts: [[-15, -470], [102, -445], [225, -420], [345, -414]] },
  { name: 'Tariq Road', w: 10, pts: [[-300, -285], [-150, -285], [-60, -280], [62, -260]] },
  { name: 'Riaz Ali Shah Road', w: 9, pts: [[45, -92], [160, -68], [320, -67]] },
  { name: 'Noor Jahan Road', w: 18, pts: [[-300, -25], [-115, 50], [-20, 62]] },
  { name: 'Mehmood Ali Kasuri Road', w: 18, pts: [[25, 68], [150, 78], [400, 90]] },
  { name: 'Butlers corner', w: 9, pts: [[-320, 120], [-165, 178], [-15, 203], [100, 225], [300, 245]] },
  { name: 'Ali Zaib Road', w: 26, pts: [[-350, 465], [-85, 545], [40, 575], [200, 615]] },
];
