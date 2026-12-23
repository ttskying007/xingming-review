/**
 * B1011 永久测试：紫微 ↔ 七政四余 **十二宫名跨系登记锁**
 *
 * 由来（B1006 同类：宫名一致性审计，扩展到跨系）：两套体系的十二宫**名号传统不同**，
 * 实测（`generateAstroChart` / `calculateZiweiChart` 运行时取值）：
 *
 * | 序 | 七政四余（果老系） | 紫微斗数 |
 * |---|---|---|
 * | 1 | 命宫 | 命宫 |
 * | 2 | 财帛 | 兄弟 |
 * | 3 | 兄弟 | 夫妻 |
 * | 4 | 田宅 | 子女 |
 * | 5 | **男女** | 财帛 |
 * | 6 | **奴仆** | 交友 |
 * | 7 | 夫妻 | 疾厄 |
 * | 8 | 疾厄 | 迁移 |
 * | 9 | 迁移 | 官禄 |
 * | 10 | 官禄 | 田宅 |
 * | 11 | 福德 | 福德 |
 * | 12 | **相貌** | 父母 |
 *
 * 说明：七政宫序为「命·财·兄·田·男女·奴仆·夫妻·疾厄·迁·官·福·相」（果老十二宫），
 * 与紫微宫序**完全不同**——**宫序与宫名均属各自体系**，不得互译（红线 4：不臆造统一）。
 * 唯一需要防的是**跨系误用**：以紫微口径渲染七政宫名（或反之）。
 *
 * 本测试固化两侧规范名与差异清单；并锁定七政 UI 仍使用自家词汇。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { PALACE_NAMES as ZIWEI_PALACE_NAMES } from '../../src/engine/ziwei/ziwei_palace_config.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const QIZHENG_PALACES = [
  '命宫', '财帛', '兄弟', '田宅', '男女', '奴仆',
  '夫妻', '疾厄', '迁移', '官禄', '福德', '相貌',
];

function qizhengPalaceKeys(): string[] {
  const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');
  return Object.keys(chart.palaces);
}

describe('B1011 紫微 ↔ 七政 十二宫名跨系登记锁', () => {
  it('七政十二宫名与规范清单一致（果老系：男女/奴仆/相貌）', () => {
    const keys = qizhengPalaceKeys();
    expect(keys).toHaveLength(12);
    expect([...keys].sort()).toEqual([...QIZHENG_PALACES].sort());
    // 果老系特征名
    expect(keys).toContain('男女');
    expect(keys).toContain('奴仆');
    expect(keys).toContain('相貌');
  });

  it('紫微十二宫名与规范清单一致（子女/交友/父母）', () => {
    expect([...ZIWEI_PALACE_NAMES]).toEqual([
      '命宫', '兄弟', '夫妻', '子女', '财帛', '疾厄',
      '迁移', '交友', '官禄', '田宅', '福德', '父母',
    ]);
    expect([...ZIWEI_PALACE_NAMES]).toContain('交友');
    expect([...ZIWEI_PALACE_NAMES]).toContain('子女');
    expect([...ZIWEI_PALACE_NAMES]).toContain('父母');
  });

  it('差异清单稳定：两系共有 9 名 + 各 3 名专属（互不混用）', () => {
    const qz = new Set(QIZHENG_PALACES);
    const zw = new Set<string>(ZIWEI_PALACE_NAMES as unknown as string[]);
    const shared = [...qz].filter((n) => zw.has(n)).sort();
    const qzOnly = [...qz].filter((n) => !zw.has(n)).sort();
    const zwOnly = [...zw].filter((n) => !qz.has(n)).sort();
    expect(shared).toEqual(['命宫', '兄弟', '夫妻', '官禄', '福德', '财帛', '疾厄', '迁移', '田宅'].sort());
    expect(qzOnly).toEqual(['奴仆', '男女', '相貌'].sort());
    expect(zwOnly).toEqual(['交友', '子女', '父母'].sort());
  });

  it('七政 UI 使用自家宫名词汇（禁止以紫微口径渲染）', () => {
    const panel = read('src/components/visualizations/QizhengLiunianPanel.tsx');
    expect(panel).toContain('"奴仆"');           // 七政用奴仆
    expect(panel).not.toContain('"交友"');       // 交友为紫微专名，不得用于七政宫位判断
    expect(panel).not.toContain('"相貌"');       // 相貌为七政专名（此处仅用疾厄/奴仆/兄弟判定）
    // 宫名取自引擎（palaceName），不得硬编码另一体系
    const qp = read('src/components/panels/QizhengPanel.tsx');
    expect(qp).toContain('palaceName');
  });

  it('宫序不同（跨系不得互译）：七政第2宫为财帛，紫微第2宫为兄弟', () => {
    expect(QIZHENG_PALACES[1]).toBe('财帛');
    expect(QIZHENG_PALACES[4]).toBe('男女');
    expect(ZIWEI_PALACE_NAMES[1]).toBe('兄弟');
    expect(ZIWEI_PALACE_NAMES[3]).toBe('子女');
    expect(ZIWEI_PALACE_NAMES[11]).toBe('父母');
  });
});
