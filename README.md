<div align="center">
  <img src="docs/images/hero.png" alt="Rubi 垂耳兔桌宠 — 一只用代码捏出来的 3D 垂耳兔" width="100%" />
  <h1>Rubi · 垂耳兔桌宠</h1>
  <p>以我家垂耳兔为原型做的开源 3D 桌面宠物。<br />Electron + Three.js，兔兔的每一根线条都由代码捏出来。</p>
  <p>
    <img alt="platform" src="https://img.shields.io/badge/platform-Windows%2010%2F11-7d5b4b?style=flat-square" />
    <img alt="electron" src="https://img.shields.io/badge/Electron-45-7d5b4b?style=flat-square" />
    <img alt="three" src="https://img.shields.io/badge/Three.js-0.188-7d5b4b?style=flat-square" />
    <img alt="license" src="https://img.shields.io/badge/license-MIT-c98660?style=flat-square" />
    <img alt="release" src="https://img.shields.io/github/v/release/hwangarlete812-star/rubi-desktop-pet?style=flat-square" />
  </p>
</div>

---

## 这是一只什么样的桌宠

Rubi 会安静地蹲在你的桌面右下角：呼吸、眨眼、耳朵一抖一抖，视线还会跟着鼠标走。
你可以摸摸它的头、喂它胡萝卜、哄它睡觉，或者把它拖到屏幕上的任何地方。

| 发呆 | 摸摸头 | 吃胡萝卜 | 睡觉 |
| :---: | :---: | :---: | :---: |
| ![发呆](docs/images/idle.png) | ![摸摸头](docs/images/happy.png) | ![吃胡萝卜](docs/images/eat.png) | ![睡觉](docs/images/sleep.png) |

> **关于原型**：Rubi 现在的默认皮肤「橘白 · 我家兔兔」，是按 `reference/` 里 6 张本尊照片提炼出来的：
> 白色鼻梁、橘色眼罩与脸颊、橘色垂耳、白胸毛、橘色鞍背。照片本身默认不进 Git。
> 从照片到配色的全过程记录在 [本尊档案](docs/本尊档案.md)，想自己改看 [自定义指南](docs/自定义指南.md)。

<details>
<summary>看看背面：白腰带 + 橘色鞍背</summary>
<img src="docs/images/back.png" alt="Rubi 背面：橘色鞍背和白色腰带" width="420" />
</details>

## 功能

- **透明、无边框、始终置顶** 的桌面窗口；鼠标在透明区域会直接点穿，不挡你干活
- **一只会动的 3D 垂耳兔**：呼吸、眨眼、耳朵弹簧摆动、视线跟随鼠标、偶尔歪头 / 抖耳朵 / 小跳
- **摸头**：左键单击 → 眯眯眼 + 爱心 + 蹦一下
- **拖动**：按住兔兔拖到任何地方，松手会轻轻落回地面并记住位置
- **喂胡萝卜**：右键菜单或托盘 → 低头啃胡萝卜，掉碎屑，吃完还要回味一下
- **睡觉**：∪ 形闭眼、慢呼吸、飘 Zzz；默认 1 分钟没人理就自己睡，点一下或拖一下就醒
- **蹦一下** 等小互动，**右键菜单**、**系统托盘** 一应俱全
- **设置窗口**：名字、体型（70%–125%）、**5 套毛色**（默认「橘白 · 我家兔兔」）、自动睡觉时间、始终置顶、开机自启
- 设置与窗口位置持久化（`%APPDATA%\Rubi\rubi.json`）
- 自带 **自检**（`npm run check`）与 **截图**（`npm run shot -- --pose=happy`）脚本

<p align="center">
  <img src="docs/images/settings.png" alt="Rubi 设置窗口" width="360" />
</p>

## 快速开始

需要 [Node.js](https://nodejs.org/) **22.12 或更新**（开发时用的是 Node 24）与 npm。目前只在 **Windows 10 / 11** 上测试过。

```bash
git clone https://github.com/hwangarlete812-star/rubi-desktop-pet.git
cd rubi-desktop-pet
npm install
npm start
```

一秒钟后，右下角就会出现一只蹲着的 Rubi。

> **不想自己搭环境？** 到 [Releases](https://github.com/hwangarlete812-star/rubi-desktop-pet/releases) 下载最新的 Windows 便携版（`Rubi-0.2.0-portable.exe`），双击就能用（首次启动要解压一会儿）。
> exe 没有数字签名，SmartScreen 可能提示「已保护你的电脑」——点「更多信息 → 仍要运行」即可；不放心就用上面的源码方式运行。

> **国内网络小贴士**：Electron 的二进制在第一次 `npm start` 时才会下载，直连 GitHub 可能很慢或失败。
> 先设置镜像再启动即可（PowerShell）：
>
> ```powershell
> $env:ELECTRON_MIRROR = 'https://npmmirror.com/mirrors/electron/'
> npm start
> ```
>
> 如果已经下载失败过，设置镜像后再运行一次 `node node_modules/electron/install.js` 即可补上。

## 怎么玩

| 操作 | 会发生什么 |
| --- | --- |
| 鼠标移到兔兔身上 | 鼠标变成小抓手（透明区域自动点穿） |
| 左键单击 | 摸摸头：眯眯眼、冒爱心、蹦一下 |
| 按住左键拖动 | 把 Rubi 拎走；松手后轻轻落下，并记住新位置 |
| 右键 | 菜单：摸摸、喂零食、蹦一下、哄睡 / 叫醒、设置、置顶、开机启动、回右下角、退出 |
| 托盘图标（左键单击 / 右键） | 左键显示或隐藏；右键菜单里是同一套快捷动作与设置入口，以及「退出 Rubi」 |
| 设置窗口 | 名字、体型、毛色、自动睡觉时长、始终置顶、开机自启 |

小彩蛋：在托盘菜单点「喂点零食」时，就算它在睡觉也会被胡萝卜香醒。

## 把它改成你家兔兔的样子

三分钟版：

1. 打开 [`src/renderer/palette.js`](src/renderer/palette.js)，把 `ginger`（或任何一套）里的颜色换成从你家兔兔照片上吸出来的颜色；
2. 或者在设置窗口里先试试 5 套预设毛色：**橘白 · 我家兔兔（默认）** / 奶茶重点 / 奶白 / 燕麦 / 烟灰；
3. 想改耳朵长度、脸型、眼睛大小 → [`src/renderer/rabbit.js`](src/renderer/rabbit.js) 里的数字都可以直接调；
4. 想改花纹（鼻梁多宽、橘色盖到哪）→ `rabbit.js` 里的 `skullGinger()` 和 `bodyGinger()`。

完整的「拍照 → 提炼兔兔档案 → 改色改比例 → （可选）Blender 建模 / 绑定 / 动画 → 接入项目」流程，看这几篇：

- 📖 **[从一只真实的垂耳兔，到开源的 3D 桌面宠物 · 零基础教程](docs/教程.md)**
- 🐰 **[本尊档案：6 张照片怎么变成 5 个颜色和一片花纹](docs/本尊档案.md)**
- 🔧 **[自定义指南：改哪里、怎么改](docs/自定义指南.md)**
- 🚀 **[把项目发布到 GitHub](docs/发布到GitHub.md)**

## 项目结构

```text
rubi-desktop-pet/
├─ src/
│  ├─ main.js                 Electron 主进程：窗口 / 托盘 / 菜单 / 设置 / 鼠标轮询 / 自检
│  ├─ preload.js              桌宠窗口的安全桥（contextBridge）
│  ├─ settings-preload.js     设置窗口的安全桥
│  ├─ renderer/
│  │  ├─ index.html · style.css
│  │  ├─ app.js               场景、灯光、状态机、射线悬停、拖拽、截图姿态
│  │  ├─ rabbit.js            程序化捏的垂耳兔：几何、材质、表情、动画
│  │  ├─ palette.js           5 套毛色方案（含本尊的橘白花纹）
│  │  └─ fx.js                爱心 / Zzz / 碎屑 / 星光 粒子
│  └─ settings/               设置窗口页面
├─ assets/                    应用图标、托盘图标、透明底兔兔
├─ build/icon.ico             Windows 打包用图标
├─ docs/                      教程、本尊档案、自定义指南、发布指南 + 截图
├─ reference/                 放你家兔兔参考照的地方（照片默认不进 Git）
├─ scripts/                   make_icons.py（画图标）、make_hero.py（合成封面）
├─ package.json
├─ LICENSE                    MIT
└─ README.md
```

## 常用命令

```bash
npm start                                  # 运行桌宠
npm run check                              # 自检：窗口 / 点击穿透 / 状态上报 / 设置读写（12 项）
npm run shot -- --pose=happy               # 生成 docs/images/happy.png（idle | happy | sleep | eat | hop）
npm run shot -- --pose=idle --alpha        # 透明底 PNG，给合成封面用
npm run shot -- --pose=idle --yaw=150      # 换个角度（度）；docs/images/back.png 就是这样拍的
npm run dist                               # 用 electron-builder 打 Windows 便携版 exe → release/
python scripts/make_icons.py               # 重新生成图标（需要 Pillow）
python scripts/make_hero.py                # 重新合成 README 封面（需要 Pillow）
```

> 自检使用临时目录存设置，不会碰你的真实设置；运行完会自动退出。

## 已知限制 & 路线图

- 仅在 **Windows 10/11** 上验证过；macOS / Linux 的透明窗口、托盘行为可能不同，欢迎 PR。
- v0.2 的兔兔是**风格化的程序化模型**：毛色、白鼻梁、橘色眼罩、橘色垂耳、鞍背已经按本尊照片校准，
  但仍是 Q 版，不是 1:1 复刻（头身比、心形鼻、腮红是艺术加工）。
  - 可选：用 Blender 做写实模型 → 导出 GLB → 接入 Three.js（教程里有步骤）
- 没有真实毛发模拟；没有自动散步；没有多语言界面（目前是中文）。
- 便携版 exe 的「开机自启」依赖 exe 路径，移动文件后需要重新勾选一次。
- 不做任何联网请求、不收集数据；设置只存在本机。

## 参与贡献

欢迎 issue、想法、PR，或者只是来晒晒你家兔兔的照片！
先读一下 [`CONTRIBUTING.md`](CONTRIBUTING.md)。提交前请跑一遍 `npm run check`。

## 许可证

[MIT](LICENSE) © 2026 Rubi contributors

代码、截图、图标均为本项目原创 / 程序生成，可自由使用、修改与再发布。
