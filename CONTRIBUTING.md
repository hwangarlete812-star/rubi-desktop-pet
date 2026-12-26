# 参与贡献

谢谢你来！无论是报 bug、改错别字、给兔兔加个新动作，还是只来晒晒你家的垂耳兔，都很欢迎。

## 先跑起来

```bash
git clone https://github.com/hwangarlete812-star/rubi-desktop-pet.git
cd rubi-desktop-pet
npm install
npm start        # 看兔兔
npm run check    # 12 项自检
```

需要 Node.js 22.12+。首次启动会下载 Electron 二进制；国内网络可以先设
`$env:ELECTRON_MIRROR = 'https://npmmirror.com/mirrors/electron/'`。

## 可以帮什么忙

- 🐞 **报 bug**：说清楚系统版本（Windows 10/11）、Node 版本、复现步骤、期望看到什么、实际看到什么，有截图更好；
- 💡 **提建议**：新动作、新毛色、新交互…… 先开 issue 聊一聊；
- 🎨 **晒你家兔兔**：拍好参考照 → 改配色 / 比例 / 花纹 → PR 一张对比图，或者开个 Discussion；
- 🧹 **代码**：`good first issue` 标签适合第一次贡献；
- 📖 **文档**：教程里哪句话没看懂，本身就是 bug，欢迎改。

## 提 PR 之前

```bash
npm run check            # 必须全绿
git diff                 # 看看自己改了什么
```

- 提交前请**不要**提交 `node_modules/`、`release/`、`npm-install.log` 或 `reference/` 里的私人照片；
- 新增图片 / 素材请说明来源与授权；
- 真实兔兔的参考照片默认不进入 Git（`.gitignore` 已处理），请尊重隐私；
- 如果改了 `src/main.js` 的 IPC 或设置字段，记得同步更新 `docs/自定义指南.md` 和自检；
- commit message 建议用 `feat:` / `fix:` / `docs:` 这样的前缀。

## 代码风格

- 渲染层是原生 ES Module + Three.js，**没有构建步骤**，改完保存刷新即可；
- 主进程是 CommonJS；新代码请保持现有文件的风格（分号、2 空格缩进、中文注释）；
- 渲染层不要引入 Node API（`contextIsolation` 要保持开启）；
- 颜色、尺寸这种「可调的魔法数字」尽量写进 `palette.js`，或者留一行注释说明它是什么。

## 自检与截图

| 命令 | 作用 |
| --- | --- |
| `npm run check` | 用临时 userData 跑 12 项自检，完事自动退出 |
| `npm run shot -- --pose=idle` | 生成 `docs/images/idle.png`（`idle` / `happy` / `sleep` / `eat` / `hop`） |
| `npm run shot -- --pose=idle --alpha` | 透明底 PNG |
| `python scripts/make_hero.py` | 重新合成 README 封面（需要 Pillow） |

改了外观以后，顺手重新截一下 `docs/images/` 里的图，会让 README 一直好看。

## 行为准则

对人友善，对兔兔温柔。不要发布骚扰、歧视、仇恨言论或他人的隐私信息。
维护者有权编辑或删除不合规的内容。
