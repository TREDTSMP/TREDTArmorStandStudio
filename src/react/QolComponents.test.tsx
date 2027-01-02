// Build + run:  NODE_PATH=<dir with react,react-dom> esbuild src/react/QolComponents.test.tsx --bundle --platform=node --jsx=automatic --outfile=/tmp/t.cjs && node --test /tmp/t.cjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderToStaticMarkup } from 'react-dom/server';
import { CommandLengthBadge, DisabledSlotsMatrix, ShareButton } from './QolComponents';

test('matrix: 6 rows x 3 columns of labelled checkboxes, checked state mirrors the integer', () => {
  const html = renderToStaticMarkup(<DisabledSlotsMatrix value={16 + 2048} onChange={() => {}} />);
  assert.equal((html.match(/type="checkbox"/g) || []).length, 18);
  assert.equal((html.match(/<tr>/g) || []).length, 7);                                  // header + 6 slots
  assert.equal((html.match(/ checked=""/g) || []).length, 2);
  assert.match(html, /aria-label="Helmet: Lock Remove\/Take"[^>]*checked=""|checked=""[^>]*aria-label="Helmet: Lock Remove\/Take"/);
  assert.match(html, /aria-label="Chestplate: Lock Replace\/Swap"[^>]*checked=""|checked=""[^>]*aria-label="Chestplate: Lock Replace\/Swap"/);
  assert.match(html, /DisabledSlots:2064/);
  for (const t of ['Lock All', 'Lock Armor Only', 'Clear All', 'scope="col"', 'scope="row"', '<caption class="sr-only">']) assert.ok(html.includes(t), t);
  assert.match(renderToStaticMarkup(<DisabledSlotsMatrix value={0} onChange={() => {}} />), /DisabledSlots omitted/);
});
test('matrix: full row / column headers report aria-pressed', () => {
  const html = renderToStaticMarkup(<DisabledSlotsMatrix value={0x3f0000} onChange={() => {}} />);   // whole "Place" column
  assert.match(html, /aria-pressed="true"[^>]*aria-label="Toggle Lock Place for every slot"|aria-label="Toggle Lock Place for every slot"[^>]*aria-pressed="true"/);
  assert.match(html, /aria-pressed="false"[^>]*aria-label="Toggle Lock Remove\/Take for every slot"|aria-label="Toggle Lock Remove\/Take for every slot"[^>]*aria-pressed="false"/);
});
test('badge: three states with the exact wording', () => {
  const ok = renderToStaticMarkup(<CommandLengthBadge command={'x'.repeat(256)} />);
  const warn = renderToStaticMarkup(<CommandLengthBadge command={'x'.repeat(257)} />);
  const err = renderToStaticMarkup(<CommandLengthBadge command={'x'.repeat(32501)} />);
  assert.ok(ok.includes('emerald') && ok.includes('Fits in Chat') && ok.includes('256 chars'));
  assert.ok(warn.includes('amber') && warn.includes('Requires Command Block'));
  assert.ok(err.includes('rose') && err.includes('Exceeds Command Block Limit') && err.includes('32,501 chars') && err.includes('.mcfunction'));
});
test('share button renders an accessible button + status region', () => {
  const html = renderToStaticMarkup(<ShareButton getScene={() => { throw new Error('not called on render'); }} />);
  assert.ok(html.includes('Copy shareable link') && html.includes('role="status"') && html.includes('type="button"'));
});
