# xm365.top SEO / GEO 优化清单（B3483，2026-10-22）

> 面向搜索引擎（Google / Bing）与生成式引擎（ChatGPT / Perplexity / Claude / Copilot）的落地记录。
> 所有"已做"项都有代码文件与实测输出为证；"待你操作"项我无权代做（涉及你的账号）。

---

## 一、优化前实测（2026-10-22，`curl` 直连线上）

| 探测 | 结果 | 判定 |
|---|---|---|
| `GET https://xm365.top/` | 200 / TTFB **4.45s** | 慢（且是 dev 服务） |
| `GET /robots.txt` | 200 但 `content-type: text/html`（返回的是 index.html） | **严重**：等于没有 robots.txt，且无 Sitemap 指向 |
| `GET /sitemap.xml` | 200，仅 **1 条 URL**（首页） | 严重：全站只有 1 个可索引页 |
| `GET https://www.xm365.top/` | 200（与主域同内容） | 重复内容，无 301 |
| 首页 HTML | 含 `/@vite/client`、`@react-refresh` | **线上跑的是 `npm run dev`**：未压缩、按需编译、随机 524 |
| `index.html` 可见文本 | 有 H1 + 简介（`#root` 内 shell） | 合格 |
| `<title>` | `星命易学平台`（7 字，无关键词） | 弱 |
| `description` | `九大命理体系融合分析平台`（12 字） | 弱（Google 约 155 字符可展示） |
| 结构化数据 | 仅 1 条裸 `WebSite` | 弱（无实体、无 FAQ） |

**结构性问题**：主应用是单 URL SPA——面板是组件状态、只有 `#/admin` 一个 hash 路由。
对搜索引擎来说全站只有 1 个页面，**没有任何长尾落地页**（"八字排盘在线"、"紫微斗数排盘"这类词无入口可排）。

---

## 二、已做（本轮代码改动，全部可回退）

### 1. 补齐 crawler 入口
| 文件 | 内容 |
|---|---|
| `public/robots.txt`（**新建**） | `Allow: /`；`Disallow: /api/`、`/node_modules/`、`/@vite/`、`/src/`、`*.map`；**显式放行 AI 抓取器**（GPTBot / OAI-SearchBot / ChatGPT-User / PerplexityBot / ClaudeBot / Google-Extended / CCBot / Applebot-Extended）；`Sitemap: https://xm365.top/sitemap.xml` |
| `public/sitemap.xml` | 从 **1 条 → 14 条**（首页 + `/seo/` 目录 + 12 个体系落地页），带 `lastmod/changefreq/priority` |
| `public/llms.txt`（**新建**） | GEO 用摘要源：品牌事实、13 体系清单、每个体系的正规 URL、明确边界（不承诺确定性预测） |

### 2. 12 个体系落地页（新增长尾入口）
`public/seo/`：`bazi` `ziwei` `qizheng` `tieban` `shaozi` `huangji` `dading` `qimen` `liuyao` `yangzhai` `yinzhai` `hepan` + `index.html`（目录页）。

- 每页含：H1、定义段、**"这个体系怎么算"**（输入/算法依据）、**"适合什么场景"**、**4 条 FAQ**、相关体系内链、回主应用 CTA。
- 结构化数据：`Article` + `FAQPage` + `BreadcrumbList`；目录页为 `CollectionPage` + `hasPart`。
- 内容纪律：只写站内**真实存在**的能力与古籍依据（《渊海子平》《三命通会》《紫微斗数全书》《果老星宗》《撼龙经》等），
  不写"准确率 XX%"这类不可核验数字，用户与爬虫看到的内容一致（非 cloaking）。
- **生成器** `scripts/gen_seo_pages.mjs`：内容数据化，产物由脚本生成，`--check` 模式校验幂等（防手改漂移）。

### 3. 首页 head 强化（`index.html`）
- `title`：`星命易学平台｜八字排盘·紫微斗数·七政四余·风水堪舆在线分析`
- `description`：12 字 → 约 80 字，覆盖核心检索词
- 新增 `robots: index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1`、`applicable-device`
- 新增 `hreflang`（zh-CN / x-default）
- JSON-LD 由 1 条裸 `WebSite` 升级为 **`@graph` 三实体**：`Organization`（含 alternateName：星命溯源/XMSY、logo）+ `WebSite` + `WebApplication`
- `#root` 内的 SEO shell 增加 **13 条内链**指向落地页（原始 HTML 可爬；App 挂载后由 React 替换，不影响用户界面）

### 4. 防"dev 被收录"与重复内容
| 位置 | 改动 |
|---|---|
| `vite.config.ts` | 新增插件 `xmsy-dev-noindex`（仅 `apply:'serve'`）：dev 服务器输出 `<meta name="robots" content="noindex,nofollow">`。**线上目前正是 dev 模式，此改动防止 Google 把 dev 页面收进索引。** |
| `server.ts` | 新增 `www.` → 主域 **301**（保留 path 与 query）；`localhost`/IP 访问不受影响 |
| `vite.config.ts` | HMR 协议按 `APP_URL` 自动 `wss` + `clientPort 443`（配合 B3482，消灭 Mixed Content） |

### 5. 回归锁
`tests/server/b3483_seo_baseline_lock.test.ts` — **7/7**
1. robots.txt 是纯文本 + 有 Sitemap + 屏蔽 /api/ + 放行 AI 抓取器
2. sitemap 每条 URL 都能落到真实文件（防提交 404）
3. 每个落地页有 H1 / canonical / JSON-LD（Article+FAQPage）/ 回链首页
4. 首页 title/description/robots/canonical/hreflang/三实体 JSON-LD/落地页内链齐全
5. 生成器幂等（`--check` 必须通过）
6. dev noindex 注入 + www 301 存在
7. `llms.txt` 覆盖全部 12 个体系

---

## 三、验证（本轮实测）

```
/robots.txt      → 200 text/plain        808 字符，含 Sitemap 行
/llms.txt        → 200 text/plain       1295 字符
/sitemap.xml     → 200 application/xml  2406 字节 / 14 条 loc
/seo/bazi.html   → 200 text/html
/seo/            → 200 text/html
/               → 200，robots=index,follow，含 Organization LD，含 /seo/ 内链，无 noindex 泄漏
Host: www.xm365.top → 301 https://xm365.top/seo/bazi.html （断了 www 重复内容）
Host: xm365.top     → 200
localhost (dev)     → noindex 注入生效
```

门禁：`tsc --noEmit` 0 错 · `npm run build` 绿 · `node scripts/smoke_prod.mjs` → **API 7/7 + 14 面板 0 error**。

---

## 四、⚠️ 你现在必须做的一件事：切到生产模式

线上 HTML 里还有 `/@vite/client`，说明 `xm365.top` 跑的是 `npm run dev`。dev 模式对 SEO 是三重伤害：
未压缩模块（数百个请求，浪费 Googlebot 渲染预算）、随机 524（B3482 已修根因但仍不适合公网）、`@fs` 暴露本地路径。

```bat
npm run build
set NODE_ENV=production
set APP_URL=https://xm365.top
npm start
```

切完请回填验证：`curl -s https://xm365.top/ | findstr "@vite"` 应**无输出**。

---

## 五、需要你在 Google / Bing 后台点的（我无权限代做）

> 说明：我没有你的 Google/Bing 登录态，也不会索取密码。以下都是 1–2 分钟的点选操作。

### Google Search Console（search.google.com/search-console）
1. **提交 sitemap**：左侧「索引编制 → 站点地图」→ 输入 `sitemap.xml` → 提交。
   - 预期 1–3 天状态从「已提交」变「成功」，发现 14 个网址。
2. **请求编入索引**：顶部 URL 检查框依次粘贴这 6 个高价值页 → 「请求编入索引」：
   `https://xm365.top/` · `/seo/` · `/seo/bazi.html` · `/seo/ziwei.html` · `/seo/qizheng.html` · `/seo/yinzhai.html`
3. **确认 robots 已生效**：「设置 → robots.txt 报告」应显示我们的文本（不再是 HTML）。
4. **检查是否收录了 dev 页**：「索引编制 → 网页」筛 `xm365.top`，若出现带 `@vite` 或 `?v=` 的条目，
   用「移除网址」工具临时移除（我的 dev noindex 会阻止新增，但已收录的要主动清）。
5. **Core Web Vitals**：「体验 → 核心网页指标」看首页 LCP/TTFB。切生产后应显著改善（当前 dev TTFB 4.45s）。

### Bing Webmaster Tools（bing.com/webmasters）
1. 「Sitemaps」→ 提交 `https://xm365.top/sitemap.xml`。
2. 「URL Submission」→ 每日额度内提交上面 6 个 URL。
3. 开启 **IndexNow**（Bing/Yandex 即时收录）：需要站点根放一个 key 文件；
   有需要我可以加一个 `public/<key>.txt` + 提交脚本（说一声即可）。
4. 「Site Scan」跑一次，看是否有 404/重复 title。

### Cloudflare（如果域名走 CF）
1. 规则：`www.xm365.top/*` → 301 到 `https://xm365.top/$1`（服务端已做，CF 层再加一道更稳）。
2. 「Speed → Optimization」开启 Brotli；缓存规则：`/seo/*`、`/robots.txt`、`/sitemap.xml` 设为 Edge Cache（这些是静态内容）。
3. 关掉对 `/api/*` 的缓存。

---

## 六、GEO（生成式引擎优化）说明

生成式引擎（ChatGPT 搜索 / Perplexity / Copilot / Google AI Overviews）与经典 SEO 的差别是：
它**直接引用段落**而不是只给链接。已做三件事：

1. **`llms.txt`**：给 AI 抓取器的站点摘要（品牌事实、体系清单、正规 URL、边界声明），减少" hallucinate 本站能力"。
2. **FAQ 结构化数据**：每页 4 条真实问答（"年柱以立春还是元旦换"、"邵子有大运吗"、"平原没有山怎么寻龙"），
   这类"定义型/纠错型"问答最容易被 AI 抽取引用。
3. **实体化**：`Organization`（含 alternateName 星命溯源/XMSY）+ `WebApplication`（applicationCategory、isAccessibleForFree）
   → 让引擎把 "星命易学平台 / xm365.top / 十三体系" 绑成同一个实体，而不是当成泛泛的算命站点。

**边界诚实**：`llms.txt` 与落地页都写明"不承诺确定性预测、不提供医疗/法律/投资建议"。这既是合规，也降低被判定为低质内容的风险。

---

## 七、下一步（我这边可继续做的）

| 优先级 | 事项 | 说明 |
|---|---|---|
| P0 | 你把 GSC「效果」CSV + 「网页索引」CSV 导出给我 | 我按真实曝光/点击/索引状态定下一轮关键词与页面策略（**我只能看站点侧日志，看不到 GSC 数据**） |
| P1 | 落地页扩到 25–40 个长尾页 | 如「八字喜用神怎么看」「紫微流年怎么排」「阴宅过峡是什么」，按 GSC 实际查询词生成 |
| P1 | 首页 LCP/TTFB 优化 | 切生产后实测；若仍 >2s 再做资源预加载与首屏瘦身 |
| P2 | IndexNow 自动提交 | 站点更新后自动推 Bing/Yandex |
| P2 | 分享卡优化 | `og-image.png` 尺寸/文案按 1200×630 重新出图 |
