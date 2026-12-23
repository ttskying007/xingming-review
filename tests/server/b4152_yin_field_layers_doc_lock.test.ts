/**
 * B4152 — 「阴宅报告字段分层速查」文档必须存在且与实测一致
 *
 * 本段 8 次"字段层级误判"（B4074/B4066/B4095/B4101/B4102/B4104/B4140/B4151）都指向同一件事：
 * **写探针前没确认字段在哪一层**。本批把实测的三层结构固化成文档 + 证据。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const DOC = 'docs/阴宅报告字段分层速查_20261109.md';
const EVID = 'docs/evidence/_tmp_b4152_field_layers.json';

describe('B4152 字段分层速查', () => {
  it('锁1：文档存在且写明三层结构', () => {
    expect(fs.existsSync(DOC)).toBe(true);
    const md = fs.readFileSync(DOC, 'utf8');
    expect(md).toContain('顶层');
    expect(md).toContain('results[0]');
    expect(md).toContain('details');
  });

  it('锁2：把三个高频误判写进"❌/✅"对照（passage/recommendations/waterFeatures）', () => {
    const md = fs.readFileSync(DOC, 'utf8');
    for (const k of ['passageEvidence', 'recommendations', 'waterFeaturesList', 'xueQing']) {
      expect(md, k).toContain(k);
    }
  });

  it('锁3：证据文件记录了实测层数与跨层重名', () => {
    expect(fs.existsSync(EVID)).toBe(true);
    const ev = JSON.parse(fs.readFileSync(EVID, 'utf8'));
    expect(ev.topKeys.length).toBeGreaterThanOrEqual(8);
    expect(ev.resultKeys).toContain('recommendations');
    expect(ev.detailKeyCount).toBeGreaterThan(40);
    expect(Array.isArray(ev.dupAcrossLayers)).toBe(true);
    expect(ev.dupAcrossLayers.some((x: string) => x.startsWith('terrainType'))).toBe(true);
  });

  it('锁4：文档指向工具 probe_keys（下一步动作可执行）', () => {
    expect(fs.readFileSync(DOC, 'utf8')).toContain('scripts/lib/probe_keys.mjs');
  });
});
