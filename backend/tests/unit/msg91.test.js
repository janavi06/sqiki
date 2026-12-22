import test from 'node:test';
import assert from 'node:assert/strict';
import { deliver, smsSettings } from '../../src/config/otpProvider.js';

test('SMS delivery uses a template variable and never calls Verify OTP', async t => {
  const settings = { authkey:'test', templateId:'test-id' };
  const mock = t.mock.method(globalThis,'fetch',async (url,options)=>{
    assert.equal(url,'https://control.msg91.com/api/v5/flow');
    assert.equal(options.headers.authkey,settings.authkey);
    assert.deepEqual(JSON.parse(options.body),{
      template_id:settings.templateId,
      recipients:[{mobiles:'919000000000',var1:'456789'}]
    });
    return Response.json({type:'success'});
  });
  await deliver('+919000000000','456789',settings);
  assert.equal(mock.mock.callCount(),1);
  mock.mock.mockImplementation(async()=>Response.json({type:'error'}));
  await assert.rejects(deliver('+919000000000','456789',settings),/SMS request failed/);
  assert.throws(()=>smsSettings('+10000000000'));
});
