'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import {Hospital,RefreshCw,History,ClipboardCheck,Layers,ArrowUpRight,LogOut,Plus,FileSpreadsheet,ShieldCheck,Search} from 'lucide-react';
import Dialog from '@/components/Dialog';
import {api,message} from '@/lib/api';
import s from './Admin.module.css';

type Row=Record<string,any>;
const call=(path:string,method='GET',body?:unknown)=>api('/admin/'+path,method,body);
const sections=[
  ['hospitals','Hospitals',Hospital],['imports','Imports',RefreshCw],
  ['changes','Changes',ClipboardCheck],['releases','Releases',Layers]
] as const;
const date=(v:string)=>v?new Date(v).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'}):'Never';
const number=(n:number)=>Number(n).toLocaleString('en-IN');
const flag=(v:string)=><span className={s.tag} data-status={v}>{v.replaceAll('_',' ')}</span>;
function Table({titles,children}:{titles:string[],children:React.ReactNode}){
 return <div className={s.table}><table><thead><tr>{titles.map(t=><th key={t}>{t}</th>)}</tr></thead><tbody>{children}</tbody></table></div>
}
function Profile({data}:{data:Row}){
 return <div className={s.record}><h3>{data.doctorName}</h3>
 <p>Serial {data.serialNumber} · Experience {data.experienceDisplay || '—'} · Registration {data.registrationId || '—'}</p>
 <h4>Practice locations</h4>
 {data.practices?.map((p:Row,i:number)=>{
  const b=data.branches.find((x:Row)=>x.branchKey===p.branchKey);
  return <div key={i}><b>{[b?.branchName,b?.branchArea,b?.city,b?.state].filter(Boolean).join(', ')}</b>
  <p>{[p.department,p.speciality,p.designation,p.workingAt].filter(Boolean).join(' · ')}</p>
  <p>{[p.domesticContact,p.internationalContact].filter(Boolean).join(' / ')}</p>
  {p.profileUrl && <p>Profile · {p.profileUrl}</p>}
  <p>{[p.source?.sourceName,p.source?.sourceUrl,p.source?.updatedDate,p.source?.lastChecked].filter(Boolean).join(' · ')}</p></div>
 })}
 <h4>Education</h4>{data.qualifications?.map((q:Row,i:number)=><p key={i}>{[q.course,q.institution,q.year].filter(Boolean).join(' · ')}</p>)}
 </div>
}
function Details({item}:{item:Row}){
 const [search,set]=useState('');
 const [offset,move]=useState(0);
 const [kind,K]=useState('');
 if(item.change)return <><div className={s.split}>
 {item.change.old_data && <div><h3>Current</h3><Profile data={item.change.old_data}/></div>}
 <div><h3>Proposed</h3><Profile data={item.change.new_data}/></div></div>
 <details><summary>All fields</summary><pre>{JSON.stringify(item.change,null,2)}</pre></details></>;
 const rows:Row[]=item.rows;
 const issues=item.type==='issues';
 const audit=item.type==='audit';
 const filtered=rows.filter(r=>(!kind || (r.raw_data?.level||'error')===kind)&&JSON.stringify(r).toLowerCase().includes(search.toLowerCase()));
 return <>
 {issues && <p>Errors block the affected groups. Correct the source rows and sync again. Warnings need a manual check.</p>}
 <div className={s.tools}><input placeholder="Search records" aria-label="Search records" value={search} onChange={e=>{set(e.target.value);move(0)}}/>
 {issues && <select aria-label="Issue type" value={kind} onChange={e=>{K(e.target.value);move(0)}}><option value="">All issues</option><option value="error">Errors</option><option value="warning">Warnings</option></select>}
 <span>{number(filtered.length)} records</span></div>
 <Table titles={issues?['Level','Sheet row','Serial','Issue']:audit?['When','Admin','Action','Record','Details']:['Hospital','Serial','Doctor','Branches']}>
 {filtered.slice(offset,offset+30).map((r,i)=><tr key={i}>{issues?<>
 <td>{flag(r.raw_data?.level||'error')}</td><td>{r.sheet_row_number||'—'}</td><td>{r.raw_data?.serial||'—'}</td><td>{r.error_message}</td></>:audit?<>
 <td>{date(r.occurred_at)}</td><td>{r.full_name}</td><td>{r.action}</td><td>{r.target_type} #{r.target_id}</td><td>{r.reason||'—'}</td></>:<>
 <td>{r.hospital_name}</td><td>{r.data.serialNumber}</td><td><details><summary>{r.data.doctorName}</summary><Profile data={r.data}/></details></td><td>{r.data.branches.length}</td></>}</tr>)}
 </Table>
 <Pager {...{offset,move,total:filtered.length,size:30}}/>
 </>
}
function Pager({offset,move,total,size}:{offset:number,move:(n:number)=>void,total:number,size:number}){
 return total>size?<div className={s.pager}><button disabled={!offset} onClick={()=>move(Math.max(0,offset-size))}>Previous</button>
 {offset+1}–{Math.min(offset+size,total)} of {number(total)}
 <button disabled={offset+size>=total} onClick={()=>move(offset+size)}>Next</button></div>:null;
}
export default function Admin({page}:{page:string}){
 const router=useRouter(),login=page==='login';
 const [admin,A]=useState<Row>(),[env,V]=useState(''),[sources,S]=useState<Row[]>([]),[rows,R]=useState<Row[]>([]);
 const [tabs,T]=useState<Row[]>(),[detail,D]=useState<Row>(),[busy,B]=useState(false),[error,E]=useState(''),[note,N]=useState('');
 const [search,Q]=useState(''),[hospital,H]=useState(''),[kind,K]=useState(''),[selected,C]=useState<string[]>([]);
 const [offset,P]=useState(0),[size,Z]=useState(50);
 const superAdmin=admin?.role==='super_admin';
 async function refresh(){
  const overview=await call('sources/overview');
  V(overview.environment);S(overview.hospitals);
  if(page!=='hospitals')R(await call(page==='changes'?'change-requests':page));
  C([]);P(0);
 }
 async function run(fn:()=>Promise<unknown>,success=''){
  B(true);E('');N('');
  try{await fn();if(success){await refresh();N(success)}}
  catch(e){E(message(e));if(page==='imports')await refresh().catch(()=>{});}
  finally{B(false)}
 }
 useEffect(()=>{if(!login)void run(async()=>{
  try{A(await call('auth/me'))}catch{router.replace('/admin/login');return}
  await refresh();
 })},[page]);
 const post=(path:string,body:Row,success:string)=>run(()=>call(path,'POST',body),success);
 function decide(ids:string[],status:string){
  if(!ids.length)return;
  const comment=status==='rejected'?prompt('Reason for rejecting these changes'):'';
  if(comment===null || (status==='rejected'&&!comment.trim()))return;
  if(confirm('Mark '+ids.length+' changes as '+status+' in '+env+'?'))
   void run(()=>call('change-requests','PATCH',{ids,status,comment}),'Saved '+ids.length+' decisions.');
 }
 function reset(){P(0);C([])}
 const filtered=rows.filter(r=>(!hospital||hospital===r.source_sheet_id)&&
  (!kind|| (kind==='warning'?Number(r.warnings)>0:kind===r.action_type))&&
  [r.doctor_name,r.sheet_sr_no,r.tab_name,r.department].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
 const visible=filtered.slice(offset,offset+size);
 const ids=visible.filter(r=>r.current_batch).map(r=>r.change_request_id);
 const title=sections.find(x=>x[0]===page)?.[1];
 const empty=(text:string)=><div className={s.empty}>{text}</div>;
 const alerts=<>{error&&<p role="alert">{error}</p>}{note&&<p role="status">{note}</p>}{busy&&<p aria-live="polite">Working…</p>}</>;
 if(login)return <div className={s.root}><div className={s.login}><ShieldCheck size={34}/><h1>Admin sign in</h1><p>Sqiki · Doctor directory</p>{alerts}
 <form onSubmit={e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.currentTarget));void run(async()=>{await call('auth/login','POST',data);router.replace('/admin/hospitals')})}}>
 <label>Email<input type="email" name="email" required autoComplete="username"/></label>
 <label>Password<input type="password" name="password" required autoComplete="current-password"/></label>
 <button className={s.primary} disabled={busy}>Sign in</button></form></div></div>;
 return <div className={s.root}>
 <div className={s.head}><strong>Sqiki <span>Admin</span></strong>
 <nav>{sections.map(([key,label,Icon])=><Link aria-current={key===page?'page':undefined} href={'/admin/'+key} key={key}><Icon size={16}/>{label}</Link>)}</nav>
 <button onClick={()=>run(async()=>{await call('auth/logout','POST');router.replace('/admin/login')})}><LogOut size={15}/>Sign out</button></div>
 <main>
 <div className={s.tools}><span className={s.env}>{env}</span><span>{admin?.full_name} · {admin?.role?.replace('_',' ')}</span>
 <button onClick={()=>run(async()=>D({title:'Recent activity',type:'audit',rows:await call('sources/activity')}))}><History size={16}/>Activity</button></div>
 <h1>{title}</h1>
 {alerts}
 {admin&&env&&<fieldset disabled={busy}>
 {page==='hospitals'&&<>
 <div className={s.tools}><p>Connect a tab from the Master Record. Sync doctors separately in Imports.</p>
 {superAdmin&&<button className={s.primary} onClick={()=>run(async()=>T(await call('sources/discover')))}><FileSpreadsheet size={17}/>Discover sheets</button>}</div>
 {tabs&&<section><h2>Master Record</h2>{tabs.length===0&&empty('No tabs found.')}
 {tabs.map(t=><div key={t.sheetId} className={s.line}><b>{t.title}</b><span>Tab {t.sheetId}</span>
 {t.connected?flag('connected'):<button onClick={()=>{if(confirm('Connect '+t.title+'?'))void run(async()=>{await call('sources/connect','POST',{sheetId:t.sheetId});T(undefined)},'Connected. No doctors imported.')}}><Plus size={14}/>Connect hospital</button>}</div>)}</section>}
 <h2>Registered hospitals ({sources.length})</h2>
 {!sources.length?empty('Discover sheets to connect your first hospital.'):
 <Table titles={['Hospital','Status','Active doctors','Pending','Last sync','Actions']}>{sources.map(h=><tr key={h.source_sheet_id}>
 <td><b>{h.hospital_name}</b><p>Tab {h.google_sheet_id}</p></td><td>{flag(h.hospital_active&&h.is_active?'active':'inactive')}</td>
 <td>{number(h.doctors)}</td><td>{number(h.pending)}</td><td>{date(h.last_imported_at)}</td><td><div className={s.actions}>
 <Link href="/admin/imports">Imports →</Link>
 {h.request_id?<span>Pending {h.action} · {h.reason}</span>:superAdmin&&<button onClick={()=>{
 const reason=prompt('Reason to '+(h.hospital_active?'deactivate':'reactivate')+' '+h.hospital_name);
 if(reason?.trim())void post('sources/hospital/'+h.hospital_id,{action:'request',reason},'Request created. Review it before release.')
 }}>{h.hospital_active?'Request deactivation':'Request reactivation'}</button>}
 {superAdmin&&h.request_id&&['approved','rejected'].map(action=><button key={action} onClick={()=>{
 if(confirm('Mark '+h.action+' as '+action+'? This affects the next release.')) void post('sources/hospital/'+h.hospital_id,{action,requestId:h.request_id},'Hospital request '+action)
 }}>{action==='approved'?'Approve':'Reject'}</button>)}
 </div></td></tr>)}</Table>}</>}
 {page==='imports'&&<>
 <p>Sync one hospital at a time. New and changed doctors go to Changes for review.</p>
 {sources.map(h=><div className={s.line} key={h.source_sheet_id}><Hospital size={18}/><b>{h.hospital_name}</b><span>Last sync · {date(h.last_imported_at)}</span>
 <button className={s.primary} disabled={!h.is_active||!h.hospital_active} onClick={()=>{
 if(confirm('Read '+h.tab_name.trim()+' and refresh pending changes? No automatic approval.'))
 void post('imports',{sourceSheetId:h.source_sheet_id},'Sync finished. Check issues before reviewing changes.')
 }}><RefreshCw size={15}/>Sync from Google Sheets</button></div>)}
 {!sources.length&&<Link href="/admin/hospitals">Connect a hospital →</Link>}
 <div className={s.tools}><h2>Import history</h2><Link href="/admin/changes">Review changes →</Link></div>
 {!rows.length?empty('No imports yet.'):
 <Table titles={['Run','Hospital','Started','Rows','Candidates','Warnings','Errors','Status','Report']}>
 {rows.map(r=><tr key={r.import_run_id}><td>#{r.import_run_id}</td><td>{r.tab_name}</td><td>{date(r.started_at)}</td>
 <td>{number(r.rows_read)}</td><td>{number(r.doctors_grouped)}</td><td>{number(r.warnings)}</td><td>{number(r.errors)}</td>
 <td>{flag(r.status)}{r.error_message&&<p>{r.error_message}</p>}</td>
 <td><button onClick={()=>run(async()=>D({type:'issues',title:'Run #'+r.import_run_id+' · '+r.tab_name,rows:await call('imports/'+r.import_run_id+'/errors')}))}>View issues</button></td></tr>)}</Table>}</>}
 {page==='changes'&&<>
 <p>{number(rows.length)} pending changes · Compare proposals before approving. Selection applies to this page only.</p>
 <div className={s.tools}>
 <Search size={17}/><input aria-label="Search changes" placeholder="Doctor, department or serial" value={search} onChange={e=>{Q(e.target.value);reset()}}/>
 <select aria-label="Hospital" value={hospital} onChange={e=>{H(e.target.value);reset()}}><option value="">All hospitals</option>{sources.map(h=><option key={h.source_sheet_id} value={h.source_sheet_id}>{h.hospital_name}</option>)}</select>
 <select aria-label="Change type" value={kind} onChange={e=>{K(e.target.value);reset()}}><option value="">All changes</option><option value="new">New</option><option value="update">Updated</option><option value="warning">With warnings</option></select>
 <select aria-label="Page size" value={size} onChange={e=>{Z(+e.target.value);reset()}}>{[25,50,100,200].map(n=><option key={n} value={n}>{n} rows</option>)}</select>
 </div>
 <div className={s.tools}><label><input type="checkbox" checked={!!ids.length&&selected.length===ids.length} disabled={!ids.length} onChange={e=>C(e.target.checked?ids:[])}/> Select page</label>
 <span>{number(filtered.length)} results</span><button disabled={!selected.length} onClick={()=>decide(selected,'rejected')}>Reject</button>
 <button className={s.primary} disabled={!selected.length} onClick={()=>decide(selected,'approved')}>Approve selected ({selected.length})</button></div>
 {!visible.length?empty('No matching changes.'):
 <Table titles={['','Serial','Doctor','Hospital','Department','Branches','Change','Review']}>{visible.map(r=>{
 const id=r.change_request_id;
 return <tr key={id}><td><input aria-label={'Select '+r.doctor_name} type="checkbox" checked={selected.includes(id)} disabled={!r.current_batch}
 onChange={e=>C(e.target.checked?[...selected,id]:selected.filter(x=>x!==id))}/></td>
 <td>{r.sheet_sr_no}</td><td><b>{r.doctor_name}</b>{Number(r.warnings)>0&&<p>{r.warnings} warnings</p>}</td>
 <td>{r.tab_name}</td><td>{r.department||'—'}</td><td>{r.branches}</td><td>{flag(r.current_batch?r.action_type:'unavailable')}</td>
 <td><div className={s.actions}><button onClick={()=>run(async()=>D({title:r.doctor_name,change:await call('change-requests/'+id)}))}>Compare</button>
 <button disabled={!r.current_batch} onClick={()=>decide([id],'approved')}>Approve</button>
 <button onClick={()=>decide([id],'rejected')}>Reject</button></div></td></tr>
 })}</Table>}
 <Pager {...{offset,move:(n)=>{C([]);P(n)},total:filtered.length,size}}/></>}
 {page==='releases'&&<>
 <p>Prepare the approved directory, inspect the snapshot and open the website to check the doctor cards. Corrections go back through Imports and Changes.</p>
 {env!=='staging'&&<p role="status">Local testing only. Publishing is available on Staging.</p>}
 {rows[0]?.locked_by_rollback&&<p role="alert">Rollback protection active. Correct the sheet, sync and approve the corrections before checking a fresh release.</p>}
 <div className={s.tools}>
 <button onClick={()=>run(async()=>D({title:'Approved directory',rows:await call('releases/preview')}))}>Preview approved data</button>
 <a href="/doctors" target="_blank" rel="noreferrer">Open {env==='staging'?'Staging':'local'} website <ArrowUpRight size={15}/></a>
 {superAdmin&&<button className={s.primary} onClick={()=>post('releases',{},'Snapshot prepared. Inspect it before signing off.')}>Prepare release</button>}</div>
 {!rows.length?empty('No releases yet. Approve doctor records first.'):
 rows.map(r=>{
 const path='releases/'+r.release_id,rollback=!!r.rollback_of_release_id;
 const latest=rows.find(x=>x.status==='published');
 const stale=latest&&BigInt(r.release_number)<BigInt(latest.release_number);
 return <section key={r.release_id}>
 <div className={s.tools}><b>{rollback?'Rollback':'Release'} #{r.release_number}</b>{flag(r.status)}
 <span>{number(r.doctors)} doctors · {date(r.created_at)}</span>
 <button onClick={()=>run(async()=>D({title:'Snapshot #'+r.release_number,rows:(await call(path)).snapshot}))}>Inspect</button></div>
 {rollback&&<p>Restores release #{rows.find(x=>x.release_id===r.restored_from_release_id)?.release_number}</p>}
 {superAdmin&&r.status==='prepared'&&!stale&&<div className={s.actions}>
 {r.checked_at?<span>Checked {date(r.checked_at)}</span>:<button onClick={()=>{
 if(confirm(rollback?'Have you inspected this earlier snapshot?':'Have you opened the website and verified these approved records?'))
 void post(path+'/check',{checksum:r.checksum},'Check recorded.')
 }}>{rollback?'Confirm rollback review':'Confirm website check'}</button>}
 {env==='staging'&&<button className={s.primary} disabled={!r.checked_at} onClick={()=>{
 if(confirm('Publish '+r.doctors+' doctors to Production?'+(Number(r.doctors)===0?' This hides ALL doctors.':'')))
 void post(path+'/publications',{checksum:r.checksum},'Published.')
 }}>Publish to Production</button>}</div>}
 {superAdmin&&r.status==='published'&&stale&&!r.locked_by_rollback&&
 <button onClick={()=>{if(confirm('Prepare a new snapshot from release #'+r.release_number+'?'))void post(path+'/rollbacks',{},'Rollback prepared. Inspect and publish separately.')}}>Prepare rollback</button>}
 </section>
 })}</>}
 </fieldset>}
 {detail&&<Dialog title={detail.title} close={()=>D(undefined)}><Details item={detail}/></Dialog>}
 </main></div>
}
