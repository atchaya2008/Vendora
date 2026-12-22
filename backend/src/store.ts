import fs from 'fs';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'vendora-db.json');

export interface DbSchema {
  users: Record<string, any>;
  businesses: Record<string, any>;
  products: Record<string, any[]>;
  sales: Record<string, any[]>;
  movements: Record<string, any[]>;
  whatsappLogs: any[];
}

const DEFAULT_DB: DbSchema = {
  users: {},
  businesses: {},
  products: {},
  sales: {},
  movements: {},
  whatsappLogs: [],
};

export function readDb(): DbSchema {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULT_DB, null, 2));
    return structuredClone(DEFAULT_DB);
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    return { ...DEFAULT_DB, ...JSON.parse(raw) };
  } catch {
    return structuredClone(DEFAULT_DB);
  }
}

export function writeDb(db: DbSchema): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}
