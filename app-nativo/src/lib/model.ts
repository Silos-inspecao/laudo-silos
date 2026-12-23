/* Modelo de dados: o mesmo JSON do app web, para os dois apps lerem e gravarem os mesmos registros. */
import { normEst, pontosDoSilo, formaDe, PARECER } from './roteiro';

export type FotoRef = { id: string; aid?: string; cap?: string };
export type Ponto = { s: string; d: string; fotos: FotoRef[]; serv?: string; qtd?: string; unid?: string };
export type Silo = {
  id: string; nome: string; tipo: string; forma: string; topo?: string; secao?: string;
  diametro: string; aneis: string; altura: string; capacidade: string; produto?: string;
  fab: string; fabOutro?: string; modelo?: string; tipoUnid?: string; ano?: string;
  tagPre: string; tagNum: string; tag: string; tagFixa?: boolean; cadId?: string;
  pontos: Record<string, Ponto>; conclusao?: string; parecer?: string; parecerTxt?: string; parecerPor?: string; parecerEm?: string; anelLim?: string;
  [k: string]: unknown;
};
export type Insp = {
  id: string; kind: 'insp2'; created: number; updated: number; num: string; autor: string;
  status: 'aberta' | 'finalizada'; regional: string; unidade: string; unidOutra?: boolean; data: string;
  inspetor: string; email: string; silos: Silo[]; conclusao: string; finalizadoEm?: string;
  deleted?: boolean; origem?: string;
  [k: string]: unknown;
};
export type SiloCad = {
  id: string; cod: string; ord?: number; tag?: string; tipo?: string; modelo?: string; forma?: string;
  cap?: string; fab?: string; fabOutro?: string; ano?: string; reforma?: string; diam?: string; aneis?: string;
  altura?: string; tipoUnid?: string; vist?: string; base?: string; fundo?: string; mov?: string;
  [k: string]: unknown;
};
export type Unidade = { id: string; cod: string; nome: string; reg?: string };
export type Usuario = { id: string; email: string; nome?: string; papel: 'admin' | 'usuario'; senha?: string; trocar?: boolean; ativo?: boolean; unids?: string[] };
export type Settings = {
  empresa?: string; updated: number; usuarios?: Usuario[]; unidades?: Unidade[]; silosCad?: SiloCad[];
  seq?: Record<string, number>; regional?: string; [k: string]: unknown;
};

const pad = (n: number) => String(n).padStart(2, '0');
export const uid = (p: string) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const clone = <T,>(o: T): T => JSON.parse(JSON.stringify(o)) as T;
export const hojeISO = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
export const fmtData = (iso?: string) => { if (!iso) return ''; const [y, m, d] = iso.split('-'); return d + '/' + m + '/' + y; };
export const codDe = (u?: string) => (String(u || '').match(/^\s*(\d+)/) || [])[1] || '';
export const unNome = (u: Unidade) => (u.cod ? u.cod + ' - ' : '') + u.nome;
export const EMAIL_OK = (v?: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim());

export const ehVist = (c?: SiloCad | null) => /^\s*(sim|ok|s)\s*$/i.test(String((c && c.vist) || ''));
export const ehDoCad = (S: Settings, i: Insp, sl: Silo | null, c: SiloCad) =>
  !!sl && (sl.cadId === c.id || (codDe(i.unidade) === c.cod && !!c.tag && sl.tag === c.tag && (!!sl.tagFixa || !(S.silosCad || []).some(x => x.id === sl.cadId))));
export const cadDesc = (c: SiloCad) => [c.modelo || formaDe(c), c.cap ? c.cap + ' t' : '', c.fab === 'Outro' ? c.fabOutro : c.fab, c.ano ? 'fab. ' + c.ano : ''].filter(Boolean).join(' · ');

/* ---------- permissões ---------- */
export const isAdm = (me: Usuario | null) => !!(me && me.papel === 'admin');
const unidsME = (me: Usuario | null) => (!isAdm(me) && me && Array.isArray(me.unids) && me.unids.length ? me.unids.map(String) : null);
export const podeUni = (me: Usuario | null, cod: string) => { const l = unidsME(me); return !l || l.includes(String(cod)); };
export const podeVer = (me: Usuario | null, i: Insp) => isAdm(me) || (unidsME(me) ? podeUni(me, codDe(i.unidade)) : (!i.autor || i.autor === (me && me.email)));

/* ---------- criação ---------- */
export const novoSilo = (): Silo => ({ id: uid('s'), nome: 'SIP-0001', tipo: 'Silo pulmão', forma: '', topo: 'Telhado cônico', secao: 'Circular', diametro: '', aneis: '', altura: '', capacidade: '', produto: '', fab: '', tagPre: 'SIP', tagNum: '0001', tag: 'SIP-0001', pontos: {}, conclusao: '', parecer: '', anelLim: '' });
export function siloDoCad(c: SiloCad): Silo {
  const n = novoSilo();
  Object.assign(n, { cadId: c.id, tipo: 'Silo pulmão', forma: formaDe(c), capacidade: c.cap || '', fab: c.fab || '', fabOutro: c.fabOutro || '', modelo: c.modelo || '', tipoUnid: c.tipoUnid || '', ano: c.ano || '', diametro: c.diam || '', aneis: c.aneis || '', altura: c.altura || '' });
  const m = String(c.tag || '').match(/^SIP-?(\d{1,4})$/i);
  n.tagPre = 'SIP'; n.tagNum = m ? m[1].padStart(4, '0') : '0001'; n.tag = 'SIP-' + n.tagNum; n.nome = n.tag; n.tagFixa = !!m;
  return n;
}
export function novaInsp(S: Settings, me: Usuario | null, c: SiloCad): Insp {
  const un = (S.unidades || []).find(u => u.cod === c.cod);
  return {
    id: uid('i'), kind: 'insp2', created: Date.now(), updated: Date.now(), num: '', autor: me ? me.email : '', status: 'aberta',
    regional: (un && un.reg) || S.regional || '', unidade: un ? unNome(un) : c.cod, data: hojeISO(),
    inspetor: (me && me.nome) || String(S.inspetor || ''), email: (me && me.email) || '', silos: [siloDoCad(c)], conclusao: '',
  };
}
export const ponto = (s: Silo, id: string): Ponto => (s.pontos[id] = Object.assign({ s: '', d: '', fotos: [], serv: '', qtd: '', unid: '' }, s.pontos[id]));

/* ---------- situação ---------- */
export const nPontos = (s: Silo) => pontosDoSilo(s).reduce((a, x) => a + x.itens.filter(i => !i.foto).length, 0);
export function resumoSilo(s: Silo) {
  const n = { ok: 0, pr: 0, ur: 0, na: 0, feitos: 0 } as Record<string, number>;
  pontosDoSilo(s).forEach(sec => sec.itens.forEach(it => { const p = s.pontos[it.id], k = p && normEst(p.s); if (!it.foto && k && n[k] !== undefined) { n[k]++; n.feitos++; } }));
  return n;
}
export const nFotos = (s: Silo) => Object.values(s.pontos).reduce((a, p) => a + (p.fotos || []).length, 0);
export function situacao(s: Silo) { const n = resumoSilo(s), t = nPontos(s); return !n.feitos ? { t: 'Não iniciado', c: '#607d8b' } : n.feitos < t ? { t: 'Em andamento', c: '#b87800' } : { t: 'Levantamento completo', c: '#1b7a43' }; }
export const semSit = (s: Silo) => pontosDoSilo(s).flatMap(sec => sec.itens.filter(it => !it.foto && !normEst((s.pontos[it.id] || {}).s)).map(it => ({ sec: sec.sec, it })));
export const semEvid = (s: Silo) => pontosDoSilo(s).flatMap(sec => sec.itens.filter(it => { const p = s.pontos[it.id] || ({} as Ponto); return !it.foto && ['pr', 'ur'].includes(normEst(p.s)) && !(p.fotos || []).length && !String(p.d || '').trim(); }).map(it => ({ sec: sec.sec, it })));
export function faltando(i: Insp) {
  const f: string[] = [];
  if (!i.unidade) f.push('unidade'); if (!i.data) f.push('data'); if (!String(i.inspetor || '').trim()) f.push('nome completo'); if (!EMAIL_OK(i.email)) f.push('e-mail válido'); if (!(i.silos || []).length) f.push('silo');
  (i.silos || []).forEach(sl => { if (!sl.tag) f.push('TAG do silo'); if (!sl.forma) f.push('formato do silo (' + (sl.tag || 'silo') + ')'); if (sl.fab === 'Outro' && !String(sl.fabOutro || '').trim()) f.push('nome do fabricante'); });
  return f;
}
export const stInsp = (i: Insp): Info => (i.status !== 'finalizada' ? { k: 'and', t: 'Em andamento', c: COR.pam } : { k: 'con', t: 'Concluído', c: COR.pok });
export const COR = { p1: '#b71c1c', p2: '#d35400', p4: '#607d8b', pam: '#b87800', pok: '#1b7a43', pvis: '#00796b' };
export type Info = { k: string; t: string; c: string };
export function anInfo(i: Insp | null, sl: Silo | null): Info {
  if (!i || i.status !== 'finalizada') return { k: '', t: '—', c: COR.p4 };
  const o = PARECER.find(x => x.k === (sl && sl.parecer));
  if (o) return { k: o.k, t: o.t, c: o.k === 'lib' ? COR.pok : o.k === 'parc' ? COR.pam : COR.p1 };
  return sl && sl.parecerTxt ? { k: 'em', t: 'Análise em andamento', c: COR.pam } : { k: 'pend', t: 'Análise pendente', c: COR.p2 };
}
export const dataConc = (i: Insp | null) => (i && i.status === 'finalizada' ? i.finalizadoEm || i.data || '' : '');
export const tipoSig = (c: SiloCad | null | undefined) => { const t = String((c && c.tipoUnid) || ''); return /transb/i.test(t) ? 'TRB' : /armaz/i.test(t) ? 'ARM' : ''; };
export const tipoUnidDe = (S: Settings, cod: string) => { const c = (S.silosCad || []).find(x => x.cod === String(cod) && x.tipoUnid); return c ? String(c.tipoUnid) : ''; };
export const unDoCod = (S: Settings, cod: string) => { const u = (S.unidades || []).find(x => x.cod === String(cod)); return u ? unNome(u) : String(cod); };
export const regDe = (S: Settings, cod: string) => { const u = (S.unidades || []).find(x => x.cod === String(cod)); return u ? u.reg || '' : ''; };
const REG0 = ['Regional I', 'Regional II', 'Regional III', 'Regional IV', 'Regional V', 'Regional VI'];
const regOrd = (x: string) => ({ I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10 } as Record<string, number>)[String(x).split(' ').pop() || ''] || 99;
export const REGS = (S: Settings) => [...new Set(REG0.concat((S.unidades || []).map(u => u.reg || '').filter(Boolean)))].sort((a, b) => regOrd(a) - regOrd(b) || a.localeCompare(b));
export const fabTxt = (c: { fab?: string; fabOutro?: string }) => (c.fab === 'Outro' ? c.fabOutro || 'Outro' : c.fab || '');
export const cadIdDe = (x: SiloCad) => 'sc-' + x.cod + '-' + (x.tag || x.ord);
export const MODELOS = ['Plano', 'Elevado metálico', 'Elevado concreto', 'Melita'];
export const formaDoModelo = (m: string) => (/melita/i.test(m) ? 'Melita' : /elevado/i.test(m) ? 'Elevado' : /plano/i.test(m) ? 'Plano' : '');
export const allRefs = (i: Insp) => (i.silos || []).flatMap(s => Object.values(s.pontos || {}).flatMap(p => p.fotos || []));

/* o que a unidade preencher na ficha completa o cadastro de silos (só campos preenchidos) */
const CAD_DA_FICHA: [keyof SiloCad, keyof Silo][] = [['forma', 'forma'], ['cap', 'capacidade'], ['fab', 'fab'], ['fabOutro', 'fabOutro'], ['diam', 'diametro'], ['aneis', 'aneis'], ['altura', 'altura']];
export function cadDoSilo(c: SiloCad, sl: Silo) {
  let m = false;
  CAD_DA_FICHA.forEach(([kc, ks]) => { const v = String(sl[ks] == null ? '' : sl[ks]).trim(); if (v && String(c[kc] || '') !== v) { (c as Record<string, unknown>)[kc as string] = v; m = true; } });
  return m;
}
/** Ao finalizar: grava a ficha do silo no cadastro (cria o silo no cadastro se ainda não existir). */
export function syncCad(S: Settings, i: Insp) {
  const cod = codDe(i.unidade); S.silosCad = S.silosCad || [];
  let m = false;
  (i.silos || []).forEach(sl => {
    let c = sl.cadId ? S.silosCad!.find(x => x.id === sl.cadId) : undefined;
    if (!c) { c = { id: uid('sc'), cod, ord: S.silosCad!.filter(x => x.cod === cod).length + 1, modelo: '' }; S.silosCad!.push(c); sl.cadId = c.id; m = true; }
    if (cadDoSilo(c, sl)) m = true;
  });
  return m;
}

/* ---------- prioridade (igual ao app web) ---------- */
export const anoRef = (c: SiloCad) => { const r = parseInt(String(c.reforma)), a = parseInt(String(c.ano)), y = new Date().getFullYear(); return r && r <= y ? r : a; };
const pesoForma = (c: SiloCad) => { const f = formaDe(c); if (f !== 'Elevado') return 15; return /concreto/i.test(String(c.modelo || '')) ? 30 : 45; };
export const PRI_COR: Record<number, string> = { 1: '#b71c1c', 2: '#d35400', 3: '#b87800', 4: '#2e7d9a', 5: '#1b7a43' };
export type Prio = { n: number; k: number; t: string; cor: string; idade: number | null; rk: number };
export function prioridades(cad: SiloCad[]): Map<string, Prio> {
  const anos = cad.map(anoRef).filter(Boolean), min = anos.length ? Math.min(...anos) : 0, max = anos.length ? Math.max(...anos) : 0;
  const pts = (c: SiloCad) => { const a = anoRef(c), pi = a ? 40 * (max - a) / Math.max(1, max - min) : 20; return Math.round(pesoForma(c) + pi + (ehVist(c) ? 0 : 15)); };
  const capN = (c: SiloCad) => { let t = String(c.cap == null ? '' : c.cap).trim(); t = /,/.test(t) ? t.replace(/\./g, '').replace(',', '.') : t; return t !== '' && isFinite(+t) ? +t : -1; };
  const l = cad.map(c => ({ c, n: pts(c), cap: capN(c) })).sort((a, b) => b.n - a.n || b.cap - a.cap || (parseInt(a.c.cod) || 0) - (parseInt(b.c.cod) || 0) || String(a.c.tag).localeCompare(String(b.c.tag)));
  const out = new Map<string, Prio>();
  const y = new Date().getFullYear();
  l.forEach((x, k) => { const f = Math.min(5, Math.ceil((k + 1) * 5 / l.length)), a = anoRef(x.c); out.set(x.c.id, { n: x.n, k: f, t: 'P' + f, cor: PRI_COR[f], idade: a ? y - a : null, rk: k + 1 }); });
  return out;
}
