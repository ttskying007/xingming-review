import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import {
  CORE_CLASSIC_TARGETS,
  CORE_CLASSIC_CAPACITY,
  buildSourceLedger,
} from '../../src/engine/fengshui/passages/source_registry';
import { runCoverageAudit } from '../../src/engine/fengshui/passages/coverage_audit';

/**
 * B4837 —— 覆盖审计要区分「**真采集缺口**」与「**原文容量到顶**」
 *
 * 现场：`runCoverageAudit()` 报「六大经典达标 4/6」，缺口写着
 * `青囊奥语: 44/80（缺36条）`、`地理正宗: 133/150（缺17条）`。
 *
 * 但两份既有考据都说**这不是采集缺口**：
 * - **B1363**：`qingnang_aoyu.ts` QNA_001-025 已覆盖《青囊奥语》**原文全部 25 句**
 *   （殆知阁底本 ~1650 字）⇒ target 80 **超出原文容量**；孤儿文件 `qingnang_aoyu_passages.ts`
 *   是「现代歌诀改写」且 id 与真原文冲突，按红线**不接线**。
 * - **B1367**：地理正宗 133 条即实测全量。
 *
 * 处置：**不改 target**（改了就是刷指标），另立 `CORE_CLASSIC_CAPACITY` 维度，
 * 报告把「count < capacity」判为真采集缺口，其余判为容量到顶。
 */

describe('B4837 条文覆盖：采集缺口 vs 原文容量', () => {
  it('① 容量表按考据登记（青囊 25 / 地理正宗 133），target 未被改动', () => {
    expect(CORE_CLASSIC_CAPACITY['青囊奥语']).toBe(25);
    expect(CORE_CLASSIC_CAPACITY['地理正宗']).toBe(133);
    // 反证：**不许通过下调 target 来“达标”**
    expect(CORE_CLASSIC_TARGETS['青囊奥语']).toBe(80);
    expect(CORE_CLASSIC_TARGETS['地理正宗']).toBe(150);
  });

  it('② 账本条目带 capacityLimit / capacityBound（未考据的书为 null）', () => {
    const ledger = buildSourceLedger();
    const qna = ledger.entries.find((e) => e.source === '青囊奥语');
    const dlzz = ledger.entries.find((e) => e.source === '地理正宗');
    expect(qna?.capacityLimit).toBe(25);
    expect(qna?.capacityBound).toBe(true);
    expect(dlzz?.capacityLimit).toBe(133);
    expect(dlzz?.capacityBound).toBe(true);
    // 未考据的书：null（= 未知，仍按 target 判缺口）
    const someOther = ledger.entries.find((e) => !(e.source in CORE_CLASSIC_CAPACITY) && e.target === 0);
    if (someOther) expect(someOther.capacityLimit).toBeNull();
  });

  it('③ 报告把缺口分两组：真采集 0 本 / 容量到顶 2 本', () => {
    const r = runCoverageAudit();
    const s = r.coreClassicsSummary;
    expect(s.collectionGaps).toHaveLength(0);
    expect(s.capacityBoundGaps).toHaveLength(2);
    // gaps = 两组之并
    expect(s.gaps.length).toBe(s.collectionGaps.length + s.capacityBoundGaps.length);
    // 措辞必须点明「原文容量」而不是只说「缺 N 条」
    expect(s.capacityBoundGaps.join(' ')).toContain('原文容量');
  });

  it('④ 反证：容量到顶的书**不能**被误报为「待补」（否则又去编原文）', () => {
    const r = runCoverageAudit();
    for (const g of r.coreClassicsSummary.capacityBoundGaps) {
      expect(r.coreClassicsSummary.collectionGaps.some((c) => c.startsWith(g.split(':')[0]))).toBe(false);
    }
  });

  it('⑤ 源码：审计报告里必须同时打印两组（不只打印 gaps）', () => {
    const src = fs.readFileSync('src/engine/fengshui/passages/coverage_audit.ts', 'utf8');
    expect(src).toContain('待补：');
    expect(src).toContain('容量到顶：');
    expect(src).toContain('真采集缺口 ${r.coreClassicsSummary.collectionGaps.length} 本');
  });
});
