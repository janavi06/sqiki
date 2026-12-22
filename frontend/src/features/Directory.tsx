import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import FilterMenu from './FilterMenu';
import { useState, useMemo, useEffect, useRef } from 'react';
import { Heart, Building2, Calendar, GraduationCap, MapPin, Link2, Globe, Phone } from 'lucide-react';
import type { Doctor } from '@/lib/types';
import Dialog from '@/components/Dialog';
import css from './Practices.module.css';

function practices(d: Doctor) {
  return d.branches.flatMap((b) => {
    const urls = d.profileLinks.filter((l) => l.branchIds.includes(b.branchId)).map((l) => l.url);
    const roles = b.roles?.length
      ? b.roles
      : (urls.length ? urls : [null]).map((profileUrl) => ({
          department: d.department,
          designation: b.designation || d.designation,
          speciality: d.speciality,
          workingAt: d.hospital,
          domesticContact: b.domesticContact || b.domestic,
          internationalContact: b.international,
          profileUrl,
        }));
    return roles.map((r) => ({
      ...r,
      branch: b.branchName,
      area: b.branchArea,
      city: b.city,
      state: b.state,
    }));
  });
}
type Practice = ReturnType<typeof practices>[number];
// Group within one doctor only. Keep every practice and never infer a missing URL.
function profileRows(d: Doctor) {
  const groups = new Map<string, Practice[]>();
  for (const row of practices(d)) {
    const url = row.profileUrl?.trim() || '';
    const key = /^https?:[/][/]/i.test(url) ? url : 'missing-' + groups.size;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push({...row, profileUrl: url || null});
  }
  return Array.from(groups.values()).flatMap(group =>
    group.map((row, index) => ({row, linkSpan: index === 0 ? group.length : 0}))
  );
}
function profile(r: Practice, missing='-') {
  return r.profileUrl && /^https?:[/][/]/i.test(r.profileUrl) ?
    <a href={r.profileUrl} target="_blank" rel="noreferrer">View Profile</a> : missing;
}
function phone(value?:string|null) {
  return value && /^[+0-9 ()-]+$/.test(value) ?
    <a href={'tel:'+value.replace(/[^+0-9]/g,'')}>{value}</a> : value || '-';
}
function Practices({d}:{d:Doctor}) {
  return <div className={css.wrap}><table className={css.locations}>
    <thead><tr>{['Branch Name','Department','Designation','City','Branch Area','Profile','Appointment Contact No.'].map(h=><th key={h}>{h}</th>)}</tr></thead>
    <tbody>{profileRows(d).map(({row:r,linkSpan},i)=><tr key={i}>
      <td>{r.branch}</td><td>{listText(r.department || r.speciality)}</td><td>{listText(r.designation)}</td>
      <td title={r.state}>{listText(r.city)}</td><td>{listText(r.area)}</td>{linkSpan > 0 && <td rowSpan={linkSpan}>{profile(r)}</td>}
      <td>{phone(listText(r.domesticContact))}{r.internationalContact && <div>Intl. {phone(r.internationalContact)}</div>}</td>
    </tr>)}</tbody>
  </table></div>
}
function source(d:Doctor, compact=false) {
  const v=d.sources?.[0];
  if(!v) return null;
  const url=v.sourceUrl;
  const website=url && /^https?:[/][/]/i.test(url) && <span><Globe size={12}/>{!compact && 'Website: '}<a target="_blank" rel="noreferrer" href={url}>{url.replace(/^https?:[/][/]/i,'').replace(/[/]$/,'')} ↗</a></span>;
  return <div className={css.source}>{compact && website}
    {v.sourceName && <span>{!compact && <Link2 size={12}/>}Source: {v.sourceName}</span>}{!compact && website}</div>
}
function photo() {
  return <span className={css.photo}><img src="/doctor-icon.webp" alt="" /></span>;
}
const exp=(d:Doctor)=>listText(d.experienceDisplay || d.experienceYears?.toString());
function listText(value?: string | null) {
  const text = value?.trim();
  return !text || /^(?:n[ /]?a|—|null|not available)$/i.test(text) ? '-' : text;
}
function Education({ d }: { d: Doctor }) {
  return (
    <div>
      {!d.qualifications.length && '-'}
      {d.qualifications.map((q, i) => (
        <div className={css.degree} key={i}>
          <b>{listText(q.course)}</b>
          <span>{listText(q.institution)}</span>
          <span>{listText(q.year)}</span>
        </div>
      ))}
    </div>
  );
}
const keys = ['city', 'department', 'designation', 'speciality', 'branch', 'area', 'state'] as const;
const fields = ['city','department','designation','speciality','branchName','branchArea','state','hospital','course','experienceDisplay','institution','year'];
const labels = [
  'City',
  'Department',
  'Designation',
  'Speciality',
  'Branch name',
  'Branch Area',
  'State',
  'Hospital',
  'Qualification',
  'Experience',
  'Institution',
  'Year',
];
const exact = (v: unknown, q?: Set<string>) => !q?.size || q.has(String(v ?? ''));
const matches = (value: unknown, query = '') =>
  String(value ?? '')
    .toLowerCase()
    .includes(query.trim().toLowerCase());
export default function Directory({
  rows,
  saved,
  toggle,
  busy,
  shortlist = false,
  preview = false,
}: {
  shortlist?: boolean;
  preview?: boolean;
  rows: Doctor[];
  saved: Doctor[];
  toggle: (d: Doctor) => void;
  busy: boolean;
}) {
  const [notice, setNotice] = useState(0);
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(0), 3500);
    return () => clearTimeout(timeout);
  }, [notice]);
  const params = new URLSearchParams(shortlist || preview || typeof window === 'undefined' ? '' : window.location.search);
  const router = useRouter();
  const [options, setOptions] = useState<Record<string,string[]>>({});
  useEffect(() => {
    if (preview) api<Record<string,string[]>>('/doctors/filters').then(setOptions).catch(() => setOptions({}));
  }, [preview]);
  const [cards, C] = useState(params.get('view') !== 'list'),
    [search, Q] = useState(params.get('q') || ''),
    [filters, F] = useState<Record<number, Set<string>>>(() => {
      const initial: Record<number,Set<string>> = {};
      const stored = params.get('selection');
      let query = params;
      if (stored && typeof window !== 'undefined') {
        try { query = new URLSearchParams(sessionStorage.getItem('sqiki-selection-'+stored) || ''); } catch {}
      }
      fields.forEach((key,i) => {
        const values = query.getAll(key);
        if (values.length) initial[i] = new Set(values);
      });
      return initial;
    });
  const choices = useMemo(() => {
    const sets = labels.map(() => new Set<string>());
    fields.forEach((key,i) => options[key]?.forEach(v => sets[i].add(String(v))));
    const add = (i: number, v: unknown) => {
      if (v != null && v !== '') sets[i].add(String(v));
    };
    for (const d of rows) {
      practices(d).forEach((r) => keys.forEach((k, i) => add(i, r[k])));
      add(7, d.hospital);
      add(9, d.experienceDisplay ?? d.experienceYears);
      d.qualifications.forEach((q) => {
        add(8, q.course);
        add(10, q.institution);
        add(11, q.year);
      });
    }
    return sets.map((x) => Array.from(x).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })));
  }, [rows, options]);
  const [page, P] = useState(Math.max(1, Math.floor(Number(params.get("page"))) || 1)),
    [limit, L] = useState(preview || params.get("size")==="8" ? 8 : 10),
    [sort, T] = useState(/^-?[1-6]$/.test(params.get('sort') || '') ? params.get('sort')! : 'default'),
    [detail, D] = useState<Doctor | undefined>(()=>rows.find(d=>d.doctorId===params.get('doctor')));
  const data = rows.filter((d) => {
    const practice = practices(d);
    return (
      matches(
        [
          d.doctorName,
          d.hospital,
          d.expertise,
          d.awards,
          ...d.qualifications.map((q) => q.course),
          ...practice.flatMap((r) => keys.map((k) => r[k])),
        ].join(' '),
        search,
      ) &&
      exact(d.hospital, filters[7]) &&
      exact(d.experienceDisplay ?? d.experienceYears, filters[9]) &&
      (!(filters[8] || filters[10] || filters[11]) ||
        d.qualifications.some(
          (q) =>
            exact(q.course, filters[8]) &&
            exact(q.institution, filters[10]) &&
            exact(q.year, filters[11]),
        )) &&
      practice.some((r) => keys.every((k, i) => exact(r[k], filters[i])))
    );
  });
  const [draft, setDraft]=useState(search);
  function openDirectory(target: number, selected = filters, term = draft) {
    const url = new URLSearchParams({page:String(target),size:'8'});
    if (!cards) url.set('view','list');
    if (column) url.set('sort',sort);
    if (term.trim()) url.set('q',term.trim());
    const values = new URLSearchParams();
    fields.forEach((field,i) => selected[i]?.forEach(v=>values.append(field,v)));
    if (values.toString().length > 3000) {
      try {
        const id = String(Date.now());
        sessionStorage.setItem('sqiki-selection-'+id,values.toString());
        url.set('selection',id);
      } catch { values.forEach((v,k)=>url.append(k,v)); }
    } else values.forEach((v,k)=>url.append(k,v));
    router.push('/doctors?'+url.toString()+'#doctor-filters', { scroll: false });
  }
  const headings=['S. NO.','DOCTOR','EDUCATION','EXP(IN YRS)','DEPARTMENT','DESIGNATION','BRANCH','SHORTLIST'];
  const column=Math.abs(Number(sort)) || 0;
  function sortValue(d:Doctor){
    const r=practices(d)[0];
    return ['',d.doctorName,d.qualifications[0]?.course,d.experienceYears,r?.department,r?.designation,r?.area||r?.branch][column] ?? '';
  }
  if(column)data.sort((a,b)=>Math.sign(Number(sort))*String(sortValue(a)).localeCompare(String(sortValue(b)),'en',{numeric:true}));
  const pages = Math.max(1, Math.ceil(data.length / limit)),
    current = Math.min(page, pages);
  const directory = useRef<HTMLElement>(null);
  const scrollRequested = useRef(false);
  function changePage(target: number) {
    if (preview && target > pages) return openDirectory(target, {}, '');
    scrollRequested.current = true;
    P(target);
  }
  useEffect(() => {
    if (shortlist || (!scrollRequested.current && (preview || location.hash !== '#doctor-filters'))) return;
    const frame = requestAnimationFrame(() => {
      scrollRequested.current = false;
      directory.current?.scrollIntoView({block:'start', behavior:'instant'});
    });
    return () => cancelAnimationFrame(frame);
  }, [page, preview, shortlist]);
  function mark(d: Doctor) {
    const active = saved.some((s) => s.doctorId === d.doctorId);
    return (
      <button
        className={css.heart} disabled={busy}
        aria-label={'Shortlist ' + d.doctorName}
        aria-pressed={active}
        onClick={() => toggle(d)}
      >
        <Heart size={15} fill={active ? 'currentColor' : 'none'} />
        {cards && (active ? 'Saved' : 'Shortlist')}
      </button>
    );
  }
  const visible = shortlist ? data : data.slice((current - 1) * limit, current * limit);
  return (
    <section ref={directory} style={{scrollMarginTop: 80}} className={css.directory} data-list={!cards}>
      {notice > 0 && <div className={css.notice} role="status">We’re not taking bookings at the moment.</div>}
      {!shortlist && <div className={css.grid}>
          {[0, 1, 9, 8, 7, 5, 2].map((i) => (
            <FilterMenu key={i} label={labels[i]} options={choices[i]}
              selected={filters[i] ?? new Set<string>()}
              onChange={values => {
                const next = { ...filters };
                if (values.size) next[i] = values;
                else delete next[i];
                if (preview) return openDirectory(1,next);
                F(next);
                P(1);
              }}
            />
          ))}
        </div>}

      <form className={css.bar} onSubmit={e=>{e.preventDefault();if(preview)return openDirectory(1);Q(draft);P(1)}}>
        {shortlist ? <h1 className={css.savedTitle}>My shortlist</h1> : <>
        <input type="search" placeholder="Doctor Name..." aria-label="Search directory" value={draft}
          onChange={e=>{setDraft(e.target.value);if(!e.target.value){Q('');P(1)}}}/>
        <button className={css.green}>Search</button>
        {(search || Object.values(filters).some(Boolean)) && <button type="button" onClick={()=>{F({});Q('');setDraft('');P(1)}}>Reset</button>}
        </>}
        <div><button type="button" aria-pressed={cards} onClick={()=>C(true)}>Cards</button>
        <button type="button" aria-pressed={!cards} onClick={()=>C(false)}>List</button></div>
      </form>
      {cards ? visible.map(d=>{
        const r=practices(d)[0];
        return <div className={css.card} key={d.doctorId}>
          <div className={css.top}>
            <div className={css.bio}>{photo()}
              <button className={css.name} onClick={()=>D(d)}>{d.doctorName}</button>
              <div><span>Designation:</span> {listText(r.designation)}</div>
              <div><span>Department:</span> {listText(r.department || r.speciality)}</div>
              <div><span>Branch Name:</span> {r.area || r.branch}</div>
            </div>
            <div className={css.right}>
              <div className={css.info}>
                <span><Building2/>{d.hospital}</span><span><Calendar/>Experience : {exp(d)}{exp(d)!=='-' && ' Years'}</span>
                <div><button className={css.green} onClick={()=>setNotice(n => n + 1)}>Book appointment</button>{mark(d)}</div>
              </div>
              <h2><GraduationCap/>Educational Qualifications</h2>
              <div className={css.degree}><span>Course</span><span>Institution</span><span>Year</span></div>
              <Education d={d}/>
            </div>
          </div>
          <div className={css.lower}><h2><MapPin/>Practice Locations <span>{d.branches.length}</span></h2>
            <Practices d={d}/></div>
          {source(d)}
        </div>
      }) : <div className={css.wide}>
        <table className={css.list}>
          <thead><tr>{headings.map((h,i)=><th scope={i===6?"colgroup":"col"} colSpan={i===6?2:1} key={h} aria-sort={column===i && i ? Number(sort)>0?'ascending':'descending':undefined}>
            {i>0 && i<7?<button onClick={()=>{T(String(Number(sort)===i?-i:i));P(1)}}>{i===3 ? <>EXP<span className={css.units}>(IN YRS)</span></> : h}{column===i && <span aria-hidden>{Number(sort)===i?'▴':'▾'}</span>}</button>:h}
          </th>)}</tr></thead>
          {visible.map((d,i)=>{
            const roles=profileRows(d);
            const span=roles.length;
            return <tbody key={d.doctorId}>{roles.map(({row:r,linkSpan},j)=><tr key={j}>
              {!j && <>
                <td rowSpan={span}>{(current-1)*limit+i+1}</td>
                <td rowSpan={span} className={css.person}>
                  <div>{photo()}<div><Building2/>{listText(d.hospital)}<br/><Phone/>{phone(listText(r.domesticContact))}</div></div>
                  <button className={css.name} onClick={()=>D(d)}>{d.doctorName}</button>
                  {source(d,true)}
                </td>
                <td rowSpan={span} className={css.education}><Education d={d}/></td>
                <td rowSpan={span}>{listText(exp(d))}</td>
              </>}
              <td>{listText(r.department || r.speciality)}</td><td>{listText(r.designation)}</td>
              <td className={css.area}>{listText(r.area || r.branch)}</td>
              {linkSpan > 0 && <td className={css.profile} rowSpan={linkSpan}>{profile(r, '-')}</td>}
              {!j && <td rowSpan={span}>{mark(d)}</td>}
            </tr>)}</tbody>
          })}
        </table>
      </div>}
      {!data.length && <p className="empty">No doctors match your search. Try changing the filters.</p>}
      {preview && pages > 1 && <footer aria-label="Doctor pages">
        <button disabled={current === 1} onClick={()=>changePage(current-1)}>Previous</button>
        {Array.from({length:pages},(_,i)=><button key={i} aria-current={i+1===current?'page':undefined}
          className={i+1===current?css.green:undefined} onClick={()=>{if(current!==i+1)changePage(i+1)}}>{i+1}</button>)}
        <button onClick={()=>changePage(current+1)}>Next</button>
      </footer>}
      {!shortlist && !preview && <footer>
        <select
          aria-label="Rows per page"
          value={limit}
          onChange={(e) => {
            L(+e.target.value);
            P(1);
          }}
        >
          {[5, 8, 10, 20, 50].map((n) => (
            <option key={n} value={n}>
              {n} rows
            </option>
          ))}
        </select>
        <button disabled={current === 1} onClick={() => changePage(current - 1)}>
          Previous
        </button>
        {current} / {pages}
        <button disabled={current === pages} onClick={() => changePage(current + 1)}>
          Next
        </button>
      </footer>}
      {detail && (
        <Dialog title={detail.doctorName} close={() => D(undefined)}>
          <p>
            {detail.hospital} · Choose a branch and use its contact number or hospital profile to arrange
            an appointment.
          </p>
          <Education d={detail} />
          <Practices d={detail} />
          <p>{detail.expertise}</p>
          <p>{detail.awards}</p>
        </Dialog>
      )}
    </section>
  );
}
