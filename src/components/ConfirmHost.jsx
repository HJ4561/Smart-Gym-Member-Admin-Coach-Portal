// src/components/ConfirmHost.jsx — the "are you sure?" popup shown before every major change (sign out,
// delete, cancel, refund, approve…), styled like the portal instead of the browser's grey box.
// Ask with confirmAction / promptAction from ./confirm:
//
//   if (!(await confirmAction(tl('Delete {0}?', { 0: name })))) return;
//   if (!(await confirmAction({ title, message, confirmText, danger: true }))) return;
//   const reason = await promptAction({ message, placeholder: tl('Reason (optional)') });   // null = cancelled
//   const ok = await promptAction({ message, mustType: 'DELETE' });                       // null unless typed
//
// <ConfirmHost /> is mounted once (main.jsx); the helpers resolve when the person answers.
import { useEffect, useRef, useState } from 'react';
import { registerHost } from './confirm';
import { tl } from '../i18n';

const DANGER = /^(delete|remove|cancel|deactivate|refund|reject|reset|turn off|throw away|give .* a new qr|issue a debit|mark .* as not)/i;

/** Sensible button text when a caller only gives the message. */
function defaults(item) {
  const m = String(item.message || '').trim();
  const first = m.split(/\s+/)[0]?.replace(/[^\p{L}]/gu, '').toLowerCase();
  const words = { delete: 'Delete', remove: 'Remove', cancel: 'Yes, cancel', deactivate: 'Deactivate', refund: 'Refund',
    reject: 'Reject', reset: 'Reset', approve: 'Approve', email: 'Send', issue: 'Issue', throw: 'Throw away', give: 'Make a new code' };
  return {
    title: item.title || tl('Are you sure?'),
    confirmText: item.confirmText || tl(words[first] || 'Confirm'),
    danger: item.danger ?? DANGER.test(m),
  };
}

function Dialog({ item, onAnswer }) {
  const [text, setText] = useState('');
  const inputRef = useRef(null);
  const okRef = useRef(null);
  const d = defaults(item);
  const typedOk = !item.mustType || text.trim().toUpperCase() === String(item.mustType).toUpperCase();
  const answer = (yes) => {
    if (yes && !typedOk) return;
    onAnswer(item.kind === 'prompt' ? (yes ? text : null) : !!yes);
  };
  useEffect(() => {
    const t = setTimeout(() => (item.kind === 'prompt' ? inputRef.current : okRef.current)?.focus(), 30);
    const onKey = (e) => { if (e.key === 'Escape') onAnswer(item.kind === 'prompt' ? null : false); };
    window.addEventListener('keydown', onKey);
    return () => { clearTimeout(t); window.removeEventListener('keydown', onKey); };
  }, [item, onAnswer]);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4" role="presentation">
      <div className="absolute inset-0 bg-black/70" onClick={() => answer(false)} aria-hidden="true" />
      <div role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-message"
        className="relative w-full max-w-md bg-[#141416] border border-[#2a2a2e] rounded-xl shadow-2xl p-5 flex flex-col gap-3">
        <div className="flex items-start gap-3">
          <span className={`material-symbols-outlined text-[26px] ${d.danger ? 'text-rose-400' : 'text-primary'}`} aria-hidden="true">{d.danger ? 'warning' : 'help'}</span>
          <div className="min-w-0">
            <h2 id="confirm-title" className="text-on-surface font-bold text-[16px]">{d.title}</h2>
            <p id="confirm-message" className="text-on-surface-variant text-[13px] mt-1 whitespace-pre-line">{item.message}</p>
          </div>
        </div>
        {item.kind === 'prompt' && (
          <form onSubmit={(e) => { e.preventDefault(); answer(true); }}>
            <input ref={inputRef} value={text} onChange={(e) => setText(e.target.value)}
              placeholder={item.mustType ? tl('Type {0}', { 0: item.mustType }) : (item.placeholder || '')} aria-label={item.placeholder || tl('Your answer')}
              className="w-full bg-[#0e0e0f] border border-[#2a2a2e] rounded-lg px-3 py-2.5 text-on-surface text-[14px] focus:outline-none focus:border-primary-container" />
          </form>
        )}
        <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 mt-1">
          <button type="button" onClick={() => answer(false)}
            className="px-4 py-2.5 rounded-lg border border-[#2a2a2e] text-on-surface text-[12px] font-bold uppercase tracking-wider hover:bg-white/5">
            {item.cancelText || tl('Go back')}
          </button>
          <button ref={okRef} type="button" onClick={() => answer(true)} disabled={!typedOk}
            className={`px-4 py-2.5 rounded-lg text-[12px] font-bold uppercase tracking-wider disabled:opacity-50 ${
              d.danger ? 'bg-rose-600 text-white hover:bg-rose-500' : 'bg-primary-container text-on-primary-container hover:brightness-110'}`}>
            {d.confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

/** Mounted once (main.jsx): shows the questions one at a time. */
export default function ConfirmHost() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    registerHost((item) => setItems((list) => [...list, item]));
    return () => registerHost(null);
  }, []);
  const current = items[0];
  if (!current) return null;
  return (
    <Dialog key={current.id} item={current} onAnswer={(value) => {
      current.resolve(value);
      setItems((list) => list.slice(1));
    }} />
  );
}
