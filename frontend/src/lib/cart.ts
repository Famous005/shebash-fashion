export type FabricSource = "client_supplied_dropoff_or_waybill" | "purchased_from_store";
export type EmbellishmentPlacement =
  | "none"
  | "neckline_only"
  | "neckline_and_sleeves"
  | "scattered_full_body"
  | "heavy_full_couture";

export interface CartProductItem {
  kind: "product";
  variant_id: number;
  product_name: string;
  product_slug: string;
  variant_label: string;
  unit_price_ngn: string;
  quantity: number;
}

export interface CartServiceItem {
  kind: "service";
  local_id: string;
  service_id: number;
  service_name: string;
  service_type: string;
  unit_price_ngn: string;
  estimated_days: number;
  embellishment_service_id?: number;
  embellishment_name?: string;
  fabric_source: FabricSource;
  embellishment_placement?: EmbellishmentPlacement;
  stone_or_bead_color?: string;
  special_instructions?: string;
  measurement_profile_id?: number;
  measurement_profile_label?: string;
}

export type CartItem = CartProductItem | CartServiceItem;

const CART_KEY = "shebash_cart_v1";

export function loadCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCart(items: CartItem[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CART_KEY, JSON.stringify(items));
  } catch {
    // ignore storage errors (e.g. private browsing quota)
  }
}