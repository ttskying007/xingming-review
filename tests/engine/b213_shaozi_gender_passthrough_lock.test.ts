/**
 * B213 锁：主流程邵子性别透传（P1 接线修复）
 *
 * 根因：runShaozi 仅从 extraBirthData?.gender 读性别，主流程已算好的 mappedGender 未透传；
 * 默认路径（不传 extraBirthData）下 shaozi_engine 的 if (birthData.gender) 门控使
 * B1205-B1216 全族（寿元/流年扫描/大运干支/流年卦/神煞流年）静默跳过——B208 神煞流年
 * 事件窗主源在真实管线中产 0 窗（聚合器回退 yearlyClauses 伪事件通道，B207 已证伪）。
 */
import { describe, it, expect } from 'vitest';
import { compileFullReport } from '../../src/engine/processor.ts';
import { collectReportEventWindows } from '../../src/engine/cross_system/report_event_aggregator.ts';

describe('B213 主流程邵子性别透传', () => {
  it('默认路径（无 extraBirthData）Case A 邵子 B1205-B1216 全族产出不缺', () => {
    const rep = compileFullReport('1984-12-10T10:00:00', 116.4, 39.9, {}, 'Asia/Shanghai', '男');
    const sz = (rep as any).shaoziResult;
    expect(sz.shoumingScan).toBeDefined();
    expect(sz.liunianScan).toBeDefined();
    expect(sz.dayunGanzhiResult).toBeDefined();
    expect(sz.dayunDecadeResult).toBeDefined();
    expect(sz.liunianGuaResult).toBeDefined();
    expect(sz.shenshaLiunianResult?.rows?.length).toBe(81);
  });

  it('默认路径 Case B（女）同样产出（女性分支不回归）', () => {
    const rep = compileFullReport('1991-07-19T14:00:00', 116.4, 39.9, {}, 'Asia/Shanghai', '女');
    const sz = (rep as any).shaoziResult;
    expect(sz.shenshaLiunianResult?.rows?.length).toBeGreaterThan(0);
    expect(sz.liunianGuaResult).toBeDefined();
  });

  it('聚合层：邵子窗主源为神煞流年通道（窗数远大于回退通道的个位数）', () => {
    const rep = compileFullReport('1984-12-10T10:00:00', 116.4, 39.9, {}, 'Asia/Shanghai', '男');
    const entries = collectReportEventWindows(rep as any, 45, { fromYear: 1984, toYear: 2064 } as any) as any[];
    const shaozi = entries.find((e) => e.system === 'shaozi');
    expect(shaozi).toBeDefined();
    expect((shaozi.events ?? []).length).toBeGreaterThan(30);
  });
}, 240000);
