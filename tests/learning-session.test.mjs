import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSession, restoreSession, isCorrect, sessionKey } from '../src/lib/learning-session.ts';
const qs = Array.from({length: 8}, (_, i) => ({id: `A-${i}`, codes: {J:`Q${i}`,P:null}, question:`Question ${i}`, options:['A','B','C','D'].map(key => ({key,text:key})), answer_keys: i % 2 ? ['A','B'] : ['A'], type:i % 2 ? 'multiple' : 'single'}));
test('random session restores exact order, option placement, draft and submitted answers', () => {
 const s=createSession(qs); s.index=3; s.attempts[s.ids[0]]={selected:['A'],submitted:true}; s.attempts[s.ids[3]]={selected:['C'],submitted:false};
 assert.deepEqual(restoreSession(JSON.stringify(s),qs),s);
 assert.deepEqual([...s.ids].sort(),qs.map(q=>q.id).sort());
 for(const order of Object.values(s.optionOrders)) assert.deepEqual([...order].sort(),['A','B','C','D']);
});
test('sequential order and storage isolation',()=>{
 assert.deepEqual(createSession(qs,'sequential').ids,qs.map(q=>q.id));
 assert.equal(new Set(['practice','mistakes','favorites'].flatMap(entry=>['A','B','C'].map(bank=>sessionKey('2025-10',bank,entry)))).size,9);
 assert.notEqual(sessionKey('old','A','practice'),sessionKey('new','A','practice'));
});
test('multi-select requires exact set; missing, extra and duplicate answers fail',()=>{
 assert.equal(isCorrect(['B','A'],['A','B']),true);
 for(const a of [[],['A'],['A','B','C'],['A','A']]) assert.equal(isCorrect(a,['A','B']),false);
});
test('corrupt or stale saves are rejected',()=>{
 for(const raw of ['{','null',JSON.stringify({...createSession(qs),index:99}),JSON.stringify({...createSession(qs),ids:qs.map(()=>qs[0].id)})]) assert.equal(restoreSession(raw,qs),null);
 const s=createSession(qs); assert.equal(restoreSession(JSON.stringify(s),[{...qs[0],answer_keys:['C']},...qs.slice(1)]),null);
 s.optionOrders[qs[0].id]=['A','A','C','D']; assert.equal(restoreSession(JSON.stringify(s),qs),null);
});
