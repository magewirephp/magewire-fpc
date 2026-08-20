const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const template = fs.readFileSync(
    path.resolve(__dirname, '../../src/view/frontend/templates/magewire-features/support-magewire-fpc.phtml'),
    'utf8'
);
const scripts = Array.from(template.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g));
const source = scripts.at(-1)[1];

function localStorageStub() {
    const values = new Map();

    return {
        getItem: key => values.has(key) ? values.get(key) : null,
        setItem: (key, value) => values.set(key, String(value)),
        removeItem: key => values.delete(key)
    };
}

function documentStub() {
    const listeners = new Map();

    return {
        cookie: 'private_content_version=pv1; mage-cache-sessid=true',
        addEventListener(name, callback) {
            listeners.set(name, callback);
        },
        createElement() {
            const target = {
                content: { firstElementChild: null },
                set innerHTML(html) {
                    const match = html.match(/wire:id="([^"]+)"/);
                    this.content.firstElementChild = match ? {
                        getAttribute(name) {
                            return name === 'wire:id' ? match[1] : null;
                        }
                    } : null;
                }
            };

            return target;
        },
        dispatch(name) {
            listeners.get(name)?.();
        }
    };
}

function componentStub() {
    let lazyRequests = 0;
    let replay = null;

    return {
        component: {
            id: 'component-id',
            name: 'example',
            snapshot: {
                memo: {
                    id: 'component-id',
                    name: 'example',
                    lazyLoaded: false,
                    magewireFpc: { v: 1, key: 'example-key', store: 'default', deployment: 'v1', ttl: 300 }
                }
            },
            snapshotEncoded: JSON.stringify({
                data: {},
                memo: {
                    id: 'component-id',
                    name: 'example',
                    lazyLoaded: false,
                    magewireFpc: { v: 1, key: 'example-key', store: 'default', deployment: 'v1', ttl: 300 }
                },
                checksum: 'signed'
            }),
            effects: {},
            el: {
                isConnected: true,
                outerHTML: '<div wire:id="component-id">Current</div>',
                parentElement: null,
                getAttribute(name) {
                    return name === 'wire:id' ? 'component-id' : null;
                },
                dispatchEvent() {}
            },
            $wire: {
                __lazyLoad() {
                    lazyRequests++;
                    return Promise.resolve();
                }
            },
            replayUpdate(snapshot, html) {
                replay = { snapshot, html };
            },
            inscribeSnapshotAndEffectsOnElement() {
            }
        },
        lazyRequests: () => lazyRequests,
        replay: () => replay
    };
}

function boot(store) {
    const hooks = new Map();
    const document = documentStub();
    const context = {
        CustomEvent: class CustomEvent {
            constructor(name, options) {
                this.name = name;
                this.detail = options.detail;
            }
        },
        Error,
        JSON,
        Math,
        Number,
        Object,
        Promise,
        String,
        clearTimeout,
        decodeURIComponent,
        document,
        encodeURIComponent,
        location: { pathname: '/product', search: '?id=1' },
        localStorage: localStorageStub(),
        setTimeout,
        window: { __magewire_fpc_store: store },
        Magewire: {
            hook(name, callback) {
                hooks.set(name, callback);
            }
        }
    };

    vm.createContext(context);
    vm.runInContext(source, context);
    document.dispatch('magewire:init');

    return { hooks };
}

const flush = () => new Promise(resolve => setTimeout(resolve, 10));

test('a valid warm hit suppresses lazy loading and replays the cached state', async () => {
    const storedSnapshot = {
        data: {},
        memo: {
            id: 'component-id',
            name: 'example',
            lazyLoaded: true,
            magewireFpc: { v: 1, key: 'example-key', store: 'default', deployment: 'v1', ttl: 300 }
        },
        checksum: 'signed'
    };
    const store = {
        clear: () => Promise.resolve(),
        delete: () => Promise.resolve(),
        put: () => Promise.resolve(),
        get(key) {
            return Promise.resolve({
                v: 1,
                key,
                componentId: 'component-id',
                componentName: 'example',
                privateContentVersion: 'pv1',
                html: '<div wire:id="component-id">Cached</div>',
                snapshot: JSON.stringify(storedSnapshot),
                updatedAt: Date.now()
            });
        },
        driver: 'indexeddb'
    };
    const { hooks } = boot(store);
    const fixture = componentStub();

    hooks.get('component.init')({ component: fixture.component, cleanup() {} });

    assert.equal(fixture.component.snapshot.memo.lazyLoaded, true);
    assert.equal(fixture.lazyRequests(), 0);

    await flush();

    assert.equal(fixture.lazyRequests(), 0);
    assert.equal(fixture.replay().html, '<div wire:id="component-id">Cached</div>');
});

test('a cold miss delegates to one lazy request', async () => {
    const store = {
        clear: () => Promise.resolve(),
        delete: () => Promise.resolve(),
        put: () => Promise.resolve(),
        get: () => Promise.resolve(null),
        driver: 'localstorage'
    };
    const { hooks } = boot(store);
    const fixture = componentStub();

    hooks.get('component.init')({ component: fixture.component, cleanup() {} });

    assert.equal(fixture.component.snapshot.memo.lazyLoaded, true);
    assert.equal(fixture.lazyRequests(), 0);

    await flush();

    assert.equal(fixture.component.snapshot.memo.lazyLoaded, false);
    assert.equal(fixture.lazyRequests(), 1);
});

test('plain Magewire lazy loading remains untouched', () => {
    let cacheLookups = 0;
    const store = {
        clear: () => Promise.resolve(),
        delete: () => Promise.resolve(),
        put: () => Promise.resolve(),
        get() {
            cacheLookups++;
            return Promise.resolve(null);
        },
        driver: 'indexeddb'
    };
    const { hooks } = boot(store);
    const fixture = componentStub();

    delete fixture.component.snapshot.memo.magewireFpc;
    hooks.get('component.init')({ component: fixture.component, cleanup() {} });

    assert.equal(fixture.component.snapshot.memo.lazyLoaded, false);
    assert.equal(fixture.lazyRequests(), 0);
    assert.equal(cacheLookups, 0);
});

test('an unavailable cache lookup times out into one lazy request', async () => {
    const store = {
        clear: () => Promise.resolve(),
        delete: () => Promise.resolve(),
        put: () => Promise.resolve(),
        get: () => new Promise(() => {}),
        driver: 'indexeddb'
    };
    const { hooks } = boot(store);
    const fixture = componentStub();

    hooks.get('component.init')({ component: fixture.component, cleanup() {} });
    await new Promise(resolve => setTimeout(resolve, 800));

    assert.equal(fixture.component.snapshot.memo.lazyLoaded, false);
    assert.equal(fixture.lazyRequests(), 1);
});

for (const invalidCase of [
    {
        name: 'an expired entry',
        snapshot: JSON.stringify({
            data: {},
            memo: {
                id: 'component-id',
                name: 'example',
                lazyLoaded: true,
                magewireFpc: { v: 1, key: 'example-key', store: 'default', deployment: 'v1', ttl: 300 }
            },
            checksum: 'signed'
        }),
        updatedAt: Date.now() - 301000
    },
    {
        name: 'a corrupt entry',
        snapshot: 'not-json',
        updatedAt: Date.now()
    },
    {
        name: 'an entry from an earlier private-content version',
        privateContentVersion: 'pv0',
        snapshot: JSON.stringify({
            data: {},
            memo: {
                id: 'component-id',
                name: 'example',
                lazyLoaded: true,
                magewireFpc: { v: 1, key: 'example-key', store: 'default', deployment: 'v1', ttl: 300 }
            },
            checksum: 'signed'
        }),
        updatedAt: Date.now()
    },
    {
        name: 'an entry for an earlier FPC component ID',
        componentId: 'previous-component-id',
        snapshot: JSON.stringify({
            data: {},
            memo: {
                id: 'previous-component-id',
                name: 'example',
                lazyLoaded: true,
                magewireFpc: { v: 1, key: 'example-key', store: 'default', deployment: 'v1', ttl: 300 }
            },
            checksum: 'signed'
        }),
        updatedAt: Date.now()
    },
    {
        name: 'an entry from an earlier cache schema',
        version: 0,
        snapshot: JSON.stringify({
            data: {},
            memo: {
                id: 'component-id',
                name: 'example',
                lazyLoaded: true,
                magewireFpc: { v: 1, key: 'example-key', store: 'default', deployment: 'v1', ttl: 300 }
            },
            checksum: 'signed'
        }),
        updatedAt: Date.now()
    },
    {
        name: 'an entry from an earlier deployment',
        snapshot: JSON.stringify({
            data: {},
            memo: {
                id: 'component-id',
                name: 'example',
                lazyLoaded: true,
                magewireFpc: { v: 1, key: 'example-key', store: 'default', deployment: 'v0', ttl: 300 }
            },
            checksum: 'signed'
        }),
        updatedAt: Date.now()
    },
    {
        name: 'an entry with an earlier TTL contract',
        snapshot: JSON.stringify({
            data: {},
            memo: {
                id: 'component-id',
                name: 'example',
                lazyLoaded: true,
                magewireFpc: { v: 1, key: 'example-key', store: 'default', deployment: 'v1', ttl: 600 }
            },
            checksum: 'signed'
        }),
        updatedAt: Date.now()
    }
]) {
    test(`${invalidCase.name} is rejected and lazy loaded`, async () => {
        const store = {
            clear: () => Promise.resolve(),
            delete: () => Promise.resolve(),
            put: () => Promise.resolve(),
            get(key) {
                return Promise.resolve({
                    v: invalidCase.version ?? 1,
                    key,
                    componentId: invalidCase.componentId ?? 'component-id',
                    componentName: 'example',
                    privateContentVersion: invalidCase.privateContentVersion ?? 'pv1',
                    html: '<div wire:id="component-id">Cached</div>',
                    snapshot: invalidCase.snapshot,
                    updatedAt: invalidCase.updatedAt
                });
            },
            driver: 'indexeddb'
        };
        const { hooks } = boot(store);
        const fixture = componentStub();

        hooks.get('component.init')({ component: fixture.component, cleanup() {} });
        await flush();

        assert.equal(fixture.lazyRequests(), 1);
    });
}

test('a successful commit persists the current snapshot and DOM', async () => {
    let persisted = null;
    const store = {
        clear: () => Promise.resolve(),
        delete: () => Promise.resolve(),
        get: () => Promise.resolve(null),
        put(key, entry) {
            persisted = { key, entry };
            return Promise.resolve();
        },
        driver: 'indexeddb'
    };
    const { hooks } = boot(store);
    const fixture = componentStub();
    let succeed = null;

    fixture.component.snapshot.memo.lazyLoaded = true;
    hooks.get('component.init')({ component: fixture.component, cleanup() {} });
    hooks.get('commit')({
        component: fixture.component,
        succeed(callback) {
            succeed = callback;
        }
    });
    succeed();

    await flush();

    assert.equal(persisted.entry.html, fixture.component.el.outerHTML);
    assert.equal(persisted.entry.snapshot, fixture.component.snapshotEncoded);
});

test('a nested component commit refreshes its cache-first ancestor', async () => {
    let persisted = null;
    let childInscribed = false;
    const store = {
        clear: () => Promise.resolve(),
        delete: () => Promise.resolve(),
        get: () => Promise.resolve(null),
        put(key, entry) {
            persisted = { key, entry };
            return Promise.resolve();
        },
        driver: 'indexeddb'
    };
    const { hooks } = boot(store);
    const root = componentStub().component;
    let succeed = null;

    root.snapshot.memo.lazyLoaded = true;
    hooks.get('component.init')({ component: root, cleanup() {} });

    const child = {
        id: 'child-id',
        name: 'child',
        snapshot: { memo: { id: 'child-id', name: 'child' } },
        snapshotEncoded: JSON.stringify({ data: {}, memo: { id: 'child-id', name: 'child' } }),
        el: {
            isConnected: true,
            parentElement: root.el,
            getAttribute(name) {
                return name === 'wire:id' ? 'child-id' : null;
            }
        },
        inscribeSnapshotAndEffectsOnElement() {
            childInscribed = true;
        }
    };

    hooks.get('commit')({
        component: child,
        succeed(callback) {
            succeed = callback;
        }
    });
    succeed();

    await flush();

    assert.equal(childInscribed, true);
    assert.equal(persisted.entry.componentId, root.id);
    assert.equal(persisted.entry.html, root.el.outerHTML);
    assert.equal(persisted.entry.snapshot, root.snapshotEncoded);
});
