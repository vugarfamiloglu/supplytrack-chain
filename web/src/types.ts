export type Status = "ordered" | "shipped" | "in_transit" | "delivered";

export const PIPELINE: Status[] = ["ordered", "shipped", "in_transit", "delivered"];

export const STATUS_LABEL: Record<Status, string> = {
  ordered: "Ordered",
  shipped: "Shipped",
  in_transit: "In transit",
  delivered: "Delivered",
};

export interface Supplier {
  id: string;
  name: string;
  country: string;
  category: string;
  reliability: number;
  lead_time_days: number;
  created_at: string;
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  supplier_id: string;
  supplier_name?: string;
  unit: string;
  created_at: string;
}

export interface Shipment {
  id: string;
  ref: string;
  product_id: string;
  supplier_id: string;
  qty: number;
  status: Status;
  delayed: boolean;
  origin: string;
  destination: string;
  lane: string;
  ordered_at: string;
  eta: string;
  delivered_at?: string;
  progress: number;
  updated_at: string;
  product_name?: string;
  product_sku?: string;
  supplier_name?: string;
}

export interface TrackEvent {
  id: string;
  shipment_id: string;
  shipment_ref: string;
  type: string;
  status: string;
  message: string;
  at: string;
}

export interface Alert {
  id: string;
  shipment_id: string;
  shipment_ref: string;
  level: string;
  type: string;
  message: string;
  acked: boolean;
  at: string;
}

export interface Bucket {
  label: string;
  count: number;
  tone: string;
}

export interface SupplierStat {
  name: string;
  shipments: number;
  on_time: number;
  delayed: number;
}

export interface TrendPoint {
  label: string;
  delivered: number;
  delayed: number;
}

export interface Metrics {
  shipments: number;
  active: number;
  delivered: number;
  delayed: number;
  suppliers: number;
  products: number;
  on_time_rate: number;
  open_alerts: number;
  pipeline: Bucket[];
  status_mix: Bucket[];
  delay_trend: TrendPoint[];
  top_suppliers: SupplierStat[];
}

export interface DashboardData {
  metrics: Metrics;
  recent: Shipment[];
  feed: TrackEvent[];
}

export interface SettingsView {
  slack_configured: boolean;
  slack_masked: string;
  delay_grace_hours: number;
}

export interface LogLine {
  id: number;
  ts: number;
  level: string;
  scope: string;
  message: string;
}
