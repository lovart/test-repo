export type Gradient = {
  colors: [string, string, string];
  angle: number;
  mid: number;
};

export const presets: (Gradient & { name: string })[] = [
  { name: '暮光', colors: ['#4246D6', '#C795F4', '#FFD197'], angle: 132, mid: 54 },
  { name: '潮汐', colors: ['#152C83', '#358EEE', '#ACF7E7'], angle: 42, mid: 48 },
  { name: '青柚', colors: ['#006659', '#84CC96', '#FFF7A1'], angle: 205, mid: 51 },
  { name: '桃雾', colors: ['#FFD79D', '#FF9779', '#D94379'], angle: 145, mid: 46 },
  { name: '极夜', colors: ['#161532', '#383B84', '#9A83F7'], angle: 64, mid: 61 }
];

export function parseHex(value: string): string | null {
  const hex = value.trim().replace(/^#/, '').toUpperCase();
  return /^[0-9A-F]{6}$/.test(hex) ? '#' + hex : null;
}

export function reverse(g: Gradient): Gradient {
  const [first, middle, last] = g.colors;
  return { angle: g.angle, mid: 100 - g.mid, colors: [last, middle, first] };
}

export function gradientCss(g: Gradient): string {
  const [a, b, c] = g.colors;
  return `linear-gradient(${g.angle}deg, ${a} 0%, ${b} ${g.mid}%, ${c} 100%)`;
}

// CSS zero points up. Project the rectangle onto that axis to find the
// two endpoints, so SVG and CSS agree even at angles off the diagonal.
export function axis(angle: number, width: number, height: number) {
  const rad = (angle % 360) * Math.PI / 180;
  const x = Math.sin(rad), y = -Math.cos(rad);
  const half = (Math.abs(width * x) + Math.abs(height * y)) / 2;
  const round = (n: number) => {
    const value = Number(n.toFixed(5));
    return Object.is(value, -0) ? 0 : value;
  };
  return {
    x1: round(width / 2 - x * half), y1: round(height / 2 - y * half),
    x2: round(width / 2 + x * half), y2: round(height / 2 + y * half)
  };
}

export function gradientSvg(g: Gradient): string {
  const { x1, y1, x2, y2 } = axis(g.angle, 1500, 1000);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="1000" viewBox="0 0 1500 1000">
  <defs>
    <linearGradient id="g" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">
      <stop offset="0%" stop-color="${g.colors[0]}"/>
      <stop offset="${g.mid}%" stop-color="${g.colors[1]}"/>
      <stop offset="100%" stop-color="${g.colors[2]}"/>
    </linearGradient>
  </defs>
  <rect width="1500" height="1000" fill="url(#g)"/>
</svg>`;
}

export function startStudio() {
  const byId = (id: string) => document.getElementById(id)!;
  const angle = byId('angle') as HTMLInputElement;
  const mid = byId('mid') as HTMLInputElement;
  const guide = byId('guide');
  const line = byId('axis');
  const code = byId('css');
  const preview = byId('preview');
  const template = byId('swatch') as HTMLTemplateElement;
  let state: Gradient = structuredClone(presets[0]);
  let notificationTimer: number;

  function notify(message: string) {
    byId('notice').textContent = message;
    clearTimeout(notificationTimer);
    notificationTimer = window.setTimeout(() => byId('notice').textContent = '', 2300);
  }

  const choices = presets.map(preset => {
    const button = document.createElement('button');
    const tile = document.createElement('i');
    tile.style.background = gradientCss(preset);
    button.append(tile, preset.name);
    button.onclick = () => {
      state = structuredClone(preset);
      render();
    };
    byId('presets').append(button);
    return button;
  });

  const stops = state.colors.map((_, i) => {
    const row = template.content.firstElementChild!.cloneNode(true) as HTMLElement;
    const [picker, hex] = row.querySelectorAll('input');
    picker.setAttribute('aria-label', `选择颜色 ${i + 1}`);
    hex.setAttribute('aria-label', `颜色 ${i + 1} HEX`);
    picker.oninput = () => {
      state.colors[i] = picker.value.toUpperCase();
      render();
    };
    hex.onfocus = () => hex.select();
    hex.onchange = () => {
      const value = parseHex(hex.value);
      if (value) state.colors[i] = value;
      else notify('请输入 6 位十六进制色值');
      render();
    };
    hex.onkeydown = event => {
      if (event.key === 'Escape') hex.value = state.colors[i];
      if (event.key === 'Enter' || event.key === 'Escape') hex.blur();
    };
    byId('colors').append(row);
    return { picker, hex, position: row.querySelector('span')! };
  });

  function render() {
    const css = gradientCss(state);
    const selected = presets.findIndex(p => gradientCss(p) === css);
    choices.forEach((b, i) => b.setAttribute('aria-pressed', String(selected === i)));
    byId('name').textContent = presets[selected]?.name ?? '自定义';
    preview.style.backgroundImage = css;
    code.textContent = 'background: ' + css + ';';
    line.style.setProperty('--rotation', state.angle - 90 + 'deg');
    line.style.setProperty('--mid', state.mid + '%');
    line.querySelectorAll('i').forEach((dot, i) => dot.style.background = state.colors[i]);
    stops.forEach(({ picker, hex, position }, i) => {
      hex.value = state.colors[i];
      picker.value = state.colors[i];
      position.textContent = [0, state.mid, 100][i] + '%';
    });
    angle.value = String(state.angle);
    mid.value = String(state.mid);
    byId('angle-value').textContent = byId('angle-badge').textContent = state.angle + '°';
    byId('mid-value').textContent = state.mid + '%';
    angle.style.setProperty('--track', `linear-gradient(to right, #303039 ${state.angle / 3.6}%, #e1e1e6 0)`);
    mid.style.setProperty('--track', gradientCss({ ...state, angle: 90 }));
  }

  // The two end handles adjust direction. The middle handle moves along
  // the existing axis. The native sliders provide the same keyboard actions.
  line.querySelectorAll('i').forEach((handle, index) => {
    handle.title = index === 1 ? '拖动调整中间色位置' : '拖动调整角度';
    handle.onpointerdown = event => {
      if (!event.isPrimary || event.button !== 0) return;
      const box = preview.getBoundingClientRect();
      const start = handle.getBoundingClientRect();
      const grabX = event.clientX - start.left - start.width / 2;
      const grabY = event.clientY - start.top - start.height / 2;
      const length = line.offsetWidth;
      handle.setPointerCapture(event.pointerId);
      handle.onpointermove = move => {
        if (move.pointerId !== event.pointerId) return;
        const dx = move.clientX - grabX - box.left - box.width / 2;
        const dy = move.clientY - grabY - box.top - box.height / 2;
        if (index === 1) {
          const rad = state.angle * Math.PI / 180;
          const position = 50 + 100 * (dx * Math.sin(rad) - dy * Math.cos(rad)) / length;
          state.mid = Math.min(99, Math.max(1, Math.round(position)));
        } else {
          if (Math.hypot(dx, dy) < 4) return;
          const bearing = Math.round(Math.atan2(dx, -dy) * 180 / Math.PI);
          state.angle = (bearing + (index === 0 ? 180 : 0) + 360) % 360;
        }
        render();
      };
      handle.onlostpointercapture = () => { handle.onpointermove = null; };
    };
  });

  angle.oninput = () => { state.angle = angle.valueAsNumber; render(); };
  mid.oninput = () => { state.mid = mid.valueAsNumber; render(); };
  guide.onclick = () => {
    line.hidden = !line.hidden;
    guide.setAttribute('aria-pressed', String(!line.hidden));
  };
  byId('reverse').onclick = () => { state = reverse(state); render(); };
  byId('reset').onclick = () => {
    if (line.hidden) guide.click();
    choices[0].click();
  };
  byId('copy').onclick = async () => {
    try {
      await navigator.clipboard.writeText(code.textContent!);
      notify('已复制 CSS');
    } catch {
      const range = document.createRange();
      range.selectNodeContents(code);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      notify('请手动复制选中的 CSS');
    }
  };
  byId('download').onclick = () => {
    const svg = new Blob([gradientSvg(state)], { type: 'image/svg+xml' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(svg);
    link.download = 'luma-' + state.angle + '.svg';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 3000);
  };
  render();
}
