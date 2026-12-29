import test from 'node:test';
import assert from 'node:assert/strict';
import { createAmmanBakery } from '../../demo/amman-bakery.js';
import { createDecisionDraft, validateDecisions } from './decision-draft.js';
import { forecastBusiness, saferPlansFor, toForecastInput } from './forecast-input.js';
import { comparePurchase } from '../../calculation/comparison.js';
import { explainFirstUnsafeDay, cashAtStartOf } from '../../calculation/purchase-reasons.js';
import { calculateForecast } from '../../calculation/forecast.js';
import { describeAdvice } from './safer-plan-labels.js';
import { tryDecisionWords } from './try-decision-words.js';

const visible = s => s?.replace(/[\u2066\u2069]/g,'').replaceAll('\u00a0',' ');
const wordsIn = language => Object.fromEntries(Object.entries(tryDecisionWords).map(([key,value])=>[key,value[language]]));

function card({ language='en', loadedIn=language, change={}, buy={}, hire=false, bounce=false }={}) {
  const business={...createAmmanBakery(loadedIn),...change};
  const draft=createDecisionDraft(createAmmanBakery(loadedIn),loadedIn);
  Object.assign(draft.buy,{enabled:true},buy);
  draft.hire.enabled=hire; draft.bounce.enabled=bounce;
  const validation=validateDecisions(business,draft);
  const advice=saferPlansFor(business,validation.decisions,validation.rate);
  const labels=describeAdvice({advice,business,words:wordsIn(language),language});
  return {business,draft,validation,advice,labels};
}

test('Bakery reasons use real first unsafe day, largest payment and March opening cash',()=>{
  const {advice,labels}=card();
  assert.equal(advice.failure.date,'2027-01-15');
  assert.equal(advice.failure.balance,900000);
  assert.equal(advice.failure.payment.description,'Flour supplier');
  assert.equal(advice.failure.payment.amount,3600000);
  assert.equal(advice.cashWhenWaitEnds,11150000);
  assert.equal(labels.wait.title,'Wait until March, the first safe month');
  assert.match(visible(labels.whyNot),/15 January.*900 JOD.*Flour supplier \(3,600 JOD\)/);
  assert.match(visible(labels.wait.why),/11,150 JOD/);
  assert.deepEqual(advice.plans.map(p=>p.kind),['wait','installments']);
  assert.equal(advice.plans[0].result.lowestDay.balance,2050000);
});

test('Both recommended actions produce the same alternatives on Compare',()=>{
  const {business,validation,advice}=card();
  const input=toForecastInput(business);
  if(validation.rate!==undefined) input.employerSocialSecurityRate=validation.rate;
  for(const plan of advice.plans){
    const comparison=comparePurchase(input,validation.decisions,plan.kind);
    assert.deepEqual(comparison.alternative.result,plan.result);
    assert.deepEqual(comparison.alternative.decision,plan.decision);
    assert.equal(comparison.alternative.metrics.daysBelow,0);
  }
});

test('First safe month remains earliest by checking every earlier month',()=>{
  const {business,validation}=card();
  const february=validation.decisions.map(d=>d.kind==='buy'?{...d,month:'2027-02'}:d);
  const march=validation.decisions.map(d=>d.kind==='buy'?{...d,month:'2027-03'}:d);
  assert.equal(forecastBusiness(business,february).isSafe,false);
  assert.equal(forecastBusiness(business,march).isSafe,true);
});

test('Arabic explanations localize the demo supplier even if loaded in English',()=>{
  const {labels}=card({language:'ar',loadedIn:'en'});
  assert.match(visible(labels.whyNot),/مورّد الطحين \(3,600 دينار\)/);
  assert.match(labels.wait.title,/آذار/);
  assert.doesNotMatch(labels.wait.why,/[A-Za-z]/);
});

test('No card is shown for safe, disabled or incomplete purchases',()=>{
  assert.equal(card({buy:{month:'2027-03'}}).labels,null);
  assert.equal(card({buy:{enabled:false}}).labels,null);
  assert.equal(card({buy:{price:''}}).labels,null);
});

test('When no safer purchase plan exists, explain the shortage and keep fallback',()=>{
  for(const other of [{bounce:true},{hire:true}]){
    const {advice,labels}=card(other);
    assert.equal(advice.status,'no-safe-plan');
    assert.equal(advice.plans.length,0);
    assert.match(labels.whyNot,/^Why not January/);
    assert.equal(labels.wait,null);
  }
});

test('If the business is unsafe even without the purchase, report that first',()=>{
  const {advice,labels}=card({change:{cashAtStart:5000000}});
  assert.equal(advice.status,'baseline-unsafe');
  assert.match(labels.baselineWarning,/Even without this purchase/);
  assert.ok(visible(labels.baselineWarning).includes(visible(wordsIn('en').money.replace('{amount}','400'))));
  assert.equal(labels.whyNot,null);
  assert.equal(labels.wait,null);
});

test('If purchase is already in installments, delaying preserves that payment mode',()=>{
  const {advice,labels}=card({buy:{price:'5100',paymentMode:'installments'}});
  assert.equal(advice.plans.length,1);
  assert.equal(advice.plans[0].decision.paymentMode,'installments');
  assert.equal(labels.wait.title,'Wait until February, the first safe month to pay in 3 parts');
});

test('Unequal installment amounts remain exact in the shared comparison data',()=>{
  const {advice}=card({buy:{price:'4000.001'}});
  const parts=advice.plans.find(p=>p.kind==='installments');
  assert.deepEqual(parts.installmentAmounts,[1333333,1333333,1333335]);
  assert.equal(parts.installmentAmounts.reduce((a,b)=>a+b,0),4000001);
});

test('Actual largest outgoing payment may be the purchase itself',()=>{
  const {labels,advice}=card({buy:{price:'9000'}});
  assert.equal(advice.failure.payment.source,'buy');
  assert.match(visible(labels.whyNot),/Oven \(9,000 JOD\)/);
});

test('First unsafe day can have no payment; the explanation never fabricates one',()=>{
  const business={startingBalance:500,safetyLimit:1000,firstMonth:'2027-01',checks:[],regularItems:[]};
  const result=calculateForecast(business);
  assert.deepEqual(explainFirstUnsafeDay(business,[],result),{date:'2027-01-01',balance:500,payment:null});
  assert.equal(cashAtStartOf('2027-01',result),null);
  assert.equal(cashAtStartOf('2027-02',result),500);
});

test('Advice uses the same editable employer contribution rate without changing records',()=>{
  const b=createAmmanBakery('en');
  const draft=createDecisionDraft(b,'en');
  draft.buy.enabled=true; draft.hire.enabled=true; draft.hire.rate='30';
  const v=validateDecisions(b,draft);
  const before=JSON.stringify(b);
  const advice=saferPlansFor(b,v.decisions,v.rate);
  assert.deepEqual(advice.originalResult,forecastBusiness(b,v.decisions,30));
  assert.equal(JSON.stringify(b),before);
});

