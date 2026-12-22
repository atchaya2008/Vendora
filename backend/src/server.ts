import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { readDb, writeDb } from './store.js';
import { sendWhatsAppAlert } from './services/whatsapp.js';
import { generateChatReply } from './services/llm.js';

const app = express();
const PORT = Number(process.env.PORT || 4000);
const JWT_SECRET = process.env.JWT_SECRET || 'vendora-dev-secret-change-in-prod';

app.use(helmet());
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '1mb' }));

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
});

interface AuthedRequest extends Request {
  userId?: string;
  businessId?: string;
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as { userId: string; businessId: string };
    req.userId = decoded.userId;
    req.businessId = decoded.businessId;
    next();
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'vendora-backend', timestamp: new Date().toISOString() });
});

app.post('/api/auth/register', authLimiter, async (req, res) => {
  const { name, email, password, shopName, contactNumber, businessType } = req.body || {};
  if (!name || !email || !password || !shopName || !businessType) {
    return res.status(400).json({ error: 'Missing required registration fields' });
  }
  const db = readDb();
  const normEmail = String(email).trim().toLowerCase();
  if (db.users[normEmail]) {
    return res.status(409).json({ error: 'An account with this email already exists' });
  }

  const uid = `usr_${Date.now().toString(36)}`;
  const businessId = `biz_${uid}`;
  const now = new Date().toISOString();
  const passwordHash = await bcrypt.hash(String(password), 10);

  const user = {
    id: uid,
    name: String(name).trim(),
    email: normEmail,
    phone: String(contactNumber || '').trim(),
    businessId,
    businessType,
    createdAt: now,
  };

  const business = {
    id: businessId,
    ownerId: uid,
    ownerName: user.name,
    shopName: String(shopName).trim(),
    contactNumber: user.phone,
    email: normEmail,
    businessType,
    settings: {
      currency: 'INR',
      defaultMinStock: 10,
      targetCoverDays: 14,
      expiryAlertDays: 14,
      slowMovingDays: 14,
    },
    onboarding: { addedProduct: false, recordedSale: false, reviewedInsights: false },
    createdAt: now,
  };

  db.users[normEmail] = { user, passwordHash };
  db.businesses[businessId] = business;
  db.products[businessId] = [];
  db.sales[businessId] = [];
  db.movements[businessId] = [];
  writeDb(db);

  const token = jwt.sign({ userId: uid, businessId }, JWT_SECRET, { expiresIn: '7d' });
  res.status(201).json({ token, user, business });
});

app.post('/api/auth/login', authLimiter, async (req, res) => {
  const { email, password } = req.body || {};
  const db = readDb();
  const acc = db.users[String(email || '').trim().toLowerCase()];
  if (!acc || !(await bcrypt.compare(String(password || ''), acc.passwordHash))) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }
  const business = db.businesses[acc.user.businessId];
  const token = jwt.sign(
    { userId: acc.user.id, businessId: business.id },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
  res.json({ token, user: acc.user, business });
});

app.get('/api/workspace', requireAuth, (req: AuthedRequest, res) => {
  const db = readDb();
  const bid = req.businessId!;
  const business = db.businesses[bid];
  if (!business) return res.status(404).json({ error: 'Business not found' });
  res.json({
    business,
    products: db.products[bid] || [],
    sales: db.sales[bid] || [],
    stockMovements: db.movements[bid] || [],
  });
});

app.post('/api/alerts/whatsapp', requireAuth, async (req: AuthedRequest, res) => {
  const { phone, message } = req.body || {};
  if (!phone || !message) {
    return res.status(400).json({ error: 'Phone number and alert message are required' });
  }
  const result = await sendWhatsAppAlert(String(phone), String(message));
  const db = readDb();
  db.whatsappLogs.unshift({
    businessId: req.businessId,
    ...result,
    createdAt: new Date().toISOString(),
  });
  writeDb(db);
  res.json(result);
});

app.post('/api/chat', async (req, res) => {
  const { question, context } = req.body || {};
  if (!question) return res.status(400).json({ error: 'Question is required' });
  const result = await generateChatReply(String(question), {
    shopName: context?.shopName || 'Vendora Store',
    businessType: context?.businessType || 'retail',
    language: context?.language || 'en',
    products: Array.isArray(context?.products) ? context.products : [],
    sales: Array.isArray(context?.sales) ? context.sales : [],
    alerts: Array.isArray(context?.alerts) ? context.alerts : [],
  });
  res.json(result);
});

app.listen(PORT, () => {
  console.log(`Vendora backend running on http://localhost:${PORT}`);
});
