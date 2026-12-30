/*
 * Drawings for invitation cards: drawn here as SVG (no pictures to load), so
 * they stay sharp in print, take the card's colours and export with it.
 * `color` is the main line; `second` fills or accents.
 */

const leaf = (length, width) => `M0 0C${width} ${-length * 0.25} ${width * 0.9} ${-length * 0.75} 0 ${-length}C${-width * 0.9} ${-length * 0.75} ${-width} ${-length * 0.25} 0 0Z`;

const round = (n) => Math.round(n * 10) / 10;

/** A curved stem with paired leaves, growing up from (0, 0). */
function Stem({ length = 120, bend = 20, leaves = 6, size = 26, color, solid = false }) {
  const at = (t) => [2 * (1 - t) * t * bend * 1.4 + t * t * bend, -length * t];
  return (
    <g fill="none" stroke={color} strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round">
      <path d={`M0 0Q${bend * 0.7} ${-length / 2} ${bend} ${-length}`} />
      {Array.from({ length: leaves }, (_, i) => {
        const t = 0.18 + (i / leaves) * 0.78;
        const [x, y] = at(t);
        const s = size * (1 - t * 0.45);
        return [-1, 1].map((side) => (
          <g key={`${i}${side}`} transform={`translate(${round(x)} ${round(y)}) rotate(${side * (58 - t * 22) + bend * 0.25})`}>
            <path d={leaf(s, s * 0.3)} fill={color} fillOpacity={solid ? 0.55 : side > 0 ? 0.3 : 0.14} />
            <path d={`M0 0V${round(-s * 0.8)}`} strokeWidth="0.6" opacity="0.7" />
          </g>
        ));
      })}
      <g transform={`translate(${bend} ${-length}) rotate(${bend * 0.35})`}>
        <path d={leaf(size * 0.62, size * 0.17)} fill={color} fillOpacity={0.3} />
      </g>
    </g>
  );
}

/** A protea seen from the side, opening upwards from (0, 0). */
function Protea({ size = 60, color, second }) {
  const ring = (count, spread, length, width, opacity) => Array.from({ length: count }, (_, i) => {
    const angle = -spread + (i * 2 * spread) / (count - 1);
    return { angle, length: length * (1 - Math.abs(angle) / 420), width, opacity };
  }).sort((a, b) => Math.abs(b.angle) - Math.abs(a.angle));
  return (
    <g stroke={color} strokeWidth="1" strokeLinejoin="round" strokeLinecap="round">
      {[...ring(9, 82, size, size * 0.17, 0.55), ...ring(7, 52, size * 0.92, size * 0.15, 0.8)].map((petal, i) => (
        <g key={i} transform={`rotate(${round(petal.angle)})`}>
          <path d={leaf(petal.length, petal.width)} fill="#fff" stroke="none" />
          <path d={leaf(petal.length, petal.width)} fill={second} fillOpacity={petal.opacity} />
        </g>
      ))}
      <path d={`M${-size * 0.24} ${-size * 0.2}Q${-size * 0.26} ${-size * 0.68} 0 ${-size * 0.74}Q${size * 0.26} ${-size * 0.68} ${size * 0.24} ${-size * 0.2}Q0 ${size * 0.02} ${-size * 0.24} ${-size * 0.2}Z`} fill="#fff" stroke="none" />
      <path d={`M${-size * 0.24} ${-size * 0.2}Q${-size * 0.26} ${-size * 0.68} 0 ${-size * 0.74}Q${size * 0.26} ${-size * 0.68} ${size * 0.24} ${-size * 0.2}Q0 ${size * 0.02} ${-size * 0.24} ${-size * 0.2}Z`} fill={color} fillOpacity="0.18" />
      {[-0.16, -0.08, 0, 0.08, 0.16].map((x) => (
        <path key={x} d={`M${round(size * x * 0.7)} ${round(-size * 0.14)}Q${round(size * x * 1.5)} ${round(-size * 0.45)} ${round(size * x * 0.6)} ${round(-size * 0.7)}`} fill="none" strokeWidth="0.7" />
      ))}
    </g>
  );
}

function Bouquet({ color, second }) {
  return (
    <svg viewBox="0 0 200 190" width="100%" height="100%" preserveAspectRatio="xMinYMax meet" style={{ overflow: 'visible' }}>
      <g transform="translate(26 190) rotate(-2)"><Stem length={172} bend={-14} leaves={8} size={30} color={color} /></g>
      <g transform="translate(60 188) rotate(30)"><Stem length={138} bend={18} leaves={7} size={26} color={color} /></g>
      <g transform="translate(64 186) rotate(66)"><Stem length={128} bend={16} leaves={6} size={24} color={color} solid /></g>
      <g transform="translate(112 192) rotate(40)"><Protea size={48} color={color} second={second} /></g>
      <g transform="translate(50 184) rotate(8)"><Protea size={76} color={color} second={second} /></g>
    </svg>
  );
}

function Spray({ color }) {
  return (
    <svg viewBox="0 0 160 40" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">
      <g transform="translate(78 24) rotate(-90)"><Stem length={68} bend={10} leaves={5} size={17} color={color} /></g>
      <g transform="translate(82 24) scale(-1 1) rotate(-90)"><Stem length={68} bend={10} leaves={5} size={17} color={color} /></g>
      <circle cx="80" cy="24" r="2.4" fill={color} />
    </svg>
  );
}

function Arch({ color, second, width, height }) {
  const path = (inset) => {
    const w = width - inset * 2;
    const r = Math.min(w / 2, height - inset * 2);
    return `M${inset} ${height - inset}V${inset + r}A${w / 2} ${r} 0 0 1 ${width - inset} ${inset + r}V${height - inset}Z`;
  };
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="100%" preserveAspectRatio="none">
      <path d={path(1)} fill={second || 'none'} stroke={color} strokeWidth="1.6" />
      <path d={path(10)} fill="none" stroke={color} strokeWidth="0.8" opacity="0.7" />
    </svg>
  );
}

/** A woven-looking border of triangles and diamonds. */
function Band({ color, second, width, height }) {
  const count = Math.max(1, Math.round(width / height));
  return (
    <svg viewBox={`0 0 ${count * 40} 40`} width="100%" height="100%" preserveAspectRatio="none">
      <rect width={count * 40} height="40" fill={color} />
      {Array.from({ length: count }, (_, i) => (
        <g key={i} transform={`translate(${i * 40} 0)`}>
          <path d="M20 5L33 18H7ZM20 35L33 22H7Z" fill="#fff" fillOpacity="0.92" />
          <path d="M20 10.5L26 16H14ZM20 29.5L26 24H14Z" fill={color} />
        </g>
      ))}
      {Array.from({ length: count + 1 }, (_, i) => <path key={i} d={`M${i * 40} 5l15 15l-15 15l-15 -15Z`} fill={second} />)}
      <path d={`M0 2H${count * 40}M0 38H${count * 40}`} stroke={second} strokeWidth="1.6" />
    </svg>
  );
}

const Rule = ({ color, width, height }) => (
  <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="100%" preserveAspectRatio="none">
    <path d={`M0 ${height / 2}H${width / 2 - 12}M${width / 2 + 12} ${height / 2}H${width}`} stroke={color} strokeWidth="1" />
    <path d={`M${width / 2} ${height / 2 - 5}l5 5l-5 5l-5 -5Z`} fill={color} />
  </svg>
);

const Line = ({ color, width, height }) => (
  <svg viewBox={`0 0 ${width} ${height}`} width="100%" height="100%" preserveAspectRatio="none">
    <path d={`M0 ${height / 2}H${width}`} stroke={color} strokeWidth="1" />
  </svg>
);

const Ring = ({ color, second }) => (
  <svg viewBox="0 0 100 100" width="100%" height="100%">
    <circle cx="50" cy="50" r="48" fill="none" stroke={color} strokeWidth="1.4" />
    <circle cx="50" cy="50" r="42.5" fill="none" stroke={second || color} strokeWidth="2.4" strokeDasharray="0.1 6.58" strokeLinecap="round" />
  </svg>
);

const DRAWINGS = { arch: Arch, bouquet: Bouquet, spray: Spray, band: Band, rule: Rule, line: Line, ring: Ring };

export default function InvitationArt({ item, accentColor = '#A67B5B' }) {
  const Drawing = DRAWINGS[item.art];
  if (!Drawing) return null;
  const color = item.color || accentColor;
  return (
    <div className="w-full h-full pointer-events-none" style={item.flip ? { transform: 'scaleX(-1)' } : undefined}>
      <Drawing color={color} second={item.color2 || (item.art === 'arch' ? undefined : color)} width={item.width || 100} height={item.height || 100} />
    </div>
  );
}
