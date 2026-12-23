/**
 * B3437：住宅「流派详批（22 门派合参）」实机证据锁 —— 解除 B3436 受阻
 *
 * B3436 受阻根因（本批坐实）：该区块**双层折叠**
 *   ① 面板层 `renderSection('🎓 流派详批…','schools')`
 *   ② 组件层 `SchoolsDetailSection.expanded`（默认 false；展开才跑 `analyzeYangHouse` 22 派）
 * 只点一次 → 只剩「标题 + 标题」（26 字），看起来像空壳。
 *
 * 实机（点两次 + 9s 重算）：22 派全部出现、均分 59、13 处「凶」/18 处「吉」、pageerror 0。
 */
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = join(__dirname, '../..');
const j = JSON.parse(readFileSync(join(ROOT, 'docs/evidence/_tmp_b3437_schools_detail.json'), 'utf-8'));

describe('B3437 流派详批 22 门派实机', () => {
  it('锁1：探针按双层折叠展开（点 2 次）且给足重算时间', () => {
    const s = readFileSync(join(ROOT, 'scripts/probe_b3437_schools_detail.mjs'), 'utf-8');
    expect(s).toContain('level2Buttons');
    expect(s).toContain('nth(out.steps.level2Buttons - 1)');
    expect(s).toContain('waitForTimeout(9000)');
    expect(s).toContain('启动多维风水推算');
  });

  it('锁2：22 门派全部渲染 + 均分 + 吉凶计数 + 0 pageerror', () => {
    expect(j.ok).toBe(true);
    expect(j.errors).toEqual([]);
    expect(j.steps.level2Buttons).toBe(2);      // 证明双层折叠存在
    expect(j.steps.hasAvg).toBe(true);
    expect(j.steps.schoolsCount).toBe(22);
    expect(j.steps.badCount).toBeGreaterThan(0);
    expect(j.steps.goodCount).toBeGreaterThan(0);
    expect(existsSync(join(ROOT, j.screenshot))).toBe(true);
  });

  it('锁3：门派名单与引擎 schoolName 表一致（22 项）', () => {
    const expected = [
      '八宅派', '玄空飞星', '奇门风水', '河洛风水', '三合派', '翻卦派', '金锁玉关', '形势派',
      '命理风水', '形象派', '形法派', '大三元', '杨公风水', '蒋氏玄空', '正五行', '九星飞泊',
      '廿四山头', '星宿派', '新三合派', '玄空大卦派', '八卦派', '阳宅三要派',
    ];
    expect(j.steps.schools).toEqual(expected);
  });
});
