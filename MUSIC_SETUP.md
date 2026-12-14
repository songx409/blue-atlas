# 静态页面 + 音乐边缘函数

## 当前音源

三个曲库通过酷我搜索取得数字歌曲 ID，统一由星海 `yy.kxwa.top/lx/api` 解析音频。项目不读取本机 LX 数据库，也不使用本机缓存的音频 URL。

## 部署目标

使用 Cloudflare Pages：HTML/CSS/JS 为静态资源，`/api/music/*` 由同站 Pages Function 处理，不需要常驻 Node 服务、数据库或自己的服务器。它仍然包含服务端边缘函数；GitHub Pages 等只支持文件托管的平台不能执行此接口。

浏览器只请求同站音乐接口。上游解析和音频转发由边缘函数处理，避免浏览器跨域和混合内容限制。

## 构建及发布

```powershell
npm ci
npm test
npm run build
npx wrangler login
npm run deploy -- --project-name 你的Pages项目名
```

首次创建 Pages 项目时，可在 Cloudflare 控制台新建 Direct Upload 项目，或使用 `npx wrangler pages project create`。正式发布需要已登录 Cloudflare。

将 Git 仓库接入 Pages 时：构建命令 `npm run build`，输出目录 `dist`。构建程序仅复制首页引用的浏览器资源和打包后的 `_worker.js`，不会带入 `output`、测试、LX 数据或开发依赖。

无需设置旧的音源环境变量。

部署后的健康检查地址：`/api/music/health`。`available: true` 仅表示解析成功，最终仍需浏览器实际播放验证。

## 本地预览

```powershell
npm run build
npm run dev
```

打开 http://127.0.0.1:5321/，使用与部署相同的边缘运行环境。

`npm run preview` 可使用 Node 在 5320 端口预览；生产部署不需要它。

## 请求结构

曲库 → 酷我检索取得数字歌曲 ID → 星海解析 `source=kw&action=musicUrl&songmid={id}&type=128k` → 同站 `/api/music/stream/{id}` 转发音频。`128k` 是解析时传的参数，不保证上游实际返回该码率。

音频流按 ID 可以在新边缘实例重新解析，不依赖某一台机器的内存令牌；支持 Range、Content-Range 和 HEAD。曲库搜索结果同时带酷我封面地址；歌词通过同站 `/api/music/lyrics` 边缘接口查询并在播放器中按时间滚动，找不到歌词的歌曲会显示“暂无歌词”。播放域名限制及逐跳校验避免成为任意地址代理。

## 验证

运行 `npm test` 检查音源解析、范围请求、超时和跳转校验。启动本地 Pages 后，先检查 `/api/music/health`，再在浏览器实播，确认进度条前进。
