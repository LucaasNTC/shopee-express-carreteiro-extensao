# Changelog

Todas as mudanças relevantes deste projeto são documentadas neste arquivo.

## [1.1.0] - 2026-12-17
### Adicionado
- Estrutura pronta para GitHub com `extension/`, `supabase/`, `scripts/`, `docs/` e pipeline CI em GitHub Actions (`.github/workflows/ci.yml`).
- `content.js` calibrável com lista `CUSTOM_SELECTORS` e novos padrões de código logístico (`LH`, `TO`, `LT`, `SPXBR`, `BR` e `Order SN`).
- Captura inteligente ao clicar em linhas de tabela e suporte a navegação SPA (`popstate` / `hashchange`).
- Validação de HTTPS para URL do Supabase e proteção contra abertura fora do contexto da extensão no `driver-portal.js`.
- Modo responsivo `embedded` no popup quando aberto dentro do iframe da gaveta flutuante.
- Documentação técnica em `docs/arquitetura.md`, `.env.example`, `.gitignore`, `.editorconfig` e licença MIT.

### Corrigido
- Evitada captura acidental de códigos em cliques sobre containers `<div>` extensos no DOM.
- Ajustado espaçamento horizontal da trilha de progresso GPS para melhor alinhamento do marcador em 0% e 100%.
- Ocultamento correto do indicador *"Motorista está digitando..."* ao alternar de pedido.
- Corrigida regra de auditoria `innerHTML` em `scripts/validate.mjs` para não gerar falso positivo quando há template literals em outras linhas.

## [1.0.0] - 2026-12-16
### Adicionado
- Extensão Chrome Manifest V3 funcional com popup, Service Worker, widget flutuante, terminal do motorista, rastreio GPS simulado, modal de chamada, exportação `.txt` e schema SQL para Supabase.
