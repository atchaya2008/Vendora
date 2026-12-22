import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  BatchDeduction,
  BusinessProfile,
  BusinessSettings,
  BusinessType,
  OnboardingProgress,
  PaymentMethod,
  Product,
  ProductBatch,
  Sale,
  SaleItem,
  StockMovement,
  UserProfile,
} from '../types';
import { auth, db, isFirebaseConfigured } from './firebase';
import { getBusinessConfig } from '../config/businesses';
import { buildSeedWorkspace } from '../data/seedData';
import { generateId } from '../utils/format';
import {
  getEligibleBatches,
  getEligibleBatchQuantity,
  getTotalVariantQuantity,
  isBatchExpired,
  normalizeProduct,
} from '../utils/inventory';

const STORAGE_PREFIX = 'vendora_v1_';
const SESSION_KEY = `${STORAGE_PREFIX}session`;
const USERS_KEY = `${STORAGE_PREFIX}users`;
const BUSINESSES_KEY = `${STORAGE_PREFIX}businesses`;

const productsKey = (businessId: string) => `${STORAGE_PREFIX}products_${businessId}`;
const salesKey = (businessId: string) => `${STORAGE_PREFIX}sales_${businessId}`;
const movementsKey = (businessId: string) => `${STORAGE_PREFIX}movements_${businessId}`;

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  shopName: string;
  contactNumber?: string;
  businessType: BusinessType;
}

export interface SaleCartLine {
  productId: string;
  quantity: number;
  variantId?: string;
  /** Optional explicit batch selection for pharmacy; if omitted, uses FEFO automatically */
  batchId?: string;
}

export interface CreateSaleInput {
  items: SaleCartLine[];
  discount: number;
  customerName?: string;
  paymentMethod: PaymentMethod;
  note?: string;
  idempotencyKey?: string;
}

export interface AuthSession {
  user: UserProfile;
  business: BusinessProfile;
  mode: 'firebase' | 'demo';
}

const recentIdempotencyKeys = new Set<string>();

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

function simpleHash(input: string): string {
  // Lightweight demo-only obfuscation; never used for Firebase auth
  let h = 5381;
  for (let i = 0; i < input.length; i++) {
    h = ((h << 5) + h) ^ input.charCodeAt(i);
  }
  return `demo_${(h >>> 0).toString(16)}`;
}

/** Recursively strip undefined properties so Firestore writes never fail on optional fields. */
function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

function formatFirebaseError(err: unknown): Error {
  const code = (err as { code?: string })?.code ?? '';
  switch (code) {
    case 'auth/email-already-in-use':
      return new Error('An account with this email already exists. Please sign in instead.');
    case 'auth/invalid-email':
      return new Error('Please enter a valid email address.');
    case 'auth/weak-password':
      return new Error('Password is too weak. Use at least 6 characters.');
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return new Error('Invalid email or password.');
    case 'auth/operation-not-allowed':
      return new Error('Email/Password sign-in is not enabled in Firebase Authentication.');
    case 'auth/too-many-requests':
      return new Error('Too many failed attempts. Please wait a moment and try again.');
    case 'auth/network-request-failed':
      return new Error('Network error while reaching Firebase. Check your internet connection.');
    case 'permission-denied':
      return new Error(
        'Firestore permission denied. Publish firestore.rules to your Firebase project and verify your account owns this workspace.'
      );
    case 'unavailable':
      return new Error('Cloud Firestore is temporarily unavailable. Please try again.');
    default:
      return err instanceof Error ? err : new Error('Unexpected Firebase error occurred.');
  }
}

interface StoredDemoAccount {
  user: UserProfile;
  passwordHash: string;
}

/**
 * Ensure all four demo workspaces exist in localStorage independently.
 */
export function ensureDemoSeeded(forceType?: BusinessType): void {
  const types: BusinessType[] = forceType
    ? [forceType]
    : ['grocery', 'stationery', 'boutique', 'pharmacy'];

  const accounts = readJson<Record<string, StoredDemoAccount>>(USERS_KEY, {});
  const businesses = readJson<Record<string, BusinessProfile>>(BUSINESSES_KEY, {});

  let changedUsers = false;
  let changedBiz = false;

  for (const t of types) {
    const bid = `demo_biz_${t}`;
    const alreadyExists = Boolean(businesses[bid]) && Boolean(localStorage.getItem(productsKey(bid)));
    if (forceType || !alreadyExists) {
      const seed = buildSeedWorkspace(t);
      accounts[seed.user.email.toLowerCase()] = {
        user: seed.user,
        passwordHash: simpleHash('demo1234'),
      };
      businesses[bid] = seed.business;
      writeJson(productsKey(bid), seed.products);
      writeJson(salesKey(bid), seed.sales);
      writeJson(movementsKey(bid), seed.stockMovements);
      changedUsers = true;
      changedBiz = true;
    }
  }

  if (changedUsers) writeJson(USERS_KEY, accounts);
  if (changedBiz) writeJson(BUSINESSES_KEY, businesses);
}

export function getActiveMode(): 'firebase' | 'demo' {
  return isFirebaseConfigured && auth && db ? 'firebase' : 'demo';
}

export async function restoreSession(): Promise<AuthSession | null> {
  if (getActiveMode() === 'demo') {
    ensureDemoSeeded();
    const sess = readJson<{ userId: string; businessId: string; email: string } | null>(
      SESSION_KEY,
      null
    );
    if (!sess) return null;
    const accounts = readJson<Record<string, StoredDemoAccount>>(USERS_KEY, {});
    const businesses = readJson<Record<string, BusinessProfile>>(BUSINESSES_KEY, {});
    const acc = accounts[sess.email.toLowerCase()];
    const biz = businesses[sess.businessId];
    if (!acc || !biz) return null;
    return { user: acc.user, business: biz, mode: 'demo' };
  }

  // Firebase restore happens via auth.currentUser / onAuthStateChanged in AppContext
  const fbUser = auth?.currentUser;
  if (!fbUser || !db) return null;
  const userSnap = await getDoc(doc(db, 'users', fbUser.uid));
  if (!userSnap.exists()) return null;
  const user = userSnap.data() as UserProfile;
  const bizSnap = await getDoc(doc(db, 'businesses', user.businessId));
  if (!bizSnap.exists()) return null;
  return { user, business: bizSnap.data() as BusinessProfile, mode: 'firebase' };
}

export async function fetchFirebaseSession(uid: string): Promise<AuthSession | null> {
  if (!db) return null;
  const userSnap = await getDoc(doc(db, 'users', uid));
  if (!userSnap.exists()) return null;
  const user = userSnap.data() as UserProfile;
  const bizSnap = await getDoc(doc(db, 'businesses', user.businessId));
  if (!bizSnap.exists()) return null;
  return { user, business: bizSnap.data() as BusinessProfile, mode: 'firebase' };
}

export async function registerUser(payload: RegisterPayload): Promise<AuthSession> {
  const email = payload.email.trim().toLowerCase();
  const cfg = getBusinessConfig(payload.businessType);
  const now = new Date().toISOString();

  if (getActiveMode() === 'firebase' && auth && db) {
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, payload.password);
      const uid = cred.user.uid;
      const businessId = `biz_${uid}`;

      const user: UserProfile = {
        id: uid,
        name: payload.name.trim(),
        email,
        phone: payload.contactNumber?.trim() || '',
        businessId,
        businessType: payload.businessType,
        createdAt: now,
      };

      const business: BusinessProfile = {
        id: businessId,
        ownerId: uid,
        ownerName: payload.name.trim(),
        shopName: payload.shopName.trim(),
        contactNumber: payload.contactNumber?.trim() || '',
        email,
        businessType: payload.businessType,
        settings: { ...cfg.defaultSettings },
        onboarding: { addedProduct: false, recordedSale: false, reviewedInsights: false },
        createdAt: now,
      };

      // Write business doc first so security rules using isBusinessOwner() pass immediately,
      // and user doc links to it.
      await setDoc(doc(db, 'businesses', businessId), stripUndefined(business));
      await setDoc(doc(db, 'users', uid), stripUndefined(user));
      return { user, business, mode: 'firebase' };
    } catch (err) {
      throw formatFirebaseError(err);
    }
  }

  // Demo Mode localStorage registration
  ensureDemoSeeded();
  const accounts = readJson<Record<string, StoredDemoAccount>>(USERS_KEY, {});
  if (accounts[email]) {
    throw new Error('An account with this email already exists in Demo Mode. Please sign in instead.');
  }

  const uid = generateId('usr');
  const businessId = generateId(`biz_${payload.businessType}`);

  const user: UserProfile = {
    id: uid,
    name: payload.name.trim(),
    email,
    phone: payload.contactNumber?.trim() || '',
    businessId,
    businessType: payload.businessType,
    createdAt: now,
    isDemo: true,
  };

  const business: BusinessProfile = {
    id: businessId,
    ownerId: uid,
    ownerName: payload.name.trim(),
    shopName: payload.shopName.trim(),
    contactNumber: payload.contactNumber?.trim() || '',
    email,
    businessType: payload.businessType,
    settings: { ...cfg.defaultSettings },
    onboarding: { addedProduct: false, recordedSale: false, reviewedInsights: false },
    createdAt: now,
    isDemo: true,
  };

  accounts[email] = { user, passwordHash: simpleHash(payload.password) };
  writeJson(USERS_KEY, accounts);

  const businesses = readJson<Record<string, BusinessProfile>>(BUSINESSES_KEY, {});
  businesses[businessId] = business;
  writeJson(BUSINESSES_KEY, businesses);

  writeJson(productsKey(businessId), []);
  writeJson(salesKey(businessId), []);
  writeJson(movementsKey(businessId), []);
  writeJson(SESSION_KEY, { userId: uid, businessId, email });

  return { user, business, mode: 'demo' };
}

export async function loginUser(emailRaw: string, password: string): Promise<AuthSession> {
  const email = emailRaw.trim().toLowerCase();

  if (getActiveMode() === 'firebase' && auth && db) {
    try {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const session = await fetchFirebaseSession(cred.user.uid);
      if (!session) {
        throw new Error(
          'Account authenticated, but no Vendora business profile was found in Firestore.'
        );
      }
      return session;
    } catch (err) {
      throw formatFirebaseError(err);
    }
  }

  ensureDemoSeeded();
  const accounts = readJson<Record<string, StoredDemoAccount>>(USERS_KEY, {});
  const acc = accounts[email];
  if (!acc || acc.passwordHash !== simpleHash(password)) {
    throw new Error('Invalid email or password. Tip: Demo accounts use password "demo1234".');
  }
  const businesses = readJson<Record<string, BusinessProfile>>(BUSINESSES_KEY, {});
  const biz = businesses[acc.user.businessId];
  if (!biz) throw new Error('Workspace not found for this account.');

  writeJson(SESSION_KEY, { userId: acc.user.id, businessId: biz.id, email });
  return { user: acc.user, business: biz, mode: 'demo' };
}

export async function openDemoWorkspace(businessType: BusinessType): Promise<AuthSession> {
  ensureDemoSeeded();
  const cfg = getBusinessConfig(businessType);
  const email = cfg.demoEmail.toLowerCase();
  const accounts = readJson<Record<string, StoredDemoAccount>>(USERS_KEY, {});
  const businesses = readJson<Record<string, BusinessProfile>>(BUSINESSES_KEY, {});
  const acc = accounts[email];
  const biz = businesses[`demo_biz_${businessType}`];
  if (!acc || !biz) {
    ensureDemoSeeded(businessType);
    const accounts2 = readJson<Record<string, StoredDemoAccount>>(USERS_KEY, {});
    const businesses2 = readJson<Record<string, BusinessProfile>>(BUSINESSES_KEY, {});
    const a2 = accounts2[email];
    const b2 = businesses2[`demo_biz_${businessType}`];
    writeJson(SESSION_KEY, { userId: a2.user.id, businessId: b2.id, email });
    return { user: a2.user, business: b2, mode: 'demo' };
  }
  writeJson(SESSION_KEY, { userId: acc.user.id, businessId: biz.id, email });
  return { user: acc.user, business: biz, mode: 'demo' };
}

export async function logoutUser(): Promise<void> {
  if (getActiveMode() === 'firebase' && auth) {
    await signOut(auth);
  }
  localStorage.removeItem(SESSION_KEY);
}

export async function resetDemoWorkspace(businessType: BusinessType): Promise<AuthSession> {
  ensureDemoSeeded(businessType);
  return openDemoWorkspace(businessType);
}

export async function updateBusinessProfile(
  businessId: string,
  updates: Partial<Pick<BusinessProfile, 'shopName' | 'ownerName' | 'contactNumber'>> & {
    settings?: Partial<BusinessSettings>;
    onboarding?: Partial<OnboardingProgress>;
  }
): Promise<BusinessProfile> {
  if (getActiveMode() === 'firebase' && db) {
    try {
      const ref = doc(db, 'businesses', businessId);
      const snap = await getDoc(ref);
      if (!snap.exists()) throw new Error('Business profile not found');
      const existing = snap.data() as BusinessProfile;
      const next: BusinessProfile = {
        ...existing,
        ...(updates.shopName !== undefined ? { shopName: updates.shopName } : {}),
        ...(updates.ownerName !== undefined ? { ownerName: updates.ownerName } : {}),
        ...(updates.contactNumber !== undefined ? { contactNumber: updates.contactNumber } : {}),
        settings: updates.settings ? { ...existing.settings, ...updates.settings } : existing.settings,
        onboarding: updates.onboarding
          ? { ...existing.onboarding, ...updates.onboarding }
          : existing.onboarding,
      };
      await updateDoc(ref, stripUndefined(next) as unknown as Record<string, unknown>);
      return next;
    } catch (err) {
      throw formatFirebaseError(err);
    }
  }

  const businesses = readJson<Record<string, BusinessProfile>>(BUSINESSES_KEY, {});
  const existing = businesses[businessId];
  if (!existing) throw new Error('Business profile not found');
  const next: BusinessProfile = {
    ...existing,
    ...(updates.shopName !== undefined ? { shopName: updates.shopName } : {}),
    ...(updates.ownerName !== undefined ? { ownerName: updates.ownerName } : {}),
    ...(updates.contactNumber !== undefined ? { contactNumber: updates.contactNumber } : {}),
    settings: updates.settings ? { ...existing.settings, ...updates.settings } : existing.settings,
    onboarding: updates.onboarding
      ? { ...existing.onboarding, ...updates.onboarding }
      : existing.onboarding,
  };
  businesses[businessId] = next;
  writeJson(BUSINESSES_KEY, businesses);
  return next;
}

export async function loadWorkspaceData(
  businessId: string,
  businessType: BusinessType
): Promise<{
  products: Product[];
  sales: Sale[];
  stockMovements: StockMovement[];
}> {
  if (getActiveMode() === 'firebase' && db) {
    const [pSnap, sSnap, mSnap] = await Promise.all([
      getDocs(collection(db, 'businesses', businessId, 'products')),
      getDocs(query(collection(db, 'businesses', businessId, 'sales'), orderBy('createdAt', 'desc'))),
      getDocs(
        query(
          collection(db, 'businesses', businessId, 'stockMovements'),
          orderBy('createdAt', 'desc')
        )
      ),
    ]);

    return {
      products: pSnap.docs
        .map((d) => normalizeProduct(d.data() as Product, businessType))
        .sort((a, b) => a.name.localeCompare(b.name)),
      sales: sSnap.docs.map((d) => d.data() as Sale),
      stockMovements: mSnap.docs.map((d) => d.data() as StockMovement),
    };
  }

  const products = readJson<Product[]>(productsKey(businessId), [])
    .map((p) => normalizeProduct(p, businessType))
    .sort((a, b) => a.name.localeCompare(b.name));
  const sales = readJson<Sale[]>(salesKey(businessId), []).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
  const stockMovements = readJson<StockMovement[]>(movementsKey(businessId), []).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );

  return { products, sales, stockMovements };
}

export async function saveProduct(
  businessId: string,
  businessType: BusinessType,
  input: Omit<Product, 'id' | 'businessId' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<Product> {
  const now = new Date().toISOString();
  const isEdit = Boolean(input.id);
  const id = input.id ?? generateId('prd');

  const raw: Product = {
    ...input,
    id,
    businessId,
    createdAt: now,
    updatedAt: now,
  };

  if (getActiveMode() === 'firebase' && db) {
    try {
      const ref = doc(db, 'businesses', businessId, 'products', id);
      let previousQuantity = 0;
      let createdAt = now;
      if (isEdit) {
        const existing = await getDoc(ref);
        if (existing.exists()) {
          const old = existing.data() as Product;
          previousQuantity = old.quantity;
          createdAt = old.createdAt;
        }
      }
      const normalized = stripUndefined(
        normalizeProduct({ ...raw, createdAt, updatedAt: now }, businessType)
      );
      await setDoc(ref, normalized);
      const delta = normalized.quantity - previousQuantity;
      if (!isEdit || delta !== 0) {
        const mv: StockMovement = stripUndefined({
          id: generateId('mv'),
          businessId,
          productId: id,
          productName: normalized.name,
          movementType: isEdit ? 'adjustment' : 'initial',
          quantityDelta: delta,
          previousQuantity,
          newQuantity: normalized.quantity,
          note: isEdit ? 'Product updated' : 'Initial stock added',
          createdAt: now,
        });
        await setDoc(doc(db, 'businesses', businessId, 'stockMovements', mv.id), mv);
      }
      return normalized;
    } catch (err) {
      throw formatFirebaseError(err);
    }
  }

  const list = readJson<Product[]>(productsKey(businessId), []);
  const idx = list.findIndex((p) => p.id === id);
  const prevQty = idx >= 0 ? list[idx].quantity : 0;
  const createdAt = idx >= 0 ? list[idx].createdAt : now;
  const normalized = normalizeProduct({ ...raw, createdAt, updatedAt: now }, businessType);

  if (idx >= 0) {
    list[idx] = normalized;
  } else {
    list.push(normalized);
  }
  writeJson(productsKey(businessId), list);

  const delta = normalized.quantity - prevQty;
  if (idx < 0 || delta !== 0) {
    const mvs = readJson<StockMovement[]>(movementsKey(businessId), []);
    mvs.unshift({
      id: generateId('mv'),
      businessId,
      productId: id,
      productName: normalized.name,
      movementType: idx >= 0 ? 'adjustment' : 'initial',
      quantityDelta: delta,
      previousQuantity: prevQty,
      newQuantity: normalized.quantity,
      note: idx >= 0 ? 'Product updated' : 'Initial stock added',
      createdAt: now,
    });
    writeJson(movementsKey(businessId), mvs);
  }
  return normalized;
}

export async function deleteProduct(businessId: string, productId: string): Promise<void> {
  if (getActiveMode() === 'firebase' && db) {
    await deleteDoc(doc(db, 'businesses', businessId, 'products', productId));
    return;
  }
  const list = readJson<Product[]>(productsKey(businessId), []);
  writeJson(
    productsKey(businessId),
    list.filter((p) => p.id !== productId)
  );
}

export async function adjustProductStock(
  businessId: string,
  businessType: BusinessType,
  productId: string,
  delta: number,
  note: string,
  movementType: StockMovement['movementType'] = 'adjustment',
  variantId?: string
): Promise<Product> {
  const now = new Date().toISOString();

  const applyAdjustment = (p: Product): { updated: Product; prev: number; next: number; vLabel?: string } => {
    if (businessType === 'boutique' && variantId && p.variants) {
      const variants = p.variants.map((v) => {
        if (v.id !== variantId) return v;
        const nextQty = v.quantity + delta;
        if (nextQty < 0) throw new Error(`Cannot reduce ${v.size} / ${v.color} below zero.`);
        return { ...v, quantity: nextQty };
      });
      const vObj = p.variants.find((v) => v.id === variantId);
      const prev = vObj?.quantity ?? 0;
      const updated = normalizeProduct({ ...p, variants, updatedAt: now }, businessType);
      return {
        updated,
        prev,
        next: prev + delta,
        vLabel: vObj ? `${vObj.size} / ${vObj.color}` : undefined,
      };
    }

    const prev = p.quantity;
    const next = prev + delta;
    if (next < 0) {
      throw new Error(`Stock cannot go negative (current: ${prev}).`);
    }
    return {
      updated: { ...p, quantity: next, updatedAt: now },
      prev,
      next,
    };
  };

  if (getActiveMode() === 'firebase' && db) {
    try {
      const firestore = db;
      const ref = doc(firestore, 'businesses', businessId, 'products', productId);
      const result = await runTransaction(firestore, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('Product not found');
        const adj = applyAdjustment(snap.data() as Product);
        tx.set(ref, stripUndefined(adj.updated));
        const mv: StockMovement = stripUndefined({
          id: generateId('mv'),
          businessId,
          productId,
          productName: adj.updated.name,
          movementType,
          quantityDelta: delta,
          previousQuantity: adj.prev,
          newQuantity: adj.next,
          variantLabel: adj.vLabel,
          note,
          createdAt: now,
        });
        tx.set(doc(firestore, 'businesses', businessId, 'stockMovements', mv.id), mv);
        return adj.updated;
      });
      return result;
    } catch (err) {
      throw formatFirebaseError(err);
    }
  }

  const list = readJson<Product[]>(productsKey(businessId), []);
  const idx = list.findIndex((p) => p.id === productId);
  if (idx < 0) throw new Error('Product not found');
  const adj = applyAdjustment(list[idx]);
  list[idx] = adj.updated;
  writeJson(productsKey(businessId), list);

  const mvs = readJson<StockMovement[]>(movementsKey(businessId), []);
  mvs.unshift({
    id: generateId('mv'),
    businessId,
    productId,
    productName: adj.updated.name,
    movementType,
    quantityDelta: delta,
    previousQuantity: adj.prev,
    newQuantity: adj.next,
    variantLabel: adj.vLabel,
    note,
    createdAt: now,
  });
  writeJson(movementsKey(businessId), mvs);
  return adj.updated;
}

export async function addPharmacyBatch(
  businessId: string,
  productId: string,
  batch: Omit<ProductBatch, 'id'>
): Promise<Product> {
  if (batch.quantity <= 0) throw new Error('Batch quantity must be greater than zero.');
  const now = new Date().toISOString();
  const newBatch: ProductBatch = { ...batch, id: generateId('bat') };

  if (getActiveMode() === 'firebase' && db) {
    try {
      const firestore = db;
      const ref = doc(firestore, 'businesses', businessId, 'products', productId);
      return await runTransaction(firestore, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) throw new Error('Medicine not found');
        const p = snap.data() as Product;
        const batches = [...(p.batches ?? []), newBatch];
        const prev = getEligibleBatchQuantity(p.batches ?? []);
        const updated = stripUndefined(
          normalizeProduct({ ...p, batches, updatedAt: now }, 'pharmacy')
        );
        tx.set(ref, updated);
        const mv: StockMovement = stripUndefined({
          id: generateId('mv'),
          businessId,
          productId,
          productName: p.name,
          movementType: 'batch_add',
          quantityDelta: batch.quantity,
          previousQuantity: prev,
          newQuantity: updated.quantity,
          batchNumber: newBatch.batchNumber,
          note: `Batch added (exp ${newBatch.expiryDate})`,
          createdAt: now,
        });
        tx.set(doc(firestore, 'businesses', businessId, 'stockMovements', mv.id), mv);
        return updated;
      });
    } catch (err) {
      throw formatFirebaseError(err);
    }
  }

  const list = readJson<Product[]>(productsKey(businessId), []);
  const idx = list.findIndex((p) => p.id === productId);
  if (idx < 0) throw new Error('Medicine not found');
  const p = list[idx];
  const prev = getEligibleBatchQuantity(p.batches ?? []);
  const batches = [...(p.batches ?? []), newBatch];
  const updated = normalizeProduct({ ...p, batches, updatedAt: now }, 'pharmacy');
  list[idx] = updated;
  writeJson(productsKey(businessId), list);

  const mvs = readJson<StockMovement[]>(movementsKey(businessId), []);
  mvs.unshift({
    id: generateId('mv'),
    businessId,
    productId,
    productName: p.name,
    movementType: 'batch_add',
    quantityDelta: batch.quantity,
    previousQuantity: prev,
    newQuantity: updated.quantity,
    batchNumber: newBatch.batchNumber,
    note: `Batch added (exp ${newBatch.expiryDate})`,
    createdAt: now,
  });
  writeJson(movementsKey(businessId), mvs);
  return updated;
}

/**
 * Pure consistency helper that computes updated products, sale snapshot items,
 * and stock movements for a sale, rejecting oversells and expired batches.
 */
function resolveSaleTransaction(
  productMap: Map<string, Product>,
  businessId: string,
  businessType: BusinessType,
  input: CreateSaleInput,
  saleId: string,
  invoiceNumber: string,
  now: string
): {
  sale: Sale;
  updatedProducts: Product[];
  movements: StockMovement[];
} {
  if (!input.items.length) {
    throw new Error('Add at least one item to complete the sale.');
  }

  const working = new Map<string, Product>();
  for (const [k, v] of productMap.entries()) {
    working.set(k, {
      ...v,
      variants: v.variants ? v.variants.map((x) => ({ ...x })) : undefined,
      batches: v.batches ? v.batches.map((x) => ({ ...x })) : undefined,
    });
  }

  const saleItems: SaleItem[] = [];
  const movements: StockMovement[] = [];
  const touched = new Set<string>();

  for (const line of input.items) {
    const qty = Math.floor(Number(line.quantity));
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new Error('Sale quantity must be a positive whole number.');
    }

    const p = working.get(line.productId);
    if (!p) throw new Error('One of the selected products no longer exists.');
    touched.add(p.id);

    if (businessType === 'boutique') {
      if (!line.variantId) {
        throw new Error(`Select a size & color variant for ${p.name}.`);
      }
      const variant = p.variants?.find((v) => v.id === line.variantId);
      if (!variant) throw new Error(`Selected variant not found for ${p.name}.`);
      if (qty > variant.quantity) {
        throw new Error(
          `Insufficient stock for ${p.name} (${variant.size} / ${variant.color}). Available: ${variant.quantity}.`
        );
      }
      const prev = variant.quantity;
      variant.quantity = prev - qty;
      p.quantity = getTotalVariantQuantity(p.variants);
      p.updatedAt = now;

      const unitPrice = variant.sellingPrice ?? p.sellingPrice;
      const costPrice = variant.purchaseCost ?? p.purchaseCost;
      saleItems.push({
        productId: p.id,
        productName: p.name,
        sku: variant.sku || p.sku,
        category: p.category,
        unitPrice,
        costPrice,
        quantity: qty,
        lineTotal: unitPrice * qty,
        variantId: variant.id,
        size: variant.size,
        color: variant.color,
        variantLabel: `${variant.size} / ${variant.color}`,
      });
      movements.push({
        id: generateId('mv'),
        businessId,
        productId: p.id,
        productName: p.name,
        movementType: 'sale',
        quantityDelta: -qty,
        previousQuantity: prev,
        newQuantity: variant.quantity,
        referenceId: saleId,
        variantLabel: `${variant.size} / ${variant.color}`,
        note: `Sale ${invoiceNumber}`,
        createdAt: now,
      });
    } else if (businessType === 'pharmacy') {
      const batches = p.batches ?? [];
      const prevEligible = getEligibleBatchQuantity(batches);
      const deductions: BatchDeduction[] = [];

      if (line.batchId) {
        const chosen = batches.find((b) => b.id === line.batchId);
        if (!chosen) throw new Error(`Selected batch not found for ${p.name}.`);
        if (isBatchExpired(chosen)) {
          throw new Error(
            `Blocked: Batch ${chosen.batchNumber} of ${p.name} expired on ${chosen.expiryDate} and cannot be sold.`
          );
        }
        if (qty > chosen.quantity) {
          throw new Error(
            `Insufficient stock in batch ${chosen.batchNumber} (${chosen.quantity} available).`
          );
        }
        chosen.quantity -= qty;
        deductions.push({
          batchId: chosen.id,
          batchNumber: chosen.batchNumber,
          expiryDate: chosen.expiryDate,
          quantity: qty,
        });
      } else {
        // Earliest-expiry-first (FEFO) across eligible non-expired batches
        const eligible = getEligibleBatches(batches);
        if (qty > prevEligible) {
          throw new Error(
            `Insufficient eligible non-expired stock for ${p.name}. Eligible available: ${prevEligible}.`
          );
        }
        let remaining = qty;
        for (const eb of eligible) {
          if (remaining <= 0) break;
          const target = batches.find((b) => b.id === eb.id)!;
          const take = Math.min(remaining, target.quantity);
          target.quantity -= take;
          remaining -= take;
          deductions.push({
            batchId: target.id,
            batchNumber: target.batchNumber,
            expiryDate: target.expiryDate,
            quantity: take,
          });
        }
      }

      p.batches = batches;
      p.quantity = getEligibleBatchQuantity(batches);
      p.updatedAt = now;

      saleItems.push({
        productId: p.id,
        productName: p.name,
        sku: p.sku,
        category: p.category,
        unitPrice: p.sellingPrice,
        costPrice: p.purchaseCost,
        quantity: qty,
        lineTotal: p.sellingPrice * qty,
        batchDeductions: deductions,
      });

      movements.push({
        id: generateId('mv'),
        businessId,
        productId: p.id,
        productName: p.name,
        movementType: 'sale',
        quantityDelta: -qty,
        previousQuantity: prevEligible,
        newQuantity: p.quantity,
        referenceId: saleId,
        batchNumber: deductions.map((d) => d.batchNumber).join(', '),
        note: `FEFO Sale ${invoiceNumber}`,
        createdAt: now,
      });
    } else {
      // Grocery & Stationery
      if (qty > p.quantity) {
        throw new Error(`Insufficient stock for ${p.name}. Available: ${p.quantity}.`);
      }
      const prev = p.quantity;
      p.quantity = prev - qty;
      p.updatedAt = now;

      saleItems.push({
        productId: p.id,
        productName: p.name,
        sku: p.sku,
        category: p.category,
        unitPrice: p.sellingPrice,
        costPrice: p.purchaseCost,
        quantity: qty,
        lineTotal: p.sellingPrice * qty,
        seasonTag: p.seasonTag,
      });
      movements.push({
        id: generateId('mv'),
        businessId,
        productId: p.id,
        productName: p.name,
        movementType: 'sale',
        quantityDelta: -qty,
        previousQuantity: prev,
        newQuantity: p.quantity,
        referenceId: saleId,
        note: `Sale ${invoiceNumber}`,
        createdAt: now,
      });
    }
  }

  const subtotal = saleItems.reduce((sum, i) => sum + i.lineTotal, 0);
  const discount = Math.max(0, Math.min(Number(input.discount) || 0, subtotal));
  const total = Math.max(0, subtotal - discount);

  const sale: Sale = {
    id: saleId,
    businessId,
    invoiceNumber,
    items: saleItems,
    subtotal,
    discount,
    total,
    customerName: input.customerName?.trim() || undefined,
    paymentMethod: input.paymentMethod,
    note: input.note?.trim() || undefined,
    createdAt: now,
  };

  return {
    sale,
    updatedProducts: [...touched].map((id) => working.get(id)!),
    movements,
  };
}

export async function recordSale(
  businessId: string,
  businessType: BusinessType,
  input: CreateSaleInput
): Promise<Sale> {
  if (input.idempotencyKey && recentIdempotencyKeys.has(input.idempotencyKey)) {
    throw new Error('This sale is already being processed. Duplicate submission prevented.');
  }
  if (input.idempotencyKey) {
    recentIdempotencyKeys.add(input.idempotencyKey);
  }

  const now = new Date().toISOString();
  const saleId = generateId('sale');
  const prefix = businessType[0].toUpperCase();
  const invoiceNumber = `INV-${prefix}${Math.floor(1000 + Math.random() * 9000)}`;

  try {
    if (getActiveMode() === 'firebase' && db) {
      const firestore = db;
      return await runTransaction(firestore, async (tx) => {
        const uniqueIds = [...new Set(input.items.map((i) => i.productId))];
        const productMap = new Map<string, Product>();
        for (const pid of uniqueIds) {
          const snap = await tx.get(doc(firestore, 'businesses', businessId, 'products', pid));
          if (!snap.exists()) throw new Error('A selected product no longer exists.');
          productMap.set(pid, snap.data() as Product);
        }

        const resolved = resolveSaleTransaction(
          productMap,
          businessId,
          businessType,
          input,
          saleId,
          invoiceNumber,
          now
        );

        for (const up of resolved.updatedProducts) {
          tx.set(doc(firestore, 'businesses', businessId, 'products', up.id), stripUndefined(up));
        }
        tx.set(
          doc(firestore, 'businesses', businessId, 'sales', resolved.sale.id),
          stripUndefined(resolved.sale)
        );
        for (const mv of resolved.movements) {
          tx.set(
            doc(firestore, 'businesses', businessId, 'stockMovements', mv.id),
            stripUndefined(mv)
          );
        }
        return resolved.sale;
      });
    }

    // Local Demo Mode atomic commit
    const products = readJson<Product[]>(productsKey(businessId), []);
    const productMap = new Map(products.map((p) => [p.id, p]));
    const resolved = resolveSaleTransaction(
      productMap,
      businessId,
      businessType,
      input,
      saleId,
      invoiceNumber,
      now
    );

    const updatedMap = new Map(resolved.updatedProducts.map((p) => [p.id, p]));
    const nextProducts = products.map((p) => updatedMap.get(p.id) ?? p);
    writeJson(productsKey(businessId), nextProducts);

    const sales = readJson<Sale[]>(salesKey(businessId), []);
    sales.unshift(resolved.sale);
    writeJson(salesKey(businessId), sales);

    const mvs = readJson<StockMovement[]>(movementsKey(businessId), []);
    writeJson(movementsKey(businessId), [...resolved.movements, ...mvs]);

    return resolved.sale;
  } catch (err) {
    if (input.idempotencyKey) {
      recentIdempotencyKeys.delete(input.idempotencyKey);
    }
    throw formatFirebaseError(err);
  }
}
