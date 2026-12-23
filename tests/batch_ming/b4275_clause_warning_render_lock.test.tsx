// @vitest-environment jsdom
/**
 * B4275 —— 条文区间警告的**渲染层**验证（第三层证据，不必真调 LLM）
 *
 * 前两层：`b4273` 锁源码接线、`b4274` 锁构建产物里有文案。
 * 本批把警告条抽成纯展示组件 `<ClauseIdWarning/>`，用 jsdom **真渲染**断言 DOM 结果。
 *
 * 关键坑：`批命/` 是**独立工程**（React 18），主仓是 React 19。用主仓的 RTL 渲染批命组件会报
 * "A React Element from an older version of React was rendered" ⇒ 本测试**直接使用批命的 React 18**
 * （`批命/node_modules/react-dom/client`）渲染，才能验证真实运行时行为（B3590 的 `vi.mock('@google/genai')`
 * 打不中是同一类双实例问题）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { createRoot } from '../../批命/node_modules/react-dom/client';
import { act } from '../../批命/node_modules/react';
import ClauseIdWarning from '../../批命/components/ClauseIdWarning.tsx';

function renderToText(text: string, maxListed?: number): { html: string; text: string } {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => {
    root.render(maxListed === undefined
      ? ClauseIdWarning({ text })
      : ClauseIdWarning({ text, maxListed }));
  });
  const out = { html: container.innerHTML, text: container.textContent || '' };
  act(() => root.unmount());
  container.remove();
  return out;
}

describe('B4275 条文区间警告：渲染层（批命自带 React 18）', () => {
  it('① 越界正文 ⇒ 出现提示并列出越界条目', () => {
    const r = renderToText('虚构条文 铁板ID:500 与 邵子ID:4000');
    expect(r.text).toContain('条文区间校验');
    expect(r.text).toContain('其中 2 条不在合法区间');
    expect(r.text).toContain('铁板ID:500');
    expect(r.html).toContain('amber');
  });

  it('② 干净正文 ⇒ 完全不渲染（innerHTML 为空串）', () => {
    const r = renderToText('铁板ID:1001 邵子ID:3670 正常');
    expect(r.html).toBe('');
    expect(r.text).toBe('');
  });

  it('③ 超过 maxListed ⇒ 追加"等"字，且只列前 N 个', () => {
    const r = renderToText('铁板ID:500 铁板ID:600 铁板ID:700 铁板ID:800', 2);
    expect(r.text).toContain('其中 4 条不在合法区间');
    expect(r.text).toContain('等');
    expect(r.text).not.toContain('铁板ID:700');
  });

  it('④ AnalysisPanel 只剩一行使用，不再有内联 IIFE / 直接调用审计函数', () => {
    const panel = fs.readFileSync('批命/components/AnalysisPanel.tsx', 'utf8');
    expect(panel).toContain('<ClauseIdWarning text={analysis} />');
    expect(panel).not.toContain('auditClauseIds');
  });
});
