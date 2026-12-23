/**
 * B1443 《定命录》（唐·吕道生）命例语证库锁
 * 管线：B1440 同模式——语料逐字锚定 + 元数据 + direct import（不入 classics/index.ts loaders）。
 * 语料：docs/gj/txt/ming_dingming_lu.txt（底本 12 人 18 段命验故事）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { dingmingLuPassages } from '../../src/engine/classics/dingming_lu_passages';

const CORPUS_RAW = readFileSync(
  resolve(__dirname, '../../docs/gj/txt/ming_dingming_lu.txt'),
  'utf-8',
);
const CORPUS = CORPUS_RAW.replace(/\r\n/g, '\n');
const strip = (s: string) => s.replace(/^　+|　+$/g, '').trim();

describe('B1443 定命录语证锁', () => {
  it('18 段（12 人）逐字锚定与元数据', () => {
    expect(dingmingLuPassages).toHaveLength(18);

    const ids = dingmingLuPassages.map((p) => p.id);
    expect(new Set(ids).size).toBe(18);
    ids.forEach((id, i) => expect(id).toBe(`DML_${String(i + 1).padStart(3, '0')}`));

    dingmingLuPassages.forEach((p) => {
      expect(p.system).toBe('bazi');
      expect(p.source).toBe('定命录');
      expect(p.sourceVerification).toBe('verified_original');
      expect(p.chapter.length).toBeGreaterThan(0);
      expect(p.keywords.length).toBeGreaterThanOrEqual(1);
      p.keywords.forEach((k) => expect(p.text.includes(k)).toBe(true));
      // 逐字锚定（段首全角缩进剥离后仍为底本连续子串）
      expect(CORPUS.includes(p.text)).toBe(true);
      expect(p.text.startsWith('　')).toBe(false); // 缩进已剥离
    });

    // 章节分布：段文昌 3 段 / 沈七 2 段 / 崔朴 4 段 / 其余各 1 段
    const byCh = new Map<string, number>();
    dingmingLuPassages.forEach((p) => byCh.set(p.chapter, (byCh.get(p.chapter) ?? 0) + 1));
    expect(byCh.get('王超')).toBe(1);
    expect(byCh.get('宋恽')).toBe(1);
    expect(byCh.get('段文昌')).toBe(3);
    expect(byCh.get('沈七')).toBe(2);
    expect(byCh.get('安禄山')).toBe(1);
    expect(byCh.get('李淳风')).toBe(1);
    expect(byCh.get('杨贵妃')).toBe(1);
    expect(byCh.get('玄宗')).toBe(1);
    expect(byCh.get('李太尉军士')).toBe(1);
    expect(byCh.get('五原将校')).toBe(1);
    expect(byCh.get('崔朴')).toBe(4);
    expect(byCh.get('贾直言妻')).toBe(1);

    // 无页脚污染
    const polluted = ['daizhige', '标题：', '殆知阁', '最后修改', 'GitHub'];
    dingmingLuPassages.forEach((p) => {
      polluted.forEach((bad) => expect(p.text.includes(bad)).toBe(false));
    });
  });

  it('命验主题覆盖：禄命预言/卜卦/相气/诗谶', () => {
    const all = dingmingLuPassages.map((p) => p.text).join('');
    // 沈七六爻卜卦二则（纯乾卦变观卦）
    expect(all.includes('得纯乾卦')).toBe(true);
    // 李淳风相气
    expect(all.includes('天子气')).toBe(true);
    // 段文昌诗谶
    expect(all.includes('梨花初发杏花初')).toBe(true);
    // 禄命预言锚
    expect(all.includes('命薄')).toBe(true);
    // 首尾条锚
    expect(dingmingLuPassages[0].text.startsWith('王超者')).toBe(true);
    expect(dingmingLuPassages[17].text.startsWith('贾直言妻')).toBe(true);
  });

  it('corpus 直引与诚实登记常量', () => {
    // direct import 管线：文件存在且导出可引用（无 loader 注册断言由接线测试保证不变更）
    expect(dingmingLuPassages.every((p) => p.source === '定命录')).toBe(true);
    // 底本标题行与作者行存在（登记依据）
    expect(CORPUS.includes('《定命录》')).toBe(true);
    expect(CORPUS.includes('吕道生')).toBe(true);
  });
});
