# 业余无线电执照考试练习与模拟考试

本项目基于 [AlliotTech/ham-exam-web](https://github.com/AlliotTech/ham-exam-web) 优化，支持 A/B/C 三类题库，保留原项目的模拟考试、题库、AI 解析、报名照片处理和 PWA 等功能，重点改进日常练习体验。

## 新增及优化内容

- **错题本**：答错自动收录，支持集中练习和手动移除；重做答对后仍保留，掌握后再自行移除。
- **收藏夹**：随时收藏或取消收藏题目，支持单独练习；已收藏的星标显示为金色。
- **练习模式**：选择答案并提交后，立即显示对错、正确答案、解析和助记；进入前可选顺序或随机题序，选项保持原题顺序。
- **进度保存**：保存题序、当前位置和作答结果，支持继续上次练习；A/B/C 类及练习、错题本、收藏夹分别保存进度。
- **背题模式**：保留原项目直接查看答案与解析的练习方式。
- **快捷键**：按 Enter 提交答案，按 ↑ 返回上一题，按 ↓ 进入下一题。
- **练习界面优化**：增加答题进度条，按已提交题数推进；提交按钮位于右侧，题目导航按钮位于解析上方。
- **A 类解析修订**：逐题初审 683 道解析，修订其中 39 题，并保留修改依据与待核实清单。
- **依赖安全更新**：升级 Next.js 等依赖，修复已确认且可兼容处理的漏洞。

模拟考试保留原有的抽题、计时、交卷和成绩统计功能。

## 本地安装与运行

首次使用需要安装依赖并构建一次；以后打开网站，只需启动服务。

### 首次安装

先安装 [Node.js](https://nodejs.org/) 22 或 24，npm 随 Node.js 一同安装。使用 Git 下载本仓库，然后在项目目录运行：

```bash
git clone https://github.com/ducheng121/ham-exam-web.git
cd ham-exam-web
npm ci
npm run build
npm run start -- --hostname 127.0.0.1 --port 3000
```

打开 [http://localhost:3000](http://localhost:3000) 即可使用。保持终端窗口打开，按 Ctrl+C 停止服务。

`npm run build` 会自动生成题库、合并解析修订并生成 PWA 图标，不需要再单独运行题库脚本。首次安装和构建需要联网下载依赖、题库资源及字体。题库来源中的图片可能包含 Windows 路径链接；若构建失败或图片不显示，请按下方“题库下载或图片问题”处理。

### 以后启动

进入已经安装并构建完成的项目目录，只运行：

```bash
npm run start -- --hostname 127.0.0.1 --port 3000
```

然后打开 [http://localhost:3000](http://localhost:3000)。不需要每次重新安装依赖或构建题库。更新代码或解析后，需要重新构建并重启服务。

### 题库下载或图片问题

<details>
<summary>展开：使用本地题库数据构建（macOS / Linux / PowerShell）</summary>

在项目目录下载包含原始 CSV、配图和 AI 解析的数据副本：

```bash
git clone https://github.com/AlliotTech/crac-amateur-radio-exam-questions-2025-csv.git .local/dataset
```

上游 `images/` 中部分文件是指向作者 Windows 路径的链接。以下命令会在本地数据副本中，用 `images_2/` 内对应的真实图片替换这些失效链接或路径文本；已经是正常图片的文件不会替换：

```bash
node -e '
const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(".local/dataset");
const imageDir = path.join(root, "images");
for (const name of fs.readdirSync(imageDir)) {
  const file = path.join(imageDir, name);
  const stat = fs.lstatSync(file);
  let target;
  if (stat.isSymbolicLink()) target = fs.readlinkSync(file);
  else if (stat.isFile() && stat.size < 512) target = fs.readFileSync(file, "utf8");
  if (!target || !target.includes("images_2/")) continue;
  const source = path.join(root, "images_2", path.basename(target.trim()));
  if (!fs.existsSync(source)) throw new Error("找不到原图：" + source);
  fs.unlinkSync(file);
  fs.copyFileSync(source, file);
}
'
```

指定本地数据目录后构建。macOS / Linux：

```bash
DATASET_DIR="$PWD/.local/dataset" npm run build
```

PowerShell：

```powershell
$env:DATASET_DIR = "$PWD/.local/dataset"
npm run build
```

构建成功后，按前面的“以后启动”命令运行。此方式避免构建时逐个下载题库文件；依赖安装及构建字体仍可能需要联网。

</details>

## 使用说明

首页选择题库版本和 A/B/C 类，再选择练习、错题本、收藏夹、背题或模拟考试。

练习时先选答案，再提交查看结果。多选题需要全部选对；未作答直接跳题不计入完成进度。已有存档时，可以选择“继续上次练习”；开始新练习、切换题序或重新开始，会确认后覆盖当前入口的本轮进度。

### 快捷键

| 页面 | 按键 | 用途 |
| --- | --- | --- |
| 练习、错题本、收藏夹 | Enter | 提交已选择的答案 |
| 练习、错题本、收藏夹 | ↑ / ↓ | 上一题 / 下一题 |
| 背题模式 | ↑ / ↓ 或 ← / → | 上一题 / 下一题 |
| 背题模式 | 1–9 | 选择对应选项 |
| 背题模式的顺序题序 | Enter | 打开题号、关键词搜索 |

题序菜单、输入框和弹窗中的按键保留原用途。

### 进度与离线使用

- 作答进度、错题和收藏保存在当前浏览器的本地存储中，无需注册账号。
- 继续练习时请使用同一浏览器和同一访问地址；`localhost` 与 `127.0.0.1` 的存储相互独立。
- 清除网站数据或使用无痕模式可能导致记录丢失。
- 支持 PWA，可离线访问已缓存的页面和资源；未缓存的题目或图片仍需联网加载。
- 更新后若出现“发现新版本”，点击“立即更新”加载新的页面与资源。

## AI 解析与修订记录

原始 CSV 题库提供题目和答案。网站使用的 AlliotTech 数据副本另附 AI 生成的解析与助记，构建时合并，不需要使用者配置 AI API Key。

本 Fork 已逐条初审 A 类全部 683 道解析，修订 39 题，并同步更正其中 13 条助记；另有 9 题记录为待专项核实。修订仅涉及 A 类解析和助记，题干、选项、标准答案及 B/C/full 数据保留原样。对发现的题面或答案疑点，在解析和清单中明确说明。

- [修改前后对照、理由和依据（下载 HTML 后可用浏览器打开）](docs/reviews/a-explanation-review.html)
- [全部 683 题的检查索引及待核实项](docs/reviews/a-explanation-review-index.json)
- [构建时应用的解析修订记录](data/a-explanation-corrections.json)

AI 解析仍可能存在错误，本轮初审不代表全部内容已经通过专业认证。考试内容以官方题库和相关规定为准。

## 开发与维护

日常使用不需要运行本节命令。

```bash
# 本地开发（需要 public/questions/ 中已有题库数据）
npm run dev

# 静态检查与类型检查
npm run lint
npx tsc --noEmit

# 答题判分、进度恢复与收藏逻辑测试
node --experimental-strip-types --test tests/learning-session.test.mjs

# 解析修订范围与上游变更保护测试
node --test tests/explanation-corrections.test.mjs
```

生产构建使用 Webpack 生成 PWA service worker，开发模式使用 Turbopack。解析修订按 A 类题目的 MC 编号应用，并核对原题干、原解析和原助记；若上游内容改变，构建会提示重新复核，避免旧修订覆盖新内容。

本仓库也保留 pnpm 锁文件；使用 pnpm 时以 `pnpm install --frozen-lockfile` 安装依赖，其余命令对应替换为 `pnpm dev`、`pnpm build`、`pnpm start` 等即可。

### 依赖安全记录

2026-12-02 已升级 Next.js 与相关兼容依赖。当次生产运行依赖审计为 0 项已知漏洞，完整依赖审计仍有 5 项中危告警，来自 PWA 构建链中的 glob/minimatch；未强制替换为不兼容的大版本。审计结果会随漏洞数据库更新，以实际运行结果为准：

```bash
npm audit --omit=dev
npm audit
```

## 项目来源与致谢

- 原项目：[AlliotTech/ham-exam-web](https://github.com/AlliotTech/ham-exam-web)。本项目在其基础上优化，感谢原作者提供的应用、题库集成及相关功能。
- 原始题库整理：[xiedada05/crac-amateur-radio-exam-questions-2025-csv](https://github.com/xiedada05/crac-amateur-radio-exam-questions-2025-csv)。
- 含 AI 解析的数据副本：[AlliotTech/crac-amateur-radio-exam-questions-2025-csv](https://github.com/AlliotTech/crac-amateur-radio-exam-questions-2025-csv)。
- 技术栈：Next.js、React、TypeScript、Tailwind CSS、Radix UI、Zustand、Lucide Icons、next-pwa。
