import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { assessMingFenlun, MING_TABLE } from '../../src/engine/ziwei/ziwei_gongming_fenlun';

describe('b3183 命宫分论批八锁（擎羊/陀罗/火星/铃星/地劫·煞星段收官，321 行）', () => {
  it('锁1 表结构 321 行+源码锚+批八注释+sha 亮度铁律', () => {
    expect(MING_TABLE.length).toBe(321);
    const src = readFileSync('src/engine/ziwei/ziwei_gongming_fenlun.ts', 'utf-8');
    expect(src).toContain('B3183 批八续（擎羊/陀罗/火星/铃星/地劫·煞星段收官 @56241）');
    expect(src).toContain('sha 亮度铁律同 aux');
    expect(src).toContain('天空=miscStars（kernel 无 misc 匹配→登记不装）');
  });

  it('锁2 擎羊（辰戌丑未庙地/会日月会昌曲代表/卯酉陷/女命 shaVerdict 双面）+实盘触达', () => {
    expect(MING_TABLE.filter((r) => r.star === '擎羊' && r.starClass === 'sha').length).toBe(7);
    expect(MING_TABLE.some((r) => r.star === '擎羊' && r.companion === '太阳' && r.verdict.includes('男克妻而女克夫'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '擎羊' && r.companion === '文昌' && r.verdict.includes('暗痣斑痕'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '擎羊' && r.needGender === 'female' && r.shaVerdict?.includes('孤刑破相淫荡'))).toBe(true);
    let hit = false;
    // 擎羊=禄前一位随年干安星+命宫随月/时——锁盘须扫干/月/日/时（实证乙子年 m1 d1 h10 辰宫）
    outer: for (const gan of ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸']) for (let m = 1; m <= 12 && !hit; m++) for (let d = 1; d <= 30 && !hit; d++) for (let h = 0; h < 12 && !hit; h++) {
      const c = calculateZiweiChart({ lunarYear: 1984, lunarMonth: m, lunarDay: d, hour: h, yearGan: gan, yearZhi: '子', gender: 'male' } as never);
      const ming = c.palaces[c.mingGong];
      if ((ming.shaStars ?? []).includes('擎羊') && ['辰', '戌', '丑', '未'].includes(ming.dizhi)) {
        const notes = assessMingFenlun(c);
        expect(notes.some((n) => n.quote?.startsWith('入庙权贵身旺形粗破相'))).toBe(true);
        hit = true;
        break outer;
      }
    }
    expect(hit).toBe(true);
  });

  it('锁3 陀罗（独守弃祖/巨杀伤妻克子/四墓利益/寅申巳亥陷地）', () => {
    expect(MING_TABLE.filter((r) => r.star === '陀罗' && r.starClass === 'sha').length).toBe(9);
    expect(MING_TABLE.some((r) => r.star === '陀罗' && r.verdict.includes('孤单弃祖入赘二姓延生'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '陀罗' && r.companion === '巨门' && r.verdict.includes('伤妻克子背六亲'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '陀罗' && r.dizhi?.length === 4 && r.dizhi.includes('辰') && r.dizhi.includes('未') && r.verdict.includes('利益'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '陀罗' && r.dizhi?.includes('巳') && r.verdict.includes('陷地'))).toBe(true);
  });

  it('锁4 火星/铃星/地劫/天马（贪狼边功/火擎同垣/铃贪威镇边夷拆 2/地劫夭寿 shaVerdict/天马会禄存）+登记注释', () => {
    expect(MING_TABLE.some((r) => r.star === '火星' && r.companion === '贪狼' && r.verdict.includes('立边功'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '火星' && r.companion === '擎羊' && r.verdict.includes('襁褓灾厄'))).toBe(true);
    expect(MING_TABLE.filter((r) => r.star === '铃星' && r.quote.startsWith('入庙遇贪狼武曲')).length).toBe(2);
    expect(MING_TABLE.some((r) => r.star === '地劫' && r.needShaAny && r.verdict.includes('夭寿论'))).toBe(true);
    expect(MING_TABLE.some((r) => r.star === '天马' && r.companion === '禄存' && r.verdict.includes('最喜会禄存'))).toBe(true);
    const src = readFileSync('src/engine/ziwei/ziwei_gongming_fenlun.ts', 'utf-8');
    expect(src).toContain('天伤水/天使水=kernel 无此星');
    expect(src).toContain('化禄/化权/化科/化忌=四化非星');
  });
});
