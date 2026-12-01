'use strict';

function refresh() {
  chrome.runtime.sendMessage({ type: 'popup-status' }, (st) => {
    if (!st) return;
    const dApp = document.getElementById('d-app');
    const tApp = document.getElementById('t-app');
    const dPoe = document.getElementById('d-poe');
    const tPoe = document.getElementById('t-poe');
    const dLive = document.getElementById('d-live');
    const tLive = document.getElementById('t-live');

    dApp.className = 'dot' + (st.appConnected ? ' ok' : '');
    tApp.textContent = st.appConnected ? `Guia do Exilado conectado (:${st.port})` : 'Aguardando Guia do Exilado abrir…';

    dPoe.className = 'dot' + (st.loggedIn ? ' ok' : '');
    tPoe.textContent = st.loggedIn ? 'Logado em pathofexile.com' : 'Não logado em pathofexile.com';

    const n = Number(st.liveTabCount || 0);
    dLive.className = 'dot' + (n > 0 ? ' ok' : '');
    tLive.textContent = n > 0 ? `${n} aba(s) Live Search ativa(s)` : 'Nenhuma aba /live aberta';
  });
}

document.getElementById('reconn').addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'popup-reconnect' }, () => setTimeout(refresh, 400));
});

refresh();
