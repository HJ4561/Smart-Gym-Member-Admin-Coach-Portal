// Clock in / clock out — on every staff start page (admin, coach, front desk, shop, nutrition). Once the
// admin has set the gym's location, the browser's location is sent so the server can check they're at
// the gym. The owner sees everyone's hours on the owner dashboard.
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { clockService, currentPosition } from '../services/ownerService';
import { errorMessage } from '../utils/apiError';
import { tl, locale } from '../i18n';
import { confirmAction } from './confirm';

const card = 'bg-[#0e0e0f] border border-[#1a1a1e] rounded-xl';
const hm = (m) => (m >= 60 ? tl('{0} h {1} min', { 0: Math.floor(m / 60), 1: m % 60 }) : tl('{0} min', { 0: m || 0 }));
const when = (iso) => new Date(iso).toLocaleString(locale, { weekday: 'short', hour: '2-digit', minute: '2-digit' });

export default function ClockCard() {
  const [s, setS] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const load = useCallback(() => { clockService.status().then(setS).catch((e) => setErr(errorMessage(e))); }, []);
  useEffect(() => { load(); }, [load]);

  const press = async () => {
    const action = s?.on_shift ? 'out' : 'in';
    if (action === 'out' && !(await confirmAction({ title: tl('Clock out'), confirmText: tl('Clock out'), message: tl('Clock out and end your shift?') }))) return;
    setBusy(true); setErr('');
    try {
      const where = s?.location_required ? await currentPosition() : {};
      setS(await clockService.clock(action, where));
      toast.success(action === 'in' ? tl('Clocked in. Have a good shift!') : tl('Clocked out. See you next time.'));
    } catch (e) {
      setErr(e?.response ? errorMessage(e) : tl(e?.message || 'Something went wrong. Please try again.'));
    } finally { setBusy(false); }
  };

  if (!s) return null;   // not loaded (or the server can't say yet): stay out of the way
  return (
    <section className={`${card} p-4 flex flex-col sm:flex-row sm:items-center gap-3 ${s.on_shift ? 'border-emerald-500/40' : ''}`} aria-label={tl('Clock in / clock out')}>
      <span className={`material-symbols-outlined text-[28px] ${s.on_shift ? 'text-emerald-400' : 'text-primary'}`} aria-hidden="true">{s.on_shift ? 'timer' : 'schedule'}</span>
      <div className="flex-1 min-w-0">
        <div className="text-on-surface font-bold">{s.on_shift ? tl('On shift') : tl('Not clocked in')}
          {s.location_required && <span className="ms-2 text-[10px] uppercase tracking-wider text-on-surface-variant border border-[#2a2a2e] rounded px-1.5 py-0.5">{tl('At the gym')}</span>}</div>
        <div className="text-[12px] text-on-surface-variant">
          {s.on_shift ? tl('Since {0}', { 0: when(s.since) }) : s.shift_start ? tl('Your shift: {0}–{1}', { 0: s.shift_start, 1: s.shift_end || '—' }) : tl('Tap to start your shift.')}
          {' · '}{tl('Today')}: <b className="text-on-surface">{hm(s.today_minutes)}</b> · {tl('This month')}: <b className="text-on-surface">{hm(s.month_minutes)}</b>
        </div>
        {err && <p className="text-error text-[12px] mt-1" role="alert">{err}</p>}
      </div>
      <button type="button" onClick={press} disabled={busy}
        className={`px-5 py-2.5 rounded-lg text-[12px] font-bold uppercase tracking-wider inline-flex items-center justify-center gap-2 disabled:opacity-60 ${
          s.on_shift ? 'border border-[#2a2a2e] text-on-surface hover:bg-white/5' : 'bg-primary-container text-on-primary-container hover:brightness-110'}`}>
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{s.on_shift ? 'logout' : 'login'}</span>
        {busy ? tl('Saving…') : s.on_shift ? tl('Clock out') : tl('Clock in')}
      </button>
    </section>
  );
}
