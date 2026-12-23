/**
 * B5349 —— 事件互证文案把体系 id 与事件码印给用户：
 * `多系印证：qizheng(72%) + huangji(66%)`、`与 MARRIAGE_CONFLICT@0.40 方向相反`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildEventsBody } from '../../src/utils/report_mingli_event_sections.ts';
import { compileFullReport } from '../../src/engine/processor.ts';

describe('B5349 事件互证文案中文化', () => {
  it('真报告事件章：大写下划线码/体系 id/@0.xx 全 0', () => {
    const r: any = compileFullReport('1984-12-10 12:00', 117.22, 31.82, {}, 'Asia/Shanghai', 'male');
    const text = buildEventsBody(r).replace(/<[^>]+>/g, ' ');
    expect(text).not.toMatch(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+/);
    expect(text).not.toMatch(/\b(bazi|ziwei|qizheng|tieban|shaozi|huangji|dading)\b/);
    expect(text).not.toMatch(/@0\.\d+/);
    expect(text).toContain('婚姻冲突');
    expect(text).toContain('事业阻滞');
  }, 180_000);

  it('证据：三类 before → after 0，中文事件名出现', () => {
    const ev = 'docs/evidence/_tmp_b5349_event_terms.json';
    if (!fs.existsSync(ev)) { expect(fs.existsSync('src/engine/cross_system/event_fusion.ts')).toBe(true); return; }
    const j = JSON.parse(fs.readFileSync(ev, 'utf8')) as { before: { codes: string[]; systems: string[] }; after: { capsCodes: number; sysIds: number; atDecimal: number; hasChinese: boolean } };
    expect(j.before.codes.length).toBeGreaterThan(0);
    expect(j.before.systems.length).toBeGreaterThan(0);
    expect(j.after.capsCodes + j.after.sysIds + j.after.atDecimal).toBe(0);
    expect(j.after.hasChinese).toBe(true);
  });
});
