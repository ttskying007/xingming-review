/**
 * B1417 永久锁：七政科甲域 TP 池级总召回锚（n=6，B1413 双通道合并代码路径）。
 *
 * 背景：B1413 实装科甲星第二通道（命宫对宫宫主判据，《星学大成·定科甲星》）
 * 与科名星通道合并为单窗。池级召回复核（B1415 登记遗留）：B1324-B1333 累积的
 * n=5 科名 TP 池 + 琼林 1781（科甲星通道 FN→TP 首例）在合并后代码路径下
 * 真值年 qizheng EXAM 全部在场。
 *
 * 池成员与真值年（全部来自既有单例锁，此处池级聚合防「改通道丢真值」回归）：
 *  1. 琼林造   1748-06-20 14:00 → 1781 辛丑（科甲星通道，B1413）
 *  2. 状元造   1730-09-29 11:30 → 1756 丙辰（B1329）
 *  3. 知县造   1700-12-01 01:30 → 1726 丙午（B1330）
 *  4. 丁酉造   1777-05-29 08:00 → 1817 丁丑（B1332）
 *  5. 甲午造   1774-02-17 01:30 → 1813 癸酉（B1332）
 *  6. 案例 A   1984-12-10 10:00 → 2002（B1324/B1333）
 *
 * FP 面基线另锁（不在此重复）：琼林轴 1755-1800 qizheng EXAM 40 年次
 * （b1413 锁4）＝年面通道/background 语义，presence-only 用途。
 */
import { describe, it, expect } from 'vitest';
import { compileFullReport } from '../../src/engine/processor';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator';

interface PoolCase {
  name: string;
  iso: string;
  truthYear: number;
  channel: string;
}

const POOL: PoolCase[] = [
  { name: '琼林造', iso: '1748-06-20 14:00', truthYear: 1781, channel: '科甲星（B1413）' },
  { name: '状元造', iso: '1730-09-29 11:30', truthYear: 1756, channel: '科名星（B1329）' },
  { name: '知县造', iso: '1700-12-01 01:30', truthYear: 1726, channel: '科名星（B1330）' },
  { name: '丁酉造', iso: '1777-05-29 08:00', truthYear: 1817, channel: '科名星（B1332）' },
  { name: '甲午造', iso: '1774-02-17 01:30', truthYear: 1813, channel: '科名星（B1332）' },
  { name: '案例A', iso: '1984-12-10 10:00', truthYear: 2002, channel: '科名星（B1324）' },
];

function qizhengExamAtTruthYear(c: PoolCase): { present: boolean; evidence: string } {
  const rep = compileFullReport(c.iso, 114.3, 30.6, { useTrueSolarTime: false } as never, 'Asia/Shanghai', '男');
  const evs = collectReportEventWindows(rep as never, 60, { fromYear: c.truthYear, toYear: c.truthYear + 1 })
    .flatMap((e) => e.events)
    .filter((e: any) => e.eventType === 'EXAM_CERTIFICATION' && (e.sourceSystems || []).includes('qizheng') && e.year === c.truthYear);
  return { present: evs.length > 0, evidence: evs.map((e: any) => (e.evidence || []).join('')).join(' | ').slice(0, 200) };
}

describe('B1417 七政科甲 TP 池级总召回（n=6，双通道合并路径）', () => {
  for (const c of POOL) {
    it(`${c.name} ${c.truthYear}（${c.channel}）qizheng EXAM 在场`, () => {
      const r = qizhengExamAtTruthYear(c);
      expect(r.present, `${c.name} ${c.truthYear} FN——双通道合并后丢失真值年；evidence: ${r.evidence}`).toBe(true);
    }, 240_000);
  }
});
