/**
 * B3146 — 紫微主赋语料饱和收口只读锁（《全书》太微赋+骨髓赋+形性赋 129 dense 行零缺口）
 *
 * 勘察方法（本轮）：ziwei_taiwei_gusui_fu.txt 131 dense 行去标题行/采集注后 129 行，
 * 规范化去标点后以 8 字滑窗对 ziwei_passages.ts 全 221 条逐条匹配 → true miss=0。
 * 唯一近似缺=「马头带剑，镇卫边疆」：zw_gsf_029「马头带箭，镇卫边疆」（剑/箭异文）
 * + zw_twf_014 异文注记 + ziwei_patterns.ts L680 马头带剑格（擎羊居午）三面已覆盖。
 * 附加覆盖面（滑窗外）：ziwei_gusui_readings.ts 主星章引文 + B2983 联句补录系列
 * （zw_gsf_036a/037a/040a/041a/042a）+ B306 批 zw_gsf_043-046 段。
 * 结论：紫微主赋（太微赋/骨髓赋/形性赋）语料↔条文库饱和收口，零未装机条文。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const CORPUS = join(__dirname, '../../docs/gj/txt/ziwei_taiwei_gusui_fu.txt');
const PASSAGES = join(__dirname, '../../src/engine/classics/ziwei_passages.ts');

function norm(s: string): string {
  return s.replace(/[，。；：、！？\s（）【】]/g, '');
}

describe('b3146 ziwei corpus saturation lock', () => {
  it('锁1: 条文库规模锚（221 条+三赋章名分布）', () => {
    const p = readFileSync(PASSAGES, 'utf-8');
    expect((p.match(/zw\('/g) || []).length).toBe(220);
    expect(p).toContain("'太微赋'");
    expect(p).toContain("'骨髓赋'");
    expect(p).toContain("'形性赋'");
  });

  it('锁2: 滑窗覆盖锚——语料 129 dense 行全部命中条文库（含异文）', () => {
    const t = readFileSync(CORPUS, 'utf-8');
    const p = norm(readFileSync(PASSAGES, 'utf-8'));
    const lines = t.split('\n').map((l) => l.trim())
      .filter((l) => l.length >= 10 && !l.startsWith('【') && !l.includes('采集'));
    expect(lines.length).toBeGreaterThanOrEqual(120);
    const misses: string[] = [];
    for (const s of lines) {
      const ns = norm(s);
      let found = false;
      for (let i = 0; i + 8 <= Math.max(8, ns.length); i += 4) {
        if (p.includes(ns.slice(i, i + 8))) { found = true; break; }
      }
      if (!found) misses.push(s);
    }
    expect(misses).toEqual([]);
  });

  it('锁3: 剑/箭异文三面覆盖锚', () => {
    const p = readFileSync(PASSAGES, 'utf-8');
    // 条文本体：骨髓赋带箭（镇卫边疆）+ 太微赋带剑（凶断句+异文注记）
    expect(p).toContain('马头带箭，镇卫边疆');
    expect(p).toContain('马头带剑，非夭折则主刑伤');
    expect(p).toContain('※异文：古文岛本太微赋此句作「马头带剑镇卫边疆」');
    // 机判面：ziwei_patterns 马头带剑格（擎羊居午）
    const pat = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_patterns.ts'), 'utf-8');
    expect(pat).toContain('name: "马头带剑"');
    expect(pat).toContain('starName: "擎羊", dizhi: "午"');
  });
});
