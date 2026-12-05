import type {
  AspectRatio,
  CreationProject,
  DesignStyle,
  ReferenceRole,
} from '../types/studio';

export interface StarterPreset {
  id: string;
  label: string;
  caption: string;
  assetUrl: string;
  assetName: string;
  role: ReferenceRole;
  prompt: string;
  style: DesignStyle;
  aspectRatio: AspectRatio;
  strength: number;
  seed: number;
  useInputAsBase: boolean;
}

export const STARTER_PRESETS: StarterPreset[] = [
  {
    id: 'preset-pavilion',
    label: 'Lakeside Pavilion Poster',
    caption: 'Architectural Study · 16:9',
    assetUrl: '/src/assets/images/ref_modern_villa_1796467720317.jpg',
    assetName: 'modern-pavilion.jpg',
    role: 'Subject',
    prompt:
      'Turn this cantilevered concrete and oak lakeside pavilion into a crisp Swiss-editorial architectural exhibition poster titled "Kanso Pavilion — Zurich 2026", keeping the reflected water geometry and balanced daylight sky.',
    style: 'Architectural Study',
    aspectRatio: '16:9',
    strength: 65,
    seed: 482910,
    useInputAsBase: true,
  },
  {
    id: 'preset-watch',
    label: 'Aethel Chronograph Ad',
    caption: 'Product Showcase · 1:1',
    assetUrl: '/src/assets/images/ref_titanium_watch_1796467720293.jpg',
    assetName: 'titanium-watch.jpg',
    role: 'Subject',
    prompt:
      'Create a minimalist luxury product launch square for the brushed titanium Aethel chronograph on pale travertine. Add subtle spec callouts (Grade 5 Titanium, 100m, Cal. 402) and refined editorial framing.',
    style: 'Product Showcase',
    aspectRatio: '1:1',
    strength: 60,
    seed: 719402,
    useInputAsBase: true,
  },
  {
    id: 'preset-vessel',
    label: 'Botanical Gallery Card',
    caption: 'Minimalist Vector · 4:3',
    assetUrl: '/src/assets/images/ref_ceramic_vessel_1796467720334.jpg',
    assetName: 'ceramic-vessel.jpg',
    role: 'Style',
    prompt:
      'Reinterpret this matte stoneware ceramic vase and eucalyptus stem as a clean, museum-grade flat & softly shaded minimalist vector illustration for an autumn ceramics monograph cover, keeping the warm plaster tones and sage leaves.',
    style: 'Minimalist Vector',
    aspectRatio: '4:3',
    strength: 75,
    seed: 305819,
    useInputAsBase: false,
  },
];

const SAMPLE_VILLA_V1_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
  <defs>
    <linearGradient id="sky" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#DCE8F2" />
      <stop offset="58%" stop-color="#F2F6F9" />
      <stop offset="100%" stop-color="#FFFFFF" />
    </linearGradient>
    <linearGradient id="water" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#B8CDD9" />
      <stop offset="100%" stop-color="#7B99AD" />
    </linearGradient>
    <linearGradient id="concrete" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#F8F9FA" />
      <stop offset="100%" stop-color="#DCE0E4" />
    </linearGradient>
    <linearGradient id="oak" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#C99863" />
      <stop offset="100%" stop-color="#9A6D3F" />
    </linearGradient>
  </defs>
  <g id="layer-sky">
    <rect width="1280" height="470" fill="url(#sky)" />
    <circle cx="1010" cy="145" r="52" fill="#FFFFFF" fill-opacity="0.72" />
  </g>
  <g id="layer-mountains">
    <path d="M0 440 L180 390 L340 420 L580 355 L820 405 L1030 330 L1280 375 L1280 470 L0 470 Z" fill="#CBD8E2" />
    <path d="M720 470 L940 385 L1120 350 L1280 390 L1280 470 Z" fill="#9BB1C1" />
  </g>
  <g id="layer-water">
    <rect y="470" width="1280" height="250" fill="url(#water)" />
    <line x1="0" y1="470" x2="1280" y2="470" stroke="#536E82" stroke-width="1.5" stroke-opacity="0.5" />
    <polygon points="290,472 780,472 760,645 310,645" fill="#F2F4F6" fill-opacity="0.22" />
    <rect x="420" y="486" width="240" height="104" fill="#9A6D3F" fill-opacity="0.24" />
  </g>
  <g id="layer-architecture">
    <polygon points="270,130 560,185 560,395 270,385" fill="url(#concrete)" stroke="#CBD5E1" stroke-width="1" />
    <polygon points="240,150 270,130 270,385 240,375" fill="#CFD5DC" />
    <rect x="355" y="295" width="290" height="130" fill="url(#oak)" />
    <g stroke="#7C542D" stroke-width="1.4" stroke-opacity="0.45">
      <line x1="390" y1="295" x2="390" y2="425" />
      <line x1="412" y1="295" x2="412" y2="425" />
      <line x1="434" y1="295" x2="434" y2="425" />
      <line x1="456" y1="295" x2="456" y2="425" />
      <line x1="478" y1="295" x2="478" y2="425" />
    </g>
    <rect x="645" y="295" width="76" height="130" fill="#2A4454" fill-opacity="0.82" />
    <polygon points="315,295 570,225 895,292 895,310 315,310" fill="#F8FAFC" stroke="#CBD5E1" stroke-width="1" />
    <polygon points="340,310 865,310 830,296 365,296" fill="#A67645" />
    <rect x="295" y="424" width="520" height="18" fill="#D5A670" />
    <rect x="295" y="442" width="520" height="28" fill="#ECEFF2" />
    <rect x="295" y="378" width="520" height="46" fill="none" stroke="#1E293B" stroke-width="1.6" />
    <g stroke="#1E293B" stroke-width="1" stroke-opacity="0.5">
      <line x1="395" y1="378" x2="395" y2="424" />
      <line x1="505" y1="378" x2="505" y2="424" />
      <line x1="615" y1="378" x2="615" y2="424" />
      <line x1="725" y1="378" x2="725" y2="424" />
    </g>
    <path d="M295 442 L255 442 L255 452 L225 452 L225 462 L195 462 L195 472 L295 472 Z" fill="#E2E8F0" />
  </g>
  <g id="layer-figures">
    <circle cx="764" cy="364" r="5" fill="#0F172A" />
    <path d="M757 371 L771 371 L769 424 L759 424 Z" fill="#0F172A" />
  </g>
  <g id="layer-typography">
    <line x1="56" y1="64" x2="1224" y2="64" stroke="#0F172A" stroke-width="1" stroke-opacity="0.22" />
    <text x="56" y="48" font-family="'JetBrains Mono', ui-monospace, monospace" font-size="13" fill="#334155" letter-spacing="1.8">EXHIBITION 04 · ZURICH ARCHIVE</text>
    <text x="1224" y="48" text-anchor="end" font-family="'JetBrains Mono', ui-monospace, monospace" font-size="13" fill="#334155" letter-spacing="1.4">47.3769° N / 8.5417° E</text>
    <text x="56" y="616" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="60" font-weight="700" fill="#FFFFFF" letter-spacing="-1.6">Kanso Pavilion</text>
    <text x="58" y="652" font-family="'DM Sans', system-ui, sans-serif" font-size="18" fill="#E2E8F0">Cantilevered concrete &amp; white oak study in still water · Autumn 2026</text>
  </g>
</svg>`;

const SAMPLE_VILLA_V2_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
  <defs>
    <linearGradient id="sky" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#D79F74" />
      <stop offset="48%" stop-color="#F2CFA8" />
      <stop offset="100%" stop-color="#FCECD7" />
    </linearGradient>
    <linearGradient id="water" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#C9A88F" />
      <stop offset="100%" stop-color="#5B6B7A" />
    </linearGradient>
    <linearGradient id="concrete" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FDF8F2" />
      <stop offset="100%" stop-color="#E3D7CB" />
    </linearGradient>
    <linearGradient id="oak" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#D49553" />
      <stop offset="100%" stop-color="#8C5928" />
    </linearGradient>
    <radialGradient id="sunGlow" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FFF7E6" stop-opacity="0.95" />
      <stop offset="55%" stop-color="#F8C284" stop-opacity="0.35" />
      <stop offset="100%" stop-color="#F8C284" stop-opacity="0" />
    </radialGradient>
  </defs>
  <g id="layer-sky">
    <rect width="1280" height="470" fill="url(#sky)" />
    <circle cx="1010" cy="215" r="145" fill="url(#sunGlow)" />
    <circle cx="1010" cy="215" r="46" fill="#FFFDF7" fill-opacity="0.9" />
  </g>
  <g id="layer-mountains">
    <path d="M0 440 L180 390 L340 420 L580 355 L820 405 L1030 330 L1280 375 L1280 470 L0 470 Z" fill="#C4B0A4" />
    <path d="M720 470 L940 385 L1120 350 L1280 390 L1280 470 Z" fill="#8C7E7C" />
  </g>
  <g id="layer-water">
    <rect y="470" width="1280" height="250" fill="url(#water)" />
    <line x1="0" y1="470" x2="1280" y2="470" stroke="#475569" stroke-width="1.5" stroke-opacity="0.45" />
    <ellipse cx="1010" cy="555" rx="58" ry="11" fill="#FDE6C4" fill-opacity="0.35" />
    <polygon points="290,472 780,472 760,645 310,645" fill="#FDF2E6" fill-opacity="0.22" />
    <rect x="420" y="486" width="240" height="104" fill="#A16228" fill-opacity="0.28" />
  </g>
  <g id="layer-architecture">
    <polygon points="270,130 560,185 560,395 270,385" fill="url(#concrete)" stroke="#D6C7B8" stroke-width="1" />
    <polygon points="240,150 270,130 270,385 240,375" fill="#CFC1B4" />
    <rect x="355" y="295" width="290" height="130" fill="url(#oak)" />
    <g stroke="#6B421B" stroke-width="1.4" stroke-opacity="0.45">
      <line x1="390" y1="295" x2="390" y2="425" />
      <line x1="412" y1="295" x2="412" y2="425" />
      <line x1="434" y1="295" x2="434" y2="425" />
      <line x1="456" y1="295" x2="456" y2="425" />
      <line x1="478" y1="295" x2="478" y2="425" />
    </g>
    <rect x="645" y="295" width="76" height="130" fill="#FDE68A" fill-opacity="0.52" stroke="#2A4454" stroke-width="1.5" />
    <polygon points="315,295 570,225 895,292 895,310 315,310" fill="#FDF8F2" stroke="#D6C7B8" stroke-width="1" />
    <polygon points="340,310 865,310 830,296 365,296" fill="#9E6530" />
    <rect x="295" y="424" width="520" height="18" fill="#D59A5B" />
    <rect x="295" y="442" width="520" height="28" fill="#EFE7DE" />
    <rect x="295" y="378" width="520" height="46" fill="none" stroke="#1E293B" stroke-width="1.6" />
    <g stroke="#1E293B" stroke-width="1" stroke-opacity="0.5">
      <line x1="395" y1="378" x2="395" y2="424" />
      <line x1="505" y1="378" x2="505" y2="424" />
      <line x1="615" y1="378" x2="615" y2="424" />
      <line x1="725" y1="378" x2="725" y2="424" />
    </g>
    <path d="M295 442 L255 442 L255 452 L225 452 L225 462 L195 462 L195 472 L295 472 Z" fill="#E6DDD3" />
  </g>
  <g id="layer-figures">
    <circle cx="764" cy="364" r="5" fill="#0F172A" />
    <path d="M757 371 L771 371 L769 424 L759 424 Z" fill="#0F172A" />
  </g>
  <g id="layer-typography">
    <line x1="56" y1="64" x2="1224" y2="64" stroke="#1E293B" stroke-width="1" stroke-opacity="0.28" />
    <text x="56" y="48" font-family="'JetBrains Mono', ui-monospace, monospace" font-size="13" fill="#1E293B" letter-spacing="1.8">EXHIBITION 04 · ZURICH ARCHIVE</text>
    <text x="1224" y="48" text-anchor="end" font-family="'JetBrains Mono', ui-monospace, monospace" font-size="13" fill="#1E293B" letter-spacing="1.4">47.3769° N / 8.5417° E</text>
    <text x="56" y="616" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="60" font-weight="700" fill="#FFFFFF" letter-spacing="-1.6">Kanso Pavilion</text>
    <text x="58" y="652" font-family="'DM Sans', system-ui, sans-serif" font-size="18" fill="#FDF2E6">Cantilevered concrete &amp; white oak study in still water · Golden Hour Edition</text>
  </g>
</svg>`;

const SAMPLE_CERAMIC_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 900" width="1200" height="900">
  <defs>
    <linearGradient id="wall" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#F7F6F2" />
      <stop offset="100%" stop-color="#EAE8E1" />
    </linearGradient>
    <linearGradient id="vase" x1="20%" y1="10%" x2="88%" y2="90%">
      <stop offset="0%" stop-color="#FCFBF7" />
      <stop offset="55%" stop-color="#E7E2D6" />
      <stop offset="100%" stop-color="#CFC8B8" />
    </linearGradient>
    <linearGradient id="plinth" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#E4E1D9" />
      <stop offset="100%" stop-color="#D2CEC4" />
    </linearGradient>
  </defs>
  <g id="layer-background">
    <rect width="1200" height="900" fill="url(#wall)" />
    <polygon points="0,0 440,0 260,900 0,900" fill="#FFFFFF" fill-opacity="0.45" />
    <ellipse cx="645" cy="680" rx="185" ry="26" fill="#B5AFA2" fill-opacity="0.32" />
  </g>
  <g id="layer-plinth">
    <polygon points="330,680 870,680 840,636 360,636" fill="#F0EDE6" />
    <rect x="330" y="680" width="540" height="220" fill="url(#plinth)" />
  </g>
  <g id="layer-botanical">
    <path d="M585 468 C610 365 695 255 815 148" fill="none" stroke="#6E5B49" stroke-width="4" stroke-linecap="round" />
    <path d="M645 352 C605 305 568 272 528 242" fill="none" stroke="#6E5B49" stroke-width="2.6" stroke-linecap="round" />
    <ellipse cx="520" cy="236" rx="22" ry="18" transform="rotate(-25 520 236)" fill="#5F8D7E" />
    <ellipse cx="566" cy="285" rx="20" ry="16" transform="rotate(14 566 285)" fill="#76A495" />
    <ellipse cx="614" cy="296" rx="24" ry="19" transform="rotate(-18 614 296)" fill="#4D7A6C" />
    <ellipse cx="678" cy="268" rx="26" ry="21" transform="rotate(24 678 268)" fill="#588677" />
    <ellipse cx="715" cy="212" rx="22" ry="18" transform="rotate(-12 715 212)" fill="#7AA89A" />
    <ellipse cx="764" cy="198" rx="25" ry="20" transform="rotate(18 764 198)" fill="#436E60" />
    <ellipse cx="798" cy="144" rx="19" ry="15" transform="rotate(-32 798 144)" fill="#629081" />
    <ellipse cx="642" cy="390" rx="21" ry="17" transform="rotate(28 642 390)" fill="#6C9B8C" />
  </g>
  <g id="layer-vessel">
    <path d="M542 468 C542 505 466 530 474 606 C480 656 532 678 600 678 C668 678 720 656 726 606 C734 530 658 505 638 468 Z" fill="url(#vase)" />
    <ellipse cx="590" cy="468" rx="48" ry="10" fill="#CEC7B8" />
    <ellipse cx="590" cy="468" rx="34" ry="5.5" fill="#7D766B" />
  </g>
  <g id="layer-typography">
    <text x="72" y="98" font-family="'JetBrains Mono', ui-monospace, monospace" font-size="13" fill="#64748B" letter-spacing="2">MONOGRAPH NO. 12</text>
    <text x="72" y="156" font-family="'Plus Jakarta Sans', system-ui, sans-serif" font-size="48" font-weight="600" fill="#1E293B" letter-spacing="-1.2">Still Forms</text>
    <text x="72" y="192" font-family="'DM Sans', system-ui, sans-serif" font-size="18" fill="#475569">Stoneware &amp; botanical geometry · Kyoto 2026</text>
    <line x1="72" y1="834" x2="1128" y2="834" stroke="#1E293B" stroke-width="1" stroke-opacity="0.16" />
    <text x="72" y="862" font-family="'JetBrains Mono', ui-monospace, monospace" font-size="12" fill="#475569">EDITION OF 250</text>
    <text x="1128" y="862" text-anchor="end" font-family="'JetBrains Mono', ui-monospace, monospace" font-size="12" fill="#475569">SEED 305819</text>
  </g>
</svg>`;

export function createSeedShowcaseProjects(): CreationProject[] {
  const now = Date.now();
  return [
    {
      id: 'sample-kanso-pavilion',
      title: 'Kanso Pavilion',
      createdAt: now - 3_600_000 * 5,
      updatedAt: now - 3_600_000 * 4,
      seed: 482910,
      seedLocked: true,
      aspectRatio: '16:9',
      style: 'Architectural Study',
      model: 'gemini-4-hydrogen',
      strength: 65,
      useInputAsBase: false,
      webSearch: true,
      speedMode: 'turbo',
      references: [],
      activeRevisionId: 'sample-kanso-v2',
      revisions: [
        {
          id: 'sample-kanso-v1',
          version: 1,
          createdAt: now - 3_600_000 * 5,
          prompt:
            'Design a crisp Swiss-editorial architectural study of a cantilevered concrete and warm oak lakeside pavilion reflecting in calm morning water, titled "Kanso Pavilion".',
          title: 'Kanso Pavilion — Morning',
          summary:
            'Balanced 16:9 elevation highlighting cantilevered architectural concrete, vertical oak louver slats, and still water mirror reflections.',
          svgCode: SAMPLE_VILLA_V1_SVG,
          usesBasePhoto: false,
          palette: [
            { name: 'Morning Sky', hex: '#DCE8F2' },
            { name: 'Warm Concrete', hex: '#F8F9FA' },
            { name: 'White Oak', hex: '#C99863' },
            { name: 'Still Lake', hex: '#7B99AD' },
            { name: 'Graphite', hex: '#0F172A' },
          ],
          sources: [
            {
              title: 'Minimalist Cantilever Concrete Architecture Reference',
              uri: 'https://www.archdaily.com',
            },
          ],
          searchQueries: ['cantilevered concrete oak lakeside pavilion swiss typography'],
          model: 'gemini-4-hydrogen',
          style: 'Architectural Study',
          aspectRatio: '16:9',
          strength: 65,
          seed: 482910,
          durationMs: 2140,
        },
        {
          id: 'sample-kanso-v2',
          version: 2,
          createdAt: now - 3_600_000 * 4,
          prompt:
            'Design a crisp Swiss-editorial architectural study of a cantilevered concrete and warm oak lakeside pavilion reflecting in calm morning water, titled "Kanso Pavilion".',
          correctionNote:
            'Shift the sky and reflections to warm golden-hour amber, add a subtle interior window glow, and update the subtitle to Golden Hour Edition — keep exact building geometry.',
          title: 'Kanso Pavilion — Golden Hour',
          summary:
            'Seed-locked revision preserving identical pavilion coordinates, louvers, figure placement, and typography grid while shifting daylight to warm dusk amber.',
          changeLog:
            'Updated sky/water gradients to golden-hour amber, lowered sun with radial glow, warmed concrete highlights, added soft interior glass glow, and updated subtitle.',
          svgCode: SAMPLE_VILLA_V2_SVG,
          usesBasePhoto: false,
          palette: [
            { name: 'Dusk Amber', hex: '#D79F74' },
            { name: 'Sunlit Cream', hex: '#FCECD7' },
            { name: 'Burnished Oak', hex: '#D49553' },
            { name: 'Slate Water', hex: '#5B6B7A' },
            { name: 'Window Glow', hex: '#FDE68A' },
          ],
          sources: [
            {
              title: 'Minimalist Cantilever Concrete Architecture Reference',
              uri: 'https://www.archdaily.com',
            },
          ],
          searchQueries: ['golden hour architectural reflection color palette'],
          model: 'gemini-4-hydrogen',
          style: 'Architectural Study',
          aspectRatio: '16:9',
          strength: 65,
          seed: 482910,
          durationMs: 1480,
        },
      ],
    },
    {
      id: 'sample-still-forms',
      title: 'Still Forms Monograph',
      createdAt: now - 86_400_000,
      updatedAt: now - 86_400_000,
      seed: 305819,
      seedLocked: true,
      aspectRatio: '4:3',
      style: 'Minimalist Vector',
      model: 'gemini-3.1-flash-lite',
      strength: 75,
      useInputAsBase: false,
      webSearch: false,
      speedMode: 'turbo',
      references: [],
      activeRevisionId: 'sample-still-v1',
      revisions: [
        {
          id: 'sample-still-v1',
          version: 1,
          createdAt: now - 86_400_000,
          prompt:
            'Reinterpret a matte stoneware ceramic vase and eucalyptus stem as a clean museum-grade minimalist vector monograph cover titled "Still Forms".',
          title: 'Still Forms',
          summary:
            'Soft diagonal window light over pale plaster plinth, shaded stoneware silhouette, and layered sage eucalyptus foliage.',
          svgCode: SAMPLE_CERAMIC_SVG,
          usesBasePhoto: false,
          palette: [
            { name: 'Plaster White', hex: '#F7F6F2' },
            { name: 'Stoneware', hex: '#E7E2D6' },
            { name: 'Eucalyptus', hex: '#5F8D7E' },
            { name: 'Deep Sage', hex: '#436E60' },
            { name: 'Ink Slate', hex: '#1E293B' },
          ],
          sources: [],
          searchQueries: [],
          model: 'gemini-3.1-flash-lite',
          style: 'Minimalist Vector',
          aspectRatio: '4:3',
          strength: 75,
          seed: 305819,
          durationMs: 1120,
        },
      ],
    },
  ];
}
