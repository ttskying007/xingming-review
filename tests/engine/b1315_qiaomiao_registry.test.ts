/**
 * B1315 永久测试：命海卷二「二星喬廟歌」火土喬庙宿位登记
 * 语源：docs/gj/txt/minghai_quanbian_juan2.txt @5358（B1297 落盘）。
 * 体例：B1292 旺度表同款——纯声明表未接线评分（无 TP 例不接行为链）。
 */
import { describe, it, expect } from 'vitest';
import {
  MINGHAI_QIAOMIAO_ENTRIES,
  XINGDU_NU_ENTRIES,
} from '../../src/engine/qizheng/qizheng_miao_table';
import { MINGHAI_DUZHU_TABLE } from '../../src/engine/qizheng/qizheng_duzhu_minghai';

describe('B1315 喬庙宿位登记', () => {
  it('两系全收：昼火四宿/夜土四宿', () => {
    expect(MINGHAI_QIAOMIAO_ENTRIES).toHaveLength(2);
    const fire = MINGHAI_QIAOMIAO_ENTRIES[0];
    const earth = MINGHAI_QIAOMIAO_ENTRIES[1];
    expect(fire.mansions).toEqual(['参', '轸', '箕', '壁']);
    expect(fire.branches).toEqual(['申', '巳', '寅', '亥']);
    expect(earth.mansions).toEqual(['角', '斗', '井', '奎']);
    expect(earth.branches).toEqual(['辰', '丑', '未', '戌']);
  });

  it('宫支映射与 B1310 度主表逐宿一致（单源互证）', () => {
    for (const e of MINGHAI_QIAOMIAO_ENTRIES) {
      e.mansions.forEach((m, i) => {
        const du = MINGHAI_DUZHU_TABLE.find((x) => x.mansion === m);
        expect(du, `${m} 宿应在度主表`).toBeDefined();
        expect(du!.branch, `${m} 宫支两表一致`).toBe(e.branches[i]);
      });
    }
  });

  it('锚句照录：晝火參軫箕壁/夜土角斗井奎/晦滯乃䟱通', () => {
    const all = MINGHAI_QIAOMIAO_ENTRIES.map((e) => e.quote + e.note).join('|');
    expect(all).toContain('晝火參、軫及箕、壁');
    expect(all).toContain('夜土角、斗及井、奎');
    expect(all).toContain('晦滞乃䟱通');
  });

  it('纯声明未接线（红线 3/4）：无 check/hit 字段，不混入怒宫表', () => {
    for (const e of MINGHAI_QIAOMIAO_ENTRIES) {
      expect('check' in e).toBe(false);
      expect('hit' in e).toBe(false);
    }
    // 喬庙四宿不得污染 XINGDU_NU 怒宫表语义
    for (const nu of XINGDU_NU_ENTRIES) {
      expect(['参', '轸', '箕', '壁', '角', '斗', '井', '奎']).not.toContain(nu.palace);
    }
  });
});
