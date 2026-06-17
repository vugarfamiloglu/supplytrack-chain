import { useEffect, useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { api } from "./api";
import { AppShell } from "./AppShell";
import { live } from "./live";
import { Icon, UIHost } from "./ui";
import { Login } from "./pages/Login";
import { Dashboard } from "./pages/Dashboard";
import { Shipments } from "./pages/Shipments";
import { Suppliers } from "./pages/Suppliers";
import { Products } from "./pages/Products";
import { Alerts } from "./pages/Alerts";
import { Logs } from "./pages/Logs";
import { Settings } from "./pages/Settings";

export default function App() {
  const [authed, setAuthed] = useState<boolean | null>(null);

  useEffect(() => {
    api.session().then((s) => setAuthed(s.authed)).catch(() => setAuthed(false));
  }, []);

  useEffect(() => {
    if (authed) live.connect();
    else live.disconnect();
  }, [authed]);

  if (authed === null) {
    return (
      <div className="login">
        <div className="login__card" style={{ display: "grid", placeItems: "center", gap: 12 }}>
          <div className="brand__mark"><Icon name="shipment" size={20} /></div>
          <div className="mono" style={{ color: "var(--ink-faint)", fontSize: 12 }}>Connecting to control room…</div>
        </div>
      </div>
    );
  }

  if (!authed) {
    return (
      <>
        <Login onAuthed={() => setAuthed(true)} />
        <UIHost />
      </>
    );
  }

  return (
    <BrowserRouter>
      <AppShell onLogout={() => setAuthed(false)}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/shipments" element={<Shipments />} />
          <Route path="/suppliers" element={<Suppliers />} />
          <Route path="/products" element={<Products />} />
          <Route path="/alerts" element={<Alerts />} />
          <Route path="/logs" element={<Logs />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </AppShell>
      <UIHost />
    </BrowserRouter>
  );
}
