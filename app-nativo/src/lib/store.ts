/* Estado do app e sincronização com o Supabase (mesma lógica do app web). */
import { useSyncExternalStore } from 'react';
import * as Crypto from 'expo-crypto';
import * as Network from 'expo-network';
import { local } from './db';
import { MODO_TESTE, RESET_EPOCH, SENHA0 } from './config';
import { apagarFoto, arquivoFoto } from './fotos';
import { allRefs, clone, novaInsp, syncCad, type Insp, type Settings, type SiloCad, type Usuario } from './model';
import { enviarFoto, gravarDoc, lerDocs, proximoNumero, SbErro, verificarCodigo } from './supabase';

type Estado = {
  pronto: boolean; codigo: string; S: Settings; me: Usuario | null; insps: Record<string, Insp>;
  online: boolean; enviando: number; sincronizando: boolean; ultimaSync: number;
};
let E: Estado = { pronto: false, codigo: '', S: { updated: 0 }, me: null, insps: {}, online: true, enviando: 0, sincronizando: false, ultimaSync: 0 };
const ouvintes = new Set<() => void>();
function set(p: Partial<Estado>) { E = { ...E, ...p }; ouvintes.forEach(f => f()); }
const assinar = (f: () => void) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; };
export function useApp<T>(sel: (e: Estado) => T): T { return useSyncExternalStore(assinar, () => sel(E)); }
export const estado = () => E;

/* campos do registro 'settings2' que são de cada aparelho e não sobem */
const SB_LOCAL = ['inspetor', 'formacao', 'regional'];
let desde = 0, primeiro = true;
let pendentes = new Set<string>();
let senhasLocais: Record<string, string> = {};

const salvarPendentes = () => local.set('pendentes', [...pendentes]);
function contarEnvio() {
  const nFotos = MODO_TESTE ? 0 : Object.values(E.insps).reduce((a, i) => a + (i.silos || []).reduce((b, s) => b + Object.values(s.pontos || {}).reduce((c, p) => c + (p.fotos || []).filter(r => !r.aid).length, 0), 0), 0);
  set({ enviando: pendentes.size + nFotos });
}

/* ---------- início ---------- */
let iniciado = false;
export async function iniciarApp() {
  if (iniciado) return; iniciado = true;
  const [S, codigo, sessao, d, pend, sl] = await Promise.all([
    local.get<Settings>('settings', { updated: 0 }), local.get('sbcod', ''), local.get('sessao', ''), local.get('sbDesde', 0), local.get<string[]>('pendentes', []), local.get<Record<string, string>>('senhasLocais', {}),
  ]);
  desde = d; primeiro = !d; pendentes = new Set(pend); senhasLocais = sl;
  const insps: Record<string, Insp> = {};
  (await local.todas()).forEach(i => { insps[i.id] = i; });
  const me = sessao ? (S.usuarios || []).find(u => u.email === sessao && u.ativo !== false) || null : null;
  const net = await Network.getNetworkStateAsync().catch(() => null);
  set({ pronto: true, S, codigo, me, insps, online: net ? net.isInternetReachable !== false && !!net.isConnected : true });
  contarEnvio();
  Network.addNetworkStateListener(n => { const on = n.isInternetReachable !== false && !!n.isConnected; const voltou = on && !E.online; set({ online: on }); if (voltou) void ciclo(); });
  if (codigo) void ciclo();
  setInterval(() => { if (E.codigo && E.online) void ciclo(); }, 30000);
}

/* ---------- acesso ---------- */
export async function entrarCodigo(c: string): Promise<string | null> {
  let ok: boolean | null = null;
  try { ok = await verificarCodigo(c); } catch { ok = null; }
  if (ok === null) return 'Sem conexão com o banco. No primeiro acesso o celular precisa de internet.';
  if (!ok) return 'Código de acesso incorreto.';
  await local.set('sbcod', c); set({ codigo: c });
  try { await baixar(); } catch { await local.set('sbcod', ''); set({ codigo: '' }); return 'Não foi possível baixar os dados. Confira a internet e tente de novo.'; }
  return null;
}
const hashPw = (pw: string) => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, 'silos:' + pw);
async function senhaOk(u: Usuario, pw: string) {
  const h = senhasLocais[u.email] || u.senha;
  return h ? (await hashPw(pw)) === h : pw === SENHA0;
}
export const precisaTrocarSenha = (u: Usuario) => !senhasLocais[u.email] && (!!u.trocar || !u.senha);
export async function login(email: string, pw: string): Promise<string | null> {
  const em = email.trim().toLowerCase(), u = (E.S.usuarios || []).find(x => x.email.toLowerCase() === em);
  if (!u || !(await senhaOk(u, pw))) return 'E-mail ou senha incorretos.';
  if (u.ativo === false) return 'Seu acesso está desativado. Fale com o administrador.';
  await local.set('sessao', u.email); set({ me: u });
  return null;
}
export async function trocarSenha(pw: string) {
  const me = E.me; if (!me) return;
  const h = await hashPw(pw);
  if (MODO_TESTE) { senhasLocais = { ...senhasLocais, [me.email]: h }; await local.set('senhasLocais', senhasLocais); set({ me: { ...me } }); return; }
  const S = clone(E.S), u = (S.usuarios || []).find(x => x.email === me.email);
  if (u) { u.senha = h; u.trocar = false; }
  await salvarSettings(S); set({ me: u || me });
}
export async function sair() { await local.set('sessao', ''); set({ me: null }); }

/* ---------- settings ---------- */
async function salvarSettings(S: Settings) {
  S.updated = Date.now(); set({ S }); await local.set('settings', S);
  if (MODO_TESTE) return;
  pendentes.add('settings2'); void salvarPendentes(); agendarEnvio(); contarEnvio();
}

/** Muda os cadastros (silos, unidades, usuários, empresa) e grava. */
export async function mudarCadastro(fn: (S: Settings) => void) {
  const S = clone(E.S); fn(S); await salvarSettings(S);
  if (E.me) { const me = (S.usuarios || []).find(u => u.id === E.me!.id); if (me) { set({ me }); if (me.email !== E.me.email) await local.set('sessao', me.email); } }
}
/** Campos de cada aparelho (nome e cargo padrão): ficam só no celular. */
export async function mudarLocal(k: 'inspetor' | 'formacao', v: string) { const S = { ...E.S, [k]: v }; set({ S }); await local.set('settings', S); }

/* ---------- inspeções ---------- */
/** Apaga a inspeção e as fotos dela; o silo volta para Pendente. */
export function excluirInspecao(id: string) {
  const i = E.insps[id]; if (!i) return;
  allRefs(i).forEach(r => apagarFoto(r.id));
  gravar({ kind: 'insp2', id, deleted: true, updated: Date.now() } as unknown as Insp);
}
/** Restaura um backup do app web ou do app nativo. Devolve quantas inspeções voltaram. */
export async function restaurarBackup(b: { insp: Insp[]; settings: Settings }) {
  const agora = Date.now(); let n = 0;
  for (const d of b.insp.filter(i => i && i.id && !i.deleted)) {
    const loc = E.insps[d.id];
    if (!loc || loc.deleted || (loc.updated || 0) <= (d.updated || 0)) { gravar({ ...d, updated: agora }); n++; }
  }
  await mudarCadastro(S => { (['silosCad', 'silosCadV', 'unidades', 'usuarios', 'regionais', 'laudos', 'empresa'] as const).forEach(k => { if (b.settings[k] !== undefined) (S as Record<string, unknown>)[k] = clone(b.settings[k]); }); });
  return n;
}

export function iniciarInspecao(c: SiloCad): string {
  const i = novaInsp(E.S, E.me, c);
  gravar(i);
  return i.id;
}
/** Muda uma inspeção (no rascunho passado para fn), grava no celular e agenda o envio. */
export function atualizar(id: string, fn: (i: Insp) => void) {
  const atual = E.insps[id]; if (!atual) return;
  const i = clone(atual); fn(i); i.updated = Date.now();
  gravar(i);
}
function gravar(i: Insp) {
  set({ insps: { ...E.insps, [i.id]: i } });
  void local.gravar(i);
  if (!MODO_TESTE) { pendentes.add(i.id); void salvarPendentes(); agendarEnvio(); }
  else if (!i.num) numerarLocal(i);
  contarEnvio();
}
export function finalizar(id: string) {
  atualizar(id, i => {
    i.status = 'finalizada'; const d = new Date(); i.finalizadoEm = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const S = clone(E.S); if (syncCad(S, i)) void salvarSettings(S);
  });
}
function numerarLocal(i: Insp) {
  const y = new Date().getFullYear(), re = new RegExp('^INSP-' + y + '-(\\d+)$');
  const mx = Math.max(0, ...Object.values(E.insps).map(x => { const m = String(x.num || '').match(re); return m ? +m[1] : 0; }));
  i.num = 'INSP-' + y + '-' + String(mx + 1).padStart(4, '0');
  set({ insps: { ...E.insps, [i.id]: i } }); void local.gravar(i);
}

/* ---------- envio e recebimento ---------- */
let envioT: ReturnType<typeof setTimeout> | null = null;
function agendarEnvio() { if (envioT) clearTimeout(envioT); envioT = setTimeout(() => { void ciclo(false); }, 1500); }

let rodando = false;
async function ciclo(comBaixa = true) {
  if (rodando || !E.codigo || !E.online) return; rodando = true; set({ sincronizando: true });
  try {
    if (!MODO_TESTE) { await numerar(); await enviarFotos(); await enviarDocs(); }
    if (comBaixa) await baixar();
  } catch (e) {
    if (e instanceof SbErro && e.code === 'not_granted') { await local.set('sbcod', ''); set({ codigo: '' }); }
  } finally { rodando = false; set({ sincronizando: false }); contarEnvio(); }
}
async function numerar() {
  for (const i of Object.values(E.insps)) {
    if (i.num || i.deleted) continue;
    const n = await proximoNumero(E.codigo);
    if (n) atualizar(i.id, x => { x.num = n; });
  }
}
async function enviarFotos() {
  for (const i of Object.values(E.insps)) {
    const novo = clone(i); let mudou = false;
    for (const s of novo.silos || []) for (const p of Object.values(s.pontos || {})) for (const r of p.fotos || []) {
      if (r.aid) continue;
      const f = arquivoFoto(r.id); if (!f.exists) continue;
      r.aid = await enviarFoto(f); mudou = true;
    }
    if (mudou) atualizar(i.id, x => { x.silos = novo.silos; });
  }
}
async function enviarDocs() {
  for (const id of [...pendentes]) {
    if (id === 'settings2') {
      const d: Record<string, unknown> = { ...clone(E.S), kind: 'settings2' }; SB_LOCAL.forEach(k => delete d[k]);
      await gravarDoc(E.codigo, id, d);
    } else { const d = E.insps[id]; if (d) await gravarDoc(E.codigo, id, d); }
    pendentes.delete(id); await salvarPendentes();
  }
}
async function baixar() {
  const rows = await lerDocs(E.codigo, desde);
  const full = !desde; let S = E.S; const insps = { ...E.insps }; let mudouS = false;
  for (const r of rows) {
    if (r.srv > desde) desde = r.srv;
    const v = r.data as Record<string, unknown>;
    if (v.kind === 'settings2') {
      if (primeiro || ((v.updated as number) || 0) > (S.updated || 0)) {
        const loc: Record<string, unknown> = {}; SB_LOCAL.forEach(k => { if (S[k] !== undefined) loc[k] = S[k]; });
        S = { ...S, ...(v as Settings), ...loc }; delete S.kind; mudouS = true;
      }
    } else if (v.kind === 'insp2' && v.id) {
      const id = String(v.id), loc = insps[id];
      if (((v.created as number) || 0) < RESET_EPOCH) continue;
      if (v.deleted) { if (loc) { delete insps[id]; void local.apagar(id); } continue; }
      if (!loc || ((v.updated as number) || 0) > (loc.updated || 0)) { insps[id] = v as unknown as Insp; void local.gravar(insps[id]); }
    }
  }
  if (full && !MODO_TESTE) {
    const rem = new Map(rows.map(r => [r.id, ((r.data as { updated?: number }).updated) || 0]));
    Object.values(insps).forEach(l => { if (!rem.has(l.id) || (l.updated || 0) > (rem.get(l.id) || 0)) pendentes.add(l.id); });
    void salvarPendentes();
  }
  primeiro = false; await local.set('sbDesde', desde);
  if (mudouS) await local.set('settings', S);
  const me = E.me ? (S.usuarios || []).find(u => u.email === E.me!.email) || E.me : null;
  set({ S, insps, me, ultimaSync: Date.now() });
}
export const sincronizarAgora = () => ciclo();
