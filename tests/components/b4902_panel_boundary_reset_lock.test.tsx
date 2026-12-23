// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import fs from 'node:fs';

/**
 * B4902 —— **一个面板崩了，切到别的面板仍是错误页**（`hasError` 跨面板继承）
 *
 * 现场：`<LazyPanelBoundary label={activePanel}>` 包住整个面板区，
 * React **复用同一实例** ⇒ `hasError` 与 `activePanel` 无关。
 * 用户看到的是"整个应用坏了"，而其实只崩了一个面板。
 *
 * 修：`resetKey` + `getDerivedStateFromProps` —— **能力下沉到组件**，
 * 不靠"调用方记得写 key"（B3858：同一条不变量的第二份副本迟早分叉）。
 */

const { LazyPanelBoundary } = await import('../../src/components/common/LazyPanelLoader.tsx');

function Boom({ msg }: { msg: string }): React.ReactElement {
  throw new Error(msg);
}
function Fine() { return <div data-testid="fine">OK</div>; }

describe('B4902 面板边界跨面板重置', () => {
  it('① 源码：`getDerivedStateFromProps` 比对 `resetKey`（含清 error）', () => {
    const src = fs.readFileSync('src/components/common/LazyPanelLoader.tsx', 'utf8');
    expect(src).toMatch(/static getDerivedStateFromProps/);
    expect(src).toMatch(/props\.resetKey !== state\.lastResetKey/);
    expect(src).toMatch(/hasError: false, error: undefined, lastResetKey: props\.resetKey/);
  });

  it('② 源码：App.tsx 传了 `resetKey={activePanel}`（不是只写 key）', () => {
    const src = fs.readFileSync('src/App.tsx', 'utf8');
    expect(src).toMatch(/<LazyPanelBoundary key=\{activePanel\} resetKey=\{activePanel\}/);
  });

  it('③ **渲染级**：A 崩 → 切到 B ⇒ 显示 B（不再继承错误页）', async () => {
    const errSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errSpy2 = vi.spyOn(console, 'error').mockImplementation(() => {});
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);

    const render = (resetKey: string, bad: boolean) => {
      root.render(
        <LazyPanelBoundary resetKey={resetKey} label={resetKey}>
          {bad ? <Boom msg={`boom-${resetKey}`} /> : <Fine />}
        </LazyPanelBoundary>,
      );
    };

    await act(async () => { render('A', true); });
    expect(host.textContent).toContain('加载失败');

    // 切到 B（不崩）—— resetKey 变 ⇒ 必须恢复渲染
    await act(async () => { render('B', false); });
    expect(host.textContent).toContain('OK');
    expect(host.textContent).not.toContain('加载失败');

    await act(async () => { root.unmount(); });
    host.remove();
    errSpy.mockRestore();
    errSpy2.mockRestore();
  });

  it('④ **反证**：`resetKey` 不变时**不**清错误（同一面板的重渲染不该假装恢复）', async () => {
    const errSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const errSpy2 = vi.spyOn(console, 'error').mockImplementation(() => {});
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);

    await act(async () => {
      root.render(
        <LazyPanelBoundary resetKey="A" label="A"><Boom msg="boom" /></LazyPanelBoundary>,
      );
    });
    expect(host.textContent).toContain('加载失败');

    await act(async () => {
      root.render(
        <LazyPanelBoundary resetKey="A" label="A"><Fine /></LazyPanelBoundary>,
      );
    });
    // 同一个 resetKey ⇒ 仍是错误页（要用户点「重试加载」才清）
    expect(host.textContent).toContain('加载失败');

    await act(async () => { root.unmount(); });
    host.remove();
    errSpy.mockRestore();
    errSpy2.mockRestore();
  });
});
