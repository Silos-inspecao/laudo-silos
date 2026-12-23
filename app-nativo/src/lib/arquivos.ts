/* Arquivos gerados pelo app (Excel, backup, PDF): grava no celular e abre o menu de compartilhar. */
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate';

export const hojeArq = () => new Date().toISOString().slice(0, 10);
export const nomeLimpo = (t: string) => String(t || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();

/** zip sem compressão (como o app web) */
export function zip(files: Record<string, string | Uint8Array>): Uint8Array {
  const z: Record<string, [Uint8Array, { level: 0 }]> = {};
  Object.entries(files).forEach(([k, v]) => { z[k] = [typeof v === 'string' ? strToU8(v) : v, { level: 0 }]; });
  return zipSync(z);
}
/** lê um arquivo de dentro de um .zip, pelo nome (em qualquer pasta) */
export function lerDoZip(bytes: Uint8Array, nome: string): string | null {
  const z = unzipSync(bytes, { filter: f => f.name.split('/').pop() === nome });
  const k = Object.keys(z)[0];
  return k ? strFromU8(z[k]) : null;
}

const MIME: Record<string, string> = {
  pdf: 'application/pdf', zip: 'application/zip', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};
/** Grava o arquivo na pasta do app e abre o compartilhar (WhatsApp, e-mail, Drive, abrir com…). */
export async function salvarECompartilhar(nome: string, dados: Uint8Array) {
  const f = new File(Paths.cache, nome);
  if (f.exists) f.delete();
  f.create(); f.write(dados);
  const ext = nome.split('.').pop() || '';
  if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(f.uri, { mimeType: MIME[ext], dialogTitle: nome });
  return f.uri;
}

/** gerador mínimo de .xlsx, igual ao do app web */
export function xlsx(nomeAba: string, rows: (string | number)[][]): Uint8Array {
  const X = (v: unknown) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
  const col = (i: number) => { let s = ''; i++; while (i) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
  const larg = rows[0].map((_, j) => Math.min(40, Math.max(8, ...rows.map(r => String(r[j] == null ? '' : r[j]).length + 2))));
  const sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' + larg.map((w, j) => '<col min="' + (j + 1) + '" max="' + (j + 1) + '" width="' + w + '" customWidth="1"/>').join('') + '</cols><sheetData>' +
    rows.map((r, i) => '<row r="' + (i + 1) + '">' + r.map((v, j) => { const ref = col(j) + (i + 1), st = i === 0 ? ' s="1"' : ''; if (v === '' || v == null) return i === 0 ? '<c r="' + ref + '"' + st + '/>' : ''; return typeof v === 'number' ? '<c r="' + ref + '"' + st + '><v>' + v + '</v></c>' : '<c r="' + ref + '" t="inlineStr"' + st + '><is><t xml:space="preserve">' + X(v) + '</t></is></c>'; }).join('') + '</row>').join('') +
    '</sheetData><autoFilter ref="A1:' + col(rows[0].length - 1) + rows.length + '"/></worksheet>';
  return zip({
    '[Content_Types].xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
    '_rels/.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets><sheet name="' + X(nomeAba).slice(0, 31) + '" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    'xl/worksheets/sheet1.xml': sheet,
    'xl/styles.xml': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF1B5E20"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
  });
}
