# Shopee Express • Chat Motorista Carreteiro (Extensão Chrome MV3)

![Manifest V3](https://img.shields.io/badge/Chrome%20Extension-Manifest%20V3-EE4D2D?logo=googlechrome&logoColor=white)
![Status](https://img.shields.io/badge/Status-v1.1.0-10B981)
![License](https://img.shields.io/badge/License-MIT-blue)
![CI](https://img.shields.io/badge/CI-GitHub%20Actions-2088FF?logo=githubactions&logoColor=white)

Extensão de navegador (**Google Chrome / Manifest V3**) que adiciona um canal de comunicação direta, acompanhamento de rota GPS e gestão de descarga com motoristas carreteiros diretamente sobre o painel web da Shopee, sem modificar o aplicativo oficial fechado.

> **Aviso Legal (Disclaimer):** Este é um projeto independente desenvolvido para fins de **estudo, portfólio e demonstração acadêmica (TCC)**. Não possui vínculo, endosso, patrocínio ou integração oficial com a Shopee ou Shopee Express. Todos os pedidos, placas e motoristas exibidos no modo de demonstração são dados fictícios.

---

## Funcionalidades

- **Detecção automática calibrável (`content.js`):** identifica códigos logísticos (`LH`, `TO`, `LT`, `SPXBR`, `BR` e `Order SN`) via seletores CSS prioritários, URL, varredura de página SPA ou clique em linhas de tabela.
- **Widget flutuante integrado:** pílula discreta no canto inferior direito que abre a gaveta da extensão sem sair da página.
- **Chat em tempo real (bidirecional):** respostas rápidas operacionais (liberação de portão/doca, previsão de chegada, localização), indicador de digitação e histórico persistente.
- **Rastreio GPS dinâmico:** barra de progresso visual com cálculo de quilometragem restante e tempo estimado (ETA).
- **Terminal do Motorista:** tela responsiva (`driver-portal.html`) sincronizada ao vivo para simular o lado do carreteiro em duas abas, com leitura de geolocalização e fallback automático.
- **Chamada simulada & Exportação `.txt`:** modal de ligação com cronômetro e exportação do log de atendimento.
- **Dual Mode (Local / Nuvem):** funciona 100% offline em `chrome.storage.local` ou integrado ao **Supabase (REST API via HTTPS)**.
- **Segurança & CSP MV3:** zero scripts inline, zero handlers inline, zero `eval` e renderização segura via `textContent` (prevenção contra XSS).

---

## Estrutura do Repositório

```text
shopee-express-carreteiro-extensao/
├── .github/workflows/
│   └── ci.yml                       # Pipeline CI (validação + pacote .zip)
├── docs/
│   ├── arquitetura.md               # Documentação técnica e fluxo de dados
│   └── COMO-ADICIONAR-PRINTS.txt    # Instruções para capturas de tela
├── extension/                       # Pasta carregada no Chrome ("Sem compactação")
│   ├── icons/                       # Ícones 16x16, 48x48 e 128x128
│   ├── background.js                # Service Worker MV3
│   ├── content.css                  # Estilo do botão/gaveta flutuante
│   ├── content.js                   # Detector de pedidos calibrável
│   ├── driver-portal.html           # Interface do motorista carreteiro
│   ├── driver-portal.js             # Lógica do terminal do motorista
│   ├── manifest.json                # Configuração Manifest V3 (v1.1.0)
│   ├── popup.css                    # Estilo da interface principal
│   ├── popup.html                   # Estrutura da interface principal
│   └── popup.js                     # Controlador do popup
├── scripts/
│   ├── devtools-selector-helper.js  # Snippet para mapear seletores via F12
│   └── validate.mjs                 # Testes estáticos (MV3, CSP, DOM, Regex)
├── supabase/
│   └── schema.sql                   # Schema SQL (orders + messages + RLS)
├── .editorconfig
├── .env.example
├── .gitignore
├── CHANGELOG.md
├── CONTRIBUTING.md
├── LICENSE
├── package.json
└── README.md
```

---

## Capturas de Tela

<!-- Descomente após salvar os arquivos na pasta docs/ -->
<!--
![Popup da Extensão](docs/preview-popup.png)
![Widget Flutuante na Página](docs/preview-widget.png)
-->

*Adicione seus prints em `docs/preview-popup.png` e `docs/preview-widget.png` e descomente o bloco acima no `README.md`.*

---

## Como Instalar e Testar no Google Chrome

1. Clone ou baixe este repositório:
   ```bash
   git clone https://github.com/SEU-USUARIO/shopee-express-carreteiro-extensao.git
   ```
2. Abra `chrome://extensions/` no Chrome.
3. Ative o **Modo do desenvolvedor** no canto superior direito.
4. Clique em **Carregar sem compactação** e selecione **a pasta `extension/`** (não a raiz do repositório).
5. Fixe o ícone da extensão na barra de ferramentas e clique nele para abrir o chat.
6. Para testar o fluxo bidirecional ao vivo, clique no ícone **`🚛`** no cabeçalho da extensão para abrir o **Terminal do Motorista** em outra aba.

---

## Como Calibrar Seletores para uma Tela Específica

1. Na tela de pedidos desejada, abra o DevTools (`F12` → **Console**) e rode o snippet em `scripts/devtools-selector-helper.js` trocando `CODIGO_DA_TELA`.
2. Adicione a classe, ID ou `data-testid` retornado dentro do array `CUSTOM_SELECTORS` em `extension/content.js`.
3. Recarregue a extensão em `chrome://extensions/` e atualize a página.

---

## Ativar Modo Nuvem (Supabase — Opcional)

1. Crie um projeto em [supabase.com](https://supabase.com).
2. Execute `supabase/schema.sql` no **SQL Editor**.
3. Na extensão, abra **Configurações (`⚙️`)**, selecione **Nuvem Real-Time (Supabase)**, informe a URL (`https://...`) e a `Anon Key`, e salve.
4. **Atenção:** as políticas RLS incluídas em `supabase/schema.sql` são voltadas para demonstração. Antes de usar dados reais em produção, restrinja o acesso com autenticação (`auth.uid()`).

---

## Validação Automatizada (CI / Local)

Requer **Node.js 18+**. Para rodar toda a suíte de validação (`node --check`, Manifest V3, CSP, integridade DOM e regex):

```bash
npm test
```

O workflow em `.github/workflows/ci.yml` executa essa validação automaticamente a cada `push`/`pull_request` na branch `main` e gera o artefato `.zip` pronto da pasta `extension/`.

---

## Como Publicar no Seu GitHub

```bash
git init -b main
git add .
git commit -m "feat: estrutura inicial da extensão Chrome MV3 (v1.1.0)"
git remote add origin https://github.com/SEU-USUARIO/shopee-express-carreteiro-extensao.git
git push -u origin main
```

---

## Autor

**Lucas de Sá Correa**  
Portfólio: [lucasdesacorrea.netlify.app](https://lucasdesacorrea.netlify.app/)

Licenciado sob a licença **MIT** — veja [LICENSE](LICENSE).
