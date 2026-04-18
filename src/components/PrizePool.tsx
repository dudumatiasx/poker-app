import { brl } from '../utils/format';

type Props = {
  prizePool: number;
  buyInTotal: number;
  rebuy25Total: number;
  rebuy50Total: number;
  addonTotal: number;
  avgInvestment: number;
  playerCount: number;
};

type Segment = {
  label: string;
  value: number;
  color: string;
  text: string;
  dot: string;
};

export function PrizePool({
  prizePool, buyInTotal, rebuy25Total, rebuy50Total, addonTotal, avgInvestment, playerCount,
}: Props) {
  const payouts = [
    { place: '1º', pct: 0.5, value: prizePool * 0.5 },
    { place: '2º', pct: 0.3, value: prizePool * 0.3 },
    { place: '3º', pct: 0.2, value: prizePool * 0.2 },
  ];
  const segments: Segment[] = [
    { label: 'Buy-ins',      value: buyInTotal,   color: 'bg-gold-500',    text: 'text-gold-300',    dot: 'bg-gold-400' },
    { label: 'Rebuys R$25',  value: rebuy25Total, color: 'bg-blue-500',    text: 'text-blue-300',    dot: 'bg-blue-400' },
    { label: 'Rebuys R$50',  value: rebuy50Total, color: 'bg-purple-500',  text: 'text-purple-300',  dot: 'bg-purple-400' },
    { label: 'Add-ons',      value: addonTotal,   color: 'bg-emerald-500', text: 'text-emerald-300', dot: 'bg-emerald-400' },
  ];
  const total = prizePool || 1;
  const visible = segments.filter(s => s.value > 0);

  return (
    <section className="card-gold p-6 overflow-hidden relative">
      {/* Decorative glow */}
      <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-gold-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 w-72 h-72 rounded-full bg-gold-500/5 blur-3xl" />

      <div className="relative">
        {/* Hero amount */}
        <div className="flex items-end justify-between gap-6 flex-wrap">
          <div>
            <div className="label">Prize Pool</div>
            <div className="mt-1 flex items-baseline gap-3">
              <span className="text-5xl md:text-6xl font-bold text-gold-300 tracking-tight leading-none">
                {brl(prizePool)}
              </span>
              <span className="text-sm text-neutral-500">premiação total</span>
            </div>
          </div>
          <div className="flex gap-6">
            <div className="text-right">
              <div className="label">Jogadores</div>
              <div className="text-2xl font-semibold text-neutral-100">{playerCount}</div>
            </div>
            <div className="text-right">
              <div className="label">Média</div>
              <div className="text-2xl font-semibold text-neutral-100">{brl(avgInvestment)}</div>
            </div>
          </div>
        </div>

        {/* Stacked bar */}
        <div className="mt-6">
          <div className="h-4 w-full rounded-full bg-neutral-900/80 border border-neutral-800 flex overflow-hidden">
            {visible.length === 0 ? (
              <div className="w-full h-full bg-neutral-800/50" />
            ) : (
              visible.map((s, i) => (
                <div
                  key={s.label}
                  className={`${s.color} h-full transition-all duration-500`}
                  style={{ width: `${(s.value / total) * 100}%` }}
                  title={`${s.label}: ${brl(s.value)}`}
                >
                  {i === 0 && <span className="sr-only">{s.label}</span>}
                </div>
              ))
            )}
          </div>

          {/* Legend with values */}
          <div className="mt-4 grid grid-cols-2 md:grid-cols-4 gap-3">
            {segments.map(s => {
              const pct = prizePool > 0 ? (s.value / prizePool) * 100 : 0;
              const dim = s.value === 0;
              return (
                <div
                  key={s.label}
                  className={`rounded-lg p-3 border ${dim
                    ? 'bg-neutral-900/40 border-neutral-800/60 opacity-60'
                    : 'bg-neutral-900/70 border-neutral-800'}`}>
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${s.dot}`} />
                    <span className="text-[11px] uppercase tracking-wider text-neutral-400">{s.label}</span>
                  </div>
                  <div className={`mt-1.5 font-semibold text-lg ${dim ? 'text-neutral-400' : s.text}`}>
                    {brl(s.value)}
                  </div>
                  <div className="text-[11px] text-neutral-500">{pct.toFixed(0)}% do total</div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="mt-6">
          <div className="label mb-3">Premiação Top 3</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {payouts.map((payout, index) => (
              <div
                key={payout.place}
                className={`rounded-xl border px-4 py-3 ${
                  index === 0
                    ? 'border-gold-700/60 bg-gold-500/10'
                    : 'border-neutral-800 bg-neutral-900/60'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="text-sm font-semibold text-neutral-200">{payout.place} lugar</div>
                  <div className="text-xs uppercase tracking-wider text-neutral-500">{Math.round(payout.pct * 100)}%</div>
                </div>
                <div className={`mt-2 text-2xl font-bold ${index === 0 ? 'text-gold-300' : 'text-neutral-100'}`}>
                  {brl(payout.value)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
