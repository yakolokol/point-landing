(() => {
  const section = document.querySelector('.machining');
  const stage = section.querySelector('.machine-stage');
  const view = section.querySelector('.machine-view');
  const canvas = document.querySelector('#wood-model');
  const overlay = document.querySelector('#wood-chips');
  const ctx = overlay.getContext('2d');
  const controls = section.querySelector('.machine-controls');
  const sliders = [...controls.querySelectorAll('input')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const model = window.pointWoodModel;
  if (!model || !ctx) {
    section.classList.add('no-model');
    return;
  }

  const seam = model.finishingStart;
  const ranges = [[0, seam], [seam, 1]];
  const clamp = n => Math.min(1, Math.max(0, n));
  const travel = () => Math.max(1, section.offsetHeight - stage.offsetHeight);
  let width = 1, height = 1, raf = 0, pointer = 0;
  let progress, manual = reduced.matches ? 1 : 0, lastTime = 0, lastBurst = 0;
  let visible = true, dirty = true, chips = [], tip;

  function scrollProgress() {
    return reduced.matches ? manual : clamp((60 - section.getBoundingClientRect().top) / travel());
  }

  function schedule() {
    if (!raf && visible) raf = requestAnimationFrame(draw);
  }

  function polygon(points, fill, edge) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    if (edge) {
      ctx.strokeStyle = edge;
      ctx.stroke();
    }
  }

  function tool() {
    const {cut} = tip;
    if (cut.stage !== 1 && cut.stage !== 2) return;
    const fine = cut.stage === 2 && (cut.active || cut.change >= .5);
    const retreat = cut.active ? 0 : Math.sin(Math.PI * cut.change) * 100;
    const scale = Math.max(.58, Math.min(1.15, width / 660));
    ctx.save();
    ctx.translate(tip.x + retreat * .68, tip.y - retreat);
    ctx.scale(scale, scale);
    ctx.rotate(-.61);

    const body = ctx.createLinearGradient(0, -17, 0, 18);
    body.addColorStop(0, '#696f75');
    body.addColorStop(.3, '#303941');
    body.addColorStop(.64, '#1d242b');
    body.addColorStop(1, '#0b0e11');
    const holder = ctx.createLinearGradient(0, -20, 0, 19);
    holder.addColorStop(0, '#56616a');
    holder.addColorStop(.44, '#303940');
    holder.addColorStop(1, '#12181e');
    const carbide = ctx.createLinearGradient(0, -13, 19, 11);
    carbide.addColorStop(0, '#fff0bc');
    carbide.addColorStop(.44, fine ? '#d4a453' : '#d8b678');
    carbide.addColorStop(1, '#765330');

    polygon([[36,-13],[110,-13],[120,-7],[120,17],[38,17],[26,10],[26,-5]], body, '#788087');
    polygon([[45,-12],[111,-12],[118,-6],[47,-6]], '#82909755');
    polygon([[56,6],[108,6],[108,10],[52,10]], '#090d11');
    polygon(fine ? [[9,-4],[32,-14],[56,-14],[58,15],[29,15],[15,8]] :
      [[10,-10],[29,-19],[55,-19],[62,-12],[62,15],[31,19],[13,13]], holder, '#667582');
    polygon(fine ? [[0,0],[17,-7],[26,0],[17,9]] : [[0,0],[15,-13],[29,-2],[20,13],[8,11]], carbide, '#e0bd79');
    ctx.beginPath();
    ctx.arc(fine ? 16 : 17, 0, fine ? 2.5 : 3.8, 0, Math.PI * 2);
    ctx.fillStyle = '#221a14';
    ctx.fill();
    ctx.strokeStyle = '#fff0b578';
    ctx.stroke();
    ctx.restore();
  }

  function scatter(rough) {
    const count = rough ? 15 : 8;
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * (.1 + Math.random() * .9);
      const speed = (rough ? 175 : 100) * (.6 + Math.random() * 1.4);
      chips.push({
        x:tip.x, y:tip.y, vx:Math.cos(angle) * speed, vy:Math.sin(angle) * speed,
        age:0, life:.32 + Math.random() * .53, size:(rough ? 3.4 : 1.7) * (.7 + Math.random() * 1.7),
        angle:Math.random() * Math.PI, color:['#d59b61','#f3cb93','#a7653c','#e6ae68'][i % 4]
      });
    }
    if (chips.length > 340) chips.splice(0, chips.length - 340);
  }

  function draw(now) {
    raf = 0;
    const dt = Math.min(.05, lastTime ? (now - lastTime) / 1000 : 1 / 60);
    lastTime = now;
    const target = scrollProgress();
    const previous = progress ?? target;
    const delta = target - previous;
    progress = reduced.matches || Math.abs(delta) < .00007 ? target : previous + delta * (1 - Math.exp(-dt * 11));
    if (dirty || !tip || progress !== previous) {
      dirty = false;
      tip = model.draw(progress, width, height, pointer);
      canvas.dataset.phase = String(tip.cut.stage);
      canvas.dataset.pass = String(tip.cut.pass);
      view.classList.add('machine-ready');
      sliders.forEach((slider, i) => {
        const [from,to] = ranges[i];
        const value = clamp((progress - from) / (to - from));
        if (document.activeElement !== slider) slider.value = Math.round(value * 1000);
        slider.style.setProperty('--progress', value * 100 + '%');
      });
      if (!reduced.matches && tip.cut.active && tip.biting && progress > previous && now - lastBurst > 28) {
        scatter(tip.cut.stage === 1);
        canvas.dataset.chipPhase = String(tip.cut.stage);
        lastBurst = now;
      } else if (progress < previous) chips = [];
    }
    ctx.clearRect(0, 0, width, height);
    tool();
    chips = chips.filter(chip => chip.age < chip.life);
    for (const chip of chips) {
      chip.age += dt;
      chip.x += chip.vx * dt;
      chip.y += chip.vy * dt;
      chip.vy += 365 * dt;
      ctx.save();
      ctx.translate(chip.x, chip.y);
      ctx.rotate(chip.angle + chip.age * 10);
      ctx.globalAlpha = clamp(1 - chip.age / chip.life);
      polygon([[0,0],[chip.size,-chip.size * .3],[chip.size * .82,chip.size * .23],[chip.size * .19,chip.size * .65]], chip.color);
      ctx.restore();
    }
    if (chips.length || progress !== target) schedule();
  }

  controls.hidden = false;
  new ResizeObserver(() => {
    const size = view.getBoundingClientRect();
    width = Math.max(1, size.width);
    height = Math.max(1, size.height);
    const ratio = Math.min(devicePixelRatio, 1.5);
    for (const element of [canvas,overlay]) {
      element.width = Math.round(width * ratio);
      element.height = Math.round(height * ratio);
    }
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    dirty = true;
    schedule();
  }).observe(view);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) { lastTime = 0; schedule(); }
    else chips = [];
  }).observe(stage);
  addEventListener('scroll', schedule, {passive:true});
  reduced.addEventListener('change', () => { manual = 1; dirty = true; chips = []; schedule(); });
  view.addEventListener('pointermove', event => {
    if (reduced.matches || event.pointerType !== 'mouse') return;
    pointer = (event.clientX - view.getBoundingClientRect().left) / width - .5;
    dirty = true;
    schedule();
  });
  view.addEventListener('pointerleave', () => { pointer = 0; dirty = true; schedule(); });
  sliders.forEach((slider, i) => {
    slider.addEventListener('input', () => {
      const [from,to] = ranges[i];
      const next = from + (to - from) * Number(slider.value) / 1000;
      if (reduced.matches) manual = next;
      else window.scrollTo({top: Math.max(0, scrollY + section.getBoundingClientRect().top - 60 + next * travel()), behavior:'instant'});
      schedule();
    });
    slider.addEventListener('blur', () => {
      const [from,to] = ranges[i];
      slider.value = Math.round(clamp(((progress ?? 0) - from) / (to - from)) * 1000);
    });
  });
})();
