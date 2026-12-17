// popup.js - Controlador da interface da extensao (Zero inline JS, 100% CSP MV3)
(() => {
  if (new URLSearchParams(window.location.search).get('embedded') === '1') {
    document.body.classList.add('embedded');
  }

  let currentState = null;
  let callInterval = null;
  let callSeconds = 0;
  let isMuted = false;

  const els = {
    connectionStatus: document.getElementById('connection-status'),
    orderSelect: document.getElementById('order-select'),
    orderStatusPill: document.getElementById('order-status-pill'),
    driverAvatar: document.getElementById('driver-avatar'),
    driverName: document.getElementById('driver-name'),
    driverVehicle: document.getElementById('driver-vehicle'),
    driverCargo: document.getElementById('driver-cargo'),
    gpsRoute: document.getElementById('gps-route'),
    gpsProgressFill: document.getElementById('gps-progress-fill'),
    gpsTruckMarker: document.getElementById('gps-truck-marker'),
    gpsEta: document.getElementById('gps-eta'),
    gpsPct: document.getElementById('gps-pct'),
    chatFeed: document.getElementById('chat-feed'),
    typingIndicator: document.getElementById('typing-indicator'),
    chatForm: document.getElementById('chat-form'),
    chatInput: document.getElementById('chat-input'),
    settingsPanel: document.getElementById('settings-panel'),
    mainView: document.getElementById('main-view'),
    cfgMode: document.getElementById('cfg-mode'),
    supabaseFields: document.getElementById('supabase-fields'),
    cfgSupabaseUrl: document.getElementById('cfg-supabase-url'),
    cfgSupabaseKey: document.getElementById('cfg-supabase-key'),
    cfgAutoreply: document.getElementById('cfg-autoreply'),
    cfgNotifications: document.getElementById('cfg-notifications'),
    settingsFeedback: document.getElementById('settings-feedback'),
    callModal: document.getElementById('call-modal'),
    callDriverName: document.getElementById('call-driver-name'),
    callDriverPhone: document.getElementById('call-driver-phone'),
    callTimer: document.getElementById('call-timer'),
    btnMuteCall: document.getElementById('btn-mute-call')
  };

  function sendBgMessage(payload) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(payload, (response) => {
        if (chrome.runtime.lastError) {
          console.warn('[SPX Popup] Erro de comunicacao:', chrome.runtime.lastError.message);
          resolve({ ok: false });
          return;
        }
        resolve(response || { ok: false });
      });
    });
  }

  function getInitials(name) {
    return (name || 'MC')
      .split(' ')
      .slice(0, 2)
      .map((part) => part[0] || '')
      .join('')
      .toUpperCase();
  }

  function renderUI(state) {
    if (!state || !state.orders) return;
    currentState = state;

    const ordersList = Object.values(state.orders);
    const activeOrder = state.orders[state.activeOrderId] || ordersList[0];
    if (!activeOrder) return;

    const modeLabel = state.config?.mode === 'supabase' ? 'Nuvem Supabase' : 'Sincronia Local';
    const pageTag = state.detectedPageOrderId === activeOrder.orderId ? ' • Pedido detectado na página' : '';
    els.connectionStatus.textContent = `${modeLabel}${pageTag}`;

    els.orderSelect.innerHTML = '';
    ordersList.forEach((ord) => {
      const opt = document.createElement('option');
      opt.value = ord.orderId;
      const unreadSuffix = ord.unreadCount > 0 ? ` (${ord.unreadCount} nova)` : '';
      opt.textContent = `#${ord.orderId} • ${ord.driverName}${unreadSuffix}`;
      if (ord.orderId === activeOrder.orderId) opt.selected = true;
      els.orderSelect.appendChild(opt);
    });

    els.orderStatusPill.textContent = activeOrder.status;

    els.driverAvatar.textContent = getInitials(activeOrder.driverName);
    els.driverName.textContent = activeOrder.driverName;
    els.driverVehicle.textContent = `${activeOrder.truckModel} • Placa ${activeOrder.plate}`;
    els.driverCargo.textContent = activeOrder.cargoInfo;

    const pct = Math.min(100, Math.max(0, Number(activeOrder.progressPercent) || 0));
    els.gpsRoute.textContent = `📍 ${activeOrder.routeLabel}`;
    els.gpsProgressFill.style.width = `${pct}%`;
    els.gpsTruckMarker.style.left = `${pct}%`;
    els.gpsEta.textContent = `${activeOrder.remainingKm} km restantes (~${activeOrder.etaMinutes} min)`;
    els.gpsPct.textContent = `${pct}% concluído`;

    els.chatFeed.innerHTML = '';
    (activeOrder.messages || []).forEach((msg) => {
      const bubble = document.createElement('div');
      bubble.className = `msg-bubble ${msg.sender === 'operator' ? 'msg-operator' : 'msg-driver'}`;
      if (msg.type === 'location') {
        bubble.classList.add('msg-location');
      }

      const bodyP = document.createElement('p');
      bodyP.textContent = msg.text;

      const metaDiv = document.createElement('div');
      metaDiv.className = 'msg-meta';
      metaDiv.textContent = msg.sender === 'operator' ? `${msg.timestamp} ✓✓` : msg.timestamp;

      bubble.appendChild(bodyP);
      bubble.appendChild(metaDiv);
      els.chatFeed.appendChild(bubble);
    });

    els.chatFeed.scrollTop = els.chatFeed.scrollHeight;

    els.cfgMode.value = state.config?.mode || 'local';
    els.cfgSupabaseUrl.value = state.config?.supabaseUrl || '';
    els.cfgSupabaseKey.value = state.config?.supabaseAnonKey || '';
    els.cfgAutoreply.checked = Boolean(state.config?.autoReplySimulation);
    els.cfgNotifications.checked = Boolean(state.config?.desktopNotifications);
    els.supabaseFields.classList.toggle('hidden', els.cfgMode.value !== 'supabase');
  }

  async function handleSendMessage(text, msgType = 'text') {
    const trimmed = (text || '').trim();
    if (!trimmed || !currentState) return;

    const orderId = currentState.activeOrderId;
    els.chatInput.value = '';

    const resp = await sendBgMessage({
      type: 'SEND_MESSAGE',
      orderId,
      sender: 'operator',
      text: trimmed,
      msgType
    });

    if (resp?.ok && resp.state) {
      renderUI(resp.state);
      if (resp.state.config?.autoReplySimulation) {
        els.typingIndicator.classList.remove('hidden');
        setTimeout(async () => {
          const replyResp = await sendBgMessage({
            type: 'SIMULATE_DRIVER_REPLY',
            orderId,
            lastOperatorText: trimmed
          });
          if (currentState?.activeOrderId === orderId) {
            els.typingIndicator.classList.add('hidden');
          }
          if (replyResp?.ok && replyResp.state) {
            renderUI(replyResp.state);
          }
        }, 1100);
      }
    }
  }

  els.orderSelect.addEventListener('change', async (e) => {
    els.typingIndicator.classList.add('hidden');
    const resp = await sendBgMessage({ type: 'SET_ACTIVE_ORDER', orderId: e.target.value });
    if (resp?.ok) renderUI(resp.state);
  });

  els.chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    handleSendMessage(els.chatInput.value, 'text');
  });

  document.querySelectorAll('.chip-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      handleSendMessage(btn.dataset.msg, btn.dataset.type || 'text');
    });
  });

  document.getElementById('btn-step-gps').addEventListener('click', async () => {
    if (!currentState) return;
    const resp = await sendBgMessage({
      type: 'UPDATE_GPS',
      orderId: currentState.activeOrderId,
      stepPercent: 9
    });
    if (resp?.ok) renderUI(resp.state);
  });

  document.getElementById('btn-open-driver').addEventListener('click', () => {
    const url = chrome.runtime.getURL('driver-portal.html');
    window.open(url, '_blank', 'noopener');
  });

  document.getElementById('btn-export-log').addEventListener('click', () => {
    if (!currentState) return;
    const order = currentState.orders[currentState.activeOrderId];
    if (!order) return;

    const lines = [
      'RELATORIO DE COMUNICACAO LOGISTICA - SHOPEE EXPRESS',
      `Pedido: #${order.orderId}`,
      `Motorista: ${order.driverName} | Veiculo: ${order.truckModel} (${order.plate})`,
      `Status: ${order.status} (${order.progressPercent}%)`,
      '------------------------------------------------------------',
      ...(order.messages || []).map(
        (m) => `[${m.timestamp}] ${m.sender === 'operator' ? 'OPERACAO' : 'MOTORISTA'}: ${m.text}`
      )
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const downloadUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = `chat-carreteiro-${order.orderId}.txt`;
    a.click();
    URL.revokeObjectURL(downloadUrl);
  });

  document.getElementById('btn-toggle-settings').addEventListener('click', () => {
    els.settingsPanel.classList.toggle('hidden');
    els.mainView.classList.toggle('hidden');
    els.settingsFeedback.textContent = '';
  });

  document.getElementById('btn-close-settings').addEventListener('click', () => {
    els.settingsPanel.classList.add('hidden');
    els.mainView.classList.remove('hidden');
  });

  els.cfgMode.addEventListener('change', () => {
    els.supabaseFields.classList.toggle('hidden', els.cfgMode.value !== 'supabase');
  });

  document.getElementById('btn-save-settings').addEventListener('click', async () => {
    const rawUrl = els.cfgSupabaseUrl.value.trim();
    if (els.cfgMode.value === 'supabase' && rawUrl && !rawUrl.startsWith('https://')) {
      els.settingsFeedback.style.color = '#DC2626';
      els.settingsFeedback.textContent = 'A URL do Supabase deve começar com https://';
      return;
    }
    const resp = await sendBgMessage({
      type: 'UPDATE_CONFIG',
      config: {
        mode: els.cfgMode.value,
        supabaseUrl: rawUrl,
        supabaseAnonKey: els.cfgSupabaseKey.value,
        autoReplySimulation: els.cfgAutoreply.checked,
        desktopNotifications: els.cfgNotifications.checked
      }
    });
    if (resp?.ok) {
      renderUI(resp.state);
      els.settingsFeedback.style.color = '#16A34A';
      els.settingsFeedback.textContent = 'Configurações salvas com sucesso!';
    }
  });

  document.getElementById('btn-reset-demo').addEventListener('click', async () => {
    const resp = await sendBgMessage({ type: 'RESET_DEMO_DATA' });
    if (resp?.ok) {
      renderUI(resp.state);
      els.settingsFeedback.style.color = '#16A34A';
      els.settingsFeedback.textContent = 'Dados de demonstração restaurados.';
    }
  });

  document.getElementById('btn-start-call').addEventListener('click', () => {
    if (!currentState) return;
    const order = currentState.orders[currentState.activeOrderId];
    if (!order) return;

    els.callDriverName.textContent = order.driverName;
    els.callDriverPhone.textContent = order.driverPhone;
    callSeconds = 0;
    isMuted = false;
    els.btnMuteCall.textContent = '🎙️ Silenciar';
    els.callTimer.textContent = 'Conectado • 00:00';
    els.callModal.classList.remove('hidden');

    clearInterval(callInterval);
    callInterval = setInterval(() => {
      callSeconds += 1;
      const mins = String(Math.floor(callSeconds / 60)).padStart(2, '0');
      const secs = String(callSeconds % 60).padStart(2, '0');
      els.callTimer.textContent = `Em chamada • ${mins}:${secs}`;
    }, 1000);
  });

  els.btnMuteCall.addEventListener('click', () => {
    isMuted = !isMuted;
    els.btnMuteCall.textContent = isMuted ? '🔇 Mudo Ativo' : '🎙️ Silenciar';
  });

  document.getElementById('btn-end-call').addEventListener('click', () => {
    clearInterval(callInterval);
    els.callModal.classList.add('hidden');
  });

  if (chrome?.storage?.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes.spx_carreteiro_state_v1?.newValue) {
        renderUI(changes.spx_carreteiro_state_v1.newValue);
      }
    });
  }

  (async () => {
    const resp = await sendBgMessage({ type: 'GET_STATE' });
    if (resp?.ok && resp.state) {
      renderUI(resp.state);
    }
  })();
})();
