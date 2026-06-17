import { useEffect, useState } from "react";
import type { Alert, Metrics, TrackEvent } from "./types";

interface LiveState {
  connected: boolean;
  events: TrackEvent[];
  metrics: Metrics | null;
  rev: number;
  lastAlert: Alert | null;
}

type Listener = (s: LiveState) => void;

const FEED_CAP = 60;

class LiveStore {
  private state: LiveState = { connected: false, events: [], metrics: null, rev: 0, lastAlert: null };
  private listeners = new Set<Listener>();
  private es: EventSource | null = null;
  private alertHandlers = new Set<(a: Alert) => void>();

  connect() {
    if (this.es) return;
    const es = new EventSource("/events");
    this.es = es;
    es.addEventListener("hello", () => this.patch({ connected: true }));
    es.addEventListener("event", (e) => {
      const ev = JSON.parse((e as MessageEvent).data) as TrackEvent;
      this.patch({ events: [ev, ...this.state.events].slice(0, FEED_CAP) });
    });
    es.addEventListener("metrics", (e) => {
      this.patch({ metrics: JSON.parse((e as MessageEvent).data) as Metrics });
    });
    es.addEventListener("rev", () => this.patch({ rev: this.state.rev + 1 }));
    es.addEventListener("alert", (e) => {
      const a = JSON.parse((e as MessageEvent).data) as Alert;
      this.patch({ lastAlert: a });
      this.alertHandlers.forEach((h) => h(a));
    });
    es.onopen = () => this.patch({ connected: true });
    es.onerror = () => this.patch({ connected: false });
  }

  disconnect() {
    this.es?.close();
    this.es = null;
    this.patch({ connected: false });
  }

  onAlert(h: (a: Alert) => void) {
    this.alertHandlers.add(h);
    return () => { this.alertHandlers.delete(h); };
  }

  private patch(p: Partial<LiveState>) {
    this.state = { ...this.state, ...p };
    this.listeners.forEach((l) => l(this.state));
  }

  subscribe(l: Listener) {
    this.listeners.add(l);
    l(this.state);
    return () => { this.listeners.delete(l); };
  }

  get snapshot() {
    return this.state;
  }
}

export const live = new LiveStore();

export function useLive(): LiveState {
  const [s, setS] = useState<LiveState>(live.snapshot);
  useEffect(() => live.subscribe(setS), []);
  return s;
}
