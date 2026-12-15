import { File, UploadType } from 'expo-file-system';
import * as Crypto from 'expo-crypto';
import { MODO_TESTE, SB_KEY, SB_URL } from './config';

export class SbErro extends Error {
  constructor(msg: string, public code: 'net' | 'not_granted') { super(msg); }
}

const cabec = (): Record<string, string> => ({ apikey: SB_KEY, ...(/^eyJ/.test(SB_KEY) ? { Authorization: 'Bearer ' + SB_KEY } : {}) });

async function sbFetch(path: string, opt: RequestInit, ms = 15000): Promise<Response> {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try {
    return await fetch(SB_URL + path, { ...opt, signal: ac.signal, headers: { ...cabec(), ...((opt.headers as Record<string, string>) || {}) } });
  } finally { clearTimeout(t); }
}

export async function sbRpc<T>(fn: string, args: object, ms?: number): Promise<T> {
  let r: Response;
  try { r = await sbFetch('/rest/v1/rpc/' + fn, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(args) }, ms); }
  catch { throw new SbErro('Sem conexão', 'net'); }
  if (!r.ok) {
    let m = '';
    try { m = ((await r.json()) as { message?: string }).message || ''; } catch { /* sem corpo */ }
    throw new SbErro(m || 'HTTP ' + r.status, /codigo_invalido/.test(m) ? 'not_granted' : 'net');
  }
  return (await r.json()) as T;
}

export type DocRemoto = { id: string; data: Record<string, unknown>; srv: number };

export const verificarCodigo = (codigo: string) => sbRpc<boolean>('verificar_codigo', { codigo });
export const lerDocs = (codigo: string, desde: number) => sbRpc<DocRemoto[]>('ler_docs', { codigo, desde }, 30000);
export async function gravarDoc(codigo: string, id: string, data: object): Promise<void> {
  if (MODO_TESTE) return;
  await sbRpc<number>('gravar_doc', { codigo, p_id: id, p_data: data });
}
export async function proximoNumero(codigo: string): Promise<string> {
  return sbRpc<string>('proximo_numero', { codigo });
}

/** Envia uma foto para o Storage (pasta 'fotos') e devolve o id remoto 'sb:<nome>'. */
export async function enviarFoto(arquivo: File): Promise<string> {
  if (MODO_TESTE) throw new Error('modo teste');
  const nm = Crypto.randomUUID().toLowerCase().replace(/[^a-z0-9-]/g, '') + '.jpg';
  const r = await arquivo.upload(SB_URL + '/storage/v1/object/fotos/' + nm, {
    httpMethod: 'POST', uploadType: UploadType.BINARY_CONTENT, mimeType: 'image/jpeg',
    headers: { ...cabec(), 'Content-Type': 'image/jpeg', 'x-upsert': 'false' },
  });
  if ((r.status < 200 || r.status >= 300) && r.status !== 409) throw new Error('upload ' + r.status);
  return 'sb:' + nm;
}

export const urlFoto = (aid: string) => SB_URL + '/storage/v1/object/public/fotos/' + encodeURIComponent(aid.slice(3));
