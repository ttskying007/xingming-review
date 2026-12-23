/**
 * B3732b 锁：`React.lazy` 不等于"按需加载"——**组件被渲染就会 import**
 *
 * 事故：B2970 把 `BaziReverseBirthDialog` 改成 React.lazy，但它一直以 `open={false}` 渲染
 * → React.lazy 在**首次渲染**时触发 import → `BaziReverseBirthDialog → NamingTab → engine-bazi`
 * 整链（约 3MB）在**每次首页加载**都被拉走。
 * 实测（saveData 模式，预取已禁用）：load 之后仍有 `engine-common + engine-bazi` 两个 chunk。
 * 改为 `{reverseOpen && <Suspense>…}` 后：afterLoad **7 个请求 / 0 个引擎 chunk**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const FORM = () => fs.readFileSync(path.join(process.cwd(), 'src', 'components', 'forms', 'BirthInputForm.tsx'), 'utf8');

describe('B3732b 反推对话框按需挂载', () => {
  it('锁1：对话框在 `reverseOpen` 条件下才渲染（不是常驻渲染）', () => {
    const s = FORM();
    expect(s).toContain('{reverseOpen && (');
    expect(s).toContain('<BaziReverseBirthDialog');
    // 仍必须是 lazy（别回退成静态 import）
    expect(s).toContain('React.lazy(() => import("../panels/name/BaziReverseBirthDialog.tsx"))');
  });

  it('锁2：注释写明"lazy 不等于按需"的原因（防后人改回去）', () => {
    const s = FORM();
    expect(s).toContain('B3732b');
    expect(s).toContain('engine-bazi');
  });

  it('锁3：条件渲染的闭合正确（Suspense 在条件块内）', () => {
    const s = FORM();
    const start = s.indexOf('{reverseOpen && (');
    const end = s.indexOf('</React.Suspense>', start);
    expect(start).toBeGreaterThan(0);
    expect(end).toBeGreaterThan(start);
    // 条件块在 Suspense 之后立即闭合
    const after = s.slice(end, end + 60);
    expect(after).toContain(')}');
  });
});
