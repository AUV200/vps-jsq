# VPS 剩余价值计算器

一台预付费 VPS 还剩多少钱？输入续费价格、付款周期和到期日，立刻算出**剩余价值（人民币）**、剩余天数和出手总价。

纯静态网页：`index.html` + `style.css` + `app.js` 三个文件，无依赖、无构建步骤，所有计算都在浏览器本地完成，不上传任何数据。

## 🖼️ 界面预览

![网页界面](docs/screenshots/preview.png)

## ✨ 功能

- 💰 **多币种**：CNY / USD / EUR / GBP / JPY / KRW / AUD / HKD / TWD / CAD / SGD，共 11 种
- 🔄 **实时汇率**：打开页面自动拉取实时汇率，多个汇率接口并行竞速、超时自动切换；也可以手动刷新，或直接改汇率框里的数字按自己的汇率算；实在拉不到时才填带日期的参考汇率，并会注明不是实时价
- 📅 **剩余天数与价值**：付款周期 6 档（月付 30 / 季付 90 / 半年付 180 / 年付 365 / 两年付 730 / 三年付 1095 天）；交易日默认今天，到期日默认下一个黑五
- 📊 **结果齐全**：剩余价值、剩余天数、折合原币、周期进度、每天成本
- 🧾 **溢价 ⇄ 总价双向同步**：填溢价自动算出售总价，填总价自动反推溢价，溢价可以填负数（折价出）
- 📋 **一键复制**：点大金额直接复制金额；一键复制 Markdown 格式详情，方便发帖交易
- 🖼️ **分享图片**：一键生成分享卡图片，弹窗预览后可下载
- 🎨 **黑金主题 + 深/浅色切换**：右上角小太阳 / 小月亮开关；输入会自动保存在本地，下次打开接着算
- 📱 **移动端与 PC 自适应**

## 📖 使用教程

1. **选币种**：在币种下拉里选这台 VPS 续费价的币种，比如商家收美元就选 USD。
2. **填续费价格**：填一个周期的续费价（原价），比如年付 30 美元就填 30。
3. **选付款周期**：按当初买的周期选，30 美元是年付就选「年付 365 天」。
4. **确认汇率**：汇率框会自动拉实时价（旁边会显示来源）；想用自己的汇率，把框里的数字改掉即可，改完马上按新汇率算。
5. **填交易日和到期日**：交易日一般就是今天（默认已填）；到期日填这台 VPS 的到期日期（默认是下一个黑五，按需改成真实到期日）。
6. **看结果**：页面会直接给出剩余价值（人民币）、剩余天数、折合原币、周期进度和每天成本。
7. **填溢价定总价**：想加价出就填正数溢价，想折价出就填负数；也可以直接填想要的出售总价，溢价会自动反推出来。
8. **发帖 / 分享**：点大金额复制金额；点「复制详情」把 Markdown 详情粘到论坛帖子里；点「生成分享图」出图，预览没问题后下载发出去。

### 计算口径

```
剩余天数 = 到期日 − 交易日（向上取整到天）
剩余价值（原币） = 续费价格 ÷ 周期天数 × 剩余天数
剩余价值（人民币） = 剩余价值（原币） × 汇率
出售总价 = 剩余价值（人民币） + 溢价
```

## 🚀 部署教程

本项目是纯静态网页，任意静态托管都能跑，下面是常用几种。

### 方式零：CF 一键部署（最省事）

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/AUV200/vps-jsq)

点上面这个按钮，登录自己的 CF 账号，按提示点几下确认即可：CF 会自动把本仓库复制到你的 GitHub 并部署为 Workers 站点，全程不用敲命令。部署完在 CF 控制台能看到分配的域名，绑自己的域名在项目设置里添加即可。

### 方式一：Cloudflare Pages（推荐，免费）

1. 把本仓库 Fork 或上传到自己的 GitHub。
2. 打开 [Cloudflare 控制台](https://dash.cloudflare.com/) → Workers 和 Pages → 创建 → Pages → 连接到 Git，选这个仓库。
3. 构建设置：
   - 框架预设：**无（None）**
   - 构建命令：**留空**
   - 构建输出目录：**`/`（仓库根目录）**
4. 点「保存并部署」，等一分钟左右就能用 `*.pages.dev` 域名打开；想用自己的域名，在项目的「自定义域」里添加即可。

也可以不用 Git，直接在 Pages 里「上传资产」，把仓库文件打包成 zip 传上去，效果一样。

### 方式二：Cloudflare Workers（静态资源）

仓库已带 `wrangler.toml`，本地装好 Node.js 后在仓库目录执行：

```bash
npx wrangler login   # 第一次先登录
npx wrangler deploy
```

### 方式三：Docker（自己的 VPS 上跑）

仓库已带 `Dockerfile` 和 `docker-compose.yml`（基于 Nginx Alpine，镜像很小）。

**一键命令（一行搞定，服务器装好 Docker 后直接粘贴运行）：**

```bash
git clone https://github.com/AUV200/vps-jsq.git && cd vps-jsq && docker compose up -d
```

跑完打开 `http://服务器IP:8080` 就能用。下面是分步写法，效果一样：

**用 Docker Compose（推荐）：**

```bash
git clone https://github.com/AUV200/vps-jsq.git
cd vps-jsq
docker compose up -d
```

启动后打开 `http://服务器IP:8080` 就能用。想换端口，改 `docker-compose.yml` 里的 `8080:80`，比如改成 `9000:80` 就是用 9000 端口。

**只用 Docker 命令：**

```bash
docker build -t vps-jsq .
docker run -d --name vps-jsq -p 8080:80 --restart unless-stopped vps-jsq
```

**直接拉现成镜像（免构建）：** 代码推送到 GitHub 后，Actions 会自动把镜像推到 GHCR，之后在任何装了 Docker 的机器上一行就能跑：

```bash
docker run -d --name vps-jsq -p 8080:80 --restart unless-stopped ghcr.io/auv200/vps-jsq:latest
```

常用管理命令：

```bash
docker compose down      # 停止并删除容器（Compose 方式）
docker compose logs -f   # 看访问日志
```

> 提示：套了自己的域名时，在 Nginx / Caddy 反代到 `127.0.0.1:8080` 即可；汇率是浏览器直连第三方接口拉的，访客网络需能访问外网接口。

### 方式四：其他静态托管

- **GitHub Pages**：仓库 Settings → Pages → Source 选 `main` 分支、根目录 `/`，保存后自动上线。
- **Vercel / Netlify / EdgeOne Pages**：导入仓库，框架选无、构建命令留空、输出目录填根目录。
- **普通 Web 服务器**：把 `index.html`、`style.css`、`app.js` 三个文件放到网站根目录即可（Nginx、Apache、Caddy 都行）。
- **本地预览**：在仓库目录执行 `npx serve .` 或 `python3 -m http.server`，浏览器打开提示的地址。

## 📁 文件说明

| 文件 / 文件夹 | 说明 |
| --- | --- |
| `index.html` | 页面结构（放根目录，GitHub Pages 直接发布它） |
| `style.css` | 全部样式：黑金主题、深 / 浅色、响应式排版 |
| `app.js` | 全部逻辑：剩余价值计算、实时汇率、复制与分享图 |
| `docs/screenshots/` | README 用的界面截图，`preview.png` 在这里面 |
| `.github/workflows/` | 自动构建脚本：推送代码后自动把 Docker 镜像构建好并推送到 GHCR（`ghcr.io/auv200/vps-jsq`） |
| `Dockerfile` / `docker-compose.yml` | Docker 部署用 |
| `wrangler.toml` | Cloudflare Workers 部署用 |
| `LICENSE` | Apache-2.0 许可证（长版，含专利授权、商用与免责条款） |

## 📝 许可证

本项目采用 **Apache License 2.0**，全文见 `LICENSE` 文件，其中对专利授权、商用、再分发条件、免责与责任限制都有详细规定。功能创意源自 [verkyer/vps-jsq](https://github.com/verkyer/vps-jsq)（同为 Apache-2.0），本仓库为独立实现，未复制其代码与排版。

---

本项目开源于 GitHub / [@AUV Space](https://auv8.top/)

