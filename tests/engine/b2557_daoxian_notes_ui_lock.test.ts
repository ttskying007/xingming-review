/**
 * B2557 锁：太阴倒限警示（daoxianNotes）前端渲染出口补齐
 *
 * ⑥数据完整性缺口：B2225（七百八十）在引擎层实装 assessTaiyinDaoxian →
 * 大限步进产出 daoxianNotes（月度立命行限至卯/日度立命行限至酉警示），
 * 但前端 QizhengLiunianPanel 只渲染 xianlunNotes（B1891）+ zhushiClauses
 * （B1889）——daoxianNotes 全 tsx 零引用，警示永不显示（数据完整性缺口）。
 *
 * 修复：QizhengLiunianPanel 在「诸煞倒限·十忌条文」块前补「太阴倒限警示」
 * 渲染块（橙色系、rule+verdict，与 xianlunNotes 同构）。
 *
 * 锁：
 * ①引擎产出存续（assessTaiyinDaoxian 接线 L1046 不回退）；
 * ②前端渲染出口（daoxianNotes 在 QizhengLiunianPanel 有消费块+「太阴倒限警示」标题）；
 * ③全 tsx 残余零（daoxianNotes 必须至少一个组件消费）。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const read = (p: string) => readFileSync(ROOT + p, 'utf-8');

describe('B2557 daoxianNotes 前端渲染出口锁', () => {
  it('引擎产出存续：大限步进接线 assessTaiyinDaoxian → daoxianNotes', () => {
    const eng = read('src/engine/qizheng/qizheng_liunian_engine.ts');
    expect(eng).toContain('daoxianNotes: assessTaiyinDaoxian(');
    expect(eng).toContain('daoxianNotes?: DaoxianNote[]');
  });

  it('前端渲染出口：QizhengLiunianPanel 消费 daoxianNotes + 标题在位', () => {
    const ui = read('src/components/visualizations/QizhengLiunianPanel.tsx');
    expect(ui).toContain('step.daoxianNotes && step.daoxianNotes.length > 0');
    expect(ui).toContain('太阴倒限警示');
    expect(ui).toContain('{n.verdict}');
    // B2557 注释锚防回滚
    expect(ui).toContain('B2557');
  });

  it('全组件残余零：daoxianNotes 至少一处组件消费（零渲染出口回归禁令）', () => {
    const walk = (d: string): string[] =>
      readdirSync(d, { withFileTypes: true }).flatMap((e: { isDirectory: () => boolean; name: string }) =>
        e.isDirectory() ? walk(d + '/' + e.name) : e.name.endsWith('.tsx') ? [d + '/' + e.name] : []);
    const compDir = ROOT.endsWith('') || ROOT.endsWith('/') ? ROOT + 'src/components' : ROOT + '/src/components';
    const all = walk(compDir).map((f) => readFileSync(f, 'utf-8'));
    const consumers = all.filter(s => s.includes('daoxianNotes')).length;
    expect(consumers, 'daoxianNotes 组件消费数必须 ≥1').toBeGreaterThanOrEqual(1);
  });
});
