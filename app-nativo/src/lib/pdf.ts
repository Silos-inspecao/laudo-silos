/* Relatório de levantamento de campo em PDF: mesmo layout do app web (fonte/laudo-pdf.js). */
import { jsPDF } from 'jspdf';
import { File } from 'expo-file-system';
import { arquivoFoto } from './fotos';
import { LOGO_PDF } from './logoPdf';
import { fmtData, resumoSilo, tipoUnidDe, codDe, type FotoRef, type Insp, type Settings, type Silo } from './model';
import { ESTADOS, formaDe, normEst, pontosDoSilo, type Item, type Secao } from './roteiro';
import { urlFoto } from './supabase';

type RGB = [number, number, number];
export const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const clean = (s: unknown) => String(s ?? '').replace(/[–—−]/g, '-').replace(/[“”„]/g, '"').replace(/[‘’]/g, "'").replace(/…/g, '...').replace(/ /g, ' ').replace(/[^\x09\x0a\x0d\x20-\x7e\xa0-\xff]/g, '');
const pad = (n: number) => String(n).padStart(2, '0');

/** Foto em base64 com as medidas. Fotos que só estão na nuvem são baixadas e guardadas no celular. */
export async function fotoDados(ref: FotoRef): Promise<{ data: string; w: number; h: number } | null> {
  try {
    const f = arquivoFoto(ref.id);
    if (!f.exists) {
      if (!ref.aid || !ref.aid.startsWith('sb:')) return null;
      const r = await fetch(urlFoto(ref.aid)); if (!r.ok) return null;
      f.create(); f.write(new Uint8Array(await r.arrayBuffer()));
    }
    const data = 'data:image/jpeg;base64,' + (await new File(f.uri).base64());
    const p = new jsPDF().getImageProperties(data);
    return { data, w: p.width, h: p.height };
  } catch { return null; }
}

export function cabecalhoRodape(doc: jsPDF, L: number, RX: number, titulo: string, sub: string) {
  const BR: RGB = [22, 108, 71], GR: RGB = [95, 105, 100];
  const tot = doc.getNumberOfPages();
  for (let pg = 1; pg <= tot; pg++) {
    doc.setPage(pg); doc.setFillColor(...BR); doc.rect(0, 0, 210, 4, 'F');
    const k = Math.min(42 / LOGO_PDF.w, 14 / LOGO_PDF.h); doc.addImage(LOGO_PDF.data, 'PNG', L, 8, LOGO_PDF.w * k, LOGO_PDF.h * k, 'logo', 'FAST');
    doc.setFont('helvetica', 'italic'); doc.setFontSize(10); doc.setTextColor(...GR); doc.text(titulo, RX, 13, { align: 'right' });
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.text(clean(sub), RX, 17.5, { align: 'right' });
    doc.setDrawColor(...BR); doc.setLineWidth(0.5); doc.line(L, 24, RX, 24);
    doc.setDrawColor(200, 206, 202); doc.setLineWidth(0.3); doc.line(L, 283, RX, 283);
    doc.setFontSize(8); doc.text('Página ' + pg + ' de ' + tot, RX, 288, { align: 'right' });
  }
}

type Cel = { t: unknown; b?: boolean; col?: RGB };
type Seg = { t: string; b?: boolean; col?: RGB };

export async function gerarLaudoPDF(c: Insp, silos: Silo[], S: Settings, progresso?: (m: string) => void): Promise<Uint8Array> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const L = 20, W = 170, RX = 190, TOP = 32, BOT = 276;
  const BR: RGB = [22, 108, 71], GR: RGB = [95, 105, 100], INK: RGB = [25, 30, 28];
  const estC = (k: string) => hex((ESTADOS.find(e => e.k === normEst(k)) || { c: '#5f6964' }).c);
  const estT = (k: string) => (ESTADOS.find(e => e.k === normEst(k)) || { l: '' }).l || 'Não verificado';
  let y = TOP;
  const font = (sz: number, st?: string, col?: RGB) => { doc.setFont('helvetica', st || 'normal'); doc.setFontSize(sz); doc.setTextColor(...(col || INK)); };
  const lh = (sz: number) => sz * 0.3528 * 1.45;
  const newPage = () => { doc.addPage(); y = TOP; };
  const ensure = (h: number) => { if (y + h > BOT) newPage(); };

  type RichOpt = { size?: number; x?: number; w?: number; indent?: number; italic?: boolean; align?: 'center' | 'left'; col?: RGB; after?: number };
  function rich(segs: Seg[], o: RichOpt = {}) {
    const sz = o.size || 11, x0 = o.x || L, w = o.w || W, h = lh(sz), ind = o.indent ?? 0;
    type Wd = { t: string; b: boolean; col?: RGB; w: number };
    const words: Wd[] = []; segs.forEach(s => clean(s.t).split(/\s+/).filter(Boolean).forEach(t => words.push({ t, b: !!s.b, col: s.col, w: 0 })));
    const st = (wd: Wd) => (wd.b ? 'bold' : o.italic ? 'italic' : 'normal');
    doc.setFontSize(sz); doc.setFont('helvetica', 'normal'); const sp = doc.getTextWidth(' ');
    const lines: Wd[][] = []; let line: Wd[] = [], lw = 0, lim = w - ind;
    for (const wd of words) { doc.setFont('helvetica', st(wd)); wd.w = doc.getTextWidth(wd.t); if (line.length && lw + sp + wd.w > lim) { lines.push(line); line = []; lw = 0; lim = w; } lw += (line.length ? sp : 0) + wd.w; line.push(wd); }
    if (line.length) lines.push(line);
    lines.forEach((ln, i) => {
      ensure(h); const last = i === lines.length - 1, tw = ln.reduce((a, b) => a + b.w, 0), xs = x0 + (i ? 0 : ind), lw2 = w - (i ? 0 : ind);
      let x = o.align === 'center' ? x0 + (w - tw - sp * (ln.length - 1)) / 2 : xs, gap = sp;
      if (!last && !o.align && ln.length > 1) gap = (lw2 - tw) / (ln.length - 1);
      ln.forEach(wd => { font(sz, st(wd), wd.col || o.col); doc.text(wd.t, x, y + h * 0.75); x += wd.w + gap; });
      y += h;
    });
    y += o.after ?? 2.5;
  }
  const para = (t: string, o?: RichOpt) => String(t || '').split(/\n+/).map(s => s.trim()).filter(Boolean).forEach(p => rich([{ t: p }], { indent: 12, ...o }));
  function heading(t: string, sub?: boolean) {
    ensure(sub ? 22 : 26); y += sub ? 2 : 4;
    font(sub ? 11.5 : 13, 'bold', sub ? INK : BR);
    (doc.splitTextToSize(clean(t), W) as string[]).forEach(s => { doc.text(s, L, y + 4.5); y += lh(sub ? 11.5 : 13); });
    y += 2.5;
  }
  type Col = { h: string; w: number; al?: 'c' };
  function table(cols: Col[], rows: (string | Cel)[][], o: { size?: number } = {}) {
    const sz = o.size || 9.5, pd = 2, h = lh(sz) * 0.92;
    const head = () => { font(sz, 'bold', [255, 255, 255]); const hh = Math.max(...cols.map(cl => (doc.splitTextToSize(clean(cl.h), cl.w - 2 * pd) as string[]).length)) * h + 2 * pd; doc.setFillColor(...BR); doc.rect(L, y, W, hh, 'F'); let x = L; cols.forEach(cl => { (doc.splitTextToSize(clean(cl.h), cl.w - 2 * pd) as string[]).forEach((s, i) => doc.text(s, cl.al === 'c' ? x + cl.w / 2 : x + pd, y + pd + h * (i + 0.78), cl.al === 'c' ? { align: 'center' } : undefined)); x += cl.w; }); y += hh; };
    ensure(16); head();
    rows.forEach((r, ri) => {
      const cells = r.map((v, i) => { const cl: Cel = typeof v === 'object' && v ? v : { t: v }; font(sz, cl.b ? 'bold' : 'normal'); return { ...cl, ls: doc.splitTextToSize(clean(cl.t), cols[i].w - 2 * pd) as string[] }; });
      const rh = Math.max(...cells.map(cl => cl.ls.length)) * h + 2 * pd;
      if (y + rh > BOT) { newPage(); head(); }
      if (ri % 2) { doc.setFillColor(242, 245, 243); doc.rect(L, y, W, rh, 'F'); }
      let x = L; doc.setDrawColor(200, 206, 202); doc.setLineWidth(0.2);
      cells.forEach((cl, i) => { font(sz, cl.b ? 'bold' : 'normal', cl.col || INK); cl.ls.forEach((s, k) => doc.text(s, cols[i].al === 'c' ? x + cols[i].w / 2 : x + pd, y + pd + h * (k + 0.78), cols[i].al === 'c' ? { align: 'center' } : undefined)); doc.rect(x, y, cols[i].w, rh, 'S'); x += cols[i].w; });
      y += rh;
    });
    y += 5;
  }

  const quem = [c.inspetor, S.formacao].filter(Boolean).join(' - ');
  const unid = c.unidade || '';
  const fab = (s: Silo) => (s.fab === 'Outro' ? s.fabOutro || '' : s.fab);
  const nfotos = (s: Silo) => Object.values(s.pontos || {}).reduce((a, p) => a + ((p && p.fotos) || []).length, 0);
  let imgN = 0;
  async function fotos(list: FotoRef[], legenda: string) {
    for (const r of list) {
      ensure(135); const sy = y;
      const p = await fotoDados(r); if (!p) continue;
      const maxW = 150, maxH = 120, k = Math.min(maxW / p.w, maxH / p.h), dw = p.w * k, dh = p.h * k;
      doc.addImage(p.data, 'JPEG', L + (W - maxW) / 2 + (maxW - dw) / 2, y, dw, dh, undefined, 'FAST');
      const bw = Math.min(150, p.w * (120 / p.h));
      doc.setDrawColor(200, 206, 202); doc.setLineWidth(0.3); doc.rect(L + (W - bw) / 2 - 1, sy - 1, bw + 2, dh + 2);
      y = sy + dh + 2; imgN++;
      font(8.5, 'italic', GR); (doc.splitTextToSize(clean('Foto ' + pad(imgN) + ' - ' + (r.cap || legenda)), W) as string[]).forEach(t => { doc.text(t, L + W / 2, y + 3, { align: 'center' }); y += 3.8; });
      y += 6;
    }
  }

  /* capa e resumo */
  progresso?.('Montando o relatório…');
  y = TOP + 4;
  rich([{ t: 'RELATÓRIO DE LEVANTAMENTO DE CAMPO', b: true, col: BR }], { size: 18, align: 'center', after: 1 });
  rich([{ t: 'Inspeção visual de silos' }], { size: 12, align: 'center', col: GR, after: 8 });
  const box = (rows: [string, string][]) => { const sy = y; rows.forEach(([k, v]) => rich([{ t: k, b: true }, { t: v || '--' }], { size: 10.5, align: 'left', after: 1, x: L + 4, w: W - 8 })); doc.setDrawColor(...BR); doc.setLineWidth(0.5); doc.rect(L, sy - 3, W, y - sy + 4); y += 8; };
  const tipoU = tipoUnidDe(S, codDe(c.unidade)) || (silos[0] && silos[0].tipoUnid) || '';
  y += 3; box(([['Nº da inspeção:', c.num], ['Empresa:', S.empresa || ''], ['Regional:', c.regional], ['Unidade:', unid], ['Tipo da unidade:', tipoU], ['Data do levantamento:', fmtData(c.data)], ['Responsável pelo levantamento:', quem], ['E-mail:', c.email]] as [string, string][]).filter(r => r[1] || /Unidade:|Data|Respons/.test(r[0])));
  doc.setFillColor(255, 248, 225); doc.setDrawColor(176, 112, 0); doc.setLineWidth(0.3);
  { const t = doc.splitTextToSize(clean('Este documento reúne as informações e as fotos coletadas em campo pela equipe da unidade. Ele não é um laudo técnico e não traz parecer sobre a liberação ou o uso dos silos. A avaliação será feita pela equipe técnica responsável.'), W - 10) as string[]; font(9.5, 'normal', [90, 64, 0]); const h = t.length * lh(9.5) + 6; doc.rect(L, y, W, h, 'FD'); t.forEach((ln, k) => doc.text(ln, L + 5, y + 4.6 + k * lh(9.5))); y += h + 8; }
  heading('Silos levantados');
  table([{ h: 'TAG', w: 26, al: 'c' }, { h: 'Tipo', w: 26 }, { h: 'Formato', w: 44 }, { h: 'Pontos vistos', w: 20, al: 'c' }, { h: 'Não conforme', w: 20, al: 'c' }, { h: 'Atenção imediata', w: 18, al: 'c' }, { h: 'Fotos', w: 16, al: 'c' }],
    silos.map(s => { const n = resumoSilo(s); return [{ t: s.tag || s.nome || '-', b: true }, 'Silo pulmão', [s.modelo, formaDe(s)].filter((v, k, a) => v && a.indexOf(v) === k).join(' / ') || '-', n.feitos + ' de ' + pontosDoSilo(s).reduce((a, x) => a + x.itens.filter(i => !i.foto).length, 0), { t: String(n.pr), b: !!n.pr, col: n.pr ? estC('pr') : INK }, { t: String(n.ur), b: !!n.ur, col: n.ur ? estC('ur') : INK }, String(nfotos(s))]; }), { size: 9 });
  if (c.conclusao) { heading('Observações gerais'); para(c.conclusao); }

  for (const s of silos) {
    const nome = s.nome || 'Silo', Ps = pontosDoSilo(s);
    progresso?.('Montando ' + nome + '…');
    newPage();
    heading((s.tag || nome) + ' - Silo pulmão');
    heading('Ficha do silo', true);
    table([{ h: 'Dado', w: 60 }, { h: 'Informação', w: 110 }], ([['TAG', s.tag], ['Tipo', 'Silo pulmão'], ['Tipo da unidade', tipoU || s.tipoUnid], ['Modelo (cadastro)', s.modelo], ['Formato', formaDe(s)], ['Fabricante', fab(s)], ['Ano de fabricação', s.ano], ['Diâmetro', s.diametro && s.diametro + ' m'], ['Número de anéis', s.aneis], ['Altura do corpo', s.altura && s.altura + ' m'], ['Capacidade', s.capacidade && s.capacidade + ' t']] as [string, string | undefined][]).filter(r => r[1]).map(r => [{ t: r[0], b: true }, String(r[1])]));
    const vista = (s.pontos.vista && s.pontos.vista.fotos) || [];
    if (vista.length) { heading('Fotos gerais', true); await fotos(vista, 'Vista do silo'); }

    heading('Resumo dos pontos verificados', true);
    table([{ h: 'Local', w: 32 }, { h: 'Ponto', w: 58 }, { h: 'Situação', w: 28, al: 'c' }, { h: 'O que foi visto', w: 52 }],
      Ps.flatMap(sec => sec.itens.filter(it => !it.foto).map(it => { const p = s.pontos[it.id] || { s: '', d: '' }, k = normEst(p.s); const d = String(p.d || '').replace(/\s+/g, ' ').trim(); return [sec.sec, it.t, { t: estT(k), b: !!k, col: k ? estC(k) : GR }, d || '-']; })), { size: 8.5 });

    const det: { sec: Secao; it: Item; p: Silo['pontos'][string] }[] = [];
    Ps.forEach(sec => sec.itens.forEach(it => { if (it.foto) return; const p = s.pontos[it.id]; if (p && ((p.fotos || []).length || /^(pr|ur)$/.test(normEst(p.s)) || String(p.d || '').trim())) det.push({ sec, it, p }); }));
    const ord = (k: string) => ({ ur: 0, pr: 1 } as Record<string, number>)[normEst(k)] ?? 2; det.sort((a, b) => ord(a.p.s) - ord(b.p.s));
    if (det.length) {
      ensure(80); heading('Detalhes e fotos por ponto', true);
      for (const { sec, it, p } of det) {
        ensure((p.fotos || []).length ? 95 : 30);
        const k = normEst(p.s);
        rich([{ t: sec.sec + ' - ' + it.t, b: true }], { size: 11, after: 0.5 });
        rich([{ t: 'Situação marcada:', b: true }, { t: estT(k), b: true, col: k ? estC(k) : GR }], { size: 10, align: 'left', after: 0.8 });
        rich([{ t: 'O que foi visto:', b: true }, { t: String(p.d || '').trim() || 'Sem descrição.' }], { size: 10, after: 2 });
        if ((p.fotos || []).length) await fotos(p.fotos, it.t);
        doc.setDrawColor(215, 220, 216); doc.setLineWidth(0.2); doc.line(L, y, RX, y); y += 4;
      }
    }
    if (s.conclusao) { heading('Outras observações', true); para(String(s.conclusao), { indent: 0 }); }
  }

  progresso?.('Finalizando…');
  cabecalhoRodape(doc, L, RX, 'Relatório de Levantamento de Campo', [c.num, unid, fmtData(c.data)].filter(Boolean).join(' - '));
  return new Uint8Array(doc.output('arraybuffer'));
}

export const nomePdfInsp = (i: Insp) => ((i.num || 'Inspecao') + ' ' + ((i.silos || [])[0] ? i.silos[0].tag : '') + ' ' + (i.unidade || '')).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim() + '.pdf';
