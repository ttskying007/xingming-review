/**
 * B359 回流锁：src/engine/classics/zeri_passages.ts verified_original 引文
 * 必须逐字锚定于 docs/gj/txt/ 语料库（xieli_bianfang / liji_quli / suyao_jing）。
 *
 * 规则：
 *  1. 全部 verified_original 条目的 text 归一化后必须能在语料库中找到（T2S 全表 + 异体表 + 去标点）。
 *  2. 抽样复核：XJ 条目必须锚定于协纪辨方书；宿曜经条目必须锚定于宿曜经。
 *  3. 防止"引文标注书名与实际锚定书名不符"（如 YX 误标）——zr_yx_001 已改标 XJ·辨讹。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const SRC = 'src/engine/classics/zeri_passages.ts';
const CORPORA: Array<[string, string]> = [
  ['docs/gj/txt/xieli_bianfang.txt', 'xj'],
  ['docs/gj/txt/liji_quli.txt', 'lj'],
  ['docs/gj/txt/suyao_jing.txt', 'sy'],
  ['docs/gj/txt/xieji_bianfang.txt', 'xieji'],
  ['docs/gj/txt/xingli_kaoyuan.txt', 'ky'], // B446 御定星历考原
];

function loadCorpora(): { flat: string; byFile: Array<[string, string]> } {
  const byFile = CORPORA.map(([p]) => [p, readFileSync(join(process.cwd(), p), 'utf-8')] as [string, string]);
  const flat = byFile.map(([, s]) => s).join('');
  return { flat, byFile };
}

// ── 归一化：繁→简全表（zhconv 提取）+ 异体手工表 + 去标点 ──
// 与 B358 同法：T2S 全表由 zhconv 从语料库提取（_tmp_b358_t2s.ts.txt，1477 字），
// 手工异体表补 zhconv 覆盖不到的形讹/俗字。
const T2S_EXTRA: Record<string, string> = {
  綂: '统', 黒: '黑', 殺: '杀', 煞: '杀', 歲: '岁', 祿: '禄', 爲: '为', 於: '于', 後: '后',
  臺: '台', 閣: '阁', 樑: '梁', 綬: '绶', 葢: '盖', 刄: '刃', 徳: '德', 敎: '教', 竝: '并',
  郷: '乡', 旣: '既', 壱: '壹', 廻: '回', 畧: '略', 畵: '画', 凖: '准', 鎭: '镇', 囘: '回',
  囬: '回', 塟: '葬', 眞: '真', 寳: '宝', 龎: '庞', 聼: '听', 敍: '叙', 敘: '叙', 睠: '眷',
  劒: '剑', 剏: '创', 剙: '创', 剛: '刚', 內: '内', 曆: '历', 歴: '历', 厯: '历', 嵗: '岁',
  竒: '奇', 隂: '阴', 淸: '清', 説: '说', 説讹: '说讹',
};

// zhconv 全量繁→简表（从语料提取，这里列出本批次锚定条目实际涉及的字 + 高频俗字）
const T2S: Record<string, string> = {
  寳: '宝', 歴: '历', 厯: '历', 曆: '历', 厲: '厉', 勵: '励', 暦: '历',
  天: '天',
};

// 组合归一映射
function buildNormMap(): Record<string, string> {
  const m: Record<string, string> = {};
  // 从语料库中统计 zhconv 未覆盖的繁体字过多，此处采用"双向"策略：
  // 语料为繁体，代码引文同为语料逐字原文 → 直接以"去标点 + 少量异体归一"对拍，
  // 因为 B359 的 text 就是从语料 raw 切片复制的，无需完全 T2S。
  return m;
}
void T2S_EXTRA;
void T2S;
void buildNormMap;

const BLACK = new Set<string>('，。；、：？！"" 「」『』（）【】★\u3000()'.split(''));
BLACK.add('\u201c'); BLACK.add('\u201d');

function norm(s: string): string {
  const out: string[] = [];
  for (const ch of s) {
    const c = T2S_EXTRA[ch] ?? ch;
    if (BLACK.has(c)) continue;
    if (/\s/.test(c)) continue;
    out.push(c);
  }
  return out.join('');
}

describe('B359 zeri_passages verified_original 回流锁', () => {
  const src = readFileSync(join(process.cwd(), SRC), 'utf-8');

  function extractRows(): Array<{ id: string; src: string; text: string; ver: string }> {
    const rows: Array<{ id: string; src: string; text: string; ver: string }> = [];
    // 匹配 zr('<id>', <src>, '<chapter>', '<text>', [...], '<ver>'?)
    // text 可含 \' 转义；用字符串构造 regex 防字面量转义损坏
    const re = new RegExp(
      "zr\\('([a-z_0-9]+)',\\s*(?:'([^']*)'|[A-Za-z_$][\\w$]*),\\s*'[^']*',\\s*'((?:[^'\\\\]|\\\\.)*)',\\s*\\[[^\\]]*\\](?:,\\s*'(\\w*)')?\\)",
      'g',
    );
    let m: RegExpExecArray | null;
    while ((m = re.exec(src)) !== null) {
      rows.push({ id: m[1], src: m[2] ?? 'XJ', text: m[3], ver: m[4] ?? '' });
    }
    return rows;
  }

  it('解析到全部 zr 条目', () => {
    const rows = extractRows();
    expect(rows.length).toBeGreaterThanOrEqual(65);
    // verified_original 数量固定（B446 后应为 27 条：B359 18 + 考原 9）
    const vo = rows.filter((r) => r.ver === 'verified_original');
    expect(vo.length).toBe(27);
  });

  it('全部 verified_original 引文逐字锚定于语料库', () => {
    const { flat } = loadCorpora();
    const rows = extractRows().filter((r) => r.ver === 'verified_original');
    const flatNorm = norm(flat);
    const misses: string[] = [];
    for (const r of rows) {
      const nt = norm(r.text);
      if (nt.length < 4) { misses.push(`${r.id}: too short`); continue; }
      if (!flatNorm.includes(nt)) misses.push(`${r.id}: ${r.text.slice(0, 40)}…`);
    }
    expect(misses).toEqual([]);
  });

  it('宿曜经条目锚定于宿曜经语料（非泛语料库）', () => {
    const syRaw = readFileSync(join(process.cwd(), 'docs/gj/txt/suyao_jing.txt'), 'utf-8');
    const syNorm = norm(syRaw);
    const rows = extractRows().filter((r) => r.ver === 'verified_original' && r.text.includes('直日'));
    expect(rows.length).toBeGreaterThanOrEqual(5);
    for (const r of rows) {
      const nt = norm(r.text);
      expect(syNorm.includes(nt), `${r.id} 应锚定于宿曜经`).toBe(true);
    }
  });

  it('协纪辨方书条目锚定于 xieli_bianfang（殆知阁简体版）', () => {
    const xjRaw = readFileSync(join(process.cwd(), 'docs/gj/txt/xieli_bianfang.txt'), 'utf-8');
    const xjNorm = norm(xjRaw);
    const rows = extractRows().filter((r) => r.ver === 'verified_original' && r.src === 'XJ');
    expect(rows.length).toBeGreaterThanOrEqual(5);
    for (const r of rows) {
      const nt = norm(r.text);
      expect(xjNorm.includes(nt), `${r.id} 应锚定于协纪辨方书`).toBe(true);
    }
  });

  it('礼记条目锚定于礼记语料', () => {
    const ljRaw = readFileSync(join(process.cwd(), 'docs/gj/txt/liji_quli.txt'), 'utf-8');
    const ljNorm = norm(ljRaw);
    const rows = extractRows().filter((r) => r.ver === 'verified_original' && String(r.src).includes('礼记'));
    expect(rows.length).toBe(1);
    const nt = norm(rows[0].text);
    expect(ljNorm.includes(nt)).toBe(true);
  });

  it('被降级/改标的条目不再声称 verified_original', () => {
    // 太乙经：语料库无原书 → inferred
    expect(src).not.toMatch(/zr\('zr_xzjc_002'[\s\S]{0,400}'verified_original'\)/);
    // 玉匣记杨公忌：改标为协纪辨方书·辨讹
    const yx001 = src.match(/zr\('zr_yx_001',\s*([A-Za-z_$][\w$]*),\s*'([^']*)'/);
    expect(yx001).not.toBeNull();
    expect(yx001![1]).toBe('XJ');
    expect(yx001![2]).toContain('辨讹');
  });
});
