import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyTheme, loadTheme, saveTheme } from './theme.js';

function root() {
  const attributes = {};
  return {
    attributes,
    setAttribute: (name, value) => { attributes[name] = value; },
    removeAttribute: (name) => { delete attributes[name]; },
  };
}

test('A chosen theme is set on the page, and system leaves it to the device', () => {
  const page = root();
  applyTheme('dark', page);
  assert.equal(page.attributes['data-theme'], 'dark');
  applyTheme('system', page);
  assert.ok(!('data-theme' in page.attributes));
});

test('Unknown or unreadable saved themes fall back to system, and saving never throws', () => {
  const previous = globalThis.window;
  try {
    globalThis.window = { localStorage: { getItem: () => 'purple' } };
    assert.equal(loadTheme(), 'system');
    globalThis.window = { localStorage: { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } } };
    assert.equal(loadTheme(), 'system');
    assert.doesNotThrow(() => saveTheme('dark'));
  } finally {
    globalThis.window = previous;
  }
});
