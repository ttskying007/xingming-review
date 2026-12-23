/**
 * B3875 — 户型「房间方向 → 卦 → 游年/文昌」：缺数据不许默认成「坎 / 巽 / 伏位」
 *
 * 三处串联（`yang/broad_analysis.ts`）：
 * ①`return alias[dir] || '坎'`：方向名不认识 ⇒ 按**坎卦**（正北）算游年表；
 * ②`WENCHANG_POS[zhaiGua] || '巽'`：宅卦缺省 ⇒ 文昌位固定「巽」；
 * ③`younianTable[dirGua] || '伏位'`：游年查不到 ⇒ 默认「**伏位**」——而伏位是**吉**（缺数据给吉）。
 * 现统一：返回空串/「无法判定」，不落成具体吉凶。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { directionToGua, analyzeRooms } from '../../src/engine/fengshui/yang/broad_analysis';
import type { YangHouseInput, RoomInfo } from '../../src/engine/fengshui/yang/types';

const SRC = fs.readFileSync('src/engine/fengshui/yang/broad_analysis.ts', 'utf8');

describe('B3875 方向/宅卦缺省不落吉凶', () => {
  it('锁1：未知方向返回空串（不再按坎卦）', () => {
    expect(directionToGua('北')).toBe('坎');       // 合法别名仍正常
    expect(directionToGua('正北偏东')).toBe('');   // 未识别 ⇒ 空串
    expect(SRC).not.toContain("return alias[dir] || '坎';");
  });

  it('锁2：未知方向 ⇒ 游年「无法判定」，不是「伏位」（伏位=吉）', () => {
    const input = { sitting: '子', facing: '午', moveInYear: 2024, birthYear: 1990, gender: '男' } as unknown as YangHouseInput;
    const rooms = [{ name: '书房', direction: '莫名方位', purpose: '书房' }] as unknown as RoomInfo[];
    const res = analyzeRooms(input, rooms);
    expect(res).toHaveLength(1);
    expect(res[0].younianStar).toBe('无法判定');
  });

  it('锁3：合法方向仍判出具体游年（不被守卫误伤）', () => {
    const input = { sitting: '子', facing: '午', moveInYear: 2024, birthYear: 1990, gender: '男' } as unknown as YangHouseInput;
    const rooms = [{ name: '书房', direction: '东', purpose: '书房' }] as unknown as RoomInfo[];
    const res = analyzeRooms(input, rooms);
    expect(res[0].younianStar).not.toBe('无法判定');
  });

  it('锁4：白名单新增两张（HETU_WUXING 域核对 / PALACE_WUXING 超集理由）', () => {
    const wl = fs.readFileSync('scripts/lib/silent_fallback_whitelist.mjs', 'utf8');
    expect(wl).toContain("HETU_WUXING: { domain: 'NUM_1_10'");
    expect(wl).toContain('PALACE_WUXING: ');
    expect(wl).toContain('palaceFromPoint');
    // 17 张域型表全通过
    const d = JSON.parse(fs.readFileSync('docs/evidence/_tmp_b3872_whitelist_domains.json', 'utf8'));
    expect(d.checked).toBeGreaterThanOrEqual(17);
    expect(d.failed).toBe(0);
  });
});

describe('B3875b 实机反馈：无法判定必须是独立输出（不许套吉/凶模板）', () => {
  it('锁5：未提供方位的房间 ⇒ 文案明确"无法判定"，且不出现"吉星照临/吉位"', () => {
    const input = { sitting: '子', facing: '午', moveInYear: 2024, birthYear: 1990, gender: '男' } as unknown as YangHouseInput;
    const rooms = [
      { name: '卧室', purpose: '卧室' },              // 无 direction（实机常见）
      { name: '客厅', purpose: '客厅', direction: '' },
    ] as unknown as RoomInfo[];
    const res = analyzeRooms(input, rooms);
    for (const r of res) {
      expect(r.younianStar).toBe('无法判定');
      expect(r.analysis).toContain('无法判定');
      expect(r.analysis).not.toContain('吉星照临');
      expect(r.analysis).not.toContain('吉位');
      expect(r.jiXiong).toBeUndefined();       // 不给吉凶
      expect(r.score).toBe(50);                // 不给分档
    }
  });
});

describe('B3888 游年查不到 ⇒ 中性结论（缺数据给吉的另一处）', () => {
  it('锁6：YOU_JI_XIONG 缺键不再默认「吉」，而是提前返回中性结果', () => {
    const src = fs.readFileSync('src/engine/fengshui/yang/broad_analysis.ts', 'utf8');
    expect(src).toContain("(YOU_JI_XIONG as Record<string, string>)[younian] ?? '未知'");
    // 注释里会引用旧写法，因此只查**代码行**
    const codeLines = src.split(String.fromCharCode(10)).filter((l) => {
      const s2 = l.trim();
      return !s2.startsWith('*') && !s2.startsWith('//');
    }).join(String.fromCharCode(10));
    expect(codeLines).not.toContain("YOU_JI_XIONG[younian] || 'ji'");
    const i = src.indexOf("if (jiXiong === '未知') {");
    const j = src.indexOf('let analysis = ', i);
    expect(i).toBeGreaterThan(0);
    expect(j).toBeGreaterThan(i); // 未知分支必须在模板分支之前
  });
});
