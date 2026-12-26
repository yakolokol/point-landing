(() => {
  const preferences = matchMedia('(prefers-reduced-motion: reduce)');
  const story = document.querySelector('.drawing-story');
  const stage = story.querySelector('.drawing-stage');
  const drawing = story.querySelector('.hero-drawing');
  const clamp = value => Math.max(0, Math.min(1, value));
  const {profile, offsets} = window.pointSample;
  const scale = 113 / Math.max(...offsets.flat().map(point => point.y), ...profile.map(point => point.y));
  const toPath = (points, sign = 1) => points.map(({x,y}, i) =>
    (i ? 'L' : 'M') + (24 + x * 712 / profile.at(-1).x).toFixed(2) +
    ' ' + (150 - y * scale * sign).toFixed(2)).join('');
  const traces = [
    ['.hero-profile', profile, 1, .02, .48], ['.hero-reflection', profile, -1, .13, .53],
    ['.hero-offset-near', offsets[0], 1, .38, .67], ['.hero-offset-far', offsets[1], 1, .53, .79]
  ].map(([selector, points, sign, from, to]) => {
    const path = drawing.querySelector(selector);
    path.setAttribute('d', toPath(points, sign));
    return {path, length:path.getTotalLength(), from, to};
  });
  const point = drawing.querySelector('.drawing-point');
  let drawingFrame = 0;
  function updateDrawing() {
    drawingFrame = 0;
    if (preferences.matches) { drawing.style.opacity = '0'; return; }
    const progress = clamp((60 - story.getBoundingClientRect().top) / Math.max(1, story.offsetHeight - stage.offsetHeight));
    story.dataset.progress = progress.toFixed(3);
    for (const trace of traces) trace.path.style.strokeDashoffset = 1 - clamp((progress - trace.from) / (trace.to - trace.from));
    const activeTrace = [traces[3], traces[2], traces[0]].find(trace => progress >= trace.from && progress < trace.to);
    if (activeTrace) {
      const {path, length, from, to} = activeTrace;
      const {x,y} = path.getPointAtLength(length * (progress - from) / (to - from));
      point.setAttribute('cx', x);
      point.setAttribute('cy', y);
    }
    point.style.opacity = activeTrace ? '1' : '0';
    drawing.style.opacity = 1 - clamp((progress - .80) / .16);
  }
  const queueDrawing = () => { if (!drawingFrame) drawingFrame = requestAnimationFrame(updateDrawing); };
  addEventListener('scroll', queueDrawing, {passive:true});
  addEventListener('resize', queueDrawing);
  preferences.addEventListener('change', queueDrawing);
  updateDrawing();

  const gallery = document.querySelector('.showcase');
  const tiles = document.querySelectorAll('.tile');
  if (!preferences.matches) {
    const scenes = new IntersectionObserver(entries => {
      for (const {target,isIntersecting} of entries) {
        if (!isIntersecting) continue;
        target.classList.add('scene-arrived');
        scenes.unobserve(target);
      }
    }, {threshold:.16});
    [gallery,...tiles].forEach(element => scenes.observe(element));
    const heading = document.querySelector('.workspace-story .section-heading');
    let tick = false;
    function updateScroll() {
      tick = false;
      const top = gallery.getBoundingClientRect().top;
      const progress = Math.max(0,Math.min(1,(innerHeight - top)/(innerHeight*.72)));
      gallery.style.setProperty('--scene-lift',(1-progress)*32+'px');
      heading.style.setProperty('--heading-lift',(1-progress)*15+'px');
    }
    window.addEventListener('scroll', () => {
      if (!tick) {tick = true; requestAnimationFrame(updateScroll);}
    }, {passive:true});
    updateScroll();
  }

  const trigger = document.querySelector('#play-pass');
  const slider = document.querySelector('#distance');
  let frame = 0;
  function setDistance(value) {
    slider.value = value;
    slider.dispatchEvent(new Event('input'));
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    trigger.textContent = 'Показать проход';
    trigger.setAttribute('aria-pressed','false');
  }
  slider.addEventListener('input', event => {if (event.isTrusted && frame) stop();});
  trigger.addEventListener('click', () => {
    if (frame) {stop(); return;}
    if (preferences.matches) {setDistance(24); return;}
    trigger.textContent = 'Остановить';
    trigger.setAttribute('aria-pressed','true');
    let start;
    function playback(now) {
      start ??= now;
      const progress = Math.min(1,(now-start)/2200);
      setDistance(Math.round(48*progress*(2-progress))/2);
      if (progress < 1) frame = requestAnimationFrame(playback);
      else stop();
    }
    frame = requestAnimationFrame(playback);
  });
})();
