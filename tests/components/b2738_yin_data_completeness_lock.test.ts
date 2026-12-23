/**
 * B2738 永久锁：阴宅数据完整性标注卡（spec⑥ 未计算项/前端显示遗漏诚实化）
 *
 * 背景：引擎关键产出（龙脉/水系/四象/明堂/OSM 图层/古籍准则/龙格分类）在 DEM 覆盖不足
 *   或 OSM 范围无数据时为 null/空，主结果面板此前零标注（静默缺省）。
 * 修复：YinResultsPanel 新 dataCompleteness 派生 +「⚠ 数据完整性（N 项未产出）」amber 卡，
 *   逐项列出缺失原因。零静默原则（红线 5 诚实化）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const readSrc = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('B2738: 阴宅数据完整性标注卡', () => {
  const s = readSrc('src/components/panels/yin/YinResultsPanel.tsx');
  // B3322 起 dataCompleteness 判定抽为纯函数模块（面板只做接线）；
  // B3383 修正本锁指针：锁1/锁5 改查模块，锁2/锁3/锁6 仍查面板接线。
  const m = readSrc('src/components/panels/yin/yin_data_completeness.ts');

  it('锁1：dataCompleteness 派生在——覆盖 8 个关键产出项', () => {
    expect(s).toContain('const dataCompleteness = buildYinDataCompleteness({');
    expect(m).toContain('export function buildYinDataCompleteness');
    for (const f of ['dragonVeins', 'waterFeatureCount', 'osmWaterData', 'osmRoadData', 'fourSymbolsData', 'mingTangData', 'ancientCriteria', 'dragonClassificationData']) {
      expect(m.indexOf(f), `字段 ${f} 应参与完整性判定`).toBeGreaterThan(0);
    }
  });

  it('锁2：amber 标注卡渲染在（N 项未产出+逐项列表）', () => {
    expect(s).toContain('{/* B2738：数据完整性标注（spec⑥——未计算项诚实列出，缺省零静默） */}');
    expect(s).toContain('数据完整性（{dataCompleteness.length} 项未产出）');
    expect(s).toContain('{dataCompleteness.map((m) => {'); // B2740 改 impact 映射箭头体
  });

  it('锁3：零静默原则——卡仅在有缺失时显示（length>0 条件）', () => {
    expect(s).toContain('{dataCompleteness.length > 0 && (');
  });

  it('锁4：useYinDerived 字段单源——判定字段均来自 derived 解构（非面板私有虚构）', () => {
    const d = readSrc('src/components/panels/yin/useYinDerived.ts');
    expect(d).toContain('dragonVeinsFiltered');
    expect(d).toContain('osmWaterBodies');
    expect(d).toContain('dragonClassification');
  });

  it('锁5（B2740）：ancientCriteria 判定细化——五维引用全空/部分维度空逐级标注', () => {
    expect(m).toContain('DIM_KEYS.every((k) => !criteria[k]?.references?.length)');
    expect(m).toContain('古籍准则部分维度引用空（');
  });

  it('锁6（B2740）：每项缺失附影响说明（impact 映射——龙脉/水法/OSM/四象/明堂/古籍/龙格）', () => {
    expect(s).toContain("m.includes('龙脉') ? '→ 无穴候选评估，评分链龙维缺省'");
    expect(s).toContain("'→ 水法维度缺省，水口判定不可用'");
    expect(s).toContain("'→ 条文证据链不可用（算法评分不受影响）'");
  });
});
