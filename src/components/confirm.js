// src/components/confirm.js — ask before every major change (sign out, delete, cancel, refund, approve…).
// The popup itself is <ConfirmHost /> (mounted once in main.jsx); these helpers resolve when the person answers.
//
//   if (!(await confirmAction(tl('Delete {0}?', { 0: name })))) return;
//   if (!(await confirmAction({ title, message, confirmText, danger: true }))) return;
//   const reason = await promptAction({ message, placeholder: tl('Reason (optional)') });   // null = cancelled
//   const ok = await promptAction({ message, mustType: 'DELETE' });                       // null unless typed

let show = null;          // set by the mounted host
const queue = [];
let nextId = 1;

function open(req) {
  return new Promise((resolve) => {
    const item = { ...req, id: nextId++, resolve };
    if (show) show(item); else queue.push(item);
  });
}

/** The host registers here; anything asked before it mounted is shown then. */
export function registerHost(fn) {
  show = fn;
  if (fn) queue.splice(0).forEach((q) => fn(q));
}

/** Ask before a major change. Resolves true (go ahead) or false. A plain string is the message. */
export function confirmAction(opts) {
  const o = typeof opts === 'string' ? { message: opts } : (opts || {});
  return open({ kind: 'confirm', ...o });
}

/** Ask for a typed answer. Resolves the text ('' allowed), or null when cancelled. */
export function promptAction(opts) {
  return open({ kind: 'prompt', ...(typeof opts === 'string' ? { message: opts } : opts) });
}
