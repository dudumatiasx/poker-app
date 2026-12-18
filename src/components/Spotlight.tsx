import { ChevronRight, LockKeyhole, Crown } from 'lucide-react';
import type { CSSProperties } from 'react';
import { Avatar } from './ProfilePhoto';
import type { Player } from '../types';
import { reactionNames, rebuyNames, rebuyTier, sceneNames, type Reaction } from '../utils/show';
import { StageFX } from './StageFX';
import './spotlight.css';

type Purchase = 'rebuy' | 'addon' | 'freeze';

export function ReactionBanner({
  kind,
  group,
  origin,
}: {
  kind: Reaction;
  group: Player[];
  origin: string;
}) {
  const names = group
    .slice(0, 3)
    .map((p) => p.name)
    .join(' + ');
  return (
    <div className="spotlight chorus" data-reaction={kind} role="status">
      <StageFX kind={kind} />
      <div className="spot-art" aria-hidden="true">
        <ReactionArt kind={kind} />
      </div>
      <div className="spot-title">
        <b>{reactionNames[kind]}</b>
      </div>
      <div className="spot-credit">
        <div className="spot-faces">
          {group.slice(0, 3).map((p) => (
            <Avatar key={p.id} {...p} />
          ))}
        </div>
        <span>
          {names}
          {group.length > 3 && ' + ' + (group.length - 3)}
        </span>
        {origin && <em> · {origin}</em>}
        {group.length > 1 && <strong key={group.length}>×{group.length}</strong>}
      </div>
    </div>
  );
}

export function TableSpotlight({
  kind,
  count,
  player,
  amount,
  skip,
  demo,
  leaving,
}: {
  kind: Purchase;
  count: number;
  player?: Player;
  amount: string;
  skip: () => void;
  demo?: boolean;
  leaving: boolean;
}) {
  const tier = kind === 'rebuy' ? rebuyTier(count) : 0;
  return (
    <div
      className="spotlight"
      data-scene={kind}
      data-tier={tier}
      data-leaving={leaving}
      role="status"
    >
      <StageFX kind={kind} tier={tier} />
      <div className="spot-art" aria-hidden="true">
        {kind === 'rebuy' && player ? (
          <Banknotes tier={tier} player={player} />
        ) : kind === 'addon' ? (
          <Chips stack />
        ) : (
          <LockKeyhole className="spot-lock" />
        )}
      </div>
      <div className="spot-title">
        {kind === 'rebuy' && <small>{count}º Rebuy</small>}
        <b>{tier ? rebuyNames[tier - 1] : sceneNames[kind]}</b>
      </div>
      <div className="spot-credit">
        {player && !tier && <Avatar {...player} />}
        {player ? (
          <>
            <span>{player.name}</span>
            <em>{amount} no total</em>
          </>
        ) : (
          <span>Agora é uma vida só.</span>
        )}
      </div>
      <button onClick={skip} className="spot-skip">
        {demo ? 'Prévia · ' : ''}Pular <ChevronRight />
      </button>
    </div>
  );
}

function Chips({ stack = false }: { stack?: boolean }) {
  return (
    <div className={stack ? 'puck stack' : 'puck'}>
      {stack && (
        <>
          <i />
          <i />
          <i />
          <i />
        </>
      )}
      <i>
        <b>{stack ? '+' : 'R$'}</b>
      </i>
    </div>
  );
}

function Banknotes({ tier, player }: { tier: number; player: Player }) {
  return (
    <>
      {tier === 2 && (
        <svg className="paper-rip" viewBox="0 0 24 150">
          <path d="M14 2L7 25L17 34L3 55L14 76L7 93L19 105L6 125L14 148" />
        </svg>
      )}
      {tier === 3 && (
        <div className="overdraft">
          <i />
        </div>
      )}
      <div className="spot-portrait">
        <Avatar {...player} />
        {tier === 4 && <Crown />}
      </div>
      {Array.from({ length: Math.min(3, tier) }, (_, i) => (
        <div className="banknote" key={i} style={{ '--sheet': i } as CSSProperties}>
          {['left', 'right'].map((side) => (
            <div key={side} className={'bank-half ' + side}>
              <div />
            </div>
          ))}
        </div>
      ))}
    </>
  );
}

function ReactionArt({ kind }: { kind: Reaction }) {
  if (kind === 'call') return <Chips />;
  if (kind === 'allin' || kind === 'nice') {
    const cards = kind === 'allin' ? ['A', 'A'] : ['10', 'J', 'Q', 'K', 'A'];
    return (
      <div className="chorus-aces">
        {cards.map((rank, i) => {
          const suit = kind === 'allin' && i === 0 ? '♠' : '♥';
          const angle = (i - (cards.length - 1) / 2) * (kind === 'nice' ? 16 : 33);
          return (
            <i
              key={i}
              data-suit={suit}
              style={{ '--spread': angle + 'deg', '--index': i } as CSSProperties}
            >
              <span>
                {rank}
                <small>{suit}</small>
              </span>
              <b>{suit}</b>
              <span>
                {rank}
                <small>{suit}</small>
              </span>
            </i>
          );
        })}
      </div>
    );
  }
  if (kind === 'slow')
    return (
      <div className="alarm">
        <i />
        <i />
        <div>
          <b />
          <b />
        </div>
      </div>
    );
  if (kind === 'var')
    return (
      <div className="replay">
        <div className="lens">
          <i />
        </div>
        <span>REC</span>
        <i />
      </div>
    );
  return <Mask />;
}

function Mask() {
  return (
    <svg viewBox="0 0 360 186" className="bluff-mask">
      <defs>
        <linearGradient id="bluff-gold" x2="0.28" y2="1">
          <stop stopColor="#fff9cd" />
          <stop offset=".25" stopColor="#ffc658" />
          <stop offset=".45" stopColor="#fffedb" />
          <stop offset=".7" stopColor="#b66517" />
          <stop offset=".94" stopColor="#ffe8a3" />
        </linearGradient>
        <linearGradient id="bluff-velvet" x2=".25" y2="1">
          <stop stopColor="#270342" />
          <stop offset=".34" stopColor="#a64cff" />
          <stop offset=".55" stopColor="#592694" />
          <stop offset=".67" stopColor="#341452" />
          <stop offset="1" stopColor="#140525" />
        </linearGradient>
        <g id="mask-wing" stroke="url(#bluff-gold)" strokeWidth="5" strokeLinejoin="round">
          <path
            fill="url(#bluff-velvet)"
            d="M181 169 C156 135 114 172 74 145 Q31 119 10 14 C55 67 138 27 181 77Z"
          />
          <path fill="#13081d" d="M62 76 C106 69 142 85 150 108 C108 126 83 111 62 76Z" />
          <path
            fill="none"
            strokeWidth="3"
            d="M36 59 Q54 117 86 130 C104 140 128 134 138 125 M62 61 Q154 48 163 106"
          />
          <path
            fill="url(#bluff-gold)"
            stroke="none"
            d="M59 33 L115 39 149 14 176 61 118 48Z M76 71 Q139 79 149 100 Q126 79 76 71"
          />
          <path fill="#f7dbff" d="M119 123l3 5 -3 5 -3 -5z" />
        </g>
      </defs>
      <use href="#mask-wing" />
      <use href="#mask-wing" transform="translate(360) scale(-1 1)" />
      <path
        stroke="url(#bluff-gold)"
        strokeWidth="5"
        fill="#451470"
        d="M180 8L208 66 180 163 152 66Z"
      />
      <path fill="#efaaff" d="M180 24L198 65 180 113 162 65Z" />
      <path fill="#a746ea" d="M180 24L198 65H180L162 65 180 113Z" />
      <path fill="white" d="M180 28V65H166Z" />
    </svg>
  );
}
