/**
 * B1418 永久锁：《宅法举隅》条文接通（数据完整性——古籍条文未收录）。
 *
 * 背景：语料盘点（docs/gj/txt/ 111 文件 vs src/engine/fengshui/passages/ 接通面）
 * 发现阳宅三元派实操经典《宅法举隅》（清·锡山朱耀手辑，相气/相局/相形/方位/
 * 层数/间数/门路/内六事/外六事）未收录——阳宅布局核心语证缺口。
 *
 * 实装：passages/zhaifa_juyu.ts 14 条 verified_original 逐字摘录（B1418 校勘，
 * 全部可回溯到在仓语料 docs/gj/txt/zhai_fa_juyu.txt），index 注册三处
 * （import / allFengshuiPassages 展开 / fengshuiPassagesBySource 键）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { zhaifaJuyuPassages } from '../../src/engine/fengshui/passages/zhaifa_juyu';
import { allFengshuiPassages, fengshuiPassagesBySource } from '../../src/engine/fengshui/passages/index';

const corpus = readFileSync(join(__dirname, '../../docs/gj/txt/zhai_fa_juyu.txt'), 'utf-8');

describe('B1418 宅法举隅条文接通', () => {
  it('锁1：14 条全部 verified_original 且逐字命中在仓语料（无臆造）', () => {
    expect(zhaifaJuyuPassages.length).toBe(14);
    for (const p of zhaifaJuyuPassages) {
      expect(p.sourceVerification, p.id).toBe('verified_original');
      expect(p.source).toBe('宅法举隅');
      expect(p.keywords?.length ?? 0).toBeGreaterThan(0);
      // 逐字校勘：条文核心片段必须能在语料中找到（……连接符两侧分段各自命中）
      const segs = p.text.split('……').map((s) => s.trim()).filter(Boolean);
      for (const seg of segs) {
        expect(corpus.includes(seg), `${p.id} 片段未命中语料: ${seg.slice(0, 30)}`).toBe(true);
      }
    }
  });

  it('锁2：index 三处注册（allFengshuiPassages 展开 + bySource 键「宅法举隅」）', () => {
    const fromAll = allFengshuiPassages.filter((p) => p.source === '宅法举隅');
    expect(fromAll.length).toBe(14);
    const bySource = fengshuiPassagesBySource['宅法举隅'];
    expect(bySource?.length).toBe(14);
    expect(bySource?.[0].id).toBe('ZFJY_001');
  });

  it('锁3：源码锁——index.ts 三处接线在位', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/fengshui/passages/index.ts'), 'utf-8');
    expect(src).toContain("import { zhaifaJuyuPassages } from './zhaifa_juyu'");
    expect(src).toContain('...zhaifaJuyuPassages');
    expect(src).toContain("'宅法举隅': zhaifaJuyuPassages");
  });
});
