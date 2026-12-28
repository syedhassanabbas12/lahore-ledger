// Centre points are approximate. They are used to sort projects by distance and to frame the map.
export type Area = { id: string; name: string; ur: string; at: [number, number] };
export const areas: Area[] = [
  { id: 'walled-city', name: 'Walled City', ur: 'اندرون شہر', at: [74.315, 31.582] },
  { id: 'gulberg', name: 'Gulberg', ur: 'گلبرگ', at: [74.35, 31.512] },
  { id: 'dha', name: 'DHA', ur: 'ڈیفنس', at: [74.41, 31.475] },
  { id: 'johar-town', name: 'Johar Town', ur: 'جوہر ٹاؤن', at: [74.2728, 31.4697] },
  { id: 'model-town', name: 'Model Town', ur: 'ماڈل ٹاؤن', at: [74.324, 31.484] },
  { id: 'iqbal-town', name: 'Allama Iqbal Town', ur: 'علامہ اقبال ٹاؤن', at: [74.287, 31.516] },
  { id: 'cantt', name: 'Cantt', ur: 'کینٹ', at: [74.38, 31.525] },
  { id: 'samanabad', name: 'Samanabad', ur: 'سمن آباد', at: [74.296, 31.539] },
  { id: 'garhi-shahu', name: 'Garhi Shahu', ur: 'گڑھی شاہو', at: [74.346, 31.568] },
  { id: 'shalimar', name: 'Shalimar', ur: 'شالیمار', at: [74.38, 31.586] },
  { id: 'harbanspura', name: 'Harbanspura', ur: 'ہربنس پورہ', at: [74.427, 31.573] },
  { id: 'shahdara', name: 'Shahdara', ur: 'شاہدرہ', at: [74.29, 31.622] },
  { id: 'faisal-town', name: 'Faisal Town', ur: 'فیصل ٹاؤن', at: [74.303, 31.479] },
  { id: 'township', name: 'Township', ur: 'ٹاؤن شپ', at: [74.307, 31.448] },
  { id: 'wapda-town', name: 'Wapda Town', ur: 'واپڈا ٹاؤن', at: [74.26, 31.434] },
  { id: 'thokar', name: 'Thokar Niaz Baig', ur: 'ٹھوکر نیاز بیگ', at: [74.2411, 31.4717] },
  { id: 'bahria-town', name: 'Bahria Town', ur: 'بحریہ ٹاؤن', at: [74.18, 31.372] },
  { id: 'raiwind', name: 'Raiwind', ur: 'رائے ونڈ', at: [74.2134, 31.2445] },
];
export const km = (a: [number, number], b: [number, number]) =>
  Math.hypot((a[0] - b[0]) * 94.9, (a[1] - b[1]) * 110.9);
