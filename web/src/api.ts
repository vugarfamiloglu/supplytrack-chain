import type {
  Alert,
  DashboardData,
  LogLine,
  Product,
  SettingsView,
  Shipment,
  Supplier,
  TrackEvent,
} from "./types";

async function req<T>(method: string, path: string, body?: unknown): Promise<T> {
  const opts: RequestInit = { method, credentials: "same-origin" };
  if (body !== undefined) {
    opts.headers = { "Content-Type": "application/json" };
    opts.body = JSON.stringify(body);
  }
  const res = await fetch(path, opts);
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    throw new Error((data && data.error) || `${res.status} ${res.statusText}`);
  }
  return data as T;
}

export const api = {
  // auth
  session: () => req<{ authed: boolean }>("GET", "/api/session"),
  login: (passcode: string) => req<{ ok: boolean }>("POST", "/api/login", { passcode }),
  logout: () => req<{ ok: boolean }>("POST", "/api/logout"),

  // dashboard
  dashboard: () => req<DashboardData>("GET", "/api/dashboard"),

  // suppliers
  suppliers: () => req<Supplier[]>("GET", "/api/suppliers"),
  createSupplier: (s: Partial<Supplier>) => req<Supplier>("POST", "/api/suppliers", s),
  updateSupplier: (id: string, s: Partial<Supplier>) => req<Supplier>("PUT", `/api/suppliers/${id}`, s),
  deleteSupplier: (id: string) => req<{ ok: boolean }>("DELETE", `/api/suppliers/${id}`),

  // products
  products: () => req<Product[]>("GET", "/api/products"),
  createProduct: (p: Partial<Product>) => req<Product>("POST", "/api/products", p),
  updateProduct: (id: string, p: Partial<Product>) => req<Product>("PUT", `/api/products/${id}`, p),
  deleteProduct: (id: string) => req<{ ok: boolean }>("DELETE", `/api/products/${id}`),

  // shipments
  shipments: (status?: string) =>
    req<Shipment[]>("GET", `/api/shipments${status ? `?status=${status}` : ""}`),
  shipment: (id: string) => req<{ shipment: Shipment; events: TrackEvent[] }>("GET", `/api/shipments/${id}`),
  createShipment: (s: Record<string, unknown>) => req<Shipment>("POST", "/api/shipments", s),
  advanceShipment: (id: string) => req<Shipment>("POST", `/api/shipments/${id}/advance`),
  deleteShipment: (id: string) => req<{ ok: boolean }>("DELETE", `/api/shipments/${id}`),

  // events / alerts / logs
  events: () => req<TrackEvent[]>("GET", "/api/events"),
  alerts: () => req<Alert[]>("GET", "/api/alerts"),
  ackAlert: (id: string) => req<{ ok: boolean }>("POST", `/api/alerts/${id}/ack`),
  ackAll: () => req<{ ok: boolean }>("POST", "/api/alerts/ack-all"),
  logs: (after: number) => req<LogLine[]>("GET", `/api/logs?after=${after}`),

  // settings
  settings: () => req<SettingsView>("GET", "/api/settings"),
  saveSettings: (s: { slack_webhook?: string; delay_grace_hours?: number }) =>
    req<SettingsView>("PUT", "/api/settings", s),
  testSlack: () => req<{ ok: boolean; status: number }>("POST", "/api/settings/test-slack"),
};
