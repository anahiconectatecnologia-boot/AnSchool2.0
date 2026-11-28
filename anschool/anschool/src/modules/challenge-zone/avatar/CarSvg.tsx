import type { CarLook } from './look';

interface Props {
  look: CarLook;
  size?: number;
}

export default function CarSvg({ look, size = 90 }: Props) {
  const dc = look.decalColor;
  return (
    <svg width={size * 0.6} height={size} viewBox="0 0 60 100" role="img" aria-label="Coche" style={{ display: 'block' }}>
      <g fill={look.wheels}>
        <rect x="2" y="16" width="9" height="20" rx="3" />
        <rect x="49" y="16" width="9" height="20" rx="3" />
        <rect x="2" y="64" width="9" height="20" rx="3" />
        <rect x="49" y="64" width="9" height="20" rx="3" />
      </g>
      {look.spoiler !== 'none' && <rect x={look.spoiler === 'big' ? 6 : 12} y="86" width={look.spoiler === 'big' ? 48 : 36} height={look.spoiler === 'big' ? 8 : 5} rx="2" fill="#111827" />}
      <rect x="9" y="6" width="42" height="84" rx="16" fill={look.color} />
      {look.decal === 'stripes' && (
        <g fill={dc}>
          <rect x="22" y="6" width="5" height="84" />
          <rect x="33" y="6" width="5" height="84" />
        </g>
      )}
      {look.decal === 'dots' && (
        <g fill={dc}>
          {[
            [18, 24],
            [42, 24],
            [18, 70],
            [42, 70],
            [30, 52]
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="3.4" />
          ))}
        </g>
      )}
      {look.decal === 'flame' && (
        <g fill={dc}>
          <path d="M12 86 Q16 70 22 74 Q22 62 28 68 Q30 54 34 66 Q40 60 38 74 Q46 70 48 86 Z" />
        </g>
      )}
      {look.decal === 'star' && (
        <g fill={dc}>
          {[
            [22, 30],
            [40, 46],
            [24, 66]
          ].map(([x, y]) => (
            <path key={`${x}-${y}`} d={`M${x} ${y - 5} L${x + 1.6} ${y - 1.6} L${x + 5} ${y - 1.4} L${x + 2.4} ${y + 1} L${x + 3.2} ${y + 4.6} L${x} ${y + 2.6} L${x - 3.2} ${y + 4.6} L${x - 2.4} ${y + 1} L${x - 5} ${y - 1.4} L${x - 1.6} ${y - 1.6} Z`} />
          ))}
        </g>
      )}
      <rect x="16" y="30" width="28" height="22" rx="6" fill="rgba(10,10,14,0.85)" />
      <rect x="15" y="9" width="8" height="5" rx="2" fill="#fff" />
      <rect x="37" y="9" width="8" height="5" rx="2" fill="#fff" />
    </svg>
  );
}
