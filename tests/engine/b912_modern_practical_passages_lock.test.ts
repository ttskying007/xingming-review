/**
 * B912 永久测试：现代八字实务条文库（bazi_modern_practical）守门锁
 *
 * 背景：该模块 17 条条文（《八字用神流年点断真诀》8 + 《八字务实研究》梁湘润 9）
 * 此前零专属测试覆盖（自查：`grep -rl bazi_modern_practical tests/` = 0）。
 * 本批次补锁，防未来静默改动/伪造原文（红线 5 诚实化）。
 *
 * 诚实化前提（源码文件头）：两书 OCR 扫描本，条文系校读后口诀提炼（非古籍逐字
 * 原文），一律 sourceVerification: 'unverified'。
 *
 * 接线：MODERN_PRACTICAL_PASSAGES 由 bazi_source_passages.ts 合并入 ALL_BAZI_PASSAGES。
 */
import { describe, it, expect } from 'vitest';
import {
  DIANDUAN_PASSAGES,
  WUSHI_PASSAGES,
  MODERN_PRACTICAL_PASSAGES,
} from '../../src/engine/bazi/bazi_modern_practical';
import { ALL_BAZI_PASSAGES } from '../../src/engine/bazi/bazi_source_passages';

const VALID_CATEGORIES = ['pattern', 'shishen', 'liuqin', 'dayun', 'shensha', 'xingqing', 'jibing', 'nvming'];

describe('B912: 现代实务条文库条数与合并', () => {
  it('条数锁：点断真诀 8 条 / 实务研究 9 条 / 合并 17 条', () => {
    expect(DIANDUAN_PASSAGES).toHaveLength(8);
    expect(WUSHI_PASSAGES).toHaveLength(9);
    expect(MODERN_PRACTICAL_PASSAGES).toHaveLength(17);
    expect(MODERN_PRACTICAL_PASSAGES).toHaveLength(DIANDUAN_PASSAGES.length + WUSHI_PASSAGES.length);
  });

  it('合并序锁：MODERN = DIANDUAN 后接 WUSHI（顺序与 id 前缀一致）', () => {
    const ids = MODERN_PRACTICAL_PASSAGES.map((p) => p.id);
    expect(ids.slice(0, 8).every((id) => id.startsWith('DDZJ_'))).toBe(true);
    expect(ids.slice(8).every((id) => id.startsWith('LWSY_'))).toBe(true);
  });
});

describe('B912: 诚实化与结构完整性锁（红线 5）', () => {
  it('诚实化锁：17 条全部 sourceVerification=unverified（OCR 非逐字原文）', () => {
    for (const p of MODERN_PRACTICAL_PASSAGES) {
      expect(p.sourceVerification, `${p.id} 应标 unverified`).toBe('unverified');
    }
  });

  it('结构锁：id 唯一 + text/source/category/keywords 齐备 + category 合法', () => {
    const ids = MODERN_PRACTICAL_PASSAGES.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length); // id 唯一
    for (const p of MODERN_PRACTICAL_PASSAGES) {
      expect(p.text.trim(), `${p.id} text 非空`).not.toBe('');
      expect(p.source.trim(), `${p.id} source 非空`).not.toBe('');
      expect(VALID_CATEGORIES, `${p.id} category 合法`).toContain(p.category);
      expect(Array.isArray(p.keywords) && p.keywords.length > 0, `${p.id} keywords 非空`).toBe(true);
    }
  });

  it('来源锁：两书归属不混（DDZJ→点断真诀 / LWSY→实务研究）', () => {
    for (const p of DIANDUAN_PASSAGES) expect(p.source).toContain('点断真诀');
    for (const p of WUSHI_PASSAGES) expect(p.source).toContain('务实研究');
  });
});

describe('B912: 接线锁（进入断语库主链）', () => {
  it('ALL_BAZI_PASSAGES 含全部 17 条现代实务条文（id 集合包含）', () => {
    const allIds = new Set(ALL_BAZI_PASSAGES.map((p) => p.id));
    for (const p of MODERN_PRACTICAL_PASSAGES) {
      expect(allIds.has(p.id), `${p.id} 应已入 ALL_BAZI_PASSAGES`).toBe(true);
    }
  });
});

describe('B912: 排盘定则语义一致性（DDZJ_007 与引擎口径）', () => {
  it('DDZJ_007：年以立春换 / 夜子换日柱——与引擎节气分界口径一致', () => {
    const p = MODERN_PRACTICAL_PASSAGES.find((x) => x.id === 'DDZJ_007');
    expect(p).toBeDefined();
    expect(p!.text).toContain('立春'); // 年柱以立春为界
    expect(p!.text).toContain('夜子'); // 夜子时（23时后）日柱进一日
  });
});