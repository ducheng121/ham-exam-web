import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSession, restoreSession, isCorrect, sessionKey, collectionKey, readCollection, addToCollection, removeFromCollection, contains } from '../src/lib/learning-session.ts';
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

test('collections deduplicate questions, reject stale content and isolate banks and entry types',()=>{
 let c=addToCollection({},qs[0]); c=addToCollection(c,qs[0]); assert.equal(Object.keys(c).length,1);
 assert.equal(contains(c,qs[0]),true);
 assert.equal(contains(c,{...qs[0],question:'Updated question'}),false);
 assert.equal(isCorrect(['A'],['A']),true); assert.equal(contains(c,qs[0]),true);
 assert.deepEqual(readCollection(JSON.stringify(c)),c);
 assert.equal(contains(removeFromCollection(c,qs[0]),qs[0]),false);
 assert.throws(()=>readCollection('{'));
 assert.throws(()=>readCollection('[]'));
 assert.notEqual(collectionKey('2025','A','favorites'),collectionKey('2025','A','mistakes'));
 assert.notEqual(collectionKey('2025','A','favorites'),collectionKey('2025','B','favorites'));
});

test('collection membership changes preserve existing order, position and attempts',()=>{
 const s=createSession(qs.slice(0,4)); s.index=2; const id=s.ids[2]; s.attempts[id]={selected:['C'],submitted:false};
 const restored=restoreSession(JSON.stringify(s),qs.slice(0,5),true);
 assert.ok(restored); assert.equal(restored.ids[restored.index],id);
 assert.deepEqual(restored.attempts[id],s.attempts[id]);
 assert.deepEqual(restored.optionOrders[id],s.optionOrders[id]);
 assert.equal(restored.ids.length,5);
 const removed=restoreSession(JSON.stringify(restored),qs.slice(0,4),true);
 assert.ok(removed); assert.equal(removed.ids.length,4);
});

test('options retain source order and legacy shuffled saves preserve answers when migrated',()=>{
 const s=createSession(qs);
 for(const order of Object.values(s.optionOrders)) assert.deepEqual(order,['A','B','C','D']);
 const id=s.ids[0]; s.optionOrders[id]=['C','A','D','B']; s.attempts[id]={selected:['C'],submitted:true};
 const restored=restoreSession(JSON.stringify(s),qs);
 assert.ok(restored); assert.deepEqual(restored.optionOrders[id],['A','B','C','D']);
 assert.deepEqual(restored.attempts[id],s.attempts[id]); assert.deepEqual(restored.ids,s.ids);
});
