import { brl, mmss } from '../utils/format';

type Props = {
  totalPlayers: number;
  activeCount: number;
  eliminatedCount: number;
  totalRebuys: number;
  totalAddons: number;
  currentLevelLabel: string;
  remainingSeconds: number;
  prizePool: number;
};

function Cell({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="bg-neutral-900/60 border border-neutral-800 rounded-lg px-3 py-2">
      <div className="label text-[10px]">{label}</div>
      <div className="font-display text-lg text-neutral-100">{value}</div>
    </div>
  );
}

export function Summary(p: Props) {
  return (
    <section className="card p-5">
      <h2 className="font-display text-xl text-gold-300 mb-3">Resumo do Torneio</h2>
      <div className="grid grid-cols-2 gap-2">
        <Cell label="Jogadores" value={p.totalPlayers} />
        <Cell label="Ativos" value={p.activeCount} />
        <Cell label="Eliminados" value={p.eliminatedCount} />
        <Cell label="Total Rebuys" value={p.totalRebuys} />
        <Cell label="Total Add-ons" value={p.totalAddons} />
        <Cell label="Nível Atual" value={p.currentLevelLabel} />
        <Cell label="Tempo" value={mmss(p.remainingSeconds)} />
        <Cell label="Premiação" value={brl(p.prizePool)} />
      </div>
    </section>
  );
}
