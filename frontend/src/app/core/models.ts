export type Permission = 'DASHBOARD' | 'SALE' | 'PRODUCT' | 'CUSTOMER' | 'EMPLOYEE';

export type GarmentKind =
  | 'TSHIRT'
  | 'SHIRT'
  | 'PANTS'
  | 'SHORTS'
  | 'DRESS'
  | 'SKIRT'
  | 'JACKET'
  | 'HOODIE'
  | 'SHOES'
  | 'BAG'
  | 'CAP';

export type PaymentMethod = 'PIX' | 'CREDIT' | 'DEBIT' | 'MONEY' | 'MONEY_CREDIT';

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  size: number;
}

export interface Me {
  id: number;
  name: string;
  username: string;
  office: string;
  permissions: Permission[];
  mustChangePassword: boolean;
}

export interface Brand {
  id: number;
  name: string;
}
export interface Color {
  id: number;
  name: string;
  hex: string;
}
export interface SizeChart {
  id: number;
  name: string;
  sizes: string[];
}
export interface Category {
  id: number;
  name: string;
  garment: GarmentKind;
  sizeChart: SizeChart;
}
export interface Catalog {
  brands: Brand[];
  colors: Color[];
  categories: Category[];
  sizeCharts: SizeChart[];
}

export interface Product {
  id: number;
  description: string;
  category: Category;
  brand: Brand;
  color: Color;
  size: string;
  costPrice: number | null;
  salePrice: number;
  quantity: number;
  minQuantity: number;
  lowStock: boolean;
  createdAt: string;
}

export type MovementType = 'ENTRY' | 'ADJUSTMENT' | 'LOSS' | 'SALE' | 'SALE_CANCELLED';
export interface Movement {
  id: number;
  type: MovementType;
  delta: number;
  balance: number;
  reason: string | null;
  userName: string;
  moment: string;
}

export type Tier = 'BASIC' | 'SILVER' | 'GOLD' | 'DIAMOND';
export interface Customer {
  id: number;
  name: string;
  cpf: string;
  email: string | null;
  phone: string | null;
  createdAt: string;
  purchases: number;
  totalSpent: number;
  lastPurchase: string | null;
  tier: Tier;
}
export interface CustomerDetails {
  customer: Customer;
  nextTierAt: number | null;
  lastSales: Sale[];
}

export interface SaleItem {
  productId: number;
  description: string;
  garment: GarmentKind;
  brand: string;
  color: string;
  colorHex: string;
  size: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
}
export interface Sale {
  id: number;
  moment: string;
  status: 'COMPLETED' | 'CANCELLED';
  sellerName: string;
  customerName: string | null;
  payment: PaymentMethod;
  installments: number | null;
  subtotal: number;
  discount: number;
  couponCode: string | null;
  total: number;
  cashAmount: number | null;
  cashReceived: number | null;
  change: number | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  items: SaleItem[];
}

export interface Office {
  id: number;
  name: string;
  permissions: Permission[];
}
export interface Address {
  cep: string;
  street: string;
  number: string;
  neighborhood: string;
  city: string;
  state: string;
}
export interface Employee {
  id: number;
  cpf: string;
  name: string;
  email: string;
  phone: string;
  birthDate: string;
  admissionDate: string;
  salary: number;
  address: Address;
  office: Office;
}

export interface Coupon {
  id: number;
  code: string;
  type: 'PERCENT' | 'FIXED';
  value: number;
  minTotal: number;
  validUntil: string | null;
  maxUses: number | null;
  uses: number;
  active: boolean;
}

export type ActivityKind =
  | 'SALE_CREATED'
  | 'SALE_CANCELLED'
  | 'LOW_STOCK'
  | 'PRODUCT_CREATED'
  | 'CUSTOMER_CREATED'
  | 'GOAL_REACHED';
export interface Activity {
  id: number;
  kind: ActivityKind;
  message: string;
  targetId: number | null;
  moment: string;
}

export interface Kpi {
  current: number;
  previous: number;
}
export interface Day {
  date: string;
  revenue: number;
  previousDate: string;
  previous: number;
  sales: number;
}
export interface Slice {
  name: string;
  revenue: number;
  count: number;
}
export interface HeatCell {
  weekday: number;
  hour: number;
  sales: number;
  revenue: number;
}
export interface Dashboard {
  storeName: string;
  days: number;
  revenue: Kpi;
  profit: Kpi;
  salesCount: Kpi;
  averageTicket: Kpi;
  series: Day[];
  categories: Slice[];
  payments: Slice[];
  sellers: Slice[];
  topProducts: {
    productId: number;
    description: string;
    garment: GarmentKind;
    colorHex: string;
    units: number;
    revenue: number;
  }[];
  heatmap: HeatCell[];
  lowStock: Product[];
  goal: { target: number; current: number; projection: number; daysLeft: number };
}

export const PAYMENTS: Record<PaymentMethod, string> = {
  PIX: 'Pix',
  CREDIT: 'Crédito',
  DEBIT: 'Débito',
  MONEY: 'Dinheiro',
  MONEY_CREDIT: 'Dinheiro e crédito',
};

export const TIERS: Record<Tier, string> = {
  BASIC: 'Básico',
  SILVER: 'Prata',
  GOLD: 'Ouro',
  DIAMOND: 'Diamante',
};

export const MOVEMENTS: Record<MovementType, string> = {
  ENTRY: 'Entrada',
  ADJUSTMENT: 'Ajuste de contagem',
  LOSS: 'Perda ou avaria',
  SALE: 'Venda',
  SALE_CANCELLED: 'Venda cancelada',
};

export const GARMENTS: Record<GarmentKind, string> = {
  TSHIRT: 'Camiseta',
  SHIRT: 'Camisa',
  PANTS: 'Calça',
  SHORTS: 'Bermuda',
  DRESS: 'Vestido',
  SKIRT: 'Saia',
  JACKET: 'Jaqueta',
  HOODIE: 'Moletom',
  SHOES: 'Tênis',
  BAG: 'Bolsa',
  CAP: 'Boné',
};
