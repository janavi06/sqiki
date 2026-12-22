import {createHash} from 'node:crypto';
import {adminOnly,env} from '../src/config/env.js';
import {getSpreadsheetId} from '../src/config/sheets.js';
import {getAvailableSheets,readSheetData} from '../src/lib/sheetReader.js';
import {processSheet} from '../src/services/doctorProcessing.service.js';
import {list} from '../src/repositories/sources.repo.js';
import {register} from '../src/repositories/imports.repo.js';
import {pool} from '../src/db/pool.js';

try {
  adminOnly();
  const args=process.argv.slice(2);
  if(env.APP_ENV!=='development'||args.length>1||(args.length && args[0]!=='--register'))
    throw Error('Use development with no argument or --register');
  const doc=getSpreadsheetId();
  const tab=(await getAvailableSheets()).find(t=>t.sheetId===243847911);
  if(tab?.title.trim().toLowerCase()!=='apollo') throw Error('Check Apollo tab ID and spreadsheet');
  const sheet=await readSheetData(tab.title,doc);
  if(sheet.sheetId!==tab.sheetId || !sheet.records.length) throw Error('Tab changed or empty');
  const result=processSheet({...tab,spreadsheetId:doc},sheet);
  const {rows,doctors,blocked,issues}=result;
  console.table([{tab:tab.title,rows,candidates:doctors.length,blocked:blocked.length,
    practices:doctors.flatMap(d=>d.practices).length,links:doctors.flatMap(d=>d.profileLinks).length}]);
  console.table(blocked.map(b=>({serial:b.serialNumber,rows:b.rows.join(', ')})));
  for(const message of new Set(issues.map(i=>i.message))){
    const numbers=issues.filter(i=>i.message===message).map(i=>i.row);
    console.log(message,numbers.length,'rows',numbers.slice(0,20).join(', '));
  }
  if(!args.length) console.log('Read-only. No database writes.');
  else {
    if(!doctors.length) throw Error('No eligible candidates');
    const old=(await list()).find(s=>s.spreadsheet_id===doc && Number(s.google_sheet_id)===tab.sheetId);
    if(old && (!old.is_active || old.tab_name!==tab.title)) throw Error('Existing source inactive or renamed. Review mapping.');
    const code='S'+createHash('sha256').update(doc+':'+tab.sheetId).digest('hex').slice(0,24);
    const source=old??await register(code,tab.title.trim(),doc,tab.title,tab.sheetId);
    if(!source) throw Error('Source conflict. Check existing tab mapping.');
    console.log('Apollo source_sheet_id:',source.source_sheet_id,'No doctors imported.');
  }
} catch(error) {
  console.error(error.message);
  process.exitCode=1;
} finally { await pool.end(); }
