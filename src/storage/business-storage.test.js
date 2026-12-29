import test from 'node:test';
import assert from 'node:assert/strict';
import { createAmmanBakery } from '../demo/amman-bakery.js';
import { createEmptyBusiness } from './empty-business.js';
import { clearBusiness, isBusiness, loadBusiness, saveBusiness } from './business-storage.js';
import { clearDecisionDraft } from './decision-storage.js';

function withStorage(initial, run, blocked = false) {
  const previous = globalThis.window;
  const values = new Map(Object.entries(initial));
  globalThis.window = {localStorage:{
    getItem:key=>values.get(key) ?? null,
    setItem:(key,value)=>{ if(blocked) throw new Error('blocked'); values.set(key,value); },
    removeItem:key=>{ if(blocked) throw new Error('blocked'); values.delete(key); },
  }};
  try { run(values); } finally { globalThis.window = previous; }
}

test('First launch returns genuinely empty values, not zero balances', () => {
  withStorage({}, () => {
    const {business,status}=loadBusiness();
    assert.equal(status,'ready');
    assert.equal(business.cashAtStart,null);
    assert.equal(business.safetyLimit,null);
    assert.deepEqual(business.regularItems,[]);
    assert.deepEqual(business.checks,[]);
  });
});
test('Valid empty, zero balance and both bakery languages round trip', () => {
  withStorage({}, () => {
    for(const business of [createEmptyBusiness(),{...createEmptyBusiness(),cashAtStart:0,safetyLimit:0},createAmmanBakery('ar'),createAmmanBakery('en')]) {
      assert.equal(isBusiness(business),true);
      assert.equal(saveBusiness(business),true);
      assert.deepEqual(loadBusiness(),{status:'ready',business});
    }
  });
});
test('Damaged JSON is not erased before explicit user recovery', () => {
  for(const raw of ['broken','null','[]','{}','"text"']) withStorage({'kashif-business':raw}, values=>{
    assert.equal(loadBusiness().status,'unreadable');
    assert.equal(values.get('kashif-business'),raw);
  });
});
test('Rejects invalid calendar dates, duplicate IDs and blank names as unreadable', () => {
  const cases=[
    b=>{b.checks[0].date='2027-02-30';},
    b=>{b.checks[1].id=b.checks[0].id;},
    b=>{b.regularItems[1].id=b.regularItems[0].id;},
    b=>{b.regularItems[0].name=' ';},
    b=>{b.checks[0].who='';},
    b=>{b.regularItems[0].demoName='__proto__';},
    b=>{b.checks[0].amount=0;},
    b=>{b.regularItems[0].amount=-10;},
    b=>{b.salaryDay=32;},
    b=>{b.socialSecurityRate=10001;},
    b=>{b.firstMonth='9999-12';},
    b=>{b.cashAtStart=1.2;},
    b=>{b.safetyLimit=-1;},
  ];
  for(const change of cases) {
    const b=createAmmanBakery('en'); change(b);
    withStorage({'kashif-business':JSON.stringify(b)}, values=>{
      assert.equal(isBusiness(b),false);
      assert.equal(loadBusiness().status,'unreadable');
      assert.equal(saveBusiness(b),false);
      assert.equal(values.get('kashif-business'),JSON.stringify(b));
    });
  }
});
test('A real leap day is accepted in restored records', () => {
  const b=createAmmanBakery('en');
  b.checks[0].date='2028-02-29';
  assert.equal(isBusiness(b),true);
});
test('Unavailable browser storage returns empty blocked state and rejects write safely', () => {
  const previous=globalThis.window;
  globalThis.window={ get localStorage(){throw new Error('blocked');} };
  try {
    assert.equal(loadBusiness().status,'blocked');
    assert.equal(loadBusiness().business.cashAtStart,null);
    assert.equal(saveBusiness(createAmmanBakery('en')),false);
    assert.equal(clearBusiness(),false);
    assert.equal(clearDecisionDraft(),false);
  } finally { globalThis.window=previous; }
});
test('Write-only failures preserve the readable old value', () => {
  const b=createAmmanBakery('en');
  withStorage({'kashif-business':JSON.stringify(b)},values=>{
    assert.deepEqual(loadBusiness().business,b);
    assert.equal(saveBusiness({...b,cashAtStart:3}),false);
    assert.equal(values.get('kashif-business'),JSON.stringify(b));
  },true);
});
test('Explicit recovery clears business and decisions, not language', () => {
  withStorage({'kashif-business':'corrupt','kashif-decisions':'corrupt','kashif-language':'ar'},values=>{
    assert.equal(clearBusiness(),true);
    assert.equal(clearDecisionDraft(),true);
    assert.equal(loadBusiness().status,'ready');
    assert.equal(values.has('kashif-decisions'),false);
    assert.equal(values.get('kashif-language'),'ar');
  });
});

