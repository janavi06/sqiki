// Save in backend/scripts. Requires the local API. No catalog changes.
import { input, password } from '@inquirer/prompts';
import { env } from '../src/config/env.js';
import assert from 'node:assert/strict';
if (env.APP_ENV !== 'development') throw Error('Local development only');
const base = 'http://127.0.0.1:'+env.PORT+'/api/admin/';
let cookie = '';
async function check(path,status,body) {
  const response = await fetch(base+path,{
    method: body ? 'POST' : 'GET', redirect:'error',
    headers:{ Origin:env.WEB_ORIGIN,'X-Sqiki':'1','Content-Type':'application/json',Cookie:cookie },
    body:body ? JSON.stringify(body) : undefined
  });
  console.log(path,response.status);
  assert.equal(response.status,status);
  if(path==='auth/login') {
    cookie=response.headers.get('set-cookie')?.split(';')[0];
    assert.ok(cookie?.startsWith('sq_admin='));
  }
  if(path==='auth/me' && status===200){
    const {role}=await response.json();
    assert.ok(['admin','super_admin'].includes(role));
    console.log('Role',role);
  }
}
try {
  await check('auth/me',401);
  const email=(await input({message:'Admin email'})).trim();
  const pass=await password({message:'Admin password',mask:'*'});
  await check('auth/login',200,{email,password:pass});
  try {await check('auth/me',200);await check('sources',200);}
  finally {await check('auth/logout',204,{});}
  await check('auth/me',401);
  console.log('Admin session checks passed');
} catch {
  console.error('Check server, admin credentials, environment and HTTP status above.');
  process.exitCode=1;
}
