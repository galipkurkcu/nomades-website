'use strict';
(() => {
  const menuButton = document.querySelector('.menu-toggle');
  const menu = document.getElementById('mobile-menu');
  function closeMenu() {
    if (!menuButton || !menu) return;
    menuButton.setAttribute('aria-expanded', 'false');
    menu.hidden = true;
  }
  menuButton?.addEventListener('click', () => {
    const open = menuButton.getAttribute('aria-expanded') !== 'true';
    menuButton.setAttribute('aria-expanded', String(open));
    menu.hidden = !open;
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menuButton?.getAttribute('aria-expanded') === 'true') {
      closeMenu();
      menuButton.focus();
    }
  });
  window.matchMedia('(min-width: 761px)').addEventListener('change', closeMenu);
  const storyLinks = [...document.querySelectorAll('[data-story-link]')];
  const storySections = [...document.querySelectorAll('[data-story-section]')];
  const storyNav = document.querySelector('.story-nav');
  if (storyNav && storySections.length) {
    let storyFrame = 0;
    function updateChapter() {
      storyFrame = 0;
      const threshold = storyNav.getBoundingClientRect().height + 110;
      let current = storySections[0];
      for (const section of storySections) {
        if (section.getBoundingClientRect().top <= threshold) current = section;
      }
      storyLinks.forEach(link => {
        if (link.hash === `#${current.id}`) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }
    function queueChapter() {
      if (!storyFrame) storyFrame = requestAnimationFrame(updateChapter);
    }
    window.addEventListener('scroll', queueChapter, { passive: true });
    window.addEventListener('resize', queueChapter, { passive: true });
    window.addEventListener('hashchange', queueChapter);
    if ('ResizeObserver' in window) new ResizeObserver(queueChapter).observe(document.body);
    updateChapter();
  }
  const search = document.querySelector('[data-filter]');
  const rows = [...document.querySelectorAll('.center-row')];
  const empty = document.querySelector('.no-results');
  const normalize = value => value.toLocaleLowerCase(document.documentElement.lang).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i');
  search?.addEventListener('input', () => {
    const query = normalize(search.value.trim());
    let matches = 0;
    rows.forEach(row => {
      row.hidden = !normalize(row.textContent).includes(query);
      if (!row.hidden) matches++;
    });
    if (empty) empty.hidden = matches > 0;
    const count = document.querySelector('[data-result-count]');
    if (count) count.textContent = String(matches).padStart(2, '0');
    rows.forEach(row => document.querySelector(`[data-pin="${row.dataset.center}"]`)?.classList.toggle('is-filtered', row.hidden));
  });
  const selectedLabel = document.querySelector('[data-selected-center]');
  const mapLink = document.querySelector('[data-map-link]');
  rows.forEach(row => row.addEventListener('click', () => {
    rows.forEach(item => {
      const selected = item === row;
      item.classList.toggle('is-selected', selected);
      item.setAttribute('aria-pressed', String(selected));
    });
    document.querySelectorAll('[data-pin]').forEach(pin => pin.classList.toggle('is-selected', pin.dataset.pin === row.dataset.center));
    if (selectedLabel) selectedLabel.textContent = row.querySelector('.center-row-name').textContent;
    if (mapLink) mapLink.href = row.dataset.url;
  }));
  const heroVariants = new Set(['sculpture', 'cinema', 'architecture']);
  const requestedHero = new URLSearchParams(window.location.search).get('hero');
  if (heroVariants.has(requestedHero)) {
    document.querySelector('.home-hero')?.setAttribute('data-hero-variant', requestedHero);
  }
  const heroTabs = [...document.querySelectorAll('[data-hero-choice]')];
  function chooseHero(tab, focus = false) {
    heroTabs.forEach(item => {
      const selected = item === tab;
      item.setAttribute('aria-selected', String(selected));
      item.tabIndex = selected ? 0 : -1;
      const panel = document.getElementById(item.getAttribute('aria-controls'));
      if (panel) panel.hidden = !selected;
    });
    // Original texture masking measures the newly visible copy after a tab change.
    window.dispatchEvent(new Event('resize'));
    if (focus) tab.focus();
  }
  heroTabs.forEach((tab, index) => {
    tab.addEventListener('click', () => chooseHero(tab));
    tab.addEventListener('keydown', event => {
      let next = index;
      if (event.key === 'ArrowRight') next = (index + 1) % heroTabs.length;
      else if (event.key === 'ArrowLeft') next = (index - 1 + heroTabs.length) % heroTabs.length;
      else if (event.key === 'Home') next = 0;
      else if (event.key === 'End') next = heroTabs.length - 1;
      else return;
      event.preventDefault();
      chooseHero(heroTabs[next], true);
    });
  });
  const expandingHeroes = [...document.querySelectorAll('[data-hero-variant="cinema"]')];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let mediaFrame = 0;
  function updateMediaExpansion() {
    mediaFrame = 0;
    expandingHeroes.forEach(hero => {
      if (hero.closest('[hidden]')) return;
      const progress = reduceMotion.matches ? 1 : Math.max(0, Math.min(1, -hero.getBoundingClientRect().top / 240));
      hero.style.setProperty('--hero-expansion', progress.toFixed(3));
    });
  }
  window.addEventListener('scroll', () => {
    if (!mediaFrame) mediaFrame = requestAnimationFrame(updateMediaExpansion);
  }, { passive: true });
  reduceMotion.addEventListener('change', updateMediaExpansion);
  updateMediaExpansion();
  // Feature accordion: every description remains native, searchable HTML.
  document.querySelectorAll('[data-explorer]').forEach(explorer => {
    const items = [...explorer.querySelectorAll('[data-explorer-item]')];
    const frames = [...explorer.querySelectorAll('[data-explorer-frame]')];
    explorer.classList.add('is-enhanced');
    items.forEach(item => item.addEventListener('toggle', () => {
      if (!item.open) return;
      items.forEach(other => { if (other !== item) other.open = false; });
      frames.forEach(frame => { frame.hidden = frame.dataset.explorerFrame !== item.dataset.explorerItem; });
      window.dispatchEvent(new Event('resize'));
    }));
  });
  const lightbox = document.querySelector('.image-lightbox');
  if (lightbox && typeof lightbox.showModal === 'function') {
    document.querySelectorAll('[data-image-open]').forEach(link => link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      const image = lightbox.querySelector('img');
      image.src = link.href;
      image.alt = link.dataset.caption || link.querySelector('img').alt;
      lightbox.querySelector('figcaption').textContent = image.alt;
      lightbox.showModal();
    }));
    lightbox.addEventListener('click', event => { if (event.target === lightbox) lightbox.close(); });
    lightbox.addEventListener('close', () => { lightbox.querySelector('img').removeAttribute('src'); });
  }
  // A quiet local highlight; the original page-wide cursor light stays untouched.
  const cardMotion = window.matchMedia('(hover: hover) and (pointer: fine)');
  document.querySelectorAll('[data-card-light]').forEach(card => {
    let frame = 0, x = 0, y = 0;
    card.addEventListener('pointermove', event => {
      if (!cardMotion.matches || reduceMotion.matches || event.pointerType === 'touch') return;
      const bounds = card.getBoundingClientRect();
      x = event.clientX - bounds.left;
      y = event.clientY - bounds.top;
      if (!frame) frame = requestAnimationFrame(() => {
        frame = 0;
        card.style.setProperty('--card-x', `${x}px`);
        card.style.setProperty('--card-y', `${y}px`);
      });
    }, { passive: true });
    card.addEventListener('pointerleave', () => { cancelAnimationFrame(frame); frame = 0; });
  });
  const form = document.querySelector('[data-demo-form]');
  const message = form?.querySelector('textarea');
  message?.addEventListener('input', () => {
    form.querySelector('.character-count').textContent = `${message.value.length} / 250`;
  });
  form?.addEventListener('submit', event => {
    event.preventDefault();
    const note = form.querySelector('.preview-note');
    note.style.color = '#ff9f65';
    note.setAttribute('tabindex', '-1');
    note.focus();
  });
})();
