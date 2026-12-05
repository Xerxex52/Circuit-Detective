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
  const initial = () => ({on: true, level: 'test', rc: 1, re: 0.47, part: 'rc', fitted: false, probed: false, idleChecked: false, zoom: false, compared: false});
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
  const d = copy.demo;
  const compact = new Intl.NumberFormat(document.documentElement.lang);
  const resistance = n => n < 1 ? compact.format(n * 1000) + ' Ω' : compact.format(n) + ' kΩ';
  function paintBands(element, value) {
    [...codes[value], 'gold'].forEach((color, i) => { element.querySelectorAll('i')[i].style.backgroundColor = paint[color]; });
  }
  function updateBench() {
    const measured = state.on && state.idleChecked;
    const finished = solved();
    const part = state.re === 0.47 ? 'rc' : 're';
    const nominal = part === 'rc' ? 4.7 : 0.47;
    const right = state.rc === 4.7 && state.re === 0.47;
    const name = part === 'rc' ? 'Rᴄ' : 'Rᴇ';
    el('reading').textContent = measured ? fmt.format(idle(state.rc)) + ' V' : '— V';
    el('repair').hidden = !measured || finished;
    el('hear-before').hidden = !state.compared;
    el('hear-current').textContent = state.compared ? d.after : d.listen;
    el('hear-current').disabled = !state.on || state.level === 'mute';
    el('brief').hidden = measured;
    el('mounted').textContent = name + ' · ' + resistance(state[part]);
    el('nominal').textContent = name + ' · ' + resistance(nominal);
    el('decision').textContent = right ? d.right : state.fitted ? (traceDescription() === copy.clean ? copy.recheck : d.wrong) : d.choose;
    el('parts').hidden = right;
    el('auto').hidden = right;
    el('signal-test').hidden = !right;
    el('restart').hidden = !state.probed && !state.fitted && !state.compared;
    el('fit-note').textContent = state.on ? copy.cutFirst : copy.off;
    for (const key of document.querySelectorAll('[data-install]')) {
      const value = Number(key.dataset.install);
      key.hidden = part === 'rc' ? value === 0.47 : value === 8.2;
      key.disabled = value === state[part];
    }
    for (const key of document.querySelectorAll('[data-manual]')) {
      key.disabled = state.on || Number(key.dataset.manual) === state[state.part];
    }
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
    updateBench();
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
      render();
    };
  }
  function fit(part, value) {
    state[part] = value;
    state.fitted = true;
    state.idleChecked = false;
    state.probed = false;
    state.compared = false;
  }
  function takeIdleReading() {
    state.on = true;
    state.level = 'mute';
    state.probed = true;
    state.idleChecked = true;
    state.compared = false;
  }
  el('board-probe').onclick = () => {
    takeIdleReading();
    state.level = 'test';
    render();
  };
  for (const key of document.querySelectorAll('[data-install]')) {
    key.onclick = () => {
      const part = state.re === 0.47 ? 'rc' : 're';
      state.on = false;
      fit(part, Number(key.dataset.install));
      takeIdleReading();
      state.level = 'test';
      render();
      if (!el('signal-test').hidden) el('signal-test').focus({preventScroll:true});
    };
  }
  for (const key of document.querySelectorAll('[data-manual]')) {
    key.onclick = () => {
      if (state.on) return;
      fit(state.part, Number(key.dataset.manual));
      render(copy.fitted);
    };
  }
  el('signal-test').onclick = () => {
    state.level = 'test';
    el('verify').click();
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
    document.querySelectorAll('main details').forEach(d => { d.open = false; });
    render();
  };
  // Play a short, DC-free sample of the same clipped waveform drawn on the scope.
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  let audio, playing;
  async function listen(before) {
    try {
      audio ??= new AudioEngine();
      await audio.resume();
      if (playing) playing.stop();
      const rate = audio.sampleRate;
      const buffer = audio.createBuffer(1, rate, rate);
      const samples = buffer.getChannelData(0);
      const rc = before ? 1 : state.rc;
      const re = before ? 0.47 : state.re;
      const amplitude = before ? swing.test : swing[state.level];
      let total = 0;
      for (let i = 0; i < samples.length; i++) {
        samples[i] = output(rc, amplitude * Math.sin(2 * Math.PI * 220 * i / rate), re);
        total += samples[i];
      }
      const mean = total / samples.length;
      for (let i = 0; i < samples.length; i++) {
        const fade = Math.min(1, i / (rate * 0.02), (samples.length - i) / (rate * 0.04));
        samples[i] = (samples[i] - mean) * 0.055 * fade;
      }
      const source = audio.createBufferSource();
      source.buffer = buffer;
      source.connect(audio.destination);
      source.onended = () => { source.disconnect(); if (playing === source) playing = null; };
      playing = source;
      source.start();
    } catch { el('listen').hidden = true; }
  }
  if (AudioEngine) {
    el('listen').hidden = false;
    el('hear-before').onclick = () => listen(true);
    el('hear-current').onclick = () => listen(false);
  }
  for (const part of document.querySelectorAll('[data-bands]')) paintBands(part, Number(part.dataset.bands));
  el('controls').hidden = false;
  render();
})();
