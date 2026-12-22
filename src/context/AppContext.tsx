import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  AlertItem,
  BusinessConfig,
  BusinessProfile,
  BusinessSettings,
  BusinessType,
  OnboardingProgress,
  Product,
  ProductBatch,
  Sale,
  StockMovement,
  UserProfile,
} from '../types';
import { getBusinessConfig } from '../config/businesses';
import { auth, isFirebaseConfigured } from '../services/firebase';
import * as ds from '../services/dataService';
import { computeAlerts } from '../utils/intelligence';

interface AppContextValue {
  initializing: boolean;
  dataLoading: boolean;
  mode: 'firebase' | 'demo';
  user: UserProfile | null;
  business: BusinessProfile | null;
  config: BusinessConfig | null;
  products: Product[];
  sales: Sale[];
  stockMovements: StockMovement[];
  alerts: AlertItem[];
  globalSearch: string;
  setGlobalSearch: (val: string) => void;
  // Auth & workspace
  register: (payload: ds.RegisterPayload) => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  switchDemoBusiness: (type: BusinessType) => Promise<void>;
  logout: () => Promise<void>;
  resetDemoData: () => Promise<void>;
  refreshData: () => Promise<void>;
  // Data mutations
  saveProduct: (
    input: Omit<Product, 'id' | 'businessId' | 'createdAt' | 'updatedAt'> & { id?: string }
  ) => Promise<Product>;
  removeProduct: (productId: string) => Promise<void>;
  adjustStock: (
    productId: string,
    delta: number,
    note: string,
    movementType?: StockMovement['movementType'],
    variantId?: string
  ) => Promise<Product>;
  addBatch: (productId: string, batch: Omit<ProductBatch, 'id'>) => Promise<Product>;
  createSale: (input: ds.CreateSaleInput) => Promise<Sale>;
  saveSettings: (
    updates: Partial<Pick<BusinessProfile, 'shopName' | 'ownerName' | 'contactNumber'>> & {
      settings?: Partial<BusinessSettings>;
      onboarding?: Partial<OnboardingProgress>;
    }
  ) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [initializing, setInitializing] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [business, setBusiness] = useState<BusinessProfile | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([]);
  const [globalSearch, setGlobalSearch] = useState('');

  const mode = ds.getActiveMode();

  const loadDataFor = useCallback(async (biz: BusinessProfile) => {
    setDataLoading(true);
    try {
      const data = await ds.loadWorkspaceData(biz.id, biz.businessType);
      setProducts(data.products);
      setSales(data.sales);
      setStockMovements(data.stockMovements);
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isFirebaseConfigured && auth) {
      const unsub = onAuthStateChanged(auth, async (fbUser) => {
        try {
          if (fbUser) {
            const session = await ds.fetchFirebaseSession(fbUser.uid);
            if (session) {
              setUser(session.user);
              setBusiness(session.business);
              await loadDataFor(session.business);
            } else {
              setUser(null);
              setBusiness(null);
            }
          } else {
            setUser(null);
            setBusiness(null);
            setProducts([]);
            setSales([]);
            setStockMovements([]);
          }
        } catch (err) {
          console.error('Failed to restore Firebase session', err);
        } finally {
          setInitializing(false);
        }
      });
      return () => unsub();
    } else {
      // Demo Mode session restore
      ds.restoreSession()
        .then(async (session) => {
          if (session) {
            setUser(session.user);
            setBusiness(session.business);
            await loadDataFor(session.business);
          }
        })
        .finally(() => setInitializing(false));
    }
  }, [loadDataFor]);

  const config = useMemo(
    () => (business ? getBusinessConfig(business.businessType) : null),
    [business]
  );

  const alerts = useMemo(() => {
    if (!business) return [];
    return computeAlerts(products, sales, business.businessType, business.settings);
  }, [products, sales, business]);

  const refreshData = useCallback(async () => {
    if (!business) return;
    await loadDataFor(business);
  }, [business, loadDataFor]);

  const register = useCallback(
    async (payload: ds.RegisterPayload) => {
      const session = await ds.registerUser(payload);
      setUser(session.user);
      setBusiness(session.business);
      setGlobalSearch('');
      await loadDataFor(session.business);
    },
    [loadDataFor]
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const session = await ds.loginUser(email, password);
      setUser(session.user);
      setBusiness(session.business);
      setGlobalSearch('');
      await loadDataFor(session.business);
    },
    [loadDataFor]
  );

  const switchDemoBusiness = useCallback(
    async (type: BusinessType) => {
      const session = await ds.openDemoWorkspace(type);
      setUser(session.user);
      setBusiness(session.business);
      setGlobalSearch('');
      await loadDataFor(session.business);
    },
    [loadDataFor]
  );

  const logout = useCallback(async () => {
    await ds.logoutUser();
    setUser(null);
    setBusiness(null);
    setProducts([]);
    setSales([]);
    setStockMovements([]);
    setGlobalSearch('');
  }, []);

  const resetDemoData = useCallback(async () => {
    if (!business) return;
    const session = await ds.resetDemoWorkspace(business.businessType);
    setUser(session.user);
    setBusiness(session.business);
    await loadDataFor(session.business);
  }, [business, loadDataFor]);

  const saveSettings = useCallback(
    async (
      updates: Partial<Pick<BusinessProfile, 'shopName' | 'ownerName' | 'contactNumber'>> & {
        settings?: Partial<BusinessSettings>;
        onboarding?: Partial<OnboardingProgress>;
      }
    ) => {
      if (!business) return;
      const updated = await ds.updateBusinessProfile(business.id, updates);
      setBusiness(updated);
    },
    [business]
  );

  const saveProduct = useCallback(
    async (
      input: Omit<Product, 'id' | 'businessId' | 'createdAt' | 'updatedAt'> & { id?: string }
    ) => {
      if (!business) throw new Error('No active business workspace');
      const saved = await ds.saveProduct(business.id, business.businessType, input);
      await loadDataFor(business);
      if (!business.onboarding.addedProduct) {
        const nextBiz = await ds.updateBusinessProfile(business.id, {
          onboarding: { addedProduct: true },
        });
        setBusiness(nextBiz);
      }
      return saved;
    },
    [business, loadDataFor]
  );

  const removeProduct = useCallback(
    async (productId: string) => {
      if (!business) return;
      await ds.deleteProduct(business.id, productId);
      await loadDataFor(business);
    },
    [business, loadDataFor]
  );

  const adjustStock = useCallback(
    async (
      productId: string,
      delta: number,
      note: string,
      movementType?: StockMovement['movementType'],
      variantId?: string
    ) => {
      if (!business) throw new Error('No active business workspace');
      const updated = await ds.adjustProductStock(
        business.id,
        business.businessType,
        productId,
        delta,
        note,
        movementType,
        variantId
      );
      await loadDataFor(business);
      return updated;
    },
    [business, loadDataFor]
  );

  const addBatch = useCallback(
    async (productId: string, batch: Omit<ProductBatch, 'id'>) => {
      if (!business) throw new Error('No active business workspace');
      const updated = await ds.addPharmacyBatch(business.id, productId, batch);
      await loadDataFor(business);
      return updated;
    },
    [business, loadDataFor]
  );

  const createSale = useCallback(
    async (input: ds.CreateSaleInput) => {
      if (!business) throw new Error('No active business workspace');
      const sale = await ds.recordSale(business.id, business.businessType, input);
      await loadDataFor(business);
      if (!business.onboarding.recordedSale) {
        const nextBiz = await ds.updateBusinessProfile(business.id, {
          onboarding: { recordedSale: true },
        });
        setBusiness(nextBiz);
      }
      return sale;
    },
    [business, loadDataFor]
  );

  return (
    <AppContext.Provider
      value={{
        initializing,
        dataLoading,
        mode,
        user,
        business,
        config,
        products,
        sales,
        stockMovements,
        alerts,
        globalSearch,
        setGlobalSearch,
        register,
        login,
        switchDemoBusiness,
        logout,
        resetDemoData,
        refreshData,
        saveProduct,
        removeProduct,
        adjustStock,
        addBatch,
        createSale,
        saveSettings,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
