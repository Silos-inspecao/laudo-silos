import { Directory, File, Paths } from 'expo-file-system';
import * as ImagePicker from 'expo-image-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Alert } from 'react-native';
import { uid, type FotoRef } from './model';
import { urlFoto } from './supabase';

/* Fotos ficam na pasta do app até subirem para o Supabase; não se perdem se o app fechar. */
const MAX = 1600;
function pasta() {
  const d = new Directory(Paths.document, 'fotos');
  if (!d.exists) d.create({ intermediates: true, idempotent: true });
  return d;
}
export const arquivoFoto = (id: string) => new File(pasta(), id + '.jpg');

/** URI para mostrar a foto: o arquivo do celular, ou a cópia no Supabase. */
export function fotoUri(ref: FotoRef): string | null {
  const f = arquivoFoto(ref.id);
  if (f.exists) return f.uri;
  return ref.aid && ref.aid.startsWith('sb:') ? urlFoto(ref.aid) : null;
}

async function comprimir(a: ImagePicker.ImagePickerAsset): Promise<FotoRef> {
  const k = Math.min(1, MAX / Math.max(a.width || MAX, a.height || MAX));
  const ctx = ImageManipulator.manipulate(a.uri);
  if (k < 1) ctx.resize(a.width >= a.height ? { width: Math.round(a.width * k) } : { height: Math.round(a.height * k) });
  const img = await ctx.renderAsync();
  const r = await img.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
  const id = uid('p');
  new File(r.uri).moveSync(arquivoFoto(id));
  return { id };
}

/** Abre a câmera ou a galeria e devolve as fotos já comprimidas e guardadas no celular. */
export async function pegarFotos(origem: 'cam' | 'gal'): Promise<FotoRef[]> {
  const perm = origem === 'cam' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) { Alert.alert('Permissão negada', origem === 'cam' ? 'Libere o acesso à câmera nas configurações do celular.' : 'Libere o acesso às fotos nas configurações do celular.'); return []; }
  const res = origem === 'cam'
    ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 })
    : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 1 });
  if (res.canceled) return [];
  const out: FotoRef[] = [];
  for (const a of res.assets) {
    try { out.push(await comprimir(a)); } catch { Alert.alert('Foto', 'Não foi possível ler uma das imagens.'); }
  }
  return out;
}

export function apagarFoto(id: string) { try { const f = arquivoFoto(id); if (f.exists) f.delete(); } catch { /* já não existe */ } }
