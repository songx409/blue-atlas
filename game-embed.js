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

  async function start(button, lightweight = false) {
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
    let timer;
    function ready() {
      if (signal.aborted || status.hidden) return;
      clearTimeout(timer);
      status.hidden = true;
      frame.focus();
    }
    signal.addEventListener('abort', () => clearTimeout(timer));
    window.addEventListener('message', event => {
      if (!frame.isConnected || event.source !== frame.contentWindow) return;
      if (event.data === 'arcade:failed') failed();
      if (event.data === 'arcade:ready') ready();
    }, {signal});

    // Verify the self-contained document before showing it. A failed iframe
    // navigation can also emit load, and older cached games lack our bridge.
    const path = `assets/arcade/${game}.html`;
    for (let attempt = 0; attempt < 2; attempt++) {
      const request = new AbortController();
      signal.addEventListener('abort', () => request.abort(), {once:true});
      timer = setTimeout(() => request.abort(), 5000);
      try {
        const url = attempt ? `${path}?retry=${Date.now()}` : `${path}?v=12`;
        const response = await fetch(url, {signal:request.signal});
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const html = await response.text();
        if (!html.includes('<!-- Source: https://github.com/') || !/<\/html>/i.test(html)) {
          throw new Error('Invalid game document');
        }
        if (signal.aborted) return;
        clearTimeout(timer);
        timer = setTimeout(failed, 8000);
        status.textContent = '正在启动游戏…';
        frame.addEventListener('load', ready, {once:true});
        frame.srcdoc = html;
        screen.append(frame);
        return;
      } catch (error) {
        clearTimeout(timer);
        if (signal.aborted) return;
        console.warn('Arcade load failed:', game, error);
        status.textContent = '连接中断，正在重试…';
      }
    }
    failed();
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
