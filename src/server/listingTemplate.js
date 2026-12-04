import { Readable } from 'node:stream';
import ExcelJS from 'exceljs';
import csv from 'csv-parser';
import BRAND from '@/data/brand';
import { TEMPLATE_COLUMNS, MAX_UPLOAD_ROWS } from '@/data/listingTemplate';

// The bulk listing template as an Excel workbook (built from the live niche
// and country lists), and reading an uploaded CSV or Excel file into rows.

const GREEN = 'FF1F4D3A';
const IVORY = 'FFF7F3EA';
const LAST_ROW = MAX_UPLOAD_ROWS + 1;

const colLetter = (n) => {
  let s = '';
  let x = n;
  while (x > 0) { const m = (x - 1) % 26; s = String.fromCharCode(65 + m) + s; x = Math.floor((x - 1) / 26); }
  return s;
};

const langPairs = (languages) => (languages || []).map((l) => (Array.isArray(l) ? { code: l[0], name: l[1] } : l));

export const buildTemplateWorkbook = async (taxonomy) => {
  const book = new ExcelJS.Workbook();
  book.creator = BRAND.name;
  book.created = new Date();

  // 1. Sites: one row per website.
  const sites = book.addWorksheet('Sites', { views: [{ state: 'frozen', ySplit: 1, xSplit: 1 }] });
  sites.columns = TEMPLATE_COLUMNS.map((c) => ({ header: c.key, key: c.key, width: Math.max(14, Math.min(34, c.label.length + 6)) }));
  const head = sites.getRow(1);
  head.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  head.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GREEN } };
  head.height = 22;
  TEMPLATE_COLUMNS.forEach((c, i) => {
    sites.getCell(1, i + 1).note = `${c.label}${c.required ? ' (required)' : ''}: ${c.text}`;
  });
  const example = sites.addRow(Object.fromEntries(TEMPLATE_COLUMNS.map((c) => [c.key, c.example])));
  example.font = { italic: true, color: { argb: 'FF7A746A' } };

  // Tabs in this order: Sites, How to fill it in, then the lists.
  const help = book.addWorksheet('How to fill it in');
  // 2. Lists used by the dropdowns (and to look things up).
  const niches = book.addWorksheet('Niches');
  niches.columns = [{ header: 'Niche (copy this name)', width: 36 }, { header: 'Part of', width: 30 }];
  (taxonomy.niches || []).forEach((n) => {
    niches.addRow([n.name, '']);
    (n.children || []).forEach((ch) => niches.addRow([ch.name, n.name]));
  });
  const countries = book.addWorksheet('Countries');
  countries.columns = [{ header: 'Code', width: 8 }, { header: 'Country', width: 32 }];
  (taxonomy.countries || []).forEach((c) => countries.addRow([c.code, c.name]));
  const languages = book.addWorksheet('Languages');
  languages.columns = [{ header: 'Code', width: 8 }, { header: 'Language', width: 24 }];
  langPairs(taxonomy.languages).forEach((l) => languages.addRow([l.code, l.name]));
  [niches, countries, languages].forEach((ws) => {
    const r = ws.getRow(1);
    r.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    r.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GREEN } };
  });

  // Dropdowns and number checks on the Sites tab.
  const at = (key) => colLetter(TEMPLATE_COLUMNS.findIndex((c) => c.key === key) + 1);
  const range = (key) => `${at(key)}2:${at(key)}${LAST_ROW}`;
  const list = (key, formula, prompt) => sites.dataValidations.add(range(key), {
    type: 'list', allowBlank: true, formulae: [formula], showErrorMessage: true, errorTitle: 'Not in the list', error: prompt,
  });
  TEMPLATE_COLUMNS.filter((c) => c.yesNo).forEach((c) => list(c.key, '"yes,no"', 'Choose yes or no.'));
  TEMPLATE_COLUMNS.filter((c) => c.options).forEach((c) => list(c.key, `"${c.options.join(',')}"`, `Choose one of: ${c.options.join(', ')}.`));
  if (countries.rowCount > 1) list('country', `Countries!$A$2:$A$${countries.rowCount}`, 'Use a 2-letter code from the Countries tab.');
  if (languages.rowCount > 1) list('language', `Languages!$A$2:$A$${languages.rowCount}`, 'Use a code from the Languages tab.');
  const whole = (key, min, max, msg) => sites.dataValidations.add(range(key), {
    type: 'whole', operator: 'between', allowBlank: true, formulae: [min, max], showErrorMessage: true, errorTitle: 'Check the number', error: msg,
  });
  const decimal = (key, msg) => sites.dataValidations.add(range(key), {
    type: 'decimal', operator: 'between', allowBlank: true, formulae: [0, 100000], showErrorMessage: true, errorTitle: 'Check the price', error: msg,
  });
  ['dr', 'da', 'pa', 'as'].forEach((k) => whole(k, 0, 100, 'A whole number from 0 to 100.'));
  whole('links_per_post', 1, 5, 'A whole number from 1 to 5.');
  whole('turnaround_days', 0, 60, 'A whole number of days from 0 to 60.');
  ['ahrefs_traffic', 'keywords', 'semrush_traffic', 'backlinks'].forEach((k) => whole(k, 0, 2000000000, 'A whole number, no commas.'));
  ['price', 'link_insertion_price', 'crypto_extra_price', 'pharmacy_extra_price'].forEach((k) => decimal(k, 'A price in US dollars, numbers only.'));

  // 3. How to fill it in.
  help.columns = [{ header: 'Column', width: 24 }, { header: 'Name', width: 28 }, { header: 'Required', width: 10 }, { header: 'What to write', width: 80 }, { header: 'Example', width: 34 }];
  const hr = help.getRow(1);
  hr.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  hr.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GREEN } };
  TEMPLATE_COLUMNS.forEach((c) => help.addRow([c.key, c.label, c.required ? 'Yes' : '', c.text, c.example]));
  help.addRow([]);
  [
    'How it works',
    '1. Fill in one row per website on the Sites tab, from row 3 down. Row 2 is an example (example.com) and is skipped when you upload, so you can leave it.',
    '2. Only Website and Guest post price are required. Leave the rest empty and we fill in what we can for free: niche, language, country, DR (Ahrefs), traffic size, referring domains, spam score and domain age. Keep the first row (the column names) as it is.',
    `3. Upload the file in Add website → Bulk upload. Up to ${MAX_UPLOAD_ROWS} websites per file. Excel (.xlsx) or CSV both work.`,
    '4. Rows with a problem are listed with their row number and the reason. The other rows are added. Fix the listed rows and upload only those again.',
    '5. Every website is reviewed by our team before buyers see it. We check DR, DA, traffic and the other numbers ourselves.',
    'Gambling, betting and CBD sites can’t be listed, because our payment provider doesn’t support them.',
  ].forEach((t, i) => {
    const r = help.addRow([t]);
    help.mergeCells(r.number, 1, r.number, 5);
    r.font = i === 0 ? { bold: true, size: 12 } : {};
    r.alignment = { wrapText: true, vertical: 'top' };
  });
  help.eachRow((r, n) => { if (n > 1) r.alignment = { wrapText: true, vertical: 'top' }; });

  book.worksheets.forEach((ws) => { ws.properties.tabColor = { argb: ws.name === 'Sites' ? GREEN : IVORY }; });
  return book;
};

// ---------- reading an upload ----------

const cellText = (v) => {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (typeof v === 'object') {
    if (Array.isArray(v.richText)) return v.richText.map((t) => t.text).join('');
    if (v.text !== undefined) return String(v.text); // hyperlink cell
    if (v.result !== undefined) return cellText(v.result); // formula cell
    if (v.error) return '';
    return '';
  }
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  return String(v);
};

const readXlsx = async (buffer) => {
  const book = new ExcelJS.Workbook();
  await book.xlsx.load(buffer);
  const ws = book.getWorksheet('Sites') || book.worksheets[0];
  if (!ws) return [];
  const headers = [];
  ws.getRow(1).eachCell({ includeEmpty: true }, (cell, col) => { headers[col] = cellText(cell.value).trim().toLowerCase(); });
  const rows = [];
  for (let r = 2; r <= ws.rowCount; r += 1) {
    const row = ws.getRow(r);
    const obj = {};
    let any = false;
    headers.forEach((h, col) => {
      if (!h) return;
      const text = cellText(row.getCell(col).value).trim();
      if (text) any = true;
      obj[h] = text;
    });
    obj.__row = r;
    if (any) rows.push(obj);
    if (rows.length > MAX_UPLOAD_ROWS + 1) break;
  }
  return rows;
};

const readCsv = async (buffer) => {
  const rows = [];
  await new Promise((resolve, reject) => {
    Readable.from(buffer)
      .pipe(csv({ mapHeaders: ({ header }) => header.replace(/^﻿/, '').trim().toLowerCase() }))
      .on('data', (row) => rows.push(row))
      .on('end', resolve)
      .on('error', reject);
  });
  // Row numbers as the seller sees them (row 1 = the column names).
  return rows
    .map((row, i) => ({ ...row, __row: i + 2 }))
    .filter((row) => Object.entries(row).some(([k, v]) => k !== '__row' && String(v || '').trim()));
};

// An .xlsx file starts with the zip signature "PK".
export const isXlsx = (buffer, name = '') => /\.xlsx$/i.test(name) || (buffer[0] === 0x50 && buffer[1] === 0x4b);

export const readUploadRows = (buffer, name) => (isXlsx(buffer, name) ? readXlsx(buffer) : readCsv(buffer));
