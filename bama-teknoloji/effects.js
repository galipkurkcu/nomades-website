'use strict';
(() => {
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const precisePointer = window.matchMedia('(hover: hover) and (pointer: fine)');

  const pattern = document.querySelector('.ambient-pattern');
  const patternStage = pattern?.querySelector('[data-pattern-stage]');
  const apertureClear = document.getElementById('bama-aperture-clear');
  const detailClear = document.getElementById('bama-detail-clear');
  const clearTexts = [...document.querySelectorAll('[data-text-clear]')];
  let patternFrame = 0;
  function updatePatternClearances() {
    patternFrame = 0;
    if (!patternStage || !apertureClear || !detailClear) return;
    const stageBox = pattern.getBoundingClientRect();
    const mobile = window.innerWidth <= 760;
    const tileWidth = mobile ? 288 : 360;
    const tileHeight = tileWidth * .75;
    patternStage.setAttribute('viewBox', `0 0 ${stageBox.width} ${stageBox.height}`);
    patternStage.querySelectorAll('[data-trace-tile]').forEach(tile => {
      tile.setAttribute('width', tileWidth);
      tile.setAttribute('height', tileHeight);
    });
    patternStage.querySelectorAll('[data-trace-scale]').forEach(group => {
      group.setAttribute('transform', `scale(${tileWidth / 512})`);
    });
    const padding = mobile ? 12 : 18;
    const apertures = [], details = [];
    for (const text of clearTexts) {
      const box = text.getBoundingClientRect();
      if (!box.width || !box.height) continue;
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('x', box.left - stageBox.left - padding);
      rect.setAttribute('y', box.top - stageBox.top - padding);
      rect.setAttribute('width', box.width + padding * 2);
      rect.setAttribute('height', box.height + padding * 2);
      apertures.push(rect);
      details.push(rect.cloneNode());
    }
    // Restore the same anthracite veil in these areas, suppressing only the traces.
    apertureClear.replaceChildren(...apertures);
    detailClear.replaceChildren(...details);
    pattern.classList.add('is-ready');
  }
  function queuePatternClearances() {
    if (!patternFrame) patternFrame = requestAnimationFrame(updatePatternClearances);
  }
  if (patternStage) {
    window.addEventListener('resize', queuePatternClearances, { passive: true });
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(queuePatternClearances);
      observer.observe(document.body);
      clearTexts.forEach(text => observer.observe(text));
    }
    if (document.fonts?.ready) document.fonts.ready.then(queuePatternClearances);
    updatePatternClearances();
  }

  const progress = document.querySelector('.reading-progress');
  const progressBar = progress?.querySelector('span');
  let scrollFrame = 0;
  function updateProgress() {
    scrollFrame = 0;
    const distance = document.documentElement.scrollHeight - window.innerHeight;
    const amount = distance > 0 ? Math.min(1, Math.max(0, window.scrollY / distance)) : 0;
    if (progressBar) progressBar.style.transform = `scaleX(${amount})`;
  }
  function queueProgress() {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateProgress);
  }
  if (progressBar) {
    progress.classList.add('is-enabled');
    window.addEventListener('scroll', queueProgress, { passive: true });
    window.addEventListener('resize', queueProgress, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(queueProgress).observe(document.body);
    queueProgress();
  }

  if (!motionPreference.matches && 'IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-revealed');
          observer.unobserve(entry.target);
        }
      }
    }, { threshold: 0.08 });
    document.querySelectorAll('[data-reveal]').forEach(element => {
      element.classList.add('reveal-ready');
      observer.observe(element);
    });
  }

  const stage = document.querySelector('[data-tilt]');
  const glow = document.querySelector('.ambient-glow');
  let activeTilt = null;
  let frame = 0;
  let x = 0, y = 0, target = null, stageActive = false;
  let lightFrame = 0, lightTime = 0;
  let lightX = window.innerWidth / 2, lightY = window.innerHeight * 0.4;
  let lightTargetX = lightX, lightTargetY = lightY;
  let lightRadius = glow ? glow.offsetWidth / 2 : 350;
  function paintLight() {
    if (glow) glow.style.transform = `translate3d(${lightX - lightRadius}px,${lightY - lightRadius}px,0)`;
  }
  function followLight(time) {
    lightFrame = 0;
    if (document.hidden || motionPreference.matches || !precisePointer.matches) return;
    const delta = lightTime ? Math.min(64, time - lightTime) : 16;
    lightTime = time;
    // Soft, delayed movement like a heavily damped studio light; stop when settled.
    const blend = 1 - Math.exp(-delta / 550);
    lightX += (lightTargetX - lightX) * blend;
    lightY += (lightTargetY - lightY) * blend;
    const distance = Math.hypot(lightTargetX - lightX, lightTargetY - lightY);
    if (distance < 0.25) {
      lightX = lightTargetX;
      lightY = lightTargetY;
      lightTime = 0;
    } else lightFrame = requestAnimationFrame(followLight);
    paintLight();
  }
  function centerLight() {
    cancelAnimationFrame(lightFrame);
    lightFrame = 0;
    lightTime = 0;
    lightRadius = glow ? glow.offsetWidth / 2 : 350;
    lightX = lightTargetX = window.innerWidth / 2;
    lightY = lightTargetY = window.innerHeight * 0.4;
    paintLight();
  }
  function resetStage() {
    if (!stage || !stageActive) return;
    stage.style.setProperty('--tilt-x', '0deg');
    stage.style.setProperty('--tilt-y', '0deg');
    stageActive = false;
  }
  function resetCard() {
    if (!activeTilt) return;
    const card = activeTilt.querySelector('.visual-tip');
    card.style.setProperty('--card-tilt-x', '0deg');
    card.style.setProperty('--card-tilt-y', '0deg');
    activeTilt.classList.remove('is-tilting');
    activeTilt = null;
  }
  function clearPointer() {
    cancelAnimationFrame(frame);
    frame = 0;
    cancelAnimationFrame(lightFrame);
    lightFrame = 0;
    lightTime = 0;
    target = null;
    resetStage();
    resetCard();
  }
  function renderPointer() {
    frame = 0;
    if (motionPreference.matches || !precisePointer.matches || document.hidden) {
      clearPointer();
      return;
    }
    const shell = target?.closest('.tip-tilt-shell');
    if (shell !== activeTilt) resetCard();
    if (shell) {
      // Measure the unrotated shell so perspective cannot feed back into the coordinates.
      const box = shell.getBoundingClientRect();
      const horizontal = Math.max(-1, Math.min(1, (x - box.left) / box.width * 2 - 1));
      const vertical = Math.max(-1, Math.min(1, (y - box.top) / box.height * 2 - 1));
      const card = shell.querySelector('.visual-tip');
      card.style.setProperty('--card-tilt-x', `${-vertical * 5}deg`);
      card.style.setProperty('--card-tilt-y', `${horizontal * 5}deg`);
      shell.classList.add('is-tilting');
      activeTilt = shell;
    }
    if (stage && target && stage.contains(target)) {
      const box = stage.getBoundingClientRect();
      const horizontal = Math.max(-1, Math.min(1, (x - box.left) / box.width * 2 - 1));
      const vertical = Math.max(-1, Math.min(1, (y - box.top) / box.height * 2 - 1));
      stage.style.setProperty('--tilt-x', `${-vertical * 2.5}deg`);
      stage.style.setProperty('--tilt-y', `${horizontal * 2.5}deg`);
      stageActive = true;
    } else resetStage();
  }
  document.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || motionPreference.matches || !precisePointer.matches) return;
    x = event.clientX;
    y = event.clientY;
    target = event.target instanceof Element ? event.target : null;
    lightTargetX = x;
    lightTargetY = y;
    if (glow && !lightFrame) lightFrame = requestAnimationFrame(followLight);
    if (!frame) frame = requestAnimationFrame(renderPointer);
  }, { passive: true });
  document.querySelectorAll('.tip-tilt-shell').forEach(shell => {
    shell.addEventListener('pointerleave', () => {
      if (shell !== activeTilt) return;
      cancelAnimationFrame(frame);
      frame = 0;
      target = null;
      resetCard();
    });
  });
  document.documentElement.addEventListener('pointerleave', clearPointer);
  window.addEventListener('blur', clearPointer);
  // Clear card and hero tilt when scrolling moves them away from a stationary pointer.
  window.addEventListener('scroll', clearPointer, { passive: true });
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearPointer(); });
  window.addEventListener('resize', () => { clearPointer(); centerLight(); }, { passive: true });
  motionPreference.addEventListener('change', () => { clearPointer(); centerLight(); });
  precisePointer.addEventListener('change', () => { clearPointer(); centerLight(); });
  centerLight();
})();
