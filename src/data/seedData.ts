import {
  BusinessProfile,
  BusinessType,
  Product,
  Sale,
  SaleItem,
  StockMovement,
  UserProfile,
} from '../types';
import { getBusinessConfig } from '../config/businesses';
import { offsetISO, offsetYMD } from '../utils/format';
import { getEligibleBatchQuantity, getTotalVariantQuantity } from '../utils/inventory';

export interface SeedWorkspace {
  user: UserProfile;
  business: BusinessProfile;
  products: Product[];
  sales: Sale[];
  stockMovements: StockMovement[];
}

function makeSale(
  id: string,
  businessId: string,
  invoiceNumber: string,
  daysAgo: number,
  hour: number,
  items: SaleItem[],
  discount = 0,
  paymentMethod: Sale['paymentMethod'] = 'upi',
  customerName?: string
): Sale {
  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const total = Math.max(0, subtotal - discount);
  return {
    id,
    businessId,
    invoiceNumber,
    items,
    subtotal,
    discount,
    total,
    paymentMethod,
    customerName,
    createdAt: offsetISO(-daysAgo, hour, (hour * 13) % 60),
  };
}

function saleItemFromProduct(
  p: Product,
  quantity: number,
  extras?: Partial<SaleItem>
): SaleItem {
  const unitPrice = extras?.unitPrice ?? p.sellingPrice;
  const costPrice = extras?.costPrice ?? p.purchaseCost;
  return {
    productId: p.id,
    productName: p.name,
    sku: extras?.sku ?? p.sku,
    category: p.category,
    unitPrice,
    costPrice,
    quantity,
    lineTotal: unitPrice * quantity,
    seasonTag: p.seasonTag,
    ...extras,
  };
}

export function buildSeedWorkspace(type: BusinessType): SeedWorkspace {
  const cfg = getBusinessConfig(type);
  const businessId = `demo_biz_${type}`;
  const ownerId = `demo_user_${type}`;
  const createdAt = offsetISO(-45, 9, 0);

  const user: UserProfile = {
    id: ownerId,
    name: cfg.demoOwnerName,
    email: cfg.demoEmail,
    phone: '+91 98400 12345',
    businessId,
    businessType: type,
    createdAt,
    isDemo: true,
  };

  const business: BusinessProfile = {
    id: businessId,
    ownerId,
    ownerName: cfg.demoOwnerName,
    shopName: cfg.demoShopName,
    contactNumber: '+91 98400 12345',
    email: cfg.demoEmail,
    businessType: type,
    settings: { ...cfg.defaultSettings },
    onboarding: {
      addedProduct: true,
      recordedSale: true,
      reviewedInsights: false,
      dismissed: true,
    },
    createdAt,
    isDemo: true,
  };

  if (type === 'grocery') return buildGrocerySeed(user, business);
  if (type === 'stationery') return buildStationerySeed(user, business);
  if (type === 'boutique') return buildBoutiqueSeed(user, business);
  return buildPharmacySeed(user, business);
}

function buildGrocerySeed(user: UserProfile, business: BusinessProfile): SeedWorkspace {
  const bid = business.id;
  const added = offsetISO(-40, 9, 30);

  const products: Product[] = [
    {
      id: 'gr_milk',
      businessId: bid,
      name: 'Fresh Toned Milk',
      sku: 'GR-MLK-001',
      category: 'Dairy & Eggs',
      sellingPrice: 60,
      purchaseCost: 48,
      quantity: 14,
      minimumStock: 20,
      unit: 'litre',
      supplier: 'Aavin Dairy Co-op',
      expiryDate: offsetYMD(3),
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'gr_rice',
      businessId: bid,
      name: 'Sona Masoori Rice',
      sku: 'GR-RIC-002',
      category: 'Grains & Staples',
      sellingPrice: 68,
      purchaseCost: 54,
      quantity: 82,
      minimumStock: 25,
      unit: 'kg',
      supplier: 'Kaveri Agro Mills',
      expiryDate: offsetYMD(180),
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'gr_oil',
      businessId: bid,
      name: 'Sunflower Cooking Oil',
      sku: 'GR-OIL-003',
      category: 'Cooking Oils',
      sellingPrice: 145,
      purchaseCost: 118,
      quantity: 9,
      minimumStock: 12,
      unit: 'litre',
      supplier: 'GoldDrop Foods',
      expiryDate: offsetYMD(120),
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'gr_sugar',
      businessId: bid,
      name: 'Refined White Sugar',
      sku: 'GR-SGR-004',
      category: 'Grains & Staples',
      sellingPrice: 48,
      purchaseCost: 39,
      quantity: 42,
      minimumStock: 15,
      unit: 'kg',
      supplier: 'Kaveri Agro Mills',
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'gr_bread',
      businessId: bid,
      name: 'Whole Wheat Bread',
      sku: 'GR-BRD-005',
      category: 'Bakery & Bread',
      sellingPrice: 45,
      purchaseCost: 33,
      quantity: 6,
      minimumStock: 10,
      unit: 'pack',
      supplier: 'Modern Bakehouse',
      expiryDate: offsetYMD(2),
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'gr_biscuits',
      businessId: bid,
      name: 'Butter Digestive Biscuits',
      sku: 'GR-BSC-006',
      category: 'Snacks & Biscuits',
      sellingPrice: 40,
      purchaseCost: 29,
      quantity: 54,
      minimumStock: 15,
      unit: 'pack',
      supplier: 'Britannia Dist.',
      expiryDate: offsetYMD(95),
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'gr_eggs',
      businessId: bid,
      name: 'Farm Fresh Eggs',
      sku: 'GR-EGG-007',
      category: 'Dairy & Eggs',
      sellingPrice: 84,
      purchaseCost: 66,
      quantity: 11,
      minimumStock: 12,
      unit: 'dozen',
      supplier: 'Sri Lakshmi Poultry',
      expiryDate: offsetYMD(8),
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'gr_soap',
      businessId: bid,
      name: 'Herbal Bath Soap',
      sku: 'GR-SOP-008',
      category: 'Household & Care',
      sellingPrice: 38,
      purchaseCost: 26,
      quantity: 34,
      minimumStock: 10,
      unit: 'pcs',
      supplier: 'Mysore Organics',
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'gr_paneer',
      businessId: bid,
      name: 'Malai Fresh Paneer 200g',
      sku: 'GR-PNR-009',
      category: 'Dairy & Eggs',
      sellingPrice: 95,
      purchaseCost: 72,
      quantity: 4,
      minimumStock: 8,
      unit: 'pack',
      supplier: 'Aavin Dairy Co-op',
      expiryDate: offsetYMD(-2),
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'gr_tea',
      businessId: bid,
      name: 'Assam Leaf Tea 500g',
      sku: 'GR-TEA-010',
      category: 'Beverages',
      sellingPrice: 240,
      purchaseCost: 185,
      quantity: 0,
      minimumStock: 8,
      unit: 'pack',
      supplier: 'Brahmaputra Estates',
      expiryDate: offsetYMD(240),
      createdAt: added,
      updatedAt: added,
    },
  ];

  const byId = Object.fromEntries(products.map((p) => [p.id, p]));
  const sales: Sale[] = [
    makeSale('gr_s1', bid, 'INV-G101', 0, 10, [
      saleItemFromProduct(byId.gr_milk, 6),
      saleItemFromProduct(byId.gr_bread, 4),
      saleItemFromProduct(byId.gr_eggs, 2),
    ], 0, 'upi', 'Kavitha S.'),
    makeSale('gr_s2', bid, 'INV-G102', 0, 12, [
      saleItemFromProduct(byId.gr_rice, 5),
      saleItemFromProduct(byId.gr_oil, 2),
      saleItemFromProduct(byId.gr_sugar, 2),
    ], 20, 'cash', 'Suresh K.'),
    makeSale('gr_s3', bid, 'INV-G103', 1, 18, [
      saleItemFromProduct(byId.gr_milk, 8),
      saleItemFromProduct(byId.gr_biscuits, 5),
    ], 0, 'upi', 'Pradeep M.'),
    makeSale('gr_s4', bid, 'INV-G104', 2, 11, [
      saleItemFromProduct(byId.gr_milk, 7),
      saleItemFromProduct(byId.gr_eggs, 3),
      saleItemFromProduct(byId.gr_bread, 3),
    ], 0, 'cash'),
    makeSale('gr_s5', bid, 'INV-G105', 3, 17, [
      saleItemFromProduct(byId.gr_oil, 3),
      saleItemFromProduct(byId.gr_rice, 10),
      saleItemFromProduct(byId.gr_sugar, 4),
    ], 30, 'card', 'Lakshmi R.'),
    makeSale('gr_s6', bid, 'INV-G106', 4, 10, [
      saleItemFromProduct(byId.gr_milk, 9),
      saleItemFromProduct(byId.gr_bread, 4),
      saleItemFromProduct(byId.gr_biscuits, 3),
    ], 0, 'upi'),
    makeSale('gr_s7', bid, 'INV-G107', 5, 19, [
      saleItemFromProduct(byId.gr_eggs, 4),
      saleItemFromProduct(byId.gr_oil, 2),
      saleItemFromProduct(byId.gr_milk, 6),
    ], 0, 'upi'),
    makeSale('gr_s8', bid, 'INV-G108', 6, 15, [
      saleItemFromProduct(byId.gr_rice, 8),
      saleItemFromProduct(byId.gr_sugar, 5),
      saleItemFromProduct(byId.gr_tea, 2),
    ], 0, 'cash'),
    makeSale('gr_s9', bid, 'INV-G109', 8, 13, [
      saleItemFromProduct(byId.gr_milk, 10),
      saleItemFromProduct(byId.gr_bread, 5),
      saleItemFromProduct(byId.gr_biscuits, 4),
    ], 0, 'upi'),
    makeSale('gr_s10', bid, 'INV-G110', 10, 16, [
      saleItemFromProduct(byId.gr_oil, 4),
      saleItemFromProduct(byId.gr_eggs, 3),
      saleItemFromProduct(byId.gr_tea, 2),
    ], 25, 'card'),
    makeSale('gr_s11', bid, 'INV-G111', 12, 11, [
      saleItemFromProduct(byId.gr_milk, 8),
      saleItemFromProduct(byId.gr_rice, 6),
    ], 0, 'cash'),
    makeSale('gr_s12', bid, 'INV-G112', 13, 18, [
      saleItemFromProduct(byId.gr_biscuits, 6),
      saleItemFromProduct(byId.gr_bread, 4),
    ], 0, 'upi'),
  ];

  const stockMovements: StockMovement[] = products.slice(0, 6).map((p, idx) => ({
    id: `gr_mv_${idx}`,
    businessId: bid,
    productId: p.id,
    productName: p.name,
    movementType: 'initial',
    quantityDelta: p.quantity + 10,
    previousQuantity: 0,
    newQuantity: p.quantity + 10,
    note: 'Opening sample stock',
    createdAt: added,
  }));

  return { user, business, products, sales, stockMovements };
}

function buildStationerySeed(user: UserProfile, business: BusinessProfile): SeedWorkspace {
  const bid = business.id;
  const added = offsetISO(-45, 9, 0);

  const products: Product[] = [
    {
      id: 'st_notebook',
      businessId: bid,
      name: 'Ruled A4 Spiral Notebook',
      sku: 'ST-NBK-001',
      category: 'Notebooks & Paper',
      brand: 'Classmate',
      sellingPrice: 85,
      purchaseCost: 58,
      quantity: 28,
      minimumStock: 35,
      unit: 'pcs',
      supplier: 'ITC Stationery Hub',
      seasonTag: 'Back-to-School',
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'st_pen',
      businessId: bid,
      name: 'Blue Gel Pen (Pack of 5)',
      sku: 'ST-PEN-002',
      category: 'Writing Instruments',
      brand: 'Reynolds',
      sellingPrice: 60,
      purchaseCost: 38,
      quantity: 92,
      minimumStock: 25,
      unit: 'pack',
      supplier: 'Metro Stationers',
      seasonTag: 'All-Year Staple',
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'st_pencil',
      businessId: bid,
      name: 'HB Graphite Pencils (Box)',
      sku: 'ST-PCL-003',
      category: 'Writing Instruments',
      brand: 'Apsara',
      sellingPrice: 70,
      purchaseCost: 48,
      quantity: 64,
      minimumStock: 20,
      unit: 'box',
      supplier: 'Hindustan Pencils Dist.',
      seasonTag: 'Back-to-School',
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'st_a4',
      businessId: bid,
      name: 'A4 Copier Paper 75 GSM',
      sku: 'ST-A4P-004',
      category: 'Notebooks & Paper',
      brand: 'JK Copier',
      sellingPrice: 295,
      purchaseCost: 235,
      quantity: 12,
      minimumStock: 18,
      unit: 'ream',
      supplier: 'PaperLine Wholesale',
      seasonTag: 'Office Year-End',
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'st_geometry',
      businessId: bid,
      name: 'Precision Geometry Box',
      sku: 'ST-GEO-005',
      category: 'Geometry & Math',
      brand: 'Camlin',
      sellingPrice: 165,
      purchaseCost: 118,
      quantity: 14,
      minimumStock: 15,
      unit: 'set',
      supplier: 'Kokuyo Camlin Dist.',
      seasonTag: 'Exam Season',
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'st_folder',
      businessId: bid,
      name: 'Expanding File Folder',
      sku: 'ST-FLD-006',
      category: 'Files & Filing',
      brand: 'Solo',
      sellingPrice: 180,
      purchaseCost: 125,
      quantity: 38,
      minimumStock: 10,
      unit: 'pcs',
      supplier: 'OfficeMax Traders',
      seasonTag: 'Office Year-End',
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'st_highlighter',
      businessId: bid,
      name: 'Pastel Highlighter Set',
      sku: 'ST-HLT-007',
      category: 'Art & Drawing',
      brand: 'Faber-Castell',
      sellingPrice: 140,
      purchaseCost: 96,
      quantity: 0,
      minimumStock: 12,
      unit: 'set',
      supplier: 'ArtCraft Supply',
      seasonTag: 'Exam Season',
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'st_eraser',
      businessId: bid,
      name: 'Dust-Free Erasers (Box)',
      sku: 'ST-ERS-008',
      category: 'Writing Instruments',
      brand: 'Nataraj',
      sellingPrice: 90,
      purchaseCost: 60,
      quantity: 45,
      minimumStock: 15,
      unit: 'box',
      supplier: 'Hindustan Pencils Dist.',
      seasonTag: 'All-Year Staple',
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'st_canvas',
      businessId: bid,
      name: 'Acrylic Sketchbook A3',
      sku: 'ST-SKB-009',
      category: 'Art & Drawing',
      brand: 'Brustro',
      sellingPrice: 420,
      purchaseCost: 290,
      quantity: 22,
      minimumStock: 6,
      unit: 'pcs',
      supplier: 'ArtCraft Supply',
      seasonTag: 'Art & Craft Fair',
      createdAt: added,
      updatedAt: added,
    },
  ];

  const byId = Object.fromEntries(products.map((p) => [p.id, p]));
  const sales: Sale[] = [
    // Recent 14 days
    makeSale('st_s1', bid, 'INV-S201', 0, 11, [
      saleItemFromProduct(byId.st_notebook, 12),
      saleItemFromProduct(byId.st_pen, 8),
    ], 0, 'upi', 'St. Mary School'),
    makeSale('st_s2', bid, 'INV-S202', 1, 15, [
      saleItemFromProduct(byId.st_a4, 5),
      saleItemFromProduct(byId.st_geometry, 4),
    ], 50, 'card', 'BrightEdge Offices'),
    makeSale('st_s3', bid, 'INV-S203', 2, 12, [
      saleItemFromProduct(byId.st_notebook, 10),
      saleItemFromProduct(byId.st_pencil, 6),
      saleItemFromProduct(byId.st_highlighter, 4),
    ], 0, 'upi'),
    makeSale('st_s4', bid, 'INV-S204', 4, 16, [
      saleItemFromProduct(byId.st_pen, 10),
      saleItemFromProduct(byId.st_geometry, 5),
    ], 0, 'cash'),
    makeSale('st_s5', bid, 'INV-S205', 5, 13, [
      saleItemFromProduct(byId.st_a4, 4),
      saleItemFromProduct(byId.st_notebook, 8),
    ], 0, 'upi'),
    makeSale('st_s6', bid, 'INV-S206', 7, 17, [
      saleItemFromProduct(byId.st_pencil, 5),
      saleItemFromProduct(byId.st_eraser, 4),
      saleItemFromProduct(byId.st_highlighter, 3),
    ], 0, 'cash'),
    makeSale('st_s7', bid, 'INV-S207', 10, 11, [
      saleItemFromProduct(byId.st_notebook, 15),
      saleItemFromProduct(byId.st_pen, 9),
    ], 40, 'upi'),
    makeSale('st_s8', bid, 'INV-S208', 12, 14, [
      saleItemFromProduct(byId.st_a4, 6),
      saleItemFromProduct(byId.st_geometry, 3),
    ], 0, 'card'),
    // Prior 14 days (days 14-27 ago) so seasonal comparison has real history
    makeSale('st_p1', bid, 'INV-S191', 16, 12, [
      saleItemFromProduct(byId.st_notebook, 8),
      saleItemFromProduct(byId.st_pen, 7),
    ], 0, 'cash'),
    makeSale('st_p2', bid, 'INV-S192', 19, 15, [
      saleItemFromProduct(byId.st_a4, 4),
      saleItemFromProduct(byId.st_geometry, 2),
    ], 0, 'upi'),
    makeSale('st_p3', bid, 'INV-S193', 22, 11, [
      saleItemFromProduct(byId.st_notebook, 9),
      saleItemFromProduct(byId.st_pencil, 5),
    ], 0, 'cash'),
    makeSale('st_p4', bid, 'INV-S194', 25, 16, [
      saleItemFromProduct(byId.st_pen, 8),
      saleItemFromProduct(byId.st_eraser, 5),
      saleItemFromProduct(byId.st_highlighter, 2),
    ], 0, 'upi'),
  ];

  const stockMovements: StockMovement[] = products.slice(0, 5).map((p, idx) => ({
    id: `st_mv_${idx}`,
    businessId: bid,
    productId: p.id,
    productName: p.name,
    movementType: 'bulk_update',
    quantityDelta: p.quantity,
    previousQuantity: 0,
    newQuantity: p.quantity,
    note: 'Opening bulk carton entry',
    createdAt: added,
  }));

  return { user, business, products, sales, stockMovements };
}

function buildBoutiqueSeed(user: UserProfile, business: BusinessProfile): SeedWorkspace {
  const bid = business.id;
  const added = offsetISO(-40, 10, 0);

  const rawProducts: Omit<Product, 'quantity'>[] = [
    {
      id: 'bt_shirt',
      businessId: bid,
      name: 'Classic Cotton Shirt',
      sku: 'BT-CSH-001',
      category: 'Shirts & Tops',
      designStyle: 'Relaxed Tailored',
      brand: 'Atelier Loom',
      sellingPrice: 1490,
      purchaseCost: 820,
      minimumStock: 10,
      supplier: 'Jaipur Loom House',
      variants: [
        { id: 'v_sh_sb', sku: 'BT-CSH-S-BLK', size: 'S', color: 'Black', quantity: 5, minimumStock: 3 },
        { id: 'v_sh_mb', sku: 'BT-CSH-M-BLK', size: 'M', color: 'Black', quantity: 2, minimumStock: 4 },
        { id: 'v_sh_lb', sku: 'BT-CSH-L-BLK', size: 'L', color: 'Black', quantity: 6, minimumStock: 3 },
        { id: 'v_sh_sw', sku: 'BT-CSH-S-WHT', size: 'S', color: 'White', quantity: 4, minimumStock: 3 },
        { id: 'v_sh_mw', sku: 'BT-CSH-M-WHT', size: 'M', color: 'White', quantity: 0, minimumStock: 4 },
        { id: 'v_sh_lw', sku: 'BT-CSH-L-WHT', size: 'L', color: 'White', quantity: 7, minimumStock: 3 },
      ],
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'bt_kurti',
      businessId: bid,
      name: 'Block-Print Floral Kurti',
      sku: 'BT-KRT-002',
      category: 'Ethnic Kurtis',
      designStyle: 'A-Line Handblock',
      brand: 'Sanganer Edit',
      sellingPrice: 1850,
      purchaseCost: 1020,
      minimumStock: 8,
      supplier: 'Rajasthan Artisans',
      variants: [
        { id: 'v_kr_se', sku: 'BT-KRT-S-EMR', size: 'S', color: 'Emerald', quantity: 3, minimumStock: 3 },
        { id: 'v_kr_me', sku: 'BT-KRT-M-EMR', size: 'M', color: 'Emerald', quantity: 1, minimumStock: 3 },
        { id: 'v_kr_le', sku: 'BT-KRT-L-EMR', size: 'L', color: 'Emerald', quantity: 5, minimumStock: 3 },
        { id: 'v_kr_mi', sku: 'BT-KRT-M-IVR', size: 'M', color: 'Ivory', quantity: 4, minimumStock: 3 },
        { id: 'v_kr_xli', sku: 'BT-KRT-XL-IVR', size: 'XL', color: 'Ivory', quantity: 6, minimumStock: 2 },
      ],
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'bt_jeans',
      businessId: bid,
      name: 'High-Rise Denim Jeans',
      sku: 'BT-DNM-003',
      category: 'Denim & Trousers',
      designStyle: 'Straight Fit',
      brand: 'Atelier Loom',
      sellingPrice: 2290,
      purchaseCost: 1320,
      minimumStock: 8,
      supplier: 'Surat Denim Mills',
      variants: [
        { id: 'v_jn_si', sku: 'BT-DNM-S-IND', size: 'S', color: 'Indigo', quantity: 4, minimumStock: 2 },
        { id: 'v_jn_mi', sku: 'BT-DNM-M-IND', size: 'M', color: 'Indigo', quantity: 3, minimumStock: 3 },
        { id: 'v_jn_li', sku: 'BT-DNM-L-IND', size: 'L', color: 'Indigo', quantity: 5, minimumStock: 2 },
        { id: 'v_jn_mb', sku: 'BT-DNM-M-BLK', size: 'M', color: 'Black', quantity: 2, minimumStock: 3 },
      ],
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'bt_dress',
      businessId: bid,
      name: 'Linen Midi Casual Dress',
      sku: 'BT-DRS-004',
      category: 'Dresses',
      designStyle: 'Pleated Wrap',
      brand: 'Kora Studio',
      sellingPrice: 2650,
      purchaseCost: 1480,
      minimumStock: 6,
      supplier: 'Bengaluru Linen Co.',
      variants: [
        { id: 'v_dr_st', sku: 'BT-DRS-S-TER', size: 'S', color: 'Terracotta', quantity: 5, minimumStock: 2 },
        { id: 'v_dr_mt', sku: 'BT-DRS-M-TER', size: 'M', color: 'Terracotta', quantity: 4, minimumStock: 2 },
        { id: 'v_dr_lo', sku: 'BT-DRS-L-OLV', size: 'L', color: 'Olive', quantity: 6, minimumStock: 2 },
      ],
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'bt_saree',
      businessId: bid,
      name: 'Handloom Silk Saree',
      sku: 'BT-SAR-005',
      category: 'Sarees & Drapes',
      designStyle: 'Zari Border',
      brand: 'Kanchi Heritage',
      sellingPrice: 5400,
      purchaseCost: 3400,
      minimumStock: 4,
      supplier: 'Kanchipuram Weavers',
      variants: [
        { id: 'v_sr_mr', sku: 'BT-SAR-FS-MAR', size: 'Free Size', color: 'Maroon', quantity: 3, minimumStock: 2 },
        { id: 'v_sr_em', sku: 'BT-SAR-FS-EMR', size: 'Free Size', color: 'Emerald', quantity: 2, minimumStock: 2 },
        { id: 'v_sr_nv', sku: 'BT-SAR-FS-NVY', size: 'Free Size', color: 'Navy', quantity: 4, minimumStock: 2 },
      ],
      createdAt: added,
      updatedAt: added,
    },
  ];

  const products: Product[] = rawProducts.map((p) => ({
    ...p,
    quantity: getTotalVariantQuantity(p.variants),
  }));

  const byId = Object.fromEntries(products.map((p) => [p.id, p]));
  const vs = (pid: string, vid: string, qty: number): SaleItem => {
    const p = byId[pid];
    const v = p.variants!.find((x) => x.id === vid)!;
    return saleItemFromProduct(p, qty, {
      sku: v.sku,
      variantId: v.id,
      size: v.size,
      color: v.color,
      variantLabel: `${v.size} / ${v.color}`,
    });
  };

  const sales: Sale[] = [
    makeSale('bt_s1', bid, 'INV-B301', 0, 13, [
      vs('bt_shirt', 'v_sh_mb', 2),
      vs('bt_kurti', 'v_kr_me', 1),
    ], 150, 'upi', 'Divya N.'),
    makeSale('bt_s2', bid, 'INV-B302', 0, 17, [
      vs('bt_saree', 'v_sr_mr', 1),
    ], 0, 'card', 'Priya R.'),
    makeSale('bt_s3', bid, 'INV-B303', 1, 15, [
      vs('bt_shirt', 'v_sh_mw', 3),
      vs('bt_jeans', 'v_jn_mi', 1),
    ], 0, 'upi'),
    makeSale('bt_s4', bid, 'INV-B304', 2, 18, [
      vs('bt_kurti', 'v_kr_me', 2),
      vs('bt_kurti', 'v_kr_se', 1),
    ], 200, 'card'),
    makeSale('bt_s5', bid, 'INV-B305', 4, 14, [
      vs('bt_shirt', 'v_sh_mb', 3),
      vs('bt_jeans', 'v_jn_mb', 2),
    ], 0, 'upi'),
    makeSale('bt_s6', bid, 'INV-B306', 5, 16, [
      vs('bt_shirt', 'v_sh_lb', 2),
      vs('bt_dress', 'v_dr_mt', 1),
    ], 0, 'cash'),
    makeSale('bt_s7', bid, 'INV-B307', 7, 19, [
      vs('bt_saree', 'v_sr_em', 1),
      vs('bt_kurti', 'v_kr_le', 1),
    ], 300, 'card'),
    makeSale('bt_s8', bid, 'INV-B308', 9, 12, [
      vs('bt_shirt', 'v_sh_mw', 2),
      vs('bt_shirt', 'v_sh_sw', 1),
      vs('bt_jeans', 'v_jn_mi', 1),
    ], 0, 'upi'),
    makeSale('bt_s9', bid, 'INV-B309', 11, 15, [
      vs('bt_kurti', 'v_kr_me', 2),
      vs('bt_shirt', 'v_sh_mb', 1),
    ], 0, 'upi'),
    makeSale('bt_s10', bid, 'INV-B310', 13, 17, [
      vs('bt_dress', 'v_dr_st', 1),
      vs('bt_shirt', 'v_sh_lw', 2),
    ], 0, 'cash'),
  ];

  const stockMovements: StockMovement[] = products.map((p, idx) => ({
    id: `bt_mv_${idx}`,
    businessId: bid,
    productId: p.id,
    productName: p.name,
    movementType: 'initial',
    quantityDelta: p.quantity,
    previousQuantity: 0,
    newQuantity: p.quantity,
    note: `${p.variants?.length ?? 0} variants stocked`,
    createdAt: added,
  }));

  return { user, business, products, sales, stockMovements };
}

function buildPharmacySeed(user: UserProfile, business: BusinessProfile): SeedWorkspace {
  const bid = business.id;
  const added = offsetISO(-50, 8, 30);

  const rawProducts: Omit<Product, 'quantity'>[] = [
    {
      id: 'ph_para',
      businessId: bid,
      name: 'Paracetamol 500mg',
      sku: 'PH-PAR-001',
      category: 'Pain & Fever',
      brand: 'Calpol / Generic',
      genericName: 'Acetaminophen',
      strength: '500mg Tablet (15s)',
      sellingPrice: 32,
      purchaseCost: 21,
      minimumStock: 25,
      unit: 'strip',
      supplier: 'MedLife Distributors',
      batches: [
        { id: 'b_p1', batchNumber: 'PC-2409A', quantity: 14, expiryDate: offsetYMD(24), purchaseDate: offsetYMD(-180), purchaseCost: 20 },
        { id: 'b_p2', batchNumber: 'PC-2501B', quantity: 42, expiryDate: offsetYMD(260), purchaseDate: offsetYMD(-35), purchaseCost: 21 },
      ],
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'ph_vitc',
      businessId: bid,
      name: 'Vitamin C Chewable',
      sku: 'PH-VTC-002',
      category: 'Vitamins & Supplements',
      brand: 'Limcee',
      genericName: 'Ascorbic Acid',
      strength: '500mg Tablet (15s)',
      sellingPrice: 28,
      purchaseCost: 18,
      minimumStock: 20,
      unit: 'strip',
      supplier: 'Wellness Pharma Supply',
      batches: [
        { id: 'b_v1', batchNumber: 'VC-2311X', quantity: 8, expiryDate: offsetYMD(-12), purchaseDate: offsetYMD(-320), purchaseCost: 17 },
        { id: 'b_v2', batchNumber: 'VC-2502M', quantity: 16, expiryDate: offsetYMD(190), purchaseDate: offsetYMD(-40), purchaseCost: 18 },
      ],
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'ph_cream',
      businessId: bid,
      name: 'Antiseptic Cream',
      sku: 'PH-ANT-003',
      category: 'Topical & Antiseptic',
      brand: 'Soframycin / Care',
      genericName: 'Povidone-Iodine',
      strength: '30g Ointment',
      sellingPrice: 88,
      purchaseCost: 59,
      minimumStock: 12,
      unit: 'tube',
      supplier: 'MedLife Distributors',
      batches: [
        { id: 'b_c1', batchNumber: 'AC-2410D', quantity: 9, expiryDate: offsetYMD(38), purchaseDate: offsetYMD(-140), purchaseCost: 58 },
        { id: 'b_c2', batchNumber: 'AC-2503K', quantity: 18, expiryDate: offsetYMD(310), purchaseDate: offsetYMD(-22), purchaseCost: 59 },
      ],
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'ph_syrup',
      businessId: bid,
      name: 'Relief Cough Syrup',
      sku: 'PH-CGH-004',
      category: 'Cold & Cough',
      brand: 'Benadryl / Care',
      genericName: 'Dextromethorphan Combo',
      strength: '100ml Bottle',
      sellingPrice: 125,
      purchaseCost: 86,
      minimumStock: 15,
      unit: 'bottle',
      supplier: 'Apollo Supply Chain',
      batches: [
        { id: 'b_s1', batchNumber: 'CS-2408R', quantity: 6, expiryDate: offsetYMD(12), purchaseDate: offsetYMD(-210), purchaseCost: 84 },
        { id: 'b_s2', batchNumber: 'CS-2501T', quantity: 6, expiryDate: offsetYMD(175), purchaseDate: offsetYMD(-30), purchaseCost: 86 },
      ],
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'ph_ors',
      businessId: bid,
      name: 'Electrolyte ORS Powder',
      sku: 'PH-ORS-005',
      category: 'Hydration & ORS',
      brand: 'Electral',
      genericName: 'Oral Rehydration Salts',
      strength: '21.8g Sachet',
      sellingPrice: 24,
      purchaseCost: 15,
      minimumStock: 30,
      unit: 'sachet',
      supplier: 'Wellness Pharma Supply',
      batches: [
        { id: 'b_o1', batchNumber: 'OR-2501P', quantity: 64, expiryDate: offsetYMD(240), purchaseDate: offsetYMD(-28), purchaseCost: 15 },
      ],
      createdAt: added,
      updatedAt: added,
    },
    {
      id: 'ph_bandage',
      businessId: bid,
      name: 'Sterile Cotton Bandage',
      sku: 'PH-BND-006',
      category: 'First Aid & Wound Care',
      brand: 'Hansaplast',
      genericName: 'Gauze Bandage Roll',
      strength: '10cm × 4m',
      sellingPrice: 42,
      purchaseCost: 27,
      minimumStock: 18,
      unit: 'pcs',
      supplier: 'MedLife Distributors',
      batches: [
        { id: 'b_b1', batchNumber: 'BN-2312Z', quantity: 10, expiryDate: offsetYMD(-5), purchaseDate: offsetYMD(-360), purchaseCost: 25 },
      ],
      createdAt: added,
      updatedAt: added,
    },
  ];

  const products: Product[] = rawProducts.map((p) => ({
    ...p,
    quantity: getEligibleBatchQuantity(p.batches),
  }));

  const byId = Object.fromEntries(products.map((p) => [p.id, p]));
  const bs = (pid: string, qty: number): SaleItem => {
    const p = byId[pid];
    const batch = (p.batches ?? []).find((b) => b.expiryDate > offsetYMD(0)) ?? p.batches![0];
    return saleItemFromProduct(p, qty, {
      batchDeductions: [
        {
          batchId: batch.id,
          batchNumber: batch.batchNumber,
          expiryDate: batch.expiryDate,
          quantity: qty,
        },
      ],
    });
  };

  const sales: Sale[] = [
    makeSale('ph_s1', bid, 'INV-P401', 0, 10, [
      bs('ph_para', 6),
      bs('ph_ors', 10),
    ], 0, 'cash'),
    makeSale('ph_s2', bid, 'INV-P402', 0, 14, [
      bs('ph_syrup', 2),
      bs('ph_vitc', 4),
    ], 0, 'upi'),
    makeSale('ph_s3', bid, 'INV-P403', 1, 16, [
      bs('ph_para', 8),
      bs('ph_cream', 2),
    ], 0, 'upi'),
    makeSale('ph_s4', bid, 'INV-P404', 2, 11, [
      bs('ph_ors', 12),
      bs('ph_vitc', 5),
    ], 0, 'cash'),
    makeSale('ph_s5', bid, 'INV-P405', 3, 18, [
      bs('ph_para', 10),
      bs('ph_syrup', 3),
    ], 0, 'card'),
    makeSale('ph_s6', bid, 'INV-P406', 5, 13, [
      bs('ph_ors', 8),
      bs('ph_cream', 2),
      bs('ph_para', 5),
    ], 0, 'upi'),
    makeSale('ph_s7', bid, 'INV-P407', 8, 17, [
      bs('ph_vitc', 6),
      bs('ph_para', 7),
    ], 0, 'cash'),
    makeSale('ph_s8', bid, 'INV-P408', 11, 12, [
      bs('ph_syrup', 2),
      bs('ph_ors', 10),
    ], 0, 'upi'),
  ];

  const stockMovements: StockMovement[] = products.map((p, idx) => ({
    id: `ph_mv_${idx}`,
    businessId: bid,
    productId: p.id,
    productName: p.name,
    movementType: 'batch_add',
    quantityDelta: p.quantity,
    previousQuantity: 0,
    newQuantity: p.quantity,
    batchNumber: p.batches?.[0]?.batchNumber,
    note: 'Opening batch intake',
    createdAt: added,
  }));

  return { user, business, products, sales, stockMovements };
}
