import { describe, it, expect } from 'vitest';

/**
 * B167（2026-09-03）：铁板 BAKE_TABLE 八刻数表文献对拍锁定（台账 L15「注释矛盾」收口）
 *
 * 背景：台账 2026-08-03 登记引擎内注释矛盾——v47 变更日志称「丑时为公开数据，余为占位值」，
 * 表体却称 12 时辰均来自《铁板神数详细取法》。
 *
 * 对拍实证（探针，fengshui-168.net《铁板神数的考刻》帖，带密码/数序/条文三列）：
 * - 96 格逐格对拍：94 格一致；唯一差异 = 辰时六七刻位序（引擎 9565/7558 vs 文献 7558/9565），已按文献校正；
 * - hkib.blogspot 2015 八刻表帖为孤证且自带 OCR 残误（「5日/3日」、丑七八刻异文），不采；
 * - 丑七八刻与子时同（7086/1008）获文献印证，系原文如此非转录错误；
 * - 变更日志「余为占位值」假声明已从 v47 注释中证伪删除。
 */
describe('铁板 BAKE_TABLE 文献对拍锁定（B167）', () => {
  it('① 96 格总量守卫：12 时辰 × 8 刻，刻数 ∈ 4 位数', async () => {
    const { BAKE_TABLE_FOR_TEST } = await import('../../src/engine/tieban/tieban_engine');
    expect(Object.keys(BAKE_TABLE_FOR_TEST).sort()).toEqual(
      ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'].sort(),
    );
    for (const [zhi, arr] of Object.entries(BAKE_TABLE_FOR_TEST)) {
      expect(arr, `${zhi} 时应有 8 刻`).toHaveLength(8);
      for (const v of arr) {
        expect(v).toBeGreaterThanOrEqual(1000);
        expect(v).toBeLessThanOrEqual(9999);
      }
    }
  });

  it('② 文献逐格锁定：fengshui-168《铁板神数的考刻》96 值全表（含 B167 辰时位序校正）', async () => {
    const { BAKE_TABLE_FOR_TEST } = await import('../../src/engine/tieban/tieban_engine');
    // 探针对拍基准（2026-09-03）：96 格中 94 格与引擎原表一致，辰时六七刻按文献位序校正
    const REFERENCE: Record<string, number[]> = {
      子: [3543, 9583, 7545, 3675, 7565, 1907, 7086, 1008],
      丑: [5365, 4003, 5993, 6374, 6777, 6981, 7086, 1008],
      寅: [6349, 6575, 5303, 4867, 3336, 5004, 3652, 4638],
      卯: [2172, 2375, 3877, 6506, 6758, 3768, 3568, 2508],
      辰: [3798, 7937, 1005, 6707, 7056, 7558, 9565, 3666], // B167：六七刻 7558/9565（原表位序颠倒）
      巳: [4435, 7467, 6186, 1857, 6981, 3076, 2167, 9205],
      午: [3073, 5206, 7060, 5769, 3897, 1107, 1069, 9706],
      未: [6887, 4778, 5367, 5378, 1905, 3006, 1167, 7786],
      申: [3920, 6587, 3786, 4247, 7106, 6387, 3866, 6578],
      酉: [1676, 6705, 7056, 5634, 6797, 3333, 4768, 7777],
      戌: [9667, 1111, 9675, 6006, 9568, 2165, 3000, 5676],
      亥: [2167, 5057, 2305, 4657, 3867, 3930, 6086, 7608],
    };
    for (const [zhi, ref] of Object.entries(REFERENCE)) {
      expect(BAKE_TABLE_FOR_TEST[zhi], `${zhi} 时八刻全表`).toEqual(ref);
    }
  });

  it('③ B167 校正专锁：辰时六刻=7558、七刻=9565（文献位序；数序→条文映射随版本而异，不跨源锁条文文本）', async () => {
    const { BAKE_TABLE_FOR_TEST } = await import('../../src/engine/tieban/tieban_engine');
    expect(BAKE_TABLE_FOR_TEST['辰'][5]).toBe(7558);
    expect(BAKE_TABLE_FOR_TEST['辰'][6]).toBe(9565);
    // 注：考刻帖（详细取法系）9565→「夫大二十七年」，引擎 12000 条文库（陈抑神数秘旨系）
    // 9565→「三载情缘」——两版本数序→条文映射不同属正常，八刻数值表才是对拍核心
  });

  it('④ 丑七八刻与子时相同（文献原样非转录错误）', async () => {
    const { BAKE_TABLE_FOR_TEST } = await import('../../src/engine/tieban/tieban_engine');
    expect(BAKE_TABLE_FOR_TEST['丑'][6]).toBe(BAKE_TABLE_FOR_TEST['子'][6]); // 7086
    expect(BAKE_TABLE_FOR_TEST['丑'][7]).toBe(BAKE_TABLE_FOR_TEST['子'][7]); // 1008
  });
});
