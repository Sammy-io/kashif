import test from 'node:test';
import assert from 'node:assert/strict';
import { createAmmanBakery } from '../demo/amman-bakery.js';
import { createDecisionDraft } from '../screens/try-decision/decision-draft.js';
import { loadDecisionDraft, saveDecisionDraft } from './decision-storage.js';

test('Decision edits persist independently of actual business records', () => {
  const business = createAmmanBakery('en');
  const storage = new Map([['kashif-business', JSON.stringify(business)]]);
  const previous = globalThis.window;
  globalThis.window = { localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value) } };
  try {
    const { draft, status } = loadDecisionDraft(business, 'en');
    assert.equal(status, 'ready');
    draft.buy.enabled = true;
    draft.buy.price = '4200';
    assert.equal(saveDecisionDraft(draft), true);
    assert.deepEqual(loadDecisionDraft(business, 'en'), { draft, status: 'ready' });
    assert.equal(storage.get('kashif-business'), JSON.stringify(business));
    storage.set('kashif-decisions', 'broken');
    assert.equal(loadDecisionDraft(business, 'en').status, 'unreadable');
  } finally {
    globalThis.window = previous;
  }
});

test('Blocked local storage does not prevent the decision form from working', () => {
  const business = createAmmanBakery('en');
  const previous = globalThis.window;
  globalThis.window = { get localStorage() { throw new Error('blocked'); } };
  try {
    assert.deepEqual(loadDecisionDraft(business, 'en'), { status: 'blocked', draft: createDecisionDraft(business, 'en') });
    assert.equal(saveDecisionDraft(createDecisionDraft(business, 'en')), false);
  } finally {
    globalThis.window = previous;
  }
});
