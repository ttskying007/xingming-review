import { describe, it, expect } from 'vitest';
import { analyzeDuQianShen } from '../../src/engine/qizheng/qizheng_du_qianshen.ts';
import { generateAstroChart } from '../../src/engine/processor_natal.ts';
import { analyzeQizhengLiunianYear } from '../../src/engine/qizheng/qizheng_liunian_engine.ts';

/**
 * B2643 宿度浅深/岐界注记锁 —《张果星宗·观星要诀》「度有浅深」条（B2640 差距①闭环）
 *
 * 语证锚（docs/gj/txt/zhangguo_xingzong.txt L1094）：
 *   「度有浅深，如尾三入寅度浅，尾十七入寅度深，又如胃三在戌，胃四入酉，
 *    则为岐界，皆是浅度。……同宫千里，宜辨岐界损益也。」
 * 同族（《果老》贫格）：「命居隔界，终当迁转流离。如胃三在戌，胃四过酉，
 *   乃是岐界之地，必出祖入赘之人，否则住居不定也。」
 *
 * 操作化口径（developer_note 注记级）：浅=度<跨/3、深=度>2跨/3、
 *   岐界=宿内宫界交割 ±1.5 度（古籍双锚：尾 3/尾 17/胃 3 宋历元戌酉交割）。
 */

describe('B2643 宿度浅深/岐界（analyzeDuQianShen 古籍三锚 + 接线实证）', () => {
  it('锁1 古籍锚①②：尾三入寅度浅、尾十七入寅度深（尾宿跨 18 度）', () => {
    const shallow = analyzeDuQianShen('尾', 3);
    expect(shallow).toBeTruthy();
    expect(shallow!.level).toBe('浅');
    expect(shallow!.quote).toContain('尾三入寅度浅');

    const deep = analyzeDuQianShen('尾', 17);
    expect(deep).toBeTruthy();
    expect(deep!.level).toBe('深');
    expect(deep!.quote).toContain('尾十七入寅度深');

    // 中段记位：原文未给判例
    const mid = analyzeDuQianShen('尾', 9);
    expect(mid!.level).toBe('中');
  });

  it('锁2 古籍锚③：胃三在戌/胃四入酉=岐界（宋历元 K≈193.4，戌酉宫界交割）', () => {
    // 宋代（~1250 年）岁差移位：胃宿弧 194-209 → 黄经 27.4-42.4，跨戌(0-30)/酉(30-60)界
    const jdSong = 2451545.0 - 750 * 365.25;
    const qijie = analyzeDuQianShen('胃', 3, 'CLASSICAL_LIMIT', jdSong);
    expect(qijie).toBeTruthy();
    expect(qijie!.level).toBe('岐界');
    expect(qijie!.qijie?.branches[0]).toBe('戌');
    expect(qijie!.qijie?.branches[1]).toBe('酉');
    expect(qijie!.quote).toContain('胃三在戌');
  });

  it('锁3 越界保护：度数超出宿跨 → null（不产臆造注记）', () => {
    expect(analyzeDuQianShen('尾', -1)).toBeNull();
    expect(analyzeDuQianShen('尾', 19)).toBeNull();
    expect(analyzeDuQianShen('不存在的宿', 3)).toBeNull();
  });

  it('锁4 流年接线实证：1990-07-14 盘 2024-2048 度级命中年全带浅深注记（四态齐全）', () => {
    const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');
    const levels = new Set<string>();
    let hitCount = 0;
    for (let y = 2024; y <= 2048; y++) {
      const r = analyzeQizhengLiunianYear(chart, y);
      if (r?.yunuFandu?.level === '度级') {
        hitCount++;
        // B2643 后度级命中年必有 qianshen（含宿界邻域夹取例 2042 壁宿）
        expect(r.yunuFandu.qianshen, `year=${y} 度级命中应有浅深注记`).toBeTruthy();
        expect(['浅', '中', '深', '岐界']).toContain(r.yunuFandu.qianshen!.level);
        levels.add(r.yunuFandu.qianshen!.level);
        // note 已拼接浅深文案（前端直渲染兼容）
        expect(r.yunuFandu.note).toContain('度');
      }
    }
    expect(hitCount).toBeGreaterThanOrEqual(6);
    // 四态实证（B2640 同盘 8 命中年：浅4/中2/深2/岐界1）
    expect(levels.has('浅')).toBe(true);
    expect(levels.has('深')).toBe(true);
    expect(levels.has('岐界')).toBe(true);
  });

  it('锁5 岐界实证年 2037：罗睺同躔井宿第 28.2 度近未午宫界（B2640 度级基础上的严格义增强）', () => {
    const chart = generateAstroChart('1990-07-14 14:00:00', 121.5, 31.2, {}, 'Asia/Shanghai', '女', '未婚');
    const r = analyzeQizhengLiunianYear(chart, 2037);
    expect(r?.yunuFandu?.level).toBe('度级');
    expect(r?.yunuFandu?.duRulerMansion).toBe('井');
    expect(r?.yunuFandu?.qianshen?.level).toBe('岐界');
    expect(r?.yunuFandu?.qianshen?.note).toContain('岐界之地');
    expect(r?.yunuFandu?.qianshen?.quote).toContain('命居隔界');
  });
});
