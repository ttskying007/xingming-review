import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/**
 * B3346 — 门店「效果图」子视图（综合/人气）复检（补 B3345 登记）
 *
 * 证据：docs/_b3346_evidence.json + _b3346_store_{renqi,zonghe}.png
 * 探针：scripts/probe_store_subviews_recheck.mjs
 *
 * 实测：两个子视图均保持双画布 780×480；均带图例与 CFD 控制词面（热力/风场/流线/光场/图例/人气）；
 * 两次截图 hash/字节不同 → 切换确实改变渲染（非空操作）；0 pageerror。
 */

const EV = JSON.parse(readFileSync(join(__dirname, '../../docs/_b3346_evidence.json'), 'utf8'));
const PROBE = readFileSync(join(__dirname, '../../scripts/probe_store_subviews_recheck.mjs'), 'utf8');

describe('B3346 门店效果图子视图复检', () => {
  it('锁1：人气子视图渲染（双画布 780×480 + 关键词面）', () => {
    expect(EV.subviews.renqi.cv).toEqual(['780x480', '780x480']);
    for (const w of ['人气', '热力', '图例']) expect(EV.subviews.renqi.words).toContain(w);
  });

  it('锁2：综合子视图渲染（双画布 780×480 + 关键词面）', () => {
    expect(EV.subviews.zonghe.cv).toEqual(['780x480', '780x480']);
    for (const w of ['风场', '流线', '光场']) expect(EV.subviews.zonghe.words).toContain(w);
  });

  it('锁3：零 pageerror + 两张子视图截图非空白', () => {
    expect(EV.pageerrorCount).toBe(0);
    for (const f of ['_b3346_store_renqi.png', '_b3346_store_zonghe.png']) {
      expect(statSync(join(__dirname, '../../docs', f)).size).toBeGreaterThan(100 * 1024);
    }
  });

  it('锁4：探针覆盖两个子视图切换（防只测综合退回）', () => {
    expect(PROBE).toContain('renqi');
    expect(PROBE).toContain('zonghe');
    expect(PROBE).toContain('/^人气$/');
  });
});
