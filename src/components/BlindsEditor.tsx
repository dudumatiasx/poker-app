import { useState } from 'react';
import type { BlindLevel } from '../types';
import { chips as fmtChips } from '../utils/format';

type Props = {
  blinds: BlindLevel[];
  currentIndex: number;
  onGoto: (idx: number) => void;
  onSave: (blinds: BlindLevel[]) => void;
};

export function BlindsEditor({ blinds, currentIndex, onGoto, onSave }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<BlindLevel[]>(blinds);

  const update = (idx: number, patch: Partial<BlindLevel>) => {
    setDraft(d => d.map((l, i) => i === idx ? { ...l, ...patch } : l));
  };
  const remove = (idx: number) => setDraft(d => d.filter((_, i) => i !== idx));
  const addLevel = () => setDraft(d => [...d, { id: `x${Date.now()}`, kind: 'level', label: `Nível ${d.length + 1}`, smallBlind: 100, bigBlind: 200, durationMinutes: 20 }]);
  const addBreak = () => setDraft(d => [...d, { id: `b${Date.now()}`, kind: 'break', label: 'BREAK', durationMinutes: 10 }]);

  return (
    <section className="card p-4">
      <button
        className="w-full flex items-center justify-between text-left"
        onClick={() => setExpanded(v => !v)}>
        <div className="flex items-center gap-2">
          <span className="text-sm font-medium text-neutral-300">Estrutura de Blinds</span>
          <span className="text-xs text-neutral-500">({blinds.length} níveis)</span>
        </div>
        <span className="text-neutral-500 text-sm">{expanded ? '▲' : '▼'}</span>
      </button>

      {expanded && (
        <div className="mt-4">
          <div className="flex justify-end mb-2">
            <button className="btn-ghost btn-sm" onClick={() => { setDraft(blinds); setOpen(v => !v); }}>
              {open ? 'Fechar editor' : '✎ Editar'}
            </button>
          </div>
      {!open ? (
        <ol className="grid grid-cols-2 md:grid-cols-3 gap-2 text-sm">
          {blinds.map((l, i) => (
            <li key={l.id}>
              <button
                onClick={() => onGoto(i)}
                className={`w-full text-left px-3 py-2 rounded-lg border transition
                  ${i === currentIndex
                    ? 'bg-gold-500/15 border-gold-500/60 text-gold-200'
                    : l.kind === 'break'
                      ? 'bg-neutral-900 border-neutral-800 text-gold-300'
                      : 'bg-neutral-900/60 border-neutral-800 hover:border-gold-700/50'}`}>
                <div className="flex items-center justify-between">
                  <span className="font-medium">{l.label}</span>
                  <span className="text-xs text-neutral-500">{l.durationMinutes}min</span>
                </div>
                {l.kind === 'level' && (
                  <div className="text-neutral-400 text-xs">{fmtChips(l.smallBlind!)} / {fmtChips(l.bigBlind!)}</div>
                )}
              </button>
            </li>
          ))}
        </ol>
      ) : (
        <div className="space-y-2">
          {draft.map((l, i) => (
            <div key={l.id} className="flex flex-wrap items-center gap-2 bg-neutral-900/60 border border-neutral-800 rounded-lg p-2">
              <select className="bg-neutral-900 border border-neutral-700 rounded px-2 py-1 text-sm"
                value={l.kind} onChange={e => update(i, { kind: e.target.value as 'level' | 'break' })}>
                <option value="level">Nível</option>
                <option value="break">Break</option>
              </select>
              <input className="bg-neutral-900 border border-neutral-700 rounded px-2 py-1 text-sm flex-1 min-w-[140px]"
                value={l.label} onChange={e => update(i, { label: e.target.value })} />
              {l.kind === 'level' && (
                <>
                  <input type="number" className="w-24 bg-neutral-900 border border-neutral-700 rounded px-2 py-1 text-sm"
                    value={l.smallBlind ?? 0} onChange={e => update(i, { smallBlind: +e.target.value })} placeholder="SB" />
                  <input type="number" className="w-24 bg-neutral-900 border border-neutral-700 rounded px-2 py-1 text-sm"
                    value={l.bigBlind ?? 0} onChange={e => update(i, { bigBlind: +e.target.value })} placeholder="BB" />
                </>
              )}
              <input type="number" className="w-20 bg-neutral-900 border border-neutral-700 rounded px-2 py-1 text-sm"
                value={l.durationMinutes} onChange={e => update(i, { durationMinutes: Math.max(1, +e.target.value) })} />
              <button className="btn-danger btn-sm" onClick={() => remove(i)}>✕</button>
            </div>
          ))}
          <div className="flex gap-2 pt-2">
            <button className="btn-ghost btn-sm" onClick={addLevel}>+ Nível</button>
            <button className="btn-ghost btn-sm" onClick={addBreak}>+ Break</button>
            <div className="flex-1" />
            <button className="btn-ghost btn-sm" onClick={() => { setDraft(blinds); setOpen(false); }}>Cancelar</button>
            <button className="btn-gold btn-sm" onClick={() => { onSave(draft); setOpen(false); }}>Salvar estrutura</button>
          </div>
        </div>
      )}
        </div>
      )}
    </section>
  );
}
