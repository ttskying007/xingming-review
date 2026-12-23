/**
 * B932 永久测试：前端显示缺口补建（用户指令③）——命理侧三处
 *
 * 背景（用户指令③「发现迭代的很多内容在前端UI中并无显示出来，如真太岁，天火等等相关，
 * 也包括命理、风水、奇门、六爻、合婚所有模块的内容，只要有参与了并计算了和新增进来的，
 * 都要显示出来」）。本批先修命理侧三处实锤缺口：
 *   ① **真太岁（太岁规则）**：`analyzeTaisui` 结果经 lifecycle 输出 `taisuiResult` 携带，
 *      但**无任何组件消费** → LifecyclePanel 新增「太岁规则」卡片。
 *   ② **四柱神煞被截断**：BaziPanel `PillarColumn` 原 `pillar.shensha.slice(0, 5)` —— 计算
 *      出的神煞第 6 个起被隐去 → 取消截断（flex-wrap 自适应）。
 *   ③ **神煞总览并入计分库**：活路径（BaziPanel 本地 ShenshaOverviewSection）已用
 *      `calcShensha(...)` 命盘维度结果按吉凶类别分组展示；本项在 B935 自纠中确认为
 *      「活路径已具备」，改以静态锁固化（原断言误打在孤儿死代码文件上）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib';

const readSrc = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');

describe('B932: 真太岁（太岁规则）显示接线', () => {
  it('LifecyclePanel 渲染 taisuiResult（含太岁规则卡片）', () => {
    const s = readSrc('../../src/components/panels/LifecyclePanel.tsx');
    expect(s).toContain('y.taisuiResult');
    expect(s).toContain('太岁规则');
    expect(s).toContain('taisuiResult.rules.map');
  });

  it('真太岁规则名存在于引擎（日年相并（真太岁））', () => {
    const t = readSrc('../../src/engine/bazi/bazi_taisui.ts');
    expect(t).toContain('日年相并（真太岁）');
  });
});

describe('B932: 四柱神煞不再截断', () => {
  it('BaziPanel PillarColumn 全量渲染 pillar.shensha（无 slice(0, 5)）', () => {
    const s = readSrc('../../src/components/panels/BaziPanel.tsx');
    expect(s).toContain('pillar.shensha.map');
    expect(s).not.toContain('pillar.shensha.slice(0, 5)');
  });
});

describe('B932: 神煞总览并入计分库（301 库）', () => {
  // B935 自纠：原断言打在 src/components/panels/BaziAnalysisSections.tsx（**孤儿死代码**，
  // 全程无任何导入，2026-08-14 接线后经 BaziPanel 内联重构失去引用）→ 属代理信号。
  // 改为锁定**活路径**：BaziPanel 本地 ShenshaOverviewSection。
  it('BaziPanel（活路径）ShenshaOverviewSection 用 calcShensha 命盘维度结果', () => {
    const s = readSrc('../../src/components/panels/BaziPanel.tsx');
    expect(s).toContain('function ShenshaOverviewSection');
    expect(s).toContain('calcShensha');
    expect(s).toContain('dim === "natal"');
    // 按吉凶类别分组（吉/凶/婚恋/子息/中性）
    expect(s).toContain('CATEGORY_LABEL');
  });

  it('计分库确有「柱层显示面不可见」的可算星（本批显示补建的对象）', () => {
    // 这些星在 lib 中可算（非 na/alias），但不在柱层显示面 39 星名单内
    const pillar39 = new Set(
      (readSrc('../../src/engine/bazi/bazi_engine.ts')
        .split('export function calculatePillarShensha(')[1]
        ?.split('export function calculatePalaceShensha(')[0] ?? '')
        .match(/list\.push\("([^"]+)"\)/g)
        ?.map((m) => m.replace(/list\.push\("|"\)/g, '')) ?? [],
    );
    for (const name of ['天火杀', '元辰', '流霞', '红艳煞', '金舆']) {
      const def = SHENSHA_LIB.find((d) => d.name === name);
      expect(def, `${name} 应存在于计分库`).toBeDefined();
      expect(def!.method === 'na' || def!.method.startsWith('alias:'), `${name} 应可算`).toBe(false);
      expect(pillar39.has(name), `${name} 不在柱层 39 星面（正是被隐藏者）`).toBe(false);
    }
  });
});