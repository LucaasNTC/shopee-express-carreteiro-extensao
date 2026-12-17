// content.js - Captura calibrável para telas Shopee / SPX Linehaul (v1.1.0)
(() => {
  if (window.__spxCarreteiroInjected) return;
  window.__spxCarreteiroInjected = true;

  // 1. SELETORES PRIORITÁRIOS DA TELA DO CLIENTE
  // Adicione aqui os seletores CSS específicos obtidos via DevTools (F12):
  const CUSTOM_SELECTORS = [
    '[data-testid="order-sn"]',
    '[data-testid="waybill-number"]',
    '.order-sn',
    '.waybill-sn',
    '.tracking-number',
    '.shipment-id',
    '.linehaul-id'
  ];

  // 2. PADRÕES DE CÓDIGO (Linehaul/Carreteiro, Rastreio SPX e Pedido Shopee)
  const CODE_PATTERNS = [
    /\b(LH\d{8,16}[A-Z0-9]*)\b/i,        // Linehaul / Manifesto de Carreta
    /\b(TO\d{8,16}[A-Z0-9]*)\b/i,        // Transfer Order (entre CDs)
    /\b(LT\d{8,16}[A-Z0-9]*)\b/i,        // Lote / Carga Consolidada
    /\b(SPXBR\d{8,15}[A-Z0-9]*)\b/i,     // Rastreio Shopee Express
    /\b(BR\d{9,15}[A-Z0-9]{0,3})\b/i,    // Código BR padrão
    /\b(2[4-9]\d{4}[A-Z0-9]{7,9})\b/     // Order SN Shopee (ex: 261208ABC1234)
  ];

  let lastDetectedId = null;
  let scanTimeout = null;

  function safeSendMessage(payload) {
    try {
      if (!chrome?.runtime?.id) return;
      chrome.runtime.sendMessage(payload, () => {
        void chrome.runtime.lastError;
      });
    } catch (_) {
      // Contexto da extensão recarregado
    }
  }

  function matchCodeInText(rawText) {
    if (!rawText) return null;
    const cleaned = String(rawText).trim();
    for (const regex of CODE_PATTERNS) {
      const match = cleaned.match(regex);
      if (match) return match[1].toUpperCase();
    }
    return null;
  }

  function extractOrderFromPage() {
    // Prioridade A: Seletores CSS específicos mapeados da tela
    for (const selector of CUSTOM_SELECTORS) {
      const elements = document.querySelectorAll(selector);
      for (const el of elements) {
        const text = el.innerText || el.textContent || el.value || el.getAttribute('data-clipboard-text');
        const found = matchCodeInText(text);
        if (found) return found;
      }
    }

    // Prioridade B: Parâmetros ou segmentos na URL atual
    let decodedUrl = window.location.href;
    try {
      decodedUrl = decodeURIComponent(window.location.href);
    } catch (_) {
      // URL com escape inválido; mantém URL bruta
    }
    const urlFound = matchCodeInText(decodedUrl);
    if (urlFound) return urlFound;

    // Prioridade C: Varredura controlada no conteúdo visível principal
    const mainContainer = document.querySelector('main, #app, .app-container') || document.body;
    if (mainContainer) {
      const bodySnippet = (mainContainer.innerText || '').slice(0, 20000);
      const bodyFound = matchCodeInText(bodySnippet);
      if (bodyFound) return bodyFound;
    }

    return null;
  }

  function applyDetectedOrder(orderId) {
    if (!orderId || orderId === lastDetectedId) return;
    lastDetectedId = orderId;

    const labelEl = document.getElementById('spx-carreteiro-label');
    if (labelEl) {
      labelEl.textContent = `Chat Carreteiro • #${orderId}`;
    }

    safeSendMessage({ type: 'ORDER_DETECTED', orderId });
  }

  function scanAndNotify() {
    const found = extractOrderFromPage();
    if (found) applyDetectedOrder(found);
  }

  function mountFloatingWidget() {
    if (document.getElementById('spx-carreteiro-dock')) return;

    const dock = document.createElement('div');
    dock.id = 'spx-carreteiro-dock';

    const drawer = document.createElement('div');
    drawer.id = 'spx-carreteiro-drawer';

    const iframe = document.createElement('iframe');
    iframe.src = chrome.runtime.getURL('popup.html?embedded=1');
    iframe.title = 'Chat Motorista Carreteiro Shopee';
    drawer.appendChild(iframe);

    const pill = document.createElement('button');
    pill.id = 'spx-carreteiro-pill';
    pill.type = 'button';

    const iconSpan = document.createElement('span');
    iconSpan.textContent = '🚛';

    const labelSpan = document.createElement('span');
    labelSpan.id = 'spx-carreteiro-label';
    labelSpan.textContent = 'Chat Motorista Carreteiro';

    const badgeSpan = document.createElement('span');
    badgeSpan.id = 'spx-carreteiro-badge';
    badgeSpan.textContent = '0';

    pill.appendChild(iconSpan);
    pill.appendChild(labelSpan);
    pill.appendChild(badgeSpan);

    pill.addEventListener('click', () => {
      drawer.classList.toggle('spx-open');
    });

    dock.appendChild(drawer);
    dock.appendChild(pill);
    document.body.appendChild(dock);
  }

  // Captura ao clicar em uma linha de tabela ou código específico (ignora wrappers gigantes)
  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    const clickedRowOrCell = event.target.closest('tr, [role="row"], td, [data-testid], a, span, div');
    if (!clickedRowOrCell || clickedRowOrCell.closest('#spx-carreteiro-dock')) return;

    const rawText = clickedRowOrCell.innerText || '';
    if (clickedRowOrCell.tagName === 'DIV' && rawText.length > 250) return;

    const clickedCode = matchCodeInText(rawText.slice(0, 300));
    if (clickedCode) {
      applyDetectedOrder(clickedCode);
    }
  }, true);

  if (chrome?.storage?.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes.spx_carreteiro_state_v1) {
        const newState = changes.spx_carreteiro_state_v1.newValue;
        const badgeEl = document.getElementById('spx-carreteiro-badge');
        if (badgeEl && newState?.orders) {
          const unread = Object.values(newState.orders).reduce(
            (sum, o) => sum + (Number(o.unreadCount) || 0),
            0
          );
          badgeEl.textContent = String(unread);
          badgeEl.style.display = unread > 0 ? 'inline-block' : 'none';
        }
      }
    });
  }

  mountFloatingWidget();
  scanAndNotify();

  window.addEventListener('popstate', scanAndNotify);
  window.addEventListener('hashchange', scanAndNotify);

  const observer = new MutationObserver(() => {
    clearTimeout(scanTimeout);
    scanTimeout = setTimeout(scanAndNotify, 800);
  });

  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true });
  }
})();
