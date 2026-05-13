# 面面俱到

Windows 桌面端面试经验原型，基于 Electron + React + SQLite。本地单用户使用，上传文件和数据库都保存在系统应用数据目录。

## 已实现

- 首页公司广场：内置字节、腾讯、阿里、百度、美团、小米、华为、拼多多、京东、网易、快手、Shopee、Amazon、Google。
- 公司流程地图：不同公司有独立面试流程，节点可点击查看对应轮次面经。
- 岗位级流程地图：进入公司后先选择岗位，同一家公司不同岗位可显示不同流程。
- 面经上传：支持文字内容和录音、视频、文档附件，本地保存。
- 平台面经提炼：可粘贴小红书、牛客、脉脉等平台的链接和原始材料，由 AI 改写提炼成结构化面经。
- 自定义公司 / 岗位：上传面经时可新增公司或岗位，保存后会出现在公司与岗位列表中。
- 个人中心：记录头像、用户名、BG、求职状态、目标城市、目标公司、简历、Offer 认证资料、面经数、收藏数、兴趣公司。
- 娱乐化 5 级标签：求职村新手、简历打磨小能手、八股冲浪选手、面经炼金术士、Offer 玄学大师。
- 等级进度弹窗：点击等级可查看上传经验数量、认证 Offer 数量和资料完整度。
- AI 求职分析：调用 MiMo OpenAI-compatible 接口。
- AI 面试：按公司和职位进行文字模拟面试。
- 专属图标：使用生成图标替换默认应用图标和侧边栏图标。
- Windows 安装包打包。

## 白屏修复说明

Electron 生产环境通过 `file://` 加载页面，Vite 需要使用相对资源路径。本项目已在 `vite.config.js` 设置 `base: './'`，避免安装包运行时找不到 `/assets/...` 导致空白页。

## 开发运行

```powershell
npm install
npm run dev
```

开发资源地址是 `http://127.0.0.1:5173`，实际使用请从自动打开的 Electron 窗口进入，因为浏览器里没有桌面端 preload API。

## 打包

```powershell
npm run dist
```

安装包输出：

```text
release/面面俱到 Setup 0.1.0.exe
```

免安装展开目录：

```text
release/win-unpacked/面面俱到.exe
```

## AI 配置

默认使用：

```text
MIMO_BASE_URL=https://token-plan-cn.xiaomimimo.com/v1
MIMO_MODEL=mimo-v2.5-pro
```

AI 功能需要有效的 MiMo API Key。可以在 AI 面试页保存，也可以通过环境变量覆盖：

```powershell
$env:MIMO_API_KEY="你的 key"
$env:MIMO_BASE_URL="https://token-plan-cn.xiaomimimo.com/v1"
$env:MIMO_MODEL="mimo-v2.5-pro"
npm run dev
```

不要把 API Key 提交到仓库。当前版本不会内置密钥，首次使用 AI 功能时请在应用内保存 Key，或通过环境变量提供。
