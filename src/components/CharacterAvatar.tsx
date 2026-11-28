import type { PlayerCosmetics } from '../shared/types';
import { getTunicDef } from '../canvas/spriteRenderer';

interface CharacterAvatarProps {
  cosmetics: PlayerCosmetics;
  size?: number;
  className?: string;
  dead?: boolean;
}

export function CharacterAvatar({
  cosmetics,
  size = 64,
  className = '',
  dead = false,
}: CharacterAvatarProps) {
  const tunic = getTunicDef(cosmetics.color);
  const acc = new Set(cosmetics.accessories || []);

  return (
    <svg
      width={size}
      height={size}
      viewBox="-34 -42 68 72"
      className={className}
      aria-hidden="true"
    >
      {/* Ground Shadow */}
      <ellipse cx="0" cy="22" rx="19" ry="7" fill="rgba(26,22,20,0.22)" />

      {/* Manto / Capa */}
      {acc.has('manto') && (
        <path
          d="M -14 -4 Q -26 8 -22 21 L -4 19 L -8 -4 Z"
          fill={tunic.shade}
          stroke="#1A1614"
          strokeWidth="3"
          strokeLinejoin="round"
        />
      )}

      {/* Legs */}
      <rect x="-12.5" y="11" width="11" height="11" rx="5" fill="#D9A97E" stroke="#1A1614" strokeWidth="3" />
      <rect x="1.5" y="11" width="11" height="11" rx="5" fill="#D9A97E" stroke="#1A1614" strokeWidth="3" />
      <rect x="-12" y="18" width="10" height="3" fill="#6B4226" />
      <rect x="2" y="18" width="10" height="3" fill="#6B4226" />

      {/* Rounded Tunic */}
      <rect x="-16" y="-9" width="32" height="27" rx="11" fill={tunic.fill} stroke="#1A1614" strokeWidth="3.2" />
      <rect x="-14.5" y="4" width="29" height="5.5" fill={tunic.accent} stroke="#1A1614" strokeWidth="2" />

      {/* Head */}
      <circle cx="0" cy="-15" r="13.5" fill="#F2C7A2" stroke="#1A1614" strokeWidth="3.2" />

      {/* Eyes */}
      {dead ? (
        <g stroke="#1A1614" strokeWidth="2.2" strokeLinecap="round">
          <path d="M -0.5 -18 L 3.5 -14 M 3.5 -18 L -0.5 -14" />
          <path d="M 6 -18 L 10 -14 M 10 -18 L 6 -14" />
        </g>
      ) : (
        <>
          <circle cx="1.5" cy="-16" r="2.1" fill="#1A1614" />
          <circle cx="8.2" cy="-16" r="2.1" fill="#1A1614" />
          <circle cx="2.1" cy="-16.7" r="0.7" fill="#FFFFFF" />
          <circle cx="8.8" cy="-16.7" r="0.7" fill="#FFFFFF" />
          {!acc.has('barba') && (
            <path
              d="M 2.5 -11.5 Q 5 -9 7.5 -11.5"
              fill="none"
              stroke="#1A1614"
              strokeWidth="2"
              strokeLinecap="round"
            />
          )}
        </>
      )}

      {/* Barba */}
      {acc.has('barba') && (
        <path
          d="M -6 -12 Q 4 -9 13 -12 Q 13 -1 4 0 Q -7 -1 -6 -12 Z"
          fill="#4B3222"
          stroke="#1A1614"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
      )}

      {/* Véu */}
      {acc.has('veu') && (
        <path
          d="M -11 -22 Q 0 -32 12 -23 Q -14 -24 -17 -2 L -10 -2 Q -12 -15 -11 -22 Z"
          fill="#F7EFE0"
          stroke="#1A1614"
          strokeWidth="2.8"
          strokeLinejoin="round"
        />
      )}

      {/* Turbante */}
      {acc.has('turbante') && (
        <g>
          <ellipse cx="0" cy="-24" rx="15" ry="8.5" fill={tunic.accent} stroke="#1A1614" strokeWidth="2.8" />
          <path d="M -11 -24 Q 0 -19 11 -24" fill="none" stroke="#1A1614" strokeWidth="2.2" />
          <circle cx="3" cy="-24" r="2.8" fill="#E04F3E" stroke="#1A1614" strokeWidth="2" />
        </g>
      )}

      {/* Coroa */}
      {acc.has('coroa') && (
        <path
          d={
            acc.has('turbante')
              ? 'M -9 -27 L -10 -36 L -4 -32 L 0 -38 L 4 -32 L 10 -36 L 9 -27 Z'
              : 'M -9 -22 L -10 -31 L -4 -27 L 0 -33 L 4 -27 L 10 -31 L 9 -22 Z'
          }
          fill="#F5C13B"
          stroke="#1A1614"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      )}

      {/* Cajado */}
      {acc.has('cajado') && (
        <path
          d="M 19 20 L 19 -18 A 4.5 4.5 0 0 1 28 -18"
          fill="none"
          stroke="#6B4226"
          strokeWidth="5"
          strokeLinecap="round"
        />
      )}

      {/* Pergaminho */}
      {acc.has('pergaminho') && (
        <g transform="translate(-17, 6) rotate(-16)">
          <rect x="-5" y="-9" width="10" height="18" rx="3" fill="#F6E6C2" stroke="#1A1614" strokeWidth="2.4" />
          <rect x="-6.5" y="-10.5" width="13" height="3" fill="#8C5A32" />
          <rect x="-6.5" y="7.5" width="13" height="3" fill="#8C5A32" />
        </g>
      )}
    </svg>
  );
}
