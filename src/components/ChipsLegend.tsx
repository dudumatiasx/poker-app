import { useState } from 'react';

const chips = [
  { label: 'Branco', color: 'bg-white text-neutral-900 border-neutral-300', value: 25 },
  { label: 'Azul', color: 'bg-blue-500 text-white border-blue-400', value: 100 },
  { label: 'Vermelho', color: 'bg-red-600 text-white border-red-400', value: 500 },
  { label: 'Verde', color: 'bg-green-600 text-white border-green-400', value: 1000 },
];

export function ChipsLegend() {
  const [expanded, setExpanded] = useState(false);
  return (
    <section className="card p-4">
      <button
        className="w-full flex items-center justify-between text-left"
        onClick={() => setExpanded(v => !v)}>
        <span className="text-sm font-medium text-neutral-300">Fichas</span>
        <span className="text-neutral-500 text-sm">{expanded ? '▲' : '▼'}</span>
      </button>
      {expanded && (
        <div className="mt-4 grid grid-cols-4 gap-2">
          {chips.map(c => (
            <div key={c.label} className="flex flex-col items-center gap-1">
              <div className={`w-10 h-10 rounded-full border-4 border-dashed ${c.color} flex items-center justify-center font-bold text-xs shadow`}>
                {c.value >= 1000 ? `${c.value/1000}k` : c.value}
              </div>
              <span className="text-[10px] uppercase tracking-wider text-neutral-400">{c.label}</span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
