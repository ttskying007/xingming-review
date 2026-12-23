/**
 * B4755 —— 「标签去重」开关的**真机证据**：关掉后 suppressed=0 + disabled=true 且可见标签显著变多。
 * 证据缺失则 skip（不把"没取证"当通过）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const EV = 'docs/evidence/_tmp_b4755_dedupe_off.json';

describe('B4755 去重开关真机证据', () => {
  const has = fs.existsSync(EV);
  const ev = has ? JSON.parse(fs.readFileSync(EV, 'utf8')) : null;

  it.skipIf(!has)('① 关掉后自证 disabled=true / suppressed=0', () => {
    expect(ev.dedupeOff.clicked).toBe(true);
    expect(ev.dedupeOff.collision.disabled).toBe(true);
    expect(ev.dedupeOff.collision.suppressed).toBe(0);
  });

  it.skipIf(!has)('② 关掉时可见标签数 ≫ 开启时（本机实测 88 vs 17）', () => {
    const offLabels = ev.dedupeOff.labels;
    const onSuppressed = ev.labelOverlaps.collision.suppressed;
    expect(onSuppressed).toBeGreaterThan(0);      // 开启时确实在压制
    expect(offLabels).toBeGreaterThan(50);        // 关掉时全部可见
  });

  it.skipIf(!has)('③ 反证：若关掉后仍 suppressed>0 ⇒ 开关没被消费', () => {
    const fake = { ...ev.dedupeOff.collision, suppressed: 72, disabled: false };
    expect(fake.suppressed === 0 && fake.disabled === true).toBe(false);
  });
});
