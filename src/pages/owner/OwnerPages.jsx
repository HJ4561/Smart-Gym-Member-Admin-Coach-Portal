// src/pages/owner/OwnerPages.jsx — the owner dashboard: both gyms' numbers (or one at a time), read-only.
// Overview · Members & visits · Revenue · Staff. All figures and forecasts come from
// GET /api/owner/dashboard/?side= (the backend explains how each is counted).
import { useCallback, useEffect, useState } from 'react';
import { PageHeader } from '../../components/site/SiteUi';
import { ownerService } from '../../services/ownerService';
import { formatSAR } from '../../utils/money';
import { errorMessage } from '../../utils/apiError';
import { tl, isAr, locale } from '../../i18n';
import { card, Page, Section, Skeleton, Tabs } from '../coach/ui';

// ------------------------------------------------------------------ data (shared by the four pages)
const FRESH_MS = 3 * 60 * 1000;
const cache = {};
let currentSide = 'all';
const SIDE_EVENT = 'owner:side';

function useOwner() {
  const [side, setSideState] = useState(currentSide);
  const [state, setState] = useState(() => ({ data: cache[currentSide]?.data || null, loading: !cache[currentSide], error: '' }));
  const load = useCallback(async (s, force = false) => {
    const hit = cache[s];
    if (hit && !force && Date.now() - hit.at < FRESH_MS) { setState({ data: hit.data, loading: false, error: '' }); return; }
    setState((x) => ({ ...x, loading: true, error: '' }));
    try {
      const data = await ownerService.dashboard(s);
      cache[s] = { data, at: Date.now() };
      if (s === currentSide) setState({ data, loading: false, error: '' });
    } catch (e) {
      if (s === currentSide) setState((x) => ({ ...x, loading: false, error: errorMessage(e) }));
    }
  }, []);
  useEffect(() => {
    load(currentSide);
    const onSide = (e) => { setSideState(e.detail); setState({ data: cache[e.detail]?.data || null, loading: true, error: '' }); load(e.detail); };
    window.addEventListener(SIDE_EVENT, onSide);
    return () => window.removeEventListener(SIDE_EVENT, onSide);
  }, [load]);
  const setSide = (s) => { currentSide = s; window.dispatchEvent(new CustomEvent(SIDE_EVENT, { detail: s })); };
  return { side, setSide, ...state, refresh: () => load(currentSide, true) };
}

// ------------------------------------------------------------------ formatting
const MONTHS_AR = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthName = (key, withYear = false) => {
  const [y, m] = String(key).split('-').map(Number);
  const n = (isAr ? MONTHS_AR : MONTHS_EN)[(m || 1) - 1];
  return withYear ? `${n} ${y}` : n;
};
const DAYS = () => [tl('Sun'), tl('Mon'), tl('Tue'), tl('Wed'), tl('Thu'), tl('Fri'), tl('Sat')];
const money = (v) => formatSAR(v ?? 0);
const num = (v) => (v == null ? '—' : Number(v).toLocaleString('en-US'));
const mins = (v) => (v == null ? '—' : `${v} ${tl('min')}`);
const pct = (v) => (v == null ? '—' : `${v}%`);
const when = (iso) => (iso ? new Date(iso).toLocaleString(locale, { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');

// ------------------------------------------------------------------ pieces
// Until the first load says which branches exist (the server's list grows as branches are added).
const DEFAULT_BRANCHES = [{ id: 'male', name: 'Male gym', name_ar: 'نادي الرجال' }, { id: 'female', name: 'Female gym', name_ar: 'نادي السيدات' }];
const branchName = (b) => (b ? (isAr ? b.name_ar || b.name : b.name) : '');
const branchById = (branches, id) => branchName((branches || DEFAULT_BRANCHES).find((b) => b.id === id)) || id;

/** All branches together, or one at a time. */
function SideSwitch({ side, setSide, branches }) {
  const list = branches || DEFAULT_BRANCHES;
  return <Tabs value={side} onChange={setSide} options={[['all', list.length > 2 ? tl('All branches') : tl('Both gyms')], ...list.map((b) => [b.id, branchName(b)])]} />;
}

function Change({ value, goodWhenUp = true, label }) {
  if (value == null) return <span className="text-[11px] text-on-surface-variant">{label ? `${label} —` : '—'}</span>;
  const up = value > 0;
  const good = value === 0 ? null : up === goodWhenUp;
  const tone = good == null ? 'text-on-surface-variant' : good ? 'text-emerald-400' : 'text-rose-400';
  return (
    <span className={`text-[11px] inline-flex items-center gap-1 ${tone}`}>
      <span className="material-symbols-outlined text-[14px]" aria-hidden="true">{value === 0 ? 'trending_flat' : up ? 'trending_up' : 'trending_down'}</span>
      {`${up ? '+' : ''}${value}%`}{label ? ` ${label}` : ''}
    </span>
  );
}

function Kpi({ label, value, icon, children }) {
  return (
    <div className={`${card} p-4 flex flex-col gap-1 min-w-0`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] uppercase tracking-widest text-on-surface-variant">{label}</span>
        {icon && <span className="material-symbols-outlined text-primary text-[18px]" aria-hidden="true">{icon}</span>}
      </div>
      <div className="text-[22px] font-bold text-on-surface leading-tight break-words">{value}</div>
      {children}
    </div>
  );
}

const Muted = ({ children }) => <span className="text-[11px] text-on-surface-variant">{children}</span>;

const METHOD = {
  seasonal: 'Based on the same months last year, adjusted for this year’s growth.',
  trend: 'Based on the trend of recent months. Once there are two full years of history, it also follows the seasons (the same months last year).',
  too_little: 'There is very little history yet, so this is the average so far with a wide range.',
};
function MethodNote({ method }) {
  return (
    <p className="text-[12px] text-sky-300 bg-sky-500/10 border border-sky-500/30 rounded-lg px-3 py-2 flex gap-2">
      <span className="material-symbols-outlined text-[16px]" aria-hidden="true">insights</span>{tl(METHOD[method] || METHOD.trend)}
    </p>
  );
}

function ForecastCard({ title, icon, f, format = num, goodWhenUp = true }) {
  if (!f) return null;
  return (
    <Kpi label={title} value={format(f.value)} icon={icon}>
      {f.low != null && <Muted>{tl('Likely {0} – {1}', { 0: format(f.low), 1: format(f.high) })}</Muted>}
      {f.last_12 != null && <Muted>{tl('Last 12 months: {0}', { 0: format(f.last_12) })}</Muted>}
      {f.change_pct !== undefined && <Change value={f.change_pct} goodWhenUp={goodWhenUp} />}
    </Kpi>
  );
}

function trendData(monthly, forecastMonths, key, past = 12, ahead = 6) {
  return [
    ...(monthly || []).slice(-past).map((m) => ({ label: monthName(m.month, true), short: monthName(m.month), value: m[key], partial: m.partial })),
    ...(forecastMonths || []).slice(0, ahead).map((m) => ({ label: monthName(m.month, true), short: monthName(m.month), value: m[key]?.value, low: m[key]?.low, high: m[key]?.high, forecast: true })),
  ];
}

// ------------------------------------------------------------------ charts (one measure, one axis)
/** Actual months as solid bars, forecast months pale with a line for the likely range. Hover/tap to read. */
function TrendBars({ data, format = num, height = 150 }) {
  const [sel, setSel] = useState(null);
  const max = Math.max(1, ...data.map((d) => Math.max(Number(d.value) || 0, Number(d.high) || 0)));
  const y = (v) => ((Number(v) || 0) / max) * (height - 6);
  const p = sel != null ? data[sel] : null;
  const anyForecast = data.some((d) => d.forecast);
  return (
    <div>
      <p className="text-[11px] text-on-surface-variant min-h-[16px] mb-1" aria-live="polite">
        {p ? `${p.label}: ${format(p.value)}${p.forecast ? ` (${tl('likely')} ${format(p.low)}–${format(p.high)})` : ''}${p.partial ? ` · ${tl('so far')}` : ''}` : tl('Point at a bar to see its number.')}
      </p>
      <div className="flex items-end gap-[3px]" style={{ height }} onMouseLeave={() => setSel(null)}>
        {data.map((d, i) => (
          <button key={i} type="button" onMouseEnter={() => setSel(i)} onFocus={() => setSel(i)} onClick={() => setSel(i)}
            aria-label={`${d.label} ${format(d.value)}`} className="relative flex-1 h-full flex items-end justify-center">
            {d.forecast && d.high != null && (
              <span className="absolute w-[2px] rounded bg-outline" style={{ bottom: y(d.low), height: Math.max(2, y(d.high) - y(d.low)) }} />
            )}
            <span className={`w-[70%] rounded-t ${d.forecast ? 'bg-primary-container/25 border border-dashed border-primary-container/70' : 'bg-primary-container'} ${sel == null || sel === i ? '' : 'opacity-50'}`}
              style={{ height: Math.max(2, y(d.value)) }} />
          </button>
        ))}
      </div>
      <div className="flex gap-[3px] mt-1">
        {data.map((d, i) => <span key={i} className="flex-1 text-center text-[9px] text-on-surface-variant truncate">{d.short}</span>)}
      </div>
      <div className="flex gap-4 mt-2 text-[11px] text-on-surface-variant">
        <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-primary-container" />{tl('Actual')}</span>
        {anyForecast && <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-sm bg-primary-container/25 border border-dashed border-primary-container/70" />{tl('Forecast · line = likely range')}</span>}
      </div>
    </div>
  );
}

function PairBars({ data, series, height = 120 }) {
  const [sel, setSel] = useState(null);
  const max = Math.max(1, ...data.flatMap((d) => series.map((s) => Number(d[s.key]) || 0)));
  const p = sel != null ? data[sel] : null;
  return (
    <div>
      <p className="text-[11px] text-on-surface-variant min-h-[16px] mb-1" aria-live="polite">
        {p ? `${p.label}: ${series.map((s) => `${s.label} ${p[s.key] ?? 0}`).join(' · ')}` : tl('Point at a month to see its numbers.')}
      </p>
      <div className="flex items-end gap-1" style={{ height }} onMouseLeave={() => setSel(null)}>
        {data.map((d, i) => (
          <button key={i} type="button" onMouseEnter={() => setSel(i)} onFocus={() => setSel(i)} onClick={() => setSel(i)}
            className={`flex-1 h-full flex items-end justify-center gap-[2px] ${sel == null || sel === i ? '' : 'opacity-50'}`}>
            {series.map((s) => <span key={s.key} className={`w-[40%] rounded-t ${s.className}`} style={{ height: Math.max(2, ((Number(d[s.key]) || 0) / max) * (height - 4)) }} />)}
          </button>
        ))}
      </div>
      <div className="flex gap-1 mt-1">{data.map((d, i) => <span key={i} className="flex-1 text-center text-[9px] text-on-surface-variant truncate">{d.short}</span>)}</div>
      <div className="flex gap-4 mt-2 text-[11px] text-on-surface-variant">
        {series.map((s) => <span key={s.key} className="inline-flex items-center gap-1.5"><span className={`w-2.5 h-2.5 rounded-sm ${s.className}`} />{s.label}</span>)}
      </div>
    </div>
  );
}

function Bars({ data, highlight, height = 100, labelEvery = 1, format = num }) {
  const [sel, setSel] = useState(null);
  const max = Math.max(1, ...data.map((d) => Number(d.value) || 0));
  const p = sel != null ? data[sel] : null;
  return (
    <div>
      <p className="text-[11px] text-on-surface-variant min-h-[16px] mb-1">{p ? `${p.label}: ${format(p.value)}` : ' '}</p>
      <div className="flex items-end gap-[2px]" style={{ height }} onMouseLeave={() => setSel(null)}>
        {data.map((d, i) => (
          <button key={i} type="button" onMouseEnter={() => setSel(i)} onFocus={() => setSel(i)} onClick={() => setSel(i)} aria-label={`${d.label} ${format(d.value)}`}
            className="flex-1 h-full flex items-end justify-center">
            <span className={`w-[72%] rounded-t ${highlight === i ? 'bg-primary' : 'bg-primary-container'}`} style={{ height: Math.max(2, ((Number(d.value) || 0) / max) * (height - 4)) }} />
          </button>
        ))}
      </div>
      <div className="flex gap-[2px] mt-1">{data.map((d, i) => <span key={i} className="flex-1 text-center text-[9px] text-on-surface-variant truncate">{i % labelEvery === 0 ? d.label : ''}</span>)}</div>
    </div>
  );
}

function ShareBars({ rows, format = num }) {
  const sum = rows.reduce((t, r) => t + (Number(r.value) || 0), 0);
  return (
    <div className="flex flex-col gap-2.5">
      {rows.map((r) => {
        const share = sum ? Math.round(((Number(r.value) || 0) / sum) * 100) : 0;
        return (
          <div key={r.label} className="flex flex-col gap-1">
            <div className="flex justify-between gap-2 text-[13px]"><span className="text-on-surface truncate">{r.label}</span><span className="text-on-surface-variant whitespace-nowrap">{format(r.value)} · {share}%</span></div>
            <div className="h-1.5 rounded bg-surface-container-highest overflow-hidden"><div className="h-full bg-primary-container" style={{ width: `${share}%` }} /></div>
          </div>
        );
      })}
    </div>
  );
}

// ------------------------------------------------------------------ frame
function OwnerFrame({ title, subtitle, children }) {
  const o = useOwner();
  return (
    <Page>
      <PageHeader title={title} subtitle={subtitle}>
        <button type="button" onClick={o.refresh} className="px-3 py-2 rounded-lg border border-[#2a2a2e] text-[11px] font-bold uppercase tracking-wider text-on-surface-variant hover:text-on-surface inline-flex items-center gap-1.5">
          <span className={`material-symbols-outlined text-[16px] ${o.loading ? 'animate-spin' : ''}`} aria-hidden="true">refresh</span>{tl('Refresh')}
        </button>
      </PageHeader>
      <SideSwitch side={o.side} setSide={o.setSide} branches={o.data?.branches} />
      {o.error && <p className="text-error text-[13px]" role="alert">{o.error}</p>}
      {!o.data ? <Skeleton rows={4} h="h-24" /> : children(o.data, o.side)}
    </Page>
  );
}

const grid = 'grid grid-cols-2 lg:grid-cols-4 gap-3';

// ------------------------------------------------------------------ pages
export function OwnerOverview() {
  return (
    <OwnerFrame title={tl('Owner dashboard')} subtitle={tl('Both gyms at a glance: members, renewals, revenue, visits and staff, with the next 12 months forecast.')}>
      {(d, side) => {
        const k = d.kpis;
        const f = d.forecast;
        const by = d.by_branch;
        const list = (d.branches || []).filter((b) => by && by[b.id]);
        return (
          <>
            <Section title={tl('This month')}>
              <div className={grid}>
                <Kpi label={tl('Active members')} value={num(k.active_members)} icon="groups"><Muted>{tl('{0} members in total', { 0: num(k.members_total) })}</Muted></Kpi>
                <Kpi label={tl('New members')} value={num(k.new_this_month)} icon="person_add"><Change value={k.new_change_pct} label={tl('vs the same days last month')} /></Kpi>
                <Kpi label={tl('Renewed')} value={num(k.renewals_this_month)} icon="autorenew"><Muted>{tl('{0} didn’t renew', { 0: num(k.not_renewed_this_month) })}</Muted></Kpi>
                <Kpi label={tl('Renewal rate (3 months)')} value={pct(k.renewal_rate_3m)} icon="verified" />
                <Kpi label={tl('Revenue')} value={money(k.revenue_this_month)} icon="payments"><Change value={k.revenue_change_pct} label={tl('vs the same days last month')} /></Kpi>
                <Kpi label={tl('Revenue this year')} value={money(k.revenue_this_year)} icon="account_balance" />
                <Kpi label={tl('Average visit')} value={mins(k.avg_visit_minutes_30d)} icon="timer"><Muted>{tl('Last 30 days')}</Muted></Kpi>
                <Kpi label={tl('In the gym now')} value={num(k.in_gym_now)} icon="sensor_door" />
                <Kpi label={tl('Staff on shift')} value={`${num(k.on_shift_now)} / ${num(k.staff_total)}`} icon="badge"><Muted>{tl('{0} coaches', { 0: num(k.coaches) })}</Muted></Kpi>
                <Kpi label={tl('Hours in the gym')} value={num(k.hours_in_gym_this_month)} icon="schedule"><Muted>{tl('{0} visits', { 0: num(k.visits_this_month) })}</Muted></Kpi>
              </div>
            </Section>
            <Section title={tl('Next 12 months (forecast)')}>
              <MethodNote method={f.methods.new_members} />
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                <ForecastCard title={tl('New members')} icon="person_add" f={f.next_12.new_members} />
                <ForecastCard title={tl('Revenue')} icon="payments" f={f.next_12.revenue} format={money} />
                <ForecastCard title={tl('Renewals')} icon="autorenew" f={f.next_12.renewals} />
                <ForecastCard title={tl('Won’t renew')} icon="person_remove" f={f.next_12.not_renewed} goodWhenUp={false} />
                <ForecastCard title={tl('Visits')} icon="login" f={f.next_12.visits} />
                <ForecastCard title={tl('Hours in the gym')} icon="schedule" f={f.next_12.hours_in_gym} />
              </div>
              <p className="text-[13px] text-on-surface">
                {tl('Expected renewal rate: {0}', { 0: pct(f.next_12.renewal_rate?.value) })}
                <span className="text-on-surface-variant"> · {tl('Last 12 months: {0}', { 0: pct(f.next_12.renewal_rate?.last_12) })}
                  {f.next_12.avg_visit_minutes ? ` · ${tl('Expected average visit: {0}', { 0: mins(f.next_12.avg_visit_minutes) })}` : ''}</span>
              </p>
            </Section>
            {side === 'all' && by && (
              <Section title={list.length > 2 ? tl('Branches side by side') : tl('Male vs female gym')}>
                <div className="overflow-x-auto">
                  <table className="w-full text-[13px]">
                    <thead><tr className="text-on-surface-variant text-[11px] uppercase tracking-wider"><th className="text-start py-2" />
                      {list.map((b) => <th key={b.id} className="text-end py-2">{branchName(b)}</th>)}</tr></thead>
                    <tbody>
                      {[[tl('Active members'), (x) => num(x.active_members)], [tl('New this month'), (x) => num(x.new_this_month)],
                        [tl('Renewal rate (3 months)'), (x) => pct(x.renewal_rate_3m)], [tl('Revenue this month'), (x) => money(x.revenue_this_month)],
                        [tl('Revenue this year'), (x) => money(x.revenue_this_year)], [tl('Average visit (30 days)'), (x) => mins(x.avg_visit_minutes_30d)],
                        [tl('In the gym now'), (x) => num(x.in_gym_now)], [tl('Staff'), (x) => `${num(x.staff_total)} · ${tl('{0} on shift', { 0: x.on_shift_now })}`]]
                        .map(([label, fmt]) => (
                          <tr key={label} className="border-t border-[#1a1a1e]"><td className="py-2 text-on-surface-variant">{label}</td>
                            {list.map((b) => <td key={b.id} className="py-2 text-end text-on-surface">{fmt(by[b.id])}</td>)}</tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </Section>
            )}
            <p className="text-[11px] text-outline text-center">{tl('Updated {0}', { 0: when(d.generated_at) })}</p>
          </>
        );
      }}
    </OwnerFrame>
  );
}

export function OwnerMembers() {
  return (
    <OwnerFrame title={tl('Members & visits')} subtitle={tl('Who joins, who renews, who doesn’t, and how members use the gym.')}>
      {(d) => {
        const { monthly, forecast: f, visits: v } = d;
        const last12 = monthly.slice(-12).map((m) => ({ ...m, label: monthName(m.month, true), short: monthName(m.month) }));
        const dur = v.duration_buckets || {};
        const hour = (h) => `${String(h).padStart(2, '0')}:00`;
        return (
          <>
            <Section title={tl('New members per month')}>
              <TrendBars data={trendData(monthly, f.months, 'new_members')} />
              <div className="grid grid-cols-2 gap-3">
                <ForecastCard title={tl('Expected next 12 months')} icon="person_add" f={f.next_12.new_members} />
                <Kpi label={tl('This month so far')} value={num(monthly.at(-1).new_members)} icon="today">
                  <Muted>{tl('Expected for the whole month: {0}', { 0: num(f.this_month.new_members?.value) })}</Muted>
                </Kpi>
              </div>
              <MethodNote method={f.methods.new_members} />
            </Section>
            <Section title={tl('Renewed vs didn’t renew')}>
              <PairBars data={last12} series={[{ key: 'renewals', label: tl('Renewed'), className: 'bg-primary-container' }, { key: 'not_renewed', label: tl('Didn’t renew'), className: 'bg-outline' }]} />
              <Muted>{tl('Renewal rate by month')}: {last12.filter((m) => m.renewal_rate != null).slice(-6).map((m) => `${m.short} ${pct(m.renewal_rate)}`).join(' · ') || '—'}</Muted>
              <div className="grid grid-cols-2 gap-3">
                <ForecastCard title={tl('Renewals expected (12 months)')} icon="autorenew" f={f.next_12.renewals} />
                <ForecastCard title={tl('Expected not to renew')} icon="person_remove" f={f.next_12.not_renewed} goodWhenUp={false} />
              </div>
            </Section>
            <Section title={tl('Active members at month end')}>
              <Bars data={last12.map((m) => ({ label: m.short, value: m.active_end }))} />
              <Muted>{tl('Now: {0} active', { 0: num(d.kpis.active_members) })}</Muted>
            </Section>
            <Section title={tl('Time spent in the gym')}>
              <div className="grid grid-cols-2 gap-3">
                <Kpi label={tl('Average visit (30 days)')} value={mins(v.avg_visit_minutes_30d)} icon="timer">
                  <Change value={v.avg_visit_minutes_prev_30d ? Math.round((v.avg_visit_minutes_30d - v.avg_visit_minutes_prev_30d) / v.avg_visit_minutes_prev_30d * 100) : null} label={tl('vs the 30 days before')} />
                </Kpi>
                <ForecastCard title={tl('Hours in the gym, next 12 months')} icon="schedule" f={f.next_12.hours_in_gym} />
              </div>
              <h3 className="text-on-surface font-bold text-[14px] mt-2">{tl('How long members stay')}</h3>
              <ShareBars rows={[{ label: tl('Under 30 min'), value: dur.under_30 || 0 }, { label: tl('30–60 min'), value: dur['30_60'] || 0 },
                { label: tl('1–1.5 hours'), value: dur['60_90'] || 0 }, { label: tl('1.5–2 hours'), value: dur['90_120'] || 0 }, { label: tl('Over 2 hours'), value: dur.over_120 || 0 }]} />
              <Muted>{tl('Visits in the last {0} days that were checked out.', { 0: v.days })}</Muted>
              <h3 className="text-on-surface font-bold text-[14px] mt-2">{tl('Hours in the gym per month')}</h3>
              <TrendBars data={trendData(monthly, f.months, 'hours_in_gym')} />
            </Section>
            <Section title={tl('When members come')}>
              <h3 className="text-on-surface font-bold text-[14px]">{tl('Check-ins by hour')}</h3>
              <Bars data={v.by_hour.map((n, h) => ({ label: String(h), value: n }))} labelEvery={3} highlight={v.busiest_hour} />
              <Muted>{v.busiest_hour != null ? tl('Busiest: {0}', { 0: hour(v.busiest_hour) }) : tl('No check-ins yet.')}</Muted>
              <h3 className="text-on-surface font-bold text-[14px] mt-2">{tl('Check-ins by day')}</h3>
              <Bars data={v.by_weekday.map((n, i) => ({ label: DAYS()[i], value: n }))} highlight={v.busiest_weekday} />
              <Muted>{v.busiest_weekday != null ? tl('Busiest: {0}', { 0: DAYS()[v.busiest_weekday] }) : tl('No check-ins yet.')} · {tl('Last {0} days', { 0: v.days })}</Muted>
            </Section>
          </>
        );
      }}
    </OwnerFrame>
  );
}

const KINDS = { subscription: 'Memberships & add-ons', coaching: 'Coaching, courses & classes', retail: 'Shop', topup: 'Locker credit', recovery: 'Recovery' };
const byType = (months) => {
  const sum = {};
  months.forEach((m) => Object.entries(m.revenue_by_type || {}).forEach(([k, v]) => { sum[k] = (sum[k] || 0) + v; }));
  return Object.entries(sum).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ label: tl(KINDS[k] || k), value: Math.round(v) }));
};

export function OwnerRevenue() {
  return (
    <OwnerFrame title={tl('Revenue')} subtitle={tl('Settled payments minus refunds, in SAR.')}>
      {(d) => {
        const { monthly, forecast: f, kpis: k } = d;
        return (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Kpi label={tl('This month so far')} value={money(k.revenue_this_month)} icon="payments">
                <Change value={k.revenue_change_pct} label={tl('vs the same days last month')} />
                <Muted>{tl('Expected for the whole month: {0}', { 0: money(f.this_month.revenue?.value) })}</Muted>
              </Kpi>
              <Kpi label={tl('Revenue this year')} value={money(k.revenue_this_year)} icon="account_balance" />
            </div>
            <Section title={tl('Revenue per month')}><TrendBars data={trendData(monthly, f.months, 'revenue')} format={money} /></Section>
            <Section title={tl('Next 12 months (forecast)')}>
              <div className="grid grid-cols-2 gap-3">
                <ForecastCard title={tl('Expected revenue')} icon="trending_up" f={f.next_12.revenue} format={money} />
                <ForecastCard title={tl('Expected renewals')} icon="autorenew" f={f.next_12.renewals} />
              </div>
              <MethodNote method={f.methods.revenue} />
            </Section>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <Section title={tl('This month')}><ShareBars rows={byType(monthly.slice(-1))} format={money} /></Section>
              <Section title={tl('Last 12 months')}><ShareBars rows={byType(monthly.slice(-12))} format={money} /></Section>
            </div>
          </>
        );
      }}
    </OwnerFrame>
  );
}

const ROLE = { admin: 'Admins', manager: 'Managers', trainer: 'Coaches', nutritionist: 'Nutritionists', receptionist: 'Front desk', shop_manager: 'Shop' };
const since = (iso) => {
  const m = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  return m < 60 ? tl('{0} min', { 0: m }) : tl('{0} h {1} min', { 0: Math.floor(m / 60), 1: m % 60 });
};

export function OwnerStaff() {
  const [sort, setSort] = useState('hours');
  return (
    <OwnerFrame title={tl('Staff')} subtitle={tl('Who works here, who is on shift now, and everyone’s hours this month from their clock-in and clock-out.')}>
      {(d, side) => {
        const st = d.staff;
        const people = [...st.people].sort((a, b) => (sort === 'hours' ? b.hours_month - a.hours_month
          : sort === 'late' ? b.late_days_month - a.late_days_month : a.name.localeCompare(b.name)));
        return (
          <>
            <div className={grid}>
              <Kpi label={tl('Staff')} value={num(st.total)} icon="badge"><Muted>{tl('{0} active', { 0: num(st.active) })}</Muted></Kpi>
              <Kpi label={tl('Coaches')} value={num(st.coaches)} icon="sports"><Muted>{tl('{0} nutritionists', { 0: num(st.nutritionists) })}</Muted></Kpi>
              <Kpi label={tl('On shift now')} value={num(st.on_shift_now.length)} icon="login" />
              <Kpi label={tl('Hours worked this month')} value={num(st.hours_month)} icon="schedule"><Muted>{tl('{0} late arrivals', { 0: num(st.late_days_month) })}</Muted></Kpi>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              <Section title={tl('On shift now')}>
                {!st.on_shift_now.length ? <Muted>{tl('Nobody is clocked in right now.')}</Muted> : st.on_shift_now.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2">
                    <div><div className="text-on-surface font-bold text-[14px]">{p.name}</div><Muted>{tl(p.role_label)}{side === 'all' ? ` · ${branchById(d.branches, p.side)}` : ''}</Muted></div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 border border-emerald-500/40 bg-emerald-500/10 rounded px-2 py-1">{tl('In for {0}', { 0: since(p.since) })}</span>
                  </div>
                ))}
              </Section>
              <Section title={tl('Team')}>
                <ShareBars rows={Object.entries(st.by_role).map(([r, n]) => ({ label: tl(ROLE[r] || r), value: n }))} />
              </Section>
            </div>
            <Section title={tl('This month, person by person')} action={
              <Tabs value={sort} onChange={setSort} options={[['hours', tl('Most hours')], ['late', tl('Most late')], ['name', tl('Name')]]} />}>
              {!people.length ? <Muted>{tl('No staff yet.')}</Muted> : (
                <div className="overflow-x-auto">
                  <table className="w-full text-[13px] min-w-[640px]">
                    <thead><tr className="text-on-surface-variant text-[11px] uppercase tracking-wider">
                      <th className="text-start py-2">{tl('Name')}</th><th className="text-start py-2">{tl('Shift')}</th>
                      <th className="text-end py-2">{tl('hours')}</th><th className="text-end py-2">{tl('shifts')}</th>
                      <th className="text-end py-2">{tl('late')}</th><th className="text-start py-2 ps-4">{tl('Last clock-in')}</th></tr></thead>
                    <tbody>
                      {people.map((p) => (
                        <tr key={p.id} className="border-t border-[#1a1a1e]">
                          <td className="py-2"><div className="text-on-surface font-bold">{p.name} {p.on_shift && <span className="ms-1 text-[10px] text-emerald-400 uppercase">● {tl('On shift')}</span>}</div>
                            <Muted>{tl(p.role_label)}{side === 'all' ? ` · ${branchById(d.branches, p.side)}` : ''}{p.status !== 'active' ? ` · ${tl(p.status.replace('_', ' '))}` : ''}</Muted></td>
                          <td className="py-2 text-on-surface-variant">{p.shift || '—'}</td>
                          <td className="py-2 text-end text-on-surface">{p.hours_month}</td>
                          <td className="py-2 text-end text-on-surface">{p.shifts_month}</td>
                          <td className={`py-2 text-end ${p.late_days_month ? 'text-rose-400' : 'text-on-surface'}`}>{p.late_days_month}{p.late_minutes_month ? ` (${tl('{0} min', { 0: p.late_minutes_month })})` : ''}
                            {p.forgot_clock_out_month ? <div className="text-amber-400 text-[11px]">{tl('Forgot to clock out {0}×', { 0: p.forgot_clock_out_month })}</div> : null}</td>
                          <td className="py-2 ps-4 text-on-surface-variant">{p.last_clock_in ? when(p.last_clock_in) : tl('Hasn’t clocked in yet.')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Section>
          </>
        );
      }}
    </OwnerFrame>
  );
}
