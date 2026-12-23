import { useId } from 'react';

export default function Bottle({ product, size = 'card' }) {
  const uid = useId().replace(/:/g, '');
  const { palette, name } = product;
  const nameParts = name.split(' ');
  const firstLine = nameParts[0];
  const secondLine = nameParts.slice(1).join(' ');

  const liquidId = `${uid}-liquid`;
  const glassId = `${uid}-glass`;
  const capId = `${uid}-cap`;

  return (
    <div
      className={`bottle bottle--${size}`}
      style={{ '--glow': palette.glow, '--accent': palette.accent }}
      aria-hidden="true"
    >
      <div className="bottle__halo" />
      <svg className="bottle__svg" viewBox="0 0 240 380" role="presentation">
        <defs>
          <linearGradient id={liquidId} x1="0" y1="0" x2="0.85" y2="1">
            <stop offset="0%" stopColor={palette.liquid[0]} />
            <stop offset="55%" stopColor={palette.liquid[1]} />
            <stop offset="100%" stopColor={palette.liquid[2]} />
          </linearGradient>
          <linearGradient id={glassId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="rgba(255,255,255,0.24)" />
            <stop offset="38%" stopColor="rgba(255,255,255,0.03)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0.10)" />
          </linearGradient>
          <linearGradient id={capId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#544b3f" />
            <stop offset="42%" stopColor="#211e1a" />
            <stop offset="100%" stopColor="#0c0b0a" />
          </linearGradient>
        </defs>

        <ellipse cx="120" cy="358" rx="74" ry="10" fill="rgba(0,0,0,0.5)" />

        <rect
          x="90"
          y="14"
          width="60"
          height="64"
          rx="10"
          fill={`url(#${capId})`}
          stroke="rgba(255,255,255,0.14)"
        />
        <rect x="98" y="24" width="9" height="42" rx="4.5" fill="rgba(255,255,255,0.09)" />
        <rect
          x="90"
          y="14"
          width="60"
          height="4"
          rx="2"
          fill={palette.accent}
          opacity="0.65"
        />

        <rect x="104" y="76" width="32" height="30" fill="#141210" />
        <rect x="100" y="88" width="40" height="11" rx="3" fill="#1d1a16" />

        <path
          d="M62 124C62 111 72 104 84 104H156C168 104 178 111 178 124V300C178 326 158 344 130 344H110C82 344 62 326 62 300V124Z"
          fill="rgba(16,14,12,0.78)"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1.2"
        />
        <path
          d="M72 162H168V294C168 316 152 332 130 332H110C88 332 72 316 72 294V162Z"
          fill={`url(#${liquidId})`}
          opacity="0.9"
        />
        <ellipse cx="120" cy="162" rx="47" ry="6" fill="rgba(255,255,255,0.2)" />
        <path
          d="M72 162H168V176C140 186 100 186 72 176V162Z"
          fill="rgba(255,255,255,0.14)"
        />

        <path
          d="M64 124C64 112 73 106 84 106H156C167 106 176 112 176 124V300C176 324 158 342 130 342H110C82 342 64 324 64 300V124Z"
          fill={`url(#${glassId})`}
        />
        <path
          d="M77 122V294C77 311 87 324 101 331"
          fill="none"
          stroke="rgba(255,255,255,0.4)"
          strokeWidth="3"
          strokeLinecap="round"
          opacity="0.7"
        />
        <path
          d="M164 132V286"
          fill="none"
          stroke="rgba(255,255,255,0.10)"
          strokeWidth="2"
          strokeLinecap="round"
        />

        <rect
          x="82"
          y="188"
          width="76"
          height="92"
          rx="5"
          fill="rgba(10,9,8,0.82)"
          stroke="rgba(255,255,255,0.15)"
        />
        <text
          x="120"
          y="213"
          textAnchor="middle"
          fill={palette.accent}
          fontSize="7.5"
          letterSpacing="2.4"
          fontFamily="'Noto Sans KR', Arial, sans-serif"
        >
          NOCTURNE
        </text>
        <line x1="98" y1="223" x2="142" y2="223" stroke="rgba(255,255,255,0.24)" />
        <text
          x="120"
          y="245"
          textAnchor="middle"
          fill="#f2ece2"
          fontSize="10"
          letterSpacing="1"
          fontFamily="'Cormorant Garamond', Georgia, serif"
        >
          {firstLine}
        </text>
        <text
          x="120"
          y="259"
          textAnchor="middle"
          fill="#f2ece2"
          fontSize="10"
          letterSpacing="1"
          fontFamily="'Cormorant Garamond', Georgia, serif"
        >
          {secondLine}
        </text>
        <text
          x="120"
          y="273"
          textAnchor="middle"
          fill="rgba(255,255,255,0.58)"
          fontSize="5.5"
          letterSpacing="1.5"
          fontFamily="'Noto Sans KR', Arial, sans-serif"
        >
          EAU DE PARFUM
        </text>

        <text
          x="120"
          y="308"
          textAnchor="middle"
          fill="rgba(255,255,255,0.54)"
          fontSize="6"
          letterSpacing="2"
          fontFamily="'Noto Sans KR', Arial, sans-serif"
        >
          50 ML
        </text>
      </svg>
    </div>
  );
}
