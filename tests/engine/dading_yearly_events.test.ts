import { describe, it, expect } from 'vitest';
import { runDading } from '../../src/engine/runners/dading_runner.ts';
import { dadingFlowToEventWindows } from '../../src/engine/dading/dading_yearly_events.ts';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine.ts';

function chart(y: string, m: string, d: string, h: string): BaziChart {
  return {
    year: { ganzhi: y },
    month: { ganzhi: m },
    day: { ganzhi: d },
    hour: { ganzhi: h },
  } as unknown as BaziChart;
}

const bazi = chart("甲子", "丙寅", "戊寅", "壬子");
const birth = new Date(1984, 0, 1);

describe('大定流年应期事件引擎', () => {
  const res = runDading(bazi, birth, { gender: "男" });
  const flow = res.dadingResult?.flow ?? [];
  const windows = dadingFlowToEventWindows(flow);

  it('流年条目齐备且事件窗结构合法（年级窗口）', () => {
    expect(flow.length).toBeGreaterThan(10);
    expect(windows.length).toBeGreaterThan(0);
    for (const w of windows) {
      expect(w.year).toBeGreaterThanOrEqual(1984);
      expect(w.month).toBeUndefined();
      expect(w.probability).toBeGreaterThan(0);
      expect(w.probability).toBeLessThanOrEqual(0.95);
      expect(w.sourceSystems).toContain("dading");
      // 条文出处含干支与判级
      expect(w.evidence[0]).toMatch(/大定流年/);
    }
  });

  it('判级方向一致性（B533 重锚）：事件类型定方向轴，判级保留幅度调制', () => {
    for (const f of flow) {
      const ws = windows.filter(w => w.year === f.year && w.condition.includes(f.level));
      for (const w of ws) {
        const isNegative = ["WEALTH_LOSS", "CAREER_BLOCK", "MARRIAGE_CONFLICT", "HEALTH_EVENT", "LEGAL_CONFLICT", "PARENT_EVENT" /* B1125 */].includes(w.eventType);
        // B533 后：方向由事件类型定（融合层方向轴口径，同 B531/B532）
        if (isNegative) expect(w.probability, `${w.eventType} 凶向`).toBeLessThan(0.5);
        else expect(w.probability, `${w.eventType} 吉向`).toBeGreaterThan(0.5);
      }
    }
    // 判级幅度调制保留：吉年正事件均值 > 凶年正事件均值（凶年判级压低正事件幅度）
    const avg = (ws: Array<{ probability: number }>) => ws.reduce((s, w) => s + w.probability, 0) / Math.max(1, ws.length);
    const posJi = windows.filter(w => w.probability > 0.5 && flow.some(f => f.year === w.year && f.level === '吉' && w.condition.includes(f.level)));
    const posXiong = windows.filter(w => w.probability > 0.5 && flow.some(f => f.year === w.year && f.level === '凶' && w.condition.includes(f.level)));
    if (posJi.length > 0 && posXiong.length > 0) {
      expect(avg(posJi), '吉年正事件幅度应高于凶年（判级调制保留）').toBeGreaterThan(avg(posXiong));
    }
  });

  it('确定性：同输入两次一致', () => {
    const again = dadingFlowToEventWindows(runDading(bazi, birth, { gender: "男" }).dadingResult!.flow);
    // 全字段比对（含概率/条件/证据链），确保确定性不局限关键字段
    expect(windows).toEqual(again);
  });

  it('诚实化：条件注明即时打标来源', () => {
    for (const w of windows) {
      expect(w.condition).toContain('即时关键词打标');
    }
  });

  it('门禁不变量：全 manifestation + derived；平年判级不产生增益（factor==1 语义）', () => {
    for (const w of windows) {
      expect(w.tier).toBe('manifestation');
      expect(w.sourceQuality).toBe('derived');
    }
    // 平年（f.level==='平'）→ deviation=0 → factor=1 → 原始概率恰为 EVENT_BASE_WEIGHT 基数（clamp 前，
    // 域 [0.26,0.48]）；B533 后出口为方向映射：吉向 0.5+raw×0.45∈[0.617,0.716]、凶向 0.5−raw×0.45∈[0.284,0.383]
    const flatYears = flow.filter((f: { level?: string }) => f.level === '平');
    if (flatYears.length > 0) {
      const flatWin = windows.filter((w: { evidence: string[] }) => w.evidence.some(e => e.includes('·平）')));
      expect(flatWin.length).toBeGreaterThan(0);
      for (const w of flatWin) {
        const isNegative = ["WEALTH_LOSS", "CAREER_BLOCK", "MARRIAGE_CONFLICT", "HEALTH_EVENT", "LEGAL_CONFLICT", "PARENT_EVENT" /* B1125 */].includes(w.eventType);
        if (isNegative) {
          expect(w.probability, `${w.eventType} 平年凶向域`).toBeGreaterThanOrEqual(0.25);
          expect(w.probability, `${w.eventType} 平年凶向域`).toBeLessThanOrEqual(0.4);
        } else {
          expect(w.probability, `${w.eventType} 平年吉向域`).toBeGreaterThanOrEqual(0.6);
          expect(w.probability, `${w.eventType} 平年吉向域`).toBeLessThanOrEqual(0.75);
        }
      }
    }
  });

});