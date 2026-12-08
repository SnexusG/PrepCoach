import { Fragment, useEffect, useRef, useState } from 'react';
import { Mic, Settings as SettingsIcon, Volume2, VolumeX } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useNavigate } from 'react-router-dom';
import { englishVoices } from '../tutor/speech';
import { useTutor, type TranscriptEntry } from '../tutor/TutorContext';

const ICON = { size: 14, strokeWidth: 1.5 } as const;

const ACTIONS: { label: string; cmd: string; title: string; href?: string }[] = [
  { label: 'Start session', cmd: '/prep-start', title: 'Status, then a warm-up drill or the first problem' },
  { label: 'Next problem', cmd: '/next', title: 'Serve the next problem' },
  { label: 'Review', cmd: '/next review', title: 'Review mode: serve the oldest due review' },
  { label: 'Hint', cmd: '/hint', title: 'Tiered hint: the cost is announced first' },
  { label: 'Submit', cmd: '/submit', title: 'Interviewer review and record the attempt' },
  { label: 'Drill', cmd: '/drill', href: '/drill', title: 'Open the drill page: quick questions on one of your weaknesses' },
  { label: 'End', cmd: '/end', title: 'Wrap up with takeaways' },
];

function Entry({ e }: { e: TranscriptEntry }) {
  if (e.role === 'activity') return <div className="t-activity">· {e.text}</div>;
  if (e.role === 'error') return <div className="t-error">{e.text}</div>;
  if (e.role === 'user') return <div className="t-msg user">{e.text}</div>;
  return (
    <div className={`t-msg bot ${e.streaming ? 'streaming' : ''}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm]}>{e.text || '…'}</ReactMarkdown>
      {e.interrupted && <span className="t-interrupted">(interrupted)</span>}
    </div>
  );
}

const FENCE = /```[^\n]*\n[\s\S]*?(?:```|$)/g;

/**
 * Voice mode with the chat collapsed: a one-line caption of what was heard (gone once the tutor answers), plus
 * anything in the latest reply that is shown rather than spoken (fenced code / tables) and the latest error.
 */
function VoiceView({ onExpand }: { onExpand: () => void }) {
  const t = useTutor();
  const entries = t.entries.filter((e) => (e.scope ?? null) === t.scope);
  const lastIdx = (pred: (e: TranscriptEntry) => boolean) => {
    for (let i = entries.length - 1; i >= 0; i--) if (pred(entries[i])) return i;
    return -1;
  };
  const iUser = lastIdx((e) => e.role === 'user');
  const iTutor = lastIdx((e) => e.role === 'tutor');
  const iError = lastIdx((e) => e.role === 'error');

  const caption = t.interim || (iUser > iTutor ? entries[iUser].text : '');
  const shown = iTutor >= 0 ? (entries[iTutor].text.match(FENCE) ?? []).join('\n\n') : '';

  return (
    <div className="t-voice">
      <div className={`t-caption ${caption ? 'on' : ''} ${t.interim ? 'live' : ''}`}>{caption || ' '}</div>
      {shown && (
        <div className="t-msg bot t-shown">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{shown}</ReactMarkdown>
        </div>
      )}
      {iError > iTutor && <div className="t-error">{entries[iError].text}</div>}
      <button className="t-expand" onClick={onExpand}>
        Transcript hidden while talking. Show chat
      </button>
    </div>
  );
}

function SttStatusLine() {
  const s = useTutor().sttStatus;
  if (!s) return <p className="muted small">Whisper: server offline — the browser's recognition will be used.</p>;
  if (s.state === 'ready') return <p className="muted small">Whisper ready: {s.model} on {s.device === 'cuda' ? 'your GPU' : 'the CPU'}.</p>;
  if (s.state === 'starting') return <p className="muted small">Whisper is loading its model…</p>;
  return (
    <p className="t-warn small" title={s.error ?? ''}>
      Whisper unavailable{s.state === 'disabled' ? ' (stt.engine is "browser" in prep.config.json)' : ' — run `npx prep stt-setup`'}; using the browser's
      recognition.
    </p>
  );
}

function Settings({ onClose }: { onClose: () => void }) {
  const t = useTutor();
  const [voices, setVoices] = useState(englishVoices);
  useEffect(() => {
    if (!t.synthesisSupported) return;
    const h = () => setVoices(englishVoices());
    speechSynthesis.addEventListener('voiceschanged', h);
    return () => speechSynthesis.removeEventListener('voiceschanged', h);
  }, [t.synthesisSupported]);

  // Natural (Kokoro) voice list + model state from the server.
  const [tts, setTts] = useState<{ state: string; error: string | null; voices: { id: string; label: string }[] } | null>(null);
  useEffect(() => {
    let stop = false;
    const poll = () =>
      fetch('/api/tts/status')
        .then((r) => r.json())
        .then((s) => {
          if (stop) return;
          setTts(s);
          if (s.state === 'loading') setTimeout(poll, 2000);
        })
        .catch(() => {});
    poll();
    return () => {
      stop = true;
    };
  }, []);

  const kokoro = t.settings.engine === 'kokoro';
  return (
    <div className="t-settings">
      <label>
        <input type="checkbox" checked={t.settings.voiceOut} onChange={(e) => t.updateSettings({ voiceOut: e.target.checked })} />
        Read replies aloud
      </label>
      <label>
        Engine
        <select value={t.settings.engine} onChange={(e) => t.updateSettings({ engine: e.target.value as 'kokoro' | 'browser' })}>
          <option value="kokoro">Natural — Kokoro (local neural voice)</option>
          <option value="browser">Browser built-in (instant, robotic)</option>
        </select>
      </label>
      {kokoro ? (
        <label>
          Voice
          <select value={t.settings.kokoroVoice} onChange={(e) => t.updateSettings({ kokoroVoice: e.target.value })}>
            {(tts?.voices ?? [{ id: 'am_michael', label: 'Michael (US, male)' }]).map((v) => (
              <option key={v.id} value={v.id}>
                {v.label}
              </option>
            ))}
          </select>
          {tts?.state === 'loading' && <span className="muted small">loading model…</span>}
          {tts?.state === 'error' && <span className="t-warn small" title={tts.error ?? ''}>model failed — using browser voice</span>}
        </label>
      ) : (
        <label>
          Voice
          <select value={t.settings.voiceURI ?? ''} onChange={(e) => t.updateSettings({ voiceURI: e.target.value || null })}>
            <option value="">Auto (best available)</option>
            {voices.map((v) => (
              <option key={v.voiceURI} value={v.voiceURI}>
                {v.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="t-settings-row">
        <button onClick={() => t.preview("Hi! Walk me through your approach, and tell me the time and space complexity before you start coding.")}>
          ▶ Preview voice
        </button>
      </div>
      <label>
        Speed {t.settings.rate.toFixed(2)}×
        <input type="range" min={0.8} max={1.5} step={0.05} value={t.settings.rate} onChange={(e) => t.updateSettings({ rate: +e.target.value })} />
      </label>
      <label>
        Recognition
        <select
          value={t.settings.sttEngine}
          onChange={(e) => t.updateSettings({ sttEngine: e.target.value as 'whisper' | 'browser' })}
          title="Applies the next time you turn the mic on"
        >
          <option value="whisper">Whisper (local, accurate)</option>
          <option value="browser">Browser built-in (Chrome/Edge)</option>
        </select>
      </label>
      {t.settings.sttEngine === 'whisper' && <SttStatusLine />}
      <label>
        <input type="checkbox" checked={t.settings.chatInVoice} onChange={(e) => t.updateSettings({ chatInVoice: e.target.checked })} />
        Show the chat while talking
      </label>
      <label title="Off: the mic stays on and listens hands-free. On: it turns off once your turn is sent — click the mic to talk again.">
        <input type="checkbox" checked={t.settings.micOffAfterTurn} onChange={(e) => t.updateSettings({ micOffAfterTurn: e.target.checked })} />
        Turn the mic off after each turn
      </label>
      <label title="Little chimes when you solve, earn a badge or level up">
        <input type="checkbox" checked={t.settings.rewardSounds} onChange={(e) => t.updateSettings({ rewardSounds: e.target.checked })} />
        Reward sounds
      </label>
      <label title="Confetti and animations on level-ups and rare badges">
        <input type="checkbox" checked={t.settings.rewardEffects} onChange={(e) => t.updateSettings({ rewardEffects: e.target.checked })} />
        Reward animations
      </label>
      <label title="How long you must pause before your turn is sent">
        Pause to send {(t.settings.pauseMs / 1000).toFixed(1)} s
        <input type="range" min={1000} max={4000} step={100} value={t.settings.pauseMs} onChange={(e) => t.updateSettings({ pauseMs: +e.target.value })} />
      </label>
      <div className="t-settings-row">
        <button
          onClick={() => {
            if (confirm('Start a fresh tutor conversation? The current transcript is cleared (your progress is not affected).')) {
              t.reset();
              onClose();
            }
          }}
        >
          New conversation
        </button>
        <span className="spacer" />
        <button onClick={onClose}>Done</button>
      </div>
      <p className="muted small">Tip: use headphones — the mic won’t pick up the tutor’s voice, so you can interrupt it cleanly.</p>
    </div>
  );
}

export default function TutorPanel() {
  const t = useTutor();
  const navigate = useNavigate();
  const [draft, setDraft] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const [showEarlier, setShowEarlier] = useState(false);

  // Esc silences the tutor mid-sentence (only while it is speaking, so Esc keeps working everywhere else).
  const { speaking, stopSpeaking } = t;
  useEffect(() => {
    if (!speaking) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && stopSpeaking();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [speaking, stopSpeaking]);
  const inScope = (e: TranscriptEntry) => (e.scope ?? null) === t.scope;
  const firstInScope = t.entries.findIndex(inScope);
  const earlierCount = firstInScope < 0 ? t.entries.length : firstInScope;
  const visible = showEarlier ? t.entries : t.entries.filter(inScope);
  useEffect(() => setShowEarlier(false), [t.scope]);

  const collapsed = t.listening && !t.settings.chatInVoice;
  const busy = t.state === 'thinking' || t.state === 'starting';
  // Typing dots: the tutor is working on a reply but no text has streamed in yet (and nothing of ours is still in flight).
  const last = t.entries[t.entries.length - 1];
  const typing = busy && !t.outbox.some((m) => !m.failed) && !(last?.role === 'tutor' && last.streaming && last.text);
  // Keep the newest message in view.
  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [t.entries, t.interim, t.outbox, typing]);
  const status = !t.connected
    ? 'offline'
    : t.speaking
      ? 'speaking'
      : busy
        ? 'thinking'
        : t.listening
          ? 'listening'
          : 'ready';

  const submitDraft = () => {
    if (!draft.trim()) return;
    t.send(draft);
    setDraft('');
  };

  return (
    <div className="tutor">
      <div className="t-head">
        <span className={`t-dot ${status}`} />
        <b>Tutor</b>
        <span className="muted small">{status}</span>
        <span className="spacer" />
        {t.speaking && <button className="small-btn" onClick={t.stopSpeaking} title="Stop the voice for this reply (Esc)">Stop voice</button>}
        <button
          className={`small-btn ${t.settings.voiceOut ? '' : 'muted-on'}`}
          onClick={() => t.updateSettings({ voiceOut: !t.settings.voiceOut })}
          title={t.settings.voiceOut ? 'Mute the tutor (replies stay in the chat)' : 'Unmute the tutor'}
          aria-pressed={!t.settings.voiceOut}
        >
          {t.settings.voiceOut ? <><Volume2 {...ICON} /> Mute</> : <><VolumeX {...ICON} /> Unmute</>}
        </button>
        {busy && <button className="small-btn" onClick={t.interrupt} title="Stop the tutor's current reply">Interrupt</button>}
        {t.listening && (
          <button
            className="small-btn"
            onClick={() => t.updateSettings({ chatInVoice: !t.settings.chatInVoice })}
            title={collapsed ? 'Show the full chat while talking' : 'Collapse the chat while talking'}
          >
            {collapsed ? 'Show chat' : 'Hide chat'}
          </button>
        )}
        <button className="small-btn" onClick={() => setShowSettings((s) => !s)} title="Voice settings" aria-label="Voice settings">
          <SettingsIcon {...ICON} />
        </button>
        <button
          className={`mic ${t.listening ? 'on' : ''}`}
          onClick={t.toggleMic}
          disabled={!t.recognitionSupported}
          title={t.recognitionSupported ? 'Hands-free: pause to send, talk over the tutor to interrupt' : 'Needs the local Whisper helper (npx prep stt-setup) or Chrome/Edge'}
        >
          <Mic {...ICON} />
          {t.listening ? `Listening${t.sttInUse === 'whisper' ? ' (Whisper)' : ''} · click to mute` : 'Start talking'}
        </button>
      </div>

      {showSettings && <Settings onClose={() => setShowSettings(false)} />}
      {t.micError && <div className="t-error">{t.micError}</div>}
      {t.voiceError && <div className="t-error">{t.voiceError}</div>}

      <div className={`t-scope ${t.scope ? 'problem' : ''}`} title="The chat shows the current problem's conversation">
        {t.scope ? (
          <>
            Chat for <b>{t.scopeTitle ?? t.scope}</b>
          </>
        ) : (
          <>Session chat · no problem started yet</>
        )}
        {!collapsed && earlierCount > 0 && (
          <button className="link-btn" onClick={() => setShowEarlier((v) => !v)}>
            {showEarlier ? 'hide earlier' : `show earlier (${earlierCount})`}
          </button>
        )}
      </div>

      {collapsed ? (
        <VoiceView onExpand={() => t.updateSettings({ chatInVoice: true })} />
      ) : (
      <div className="t-list" ref={listRef}>
        {t.entries.length === 0 && (
          <div className="t-empty">
            Click <b>Start talking</b> and say “let’s start a session”, or use the buttons below.
            {!t.recognitionSupported && <div>Voice input needs the local Whisper helper (`npx prep stt-setup`) or Chrome/Edge. You can still type.</div>}
          </div>
        )}
        {t.entries.length > 0 && visible.length === 0 && <div className="t-empty">No messages for this problem yet.</div>}
        {visible.map((e, i) => (
          <Fragment key={e.id}>
            {showEarlier && i === earlierCount && earlierCount > 0 && (
              <div className="t-divider">{t.scope ? `— ${t.scopeTitle ?? t.scope} —` : '— this session —'}</div>
            )}
            <Entry e={e} />
          </Fragment>
        ))}
        {t.outbox.map((m) =>
          m.failed ? (
            <div key={m.id} className="t-msg user t-failed">
              {m.text}
              <div className="t-send-status">
                Not sent ·{' '}
                <button className="link-btn" onClick={() => t.retry(m.id)}>
                  Retry
                </button>
              </div>
            </div>
          ) : (
            <div key={m.id} className="t-msg user t-sending" aria-busy="true">
              {m.text}
              <div className="t-send-status" role="status">
                <span className="t-spinner" aria-hidden="true" /> sending…
              </div>
            </div>
          ),
        )}
        {typing && (
          <div className="t-msg bot t-typing" role="status" aria-label="Tutor is typing">
            <span /><span /><span />
          </div>
        )}
        {t.interim && <div className="t-msg user interim">{t.interim}</div>}
      </div>
      )}

      <div className="t-actions">
        {ACTIONS.map((a) => (
          <button key={a.cmd} className="small-btn" title={a.title} onClick={() => (a.href ? navigate(a.href) : t.send(a.cmd))}>
            {a.label}
          </button>
        ))}
      </div>
      <form
        className="t-input"
        onSubmit={(e) => {
          e.preventDefault();
          submitDraft();
        }}
      >
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Type to the tutor" />
        <button type="submit" disabled={!draft.trim()}>Send</button>
      </form>
    </div>
  );
}
