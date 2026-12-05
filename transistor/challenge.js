(() => {
  const el = id => document.getElementById(id);
  const copy = JSON.parse(el('messages').textContent);
  const fmt = new Intl.NumberFormat(document.documentElement.lang, {minimumFractionDigits: 1, maximumFractionDigits: 1});
  // Simplified closed-loop stage: AC feedback sets the gain; the collector load sets the DC drop.
  const supply = 9;
  const emitterVoltage = 0.47;
  const swing = {mute: 0, weak: 0.6, test: 3.6};
  const paint = {brown: '#824820', black: '#151615', red: '#c93232', gold: '#ac873d',
    yellow: '#efd436', violet: '#9145aa', grey: '#83898b'};
  const codes = {0.47: ['yellow','violet','brown'], 1: ['brown','black','red'], 2.2: ['red','red','red'],
    4.7: ['yellow','violet','red'], 8.2: ['grey','red','red']};
  const initial = () => ({on: true, level: 'test', rc: 1, re: 0.47, part: 'rc', seenPlan: false, probed: false, idleChecked: false, zoom: false, compared: false});
  let state = initial();

  const floor = emitterVoltage + 0.2;
  function idle(rc, re = state.re) {
    const milliamps = emitterVoltage / re;
    return Math.max(floor, supply - milliamps * rc);
  }
  function solved() { return state.compared && state.rc === 4.7 && state.re === 0.47; }
  function output(rc, wave, re = state.re) {
    return Math.max(floor, Math.min(supply, idle(rc, re) - wave));
  }
  function meterVoltage() {
    if (!state.on) return 0;
    if (state.level === 'mute') return idle(state.rc);
    // A DC voltmeter reports the mean, including any clipped part of the waveform.
    let sum = 0;
    for (let i = 0; i < 360; i++) sum += output(state.rc, swing[state.level] * Math.sin(i * Math.PI / 180));
    return sum / 360;
  }
  function plot() {
    const input = [], out = [], before = [];
    for (let x = 0; x <= 640; x += 2) {
      const phase = Math.sin(x / 640 * Math.PI * (state.zoom ? 2.5 : 5));
      const wave = swing[state.level] * phase;
      const prefix = (x ? 'L' : 'M') + x + ' ';
      input.push(prefix + (75 - 30 * wave / swing.test).toFixed(2));
      out.push(prefix + (270 - 12 * (state.on ? output(state.rc, wave) : 0)).toFixed(2));
      before.push(prefix + (270 - 12 * output(1, swing.test * phase, 0.47)).toFixed(2));
    }
    el('input-trace').setAttribute('d', input.join(' '));
    el('output-trace').setAttribute('d', out.join(' '));
    el('before-trace').setAttribute('d', state.compared ? before.join(' ') : '');
    el('before-trace').toggleAttribute('hidden', !state.compared);
  }

  function traceDescription() {
    if (!state.on) return copy.off;
    if (state.level === 'mute') return copy.quiet;
    if (idle(state.rc) + swing[state.level] > supply) return copy.high;
    if (idle(state.rc) - swing[state.level] < floor) return copy.low;
    return state.level === 'weak' ? copy.mask : copy.clean;
  }
  function hint() {
    if (solved()) return copy.success;
    if (state.re !== 0.47) return copy.recheck;
    if (state.rc !== 4.7 && !el('drawer').hidden) return copy.repairHint;
    if (state.rc !== 4.7 && !state.idleChecked) return copy.measureHint;
    return state.rc === 4.7 ? copy.checkHint : copy.repairHint;
  }
  // Every suggested action uses the same workbench control as free exploration.
  function guideStep() {
    const g = copy.guide;
    const repaired = state.rc === 4.7 && state.re === 0.47;
    const part = state.re === 0.47 ? 'rc' : 're';
    const name = part === 'rc' ? 'Rᴄ' : 'Rᴇ';
    const goal = part === 'rc' ? 4.7 : 0.47;
    const resistance = r => r < 1 ? (1000 * r) + ' Ω' : new Intl.NumberFormat(document.documentElement.lang).format(r) + ' kΩ';
    const describe = msg => msg.replaceAll('{part}', name).replaceAll('{actual}', resistance(state[part]))
      .replaceAll('{selected}', resistance(Number(el('spare').value))).replaceAll('{goal}', resistance(goal)).replaceAll('{volts}', fmt.format(idle(state.rc)) + ' V');
    const onTarget = !el('drawer').hidden && state.part === part;
    if (solved()) return null;
    if (!state.on && (repaired || !state.seenPlan && !onTarget)) return ['power', repaired ? g.powerTest : g.powerMeasure];
    if (state.on && !state.idleChecked) {
      if (state.level !== 'mute') return ['mute', state.level === 'weak' ? g.weak : repaired ? g.muteAgain : g.start];
      return ['probe', g.probe];
    }
    if (repaired) return state.level === 'test' ? ['verify', g.compare] : ['test', describe(g.restore)];
    if (!state.seenPlan) return ['plan', describe(state.on && state.idleChecked && state.rc === 1 && state.re === 0.47 ? g.eight : g.plan)];
    if (!onTarget) return [part === 'rc' ? 'inspect' : 'inspect-emitter', describe(g.inspect)];
    if (state.on) return ['power', describe(g.cut)];
    if (Number(el('spare').value) === state[part]) return ['spare', describe(g.choose)];
    return ['fit', describe(g.fit)];
  }
  function showGuide() {
    const step = guideStep();
    el('coach').hidden = !step;
    document.querySelector('.guided-target')?.classList.remove('guided-target');
    if (!step) return;
    const [target, instruction] = step;
    const control = target === 'plan' ? document.querySelector('.diagram summary') : el(target);
    control.classList.add('guided-target');
    el('instruction').textContent = instruction;
    el('guide-action').dataset.target = target;
    el('guide-action').hidden = target === 'spare';
    el('guide-action').textContent = target === 'probe' ? copy.probe : control.textContent.trim();
    el('guide-spare').hidden = target !== 'spare' && target !== 'fit';
    el('guide-spare').value = target === 'spare' ? '' : el('spare').value;
  }
  function render(note = '') {
    if (state.on && state.probed && state.level === 'mute') state.idleChecked = true;
    plot();
    for (const id of Object.keys(swing)) el(id).setAttribute('aria-pressed', String(state.level === id));
    el('zoom').setAttribute('aria-pressed', String(state.zoom));
    el('zoom').textContent = state.zoom ? '×2' : '×1';
    el('power').textContent = state.on ? copy.turnOff : copy.turnOn;
    el('trace-state').textContent = traceDescription();
    el('meter').textContent = state.probed ? 'C ↔ GND · ' + fmt.format(meterVoltage()) + ' V ⎓' : '';
    for (const [part, id] of [['rc','inspect'], ['re','inspect-emitter']]) {
      const bands = [...codes[state[part]], 'gold'];
      el(id).setAttribute('aria-expanded', String(state.part === part && !el('drawer').hidden));
      el(id).querySelectorAll('i').forEach((band, i) => { band.style.backgroundColor = paint[bands[i]]; });
      if (state.part === part) {
        const name = part === 'rc' ? 'Rᴄ' : 'Rᴇ';
        el('bands').textContent = name + ' · ' + bands.map(color => copy.colors[color]).join(' · ');
      }
    }
    el('hint').textContent = hint();
    const equation = '9 V − (1 mA × ' + fmt.format(state.rc) + ' kΩ) = ' + fmt.format(idle(state.rc)) + ' V';
    const verdict = solved() ? copy.success + ' ' + equation : traceDescription() === copy.clean ? copy.recheck : traceDescription();
    el('comparison').hidden = !state.compared;
    el('verdict').textContent = state.compared ? verdict : '';
    el('feedback').hidden = state.compared;
    el('feedback').textContent = note || traceDescription();
    el('complete').hidden = !solved();
    showGuide();
  }
  for (const id of Object.keys(swing)) el(id).onclick = () => {
    state.level = id;
    state.compared = false;
    render();
  };
  el('zoom').onclick = () => { state.zoom = !state.zoom; render(); };
  el('power').onclick = () => {
    state.on = !state.on;
    state.compared = false;
    render();
  };
  el('probe').onclick = () => {
    state.probed = true;
    render(state.on && state.level !== 'mute' ? copy.measureHint : '');
  };
  for (const [part, id] of [['rc','inspect'], ['re','inspect-emitter']]) {
    el(id).onclick = () => {
      const close = state.part === part && !el('drawer').hidden;
      state.part = part;
      el('drawer').hidden = close;
      el('spare').value = String(state[part]);
      render();
    };
  }
  el('fit').onclick = () => {
    if (state.on) return render(copy.cutFirst);
    state[state.part] = Number(el('spare').value);
    state.idleChecked = false;
    state.probed = false;
    state.compared = false;
    render(copy.fitted);
  };
  el('verify').onclick = () => {
    if (!state.on) return render(copy.turnOn);
    if (!state.idleChecked) return render(copy.measureHint);
    if (state.level !== 'test') return render(copy.restore);
    state.compared = true;
    render();
    el('comparison').focus({preventScroll: true});
    document.querySelector('.face').scrollIntoView({block: 'start'});
  };
  el('restart').onclick = () => {
    state = initial();
    el('drawer').hidden = true;
    el('spare').selectedIndex = 0;
    document.querySelectorAll('main details').forEach(d => { d.open = false; });
    render();
  };
  document.querySelector('.diagram').addEventListener('toggle', event => {
    if (event.currentTarget.open) { state.seenPlan = true; showGuide(); }
  });
  el('spare').onchange = showGuide;
  el('guide-spare').onchange = () => {
    if (!el('guide-spare').value) return;
    el('spare').value = el('guide-spare').value;
    showGuide();
  };
  el('guide-action').onclick = () => {
    const target = el('guide-action').dataset.target;
    if (target === 'plan') {
      document.querySelector('.diagram').open = true;
      state.seenPlan = true;
      showGuide();
    } else {
      el(target).click();
    }
    if (!el('guide-spare').hidden && el('guide-action').hidden) el('guide-spare').focus({preventScroll:true});
  };
  el('controls').hidden = false;
  render();
})();
