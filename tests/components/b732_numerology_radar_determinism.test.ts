import { describe, it, expect } from 'vitest';

/**
 * B732：NumerologySection 雷达图兜底去随机守门（B706 同类伪量化修复）
 *
 * 背景：兜底分支曾为 score*0.6 + Math.random()*10 —— 同一命例每次渲染
 * 雷达值随机漂移（20-80），违反确定性。修复为固定折减档 score*0.6。
 *
 * 守门面：源码级断言——兜底路径不得含 Math.random；含确定折减。
 */

describe('B732 雷达图兜底确定性守门', () => {
  it('NumerologySection 雷达兜底不得含 Math.random', async () => {
    const src = await import('fs').then(fs =>
      fs.promises.readFile(
        'src/components/report/sections/NumerologySection.tsx',
        'utf-8',
      ),
    );
    expect(src).not.toContain('Math.random()');
    expect(src).toContain('Math.round(score * 0.6)');
  });
});
