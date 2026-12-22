import {createColumnMap,mapDoctorRow} from '../integrations/googleSheets/columnMapper.js';
import {validateRow} from '../validators/doctorRow.validator.js';
import {qualifications} from '../utils/doctorQualifications.js';

const key=JSON.stringify;
const canonical=text=>String(text??'').trim().replace(/\s+/g,' ').toLowerCase();
const sorted=map=>[...map.keys()].sort().map(id=>map.get(id));
const pick=(r,fields)=>Object.fromEntries(fields.map(f=>[f,r[f]??null]));
const identity=['doctorName','registrationId','experienceDisplay','experienceYears','photoUrl'];
const role=['department','speciality','designation','workingAt','domesticContact',
            'internationalContact','emergencyContact','profileUrl'];

// One invocation per spreadsheet tab. Only validated whole groups become candidates.
export function processSheet({spreadsheetId,sheetId,title},sheet) {
  if(!spreadsheetId || !Number.isSafeInteger(sheetId) || sheetId<0) throw Error('Invalid sheet identity');
  const columns=createColumnMap(sheet.headers);
  const groups=new Map(), issues=[], doctors=[], blocked=[];
  let duplicates=0;
  const source={spreadsheetId,sheetId,title};
  for(const record of sheet.records) {
    const {row,errors}=validateRow(mapDoctorRow(record,columns));
    const serial=row.serialNumber;
    const add=(level,message)=>issues.push({level,serial,row:row.rowNumber,message});
    for(const warning of new Set(row.warnings)) add('warning',warning);
    for(const error of errors) add('error',error);
    if(!serial) continue;
    if(!groups.has(serial)) groups.set(serial,[]);
    groups.get(serial).push({row,errors});
  }

  for(const [serialNumber,entries] of groups) {
    const doctor={serialNumber};
    const branches=new Map(), practices=new Map(), links=new Map(), degrees=new Map();
    let invalid=entries.some(e=>e.errors.length);
    for(const {row} of entries) {
      const log=(level,message)=>issues.push({level,serial:serialNumber,row:row.rowNumber,message});
      const warn=message=>log('warning',message);
      const fail=message=>{invalid=true;log('error',message)};
      for(const field of identity) {
        const value=row[field]??null;
        if(doctor[field]!=null && value!=null &&
           (field==='photoUrl'?doctor[field]!==value:canonical(doctor[field])!==canonical(value)))
          fail('Conflicting '+field);
        doctor[field]??=value;
      }

      const location=pick(row,['branchName','branchArea','city','state']);
      const branchKey=key(Object.values(location).map(canonical));
      if(!branches.has(branchKey)) branches.set(branchKey,{branchKey,...location});

      if(row.profileUrl) {
        const shared=links.get(row.profileUrl)??new Set();
        shared.add(branchKey);
        links.set(row.profileUrl,shared);
      }

      const practice={branchKey,...pick(row,role)};
      const id=key(practice);
      const metadata=pick(row,['sourceName','sourceUrl','urlType','updatedDate','lastChecked']);
      if(practices.has(id)) {
        duplicates++;
        if(key(practices.get(id).source)!==key(metadata)) fail('Conflicting practice source metadata');
      } else practices.set(id,{...practice,source:metadata});

      for(const degree of qualifications(row,warn,fail)) degrees.set(key(degree),degree);
    }
    if(invalid) {
      blocked.push({serialNumber,rows:entries.map(e=>e.row.rowNumber)});
      continue;
    }
    doctor.branches=sorted(branches);
    doctor.practices=sorted(practices);
    doctor.profileLinks=[...links.keys()].sort().map(url=>({url,branchKeys:[...links.get(url)].sort()}));
    doctor.qualifications=[...degrees.values()];
    doctors.push(doctor);
  }
  return {source,rows:sheet.records.length,doctors,issues,blocked,duplicates};
}
