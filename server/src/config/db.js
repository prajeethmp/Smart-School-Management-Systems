const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const mongoose = require('mongoose');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const MONGO_DATA_DIR = path.join(DATA_DIR, 'mongodb');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

let usingJsonFallback = false;
let mongoServerInstance = null;
let memoryStore = {};
const modelRegistry = new Map();

function ensureStoreLoaded() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (fs.existsSync(STORE_PATH)) {
    try {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      memoryStore = raw ? JSON.parse(raw) : {};
    } catch {
      memoryStore = {};
    }
  }
}

function persistStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_PATH, JSON.stringify(memoryStore, null, 2), 'utf8');
}

function generateId() {
  return crypto.randomBytes(12).toString('hex');
}

function normalizeVal(val) {
  if (val && typeof val === 'object' && val._id) return String(val._id);
  if (val instanceof Date) return val.toISOString();
  return val;
}

function getByPath(obj, dotPath) {
  const parts = dotPath.split('.');
  let current = obj;
  for (const part of parts) {
    if (current == null) return undefined;
    if (Array.isArray(current)) {
      return current.map((item) => (item != null ? item[part] : undefined));
    }
    current = current[part];
  }
  return current;
}

function matchesCondition(actual, cond) {
  if (cond && typeof cond === 'object' && !Array.isArray(cond) && !(cond instanceof RegExp)) {
    const keys = Object.keys(cond);
    const hasOps = keys.some((k) => k.startsWith('$'));
    if (hasOps) {
      if ('$in' in cond) {
        const list = cond.$in.map((v) => String(normalizeVal(v)));
        if (Array.isArray(actual)) return actual.some((a) => list.includes(String(normalizeVal(a))));
        return list.includes(String(normalizeVal(actual)));
      }
      if ('$ne' in cond) {
        return String(normalizeVal(actual)) !== String(normalizeVal(cond.$ne));
      }
      if ('$gt' in cond && !(actual > cond.$gt)) return false;
      if ('$gte' in cond && !(actual >= cond.$gte)) return false;
      if ('$lt' in cond && !(actual < cond.$lt)) return false;
      if ('$lte' in cond && !(actual <= cond.$lte)) return false;
      if ('$regex' in cond) {
        const rx = cond.$regex instanceof RegExp ? cond.$regex : new RegExp(cond.$regex, cond.$options || '');
        return rx.test(String(actual ?? ''));
      }
      return true;
    }
  }

  if (cond instanceof RegExp) {
    return cond.test(String(actual ?? ''));
  }

  if (Array.isArray(actual)) {
    return actual.some((item) => String(normalizeVal(item)) === String(normalizeVal(cond)));
  }

  return String(normalizeVal(actual)) === String(normalizeVal(cond));
}

function matchesQuery(doc, query = {}) {
  if (!query || Object.keys(query).length === 0) return true;
  for (const [key, cond] of Object.entries(query)) {
    if (key === '$or' && Array.isArray(cond)) {
      if (!cond.some((sub) => matchesQuery(doc, sub))) return false;
      continue;
    }
    const actual = key.includes('.') ? getByPath(doc, key) : doc[key];
    if (!matchesCondition(actual, cond)) return false;
  }
  return true;
}

function applyUpdate(doc, update = {}) {
  const clone = JSON.parse(JSON.stringify(doc));
  const hasOperators = Object.keys(update).some((k) => k.startsWith('$'));
  if (!hasOperators) {
    Object.assign(clone, update);
  } else {
    if (update.$set) Object.assign(clone, update.$set);
    if (update.$push) {
      for (const [k, v] of Object.entries(update.$push)) {
        if (!Array.isArray(clone[k])) clone[k] = [];
        if (v && v.$each) clone[k].push(...v.$each);
        else clone[k].push(v);
      }
    }
    if (update.$pull) {
      for (const [k, v] of Object.entries(update.$pull)) {
        if (Array.isArray(clone[k])) {
          clone[k] = clone[k].filter((item) => !matchesCondition(item, v));
        }
      }
    }
  }
  clone.updatedAt = new Date().toISOString();
  return clone;
}

function cloneDoc(doc, collectionName) {
  const copy = JSON.parse(JSON.stringify(doc));
  Object.defineProperty(copy, 'save', {
    enumerable: false,
    value: async function save() {
      const col = memoryStore[collectionName] || [];
      const idx = col.findIndex((d) => String(d._id) === String(copy._id));
      const plain = JSON.parse(JSON.stringify(copy));
      plain.updatedAt = new Date().toISOString();
      if (idx >= 0) col[idx] = plain;
      else col.push(plain);
      memoryStore[collectionName] = col;
      persistStore();
      return cloneDoc(plain, collectionName);
    },
  });
  return copy;
}

class JsonQuery {
  constructor(executor) {
    this._executor = executor;
    this._sortSpec = null;
    this._limitNum = null;
    this._populates = [];
    this._selectSpec = null;
  }

  sort(spec) {
    this._sortSpec = spec;
    return this;
  }

  limit(num) {
    this._limitNum = num;
    return this;
  }

  populate(pathOrObj, select) {
    if (typeof pathOrObj === 'string') {
      this._populates.push({ path: pathOrObj, select });
    } else if (pathOrObj && pathOrObj.path) {
      this._populates.push(pathOrObj);
    }
    return this;
  }

  select(spec) {
    this._selectSpec = spec;
    return this;
  }

  lean() {
    return this;
  }

  async exec() {
    let result = await this._executor();
    const isArray = Array.isArray(result);
    if (!result) return null;
    let list = isArray ? result : [result];

    if (this._sortSpec && isArray) {
      const entries = Object.entries(this._sortSpec);
      list.sort((a, b) => {
        for (const [field, dir] of entries) {
          const av = a[field] ?? '';
          const bv = b[field] ?? '';
          if (av < bv) return dir === -1 || dir === 'desc' ? 1 : -1;
          if (av > bv) return dir === -1 || dir === 'desc' ? -1 : 1;
        }
        return 0;
      });
    }

    if (this._limitNum != null && isArray) {
      list = list.slice(0, this._limitNum);
    }

    if (this._populates.length > 0) {
      for (const pop of this._populates) {
        const refModel = pop.refModel || null;
        list = list.map((item) => {
          const idVal = item[pop.path];
          if (!idVal) return item;
          const targetColName = refModel || pop._resolvedCol;
          if (!targetColName) return item;
          const col = memoryStore[targetColName] || [];
          const found = col.find((d) => String(d._id) === String(normalizeVal(idVal)));
          if (found) {
            const populated = JSON.parse(JSON.stringify(found));
            if (pop.select) {
              const fields = pop.select.split(/\s+/).filter(Boolean);
              const exclude = fields.some((f) => f.startsWith('-'));
              if (exclude) {
                for (const f of fields) {
                  if (f.startsWith('-')) delete populated[f.slice(1)];
                }
              } else {
                const picked = { _id: populated._id };
                for (const f of fields) picked[f] = populated[f];
                item[pop.path] = picked;
                return item;
              }
            }
            item[pop.path] = populated;
          }
          return item;
        });
      }
    }

    if (this._selectSpec) {
      const fields = this._selectSpec.split(/\s+/).filter(Boolean);
      const exclude = fields.some((f) => f.startsWith('-'));
      list = list.map((item) => {
        if (exclude) {
          for (const f of fields) {
            if (f.startsWith('-')) delete item[f.slice(1)];
          }
          return item;
        }
        const picked = { _id: item._id };
        for (const f of fields) picked[f] = item[f];
        return picked;
      });
    }

    return isArray ? list : list[0];
  }

  then(resolve, reject) {
    return this.exec().then(resolve, reject);
  }
}

function createJsonModel(name, schemaDefinition = {}) {
  const collectionName = name.toLowerCase();
  const refMap = {};
  for (const [field, def] of Object.entries(schemaDefinition)) {
    if (def && def.ref) {
      refMap[field] = def.ref.toLowerCase();
    }
  }

  const wrapQuery = (fn) => {
    const q = new JsonQuery(fn);
    const origPopulate = q.populate.bind(q);
    q.populate = (pathOrObj, select) => {
      const p = typeof pathOrObj === 'string' ? pathOrObj : pathOrObj?.path;
      const spec = typeof pathOrObj === 'string' ? { path: pathOrObj, select } : { ...pathOrObj };
      if (p && refMap[p]) spec._resolvedCol = refMap[p];
      return origPopulate(spec);
    };
    return q;
  };

  return {
    modelName: name,
    find(query = {}) {
      return wrapQuery(async () => {
        const col = memoryStore[collectionName] || [];
        return col.filter((d) => matchesQuery(d, query)).map((d) => cloneDoc(d, collectionName));
      });
    },
    findOne(query = {}) {
      return wrapQuery(async () => {
        const col = memoryStore[collectionName] || [];
        const found = col.find((d) => matchesQuery(d, query));
        return found ? cloneDoc(found, collectionName) : null;
      });
    },
    findById(id) {
      return wrapQuery(async () => {
        if (!id) return null;
        const col = memoryStore[collectionName] || [];
        const found = col.find((d) => String(d._id) === String(normalizeVal(id)));
        return found ? cloneDoc(found, collectionName) : null;
      });
    },
    async create(input) {
      const col = memoryStore[collectionName] || [];
      const now = new Date().toISOString();
      const applyDefaults = (raw) => {
        const doc = { ...raw };
        for (const [k, def] of Object.entries(schemaDefinition)) {
          if (doc[k] === undefined && def && def.default !== undefined) {
            doc[k] = typeof def.default === 'function' ? def.default() : JSON.parse(JSON.stringify(def.default));
          }
        }
        if (!doc._id) doc._id = generateId();
        if (!doc.createdAt) doc.createdAt = now;
        doc.updatedAt = now;
        return doc;
      };

      if (Array.isArray(input)) {
        const docs = input.map(applyDefaults);
        col.push(...docs);
        memoryStore[collectionName] = col;
        persistStore();
        return docs.map((d) => cloneDoc(d, collectionName));
      }
      const doc = applyDefaults(input);
      col.push(doc);
      memoryStore[collectionName] = col;
      persistStore();
      return cloneDoc(doc, collectionName);
    },
    async insertMany(docs) {
      return this.create(docs);
    },
    findByIdAndUpdate(id, update, options = {}) {
      return wrapQuery(async () => {
        const col = memoryStore[collectionName] || [];
        const idx = col.findIndex((d) => String(d._id) === String(normalizeVal(id)));
        if (idx === -1) return null;
        const prev = col[idx];
        const next = applyUpdate(prev, update);
        col[idx] = next;
        memoryStore[collectionName] = col;
        persistStore();
        return cloneDoc(options.new ? next : prev, collectionName);
      });
    },
    findOneAndUpdate(query, update, options = {}) {
      return wrapQuery(async () => {
        const col = memoryStore[collectionName] || [];
        const idx = col.findIndex((d) => matchesQuery(d, query));
        if (idx === -1) {
          if (options.upsert) {
            const base = { ...query };
            const created = await this.create(applyUpdate(base, update));
            return created;
          }
          return null;
        }
        const prev = col[idx];
        const next = applyUpdate(prev, update);
        col[idx] = next;
        memoryStore[collectionName] = col;
        persistStore();
        return cloneDoc(options.new ? next : prev, collectionName);
      });
    },
    async findByIdAndDelete(id) {
      const col = memoryStore[collectionName] || [];
      const idx = col.findIndex((d) => String(d._id) === String(normalizeVal(id)));
      if (idx === -1) return null;
      const [removed] = col.splice(idx, 1);
      memoryStore[collectionName] = col;
      persistStore();
      return cloneDoc(removed, collectionName);
    },
    async deleteMany(query = {}) {
      const col = memoryStore[collectionName] || [];
      const remaining = col.filter((d) => !matchesQuery(d, query));
      const deletedCount = col.length - remaining.length;
      memoryStore[collectionName] = remaining;
      persistStore();
      return { deletedCount };
    },
    async updateMany(query, update) {
      const col = memoryStore[collectionName] || [];
      let modifiedCount = 0;
      memoryStore[collectionName] = col.map((d) => {
        if (matchesQuery(d, query)) {
          modifiedCount += 1;
          return applyUpdate(d, update);
        }
        return d;
      });
      persistStore();
      return { modifiedCount };
    },
    async countDocuments(query = {}) {
      const col = memoryStore[collectionName] || [];
      return col.filter((d) => matchesQuery(d, query)).length;
    },
  };
}

function createModel(name, schemaDefinition, schemaOptions = {}) {
  const mongooseSchema = new mongoose.Schema(schemaDefinition, { timestamps: true, ...schemaOptions });
  const mongoModel = mongoose.models[name] || mongoose.model(name, mongooseSchema);
  const jsonModel = createJsonModel(name, schemaDefinition);

  const proxy = new Proxy(
    {},
    {
      get(_target, prop) {
        const active = usingJsonFallback ? jsonModel : mongoModel;
        const value = active[prop];
        if (typeof value === 'function') {
          return value.bind(active);
        }
        return value;
      },
    }
  );

  modelRegistry.set(name, proxy);
  return proxy;
}

function registerShutdownHooks() {
  const shutdown = async () => {
    try {
      await mongoose.disconnect();
      if (mongoServerInstance) {
        await mongoServerInstance.stop();
        mongoServerInstance = null;
      }
    } catch {
      // ignore during shutdown
    }
  };
  process.once('SIGINT', async () => {
    await shutdown();
    process.exit(0);
  });
  process.once('SIGTERM', async () => {
    await shutdown();
    process.exit(0);
  });
  process.once('SIGUSR2', async () => {
    await shutdown();
    process.kill(process.pid, 'SIGUSR2');
  });
}

async function connectDB() {
  const uri = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/school_management';
  const isLocalDefault =
    uri.includes('127.0.0.1:27017') || uri.includes('localhost:27017');

  // 1. Try existing MongoDB Server (standalone local mongod, Docker, or Atlas)
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: isLocalDefault ? 2500 : 12000 });
    usingJsonFallback = false;
    console.log(`[db] Connected to MongoDB (${uri.replace(/\/\/.*@/, '//***@')})`);
    return { mode: 'mongodb', uri };
  } catch (err) {
    // 2. If pointing to localhost:27017, spin up persistent WiredTiger MongoDB server on 27017 so MongoDB Compass connects directly!
    if (isLocalDefault) {
      try {
        if (!fs.existsSync(MONGO_DATA_DIR)) {
          fs.mkdirSync(MONGO_DATA_DIR, { recursive: true });
        }
        const { MongoMemoryServer } = require('mongodb-memory-server');
        mongoServerInstance = await MongoMemoryServer.create({
          instance: {
            port: 27017,
            ip: '127.0.0.1',
            dbName: 'school_management',
            dbPath: MONGO_DATA_DIR,
            storageEngine: 'wiredTiger',
          },
        });
        registerShutdownHooks();
        const localUri = 'mongodb://127.0.0.1:27017/school_management';
        await mongoose.connect(localUri, { serverSelectionTimeoutMS: 5000 });
        usingJsonFallback = false;
        console.log('[db] Persistent MongoDB WiredTiger server active at mongodb://127.0.0.1:27017/school_management');
        console.log('[db] Open MongoDB Compass and connect to: mongodb://127.0.0.1:27017/school_management');
        return { mode: 'mongodb-local-embedded', uri: localUri };
      } catch (embeddedErr) {
        console.warn(`[db] Could not start local MongoDB server (${embeddedErr.message}).`);
      }
    }

    // 3. Emergency fallback to JSON store
    ensureStoreLoaded();
    usingJsonFallback = true;
    console.warn(`[db] MongoDB unreachable (${err.message}). Running with JSON store at server/data/store.json`);
    return { mode: 'json' };
  }
}

function getDbMode() {
  if (usingJsonFallback) return 'json-fallback';
  return mongoServerInstance ? 'mongodb-wiredtiger-local' : 'mongodb';
}

module.exports = {
  connectDB,
  createModel,
  getDbMode,
};
