// Nota: DOM = Document Object Model.
// O navegador cria uma árvore de nós a partir do HTML; JavaScript usa o DOM para ler/alterar elementos,
// estilos e conteúdo da página em tempo real. É por isso que este script espera pelo evento
// DOMContentLoaded antes de acessar elementos como #game e #info — assim garantimos que eles existem.

// Este projeto é distribuído no sentido amplo: clientes e servidor são processos separados
// que se comunicam pela rede (WebSocket). Porém a arquitetura é centralizada:
// - O servidor WebSocket faz pareamento e encaminha mensagens (single point of failure).
// - Estado e pareamento são mantidos em memória no servidor (sem persistência).
// Se quiser torná-lo mais distribuído / resiliente considere:
// - Redis para compartilhar estado e matchmaking entre várias instâncias de servidor.
// - Balanceamento de carga e múltiplas instâncias do servidor (stateless quando possível).
// - WebRTC para comunicação P2P direta entre navegadores (reduz carga do servidor).
// - Persistência em PostgreSQL/MongoDB para histórico/recuperação.
// ...existing code...

window.addEventListener('DOMContentLoaded', () => {
  const info = document.getElementById('info');
  const canvas = document.getElementById('game');
  if (!info || !canvas) {
    console.error('Elementos #info ou #game não encontrados no DOM. Verifique index.html.');
    if (info) info.textContent = 'Erro: elementos da página não encontrados.';
    return;
  }

  const ctx = canvas.getContext && canvas.getContext('2d');
  if (!ctx) {
    info.textContent = 'Erro: canvas 2D não suportado neste navegador.';
    console.error('context2d não disponível.');
    return;
  }

  let myId = null;
  let room = null;
  const players = {}; // id -> { x,y }
  const keys = { ArrowUp:false, ArrowDown:false, ArrowLeft:false, ArrowRight:false };
  const speed = 3;

  let ws;
  let logBuffer = [];

  try {
    ws = new WebSocket((location.protocol === 'https:' ? 'wss' : 'ws') + '://' + location.host);
  } catch (err) {
    info.textContent = 'Erro ao criar WebSocket: ' + err.message;
    console.error(err);
    return;
  }

  // envia logs ao servidor; buffer caso ws ainda não aberto
  function sendClientLog(level, payload) {
    const entry = {
      type: 'clientLog',
      level,
      payload,
      ts: new Date().toISOString(),
      ua: navigator.userAgent
    };
    const str = JSON.stringify(entry);
    if (ws && ws.readyState === WebSocket.OPEN) {
      try { ws.send(str); } catch (e) { console.error('Falha ao enviar log:', e); }
    } else {
      logBuffer.push(str);
      // limitar buffer para evitar memory leak
      if (logBuffer.length > 100) logBuffer.shift();
    }
  }

  // ao abrir, esvaziar buffer de logs
  ws.addEventListener('open', () => {
    try {
      const chosen = prompt('Digite o nome da sala para entrar (mesma sala para jogar juntos):', 'lobby');
      room = chosen && chosen.trim() ? chosen.trim() : 'lobby';
      ws.send(JSON.stringify({ type: 'join', room }));
      info.textContent = 'Conectado. Entrando na sala ' + room + '...';
    } catch (e) {
      console.error('Erro ao enviar join:', e);
    }
    // enviar logs pendentes
    if (logBuffer.length) {
      logBuffer.forEach(s => {
        try { ws.send(s); } catch (e) { /* ignora */ }
      });
      logBuffer = [];
    }
  });

  ws.addEventListener('error', (ev) => {
    info.textContent = 'Erro de conexão WebSocket. Veja console para detalhes.';
    console.error('WebSocket error', ev);
  });

  ws.addEventListener('close', () => {
    info.textContent = 'Conexão fechada. Recarregue a página para tentar novamente.';
  });

  ws.addEventListener('message', (ev) => {
    let data;
    try { data = JSON.parse(ev.data); } catch (e) { return; }

    if (data.type === 'assign') {
      myId = data.id;
      players[myId] = { x: data.x, y: data.y };
      info.textContent = `Você entrou na sala "${data.room}". Seu id: ${myId}`;
    } else if (data.type === 'existing') {
      (data.players || []).forEach(p => { players[p.id] = { x: p.x, y: p.y }; });
    } else if (data.type === 'playerJoined') {
      players[data.id] = { x: data.x, y: data.y };
    } else if (data.type === 'pos') {
      if (!players[data.id]) players[data.id] = { x: data.x, y: data.y };
      else { players[data.id].x = data.x; players[data.id].y = data.y; }
    } else if (data.type === 'playerLeft') {
      delete players[data.id];
    } else if (data.type === 'chat') {
      console.log('chat', data.id, data.text);
    }
  });

  // teclado
  window.addEventListener('keydown', (e) => {
    if (e.key in keys) { keys[e.key] = true; e.preventDefault(); }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key in keys) { keys[e.key] = false; e.preventDefault(); }
  });

  function update() {
    if (!myId) return;
    const me = players[myId];
    if (!me) return;

    if (keys.ArrowUp) me.y -= speed;
    if (keys.ArrowDown) me.y += speed;
    if (keys.ArrowLeft) me.x -= speed;
    if (keys.ArrowRight) me.x += speed;

    me.x = Math.max(16, Math.min(canvas.width - 16, me.x));
    me.y = Math.max(16, Math.min(canvas.height - 16, me.y));

    if (ws && ws.readyState === WebSocket.OPEN) {
      try { ws.send(JSON.stringify({ type: 'pos', x: me.x, y: me.y })); } catch (e) { console.error('Erro ao enviar pos:', e); }
    }
  }

  function draw() {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    Object.keys(players).forEach((id) => {
      const p = players[id];
      if (!p) return;
      ctx.fillStyle = (id === myId) ? '#4caf50' : '#f44336';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = '10px Arial';
      ctx.fillText(id, p.x - 8, p.y - 18);
    });
  }

  function loop() {
    try { update(); draw(); } catch (e) { console.error('Erro no loop:', e); }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
});

// captura global de erros para ajudar debug (opcional)
window.addEventListener('error', (ev) => {
  console.error('Global error:', ev.message, 'at', ev.filename + ':' + ev.lineno);
});

// Este exemplo NÃO usa banco de dados persistente; servidor mantém estado em memória.
// Para escala/alta disponibilidade considere Redis e múltiplas instâncias do servidor.
