import {createHmac,timingSafeEqual} from 'node:crypto';
import {z} from 'zod';
import * as repo from '../repositories/visitorCopy.repo.js';
import {env} from '../config/env.js';
import {AppError} from '../utils/AppError.js';

const digest = z.string().regex(/^[0-9a-f]{64}$/);
const schema = z.object({
  id:z.string().uuid(),version:z.string().regex(/^[1-9][0-9]{0,18}$/),
  items:z.array(z.object({
    key:digest,profileTag:digest,active:z.boolean(),verified:z.boolean(),
    shortlist:z.array(z.object({source:digest,serial:z.string().max(100)}).strict())
  }).strict()).max(50)
}).strict();

function mac(secret,value) {
  if (!secret || secret.length < 32) throw new AppError('Copy configuration missing',503);
  return createHmac('sha256',secret).update(value).digest('hex');
}
const token = value => mac(process.env.COPY_MASK_SECRET,JSON.stringify(value));
export function mask(row) {
  return {
    key:token(['visitor',row.visitor_id]),
    profileTag:token(['profile',row.visitor_id,row.full_name,row.email,row.phone_number]),
    active:row.is_active,verified:row.is_verified,
    shortlist:row.shortlist.map(x=>({source:token(['sheet',x.spreadsheet,x.tab]),serial:x.serial}))
  };
}
export function signature(time,body) {
  return mac(process.env.COPY_SECRET,'sqiki-copy-v1.'+time+'.'+body);
}
export async function accept(time,sig,body) {
  if (env.APP_ENV!=='staging'||!/^\d{13}$/.test(time||'')||
    Math.abs(Date.now()-Number(time))>120000||!/^[a-f0-9]{64}$/.test(sig||'')||
    !timingSafeEqual(Buffer.from(sig),Buffer.from(signature(time,body))))
    throw new AppError('Invalid copy signature',401);
  const batch=schema.parse(JSON.parse(body));
  await repo.receive(batch);
  return batch.id;
}
export async function copy() {
  if(env.APP_ENV!=='production') throw Error('Production only');
  const url=new URL('/internal/visitor-copy',process.env.STAGING_URL);
  if(url.protocol!=='https:' || !process.env.COPY_SECRET || process.env.COPY_SECRET===process.env.COPY_MASK_SECRET)
    throw Error('Check transfer settings');
  const batch=await repo.prepare(mask);
  if(!batch) return 0;
  try {
    const body=JSON.stringify(schema.parse(batch)), time=String(Date.now());
    const r=await fetch(url,{method:'POST',redirect:'error',signal:AbortSignal.timeout(30000),
      headers:{'content-type':'application/json','x-copy-time':time,'x-copy-signature':signature(time,body)},body});
    if(!r.ok || (await r.json()).id!==batch.id) throw Error('No acknowledgement');
    await repo.finish(batch);
    return batch.items.length;
  } catch(err) { await repo.fail(batch); throw err; }
}
