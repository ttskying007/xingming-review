/**
 * B1419：紫微科甲静态格局补缺——科权禄拱（zw-study-004）实装锁。
 * 语证（逐字）：《紫微斗数全书》L1584「科权禄拱，定为扳桂之高人；空劫羊铃，
 * 作九流之术士」。zw-study-001/002 仅单一化科+昌曲/辅曜同宫会，不覆盖命宫
 * 三方四正三吉化齐拱格局；新触发器 natalSanfangSihuaGather（本命语义宫坐标，
 * natalPalaceZihua 同体例；齐拱语义 = trigger.zihua 全部命中方成立）。
 * 非空转锚：甲戌年（1934）农历十一月十五子时，命宫三方四正恰会齐禄权科
 * 且化忌不在（负例可用，探针实测）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { ZIWEI_EVENT_RULES, evaluateTrigger } from '../../src/engine/ziwei/ziwei_event_rules';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { getSanFangSiZheng } from '../../src/engine/ziwei/ziwei_palace_config';

describe('B1419 zw-study-004 科权禄拱', () => {
  it('锁1：规则在册且语证逐字锚定', () => {
    const rule = ZIWEI_EVENT_RULES.find(r => r.id === 'zw-study-004');
    expect(rule).toBeDefined();
    expect(rule!.eventType).toBe('EXAM_CERTIFICATION');
    expect(rule!.staticChartBasis).toBe(true);
    expect(rule!.auspicious).toBe(true);
    // 语料逐字（防臆造）：《全书》科权禄拱句在仓
    const corpus = readFileSync('docs/gj/txt/ziwei_doushu_quanshu.txt', 'utf-8');
    expect(corpus.includes('科权禄拱，定为扳桂之高人；空劫羊铃，作九流之术士。')).toBe(true);
    expect(rule!.basis).toContain('科权禄拱，定为扳桂之高人');
    // 触发器形态：natalSanfangSihuaGather + 命宫 + 三吉化齐拱
    const t = rule!.triggers[0] as { type: string; palace: string; zihua: string[] };
    expect(t.type).toBe('natalSanfangSihuaGather');
    expect(t.palace).toBe('命宫');
    expect(t.zihua.length).toBe(3);
    expect(['化禄', '化权', '化科'].every(z => t.zihua.includes(z))).toBe(true);
  });

  it('锁2：natalSanfangSihuaGather 正负例评估（甲戌 1934-11-15 造）', () => {
    const chart = calculateZiweiChart({
      lunarYear: 1934, lunarMonth: 11, lunarDay: 15, hour: 0,
      yearGan: '甲', yearZhi: '戌', gender: 'male', ziweiMode: 'sanhe',
    } as never) as never as { palaces: { name: string; sihua: string[] }[] };
    const ctx = { chart, liunianGan: '甲', liunianZhi: '戌', lunarMonth: 11 } as never;
    // 正例：三吉化齐拱成立
    const hit = evaluateTrigger(
      { type: 'natalSanfangSihuaGather', palace: '命宫', zihua: ['化禄', '化权', '化科'] } as never,
      ctx,
    );
    expect(hit.hit).toBe(true);
    expect(hit.evidence.join('')).toContain('齐拱');
    // 负例（探针实测：该造三方四正无化忌）——齐拱语义要求全命中
    const miss = evaluateTrigger(
      { type: 'natalSanfangSihuaGather', palace: '命宫', zihua: ['化禄', '化权', '化科', '化忌'] } as never,
      ctx,
    );
    expect(miss.hit).toBe(false);
    // 独立复核：命宫三方四正收集与触发器判定一致
    const base = chart.palaces.findIndex(p => p.name === '命宫');
    expect(base).toBeGreaterThanOrEqual(0);
    const g = new Set<string>();
    for (const i of getSanFangSiZheng(base)) {
      for (const z of chart.palaces[i].sihua) g.add(z);
    }
    expect(['化禄', '化权', '化科'].every(z => g.has(z))).toBe(true);
    expect(g.has('化忌')).toBe(false);
  });

  it('锁3：源码锁——union 类型 + case 实装 + 计数链', () => {
    const src = readFileSync('src/engine/ziwei/ziwei_event_rules.ts', 'utf-8');
    expect(src.includes("type: 'natalSanfangSihuaGather'")).toBe(true);
    expect(src.includes("case 'natalSanfangSihuaGather'")).toBe(true);
    expect(src.includes("id: 'zw-study-004'")).toBe(true);
    // 计数链：B1419 后 35 条 / 静态 23（与其余三处计数锁同口径）
    expect(ZIWEI_EVENT_RULES.length).toBe(35);
    expect(ZIWEI_EVENT_RULES.filter(r => r.staticChartBasis).length).toBe(23);
  });
});
