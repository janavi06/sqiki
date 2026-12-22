// Compare complete snapshots of ONE tab. Never infer deletions or approvals.
function stable(value) {
  if(Array.isArray(value)) return value.map(stable);
  if(value && typeof value==='object')
    return Object.fromEntries(Object.keys(value).sort().map(k=>[k,stable(value[k])]));
  return value;
}

export function compareSheet(result,previous) {
  if(!previous || previous.source.spreadsheetId!==result.source.spreadsheetId ||
    previous.source.sheetId!==result.source.sheetId) throw Error('Expected the same spreadsheet and tab');
  const old=new Map(previous.doctors.map(d=>[d.serialNumber,d]));
  if(old.size!==previous.doctors.length) throw Error('Duplicate baseline identities');
  const changes=[];
  for(const d of result.doctors) {
    const before=old.get(d.serialNumber);
    let action='new';
    if(before) {
      const name=x=>x.doctorName.trim().replace(/\s+/g,' ').toLowerCase();
      if(name(before)!==name(d) ||
        (before.registrationId && d.registrationId && before.registrationId!==d.registrationId))
        action='identity_review';
      else action=JSON.stringify(stable(before))===JSON.stringify(stable(d))?'unchanged':'update';
    }
    changes.push({action,serialNumber:d.serialNumber});
    old.delete(d.serialNumber);
  }
  for(const item of result.blocked) {
    old.delete(item.serialNumber);
    changes.push({action:'blocked',serialNumber:item.serialNumber});
  }
  for(const serialNumber of old.keys()) changes.push({action:'missing_review',serialNumber});
  return changes;
}
