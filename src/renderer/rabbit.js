/**
 * Rubi —— 用 Three.js 程序化捏出来的一只垂耳兔。
 *
 * 这个文件里没有加载任何外部模型：身体、头、垂耳、眼睛、腮红、胡须、胡萝卜
 * 全部由基础几何体 + 材质拼出来。想看「它是怎么捏出来的」，从 buildBody()
 * 和 buildHead() 读起；想调比例，改那些 scale / position 数字即可。
 */
import * as THREE from 'three';
import { PALETTES } from './palette.js';

const WHITE = new THREE.Color('#ffffff');

function furMaterial(color) {
  const c = new THREE.Color(color);
  return new THREE.MeshPhysicalMaterial({
    color: c,
    roughness: 0.9,
    metalness: 0,
    sheen: 1,
    sheenRoughness: 0.72,
    sheenColor: c.clone().lerp(WHITE, 0.55),
  });
}

/** 用一串点连成一根圆管（胡须、嘴巴的线都用它） */
function tube(points, radius, material, segments = 20) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const geometry = new THREE.TubeGeometry(curve, segments, radius, 6, false);
  return new THREE.Mesh(geometry, material);
}

/** 心形鼻子：用经典的心形参数方程生成轮廓，再挤出一点点厚度 */
function heartGeometry(scale = 0.004) {
  const shape = new THREE.Shape();
  const N = 64;
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const x = 16 * Math.sin(a) ** 3;
    const y = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
    if (i === 0) shape.moveTo(x * scale, y * scale);
    else shape.lineTo(x * scale, y * scale);
  }
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 3,
    curveSegments: 4,
  });
  geometry.center();
  return geometry;
}

function radialTexture(stops) {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  for (const [offset, color] of stops) g.addColorStop(offset, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================
//  「橘白 · 我家兔兔」的花纹
//  用法：给球面上的一个方向算 0..1 的「橘色程度」（0 = 白毛，1 = 橘毛），
//  再按球体的经纬 UV 展开画成一张贴图。数值参考 reference/ 里的 6 张
//  本尊照片（照片本身不进 Git）。
// ============================================================
function smoothstep(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** 脑袋：白鼻梁（眉心的一片叶子）+ 橘色眼罩/脸颊 + 橘色后脑勺 */
function skullGinger(nx, ny, nz) {
  const ax = Math.abs(nx);
  // 中央白色鼻梁：眼睛一带最宽（占半张脸的 0.60），往上收窄成叶尖
  let blaze = 0.3;
  if (ny > 0.16) blaze = 0.3 - Math.min(1, (ny - 0.16) / 0.36) * 0.25;
  const outsideBlaze = smoothstep(blaze - 0.03, blaze + 0.03, ax); // 边缘给一点点毛绒绒的过渡
  const notChin = smoothstep(-0.6, -0.44, ny);
  const crown = smoothstep(0.53, 0.6, ny); // 橘色的头顶
  const front = Math.max(outsideBlaze * notChin, crown);
  const back = smoothstep(-0.3, -0.02, ny); // 后脑勺的橘色，往下到后颈变白
  const w = smoothstep(-0.08, 0.2, nz);
  return front * w + back * (1 - w);
}

/** 身体：一大片橘色鞍背 + 两侧橘肩，中间一条白腰带，胸口肚子留白 */
function bodyGinger(nx, ny, nz) {
  const ax = Math.abs(nx);
  // 斑块的边缘不要太直，加一点低频率的起伏（像真毛一样不规则）
  const wob = 0.035 * Math.sin(nx * 7.3 + nz * 5.1) + 0.02 * Math.sin(nz * 8.7 - nx * 3.3 + 1.3);

  // 橙色的鞍背：从腰背一直盖到臀部
  let t = smoothstep(-0.6 + wob, -0.45 + wob, ny) * (1 - smoothstep(0.07 + wob, 0.16 + wob, ny));
  // 脖子两侧肩头的橘色（和鞍背之间留一条白腰带）
  t = Math.max(
    t,
    smoothstep(0.34 + wob, 0.44 + wob, ny) * smoothstep(0.08, 0.2, ax) * (1 - smoothstep(0.68, 0.8, ny))
  );
  // 胸腹正面是白毛
  return t * (1 - smoothstep(0.28, 0.52, nz));
}

/**
 * 把「橘色程度」画成一张经纬展开的毛色贴图。
 * SphereGeometry 的 UV：u 是经度（0.25 处是正脸 +Z），v 是纬度（1 是头顶）。
 * 用贴图而不是顶点色，花纹的边界才会平滑、没有锯齿。
 */
function makeCoatTexture(amountFn, p, width = 1024, height = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const img = ctx.createImageData(width, height);

  const fur = new THREE.Color(p.fur).convertLinearToSRGB();
  const patch = new THREE.Color(p.patch || p.fur).convertLinearToSRGB();
  const fr = fur.r * 255, fg = fur.g * 255, fb = fur.b * 255;
  const pr = patch.r * 255, pg = patch.g * 255, pb = patch.b * 255;

  for (let py = 0; py < height; py++) {
    const theta = ((py + 0.5) / height) * Math.PI; // 0 = 头顶，π = 脚底
    const sy = Math.cos(theta);
    const st = Math.sin(theta);
    for (let px = 0; px < width; px++) {
      const phi = ((px + 0.5) / width) * Math.PI * 2;
      // 和 SphereGeometry 顶点公式对齐：x = -sinθ·cosφ, y = cosθ, z = sinθ·sinφ
      const t = amountFn(-Math.cos(phi) * st, sy, Math.sin(phi) * st);
      const k = (py * width + px) * 4;
      img.data[k] = fr + (pr - fr) * t;
      img.data[k + 1] = fg + (pg - fg) * t;
      img.data[k + 2] = fb + (pb - fb) * t;
      img.data[k + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

export class Rabbit {
  constructor(paletteKey = 'ginger') {
    this.root = new THREE.Group();
    this.root.name = 'Rubi';
    this.sphere = new THREE.SphereGeometry(1, 44, 32);
    // 身体 / 脑袋要多一点顶点，花纹的边界才够细腻
    this.bodyGeo = new THREE.SphereGeometry(1, 96, 72);
    this.skullGeo = new THREE.SphereGeometry(1, 96, 72);

    // —— 材质 ——
    this.mats = {
      fur: furMaterial('#ecd9bd'),
      furLight: furMaterial('#fbf2e4'),
      coatBody: furMaterial('#ffffff'), // 白色底 × 毛色贴图（map 在 paintCoat 里设置）
      coatSkull: furMaterial('#ffffff'),
      cheek: furMaterial('#ecd9bd'),
      tuft: furMaterial('#fbf2e4'),
      ear: furMaterial('#b58a68'),
      earInner: furMaterial('#e8b9a9'),
      nose: new THREE.MeshStandardMaterial({ color: '#b2786e', roughness: 0.62 }),
      eye: new THREE.MeshPhysicalMaterial({ color: '#2b1f1a', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08 }),
      mouth: new THREE.MeshStandardMaterial({ color: '#7b5548', roughness: 0.78 }),
      whisker: new THREE.MeshStandardMaterial({ color: '#9c8170', roughness: 0.8, transparent: true, opacity: 0.34 }),
      highlight: new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }),
      blush: new THREE.SpriteMaterial({
        map: radialTexture([
          [0, 'rgba(255,255,255,0.95)'],
          [0.42, 'rgba(255,255,255,0.62)'],
          [1, 'rgba(255,255,255,0)'],
        ]),
        color: '#f0a292',
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
      }),
      carrot: new THREE.MeshStandardMaterial({ color: '#f0995a', roughness: 0.72 }),
      leaf: new THREE.MeshStandardMaterial({ color: '#83a968', roughness: 0.8 }),
    };

    // —— 动画状态 ——
    this.expression = null;
    this.blinkStart = -10;
    this.blinkDur = 0.16;
    this.gaze = { x: 0, y: 0 };
    this.gazeSmooth = { x: 0, y: 0 };
    this.headTilt = 0;
    this.headTiltSmooth = 0;
    this.earSpring = [
      { a: -0.24, v: 0 },
      { a: 0.24, v: 0 },
    ];
    this.earLift = 0;
    this.earLiftTarget = 0;
    this.hopState = null;
    this.squash = 0;
    this.squashV = 0;
    this.carrotOn = false;
    this.carrotScale = 0;
    this.hitMeshes = [];

    this.buildBody();
    this.buildHead();
    this.buildCarrot();

    this.setPalette(paletteKey);
    this.setExpression('open');
  }

  // =========================================================
  //  身体
  // =========================================================
  buildBody() {
    const S = this.sphere;
    const g = new THREE.Group();
    this.root.add(g);
    this.bodyGroup = g;

    const addHit = (m) => this.hitMeshes.push(m);

    // 圆滚滚的梨形身体（顶点色 → 橘白花纹）
    const body = new THREE.Mesh(this.bodyGeo, this.mats.coatBody);
    body.scale.set(0.82, 0.82, 0.76);
    body.position.set(0, 0.82, -0.02);
    g.add(body);
    addHit(body);

    // 后腿（坐着时鼓出来的小屁股）
    for (const side of [-1, 1]) {
      const haunch = new THREE.Mesh(S, this.mats.fur);
      haunch.scale.set(0.32, 0.34, 0.42);
      haunch.position.set(side * 0.5, 0.34, 0.06);
      g.add(haunch);
      addHit(haunch);

      const foot = new THREE.Mesh(S, this.mats.furLight);
      foot.scale.set(0.275, 0.105, 0.4);
      foot.position.set(side * 0.52, 0.1, 0.2);
      g.add(foot);
      addHit(foot);
    }

    // 胸前浅色的小围兜
    const bib = new THREE.Mesh(S, this.mats.furLight);
    bib.scale.set(0.36, 0.3, 0.16);
    bib.position.set(0, 1.2, 0.56);
    g.add(bib);
    addHit(bib);

    // 两只并在一起的小前爪
    for (const side of [-1, 1]) {
      const paw = new THREE.Mesh(S, this.mats.furLight);
      paw.scale.set(0.165, 0.115, 0.2);
      paw.position.set(side * 0.235, 0.105, 0.56);
      g.add(paw);
      addHit(paw);
    }

    // 毛球尾巴（从正面看不到，转过去就能看见）
    const tail = new THREE.Mesh(S, this.mats.furLight);
    tail.scale.set(0.23, 0.23, 0.2);
    tail.position.set(0, 0.52, -0.7);
    g.add(tail);
    addHit(tail);
  }

  // =========================================================
  //  头、脸、耳朵
  // =========================================================
  buildHead() {
    const S = this.sphere;
    const head = new THREE.Group();
    head.position.set(0, 1.58, 0.06);
    this.root.add(head);
    this.head = head;

    // 大脑袋（顶点色 → 白色鼻梁 + 橘色眼罩）
    const skull = new THREE.Mesh(this.skullGeo, this.mats.coatSkull);
    skull.scale.set(0.8, 0.7, 0.7);
    head.add(skull);
    this.hitMeshes.push(skull);

    // 鼓鼓的脸颊
    for (const side of [-1, 1]) {
      const cheek = new THREE.Mesh(S, this.mats.cheek);
      cheek.scale.set(0.27, 0.25, 0.26);
      cheek.position.set(side * 0.43, -0.16, 0.35);
      head.add(cheek);
      this.hitMeshes.push(cheek);
    }

    // 浅色的小嘴套
    const muzzle = new THREE.Mesh(S, this.mats.furLight);
    muzzle.scale.set(0.29, 0.205, 0.2);
    muzzle.position.set(0, -0.24, 0.57);
    head.add(muzzle);
    this.hitMeshes.push(muzzle);

    // 头顶呆毛（几撮小绒毛）
    const tuft = new THREE.Mesh(S, this.mats.tuft);
    tuft.scale.set(0.085, 0.105, 0.09);
    tuft.position.set(-0.015, 0.675, 0.16);
    tuft.rotation.z = 0.35;
    head.add(tuft);
    this.hitMeshes.push(tuft);
    const tuft2 = new THREE.Mesh(S, this.mats.tuft);
    tuft2.scale.set(0.055, 0.07, 0.06);
    tuft2.position.set(0.07, 0.69, 0.13);
    tuft2.rotation.z = -0.4;
    head.add(tuft2);
    this.hitMeshes.push(tuft2);

    // 心形的小鼻子
    const nose = new THREE.Mesh(heartGeometry(0.004), this.mats.nose);
    nose.position.set(0, -0.092, 0.727);
    head.add(nose);
    this.hitMeshes.push(nose);
    this.nose = nose;

    // 嘴巴：竖线 + 两个小小的「ω」弧
    const mouthMat = this.mats.mouth;
    head.add(tube([[0, -0.148, 0.766], [0, -0.168, 0.77], [0, -0.182, 0.772]], 0.008, mouthMat, 8));
    for (const side of [-1, 1]) {
      head.add(
        tube(
          [
            [0, -0.182, 0.772],
            [side * 0.018, -0.198, 0.772],
            [side * 0.043, -0.207, 0.77],
            [side * 0.068, -0.2, 0.768],
            [side * 0.084, -0.181, 0.765],
          ],
          0.0085,
          mouthMat,
          16
        )
      );
    }

    // 胡须（每边 3 根，细细的、半透明）
    const whiskers = [
      [
        [0.3, -0.13, 0.66],
        [0.48, -0.1, 0.64],
        [0.63, -0.06, 0.58],
      ],
      [
        [0.31, -0.18, 0.66],
        [0.5, -0.18, 0.63],
        [0.67, -0.17, 0.56],
      ],
      [
        [0.3, -0.23, 0.64],
        [0.46, -0.28, 0.61],
        [0.61, -0.33, 0.54],
      ],
    ];
    for (const side of [-1, 1]) {
      for (const pts of whiskers) {
        const m = tube(
          pts.map(([x, y, z]) => [x * side, y, z]),
          0.005,
          this.mats.whisker,
          12
        );
        m.userData.noHit = true;
        head.add(m);
      }
    }

    // 粉粉的腮红（Sprite 永远面向镜头）
    for (const side of [-1, 1]) {
      const blush = new THREE.Sprite(this.mats.blush);
      blush.position.set(side * 0.5, -0.16, 0.66);
      blush.scale.set(0.31, 0.17, 1);
      blush.userData.noHit = true;
      head.add(blush);
    }

    // —— 眼睛 ——
    this.eyeGroups = [];
    for (const side of [-1, 1]) {
      const eye = new THREE.Group();
      eye.position.set(side * 0.352, 0.085, 0.62);

      const ball = new THREE.Mesh(S, this.mats.eye);
      ball.scale.set(0.098, 0.112, 0.07);
      eye.add(ball);
      this.hitMeshes.push(ball);

      // 两粒高光，让眼睛亮晶晶
      const h1 = new THREE.Mesh(S, this.mats.highlight);
      h1.scale.set(0.027, 0.031, 0.018);
      h1.position.set(0.03, 0.042, 0.06);
      eye.add(h1);
      const h2 = new THREE.Mesh(S, this.mats.highlight);
      h2.scale.set(0.012, 0.014, 0.01);
      h2.position.set(-0.03, -0.03, 0.06);
      eye.add(h2);

      head.add(eye);
      this.eyeGroups.push(eye);
    }

    // 开心时的眯眯眼（∩）+ 睡觉时的闭眼（∪）
    this.smileGroup = new THREE.Group();
    this.sleepGroup = new THREE.Group();
    head.add(this.smileGroup, this.sleepGroup);
    const arcGeo = new THREE.TorusGeometry(0.1, 0.018, 8, 30, Math.PI);
    for (const side of [-1, 1]) {
      const smile = new THREE.Mesh(arcGeo, this.mats.eye);
      smile.position.set(side * 0.352, 0.058, 0.668);
      this.smileGroup.add(smile);

      const sleep = new THREE.Mesh(arcGeo, this.mats.eye);
      sleep.position.set(side * 0.352, 0.115, 0.668);
      sleep.rotation.z = Math.PI;
      this.sleepGroup.add(sleep);
    }

    // —— 垂耳 ——
    this.ears = [];
    for (const side of [-1, 1]) {
      const ear = new THREE.Group();
      ear.position.set(side * 0.58, 0.4, -0.04);

      const outerGeo = new THREE.CapsuleGeometry(0.255, 1.02, 14, 30);
      outerGeo.scale(1, 1, 0.46);
      outerGeo.translate(0, -0.64, 0);
      const outer = new THREE.Mesh(outerGeo, this.mats.ear);
      ear.add(outer);
      this.hitMeshes.push(outer);

      const innerGeo = new THREE.CapsuleGeometry(0.255, 0.64, 12, 24);
      innerGeo.scale(0.64, 0.84, 0.42);
      innerGeo.translate(0, -0.7, 0.048);
      const inner = new THREE.Mesh(innerGeo, this.mats.earInner);
      ear.add(inner);
      this.hitMeshes.push(inner);

      ear.rotation.set(-0.06, side * 0.1, side * 0.24);
      head.add(ear);
      this.ears.push(ear);
    }
  }

  // =========================================================
  //  胡萝卜（投喂时出现）
  // =========================================================
  buildCarrot() {
    const carrot = new THREE.Group();
    carrot.position.set(0.3, 1.32, 0.94);
    carrot.visible = false;

    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.42, 18), this.mats.carrot);
    cone.rotation.z = Math.PI / 2; // 尖尖朝左（朝着嘴巴）
    carrot.add(cone);

    for (let i = -1; i <= 1; i++) {
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.17, 10), this.mats.leaf);
      leaf.position.set(0.26, i * 0.035, 0);
      leaf.rotation.z = -Math.PI / 2 + i * 0.45;
      carrot.add(leaf);
    }

    this.root.add(carrot);
    this.carrot = carrot;
  }

  // =========================================================
  //  外观 & 表情
  // =========================================================
  setPalette(key) {
    const p = PALETTES[key] || PALETTES.ginger;
    this.paletteKey = PALETTES[key] ? key : 'ginger';
    this.palette = p;
    const setFur = (mat, color) => {
      mat.color.set(color);
      mat.sheenColor.set(new THREE.Color(color).lerp(WHITE, 0.55));
    };
    const patterned = p.pattern === 'ginger';
    setFur(this.mats.fur, p.fur);
    setFur(this.mats.furLight, p.furLight);
    setFur(this.mats.ear, p.ear);
    setFur(this.mats.earInner, p.earInner);
    setFur(this.mats.cheek, patterned ? p.patch : p.fur);
    setFur(this.mats.tuft, patterned ? p.patch : p.furLight);
    this.mats.nose.color.set(p.nose);
    this.mats.blush.color.set(p.blush);
    this.mats.eye.color.set(p.eye);
    this.paintCoat();
  }

  /**
   * 身体 / 脑袋的毛色贴图。
   * 没有 pattern 的配色 → 整张图都是 fur 主色，和以前完全一样；
   * pattern: 'ginger' → 白鼻梁、橘色眼罩、橘色后脑勺、橘色鞍背、白胸毛。
   */
  paintCoat() {
    const p = this.palette;
    const ginger = p.pattern === 'ginger';
    const old = this.coatTextures || {};
    if (old.body) old.body.dispose();
    if (old.skull) old.skull.dispose();

    const body = makeCoatTexture(ginger ? bodyGinger : () => 0, p);
    const skull = makeCoatTexture(ginger ? skullGinger : () => 0, p);
    this.mats.coatBody.map = body;
    this.mats.coatSkull.map = skull;
    this.mats.coatBody.needsUpdate = true;
    this.mats.coatSkull.needsUpdate = true;
    const sheen = new THREE.Color(p.fur).lerp(WHITE, 0.55);
    this.mats.coatBody.sheenColor.copy(sheen);
    this.mats.coatSkull.sheenColor.copy(sheen);
    this.coatTextures = { body, skull };
  }

  setExpression(expr) {
    if (this.expression === expr) return;
    this.expression = expr;
    const open = expr === 'open';
    for (const g of this.eyeGroups) g.visible = open;
    this.smileGroup.visible = expr === 'happy';
    this.sleepGroup.visible = expr === 'sleep';
    if (open) this.setEyeScale(this.eyeScale ?? 1);
  }

  setEyeScale(v) {
    this.eyeScale = v;
    const s = Math.max(0.06, v);
    for (const g of this.eyeGroups) g.scale.y = s;
  }

  startBlink(t) {
    this.blinkStart = t;
  }

  twitchEar(index, amount = 1) {
    const side = index === 0 ? -1 : 1;
    this.earSpring[index].v += side * 1.9 * amount;
  }

  hop(height = 0.26, dur = 0.52) {
    this.hopState = { t: 0, height, dur };
    this.twitchEar(0, 0.8);
    this.twitchEar(1, 0.45);
  }

  showCarrot(on) {
    this.carrotOn = Boolean(on);
  }

  // =========================================================
  //  每帧更新（呼吸、眨眼、耳朵弹簧、跳跃、胡萝卜……）
  // =========================================================
  update(dt, t) {
    const sleeping = this.expression === 'sleep';
    const happy = this.expression === 'happy';

    // 呼吸：肚子一鼓一鼓
    const speed = sleeping ? 1.05 : 1.75;
    const amp = sleeping ? 0.022 : 0.013;
    const br = Math.sin(t * speed);
    this.bodyGroup.scale.set(1 + amp * 0.45 * br, 1 + amp * br, 1 + amp * 0.45 * br);

    // 视线与歪头平滑
    const smooth = 1 - Math.exp(-dt * 5);
    this.gazeSmooth.x += (this.gaze.x - this.gazeSmooth.x) * smooth;
    this.gazeSmooth.y += (this.gaze.y - this.gazeSmooth.y) * smooth;
    this.headTiltSmooth += (this.headTilt - this.headTiltSmooth) * (1 - Math.exp(-dt * 6));

    // 头的姿态
    const idleLookY = Math.sin(t * 0.37) * 0.04 + Math.sin(t * 0.23 + 1.3) * 0.03;
    const idleTilt = Math.sin(t * 0.51) * 0.022;
    let yaw = 0;
    let pitch = 0;
    let roll = 0;

    if (sleeping) {
      pitch = -0.16;
      roll = 0.075 + Math.sin(t * 0.5) * 0.012;
    } else if (happy) {
      pitch = 0.02 + Math.sin(t * 5) * 0.015;
      roll = 0.1 + Math.sin(t * 7.5) * 0.035 + this.headTiltSmooth;
    } else {
      yaw = this.gazeSmooth.x * 0.28 + idleLookY;
      pitch = -this.gazeSmooth.y * 0.16;
      roll = idleTilt + this.headTiltSmooth;
    }

    let headY = 1.58 + 0.012 + 0.005 * Math.sin(t * speed + 0.4);
    if (sleeping) headY -= 0.035;

    // 吃东西：低头对着胡萝卜，小嘴一嚼一嚼
    if (this.carrotOn) {
      pitch -= 0.12 + Math.sin(t * 10) * 0.028;
      yaw -= 0.05;
      headY -= 0.055;
    }

    this.head.position.y += (headY - this.head.position.y) * (1 - Math.exp(-dt * 5));
    this.head.rotation.set(pitch, yaw, roll);

    // 耳朵：弹簧 + 各种情绪的小摆动
    this.earLift += (this.earLiftTarget - this.earLift) * (1 - Math.exp(-dt * 6));
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1;
      const spring = this.earSpring[i];
      let target = side * (0.24 + this.earLift * 0.95);
      target += side * 0.025 * Math.sin(t * 1.2 + i * 1.9) + side * 0.012 * br;
      if (sleeping) target = side * 0.17 + Math.sin(t * 0.8 + i) * 0.01;
      if (happy && !sleeping) target += side * (0.05 + Math.sin(t * 10 + i * 1.4) * 0.06);

      const acc = (target - spring.a) * 55 - spring.v * 6.5;
      spring.v += acc * dt;
      spring.a += spring.v * dt;
      this.ears[i].rotation.z = spring.a;
      this.ears[i].rotation.x = -0.06 + Math.sin(t * 1.25 + i * 2.1) * 0.025 - this.earLift * 0.18;
    }

    // 眨眼
    let blinkOpen = 1;
    const be = (t - this.blinkStart) / this.blinkDur;
    if (be >= 0 && be <= 1) blinkOpen = Math.abs(Math.cos(Math.PI * be));
    if (this.expression === 'open') this.setEyeScale(blinkOpen);

    // 跳跃（抛物线）+ 落地压扁回弹
    let hopY = 0;
    let stretch = 0;
    if (this.hopState) {
      const h = this.hopState;
      h.t += dt;
      const p = Math.min(1, h.t / h.dur);
      hopY = h.height * 4 * p * (1 - p);
      stretch = Math.sin(Math.PI * p) * 0.045;
      if (p >= 1) {
        this.hopState = null;
        this.squash = 0.13;
        this.squashV = 0;
      }
    }
    this.squashV += (-this.squash * 160 - this.squashV * 14) * dt;
    this.squash += this.squashV * dt;

    this.root.position.y = hopY;
    this.root.scale.set(
      1 + this.squash * 0.45 - stretch * 0.5,
      1 - this.squash + stretch,
      1 + this.squash * 0.45 - stretch * 0.5
    );

    // 胡萝卜出现 / 消失
    const carrotTarget = this.carrotOn ? 1 : 0;
    this.carrotScale += (carrotTarget - this.carrotScale) * (1 - Math.exp(-dt * 12));
    this.carrot.visible = this.carrotScale > 0.02;
    this.carrot.scale.setScalar(Math.max(0.0001, this.carrotScale));
    if (this.carrot.visible) {
      this.carrot.position.y = 1.32 + Math.sin(t * 9) * 0.012;
      this.carrot.rotation.z = Math.sin(t * 4.5) * 0.045;
    }
  }
}
