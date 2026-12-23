import { describe, expect, it } from 'vitest';
import { calculateShaozi } from '../../src/engine/shaozi/shaozi_engine';

// ═══════════════════════════════════════════════════════════
// Task 5.3：邵子六亲生肖匹配修复
// 根因：findClauseByZodiacInRange 仅按"区间+生肖"匹配，不校验条文
// 主题是否与目标亲属一致；区间无匹配时回退全库搜生肖，返回
// "母命屬鼠父屬馬"等张冠李戴或完全离题的条文。
// 期望：已知六亲生肖时，命中条文必须同时含目标亲属主题词与生肖；
// 无主题匹配时回退传统算法（ID 落回目标六亲区间）。
// ═══════════════════════════════════════════════════════════

const BASE_BIRTH = {
  yearGan: '甲', yearZhi: '子',
  monthGan: '丙', monthZhi: '寅',
  dayGan: '丁', dayZhi: '酉',
  hourGan: '丙', hourZhi: '午',
  birthHour: 12, birthMinute: 30,
  birthYear: 1984,
};

const FATHER_TOPIC = ['父', '椿'];
const MOTHER_TOPIC = ['母', '慈母'];
const CHILDREN_TOPIC = ['子息', '兒郎', '子宮', '子嗣', '丹桂', '麟兒', '長子', '長郎'];
const hasAny = (clause: string, keys: string[]): boolean => keys.some((k) => clause.includes(k));

describe('邵子六亲生肖匹配修复（Task 5.3）', () => {
  it('fatherZodiac="马"：父条文应含父主题词且含"马"（专属句式优先）', () => {
    const result = calculateShaozi({
      ...BASE_BIRTH,
      knownKinship: { fatherZodiac: '马' },
    });
    const father = result.clauses.find((c) => c.subcategory === '父');
    expect(father).toBeDefined();
    expect(father!.clause).toContain('马');
    expect(hasAny(father!.clause, FATHER_TOPIC)).toBe(true);
  });

  it('fatherZodiac="鼠"：应命中描述父属鼠的条文，且不得返回母侧误匹配', () => {
    const result = calculateShaozi({
      ...BASE_BIRTH,
      knownKinship: { fatherZodiac: '鼠' },
    });
    // 内容校验：存在一条 含父主题词+含鼠 且非母侧专属句式的条文
    // Phase D1 收敛后内容命中条可能为主断或 extraClause 备选（每域仅 1 主断）
    const allWithExtra = [
      ...result.clauses,
      ...result.clauses.filter((c) => c.extraClause).map((c) => c.extraClause!),
    ];
    const father = allWithExtra.find((c) =>
      hasAny(c.clause, FATHER_TOPIC) && c.clause.includes('鼠') &&
      !/母命屬鼠|慈母屬鼠|母相屬鼠|母親屬鼠/.test(c.clause),
    );
    expect(father).toBeDefined();
    expect(father!.clause).toContain('鼠');
    expect(hasAny(father!.clause, FATHER_TOPIC)).toBe(true);
    expect(father!.clause).not.toMatch(/母命屬鼠|慈母屬鼠|母相屬鼠|母親屬鼠/);
    // 六亲父域仍应有一条保底条文（subcategory 归属正确，UI 父栏不空）
    const fatherDomain = result.clauses.find((c) => c.subcategory === '父');
    expect(fatherDomain).toBeDefined();
  });

  it('childrenZodiac="鼠"：应命中描述子息属鼠的条文（全库阶段不返回离题条文）', () => {
    const result = calculateShaozi({
      ...BASE_BIRTH,
      knownKinship: { childrenZodiac: '鼠' },
    });
    // 内容校验（Phase D1：主断或备选可达）
    const allWithExtra2 = [
      ...result.clauses,
      ...result.clauses.filter((c) => c.extraClause).map((c) => c.extraClause!),
    ];
    const children = allWithExtra2.find((c) =>
      hasAny(c.clause, CHILDREN_TOPIC) && c.clause.includes('鼠') &&
      !/母命屬鼠|母屬鼠/.test(c.clause),
    );
    expect(children).toBeDefined();
    expect(children!.clause).toContain('鼠');
    expect(hasAny(children!.clause, CHILDREN_TOPIC)).toBe(true);
    // 子域保底条文仍在（subcategory 归属正确）
    const childrenDomain = result.clauses.find((c) => c.subcategory === '子');
    expect(childrenDomain).toBeDefined();
  });

  it('friendZodiac="鼠"：无朋友主题条文时应回退传统算法（与无 knownKinship 基线一致，ID 落回 friend 区间 5463-5718）', () => {
    const result = calculateShaozi({
      ...BASE_BIRTH,
      knownKinship: { friendZodiac: '鼠' },
    });
    const friend = result.clauses.find((c) => c.subcategory === '朋友');
    expect(friend).toBeDefined();
    // 与无 knownKinship 基线逐字段对比：确证走回退路径而非全库主题命中
    const baseline = calculateShaozi(BASE_BIRTH);
    const baseFriend = baseline.clauses.find((c) => c.subcategory === '朋友');
    expect(baseFriend).toBeDefined();
    expect(friend!.id).toBe(baseFriend!.id);
    expect(friend!.clause).toBe(baseFriend!.clause);
    // 保留原 ID 区间断言（叠加），确保既有意图不丢失
    expect(friend!.id).toBeGreaterThanOrEqual(5463);
    expect(friend!.id).toBeLessThanOrEqual(5718);
  });

  it('无 knownKinship：六亲六域条文仍齐全且 ID 落回各自区间（回归）', () => {
    const result = calculateShaozi(BASE_BIRTH);
    const ranges: Record<string, [number, number]> = {
      父: [4183, 4438], 母: [4439, 4694], 妻: [4695, 4950],
      子: [4951, 5206], 兄弟: [5207, 5462], 朋友: [5463, 5718],
    };
    for (const [sub, [minId, maxId]] of Object.entries(ranges)) {
      const clause = result.clauses.find((c) => c.subcategory === sub);
      expect(clause, `域 ${sub} 应有条文`).toBeDefined();
      expect(clause!.id).toBeGreaterThanOrEqual(minId);
      expect(clause!.id).toBeLessThanOrEqual(maxId);
    }
  });
});
