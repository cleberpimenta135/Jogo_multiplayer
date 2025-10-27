2player-distributed

Jogo multiplayer simples para navegador (Node.js + WebSocket). Clientes conectam a um servidor WebSocket que gerencia "salas" e transmite posições entre jogadores.

## Requisitos
- Node.js v14+ instalado

## Instalação e execução
No terminal, dentro da pasta do projeto:
1. Instale dependências:
   npm install
2. Inicie o servidor:
   npm start

O servidor deve mostrar algo como:
Servidor rodando em https://localhost:3000

## Como jogar (rápido)
1. Abra o navegador em https://localhost:3000
   - Se o navegador avisar sobre certificado inseguro (self-signed), permita a exceção para prosseguir.
2. Ao conectar será solicitado o nome da sala (prompt). Digite o mesmo nome em várias abas/navegadores para jogar juntos (ex.: `lobby`).
3. Controle seu jogador com as teclas de seta. Todos os jogadores da mesma sala aparecerão no canvas.

## Arquitetura (resumo)
- Servidor Node.js (Express + ws) serve arquivos estáticos e multiplexa mensagens WebSocket.
- Servidor mantém estado em memória (salas, posições). Arquitetura centralizada (single point of failure).

## Dicas e solução de problemas
- Tela preta ou nada aparece:
  - Verifique se o servidor está rodando (`npm start`) e sem erros no terminal.
  - Abra o console do navegador (F12) e cole quaisquer erros aqui para diagnóstico.
  - Faça reload (Ctrl+F5) para forçar recarregar arquivos.
  - Se o prompt não aparecer, clique no botão "Recarregar / Entrar na sala" na página.
- Erro "Cannot find module 'express'":
  - Execute `npm install` no diretório do projeto.
- Conexão bloqueada/porta:
  - Confirme que a porta 3000 está livre e que firewall permite conexões locais.
- Preferir HTTP (evitar aviso de certificado):
  - Modifique o servidor para usar HTTP simples (remova configurações HTTPS se existirem) — posso indicar a alteração caso deseje.

## Evoluções sugeridas
- Usar Redis para matchmaking/estado entre múltiplas instâncias.
- Usar WebRTC para P2P entre navegadores (reduz carga do servidor).
- Persistir histórico em PostgreSQL/MongoDB.
- Adicionar autenticação simples e chat UI.

## Logs do cliente
- O cliente envia logs de erro ao servidor (para ajudar diagnóstico). Verifique o terminal do servidor para mensagens marcadas `[CLIENT-LOG]`.

## Licença
MIT — sinta-se livre para estudar e modificar.
