// Tools run in the browser. Release file previews and timers on dialog close.
(() => {
  const dialog = document.getElementById('detailModal');
  const body = document.getElementById('detailContent');
  const get = selector => body.querySelector(selector);
  const use = html => { body.innerHTML = html; };
  const result = text => { get('output').textContent = text; };
  const linkTo = (selector, title) => {
    const link = document.createElement('a');
    link.href = document.querySelector(selector).href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = `${title} ↗`;
    body.append(link);
  };
  const scenes = [
    ['蓝屿', 'atlas', ['#050818','#0A2886','#185BE0','#3A8AFB','#73CBFF']],
    ['余烬', 'ember', ['#1D0821','#5B1B42','#B03943','#ED724E','#FFB376']],
    ['潮汐', 'tide', ['#040C1E','#043149','#037C8B','#31BAAA','#82EEDC']]
  ];
  function artwork(palette = false) {
    use('<img alt=""><button type="button">切换星球 →</button><div class="swatches"></div><output></output>');
    let current = Number(document.getElementById('home').dataset.world || 0);
    const show = () => {
      const [title, name, colors] = scenes[current];
      get('img').src = `assets/space/${name}.webp`;
      get('img').alt = title;
      result(palette ? `${title} · 点击色块复制色值` : `${title} · 0${current + 1} / 03`);
      if (!palette) return;
      const swatches = get('.swatches');
      swatches.replaceChildren();
      colors.forEach(hex => {
        const button = document.createElement('button');
        button.style.setProperty('--swatch',hex);
        button.textContent = hex;
        button.addEventListener('click', async () => {
          const status = get('output');
          try { await navigator.clipboard.writeText(hex); status.textContent = `已复制 ${hex}`; }
          catch { status.textContent = `请手动复制 ${hex}`; }
        });
        swatches.append(button);
      });
    };
    get('button').onclick = () => { current = (current + 1) % scenes.length; show(); };
    show();
  }
  // Keep the countdown when the panel is dismissed, without a background interval.
  let remaining = 1500, deadline = 0;
  const panels = {
    print() {
      use(`<p>输入切片软件估算的重量和每公斤材料价格。不含电费、损耗与人工。</p>
        <label>耗材重量（克）<input type="number" min="0" step="any" value="100"></label>
        <label>材料单价（元 / 千克）<input type="number" min="0" step="any" value="80"></label><output></output>`);
      const inputs = [...body.querySelectorAll('input')];
      const calculate = () => {
        const [weight, price] = inputs.map(el=>el.valueAsNumber);
        result(weight >= 0 && price >= 0 ? `预计材料费 ¥${(weight * price / 1000).toFixed(2)}` : '请输入有效的重量与单价');
      };
      inputs.forEach(input => input.oninput = calculate);
      calculate();
    },
    digital() {
      use('<p>蓝屿是我的个人数字空间。你可以回到首页切换星球，或打开下面的项目。</p><a href="#home">蓝屿 · 交互星球</a><a href="#tools">蓝屿 · 浏览小工具</a>');
      body.querySelectorAll('a').forEach(link => link.onclick = () => dialog.close());
      linkTo('.api-project', '松果 API');
    },
    works() { artwork(); },
    palette() { artwork(true); },
    links() {
      linkTo('.artcraft-card','ArtCraft · 创作工具');
      linkTo('.scenery-external','AirPano · 全球全景');
      linkTo('.museum-external','NBFOX · 数字画廊');
    },
    timer() {
      use('<p>25 分钟专注时间。收起面板后仍会计时，刷新页面会重置。</p><div class="timer"></div><button></button><button>重置</button>');
      const [toggle, reset] = body.querySelectorAll('button');
      const tick = () => {
        if (deadline) remaining = Math.max(0, Math.ceil((deadline-Date.now())/1000));
        if (!remaining) deadline = 0;
        get('.timer').textContent = [Math.floor(remaining/60), remaining%60].map(n => String(n).padStart(2,'0')).join(':');
        toggle.textContent = deadline ? '暂停' : remaining === 1500 ? '开始专注' : remaining ? '继续' : '已完成，再来一次';
      };
      toggle.onclick = () => { deadline = deadline ? 0 : Date.now() + (remaining || 1500)*1000; tick(); };
      reset.onclick = () => { deadline = 0; remaining = 1500; tick(); };
      tick();
      const interval = setInterval(tick, 500);
      return () => clearInterval(interval);
    },
    text() {
      use('<label>粘贴文本，在本地统计<textarea rows="7" placeholder="在这里输入…"></textarea></label><output></output><button>清理行首尾空格与空行</button>');
      const input = get('textarea');
      const count = () => result(`${[...input.value].length} 字符 · 去除空白后 ${[...input.value.replace(/\s/g,'')].length} 字符`);
      input.oninput = count;
      get('button').onclick = () => {
        input.value = input.value.split('\n').map(line => line.trim()).filter(Boolean).join('\n');
        count();
      };
      count();
    },
    units() {
      use('<label>输入长度<input type="number" value="1" step="any"></label><label>原单位<select><option value="1">米</option><option value="0.01">厘米</option><option value="0.001">毫米</option><option value="0.0254">英寸</option></select></label><output></output>');
      const update = () => {
        const m = get('input').valueAsNumber * Number(get('select').value);
        const fmt = n => Number(n.toPrecision(7));
        result(Number.isFinite(m) ? `${fmt(m)} 米 = ${fmt(m*100)} 厘米 = ${fmt(m*1000)} 毫米 = ${fmt(m/.0254)} 英寸` : '请输入长度');
      };
      get('select').onchange = get('input').oninput = update;
      update();
    },
    image() {
      use('<label>选择 JPG、PNG 或 WebP 图片（不上传）<input type="file" accept="image/jpeg,image/png,image/webp"></label><output>输出 WebP，最长边 2560 像素，质量 82%</output><div class="download"></div>');
      let url, revision = 0;
      const release = () => { if (url) URL.revokeObjectURL(url); revision++; };
      get('input').onchange = async event => {
        const file = event.target.files[0];
        if (!file) return;
        release();
        const token = revision;
        get('.download').replaceChildren();
        result('正在转换…');
        try {
          const bitmap = await createImageBitmap(file);
          if (revision !== token) { bitmap.close(); return; }
          const canvas = document.createElement('canvas');
          const scale = Math.min(1,2560/Math.max(bitmap.width,bitmap.height));
          canvas.width = Math.max(1, Math.round(bitmap.width*scale));
          canvas.height = Math.max(1, Math.round(bitmap.height*scale));
          canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height);
          bitmap.close();
          const blob = await new Promise(resolve => canvas.toBlob(resolve,'image/webp',.82));
          if (token !== revision) return;
          if (!blob || blob.type !== 'image/webp') throw Error();
          url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.download = file.name.replace(/\.[^.]*$/, '') + '-blue.webp';
          a.href = url;
          a.textContent = '下载图片 ↓';
          result(`${Math.ceil(file.size/1024)} KB → ${Math.ceil(blob.size/1024)} KB`);
          get('.download').append(a);
        } catch { if (token === revision) result('无法转换，请尝试其他图片或支持 WebP 的浏览器。'); }
      };
      return release;
    }
  };
  let dispose;
  dialog.addEventListener('site:detail', event => {
    dispose?.();
    body.replaceChildren();
    dispose = panels[event.detail]();
  });
  dialog.addEventListener('close', () => {
    if (dialog.open) return;
    dispose?.();
    dispose = undefined;
    body.replaceChildren();
  });
})();
