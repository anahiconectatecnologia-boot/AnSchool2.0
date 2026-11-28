'use client';

import { useEffect, useRef } from 'react';
import type { CallPhase } from '@/lib/callEngine';

interface TutorAvatarProps {
  gender: 'female' | 'male';
  phase: CallPhase;

  getLevel: () => number;
  size?: number;
}

const SKIN = '#f6cdb8';
const SKIN_SHADE = '#e9b49b';

export default function TutorAvatar({ gender, phase, getLevel, size = 320 }: TutorAvatarProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const levelFn = useRef(getLevel);
  const smooth = useRef(0);

  useEffect(() => {
    levelFn.current = getLevel;
  }, [getLevel]);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const target = levelFn.current();
      smooth.current += (target - smooth.current) * 0.45;
      svgRef.current?.style.setProperty('--lvl', smooth.current.toFixed(3));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const speaking = phase === 'speaking';
  const thinking = phase === 'thinking';
  const listening = phase === 'listening';
  const pupilShift = thinking ? { x: 4, y: -5 } : { x: 0, y: 0 };

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 240 270"
      width={size}
      height={(size * 270) / 240}
      role="img"
      aria-label={`Avatar de Anschool, voz de ${gender === 'female' ? 'mujer' : 'hombre'}, ${
        speaking ? 'hablando' : thinking ? 'pensando' : listening ? 'escuchando' : 'en espera'
      }`}
      style={{ maxWidth: '100%', height: 'auto', overflow: 'visible' }}
    >
      <defs>
        <radialGradient id="av-glow" cx="50%" cy="45%" r="55%">
          <stop offset="0" stopColor="#ff2d87" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ff2d87" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="av-suit" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1f1a24" />
          <stop offset="1" stopColor="#0a0a0c" />
        </linearGradient>
        <linearGradient id="av-hair" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2a0f20" />
          <stop offset="1" stopColor="#0c0509" />
        </linearGradient>
        <linearGradient id="av-pink" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ff2d87" />
          <stop offset="1" stopColor="#ff8cc1" />
        </linearGradient>
      </defs>

      <circle cx="120" cy="120" r="118" fill="url(#av-glow)" opacity={speaking || listening ? 1 : 0.55} />
      {speaking && (
        <>
          <circle className="avatar-ring" cx="120" cy="120" r="92" fill="none" stroke="#ff2d87" strokeWidth="2" />
          <circle className="avatar-ring" cx="120" cy="120" r="92" fill="none" stroke="#ff8cc1" strokeWidth="1.5" style={{ animationDelay: '0.9s' }} />
        </>
      )}
      {listening && (
        <circle cx="120" cy="120" r="100" fill="none" stroke="#ff2d87" strokeWidth="2" strokeDasharray="6 10" opacity="0.7">
          <animateTransform attributeName="transform" type="rotate" from="0 120 120" to="360 120 120" dur="14s" repeatCount="indefinite" />
        </circle>
      )}

      <g className="avatar-float">

        {gender === 'female' ? (
          <path d="M62 120 C52 60 88 28 120 28 C152 28 188 60 178 120 C184 170 176 214 166 232 L74 232 C64 214 56 170 62 120 Z" fill="url(#av-hair)" />
        ) : (
          <path d="M68 104 C64 58 92 34 120 34 C148 34 176 58 172 104 L168 112 L72 112 Z" fill="url(#av-hair)" />
        )}

        <path d="M30 270 C34 224 70 204 120 204 C170 204 206 224 210 270 Z" fill="url(#av-suit)" stroke="#ff2d87" strokeOpacity="0.5" strokeWidth="1.5" />
        <path d="M96 206 L120 238 L144 206" fill="none" stroke="url(#av-pink)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />

        <rect x="104" y="170" width="32" height="42" rx="12" fill={SKIN_SHADE} />

        <ellipse cx="120" cy="116" rx="52" ry="60" fill={SKIN} />
        <ellipse cx="86" cy="138" rx="10" ry="6" fill="#ff8cc1" opacity="0.35" />
        <ellipse cx="154" cy="138" rx="10" ry="6" fill="#ff8cc1" opacity="0.35" />

        {gender === 'female' ? (
          <path d="M66 112 C64 64 92 44 122 46 C150 48 176 66 174 112 C160 92 146 78 118 76 C94 76 78 92 66 112 Z" fill="url(#av-hair)" />
        ) : (
          <path d="M68 108 C60 62 92 38 124 42 C156 46 180 70 172 108 C164 90 150 74 126 70 C100 68 80 82 68 108 Z" fill="url(#av-hair)" />
        )}
        <path d="M84 62 C100 52 128 50 150 58" fill="none" stroke="url(#av-pink)" strokeWidth="3" strokeLinecap="round" opacity="0.85" />

        <path d={thinking ? 'M88 98 Q99 90 110 97' : 'M88 100 Q99 94 110 99'} fill="none" stroke="#2a0f20" strokeWidth="3.5" strokeLinecap="round" />
        <path d={thinking ? 'M130 97 Q141 88 152 96' : 'M130 99 Q141 94 152 100'} fill="none" stroke="#2a0f20" strokeWidth="3.5" strokeLinecap="round" />

        <g className="avatar-blink">
          <ellipse cx="99" cy="116" rx="9" ry="10" fill="#fff" />
          <ellipse cx="141" cy="116" rx="9" ry="10" fill="#fff" />
          <circle cx={99 + pupilShift.x} cy={117 + pupilShift.y} r="5.2" fill="#1b0b14" style={{ transition: 'all 0.3s' }} />
          <circle cx={141 + pupilShift.x} cy={117 + pupilShift.y} r="5.2" fill="#1b0b14" style={{ transition: 'all 0.3s' }} />
          <circle cx={101 + pupilShift.x} cy={114.5 + pupilShift.y} r="1.7" fill="#fff" />
          <circle cx={143 + pupilShift.x} cy={114.5 + pupilShift.y} r="1.7" fill="#fff" />
        </g>

        <path d="M120 122 Q116 138 121 141" fill="none" stroke={SKIN_SHADE} strokeWidth="2.5" strokeLinecap="round" />

        <g>
          <ellipse className="avatar-mouth" cx="120" cy="156" rx="13" ry="9" fill="#7a1236" />
          <path d="M104 154 Q120 168 136 154" fill="none" stroke="#c2185b" strokeWidth="2" strokeLinecap="round" opacity={speaking ? 0 : 0.9} />
        </g>

        <path d="M66 112 C62 58 94 36 120 36 C146 36 178 58 174 112" fill="none" stroke="#0a0a0c" strokeWidth="7" strokeLinecap="round" />
        <path d="M66 112 C62 58 94 36 120 36 C146 36 178 58 174 112" fill="none" stroke="url(#av-pink)" strokeWidth="2.5" strokeLinecap="round" />
        <rect x="56" y="104" width="16" height="30" rx="8" fill="#0a0a0c" stroke="url(#av-pink)" strokeWidth="2.5" />
        <rect x="168" y="104" width="16" height="30" rx="8" fill="#0a0a0c" stroke="url(#av-pink)" strokeWidth="2.5" />
        <path d="M62 134 C62 160 84 168 100 166" fill="none" stroke="#0a0a0c" strokeWidth="4" strokeLinecap="round" />
        <circle cx="104" cy="166" r="5" fill="url(#av-pink)" />
      </g>
    </svg>
  );
}
