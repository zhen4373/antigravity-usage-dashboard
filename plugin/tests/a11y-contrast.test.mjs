import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CSS_PATH = path.resolve(__dirname, '..', 'src', 'app.css');

function extractVars(block) {
  const vars = {};
  for (const m of block.matchAll(/--([a-z0-9-]+)\s*:\s*([^;]+);/gi)) {
    const raw = m[2].trim();
    // Unwrap var(--host-var, #fallback) to its fallback color for standalone contrast check
    const varFallback = raw.match(/var\([^,]+,\s*([^)]+)\)/i);
    vars[m[1]] = (varFallback ? varFallback[1] : raw).trim();
  }
  return vars;
}

function extractBlock(css, markerRegex) {
  const match = css.match(markerRegex);
  assert.ok(match, `Could not find CSS block matching ${markerRegex}`);
  const start = match.index + match[0].length - 1;
  let depth = 0;
  for (let i = start; i < css.length; i++) {
    if (css[i] === '{') depth += 1;
    else if (css[i] === '}') {
      depth -= 1;
      if (depth === 0) return css.slice(start + 1, i);
    }
  }
  assert.fail(`Unclosed CSS block matching ${markerRegex}`);
}

function parseHex(color) {
  const c = String(color || '').trim();
  const m = c.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  assert.ok(m, `Expected hex color, got "${c}"`);
  let hex = m[1];
  if (hex.length === 3) {
    hex = hex.split('').map((ch) => ch + ch).join('');
  }
  return [
    parseInt(hex.slice(0, 2), 16),
    parseInt(hex.slice(2, 4), 16),
    parseInt(hex.slice(4, 6), 16),
  ];
}

function relativeLuminance(hex) {
  const [r, g, b] = parseHex(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fg, bg) {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function assertAA(label, fg, bg, min = 4.5) {
  const ratio = contrastRatio(fg, bg);
  assert.ok(
    ratio >= min,
    `${label}: contrast ${ratio.toFixed(2)}:1 (${fg} on ${bg}) is below ${min}:1`
  );
}

test('dark and light themes meet WCAG AA contrast ratios and quota-pct uses status text tokens', () => {
  const css = fs.readFileSync(CSS_PATH, 'utf8');
  const darkVars = extractVars(extractBlock(css, /:root\s*\{/));
  const lightAttrVars = extractVars(extractBlock(css, /:root\[data-theme="light"\]\s*\{/));
  const lightVars = { ...darkVars, ...lightAttrVars };
  const mediaBlock = extractBlock(css, /@media\s*\(prefers-color-scheme:\s*light\)\s*\{/);
  const mediaLightAttrVars = extractVars(extractBlock(mediaBlock, /:root:not\(\[data-theme="dark"\]\)\s*\{/));

  for (const [themeName, v] of [['dark', darkVars], ['light', lightVars]]) {
    for (const textKey of ['text-main', 'text-muted', 'text-dim']) {
      for (const bgKey of ['bg-page', 'bg-card', 'bg-elevated']) {
        assertAA(`${themeName} --${textKey} on --${bgKey}`, v[textKey], v[bgKey]);
      }
    }
    for (const statusKey of ['status-green-text', 'status-amber-text', 'status-red-text']) {
      assert.ok(v[statusKey], `${themeName} must define --${statusKey}`);
      for (const bgKey of ['bg-card', 'bg-elevated']) {
        assertAA(`${themeName} --${statusKey} on --${bgKey}`, v[statusKey], v[bgKey]);
      }
    }
    assertAA(`${themeName} #ffffff on --accent-blue`, '#ffffff', v['accent-blue']);
    for (const badgeKey of ['badge-blue-text', 'badge-green-text', 'badge-amber-text', 'badge-red-text']) {
      assertAA(`${themeName} --${badgeKey} on --bg-card`, v[badgeKey], v['bg-card']);
    }
  }

  // @media (prefers-color-scheme: light) must match [data-theme="light"] critical contrast tokens
  for (const key of ['text-dim', 'accent-blue', 'status-green-text', 'status-amber-text', 'status-red-text', 'badge-amber-text']) {
    assert.equal(
      mediaLightAttrVars[key],
      lightAttrVars[key],
      `prefers-color-scheme: light --${key} must match [data-theme="light"]`
    );
  }

  assert.match(css, /\.quota-pct\s*\{[^}]*color:\s*var\(--status-green-text\)/);
  assert.match(css, /\.quota-pct\.warn\s*\{[^}]*color:\s*var\(--status-amber-text\)/);
  assert.match(css, /\.quota-pct\.danger\s*\{[^}]*color:\s*var\(--status-red-text\)/);
});
