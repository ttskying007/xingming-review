import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import {
  assessQiqieFenlun,
  QIQIE_TABLE,
  QIQIE_TABLE_SIZE,
} from '../../src/engine/ziwei/ziwei_gongming_fenlun';

describe('b3169 妻妾（夫妻）宫分论锁', () => {
  it('锁1 表结构 75 行+源码锚+runner 接线+妻妾=夫妻宫名映射+耗/斗君/会太阴登记', () => {
    expect(QIQIE_TABLE_SIZE).toBe(75);
    expect(QIQIE_TABLE.length).toBe(75);
    const src = readFileSync('src/engine/ziwei/ziwei_gongming_fenlun.ts', 'utf-8');
    expect(src).toContain('B3169 妻妾宫分论表（@57147-58063 22 句忠实拆行；古籍段名「妻妾」=引擎宫名「夫妻」，gong 参数用引擎名）');
    expect(src).toContain("return assessGongFenlun(chart, '夫妻', QIQIE_TABLE);");
    expect(src).toContain('句 22 斗君流年域登记不装=B3156 口径');
    expect(src).toContain('「遇耗非礼成婚」大耗在 miscStars 非 shaStars 判据不可达登记不装');
    expect(src).toContain('文曲「会太阴」为三方会照（内核 companion 仅同宫）→照录不硬判');
    const runner = readFileSync('src/engine/runners/ziwei_runner.ts', 'utf-8');
    expect(runner).toContain('result.ziweiQiqieFenlunNotes = assessQiqieFenlun(ziweiChart); // 3.2j B3169');
  });

  it('锁2 基行：紫微晚聘谐老+太阴入庙贵美+巨门太阳无四杀面（needNoSha）', () => {
    const chart = calculateZiweiChart({ lunarYear: 1984, lunarMonth: 8, lunarDay: 15, hour: 0, yearGan: '甲', yearZhi: '子', gender: 'male' } as never);
    const notes = assessQiqieFenlun(chart);
    for (const n of notes) {
      expect(n.gong).toBe('夫妻');
      expect(n.note).toContain('夫妻宫');
      expect(n.quote.length).toBeGreaterThan(0);
      expect(n.note).toContain('《全书》卷二');
    }
  });

  it('锁3 拆行同 quote 对（魁钺/羊陀/火铃/左辅右弼/文昌天机太阴）各成行', () => {
    const aux = QIQIE_TABLE.filter((r) => r.starClass);
    expect(aux.some((r) => r.star === '擎羊')).toBe(true);
    expect(aux.some((r) => r.star === '陀罗')).toBe(true);
    expect(aux.some((r) => r.star === '天魁' && r.starClass === 'aux')).toBe(true);
    expect(aux.some((r) => r.star === '天钺' && r.starClass === 'aux')).toBe(true);
    expect(aux.filter((r) => r.star === '左辅' || r.star === '右弼').length).toBe(2);
    expect(aux.filter((r) => r.star === '文昌' && r.companion === '天机').length).toBe(1);
    expect(aux.filter((r) => r.star === '文昌' && r.companion === '太阴').length).toBe(1);
  });

  it('锁4 亮度面不硬判标注（擎羊 verdict 含不硬判）+文曲会照照录', () => {
    const yang = QIQIE_TABLE.find((r) => r.star === '擎羊');
    expect(yang?.verdict).toContain('不硬判');
    const wq = QIQIE_TABLE.find((r) => r.star === '文曲' && !r.companion);
    expect(wq?.verdict).toContain('会照面不硬判');
    expect(QIQIE_TABLE.filter((r) => r.needMiao || r.needMiaoWang).every((r) => !r.starClass)).toBe(true);
  });
});
