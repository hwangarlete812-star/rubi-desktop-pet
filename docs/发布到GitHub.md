# 把 Rubi 发布到 GitHub 上

> 目标：让全世界都能看到你家的兔兔，并且任何人都能 `git clone` 下来、跑起来、改一改。
> 这份指南假设你用的是 Windows + PowerShell，并且已经装好了 Git。

## 先确认这三件事

```powershell
git --version
git config --global user.name "你的名字"
git config --global user.email "你的邮箱"
```

1. 有一个 GitHub 账号（没有就去 <https://github.com/signup> 注册，免费）；
2. 本机装了 Git（[git-scm.com/download/win](https://git-scm.com/download/win)）；
3. 项目在 `D:\3D model rubi`，`npm start` 可以正常跑，`npm run check` 全部通过。

> 这个仓库的 `src/main.js`、README 里的链接默认写的是
> `hwangarlete812-star/rubi-desktop-pet`。如果你换了账号名或仓库名，记得全局替换这几处：
> `src/main.js` 的 `REPO_URL`、README 的 clone 地址与徽章、`package.json` 的 `repository` / `homepage` / `build.appId`。

---

## 第 1 步：清理 & 检查

在提交之前，先确认不该提交的东西没被提交：

- `node_modules/`、`release/`、`npm-install.log` —— 已经在 `.gitignore`
- `reference/` 里的兔兔照片 —— 默认被 `.gitignore` 排除（**隐私原因**；想公开的话自己在 `.gitignore` 里删掉那两行）
- 没有密码、token、个人路径

看一眼要提交什么：

```powershell
cd "D:\3D model rubi"
git status --short
```

## 第 2 步：本地第一次提交

如果这个文件夹还不是 git 仓库：

```powershell
git init -b main
git add .
git commit -m "feat: Rubi 垂耳兔桌宠 v0.2.0"
```

如果已经初始化过（这个工作区就是这种情况），后续每次改动之后：

```powershell
git add .
git commit -m "fix: 把耳朵再加长一点"
```

**Commit message 小提示**（Conventional Commits 风格，非强制）：

| 前缀 | 用在 |
| --- | --- |
| `feat:` | 新功能 |
| `fix:` | 修 bug |
| `docs:` | 只改文档 |
| `style:` | 只改格式 |
| `refactor:` | 重构 |
| `chore:` | 杂事（依赖等） |

## 第 3 步：在 GitHub 上建一个空仓库

1. 打开 <https://github.com>，右上角 **+** → **New repository**；
2. **Repository name** 填 `rubi-desktop-pet`；
3. **Description** 建议填：
   `以我家垂耳兔为原型的开源 3D 桌面宠物 · Electron + Three.js`
4. 选 **Public**；
5. **不要**勾选 “Add a README file / .gitignore / license”（我们已经有了，勾了会冲突出）；
6. 点 **Create repository**。

## 第 4 步：关联远程并推送

```powershell
git remote add origin https://github.com/hwangarlete812-star/rubi-desktop-pet.git
git push -u origin main
```

> 把上面的小写用户名换成你自己的 GitHub 用户名。如果之前 remote 已经存在：
> `git remote set-url origin https://github.com/<你的用户名>/<仓库名>.git`

### 第一次推送会要求登录

Git for Windows 自带 **Git Credential Manager**，会弹出一个浏览器窗口让你 Sign in with GitHub。
也可以用 **Personal Access Token（PAT）** 当密码：

1. GitHub → 右上角头像 → **Settings** → **Developer settings** → **Personal access tokens** → **Tokens (classic)** → **Generate new token (classic)**；
2. 勾选 `repo` 权限，生成并复制（只显示一次！）；
3. 推送时提示用户名填 GitHub 用户名，密码粘贴这个 token。

> 不要把 token 写进任何文件、命令历史或聊天里。如果曾经泄露，立刻在 GitHub 上撤销。
> 或者直接用 [GitHub Desktop](https://desktop.github.com/) 这类图形界面，点一下「Publish repository」也行。

### 常见报错

| 报错 | 解决 |
| --- | --- |
| `remote origin already exists` | `git remote set-url origin <新地址>` |
| `support for password authentication was removed...` | 不能用账号密码，要用上面的 PAT 或 Git Credential Manager / GitHub Desktop |
| `Updates were rejected because the remote contains work...` | 仓库建的时候勾了 README：`git pull --rebase origin main` 再 `git push` |
| `fatal: not a git repository` | 先 `cd` 到项目文件夹，或者先 `git init -b main` |
| `Permission denied (publickey)` | 用了 SSH 地址但没配钥匙：换回 https 地址，或者配 SSH key |
| 推上去之后 README 的图裂了 | 检查 `docs/images/...` 的文件名大小写和路径；确认截图文件都在 `git ls-files` 里 |

## 第 5 步：把仓库「装修」一下

在仓库主页右侧：

- **About**（齿轮）→ 填一句话介绍；**Topics** 加：
  `desktop-pet`、`electron`、`threejs`、`3d`、`rabbit`、`lop-eared-rabbit`、`desktop-app`；
- 勾上 **Website**（如果有的话可以不填）；
- 确认 README 顶部有一张好看的封面图（`docs/images/hero.png`）。

建议再补几样：

- 在仓库 **Settings → General** 里打开 **Discussions**（可选）；
- **Issues** 里看得到别人报 bug；可以建几个 labels：`bug`、`enhancement`、`good first issue`；
- 在 **Releases** 里发第一个版本（见下）。

## 第 6 步：发布第一个 Release

先打包一个 Windows 便携版：

```powershell
npm run dist
```

会生成 `release\Rubi-0.2.0-portable.exe`（需要下载打包工具，国内网络可能较慢；
可以试试 `$env:ELECTRON_BUILDER_BINARIES_MIRROR='https://npmmirror.com/mirrors/electron-builder-binaries/'`）。

然后：

1. 仓库主页 → **Releases** → **Draft a new release**；
2. **Choose a tag** → 输入 `v0.2.0` → **Create new tag**；
3. **Release title**：`Rubi v0.2.0 · 照着我家的兔兔捏`；
4. 正文写点更新内容（可以直接复制 `CHANGELOG.md`）；
5. 把 `release\Rubi-0.2.0-portable.exe` 拖进附件区域；
6. **Publish release**。

> `release/` 和 exe 不进 Git 仓库（`.gitignore` 已忽略），用 Release 附件分发是更好的做法。

## 第 7 步：以后每次改动

```powershell
git add .
git commit -m "docs: 把教程第 3 节写得更细"
git push
```

- 每次发布新版本：改 `package.json` 里的 `"version"`（遵循 `0.1.0 → 0.1.1 → 0.2.0` 这样的语义化版本），
  在 `CHANGELOG.md` 记一笔，重新 `git tag v0.1.1`、`git push --tags`，再发 Release。
- 别人给你提 issue / PR 时：先谢谢，再看 `CONTRIBUTING.md`；
- 把本项目加一个 **Star** 不会让兔兔更胖，但会让作者很开心。

## 可选：给仓库加 GitHub Actions

想让每次 push 都自动跑自检？可以新建 `.github/workflows/check.yml`：

```yaml
name: check
on: [push, pull_request]
jobs:
  selftest:
    runs-on: windows-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 24 }
      - run: npm install
      - run: npm run check
```

（Electron 在 CI 的 Windows 跑透明窗口自检一般没问题；如果遇到虚拟显示器的问题，可以先只跑语法检查，或者在 issue 里搜“electron xvfb”。）

## 隐私和版权再提醒一次

- **兔兔的照片**默认不提交（`reference/` 在 `.gitignore` 里）。公开发布前再想一想：你家窗户、门牌、快递单有没有入镜？
- 只用你有权使用的图片、字体、音效；
- 本项目的默认图标、封面、兔兔模型都是代码/Canvas 程序生成的，没有第三方素材；系统字体只用于生成图片，不随仓库分发；
- 选了 MIT 许可证 = 别人可以自由使用、修改、再发布（保留版权声明即可）。如果希望「改了的版本也必须开源」，换 GPL-3.0。

---

做完这些，你的兔兔就正式开源啦 🐰
