import { useMemo, useState } from 'react';
import type { Player } from '../types';
import { PlayerCard } from './PlayerCard';

type Props = {
  players: Player[];
  playerTotal: (p: Player) => number;
  playerChips: (p: Player) => number;
  onAction: (type: 'ADD_REBUY25' | 'ADD_REBUY50' | 'ADD_ADDON' | 'REMOVE_LAST_REBUY' | 'TOGGLE_ELIMINATED', id: string) => void;
  onEdit: (id: string, patch: Partial<Player>) => void;
  onRemove: (id: string) => void;
  onAdd: (name: string) => void;
};

type Sort = 'name' | 'investment' | 'status';

export function PlayerList({ players, playerTotal, playerChips, onAction, onEdit, onRemove, onAdd }: Props) {
  const [sort, setSort] = useState<Sort>('investment');
  const [newName, setNewName] = useState('');

  const sorted = useMemo(() => {
    const arr = [...players];
    if (sort === 'name') arr.sort((a, b) => a.name.localeCompare(b.name));
    else if (sort === 'investment') arr.sort((a, b) => playerTotal(b) - playerTotal(a));
    else if (sort === 'status') arr.sort((a, b) => Number(b.active) - Number(a.active) || a.name.localeCompare(b.name));
    return arr;
  }, [players, sort, playerTotal]);

  const investmentRank = useMemo(() => {
    const order = [...players].sort((a, b) => playerTotal(b) - playerTotal(a));
    const map = new Map<string, number>();
    order.forEach((p, i) => map.set(p.id, i + 1));
    return map;
  }, [players, playerTotal]);

  return (
    <section className="card p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="font-display text-2xl text-gold-300">Jogadores</h2>
        <div className="flex items-center gap-2">
          <span className="label">Ordenar</span>
          <select
            className="bg-neutral-900 border border-neutral-700 rounded px-2 py-1 text-sm"
            value={sort} onChange={e => setSort(e.target.value as Sort)}>
            <option value="investment">Por investimento</option>
            <option value="name">Por nome</option>
            <option value="status">Por status</option>
          </select>
        </div>
      </div>

      <div className="flex gap-2 mb-4">
        <input
          className="flex-1 bg-neutral-900 border border-neutral-700 rounded px-3 py-2 text-neutral-100"
          placeholder="Adicionar novo jogador..."
          value={newName}
          onChange={e => setNewName(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && newName.trim()) { onAdd(newName); setNewName(''); } }}
        />
        <button className="btn-gold" onClick={() => { if (newName.trim()) { onAdd(newName); setNewName(''); } }}>
          + Adicionar
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {sorted.map(p => {
          const rank = investmentRank.get(p.id);
          const badge = rank && rank <= 3 ? `#${rank} 💰` : undefined;
          return (
            <PlayerCard
              key={p.id}
              player={p}
              total={playerTotal(p)}
              chips={playerChips(p)}
              rankBadge={badge}
              onRebuy25={() => onAction('ADD_REBUY25', p.id)}
              onRebuy50={() => onAction('ADD_REBUY50', p.id)}
              onAddon={() => onAction('ADD_ADDON', p.id)}
              onUndo={() => onAction('REMOVE_LAST_REBUY', p.id)}
              onToggleEliminated={() => onAction('TOGGLE_ELIMINATED', p.id)}
              onEdit={(patch) => onEdit(p.id, patch)}
              onRemove={() => onRemove(p.id)}
            />
          );
        })}
      </div>
    </section>
  );
}
