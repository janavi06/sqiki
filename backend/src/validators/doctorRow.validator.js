import {normalizeDoctorRow} from '../integrations/googleSheets/normalizer.js';

const limits = {
  serialNumber:100, doctorName:255, branchName:255, branchArea:255,
  department:255, designation:255, speciality:255, workingAt:255,
  state:150, city:150, registrationId:150, domesticContact:50, internationalContact:50
};

export function validateRow(record) {
  const row=normalizeDoctorRow(record);
  const errors=[];
  // Client convention: DD/MM/YY means 20YY. Never infer a missing year.
  for (const field of ['lastChecked','updatedDate']) {
    const raw=row[field+'Raw'];
    if (field === "updatedDate" && /^\d{5}$/.test(raw ?? "") && +raw >= 36526 && +raw < 73051) {
      row[field] = new Date(Date.UTC(1899,11,30) + Number(raw)*86400000).toISOString().slice(0,10);
      row.warnings=row.warnings.filter(w=>w!=="Check updatedDate");
    }
    const match=raw?.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2})$/);
    if(match) {
      const expanded=match[1]+'/'+match[2]+'/20'+match[3];
      row[field]=normalizeDoctorRow({[field]:expanded})[field];
      if(row[field]) row.warnings=row.warnings.filter(w=>w!=='Check '+field);
    }
  }
  for(const field of ['serialNumber','doctorName','branchName']) {
    if(!row[field] || row[field].startsWith('#')) errors.push('Missing or invalid '+field);
  }
  for(const [field,max] of Object.entries(limits)) {
    if(Array.from(row[field]??'').length>max) errors.push('Too long: '+field);
  }
  for(const field of ['profileUrl','sourceUrl','photoUrl']) {
    if(!row[field]) continue;
    let valid=false;
    try {
      const url=new URL(row[field]);
      valid=/^https?:\/\//i.test(row[field]) && !/[\s\\]/.test(row[field])
        && !url.username && !url.password;
    } catch { /* Handled below. */ }
    if(!valid) {
      if(field==='profileUrl') errors.push('Invalid profileUrl');
      else row.warnings.push('Invalid '+field);
      row[field]=null;
    }
  }
  if(!record.profileUrl || (!row.profileUrl && !errors.includes('Invalid profileUrl')))
    row.warnings.push('Missing profile URL');
  return {row,errors};
}
