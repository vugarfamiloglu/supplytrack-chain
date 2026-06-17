import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import type { LogLine } from "../types";

export function Logs() {
  const [lines, setLines] = useState<LogLine[]>([]);
  const lastId = useRef(0);
  const termRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  useEffect(() => {
    let alive = true;
    const poll = async () => {
      try {
        const batch = await api.logs(lastId.current);
        if (!alive || batch.length === 0) return;
        // server returns newest-first; reverse to append oldest→newest
        const ordered = [...batch].reverse();
        lastId.current = Math.max(lastId.current, ...batch.map((b) => b.id));
        setLines((prev) => [...prev, ...ordered].slice(-400));
      } catch { /* ignore */ }
    };
    poll();
    const t = setInterval(poll, 1500);
    return () => { alive = false; clearInterval(t); };
  }, []);

  useEffect(() => {
    const el = termRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [lines]);

  const onScroll = () => {
    const el = termRef.current;
    if (!el) return;
    stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
  };

  const ts = (ms: number) => new Date(ms).toLocaleTimeString(undefined, { hour12: false });

  return (
    <div className="wb-wide">
      <div className="page-head">
        <div><h1>Activity log</h1><p>Live control-room event stream</p></div>
        <span className="badge badge--delivered"><span className="dot" />{lines.length} lines</span>
      </div>
      <div className="logterm" ref={termRef} onScroll={onScroll}>
        {lines.length === 0 && <div className="logline"><span className="lm" style={{ color: "#5b6b82" }}>Waiting for activity…</span></div>}
        {lines.map((l) => (
          <div key={l.id} className={`logline lv-${l.level}`}>
            <span className="lt">{ts(l.ts)}</span>
            <span className="ls">[{l.scope}]</span>
            <span className="lm">{l.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
