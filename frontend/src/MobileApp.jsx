import React, { useState, useEffect, useRef, useCallback, createContext, useContext } from 'react';
import ReactMarkdown from 'react-markdown';

// --- Theme Definitions --------------------------------------------------------
const THEMES = {
  dark: {
    ACCENT:       '#0A84FF',
    BG_MAIN:      '#0D0D0F',
    BG_CARD:      '#1A1A1E',
    BG_INPUT:     '#252529',
    BORDER:       '#2A2A2E',
    TEXT_PRIMARY: '#F2F2F7',
    TEXT_MUTED:   '#8E8E93',
    DANGER:       '#FF453A',
    SUCCESS:      '#30D158',
    JOY:          '#BF5AF2',
    BUBBLE_USER:  '#0A84FF',
    BUBBLE_AI:    '#1A1A1E',
  },
  light: {
    ACCENT:       '#007AFF',
    BG_MAIN:      '#F2F2F7',
    BG_CARD:      '#FFFFFF',
    BG_INPUT:     '#E5E5EA',
    BORDER:       '#C6C6C8',
    TEXT_PRIMARY: '#000000',
    TEXT_MUTED:   '#6C6C70',
    DANGER:       '#FF3B30',
    SUCCESS:      '#34C759',
    JOY:          '#9966CC',
    BUBBLE_USER:  '#007AFF',
    BUBBLE_AI:    '#FFFFFF',
  },
};

// --- Theme Context ------------------------------------------------------------
const ThemeCtx = createContext(THEMES.dark);
const useT = () => useContext(ThemeCtx);

// --- Icon constants -----------------------------------------------------------
const ICON_MENU   = '\u2630';
const ICON_GEAR   = '\u2699';
const ICON_CLOSE  = '\u2715';
const ICON_STAR   = '\u2726';
const ICON_DOT    = '\u25CF';
const ICON_UP     = '\u2191';
const ICON_PERSON = '\uD83D\uDC64';
const ICON_SUN    = '\u2600';
const ICON_MOON   = '\u263D';

// --- Helpers ------------------------------------------------------------------
const expertColor = (name = '') => {
  const palette = ['#0A84FF','#30D158','#FF9F0A','#BF5AF2','#FF375F','#5E5CE6','#64D2FF'];
  let hash = 0;
  for (let c of name) hash = (hash * 31 + c.charCodeAt(0)) & 0xffffffff;
  return palette[Math.abs(hash) % palette.length];
};

const initials = (name = '') =>
  name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

const sanitizeToMarkdown = (text = '') =>
  text
    .replace(/<h1[^>]*>(.*?)<\/h1>/gi,  '**$1**\n')
    .replace(/<h2[^>]*>(.*?)<\/h2>/gi,  '**$1**\n')
    .replace(/<h3[^>]*>(.*?)<\/h3>/gi,  '**$1**\n')
    .replace(/<strong[^>]*>(.*?)<\/strong>/gi, '**$1**')
    .replace(/<b[^>]*>(.*?)<\/b>/gi,    '**$1**')
    .replace(/<em[^>]*>(.*?)<\/em>/gi,  '*$1*')
    .replace(/<i[^>]*>(.*?)<\/i>/gi,    '*$1*')
    .replace(/<code[^>]*>(.*?)<\/code>/gi, '`$1`')
    .replace(/<pre[^>]*>(.*?)<\/pre>/gis, '\n```\n$1\n```\n')
    .replace(/<li[^>]*>(.*?)<\/li>/gi,  '- $1\n')
    .replace(/<ul[^>]*>|<\/ul>|<ol[^>]*>|<\/ol>/gi, '')
    .replace(/<p[^>]*>(.*?)<\/p>/gi,    '$1\n\n')
    .replace(/<br\s*\/?>/gi,            '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'")
    .replace(/\n{3,}/g, '\n\n')
    .trim();

// --- Global CSS injection (re-runs on theme change) ---------------------------
const injectGlobalStyles = (T) => {
  const existing = document.getElementById('mobile-global-styles');
  if (existing) existing.remove();
  const style = document.createElement('style');
  style.id = 'mobile-global-styles';
  style.textContent = `
    @keyframes bounce {
      0%,80%,100% { transform: translateY(0); opacity:.4 }
      40%         { transform: translateY(-6px); opacity:1 }
    }
    @keyframes fadeSlideUp {
      from { opacity:0; transform:translateX(-50%) translateY(10px) }
      to   { opacity:1; transform:translateX(-50%) translateY(0) }
    }
    @keyframes fadeIn {
      from { opacity:0; transform:translateY(6px) }
      to   { opacity:1; transform:translateY(0) }
    }
    .msg-bubble { animation: fadeIn 0.2s ease; }
    textarea::placeholder { color: ${T.TEXT_MUTED}; }
    ::-webkit-scrollbar { display: none; }
    * { -webkit-tap-highlight-color: transparent; box-sizing: border-box; }
    .message-content p             { margin: 0 0 8px; line-height: 1.6; }
    .message-content p:last-child  { margin-bottom: 0; }
    .message-content pre           { background:${T.BG_INPUT}; border-radius:8px; padding:10px 12px; overflow-x:auto; font-size:12px; margin:6px 0; border:1px solid ${T.BORDER}; }
    .message-content code          { font-family:'SF Mono',monospace; font-size:12px; background:${T.BG_INPUT}; padding:1px 5px; border-radius:3px; }
    .message-content ul,
    .message-content ol            { padding-left:18px; margin:4px 0 8px; }
    .message-content li            { margin-bottom:3px; line-height:1.55; }
    .message-content h1            { font-size:15px; font-weight:700; margin:6px 0 4px; }
    .message-content h2            { font-size:14px; font-weight:700; margin:4px 0 3px; }
    .message-content h3            { font-size:13px; font-weight:600; margin:4px 0 2px; }
    .message-content strong        { font-weight:700; }
    .message-content.user-msg      { color:#fff; }
  `;
  document.head.appendChild(style);
};

// --- Avatar -------------------------------------------------------------------
function Avatar({ name, size = 36, joy = false }) {
  const T = useT();
  const color = joy ? T.JOY : expertColor(name);
  return (
    <div style={{
      width: size, height: size, borderRadius: '50%',
      backgroundColor: color + '22',
      border: `1.5px solid ${color}55`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: size * 0.35, fontWeight: '700',
      color, flexShrink: 0,
    }}>
      {joy ? ICON_STAR : initials(name)}
    </div>
  );
}

// --- ModelBadge ---------------------------------------------------------------
function ModelBadge({ model }) {
  const T = useT();
  if (!model) return null;
  return (
    <span style={{
      fontSize: '10px', fontWeight: '600', letterSpacing: '0.04em',
      color: T.TEXT_MUTED, backgroundColor: T.BG_INPUT,
      border: `1px solid ${T.BORDER}`, borderRadius: '4px',
      padding: '2px 6px', marginLeft: '8px',
    }}>
      {model}
    </span>
  );
}

// --- TypingIndicator ----------------------------------------------------------
function TypingIndicator() {
  const T = useT();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '4px 0 8px' }}>
      <div style={{
        display: 'flex', gap: '4px', alignItems: 'center',
        padding: '10px 14px',
        backgroundColor: T.BG_CARD, border: `1px solid ${T.BORDER}`,
        borderRadius: '20px 20px 20px 6px',
      }}>
        {[0, 1, 2].map(i => (
          <span key={i} style={{
            width: 7, height: 7, borderRadius: '50%',
            backgroundColor: T.TEXT_MUTED,
            display: 'inline-block',
            animation: `bounce 1.2s ease-in-out ${i * 0.2}s infinite`,
          }} />
        ))}
      </div>
      <span style={{ color: T.TEXT_MUTED, fontSize: '13px' }}>Thinking...</span>
    </div>
  );
}

// --- Toast --------------------------------------------------------------------
function Toast({ message, type = 'error', onDone }) {
  const T = useT();
  useEffect(() => {
    const t = setTimeout(onDone, 3000);
    return () => clearTimeout(t);
  }, [onDone]);
  const bg = type === 'error' ? T.DANGER : T.SUCCESS;
  return (
    <div style={{
      position: 'fixed', bottom: '100px', left: '50%',
      transform: 'translateX(-50%)',
      backgroundColor: bg, color: '#fff',
      padding: '10px 20px', borderRadius: '20px',
      fontSize: '14px', fontWeight: '600',
      zIndex: 9999, boxShadow: `0 4px 20px ${bg}55`,
      animation: 'fadeSlideUp 0.25s ease',
      whiteSpace: 'nowrap',
    }}>
      {message}
    </div>
  );
}

// --- EmptyState ---------------------------------------------------------------
function EmptyState({ expert, joy, onTip }) {
  const T = useT();
  const name  = joy ? 'Joy' : expert?.name;
  const color = joy ? T.JOY : expertColor(name || '');
  const tips  = joy
    ? ['Summarize my conversations', 'What have I discussed with my experts?', 'Give me an overview of all my projects']
    : ['What are you an expert in?', `Help me get started with ${expert?.domain || 'this topic'}`, 'What should I know first?'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', padding: '40px 24px', textAlign: 'center' }}>
      <Avatar name={name} size={64} joy={joy} />
      <h2 style={{ color: T.TEXT_PRIMARY, fontSize: '20px', fontWeight: '700', marginTop: '16px', marginBottom: '4px' }}>{name}</h2>
      <p style={{ color: T.TEXT_MUTED, fontSize: '14px', marginBottom: '32px', lineHeight: '1.5' }}>
        {joy ? 'Your executive assistant across all experts.' : expert?.domain}
      </p>
      <p style={{ color: T.TEXT_MUTED, fontSize: '12px', marginBottom: '12px', letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: '600' }}>Try asking</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', width: '100%' }}>
        {tips.map((tip, i) => (
          <div key={i} onClick={() => onTip && onTip(tip)} style={{
            padding: '12px 16px', backgroundColor: T.BG_CARD,
            border: `1px solid ${color}33`,
            borderRadius: '12px', color: T.TEXT_PRIMARY,
            fontSize: '14px', cursor: 'pointer', textAlign: 'left',
          }}>
            {tip}
          </div>
        ))}
      </div>
    </div>
  );
}

// --- Main Component -----------------------------------------------------------
function MobileApp() {
  const [themeName,      setThemeName]      = useState(() => localStorage.getItem('mobile-theme') || 'dark');
  const T = THEMES[themeName];

  const [experts,        setExperts]        = useState([]);
  const [selectedExpert, setSelectedExpert] = useState(null);
  const [messages,       setMessages]       = useState([]);
  const [input,          setInput]          = useState('');
  const [loading,        setLoading]        = useState(false);
  const [joyActive,      setJoyActive]      = useState(false);
  const [showLeft,       setShowLeft]       = useState(false);
  const [showRight,      setShowRight]      = useState(false);
  const [toast,          setToast]          = useState(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const messagesEndRef = useRef(null);
  const textareaRef    = useRef(null);

  const toggleTheme = () => {
    const next = themeName === 'dark' ? 'light' : 'dark';
    setThemeName(next);
    localStorage.setItem('mobile-theme', next);
  };

  // Re-inject CSS whenever theme changes
  useEffect(() => {
    injectGlobalStyles(T);
    document.body.style.cssText = `margin:0;padding:0;background:${T.BG_MAIN};overflow:hidden`;
  }, [themeName]);

  useEffect(() => { fetchExperts(); }, []);

  useEffect(() => {
    if (selectedExpert && !joyActive) fetchHistory(selectedExpert.id);
  }, [selectedExpert, joyActive]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 120) + 'px';
  }, [input]);

  // -- API -------------------------------------------------------------------
  const fetchExperts = async () => {
    try {
      const res  = await fetch('/api/experts/');
      const data = await res.json();
      setExperts(data);
    } catch { showToast('Could not load experts.', 'error'); }
  };

  const fetchHistory = async (id) => {
    setLoadingHistory(true);
    try {
      const res  = await fetch(`/api/chat/history/${id}`);
      const data = await res.json();
      setMessages(data.history || []);
    } catch { showToast('Could not load history.', 'error'); }
    finally { setLoadingHistory(false); }
  };

  const clearConversation = async () => {
    if (!selectedExpert) return;
    if (!window.confirm('Clear all conversation history?')) return;
    try {
      await fetch(`/api/chat/history/${selectedExpert.id}`, { method: 'DELETE' });
      setMessages([]);
      setShowRight(false);
      showToast('Conversation cleared.', 'success');
    } catch { showToast('Failed to clear history.', 'error'); }
  };

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || loading || (!selectedExpert && !joyActive)) return;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: text, timestamp: new Date().toISOString() }]);
    setLoading(true);
    try {
      const endpoint = joyActive ? '/api/joy/chat' : '/api/chat/';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expert_id: selectedExpert?.id, message: text }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (data.response) {
        setMessages(prev => [...prev, { role: 'assistant', content: data.response, timestamp: new Date().toISOString() }]);
      }
    } catch (err) {
      setMessages(prev => [...prev, { role: 'assistant', content: `**Failed to connect.** Please try again.\n\n_${err.message}_`, timestamp: new Date().toISOString() }]);
      showToast('Connection error.', 'error');
    } finally { setLoading(false); }
  }, [input, loading, selectedExpert, joyActive]);

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  const showToast = (message, type = 'error') => setToast({ message, type });

  const selectExpert = (expert) => {
    setSelectedExpert(expert);
    setJoyActive(false);
    setShowLeft(false);
    setMessages([]);
  };

  const selectJoy = () => {
    setJoyActive(true);
    setSelectedExpert(null);
    setShowLeft(false);
    setMessages([]);
  };

  const headerName  = joyActive ? `${ICON_STAR} Joy` : (selectedExpert?.name || 'AI Expert');
  const headerSub   = joyActive ? 'Executive Assistant' : (selectedExpert?.domain || 'Select an expert to begin');
  const headerColor = joyActive ? T.JOY : (selectedExpert ? expertColor(selectedExpert.name) : T.TEXT_MUTED);
  const canSend     = input.trim().length > 0 && !loading && (!!selectedExpert || joyActive);
  const showEmpty   = messages.length === 0 && !loadingHistory && (selectedExpert || joyActive);

  return (
    <ThemeCtx.Provider value={T}>
      <div style={{ display: 'flex', flexDirection: 'column', height: '100dvh', width: '100vw', backgroundColor: T.BG_MAIN, position: 'fixed', top: 0, left: 0, overflow: 'hidden', fontFamily: "'SF Pro Text', -apple-system, BlinkMacSystemFont, sans-serif" }}>

        {/* Overlay */}
        {(showLeft || showRight) && (
          <div style={{ position: 'fixed', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1500, backdropFilter: 'blur(4px)' }}
            onClick={() => { setShowLeft(false); setShowRight(false); }} />
        )}

        {/* Toast */}
        {toast && <Toast message={toast.message} type={toast.type} onDone={() => setToast(null)} />}

        {/* -- Header -- */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '52px 16px 14px', backgroundColor: T.BG_CARD + 'EE', borderBottom: `1px solid ${T.BORDER}`, backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)', zIndex: 10 }}>
          <button style={{ background: 'none', border: 'none', color: T.ACCENT, fontSize: '15px', fontWeight: '600', padding: '6px 4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }} onClick={() => setShowLeft(true)}>
            {ICON_MENU} Experts
          </button>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px' }}>
            <span style={{ color: headerColor, fontWeight: '700', fontSize: '16px' }}>{headerName}</span>
            <span style={{ color: T.TEXT_MUTED, fontSize: '11px' }}>{headerSub}</span>
            {/* Theme toggle pill — centered, easy to tap */}
            <button
              onClick={toggleTheme}
              style={{
                marginTop: '2px',
                background: T.BG_INPUT,
                border: `1px solid ${T.BORDER}`,
                borderRadius: '20px',
                padding: '3px 12px',
                cursor: 'pointer',
                fontSize: '13px',
                color: T.TEXT_MUTED,
                display: 'flex', alignItems: 'center', gap: '5px',
                fontWeight: '500',
              }}
            >
              {themeName === 'dark' ? `${ICON_SUN} Light` : `${ICON_MOON} Dark`}
            </button>
          </div>
          <button style={{ background: 'none', border: 'none', color: T.ACCENT, fontSize: '15px', fontWeight: '600', padding: '6px 4px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '5px' }} onClick={() => setShowRight(true)}>
            Context {ICON_GEAR}
          </button>
        </div>

        {/* -- LEFT DRAWER: Experts -- */}
        <div style={{ position: 'fixed', top: 0, bottom: 0, width: '300px', backgroundColor: T.BG_CARD, zIndex: 2000, transition: 'transform 0.3s cubic-bezier(0.4,0,0.2,1)', transform: showLeft ? 'translateX(0)' : 'translateX(-100%)', left: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', boxShadow: showLeft ? '0 0 40px rgba(0,0,0,0.4)' : 'none' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '56px 20px 16px', borderBottom: `1px solid ${T.BORDER}` }}>
            <h2 style={{ color: T.TEXT_PRIMARY, fontWeight: '700', fontSize: '20px', margin: 0 }}>Experts</h2>
            <button style={{ background: T.BG_INPUT, border: 'none', color: T.TEXT_MUTED, width: '30px', height: '30px', borderRadius: '50%', fontSize: '16px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={() => setShowLeft(false)}>{ICON_CLOSE}</button>
          </div>

          {/* Joy row */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '14px 20px', borderBottom: `1px solid ${T.BORDER}`, cursor: 'pointer', backgroundColor: joyActive ? T.ACCENT + '15' : 'transparent' }} onClick={selectJoy}>
            <Avatar name="Joy" size={40} joy />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ color: T.TEXT_PRIMARY, fontWeight: '600', fontSize: '15px' }}>{ICON_STAR} Joy</div>
              <div style={{ color: T.TEXT_MUTED, fontSize: '12px', marginTop: '2px' }}>Executive Assistant</div>
            </div>
            {joyActive && <span style={{ color: T.ACCENT, fontSize: '18px' }}>{ICON_DOT}</span>}
          </div>

          {/* Expert rows */}
          {experts.length === 0 && (
            <div style={{ padding: '20px', color: T.TEXT_MUTED, fontSize: '14px', textAlign: 'center' }}>No experts yet.</div>
          )}
          {experts.map(e => (
            <div key={e.id}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px', padding: '14px 20px', borderBottom: `1px solid ${T.BORDER}`, cursor: 'pointer', backgroundColor: selectedExpert?.id === e.id ? T.ACCENT + '15' : 'transparent' }} onClick={() => selectExpert(e)}>
                <Avatar name={e.name} size={40} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ color: T.TEXT_PRIMARY, fontWeight: '600', fontSize: '15px', display: 'flex', alignItems: 'center' }}>
                    {e.name}<ModelBadge model={e.model} />
                  </div>
                  <div style={{ color: T.TEXT_MUTED, fontSize: '12px', marginTop: '2px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{e.domain}</div>
                </div>
                {selectedExpert?.id === e.id && <span style={{ color: expertColor(e.name), fontSize: '18px' }}>{ICON_DOT}</span>}
              </div>
              {selectedExpert?.id === e.id && (
                <div style={{ padding: '8px 16px 12px', borderBottom: `1px solid ${T.BORDER}` }}>
                  <button onClick={ev => { ev.stopPropagation(); clearConversation(); setShowLeft(false); }}
                    style={{ width: '100%', padding: '9px', backgroundColor: T.DANGER + '18', color: T.DANGER, border: `1px solid ${T.DANGER}44`, borderRadius: '8px', fontSize: '13px', fontWeight: '600', cursor: 'pointer' }}>
                    {ICON_CLOSE} Clear Chat
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* -- RIGHT DRAWER: Context -- */}
        <div style={{ position: 'fixed', top: 0, bottom: 0, width: '300px', backgroundColor: T.BG_CARD, zIndex: 2000, transition: 'transform 0.3s cubic-bezier(0.4,0,0.2,1)', transform: showRight ? 'translateX(0)' : 'translateX(100%)', right: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', boxShadow: showRight ? '0 0 40px rgba(0,0,0,0.4)' : 'none' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '56px 20px 16px', borderBottom: `1px solid ${T.BORDER}` }}>
            <h2 style={{ color: T.TEXT_PRIMARY, fontWeight: '700', fontSize: '20px', margin: 0 }}>Context</h2>
            <button style={{ background: T.BG_INPUT, border: 'none', color: T.TEXT_MUTED, width: '30px', height: '30px', borderRadius: '50%', fontSize: '16px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }} onClick={() => setShowRight(false)}>{ICON_CLOSE}</button>
          </div>
          <div style={{ padding: '20px', flex: 1 }}>
            {selectedExpert ? (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '20px' }}>
                  <Avatar name={selectedExpert.name} size={48} />
                  <div>
                    <div style={{ color: T.TEXT_PRIMARY, fontWeight: '700', fontSize: '16px' }}>{selectedExpert.name}</div>
                    <div style={{ color: T.TEXT_MUTED, fontSize: '13px' }}>{selectedExpert.domain}</div>
                    <ModelBadge model={selectedExpert.model} />
                  </div>
                </div>
                <p style={{ color: T.TEXT_MUTED, fontSize: '11px', letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: '600', marginBottom: '8px' }}>Instructions</p>
                <p style={{ color: T.TEXT_PRIMARY, fontSize: '13px', lineHeight: '1.6', backgroundColor: T.BG_INPUT, padding: '12px', borderRadius: '10px', border: `1px solid ${T.BORDER}` }}>
                  {selectedExpert.instructions || 'No custom instructions set.'}
                </p>
                <p style={{ color: T.TEXT_MUTED, fontSize: '12px', marginTop: '16px' }}>{messages.length} message{messages.length !== 1 ? 's' : ''} in history</p>
                <button
                  style={{ marginTop: '20px', width: '100%', padding: '13px', backgroundColor: T.DANGER + '22', color: T.DANGER, border: `1px solid ${T.DANGER}44`, borderRadius: '10px', fontSize: '15px', fontWeight: '600', cursor: 'pointer' }}
                  onClick={clearConversation}>
                  {ICON_CLOSE} Clear Conversation
                </button>
              </>
            ) : joyActive ? (
              <div style={{ color: T.TEXT_MUTED, fontSize: '14px', lineHeight: '1.6' }}>
                <Avatar name="Joy" size={48} joy />
                <p style={{ marginTop: '16px', color: T.TEXT_PRIMARY, fontWeight: '600' }}>{ICON_STAR} Joy</p>
                <p>Joy has visibility into all your expert conversations and can summarize, compare, and help you across all domains.</p>
                {messages.length > 0 && (
                  <button onClick={() => { setMessages([]); setShowRight(false); showToast('Joy chat cleared.', 'success'); }}
                    style={{ marginTop: '16px', width: '100%', padding: '12px', backgroundColor: T.DANGER + '18', color: T.DANGER, border: `1px solid ${T.DANGER}44`, borderRadius: '10px', fontSize: '15px', fontWeight: '600', cursor: 'pointer' }}>
                    {ICON_CLOSE} Clear Joy Chat
                  </button>
                )}
              </div>
            ) : (
              <p style={{ color: T.TEXT_MUTED, fontSize: '14px' }}>Select an expert to see context.</p>
            )}
          </div>
        </div>

        {/* -- Chat Area -- */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '16px', scrollbarWidth: 'none' }}>
          {loadingHistory && (
            <div style={{ textAlign: 'center', color: T.TEXT_MUTED, fontSize: '13px', padding: '20px' }}>Loading history...</div>
          )}

          {showEmpty && <EmptyState expert={selectedExpert} joy={joyActive} onTip={tip => setInput(tip)} />}

          {messages.map((m, i) => (
            <div key={i} className="msg-bubble" style={{ display: 'flex', gap: '10px', marginBottom: '16px', width: '100%', flexDirection: m.role === 'user' ? 'row-reverse' : 'row', alignItems: 'flex-end' }}>
              {m.role === 'assistant' && <Avatar name={joyActive ? 'Joy' : selectedExpert?.name} joy={joyActive} />}
              <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
                <div style={{
                  maxWidth: '100%', padding: '11px 15px',
                  borderRadius: m.role === 'user' ? '20px 20px 6px 20px' : '20px 20px 20px 6px',
                  fontSize: '15px', lineHeight: '1.55',
                  color: m.role === 'user' ? '#FFFFFF' : T.TEXT_PRIMARY,
                  backgroundColor: m.role === 'user' ? T.BUBBLE_USER : T.BUBBLE_AI,
                  border: m.role === 'user' ? 'none' : `1px solid ${T.BORDER}`,
                  boxShadow: m.role === 'user' ? `0 2px 12px ${T.ACCENT}33` : 'none',
                  wordBreak: 'break-word', overflowWrap: 'break-word',
                }}>
                  <ReactMarkdown className={`message-content${m.role === 'user' ? ' user-msg' : ''}`}>
                    {sanitizeToMarkdown(m.content)}
                  </ReactMarkdown>
                </div>
                {m.timestamp && (
                  <div style={{ fontSize: '10px', color: T.TEXT_MUTED, marginTop: '4px', textAlign: m.role === 'user' ? 'right' : 'left' }}>
                    {new Date(m.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </div>
                )}
              </div>
              {m.role === 'user' && (
                <div style={{ width: 36, height: 36, borderRadius: '50%', backgroundColor: T.ACCENT + '22', border: `1.5px solid ${T.ACCENT}55`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '14px', flexShrink: 0 }}>
                  {ICON_PERSON}
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div style={{ display: 'flex', gap: '10px', marginBottom: '16px', alignItems: 'flex-end' }}>
              <Avatar name={joyActive ? 'Joy' : selectedExpert?.name} joy={joyActive} />
              <TypingIndicator />
            </div>
          )}

          <div ref={messagesEndRef} style={{ height: 8 }} />
        </div>

        {/* -- Footer -- */}
        <div style={{ display: 'flex', alignItems: 'flex-end', gap: '10px', padding: '10px 12px', paddingBottom: 'calc(10px + env(safe-area-inset-bottom))', backgroundColor: T.BG_CARD + 'EE', borderTop: `1px solid ${T.BORDER}`, backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)' }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <textarea
              ref={textareaRef}
              style={{ display: 'block', width: '100%', boxSizing: 'border-box', backgroundColor: T.BG_INPUT, border: `1px solid ${T.BORDER}`, borderRadius: '22px', padding: '11px 16px', color: T.TEXT_PRIMARY, fontSize: '15px', outline: 'none', resize: 'none', maxHeight: '120px', overflowY: 'auto', lineHeight: '1.4', fontFamily: 'inherit', transition: 'border-color 0.2s' }}
              placeholder={selectedExpert || joyActive ? 'Message...' : 'Select an expert first...'}
              value={input}
              rows={1}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              disabled={!selectedExpert && !joyActive}
            />
          </div>
          <button
            style={{ width: '42px', height: '42px', flexShrink: 0, borderRadius: '50%', border: 'none', backgroundColor: canSend ? T.ACCENT : T.BG_INPUT, color: canSend ? '#fff' : T.TEXT_MUTED, fontSize: '20px', cursor: canSend ? 'pointer' : 'default', transition: 'background-color 0.2s', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            onClick={sendMessage}
            disabled={!canSend}
          >
            {ICON_UP}
          </button>
        </div>

      </div>
    </ThemeCtx.Provider>
  );
}

export default MobileApp;
