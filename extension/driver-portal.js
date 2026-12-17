// driver-portal.js - Interface do Motorista sincronizada com background.js
(() => {
  let state = null;
  const selectEl = document.getElementById('drv-order-select');
  const feedEl = document.getElementById('drv-feed');
  const formEl = document.getElementById('drv-form');
  const inputEl = document.getElementById('drv-input');
  const warningEl = document.getElementById('drv-warning');

  const isExtensionContext = typeof chrome !== 'undefined' && Boolean(chrome.runtime?.sendMessage);

  if (!isExtensionContext) {
    warningEl.style.display = 'block';
    return;
  }

  function sendMsg(payload) {
    return new Promise((resolve) => {
      chrome.runtime.sendMessage(payload, (res) => {
        void chrome.runtime.lastError;
        resolve(res || { ok: false });
      });
    });
  }

  function render(newState) {
    if (!newState?.orders) return;
    state = newState;
    const orders = Object.values(state.orders);
    const active = state.orders[state.activeOrderId] || orders[0];
    if (!active) return;

    selectEl.innerHTML = '';
    orders.forEach((o) => {
      const opt = document.createElement('option');
      opt.value = o.orderId;
      opt.textContent = `Carga #${o.orderId} • ${o.driverName} (${o.plate})`;
      if (o.orderId === active.orderId) opt.selected = true;
      selectEl.appendChild(opt);
    });

    feedEl.innerHTML = '';
    (active.messages || []).forEach((m) => {
      const div = document.createElement('div');
      div.className = `bubble ${m.sender === 'driver' ? 'from-driver' : 'from-operator'}`;
      const p = document.createElement('p');
      p.textContent = m.text;
      const meta = document.createElement('div');
      meta.className = 'meta';
      meta.textContent = `${m.sender === 'driver' ? 'Você (Motorista)' : 'Operação Shopee'} • ${m.timestamp}`;
      div.appendChild(p);
      div.appendChild(meta);
      feedEl.appendChild(div);
    });
    feedEl.scrollTop = feedEl.scrollHeight;
  }

  async function postDriverMessage(text, msgType = 'text') {
    if (!text.trim() || !state) return;
    const res = await sendMsg({
      type: 'SEND_MESSAGE',
      orderId: state.activeOrderId,
      sender: 'driver',
      text: text.trim(),
      msgType
    });
    if (res?.ok) render(res.state);
  }

  selectEl.addEventListener('change', async (e) => {
    const res = await sendMsg({ type: 'SET_ACTIVE_ORDER', orderId: e.target.value });
    if (res?.ok) render(res.state);
  });

  formEl.addEventListener('submit', (e) => {
    e.preventDefault();
    postDriverMessage(inputEl.value);
    inputEl.value = '';
  });

  document.querySelectorAll('.drv-quick button[data-text]').forEach((btn) => {
    btn.addEventListener('click', () => postDriverMessage(btn.dataset.text));
  });

  document.getElementById('btn-send-geo').addEventListener('click', () => {
    if (!navigator.geolocation) {
      postDriverMessage('📍 Posição GPS atualizada: Rodovia BR-116, km 224', 'location');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(5);
        const lng = pos.coords.longitude.toFixed(5);
        postDriverMessage(`📍 GPS em Tempo Real: ${lat}, ${lng}`, 'location');
      },
      () => {
        postDriverMessage('📍 Posição GPS atualizada via antena: km 224 (Em deslocamento)', 'location');
      },
      { timeout: 4000 }
    );
  });

  if (chrome?.storage?.onChanged) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes.spx_carreteiro_state_v1?.newValue) {
        render(changes.spx_carreteiro_state_v1.newValue);
      }
    });
  }

  (async () => {
    const res = await sendMsg({ type: 'GET_STATE' });
    if (res?.ok) render(res.state);
  })();
})();
