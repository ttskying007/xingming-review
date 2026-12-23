// @vitest-environment jsdom
/**
 * B3999 — `moduleSkips` 必须**可见**（数据没丢必须包含用户看得见，B3557 口径）
 *
 * 由来：B3998 让紫微/邵子/六爻的跳过原因随报告返回（`report.moduleSkips`），
 * 旧前端没有任何消费点 ⇒ 用户仍只看到“板块没了”，等于把一种静默换成另一种静默。
 *
 * 本锁含**真实渲染**（不只是扫源码）：组件级渲染两态（有/无），断言：
 * - 有跳过：显示条数 + 每个模块名 + 每条原因；
 * - 无跳过：不渲染（不制造噪音）。
 */
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import fs from 'node:fs';
import ModuleSkipsNotice from '../../src/components/ui/ModuleSkipsNotice.tsx';

const UI = fs.readFileSync('src/components/panels/OverviewPanel.tsx', 'utf8');
const TYPES = fs.readFileSync('src/engine/types.ts', 'utf8');

describe('B3999 moduleSkips 可见性', () => {
  it('锁1：报告类型声明了 moduleSkips，概览面板接的是组件（不是内联死代码）', () => {
    expect(TYPES).toContain('moduleSkips?: { module: string; reason: string }[]');
    expect(UI).toContain('<ModuleSkipsNotice skips={report.moduleSkips} />');
    expect(UI).toContain("from \"../ui/ModuleSkipsNotice.tsx\"");
  });

  it('锁2（真实渲染）：三个模块跳过 ⇒ 条数 + 模块名 + 原因都出现', () => {
    render(<ModuleSkipsNotice skips={[
      { module: '紫微斗数', reason: '公历 1857-1-1 早于查表基准 1857-01-26（数据表 1857-2100）' },
      { module: '邵子神数', reason: '同上：农历表越界' },
      { module: '六爻', reason: '农历转换失败' },
    ]} />);
    expect(screen.getByTestId('module-skips')).toBeTruthy();
    expect(screen.getByText(/本次有 3 个模块未参与推演/)).toBeTruthy();
    expect(screen.getByText('紫微斗数')).toBeTruthy();
    expect(screen.getByText(/1857-01-26/)).toBeTruthy();
    expect(screen.getByText('六爻')).toBeTruthy();
    expect(screen.getByText((_, el) => el?.tagName === 'LI' && /六爻：农历转换失败/.test(el.textContent ?? ''))).toBeTruthy();
  });

  it('锁3（真实渲染）：空/缺省 ⇒ 整块不渲染（零噪音）', () => {
    const a = render(<ModuleSkipsNotice skips={[]} />);
    expect(screen.queryByTestId('module-skips')).toBeNull();
    a.unmount();
    render(<ModuleSkipsNotice skips={undefined} />);
    expect(screen.queryByTestId('module-skips')).toBeNull();
  });
});
