/**
 * B2560 锁：恩用仇难矩阵（eycnMatrix）UI 渲染出口补齐（⑥缺口）
 *
 * ⑥数据完整性缺口（b2557/b2558/b2559 方法平移至七政）：
 *   QizhengDayunStep.eycnMatrix（B303 恩用仇难体系 buildEycnMatrix 产出，
 *   L1041 挂载限段）引擎产、QizhengLiunianPanel 零消费——限段恩用仇难
 *   四星矩阵永不显示（该矩阵是 B303 计分先行的判据展示）。
 *
 * 修复：QizhengLiunianPanel 限段「古籍引用」块前补矩阵条（恩/用/仇/难四星四色）。
 *
 * 锁：①引擎挂载存续；②UI 消费+标题+B2560 锚；③eycnMatrix 组件消费 ≥1。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (p: string) => readFileSync(ROOT + p, 'utf-8');

describe('B2560 eycnMatrix UI 出口锁', () => {
  it('引擎挂载存续：eycnMatrix: buildEycnMatrix(', () => {
    const eng = read('src/engine/qizheng/qizheng_liunian_engine.ts');
    expect(eng).toContain('eycnMatrix: buildEycnMatrix(limitEycn)');
    expect(eng).toContain('eycnMatrix?: { enStar: string');
  });

  it('UI 消费在位：矩阵条+四星标签+B2560 锚', () => {
    const ui = read('src/components/visualizations/QizhengLiunianPanel.tsx');
    expect(ui).toContain('step.eycnMatrix &&');
    expect(ui).toContain('恩用仇难矩阵');
    expect(ui).toContain('step.eycnMatrix.enStar');
    expect(ui).toContain('step.eycnMatrix.nanStar');
    expect(ui).toContain('B2560');
  });

  it('组件消费数 ≥1（零渲染出口回归禁令）', () => {
    const walk = (d: string): string[] =>
      readdirSync(d, { withFileTypes: true }).flatMap((e: { isDirectory: () => boolean; name: string }) =>
        e.isDirectory() ? walk(d + '/' + e.name) : e.name.endsWith('.tsx') ? [d + '/' + e.name] : []);
    const compDir = ROOT + '/src/components';
    const consumers = walk(compDir).map((f) => readFileSync(f, 'utf-8')).filter((s) => s.includes('eycnMatrix')).length;
    expect(consumers).toBeGreaterThanOrEqual(1);
  });
});
