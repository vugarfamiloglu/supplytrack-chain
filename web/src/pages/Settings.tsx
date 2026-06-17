import { useEffect, useState } from "react";
import { api } from "../api";
import type { SettingsView } from "../types";
import { Icon, PasswordInput, toast } from "../ui";

export function Settings() {
  const [view, setView] = useState<SettingsView | null>(null);
  const [webhook, setWebhook] = useState("");
  const [grace, setGrace] = useState(12);
  const [busy, setBusy] = useState(false);

  const load = () => api.settings().then((s) => { setView(s); setGrace(s.delay_grace_hours); }).catch(() => {});
  useEffect(() => { load(); }, []);

  const save = async () => {
    setBusy(true);
    try {
      const payload: { slack_webhook?: string; delay_grace_hours: number } = { delay_grace_hours: grace };
      if (webhook.trim()) payload.slack_webhook = webhook.trim();
      const next = await api.saveSettings(payload);
      setView(next);
      setWebhook("");
      toast.success("Settings saved");
    } catch (e) { toast.error((e as Error).message); } finally { setBusy(false); }
  };

  const test = async () => {
    try {
      const r = await api.testSlack();
      r.ok ? toast.success(`Slack responded ${r.status}`) : toast.warn(`Slack returned ${r.status}`);
    } catch (e) { toast.error((e as Error).message); }
  };

  return (
    <div className="wb-wide">
      <div className="page-head">
        <div><h1>Settings</h1><p>Alert routing & delay tolerance</p></div>
      </div>

      <div className="grid-cards">
        <div className="panel">
          <div className="panel__head"><h3>Delay alerting</h3><span className="sub"><Icon name="alert" size={13} /></span></div>
          <div className="panel__body">
            <div className="fgroup">
              <label className="flabel">Grace period before flagging a delay (hours)</label>
              <input className="field" type="number" min={0} value={grace} onChange={(e) => setGrace(+e.target.value)} />
              <p style={{ color: "var(--ink-soft)", fontSize: 12.5, margin: "8px 0 0" }}>A shipment is flagged delayed once it passes its ETA by this many hours and hasn't been delivered.</p>
            </div>
          </div>
        </div>

        <div className="panel">
          <div className="panel__head"><h3>Slack delay webhook</h3><span className="sub"><Icon name="link" size={13} /> AES-256-GCM vault</span></div>
          <div className="panel__body">
            <div className="fgroup">
              <label className="flabel">Incoming webhook URL</label>
              <PasswordInput value={webhook} onChange={setWebhook} placeholder={view?.slack_configured ? view.slack_masked : "https://hooks.slack.com/services/…"} />
              <p style={{ color: "var(--ink-soft)", fontSize: 12.5, margin: "8px 0 0" }}>
                {view?.slack_configured ? "A webhook is stored (encrypted at rest). Leave blank to keep it." : "Stored encrypted with the AES-256-GCM vault — never written in plaintext."}
              </p>
            </div>
            <div className="row">
              <button className="btn btn--ghost btn--sm" onClick={test} disabled={!view?.slack_configured}><Icon name="pulse" size={14} />Send test ping</button>
            </div>
          </div>
        </div>
      </div>

      <div className="row" style={{ marginTop: 18 }}>
        <div className="spacer" />
        <button className="btn btn--primary" disabled={busy} onClick={save}>{busy ? "Saving…" : "Save settings"}</button>
      </div>
    </div>
  );
}
