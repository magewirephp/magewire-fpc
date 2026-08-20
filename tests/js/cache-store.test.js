const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(
    path.resolve(__dirname, '../../src/view/frontend/web/js/cache-store.js'),
    'utf8'
);

function fakeLocalStorage() {
    const values = new Map();

    return {
        get length() {
            return values.size;
        },
        getItem(key) {
            return values.has(key) ? values.get(key) : null;
        },
        setItem(key, value) {
            values.set(key, String(value));
        },
        removeItem(key) {
            values.delete(key);
        },
        key(index) {
            return Array.from(values.keys())[index] ?? null;
        }
    };
}

function loadStore(overrides = {}) {
    const localStorage = fakeLocalStorage();
    const context = {
        Error,
        JSON,
        Promise,
        localStorage,
        queueMicrotask,
        window: {},
        ...overrides
    };

    vm.createContext(context);
    vm.runInContext(source, context);

    return {
        localStorage,
        store: context.window.__magewire_fpc_store
    };
}

test('stores, retrieves and deletes entries with the localStorage fallback', async () => {
    const { store } = loadStore();

    assert.equal(store.driver, 'localstorage');

    await store.put('component', { html: '<div>Cached</div>' });

    assert.equal(
        JSON.stringify(await store.get('component')),
        JSON.stringify({ html: '<div>Cached</div>' })
    );

    await store.delete('component');
    assert.equal(await store.get('component'), null);
});

test('clear only removes Magewire FPC entries', async () => {
    const { localStorage, store } = loadStore();

    localStorage.setItem('unrelated', 'keep');
    await store.put('first', { value: 1 });
    await store.put('second', { value: 2 });
    await store.clear();

    assert.equal(await store.get('first'), null);
    assert.equal(await store.get('second'), null);
    assert.equal(localStorage.getItem('unrelated'), 'keep');
});

test('falls back when IndexedDB fails asynchronously', async () => {
    const indexedDB = {
        open() {
            const request = { error: new Error('denied') };

            queueMicrotask(() => request.onerror());

            return request;
        }
    };
    const { store } = loadStore({ indexedDB });

    assert.equal(await store.get('missing'), null);
    assert.equal(store.driver, 'localstorage');

    await store.put('component', { value: 'fallback' });
    assert.equal(JSON.stringify(await store.get('component')), JSON.stringify({ value: 'fallback' }));
});
