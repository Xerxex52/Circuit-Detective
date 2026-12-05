(() => {
  const byId = id => document.getElementById(id);
  const messages = JSON.parse(byId('messages').textContent);
  const slider = byId('bias');
  const zoom = byId('zoom');
  const zoomLabel = zoom.textContent;
  const formatVolts = new Intl.NumberFormat(document.documentElement.lang, {
    minimumFractionDigits: 1, maximumFractionDigits: 1
  });
  const initialDescription = byId('trace-state').textContent;
  const amplitude = 3.6;
  const railLow = 0.2;
  const railHigh = 9;
  let zoomed = false;
  let previousState = '';

  // Common-emitter stage: the collector output is inverted and limited by its supply.
  function draw(bias) {
    const input = [];
    const output = [];
    for (let x = 0; x <= 640; x += 2) {
      const sine = Math.sin(x / 640 * Math.PI * (zoomed ? 2.5 : 5));
      const volts = Math.min(railHigh, Math.max(railLow, bias - amplitude * sine));
      const command = x === 0 ? 'M' : 'L';
      input.push(command + x + ' ' + (75 - 30 * sine).toFixed(2));
      output.push(command + x + ' ' + (270 - 12 * volts).toFixed(2));
    }
    byId('input-trace').setAttribute('d', input.join(' '));
    byId('output-trace').setAttribute('d', output.join(' '));
  }

  function tune() {
    const bias = Number(slider.value);
    draw(bias);
    const volts = formatVolts.format(bias) + ' V';
    byId('volts').textContent = volts;
    slider.setAttribute('aria-valuetext', volts);
    const state = bias + amplitude > railHigh ? 'high' : bias - amplitude < railLow ? 'low' : 'success';
    if (state === previousState) return;
    previousState = state;
    const solved = state === 'success';
    const feedback = byId('feedback');
    feedback.replaceChildren();
    if (solved) {
      const heading = document.createElement('strong');
      heading.textContent = messages.success;
      feedback.append(heading);
    }
    const note = document.createElement('p');
    note.textContent = solved ? messages.why : messages[state];
    feedback.append(note);
    feedback.classList.toggle('solved', solved);
    byId('trace-state').textContent = solved ? messages.success : messages[state];
    byId('complete').hidden = !solved;
  }

  function setZoom(on) {
    zoomed = on;
    zoom.textContent = on ? zoom.dataset.restore : zoomLabel;
    zoom.setAttribute('aria-pressed', String(on));
    byId('scale').textContent = on ? '×2' : '×1';
    byId('zoom-tip').textContent = on ? messages.zoomHint : '';
    draw(Number(slider.value));
  }

  zoom.addEventListener('click', () => setZoom(!zoomed));
  byId('adjust').addEventListener('click', () => {
    byId('diagnose').hidden = true;
    byId('tune').hidden = false;
    byId('restart').hidden = false;
    tune();
    slider.focus({preventScroll:true});
  });
  slider.addEventListener('input', tune);
  byId('restart').addEventListener('click', () => {
    slider.value = slider.defaultValue;
    previousState = '';
    setZoom(false);
    byId('feedback').replaceChildren();
    byId('feedback').classList.remove('solved');
    byId('trace-state').textContent = initialDescription;
    byId('complete').hidden = true;
    byId('restart').hidden = true;
    byId('tune').hidden = true;
    byId('diagnose').hidden = false;
    zoom.focus({preventScroll:true});
  });
  draw(Number(slider.value));
  byId('controls').hidden = false;
})();
