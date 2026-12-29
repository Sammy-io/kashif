import test from 'node:test';
import assert from 'node:assert/strict';
import { checkAmount, isCheckDate, isCompleteCheck, isCompleteItem } from './validate.js';
import { adaptDecisionDefaults, createDecisionDraft, validateDecisions } from '../try-decision/decision-draft.js';
import { createAmmanBakery } from '../../demo/amman-bakery.js';

test('Empty, letters, negative values and excessive decimals produce targeted messages',()=>{
  assert.deepEqual(checkAmount('',true),{error:'amountZeroOrMore'});
  assert.deepEqual(checkAmount('',false),{error:'amountAboveZero'});
  assert.deepEqual(checkAmount('abc',true),{error:'amountDigits'});
  assert.deepEqual(checkAmount('-500',false),{error:'amountAboveZero'});
  assert.deepEqual(checkAmount('−1',true),{error:'amountZeroOrMore'});
  assert.deepEqual(checkAmount('1.0001',false),{error:'amountDecimals'});
});
test('Valid zero for starting cash, positive Arabic/English amounts and exact fils',()=>{
  assert.deepEqual(checkAmount('0',true),{fils:0});
  assert.deepEqual(checkAmount('0',false),{error:'amountAboveZero'});
  assert.deepEqual(checkAmount('٤٥٠٠٫٢٥',false),{fils:4500250});
  assert.deepEqual(checkAmount('4,500.250',false),{fils:4500250});
});
test('Date validation rejects impossible dates and supports valid leap days',()=>{
  for(const d of ['', '2027-02-29','2027-02-30','2027-13-01','2027-00-01','0002-01-01']) assert.equal(isCheckDate(d),false);
  assert.equal(isCheckDate('2028-02-29'),true);
});
test('Incomplete items and checks cannot become saved records',()=>{
  assert.equal(isCompleteItem({name:'Rent',amount:0}),false);
  assert.equal(isCompleteItem({name:'',amount:500}),false);
  assert.equal(isCompleteItem({name:'Rent',amount:500}),true);
  assert.equal(isCompleteCheck({who:'Shop',amount:500,date:'2027-02-30'}),false);
  assert.equal(isCompleteCheck({who:'Shop',amount:0,date:'2027-02-10'}),false);
  assert.equal(isCompleteCheck({who:'Shop',amount:500,date:'2027-02-10'}),true);
});
test('Invalid hypothetical purchases name the problem without dropping other valid choices',()=>{
  const business=createAmmanBakery('en');
  const draft=createDecisionDraft(business,'en');
  draft.buy.enabled=true; draft.hire.enabled=true;
  for(const [price,expected] of [['-100','positiveAmount'],['','empty'],['abc','notANumber']]) {
    draft.buy.price=price;
    const result=validateDecisions(business,draft);
    assert.equal(result.errors.price,expected);
    assert.deepEqual(result.decisions.map(d=>d.kind),['hire']);
  }
});


test('Untouched default months and incoming check selections follow changed business records',()=>{
  const previous=createAmmanBakery('en');
  const business={...previous,firstMonth:'2027-02'};
  const draft=createDecisionDraft(previous,'en');
  const result=adaptDecisionDefaults(draft,previous,business);
  assert.equal(result.buy.month,'2027-02');
  assert.equal(result.hire.firstSalaryMonth,'2027-02');
  assert.notEqual(result.bounce.checkId,draft.bounce.checkId);
  assert.equal(draft.buy.month,'2027-01');
  draft.buy.enabled=true;
  draft.hire.firstSalaryMonth='2027-03';
  draft.bounce.enabled=true;
  const keep=adaptDecisionDefaults(draft,previous,business);
  assert.equal(keep,draft);
});
