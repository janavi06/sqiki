// Run from Sqiki backend. Reads configuration from that backend's .env.
import {createRequire} from 'node:module';
import {resolve} from 'node:path';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const require=createRequire(resolve('package.json'));
const env=require('dotenv').parse(fs.readFileSync('.env'));
const [mode,path]=process.argv.slice(2);
assert(['export','preview','import'].includes(mode)&&path,'Expected export, preview or import followed by a file path');
const writing=mode!=='export';
assert.equal(env.APP_ENV,writing?'production':'development');
assert.equal(env.DB_NAME,'sqiki_dev');
assert(!env.DATABASE_URL && ['localhost','127.0.0.1'].includes(env.DB_HOST),'Use local DB_HOST and DB_NAME settings');
if(writing) assert.equal(env.DB_USER,'sqiki_dev_user');
const db=new (require('pg').Client)({host:env.DB_HOST,port:Number(env.DB_PORT||5432),user:env.DB_USER,password:env.DB_PASSWORD,database:env.DB_NAME});
const source="google_sheet_id=243847911 AND lower(btrim(tab_name))='apollo' AND is_active";
const doctors='source_sheet_id IN (SELECT source_sheet_id FROM source_sheets WHERE '+source+') AND is_active';
const related='doctor_id IN (SELECT doctor_id FROM doctors WHERE '+doctors+')';
const tables={
 hospitals:['hospital_id','hospital_id IN (SELECT hospital_id FROM source_sheets WHERE '+source+')'],
 source_sheets:['source_sheet_id',source],
 branches:['branch_id','branch_id IN (SELECT branch_id FROM doctor_practices WHERE '+related+')'],
 doctors:['doctor_id',doctors],
 doctor_profile_links:['profile_link_id',related],
 doctor_practices:['practice_id',related],
 doctor_qualifications:['qualification_id',related]
};
const query=async(sql,args)=>(await db.query(sql,args)).rows;
async function snapshot(){
 const data={};
 for(const [name,[id,where]] of Object.entries(tables)){
  const [r]=await query('SELECT coalesce(json_agg(t ORDER BY '+id+"),'[]')::text AS payload FROM "+name+' t WHERE '+where);
  data[name]=r.payload;
 }
 const counts=Object.fromEntries(Object.entries(data).map(([k,v])=>[k,JSON.parse(v).length]));
 console.table(counts);
 assert(counts.hospitals===1 && counts.source_sheets===1 && counts.doctors===2052,'Expected one Apollo source and 2052 active doctors');
 const [r]=await query('SELECT count(distinct d.doctor_id) AS n FROM doctors d JOIN hospitals h USING(hospital_id) JOIN doctor_practices p ON p.doctor_id=d.doctor_id JOIN branches b ON b.branch_id=p.branch_id WHERE d.is_active AND h.is_active AND p.is_active AND b.is_active AND d.source_sheet_id IN (SELECT source_sheet_id FROM source_sheets WHERE '+source+')');
 assert.equal(r.n,'2052','Some doctors are missing active practices');
 return JSON.stringify(data);
}
const hash=s=>createHash('sha256').update(s).digest('hex');
try{
 await db.connect();
 await query(writing?'BEGIN':'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
 await query("SET LOCAL search_path = public, pg_catalog; SET LOCAL TIME ZONE 'UTC'; SET LOCAL lock_timeout='5s'");
 if(!writing){
  const raw=await snapshot();
  await query('COMMIT');
  fs.writeFileSync(path,raw,{flag:'wx',mode:0o600});
  console.log('Exported. SHA256',hash(raw));
 }else{
  const raw=fs.readFileSync(path,'utf8'),data=JSON.parse(raw);
  console.log('SHA256',hash(raw));
  if(mode==='import')assert.equal(process.argv[4],hash(raw),'Supply matching export SHA256 as last argument');
  await query('LOCK TABLE '+Object.keys(tables).join(',')+' IN ACCESS EXCLUSIVE MODE');
  for(const name of Object.keys(tables)){
   assert.equal((await query('SELECT 1 FROM '+name+' LIMIT 1')).length,0,name+' already contains records. Stopped.');
  }
  for(const [name,[id]] of Object.entries(tables)){
   await query('INSERT INTO '+name+' OVERRIDING SYSTEM VALUE SELECT * FROM json_populate_recordset(NULL::'+name+',$1::json)',[data[name]]);
   const [r]=await query('SELECT coalesce(max('+id+'),0)+1 AS n FROM '+name);
   assert(/^[1-9][0-9]*$/.test(r.n));
   await query('ALTER TABLE '+name+' ALTER COLUMN '+id+' RESTART WITH '+r.n);
  }
  assert((await snapshot())===raw,'Source and destination differ');
  await query(mode==='import'?'COMMIT':'ROLLBACK');
  console.log(mode==='import'?'Committed 2052 Apollo doctors.':'Preview passed. Rolled back. No records saved.');
 }
}catch(e){
 await db.query('ROLLBACK').catch(()=>{});
 console.error(e.code==='ERR_ASSERTION'?e.message.split('\n')[0]:e.code||'Transfer failed',e.table||'');
 process.exitCode=1;
}finally{await db.end()}
