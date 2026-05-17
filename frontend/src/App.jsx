import React, { useState, useEffect, useRef, memo, useMemo, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism';

// Theme context   makes C available to ALL components without prop drilling
const ThemeContext = React.createContext({});
const useC = () => React.useContext(ThemeContext);

// --- Design Tokens ------------------------------------------------------------
const themes = {
  dark: {
    bg0: '#080C14',
    bg1: '#0D1117',
    bg2: '#111827',
    bg3: '#1A2233',

    border: '#1E2D40',
    borderHi: '#2A3F55',

    teal: '#00C9A7',
    tealDim: '#00C9A722',
    tealGlow: '#00C9A755',

    blue: '#3B82F6',
    blueDim: '#3B82F622',

    red: '#EF4444',
    redDim: '#EF444420',

    amber: '#F59E0B',

    text0: '#F1F5F9',
    text1: '#94A3B8',
    text2: '#475569',

    joy: '#A78BFA',
    joyDim: '#A78BFA22',
  },

  light: {
    bg0: '#F3F6FB',
    bg1: '#FFFFFF',
    bg2: '#FFFFFF',
    bg3: '#EEF2F7',

    border: '#D7E0EA',
    borderHi: '#B9C7D6',

    teal: '#00A388',
    tealDim: '#00A38818',
    tealGlow: '#00A38833',

    blue: '#2563EB',
    blueDim: '#2563EB18',

    red: '#DC2626',
    redDim: '#DC262620',

    amber: '#D97706',

    text0: '#0F172A',
    text1: '#475569',
    text2: '#94A3B8',

    joy: '#7C3AED',
    joyDim: '#7C3AED18',
  }
};

// --- Icon constants (Unicode escapes   safe in all terminals/editors) ---------
const IC = {
  plus:    '\u002B',   // +
  close:   '\u2715',   // ?
  trash:   '\u2715',   // ? (delete)
  edit:    '\u270E',   // ?
  save:    '\u2713',   // ?
  send:    '\u2191',   // ?
  url:     '\u{1F517}', // ??
  star:    '\u2726',   // ?  Joy
  dot:     '\u25CF',   // ?
  clear:   '\u21BA',   // ?
  model:   '\u2699',   // ?
  prompt:  '\u2630',   // ?
  sun:     '\u2600',   // ?  light mode
  moon:    '\u263D',   // ?  dark mode
  attach:  '\u{1F4CE}', // paperclip
};

// --- Ollama Model Catalog (curated popular models) ---------------------------
const OLLAMA_CATALOG = [
  // General purpose
  { name: 'llama3.2',          size: '2.0 GB', desc: 'Meta   Fast, great for general tasks' },
  { name: 'llama3.2:1b',       size: '1.3 GB', desc: 'Meta   Ultra-fast, lightweight' },
  { name: 'llama3.1:8b',       size: '4.7 GB', desc: 'Meta   Balanced speed and quality' },
  { name: 'llama3.1:70b',      size: '40 GB',  desc: 'Meta   High quality, needs GPU' },
  { name: 'llama3.3:70b',      size: '43 GB',  desc: 'Meta   Latest flagship model' },
  { name: 'mistral',           size: '4.1 GB', desc: 'Mistral AI   Efficient and accurate' },
  { name: 'mistral-nemo',      size: '7.1 GB', desc: 'Mistral AI   Strong multilingual support' },
  { name: 'mixtral:8x7b',      size: '26 GB',  desc: 'Mistral AI   Mixture of experts' },
  { name: 'phi4',              size: '9.1 GB', desc: 'Microsoft   Strong reasoning' },
  { name: 'phi3',              size: '2.3 GB', desc: 'Microsoft   Small but capable' },
  { name: 'phi3.5',            size: '2.2 GB', desc: 'Microsoft   Improved phi3' },
  { name: 'gemma2',            size: '5.5 GB', desc: 'Google   Strong and efficient' },
  { name: 'gemma2:2b',         size: '1.6 GB', desc: 'Google   Tiny and fast' },
  { name: 'gemma2:27b',        size: '16 GB',  desc: 'Google   High quality' },
  { name: 'gemma4:e2b',        size: '2.0 GB', desc: 'Google   Edge 2B optimized' },
  { name: 'gemma4:e4b',        size: '4.0 GB', desc: 'Google   Edge 4B optimized' },
  { name: 'qwen2.5',           size: '4.7 GB', desc: 'Alibaba   Strong multilingual' },
  { name: 'qwen2.5:3b',        size: '2.0 GB', desc: 'Alibaba   Lightweight' },
  { name: 'qwen2.5:72b',       size: '47 GB',  desc: 'Alibaba   Flagship quality' },
  { name: 'command-r',         size: '20 GB',  desc: 'Cohere   RAG optimized' },
  { name: 'command-r-plus',    size: '59 GB',  desc: 'Cohere   Best quality RAG' },
  // Coding
  { name: 'codellama',         size: '3.8 GB', desc: 'Meta   Code generation' },
  { name: 'codellama:13b',     size: '7.4 GB', desc: 'Meta   Better code quality' },
  { name: 'codellama:34b',     size: '19 GB',  desc: 'Meta   Top code quality' },
  { name: 'deepseek-coder:6.7b',size:'3.8 GB', desc: 'DeepSeek   Strong coder' },
  { name: 'deepseek-coder-v2', size: '8.9 GB', desc: 'DeepSeek   Latest coder v2' },
  { name: 'deepseek-r1',       size: '4.7 GB', desc: 'DeepSeek   Reasoning model' },
  { name: 'deepseek-r1:14b',   size: '9.0 GB', desc: 'DeepSeek   Better reasoning' },
  { name: 'qwen2.5-coder:7b',  size: '4.7 GB', desc: 'Alibaba   Coding specialist' },
  { name: 'starcoder2:7b',     size: '4.0 GB', desc: 'BigCode   Code generation' },
  // Vision / Multimodal
  { name: 'llava',             size: '4.7 GB', desc: 'LLaVA   Vision + language' },
  { name: 'llava:13b',         size: '8.0 GB', desc: 'LLaVA   Better vision quality' },
  { name: 'moondream',         size: '1.7 GB', desc: 'Tiny vision model' },
  { name: 'bakllava',          size: '4.7 GB', desc: 'Vision + Mistral backbone' },
  // Embedding / Specialized
  { name: 'nomic-embed-text',  size: '0.3 GB', desc: 'Nomic   Text embeddings' },
  { name: 'mxbai-embed-large', size: '0.7 GB', desc: 'MixedBread   Embeddings' },
  { name: 'dolphin-mistral',   size: '4.1 GB', desc: 'Uncensored Mistral fine-tune' },
  { name: 'neural-chat',       size: '4.1 GB', desc: 'Intel   Conversational' },
  { name: 'solar',             size: '6.1 GB', desc: 'Upstage   Strong general model' },
  { name: 'vicuna',            size: '3.8 GB', desc: 'LMSYS   Chat fine-tune of LLaMA' },
  { name: 'orca-mini',         size: '2.0 GB', desc: 'Small reasoning model' },
  { name: 'wizardlm2',         size: '4.1 GB', desc: 'Microsoft   Instruction following' },
];

// --- Inject global CSS --------------------------------------------------------
const injectGlobalStyles = (C) => {
  const existing = document.getElementById('app-global-styles');
  if (existing) existing.remove();
  const style = document.createElement('style');
  style.id = 'app-global-styles';
  style.textContent = `
    @import url('https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Sora:wght@300;400;500;600;700&display=swap');

    *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { height: 100%; overflow: hidden; background: ${C.bg0}; }

    ::-webkit-scrollbar { width: 4px; height: 4px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: ${C.border}; border-radius: 2px; }
    ::-webkit-scrollbar-thumb:hover { background: ${C.borderHi}; }

    @keyframes fadeUp {
      from { opacity: 0; transform: translateY(8px); }
      to   { opacity: 1; transform: translateY(0); }
    }
    @keyframes pulse-teal {
      0%, 100% { box-shadow: 0 0 0 0 ${C.tealGlow}; }
      50%       { box-shadow: 0 0 0 6px transparent; }
    }
    @keyframes shimmer {
      0%   { background-position: -200% center; }
      100% { background-position:  200% center; }
    }
    @keyframes blink {
      0%, 100% { opacity: 1; } 50% { opacity: 0; }
    }
    @keyframes bounce {
      0%,80%,100% { transform: translateY(0); opacity:.35; }
      40%         { transform: translateY(-5px); opacity:1; }
    }

    .msg-in  { animation: fadeUp 0.22s ease both; }
    .msg-out { animation: fadeUp 0.18s ease both; }

    .expert-row:hover  { background: ${C.bg3} !important; }
    .nav-btn:hover     { color: ${C.teal} !important; }
    .action-btn:hover  { border-color: ${C.teal} !important; color: ${C.teal} !important; }
    .delete-btn:hover  { color: ${C.red} !important; }
    .joy-card:hover    { border-color: ${C.joy} !important; background: ${C.joyDim} !important; }
    .send-btn:hover:not(:disabled) { background: ${C.teal} !important; transform: scale(1.05); }
    .quick-btn:hover   { background: ${C.bg3} !important; border-color: ${C.teal} !important; color: ${C.teal} !important; }

    .markdown-body { font-family: 'Sora', sans-serif; font-size: 14px; line-height: 1.7; color: ${C.text0}; }
    .markdown-body.user-msg { color: #fff; }
    .markdown-body p  { margin-bottom: 10px; }
    .markdown-body p:last-child { margin-bottom: 0; }
    .markdown-body h1 { font-size: 18px; font-weight: 700; margin-bottom: 10px; color: ${C.teal}; }
    .markdown-body h2 { font-size: 16px; font-weight: 600; margin-bottom: 8px; color: ${C.text0}; }
    .markdown-body h3 { font-size: 14px; font-weight: 600; margin-bottom: 6px; color: ${C.text1}; }
    .markdown-body ul, .markdown-body ol { padding-left: 18px; margin-bottom: 10px; }
    .markdown-body li { margin-bottom: 4px; }
    .markdown-body code { font-family: 'JetBrains Mono', monospace; font-size: 12px; background: ${C.bg3}; padding: 2px 6px; border-radius: 4px; color: ${C.teal}; }
    .markdown-body pre { margin: 10px 0; border-radius: 8px; overflow: hidden; border: 1px solid ${C.border}; }
    .markdown-body strong { color: ${C.text0}; font-weight: 600; }
    .markdown-body blockquote { border-left: 3px solid ${C.teal}; padding-left: 12px; color: ${C.text1}; margin: 10px 0; }
    .markdown-body table { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 13px; }
    .markdown-body th { background: ${C.bg3}; color: ${C.teal}; padding: 8px 12px; text-align: left; border: 1px solid ${C.border}; }
    .markdown-body td { padding: 7px 12px; border: 1px solid ${C.border}; color: ${C.text1}; }
    .markdown-body tr:nth-child(even) td { background: ${C.bg2}; }

    select option { background: ${C.bg2}; color: ${C.text0}; }

    .input-focus:focus { border-color: ${C.teal} !important; outline: none !important; box-shadow: 0 0 0 2px ${C.tealDim}; }
  `;
  document.head.appendChild(style);
};

// --- Helpers ------------------------------------------------------------------
const expertColor = (name = '', C) => {
  const palette = [C.teal, C.blue, C.amber, C.joy, '#34D399', '#F472B6', '#60A5FA'];
  let hash = 0;
  for (let ch of name) hash = (hash * 31 + ch.charCodeAt(0)) & 0xffffffff;
  return palette[Math.abs(hash) % palette.length];
};

const initials = (name = '') =>
  name.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

const sanitizeToMarkdown = (text = '') =>
  text
    .replace(/<h1[^>]*>(.*?)<\/h1>/gi,  '# $1\n')
    .replace(/<h2[^>]*>(.*?)<\/h2>/gi,  '## $1\n')
    .replace(/<h3[^>]*>(.*?)<\/h3>/gi,  '### $1\n')
    .replace(/<strong[^>]*>(.*?)<\/strong>/gi, '**$1**')
    .replace(/<b[^>]*>(.*?)<\/b>/gi,    '**$1**')
    .replace(/<em[^>]*>(.*?)<\/em>/gi,  '*$1*')
    .replace(/<li[^>]*>(.*?)<\/li>/gi,  '- $1\n')
    .replace(/<ul[^>]*>|<\/ul>|<ol[^>]*>|<\/ol>/gi, '')
    .replace(/<p[^>]*>(.*?)<\/p>/gi,    '$1\n\n')
    .replace(/<br\s*\/?>/gi,            '\n')
    .replace(/<code[^>]*>(.*?)<\/code>/gi, '`$1`')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"')
    .trim();

// --- Avatar -------------------------------------------------------------------
function Avatar({ name, size = 32, joy = false }) {
  const C = useC();
  const color = joy ? C.joy : expertColor(name || '', C);
  return (
    <div style={{
      width: size, height: size, borderRadius: '10px',
      background: `linear-gradient(135deg, ${color}33, ${color}11)`,
      border: `1.5px solid ${color}55`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: size * 0.34, fontWeight: '700', color,
      fontFamily: "'JetBrains Mono', monospace",
      flexShrink: 0, letterSpacing: '-0.03em',
    }}>
      {joy ? IC.star : initials(name)}
    </div>
  );
}

// --- Typing Indicator ---------------------------------------------------------
function TypingIndicator() {
  const C = useC();
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', background: C.bg2, border: `1px solid ${C.border}`, borderRadius: '12px 12px 12px 4px', alignSelf: 'flex-start', maxWidth: 90 }}>
      {[0,1,2].map(i => (
        <span key={i} style={{ width: 6, height: 6, borderRadius: '50%', background: C.teal, display: 'inline-block', animation: `bounce 1.2s ease-in-out ${i*0.2}s infinite` }} />
      ))}
    </div>
  );
}

// --- Chat Message -------------------------------------------------------------
// --- File Download Helpers ---------------------------------------------------
const detectFilename = (lang, codeContent, messageContent) => {
  const filenameComment = codeContent.match(/^(?:#|\/\/|\/\*) *(?:filename|file)?:? *([\w.\-/]+\.\w+)/im);
  if (filenameComment) return filenameComment[1];
  const contextMatch = messageContent.match(/\b([\w\-]+\.(?:jsx?|tsx?|py|sh|yml|yaml|json|ts|css|html|md|txt|env|toml|cfg|sql))\b/i);
  if (contextMatch) return contextMatch[1];
  const langMap = {
    javascript:'script.js', js:'script.js', jsx:'component.jsx',
    typescript:'script.ts', ts:'script.ts', tsx:'component.tsx',
    python:'script.py', py:'script.py',
    bash:'script.sh', sh:'script.sh', shell:'script.sh',
    yaml:'config.yml', yml:'config.yml', json:'data.json',
    css:'styles.css', html:'index.html', sql:'query.sql',
    markdown:'README.md', md:'README.md', toml:'config.toml',
    dockerfile:'Dockerfile',
  };
  return langMap[(lang||'').toLowerCase()] || 'download.txt';
};

const downloadFile = (filename, fileContent) => {
  const blob = new Blob([fileContent], { type: 'text/plain;charset=utf-8' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
};

const DownloadButton = ({ lang, code, messageContent }) => {
  const C = useC();
  const [copied, setCopied] = useState(false);
  const filename = detectFilename(lang, code, messageContent);
  const handleCopy = () => {
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(code).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000); });
    } else {
      const ta = document.createElement('textarea');
      ta.value = code;
      ta.style.cssText = 'position:fixed;top:-999px;left:-999px;opacity:0';
      document.body.appendChild(ta); ta.focus(); ta.select();
      try { document.execCommand('copy'); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch {}
      document.body.removeChild(ta);
    }
  };
  return (
    <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', padding:'6px 10px', background:C.bg3, border:`1px solid ${C.border}`, borderTop:'none', borderRadius:'0 0 8px 8px', marginBottom:4 }}>
      <span style={{ fontSize:11, color:C.text2, fontFamily:"'JetBrains Mono', monospace" }}>{filename}</span>
      <div style={{ display:'flex', gap:6 }}>
        <button onClick={handleCopy} style={{ padding:'3px 10px', background:'transparent', border:`1px solid ${C.border}`, borderRadius:5, color:copied ? C.teal : C.text1, fontSize:11, fontWeight:600, cursor:'pointer', transition:'all 0.2s' }}>
          {copied ? IC.save + ' Copied!' : 'Copy'}
        </button>
        <button onClick={() => downloadFile(filename, code)} style={{ padding:'3px 10px', background:C.teal, border:'none', borderRadius:5, color:'#000', fontSize:11, fontWeight:700, cursor:'pointer' }}>
          {IC.send} Download
        </button>
      </div>
    </div>
  );
};

// --- Chat Message -------------------------------------------------------------
const ChatMessage = memo(({ msg, expertName, joyActive }) => {
  const C = useC();
  const isUser = msg.role === 'user';
  const markdownComponents = useMemo(() => ({
    code({ node, inline, className, children, ...props }) {
      const match   = /language-(\w+)/.exec(className || '');
      const lang    = match ? match[1] : '';
      const codeStr = String(children).replace(/\n$/, '');
      if (!inline && match) {
        return (
          <div>
            <SyntaxHighlighter style={vscDarkPlus} language={lang} PreTag="div" {...props}>
              {codeStr}
            </SyntaxHighlighter>
            <DownloadButton lang={lang} code={codeStr} messageContent={msg.content} />
          </div>
        );
      }
      return <code className={className} {...props}>{children}</code>;
    }
  }), [msg.content]);

  return (
    <div className={isUser ? 'msg-out' : 'msg-in'} style={{
      display: 'flex', gap: 10,
      flexDirection: isUser ? 'row-reverse' : 'row',
      alignItems: 'flex-end',
    }}>
      {!isUser && <Avatar name={joyActive ? 'Joy' : expertName} joy={joyActive} size={28} />}
      <div style={{
        maxWidth: '72%',
        padding: '11px 15px',
        borderRadius: isUser ? '16px 16px 4px 16px' : '16px 16px 16px 4px',
        background: isUser
          ? `linear-gradient(135deg, ${C.teal}, #00A388)`
          : C.bg2,
        border: isUser ? 'none' : `1px solid ${C.border}`,
        boxShadow: isUser ? `0 4px 20px ${C.tealGlow}` : 'none',
        wordBreak: 'break-word',
      }}>
        <ReactMarkdown
          className={`markdown-body${isUser ? ' user-msg' : ''}`}
          components={markdownComponents}
        >
          {sanitizeToMarkdown(msg.content)}
        </ReactMarkdown>
        {msg.timestamp && (
          <div style={{ fontSize: '10px', color: isUser ? 'rgba(255,255,255,0.5)' : C.text2, marginTop: 6, textAlign: isUser ? 'right' : 'left', fontFamily: "'JetBrains Mono', monospace" }}>
            {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </div>
        )}
      </div>
      {isUser && (
        <div style={{ width: 28, height: 28, borderRadius: '10px', background: `${C.teal}22`, border: `1.5px solid ${C.teal}55`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, flexShrink: 0 }}>
          <span style={{ color: C.teal, fontWeight: 700, fontFamily: "'JetBrains Mono', monospace" }}>You</span>
        </div>
      )}
    </div>
  );
}, (prev, next) => prev.msg.content === next.msg.content && prev.joyActive === next.joyActive);

// --- Input Area ---------------------------------------------------------------
const ChatInput = ({ onSend, disabled, loading, input, setInput, uploadedFiles, setUploadedFiles }) => {
  const C       = useC();
  const ref     = useRef(null);
  const fileRef = useRef(null);

  const handleChange = (e) => {
    setInput(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 180) + 'px';
  };

  const handleKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); onSend(); }
  };

  const handleFileChange = (e) => {
    Array.from(e.target.files).forEach(file => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        setUploadedFiles(prev => [...prev, { name: file.name, content: ev.target.result, size: file.size }]);
      };
      reader.readAsText(file);
    });
    e.target.value = '';
  };

  const removeFile = (idx) => setUploadedFiles(prev => prev.filter((_, i) => i !== idx));
  const canSend = !loading && !disabled && (input.trim().length > 0 || uploadedFiles.length > 0);

  return (
    <div style={{ borderTop: `1px solid ${C.border}`, background: C.bg1 }}>
      {uploadedFiles.length > 0 && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, padding: '8px 16px 0' }}>
          {uploadedFiles.map((f, idx) => (
            <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 10px', background: C.bg3, border: `1px solid ${C.teal}44`, borderRadius: 20 }}>
              <span style={{ fontSize: 11, color: C.teal, fontFamily: "'JetBrains Mono', monospace", maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{f.name}</span>
              <span style={{ fontSize: 10, color: C.text2 }}>{(f.size/1024).toFixed(1)}KB</span>
              <button onClick={() => removeFile(idx)} style={{ background: 'none', border: 'none', color: C.text2, cursor: 'pointer', fontSize: 13, padding: 0 }}>{IC.close}</button>
            </div>
          ))}
        </div>
      )}
      <div style={{ padding: '10px 16px 14px', display: 'flex', gap: 8, alignItems: 'flex-end' }}>
        <input ref={fileRef} type="file" multiple accept="*/*" style={{ display: 'none' }} onChange={handleFileChange} />
        <button onClick={() => fileRef.current.click()} disabled={disabled} title="Attach file"
          style={{ width: 40, height: 40, flexShrink: 0, borderRadius: 10, border: `1px solid ${C.border}`, background: C.bg3, color: disabled ? C.text2 : C.text1, fontSize: 18, cursor: disabled ? 'default' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', transition: 'all 0.2s' }}>
          {IC.attach}
        </button>
        <div style={{ flex: 1, minWidth: 0, position: 'relative' }}>
          <textarea
            ref={ref}
            className="input-focus"
            style={{
              display: 'block', width: '100%', boxSizing: 'border-box',
              padding: '11px 14px',
              background: C.bg3,
              border: `1px solid ${C.border}`,
              borderRadius: 10,
              color: C.text0,
              fontSize: 14,
              fontFamily: "'Sora', sans-serif",
              resize: 'none',
              minHeight: 46,
              maxHeight: 180,
              lineHeight: 1.55,
              transition: 'border-color 0.2s, box-shadow 0.2s',
            }}
            placeholder={disabled ? 'Select an expert to begin...' : 'Message or attach a file...'}
            value={input}
            onChange={handleChange}
            onKeyDown={handleKey}
            disabled={disabled}
            rows={1}
          />
        </div>
      <button
        className="send-btn"
        onClick={onSend}
        disabled={!canSend}
        style={{
          width: 44, height: 44, flexShrink: 0,
          borderRadius: 10, border: 'none',
          background: canSend ? C.teal : C.bg3,
          color: canSend ? '#000' : C.text2,
          fontSize: 18, cursor: canSend ? 'pointer' : 'default',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          transition: 'background 0.2s, transform 0.15s',
          fontWeight: 700,
        }}
      >
        {IC.send}
      </button>
    </div>
    </div>
  );
};

// --- Divider Label ------------------------------------------------------------
const SectionLabel = ({ children }) => {
  const C = useC();
  return (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
    <div style={{ flex: 1, height: 1, background: C.border }} />
    <span style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.1em', textTransform: 'uppercase', color: C.text2, fontFamily: "'JetBrains Mono', monospace", whiteSpace: 'nowrap' }}>{children}</span>
    <div style={{ flex: 1, height: 1, background: C.border }} />
  </div>
  );
};

// --- Model Select -------------------------------------------------------------
const ModelSelect = ({ value, onChange, availableModels = [] }) => {
  const C = useC();
  // Fallback static list if dynamic models not yet loaded
  const fallback = ['llama3.2','llama3.1:8b','mistral','deepseek-coder:6.7b','codellama','gemma4:e2b','gemma4:e4b'];
  const options  = availableModels.length > 0 ? availableModels.map(m => m.name) : fallback;
  return (
  <select
    className="input-focus"
    value={value}
    onChange={e => onChange(e.target.value)}
    style={{
      width: '100%', padding: '8px 10px',
      background: C.bg3, border: `1px solid ${C.border}`,
      borderRadius: 8, color: C.text0, fontSize: 13,
      fontFamily: "'JetBrains Mono', monospace",
      cursor: 'pointer', transition: 'border-color 0.2s',
    }}
  >
    {options.map(name => (
      <option key={name} value={name}>{name}</option>
    ))}
  </select>
  );
};

// --- Form Input ---------------------------------------------------------------
const FormInput = ({ placeholder, value, onChange, multiline, rows = 3 }) => {
  const C = useC();
  const shared = {
    width: '100%', padding: '9px 12px',
    background: C.bg3, border: `1px solid ${C.border}`,
    borderRadius: 8, color: C.text0, fontSize: 13,
    fontFamily: "'Sora', sans-serif",
    transition: 'border-color 0.2s, box-shadow 0.2s',
    display: 'block', boxSizing: 'border-box',
  };
  return multiline
    ? <textarea className="input-focus" style={{ ...shared, resize: 'vertical', minHeight: rows * 28 }} placeholder={placeholder} value={value} onChange={onChange} />
    : <input    className="input-focus" style={shared} placeholder={placeholder} value={value} onChange={onChange} />;
};

// --- Main App -----------------------------------------------------------------
function App() {
  const [theme, setTheme] = useState('dark');
  const C = themes[theme];
  const [experts,              setExperts]              = useState([]);
  const [selectedExpert,       setSelectedExpert]       = useState(null);
  const [messages,             setMessages]             = useState([]);
  const [input,                setInput]                = useState('');
  const [urls,                 setUrls]                 = useState([]);
  const [urlInput,             setUrlInput]             = useState('');
  const [loading,              setLoading]              = useState(false);
  const [showNewExpert,        setShowNewExpert]        = useState(false);
  const [joyActive,            setJoyActive]            = useState(false);
  const [editingPrompt,        setEditingPrompt]        = useState(false);
  const [newExpertName,        setNewExpertName]        = useState('');
  const [newExpertModel,       setNewExpertModel]       = useState('llama3.2');
  const [newExpertDomain,      setNewExpertDomain]      = useState('');
  const [newExpertInstructions,setNewExpertInstructions]= useState('');
  const [editedInstructions,   setEditedInstructions]   = useState('');
  const [editedName,           setEditedName]           = useState('');
  const [editedDomain,         setEditedDomain]         = useState('');
  const [editedModel,          setEditedModel]          = useState('llama3.2');
  // -- Model Manager state --------------------------------------------------
  const [availableModels,      setAvailableModels]      = useState([]);
  const [uploadedFiles,        setUploadedFiles]        = useState([]);
  const [pullModelName,        setPullModelName]        = useState('');
  const [pulling,              setPulling]              = useState(false);
  const [pullStatus,           setPullStatus]           = useState('');
  const [pullJobId,            setPullJobId]            = useState(null);
  const [pullProgress,         setPullProgress]         = useState('');
  const [modelSearch,          setModelSearch]          = useState('');
  const [showModelCatalog,     setShowModelCatalog]     = useState(false);
  const pollRef = useRef(null);
  const messagesEndRef = useRef(null);

  useEffect(() => { injectGlobalStyles(C); fetchExperts(); fetchAvailableModels(); checkActivePulls(); }, [theme]);
  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, loading]);
  useEffect(() => { if (selectedExpert && !joyActive) fetchHistory(selectedExpert.id); }, [selectedExpert, joyActive]);

  const fetchExperts = async () => {
    try { const r = await fetch('/api/experts/'); setExperts(await r.json()); } catch {}
  };

  const fetchAvailableModels = async () => {
    try {
      const r = await fetch('/api/models/');
      const d = await r.json();
      setAvailableModels(d.models || []);
    } catch {}
  };

  // Start polling a job_id every 2 seconds until done/error
  const startPolling = (jobId) => {
    if (pollRef.current) clearInterval(pollRef.current);
    pollRef.current = setInterval(async () => {
      try {
        const r = await fetch('/api/models/pull/status/' + jobId);
        if (!r.ok) return;
        const job = await r.json();
        setPullProgress(job.message || '');
        if (job.status === 'done') {
          clearInterval(pollRef.current);
          pollRef.current = null;
          setPulling(false);
          setPullJobId(null);
          setPullProgress('');
          setPullStatus('? "' + job.model + '" downloaded successfully!');
          setPullModelName('');
          await fetchAvailableModels();
        } else if (job.status === 'error') {
          clearInterval(pollRef.current);
          pollRef.current = null;
          setPulling(false);
          setPullJobId(null);
          setPullProgress('');
          setPullStatus('? ' + job.message);
        }
      } catch {}
    }, 2000);
  };

  // On mount: check if there is already a running pull (browser was closed & reopened)
  const checkActivePulls = async () => {
    try {
      const r = await fetch('/api/models/pull/status');
      const d = await r.json();
      const running = (d.jobs || []).find(j => j.status === 'running' || j.status === 'queued');
      if (running) {
        setPulling(true);
        setPullJobId(running.job_id);
        setPullModelName(running.model);
        setPullProgress(running.message || '');
        setPullStatus('');
        startPolling(running.job_id);
      }
    } catch {}
  };

  const pullModel = async () => {
    if (!pullModelName.trim()) return;
    setPulling(true);
    setPullProgress('Starting download...');
    setPullStatus('');
    try {
      const r = await fetch('/api/models/pull', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: pullModelName.trim() }),
      });
      if (!r.ok) throw new Error((await r.json()).detail || 'Pull failed');
      const d = await r.json();
      setPullJobId(d.job_id);
      setPullProgress(d.message || 'Download running in background...');
      startPolling(d.job_id);
    } catch (err) {
      setPulling(false);
      setPullProgress('');
      setPullStatus('? Error: ' + err.message);
    }
  };

  const deleteModel = async (modelName) => {
    if (!window.confirm('Delete model "' + modelName + '"? This cannot be undone.')) return;
    try {
      await fetch('/api/models/' + encodeURIComponent(modelName), { method: 'DELETE' });
      setPullStatus('\u2713 "' + modelName + '" deleted.');
      await fetchAvailableModels();
    } catch (err) {
      setPullStatus('\u2715 Delete failed: ' + err.message);
    }
  };

  const fetchHistory = async (id) => {
    try {
      const r = await fetch(`/api/chat/history/${id}`);
      const d = await r.json();
      setMessages(d.history || []);
    } catch {}
  };

  const createExpert = async () => {
    if (!newExpertName || !newExpertDomain) return;
    const r = await fetch('/api/experts/', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newExpertName, domain: newExpertDomain, instructions: newExpertInstructions, model: newExpertModel }),
    });
    const d = await r.json();
    setExperts(prev => [...prev, d]);
    setShowNewExpert(false);
    setNewExpertName(''); setNewExpertDomain(''); setNewExpertInstructions('');
  };

  const deleteExpert = async (id) => {
    if (!window.confirm('Delete this expert and all their history?')) return;
    await fetch(`/api/experts/${id}`, { method: 'DELETE' });
    setExperts(prev => prev.filter(e => e.id !== id));
    if (selectedExpert?.id === id) { setSelectedExpert(null); setMessages([]); }
  };

  const clearConversation = async () => {
    if (!selectedExpert) return;
    if (!window.confirm('Clear all conversation history?')) return;
    await fetch(`/api/chat/history/${selectedExpert.id}`, { method: 'DELETE' });
    setMessages([]);
  };

  const saveInstructions = async () => {
    const r = await fetch(`/api/experts/${selectedExpert.id}`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: editedName, domain: editedDomain, instructions: editedInstructions, model: editedModel }),
    });
    const updated = await r.json();
    setExperts(prev => prev.map(e => e.id === updated.id ? updated : e));
    setSelectedExpert(updated);
    setEditedName(updated.name || '');
    setEditedDomain(updated.domain || '');
    setEditedModel(updated.model || 'llama3.2');
    setEditedInstructions(updated.instructions || '');
    setEditingPrompt(false);
  };

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if ((!text && uploadedFiles.length === 0) || loading || (!selectedExpert && !joyActive)) return;
    const fileNames  = uploadedFiles.map(f => f.name).join(', ');
    const displayMsg = text + (fileNames ? (text ? '\n\nAttached: ' : 'Attached: ') + fileNames : '');
    const fileCtx    = uploadedFiles.map(f => '--- FILE: ' + f.name + ' ---\n' + f.content + '\n--- END: ' + f.name + ' ---').join('\n\n');
    const fullMsg    = fileCtx ? (text ? text + '\n\n' : '') + fileCtx : text;
    setInput('');
    setUploadedFiles([]);
    setMessages(prev => [...prev, { role: 'user', content: displayMsg, timestamp: new Date().toISOString() }]);
    setLoading(true);
    try {
      const endpoint = joyActive ? '/api/joy/chat' : '/api/chat/';
      const r = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expert_id: selectedExpert?.id, message: fullMsg, url_context: urls.join(', ') || null }),
      });
      const d = await r.json();
      setMessages(prev => [...prev, { role: 'assistant', content: d.response, timestamp: new Date().toISOString() }]);
    } catch {
      setMessages(prev => [...prev, { role: 'assistant', content: '**Connection error.** Please check your backend and try again.', timestamp: new Date().toISOString() }]);
    }
    setLoading(false);
  }, [input, loading, selectedExpert, joyActive, urls]);

  const selectExpert = (expert) => {
    setJoyActive(false);
    setSelectedExpert(expert);
    setMessages([]);
    setEditingPrompt(false);
    setEditedName(expert.name || '');
    setEditedDomain(expert.domain || '');
    setEditedInstructions(expert.instructions || '');
    setEditedModel(expert.model || 'llama3.2');
  };

  const addUrl = () => {
    if (urlInput.trim()) { setUrls(prev => [...prev, urlInput.trim()]); setUrlInput(''); }
  };

const accentColor = joyActive
  ? C.joy
  : (selectedExpert ? expertColor(selectedExpert.name, C) : C.teal);

  return (
    <ThemeContext.Provider value={C}>
    <div style={{ display: 'flex', height: '100vh', background: C.bg0, fontFamily: "'Sora', sans-serif", overflow: 'hidden' }}>

      {/* -- LEFT SIDEBAR --------------------------------------------------- */}
      <div style={{ width: 260, minWidth: 220, background: C.bg1, borderRight: `1px solid ${C.border}`, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

        {/* Sidebar Header */}
        <div style={{ padding: '20px 16px 14px', borderBottom: `1px solid ${C.border}` }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: C.teal, boxShadow: `0 0 8px ${C.teal}`, animation: 'pulse-teal 2s ease infinite' }} />
            <span style={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.12em', textTransform: 'uppercase', color: C.text2, fontFamily: "'JetBrains Mono', monospace" }}>AI Expert</span>
          </div>
          <button
            onClick={() => setShowNewExpert(v => !v)}
            style={{
              width: '100%', padding: '9px 12px',
              background: showNewExpert ? C.tealDim : 'transparent',
              border: `1px solid ${showNewExpert ? C.teal : C.border}`,
              borderRadius: 8, color: showNewExpert ? C.teal : C.text1,
              fontSize: 13, fontWeight: 600, cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: 6,
              transition: 'all 0.2s',
            }}
          >
            <span style={{ fontSize: 16 }}>{IC.plus}</span> New Expert
          </button>
        </div>

        {/* New Expert Form */}
        {showNewExpert && (
          <div style={{ padding: '14px 16px', borderBottom: `1px solid ${C.border}`, background: C.bg2, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <FormInput placeholder="Expert name *" value={newExpertName} onChange={e => setNewExpertName(e.target.value)} />
            <FormInput placeholder="Domain / specialty *" value={newExpertDomain} onChange={e => setNewExpertDomain(e.target.value)} />
            <ModelSelect value={newExpertModel} onChange={setNewExpertModel} availableModels={availableModels} />
            <FormInput placeholder="Instructions (optional)..." value={newExpertInstructions} onChange={e => setNewExpertInstructions(e.target.value)} multiline rows={3} />
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={createExpert} style={{ flex: 1, padding: '8px', background: C.teal, color: '#000', border: 'none', borderRadius: 7, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
                {IC.save} Create
              </button>
              <button onClick={() => setShowNewExpert(false)} style={{ flex: 1, padding: '8px', background: 'transparent', color: C.text1, border: `1px solid ${C.border}`, borderRadius: 7, fontSize: 13, cursor: 'pointer' }}>
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Expert List */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '10px 10px' }}>
          <SectionLabel>Experts</SectionLabel>
          {experts.length === 0 && (
            <p style={{ color: C.text2, fontSize: 12, textAlign: 'center', padding: '20px 10px', lineHeight: 1.6 }}>
              No experts yet.<br />Click + New Expert to create one.
            </p>
          )}
          {experts.map(expert => {
            const isActive = selectedExpert?.id === expert.id && !joyActive;
            const color    = expertColor(expert.name, C);
            return (
              <div
                key={expert.id}
                className="expert-row"
                style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '10px 10px', borderRadius: 9, marginBottom: 4,
                  background: isActive ? `${color}15` : 'transparent',
                  border: `1px solid ${isActive ? color + '44' : 'transparent'}`,
                  cursor: 'pointer', transition: 'all 0.15s',
                }}
                onClick={() => selectExpert(expert)}
              >
                <Avatar name={expert.name} size={34} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: isActive ? color : C.text0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {expert.name}
                  </div>
                  <div style={{ fontSize: 11, color: C.text2, marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {expert.domain}
                  </div>
                </div>
                <button
                  className="delete-btn"
                  onClick={e => { e.stopPropagation(); deleteExpert(expert.id); }}
                  style={{ background: 'none', border: 'none', color: C.text2, cursor: 'pointer', fontSize: 13, padding: '2px 4px', transition: 'color 0.15s', flexShrink: 0 }}
                >
                  {IC.trash}
                </button>
              </div>
            );
          })}
        </div>

        {/* Sidebar Footer */}
        <div style={{ padding: '12px', borderTop: `1px solid ${C.border}` }}>
          <div style={{ fontSize: 10, color: C.text2, textAlign: 'center', fontFamily: "'JetBrains Mono', monospace", letterSpacing: '0.06em' }}>
            {experts.length} expert{experts.length !== 1 ? 's' : ''}   {messages.length} messages
          </div>
        </div>
      </div>

      {/* -- MAIN CHAT PANE ------------------------------------------------- */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, background: C.bg0 }}>

        {/* Chat Header */}
        <div style={{
          padding: '14px 20px', borderBottom: `1px solid ${C.border}`,
          background: C.bg1,
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            {(selectedExpert || joyActive) && (
              <Avatar name={joyActive ? 'Joy' : selectedExpert?.name} joy={joyActive} size={36} />
            )}
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: accentColor, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {joyActive ? `${IC.star} Joy` : selectedExpert?.name || 'Select an Expert'}
              </div>
              {(selectedExpert || joyActive) && (
                <div style={{ fontSize: 11, color: C.text2, marginTop: 1 }}>
                  {joyActive ? 'Executive Assistant' : selectedExpert?.domain}
                </div>
              )}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
              <button
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
                className="action-btn"
                style={{
                  padding: '6px 12px',
                  background: 'transparent',
                  border: `1px solid ${C.border}`,
                  borderRadius: 7,
                  color: C.text1,
                  fontSize: 12,
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                }}
              >
                {theme === 'dark' ? IC.sun + ' Light Mode' : IC.moon + ' Dark Mode'}
              </button>         
            {selectedExpert && !joyActive && (

              <button
                className="action-btn"
                onClick={clearConversation}
                style={{ padding: '6px 12px', background: 'transparent', border: `1px solid ${C.border}`, borderRadius: 7, color: C.text1, fontSize: 12, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s', display: 'flex', alignItems: 'center', gap: 5 }}
              >
                {IC.clear} Clear Chat
              </button>
            )}
            {selectedExpert && (
              <span style={{ padding: '5px 10px', background: C.bg3, border: `1px solid ${C.border}`, borderRadius: 7, color: C.text2, fontSize: 11, fontFamily: "'JetBrains Mono', monospace", display: 'flex', alignItems: 'center' }}>
                {IC.model} {selectedExpert.model}
              </span>
            )}
          </div>
        </div>

        {/* Messages */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
          {messages.length === 0 && !loading && (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, padding: '40px 20px', textAlign: 'center' }}>
              {(selectedExpert || joyActive) ? (
                <>
                  <Avatar name={joyActive ? 'Joy' : selectedExpert?.name} joy={joyActive} size={56} />
                  <div style={{ fontSize: 18, fontWeight: 700, color: accentColor, marginTop: 8 }}>
                    {joyActive ? `${IC.star} Joy` : selectedExpert?.name}
                  </div>
                  <div style={{ fontSize: 13, color: C.text1, maxWidth: 320, lineHeight: 1.6 }}>
                    {joyActive ? 'Your executive assistant. Ask me anything about your expert conversations.' : `Expert in ${selectedExpert?.domain}. Ask me anything.`}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 8 }}>
                    {(joyActive
                      ? ['Summarize my conversations', 'What topics have I covered?', 'Overview of all projects']
                      : ['What are you an expert in?', `Best practices in ${selectedExpert?.domain}`, 'Where should I start?']
                    ).map(tip => (
                      <button key={tip} onClick={() => setInput(tip)} style={{ padding: '8px 14px', background: C.bg2, border: `1px solid ${C.border}`, borderRadius: 20, color: C.text1, fontSize: 12, cursor: 'pointer', transition: 'all 0.15s' }}>
                        {tip}
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <div style={{ fontSize: 32, marginBottom: 8 }}>{IC.star}</div>
                  <div style={{ fontSize: 20, fontWeight: 700, color: C.text0 }}>AI Expert</div>
                  <div style={{ fontSize: 13, color: C.text2, maxWidth: 280, lineHeight: 1.7 }}>Select an expert from the left sidebar, or open Joy for a cross-expert overview.</div>
                </>
              )}
            </div>
          )}

          {messages.map((msg, idx) => (
            <ChatMessage key={idx} msg={msg} expertName={selectedExpert?.name} joyActive={joyActive} />
          ))}
          {loading && <TypingIndicator />}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <ChatInput
          onSend={sendMessage}
          disabled={!selectedExpert && !joyActive}
          loading={loading}
          input={input}
          setInput={setInput}
          uploadedFiles={uploadedFiles}
          setUploadedFiles={setUploadedFiles}
        />
      </div>

      {/* -- RIGHT SIDEBAR --------------------------------------------------- */}
      <div style={{ width: 280, minWidth: 240, background: C.bg1, borderLeft: `1px solid ${C.border}`, display: 'flex', flexDirection: 'column', gap: 0, overflowY: 'auto', padding: '16px' }}>

        {/* Joy Card */}
        <div
          className="joy-card"
          onClick={() => { setJoyActive(true); setSelectedExpert(null); setMessages([]); }}
          style={{
            padding: '16px', borderRadius: 12, cursor: 'pointer',
            background: joyActive ? C.joyDim : 'transparent',
            border: `1px solid ${joyActive ? C.joy : C.border}`,
            marginBottom: 20, transition: 'all 0.2s',
            display: 'flex', alignItems: 'center', gap: 12,
          }}
        >
          <Avatar name="Joy" joy size={40} />
          <div>
            <div style={{ fontSize: 14, fontWeight: 700, color: C.joy }}>{IC.star} Joy</div>
            <div style={{ fontSize: 11, color: C.text2, marginTop: 2 }}>Executive Assistant</div>
          </div>
          {joyActive && <div style={{ marginLeft: 'auto', width: 8, height: 8, borderRadius: '50%', background: C.joy }} />}
        </div>

        {/* Expert Settings */}
        {selectedExpert && !joyActive && (
          <>
            <SectionLabel>Expert Details</SectionLabel>
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontSize: 11, color: C.text2, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Edit</span>
                <button className="action-btn" onClick={() => setEditingPrompt(v => !v)}
                  style={{ padding: '4px 10px', background: 'transparent', border: `1px solid ${C.border}`, borderRadius: 6, color: C.text1, fontSize: 11, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s' }}>
                  {editingPrompt ? 'Cancel' : `${IC.edit} Edit`}
                </button>
              </div>
              {editingPrompt ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div>
                    <div style={{ fontSize: 11, color: C.text2, fontWeight: 600, marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Name</div>
                    <FormInput placeholder="Expert name" value={editedName} onChange={e => setEditedName(e.target.value)} />
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: C.text2, fontWeight: 600, marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Domain</div>
                    <FormInput placeholder="Domain / specialty" value={editedDomain} onChange={e => setEditedDomain(e.target.value)} />
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: C.text2, fontWeight: 600, marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Model</div>
                    <ModelSelect value={editedModel} onChange={setEditedModel} availableModels={availableModels} />
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: C.text2, fontWeight: 600, marginBottom: 4, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Instructions</div>
                    <FormInput value={editedInstructions} onChange={e => setEditedInstructions(e.target.value)} multiline rows={5} placeholder="Enter instructions..." />
                  </div>
                  <button onClick={saveInstructions}
                    style={{ width: '100%', padding: '9px', background: C.teal, color: '#000', border: 'none', borderRadius: 7, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
                    {IC.save} Save Changes
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ background: C.bg2, border: `1px solid ${C.border}`, borderRadius: 8, padding: '10px 12px' }}>
                    <div style={{ fontSize: 10, color: C.text2, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 3 }}>Name</div>
                    <div style={{ fontSize: 13, color: C.text0, fontWeight: 600 }}>{selectedExpert.name}</div>
                  </div>
                  <div style={{ background: C.bg2, border: `1px solid ${C.border}`, borderRadius: 8, padding: '10px 12px' }}>
                    <div style={{ fontSize: 10, color: C.text2, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 3 }}>Domain</div>
                    <div style={{ fontSize: 13, color: C.text1 }}>{selectedExpert.domain}</div>
                  </div>
                  <div style={{ background: C.bg2, border: `1px solid ${C.border}`, borderRadius: 8, padding: '10px 12px' }}>
                    <div style={{ fontSize: 10, color: C.text2, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 3 }}>Model</div>
                    <div style={{ fontSize: 12, color: C.teal, fontFamily: "'JetBrains Mono', monospace" }}>{selectedExpert.model}</div>
                  </div>
                  <div style={{ background: C.bg2, border: `1px solid ${C.border}`, borderRadius: 8, padding: '10px 12px' }}>
                    <div style={{ fontSize: 10, color: C.text2, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 3 }}>Instructions</div>
                    <div style={{ fontSize: 12, color: C.text1, lineHeight: 1.6, maxHeight: 100, overflowY: 'auto' }}>{selectedExpert.instructions || 'No instructions set.'}</div>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        {/* Quick Prompts */}
        <SectionLabel>Quick Prompts</SectionLabel>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 16 }}>
          {['Summarize', 'Explain simply', 'Give me an example', 'What are the risks?', 'Compare options'].map(p => (
            <button
              key={p}
              className="quick-btn"
              onClick={() => setInput(p)}
              style={{
                padding: '8px 12px', background: C.bg2,
                border: `1px solid ${C.border}`, borderRadius: 7,
                color: C.text1, fontSize: 12, cursor: 'pointer',
                textAlign: 'left', transition: 'all 0.15s',
              }}
            >
              {p}
            </button>
          ))}
        </div>

        {/* -- Model Manager ------------------------------------------------ */}
        <SectionLabel>Model Manager</SectionLabel>
        <div style={{ marginBottom: 20 }}>

          {/* Pull a new model   searchable catalog */}
          <div style={{ marginBottom: 8, position: 'relative' }}>

            {/* Search / type input */}
            <div style={{ display: 'flex', gap: 6, marginBottom: 4 }}>
              <input
                className="input-focus"
                style={{ flex: 1, minWidth: 0, padding: '8px 10px', background: C.bg3, border: `1px solid ${C.border}`, borderRadius: 7, color: C.text0, fontSize: 12, fontFamily: "'Sora', sans-serif", transition: 'all 0.2s' }}
                placeholder="Search or type model name..."
                value={modelSearch}
                onChange={e => {
                  setModelSearch(e.target.value);
                  setPullModelName(e.target.value);
                  setShowModelCatalog(true);
                  setPullStatus('');
                }}
                onFocus={() => setShowModelCatalog(true)}
                onKeyDown={e => {
                  if (e.key === 'Enter') { setShowModelCatalog(false); pullModel(); }
                  if (e.key === 'Escape') setShowModelCatalog(false);
                }}
                disabled={pulling}
              />
              <button
                onClick={() => { setShowModelCatalog(false); pullModel(); }}
                disabled={pulling || !pullModelName.trim()}
                style={{ padding: '8px 12px', background: pulling ? C.bg3 : C.teal, color: pulling ? C.text2 : '#000', border: 'none', borderRadius: 7, fontSize: 12, fontWeight: 700, cursor: pulling ? 'default' : 'pointer', whiteSpace: 'nowrap', transition: 'all 0.2s' }}
              >
                {pulling ? '...' : '\u2193 Pull'}
              </button>
            </div>

            {/* Catalog dropdown */}
            {showModelCatalog && (() => {
              const q = modelSearch.toLowerCase();
              const filtered = OLLAMA_CATALOG.filter(m =>
                !q || m.name.includes(q) || m.desc.toLowerCase().includes(q)
              );
              const alreadyInstalled = new Set(availableModels.map(m => m.name));
              return filtered.length > 0 ? (
                <div style={{ position: 'absolute', left: 0, right: 0, zIndex: 9999, background: C.bg2, border: `1px solid ${C.borderHi}`, borderRadius: 8, boxShadow: '0 8px 24px rgba(0,0,0,0.4)', maxHeight: 280, overflowY: 'auto' }}>
                  {filtered.map(m => {
                    const installed = alreadyInstalled.has(m.name);
                    return (
                      <div
                        key={m.name}
                        onClick={() => {
                          if (!installed) {
                            setPullModelName(m.name);
                            setModelSearch(m.name);
                            setShowModelCatalog(false);
                          }
                        }}
                        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '9px 12px', borderBottom: `1px solid ${C.border}`, cursor: installed ? 'default' : 'pointer', opacity: installed ? 0.5 : 1, transition: 'background 0.1s' }}
                        onMouseEnter={e => { if (!installed) e.currentTarget.style.background = C.bg3; }}
                        onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; }}
                      >
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <span style={{ fontSize: 12, fontWeight: 600, color: C.text0, fontFamily: "'JetBrains Mono', monospace" }}>{m.name}</span>
                            {installed && <span style={{ fontSize: 9, fontWeight: 700, color: C.teal, background: C.tealDim, border: `1px solid ${C.teal}44`, borderRadius: 4, padding: '1px 5px', letterSpacing: '0.06em' }}>INSTALLED</span>}
                          </div>
                          <div style={{ fontSize: 11, color: C.text2, marginTop: 2 }}>{m.desc}</div>
                        </div>
                        <span style={{ fontSize: 11, color: C.text2, flexShrink: 0, marginLeft: 8, fontFamily: "'JetBrains Mono', monospace" }}>{m.size}</span>
                      </div>
                    );
                  })}
                </div>
              ) : null;
            })()}

          </div>
          {/* Click outside to close catalog */}
          {showModelCatalog && (
            <div style={{ position: 'fixed', inset: 0, zIndex: 9998 }} onClick={() => setShowModelCatalog(false)} />
          )}
          {/* Live progress while pulling */}
          {pulling && pullProgress && (
            <div style={{ fontSize: 11, padding: '8px 10px', borderRadius: 6, marginBottom: 8, background: C.bg3, border: `1px solid ${C.border}`, color: C.text1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ width: 8, height: 8, borderRadius: '50%', background: C.teal, flexShrink: 0, animation: 'pulse-teal 1.5s ease infinite' }} />
                <span style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 11 }}>{pullProgress}</span>
              </div>
              <div style={{ marginTop: 6, fontSize: 10, color: C.text2 }}>
                Download continues even if you close this window.
              </div>
            </div>
          )}
          {/* Final status   success or error */}
          {!pulling && pullStatus && (
            <div style={{ fontSize: 11, padding: '6px 10px', borderRadius: 6, marginBottom: 8,
              background: pullStatus.startsWith('\u2713') ? C.tealDim : pullStatus.startsWith('\u2715') ? C.redDim : C.bg3,
              color:      pullStatus.startsWith('\u2713') ? C.teal    : pullStatus.startsWith('\u2715') ? C.red    : C.text1,
              border: `1px solid ${pullStatus.startsWith('\u2713') ? C.teal : pullStatus.startsWith('\u2715') ? C.red : C.border}`,
            }}>
              {pullStatus}
            </div>
          )}

          {/* Installed models list */}
          <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', color: C.text2, marginBottom: 6 }}>
            Installed ({availableModels.length})
          </div>
          {availableModels.length === 0 && (
            <p style={{ fontSize: 11, color: C.text2, fontStyle: 'italic' }}>No models found. Is Ollama running?</p>
          )}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4, maxHeight: 200, overflowY: 'auto' }}>
            {availableModels.map(m => (
              <div key={m.name} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', background: C.bg2, border: `1px solid ${C.border}`, borderRadius: 7, padding: '6px 10px' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: 12, color: C.text0, fontFamily: "'JetBrains Mono', monospace", overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.name}</div>
                  <div style={{ fontSize: 10, color: C.text2 }}>{m.size_gb} GB</div>
                </div>
                <button
                  className="delete-btn"
                  onClick={() => deleteModel(m.name)}
                  style={{ background: 'none', border: 'none', color: C.text2, cursor: 'pointer', fontSize: 13, padding: '2px 6px', flexShrink: 0, transition: 'color 0.15s' }}
                  title={`Delete ${m.name}`}
                >
                  {IC.trash}
                </button>
              </div>
            ))}
          </div>

          <button
            onClick={fetchAvailableModels}
            style={{ marginTop: 8, width: '100%', padding: '7px', background: 'transparent', border: `1px solid ${C.border}`, borderRadius: 7, color: C.text1, fontSize: 11, fontWeight: 600, cursor: 'pointer' }}
          >
            ? Refresh
          </button>
        </div>

        {/* URL Context */}
        <SectionLabel>URL Context</SectionLabel>
        <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
          <input
            className="input-focus"
            style={{ flex: 1, minWidth: 0, padding: '8px 10px', background: C.bg3, border: `1px solid ${C.border}`, borderRadius: 7, color: C.text0, fontSize: 12, fontFamily: "'Sora', sans-serif", transition: 'all 0.2s' }}
            placeholder="Paste a URL..."
            value={urlInput}
            onChange={e => setUrlInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && addUrl()}
          />
          <button onClick={addUrl} style={{ padding: '8px 10px', background: C.teal, color: '#000', border: 'none', borderRadius: 7, fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>Add</button>
        </div>
        {urls.map((url, idx) => (
          <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 6, background: C.bg2, border: `1px solid ${C.border}`, borderRadius: 7, padding: '6px 10px', marginBottom: 6 }}>
            <span style={{ flex: 1, color: C.text2, fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: "'JetBrains Mono', monospace" }}>{url}</span>
            <button className="delete-btn" onClick={() => setUrls(prev => prev.filter((_, i) => i !== idx))} style={{ background: 'none', border: 'none', color: C.text2, cursor: 'pointer', fontSize: 13, transition: 'color 0.15s' }}>{IC.close}</button>
          </div>
        ))}
      </div>
    </div>
  </ThemeContext.Provider>
  );
}

export default App;
