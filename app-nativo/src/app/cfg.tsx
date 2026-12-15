/* Configurações e backup (igual à janela de configurações do site). */
import { useState } from 'react';
import { Alert, Text } from 'react-native';
import { File } from 'expo-file-system';
import Constants from 'expo-constants';
import { hojeArq, lerDoZip, nomeLimpo, salvarECompartilhar, zip } from '../lib/arquivos';
import { MODO_TESTE } from '../lib/config';
import { fotoDados, gerarLaudoPDF } from '../lib/pdf';
import { clone, fmtData, isAdm, type Insp, type Settings } from '../lib/model';
import { mudarCadastro, mudarLocal, restaurarBackup, sincronizarAgora, useApp } from '../lib/store';
import { Botao, Campo, Card, confirmar, T, Tela, cor } from '../ui/kit';

const b64ParaBytes = (d: string) => { const s = atob(d.slice(d.indexOf(',') + 1)), a = new Uint8Array(s.length); for (let k = 0; k < s.length; k++) a[k] = s.charCodeAt(k); return a; };

export default function Configuracoes() {
  const S = useApp(e => e.S), me = useApp(e => e.me), insps = useApp(e => e.insps), codigo = useApp(e => e.codigo);
  const [empresa, setEmpresa] = useState(S.empresa || ''), [msg, setMsg] = useState('');
  const adm = isAdm(me);

  const bkDados = async () => {
    setMsg('Atualizando os dados...'); try { await sincronizarAgora(); } catch { /* segue com o que tem */ }
    const insp = Object.values(insps).filter(i => i && i.id);
    const files: Record<string, string | Uint8Array> = { 'dados-para-restaurar.json': JSON.stringify({ app: 'levantamento-silos', versao: 1, criadoEm: new Date().toISOString(), por: me ? me.email : '', settings: clone(S), insp }) };
    const fin = insp.filter(i => !i.deleted && i.kind === 'insp2' && i.status === 'finalizada').sort((a, c) => String(a.num).localeCompare(String(c.num)));
    let ok = 0, falha = 0;
    for (let n = 0; n < fin.length; n++) {
      const i = fin[n]; setMsg('Gerando PDF ' + (n + 1) + ' de ' + fin.length + '...');
      try { files[(nomeLimpo(i.unidade) || 'Sem unidade') + '/' + nomeLimpo((i.num || 'Inspecao') + ' ' + (i.silos || []).map(x => x.tag).filter(Boolean).join(' ')) + '.pdf'] = await gerarLaudoPDF(i, i.silos || [], S); ok++; } catch { falha++; }
    }
    setMsg('Compactando...');
    await salvarECompartilhar('backup-silos-' + hojeArq() + '.zip', zip(files));
    setMsg('');
    Alert.alert('Backup pronto', ok + ' PDF(s) de inspeções finalizadas' + (falha ? ', ' + falha + ' não puderam ser gerados (sem internet para as fotos?)' : '') + '.');
  };
  const bkFotos = async () => {
    const lista: { ref: { id: string; aid?: string }; nome: string }[] = [];
    Object.values(insps).filter(i => !i.deleted && i.kind === 'insp2').forEach(i => (i.silos || []).forEach(sl => Object.entries(sl.pontos || {}).forEach(([pid, pt]) => (pt.fotos || []).forEach((ref, k) => lista.push({ ref, nome: [i.num || i.id, sl.tag || sl.nome || 'silo'].join('/').replace(/[^\w/.-]+/g, '_') + '/' + pid.replace(/[^\w.-]+/g, '_') + '-' + (k + 1) + '.jpg' })))));
    if (!lista.length) return Alert.alert('Nenhuma foto para baixar.');
    const files: Record<string, Uint8Array> = {}; let ok = 0, falha = 0;
    for (let n = 0; n < lista.length; n++) { setMsg('Juntando fotos ' + (n + 1) + ' de ' + lista.length + '...'); const p = await fotoDados(lista[n].ref); if (p) { files[lista[n].nome] = b64ParaBytes(p.data); ok++; } else falha++; }
    setMsg('');
    if (!ok) return Alert.alert('Não foi possível baixar as fotos. Verifique a internet.');
    await salvarECompartilhar('fotos-silos-' + hojeArq() + '.zip', zip(files));
    Alert.alert('Fotos', ok + ' foto(s) no arquivo' + (falha ? '. ' + falha + ' não puderam ser baixadas (sem internet?).' : '.'));
  };
  const restaurar = async () => {
    const r = await File.pickFileAsync({ mimeTypes: ['application/zip', 'application/json', '*/*'] });
    if (r.canceled) return;
    let b: { app?: string; insp?: Insp[]; settings?: Settings; criadoEm?: string } | null = null;
    try { const f = r.result; const bytes = await f.bytes(); const txt = /\.zip$/i.test(f.name) || (bytes[0] === 0x50 && bytes[1] === 0x4b) ? lerDoZip(bytes, 'dados-para-restaurar.json') : await f.text(); b = txt ? JSON.parse(txt) : null; } catch { b = null; }
    if (!b || b.app !== 'levantamento-silos' || !Array.isArray(b.insp) || !b.settings) return Alert.alert('Esse arquivo não é um backup do app. Escolha o .zip baixado em "Baixar backup".');
    const novas = b.insp.filter(i => i && i.id && !i.deleted);
    if (!(await confirmar('Restaurar backup', 'Restaurar o backup de ' + fmtData(String(b.criadoEm || '').slice(0, 10)) + '? Voltam ' + novas.length + ' inspeção(ões), o cadastro de silos, as unidades e os usuários desse arquivo. O que foi feito depois do backup em inspeções que não estão no arquivo continua.', 'Restaurar', true))) return;
    const n = await restaurarBackup({ insp: b.insp, settings: b.settings });
    Alert.alert('Backup restaurado: ' + n + ' inspeção(ões) e os cadastros.');
  };

  return (
    <Tela>
      <Card>
        {adm ? <Campo rotulo="Empresa" value={empresa} onChangeText={setEmpresa} onEndEditing={() => { if (empresa !== (S.empresa || '')) void mudarCadastro(X => { X.empresa = empresa; }); }} /> : <Campo rotulo="Empresa" value={S.empresa || ''} editable={false} />}
        <Campo rotulo="Nome completo (padrão)" value={String(S.inspetor || '')} onChangeText={v => void mudarLocal('inspetor', v)} placeholder="Seu nome completo, já preenchido em cada nova inspeção" />
        <Campo rotulo="Cargo / função" value={String(S.formacao || '')} onChangeText={v => void mudarLocal('formacao', v)} placeholder="Ex.: Supervisor de unidade" />
      </Card>
      {adm ? (
        <Card style={{ borderColor: cor.c1, borderStyle: 'dashed' }}>
          <Text style={T.b}>Backup <Text style={[T.mute, { fontWeight: '500' }]}>(só administradores)</Text></Text>
          <Text style={T.mute}>Baixe de tempos em tempos, por exemplo uma vez por semana, e guarde os arquivos em local seguro. O backup é um .zip com uma pasta por unidade, com o PDF de cada inspeção finalizada, e o arquivo dados-para-restaurar.json, que traz as inspeções, o cadastro de silos, as unidades e os usuários. Para voltar tudo, use “Restaurar backup” e escolha esse .zip. As fotos soltas vêm em um arquivo separado.</Text>
          {msg ? <Text style={{ color: cor.brand, fontWeight: '700' }}>{msg}</Text> : null}
          <Botao t="⬇ Baixar backup (.zip)" onPress={() => void bkDados()} disabled={!!msg} />
          <Botao t="🖼 Baixar fotos (.zip)" onPress={() => void bkFotos()} disabled={!!msg} />
          <Botao t="⬆ Restaurar backup" tipo="perigo" onPress={() => void restaurar()} disabled={!!msg} />
        </Card>
      ) : null}
      <Text style={T.mute}>{codigo ? 'As inspeções ficam salvas neste aparelho e no banco online da empresa. Todos os celulares veem os mesmos dados.' : 'Banco online não conectado neste aparelho.'}</Text>
      {MODO_TESTE ? <Text style={{ color: '#7a5b00' }}>Modo teste: este app lê o banco oficial, mas não grava nada nele. O que você fizer aqui fica só neste celular.</Text> : null}
      <Text style={T.mute}>Versão {Constants.expoConfig?.version} (build {Constants.expoConfig?.android?.versionCode})</Text>
    </Tela>
  );
}
