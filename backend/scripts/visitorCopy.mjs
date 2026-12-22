import {copy} from '../src/services/visitorCopy.service.js';
import {pool} from '../src/db/pool.js';
try {console.log('Visitors acknowledged:',await copy());}
catch { console.error('Visitor transfer failed. Check environment and retry.');process.exitCode=1; }
finally {await pool.end();}
