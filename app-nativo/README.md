# App nativo Android – Inspeção de Silos

App Android (React Native + Expo) com as funções de campo do app web. Usa o mesmo Supabase e grava os mesmos registros, então os dois apps enxergam as mesmas inspeções.

## Como instalar no celular

1. No GitHub, abra **Releases** e escolha a versão mais nova "App Android".
2. Pelo celular, baixe o arquivo `.apk` e abra.
3. Na primeira vez o Android pede para permitir a instalação de apps desta fonte. Permita e instale.
4. Para atualizar, instale o APK novo por cima. Os dados continuam no celular.

Cada envio para a pasta `app-nativo/` gera um APK novo automaticamente (workflow `.github/workflows/app-android.yml`).

## O que o app tem (igual ao site)

- Código de acesso da empresa, login e troca da senha padrão
- Menu lateral: Inspeção, Estatísticas, Cadastro de silos, Cadastro de unidades, Usuários, Configurações e Sair
- Inspeções de Silo: indicadores, busca, filtros (regional, unidade, tipo, prioridade, status, análise), ordenação, Excel e PDF de cada inspeção concluída
- Inspeção: regional, unidade, data, responsável, escolha do silo, ficha, locais do roteiro, situação, descrição e fotos (câmera ou galeria), finalização com as mesmas regras do site
- Manutenção (administrador): análise do silo, reabrir, reiniciar, relatório do silo em PDF
- Cadastro de silos, unidades e usuários (com unidades liberadas por usuário e redefinição de senha)
- Estatísticas com os mesmos gráficos e o relatório em PDF
- Configurações: empresa, nome e cargo padrão, backup (.zip com PDFs e dados), fotos (.zip) e restauração
- Tudo salvo no celular (SQLite e arquivos), funcionando sem internet; envio automático para o Supabase quando há sinal

Ainda não tem: o botão de IA "Organizar o texto" (no site ele usa um recurso do Claude que não existe fora do navegador). Para falar em vez de digitar, use o microfone do teclado do celular.

**Modo teste:** com `MODO_TESTE = true` em `src/lib/config.ts`, o app lê o banco oficial mas não grava nada nele (igual ao `/teste/` do app web). Mude para `false` para uso real.

## Desenvolvimento

```bash
npm install
npx expo start         # abre no celular com um build de desenvolvimento
npx tsc --noEmit       # tipos
npx expo lint          # lint
```

Estrutura: `src/app` (telas, Expo Router), `src/lib` (dados, sincronização, fotos), `src/ui` (componentes).
