export type ProductType = "ready_to_wear" | "tailoring_material";

export interface ProductVariant {
  id: number;
  variant_sku: string;
  size_label: string | null;
  color_name: string | null;
  color_hex: string | null;
  stock_quantity: number;
  price_override_ngn: string | null;
  effective_price_ngn: number;
  image_url: string | null;
  in_stock: boolean;
}

export interface Product {
  id: number;
  sku: string;
  product_type: ProductType;
  category: string;
  name: string;
  slug: string;
  description?: string;
  unit_label: string;
  retail_price_ngn: string;
  wholesale_price_ngn: string | null;
  wholesale_min_qty: number | null;
  has_wholesale: boolean;
  weight_grams: number;
  variant_count?: number;
  in_stock_count?: number;
  is_active: boolean;
  variants?: ProductVariant[];
}

export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface AuthUser {
  id: number;
  full_name: string;
  email: string;
  phone_e164: string | null;
  role: "customer" | "tailor_staff" | "admin";
  preferred_currency: string;
  created_at: string;
}

export interface AuthTokens {
  access: string;
  refresh: string;
}

export interface RegisterPayload {
  full_name: string;
  email: string;
  phone_e164?: string;
  password: string;
  password_confirm: string;
}

export interface LoginPayload {
  login_id: string;
  password: string;
}

export interface AuthResponse {
  message?: string;
  user: AuthUser;
  tokens?: AuthTokens;
  access?: string;
  refresh?: string;
}

// ── Auth (update existing AuthUser) ──────────────────────────
// Replace the existing AuthUser interface with this:
export interface AuthUser {
  id: number;
  full_name: string;
  email: string;
  phone_e164: string | null;
  role: "customer" | "tailor_staff" | "admin";
  preferred_currency: string;
  is_wholesale_buyer: boolean;
  created_at: string;
}

// ── Addresses ─────────────────────────────────────────────────
export type DeliveryZone =
  | "bida_local"
  | "minna_abuja_corridor"
  | "nigeria_nationwide"
  | "international";

export interface Address {
  id: number;
  label: string;
  recipient_name: string;
  recipient_phone: string;
  street_address: string;
  city: string;
  state_region: string;
  country_code: string;
  delivery_zone: DeliveryZone;
  is_default: boolean;
}

export interface AddressPayload {
  label: string;
  recipient_name: string;
  recipient_phone: string;
  street_address: string;
  city: string;
  state_region: string;
  country_code: string;
  is_default: boolean;
}

// ── Shipping rates ─────────────────────────────────────────────
export interface ShippingRate {
  zone: DeliveryZone;
  base_fee_ngn: string;
  per_kg_fee_ngn: string;
  is_active: boolean;
  updated_at: string;
}

// ── Services ──────────────────────────────────────────────────
export type ServiceType = "bespoke_sewing" | "stoning" | "beadwork";

export interface Service {
  id: number;
  service_code: string;
  service_type: ServiceType;
  name: string;
  description: string;
  base_price_ngn: string;
  wholesale_price_ngn: string | null;
  wholesale_min_qty: number | null;
  estimated_days: number;
  weight_grams: number;
  is_active: boolean;
}

export interface QuoteRequest {
  service_id: number;
  embellishment_service_id?: number;
  quantity?: number;
}

export interface QuoteResponse {
  unit_price_ngn: string;
  estimated_days: number;
  weight_grams: number;
}

// ── Measurements ──────────────────────────────────────────────
export type FitPreference     = "snug_fitted" | "standard_tailored" | "loose_flowing";
export type PaddingPreference = "none" | "light_cup" | "structured_pushup";
export type LiningPreference  = "full_cotton_lining" | "satin_lining" | "unlined";

export interface MeasurementProfile {
  id: number;
  profile_label: string;
  bust: string | null;
  underbust: string | null;
  waist: string | null;
  hip: string | null;
  shoulder_width: string | null;
  half_length: string | null;
  blouse_length: string | null;
  sleeve_length: string | null;
  armhole: string | null;
  skirt_length: string | null;
  gown_length: string | null;
  fit_preference: FitPreference;
  padding_preference: PaddingPreference;
  lining_preference: LiningPreference;
  measurement_source: string;
  appointment_datetime: string | null;
  notes: string | null;
  updated_at: string;
}

export interface MeasurementPayload {
  profile_label: string;
  bust?: number;
  underbust?: number;
  waist?: number;
  hip?: number;
  shoulder_width?: number;
  half_length?: number;
  blouse_length?: number;
  sleeve_length?: number;
  armhole?: number;
  skirt_length?: number;
  gown_length?: number;
  fit_preference?: FitPreference;
  padding_preference?: PaddingPreference;
  lining_preference?: LiningPreference;
  notes?: string;
}

// ── Appointments ──────────────────────────────────────────────
export interface AppointmentSettings {
  slot_minutes: number;
  clients_per_slot: number;
  open_time: string;
  close_time: string;
  days_open: number[];
  booking_window_days: number;
  min_notice_hours: number;
  updated_at: string;
}

export interface AppointmentSlot {
  datetime: string;
  available: boolean;
  remaining: number;
}

export interface AppointmentSlotsResponse {
  date: string;
  slots: AppointmentSlot[];
}

export interface AppointmentPayload {
  profile_label: string;
  notes?: string;
  fit_preference?: FitPreference;
  padding_preference?: PaddingPreference;
  lining_preference?: LiningPreference;
  appointment_datetime: string;
}

export interface OrderServiceItem {
  id: number;
  order_reference: string;
  user_name: string;
  user_email: string;
  service: Service;
  embellishment_service: Service | null;
  measurement_profile: MeasurementProfile | null;
  fabric_source: string;
  embellishment_placement: string;
  stone_or_bead_color: string | null;
  reference_image_urls: string[] | null;
  agreed_price_ngn: string;
  estimated_days_snapshot: number;
  promised_delivery_date: string | null;
  special_instructions: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface Order {
  id: number;
  order_reference: string;
  user_name: string;
  user_email: string;
  fulfillment_method: string;
  subtotal_ngn: string;
  shipping_fee_ngn: string;
  shipping_zone: string | null;
  shipping_fee_pending: boolean;
  total_ngn: string;
  payment_method: string;
  payment_status: string;
  gateway_reference: string | null;
  has_payment_proof: boolean;
  order_status: string;
  service_items: OrderServiceItem[];
  customer_notes: string | null;
  product_items: unknown[]; // shape not yet confirmed for RTW/materials orders
  created_at: string;
  updated_at: string;
}

export interface OrderSummary {
  id: number;
  order_reference: string;
  total_ngn: string;
  payment_method: string;
  payment_status: string;
  order_status: string;
  created_at: string;
}

// ── Payment ───────────────────────────────────────────────────
export interface PaystackInitResponse {
  authorization_url: string;
  access_code: string;
  reference: string;
}

export interface PaystackVerifyResponse {
  order_reference: string;
  payment_status: string;
  order_status: string;
}

export interface BankDetails {
  bank_name: string;
  account_name: string;
  account_number: string;
}

export interface ManualPaymentResponse {
  message: string;
  order_reference: string;
  payment_status: string;
}