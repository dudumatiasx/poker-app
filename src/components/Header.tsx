type Props = {
  name: string;
  onFullscreen: () => void;
  onReset: () => void;
};

export function Header({ name, onFullscreen, onReset }: Props) {
  return (
    <header className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 py-6 px-2">
      <div className="flex items-center gap-4">
        <div className="w-14 h-14 rounded-full bg-gradient-to-br from-gold-400 to-gold-700 flex items-center justify-center shadow-gold">
          <span className="text-neutral-950 font-display text-2xl font-bold">♠</span>
        </div>
        <div>
          <div className="text-xs tracking-[0.3em] text-gold-400 uppercase">Home Game</div>
          <h1 className="font-display text-3xl md:text-4xl text-gold-300 leading-tight">{name}</h1>
        </div>
      </div>
      <div className="flex gap-2">
        <button className="btn-ghost" onClick={onFullscreen}>⛶ Tela cheia</button>
        <button className="btn-danger" onClick={onReset}>Resetar torneio</button>
      </div>
    </header>
  );
}
