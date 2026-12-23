// @vitest-environment jsdom
/**
 * B4285 —— 命书正文渲染侧的**安全边界**（本批无缺陷，补闸门 + 实测）
 *
 * B4284 修的是"导出"路径（曾经把 LLM 正文原样拼进 HTML）；渲染路径目前是安全的：
 *   - `批命` 内**没有** `rehype-raw`、没有 `dangerouslySetInnerHTML`、没有 `innerHTML =`
 *   - `react-markdown@9` 默认**不渲染原始 HTML**（会转义成文本）
 * 但这两条都**没有锁** —— 谁哪天为了"支持 HTML 排版"加一行 `rehypeRaw`，整条注入链就在渲染侧重新打开。
 *
 * 本锁两层：
 *   ① 源码闸门：批命内不得出现 `rehype-raw|rehypeRaw|dangerouslySetInnerHTML|innerHTML =`
 *   ② **实测**（用批命自己的 react-markdown + react-dom/server）：喂 `<img src=x onerror=…>`
 *      与 `<script>`，输出必须**不含**可执行标签，只含转义文本。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const APP_DIR = '批命';
const FILES_DIRS = ['批命/components', '批命/utils', '批命/services'];

function collectSources(): string[] {
  const out: string[] = [];
  for (const d of FILES_DIRS) {
    if (!fs.existsSync(d)) continue;
    for (const f of fs.readdirSync(d)) {
      if (/\.(ts|tsx)$/.test(f)) out.push(path.join(d, f));
    }
  }
  if (fs.existsSync(path.join(APP_DIR, 'App.tsx'))) out.push(path.join(APP_DIR, 'App.tsx'));
  return out;
}

describe('B4285 正文渲染安全边界', () => {
  it('① 源码闸门：批命内无 rehype-raw / dangerouslySetInnerHTML / innerHTML 赋值', () => {
    const bad: string[] = [];
    for (const f of collectSources()) {
      const src = fs.readFileSync(f, 'utf8');
      // 剥掉注释行，避免"文档里提到 rehypeRaw"被误判
      const code = src
        .split(String.fromCharCode(10))
        .filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*') && !l.trim().startsWith('/*'))
        .join(String.fromCharCode(10));
      for (const pat of ['rehype-raw', 'rehypeRaw', 'dangerouslySetInnerHTML', 'innerHTML =']) {
        if (code.includes(pat)) bad.push(`${f}: ${pat}`);
      }
    }
    expect(bad, `渲染侧出现危险能力：${bad.join(' | ')}`).toEqual([]);
  });

  it('② 实测：react-markdown 默认不执行 LLM 文本里的 HTML（用批命自己的依赖）', async () => {
    const requireFromApp = createRequire(path.resolve(APP_DIR, 'package.json'));
    const React = requireFromApp('react');
    const md5 = requireFromApp('react-markdown');
    const ReactMarkdown = md5.default ?? md5; // ESM 互操作：可能是 { default }
    const { renderToStaticMarkup } = requireFromApp('react-dom/server');

    // 注意：`<img ...>` 起头会开启 CommonMark HTML block（直到空行），粗体段落用空行隔开，
    //      否则会被并进同一 HTML block（react-markdown 整段转义成文本）
    const md = '# 标题' + String.fromCharCode(10,10) + '<img src=x onerror="alert(1)">' + String.fromCharCode(10,10) + '<script>alert(2)</script>' + String.fromCharCode(10,10) + '**粗**';
    const html: string = renderToStaticMarkup(React.createElement(ReactMarkdown, null, md));

    expect(html).toContain('标题');
    expect(html).toContain('<strong>粗</strong>');
    // 关键：不含可执行标签
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('onerror="alert(1)"');
  });

  it('③ 反证：若启用 rehype-raw（我们**故意不装**），同样的输入会输出真实 <img> 标签', () => {
    // 该依赖故意不安装 —— 断言"装不上"，这样谁想用就必须显式改 package.json（评审可见）
    const requireFromApp = createRequire(path.resolve(APP_DIR, 'package.json'));
    let installed = true;
    try {
      requireFromApp('rehype-raw');
    } catch {
      installed = false;
    }
    expect(installed, 'rehype-raw 不应出现在批命依赖里（会重新打开渲染侧注入链）').toBe(false);
  });

  it('④ 文档化：AnalysisPanel 仍是默认 ReactMarkdown（没有 skipHtml 之外的旁路）', () => {
    const panel = fs.readFileSync('批命/components/AnalysisPanel.tsx', 'utf8');
    expect(panel).toContain('<ReactMarkdown components={components}>{analysis}</ReactMarkdown>');
    // 不允许用 unsafe 插件
    expect(panel).not.toContain('rehypePlugins');
  });
});
