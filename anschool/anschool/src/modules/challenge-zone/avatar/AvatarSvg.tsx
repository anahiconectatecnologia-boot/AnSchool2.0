import type { AvatarLook } from './look';

interface Props {
  look: AvatarLook;
  size?: number;
  bg?: string;
  label?: string;
}

const shade = (hex: string, amt: number): string => {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
  const b = Math.max(0, Math.min(255, (n & 255) + amt));
  return `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
};

function HairBack({ look }: { look: AvatarLook }) {
  const col = look.hairColor;
  switch (look.hair) {
    case 'long':
      return <path d="M32 58 Q30 24 60 22 Q90 24 88 58 L92 100 Q60 112 28 100 Z" fill={col} />;
    case 'afro':
      return <circle cx="60" cy="46" r="34" fill={col} />;
    case 'ponytail':
      return <path d="M82 40 Q108 44 100 82 Q92 70 84 58 Z" fill={col} />;
    case 'braids':
      return (
        <g fill={col}>
          <rect x="30" y="52" width="9" height="46" rx="4.5" />
          <rect x="81" y="52" width="9" height="46" rx="4.5" />
        </g>
      );
    case 'bun':
      return <circle cx="60" cy="14" r="11" fill={col} />;
    default:
      return null;
  }
}

function HairFront({ look }: { look: AvatarLook }) {
  const col = look.hairColor;
  switch (look.hair) {
    case 'bald':
      return null;
    case 'mohawk':
      return <path d="M54 24 L58 4 L62 4 L66 24 Z" fill={col} />;
    case 'curly':
      return (
        <g fill={col}>
          {[36, 46, 56, 66, 76, 84].map((x, i) => (
            <circle key={x} cx={x} cy={i % 2 ? 30 : 34} r="9" />
          ))}
        </g>
      );
    case 'afro':
      return <path d="M34 50 Q36 26 60 26 Q84 26 86 50 Q76 38 60 38 Q44 38 34 50 Z" fill={col} />;
    default:
      return <path d="M34 54 Q32 24 60 24 Q88 24 86 54 Q82 40 66 38 Q52 44 40 40 Q36 44 34 54 Z" fill={col} />;
  }
}

function Outfit({ look }: { look: AvatarLook }) {
  const col = look.outfitColor;
  const dark = shade(col, -45);
  const wide = look.body === 'hombre' ? 0 : look.body === 'mujer' ? 6 : 3;
  const x1 = 22 + wide;
  const x2 = 98 - wide;
  const torso = `M${x1} 140 L${x1 + 4} 100 Q${x1 + 8} 86 40 84 L80 84 Q${x2 - 8} 86 ${x2 - 4} 100 L${x2} 140 Z`;
  switch (look.outfit) {
    case 'dress':
      return (
        <g>
          <path d={`M${x1 - 4} 140 L${x1 + 8} 96 Q${x1 + 12} 86 42 84 L78 84 Q${x2 - 12} 86 ${x2 - 8} 96 L${x2 + 4} 140 Z`} fill={col} />
          <path d="M44 100 Q60 108 76 100" stroke={dark} strokeWidth="3" fill="none" />
        </g>
      );
    case 'hoodie':
      return (
        <g>
          <path d={torso} fill={col} />
          <path d="M40 84 Q60 104 80 84 Q74 78 60 78 Q46 78 40 84 Z" fill={dark} />
          <rect x="50" y="118" width="20" height="12" rx="3" fill={dark} opacity="0.55" />
          <line x1="55" y1="94" x2="55" y2="108" stroke="#fff" strokeWidth="1.6" />
          <line x1="65" y1="94" x2="65" y2="108" stroke="#fff" strokeWidth="1.6" />
        </g>
      );
    case 'jacket':
      return (
        <g>
          <path d={torso} fill={col} />
          <path d="M60 86 L60 140" stroke={dark} strokeWidth="3" />
          <path d="M44 84 L60 104 L76 84" fill="#fff" opacity="0.85" />
          <path d="M44 84 L56 98 L46 100 Z M76 84 L64 98 L74 100 Z" fill={dark} />
        </g>
      );
    case 'racing':
      return (
        <g>
          <path d={torso} fill={col} />
          <rect x="52" y="86" width="16" height="54" fill="#fff" opacity="0.9" />
          <rect x="56" y="86" width="8" height="54" fill="#111" opacity="0.85" />
          <path d="M42 84 L60 96 L78 84 L72 80 L60 88 L48 80 Z" fill={dark} />
        </g>
      );
    case 'suit':
      return (
        <g>
          <path d={torso} fill={col} />
          <path d="M48 84 L60 112 L72 84 Z" fill="#fff" />
          <path d="M58 92 L62 92 L64 118 L60 124 L56 118 Z" fill="#ef4444" />
          <path d="M44 84 L58 120 L40 108 Z M76 84 L62 120 L80 108 Z" fill={dark} />
        </g>
      );
    case 'lab':
      return (
        <g>
          <path d={torso} fill="#f8fafc" />
          <path d="M60 86 L60 140" stroke="#cbd5e1" strokeWidth="2" />
          <path d="M42 84 L60 108 L78 84 Z" fill={col} />
          {[104, 116, 128].map((y) => (
            <circle key={y} cx="56" cy={y} r="1.8" fill="#94a3b8" />
          ))}
          <rect x="68" y="108" width="12" height="10" rx="2" fill="none" stroke="#94a3b8" strokeWidth="1.4" />
        </g>
      );
    case 'astro':
      return (
        <g>
          <path d={torso} fill="#f1f5f9" />
          <rect x="46" y="104" width="28" height="18" rx="4" fill={col} />
          <circle cx="54" cy="113" r="3" fill="#22d3ee" />
          <circle cx="66" cy="113" r="3" fill="#ef4444" />
          <path d="M36 86 Q60 100 84 86 L84 80 Q60 92 36 80 Z" fill={col} />
        </g>
      );
    default:
      return (
        <g>
          <path d={torso} fill={col} />
          <path d="M46 84 Q60 98 74 84 Q68 80 60 80 Q52 80 46 84 Z" fill={dark} />
        </g>
      );
  }
}

function Accessory({ look }: { look: AvatarLook }) {
  switch (look.accessory) {
    case 'glasses':
      return (
        <g fill="none" stroke="#111827" strokeWidth="2.2">
          <circle cx="48" cy="62" r="8" />
          <circle cx="72" cy="62" r="8" />
          <line x1="56" y1="62" x2="64" y2="62" />
        </g>
      );
    case 'sunglasses':
      return (
        <g>
          <rect x="39" y="55" width="19" height="12" rx="4" fill="#111827" />
          <rect x="62" y="55" width="19" height="12" rx="4" fill="#111827" />
          <line x1="58" y1="60" x2="62" y2="60" stroke="#111827" strokeWidth="2" />
        </g>
      );
    case 'headphones':
      return (
        <g>
          <path d="M32 62 Q32 22 60 22 Q88 22 88 62" fill="none" stroke="#1f2937" strokeWidth="5" />
          <rect x="26" y="56" width="11" height="20" rx="5" fill="#ff2d87" />
          <rect x="83" y="56" width="11" height="20" rx="5" fill="#ff2d87" />
        </g>
      );
    case 'cap':
      return (
        <g>
          <path d="M34 50 Q34 22 60 22 Q86 22 86 50 Z" fill="#ef4444" />
          <path d="M60 46 L98 48 Q96 54 60 52 Z" fill="#b91c1c" />
        </g>
      );
    case 'headband':
      return <path d="M34 48 Q60 36 86 48 L86 55 Q60 43 34 55 Z" fill="#fbbf24" />;
    case 'scarf':
      return (
        <g>
          <rect x="40" y="80" width="40" height="11" rx="5" fill="#f97316" />
          <rect x="68" y="86" width="10" height="26" rx="4" fill="#ea580c" />
        </g>
      );
    case 'crown':
      return <path d="M42 30 L46 14 L54 26 L60 10 L66 26 L74 14 L78 30 Z" fill="#fbbf24" stroke="#b45309" strokeWidth="1.5" />;
    default:
      return null;
  }
}

export default function AvatarSvg({ look, size = 96, bg = 'rgba(255,45,135,0.16)', label }: Props) {
  const skin = look.skin;
  const skinDark = shade(skin, -28);
  const jaw = look.body === 'hombre' ? 'M36 56 Q36 94 60 96 Q84 94 84 56 Z' : look.body === 'mujer' ? 'M38 56 Q38 90 60 96 Q82 90 82 56 Z' : 'M37 56 Q37 92 60 96 Q83 92 83 56 Z';
  return (
    <svg width={size} height={size * (140 / 120)} viewBox="0 0 120 140" role="img" aria-label={label ?? 'Avatar'} style={{ display: 'block' }}>
      <rect x="0" y="0" width="120" height="140" rx="22" fill={bg} />
      <HairBack look={look} />
      <rect x="52" y="86" width="16" height="12" fill={skinDark} />
      <Outfit look={look} />
      <ellipse cx="34" cy="64" rx="5" ry="7" fill={skin} />
      <ellipse cx="86" cy="64" rx="5" ry="7" fill={skin} />
      <path d={jaw} fill={skin} />
      <ellipse cx="60" cy="58" rx="25" ry="26" fill={skin} />
      <circle cx="49" cy="62" r="2.6" fill="#1f2937" />
      <circle cx="71" cy="62" r="2.6" fill="#1f2937" />
      <path d="M44 55 Q49 52 54 55 M66 55 Q71 52 76 55" stroke="#1f2937" strokeWidth="1.8" fill="none" strokeLinecap="round" />
      <path d="M52 77 Q60 84 68 77" stroke="#9f1239" strokeWidth="2.4" fill="none" strokeLinecap="round" />
      {look.body === 'mujer' && (
        <g fill="#fb7185" opacity="0.35">
          <circle cx="44" cy="72" r="4" />
          <circle cx="76" cy="72" r="4" />
        </g>
      )}
      <HairFront look={look} />
      <Accessory look={look} />
    </svg>
  );
}
