import { Readable } from 'node:stream';
import ExcelJS from 'exceljs';
import csv from 'csv-parser';
import BRAND from '@/data/brand';
import { TEMPLATE_COLUMNS, MAX_UPLOAD_ROWS } from '@/data/listingTemplate';

// The bulk listing template as an Excel workbook, and reading an uploaded
// CSV or Excel file into rows.

const GREEN = 'FF1F4D3A';
const IVORY = 'FFF7F3EA';
const LAST_ROW = MAX_UPLOAD_ROWS + 1;

const colLetter = (n) => {
  let s = '';
  let x = n;
  while (x > 0) { const m = (x - 1) % 26; s = String.fromCharCode(65 + m) + s; x = Math.floor((x - 1) / 26); }
  return s;
};


export const buildTemplateWorkbook = async () => {
  const book = new ExcelJS.Workbook();
  book.creator = BRAND.name;
  book.created = new Date();

  // 1. Sites: one row per website.
  const sites = book.addWorksheet('Sites', { views: [{ state: 'frozen', ySplit: 1, xSplit: 1 }] });
  sites.columns = TEMPLATE_COLUMNS.map((c) => ({ header: c.key, key: c.key, width: c.key.startsWith('sample') ? 44 : 24 }));
  const head = sites.getRow(1);
  head.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  head.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GREEN } };
  head.height = 22;
  TEMPLATE_COLUMNS.forEach((c, i) => {
    sites.getCell(1, i + 1).note = `${c.label}${c.required ? ' (required)' : ''}: ${c.text}`;
  });
  const example = sites.addRow(Object.fromEntries(TEMPLATE_COLUMNS.map((c) => [c.key, c.example])));
  example.font = { italic: true, color: { argb: 'FF7A746A' } };

  const help = book.addWorksheet('How to fill it in');

  // Number check on the price column.
  const at = (key) => colLetter(TEMPLATE_COLUMNS.findIndex((c) => c.key === key) + 1);
  sites.dataValidations.add(`${at('price')}2:${at('price')}${LAST_ROW}`, {
    type: 'decimal', operator: 'between', allowBlank: true, formulae: [0, 100000], showErrorMessage: true, errorTitle: 'Check the price', error: 'A price in US dollars, numbers only.',
  });

  // 2. How to fill it in.
  help.columns = [{ header: 'Column', width: 24 }, { header: 'Name', width: 28 }, { header: 'Required', width: 10 }, { header: 'What to write', width: 80 }, { header: 'Example', width: 34 }];
  const hr = help.getRow(1);
  hr.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  hr.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GREEN } };
  TEMPLATE_COLUMNS.forEach((c) => help.addRow([c.key, c.label, c.required ? 'Yes' : '', c.text, c.example]));
  help.addRow([]);
  [
    'How it works',
    '1. Fill in one row per website on the Sites tab, from row 3 down. Row 2 is an example (example.com) and is skipped when you upload, so you can leave it.',
    '2. Only Website and Guest post price are required. Add up to 2 sample posts if you have them: buyers see them in the site list and on your site’s page. Everything else is filled in automatically: niche, language, country, DR, DA, PA, traffic size, spam score and domain age. Keep the first row (the column names) as it is.',
    `3. Upload the file in Add website → Bulk upload. Up to ${MAX_UPLOAD_ROWS} websites per file. Excel (.xlsx) or CSV both work.`,
    '4. Rows with a problem are listed with their row number and the reason. The other rows are added. Fix the listed rows and upload only those again.',
    '5. Every website is reviewed by our team before buyers see it. You can change the niche, country and other details later in My websites.',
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
