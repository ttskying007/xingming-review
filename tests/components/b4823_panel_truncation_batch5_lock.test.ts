import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

/**
 * B4823 —— 面板截断第五批（53 → 31）
 *
 * 本批把「3D / 图表 / 派生」三类**非列表展示**统一写 `trunc-ok`，并补 8 处真展示的「共 N / +N」：
 *
 * 真展示（8）：House3DScene 诊断列表｜VerificationPanel 建议操作｜ZiweiDayunTab 主星 + 关键年份｜
 *            YinXingYiReport 单字含义 + 字义标签｜QizhengLiunianPanel 神煞｜YangResultsPanel 吉凶 title
 *
 * 非展示（14）：Cesium 3D 实体配额（道路 30 / 主来水 2 / 主去水 1）｜House3DScene 粒子轨迹 48 + 动线 12 ｜
 *            TerrainMap 主水流集合 + 自证计数 ×2｜SummaryReportPanel ISO 时间 ×2｜
 *            useYangDerived 数据派生 ×2｜yin_lowest_reason 纯函数 ×2｜VerificationPanel 柱状图
 *
 * 反复出现的两条坑（B4816/B4817 同族）：
 * 1. **提示放在 `map` 之后但距离 > 14 行** ⇒ 审计看不见（QizhengLiunianPanel 差 15 行、ZiweiDayunTab 差 18 行）；
 * 2. **变量赋值处的 `slice`** 与渲染处分离（House3DScene `diagList`）⇒ 只能写 `trunc-ok` 并指回渲染处。
 */

const read = (p: string) => fs.readFileSync(p, 'utf8');

describe('B4823 面板截断第五批', () => {
  it('① 8 处真展示的提示都在', () => {
    expect(read('src/components/visualizations/House3DScene.tsx')).toContain('data-testid="house3d_diag_more"');
    expect(read('src/components/panels/VerificationPanel.tsx')).toContain('data-testid="verify_action_more"');
    expect(read('src/components/panels/ZiweiDayunTab.tsx')).toContain('data-testid="ziwei_dayun_stars_more"');
    expect(read('src/components/panels/ZiweiDayunTab.tsx')).toContain('data-testid="ziwei_keyyears_more"');
    expect(read('src/components/visualizations/YinXingYiReport.tsx')).toContain('data-testid="xingyi_meanings_more"');
    expect(read('src/components/visualizations/YinXingYiReport.tsx')).toContain('data-testid="xingyi_tags_more"');
    expect(read('src/components/visualizations/QizhengLiunianPanel.tsx')).toContain('共 {y.shensha.length} 个');
    expect(read('src/components/panels/yang/YangResultsPanel.tsx')).toContain('等 ${r.auspicious.length} 项');
  });

  it('② 反证：两处「提示放太远」的已移到列表上方（距离 ≤ 14 行）', () => {
    // QizhengLiunianPanel：提示在 slice 之前
    const qz = read('src/components/visualizations/QizhengLiunianPanel.tsx');
    const qzNote = qz.indexOf('共 {y.shensha.length} 个');
    const qzSlice = qz.indexOf('{y.shensha.slice(0, 3).map((s, si) => (');
    expect(qzNote).toBeGreaterThan(-1);
    expect(qzNote).toBeLessThan(qzSlice);

    // ZiweiDayunTab：提示在 keyYears.slice 之前
    const zd = read('src/components/panels/ZiweiDayunTab.tsx');
    const zdNote = zd.indexOf('data-testid="ziwei_keyyears_more"');
    const zdSlice = zd.indexOf('{keyYears.slice(0, 6).map((e: LiunianDetailEntry, ki: number) => (');
    expect(zdNote).toBeGreaterThan(-1);
    expect(zdNote).toBeLessThan(zdSlice);
  });

  it('③ 反证：不许再有「第 k/N 处」这种不匹配标记表的写法（B4817 教训）', () => {
    expect(read('src/components/visualizations/TerrainMap.tsx')).not.toContain('第 ${gi + 1}/${gorgeTotal} 处');
  });

  it('④ 非展示项都写了 `trunc-ok` 理由（Cesium/3D 配额 / 数据派生 / 文本裁剪）', () => {
    const cesium = read('src/components/panels/yin/useCesiumScene.ts');
    expect((cesium.match(/trunc-ok:/g) ?? []).length).toBeGreaterThanOrEqual(3);
    expect(cesium).toContain('性能配额');

    const house = read('src/components/visualizations/House3DScene.tsx');
    expect((house.match(/trunc-ok:/g) ?? []).length).toBeGreaterThanOrEqual(3);

    const terrain = read('src/components/visualizations/TerrainMap.tsx');
    expect((terrain.match(/trunc-ok:/g) ?? []).length).toBeGreaterThanOrEqual(3);

    expect(read('src/components/panels/SummaryReportPanel.tsx')).toContain('ISO 时间戳取到分钟');
    expect(read('src/components/panels/yang/useYangDerived.ts')).toContain('数据派生');
  });

  it('⑤ 棘轮基线同步到 31（七处）', () => {
    expect(read('scripts/preflight_code_hygiene.mjs')).toContain("PANEL_TRUNC_BASELINE: '0'");
    expect(read('tests/utils/b4791_truncation_precision_lock.test.ts')).toContain("PANEL_TRUNC_BASELINE: '0'");
    for (const f of [
      'tests/components/b4790_case_panel_truncation_lock.test.ts',
      'tests/components/b4815_truncation_marker_regex_lock.test.ts',
      'tests/components/b4816_panel_truncation_batch_lock.test.ts',
      'tests/components/b4817_panel_truncation_batch3_lock.test.ts',
      'tests/components/b4822_truncation_plus_n_marker_lock.test.ts',
    ]) {
      expect(read(f), f).toContain('toBeLessThanOrEqual(0)');
    }
  });

  it('⑥ 真跑审计：未标注 = 0', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_panel_truncation.mjs'], { encoding: 'utf8' });
    const m = out.match(/未标注列表截断\s*(\d+)/);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBeLessThanOrEqual(0);
  });
});
