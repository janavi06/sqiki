import {env} from '../src/config/env.js';
import {getAvailableSheets,readSheetData} from '../src/integrations/googleSheets/sheetReader.js';
import {processSheet} from '../src/services/doctorProcessing.service.js';

async function preview() {
  const args=process.argv.slice(2);
  if(args.length>1 || (args.length && !/^\d+$/.test(args[0]))) throw Error('Invalid tab ID');
  const tabs=(await getAvailableSheets()).filter(t=>!args.length || String(t.sheetId)===args[0]);
  if(!tabs.length) throw Error('No matching tabs');
  const totals=[];
  for(const tab of tabs) {
    try {
      const data=await readSheetData(tab.title);
      const result=processSheet({...tab,spreadsheetId:env.GOOGLE_SPREADSHEET_ID},data);
      const {doctors,issues,blocked}=result;
      const sum=field=>doctors.reduce((n,d)=>n+d[field].length,0);
      totals.push({tab:tab.title,rows:result.rows,candidates:doctors.length,
        practices:sum('practices'),links:sum('profileLinks'),
        multiBranch:doctors.filter(d=>d.branches.length>1).length,
        sharedLinks:doctors.flatMap(d=>d.profileLinks).filter(l=>l.branchKeys.length>1).length,
        duplicates:result.duplicates,blocked:blocked.length});
      if(issues.length) {
        console.log(tab.title,'issues by type');
        const counts=new Map();
        for(const i of issues) {
          const label=i.level+' / '+i.message;
          counts.set(label,(counts.get(label)??0)+1);
        }
        console.table(Object.fromEntries(counts));
        if(blocked.length) console.table(blocked.map(b=>({serial:b.serialNumber,rows:b.rows.join(', ')})));
        for(const i of issues.filter(i=>!i.serial)) console.warn('Row',i.row,i.message);
      }
      if(!result.rows || issues.some(i=>i.level==='error')) process.exitCode=2;
    } catch(error) {
      console.error('Could not process tab',tab.title,error.name==='AppError'?error.message:'Check read access and headers');
      process.exitCode=1;
    }
  }
  console.table(totals);
  console.log('Read-only preview. No registrations, imports or approvals.');
}
preview().catch(()=>{console.error('Check Sheets credentials and numeric tab ID.');process.exitCode=1;});
