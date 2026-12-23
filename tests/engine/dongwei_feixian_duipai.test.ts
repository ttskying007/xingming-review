/**
 * B158 洞微飞限详説对拍测试
 * 语料：docs/gj/txt/xingxue_dacheng.txt【洞微飞限歌/详説】（~1206-1214 行）
 * 模块：src/engine/qizheng/dongwei_feixian.ts
 * 对拍面：
 *  1. 全表结构自洽：年龄 1-100 连续无缝、无重叠；
 *  2. 组段小计与原文「共X年」一致，段序一致；
 *  3. 飞宫拓扑 = 本宫 + 对冲 + 三合两宫（飞限歌「一二本限里 三四对照冲 三合五六载」），
 *     按十二宫轮位模型验证；
 *  4. 半岁段照录（82.5/91.5）；96 岁存疑照录；
 *  5. 与百六限分宫年数（引擎 LIMIT_SPANS 同数值）独立口径对照登记；
 *  6. 查询函数边界。
 * 诚实化：方向诀（阳逆阴顺）原文未演示起法，不实装不臆测——本表按详説序列为准。
 */
import { describe, it, expect } from 'vitest';
import {
  FEIXIAN_SEGMENTS,
  FEIXIAN_GROUP_TOTALS,
  FEIXIAN_GROUP_ORDER,
  FEIXIAN_PALACE_MAP,
  getFeixianAtAge,
  getFeixianYearDetail,
} from '../../src/engine/qizheng/dongwei_feixian';

// 十二宫轮位序（星命通例：安命起命宫，依次财帛/兄弟/田宅/男女/奴仆/夫妻/
// 疾厄/迁移/官禄/福德/相貌）——飞宫拓扑按此环验 ±4/±8 三合、±6 对冲
const WHEEL = ['命宫', '财帛', '兄弟', '田宅', '男女', '奴仆', '夫妻', '疾厄', '迁移', '官禄', '福德', '相貌'];

/** 按引擎宫名取轮位序号（0-11） */
function wheelIdx(enginePalace: string): number {
  return WHEEL.indexOf(enginePalace);
}

describe('全表结构自洽', () => {
  it('年龄 1-100 连续无缝无重叠（整岁槽 +1，半岁槽 +0.5）', () => {
    expect(FEIXIAN_SEGMENTS[0]!.startAge).toBe(1);
    expect(FEIXIAN_SEGMENTS[FEIXIAN_SEGMENTS.length - 1]!.endAge).toBe(100);
    for (let i = 1; i < FEIXIAN_SEGMENTS.length; i++) {
      const prev = FEIXIAN_SEGMENTS[i - 1]!;
      const cur = FEIXIAN_SEGMENTS[i]!;
      expect(cur.startAge, `段 ${i} 起岁衔接`).toBe(Math.floor(prev.endAge) + 1);
    }
  });

  it('半岁段照录：82-82.5 财帛、91-91.5 疾厄', () => {
    const s82 = FEIXIAN_SEGMENTS.find((s) => s.startAge === 82)!;
    expect(s82.endAge).toBe(82.5);
    expect(s82.palace).toBe('财帛');
    expect(s82.note).toContain('半年');
    const s91 = FEIXIAN_SEGMENTS.find((s) => s.startAge === 91)!;
    expect(s91.endAge).toBe(91.5);
    expect(s91.palace).toBe('疾厄');
  });
});

describe('组段小计与段序（原文「共X年」）', () => {
  // 跨度口径：整岁槽各计 1 年；半岁槽（endAge 带 .5）计 0.5 年
  const segSpan = (s: { startAge: number; endAge: number }): number =>
    Math.floor(s.endAge) - s.startAge + (s.endAge % 1 === 0 ? 1 : s.endAge % 1);

  it('每组实际跨度与原文小计一致', () => {
    const groupSpans: Record<string, number> = {};
    for (const s of FEIXIAN_SEGMENTS) {
      groupSpans[s.group] = (groupSpans[s.group] ?? 0) + segSpan(s);
    }
    for (const [group, total] of Object.entries(FEIXIAN_GROUP_TOTALS)) {
      expect(groupSpans[group], `${group} 段跨度`).toBeCloseTo(total, 5);
    }
  });

  it('总跨度 99 岁；与百六限 100.5 的差异如实登记（不调和）', () => {
    const total = Object.values(FEIXIAN_GROUP_TOTALS).reduce((a, b) => a + b, 0);
    expect(total).toBe(99);
    // 百六限：男女 4.5/财帛 5（合计 100.5）；飞限详説：男女 4/财帛 4（合计 99）
    // 两属同源异传，各自忠实转录，不调和（模块头注释已登记）
    expect(FEIXIAN_GROUP_TOTALS['男女']).toBe(4);
    expect(FEIXIAN_GROUP_TOTALS['财帛']).toBe(4);
    expect(FEIXIAN_GROUP_TOTALS['奴仆']).toBe(4.5);   // 奴仆两表同为 4.5
    expect(FEIXIAN_GROUP_TOTALS['相貌']).toBe(10);
    expect(FEIXIAN_GROUP_TOTALS['官禄']).toBe(15);
  });

  it('段序 = 原文十二段顺序', () => {
    const seen: string[] = [];
    for (const s of FEIXIAN_SEGMENTS) {
      if (!seen.includes(s.group)) seen.push(s.group);
    }
    expect(seen).toEqual(FEIXIAN_GROUP_ORDER);
  });

  it('宫名映射完备（原文古名→引擎宫名，12 宫齐全）', () => {
    expect(Object.keys(FEIXIAN_PALACE_MAP)).toHaveLength(12);
    expect(FEIXIAN_PALACE_MAP['妻妾']).toBe('夫妻');
    expect(FEIXIAN_PALACE_MAP['游行']).toBe('迁移');
    expect(FEIXIAN_PALACE_MAP['相貌']).toBe('相貌');
  });
});

describe('飞宫拓扑对拍（飞限歌）', () => {
  it('每组所飞宫位 ∈ 本宫+对冲+三合（轮位 ±4/±8 三合、±6 对冲、0 本宫）——全表 100% 自洽', () => {
    for (const group of FEIXIAN_GROUP_ORDER) {
      const segs = FEIXIAN_SEGMENTS.filter((s) => s.group === group);
      const gIdx = wheelIdx(FEIXIAN_PALACE_MAP[group]!);
      for (const s of segs) {
        const pIdx = wheelIdx(s.enginePalace);
        const diff = (pIdx - gIdx + 12) % 12;
        expect([0, 6, 4, 8], `${group}段飞${s.palace} 轮位差=${diff}`).toContain(diff);
      }
    }
  });

  it('命宫段飞宫 = 命/妻妾/男女/游行；相貌段 = 相貌/奴仆/田宅/疾厄', () => {
    const mingPalaces = new Set(FEIXIAN_SEGMENTS.filter((s) => s.group === '命宫').map((s) => s.palace));
    expect([...mingPalaces].sort()).toEqual(['命宫', '妻妾', '游行', '男女'].sort());
    const maoPalaces = new Set(FEIXIAN_SEGMENTS.filter((s) => s.group === '相貌').map((s) => s.palace));
    expect([...maoPalaces].sort()).toEqual(['相貌', '奴仆', '田宅', '疾厄'].sort());
  });

  it('96 岁「福德」拓扑确证：轮位差 8 = 兄弟段三合位，原文自洽非抄讹', () => {
    const s96 = getFeixianAtAge(96)!;
    expect(s96.flag).toBeUndefined(); // 对拍确证后撤销存疑标记
    expect(s96.palace).toBe('福德');
    const gIdx = wheelIdx('兄弟');
    const pIdx = wheelIdx('福德');
    expect((pIdx - gIdx + 12) % 12).toBe(8); // 恰为三合位
  });
});

describe('查询函数', () => {
  it('关键岁位抽查（原文逐段锚点）', () => {
    expect(getFeixianAtAge(1)?.palace).toBe('命宫');
    expect(getFeixianAtAge(3)?.palace).toBe('妻妾');
    expect(getFeixianAtAge(15)?.palace).toBe('妻妾');   // 命宫段末
    expect(getFeixianAtAge(16)?.palace).toBe('相貌');   // 相貌段起
    expect(getFeixianAtAge(37)?.palace).toBe('官禄');   // 官禄段起
    expect(getFeixianAtAge(52)?.palace).toBe('游行');   // 游行段起
    expect(getFeixianAtAge(66)?.palace).toBe('疾厄');   // 疾厄段末
    expect(getFeixianAtAge(82)?.palace).toBe('财帛');   // 半岁段
    expect(getFeixianAtAge(100)?.palace).toBe('疾厄');  // 财帛段末（99-100 疾厄）
  });

  it('越界与半岁段内小数岁', () => {
    expect(getFeixianAtAge(0)).toBeNull();
    expect(getFeixianAtAge(101)).toBeNull();
    expect(getFeixianAtAge(NaN)).toBeNull();
    expect(getFeixianAtAge(82.3)?.palace).toBe('财帛'); // 半岁段内
    expect(getFeixianAtAge(82.6)).toBeNull();           // 半岁之后时刻原文未给归属，诚实无定义
  });

  it('带引证查询（getFeixianYearDetail）', () => {
    const d = getFeixianYearDetail(70)!;
    expect(d.feixianPalace).toBe('命宫');
    expect(d.palaceName).toBe('命宫');
    expect(d.group).toBe('妻妾');
    expect(d.source).toContain('星学大成');
    expect(d.source).toContain('洞微飞限详説');
    expect(getFeixianYearDetail(150)).toBeNull();
  });
});
