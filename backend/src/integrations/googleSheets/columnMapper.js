import { AppError } from '../../utils/AppError.js';

const aliases = {
  serialNumber:'s.no|sr.no|sr no|s no',
  doctorName:'doctor name|doctors name',
  department:'department',
  designation:'designation',
  speciality:'speciality|specialty|speciality/ department',
  experience:'exp (in yrs)|experience',
  workingAt:'working at',
  city:'city',
  state:'state',
  branchName:'branch name',
  branchArea:'branch area|branch',
  profileUrl:'profile url',
  urlType:'url type',
  sourceName:'source',
  sourceUrl:'source link',
  qualification:'course|educational qualification',
  institution:'institution|institute',
  passingYear:'year',
  durationYear:'duration year',
  domesticContact:'appointment contact no domestic',
  internationalContact:'appointment contact no international',
  emergencyContact:'emergency contact',
  registrationId:'reg. id|registration id',
  lastChecked:'last checked|last verified',
  updatedDate:'date updated|updated date',
  photoUrl:'photo url|image url'
};

export function createColumnMap(headers) {
  const map={};
  for(const [field,choices] of Object.entries(aliases)) {
    const found=headers.filter(h=>choices.split('|').includes(
      h.toLowerCase().replace(/-/g,' ').replace(/\s+/g,' ').trim()));
    if(found.length>1) throw new AppError('Multiple columns found for '+field,422);
    map[field]=found[0]??null;
  }
  for(const field of ['serialNumber','doctorName','branchName','branchArea','profileUrl']) {
    if(!map[field]) throw new AppError('Missing required column: '+field,422);
  }
  return map;
}

export function mapDoctorRow({rowNumber,data,hyperlinks={}},map) {
  const row={rowNumber,rawData:data,hyperlinks};
  for(const [field,h] of Object.entries(map)) {
    row[field]=h?((field.endsWith('Url')&&hyperlinks[h])||data[h]||null):null;
  }
  return row;
}
