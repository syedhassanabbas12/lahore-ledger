import { projects } from '@/data/projects';
import { AirPanel } from '@/components/AirPanel';
import { Ledger } from '@/components/Ledger';
import { CityMap } from '@/components/CityMap';
import { NewsList } from '@/components/NewsList';

export const revalidate = 3600;

const lines = [
  { n: '1139', what: 'Rubbish and street cleaning', who: 'LWMC' },
  { n: '1334', what: 'Water, sewers and drains', who: 'WASA' },
  { n: '118', what: 'Power cuts and unsafe wires', who: 'LESCO' },
  { n: '15', what: 'Police emergency', who: 'Punjab Police' },
];

export default function Page() {
  return (
    <>
      <header className="top">
        <a className="brand" href="#air">Lahore Ledger</a>
        <nav aria-label="Sections">
          <a href="#promises">Promises</a>
          <a href="#map">Map</a>
          <a href="#news">News</a>
          <a href="#report">Report</a>
        </nav>
      </header>
      <main>
        <AirPanel />
        <Ledger projects={projects} now={Date.now()} />
        <CityMap projects={projects} traffic={Boolean(process.env.TOMTOM_KEY)} />
        <NewsList />
        <section id="report" className="wrap">
          <h2>Report a problem</h2>
          <p className="lede">These go straight to the people who can fix it. This site does not collect complaints.</p>
          <ul className="lines">
            {lines.map((l) => (
              <li key={l.n}>
                <a href={`tel:${l.n}`}>
                  <b>{l.n}</b>
                  <span>{l.what}<small>{l.who}</small></span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <footer className="wrap">
        <p>Lahore Ledger is independent and is not a government service.</p>
        <p>
          Air and weather: <a href="https://open-meteo.com/">Open-Meteo</a> (CAMS model) and, when switched on,{' '}
          <a href="https://aqicn.org/">World Air Quality Index</a> stations. Map: OpenFreeMap, OpenStreetMap contributors.
        </p>
      </footer>
    </>
  );
}
