// ============================================
// GymFlow — IndexedDB Layer
// ============================================

const DB = (() => {
  const DB_NAME = 'gymflow';
  const DB_VERSION = 1;
  let _db = null;

  const STORES = {
    routines:   { keyPath: 'id' },
    exercises:  { keyPath: 'id' },
    workouts:   { keyPath: 'id' },
  };

  function open() {
    return new Promise((resolve, reject) => {
      if (_db) { resolve(_db); return; }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => { _db = req.result; resolve(_db); };
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        Object.entries(STORES).forEach(([name, opts]) => {
          if (!db.objectStoreNames.contains(name)) {
            const store = db.createObjectStore(name, opts);
            if (name === 'exercises') {
              store.createIndex('routineId', 'routineId', { unique: false });
              store.createIndex('name', 'name', { unique: false });
            }
            if (name === 'workouts') {
              store.createIndex('date', 'date', { unique: false });
              store.createIndex('routineId', 'routineId', { unique: false });
            }
          }
        });
      };
    });
  }

  function tx(storeName, mode = 'readonly') {
    return _db.transaction(storeName, mode).objectStore(storeName);
  }

  function getAll(storeName) {
    return open().then(() => new Promise((res, rej) => {
      const req = tx(storeName).getAll();
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    }));
  }

  function get(storeName, id) {
    return open().then(() => new Promise((res, rej) => {
      const req = tx(storeName).get(id);
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    }));
  }

  function put(storeName, obj) {
    return open().then(() => new Promise((res, rej) => {
      const store = tx(storeName, 'readwrite');
      const req = store.put(obj);
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    }));
  }

  function remove(storeName, id) {
    return open().then(() => new Promise((res, rej) => {
      const req = tx(storeName, 'readwrite').delete(id);
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    }));
  }

  function getByIndex(storeName, indexName, value) {
    return open().then(() => new Promise((res, rej) => {
      const req = tx(storeName).index(indexName).getAll(value);
      req.onsuccess = () => res(req.result);
      req.onerror = () => rej(req.error);
    }));
  }

  // High-level API
  const Routines = {
    getAll: () => getAll('routines'),
    get: (id) => get('routines', id),
    save: (r) => { r.id = r.id || Utils.uid(); r.updatedAt = Date.now(); return put('routines', r); },
    delete: async (id) => {
      await remove('routines', id);
      const exs = await getByIndex('exercises', 'routineId', id);
      await Promise.all(exs.map(e => remove('exercises', e.id)));
    },
  };

  const Exercises = {
    getAll: () => getAll('exercises'),
    getByRoutine: (routineId) => getByIndex('exercises', 'routineId', routineId),
    get: (id) => get('exercises', id),
    save: (e) => { e.id = e.id || Utils.uid(); return put('exercises', e); },
    delete: (id) => remove('exercises', id),
  };

  const Workouts = {
    getAll: () => getAll('workouts'),
    get: (id) => get('workouts', id),
    save: (w) => { w.id = w.id || Utils.uid(); return put('workouts', w); },
    delete: (id) => remove('workouts', id),
    getByDate: (dateStr) => getByIndex('workouts', 'date', dateStr),
  };

  return { open, Routines, Exercises, Workouts };
})();
