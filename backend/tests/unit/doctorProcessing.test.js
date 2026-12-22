import test from 'node:test';
import assert from 'node:assert/strict';
import {processSheet} from '../../src/services/doctorProcessing.service.js';
import {compareSheet} from '../../src/services/doctorComparison.service.js';

const source={spreadsheetId:'fixture',sheetId:0,title:'Example '};
const fields=['S.No','Doctor Name','Branch Name','Branch Area','Profile URL','Department',
  'Designation','Course','Institution','Year','Appointment Contact No\nDomestic','Exp (In Yrs)','Date Updated'];
const example={'S.No':'001','Doctor Name':'Test','Branch Name':'Location','Branch Area':'A',
  'Profile URL':'https://example.invalid/A','Department':'One','Designation':'Director'};
const run=(rows,tab=source)=>processSheet(tab,{headers:fields,records:rows.map((r,i)=>({
  data:{...example,...r},rowNumber:i+2,hyperlinks:{}
}))});

test('same serial, shared URL, different branches and roles',()=>{
  const [d]=run([{}, {'Branch Area':'B',Designation:'Consultant'}]).doctors;
  assert.equal(d.serialNumber,'001');
  assert.equal(d.branches.length,2);
  assert.equal(d.practices.length,2);
  assert.equal(d.profileLinks.length,1);
  assert.equal(d.profileLinks[0].branchKeys.length,2);
});
test('same branch preserves roles, distinct URLs and contacts',()=>{
  const [d]=run([{}, {Designation:'Consultant'}, {'Profile URL':'https://example.invalid/a'},
    {'Appointment Contact No\nDomestic':'022 100'}]).doctors;
  assert.equal(d.branches.length,1);
  assert.equal(d.practices.length,4);
  assert.equal(d.profileLinks.length,2);
});
test('exact duplicate practice is skipped',()=>{
  const r=run([{},{}]);
  assert.equal(r.duplicates,1);
  assert.equal(r.doctors[0].practices.length,1);
});
test('absent URL preserves practice',()=>{
  const [d]=run([{'Profile URL':''}]).doctors;
  assert.equal(d.practices.length,1);
  assert.equal(d.profileLinks.length,0);
});
test('invalid sibling blocks the whole group',()=>{
  const r=run([{}, {'Profile URL':'javascript:void(0)'},{'S.No':'2'}]);
  assert.equal(r.blocked.length,1);
  assert.equal(r.doctors[0].serialNumber,'2');
});
test('conflicting identity and missing serial produce errors',()=>{
  const r=run([{}, {'Doctor Name':'Other'},{'S.No':''}]);
  assert.equal(r.doctors.length,0);
  assert.deepEqual(r.blocked[0].rows,[2,3]);
  assert(r.issues.some(i=>i.level==='error'&&i.row===4));
});
test('qualifications align, preserve blank positions and deduplicate',()=>{
  const row={Course:'A\nB\nC',Institution:'I\n\nK',Year:'2000\n2001\n2002'};
  const [d]=run([row,row]).doctors;
  assert.equal(d.qualifications.length,3);
  assert.equal(d.qualifications[1].institution,null);
  assert.equal(d.qualifications[2].institution,'K');
});
test('mismatched years are flagged rather than assigned arbitrarily',()=>{
  const r=run([{Course:'A\nB',Year:'2000'}]);
  assert(r.issues.some(i=>i.message.includes('alignment')));
  assert.equal(r.doctors[0].qualifications[0].year,null);
});
test('day first short date, experience and phone',()=>{
  const [d]=run([{'Date Updated':'20/11/26','Exp (In Yrs)':'22+','Appointment Contact No\nDomestic':'0123'}]).doctors;
  assert.equal(d.experienceYears,22);
  assert.equal(d.practices[0].domesticContact,'0123');
  assert.equal(d.practices[0].source.updatedDate,'2026-11-20');
});
test('comparison uses spreadsheet and tab identity, not title',()=>{
  const r=run([{}]);
  assert.throws(()=>compareSheet(r,run([{}],{...source,sheetId:1})));
  assert.throws(()=>compareSheet(r,run([{}],{...source,spreadsheetId:'other'})));
  assert.equal(compareSheet(r,run([{}],{...source,title:'Renamed'}))[0].action,'unchanged');
});
test('compare new, changed, missing, blocked and identity changes',()=>{
  const old=run([{}]);
  const act=rows=>compareSheet(run(rows),old).map(c=>c.action);
  assert.deepEqual(act([{'S.No':'2'}]),['new','missing_review']);
  assert.deepEqual(act([{Designation:'Changed'}]),['update']);
  assert.deepEqual(act([{'Doctor Name':'Changed'}]),['identity_review']);
  assert.deepEqual(act([{}, {'Doctor Name':'Other'}]),['blocked']);
});
test('reordering branches produces no false change',()=>{
  const second={'Branch Area':'B'};
  assert.equal(compareSheet(run([{},second]),run([second,{}]))[0].action,'unchanged');
});
