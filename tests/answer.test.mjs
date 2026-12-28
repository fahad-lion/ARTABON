import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeText } from '../src/lib/answerText.ts';
import {QUESTION_BANK,pickRandomQuestions} from '../src/data/questionBank.ts';
test('Arabic answer normalization and exact match',()=>{
 assert.equal(normalizeText('  إِبْرَاهِيم  '),normalizeText('ابراهيم'));
 assert.equal(normalizeText('  New   York '),'new york');
 assert.notEqual(normalizeText('علي'),normalizeText('عمر'));
});
test('question bank is valid and retains every original question',()=>{
 assert.ok(QUESTION_BANK.length >= 60);
 assert.equal(new Set(QUESTION_BANK.map(q=>q.id)).size,QUESTION_BANK.length);
 for(const q of QUESTION_BANK){assert.equal(q.options.length,4);assert.ok(q.correctIndex>=0&&q.correctIndex<4);assert.ok(q.text.length>=4&&q.text.length<=260);assert.ok(q.options.every(o=>o.length>0&&o.length<=120));}
 assert.deepEqual(pickRandomQuestions(['general'],0),[]);
 const items=pickRandomQuestions(['general'],5);
 assert.equal(items.length,5);
 assert.ok(items.every(q=>q.category==='general'));
 assert.ok(pickRandomQuestions(['general'],5,items.map(q=>q.text)).every(q=>!items.some(i=>i.text===q.text)));
});
