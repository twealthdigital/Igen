import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildGenerateCacheKey,
  buildGenerationPrompt,
  buildRefinementPrompt,
  clampStrength,
  filterProjects,
  formatDuration,
  getEffectiveWebSearch,
  getThinkingLevelName,
  normalizeSeed,
  validateGenerateInput,
  validateRefineInput,
} from './studioLogic';
import type { CreationProject, GenerateRequestPayload } from '../types/studio';

test('normalizeSeed clamps to valid positive 32-bit int', () => {
  assert.equal(normalizeSeed(42), 42);
  assert.equal(normalizeSeed('987654'), 987654);
  assert.equal(normalizeSeed(-10, 123456), 123456);
  assert.equal(normalizeSeed('abc', 555555), 555555);
  assert.equal(normalizeSeed(9_999_999_999), 2_147_483_647);
});

test('clampStrength restricts range between 10 and 100', () => {
  assert.equal(clampStrength(70), 70);
  assert.equal(clampStrength(0), 10);
  assert.equal(clampStrength(150), 100);
});

test('web search and thinking level respect model capabilities', () => {
  assert.equal(getEffectiveWebSearch('gemini-4-hydrogen', true), true);
  assert.equal(getEffectiveWebSearch('gemini-3.1-flash-lite', true), false);
  assert.equal(getThinkingLevelName('gemini-4-hydrogen', 'turbo'), 'LOW');
  assert.equal(getThinkingLevelName('gemini-4-hydrogen', 'balanced'), 'MEDIUM');
  assert.equal(getThinkingLevelName('gemini-3.1-flash-lite', 'turbo'), 'MINIMAL');
  assert.equal(getThinkingLevelName('gemini-3.1-flash-lite', 'balanced'), 'LOW');
});

test('validateGenerateInput rejects empty prompt and unsupported MIME types', () => {
  const empty = validateGenerateInput({ prompt: '   ' });
  assert.equal(empty.ok, false);

  const badMime = validateGenerateInput({
    prompt: 'Minimalist watch poster',
    references: [{ name: 'bad.svg', mimeType: 'image/svg+xml', dataBase64: 'AAAA', role: 'Subject' }],
  });
  assert.equal(badMime.ok, false);

  const valid = validateGenerateInput({
    prompt: 'Minimalist watch poster',
    style: 'Product Showcase',
    aspectRatio: '1:1',
    strength: 75,
    model: 'gemini-4-hydrogen',
    seed: 123456,
    useInputAsBase: true,
    webSearch: true,
    speedMode: 'turbo',
    references: [{ name: 'watch.jpg', mimeType: 'image/jpeg', dataBase64: '/9j/4AAQ', role: 'Subject' }],
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.data.useInputAsBase, true);
    assert.equal(valid.data.seed, 123456);
    assert.equal(valid.data.aspectRatio, '1:1');
  }
});

test('validateRefineInput requires non-empty correction and previous SVG', () => {
  const missingCorrection = validateRefineInput({
    prompt: 'Poster',
    correction: '',
    previousSvg: '<svg></svg>',
  });
  assert.equal(missingCorrection.ok, false);

  const missingSvg = validateRefineInput({
    prompt: 'Poster',
    correction: 'Change sky to dusk',
    previousSvg: 'not svg',
  });
  assert.equal(missingSvg.ok, false);

  const ok = validateRefineInput({
    prompt: 'Poster',
    correction: 'Make title darker',
    previousSvg: '<svg viewBox="0 0 100 100"></svg>',
    seed: 482910,
  });
  assert.equal(ok.ok, true);
});

test('buildGenerateCacheKey is deterministic and sensitive to seed changes', () => {
  const base: GenerateRequestPayload = {
    prompt: 'Architectural pavilion',
    style: 'Architectural Study',
    aspectRatio: '16:9',
    strength: 70,
    model: 'gemini-4-hydrogen',
    seed: 482910,
    useInputAsBase: false,
    webSearch: true,
    speedMode: 'turbo',
    references: [],
  };
  const keyA = buildGenerateCacheKey(base);
  const keyB = buildGenerateCacheKey({ ...base });
  const keyC = buildGenerateCacheKey({ ...base, seed: 482911 });
  assert.equal(keyA, keyB);
  assert.notEqual(keyA, keyC);
});

test('prompt builders preserve locked seed and correction instructions', () => {
  const genPrompt = buildGenerationPrompt({
    prompt: 'Brushed titanium watch showcase',
    style: 'Product Showcase',
    aspectRatio: '1:1',
    strength: 65,
    model: 'gemini-4-hydrogen',
    seed: 774201,
    useInputAsBase: false,
    webSearch: true,
    speedMode: 'turbo',
    references: [{ name: 'watch.jpg', mimeType: 'image/jpeg', dataBase64: 'AAA', role: 'Subject' }],
  });
  assert.equal(genPrompt.includes('774201'), true);
  assert.equal(genPrompt.includes('Reference #1 ("watch.jpg")'), true);

  const refPrompt = buildRefinementPrompt({
    prompt: 'Brushed titanium watch showcase',
    correction: 'Make background pale limestone and shift headline down 20px',
    previousSvg: '<svg viewBox="0 0 1024 1024"><g id="layer-bg"/></svg>',
    previousTitle: 'Chronograph Study',
    previousSummary: 'Minimal watch poster.',
    preserveLayout: true,
    revisionHistory: ['Initial showcase'],
    style: 'Product Showcase',
    aspectRatio: '1:1',
    strength: 65,
    model: 'gemini-4-hydrogen',
    seed: 774201,
    useInputAsBase: false,
    webSearch: false,
    speedMode: 'turbo',
    references: [],
  });
  assert.equal(refPrompt.includes('STRICT STRUCTURE LOCK (SEED 774201)'), true);
  assert.equal(refPrompt.includes('shift headline down 20px'), true);
  assert.equal(refPrompt.includes('layer-bg'), true);
});

test('filterProjects matches query across title, seed, and aspectRatio', () => {
  const mk = (id: string, title: string, seed: number, aspectRatio: '16:9' | '1:1'): CreationProject => ({
    id,
    title,
    createdAt: 1,
    updatedAt: 1,
    seed,
    seedLocked: true,
    aspectRatio,
    style: 'Editorial Poster',
    model: 'gemini-4-hydrogen',
    strength: 70,
    useInputAsBase: false,
    webSearch: true,
    speedMode: 'turbo',
    references: [],
    revisions: [],
    activeRevisionId: 'r1',
  });
  const list = [mk('1', 'Lakeside Pavilion', 482910, '16:9'), mk('2', 'Aethel Watch', 991204, '1:1')];
  assert.equal(filterProjects(list, '991204', 'all').length, 1);
  assert.equal(filterProjects(list, 'pavilion', '16:9').length, 1);
  assert.equal(filterProjects(list, 'pavilion', '1:1').length, 0);
  assert.equal(formatDuration(850), '850ms');
  assert.equal(formatDuration(2450), '2.5s');
});
