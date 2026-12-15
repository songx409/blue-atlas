(() => {
  const modal = document.getElementById('gameModal');
  const player = modal.querySelector('.game-player');
  const screen = player.querySelector('.game-screen');
  const status = player.querySelector('.game-status');
  const mode = document.getElementById('gameMode');
  const gpuGames = new Set(['ink', 'qingyun', 'nova']);
  let selected, lite, session;

  function supports3D() {
    try {
      const gl = document.createElement('canvas').getContext('webgl2');
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
      return Boolean(gl);
    } catch { return false; }
  }

  function cleanup() {
    session?.abort();
    screen.replaceChildren();
    status.hidden = true;
  }

  function start(button, lightweight = false) {
    cleanup();
    selected = button;
    const game = button.dataset.game;
    session = new AbortController();
    const {signal} = session;
    const title = button.querySelector('strong').textContent;
    player.querySelector('strong').textContent = title;
    modal.classList.add('playing');
    player.hidden = false;
    modal.scrollTop = 0;
    mode.hidden = !gpuGames.has(game);
    lite = lightweight || (!mode.hidden && !supports3D());
    mode.textContent = lite ? '3D 版' : '轻量版';
    if (lite) {
      window.playArcadeLite(screen, game, signal);
      return;
    }

    status.textContent = '正在载入游戏…';
    status.hidden = false;
    const frame = document.createElement('iframe');
    frame.title = title;
    frame.setAttribute('sandbox', game === 'qingyun' ? 'allow-scripts allow-pointer-lock' : 'allow-scripts');
    function failed() {
      if (signal.aborted) return;
      if (gpuGames.has(game)) return start(button, true);
      cleanup();
      status.textContent = '游戏未能加载，请点击「重开」重试。';
      status.hidden = false;
    }
    const timer = setTimeout(failed, 30000);
    signal.addEventListener('abort', () => clearTimeout(timer));
    window.addEventListener('message', event => {
      if (event.source !== frame.contentWindow) return;
      if (event.data === 'arcade:failed') failed();
      if (event.data === 'arcade:ready') {
        clearTimeout(timer);
        status.hidden = true;
        frame.focus();
      }
    }, {signal});
    frame.src = `assets/arcade/${game}.html?v=11`;
    screen.append(frame);
  }

  function stop() {
    cleanup();
    player.hidden = true;
    modal.classList.remove('playing');
    if (modal.open) selected?.focus();
    selected = null;
  }

  modal.querySelectorAll('[data-game]').forEach(button => {
    button.addEventListener('click', () => start(button));
  });
  mode.addEventListener('click', () => start(selected, !lite));
  document.getElementById('gameRestart').addEventListener('click', () => start(selected, lite));
  document.getElementById('gameBack').addEventListener('click', stop);
  modal.addEventListener('close', stop);
})();
