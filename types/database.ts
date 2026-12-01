export type MovementType = 'entry' | 'exit' | 'adjustment';

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  crn: string | null;
  clinic_name: string | null;
  phone: string | null;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
}

export interface AppSettings {
  id: string;
  user_id: string;
  expiry_alert_days_critical: number;
  expiry_alert_days_warning: number;
  expiry_alert_days_notice: number;
  allow_negative_stock: boolean;
  allow_expired_consumption: boolean;
  default_currency: string;
  timezone: string;
  created_at: string;
  updated_at: string;
}

export interface Unit {
  id: string;
  user_id: string;
  code: string;
  name: string;
  is_active: boolean;
  created_at: string;
}

export interface Category {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  color: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Supplier {
  id: string;
  user_id: string;
  name: string;
  trade_name: string | null;
  document: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Product {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  sku: string | null;
  barcode: string | null;
  category_id: string;
  unit_id: string;
  current_quantity: number;
  min_stock: number;
  unit_cost: number | null;
  supplier_id: string | null;
  storage_location: string | null;
  track_batches: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StockBatch {
  id: string;
  user_id: string;
  product_id: string;
  batch_code: string;
  initial_quantity: number;
  current_quantity: number;
  entry_date: string;
  expiry_date: string | null;
  supplier_id: string | null;
  acquisition_cost: number | null;
  notes: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface StockMovement {
  id: string;
  user_id: string;
  product_id: string;
  movement_type: MovementType;
  quantity: number;
  quantity_delta: number;
  previous_quantity: number;
  new_quantity: number;
  movement_date: string;
  reason: string;
  notes: string | null;
  unit_cost: number | null;
  reference_movement_id: string | null;
  created_by: string;
  created_at: string;
}

export interface BatchMovement {
  id: string;
  user_id: string;
  movement_id: string;
  batch_id: string;
  quantity_delta: number;
  created_at: string;
}
