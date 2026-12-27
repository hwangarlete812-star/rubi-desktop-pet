'use strict';

const $ = (id) => document.getElementById(id);

const SWATCHES = {
  ginger: ['#c98554', '#f6eee2', '#e7b9a8'],
  milktea: ['#ecd9bd', '#b58a68', '#f0a292'],
  cream: ['#f5eee3', '#eadbc8', '#f5b3a6'],
  oat: ['#d9bf9c', '#b98f68', '#eda696'],
  smoke: ['#bcb6b0', '#8a827c', '#e8a9a2'],
};

const DEFAULTS = {
  name: 'Rubi',
  scale: 1,
  palette: 'milktea',
  idleSleepSec: 60,
  alwaysOnTop: true,
  autoLaunch: false,
};

let current = null;

function renderSwatches(key) {
  const el = $('swatches');
  el.innerHTML = '';
  for (const color of SWATCHES[key] || SWATCHES.milktea) {
    const dot = document.createElement('span');
    dot.style.background = color;
    el.appendChild(dot);
  }
}

function updateScale() {
  const input = $('scale');
  const v = Number(input.value);
  $('scale-out').textContent = Math.round(v * 100) + '%';
  const pct = ((v - Number(input.min)) / (Number(input.max) - Number(input.min))) * 100;
  input.style.setProperty('--fill', pct + '%');
}

function fillForm(settings) {
  current = settings;
  $('name').value = settings.name || 'Rubi';
  $('scale').value = String(settings.scale ?? 1);
  updateScale();
  $('palette').value = settings.palette || 'milktea';
  $('sleep').value = String(settings.idleSleepSec ?? 60);
  $('alwaysOnTop').checked = Boolean(settings.alwaysOnTop);
  $('autoLaunch').checked = Boolean(settings.autoLaunch);
  $('version').textContent = 'v' + (settings.version || '0.1.0');
  renderSwatches($('palette').value);
}

function collect() {
  return {
    name: $('name').value.trim() || 'Rubi',
    scale: Number($('scale').value),
    palette: $('palette').value,
    idleSleepSec: Number($('sleep').value),
    alwaysOnTop: $('alwaysOnTop').checked,
    autoLaunch: $('autoLaunch').checked,
  };
}

let toastTimer = 0;
function toast(text) {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 1800);
}

window.addEventListener('DOMContentLoaded', async () => {
  try {
    const settings = await window.rubiSettings.get();
    fillForm(settings);
  } catch (err) {
    console.error(err);
    toast('读取设置失败');
  }

  $('scale').addEventListener('input', updateScale);
  $('palette').addEventListener('change', () => renderSwatches($('palette').value));

  $('save').addEventListener('click', async () => {
    try {
      const res = await window.rubiSettings.save(collect());
      if (res && res.settings) fillForm(res.settings);
      toast('已保存 ✓');
      setTimeout(() => window.rubiSettings.close(), 450);
    } catch (err) {
      console.error(err);
      toast('保存失败，请再试一次');
    }
  });

  $('cancel').addEventListener('click', () => window.rubiSettings.close());

  $('reset').addEventListener('click', () => {
    fillForm({ ...current, ...DEFAULTS });
    toast('已恢复默认值，记得点「保存并关闭」');
  });

  $('repo').addEventListener('click', () => window.rubiSettings.openRepo());
  $('dock').addEventListener('click', () => {
    window.rubiSettings.resetPosition();
    toast('Rubi 已回到屏幕右下角');
  });

  $('name').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      $('save').click();
    }
  });
});
