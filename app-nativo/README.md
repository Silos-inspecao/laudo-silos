# App nativo Android – Inspeção de Silos

App Android (React Native + Expo) com as funções de campo do app web. Usa o mesmo Supabase e grava os mesmos registros, então os dois apps enxergam as mesmas inspeções.

## Como instalar no celular

1. No GitHub, abra **Releases** e escolha a versão mais nova "App Android".
2. Pelo celular, baixe o arquivo `.apk` e abra.
3. Na primeira vez o Android pede para permitir a instalação de apps desta fonte. Permita e instale.
4. Para atualizar, instale o APK novo por cima. Os dados continuam no celular.

Cada envio para a pasta `app-nativo/` gera um APK novo automaticamente (workflow `.github/workflows/app-android.yml`).

## Etapa 1 (esta versão)

- Código de acesso da empresa, login e troca da senha padrão
- Lista de silos pendentes e de inspeções, com busca, filtros e prioridade P1–P5
- Inspeção: dados, ficha do silo, locais do roteiro, situação de cada ponto, descrição e fotos (câmera ou galeria)
- Tudo salvo no celular (SQLite e arquivos), funcionando sem internet
- Envio automático para o Supabase quando há sinal, e busca das mudanças a cada 30 segundos

**Modo teste:** com `MODO_TESTE = true` em `src/lib/config.ts`, o app lê o banco oficial mas não grava nada nele (igual ao `/teste/` do app web). Mude para `false` para uso real.

Próximas etapas: relatório em PDF, análise da manutenção, estatísticas, cadastros, IA para organizar o texto e ditado.

## Desenvolvimento

```bash
npm install
npx expo start         # abre no celular com um build de desenvolvimento
npx tsc --noEmit       # tipos
npx expo lint          # lint
```

Estrutura: `src/app` (telas, Expo Router), `src/lib` (dados, sincronização, fotos), `src/ui` (componentes).
