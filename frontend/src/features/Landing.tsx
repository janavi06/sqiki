import styles from './Home.module.css';
import Directory from './Directory';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { Doctor } from '@/lib/types';

export default function Landing({ rows, error, loading, saved, toggle, busy }: { rows: Doctor[]; error: string; loading:boolean; saved:Doctor[]; toggle:(doctor:Doctor)=>void; busy:boolean }) {
  const stories = new Map<string, NonNullable<Doctor['article']>>();
  for (const d of rows) {
    if (d.article?.url.startsWith('https://')) stories.set(d.article.url, d.article);
  }
  return (
    <main className="landing">
      <DirectoryHero />
      {error && <p role="alert">{error}</p>}
      <section className={styles.featured} id="featured">
        <div className={styles.heading}>
          <Link href="/doctors">View all doctors <ArrowRight size={16}/></Link>
        </div>
        {loading ? <p role="status">Loading doctors…</p> : !rows.length && !error ?
          <p>There are no doctor profiles available yet.</p> : null}
        {!loading && rows.length > 0 && (
          <Directory preview rows={rows.slice(0,24)} saved={saved} toggle={toggle} busy={busy}/>
        )}
      </section>
      <section className="campus">
        <div>
          <h2>
            Bring healthcare information <em>closer to you.</em>
          </h2>
          <p>Choose a branch to see its doctors, profile links and appointment contacts.</p>
          <Link className="primary" href="/doctors">
            Explore directory →
          </Link>
        </div>
      </section>
      {stories.size > 0 && (
        <section className="shelf">
          <h2>Health insights</h2>
          <div className="tiles">
            {Array.from(stories.values()).map((a) => (
              <a key={a.url} href={a.url} target="_blank" rel="noreferrer">
                {a.image && <img loading="lazy" src={a.image} alt="" />}
                <small>{a.category}</small>
                <h3>{a.title}</h3>
                <p>{a.summary}</p>Read more ↗
              </a>
            ))}
          </div>
        </section>
      )}
      <DirectoryFooter />
    </main>
  );
}
 
export function DirectoryHero({ directory = false }: { directory?: boolean }) {
  return (
    <>
      {process.env.NEXT_PUBLIC_HIDE_HERO !== 'true' && <section className={styles.hero}>
        <div>
          <h1>
            Find the right doctor.
            <br />
            <em>Make informed decisions.</em>
          </h1>
          <p>Compare qualifications, experience and practice locations across hospitals.</p>
          <Link href={directory ? "#doctor-filters" : "/doctors"} className="primary">
            Explore doctors <ArrowRight size={18} />
          </Link>
        </div>
      </section>}
    </>
  );
}

export function DirectoryFooter() {
  return (
      <footer className={styles.footer}>
        <div className={styles.columns}>
          <div>
            <h2>Make your next healthcare decision with clarity.</h2>
            <p>Compare doctors, qualifications and hospital locations in one directory.</p>
          </div>
          <div><h3>Quick links</h3><Link href="/">Home</Link><Link href="/doctors">Doctors</Link><Link href="/shortlist">My shortlist</Link></div>
          <div><h3>Information</h3><a href="https://www.who.int/health-topics/">Health resources</a><a href="https://www.mohfw.gov.in/">Health ministry</a><a href="tel:112">Emergency: 112</a></div>
        </div>
        <div className={styles.copy}>© {new Date().getFullYear()} Sqiki · Doctor Intelligence</div>
      </footer>
  );
}
