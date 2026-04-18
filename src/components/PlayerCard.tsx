import { useState } from 'react';
import type { Player } from '../types';
import { brl, chips as fmtChips } from '../utils/format';
import { PlayerAvatar } from './PlayerAvatar';

type Props = {
  player: Player;
  total: number;
  chips: number;
  rankBadge?: string;
  onRebuy25: () => void;
  onRebuy50: () => void;
  onAddon: () => void;
  onUndo: () => void;
  onToggleEliminated: () => void;
  onEdit: (patch: Partial<Player>) => void;
  onRemove: () => void;
};

export function PlayerCard({
  player, total, chips, rankBadge,
  onRebuy25, onRebuy50, onAddon, onUndo, onToggleEliminated, onEdit, onRemove,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({
    name: player.name,
    rebuys25: player.rebuys25,
    rebuys50: player.rebuys50,
    addon: player.addon,
    boughtIn: player.boughtIn,
  });

  const rebuyCount = player.rebuys25 + player.rebuys50;

  return (
    <div className={`card p-4 flex flex-col gap-3 transition-opacity ${!player.active ? 'opacity-50' : ''}`}>
      {/* Top row: name + amount */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex items-center gap-3">
          <PlayerAvatar name={player.name} />
          {rankBadge && (
            <span className="text-xs font-semibold text-gold-400">{rankBadge}</span>
          )}
          <h3 className="text-lg font-semibold truncate">{player.name}</h3>
          {!player.active && (
            <span className="chip bg-red-900/40 text-red-300 border border-red-800/60">Eliminado</span>
          )}
        </div>
        <div className="text-right shrink-0">
          <div className="text-gold-300 font-semibold text-lg leading-tight">{brl(total)}</div>
          <div className="text-[11px] text-neutral-500">{fmtChips(chips)} fichas</div>
        </div>
      </div>

      {/* Badges row: only show what's non-zero */}
      {(rebuyCount > 0 || player.addon) && (
        <div className="flex flex-wrap gap-1.5">
          {player.rebuys25 > 0 && (
            <span className="chip bg-blue-950/50 text-blue-300 border border-blue-800/50">
              R$25 × {player.rebuys25}
            </span>
          )}
          {player.rebuys50 > 0 && (
            <span className="chip bg-purple-950/50 text-purple-300 border border-purple-800/50">
              R$50 × {player.rebuys50}
            </span>
          )}
          {player.addon && (
            <span className="chip bg-gold-500/15 text-gold-300 border border-gold-700/50">
              ★ Add-on
            </span>
          )}
        </div>
      )}

      {/* Primary actions */}
      <div className="grid grid-cols-3 gap-1.5">
        <button
          className="bg-blue-950/40 hover:bg-blue-900/60 border border-blue-800/50 text-blue-200 rounded-md py-1.5 text-sm font-medium transition-colors disabled:opacity-40 disabled:hover:bg-blue-950/40"
          onClick={onRebuy25} disabled={!player.active}>
          + R$25
        </button>
        <button
          className="bg-purple-950/40 hover:bg-purple-900/60 border border-purple-800/50 text-purple-200 rounded-md py-1.5 text-sm font-medium transition-colors disabled:opacity-40 disabled:hover:bg-purple-950/40"
          onClick={onRebuy50} disabled={!player.active}>
          + R$50
        </button>
        <button
          className="bg-gold-500/10 hover:bg-gold-500/20 border border-gold-700/50 text-gold-300 rounded-md py-1.5 text-sm font-medium transition-colors disabled:opacity-40 disabled:hover:bg-gold-500/10"
          onClick={onAddon} disabled={!player.active || player.addon}>
          + Add-on
        </button>
      </div>

      {/* Secondary actions as subtle text links */}
      <div className="flex items-center justify-between text-xs text-neutral-500 pt-1">
        <div className="flex gap-3">
          <button className="hover:text-neutral-200" onClick={onUndo} disabled={rebuyCount === 0 && !player.addon}>
            ↶ Desfazer
          </button>
          <button className="hover:text-neutral-200" onClick={() => setEditing(v => !v)}>
            ✎ Editar
          </button>
        </div>
        <div className="flex gap-3">
          {player.active ? (
            <button className="hover:text-red-400" onClick={onToggleEliminated}>Eliminar</button>
          ) : (
            <button className="hover:text-emerald-400" onClick={onToggleEliminated}>Reativar</button>
          )}
          <button className="hover:text-red-500" onClick={onRemove}>Remover</button>
        </div>
      </div>

      {editing && (
        <div className="bg-neutral-950/60 border border-neutral-800 rounded-lg p-3 space-y-2">
          <label className="block text-xs text-neutral-400">Nome
            <input className="mt-1 w-full bg-neutral-900 border border-neutral-700 rounded px-2 py-1 text-neutral-100"
              value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="block text-xs text-neutral-400">Rebuys R$25
              <input type="number" min={0} className="mt-1 w-full bg-neutral-900 border border-neutral-700 rounded px-2 py-1"
                value={form.rebuys25} onChange={e => setForm({ ...form, rebuys25: Math.max(0, +e.target.value) })} />
            </label>
            <label className="block text-xs text-neutral-400">Rebuys R$50
              <input type="number" min={0} className="mt-1 w-full bg-neutral-900 border border-neutral-700 rounded px-2 py-1"
                value={form.rebuys50} onChange={e => setForm({ ...form, rebuys50: Math.max(0, +e.target.value) })} />
            </label>
          </div>
          <div className="flex items-center gap-4 text-xs text-neutral-300">
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={form.addon} onChange={e => setForm({ ...form, addon: e.target.checked })} />
              Add-on feito
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" checked={form.boughtIn} onChange={e => setForm({ ...form, boughtIn: e.target.checked })} />
              Pagou buy-in
            </label>
          </div>
          <div className="flex gap-2 justify-end">
            <button className="btn-ghost btn-sm" onClick={() => setEditing(false)}>Cancelar</button>
            <button className="btn-gold btn-sm" onClick={() => { onEdit(form); setEditing(false); }}>Salvar</button>
          </div>
        </div>
      )}
    </div>
  );
}
