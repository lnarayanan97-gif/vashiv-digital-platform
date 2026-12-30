import React from 'react';
import type { BotState, MascotDefinition } from './mascotConfig.ts';

interface RobotToySvgProps {
  bot: MascotDefinition;
  state: BotState;
  blinking: boolean;
  eyeOffset: { x: number; y: number };
  reducedMotion: boolean;
}

/**
 * Original glossy 3D-shaded futuristic cartoon robot toy character.
 * Each bot has its own color gradients, silhouette accessory, and animated expressions.
 */
export const RobotToySvg: React.FC<RobotToySvgProps> = ({
  bot,
  state,
  blinking,
  eyeOffset,
  reducedMotion,
}) => {
  const { id, colors, antennaStyle } = bot;
  const uid = `vd-${id}`;

  const isRunning = !reducedMotion && (state === 'run' || state === 'chase');
  const isWalking = !reducedMotion && state === 'walk';
  const isJumping = state === 'jump' || state === 'react';
  const isLanding = state === 'land';
  const isSitting = state === 'sit';
  const isDancing = !reducedMotion && state === 'dance';
  const isWaving = state === 'wave' || state === 'react';
  const isBump = state === 'bump';
  const isHappy = state === 'wave' || state === 'dance' || state === 'react' || state === 'sit';

  const renderAntenna = () => {
    switch (antennaStyle) {
      case 'bolt':
        return (
          <g>
            <path d="M54 17L49 5L58 8L55 2L64 14" stroke={colors.accent} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="56" cy="4" r="3" fill={colors.highlight} />
          </g>
        );
      case 'halo':
        return (
          <g>
            <ellipse cx="60" cy="8" rx="18" ry="4.5" stroke={colors.accent} strokeWidth="3" fill="none" />
            <ellipse cx="60" cy="7.5" rx="18" ry="4.5" stroke="#FFFFFF" strokeWidth="1" strokeOpacity="0.65" fill="none" />
          </g>
        );
      case 'fin':
        return (
          <g>
            <path d="M46 18L42 4C50 5 57 10 58 17" fill={`url(#${uid}-head)`} />
            <path d="M74 18L78 4C70 5 63 10 62 17" fill={`url(#${uid}-head)`} />
          </g>
        );
      case 'crown':
        return (
          <g>
            <path d="M44 17L47 6L55 12L60 4L65 12L73 6L76 17Z" fill={colors.accent} />
            <circle cx="60" cy="4" r="2.6" fill="#FFFFFF" opacity="0.9" />
          </g>
        );
      case 'hearts':
        return (
          <g>
            <path d="M42 20L35 9" stroke={colors.accent} strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="33" cy="7.5" r="4.8" fill={colors.highlight} />
            <path d="M78 20L85 9" stroke={colors.accent} strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="87" cy="7.5" r="4.8" fill={colors.highlight} />
          </g>
        );
      case 'dish':
        return (
          <g>
            <line x1="60" y1="16" x2="60" y2="7" stroke={colors.accent} strokeWidth="3.5" strokeLinecap="round" />
            <circle cx="60" cy="5.5" r="5" fill={colors.highlight} />
            <circle cx="58.5" cy="4" r="1.6" fill="#FFFFFF" />
          </g>
        );
      case 'loop':
        return (
          <g>
            <path d="M48 16C48 5 72 5 72 16" stroke={colors.accent} strokeWidth="3.5" fill="none" strokeLinecap="round" />
            <circle cx="60" cy="7" r="3.6" fill={colors.highlight} />
          </g>
        );
      default:
        return (
          <g>
            <path d="M42 20L34 8" stroke={colors.primary} strokeWidth="3.8" strokeLinecap="round" />
            <circle cx="33" cy="7" r="4.5" fill={colors.highlight} />
            <path d="M78 20L86 8" stroke={colors.primary} strokeWidth="3.8" strokeLinecap="round" />
            <circle cx="87" cy="7" r="4.5" fill={colors.highlight} />
          </g>
        );
    }
  };

  return (
    <svg
      viewBox="0 0 120 128"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`h-full w-full overflow-visible select-none ${
        isLanding
          ? 'toy-squash'
          : isJumping
            ? 'toy-stretch'
            : isDancing
              ? 'toy-dance'
              : isBump
                ? 'toy-bump'
                : ''
      }`}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={`${uid}-body`} cx="32%" cy="24%" r="76%">
          <stop offset="0%" stopColor={colors.highlight} />
          <stop offset="30%" stopColor={colors.primary} />
          <stop offset="76%" stopColor={colors.shadow} />
          <stop offset="100%" stopColor={colors.deep} />
        </radialGradient>
        <radialGradient id={`${uid}-head`} cx="30%" cy="20%" r="80%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.85" />
          <stop offset="18%" stopColor={colors.highlight} />
          <stop offset="52%" stopColor={colors.primary} />
          <stop offset="100%" stopColor={colors.deep} />
        </radialGradient>
        <linearGradient id={`${uid}-visor`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#122640" />
          <stop offset="58%" stopColor="#071222" />
          <stop offset="100%" stopColor="#0F233C" />
        </linearGradient>
        <linearGradient id={`${uid}-shoe`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#475569" />
          <stop offset="45%" stopColor="#0F172A" />
          <stop offset="100%" stopColor="#334155" />
        </linearGradient>
      </defs>

      {/* Left / Back Leg */}
      <g
        className={
          isSitting
            ? 'toy-leg-sit'
            : isRunning
              ? 'toy-leg-run-b'
              : isWalking
                ? 'toy-leg-walk-b'
                : isJumping
                  ? 'toy-leg-jump-b'
                  : ''
        }
        style={{ transformOrigin: '48px 90px' }}
      >
        <rect x="40" y="90" width="14" height="21" rx="7" fill={`url(#${uid}-body)`} />
        <rect x="37" y="106" width="21" height="11" rx="5.5" fill={`url(#${uid}-shoe)`} />
        <rect x="40" y="111.5" width="15" height="2.6" rx="1.3" fill={colors.accent} />
      </g>

      {/* Right / Front Leg */}
      <g
        className={
          isSitting
            ? 'toy-leg-sit'
            : isRunning
              ? 'toy-leg-run-f'
              : isWalking
                ? 'toy-leg-walk-f'
                : isJumping
                  ? 'toy-leg-jump-f'
                  : ''
        }
        style={{ transformOrigin: '72px 90px' }}
      >
        <rect x="66" y="90" width="14" height="21" rx="7" fill={`url(#${uid}-body)`} />
        <rect x="63" y="106" width="21" height="11" rx="5.5" fill={`url(#${uid}-shoe)`} />
        <rect x="66" y="111.5" width="15" height="2.6" rx="1.3" fill={colors.accent} />
      </g>

      {/* Left Arm */}
      <g
        className={
          isDancing
            ? 'toy-arm-dance-l'
            : isRunning
              ? 'toy-arm-run-b'
              : isWalking
                ? 'toy-arm-walk-b'
                : isJumping
                  ? 'toy-arm-up'
                  : ''
        }
        style={{ transformOrigin: '28px 66px' }}
      >
        <circle cx="29" cy="67" r="5" fill="#1E293B" />
        <rect x="16" y="65" width="14" height="23" rx="7" fill={`url(#${uid}-body)`} />
        <ellipse cx="21" cy="71" rx="2.6" ry="5" fill="#FFFFFF" opacity="0.45" />
      </g>

      {/* Cute Chubby Glossy Rounded Torso */}
      <g className={!reducedMotion && state === 'idle' ? 'toy-breathe' : ''}>
        <rect x="29" y="57" width="62" height="38" rx="19" fill={`url(#${uid}-body)`} />
        <path
          d="M41 64C51 59.5 69 59.5 79 64C72 69 48 69 41 64Z"
          fill="#FFFFFF"
          opacity="0.45"
        />
        {/* Glowing mini chest core */}
        <circle cx="60" cy="77" r="9.5" fill="#071426" opacity="0.82" />
        <circle cx="60" cy="77" r="5.5" fill={colors.accent} />
        <circle cx="58.2" cy="75.2" r="2" fill="#FFFFFF" opacity="0.9" />
      </g>

      {/* Neck Ring */}
      <rect x="46" y="52" width="28" height="7" rx="3.5" fill="#1E293B" />

      {/* Right Arm (Waves / Dances) */}
      <g
        className={
          isWaving
            ? 'toy-arm-wave'
            : isDancing
              ? 'toy-arm-dance-r'
              : isRunning
                ? 'toy-arm-run-f'
                : isWalking
                  ? 'toy-arm-walk-f'
                  : isJumping
                    ? 'toy-arm-up'
                    : ''
        }
        style={{ transformOrigin: '92px 66px' }}
      >
        <circle cx="91" cy="67" r="5" fill="#1E293B" />
        <rect x="90" y="65" width="14" height="23" rx="7" fill={`url(#${uid}-body)`} />
        <ellipse cx="95" cy="71" rx="2.6" ry="5" fill="#FFFFFF" opacity="0.45" />
      </g>

      {/* Big Cute Head Assembly */}
      <g
        className={isRunning ? 'toy-head-bob' : !reducedMotion ? 'toy-breathe' : ''}
        style={{ transformOrigin: '60px 38px' }}
      >
        {renderAntenna()}

        {/* Rounded Ear Pods */}
        <rect x="17" y="29" width="9" height="17" rx="4.5" fill="#1E293B" />
        <rect x="19" y="32" width="3" height="11" rx="1.5" fill={colors.accent} opacity="0.85" />
        <rect x="94" y="29" width="9" height="17" rx="4.5" fill="#1E293B" />
        <rect x="98" y="32" width="3" height="11" rx="1.5" fill={colors.accent} opacity="0.85" />

        {/* Glossy Toy Helmet */}
        <rect x="22" y="13" width="76" height="45" rx="22.5" fill={`url(#${uid}-head)`} />

        {/* Crisp 3D Top Specular Highlight */}
        <ellipse cx="47" cy="21" rx="13" ry="4.5" fill="#FFFFFF" opacity="0.58" transform="rotate(-8 47 21)" />
        <circle cx="65" cy="19.5" r="2.2" fill="#FFFFFF" opacity="0.55" />

        {/* Dark Curved Glass Visor */}
        <rect x="31" y="23" width="58" height="27" rx="13.5" fill={`url(#${uid}-visor)`} />
        <rect
          x="31"
          y="23"
          width="58"
          height="27"
          rx="13.5"
          stroke={colors.accent}
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />

        {/* Expressive Animated Eyes */}
        <g transform={`translate(${eyeOffset.x}, ${eyeOffset.y})`}>
          {isBump ? (
            <>
              <path d="M43 32L51 39M51 32L43 39" stroke={colors.eye} strokeWidth="3.2" strokeLinecap="round" />
              <path d="M69 32L77 39M77 32L69 39" stroke={colors.eye} strokeWidth="3.2" strokeLinecap="round" />
            </>
          ) : isHappy ? (
            <>
              <path d="M41 38C44 31.5 51 31.5 54 38" stroke={colors.eye} strokeWidth="3.8" strokeLinecap="round" />
              <path d="M66 38C69 31.5 76 31.5 79 38" stroke={colors.eye} strokeWidth="3.8" strokeLinecap="round" />
              {/* Cute rosy cheek glows */}
              <ellipse cx="40" cy="42" rx="4" ry="2" fill="#FB7185" opacity="0.45" />
              <ellipse cx="80" cy="42" rx="4" ry="2" fill="#FB7185" opacity="0.45" />
            </>
          ) : blinking ? (
            <>
              <line x1="42" y1="36" x2="53" y2="36" stroke={colors.eye} strokeWidth="3.4" strokeLinecap="round" />
              <line x1="67" y1="36" x2="78" y2="36" stroke={colors.eye} strokeWidth="3.4" strokeLinecap="round" />
            </>
          ) : (
            <>
              {/* Large glossy cartoon eyes */}
              <ellipse cx="47.5" cy="36" rx="6" ry="6.8" fill={colors.eye} />
              <circle cx="45.2" cy="33.5" r="2.3" fill="#FFFFFF" />
              <circle cx="49.8" cy="38.2" r="1" fill="#FFFFFF" opacity="0.7" />
              <ellipse cx="72.5" cy="36" rx="6" ry="6.8" fill={colors.eye} />
              <circle cx="70.2" cy="33.5" r="2.3" fill="#FFFFFF" />
              <circle cx="74.8" cy="38.2" r="1" fill="#FFFFFF" opacity="0.7" />
            </>
          )}

          {/* Friendly tiny smile */}
          <path
            d={
              isBump
                ? 'M56 44C58 41.5 62 41.5 64 44'
                : 'M55 42.5C57.5 45.2 62.5 45.2 65 42.5'
            }
            stroke={colors.eye}
            strokeWidth="2"
            strokeLinecap="round"
            opacity="0.9"
          />
        </g>
      </g>
    </svg>
  );
};
