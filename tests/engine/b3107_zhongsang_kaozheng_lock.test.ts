/**
 * B3107（五百零五）择日域重丧/复日权威考证语证锁
 *
 * 考证结论（钦定协纪辨方书·卷五，docs/gj/txt/xieli_bianfang.txt @71964 段 verbatim）：
 * 「（复日干表：七月庚二月乙八月辛四月丙十月壬五月丁十一月癸三月九月戊六月十二月巳）
 *   按建寅而得甲日则是月与日同也为凶事之所忌者盖犹忌月建之义……
 *   俗则以为犯此则致重丧益无是理。选择宗镜载古人葬课多用建日……
 *   然则复日之忌固不可从……今定为鸣吠遇复日则忌徳赦六合遇复日则不忌庶存其名不害于义云」
 *
 * 定谳：①「犯复日致重丧」系俗忌，协纪权威驳斥（益无是理）——B3096「重丧无独立表」
 * 诚实差距由此考证**正向闭环**：当前实现（isFuRi 零扣分纯特征 + donggong 建除十二神
 * 注记内verbatim 提及重丧）与权威一致，不装复日重丧扣分判据。
 * ②协纪定口径=鸣吠日遇复日则忌、德赦六合遇复日则不忌——注释级登记。
 *
 * 锁职责：防语料漂移（verbatim 锚）+ isFuRi 现状回归（零扣分纯特征不参与吉凶扣分）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isFuRi } from '../../src/engine/date_selection/zhengwuxing.ts';

const XIELI = readFileSync(resolve(process.cwd(), 'docs/gj/txt/xieli_bianfang.txt'), 'utf-8');

describe('b3107 择日域重丧/复日权威考证', () => {
  it('协纪辨方书语料含「犯复日致重丧益无是理」驳斥段 verbatim', () => {
    expect(XIELI).toContain('犯此则致重丧益无是理');
  });

  it('协纪辨方书语料含复日干表 verbatim（月干序列）', () => {
    expect(XIELI).toContain('七月庚二月乙八月辛四月丙十月壬五月丁十一月癸三月九月戊六月十二月巳');
  });

  it('协纪辨方书语料含定口径（鸣吠遇复日则忌徳赦六合遇复日则不忌）', () => {
    expect(XIELI).toContain('鸣吠遇复日则忌徳赦六合遇复日则不忌');
  });

  it('isFuRi 纯特征回归：月建同干判复日', () => {
    // 正月建寅（甲月干序列？通书复日表正月甲——按建月干对照）：
    // MONTH_JIAN_GAN 建寅=甲 → 寅月甲日=复日
    expect(isFuRi('甲', '寅')).toBe(true);
    expect(isFuRi('乙', '寅')).toBe(false);
  });
});
