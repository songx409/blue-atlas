(() => {
  const modal = document.getElementById('gameModal');
  const player = modal.querySelector('.game-player');
  const screen = player.querySelector('.game-screen');
  let selected;

  function start(button) {
    selected = button;
    const frame = document.createElement('iframe');
    frame.title = button.querySelector('strong').textContent;
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.src = `assets/arcade/${button.dataset.game}.html`;
    frame.addEventListener('load', () => {
      if (frame.isConnected && modal.open) frame.focus();
    });
    player.querySelector('strong').textContent = frame.title;
    modal.classList.add('playing');
    player.hidden = false;
    screen.replaceChildren(frame);
    modal.scrollTop = 0;
  }

  function stop() {
    screen.replaceChildren();
    player.hidden = true;
    modal.classList.remove('playing');
    if (modal.open) selected?.focus();
    selected = null;
  }

  modal.querySelectorAll('[data-game]').forEach(button => {
    button.addEventListener('click', () => start(button));
  });
  document.getElementById('gameRestart').addEventListener('click', () => start(selected));
  document.getElementById('gameBack').addEventListener('click', stop);
  modal.addEventListener('close', stop);
})();
