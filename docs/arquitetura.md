# Arquitetura Técnica

Este documento resume o funcionamento interno do sistema, útil para manutenção técnica, portfólio e documentação acadêmica (TCC).

## Componentes Principais

1. **Content Script (`extension/content.js` + `content.css`)**
   - Injetado apenas em `https://*.shopee.com.br/*` com `run_at: document_idle`.
   - Monitora alterações de rota (SPA) e mutações no DOM com *debounce* de 800 ms para evitar impacto de performance.
   - Aplica ordem de prioridade para capturar identificadores de carga/pedido:
     1. Seletores CSS explícitos (`CUSTOM_SELECTORS`).
     2. Parâmetros e segmentos da URL.
     3. Varredura controlada do container principal.
     4. Clique direto em linhas de tabela ou células com códigos válidos (`LH`, `TO`, `LT`, `SPXBR`, `BR`, `Order SN`).
   - Injeta um botão flutuante acoplado a um `iframe` carregando `popup.html?embedded=1`.

2. **Service Worker (`extension/background.js`)**
   - Gerencia o estado global de forma persistente em `chrome.storage.local` (resistente à suspensão automática do MV3).
   - Atualiza o badge numérico de mensagens não lidas e dispara notificações desktop.
   - Suporta dois modos de operação:
     - **Local (Offline-First):** sincronização instantânea entre abas via `chrome.storage.onChanged`.
     - **Nuvem (Supabase REST API):** envia mensagens via HTTPS para `/rest/v1/messages` quando configurado.

3. **Interface do Operador (`extension/popup.html`, `popup.css`, `popup.js`)**
   - Renderiza dados do motorista, veículo, progresso GPS, respostas rápidas, modal de chamada simulada e exportação `.txt`.
   - Toda renderização de texto utiliza `textContent` (proteção contra XSS) e zero JS inline (conformidade estrita com CSP MV3).

4. **Terminal do Motorista (`extension/driver-portal.html`, `driver-portal.js`)**
   - Interface mobile-first para demonstração bidirecional em duas abas e referência para publicação web externa.
   - Suporta envio de geolocalização via `navigator.geolocation` com fallback seguro.

5. **Banco de Dados (`supabase/schema.sql`)**
   - Modelo relacional com duas tabelas principais: `orders` (`1`) e `messages` (`N`) com `ON DELETE CASCADE`, índice composto `(order_id, created_at)` e *Row Level Security* (RLS) habilitado.

## Fluxo de Dados

```text
Painel Web (content.js)
        │  ORDER_DETECTED
        ▼
Service Worker (background.js) ◄──► chrome.storage.local
        │                                    │
        ├──► popup.js (Operador)             ├──► onChanged (sincronia instantânea)
        ├──► driver-portal.js (Motorista)    │
        └──► Supabase REST API (opcional HTTPS)
```

## Considerações de Segurança e Produção

- Em produção real, não armazene chaves `service_role` no cliente (extensão).
- Substitua as políticas RLS de demonstração em `supabase/schema.sql` por autenticação com `auth.uid()` e perfis separados para operador e motorista.
- Esta solução opera de forma independente no navegador, sem modificar o aplicativo móvel proprietário da Shopee e sem uso de APIs privadas.
