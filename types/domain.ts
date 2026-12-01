import type {
  Category,
  Product,
  StockBatch,
  StockMovement,
  Supplier,
  Unit,
} from './database';

export type StockStatus = 'normal' | 'low' | 'zero';

export type ExpiryStatus =
  | 'expired'
  | 'critical'
  | 'warning'
  | 'notice'
  | 'valid'
  | 'none';

export interface ExpiryThresholds {
  criticalDays: number;
  warningDays: number;
  noticeDays: number;
}

export interface ProductWithRelations extends Product {
  category: Pick<Category, 'id' | 'name' | 'color'> | null;
  unit: Pick<Unit, 'id' | 'code' | 'name'> | null;
  supplier: Pick<Supplier, 'id' | 'name' | 'trade_name'> | null;
  nearest_expiry_date?: string | null;
  batches_count?: number;
}

export interface BatchWithProduct extends StockBatch {
  product: Pick<Product, 'id' | 'name' | 'sku' | 'is_active'> & {
    unit: Pick<Unit, 'id' | 'code' | 'name'> | null;
    category: Pick<Category, 'id' | 'name' | 'color'> | null;
  };
  supplier: Pick<Supplier, 'id' | 'name' | 'trade_name'> | null;
}

export interface MovementWithRelations extends StockMovement {
  product: (Pick<Product, 'id' | 'name' | 'sku'> & {
    unit: Pick<Unit, 'id' | 'code' | 'name'> | null;
    category: Pick<Category, 'id' | 'name' | 'color'> | null;
  }) | null;
  batch_movements?: Array<{
    id: string;
    quantity_delta: number;
    batch: Pick<StockBatch, 'id' | 'batch_code' | 'expiry_date'> | null;
  }>;
  creator?: {
    full_name: string;
    email: string;
  } | null;
}

export interface CategoryWithCount extends Category {
  products_count: number;
}

export interface SupplierWithCount extends Supplier {
  products_count: number;
}

export interface FefoAllocationItem {
  batchId: string;
  batchCode: string;
  expiryDate: string | null;
  availableQuantity: number;
  allocatedQuantity: number;
}

export interface FefoAllocationResult {
  allocations: FefoAllocationItem[];
  totalAllocated: number;
  remainingUnallocated: number;
  skippedExpiredCount: number;
}

export interface ActionResult<T = void> {
  success: boolean;
  data?: T;
  error?: string;
}
