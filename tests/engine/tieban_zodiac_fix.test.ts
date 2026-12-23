import { describe, expect, it } from 'vitest';
import { calculateTieban } from '../../src/engine/tieban/tieban_engine';

// ═══════════════════════════════════════════════════════════
// Task 5.1：铁板子女属相全量 12 生肖修复
// 根因：tieban_engine.ts 中 childrenZodiacSet/siblingZodiacSet
// 加入 ALL_ZODIACS 全量覆盖，导致用户已知六亲属相时仍输出
// 全部 12 生肖的无关条文。
// 期望：knownKinship.childrenZodiac 已知时，children 域条文
// 仅含该生肖（用户输入为最高权威，confidence 0.9）。
// ═══════════════════════════════════════════════════════════

const ALL_12_ZODIACS = ['鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪'];

describe('铁板子女/兄弟属相条文修复（Task 5.1）', () => {
  /** 六亲生肖专项条文（50001-50204）——命定条文（2200-2599/2600-2999 古文区）由数理公式定位，不含生肖文字，不在断言范围 */
  const isZodiacSpecial = (c: { id: number }) => c.id >= 50001 && c.id <= 50204;

  it('给定 knownKinship.childrenZodiac="虎"，children 域生肖专项条文应全部含"虎"且不含其他 11 生肖', () => {
    const result = calculateTieban({
      yearGan: '甲', yearZhi: '子',
      monthGan: '丙', monthZhi: '寅',
      dayGan: '丁', dayZhi: '酉',
      hourGan: '丙', hourZhi: '午',
      knownKinship: { childrenZodiac: '虎' },
    });

    const zodiacClauses = result.clauses.filter(c => c.domain === 'children' && isZodiacSpecial(c));
    expect(zodiacClauses.length).toBeGreaterThan(0);
    for (const c of zodiacClauses) {
      // 条文输出时已 zodiacTradToSimp 统一简体
      expect(c.clause).toContain('虎');
      for (const other of ALL_12_ZODIACS.filter(z => z !== '虎')) {
        expect(c.clause).not.toContain(other);
      }
      // 用户输入为最高权威，confidence 应从旧 0.5 提升
      expect(c.confidence).toBeGreaterThanOrEqual(0.8);
    }
    // 专项条文覆盖的生肖集合应恰好为 {'虎'}（防止未来重新引入全量覆盖）
    const covered = new Set<string>();
    for (const c of zodiacClauses) {
      for (const z of ALL_12_ZODIACS) if (c.clause.includes(z)) covered.add(z);
    }
    expect([...covered].sort()).toEqual(['虎']);
  });

  it('给定 knownKinship.siblingZodiac="马"，sibling 域生肖专项条文应全部含"马"且不含其他 11 生肖', () => {
    const result = calculateTieban({
      yearGan: '庚', yearZhi: '午',
      monthGan: '甲', monthZhi: '申',
      dayGan: '壬', dayZhi: '辰',
      hourGan: '乙', hourZhi: '巳',
      knownKinship: { siblingZodiac: '马' },
    });

    const zodiacClauses = result.clauses.filter(c => c.domain === 'sibling' && isZodiacSpecial(c));
    expect(zodiacClauses.length).toBeGreaterThan(0);
    for (const c of zodiacClauses) {
      expect(c.clause).toContain('马');
      for (const other of ALL_12_ZODIACS.filter(z => z !== '马')) {
        expect(c.clause).not.toContain(other);
      }
      expect(c.confidence).toBeGreaterThanOrEqual(0.8);
    }
    // 专项条文覆盖的生肖集合应恰好为 {'马'}（防止未来重新引入全量覆盖）
    const covered = new Set<string>();
    for (const c of zodiacClauses) {
      for (const z of ALL_12_ZODIACS) if (c.clause.includes(z)) covered.add(z);
    }
    expect([...covered].sort()).toEqual(['马']);
  });

  it('无 knownKinship 时 children/sibling 域仍应有条文（回退推断路径不破坏）', () => {
    const result = calculateTieban({
      yearGan: '甲', yearZhi: '子',
      monthGan: '丙', monthZhi: '寅',
      dayGan: '丁', dayZhi: '酉',
      hourGan: '丙', hourZhi: '午',
    });

    const childrenClauses = result.clauses.filter(c => c.domain === 'children');
    const siblingClauses = result.clauses.filter(c => c.domain === 'sibling');
    // 回退路径：推断 top-3 + 四柱相关（不再全 12 生肖覆盖）
    expect(childrenClauses.length).toBeGreaterThan(0);
    expect(siblingClauses.length).toBeGreaterThan(0);
  });
});
