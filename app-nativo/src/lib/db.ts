import * as SQLite from 'expo-sqlite';
import type { Insp } from './model';

/* Banco local do celular: tudo funciona sem internet. */
let dbP: Promise<SQLite.SQLiteDatabase> | null = null;
function db() {
  if (!dbP) dbP = (async () => {
    const d = await SQLite.openDatabaseAsync('inspecao-silos.db');
    await d.execAsync(`PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS insp (id TEXT PRIMARY KEY NOT NULL, json TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY NOT NULL, v TEXT NOT NULL);`);
    return d;
  })();
  return dbP;
}

export const local = {
  async todas(): Promise<Insp[]> {
    const rows = await (await db()).getAllAsync<{ json: string }>('SELECT json FROM insp');
    return rows.map(r => JSON.parse(r.json) as Insp);
  },
  async gravar(i: Insp) { await (await db()).runAsync('INSERT OR REPLACE INTO insp (id, json) VALUES (?, ?)', i.id, JSON.stringify(i)); },
  async apagar(id: string) { await (await db()).runAsync('DELETE FROM insp WHERE id = ?', id); },
  async get<T>(k: string, padrao: T): Promise<T> {
    const r = await (await db()).getFirstAsync<{ v: string }>('SELECT v FROM kv WHERE k = ?', k);
    return r ? (JSON.parse(r.v) as T) : padrao;
  },
  async set(k: string, v: unknown) { await (await db()).runAsync('INSERT OR REPLACE INTO kv (k, v) VALUES (?, ?)', k, JSON.stringify(v)); },
};
