// background.js - Manifest V3 Service Worker
// Gerencia estado persistente, notificacoes, sincronizacao local/nuvem e deteccao de pedidos.

const STORAGE_KEY = 'spx_carreteiro_state_v1';

const DEFAULT_ORDERS = {
  'BR982347120X': {
    orderId: 'BR982347120X',
    driverName: 'Carlos Silva',
    driverPhone: '(11) 98742-1190',
    truckModel: 'Carreta Scania R450',
    plate: 'BRA-2E24',
    cargoInfo: '24 Paletes • 18,5 Toneladas',
    routeLabel: 'Rodovia BR-116 • km 220',
    status: 'Em trânsito',
    progressPercent: 72,
    remainingKm: 15,
    etaMinutes: 35,
    unreadCount: 0,
    messages: [
      {
        id: 'm1',
        sender: 'driver',
        text: 'Olá! Sou o Carlos, motorista carreteiro da Shopee Express. Já carreguei e estou a caminho com a carga do seu pedido.',
        timestamp: '15:31',
        type: 'text',
        read: true
      },
      {
        id: 'm2',
        sender: 'driver',
        text: 'Previsão de chegada para daqui a 35 minutos. O trânsito na rodovia está fluindo bem.',
        timestamp: '15:31',
        type: 'text',
        read: true
      }
    ]
  },
  'BR774190238S': {
    orderId: 'BR774190238S',
    driverName: 'Roberto Mendes',
    driverPhone: '(21) 99614-8820',
    truckModel: 'Volvo FH 540 Bitrem',
    plate: 'RJK-9A11',
    cargoInfo: '32 Paletes • 26,0 Toneladas',
    routeLabel: 'Via Dutra • km 148',
    status: 'Aguardando doca',
    progressPercent: 95,
    remainingKm: 2,
    etaMinutes: 6,
    unreadCount: 1,
    messages: [
      {
        id: 'm10',
        sender: 'driver',
        text: 'Boa tarde! Estou chegando próximo à portaria de cargas pesadas. Qual doca está liberada para encostar o bitrem?',
        timestamp: '15:40',
        type: 'text',
        read: false
      }
    ]
  },
  'BR551029384M': {
    orderId: 'BR551029384M',
    driverName: 'Marcos Oliveira',
    driverPhone: '(31) 99103-4475',
    truckModel: 'Mercedes-Benz Actros 2651',
    plate: 'MGC-4D88',
    cargoInfo: '18 Paletes • 14,2 Toneladas',
    routeLabel: 'BR-040 • km 490',
    status: 'Em rota',
    progressPercent: 45,
    remainingKm: 64,
    etaMinutes: 78,
    unreadCount: 0,
    messages: [
      {
        id: 'm20',
        sender: 'driver',
        text: 'Carga lacrada no CD Shopee. Seguindo viagem conforme cronograma.',
        timestamp: '14:15',
        type: 'text',
        read: true
      }
    ]
  }
};

const DEFAULT_CONFIG = {
  mode: 'local', // 'local' | 'supabase'
  supabaseUrl: '',
  supabaseAnonKey: '',
  autoReplySimulation: true,
  desktopNotifications: true
};

function sanitizeText(str, maxLen = 600) {
  if (typeof str !== 'string') return '';
  return str.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

function nowTimeString() {
  const d = new Date();
  return d.toTimeString().slice(0, 5);
}

async function getState() {
  const data = await chrome.storage.local.get(STORAGE_KEY);
  if (!data[STORAGE_KEY]) {
    const initial = {
      activeOrderId: 'BR982347120X',
      detectedPageOrderId: null,
      orders: structuredClone(DEFAULT_ORDERS),
      config: { ...DEFAULT_CONFIG }
    };
    await chrome.storage.local.set({ [STORAGE_KEY]: initial });
    return initial;
  }
  return data[STORAGE_KEY];
}

async function saveState(state) {
  await chrome.storage.local.set({ [STORAGE_KEY]: state });
  await updateBadge(state);
  return state;
}

async function updateBadge(state) {
  try {
    const totalUnread = Object.values(state.orders || {}).reduce(
      (acc, o) => acc + (Number(o.unreadCount) || 0),
      0
    );
    await chrome.action.setBadgeBackgroundColor({ color: '#10B981' });
    await chrome.action.setBadgeText({
      text: totalUnread > 0 ? String(totalUnread) : ''
    });
  } catch (err) {
    console.warn('[SPX Carreteiro] Falha ao atualizar badge:', err);
  }
}

async function syncMessageToSupabase(config, orderId, messageObj) {
  if (config.mode !== 'supabase' || !config.supabaseUrl || !config.supabaseAnonKey) {
    return { synced: false, reason: 'local_mode' };
  }
  const cleanUrl = config.supabaseUrl.replace(/\/+$/, '');
  if (!cleanUrl.startsWith('https://')) {
    return { synced: false, reason: 'invalid_https_url' };
  }
  const endpoint = `${cleanUrl}/rest/v1/messages`;
  const resp = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'apikey': config.supabaseAnonKey,
      'Authorization': `Bearer ${config.supabaseAnonKey}`,
      'Prefer': 'return=minimal'
    },
    body: JSON.stringify({
      order_id: orderId,
      sender: messageObj.sender,
      content: messageObj.text,
      msg_type: messageObj.type || 'text'
    })
  });
  if (!resp.ok) {
    throw new Error(`Supabase HTTP ${resp.status}`);
  }
  return { synced: true };
}

function generateSmartDriverReply(operatorText) {
  const lower = operatorText.toLowerCase();
  if (lower.includes('portão') || lower.includes('portao') || lower.includes('doca') || lower.includes('liberado')) {
    return 'Perfeito! Portão confirmado. Já estou alinhando a carreta para encostar na doca de descarga.';
  }
  if (lower.includes('previsão') || lower.includes('previsao') || lower.includes('quanto tempo') || lower.includes('onde')) {
    return 'Estou mantendo média de 65 km/h sem retenções. Chego no pátio dentro do prazo previsto no GPS!';
  }
  if (lower.includes('localização') || lower.includes('localizacao') || lower.includes('pin')) {
    return 'Recebi o pino exato da doca de descarga! Já atualizei aqui na rota do caminhão. Obrigado!';
  }
  if (lower.includes('descarga') || lower.includes('nota') || lower.includes('nfe')) {
    return 'DANFE e manifesto de carga já estão separados aqui na cabine para conferência na portaria.';
  }
  return 'Combinado! Recebido aqui na cabine. Qualquer alteração no trânsito aviso por aqui.';
}

chrome.runtime.onInstalled.addListener(async () => {
  const state = await getState();
  await updateBadge(state);
  chrome.alarms.create('spx_keepalive_sync', { periodInMinutes: 1 });
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (alarm.name === 'spx_keepalive_sync') {
    const state = await getState();
    await updateBadge(state);
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  (async () => {
    try {
      const state = await getState();

      if (message.type === 'GET_STATE') {
        sendResponse({ ok: true, state });
        return;
      }

      if (message.type === 'ORDER_DETECTED') {
        const orderId = sanitizeText(message.orderId, 32).toUpperCase();
        if (orderId) {
          state.detectedPageOrderId = orderId;
          if (!state.orders[orderId]) {
            state.orders[orderId] = {
              orderId,
              driverName: 'Motorista Designado (SPX)',
              driverPhone: '(11) 99000-0000',
              truckModel: 'Carreta Pesada • Shopee Express',
              plate: 'SPX-2026',
              cargoInfo: 'Carga Consolidada',
              routeLabel: 'Rota detectada via Painel Shopee',
              status: 'Em trânsito',
              progressPercent: 50,
              remainingKm: 28,
              etaMinutes: 40,
              unreadCount: 0,
              messages: [
                {
                  id: `m_${Date.now()}`,
                  sender: 'driver',
                  text: `Canal vinculado automaticamente ao pedido #${orderId}. Estou em rota com a carga.`,
                  timestamp: nowTimeString(),
                  type: 'text',
                  read: true
                }
              ]
            };
          }
          state.activeOrderId = orderId;
          await saveState(state);
        }
        sendResponse({ ok: true, state });
        return;
      }

      if (message.type === 'SET_ACTIVE_ORDER') {
        const orderId = sanitizeText(message.orderId, 32);
        if (state.orders[orderId]) {
          state.activeOrderId = orderId;
          state.orders[orderId].unreadCount = 0;
          state.orders[orderId].messages.forEach((m) => { m.read = true; });
          await saveState(state);
        }
        sendResponse({ ok: true, state });
        return;
      }

      if (message.type === 'SEND_MESSAGE') {
        const orderId = sanitizeText(message.orderId || state.activeOrderId, 32);
        const senderRole = message.sender === 'driver' ? 'driver' : 'operator';
        const cleanText = sanitizeText(message.text, 600);
        const msgType = message.msgType === 'location' ? 'location' : 'text';

        if (!cleanText || !state.orders[orderId]) {
          sendResponse({ ok: false, error: 'Mensagem inválida ou pedido inexistente.' });
          return;
        }

        const newMsg = {
          id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          sender: senderRole,
          text: cleanText,
          timestamp: nowTimeString(),
          type: msgType,
          read: senderRole === 'operator'
        };

        state.orders[orderId].messages.push(newMsg);

        if (senderRole === 'driver') {
          state.orders[orderId].unreadCount = (state.orders[orderId].unreadCount || 0) + 1;
          if (state.config.desktopNotifications) {
            chrome.notifications.create({
              type: 'basic',
              iconUrl: 'icons/icon128.png',
              title: `Motorista ${state.orders[orderId].driverName} (#${orderId})`,
              message: cleanText
            });
          }
        }

        await saveState(state);

        let cloudStatus = { synced: false };
        try {
          cloudStatus = await syncMessageToSupabase(state.config, orderId, newMsg);
        } catch (cloudErr) {
          cloudStatus = { synced: false, error: cloudErr.message };
        }

        sendResponse({ ok: true, state, cloudStatus });
        return;
      }

      if (message.type === 'SIMULATE_DRIVER_REPLY') {
        const orderId = sanitizeText(message.orderId || state.activeOrderId, 32);
        const lastText = sanitizeText(message.lastOperatorText || '', 300);
        if (state.orders[orderId]) {
          const replyText = generateSmartDriverReply(lastText);
          state.orders[orderId].messages.push({
            id: `msg_${Date.now()}_drv`,
            sender: 'driver',
            text: replyText,
            timestamp: nowTimeString(),
            type: 'text',
            read: true
          });
          await saveState(state);
        }
        sendResponse({ ok: true, state });
        return;
      }

      if (message.type === 'UPDATE_GPS') {
        const orderId = sanitizeText(message.orderId || state.activeOrderId, 32);
        const order = state.orders[orderId];
        if (order) {
          const step = Number(message.stepPercent) || 8;
          const nextPct = Math.min(100, Math.max(0, (order.progressPercent || 0) + step));
          order.progressPercent = nextPct;
          order.remainingKm = Math.max(0, Math.round(((100 - nextPct) / 100) * 110));
          order.etaMinutes = Math.max(0, Math.round(order.remainingKm * 1.4));
          order.status = nextPct >= 100 ? 'Chegou na doca' : nextPct >= 90 ? 'Próximo ao destino' : 'Em trânsito';
          await saveState(state);
        }
        sendResponse({ ok: true, state });
        return;
      }

      if (message.type === 'UPDATE_CONFIG') {
        const rawUrl = sanitizeText(message.config?.supabaseUrl || '', 200);
        const safeUrl = !rawUrl || rawUrl.startsWith('https://') ? rawUrl : '';
        state.config = {
          ...state.config,
          mode: message.config?.mode === 'supabase' ? 'supabase' : 'local',
          supabaseUrl: safeUrl,
          supabaseAnonKey: sanitizeText(message.config?.supabaseAnonKey || '', 300),
          autoReplySimulation: Boolean(message.config?.autoReplySimulation),
          desktopNotifications: Boolean(message.config?.desktopNotifications)
        };
        await saveState(state);
        sendResponse({ ok: true, state });
        return;
      }

      if (message.type === 'RESET_DEMO_DATA') {
        const fresh = {
          activeOrderId: 'BR982347120X',
          detectedPageOrderId: null,
          orders: structuredClone(DEFAULT_ORDERS),
          config: state.config
        };
        await saveState(fresh);
        sendResponse({ ok: true, state: fresh });
        return;
      }

      sendResponse({ ok: false, error: 'Ação desconhecida.' });
    } catch (err) {
      console.error('[SPX Carreteiro] Erro no Service Worker:', err);
      sendResponse({ ok: false, error: err.message });
    }
  })();
  return true;
});
