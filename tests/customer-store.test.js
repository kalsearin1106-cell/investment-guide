import test from 'node:test';
import assert from 'node:assert/strict';
import { createCustomerStore } from '../customer-store.js';

test('customer profile collects email and identity but never the Google display name', async () => {
  const calls = [];
  const store = createCustomerStore({
    origin: 'https://example.supabase.co', key: 'sb_secret_test',
    fetcher: async (url, options) => {
      calls.push({ url: String(url), ...options });
      return new Response(JSON.stringify([]), { status: 200 });
    },
  });
  await store.profile({ id: 'verified-google-id', email: 'member@example.com', name: 'Do not store me' }, true);
  const payload = JSON.parse(calls[1].body);
  assert.deepEqual(Object.keys(payload).sort(), ['email', 'last_login_at', 'user_id']);
  assert.equal(payload.user_id, 'verified-google-id');
  assert.equal(payload.email, 'member@example.com');
  assert.ok(!calls[1].body.includes('Do not store me'));
  await store.customers();
  assert.ok(!new URL(calls[2].url).searchParams.get('select').split(',').includes('name'));
});

test('event collection checks the stored choice and stops after optional consent is withdrawn', async () => {
  let enabled = true, writes = 0;
  const store = createCustomerStore({origin:'https://example.supabase.co',key:'sb_secret_test',fetcher:async (url,options)=>{
    if (String(url).includes('/customer_consents?')) return new Response(JSON.stringify([{usage_consent:enabled}]));
    assert.equal(options.method,'POST');writes++;return new Response(null,{status:204});
  }});
  const event = {user_id:'verified-id',event_name:'analysis'};
  assert.equal(await store.event(event),true);
  enabled = false;
  assert.equal(await store.event(event),false);
  assert.equal(await store.event({...event,user_id:null}),false);
  assert.equal(writes,1);
});
