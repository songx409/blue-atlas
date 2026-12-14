(() => {
  const header = document.getElementById('siteHeader');
  const menuToggle = document.querySelector('.menu-toggle');
  const mobilePanel = document.getElementById('mobilePanel');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const setMobileMenu = (open) => {
    header.classList.toggle('menu-open', open);
    mobilePanel.inert = !open;
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? '关闭菜单' : '打开菜单');
  };
  const closeMobileMenu = () => setMobileMenu(false);
  menuToggle.addEventListener('click', () => setMobileMenu(mobilePanel.inert));
  matchMedia('(max-width: 800px)').addEventListener('change', closeMobileMenu);
  mobilePanel.querySelectorAll('a:not([data-filter-link])').forEach(link => {
    link.addEventListener('click', () => { closeMobileMenu(); menuToggle.focus({ preventScroll: true }); });
  });

  const navItems = [...document.querySelectorAll('.nav-item')];
  const setDropdown = (item, mode = '') => {
    item.dataset.openMode = mode;
    item.classList.toggle('open', Boolean(mode));
    item.querySelector('.nav-trigger').setAttribute('aria-expanded', String(Boolean(mode)));
  };
  const closeDropdowns = (except = null) => {
    navItems.forEach(item => { if (item !== except) setDropdown(item); });
  };

  navItems.forEach(item => {
    const trigger = item.querySelector('.nav-trigger');
    item.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'mouse' || item.classList.contains('open')) return;
      if (document.activeElement.closest('.nav-item .dropdown') && !item.contains(document.activeElement)) return;
      closeDropdowns(item);
      setDropdown(item, 'hover');
    });
    item.addEventListener('pointerleave', () => {
      if (!item.querySelector('.dropdown').contains(document.activeElement)) setDropdown(item);
    });
    item.addEventListener('focusout', event => { if (!item.contains(event.relatedTarget)) setDropdown(item); });
    trigger.addEventListener('click', event => {
      const { openMode } = item.dataset;
      closeDropdowns(item);
      setDropdown(item, !openMode || (openMode === 'hover' && event.detail > 0) ? 'button' : '');
    });
  });

  document.addEventListener('click', (event) => {
    if (!event.target.closest('.nav-item')) closeDropdowns();
    if (!event.target.closest('.menu-toggle, .mobile-panel')) closeMobileMenu();
  });

  const applyFilter = (sectionId, filter) => {
    const section = document.getElementById(sectionId);
    if (!section) return;
    const group = section.querySelector('[data-filter-group]');
    group.querySelectorAll('[data-filter]').forEach(button => {
      const selected = button.dataset.filter === filter;
      button.classList.toggle('active', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    const revealed = [];
    section.querySelectorAll('[data-category]').forEach(card => {
      const hidden = filter !== 'all' && card.dataset.category !== filter;
      if (!hidden && card.classList.contains('is-hidden')) revealed.push(card);
      card.classList.toggle('is-hidden', hidden);
    });
    section.dispatchEvent(new CustomEvent('cards:filter', { detail: revealed }));
  };

  document.querySelectorAll('[data-filter-group]').forEach(group => {
    group.querySelectorAll('[data-filter]').forEach(button => button.setAttribute('aria-pressed', String(button.classList.contains('active'))));
    group.addEventListener('click', event => {
      const button = event.target.closest('[data-filter]');
      if (button) applyFilter(group.dataset.filterGroup, button.dataset.filter);
    });
  });

  document.querySelectorAll('[data-filter-link]').forEach(link => {
    link.addEventListener('click', () => {
      const sectionId = link.getAttribute('href').slice(1);
      applyFilter(sectionId, link.dataset.filterLink);
      const section = document.getElementById(sectionId);
      section.tabIndex = -1;
      section.focus({ preventScroll: true });
      closeDropdowns();
      closeMobileMenu();
    });
  });

  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || document.querySelector('dialog[open]')) return;
    const openItem = navItems.find(item => item.classList.contains('open'));
    if (openItem?.contains(document.activeElement)) openItem.querySelector('.nav-trigger').focus({ preventScroll: true });
    closeDropdowns();
    if (!mobilePanel.inert) {
      closeMobileMenu();
      menuToggle.focus({ preventScroll: true });
    }
  });

  const dialogOpeners = new WeakMap();
  const openDialog = (modal, trigger) => {
    if (document.querySelector('dialog[open]')) return;
    if (!mobilePanel.inert) {
      closeMobileMenu();
      if (!trigger || mobilePanel.contains(trigger)) trigger = menuToggle;
    }
    trigger?.focus({ preventScroll: true });
    dialogOpeners.set(modal, trigger ?? document.activeElement);
    modal.showModal();
    modal.scrollTop = 0;
    modal.dispatchEvent(new Event('site:dialog-open'));
  };
  document.querySelectorAll('[data-open-dialog], [data-contact], .search-open').forEach(button => {
    const id = button.dataset.openDialog || (button.matches('[data-contact]') ? 'contactModal' : 'searchModal');
    button.setAttribute('aria-haspopup', 'dialog');
    button.addEventListener('click', () => openDialog(document.getElementById(id), button));
  });
  document.querySelectorAll('dialog').forEach(modal => {
    const restoreFocus = () => {
      const opener = dialogOpeners.get(modal);
      if (opener?.getClientRects().length) opener.focus({ preventScroll: true });
    };
    modal.addEventListener('close', () => {
      if (!modal.open && document.activeElement === document.body) restoreFocus();
    });
    modal.querySelectorAll('.modal-close, .modal-confirm, .search-close').forEach(button => {
      button.addEventListener('click', () => modal.close());
    });
    const isBackdrop = event => {
      if (event.target !== modal) return false;
      const { left, right, top, bottom } = modal.getBoundingClientRect();
      return event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom;
    };
    let backdropPress = false;
    modal.addEventListener('pointerdown', event => { backdropPress = isBackdrop(event); });
    modal.addEventListener('click', event => {
      if (backdropPress && isBackdrop(event)) {
        modal.close();
        restoreFocus();
      }
      backdropPress = false;
    });
  });

  document.querySelectorAll('.email-row').forEach(row => {
    const email = row.querySelector('a span');
    const status = row.querySelector('.copy-status');
    let timeout;
    row.querySelector('.copy-email').addEventListener('click', async () => {
      clearTimeout(timeout);
      try {
        await navigator.clipboard.writeText(email.textContent);
        status.textContent = '邮箱已复制';
      } catch {
        window.getSelection().selectAllChildren(email);
        status.textContent = '请手动复制邮箱';
      }
      timeout = setTimeout(() => { status.textContent = ''; }, 2200);
    });
  });

  const details = document.getElementById('detailModal');
  document.querySelectorAll('[data-detail]').forEach(trigger => {
    trigger.setAttribute('aria-haspopup', 'dialog');
    trigger.addEventListener('click', () => {
      const card = trigger.closest('[data-category]');
      document.getElementById('detailTitle').textContent = card.querySelector('h3, strong').textContent;
      document.getElementById('detailCategory').textContent = card.querySelector('.category-pill, small').textContent;
      details.dispatchEvent(new CustomEvent('site:detail', {detail: trigger.dataset.detail}));
      openDialog(details, trigger);
    });
  });

  const searchModal = document.getElementById('searchModal');
  const searchInput = document.getElementById('searchInput');
  const searchResults = document.getElementById('searchResults');
  const searchable = [...document.querySelectorAll('[data-category]')].map((element) => ({
    title: element.querySelector('h3, strong')?.textContent || '',
    description: element.querySelector('p, .tool-copy > span')?.textContent || '',
    keywords: element.querySelector('.category-pill, small')?.textContent || '',
    section: element.closest('section').id,
    element
  }));

  const sectionNames = { projects: '个人项目', leisure: '娱乐休闲', tools: '分享好物' };
  const renderSearch = () => {
    const keyword = searchInput.value.trim().toLowerCase();
    const matches = keyword ? searchable.filter(item => `${item.title} ${item.description} ${item.keywords} ${sectionNames[item.section]}`.toLowerCase().includes(keyword)) : searchable.slice(0, 5);
    searchResults.replaceChildren();
    if (!matches.length) {
      const message = document.createElement('div');
      message.className = 'search-empty';
      message.setAttribute('role', 'status');
      message.textContent = keyword ? '没有找到相关卡片，试试“打印”“设计”或“游戏”。' : '输入关键词，探索这个小小的数字空间。';
      searchResults.append(message);
    }
    matches.forEach(item => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'search-result';
      [['span', sectionNames[item.section]], ['b', item.title], ['small', '前往查看 ↗']].forEach(([tag, text]) => {
        const label = document.createElement(tag);
        label.textContent = text;
        button.append(label);
      });
      button.addEventListener('click', () => {
        applyFilter(item.section, 'all');
        searchModal.close();
        const target = item.element.matches('a, button') ? item.element : item.element.querySelector('button, a');
        target?.focus({ preventScroll: true });
        item.element.scrollIntoView({ behavior: reduceMotion.matches ? 'instant' : 'smooth', block: 'center' });
        if (!reduceMotion.matches) item.element.animate([
          { borderColor: 'rgba(124,166,255,.9)' },
          { borderColor: 'rgba(255,255,255,.09)' }
        ], { duration: 1800, easing: 'ease-out' });
      });
      searchResults.appendChild(button);
    });
  };
  searchModal.addEventListener('site:dialog-open', () => {
    searchInput.value = '';
    renderSearch();
    searchInput.focus();
  });
  searchResults.addEventListener('keydown', event => {
    if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === 'ArrowDown' ? event.target.nextElementSibling : event.target.previousElementSibling;
    (next || searchInput).focus();
  });
  searchInput.addEventListener('input', renderSearch);
  searchInput.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      searchModal.close();
      return;
    }
    if (!['Enter', 'ArrowDown'].includes(event.key)) return;
    const first = searchResults.querySelector('button');
    if (!first) return;
    event.preventDefault();
    if (event.key === 'Enter') first.click();
    else first.focus();
  });

  const sceneryModal = document.getElementById('sceneryModal');
  const sceneryImages = [...document.getElementById('scenerySlides').content.querySelectorAll('img')];
  const sceneryPreview = document.getElementById('sceneryPreview');
  const sceneryCounter = document.getElementById('sceneryCounter');
  const sceneryImage = document.getElementById('sceneryImage');
  const sceneryCaption = document.getElementById('sceneryCaption');
  const countLabel = (index, size) => [index + 1, size].map(n => String(n).padStart(2, '0')).join(' / ');
  const setPhoto = (image, url, label) => {
    if (image.getAttribute('src') !== url) image.src = url;
    image.alt = label;
  };
  const setupGallery = (modal, { prev, next, size, render, start = () => 0 }) => {
    let index = 0;
    let touchStart;
    const stage = modal.querySelector('figure');
    stage.addEventListener('touchstart', event => {touchStart = event.touches.length === 1 ? event.touches[0] : null;}, { passive:true });
    stage.addEventListener('touchend', event => {
      if (!touchStart) return;
      const dx = event.changedTouches[0].clientX - touchStart.clientX;
      const dy = event.changedTouches[0].clientY - touchStart.clientY;
      if (Math.abs(dx) > Math.max(48, Math.abs(dy)*1.4)) show(index + (dx < 0 ? 1 : -1));
      touchStart = null;
    });
    const show = value => {
      index = (value + size) % size;
      render(index);
      if (!reduceMotion.matches) stage.querySelector('img').animate([{ opacity:.42 }, { opacity:1 }], {duration:340});
    };
    modal.addEventListener('site:dialog-open', () => show(start(index)));
    prev.addEventListener('click', () => show(index - 1));
    next.addEventListener('click', () => show(index + 1));
    modal.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      show(index + (event.key === 'ArrowLeft' ? -1 : 1));
    });
  };
  let sceneryIndex = 0;
  let previewTimer;
  let previewVisible = false;
  const schedulePreview = () => {
    clearInterval(previewTimer);
    if (!previewVisible || document.hidden || reduceMotion.matches || sceneryModal.open) return;
    previewTimer = setInterval(() => {
      sceneryIndex = (sceneryIndex + 1) % sceneryImages.length;
      const photo = sceneryImages[sceneryIndex];
      setPhoto(sceneryPreview, photo.getAttribute('src'), photo.alt);
      sceneryCounter.textContent = countLabel(sceneryIndex, sceneryImages.length);
    }, 4800);
  };
  new IntersectionObserver(([entry]) => { previewVisible = entry.isIntersecting; schedulePreview(); }, { threshold: .12 }).observe(sceneryPreview);
  document.addEventListener('visibilitychange', schedulePreview);
  reduceMotion.addEventListener('change', schedulePreview);
  sceneryModal.addEventListener('site:dialog-open', schedulePreview);
  sceneryModal.addEventListener('close', schedulePreview);
  setupGallery(sceneryModal, {
    prev: document.getElementById('sceneryPrev'), next: document.getElementById('sceneryNext'),
    size: sceneryImages.length, start: () => sceneryIndex,
    render(index) {
      const photo = sceneryImages[index];
      setPhoto(sceneryImage, photo.getAttribute('src'), photo.alt);
      sceneryCaption.textContent = `${photo.alt} · ${countLabel(index, sceneryImages.length)}`;
    }
  });

  const museumModal = document.getElementById('museumModal');
  const museumWorks = [
    {url:'assets/cards/museum.webp',title:'Mona Lisa',meta:'Leonardo da Vinci · c. 1503–1506'},
    {url:'https://commons.wikimedia.org/wiki/Special:FilePath/Vincent%20van%20Gogh%20-%20Starry%20Night%20-%20Google%20Art%20Project.jpg',title:'The Starry Night',meta:'Vincent van Gogh · 1889'},
    {url:'https://commons.wikimedia.org/wiki/Special:FilePath/The%20Scream.jpg',title:'The Scream',meta:'Edvard Munch · 1893'},
    {url:'https://commons.wikimedia.org/wiki/Special:FilePath/Claude_Monet%2C%20Impression%2C%20soleil%20levant.jpg',title:'Impression, Sunrise',meta:'Claude Monet · 1872'},
    {url:'https://commons.wikimedia.org/wiki/Special:FilePath/Meisje_met_de_parel.jpg',title:'Girl with a Pearl Earring',meta:'Johannes Vermeer · c. 1665'}
  ];
  const museumImage = document.getElementById('museumImage');
  const museumImageStatus = document.getElementById('museumImageStatus');
  const museumArtworkTitle = document.getElementById('museumArtworkTitle');
  const museumArtworkMeta = document.getElementById('museumArtworkMeta');
  const museumCounter = document.getElementById('museumCounter');
  museumImage.addEventListener('error', () => {
    museumImage.hidden = true;
    museumImageStatus.hidden = false;
    museumImageStatus.textContent = '这幅作品暂时无法加载，可以切换作品或打开完整画廊。';
  });
  setupGallery(museumModal, {
    prev: document.getElementById('museumPrev'), next: document.getElementById('museumNext'),
    size: museumWorks.length, start: index => index,
    render(index) {
      const work = museumWorks[index];
      if (museumImage.hidden) museumImage.removeAttribute('src');
      museumImageStatus.hidden = true;
      museumImage.hidden = false;
      setPhoto(museumImage, work.url, work.title);
      museumArtworkTitle.textContent = work.title;
      museumArtworkMeta.textContent = work.meta;
      museumCounter.textContent = countLabel(index, museumWorks.length);
    }
  });

  document.addEventListener('keydown', event => {
    if (event.key !== '/' || event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return;
    if (document.activeElement?.matches('input, textarea, select') || document.activeElement?.isContentEditable) return;
    event.preventDefault();
    openDialog(searchModal);
  });

  const sections = [...document.querySelectorAll('main section[id]:not(#explore)')];
  const navLinks = document.querySelectorAll('.desktop-nav > a.nav-link');
  const progressBar = document.getElementById('scrollProgress');
  let scrollFrame = 0;
  let activeSection;
  const updateOnScroll = () => {
    scrollFrame = 0;
    const max = document.documentElement.scrollHeight - innerHeight;
    const current = sections.findLast(section => section.getBoundingClientRect().top <= 250)?.id || 'home';
    header.classList.toggle('scrolled', scrollY > 30);
    progressBar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
    if (current === activeSection) return;
    activeSection = current;
    navLinks.forEach(link => {
      const active = link.hash === `#${current}`;
      link.classList.toggle('active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    navItems.forEach(item => {
      const active = !!item.querySelector(`.dropdown a[href="#${current}"]`);
      item.querySelector('.nav-trigger').classList.toggle('active', active);
    });
  };
  const scheduleScrollUpdate = () => {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateOnScroll);
  };
  window.addEventListener('scroll', scheduleScrollUpdate, { passive: true });
  window.addEventListener('resize', scheduleScrollUpdate);
  new ResizeObserver(scheduleScrollUpdate).observe(document.querySelector('main'));
  updateOnScroll();

  // Card light follows the pointer without changing layout or transform.
  document.querySelectorAll('.project-card, .leisure-card, .tool-card').forEach(card => {
    card.addEventListener('pointermove', event => {
      const rect = card.getBoundingClientRect();
      card.style.setProperty('--mx', `${event.clientX - rect.left}px`);
      card.style.setProperty('--my', `${event.clientY - rect.top}px`);
    });
  });

})();


