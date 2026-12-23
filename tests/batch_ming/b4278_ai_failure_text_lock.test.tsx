// @vitest-environment jsdom
/**
 * B4278 —— 推演失败时**空白页**（错误被吞、无重试入口）
 *
 * 现场：`App.tsx` catch 只做 `setStatus(ERROR)`（除 `Requested entity was not found` 清 key），
 * `AnalysisPanel` 在 ERROR 状态下**什么都不渲染** ⇒ 模型失败 = 白屏，用户既不知原因也不能重试。
 *
 * 处置：`批命/utils/ai_failure_text.ts`（错误→中文提示，含 kind/retryable/原始摘要）
 * + `批命/components/ErrorNotice.tsx`（标题+提示+重试按钮），App 存 `failure` 状态并传给面板。
 *
 * 渲染验证用**批命自己的 React 18**（主仓 RTL 是 19，见 b4275 的双实例坑）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { createRoot } from '../../批命/node_modules/react-dom/client';
import { act } from '../../批命/node_modules/react';
import ErrorNotice from '../../批命/components/ErrorNotice.tsx';
import { describeAiFailure } from '../../批命/utils/ai_failure_text.ts';

// 批命用 React 18：JSX 会被主仓（React 19）编译成"外来元素"，必须**直接调用组件函数**
(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;

function render(node: any): { html: string; text: string; container: HTMLElement } {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  act(() => { root.render(node); });
  const out = { html: container.innerHTML, text: container.textContent || '', container };
  return out;
}

describe('B4278 AI 失败提示', () => {
  it('① 分类正确：无 key / 401 / 模型 / 429 / 413 / 网络 / 空 / 未知', () => {
    expect(describeAiFailure(new Error('API_KEY environment variable is missing.')).kind).toBe('no-key');
    expect(describeAiFailure({ status: 401, message: 'unauthenticated' }).kind).toBe('auth');
    expect(describeAiFailure(new Error('404 Model not found: gemini-9')).kind).toBe('model');
    expect(describeAiFailure({ status: 429, message: 'Resource exhausted' }).kind).toBe('quota');
    expect(describeAiFailure({ status: 413, message: 'Request too large' }).kind).toBe('too-large');
    expect(describeAiFailure(new Error('fetch failed')).kind).toBe('network');
    expect(describeAiFailure(new Error('')).kind).toBe('empty');
    expect(describeAiFailure(new Error('奇怪的东西')).kind).toBe('unknown');
  });

  it('② 每种都有中文标题且提示非空', () => {
    const samples = ['API_KEY missing', '401 unauthenticated', '404 Model not found', '429 quota', '413 too large', 'fetch failed', '', 'x'];
    for (const s of samples) {
      const t = describeAiFailure(new Error(s));
      expect(t.title.length).toBeGreaterThan(1);
      expect(t.hint.length).toBeGreaterThan(4);
    }
  });

  it('③ retryable 语义：密钥/权限/超长 不重试；模型/限流/网络/未知 可重试', () => {
    expect(describeAiFailure(new Error('API_KEY missing')).retryable).toBe(false);
    expect(describeAiFailure({ status: 403, message: 'permission_denied' }).retryable).toBe(false);
    expect(describeAiFailure({ status: 413, message: 'too large' }).retryable).toBe(false);
    for (const s of ['404 Model not found', '429 quota', 'fetch failed', 'weird']) {
      expect(describeAiFailure(new Error(s)).retryable).toBe(true);
    }
  });

  it('④ 未知错误附原始摘要（不假装知道原因）', () => {
    const t = describeAiFailure(new Error('X'.repeat(300)));
    expect(t.hint).toContain('错误摘要');
    expect(t.hint.length).toBeLessThan(200); // 已截断
  });

  it('⑤ 渲染：标题/提示/重试按钮都出现；不可重试时不渲染按钮', () => {
    const f = describeAiFailure({ status: 429, message: 'quota' });
    const a = render(ErrorNotice({ title: f.title, hint: f.hint, retryable: f.retryable, onRetry: () => {} }));
    expect(a.text).toContain(f.title);
    expect(a.text).toContain(f.hint);
    expect(a.text).toContain('重试');
    act(() => { a.container.remove(); });

    const b = render(ErrorNotice({ title: '未配置 AI 密钥', hint: '请填密钥', retryable: false, onRetry: () => {} }));
    expect(b.text).toContain('未配置 AI 密钥');
    expect(b.text).not.toContain('重试');
    act(() => { b.container.remove(); });
  });

  it('⑥ 接线：App 存 failure 并传参；面板 ERROR 时渲染 ErrorNotice', () => {
    const app = fs.readFileSync('批命/App.tsx', 'utf8');
    expect(app).toContain('setFailure(describeAiFailure(err))');
    expect(app).toContain('failure={failure}');
    expect(app).toContain('onRetry={() => handleGenerate(');
    const panel = fs.readFileSync('批命/components/AnalysisPanel.tsx', 'utf8');
    expect(panel).toContain('status === AnalysisStatus.ERROR && (');
    expect(panel).toContain('<ErrorNotice');
  });
});
