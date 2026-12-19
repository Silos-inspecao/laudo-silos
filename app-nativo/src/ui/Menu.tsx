/* Menu lateral, com os mesmos itens do site. */
import { useState } from 'react';
import { Image, Modal, Pressable, Text, View } from 'react-native';
import { router, usePathname } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { isAdm } from '../lib/model';
import { sair, useApp } from '../lib/store';
import { confirmar, cor } from './kit';

const ITENS: [string, string, string, boolean][] = [
  ['/', '📋', 'Inspeção', false],
  ['/stats', '📊', 'Estatísticas', true],
  ['/silcad', '🏗', 'Cadastro de silos', true],
  ['/unid', '🏢', 'Cadastro de unidades', true],
  ['/users', '👥', 'Usuários', true],
];

export function BotaoMenu() {
  const [aberto, setAberto] = useState(false);
  const me = useApp(e => e.me), path = usePathname(), ins = useSafeAreaInsets();
  const ir = (to: string) => { setAberto(false); if (to === path) return; if (to === '/') router.dismissTo('/'); else if (path === '/') router.push(to as never); else router.replace(to as never); };
  const item = (to: string, ic: string, t: string, on = path === to) => (
    <Pressable key={to} onPress={() => ir(to)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 12, borderRadius: 10, backgroundColor: on ? '#e3f1ea' : pressed ? '#f1f3f0' : 'transparent' })}>
      <Text style={{ fontSize: 18, width: 26 }}>{ic}</Text><Text style={{ fontSize: 16, fontWeight: on ? '800' : '600', color: on ? cor.brand : cor.txt }}>{t}</Text>
    </Pressable>
  );
  return (
    <>
      <Pressable onPress={() => setAberto(true)} hitSlop={12} accessibilityLabel="Abrir menu" style={{ paddingRight: 14 }}>
        <Text style={{ color: '#fff', fontSize: 24, fontWeight: '700' }}>☰</Text>
      </Pressable>
      <Modal visible={aberto} transparent animationType="fade" onRequestClose={() => setAberto(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,.4)', flexDirection: 'row' }} onPress={() => setAberto(false)}>
          <Pressable onPress={() => {}} style={{ width: '78%', maxWidth: 340, backgroundColor: '#fff', paddingTop: ins.top + 14, paddingBottom: ins.bottom + 14, paddingHorizontal: 12, gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <Image source={require('../../assets/logo-verde.png')} style={{ height: 30, width: 140 }} resizeMode="contain" />
              <Pressable onPress={() => setAberto(false)} hitSlop={10}><Text style={{ fontSize: 22, color: cor.mute }}>✕</Text></Pressable>
            </View>
            <Text style={{ fontSize: 13, color: cor.mute, paddingHorizontal: 8, marginBottom: 8 }}>{me ? (me.nome ? me.nome + ' · ' : '') + (isAdm(me) ? 'Administrador' : 'Usuário') : ''}{'\n'}{me?.email}</Text>
            {ITENS.filter(x => !x[3] || isAdm(me)).map(([to, ic, t]) => item(to, ic, t))}
            {item('/cfg', '⚙️', 'Configurações')}
            <View style={{ flex: 1 }} />
            <Pressable onPress={async () => { setAberto(false); if (await confirmar('Sair do app?', 'Os levantamentos continuam salvos neste aparelho.', 'Sair')) await sair(); }} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 13, paddingHorizontal: 12 }}>
              <Text style={{ fontSize: 18, width: 26 }}>↩</Text><Text style={{ fontSize: 16, fontWeight: '600', color: cor.c1 }}>Sair</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
