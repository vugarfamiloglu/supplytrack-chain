import { ReactNode, useEffect, useRef, useState } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { api } from "./api";
import { live, useLive } from "./live";
import type { Metrics } from "./types";
import { confirmDialog, Icon, toast } from "./ui";

const NAV = [
  { to: "/", icon: "dashboard", label: "Dashboard", end: true },
  { to: "/shipments", icon: "shipment", label: "Shipments" },
  { to: "/suppliers", icon: "supplier", label: "Suppliers" },
  { to: "/products", icon: "product", label: "Products" },
  { to: "/alerts", icon: "alert", label: "Alerts" },
  { to: "/logs", icon: "logs", label: "Logs" },
  { to: "/settings", icon: "settings", label: "Settings" },
];

interface HeaderInfo { crumb: string; title: string; subtitle: string; }

function deriveHeader(path: string): HeaderInfo {
  if (path.startsWith("/shipments")) return { crumb: "Operations", title: "Shipments", subtitle: "Track every order across the pipeline" };
  if (path.startsWith("/suppliers")) return { crumb: "Network", title: "Suppliers", subtitle: "Vendor reliability & lead times" };
  if (path.startsWith("/products")) return { crumb: "Catalog", title: "Products", subtitle: "SKUs sourced across the chain" };
  if (path.startsWith("/alerts")) return { crumb: "Signals", title: "Delay alerts", subtitle: "Shipments breaching their ETA" };
  if (path.startsWith("/logs")) return { crumb: "System", title: "Activity log", subtitle: "Live control-room event stream" };
  if (path.startsWith("/settings")) return { crumb: "Config", title: "Settings", subtitle: "Alert routing & delay tolerance" };
  return { crumb: "Control room", title: "Supply overview", subtitle: "Live fleet status across the chain" };
}

export function AppShell({ children, onLogout }: { children: ReactNode; onLogout: () => void }) {
  const loc = useLocation();
  const nav = useNavigate();
  const liveState = useLive();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem("st-collapsed") === "1");
  const [theme, setTheme] = useState(() => document.documentElement.getAttribute("data-theme") || "light");
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const mainRef = useRef<HTMLElement>(null);

  // live alert toasts
  useEffect(() => live.onAlert((a) => toast.warn(`${a.shipment_ref}: ${a.message}`)), []);

  // seed ticker metrics + keep updated from SSE
  useEffect(() => { api.dashboard().then((d) => setMetrics(d.metrics)).catch(() => {}); }, []);
  useEffect(() => { if (liveState.metrics) setMetrics(liveState.metrics); }, [liveState.metrics]);

  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    const onScroll = () => setScrolled(el.scrollTop > 8);
    el.addEventListener("scroll", onScroll);
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  const toggleCollapse = () => setCollapsed((c) => { localStorage.setItem("st-collapsed", c ? "0" : "1"); return !c; });
  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    document.documentElement.setAttribute("data-theme", next);
    localStorage.setItem("st-theme", next);
    setTheme(next);
  };

  const doLogout = async () => {
    const ok = await confirmDialog({ title: "Sign out of the control room?", message: "Your live tracking session will end and you'll return to the passcode screen.", confirmText: "Sign out", danger: true });
    if (!ok) return;
    await api.logout().catch(() => {});
    live.disconnect();
    onLogout();
    nav("/");
  };

  const head = deriveHeader(loc.pathname);
  const openAlerts = metrics?.open_alerts ?? 0;

  return (
    <div className={`app-shell ${collapsed ? "is-collapsed" : ""}`}>
      <aside className="sidebar">
        <div className="brand">
          <div className="brand__mark"><Icon name="shipment" size={20} /></div>
          <div className="brand__text">
            <div className="brand__name">SupplyTrack</div>
            <div className="brand__sub">Chain Control</div>
          </div>
        </div>
        <nav className="nav">
          <div className="nav__label">Operations</div>
          {NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => `nav__item ${isActive ? "active" : ""}`} title={n.label}>
              <Icon name={n.icon} size={18} />
              <span className="nav__text">{n.label}</span>
              {n.to === "/alerts" && openAlerts > 0 && <span className="nav__count">{openAlerts}</span>}
            </NavLink>
          ))}
        </nav>
        <button className="lever" onClick={toggleCollapse} title="Collapse rail">
          <span className="lever__switch" />
          <span className="lever__label">{collapsed ? "Expand" : "Collapse"}</span>
        </button>
      </aside>

      <header className={`topbar ${scrolled ? "is-scrolled" : ""}`}>
        <div className="topbar__mark"><Icon name="pulse" size={18} /></div>
        <Icon name="chevron" size={16} />
        <div className="topbar__head">
          <span className="topbar__crumb">{head.crumb}</span>
          <span className="topbar__title">{head.title}</span>
        </div>
        <span className="topbar__sub" style={{ marginLeft: 4 }}>· {head.subtitle}</span>

        <div className="ticker">
          <div className="ticker__cell">
            <span className="ticker__k">Live</span>
            <span className="ticker__v"><span className={`live-dot ${liveState.connected ? "" : "off"}`} />{liveState.connected ? "On" : "Off"}</span>
          </div>
          <div className="ticker__cell"><span className="ticker__k">Active</span><span className="ticker__v">{metrics?.active ?? "—"}</span></div>
          <div className="ticker__cell"><span className="ticker__k">In transit</span><span className="ticker__v" style={{ color: "var(--transit)" }}>{metrics?.pipeline?.find((p) => p.tone === "transit")?.count ?? "—"}</span></div>
          <div className="ticker__cell"><span className="ticker__k">Delayed</span><span className="ticker__v" style={{ color: "var(--delayed)" }}>{metrics?.delayed ?? "—"}</span></div>
          <div className="ticker__cell"><span className="ticker__k">On-time</span><span className="ticker__v" style={{ color: "var(--delivered)" }}>{metrics?.on_time_rate ?? "—"}%</span></div>
        </div>

        <div className="top-right">
          <button className="iconbtn" onClick={toggleTheme} title="Toggle theme"><Icon name={theme === "dark" ? "sun" : "moon"} size={17} /></button>
          <button className="iconbtn" onClick={doLogout} title="Sign out"><Icon name="logout" size={17} /></button>
        </div>
      </header>

      <main className="workbench" ref={mainRef}>{children}</main>
    </div>
  );
}
