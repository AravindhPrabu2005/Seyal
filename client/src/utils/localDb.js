/**
 * Enterprise-grade asynchronous client storage engine using IndexedDB with automatic localStorage fallback.
 * Allows Seyal to store thousands of notes, team tasks, and instant search snapshots without hitting
 * browser 5MB localStorage quotas or blocking the JavaScript main thread.
 */

const DB_NAME = 'seyal_enterprise_db';
const DB_VERSION = 1;
const STORE_NAME = 'keyval_store';

let dbPromise = null;

const getDB = () => {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.resolve(null);
  }

  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const request = window.indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {
          const db = event.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };

        request.onsuccess = (event) => {
          resolve(event.target.result);
        };

        request.onerror = (err) => {
          console.warn('[localDb] IndexedDB failed to open, falling back to localStorage:', err);
          resolve(null);
        };
      } catch (e) {
        console.warn('[localDb] IndexedDB error:', e);
        resolve(null);
      }
    });
  }

  return dbPromise;
};

export const localDb = {
  /**
   * Get an item by key
   */
  async get(key, defaultValue = null) {
    try {
      const db = await getDB();
      if (db) {
        return new Promise((resolve) => {
          try {
            const tx = db.transaction(STORE_NAME, 'readonly');
            const store = tx.objectStore(STORE_NAME);
            const req = store.get(key);
            req.onsuccess = () => {
              resolve(req.result !== undefined ? req.result : defaultValue);
            };
            req.onerror = () => {
              resolve(defaultValue);
            };
          } catch (e) {
            resolve(defaultValue);
          }
        });
      }
    } catch (e) {}

    // Fallback to localStorage
    if (typeof window !== 'undefined') {
      try {
        const item = localStorage.getItem(`seyal_idb_${key}`);
        return item ? JSON.parse(item) : defaultValue;
      } catch (e) {
        return defaultValue;
      }
    }
    return defaultValue;
  },

  /**
   * Set an item by key
   */
  async set(key, value) {
    try {
      const db = await getDB();
      if (db) {
        return new Promise((resolve) => {
          try {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            const store = tx.objectStore(STORE_NAME);
            const req = store.put(value, key);
            req.onsuccess = () => resolve(true);
            req.onerror = () => resolve(false);
          } catch (e) {
            resolve(false);
          }
        });
      }
    } catch (e) {}

    // Fallback to localStorage
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(`seyal_idb_${key}`, JSON.stringify(value));
        return true;
      } catch (e) {
        return false;
      }
    }
    return false;
  },

  /**
   * Remove an item by key
   */
  async delete(key) {
    try {
      const db = await getDB();
      if (db) {
        return new Promise((resolve) => {
          try {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            const store = tx.objectStore(STORE_NAME);
            const req = store.delete(key);
            req.onsuccess = () => resolve(true);
            req.onerror = () => resolve(false);
          } catch (e) {
            resolve(false);
          }
        });
      }
    } catch (e) {}

    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(`seyal_idb_${key}`);
      } catch (e) {}
    }
    return true;
  },

  /**
   * Clear all stored data
   */
  async clear() {
    try {
      const db = await getDB();
      if (db) {
        return new Promise((resolve) => {
          try {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            const store = tx.objectStore(STORE_NAME);
            const req = store.clear();
            req.onsuccess = () => resolve(true);
            req.onerror = () => resolve(false);
          } catch (e) {
            resolve(false);
          }
        });
      }
    } catch (e) {}
    return true;
  },
};
