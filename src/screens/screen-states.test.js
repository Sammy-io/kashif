import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

let vite, App, Provider, MyMoney, TryDecision, Compare, ScreenLoading, StorageRecovery, StorageWarning, bakery, empty, draftFor;
before(async ()=>{
  vite=await createServer({server:{middlewareMode:true,watch:null,hmr:false},appType:'custom'});
  ({App}=await vite.ssrLoadModule('/src/app.jsx'));
  ({LanguageProvider:Provider}=await vite.ssrLoadModule('/src/language/language-context.jsx'));
  ({MyMoney}=await vite.ssrLoadModule('/src/screens/my-money/my-money.jsx'));
  ({TryDecision}=await vite.ssrLoadModule('/src/screens/try-decision/try-decision.jsx'));
  ({Compare}=await vite.ssrLoadModule('/src/screens/compare/compare.jsx'));
  ({ScreenLoading,StorageRecovery,StorageWarning}=await vite.ssrLoadModule('/src/screens/screen-states.jsx'));
  ({createAmmanBakery:bakery}=await vite.ssrLoadModule('/src/demo/amman-bakery.js'));
  ({createEmptyBusiness:empty}=await vite.ssrLoadModule('/src/storage/empty-business.js'));
  ({createDecisionDraft:draftFor}=await vite.ssrLoadModule('/src/screens/try-decision/decision-draft.js'));
});
after(async ()=>{ await vite?.close(); });

function render(Component,props,language='en',hash='#/my-money') {
  const previous=globalThis.window;
  globalThis.window={location:{hash},localStorage:{getItem(key){
    if(key==='kashif-language') return language;
    throw new Error('Business and decision components must use shared in-memory state');
  }}};
  try { return renderToStaticMarkup(createElement(Provider,null,createElement(Component,props))); }
  finally { globalThis.window=previous; }
}
test('All routes show an actual loading frame before saved data is read',()=>{
  for(const language of ['ar','en']) for(const screenId of ['today','my-money','try-decision','compare','settings']) {
    const html=render(App,{},language,'#/'+screenId);
    assert.ok(html.includes('aria-busy="true"'));
    assert.ok(!html.includes('0 JOD'));
    assert.ok(!html.includes('forecast-chart"'));
    assert.ok(!html.includes('compare-report'));
  }
});
test('Loading forecast has exactly six placeholder months and no fake balances',()=>{
  const html=render(ScreenLoading,{screenId:'try-decision'});
  assert.ok(html.includes('loading-chart'));
  assert.ok(html.includes('<div class="loading-months" aria-hidden="true"><div></div><div></div><div></div><div></div><div></div><div></div>'));
});
test('Recovery offers start again and demo on all three routes, in both languages',()=>{
  for(const language of ['ar','en']) for(const screenId of ['my-money','try-decision','compare']) {
    const html=render(StorageRecovery,{screenId},language);
    assert.ok(html.includes('role="alert"'));
    assert.equal((html.match(/<button/g)||[]).length,2);
    assert.ok(html.includes(language==='ar'?'ابدأ':'Start again'));
  }
});
test('Business and decision storage failures are reported independently',()=>{
  for(const language of ['ar','en']){
    const business=render(StorageWarning,{businessStatus:'blocked',decisionStatus:'ready'},language);
    const decision=render(StorageWarning,{businessStatus:'ready',decisionStatus:'blocked'},language);
    assert.ok(business.includes('role="alert"'));
    assert.ok(decision.includes('role="alert"'));
    assert.notEqual(business,decision);
    assert.equal(render(StorageWarning,{businessStatus:'ready',decisionStatus:'ready'},language),'');
  }
});
test('Fresh My money has no invented values, and forecast is disabled',()=>{
  for(const language of ['ar','en']){
    const html=render(MyMoney,{business:empty()},language);
    assert.ok(html.includes('disabled=""'));
    assert.ok(html.includes('value=""'));
    assert.ok(!html.includes('forecast-chart'));
  }
});
test('Empty Try decision and Compare show useful routing rather than a broken chart',()=>{
  for(const language of ['ar','en']){
    const business=empty();
    const decisionState={draft:draftFor(business,language),status:'ready'};
    const simulator=render(TryDecision,{business,decisionState},language);
    const comparison=render(Compare,{business,decisionState},language);
    assert.ok(simulator.includes('#/my-money'));
    assert.ok(comparison.includes('#/try-decision'));
    assert.ok(!simulator.includes('forecast-chart'));
    assert.ok(!comparison.includes('compare-report'));
  }
});
test('Both screens use the same in-memory choices even when browser writes are blocked',()=>{
  for(const language of ['ar','en']){
    const business=bakery(language);
    const draft=draftFor(business,language);
    draft.buy.enabled=true;
    const decisionState={draft,status:'blocked'};
    const simulator=render(TryDecision,{business,decisionState},language);
    const comparison=render(Compare,{business,decisionState,comparisonKind:'wait'},language);
    assert.ok(simulator.includes('safer-plan-card'));
    assert.ok(comparison.includes('900') && comparison.includes('2,050'));
    assert.ok(comparison.includes('compare-report'));
  }
});
test('Damaged saved decisions are visible, not silently treated as a successful comparison',()=>{
  const business=bakery('en');
  const state={draft:draftFor(business,'en'),status:'unreadable'};
  const html=render(Compare,{business,decisionState:state},'en');
  assert.ok(html.includes('We could not read your saved decisions'));
  assert.ok(!html.includes('compare-report'));
});


test('Forecast failures return a recovery message instead of a blank or inaccurate chart',()=>{
  const business={...bakery('en'),cashAtStart:Number.MAX_SAFE_INTEGER};
  const draft=draftFor(business,'en');
  draft.buy={enabled:true,name:'Oven',price:'1',month:business.firstMonth,paymentMode:'once'};
  const decisionState={draft,status:'ready'};
  const errors=[];
  const old=console.error;
  console.error=(...args)=>errors.push(args);
  try {
    const simulator=render(TryDecision,{business,decisionState});
    const comparison=render(Compare,{business,decisionState});
    for(const html of [simulator,comparison]){
      assert.ok(html.includes('We could not work this out'));
      assert.ok(html.includes('role="alert"'));
      assert.ok(!html.includes('forecast-chart'));
    }
    assert.ok(errors.length>=2);
  } finally { console.error=old; }
});

test('Integrated safer card contains the detailed reasons and both original Compare actions',()=>{
  for(const language of ['ar','en']){
    const business=bakery(language);
    const draft=draftFor(business,language);
    draft.buy.enabled=true;
    const state={draft,status:'ready'};
    const html=render(TryDecision,{business,decisionState:state},language);
    const card=html.match(/<section class="safer-plan-card"[\s\S]*?<\/section>/)?.[0];
    assert.ok(card);
    assert.equal((card.match(/<button/g)||[]).length,2);
    assert.ok(card.includes('11,150') && card.includes('3,600') && card.includes('2,050'));
    assert.ok(card.includes(language==='ar'?'ليش':'Why not'));
    draft.bounce.enabled=true;
    const fallback=render(TryDecision,{business,decisionState:state},language).match(/<section class="safer-plan-card"[\s\S]*?<\/section>/)?.[0];
    assert.ok(fallback);
    assert.equal((fallback.match(/<button/g)||[]).length,1);
  }
});


test('Today shows the engine baseline in both languages, and nothing invented when empty',async ()=>{
  const {Dashboard,GettingStarted}=await vite.ssrLoadModule('/src/design/pages/dashboard.jsx');
  const {buildModel}=await vite.ssrLoadModule('/src/design/lib.js');
  for(const language of ['ar','en']){
    const html=render(Dashboard,{model:buildModel(bakery(language),language)},language);
    const other=render(Dashboard,{model:buildModel(bakery(language==='ar'?'en':'ar'),language)},language);
    assert.ok(other.includes(language==='ar'?'الإيجار':'Rent'));
    assert.ok(html.includes('10,000') && html.includes('5,400') && html.includes('3,400'));
    // Paying 4,500 at once breaks the limit, so the example is pointed out.
    assert.ok(html.includes('insight-banner') && html.includes('1,100'));
    const none=render(GettingStarted,{business:empty()},language);
    assert.ok(none.includes('#/my-money') && !none.includes('class="chart"') && !none.includes('class="figures'));
  }
});

test('The design screens agree with the forecast engine',async ()=>{
  const {buildModel,withChanges,equipmentChanges}=await vite.ssrLoadModule('/src/design/lib.js');
  const model=buildModel(bakery('en'),'en');
  const lowest=parts=>withChanges(model,equipmentChanges(model,4_500_000,'2027-01',parts)).lowestDay.balance;
  assert.equal(model.base.lowestDay.balance,5_400_000);
  assert.equal(model.base.closing,14_050_000);
  assert.equal(lowest(1),900_000);
  assert.equal(lowest(3),2_050_000);
});
