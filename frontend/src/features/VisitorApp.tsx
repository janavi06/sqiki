'use client';
import { useState, useEffect } from 'react';
import Landing, { DirectoryHero, DirectoryFooter } from './Landing';
import Link from 'next/link';
import css from './Account.module.css';
import { ArrowLeft, ChevronRight, CircleUserRound, Heart, LogOut, Smartphone } from 'lucide-react';
import { api, message } from '@/lib/api';
import type { Doctor, Visitor } from '@/lib/types';
import Registration from './Registration';
import Directory from './Directory';

const reminderDelay = 120_000;
const reminderKey = 'sqiki:next-login-reminder';
const profile = '/visitors/me',
  list = profile + '/shortlist';
const track = (event: string) =>
  void api('/events/registration-prompt', 'POST', { event }).catch(() => {});
export default function VisitorApp({ page }: { page: string }) {
  const [user, U] = useState<Visitor>(),
    [rows, R] = useState<Doctor[]>([]),
    [saved, S] = useState<Doctor[]>([]);
  const [ready, Ready] = useState(false),
    [loading, Load] = useState(true),
    [modal, M] = useState(false);
  const [busy, B] = useState(false),
    [error, E] = useState(''),
    [pending, setPending] = useState<Doctor>();
  function open() {
    track('impression');
    M(true);
  }
  async function restore() {
    const person = await api<Visitor>(profile);
    U(person);
    M(false);
    if (pending) {
      setPending(undefined);
      try {
        await api(list + '/' + pending.doctorId, 'PUT');
      } catch (e) {
        E('Could not save the doctor. ' + message(e));
      }
    }
    S(await api(list));
  }
  useEffect(() => {
    async function init() {
      try {
        if ((await api('/auth/session')).authenticated) await restore();
      } catch (e) {
        E(message(e));
      } finally {
        Ready(true);
      }
    }
    async function load() {
      if (page !== 'doctors' && page !== 'home') {
        Load(false);
        return;
      }
      try {
        R(await api<Doctor[]>(page === 'home' ? '/doctors/catalog?limit=24' : '/doctors/catalog'));
      } catch (e) {
        E(message(e));
      } finally {
        Load(false);
      }
    }
    void init();
    void load();
  }, [page]);
  useEffect(() => {
    if (!ready) return;
    if (user || modal) {
      try { sessionStorage.removeItem(reminderKey); } catch {}
      return;
    }
    let cancelled = false;
    let timer: number;
    let due = Date.now() + reminderDelay;
    try {
      const savedTime = Number(sessionStorage.getItem(reminderKey));
      if (savedTime > 0 && savedTime < due) due = savedTime;
      sessionStorage.setItem(reminderKey, String(due));
    } catch {}

    const schedule = (delay: number) => {
      timer = window.setTimeout(checkSession, delay);
    };
    async function checkSession() {
      if (cancelled) return;
      if (document.hidden || document.querySelector('dialog[open]')) {
        schedule(3000);
        return;
      }
      try {
        const session = await api('/auth/session');
        if (cancelled) return;
        if (session.authenticated) {
          await restore();
          return;
        }
        if (session.authenticated === false && !document.hidden && !document.querySelector('dialog[open]')) {
          open();
          return;
        }
      } catch {
        // A network failure does not establish that the visitor is signed out.
      }
      if (!cancelled) schedule(reminderDelay);
    }
    schedule(Math.max(0, due - Date.now()));
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [ready, user, modal]);

  async function run(fn: () => Promise<void>) {
    E('');

    B(true);
    try {
      await fn();
    } catch (e) {
      E(message(e));
    } finally {
      B(false);
    }
  }
  function toggle(d: Doctor) {
    if (!user) {
      setPending(d);
      open();
      return;
    }
    void run(async () => {
      const exists = saved.some((x) => x.doctorId === d.doctorId);
      await api(list + '/' + d.doctorId, exists ? 'DELETE' : 'PUT');
      S(await api(list));
    });
  }
  const dir = page === 'doctors';
  return (
    <>
      <header className="publicHeader">
        {user ? (
          <Link href="/profile" className={css.icon} aria-label="My profile" title="My profile">
            <CircleUserRound size={30} strokeWidth={1.6} />
          </Link>
        ) : (
          <button className="primary" onClick={open} disabled={!ready}>
            Login / Register
          </button>
        )}
      </header>
      {page === 'home' ? (
        <Landing rows={rows} error={error} loading={loading} saved={saved} toggle={toggle} busy={busy || !ready} />
      ) : (
        <>
        {dir && <div className="landing"><DirectoryHero directory /></div>}
        <main id={dir ? 'doctor-filters' : undefined} style={dir ? { scrollMarginTop: 76 } : undefined} className={dir ? undefined : css.account}>
          {!dir && (
            <div className={css.heading}>
              <Link href={page === 'profile' ? '/' : '/profile'}>
                <ArrowLeft size={15}/>{page === 'profile' ? 'Home' : 'My profile'}
              </Link>
              {page === 'profile' ? <h1>My profile</h1> : (!user || !saved.length) && <h1>My shortlist</h1>}
            </div>
          )}
          {dir && user && (
            <div className={css.saved}>
              <Link href="/shortlist"><Heart size={16}/> My shortlist ({saved.length})</Link>
            </div>
          )}
          {error && (
            <p role="alert">
              {error} <button onClick={() => location.reload()}>Retry</button>
            </p>
          )}
          {!ready || loading ? (
            <p>Loading…</p>
          ) : !dir && !user ? (
            <section className="card">
              <h2>Login required</h2>
              <button className="primary" onClick={open}>
                Login / Register
              </button>
            </section>
          ) : page === 'profile' && user ? (
            <section className={css.profile}>
              <div className={css.box}>
              <div>
                <Smartphone size={20}/>
                <div>Mobile number<strong>{user.phone_number.replace(/^([+]91)([0-9]{5})([0-9]{5})$/, '$1 $2 $3')}</strong></div>
              </div>
              <Link href="/shortlist">
                <Heart size={19}/> My shortlist <span>{saved.length}</span><ChevronRight size={16}/>
              </Link>
              </div>
              <button disabled={busy} onClick={() => run(async () => {
                await api('/auth/logout', 'POST');
                U(undefined);
                S([]);
                setPending(undefined);
                window.location.replace('/');
              })}>
                <LogOut size={18}/> Log out
              </button>
            </section>
          ) : !dir ? (
            <section className={css.shortlist}>
              {saved.length ? (
                <Directory shortlist rows={saved} saved={saved} toggle={toggle} busy={busy}/>
              ) : !error && (
                <div className={css.summary}>
                  <span>Your shortlist is empty</span>
                  <Link href="/doctors">Browse doctors →</Link>
                </div>
              )}
            </section>
          ) : (
            <Directory rows={rows} saved={saved} toggle={toggle} busy={busy} />
          )}
        </main>
        {dir && <div className="landing"><DirectoryFooter /></div>}
        </>
      )}
      {modal && (
        <Registration
          doctor={pending?.doctorName}
          close={() => {
            setPending(undefined);
            track('dismissal');
            M(false);
          }}
          done={restore}
        />
      )}
    </>
  );
}
