/**
 * Browser storage for cache-first Magewire components.
 *
 * Adapted from magewirephp/magewire#210. IndexedDB is preferred and any
 * asynchronous IndexedDB failure falls back to localStorage.
 */
(function () {
    'use strict';

    var DB_NAME = 'magewire_fpc';
    var STORE_NAME = 'components';
    var DB_VERSION = 1;
    var LS_PREFIX = 'magewire_fpc:';

    function IDBBackend() {
        this.database = null;
    }

    IDBBackend.prototype.open = function () {
        var self = this;

        if (self.database) {
            return Promise.resolve(self.database);
        }

        return new Promise(function (resolve, reject) {
            var request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onupgradeneeded = function (event) {
                var database = event.target.result;

                if (! database.objectStoreNames.contains(STORE_NAME)) {
                    database.createObjectStore(STORE_NAME);
                }
            };

            request.onsuccess = function (event) {
                self.database = event.target.result;
                self.database.onversionchange = function () {
                    self.database.close();
                    self.database = null;
                };
                resolve(self.database);
            };

            request.onerror = function () {
                reject(request.error);
            };

            request.onblocked = function () {
                reject(new Error('Magewire FPC IndexedDB access was blocked.'));
            };
        });
    };

    IDBBackend.prototype.store = function (mode) {
        return this.open().then(function (database) {
            return database.transaction(STORE_NAME, mode).objectStore(STORE_NAME);
        });
    };

    IDBBackend.prototype.wrap = function (request) {
        return new Promise(function (resolve, reject) {
            request.onsuccess = function () {
                resolve(request.result);
            };
            request.onerror = function () {
                reject(request.error);
            };
        });
    };

    IDBBackend.prototype.get = function (key) {
        var self = this;

        return self.store('readonly')
            .then(function (store) {
                return self.wrap(store.get(key));
            })
            .then(function (result) {
                return result === undefined ? null : result;
            });
    };

    IDBBackend.prototype.put = function (key, value) {
        var self = this;

        return self.store('readwrite')
            .then(function (store) {
                return self.wrap(store.put(value, key));
            })
            .then(function () {});
    };

    IDBBackend.prototype.delete = function (key) {
        var self = this;

        return self.store('readwrite')
            .then(function (store) {
                return self.wrap(store.delete(key));
            })
            .then(function () {});
    };

    IDBBackend.prototype.clear = function () {
        var self = this;

        return self.store('readwrite')
            .then(function (store) {
                return self.wrap(store.clear());
            })
            .then(function () {});
    };

    function LSBackend() {}

    LSBackend.prototype.key = function (key) {
        return LS_PREFIX + key;
    };

    LSBackend.prototype.get = function (key) {
        try {
            var value = localStorage.getItem(this.key(key));
            return Promise.resolve(value === null ? null : JSON.parse(value));
        } catch (error) {
            return Promise.resolve(null);
        }
    };

    LSBackend.prototype.put = function (key, value) {
        try {
            localStorage.setItem(this.key(key), JSON.stringify(value));
        } catch (error) {}

        return Promise.resolve();
    };

    LSBackend.prototype.delete = function (key) {
        try {
            localStorage.removeItem(this.key(key));
        } catch (error) {}

        return Promise.resolve();
    };

    LSBackend.prototype.clear = function () {
        try {
            var keys = [];

            for (var index = 0; index < localStorage.length; index++) {
                var key = localStorage.key(index);

                if (key && key.indexOf(LS_PREFIX) === 0) {
                    keys.push(key);
                }
            }

            keys.forEach(function (key) {
                localStorage.removeItem(key);
            });
        } catch (error) {}

        return Promise.resolve();
    };

    function supportsIndexedDB() {
        try {
            return typeof indexedDB !== 'undefined' && indexedDB !== null;
        } catch (error) {
            return false;
        }
    }

    var localBackend = new LSBackend();
    var backend = supportsIndexedDB() ? new IDBBackend() : localBackend;

    function execute(method, args) {
        return Promise.resolve()
            .then(function () {
                return backend[method].apply(backend, args);
            })
            .catch(function () {
                backend = localBackend;
                return backend[method].apply(backend, args);
            });
    }

    window.__magewire_fpc_store = {
        get: function (key) {
            return execute('get', [key]);
        },
        put: function (key, value) {
            return execute('put', [key, value]);
        },
        delete: function (key) {
            return execute('delete', [key]);
        },
        clear: function () {
            return execute('clear', []);
        },
        get driver() {
            return backend instanceof IDBBackend ? 'indexeddb' : 'localstorage';
        }
    };
})();
