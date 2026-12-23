// Admin → Staff: where the gym is, so staff can only clock in and out there. "Use my location" while
// standing in the gym is the easy way to set it.
import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { clockService, currentPosition } from '../../services/ownerService';
import { errorMessage } from '../../utils/apiError';
import { tl } from '../../i18n';
import { confirmAction } from '../confirm';

const card = 'bg-[#0e0e0f] border border-[#1a1a1e] rounded-xl';
const btn = 'px-3 py-2 rounded-lg text-[11px] font-bold uppercase tracking-wider inline-flex items-center gap-1.5 disabled:opacity-60';

export default function ClockLocation() {
  const [loc, setLoc] = useState(null);
  const [radius, setRadius] = useState('150');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  useEffect(() => {
    clockService.location().then((l) => { setLoc(l); setRadius(String(l.radius_m || l.default_radius_m || 150)); }).catch((e) => setErr(errorMessage(e)));
  }, []);
  const save = async (body) => {
    setBusy(true); setErr('');
    try { setLoc(await clockService.setLocation(body)); toast.success(tl('Saved')); } catch (e) {
      setErr(e?.response ? errorMessage(e) : tl(e?.message || 'Something went wrong. Please try again.'));
    } finally { setBusy(false); }
  };
  const useHere = async () => {
    setBusy(true);
    try { const p = await currentPosition(); await save({ lat: p.lat, lng: p.lng, radius_m: Number(radius) || 150 }); } catch (e) {
      setErr(tl(e?.message || 'Something went wrong. Please try again.')); setBusy(false);
    }
  };
  if (!loc) return err ? <p className="text-error text-[13px]">{err}</p> : null;
  return (
    <section className={`${card} p-4 flex flex-col gap-2`} aria-label={tl('Clock-in location')}>
      <h2 className="text-on-surface font-bold">{tl('Clock-in location')}</h2>
      <p className="text-[12px] text-on-surface-variant">
        {loc.set ? tl('Staff can clock in and out only within {0} m of the gym.', { 0: loc.radius_m }) : tl('Not set: staff can clock in from anywhere. Stand in the gym and tap “Use my location”.')}
        {loc.set && <> · <a className="text-primary underline" href={`https://maps.google.com/?q=${loc.lat},${loc.lng}`} target="_blank" rel="noreferrer">{tl('See it on the map')}</a></>}
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1 text-[11px] uppercase tracking-wider text-on-surface-variant">{tl('Allowed distance (metres)')}
          <input value={radius} onChange={(e) => setRadius(e.target.value.replace(/\D/g, ''))} inputMode="numeric"
            className="w-32 bg-[#131316] border border-[#2a2a2e] rounded-lg px-3 py-2 text-on-surface text-[14px] normal-case tracking-normal" />
        </label>
        <button type="button" disabled={busy} onClick={useHere} className={`${btn} bg-primary-container text-on-primary-container`}>
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">my_location</span>{tl('Use my location')}</button>
        {loc.set && <button type="button" disabled={busy} onClick={() => save({ lat: loc.lat, lng: loc.lng, radius_m: Number(radius) || 150 })} className={`${btn} border border-[#2a2a2e] text-on-surface`}>{tl('Save distance')}</button>}
        {loc.set && <button type="button" disabled={busy} onClick={async () => await confirmAction(tl('Remove the gym location?')) && save({ clear: true })} className={`${btn} border border-rose-500/40 text-rose-400`}>{tl('Remove')}</button>}
      </div>
      {err && <p className="text-error text-[12px]" role="alert">{err}</p>}
    </section>
  );
}
