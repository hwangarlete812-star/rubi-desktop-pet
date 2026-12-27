/**
 * Rubi 的渲染进程入口：
 *  - 搭好场景、灯光、相机
 *  - 管理「状态机」：发呆 / 开心 / 吃东西 / 睡觉 / 被拖起来
 *  - 接收主进程转发的鼠标位置，做射线检测来决定「鼠标现在是否在兔兔身上」
 */
import * as THREE from 'three';
import { Rabbit } from './rabbit.js';
import { Fx } from './fx.js';

const params = new URLSearchParams(location.search);
const isShot = params.get('shot') === '1';
const shotPose = params.get('pose') || 'idle';
const shotAlpha = params.get('alpha') === '1';
if (isShot && !shotAlpha) document.body.classList.add('shot');

// —— 没有 preload 时（比如普通浏览器里）也要能跑 ——
const noop = () => {};
const api = window.rubi || {
  onCursor: noop,
  onCommand: noop,
  onSettings: noop,
  setInteractive: noop,
  startDrag: noop,
  endDrag: noop,
  openMenu: noop,
  reportState: noop,
  ready: noop,
  getSettings: async () => ({}),
};

// ============================================================
//  Three.js 基础三件套
// ============================================================
const canvas = document.getElementById('pet');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.setClearColor(0x000000, 0);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NeutralToneMapping ?? THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(30, window.innerWidth / window.innerHeight, 0.1, 60);
camera.position.set(0, 1.55, 7.3);
camera.lookAt(0, 1.22, 0);

// 灯光：暖色主光 + 冷色补光 + 背后轮廓光 + 环境半球光
scene.add(new THREE.HemisphereLight(0xfff6ee, 0xd8c1ae, 1.05));
const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.25);
keyLight.position.set(2.8, 5, 4.5);
scene.add(keyLight);
const fillLight = new THREE.DirectionalLight(0xe9e4ff, 0.75);
fillLight.position.set(-4, 2.2, 3);
scene.add(fillLight);
const rimLight = new THREE.DirectionalLight(0xffe8cf, 1.15);
rimLight.position.set(-2, 4, -4.5);
scene.add(rimLight);

const world = new THREE.Group(); // 用来给「大小」设置做整体缩放
scene.add(world);
// 截图模式可以指定 --yaw=120 看侧面/背面（验证花纹用）
if (isShot) world.rotation.y = THREE.MathUtils.degToRad(Number(params.get('yaw')) || 0);

// 脚底的一团软软的接触阴影（Canvas 径向渐变 + 半透明平面）
{
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(128, 128, 6, 128, 128, 128);
  grad.addColorStop(0, 'rgba(88,58,42,0.65)');
  grad.addColorStop(0.35, 'rgba(88,58,42,0.36)');
  grad.addColorStop(0.7, 'rgba(88,58,42,0.12)');
  grad.addColorStop(1, 'rgba(88,58,42,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const shadowMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.8, depthWrite: false });
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.9), shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.set(0, 0.012, 0.06);
  world.add(shadow);
}

const rabbit = new Rabbit('milktea');
world.add(rabbit.root);
const fx = new Fx(world);

// ============================================================
//  设置
// ============================================================
let settings = { name: 'Rubi', scale: 1, palette: 'milktea', idleSleepSec: 60 };
let autoSleepSec = 60;

function applySettings(s) {
  if (!s) return;
  settings = { ...settings, ...s };
  const scale = Math.min(1.25, Math.max(0.7, Number(s.scale) || 1));
  world.scale.setScalar(scale);
  if (s.palette) rabbit.setPalette(s.palette);
  if (s.idleSleepSec !== undefined) autoSleepSec = Math.max(0, Number(s.idleSleepSec) || 0);
}
try {
  applySettings(await api.getSettings());
} catch (err) {
  console.error('读取设置失败', err);
}
api.onSettings(applySettings);

// ============================================================
//  状态机
// ============================================================
let t = 0;
let lastInteract = 0;
let happyUntil = -1;
let eatUntil = -1;
let sleeping = false;
let lastReportedSleep = null;

let nextBlink = 2;
let nextEar = 4;
let nextMicroHop = 11;
let nextTilt = 6;
let tiltUntil = -1;
let tiltValue = 0;
let nextZzz = 0;
let nextCrumb = 0;
let nextShotHeart = 0;

function reportSleep(force = false) {
  if (force || lastReportedSleep !== sleeping) {
    lastReportedSleep = sleeping;
    api.reportState({ sleeping });
  }
}

function onPetClick() {
  lastInteract = t;
  if (sleeping) {
    sleeping = false;
    reportSleep();
  }
  eatUntil = -1;
  rabbit.showCarrot(false);
  happyUntil = t + 2.3;
  rabbit.earLiftTarget = 0;
  rabbit.hop(0.27, 0.5);
  rabbit.twitchEar(0, 1.1);
  rabbit.twitchEar(1, 1.15);
  fx.hearts(0, 2.15, 0.28, 7);
}

function feed() {
  lastInteract = t;
  if (sleeping) {
    sleeping = false;
    reportSleep();
  }
  happyUntil = -1;
  eatUntil = t + 4.6;
  rabbit.showCarrot(true);
  rabbit.earLiftTarget = 0;
  rabbit.twitchEar(0, 0.7);
  nextCrumb = t + 0.45;
}

function goToSleep() {
  if (sleeping) return;
  sleeping = true;
  happyUntil = -1;
  eatUntil = -1;
  rabbit.showCarrot(false);
  rabbit.earLiftTarget = 0;
  nextZzz = t + 0.3;
  reportSleep();
}

function wakeUp(quiet = false) {
  if (!sleeping) return;
  sleeping = false;
  lastInteract = t;
  reportSleep();
  if (!quiet) {
    rabbit.hop(0.16, 0.4);
    happyUntil = t + 0.9;
  }
}

function toggleSleep() {
  if (sleeping) wakeUp(false);
  else goToSleep();
}

api.onCommand((name) => {
  switch (name) {
    case 'pet':
      onPetClick();
      break;
    case 'feed':
      feed();
      break;
    case 'hop':
      lastInteract = t;
      rabbit.hop(0.34, 0.55);
      rabbit.twitchEar(0, 0.8);
      break;
    case 'toggle-sleep':
      toggleSleep();
      break;
    case 'sleep':
      goToSleep();
      break;
    case 'wake':
      wakeUp(false);
      break;
    case 'blink':
      rabbit.startBlink(t);
      break;
  }
});

// ============================================================
//  鼠标 / 射线 / 拖拽
// ============================================================
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const cursor = { inside: false, x: 0, y: 0 };
let hover = false;
let dragging = false;
let press = null;

function raycastAt(x, y) {
  ndc.x = (x / window.innerWidth) * 2 - 1;
  ndc.y = -(y / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  return raycaster.intersectObjects(rabbit.hitMeshes, false).length > 0;
}

function updateHover() {
  if (dragging) {
    canvas.style.cursor = 'grabbing';
    return;
  }
  const hit = cursor.inside ? raycastAt(cursor.x, cursor.y) : false;
  if (hit !== hover) {
    hover = hit;
    api.setInteractive(hit);
  }
  canvas.style.cursor = hit ? 'grab' : 'default';
}

api.onCursor((p) => {
  cursor.inside = Boolean(p && p.inside);
  cursor.x = p ? p.x : 0;
  cursor.y = p ? p.y : 0;
  updateHover();
});

function beginDrag() {
  dragging = true;
  press = null;
  if (sleeping) {
    sleeping = false;
    reportSleep();
  }
  happyUntil = -1;
  eatUntil = -1;
  rabbit.showCarrot(false);
  rabbit.earLiftTarget = 1;
  api.startDrag();
  api.setInteractive(true);
  canvas.style.cursor = 'grabbing';
}

function finishDrag() {
  dragging = false;
  api.endDrag();
  rabbit.earLiftTarget = 0;
  lastInteract = t;
  happyUntil = t + 0.85;
  rabbit.hop(0.08, 0.32);
  updateHover();
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== 0) return;
  press = { id: e.pointerId, x: e.clientX, y: e.clientY, dragging: false };
  try {
    canvas.setPointerCapture(e.pointerId);
  } catch {
    /* ignore */
  }
  e.preventDefault();
});

canvas.addEventListener('pointermove', (e) => {
  if (!press || press.id !== e.pointerId || press.dragging) return;
  if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > 5) {
    press.dragging = true;
    beginDrag();
  }
});

function releasePress(e, cancelled) {
  if (!press || press.id !== e.pointerId) return;
  const wasDragging = press.dragging;
  press = null;
  try {
    canvas.releasePointerCapture(e.pointerId);
  } catch {
    /* ignore */
  }
  if (wasDragging) finishDrag();
  else if (!cancelled) onPetClick();
}

canvas.addEventListener('pointerup', (e) => releasePress(e, false));
canvas.addEventListener('pointercancel', (e) => releasePress(e, true));

canvas.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  api.openMenu();
});

// 鼠标移出窗口时，主进程会把 inside 置为 false —— 但 pointer capture 期间不会丢。
// 另外再兜底一次：窗口失焦且没有按着键时，把悬停状态复位。
window.addEventListener('blur', () => {
  if (!press && !dragging) updateHover();
});

// 大屏 / 缩放变化时保持画布分辨率正确
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
});

// ============================================================
//  截图用的小彩蛋：npm run shot -- --pose=happy|sleep|eat
// ============================================================
if (isShot) {
  const badgeText = {
    idle: 'Rubi · 垂耳兔桌宠',
    happy: '摸摸头 ♡',
    sleep: 'Zzz… 做个好梦',
    eat: '啊呜 —— 胡萝卜！',
    hop: '蹦一下！',
  };
  const badge = document.getElementById('badge');
  if (badge) badge.textContent = badgeText[shotPose] || badgeText.idle;

  setTimeout(() => {
    if (shotPose === 'happy') {
      lastInteract = t;
      happyUntil = t + 2.4;
      rabbit.hop(0.24, 0.5);
      rabbit.twitchEar(0, 1.1);
      rabbit.twitchEar(1, 1.1);
      fx.hearts(0, 2.15, 0.28, 6);
    } else if (shotPose === 'sleep') {
      goToSleep();
    } else if (shotPose === 'eat') {
      feed();
    } else if (shotPose === 'hop') {
      rabbit.hop(0.3, 0.6);
    }
  }, 250);
}

// ============================================================
//  每帧更新
// ============================================================
function updateState() {
  // 闲置时的小动作
  if (!sleeping && !dragging) {
    if (t > nextBlink) {
      rabbit.startBlink(t);
      nextBlink = t + (Math.random() < 0.28 ? 0.3 : 2.2 + Math.random() * 3.4);
    }
    if (t > nextEar) {
      rabbit.twitchEar(Math.random() < 0.5 ? 0 : 1, 0.5 + Math.random() * 0.7);
      nextEar = t + 3 + Math.random() * 5;
    }
    if (t > nextMicroHop && t > happyUntil && t > eatUntil) {
      rabbit.hop(0.05 + Math.random() * 0.05, 0.42);
      nextMicroHop = t + 8 + Math.random() * 12;
    }
    if (t > nextTilt) {
      tiltUntil = t + 1.3;
      tiltValue = (Math.random() < 0.5 ? -1 : 1) * (0.05 + Math.random() * 0.06);
      nextTilt = t + 7 + Math.random() * 8;
    }
  }

  // 太久没理它，就自己睡着啦
  if (
    !sleeping &&
    autoSleepSec > 0 &&
    t - lastInteract > autoSleepSec &&
    t > happyUntil &&
    t > eatUntil &&
    !dragging
  ) {
    goToSleep();
  }

  // 吃东西结束 → 回味无穷地开心一下
  if (eatUntil > 0 && t >= eatUntil) {
    eatUntil = -1;
    rabbit.showCarrot(false);
    happyUntil = t + 1.3;
    fx.hearts(0, 2.15, 0.28, 4);
  }
  if (happyUntil > 0 && t >= happyUntil) happyUntil = -1;

  // 表情选择
  const eating = t < eatUntil;
  let expr = 'open';
  if (dragging) expr = 'open';
  else if (eating || t < happyUntil) expr = 'happy';
  else if (sleeping) expr = 'sleep';
  rabbit.setExpression(expr);

  // 视线跟着鼠标走
  let gx = 0;
  let gy = 0;
  if (cursor.inside && expr === 'open' && !dragging) {
    gx = THREE.MathUtils.clamp((cursor.x - window.innerWidth / 2) / (window.innerWidth * 0.32), -1, 1);
    gy = THREE.MathUtils.clamp((cursor.y - window.innerHeight * 0.45) / (window.innerHeight * 0.34), -1, 1);
  }
  rabbit.gaze.x = gx;
  rabbit.gaze.y = gy;

  // 好奇歪头
  rabbit.headTilt = expr === 'open' && t < tiltUntil ? tiltValue : 0;
  rabbit.earLiftTarget = dragging ? 1 : 0;

  // 睡觉的 Zzz
  if (sleeping && t > nextZzz) {
    fx.zzz(0.62 + Math.random() * 0.1, 2.12 + Math.random() * 0.1, 0.2);
    nextZzz = t + 1.5;
  }
  // 吃东西的碎屑
  if (eating && t > nextCrumb) {
    fx.crumbs(0.08, 1.3, 0.95, 2);
    nextCrumb = t + 0.27;
  }
  // 截图模式下持续撒爱心
  if (isShot && shotPose === 'happy' && t > nextShotHeart && t > 0.35) {
    fx.hearts(0, 2.15, 0.28, 3);
    happyUntil = t + 1;
    nextShotHeart = t + 0.5;
  }
}

let lastFrame = performance.now();
let started = false;

function tick() {
  requestAnimationFrame(tick);
  const now = performance.now();
  const dt = Math.min((now - lastFrame) / 1000, 0.05);
  lastFrame = now;
  t += dt;
  updateState();
  rabbit.update(dt, t);
  fx.update(dt);
  renderer.render(scene, camera);

  if (!started) {
    started = true;
    // 等第一帧真正画出来之后再告诉主进程「我准备好了」
    requestAnimationFrame(() => {
      reportSleep(true);
      api.ready();
    });
  }
}

requestAnimationFrame(tick);
