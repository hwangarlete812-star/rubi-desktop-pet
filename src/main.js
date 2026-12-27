'use strict';

/**
 * Rubi 的主进程（Electron main）。
 *
 * 负责：
 *  - 创建透明、无边框、始终置顶的桌宠窗口
 *  - 轮询鼠标位置 → 告诉渲染进程「鼠标在窗口的哪里」→ 决定点击穿透
 *  - 拖拽窗口、右键菜单、系统托盘、设置窗口、设置持久化
 *  - --shot 截图模式（给 README 生成图片用）
 */
const { app, BrowserWindow, Menu, Tray, ipcMain, screen, nativeImage, dialog, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const APP_NAME = 'Rubi';
const REPO_URL = 'https://github.com/hwangarlete812-star/rubi-desktop-pet';
const WIN_W = 420;
const WIN_H = 480;

const argv = process.argv;
const isShot = argv.includes('--shot');
const isSelfTest = argv.includes('--selftest');
// 自检时用临时的 userData，别弄脏用户真正的设置与窗口位置
if (isSelfTest) app.setPath('userData', path.join(os.tmpdir(), `rubi-selftest-${Date.now()}`));
const getArg = (name, fallback = '') => {
  const hit = argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const shotPose = getArg('pose', 'idle');
const shotAlpha = argv.includes('--alpha');

const DEFAULT_SETTINGS = {
  name: 'Rubi',
  scale: 1,
  palette: 'ginger',
  alwaysOnTop: true,
  idleSleepSec: 60,
  autoLaunch: false,
};
const PALETTE_KEYS = ['ginger', 'milktea', 'cream', 'oat', 'smoke'];
const SLEEP_OPTIONS = [0, 30, 60, 120];

app.setName(APP_NAME);
if (process.platform === 'win32') app.setAppUserModelId('io.github.hwangarlete812-star.rubi');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');

let petWin = null;
let tray = null;
let settingsWin = null;
let store = { settings: { ...DEFAULT_SETTINGS }, windowPos: null };
let dragging = null;
let interactive = false;
let sleeping = false;
let cursorTimer = null;
let isQuitting = false;

// ============================================================
//  设置持久化
// ============================================================
function storePath() {
  return path.join(app.getPath('userData'), 'rubi.json');
}

function loadStore() {
  try {
    // 去掉可能存在的 BOM（用记事本改过设置文件时会带上）
    const text = fs.readFileSync(storePath(), 'utf8').replace(/^\uFEFF/, '');
    const raw = JSON.parse(text);
    store = {
      settings: sanitizeSettings({ ...DEFAULT_SETTINGS, ...(raw.settings || {}) }),
      windowPos: raw.windowPos || null,
    };
  } catch {
    store = { settings: { ...DEFAULT_SETTINGS }, windowPos: null };
  }
}

function saveStore() {
  try {
    fs.mkdirSync(path.dirname(storePath()), { recursive: true });
    fs.writeFileSync(storePath(), JSON.stringify(store, null, 2));
  } catch (err) {
    console.error('[store] 保存失败', err);
  }
}

function sanitizeSettings(input) {
  const s = { ...DEFAULT_SETTINGS, ...(input || {}) };
  return {
    name: String(s.name || 'Rubi').trim().slice(0, 12) || 'Rubi',
    scale: Math.min(1.25, Math.max(0.7, Number(s.scale) || 1)),
    palette: PALETTE_KEYS.includes(s.palette) ? s.palette : 'milktea',
    alwaysOnTop: Boolean(s.alwaysOnTop),
    idleSleepSec: SLEEP_OPTIONS.includes(Number(s.idleSleepSec)) ? Number(s.idleSleepSec) : 60,
    autoLaunch: Boolean(s.autoLaunch),
  };
}

function publicSettings() {
  return {
    ...store.settings,
    version: app.getVersion(),
    repoUrl: REPO_URL,
  };
}

function broadcastSettings() {
  if (petWin && !petWin.isDestroyed()) petWin.webContents.send('pet:settings', publicSettings());
}

// ============================================================
//  屏幕 / 窗口位置
// ============================================================
function getWorkArea() {
  return screen.getPrimaryDisplay().workArea;
}

function defaultWindowPos() {
  const wa = getWorkArea();
  return {
    x: Math.round(wa.x + wa.width - WIN_W - 16),
    y: Math.round(wa.y + wa.height - WIN_H - 4),
  };
}

function centerWindowPos() {
  const wa = getWorkArea();
  return { x: Math.round(wa.x + (wa.width - WIN_W) / 2), y: Math.round(wa.y + (wa.height - WIN_H) / 2) };
}

function isOnSomeDisplay(pos) {
  if (!pos) return false;
  return screen.getAllDisplays().some((d) => {
    const wa = d.workArea;
    const cx = pos.x + WIN_W / 2;
    const cy = pos.y + WIN_H / 2;
    return cx >= wa.x && cx <= wa.x + wa.width && cy >= wa.y && cy <= wa.y + wa.height;
  });
}

function rememberPosition() {
  if (!petWin || petWin.isDestroyed()) return;
  const [x, y] = petWin.getPosition();
  store.windowPos = { x, y };
  saveStore();
}

function clampPetToScreen() {
  if (!petWin || petWin.isDestroyed()) return;
  const b = petWin.getBounds();
  const wa = screen.getDisplayMatching(b).workArea;
  const x = Math.max(wa.x, Math.min(b.x, wa.x + wa.width - b.width));
  const y = Math.max(wa.y, Math.min(b.y, wa.y + wa.height - b.height));
  if (x !== b.x || y !== b.y) petWin.setPosition(Math.round(x), Math.round(y));
  rememberPosition();
}

function snapToBottomRight() {
  if (!petWin || petWin.isDestroyed()) return;
  const wa = getWorkArea();
  const b = petWin.getBounds();
  petWin.setPosition(Math.round(wa.x + wa.width - b.width - 16), Math.round(wa.y + wa.height - b.height - 4));
  rememberPosition();
}

function movePetToDefault() {
  snapToBottomRight();
}

// ============================================================
//  桌宠窗口
// ============================================================
function createPetWindow() {
  const size = { width: WIN_W, height: WIN_H };
  const savedPosValid = !isShot && isOnSomeDisplay(store.windowPos);
  let pos;
  if (isShot) pos = centerWindowPos();
  else if (savedPosValid) pos = store.windowPos;
  else pos = defaultWindowPos();

  petWin = new BrowserWindow({
    ...size,
    x: Math.round(pos.x),
    y: Math.round(pos.y),
    transparent: true,
    backgroundColor: '#00000000',
    frame: false,
    useContentSize: true,
    resizable: false,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    hasShadow: false,
    thickFrame: false,
    skipTaskbar: true,
    alwaysOnTop: store.settings.alwaysOnTop,
    show: false,
    title: 'Rubi',
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      spellcheck: false,
      backgroundThrottling: false,
    },
  });

  petWin.setAlwaysOnTop(store.settings.alwaysOnTop, 'floating');
  petWin.setMenuBarVisibility(false);
  petWin.setIgnoreMouseEvents(true, { forward: true });

  petWin.webContents.on('console-message', (details) => {
    if (details && details.message) console.log('[renderer]', details.message);
  });
  petWin.webContents.on('did-fail-load', (_e, code, desc) => console.error('[renderer] load failed', code, desc));

  petWin.loadFile(
    path.join(__dirname, 'renderer', 'index.html'),
    isShot
      ? { query: { shot: '1', pose: shotPose, yaw: getArg('yaw', '0'), ...(shotAlpha ? { alpha: '1' } : {}) } }
      : undefined
  );

  petWin.once('ready-to-show', () => {
    if (!petWin || petWin.isDestroyed()) return;
    if (isShot) petWin.show();
    else {
      // 窗口实际尺寸在 Windows 上可能和请求值差几个像素，显示后再精确贴到右下角
      if (!savedPosValid) snapToBottomRight();
      petWin.showInactive();
    }
  });

  petWin.on('closed', () => {
    petWin = null;
  });
}

function showPet() {
  if (!petWin || petWin.isDestroyed()) {
    createPetWindow();
    return;
  }
  if (petWin.isMinimized()) petWin.restore();
  petWin.showInactive();
}

function sendCommand(name) {
  if (petWin && !petWin.isDestroyed()) petWin.webContents.send('pet:command', name);
}

// ============================================================
//  鼠标轮询：决定「现在要不要让鼠标穿透」
// ============================================================
function startCursorPolling() {
  if (cursorTimer) clearInterval(cursorTimer);
  cursorTimer = setInterval(() => {
    if (!petWin || petWin.isDestroyed() || !petWin.webContents) return;
    const p = screen.getCursorScreenPoint();

    if (dragging) {
      // 拖拽中：窗口跟着鼠标走
      petWin.setPosition(Math.round(p.x - dragging.offX), Math.round(p.y - dragging.offY));
      return;
    }

    const b = petWin.getContentBounds();
    const inside = p.x >= b.x && p.y >= b.y && p.x < b.x + b.width && p.y < b.y + b.height;
    petWin.webContents.send('pet:cursor', { x: p.x - b.x, y: p.y - b.y, inside });
  }, 40);
}

// ============================================================
//  托盘 & 菜单
// ============================================================
function trayIconPath() {
  return path.join(__dirname, '..', 'assets', 'tray.png');
}

function createTray() {
  try {
    tray = new Tray(nativeImage.createFromPath(trayIconPath()));
  } catch (err) {
    console.error('[tray] 创建失败', err);
    return;
  }
  tray.setToolTip('Rubi · 垂耳兔桌宠');
  tray.on('click', () => {
    if (!petWin || petWin.isDestroyed()) createPetWindow();
    else if (petWin.isVisible()) petWin.hide();
    else petWin.showInactive();
  });
  refreshTray();
}

function refreshTray() {
  if (!tray) return;
  const name = store.settings.name.replace(/&/g, '&&');
  const menu = Menu.buildFromTemplate([
    { label: `${name} · ${sleeping ? '睡觉中…' : '正在发呆'}`, enabled: false },
    { type: 'separator' },
    {
      label: petWin && petWin.isVisible() ? '隐藏到托盘' : '显示 Rubi',
      click: () => {
        if (!petWin || petWin.isDestroyed()) createPetWindow();
        else if (petWin.isVisible()) petWin.hide();
        else petWin.showInactive();
      },
    },
    {
      label: '摸摸头',
      click: () => {
        showPet();
        sendCommand('pet');
      },
    },
    {
      label: '喂点零食',
      click: () => {
        showPet();
        sendCommand('feed');
      },
    },
    { label: sleeping ? '叫它起床' : '哄它睡觉', click: () => { showPet(); sendCommand('toggle-sleep'); } },
    { type: 'separator' },
    { label: '设置…', click: () => openSettings() },
    { label: '回到屏幕右下角', click: () => movePetToDefault() },
    { type: 'separator' },
    { label: '关于 Rubi', click: () => showAbout() },
    { label: '退出 Rubi', click: () => quitApp() },
  ]);
  tray.setContextMenu(menu);
}

function showPetMenu() {
  if (!petWin || petWin.isDestroyed()) return;
  const name = store.settings.name.replace(/&/g, '&&');
  const template = [
    { label: `摸摸 ${name}`, click: () => sendCommand('pet') },
    { label: '喂点零食', click: () => sendCommand('feed') },
    { label: '蹦一下', click: () => sendCommand('hop') },
    { label: sleeping ? '叫它起床' : '哄它睡觉', click: () => sendCommand('toggle-sleep') },
    { type: 'separator' },
    { label: '设置…', click: () => openSettings() },
    {
      label: '始终置顶',
      type: 'checkbox',
      checked: store.settings.alwaysOnTop,
      click: (item) => updateSettings({ alwaysOnTop: item.checked }),
    },
    {
      label: '开机自动启动',
      type: 'checkbox',
      checked: store.settings.autoLaunch,
      click: (item) => updateSettings({ autoLaunch: item.checked }),
    },
    { type: 'separator' },
    { label: '回到屏幕右下角', click: () => movePetToDefault() },
    { label: '隐藏到托盘', click: () => petWin && petWin.hide() },
    { label: '退出', click: () => quitApp() },
  ];
  Menu.buildFromTemplate(template).popup({ window: petWin });
}

function showAbout() {
  const opts = {
    type: 'none',
    title: '关于 Rubi',
    message: `Rubi · 垂耳兔桌宠  v${app.getVersion()}`,
    detail:
      '以我家垂耳兔为原型做的开源 3D 桌面宠物。\n' +
      'Electron + Three.js，模型和动画全部用代码捏出来。\n\n' +
      REPO_URL,
    buttons: ['好耶', '打开 GitHub 仓库'],
    defaultId: 0,
    cancelId: 0,
    noLink: true,
  };
  const iconPath = path.join(__dirname, '..', 'assets', 'icon.png');
  if (fs.existsSync(iconPath)) opts.icon = nativeImage.createFromPath(iconPath);
  const target = petWin && !petWin.isDestroyed() ? petWin : undefined;
  dialog.showMessageBox(target, opts).then(({ response }) => {
    if (response === 1) shell.openExternal(REPO_URL);
  });
}

function quitApp() {
  isQuitting = true;
  app.quit();
}

// ============================================================
//  设置窗口
// ============================================================
function openSettings() {
  if (settingsWin && !settingsWin.isDestroyed()) {
    settingsWin.show();
    settingsWin.focus();
    return;
  }
  settingsWin = new BrowserWindow({
    width: 440,
    height: 660,
    resizable: false,
    maximizable: false,
    minimizable: false,
    title: 'Rubi 设置',
    backgroundColor: '#fbf5ec',
    show: false,
    autoHideMenuBar: true,
    icon: path.join(__dirname, '..', 'assets', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'settings-preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });
  settingsWin.setMenuBarVisibility(false);
  settingsWin.loadFile(path.join(__dirname, 'settings', 'index.html'));
  settingsWin.once('ready-to-show', () => settingsWin.show());
  settingsWin.on('closed', () => {
    settingsWin = null;
  });
}

function updateSettings(patch) {
  const prev = store.settings;
  const next = sanitizeSettings({ ...prev, ...patch });
  store.settings = next;
  saveStore();

  if (next.alwaysOnTop !== prev.alwaysOnTop && petWin && !petWin.isDestroyed()) {
    petWin.setAlwaysOnTop(next.alwaysOnTop, 'floating');
  }
  if (next.autoLaunch !== prev.autoLaunch) applyAutoLaunch(next.autoLaunch);

  broadcastSettings();
  refreshTray();
  return next;
}

function applyAutoLaunch(enabled) {
  try {
    const exePath = process.env.PORTABLE_EXECUTABLE_FILE || process.execPath;
    app.setLoginItemSettings({
      openAtLogin: Boolean(enabled),
      path: exePath,
      args: app.isPackaged ? [] : [path.resolve(__dirname, '..')],
    });
  } catch (err) {
    console.error('[autoLaunch] 设置失败', err);
  }
}

// ============================================================
//  IPC
// ============================================================
function registerIpc() {
  // —— 桌宠窗口 ——
  ipcMain.on('pet:interactive', (_e, on) => {
    interactive = Boolean(on);
    if (!petWin || petWin.isDestroyed()) return;
    if (interactive) petWin.setIgnoreMouseEvents(false);
    else petWin.setIgnoreMouseEvents(true, { forward: true });
  });

  ipcMain.on('pet:drag-start', () => {
    if (!petWin || petWin.isDestroyed()) return;
    const c = screen.getCursorScreenPoint();
    const [wx, wy] = petWin.getPosition();
    dragging = { offX: c.x - wx, offY: c.y - wy };
    petWin.setAlwaysOnTop(store.settings.alwaysOnTop, 'floating');
  });

  ipcMain.on('pet:drag-end', () => {
    if (!dragging) return;
    dragging = null;
    clampPetToScreen();
  });

  ipcMain.on('pet:menu', () => showPetMenu());

  ipcMain.on('pet:state', (_e, state) => {
    const next = Boolean(state && state.sleeping);
    if (next !== sleeping) {
      sleeping = next;
      refreshTray();
      if (settingsWin && !settingsWin.isDestroyed()) settingsWin.webContents.send('settings:state', { sleeping });
    }
  });

  // —— 设置窗口 / 公共 ——
  ipcMain.handle('settings:get-public', () => publicSettings());

  ipcMain.handle('settings:save', (_e, patch) => {
    const allowed = {};
    for (const key of Object.keys(DEFAULT_SETTINGS)) {
      if (patch && Object.prototype.hasOwnProperty.call(patch, key)) allowed[key] = patch[key];
    }
    updateSettings(allowed);
    return { ok: true, settings: publicSettings() };
  });

  ipcMain.on('settings:close', (e) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    if (win) win.close();
  });

  ipcMain.on('app:open-repo', () => {
    shell.openExternal(REPO_URL);
  });

  ipcMain.on('pet:reset-position', () => movePetToDefault());
}

// ============================================================
//  截图模式：npm run shot -- --pose=happy
// ============================================================
function setupShot() {
  ipcMain.once('pet:ready', () => {
    const wait = Number(getArg('wait', '1900')) || 1900;
    setTimeout(async () => {
      try {
        const image = await petWin.webContents.capturePage();
        const size = image.getSize();
        const outArg = getArg('out', '');
        const out = outArg
          ? path.resolve(process.cwd(), outArg)
          : path.join(__dirname, '..', 'docs', 'images', `${shotPose}${shotAlpha ? '-alpha' : ''}.png`);
        fs.mkdirSync(path.dirname(out), { recursive: true });
        fs.writeFileSync(out, image.toPNG());
        console.log(`[shot] ${shotPose} → ${out} (${size.width}×${size.height})`);
      } catch (err) {
        console.error('[shot] 截图失败', err);
      }
      app.quit();
    }, wait);
  });
}

// ============================================================
//  自检：npm run check（不碰真实设置，用临时 userData）
// ============================================================
async function runSelfTest() {
  const results = [];
  const check = (name, ok, detail = '') => {
    results.push({ name, ok });
    console.log(`[selftest] ${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`);
  };
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  try {
    await new Promise((resolve) => ipcMain.once('pet:ready', resolve));
    await wait(300);
    check('桌宠窗口已显示', Boolean(petWin && petWin.isVisible()));
    const pb = petWin.getContentBounds();
    const vp = await petWin.webContents.executeJavaScript('({ w: innerWidth, h: innerHeight, dpr: devicePixelRatio })');
    check('渲染视口与窗口内容区一致', pb.width === vp.w && pb.height === vp.h, `视口 ${vp.w}×${vp.h} @${vp.dpr.toFixed(2)}x`);
    check('窗口大小约为 420×480', Math.abs(pb.width - WIN_W) <= 8 && Math.abs(pb.height - WIN_H) <= 8, `实际 ${pb.width}×${pb.height}`);

    // 鼠标在兔兔身上 → 渲染进程请求交互 → main 关闭点击穿透
    petWin.webContents.send('pet:cursor', { x: 210, y: 300, inside: true });
    await wait(250);
    check('鼠标悬停在兔兔身上时开启交互', interactive === true);
    // 鼠标在透明角落 → 重新开启点击穿透
    petWin.webContents.send('pet:cursor', { x: 6, y: 6, inside: true });
    await wait(250);
    check('透明区域恢复点击穿透', interactive === false);

    // 命令：摸摸头
    sendCommand('pet');
    await wait(500);
    check('「摸摸头」命令后仍然醒着', sleeping === false);

    // 睡觉 / 叫醒
    sendCommand('toggle-sleep');
    await wait(500);
    check('renderer 上报「睡着了」', sleeping === true);
    sendCommand('toggle-sleep');
    await wait(300);
    check('再次切换后醒来', sleeping === false);

    // 设置窗口
    const before = JSON.stringify(store.settings);
    openSettings();
    await new Promise((resolve) => settingsWin.webContents.once('did-finish-load', resolve));
    await wait(700);
    check('设置窗口已加载', Boolean(settingsWin && !settingsWin.isDestroyed()));
    const shot = await settingsWin.webContents.capturePage();
    const shotsDir = app.isPackaged
      ? path.join(os.tmpdir(), 'rubi-selftest')
      : path.join(__dirname, '..', 'docs', 'images');
    fs.mkdirSync(shotsDir, { recursive: true });
    fs.writeFileSync(path.join(shotsDir, 'settings.png'), shot.toPNG());
    console.log('[selftest] 设置窗口截图已保存', path.join(shotsDir, 'settings.png'));

    const js =
      "window.rubiSettings.save({ name: 'Rubi', scale: 1.1, palette: 'oat', idleSleepSec: 30, alwaysOnTop: true, autoLaunch: false }).then(r => r.ok)";
    const ok = await settingsWin.webContents.executeJavaScript(js);
    await wait(350);
    check('通过 preload 保存设置返回 ok', ok === true);
    check('设置已写入（scale 1.1 / palette oat）', store.settings.scale === 1.1 && store.settings.palette === 'oat');

    updateSettings(JSON.parse(before));
    await wait(300);
    if (settingsWin && !settingsWin.isDestroyed()) settingsWin.close();
    await wait(250);
    check('设置窗口可正常关闭', settingsWin === null || settingsWin.isDestroyed());

    const failed = results.filter((r) => !r.ok);
    console.log(`[selftest] ${results.length - failed.length}/${results.length} passed`);
    if (failed.length) console.log('[selftest] FAILED: ' + failed.map((f) => f.name).join(', '));
    fs.writeFileSync(path.join(os.tmpdir(), 'rubi-selftest-result.json'), JSON.stringify({ results, passed: failed.length === 0 }, null, 2));
  } catch (err) {
    console.error('[selftest] ERROR', err);
  }
  await wait(300);
  app.quit();
}

// ============================================================
//  启动
// ============================================================
let gotLock = true;
if (!isShot) gotLock = app.requestSingleInstanceLock();

if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!petWin || petWin.isDestroyed()) createPetWindow();
    else {
      petWin.showInactive();
      sendCommand('hop');
    }
  });

  app.whenReady().then(() => {
    loadStore();
    registerIpc();
    if (isShot) setupShot();
    createPetWindow();

    if (!isShot) {
      createTray();
      if (!isSelfTest) startCursorPolling();
      screen.on('display-metrics-changed', () => clampPetToScreen());
      screen.on('display-removed', () => clampPetToScreen());
      if (isSelfTest) runSelfTest();
    }
  });

  app.on('before-quit', () => {
    isQuitting = true;
    if (!isShot && !isSelfTest) rememberPosition();
  });

  app.on('window-all-closed', () => {
    if (isShot) app.quit();
  });

  app.on('activate', () => {
    if (!petWin || petWin.isDestroyed()) createPetWindow();
  });
}
