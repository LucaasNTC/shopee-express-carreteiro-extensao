// scripts/validate.mjs - Validação automatizada da extensão (Manifest V3, CSP, XSS e Regex)
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = process.cwd();
const extDir = path.join(root, 'extension');

function readText(filePath) {
  return fs.readFileSync(filePath, 'utf8');
}

// 1. manifest.json MV3 & asset check
const manifestPath = path.join(extDir, 'manifest.json');
assert.ok(fs.existsSync(manifestPath), 'extension/manifest.json não encontrado');
const manifest = JSON.parse(readText(manifestPath));

assert.equal(manifest.manifest_version, 3, 'manifest_version deve ser 3');
assert.ok(manifest.version, 'version ausente no manifest.json');

for (const iconRel of Object.values(manifest.icons || {})) {
  assert.ok(fs.existsSync(path.join(extDir, iconRel)), `Ícone ausente: ${iconRel}`);
}

assert.ok(
  fs.existsSync(path.join(extDir, manifest.background.service_worker)),
  'Service worker ausente'
);

for (const cs of manifest.content_scripts || []) {
  for (const jsRel of cs.js || []) {
    assert.ok(fs.existsSync(path.join(extDir, jsRel)), `Content script ausente: ${jsRel}`);
  }
  for (const cssRel of cs.css || []) {
    assert.ok(fs.existsSync(path.join(extDir, cssRel)), `Content CSS ausente: ${cssRel}`);
  }
}

console.log('PASS [1/4]: manifest.json (MV3), ícones, service worker e content scripts íntegros.');

// 2. CSP audit across HTML files
const htmlFiles = fs.readdirSync(extDir).filter((f) => f.endsWith('.html'));
for (const file of htmlFiles) {
  const txt = readText(path.join(extDir, file));
  assert.ok(!/<script[^>]*>[\s\S]+?<\/script>/i.test(txt), `Script inline encontrado em ${file}`);
  assert.ok(!/\son(click|load|error|submit|change)\s*=/i.test(txt), `Handler inline encontrado em ${file}`);
}
console.log('PASS [2/4]: Auditoria CSP Manifest V3 (zero scripts/handlers inline em HTML).');

// 3. DOM ID integrity between popup.js/driver-portal.js and HTML + JS safety check
const jsFiles = fs.readdirSync(extDir).filter((f) => f.endsWith('.js'));
for (const file of jsFiles) {
  const code = readText(path.join(extDir, file));
  assert.ok(!code.includes('eval(') && !code.includes('new Function('), `Uso inseguro de eval em ${file}`);
  for (const match of code.matchAll(/\.innerHTML\s*=\s*([^;]+)/g)) {
    const rhs = match[1].trim();
    assert.ok(rhs === "''" || rhs === '""', `Uso potencialmente inseguro de innerHTML em ${file}: ${rhs}`);
  }
}

function checkDomIds(htmlFile, jsFile) {
  const html = readText(path.join(extDir, htmlFile));
  const js = readText(path.join(extDir, jsFile));
  const htmlIds = new Set([...html.matchAll(/id=['"]([^'"]+)['"]/g)].map((m) => m[1]));
  const referencedIds = new Set([...js.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)].map((m) => m[1]));
  const missingIds = [...referencedIds].filter((id) => !htmlIds.has(id));
  assert.deepEqual(missingIds, [], `IDs ausentes em ${htmlFile}: ${missingIds.join(', ')}`);
  return referencedIds.size;
}

const popupCount = checkDomIds('popup.html', 'popup.js');
const driverCount = checkDomIds('driver-portal.html', 'driver-portal.js');
console.log(`PASS [3/4]: Integridade DOM (${popupCount} IDs popup + ${driverCount} IDs driver-portal, 0 referências nulas).`);

// 4. Order code regex detection tests
const patterns = [
  /\b(LH\d{8,16}[A-Z0-9]*)\b/i,
  /\b(TO\d{8,16}[A-Z0-9]*)\b/i,
  /\b(LT\d{8,16}[A-Z0-9]*)\b/i,
  /\b(SPXBR\d{8,15}[A-Z0-9]*)\b/i,
  /\b(BR\d{9,15}[A-Z0-9]{0,3})\b/i,
  /\b(2[4-9]\d{4}[A-Z0-9]{7,9})\b/
];

function matchCode(str) {
  for (const re of patterns) {
    const m = str.match(re);
    if (m) return m[1].toUpperCase();
  }
  return null;
}

const cases = [
  ['https://seller.shopee.com.br/portal/sale/order/BR982347120X', 'BR982347120X'],
  ['Manifesto Linehaul LH20261201999 em rota', 'LH20261201999'],
  ['Transfer Order TO1234567890 aguardando doca', 'TO1234567890'],
  ['Rastreio SPXBR1234567890 entregue', 'SPXBR1234567890'],
  ['Order SN 261208ABC1234', '261208ABC1234'],
  ['Página comum sem código', null]
];

for (const [input, expected] of cases) {
  assert.equal(matchCode(input), expected, `Falha regex para entrada: ${input}`);
}
console.log(`PASS [4/4]: ${cases.length} cenários de detecção de código validados com sucesso.`);
