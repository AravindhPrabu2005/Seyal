import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isLambda = !!process.env.AWS_LAMBDA_FUNCTION_NAME || !!process.env.LAMBDA_TASK_ROOT;
const DATA_DIR = isLambda ? '/tmp' : path.resolve(__dirname, '../../data');
const DATA_FILE = path.join(DATA_DIR, 'seyal_store.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  } catch (err) {
    console.warn('Could not create data dir:', err.message);
  }
}

let memoryData = {
  users: [],
  todos: [],
  notes: [],
  reminders: [],
  alarms: [],
  habits: [],
  events: [],
  focusSessions: [],
  coupons: [],
  deletionFeedbacks: [],
  notifications: [],
  milestones: [],
};

// Load saved data if file exists
try {
  if (fs.existsSync(DATA_FILE)) {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    memoryData = { ...memoryData, ...JSON.parse(raw) };
  }
} catch (e) {
  console.log('[Store] Initialized clean memory store.');
}

const saveData = () => {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(memoryData, null, 2), 'utf-8');
  } catch (e) {
    // ignore
  }
};

export let isMongoActive = false;
export const setMongoActive = (val) => {
  isMongoActive = val;
};

// Helper for generating Mongo-compatible ObjectIds in fallback mode
const generateId = () => new mongoose.Types.ObjectId().toString();

export class CollectionStore {
  constructor(name, MongooseModel) {
    this.name = name;
    this.Model = MongooseModel;
  }

  async find(query = {}, projection = null, options = {}) {
    if (isMongoActive && this.Model) {
      let q = this.Model.find(query, projection);
      if (options.sort) {
        q = q.sort(options.sort);
      } else {
        q = q.sort({ createdAt: -1 });
      }
      if (options.limit) {
        q = q.limit(options.limit);
      }
      return await q.lean();
    }
    const items = memoryData[this.name] || [];
    let filtered = items.filter((item) => {
      for (const key in query) {
        if (query[key] !== undefined) {
          const itemVal = item[key] ? item[key].toString() : '';
          const queryVal = query[key] ? query[key].toString() : '';
          if (itemVal !== queryVal) return false;
        }
      }
      return true;
    }).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    if (options.limit) {
      filtered = filtered.slice(0, options.limit);
    }
    return filtered;
  }

  async findOne(query = {}, projection = null) {
    if (isMongoActive && this.Model) {
      return await this.Model.findOne(query, projection).lean();
    }
    const results = await this.find(query, projection);
    return results[0] || null;
  }

  async findById(id, projection = null) {
    if (!id) return null;
    if (isMongoActive && this.Model) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      try {
        return await this.Model.findById(id, projection).lean();
      } catch {
        return null;
      }
    }
    const items = memoryData[this.name] || [];
    return items.find((item) => item._id === id || item._id?.toString() === id?.toString()) || null;
  }

  async create(data) {
    if (isMongoActive && this.Model) {
      return await this.Model.create(data);
    }
    const now = new Date();
    const newItem = {
      _id: generateId(),
      ...data,
      createdAt: now,
      updatedAt: now,
    };
    if (!memoryData[this.name]) memoryData[this.name] = [];
    memoryData[this.name].push(newItem);
    saveData();
    return newItem;
  }

  async findByIdAndUpdate(id, updates, options = { new: true }) {
    if (!id) return null;
    if (isMongoActive && this.Model) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      try {
        return await this.Model.findByIdAndUpdate(id, updates, { ...options, lean: true });
      } catch {
        return null;
      }
    }
    const items = memoryData[this.name] || [];
    const index = items.findIndex((i) => i._id === id || i._id?.toString() === id?.toString());
    if (index === -1) return null;

    const existing = items[index];
    const updated = {
      ...existing,
      ...updates,
      updatedAt: new Date(),
    };
    items[index] = updated;
    saveData();
    return updated;
  }

  async findByIdAndDelete(id) {
    if (!id) return null;
    if (isMongoActive && this.Model) {
      if (!mongoose.Types.ObjectId.isValid(id)) return null;
      try {
        return await this.Model.findByIdAndDelete(id).lean();
      } catch {
        return null;
      }
    }
    const items = memoryData[this.name] || [];
    const index = items.findIndex((i) => i._id === id || i._id?.toString() === id?.toString());
    if (index === -1) return null;
    const [removed] = items.splice(index, 1);
    saveData();
    return removed;
  }

  async deleteMany(query = {}) {
    if (isMongoActive && this.Model) {
      return await this.Model.deleteMany(query);
    }
    const beforeCount = (memoryData[this.name] || []).length;
    memoryData[this.name] = (memoryData[this.name] || []).filter((item) => {
      for (const key in query) {
        if (query[key] !== undefined) {
          const itemVal = item[key] ? item[key].toString() : '';
          const queryVal = query[key] ? query[key].toString() : '';
          if (itemVal === queryVal) return false;
        }
      }
      return true;
    });
    saveData();
    return { deletedCount: beforeCount - memoryData[this.name].length };
  }

  async countDocuments(query = {}) {
    if (isMongoActive && this.Model) {
      return await this.Model.countDocuments(query);
    }
    const matches = await this.find(query);
    return matches.length;
  }
}
