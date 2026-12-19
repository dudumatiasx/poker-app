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
        <b>
          {kind === 'laugh'
            ? [...reactionNames[kind]].map((letter, i) => (
                <span key={i} style={{ animationDelay: i * 0.055 + 's' }}>
                  {letter}
                </span>
              ))
            : reactionNames[kind]}
        </b>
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
  if (kind === 'stamp') return <SkullStamp />;
  if (kind === 'laugh') return <LaughingFace />;
  if (kind === 'lucky')
    return (
      <div className="jackpot">
        <div className="jackpot-lever" />
        {['7♠♥♣7', '7♦♣♥7', '7♣♦♠7'].map((strip) => (
          <div className="jackpot-reel" key={strip}>
            <b>
              {[...strip].map((symbol, i) => (
                <span key={i}>{symbol}</span>
              ))}
            </b>
          </div>
        ))}
      </div>
    );
  if (kind === 'tilt') return <TiltBomb />;
  if (kind === 'river')
    return (
      <div className="river-rescue">
        <div className="buoy" />
        <div className="chorus-aces">
          <PlayingCard rank="A" suit="♠" angle={-10} index={0} />
        </div>
        <div className="buoy front" />
      </div>
    );
  if (kind === 'allin' || kind === 'nice') {
    const cards = kind === 'allin' ? ['A', 'A'] : ['10', 'J', 'Q', 'K', 'A'];
    return (
      <div className="chorus-aces">
        {cards.map((rank, i) => {
          const suit = kind === 'allin' && i === 0 ? '♠' : '♥';
          const angle = (i - (cards.length - 1) / 2) * (kind === 'nice' ? 16 : 33);
          return <PlayingCard key={i} rank={rank} suit={suit} angle={angle} index={i} />;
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

function PlayingCard({
  rank,
  suit,
  angle,
  index,
}: {
  rank: string;
  suit: string;
  angle: number;
  index: number;
}) {
  const corner = (
    <span>
      {rank}
      <small>{suit}</small>
    </span>
  );
  return (
    <i data-suit={suit} style={{ '--spread': angle + 'deg', '--index': index } as CSSProperties}>
      {corner}
      <b>{suit}</b>
      {corner}
    </i>
  );
}

function SkullStamp() {
  return (
    <>
      <svg className="skull-stamp" viewBox="0 0 360 220" fill="#fff2cb">
        <defs>
          <g id="stamp-wing" stroke="#870c1a" strokeWidth="5" strokeLinejoin="round">
            <path d="M114 92L7 43Q8 72 29 82L19 79Q24 101 46 111L35 109Q44 134 100 145Z" />
            <path d="M26 81L78 102M43 110L79 123" />
          </g>
        </defs>
        <use href="#stamp-wing" />
        <use href="#stamp-wing" transform="translate(360) scale(-1 1)" />
        <circle cx="180" cy="110" r="103" fill="#bc1227" stroke="#fff0c9" strokeWidth="6" />
        <circle
          cx="180"
          cy="110"
          r="94"
          fill="none"
          stroke="#fff0c9"
          strokeWidth="13"
          strokeDasharray="27 22.22"
        />
        <circle cx="180" cy="110" r="82" fill="#770e1f" stroke="#fff0c9" strokeWidth="3" />
        <path d="M145 143Q109 139 119 105C96 16 264 16 241 105Q251 139 215 143L211 163Q180 176 149 163Z" />
        <g stroke="#770e1f" strokeLinecap="round">
          <path strokeWidth="11" d="M139 88L161 110M139 110L161 88M199 88L221 110M199 110L221 88" />
          <path strokeWidth="5" d="M164 165V151M180 169V153M196 165V151" />
        </g>
        <path fill="#770e1f" d="M180 111C155 135 178 138 180 128C182 138 205 135 180 111Z" />
      </svg>
      <div className="stamp-handle" />
    </>
  );
}

function LaughingFace() {
  return (
    <svg className="laugh-face" viewBox="0 0 320 280">
      <defs>
        <radialGradient id="laugh-gold" cx=".38" cy=".29" r=".71">
          <stop stopColor="#fff9a3" />
          <stop offset=".44" stopColor="#ffde37" />
          <stop offset=".77" stopColor="#ffb310" />
          <stop offset=".94" stopColor="#f47706" />
          <stop offset="1" stopColor="#ffb737" />
        </radialGradient>
        <radialGradient id="laugh-tear" cx=".3" cy=".34" r=".67">
          <stop stopColor="#bdffff" />
          <stop offset=".65" stopColor="#42d7ff" />
          <stop offset="1" stopColor="#087be3" />
        </radialGradient>
        <g id="laugh-eye" fill="none" stroke="#451424" strokeLinecap="round">
          <path strokeWidth="9" d="M74 83Q96 45 124 64" />
          <path strokeWidth="15" d="M68 136Q94 112 127 124Q110 97 93 97" />
          <path
            fill="url(#laugh-tear)"
            stroke="#096ed6"
            strokeWidth="4"
            d="M81 128C80 194 37 221 15 187Q-6 148 81 128Z"
          />
          <path stroke="white" strokeWidth="8" d="M25 173Q26 161 45 153" />
        </g>
      </defs>
      <circle cx="160" cy="140" r="130" fill="url(#laugh-gold)" stroke="#772e0a" strokeWidth="6" />
      <path
        d="M82 49Q110 23 146 26Q103 32 82 49"
        fill="#fffee0"
        stroke="#fffee0"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <g className="laugh-mouth">
        <path fill="#480e25" d="M84 148Q160 168 236 148C227 267 93 267 84 148Z" />
        <path fill="#f93961" d="M112 211Q129 187 161 201Q198 191 209 211Q159 261 112 211Z" />
        <path fill="#fffbea" d="M87 148Q160 167 233 148L224 173Q160 186 96 173Z" />
        <path
          fill="none"
          stroke="#541726"
          strokeWidth="6"
          d="M84 148Q160 168 236 148C227 267 93 267 84 148Z"
        />
      </g>
      <use href="#laugh-eye" />
      <use href="#laugh-eye" transform="translate(320) scale(-1 1)" />
    </svg>
  );
}

function TiltBomb() {
  return (
    <svg className="tilt-bomb" viewBox="0 0 320 320">
      <defs>
        <radialGradient id="bomb-shell" cx=".36" cy=".26" r=".76">
          <stop stopColor="#ffb139" />
          <stop offset=".34" stopColor="#ff4731" />
          <stop offset=".71" stopColor="#d30a2a" />
          <stop offset=".93" stopColor="#69082c" />
          <stop offset="1" stopColor="#ff661c" />
        </radialGradient>
        <linearGradient id="bomb-cap">
          <stop stopColor="#260b22" />
          <stop offset=".35" stopColor="#b9a6b6" />
          <stop offset=".55" stopColor="#59394d" />
          <stop offset="1" stopColor="#13061a" />
        </linearGradient>
      </defs>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path stroke="#421827" strokeWidth="15" d="M159 78Q181 9 218 41T272 51" />
        <path
          stroke="#ffa739"
          strokeWidth="11"
          strokeDasharray="4 12"
          d="M159 78Q181 9 218 41T272 51"
        />
        <path
          className="tilt-spark"
          fill="#fffdad"
          stroke="#ff8c00"
          strokeWidth="4"
          d="M273 39L288 12L285 42L313 35L291 56L313 73L282 66L272 97L265 66L235 74L255 53L237 31L263 42L257 16Z"
        />
        <g stroke="#390a21" strokeWidth="7">
          <rect x="123" y="67" width="74" height="46" rx="9" fill="url(#bomb-cap)" />
          <circle cx="160" cy="199" r="111" fill="url(#bomb-shell)" />
          <path stroke="#ffedbb" strokeWidth="11" d="M82 148Q104 114 139 110" />
          <path stroke="#fff5cd" strokeWidth="6" d="M73 168L75 163" />
          <path fill="#fff6ce" d="M85 165Q86 237 149 199ZM235 165Q234 237 171 199Z" />
          <path strokeWidth="15" d="M75 156L146 195M245 156L174 195" />
          <path
            fill="#fff5da"
            d="M106 254Q124 202 160 226Q196 202 214 254Q219 269 202 262Q160 250 118 262Q101 269 106 254Z"
          />
          <path
            strokeWidth="4"
            d="M160 226V255M134 222L130 257M186 222L190 257M115 237Q160 247 205 237"
          />
          <path
            stroke="#ffeb9c"
            strokeWidth="6"
            d="M183 122L190 135L184 147M196 117L200 128L214 130"
          />
        </g>
      </g>
    </svg>
  );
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
