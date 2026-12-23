/**
 * B1584 永久锁：千里命稿 杨宇霆造（乙酉/甲申/丙辰/戊戌）辰运戊辰年刑狱对拍
 *   + 钱新之造考证 + 钱翁造登记（方向 A·案例池治理）
 *
 * 考证（红线 4/5）：
 *  - 杨宇霆造（qianli_minggao.txt L3312 释文内嵌「乙酉甲申丙辰戊戍」）：
 *    历史生日 1885-08-29，戌时四柱与引擎逐字一致（calculateBazi 验证）；阴男逆排
 *    癸未@1892/壬午@1902/辛巳@1912/庚辰@1922/己卯@1932——原书「毙于辰运戊辰年」
 *    与引擎庚辰运@1922 覆盖 1929 完全一致（1929-01-10 老虎厅处决，历史锚）。
 *  - 钱新之造：原书 L3313-3315 柱列（乙酉/庚午/庚子/己卯）与他例排版混排，
 *    以释文「丙火退气于初秋…时落于午…仅差一时（与杨造）」互证定柱=乙酉/甲申/丙辰/甲午。
 *  - 钱翁造（L3080-3092）：壬子/戊申/戊辰/辛酉（1852-09-03 主锚成立；原书大运列
 *    「辛酉 二岁」与引擎己酉@2 疑排版错位，释文「运皆西北金水/丁运正印/寿愈杖朝」全合）。
 *    本造无流年强断言（豪富/耗顿定性域），登记考证成立，不强行对拍。
 * 对拍：1929 庚辰运 analyzeBaziMonthlyEvents → LEGAL_CONFLICT M1（伤官+比劫助伤）
 *    =「毙于辰运」官非刑狱域方向性 TP；DEATH 类型不存在（诊断性登记，红线 4
 *    不据此实装寿元判据，B1580/b1334 先例）；同年 CAREER_RISE 并存与原书
 *    「庚运无险…炙手可热」自述一致（复杂流年诚实呈现）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import { analyzeBaziMonthlyEvents } from '../../src/engine/bazi/bazi_monthly_event_engine.ts';

const QL = readFileSync(resolve(__dirname, '../../docs/gj/txt/qianli_minggao.txt'), 'utf-8');

const gz = (p: { ganzhi?: string }) => p?.ganzhi ?? '';
const yang = calculateBazi('1885-08-29 20:00', 123.43, 41.8, 'Asia/Shanghai', '男', false) as unknown as {
  year: { ganzhi?: string }; month: { ganzhi?: string }; day: { ganzhi?: string }; hour: { ganzhi?: string };
  luckDirection?: string; majorLucks?: Array<{ ganzhi?: string; startYear?: number }>;
};
const yangChain = (yang.majorLucks ?? []).map((l) => `${gz(l)}@${l.startYear}`).slice(0, 5).join(' ');

function eventTypes(year: number, dayun: string): string[] {
  const rep = analyzeBaziMonthlyEvents({ chart: yang, birthYear: 1885, year, dayunGanZhi: dayun, sex: '男' } as never) as {
    yearlyWindows?: Array<Record<string, unknown>>;
  };
  return (rep?.yearlyWindows ?? []).map((w) => String(w.type ?? w.eventType ?? ''));
}

describe('B1584 杨宇霆造辰运刑狱对拍 + 钱新之/钱翁考证', () => {
  it('锁1 杨宇霆考证：1885-08-29 戌时四柱与原书逐字一致 + 逆排大运链', () => {
    expect([gz(yang.year), gz(yang.month), gz(yang.day), gz(yang.hour)]).toEqual(['乙酉', '甲申', '丙辰', '戊戌']);
    expect(yang.luckDirection).toBe('逆');
    expect(yangChain).toBe('癸未@1892 壬午@1902 辛巳@1912 庚辰@1922 己卯@1932');
  });

  it('锁2 典据锚：原书「毙于辰运戊辰年」+ 四柱串在场', () => {
    expect(QL).toContain('毙于辰运戊辰年');
    expect(QL).toContain('乙酉甲申丙辰戊戍');
  });

  it('锁3 结构+对拍：庚辰运覆盖 1929（戊辰年）且 LEGAL_CONFLICT 召回', () => {
    // 结构：庚辰运 1922-1931 含 1929（锁1 链已证，此处对拍事件域）
    const types = eventTypes(1929, '庚辰');
    expect(types).toContain('LEGAL_CONFLICT');
  });

  it('锁4 钱新之考证：乙酉/甲申/丙辰/甲午（与杨造仅差一时，释文互证）', () => {
    const q = calculateBazi('1885-08-29 12:00', 121.47, 31.23, 'Asia/Shanghai', '男', false) as typeof yang;
    expect([gz(q.year), gz(q.month), gz(q.day), gz(q.hour)]).toEqual(['乙酉', '甲申', '丙辰', '甲午']);
    expect(QL).toContain('钱新之先生命造');
    expect(QL).toContain('仅差一时');
  });

  it('锁5 钱翁考证登记：壬子/戊申/戊辰/辛酉 四柱在引擎可复现（1852 主锚）', () => {
    const w = calculateBazi('1852-09-03 18:00', 121.47, 31.23, 'Asia/Shanghai', '男', false) as typeof yang;
    expect([gz(w.year), gz(w.month), gz(w.day), gz(w.hour)]).toEqual(['壬子', '戊申', '戊辰', '辛酉']);
    expect(QL).toContain('此吾邑钱翁之命也');
  });
});
