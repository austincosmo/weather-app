import { useId, useSyncExternalStore } from 'react';
import { classifyWeatherCode } from '../domain/weatherCodes';

interface WeatherIconProps {
  code: number;
  isDay: number;
  size?: number;
  className?: string;
}

const isNight = (isDay: number) => isDay === 0;

const getReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const subscribeReducedMotion = (cb: () => void) => {
  if (typeof window === 'undefined') return () => {};
  const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};

export const WeatherIcon = ({ code, isDay, size = 48, className }: WeatherIconProps) => {
  const night = isNight(isDay);
  // Unique suffix per instance so gradient/filter/mask ids never collide
  // when multiple icons are rendered on the page.
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const condition = classifyWeatherCode(code);

  // Respect prefers-reduced-motion: disable animations.
  const reducedMotion = useSyncExternalStore(subscribeReducedMotion, getReducedMotion);
  const animate = !reducedMotion;

  const sunGradId = `sunGrad-${id}`;
  const moonGradId = `moonGrad-${id}`;
  const cloudGradId = `cloudGrad-${id}`;
  const rainGradId = `rainGrad-${id}`;
  const glowId = `glow-${id}`;
  const moonMaskId = `moonMask-${id}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={className}
      role="img"
      aria-label={condition}
    >
      <defs>
        <linearGradient id={sunGradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#fbbf24" />
          <stop offset="100%" stopColor="#f59e0b" />
        </linearGradient>
        <linearGradient id={moonGradId} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#e5e7eb" />
        </linearGradient>
        <linearGradient id={cloudGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </linearGradient>
        <linearGradient id={rainGradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#60a5fa" stopOpacity="0" />
          <stop offset="100%" stopColor="#60a5fa" stopOpacity="0.6" />
        </linearGradient>
        <filter id={glowId} x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* CLEAR DAY: sun with rotating rays */}
      {condition === 'clear' && !night && (
        <g>
          <circle cx="50" cy="35" r="14" fill={`url(#${sunGradId})`} filter={`url(#${glowId})`} />
          <g style={{ transformOrigin: '50px 35px' }}>
            <animateTransform
              attributeName="transform"
              type="rotate"
              from="0 50 35"
              to="360 50 35"
              dur="20s"
              repeatCount="indefinite"
            />
            {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => {
              const angle = (i * 45) * (Math.PI / 180);
              const x1 = 50 + 14 * Math.cos(angle);
              const y1 = 35 + 14 * Math.sin(angle);
              const x2 = 50 + 22 * Math.cos(angle);
              const y2 = 35 + 22 * Math.sin(angle);
              return (
                <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fbbf24" strokeWidth="2.5" strokeLinecap="round" />
              );
            })}
          </g>
        </g>
      )}

      {/* CLEAR NIGHT: crescent moon + a small star */}
      {condition === 'clear' && night && (
        <g>
          <mask id={moonMaskId}>
            <rect x="0" y="0" width="100" height="100" fill="white" />
            <circle cx="58" cy="34" r="17" fill="black" />
          </mask>
          <circle cx="46" cy="42" r="20" fill={`url(#${moonGradId})`} filter={`url(#${glowId})`} mask={`url(#${moonMaskId})`} />
          <circle cx="74" cy="24" r="2.2" fill="white" opacity={0.9} />
          <circle cx="82" cy="40" r="1.5" fill="white" opacity={0.7} />
        </g>
      )}

      {/* CLOUDY / PARTLY CLOUDY: cloud (with sun/moon peek for partly cloudy) */}
      {condition === 'cloudy' && (
        <g>
          {code <= 2 && !night && (
            <circle cx="70" cy="30" r="10" fill={`url(#${sunGradId})`} filter={`url(#${glowId})`} />
          )}
          {code <= 2 && night && (
            <circle cx="70" cy="30" r="10" fill={`url(#${moonGradId})`} />
          )}
          <g fill={`url(#${cloudGradId})`}>
            <ellipse cx="38" cy="52" rx="22" ry="12" />
            <ellipse cx="22" cy="56" rx="16" ry="10" />
            <ellipse cx="54" cy="56" rx="16" ry="10" />
            <ellipse cx="30" cy="46" rx="14" ry="10" />
            <ellipse cx="46" cy="46" rx="14" ry="10" />
          </g>
          {animate && code <= 2 && (
            <animateMotion path="M 0 0 Q 10 -4 20 0 T 40 0" dur="6s" repeatCount="indefinite" />
          )}
        </g>
      )}

      {/* FOG: horizontal fog lines */}
      {condition === 'fog' && (
        <g>
          {[1, 2, 3, 4, 5].map((i) => (
            <path
              key={i}
              d="M 10 40 Q 50 30 90 40"
              fill="none"
              stroke="white"
              strokeWidth="3"
              strokeOpacity={0.4 + i * 0.1}
              strokeLinecap="round"
            />
          ))}
        </g>
      )}

      {/* RAIN / DRIZZLE: cloud + falling rain drops */}
      {condition === 'rain' && (
        <g>
          <g fill={`url(#${cloudGradId})`}>
            <ellipse cx="38" cy="44" rx="20" ry="11" />
            <ellipse cx="22" cy="48" rx="14" ry="9" />
            <ellipse cx="54" cy="48" rx="14" ry="9" />
          </g>
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <g key={i}>
              <line
                x1={15 + i * 13}
                y1={56}
                x2={15 + i * 13}
                y2={66 + i * 2}
                stroke={`url(#${rainGradId})`}
                strokeWidth="2"
                strokeLinecap="round"
              >
                {animate && (
                  <animate
                    attributeName="y1"
                    values="56;90"
                    dur="1s"
                    repeatCount="indefinite"
                  />
                )}
                {animate && (
                  <animate
                    attributeName="y2"
                    values="66;100"
                    dur="1s"
                    repeatCount="indefinite"
                  />
                )}
              </line>
            </g>
          ))}
        </g>
      )}

      {/* SNOW: cloud + falling snowflakes */}
      {condition === 'snow' && (
        <g>
          <g fill={`url(#${cloudGradId})`}>
            <ellipse cx="38" cy="44" rx="20" ry="11" />
            <ellipse cx="22" cy="48" rx="14" ry="9" />
            <ellipse cx="54" cy="48" rx="14" ry="9" />
          </g>
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <g key={i}>
              <line
                x1={15 + i * 13}
                y1={56}
                x2={15 + i * 13 + 4}
                y2={68}
                stroke="white"
                strokeWidth="2"
                strokeLinecap="round"
                strokeOpacity={0.8}
              >
                {animate && (
                  <animate
                    attributeName="y1"
                    values="56;100"
                    dur="1.5s"
                    repeatCount="indefinite"
                  />
                )}
                {animate && (
                  <animate
                    attributeName="y2"
                    values="68;112"
                    dur="1.5s"
                    repeatCount="indefinite"
                  />
                )}
              </line>
            </g>
          ))}
        </g>
      )}

      {/* THUNDERSTORM: cloud + lightning + rain */}
      {condition === 'thunderstorm' && (
        <g>
          <g fill="#475569">
            <ellipse cx="38" cy="44" rx="20" ry="11" />
            <ellipse cx="22" cy="48" rx="14" ry="9" />
            <ellipse cx="54" cy="48" rx="14" ry="9" />
          </g>
          <path
            d="M 50 30 L 44 46 L 50 46 L 46 70 L 52 58 L 50 58 Z"
            fill="#fbbf24"
            filter={`url(#${glowId})`}
          >
            {animate && (
              <animate
                attributeName="opacity"
                values="1;0.3;1"
                dur="1.5s"
                repeatCount="indefinite"
              />
            )}
          </path>
          {[1, 2, 3, 4].map((i) => (
            <g key={i}>
              <line
                x1={18 + i * 15}
                y1={72}
                x2={18 + i * 15}
                y2={84}
                stroke={`url(#${rainGradId})`}
                strokeWidth="2"
                strokeLinecap="round"
              >
                {animate && (
                  <animate
                    attributeName="y1"
                    values="72;100"
                    dur="0.8s"
                    repeatCount="indefinite"
                  />
                )}
                {animate && (
                  <animate
                    attributeName="y2"
                    values="84;112"
                    dur="0.8s"
                    repeatCount="indefinite"
                  />
                )}
              </line>
            </g>
          ))}
        </g>
      )}
    </svg>
  );
};
