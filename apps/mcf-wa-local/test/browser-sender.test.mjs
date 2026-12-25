import test from 'node:test';
import assert from 'node:assert/strict';
import { selfPhone, composerIsSelf, validateOutbound, selectWhatsAppPageTarget, waitForDelivery } from '../src/browser-sender.mjs';

const me='5511999999999@s.whatsapp.net';
test('browser sending allows only owned device JID',()=>{
  assert.equal(selfPhone(me),'5511999999999');
  assert.equal(validateOutbound(me,me,'MESTRE: ok'),'5511999999999');
  for(const other of ['5521999999999@s.whatsapp.net','12345@g.us','status@broadcast','12345@lid']){
    assert.throws(()=>validateOutbound(other,me,'MESTRE: ok'));
  }
});
test('browser sender refuses empty, unmarked or oversized text',()=>{
  assert.throws(()=>validateOutbound(me,me,'Olá'));
  assert.throws(()=>validateOutbound(me,me,'MESTRE: '+ 'A'.repeat(2750)));
  assert.throws(()=>validateOutbound(me,me,''));
  assert.throws(()=>validateOutbound(me,me,null));
  assert.equal(validateOutbound(me,me,'MESTRE: ok'),'5511999999999');
});
test('composer recipient guard rejects mismatched or unverified chat',()=>{
  assert.equal(composerIsSelf('Digite uma mensagem para +55 11 99999-9999','5511999999999'),true);
  assert.equal(composerIsSelf('Digite uma mensagem para +55 21 99999-9999','5511999999999'),false);
  assert.equal(composerIsSelf('Digite uma mensagem','5511999999999'),false);
  assert.equal(composerIsSelf(null,'5511999999999'),false);
});
test('legacy self JID is never accepted as send destination',()=>{
  assert.throws(()=>selfPhone('123456789012@lid'));
  assert.throws(()=>selfPhone('123456@g.us'));
});

test('authenticated owner LID and PN device aliases can reply to self safely',()=>{
  const alias='123456789012345@lid';
  const meDevice='5511999999999:2@s.whatsapp.net';
  assert.equal(validateOutbound(alias,me,'MESTRE: resposta',[alias]),'5511999999999');
  assert.equal(validateOutbound(meDevice,me,'MESTRE: resposta',[]),'5511999999999');
  assert.throws(()=>validateOutbound(alias,me,'MESTRE: resposta',[]),/browser_target_not_self/);
});
test('a sender never accepts arbitrary aliases or external group/contacts',()=>{
  const trusted=['123456789012345@lid','5511999999999@s.whatsapp.net'];
  assert.throws(()=>validateOutbound('123456789012346@lid',me,'MESTRE: resposta',trusted),/browser_target_not_self/);
  assert.throws(()=>validateOutbound('5511888888888@s.whatsapp.net',me,'MESTRE: resposta',trusted),/browser_target_not_self/);
  assert.throws(()=>validateOutbound('123456789012345@g.us',me,'MESTRE: resposta',trusted),/browser_target_not_self/);
  assert.throws(()=>validateOutbound('not-a-jid',me,'MESTRE: resposta',trusted),/browser_target_not_self/);
});

test('CDP selector accepts only the canonical WhatsApp page and ignores workers',()=>{
  const page={id:'page-1',type:'page',url:'https://web.whatsapp.com/',webSocketDebuggerUrl:'ws://127.0.0.1/page-1'};
  const worker={id:'sw-1',type:'service_worker',url:'https://web.whatsapp.com/sw.js',webSocketDebuggerUrl:'ws://127.0.0.1/sw-1'};
  assert.equal(selectWhatsAppPageTarget([worker,page]).id,'page-1');
  assert.throws(()=>selectWhatsAppPageTarget([worker]),/brave_whatsapp_target_not_found/);
});
test('CDP selector refuses duplicate WhatsApp tabs and lookalike domains',()=>{
  const a={id:'a',type:'page',url:'https://web.whatsapp.com/',webSocketDebuggerUrl:'ws://a'};
  const b={id:'b',type:'page',url:'https://web.whatsapp.com/login/',webSocketDebuggerUrl:'ws://b'};
  const lookalike={id:'x',type:'page',url:'https://web.whatsapp.com.evil.test/',webSocketDebuggerUrl:'ws://x'};
  assert.throws(()=>selectWhatsAppPageTarget([a,b]),/brave_whatsapp_target_ambiguous/);
  assert.throws(()=>selectWhatsAppPageTarget([lookalike]),/brave_whatsapp_target_not_found/);
});

test('delivery verification waits for WhatsApp bubble to render before failing',async()=>{
  const states=[
    {empty:true,self:true,visible:false},
    {empty:true,self:true,visible:false},
    {empty:true,self:true,visible:true}
  ];
  const cdp={evaluate:async()=>states.shift()};
  const result=await waitForDelivery(cdp,'MESTRE: resposta',{timeoutMs:500,intervalMs:1});
  assert.deepEqual(result,{empty:true,self:true,visible:true});
});
test('delivery verification fails closed when the sent bubble never appears',async()=>{
  const cdp={evaluate:async()=>({empty:true,self:true,visible:false})};
  await assert.rejects(()=>waitForDelivery(cdp,'MESTRE: resposta',{timeoutMs:5,intervalMs:1}),/brave_delivery_not_verified_in_web/);
});
