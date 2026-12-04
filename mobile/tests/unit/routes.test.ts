// Route table vs files on disk: every literal route the app navigates to (router.push/replace/navigate, href,
// pathname, the tab bar items, route constants) must be a real screen file under app/. A dead link fails here.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(__dirname, '../..');
const APP = path.join(ROOT, 'app');

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out);
    else if (/\.(tsx|ts)$/.test(e.name)) out.push(full);
  }
  return out;
}

/** Screen routes from files: app/(vendor)/orders.tsx -> "/(vendor)/orders"; app/index.tsx -> "/". */
const screens = new Set(
  walk(APP)
    .map(f => path.relative(APP, f).split(path.sep).join('/').replace(/\.(tsx|ts)$/, ''))
    .filter(r => !r.split('/').pop()!.startsWith('_'))
    .map(r => ('/' + r).replace(/\/index$/, '') || '/'),
);

const sources = [...walk(APP), ...walk(path.join(ROOT, 'src'))].filter(f => !f.includes(`${path.sep}tests${path.sep}`));

const PATTERNS = [
  /(?:push|replace|navigate)\(\s*(?:\{\s*pathname:\s*)?['"]([^'"]+)['"]/g,
  /href=\{?\s*['"]([^'"]+)['"]/g,
  /\bpathname:\s*['"](\/[^'"]+)['"]/g,
  /\b[A-Z_]*ROUTE\s*=\s*['"](\/[^'"]*)['"]/g,
  /\bhref:\s*['"](\/[^'"]+)['"]/g,
  /\broute:\s*['"](\/[^'"]+)['"]/g,
];

const links: { file: string; route: string }[] = [];
for (const file of sources) {
  const text = fs.readFileSync(file, 'utf8');
  for (const re of PATTERNS) {
    for (const m of text.matchAll(re)) {
      const route = m[1].split('?')[0];
      if (route.startsWith('/')) links.push({ file: path.relative(ROOT, file), route });
    }
  }
}

test('the screen scan finds the app screens and links', () => {
  assert.ok(screens.has('/(vendor)/home') && screens.has('/(auth)/login') && screens.has('/'));
  assert.ok(links.length > 30, `only ${links.length} links found`);
});

test('every navigation target is a real screen file', () => {
  const dead = links.filter(l => !screens.has(l.route));
  assert.deepEqual(dead, [], 'dead links: ' + dead.map(d => `${d.route} in ${d.file}`).join(', '));
});

test('the five tabs are real screens, in order', () => {
  const nav = fs.readFileSync(path.join(ROOT, 'src/components/MobileBottomNav.tsx'), 'utf8');
  const hrefs = [...nav.matchAll(/key: '(\w+)'[^}]*href: '([^']+)'/g)].map(m => [m[1], m[2]]);
  assert.deepEqual(hrefs.map(h => h[0]), ['home', 'orders', 'catalog', 'earnings', 'profile']);
  for (const [key, href] of hrefs) {
    assert.equal(href, `/(vendor)/${key}`);
    assert.ok(screens.has(href), `${href} has no file`);
  }
});

test('the tab layout declares exactly the five tab screens', () => {
  const layout = fs.readFileSync(path.join(APP, '(vendor)/_layout.tsx'), 'utf8');
  const names = [...layout.matchAll(/<Tabs\.Screen name="(\w[\w-]*)"/g)].map(m => m[1]);
  assert.deepEqual(names, ['home', 'orders', 'catalog', 'earnings', 'profile']);
});
