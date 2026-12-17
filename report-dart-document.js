// OpenDART "사업보고서 원문" (document.xml, a ZIP of DSD/XML): reads "II. 사업의 내용" so chapter 2 (사업 구조)
// has real material: the overview and product text (excerpts, word for word) and the sales-by-segment table.
// Only what the table says is returned; a share is computed only when the table has amounts without shares.
import { inflateRawSync, crc32 } from 'node:zlib';

const MAX_OUT = 48 * 1024 * 1024;

// The largest file of the ZIP (the report body), checked against its CRC.
export function unzipLargest(buffer) {
  let end = -1;
  for (let i = buffer.length - 22; i >= Math.max(0, buffer.length - 65557); i--) if (buffer.readUInt32LE(i) === 0x06054b50 && i + 22 + buffer.readUInt16LE(i + 20) === buffer.length) { end = i; break; }
  if (end < 0) throw new Error('원문 ZIP 형식을 확인할 수 없습니다.');
  let offset = buffer.readUInt32LE(end + 16), best = null;
  for (let i = 0; i < buffer.readUInt16LE(end + 10); i++) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== 0x02014b50) throw new Error('원문 ZIP 구조가 올바르지 않습니다.');
    const entry = { method: buffer.readUInt16LE(offset + 10), expected: buffer.readUInt32LE(offset + 16), compressed: buffer.readUInt32LE(offset + 20), size: buffer.readUInt32LE(offset + 24), local: buffer.readUInt32LE(offset + 42) };
    offset += 46 + buffer.readUInt16LE(offset + 28) + buffer.readUInt16LE(offset + 30) + buffer.readUInt16LE(offset + 32);
    if (!best || entry.size > best.size) best = entry;
  }
  if (!best || best.size > MAX_OUT) throw new Error('원문 크기가 너무 큽니다.');
  if (best.local + 30 > buffer.length || buffer.readUInt32LE(best.local) !== 0x04034b50) throw new Error('원문 ZIP 구조가 올바르지 않습니다.');
  const start = best.local + 30 + buffer.readUInt16LE(best.local + 26) + buffer.readUInt16LE(best.local + 28);
  const raw = buffer.subarray(start, start + best.compressed);
  const data = best.method === 0 ? raw : best.method === 8 ? inflateRawSync(raw, { maxOutputLength: MAX_OUT }) : null;
  if (!data || data.length !== best.size || crc32(data) !== best.expected) throw new Error('원문 파일 검증에 실패했습니다.');
  return data.toString('utf8');
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = s => s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : (ENTITIES[e.toLowerCase()] ?? m));
const text = xml => decode(xml.replace(/<[^>]+>/g, ' ')).replace(/[ \t ]+/g, ' ').replace(/ ?\n ?/g, '\n').trim();
const oneLine = s => text(s).replace(/\s+/g, ' ');

function section(xml, startRe, endRe) {
  const start = xml.search(startRe);
  if (start < 0) return null;
  const rest = xml.slice(start + 1);
  const end = rest.search(endRe);
  return end < 0 ? xml.slice(start) : xml.slice(start, start + 1 + end);
}

// "2. 주요 제품 및 서비스" → its XML, found by name inside "II. 사업의 내용".
export function businessParts(xml) {
  const body = section(xml, /<TITLE[^>]*>\s*II\.\s*사업의\s*내용\s*<\/TITLE>/, /<TITLE[^>]*>\s*III\.\s*재무에\s*관한/);
  if (!body) return null;
  const parts = {};
  for (const raw of body.split(/<SECTION-2\b/).slice(1)) {
    const chunk = raw.replace(/^[^>]*>/, '');           // drop the rest of the opening tag
    const title = oneLine(chunk.match(/<TITLE[^>]*>([\s\S]*?)<\/TITLE>/)?.[1] || '');
    if (/사업의\s*개요/.test(title)) parts.overview = chunk;
    else if (/주요\s*제품/.test(title)) parts.products = chunk;
    else if (/매출\s*및\s*수주/.test(title)) parts.sales = chunk;
  }
  return parts;
}

// Prose only (tables removed), cut at a sentence end near `limit` characters.
export function excerpt(chunk, limit = 700) {
  if (!chunk) return '';
  const body = chunk.replace(/<TITLE[^>]*>[\s\S]*?<\/TITLE>/, '').replace(/<TABLE[\s\S]*?<\/TABLE>/g, ' ');
  const plain = body.match(/<(?:P|SPAN)\b[^>]*>[\s\S]*?<\/(?:P|SPAN)>/g) ? text(body) : '';
  const flat = plain.replace(/\s+/g, ' ').replace(/☞[^.]*\./g, '').trim();
  if (flat.length <= limit) return flat;
  const cut = flat.slice(0, limit), stop = Math.max(cut.lastIndexOf('다. '), cut.lastIndexOf('. '));
  return (stop > limit * 0.5 ? cut.slice(0, stop + 1) : cut.replace(/\s\S*$/, '')).trim();
}

function tablesOf(chunk) {
  return (chunk.match(/<TABLE[\s\S]*?<\/TABLE>/g) || []).map(t => ({
    xml: t, at: chunk.indexOf(t),
    rows: (t.match(/<TR[\s\S]*?<\/TR>/g) || []).map(r => (r.match(/<T[DH][^>]*>[\s\S]*?<\/T[DH]>/g) || []).map(c => ({ head: /^<TH/.test(c), text: oneLine(c), span: Number(c.match(/COLSPAN="(\d+)"/)?.[1] || 1) }))),
  }));
}
// "1,234" → 1234, "(1,234)" and "△1,234" → -1234
const number = s => { const t = String(s).replace(/,/g, ''); const m = t.match(/-?\d+(?:\.\d+)?/); if (!m) return null; const n = Number(m[0]); return n > 0 && (/^\s*\(/.test(t) || /[△▲]/.test(t)) ? -n : n; };
const UNIT = { '원': 1, '천원': 1e3, '백만원': 1e6, '억원': 1e8, '조원': 1e12 };

// Rows of the first sales table that has a name column, an amount column ("매출액") and, if present, a share column.
// → [{ name, products, amount, unit, share, computed }]  (amount in the table's unit; share in %)
export function segmentRows(chunks) {
  for (const chunk of chunks.filter(Boolean)) {
    const tables = tablesOf(chunk);
    for (const table of tables) {
      const header = table.rows.find(r => r.some(c => /매출액/.test(c.text)));
      if (!header) continue;
      const cells = header.map(c => c.text.replace(/\s+/g, ''));
      const amountAt = cells.findIndex(c => /매출액/.test(c)), shareAt = cells.findIndex(c => /비중|비율|%/.test(c));
      const nameAt = cells.findIndex(c => /부문|구분|사업|품목|제품|영업/.test(c) && !/주요제품/.test(c));
      if (amountAt < 0 || nameAt < 0) continue;
      const productAt = cells.findIndex(c => /주요제품|제품/.test(c));
      // The unit sits in a small table just before this one: "(단위 : 억원, %)".
      const before = chunk.slice(Math.max(0, table.at - 2500), table.at);
      const unitText = [...before.matchAll(/단위\s*:\s*([^)<,]+)/g)].at(-1)?.[1]?.replace(/\s+/g, '') || '';
      const unit = Object.keys(UNIT).find(u => unitText.startsWith(u)) || '';
      const headerAt = table.rows.indexOf(header);
      const rows = []; let lastName = '';
      for (const row of table.rows.slice(headerAt + 1)) {
        const flat = row.map(c => c.text);
        // A row may omit the leading merged cell (rowspan): align from the right.
        const shift = cells.length - flat.length;
        const at = i => flat[i - shift];
        const name = shift <= nameAt ? (at(nameAt) || '').trim() : lastName;
        if (shift <= nameAt && name) lastName = name;
        const amount = number(at(amountAt) ?? '');
        // The total row sometimes keeps a segment label in its first cell and "총 계" in the product cell.
        if (productAt >= 0 && shift <= productAt && /^(총\s*계|합\s*계|계)$/.test((at(productAt) || '').replace(/\s+/g, '')) && amount !== null) { rows.total = amount; continue; }
        // Adjustment rows (negative, or inter-segment eliminations) are not a part of the business: skipped.
        if (!name || amount === null || amount < 0 || /내부거래|연결조정|제거/.test((at(productAt) || '') + name) || /^(합\s*계|계|소\s*계|총\s*계|내부거래|연결조정|조정)/.test(name.replace(/\s+/g, ''))) {
          if (/^(합\s*계|계|총\s*계)/.test((name || '').replace(/\s+/g, '')) && amount !== null) rows.total = amount;
          continue;
        }
        rows.push({ name, products: productAt >= 0 && shift <= productAt ? (at(productAt) || '') : '', amount, unit, share: shareAt >= 0 ? number(at(shareAt) ?? '') : null, computed: false });
      }
      // Several periods in one table repeat the names, and a share column must be 0–100: otherwise this is not the table we want.
      if (!rows.length || new Set(rows.map(r => r.name)).size !== rows.length) continue;
      if (rows.some(r => r.share !== null && (r.share < 0 || r.share > 100))) for (const r of rows) r.share = null;
      if (rows.every(r => r.share === null)) {
        const total = rows.total ?? rows.reduce((s, r) => s + r.amount, 0);
        if (total > 0) for (const r of rows) { r.share = Math.round(r.amount / total * 1000) / 10; r.computed = true; }
      }
      return rows;
    }
  }
  return null;
}

export function readBusiness(xml) {
  const parts = businessParts(xml);
  if (!parts) return null;
  return { overview: excerpt(parts.overview), products: excerpt(parts.products), segments: segmentRows([parts.products, parts.sales]) };
}
