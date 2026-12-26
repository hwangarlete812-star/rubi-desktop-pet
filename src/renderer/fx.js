/**
 * 小小的特效层：爱心、Zzz、饼干屑、闪光。
 * 全部是 Canvas 画出来的贴图 + THREE.Sprite，随手删除，不占资源。
 */
import * as THREE from 'three';

function makeTexture(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function heartTexture() {
  return makeTexture(128, (ctx) => {
    ctx.translate(64, 60);
    ctx.beginPath();
    for (let i = 0; i <= 64; i++) {
      const a = (i / 64) * Math.PI * 2;
      const x = 16 * Math.sin(a) ** 3;
      const y = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
      const s = 2.55;
      if (i === 0) ctx.moveTo(x * s, y * s);
      else ctx.lineTo(x * s, y * s);
    }
    ctx.closePath();
    const grad = ctx.createLinearGradient(0, -50, 0, 50);
    grad.addColorStop(0, '#ffa6bb');
    grad.addColorStop(1, '#ff6f93');
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(-16, -22, 8, 5, -0.5, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.fill();
  });
}

function sparkleTexture() {
  return makeTexture(128, (ctx) => {
    ctx.beginPath();
    ctx.moveTo(64, 4);
    ctx.quadraticCurveTo(72, 56, 124, 64);
    ctx.quadraticCurveTo(72, 72, 64, 124);
    ctx.quadraticCurveTo(56, 72, 4, 64);
    ctx.quadraticCurveTo(56, 56, 64, 4);
    ctx.closePath();
    const grad = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
    grad.addColorStop(0, '#fffdf3');
    grad.addColorStop(0.45, '#ffe9a1');
    grad.addColorStop(1, '#ffc866');
    ctx.fillStyle = grad;
    ctx.fill();
  });
}

function zzzTexture() {
  return makeTexture(128, (ctx) => {
    ctx.font = '900 104px "Segoe UI", "Arial Rounded MT Bold", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.strokeText('z', 64, 68);
    ctx.fillStyle = '#a391e8';
    ctx.fillText('z', 64, 68);
  });
}

function crumbTexture() {
  return makeTexture(64, (ctx) => {
    const g = ctx.createRadialGradient(26, 24, 2, 32, 32, 28);
    g.addColorStop(0, '#d9a36d');
    g.addColorStop(1, '#9b6a3f');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(32, 32, 24, 0, Math.PI * 2);
    ctx.fill();
  });
}

export class Fx {
  constructor(parent) {
    this.group = new THREE.Group();
    this.group.name = 'fx';
    parent.add(this.group);
    this.items = [];
    this.textures = {
      heart: heartTexture(),
      sparkle: sparkleTexture(),
      zzz: zzzTexture(),
      crumb: crumbTexture(),
    };
  }

  spawn(type, x, y, z, opts = {}) {
    const {
      vx = 0,
      vy = 0.4,
      vz = 0,
      gravity = 0,
      life = 1.4,
      s0 = 0.2,
      s1 = 0.32,
      sway = 0,
      swaySpeed = 3,
      spin = 0,
      opacity = 1,
      damping = 0,
    } = opts;
    const mat = new THREE.SpriteMaterial({
      map: this.textures[type],
      transparent: true,
      depthWrite: false,
      opacity: 0,
      toneMapped: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(s0);
    this.group.add(sprite);
    this.items.push({
      sprite,
      type,
      age: 0,
      life,
      vx,
      vy,
      vz,
      gravity,
      s0,
      s1,
      sway,
      swaySpeed,
      spin,
      opacity,
      damping,
      phase: Math.random() * Math.PI * 2,
      rot: (Math.random() - 0.5) * 0.5,
    });
  }

  /** 一大把粉粉的爱心 */
  hearts(x, y, z, n = 6) {
    for (let i = 0; i < n; i++) {
      this.spawn('heart', x + (Math.random() - 0.5) * 0.62, y + Math.random() * 0.16, z + (Math.random() - 0.5) * 0.3, {
        vx: (Math.random() - 0.5) * 0.25,
        vy: 0.32 + Math.random() * 0.26,
        damping: 0.9,
        life: 1.15 + Math.random() * 0.5,
        s0: 0.16 + Math.random() * 0.1,
        s1: 0.3 + Math.random() * 0.12,
        sway: 0.3,
        swaySpeed: 2.5 + Math.random() * 2,
      });
    }
  }

  /** 睡觉时飘起来的 z */
  zzz(x, y, z) {
    this.spawn('zzz', x, y, z, {
      vx: 0.13,
      vy: 0.28,
      damping: 0.35,
      life: 3.0,
      s0: 0.2,
      s1: 0.42,
      sway: 0.3,
      swaySpeed: 1.6,
      opacity: 0.95,
    });
  }

  /** 啃胡萝卜掉下来的碎屑 */
  crumbs(x, y, z, n = 2) {
    for (let i = 0; i < n; i++) {
      this.spawn('crumb', x + (Math.random() - 0.5) * 0.2, y, z + (Math.random() - 0.5) * 0.15, {
        vx: (Math.random() - 0.5) * 0.5,
        vy: 0.15 + Math.random() * 0.35,
        vz: 0.15,
        gravity: -3.2,
        life: 0.55 + Math.random() * 0.15,
        s0: 0.055,
        s1: 0.035,
        spin: (Math.random() - 0.5) * 2,
      });
    }
  }

  /** 亮晶晶的小星星 */
  sparkles(x, y, z, n = 5) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      this.spawn('sparkle', x + Math.cos(a) * (0.3 + Math.random() * 0.35), y + (Math.random() - 0.5) * 0.5, z + 0.2, {
        vx: Math.cos(a) * 0.15,
        vy: 0.12 + Math.random() * 0.15,
        life: 0.7 + Math.random() * 0.5,
        s0: 0.06,
        s1: 0.16,
      });
    }
  }

  update(dt) {
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.group.remove(p.sprite);
        p.sprite.material.dispose();
        this.items.splice(i, 1);
        continue;
      }
      p.vy += (p.gravity - p.vy * p.damping) * dt;
      p.vx -= p.vx * p.damping * dt;
      const s = p.sprite;
      s.position.x += p.vx * dt + Math.sin(p.age * p.swaySpeed + p.phase) * p.sway * dt;
      s.position.y += p.vy * dt;
      s.position.z += p.vz * dt;
      const k = p.age / p.life;
      s.scale.setScalar(p.s0 + (p.s1 - p.s0) * k);
      s.material.opacity = p.opacity * Math.min(1, p.age / 0.1) * Math.pow(1 - k, 0.65);
      s.material.rotation = p.rot + p.spin * p.age;
    }
  }
}
