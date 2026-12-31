import { RAFZ_BRAND_LOGO_DATA_URI } from './brandLogoData';

function svgToDataUri(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg.trim())}`;
}

export const ARTWORK = {
  shooterBanner: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" fill="none">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1280" y2="720" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#190C11"/>
          <stop offset="0.5" stop-color="#0E0F16"/>
          <stop offset="1" stop-color="#08090C"/>
        </linearGradient>
        <radialGradient id="glow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(920 310) rotate(135) scale(520 360)">
          <stop offset="0" stop-color="#FF4655" stop-opacity="0.45"/>
          <stop offset="0.55" stop-color="#FF4655" stop-opacity="0.1"/>
          <stop offset="1" stop-color="#FF4655" stop-opacity="0"/>
        </radialGradient>
        <linearGradient id="gridFade" x1="640" y1="260" x2="640" y2="720" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#FF4655" stop-opacity="0"/>
          <stop offset="0.4" stop-color="#FF4655" stop-opacity="0.22"/>
          <stop offset="1" stop-color="#FF4655" stop-opacity="0.04"/>
        </linearGradient>
      </defs>
      <rect width="1280" height="720" fill="url(#bg)"/>
      <rect width="1280" height="720" fill="url(#glow)"/>
      <g stroke="url(#gridFade)" stroke-width="1">
        <path d="M640 310 L0 720 M640 310 L180 720 M640 310 L360 720 M640 310 L520 720 M640 310 L640 720 M640 310 L760 720 M640 310 L920 720 M640 310 L1100 720 M640 310 L1280 720"/>
        <path d="M0 420 H1280 M0 490 H1280 M0 570 H1280 M0 660 H1280"/>
      </g>
      <g transform="translate(880 300)" opacity="0.9">
        <circle r="138" stroke="#FF4655" stroke-opacity="0.35" stroke-width="1.5" stroke-dasharray="10 12"/>
        <circle r="96" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="1"/>
        <circle r="48" stroke="#FF4655" stroke-opacity="0.8" stroke-width="2"/>
        <path d="M-170 0 H-110 M110 0 H170 M0 -170 V-110 M0 110 V170" stroke="#FF4655" stroke-width="2"/>
        <path d="M-24 0 H-8 M8 0 H24 M0 -24 V-8 M0 8 V24" stroke="#FFFFFF" stroke-width="2.2"/>
        <circle r="3" fill="#FF4655"/>
        <path d="M-148 -118 H-120 V-146 M148 -118 H120 V-146 M-148 118 H-120 V146 M148 118 H120 V146" stroke="#FFFFFF" stroke-opacity="0.3" stroke-width="1.5"/>
      </g>
      <g transform="translate(760 150) rotate(-12)" opacity="0.22">
        <polygon points="0,120 120,0 260,30 190,150" fill="#FF4655"/>
      </g>
      <g stroke="#FFFFFF" stroke-opacity="0.09" stroke-width="1">
        <path d="M70 80 H230 M70 96 H160 M1060 630 H1210"/>
      </g>
    </svg>
  `),
  shooterIcon: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="none">
      <defs>
        <linearGradient id="si" x1="0" y1="0" x2="256" y2="256" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#2D1016"/>
          <stop offset="1" stop-color="#0D0E13"/>
        </linearGradient>
      </defs>
      <rect width="256" height="256" rx="56" fill="url(#si)"/>
      <rect x="4" y="4" width="248" height="248" rx="52" stroke="#FF4655" stroke-opacity="0.45" stroke-width="2"/>
      <circle cx="128" cy="128" r="56" stroke="#FF4655" stroke-width="6"/>
      <circle cx="128" cy="128" r="24" stroke="#F3F5F9" stroke-opacity="0.85" stroke-width="3"/>
      <path d="M128 46 V84 M128 172 V210 M46 128 H84 M172 128 H210" stroke="#FF4655" stroke-width="6" stroke-linecap="round"/>
      <circle cx="128" cy="128" r="6" fill="#F3F5F9"/>
    </svg>
  `),
  racingBanner: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" fill="none">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1280" y2="720" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#191309"/>
          <stop offset="0.52" stop-color="#0E1015"/>
          <stop offset="1" stop-color="#08090C"/>
        </linearGradient>
        <radialGradient id="glow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(940 340) rotate(160) scale(560 360)">
          <stop offset="0" stop-color="#FFB020" stop-opacity="0.42"/>
          <stop offset="0.55" stop-color="#FFB020" stop-opacity="0.1"/>
          <stop offset="1" stop-color="#FFB020" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="1280" height="720" fill="url(#bg)"/>
      <rect width="1280" height="720" fill="url(#glow)"/>
      <g opacity="0.2">
        <path d="M40 600 L440 240 M140 640 L560 260 M280 680 L720 280 M440 720 L920 280" stroke="#FFB020" stroke-width="1.5"/>
      </g>
      <g transform="translate(650 130)">
        <path d="M90 360 L110 210 C115 160 150 140 210 145 L330 150 C390 152 435 120 455 75 C470 42 520 45 520 88 L508 175 C502 225 460 250 405 268 L280 310 C225 328 215 365 245 405 L330 438 C365 452 350 488 308 485 L155 468 C102 462 84 414 90 360 Z" stroke="#FFB020" stroke-opacity="0.22" stroke-width="26" stroke-linejoin="round"/>
        <path d="M90 360 L110 210 C115 160 150 140 210 145 L330 150 C390 152 435 120 455 75 C470 42 520 45 520 88 L508 175 C502 225 460 250 405 268 L280 310 C225 328 215 365 245 405 L330 438 C365 452 350 488 308 485 L155 468 C102 462 84 414 90 360 Z" stroke="#FFB020" stroke-width="3.5" stroke-linejoin="round"/>
        <path d="M110 210 C115 160 150 140 210 145 L330 150" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round"/>
        <circle cx="110" cy="210" r="7" fill="#FFFFFF"/>
        <circle cx="455" cy="75" r="7" fill="#FFB020"/>
        <circle cx="245" cy="405" r="7" fill="#FFB020"/>
      </g>
      <g transform="translate(820 560)" opacity="0.55">
        <path d="M0 0 H340" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="2"/>
        <path d="M0 0 H265" stroke="#FFB020" stroke-width="4" stroke-linecap="round"/>
        <path d="M0 18 H340" stroke="#FFFFFF" stroke-opacity="0.16" stroke-width="2"/>
        <path d="M0 18 H190" stroke="#F3F5F9" stroke-width="3" stroke-linecap="round"/>
      </g>
    </svg>
  `),
  racingIcon: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="none">
      <defs>
        <linearGradient id="ri" x1="0" y1="0" x2="256" y2="256" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#291E0B"/>
          <stop offset="1" stop-color="#0D0E13"/>
        </linearGradient>
      </defs>
      <rect width="256" height="256" rx="56" fill="url(#ri)"/>
      <rect x="4" y="4" width="248" height="248" rx="52" stroke="#FFB020" stroke-opacity="0.45" stroke-width="2"/>
      <path d="M58 172 A74 74 0 1 1 198 172" stroke="#FFFFFF" stroke-opacity="0.2" stroke-width="10" stroke-linecap="round"/>
      <path d="M58 172 A74 74 0 0 1 168 72" stroke="#FFB020" stroke-width="10" stroke-linecap="round"/>
      <path d="M128 148 L176 92" stroke="#F3F5F9" stroke-width="6" stroke-linecap="round"/>
      <circle cx="128" cy="148" r="10" fill="#FFB020"/>
    </svg>
  `),
  chessBanner: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" fill="none">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1280" y2="720" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#071824"/>
          <stop offset="0.52" stop-color="#0B0F17"/>
          <stop offset="1" stop-color="#08090C"/>
        </linearGradient>
        <radialGradient id="glow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(910 310) rotate(130) scale(520 350)">
          <stop offset="0" stop-color="#38BDF8" stop-opacity="0.42"/>
          <stop offset="0.55" stop-color="#38BDF8" stop-opacity="0.08"/>
          <stop offset="1" stop-color="#38BDF8" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="1280" height="720" fill="url(#bg)"/>
      <rect width="1280" height="720" fill="url(#glow)"/>
      <g transform="translate(720 110)" opacity="0.22">
        <rect x="0" y="0" width="90" height="90" fill="#38BDF8"/>
        <rect x="180" y="0" width="90" height="90" fill="#38BDF8"/>
        <rect x="360" y="0" width="90" height="90" fill="#38BDF8"/>
        <rect x="90" y="90" width="90" height="90" fill="#38BDF8"/>
        <rect x="270" y="90" width="90" height="90" fill="#38BDF8"/>
        <rect x="0" y="180" width="90" height="90" fill="#38BDF8"/>
        <rect x="180" y="180" width="90" height="90" fill="#38BDF8"/>
        <rect x="360" y="180" width="90" height="90" fill="#38BDF8"/>
        <rect x="90" y="270" width="90" height="90" fill="#38BDF8"/>
        <rect x="270" y="270" width="90" height="90" fill="#38BDF8"/>
        <rect x="0" y="360" width="90" height="90" fill="#38BDF8"/>
        <rect x="180" y="360" width="90" height="90" fill="#38BDF8"/>
        <rect x="360" y="360" width="90" height="90" fill="#38BDF8"/>
      </g>
      <g transform="translate(835 165)">
        <path d="M55 340 H205 L195 292 H65 L55 340 Z" fill="#0B1320" stroke="#38BDF8" stroke-width="3"/>
        <path d="M72 292 L82 228 C86 196 108 175 130 165 L100 156 L58 176 L46 154 L76 112 C84 96 92 78 96 52 L114 70 C142 62 174 72 192 98 C210 124 214 166 198 214 L182 292" fill="#0F1B2D" stroke="#38BDF8" stroke-width="3.5" stroke-linejoin="round"/>
        <circle cx="118" cy="112" r="5" fill="#F3F5F9"/>
      </g>
      <g transform="translate(1195 140)">
        <rect width="12" height="390" rx="6" fill="#172030"/>
        <rect y="128" width="12" height="262" rx="6" fill="#38BDF8"/>
      </g>
    </svg>
  `),
  chessIcon: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="none">
      <defs>
        <linearGradient id="ci" x1="0" y1="0" x2="256" y2="256" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#0A2233"/>
          <stop offset="1" stop-color="#0D0E13"/>
        </linearGradient>
      </defs>
      <rect width="256" height="256" rx="56" fill="url(#ci)"/>
      <rect x="4" y="4" width="248" height="248" rx="52" stroke="#38BDF8" stroke-opacity="0.45" stroke-width="2"/>
      <path d="M84 196 H174 L166 172 H92 L84 196 Z" stroke="#38BDF8" stroke-width="6" stroke-linejoin="round"/>
      <path d="M96 172 L104 134 C106 118 118 106 132 100 L108 94 L82 106 L74 92 L92 66 C98 58 104 48 108 38 L120 48 C138 44 158 52 170 68 C184 88 184 116 170 144 L162 172" stroke="#F3F5F9" stroke-width="6" stroke-linejoin="round"/>
      <circle cx="124" cy="76" r="5" fill="#38BDF8"/>
    </svg>
  `),
  vpnBanner: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" fill="none">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1280" y2="720" gradientUnits="userSpaceOnUse">
          <stop offset="0" stop-color="#051B1A"/>
          <stop offset="0.48" stop-color="#09111F"/>
          <stop offset="1" stop-color="#060911"/>
        </linearGradient>
        <radialGradient id="glow" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(910 340) rotate(140) scale(520 360)">
          <stop offset="0" stop-color="#10B981" stop-opacity="0.45"/>
          <stop offset="0.52" stop-color="#06B6D4" stop-opacity="0.14"/>
          <stop offset="1" stop-color="#06B6D4" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="1280" height="720" fill="url(#bg)"/>
      <rect width="1280" height="720" fill="url(#glow)"/>
      <g transform="translate(910 340)">
        <circle r="210" stroke="#34D399" stroke-opacity="0.22" stroke-width="1.5" stroke-dasharray="10 14"/>
        <circle r="172" stroke="#06B6D4" stroke-opacity="0.4" stroke-width="2" stroke-dasharray="160 80"/>
        <path d="M0 -116 L96 -78 V-2 C96 62 55 112 0 132 C-55 112 -96 62 -96 -2 V-78 L0 -116 Z" fill="#091D2A" stroke="#34D399" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M0 -62 L52 -2 L0 58 L-52 -2 L0 -62 Z" fill="#10B981" fill-opacity="0.2" stroke="#34D399" stroke-width="2.5" stroke-linejoin="round"/>
        <circle cx="0" cy="-2" r="14" fill="#06B6D4" fill-opacity="0.28" stroke="#38BDF8" stroke-width="2.5"/>
      </g>
    </svg>
  `),
  vpnIcon: svgToDataUri(`
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="none">
      <rect width="256" height="256" rx="56" fill="#062825"/>
      <rect x="4" y="4" width="248" height="248" rx="52" stroke="#34D399" stroke-opacity="0.55" stroke-width="3"/>
      <path d="M128 46L192 72V124C192 167 165 201 128 214C91 201 64 167 64 124V72L128 46Z" fill="#0B1E2D" stroke="#34D399" stroke-width="7" stroke-linejoin="round"/>
      <path d="M128 84L164 124L128 164L92 124L128 84Z" fill="#10B981" fill-opacity="0.24" stroke="#06B6D4" stroke-width="5" stroke-linejoin="round"/>
      <circle cx="128" cy="124" r="14" fill="#38BDF8"/>
    </svg>
  `),
  rafzLogo: RAFZ_BRAND_LOGO_DATA_URI,
} as const;
