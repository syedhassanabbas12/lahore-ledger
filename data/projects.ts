// The only file you need to edit to keep the project list current.
//
// Rules this list follows:
//  - every claim has a source link
//  - `checked` is the date of the newest report the status rests on, not the date you edited it
//  - `due` is the EARLIEST public completion date found, so later re-announced dates do not hide a delay
//  - no `percent` unless an official figure was reported

export type State = 'open' | 'trial' | 'late' | 'unconfirmed' | 'building' | 'planned';

export type Project = {
  id: string;
  name: string;
  what: string;
  state: State;
  due?: string; // ISO date
  dueText?: string; // how the date was stated
  opened?: string; // ISO date
  percent?: number;
  now: string;
  checked: string; // ISO date
  sources: { label: string; url: string }[];
  /** [longitude, latitude]. Placed by hand and approximate: check each one before relying on it. */
  at?: [number, number];
  atText?: string;
};

export const projects: Project[] = [
  {
    id: 'burki-road',
    name: 'Burki Road, phase one',
    what: 'Widening 6.1 km from two lanes to six',
    state: 'late',
    due: '2026-06-30',
    dueText: 'June 2026',
    percent: 45,
    now: 'Officials put road construction at 45% in early November. Dawn linked the delay to unpaid contractor funds.',
    checked: '2026-11-05',
    sources: [
      { label: 'The Nation, 5 Nov 2026', url: 'https://www.nation.com.pk/05-Nov-2026/lda-dg-reviews-burki-road-expansion-project' },
      { label: 'Dawn, 13 Sep 2026', url: 'https://www.dawn.com/news/2029581' },
    ],
    at: [74.456, 31.487],
  },
  {
    id: 'neela-gumbad',
    name: 'Neela Gumbad parking plaza',
    what: 'Three underground parking levels near Anarkali',
    state: 'late',
    due: '2026-06-30',
    dueText: 'June 2026',
    percent: 90,
    now: 'About 90% done on 1 November, with finishing work left on all three levels.',
    checked: '2026-11-02',
    sources: [
      { label: 'ProPakistani, 2 Nov 2026', url: 'https://propakistani.pk/2026/11/02/neela-gumbad-parking-plaza-nears-completion-in-lahore/' },
      { label: 'UrduPoint, 6 Nov 2025', url: 'https://www.urdupoint.com/en/pakistan/neela-gumbad-parking-plaza-project-half-of-p-2079246.html' },
    ],
    at: [74.311, 31.5712],
  },
  {
    id: 'ldp-2',
    name: 'Lahore Development Programme, phase two',
    what: 'Street paving, sewers and water lines across the city',
    state: 'unconfirmed',
    due: '2026-06-30',
    dueText: 'end of June 2026',
    percent: 93,
    now: 'Reported 93% complete three weeks before the due date. No report of it finishing was found.',
    checked: '2026-06-10',
    sources: [
      { label: 'The Nation, 10 Jun 2026', url: 'https://www.nation.com.pk/10-Jun-2026/dc-orders-timely-completion-development-projects' },
      { label: 'The Nation, 5 May 2026', url: 'https://www.nation.com.pk/05-May-2026/cm-maryam-reviews-rs305b-punjab-development-plan' },
    ],
    atText: 'Citywide',
  },
  {
    id: 'rain-tanks',
    name: 'Underground rainwater tanks',
    what: 'Storm storage to cut monsoon flooding',
    state: 'unconfirmed',
    due: '2026-02-15',
    dueText: '15 February 2026',
    now: 'Tanks were reported at 14 spots during the July monsoon. No report was found that the whole set is finished.',
    checked: '2026-07-25',
    sources: [
      { label: 'Dawn, 25 Jul 2026', url: 'https://www.dawn.com/news/2018178/underground-tanks-key-to-managing-rainwater-claim-officials' },
      { label: 'Dawn, 17 Jan 2026', url: 'https://www.dawn.com/news/1967342' },
    ],
    at: [74.3237, 31.5679],
    atText: 'Marker shows Lakshmi Chowk',
  },
  {
    id: 'yellow-line',
    name: 'Yellow Line',
    what: '24 km transit line, Thokar Niaz Baig to Harbanspura',
    state: 'planned',
    due: '2026-12-31',
    dueText: 'December 2026',
    now: 'Launch was reported postponed in late 2025 as money went to flood relief. No construction start was found.',
    checked: '2025-11-03',
    sources: [
      { label: 'Dawn, Nov 2025', url: 'https://www.dawn.com/news/1952803' },
      { label: 'The Nation, 25 Jul 2025', url: 'https://www.nation.com.pk/25-Jul-2025/work-starts-on-yellow-line-metro-train-system' },
    ],
    at: [74.2411, 31.4717],
    atText: 'Marker shows the Thokar Niaz Baig end',
  },
  {
    id: 'tram',
    name: 'Trackless tram trial',
    what: 'One electric tram running from the CBD',
    state: 'trial',
    due: '2026-12-31',
    dueText: 'December 2026',
    opened: '2026-12-11',
    now: 'Inaugurated 11 December. Reports conflict: one found it parked on 16 December, another had the trial running by the 19th.',
    checked: '2026-12-19',
    sources: [
      { label: 'Capital News Point, 19 Dec 2026', url: 'https://english.capitalnewspoint.com/2026/12/19/trackless-tram-trial-begins-in-lahore-passengers-can-travel-for-just-rs20/' },
      { label: 'Daily Pakistan, 16 Dec 2026', url: 'https://en.dailypakistan.com.pk/16-Dec-2026/lahores-first-electric-tram-remains-non-operational-days-after-inauguration-amid-route-confusion' },
    ],
    at: [74.35, 31.499],
  },
  {
    id: 'nasir-bagh',
    name: 'Nasir Bagh parking plaza',
    what: 'Two underground levels for 256 cars and 510 motorcycles',
    state: 'building',
    now: 'Main structure finished by September. No public completion date was found.',
    checked: '2026-09-22',
    sources: [
      { label: 'ProPakistani, 22 Sep 2026', url: 'https://propakistani.pk/2026/09/22/lahores-2-underground-parking-plazas-near-completion/' },
      { label: 'ProPakistani, 29 Nov 2025', url: 'https://propakistani.pk/2025/11/29/lahores-famous-park-is-getting-an-underground-plaza/' },
    ],
    at: [74.3068, 31.5722],
  },
  {
    id: 'ring-road-sl4',
    name: 'Ring Road, SL-4 section',
    what: 'The next section after SL-3',
    state: 'planned',
    now: 'Approved in April and in planning. No public completion date was found.',
    checked: '2026-04-16',
    sources: [
      { label: 'Zameen, 16 Apr 2026', url: 'https://www.zameen.com/news/planning-begins-for-construction-of-lrr-sl-4.html' },
      { label: 'The Nation, 15 Apr 2026', url: 'https://www.nation.com.pk/15-Apr-2026/cm-approves-sl-4-ring-road-segment' },
    ],
    atText: 'Route not mapped yet',
  },
  {
    id: 'bhati-underpass',
    name: 'Bhati Chowk underpass',
    what: 'Signal-free link beside Data Darbar',
    state: 'open',
    due: '2026-07-30',
    dueText: '30 July 2026',
    opened: '2026-08-20',
    now: 'Reported open to traffic on 20 August.',
    checked: '2026-08-20',
    sources: [
      { label: 'ProPakistani, 20 Aug 2026', url: 'https://propakistani.pk/2026/08/20/lahores-new-underpass-opened-to-traffic/' },
      { label: 'PakWheels, 18 Aug 2026', url: 'https://www.pakwheels.com/blog/lahores-bhati-chowk-underpass-nears-opening-as-final-work-continues/' },
    ],
    at: [74.3056, 31.5783],
  },
  {
    id: 'cancer-institute',
    name: 'Nawaz Sharif cancer institute',
    what: 'Public cancer hospital, first phase',
    state: 'open',
    due: '2025-10-30',
    dueText: 'October 2025, 12 months after groundbreaking',
    opened: '2026-11-01',
    now: 'Opened to patients on 1 November. Work on further departments has begun.',
    checked: '2026-12-05',
    sources: [
      { label: 'The Nation, 5 Dec 2026', url: 'https://www.nation.com.pk/05-Dec-2026/six-cancer-hospitals-built-punjab' },
      { label: 'The Nation, 31 Oct 2024', url: 'https://www.nation.com.pk/31-Oct-2024/punjab-cm-calls-for-diplomacy-with-india-to-tackle-smog' },
    ],
    atText: 'Location not mapped yet',
  },
  {
    id: 'jinnah-cardiology',
    name: 'Jinnah Institute of Cardiology',
    what: 'Public heart hospital',
    state: 'open',
    due: '2026-08-15',
    dueText: '15 August 2026',
    opened: '2026-08-21',
    now: 'Inaugurated on 21 August.',
    checked: '2026-08-21',
    sources: [
      { label: 'Radio Pakistan, 21 Aug 2026', url: 'https://www.radio.gov.pk/21-08-2026/punjab-cm-inaugurates-jinnah-institute-of-cardiology-in-lahore' },
      { label: 'ProPakistani, 27 Jun 2026', url: 'https://propakistani.pk/2026/06/27/opening-date-for-jinnah-institute-of-cardiology-lahore-announced/' },
    ],
    at: [74.2972, 31.4846],
  },
];
