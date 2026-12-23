import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';

/**
 * B3483 — SEO / GEO 基线锁（台账 858）
 *
 * 背景（线上实测 https://xm365.top/）：
 *  - `GET /robots.txt` 返回 **text/html**（SPA 兜底把 index.html 吐出来）→ Google/Bing 视同「无 robots.txt」，
 *    且没有 Sitemap 指向；
 *  - `sitemap.xml` 只有 1 条 URL（首页）——因为主应用是单 URL SPA，面板是组件状态，
 *    搜索引擎只能看到 1 个可索引页面，零长尾词入口；
 *  - 线上跑的仍是 `npm run dev`（HTML 含 /@vite/client），开发页面有被收录风险。
 *
 * 本锁守住：robots.txt 存在且指向 sitemap、sitemap 每条 URL 都能落到真实文件、
 * 落地页有 H1/canonical/FAQ 结构化数据、index.html 的 title/description/robots/JSON-LD 完整、
 * 生成器幂等、dev 注入 noindex、www 301 到主域。
 */

const root = resolve(__dirname, '../..');
const read = (p: string) => readFileSync(resolve(root, p), 'utf8');
const ORIGIN = 'https://xm365.top';

describe('B3483 SEO/GEO 基线', () => {
  it('锁1：robots.txt 必须是纯文本且指向 sitemap、屏蔽 /api/ 与 dev 路径', () => {
    const p = resolve(root, 'public/robots.txt');
    expect(existsSync(p), 'public/robots.txt 缺失（此前线上返回 index.html 当 robots.txt）').toBe(true);
    const txt = read('public/robots.txt');
    expect(txt).not.toMatch(/<html/i);
    expect(txt).toContain(`Sitemap: ${ORIGIN}/sitemap.xml`);
    expect(txt).toMatch(/User-agent: \*/);
    expect(txt).toContain('Disallow: /api/');
    expect(txt).toContain('Disallow: /node_modules/');
    // GEO：主流 AI 抓取器显式放行
    for (const bot of ['GPTBot', 'PerplexityBot', 'ClaudeBot', 'Google-Extended']) {
      expect(txt).toContain(`User-agent: ${bot}`);
    }
  });

  it('锁2：sitemap 每条 URL 都必须落到真实文件（避免提交 404 链接）', () => {
    const xml = read('public/sitemap.xml');
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs.length, 'sitemap URL 过少（此前只有首页 1 条）').toBeGreaterThanOrEqual(13);
    expect(new Set(locs).size).toBe(locs.length);
    for (const loc of locs) {
      expect(loc.startsWith(ORIGIN)).toBe(true);
      const path = loc.slice(ORIGIN.length).split('?')[0];
      if (path === '/') continue;
      const file = resolve(root, 'public', path.replace(/^\//, '').replace(/\/$/, '/index.html'));
      expect(existsSync(file), `sitemap 指向的文件不存在：${loc} → ${file}`).toBe(true);
    }
  });

  it('锁3：每个落地页具备 H1 / canonical / FAQPage 结构化数据 / 回链首页', () => {
    const dir = resolve(root, 'public/seo');
    expect(existsSync(dir)).toBe(true);
    const pages = readdirSync(dir).filter((f) => f.endsWith('.html'));
    expect(pages.length).toBeGreaterThanOrEqual(13); // 12 体系 + 目录
    for (const f of pages) {
      const html = read(`public/seo/${f}`);
      expect(html, `${f} 缺 H1`).toMatch(/<h1[^>]*>[^<]+<\/h1>/);
      expect(html, `${f} 缺 canonical`).toContain('rel="canonical"');
      const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
      expect(ld, `${f} 缺 JSON-LD`).toBeTruthy();
      const parsed = JSON.parse((ld as RegExpMatchArray)[1]);
      const types = JSON.stringify(parsed);
      if (f === 'index.html') {
        expect(types).toContain('CollectionPage');
      } else {
        expect(types).toContain('"Article"');
        expect(types, `${f} 缺 FAQPage（GEO 问答型内容）`).toContain('"FAQPage"');
      }
      expect(html).toContain('href="/"'); // CTA 回主应用
    }
  });

  it('锁4：index.html 的 title/description/robots/canonical/JSON-LD 三实体齐全', () => {
    const html = read('index.html');
    const title = (html.match(/<title>([^<]+)<\/title>/) as RegExpMatchArray)[1];
    expect(title.length).toBeGreaterThan(12);
    expect(title).toContain('八字排盘');
    const desc = (html.match(/<meta name="description" content="([^"]+)"/) as RegExpMatchArray)[1];
    expect(desc.length).toBeGreaterThan(40);
    expect(desc).toContain('紫微斗数');
    expect(html).toMatch(/<meta name="robots" content="index,follow/);
    expect(html).toContain('<link rel="canonical" href="https://xm365.top/" />');
    expect(html).toContain('hreflang="zh-CN"');
    const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) as RegExpMatchArray;
    const parsed = JSON.parse(ld[1]);
    const types = parsed['@graph'].map((g: { '@type': string }) => g['@type']);
    expect(types).toEqual(expect.arrayContaining(['Organization', 'WebSite', 'WebApplication']));
    // 首页 HTML 里必须可爬到落地页内链（SPA 挂载后替换，但原始 HTML 有）
    expect(html).toContain('href="/seo/bazi.html"');
  });

  it('锁5：生成器幂等（产物与数据一致，禁止手改产物造成漂移）', () => {
    const out = execFileSync(process.execPath, [resolve(root, 'scripts/gen_seo_pages.mjs'), '--check'], {
      cwd: root,
      encoding: 'utf8',
    });
    expect(out).toContain('SEO 产物一致');
  });

  it('锁6：dev 注入 noindex、www 301 到主域（防 dev 被收录 / 重复内容）', () => {
    const vite = read('vite.config.ts');
    expect(vite).toContain("name: 'xmsy-dev-noindex'");
    expect(vite).toContain("apply: 'serve'");
    expect(vite).toContain('noindex,nofollow');

    const server = read('server.ts');
    expect(server).toContain('host.startsWith("www.")');
    expect(server).toContain('res.redirect(301');
  });

  it('锁7：llms.txt 存在且列出全部体系落地页（GEO 摘要源）', () => {
    const txt = read('public/llms.txt');
    expect(txt).toContain('# 星命易学平台');
    for (const slug of ['bazi', 'ziwei', 'qizheng', 'tieban', 'shaozi', 'huangji', 'dading', 'qimen', 'liuyao', 'yangzhai', 'yinzhai', 'hepan']) {
      expect(txt, `llms.txt 缺 ${slug}`).toContain(`${ORIGIN}/seo/${slug}.html`);
    }
  });
});
