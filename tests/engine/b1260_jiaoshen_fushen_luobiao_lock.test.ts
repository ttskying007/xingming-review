/**
 * B1260 — na 全量反扫第三轮（四部在仓权威 × 剩余 127 条 na）落表锁
 *
 * 语料：sanming_tonghui / wuxing_jingji / yuanhai_ziping / xingxue_dacheng 全量名称反扫，24 项命中。
 * 裁定：
 *  - **n033 交神 → custom:jiaoshenri 落表**：《五行精纪》【释六十甲子吉凶例】日例表（金书命诀系，
 *    与进神/退神同表同源）：丙子（聋哑、交神、飞刃）/辛丑（破禄马、交神）/丙午（喜神、羊刃，交神）/
 *    辛酉（建禄、交神、九丑、八专）。口径：「不犯交退伏神支干相合者，定须官高清职，若无德更值
 *    空亡交退伏神五行无气至老不贵」——勘正 B991「无关语境」旧裁定（B1259 大败误判同式教训）。
 *  - **n034 伏神 → custom:fushen 落表**：同表伏神日戊辰（库、捧祚、伏神、平头）/癸酉（伏神、破字）/
 *    戊寅（伏神、捧杖）/癸未（伏神、飞刃、破字）/戊子（伏神、短夭、九丑）/戊午（伏神、羊刃、九丑）。
 *  - **n023/n036 大败补第三源**：精纪日例表大败 11 日（壬申庚辰辛巳己丑丙申丁酉甲辰乙巳戊戌己亥癸亥），
 *    与子平十无禄重叠 9 日——异表登记不并表。
 *  - **x064 耗星维持 na**：星学大成 17 处皆「天耗星」＝七政变曜十曜系（禄暗福耗荫贵刑印囚权，
 *    qizheng_bianyao 已实装变曜），跨系同名非八字神煞。
 *  - **x069 八座维持 na**：三命通会 13 处皆官贵格术语（「禄马同乡不三台而八座」「八座钧衡之任」），非起例。
 *  - **x085 天火维持 na**：通会「升天火气」＝五运六气语；c* 关煞受「多不验故不录」封档跳过。
 *  快照：na 127→125、alias 6 不变、total 358 不变。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { SHENSHA_LIB } from '../../src/engine/bazi/shensha_lib.ts';
import { calcShensha } from '../../src/engine/bazi/shensha_calc.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

const mkInput = (dayGz: string) => ({
  yearGan: '甲', yearZhi: '子', monthGan: '丙', monthZhi: '子',
  dayGan: dayGz[0], dayZhi: dayGz[1], hourGan: '甲', hourZhi: '子',
} as never);

const dayHits = (dayGz: string) =>
  calcShensha(mkInput(dayGz)).filter((r) => r.trigger.includes('日柱')).map((r) => r.id);

describe('B1260 交神/伏神落表（精纪金书命诀系日例）', () => {
  it('n033 交神＝custom:jiaoshenri（键避让 B764 绞神），四日表且仅日柱触发', () => {
    const d = SHENSHA_LIB.find((e) => e.id === 'n033')!;
    expect(d.method).toBe('custom:jiaoshenri');
    expect(d.base).toBe('日柱');
    expect(d.score).toBe(-1);
    for (const gz of ['丙子', '辛丑', '丙午', '辛酉']) {
      expect(dayHits(gz)).toContain('n033');
    }
    expect(dayHits('甲子')).not.toContain('n033');
  });

  it('n034 伏神＝custom:fushen，六日表', () => {
    const d = SHENSHA_LIB.find((e) => e.id === 'n034')!;
    expect(d.method).toBe('custom:fushen');
    expect(d.base).toBe('日柱');
    expect(d.score).toBe(-1);
    for (const gz of ['戊辰', '癸酉', '戊寅', '癸未', '戊子', '戊午']) {
      expect(dayHits(gz)).toContain('n034');
    }
    expect(dayHits('庚辰')).not.toContain('n034');
  });

  it('语证锚：精纪日例表原文与减贵口径入 lib/calc 注释', () => {
    const lib = read('src/engine/bazi/shensha_lib.ts');
    expect(lib).toContain('释六十甲子吉凶例');
    expect(lib).toContain('金书命诀');
    expect(lib).toContain('至老不贵');
    const calc = read('src/engine/bazi/shensha_calc.ts');
    expect(calc).toContain('JIAOSHEN_DAYS');
    expect(calc).toContain('FUSHEN_DAYS');
    expect(calc).toContain('一生沉滞');
  });

  it('大败第三源：精纪异表登记（11 日口径，不并表）', () => {
    const lib = read('src/engine/bazi/shensha_lib.ts');
    expect(lib).toContain('B1260 第三源');
    expect(lib).toContain('异表登记不并表');
  });

  it('两项体系错位登记维持 na：x064 耗星（变曜系）/x069 八座（官贵术语）；x085 天火经 B1261 协纪义例勘正落表', () => {
    expect(SHENSHA_LIB.find((e) => e.id === 'x064')!.method).toBe('na');
    expect(SHENSHA_LIB.find((e) => e.id === 'x069')!.method).toBe('na');
    expect(SHENSHA_LIB.find((e) => e.id === 'x085')!.method).toBe('custom:tianhuo');
  });

  it('快照：total 375 / na 101 / alias 7 / 可算 268（B2454 362 + … + B3023 ×3）', () => {
    expect(SHENSHA_LIB.length).toBe(376); // …+ B3020 天喜神 + B3023 ×3 = 375
    expect(SHENSHA_LIB.filter((e) => e.method === 'na').length).toBe(101);
    expect(SHENSHA_LIB.filter((e) => e.method.startsWith('alias:')).length).toBe(7); // 6 + B3013 寡鹄=孤鸾别名
    expect(SHENSHA_LIB.filter((e) => e.method !== 'na' && !e.method.startsWith('alias:')).length).toBe(268); // 264 + B3023 ×3（非别名非na）
  });

  it('calc 头注计数同步（B1364 同步：na=101 / 259 条）', () => {
    const s = read('src/engine/bazi/shensha_calc.ts');
    expect(s).toContain('na=101 歌诀待补');
    expect(s).toContain('实际可算（非 na）=268 条');
  });
});
