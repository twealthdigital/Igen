import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCssFilterString,
  composeStandaloneSvg,
  isSafeExternalUrl,
  parseGeminiDesignOutput,
  sanitizeSvg,
} from './svgSanitizer';

test('isSafeExternalUrl allows http/https and rejects javascript/data URLs', () => {
  assert.equal(isSafeExternalUrl('https://example.com/path?q=1'), true);
  assert.equal(isSafeExternalUrl('http://sub.domain.org'), true);
  assert.equal(isSafeExternalUrl('javascript:alert(1)'), false);
  assert.equal(isSafeExternalUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isSafeExternalUrl('ftp://files.example.com'), false);
  assert.equal(isSafeExternalUrl(''), false);
});

test('sanitizeSvg strips script tags, event handlers, foreignObject, and external hrefs', () => {
  const dirty = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" onload="alert(1)">
      <script>fetch('https://evil.test')</script>
      <foreignObject width="100" height="100"><body xmlns="http://www.w3.org/1999/xhtml"><img src=x onerror=alert(1) /></body></foreignObject>
      <defs>
        <linearGradient id="skyGrad"><stop offset="0%" stop-color="#0F766E"/></linearGradient>
      </defs>
      <rect width="100" height="100" fill="url(#skyGrad)" onclick="steal()" />
      <image href="https://evil.test/tracker.png" width="10" height="10" />
      <use xlink:href="#skyGrad" />
      <a href="javascript:alert(2)"><text x="10" y="20">Safe Text</text></a>
    </svg>
  `;
  const clean = sanitizeSvg(dirty, 1280, 720);
  assert.equal(clean.includes('<script'), false);
  assert.equal(clean.includes('foreignObject'), false);
  assert.equal(clean.includes('onload='), false);
  assert.equal(clean.includes('onclick='), false);
  assert.equal(clean.includes('evil.test'), false);
  assert.equal(clean.includes('javascript:'), false);
  assert.equal(clean.includes('url(#skyGrad)'), true);
  assert.equal(clean.includes('xlink:href="#skyGrad"'), true);
  assert.equal(clean.includes('width="1280"'), true);
  assert.equal(clean.includes('height="720"'), true);
  assert.equal(clean.includes('Safe Text'), true);
});

test('sanitizeSvg blocks CSS url() to external hosts while preserving local fragment url(#id)', () => {
  const dirty = `<svg viewBox="0 0 200 200"><style>@import url("https://evil.test/a.css"); .a { background: url(https://evil.test/b.png); fill: url(#grad1); }</style><rect class="a" width="50" height="50"/></svg>`;
  const clean = sanitizeSvg(dirty, 200, 200);
  assert.equal(clean.includes('@import'), false);
  assert.equal(clean.includes('evil.test'), false);
  assert.equal(clean.includes('url(#grad1)'), true);
});

test('parseGeminiDesignOutput extracts META_JSON and SVG_OUTPUT cleanly', () => {
  const raw = `
<META_JSON>
{
  "title": "Nordic Pavilion Study",
  "summary": "Balanced daylight facade grounded in concrete modernism.",
  "changeLog": "Shifted sky to warm dusk amber.",
  "palette": [
    { "name": "Warm Concrete", "hex": "#E7E5E4" },
    { "name": "Deep Teal", "hex": "#0f766e" },
    { "name": "Bad Hex", "hex": "not-a-color" }
  ],
  "baseFilter": {
    "brightness": 1.08,
    "contrast": 1.15,
    "saturate": 0.9,
    "sepia": 0.05,
    "hueRotate": 12,
    "vignette": 0.25,
    "tintHex": "#0F172A",
    "tintOpacity": 0.1
  }
}
</META_JSON>
<SVG_OUTPUT>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720">
  <rect width="1280" height="720" fill="#E7E5E4"/>
</svg>
</SVG_OUTPUT>`;

  const parsed = parseGeminiDesignOutput(raw, 1280, 720);
  assert.equal(parsed.title, 'Nordic Pavilion Study');
  assert.equal(parsed.changeLog, 'Shifted sky to warm dusk amber.');
  assert.equal(parsed.palette.length, 2);
  assert.equal(parsed.palette[1].hex, '#0F766E');
  assert.equal(parsed.baseFilter?.brightness, 1.08);
  assert.equal(parsed.svgCode.includes('fill="#E7E5E4"'), true);
});

test('parseGeminiDesignOutput falls back to extracting hex swatches when metadata lacks palette', () => {
  const raw = '```svg\n<svg viewBox="0 0 100 100"><rect fill="#112233"/><circle fill="#AABBCC"/></svg>\n```';
  const parsed = parseGeminiDesignOutput(raw, 100, 100, 'Fallback');
  assert.equal(parsed.title, 'Fallback');
  assert.deepEqual(
    parsed.palette.map((c) => c.hex),
    ['#112233', '#AABBCC']
  );
});

test('composeStandaloneSvg embeds safe base64 photo data URL and CSS filter', () => {
  const overlay = '<svg viewBox="0 0 800 600"><text x="40" y="80">Hello</text></svg>';
  const dataUrl = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAAB';
  const composed = composeStandaloneSvg(overlay, 800, 600, dataUrl, {
    brightness: 1.1,
    contrast: 1.2,
    saturate: 0.95,
    sepia: 0,
    hueRotate: 0,
    vignette: 0.2,
    tintHex: '#0F766E',
    tintOpacity: 0.08,
  });
  assert.equal(composed.includes(dataUrl), true);
  assert.equal(composed.includes('brightness(1.10) contrast(1.20) saturate(0.95)'), true);
  assert.equal(composed.includes('fc-vignette'), true);
  assert.equal(composed.includes('<text x="40" y="80">Hello</text>'), true);
});

test('buildCssFilterString returns none for neutral filter', () => {
  assert.equal(
    buildCssFilterString({
      brightness: 1,
      contrast: 1,
      saturate: 1,
      sepia: 0,
      hueRotate: 0,
      vignette: 0,
    }),
    'none'
  );
});
