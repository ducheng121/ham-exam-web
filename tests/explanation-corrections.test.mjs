import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createExplanationCorrections } from '../scripts/explanation-corrections.mjs';
const doc = JSON.parse(readFileSync(new URL('../data/a-explanation-corrections.json', import.meta.url)));
test('reviewed corrections apply only to A and all recorded questions match', () => {
 const c = createExplanationCorrections(doc);
 for (const r of doc.corrections) {
  for (const bank of ['B','C','full']) assert.strictEqual(c.apply(bank,r.code,r.question,r.before),r.before);
  assert.deepEqual(c.apply('A',r.code,r.question,r.before),r.after);
 }
 assert.equal(c.assertAllApplied(),doc.corrections.length);
});
test('upstream wording or question changes require re-review',()=>{
 const r=doc.corrections[0],c=createExplanationCorrections(doc);
 assert.throws(()=>c.apply('A',r.code,'different question',r.before),/re-review/);
 assert.throws(()=>c.apply('A',r.code,r.question,{...r.before,explanation:'new upstream explanation'}),/re-review/);
 assert.throws(()=>c.assertAllApplied(),/Unmatched/);
});
test('duplicates and empty replacements cannot silently overwrite content',()=>{
 assert.throws(()=>createExplanationCorrections({...doc,corrections:[doc.corrections[0],doc.corrections[0]]}),/duplicate/);
 assert.throws(()=>createExplanationCorrections({...doc,corrections:[{...doc.corrections[0],after:{explanation:'',mnemonic:''}}]}),/Invalid/);
});
