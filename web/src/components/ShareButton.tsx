import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Share2 } from 'lucide-react';
import { shareApi, type ShareStatus } from '../api';
import { usePolling } from '../usePolling';

/**
 * Nav bar button: share a view-only link with someone on the same Wi-Fi. They see the Dashboard, History and
 * Trophies; the share port refuses everything else (the tutor, the code runner, anything that changes data).
 */
export default function ShareButton() {
  const { data, refresh } = usePolling(shareApi.status, 10000);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<ShareStatus | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const s = status ?? data ?? null;

  useEffect(() => setStatus(null), [data]);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => wrap.current && !wrap.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const toggle = async (on: boolean) => {
    setBusy(true);
    setStatus(s && { ...s, preparing: on, error: null });
    try {
      setStatus(await shareApi.set(on));
    } catch (e) {
      setStatus(s && { ...s, preparing: false, error: (e as Error).message });
    } finally {
      setBusy(false);
      refresh();
    }
  };
  const copy = (link: string) => {
    void navigator.clipboard?.writeText(link).then(() => {
      setCopied(link);
      setTimeout(() => setCopied(null), 1500);
    });
  };

  return (
    <div className="share" ref={wrap}>
      <button className={`small-btn share-btn ${s?.on ? 'on' : ''}`} onClick={() => setOpen((o) => !o)} aria-expanded={open} title="Share a view-only link on your Wi-Fi">
        <Share2 size={14} strokeWidth={1.5} /> {s?.on ? 'Sharing' : 'Share'}
      </button>
      {open && (
        <div className="share-pop" role="dialog" aria-label="Share a view-only link">
          <b>View-only link</b>
          <p className="muted small">
            Someone on the same Wi-Fi can see your Dashboard, History and Trophies. They can't talk to the tutor, run code or
            change anything.
          </p>
          {s?.preparing || (busy && !s?.on) ? (
            <p className="small">Preparing the pages… this takes about 20 seconds.</p>
          ) : s?.on ? (
            <>
              {s.links.length === 0 && <p className="t-warn small">No local network found: connect to Wi-Fi or Ethernet first.</p>}
              {s.links.map((l) => (
                <div className="share-link" key={l}>
                  <code>{l}</code>
                  <button className="small-btn" onClick={() => copy(l)} title="Copy the link">
                    {copied === l ? <Check size={14} strokeWidth={1.5} /> : <Copy size={14} strokeWidth={1.5} />}
                    {copied === l ? 'Copied' : 'Copy'}
                  </button>
                </div>
              ))}
              <p className="muted small">
                If Windows asks whether Node.js may use the network, allow it on private networks, or the link won't open.
                Stopping makes the link stop working.
              </p>
              <button className="small-btn" onClick={() => toggle(false)} disabled={busy}>
                Stop sharing
              </button>
            </>
          ) : (
            <button className="share-start" onClick={() => toggle(true)} disabled={busy || !s}>
              Start sharing
            </button>
          )}
          {s?.error && <p className="t-warn small share-error">{s.error}</p>}
        </div>
      )}
    </div>
  );
}
