/**
 * B1447 《玉照神应真经》（旧题晋·郭璞撰 / 卷首题记徐子平注 / 注解卷题张颙注）语料锁
 * 管线：B1440/B1444/B1446 同模式——语料逐字锚定 + 元数据 + direct import。
 * 语料：docs/gj/txt/yuzhao_shenying.txt（殆知阁本，628 行 / 15,896 字）
 * 结构：L9 总目 / L11-210 歌诀总纲 200 句 / L213-618 注解 194 个诀+注单元 / L619-628 页脚噪音。
 * 实装 245 节：总目 1 + 总纲 50（4 句/组）+ 注解 194 单元（行级逐字锚定）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  yuzhaoShenyingPassages,
  YUZHAO_SHENYING_ZONG_MU_LINE,
  YUZHAO_SHENYING_GK_VERSES,
  YUZHAO_SHENYING_ZHUJIE_UNITS,
  YUZHAO_SHENYING_ZHUJIE_MISSING_GK,
} from '../../src/engine/classics/yuzhao_shenying_passages';

const CORPUS_RAW = readFileSync(
  resolve(__dirname, '../../docs/gj/txt/yuzhao_shenying.txt'),
  'utf-8',
);
const CORPUS = CORPUS_RAW.replace(/\r\n/g, '\n');
const CORPUS_LINES = new Set(
  CORPUS.split('\n').map((l) => l.replace(/　+/g, '').trim()).filter((l) => l.length > 0),
);
const lines = CORPUS.split('\n');

describe('B1447 玉照神应真经语料锁', () => {
  it('245 节逐字锚定与元数据', () => {
    expect(yuzhaoShenyingPassages).toHaveLength(245);
    expect(YUZHAO_SHENYING_ZONG_MU_LINE).toBe(9);
    expect(YUZHAO_SHENYING_GK_VERSES).toBe(200);
    expect(YUZHAO_SHENYING_ZHUJIE_UNITS).toBe(194);
    expect(YUZHAO_SHENYING_ZHUJIE_MISSING_GK).toEqual([7, 31, 67, 68, 120, 185]);

    const ids = yuzhaoShenyingPassages.map((p) => p.id);
    expect(new Set(ids).size).toBe(245);
    ids.forEach((id, i) => expect(id).toBe(`YZSY_${String(i + 1).padStart(3, '0')}`));

    yuzhaoShenyingPassages.forEach((p) => {
      expect(p.system).toBe('bazi');
      expect(p.source).toBe('玉照神应真经');
      expect(p.sourceVerification).toBe('verified_original');
      expect(
        p.chapter === '玉照神应真经·总目' ||
          p.chapter === '玉照神应真经·歌诀总纲' ||
          p.chapter.startsWith('玉照神应真经注·节'),
      ).toBe(true);

      // 行级逐字锚定：text 每行均为底本原行（全角缩进剥离后）
      const rows = p.text.split('\n');
      expect(rows.length).toBeGreaterThanOrEqual(1);
      rows.forEach((r) => {
        const s = r.replace(/　+/g, '').trim();
        expect(s.length).toBeGreaterThan(0);
        expect(CORPUS_LINES.has(s)).toBe(true);
      });

      expect(p.keywords.length).toBeGreaterThanOrEqual(1);
      p.keywords.forEach((k) => expect(p.text.includes(k)).toBe(true));
    });

    // 首尾锚
    expect(yuzhaoShenyingPassages[0].chapter).toBe('玉照神应真经·总目');
    expect(yuzhaoShenyingPassages[0].text.startsWith('四阳俱立')).toBe(true);
    expect(yuzhaoShenyingPassages[1].chapter).toBe('玉照神应真经·歌诀总纲');
    expect(yuzhaoShenyingPassages[1].text.startsWith('四阳俱立')).toBe(true);
    expect(yuzhaoShenyingPassages[50].chapter).toBe('玉照神应真经·歌诀总纲');
    expect(yuzhaoShenyingPassages[51].chapter).toBe('玉照神应真经注·节1');
    const last = yuzhaoShenyingPassages[244];
    expect(last.chapter).toBe('玉照神应真经注·节194');
    expect(last.text).toContain('干伤头面之灾');
    expect(last.text).toContain('肢为患。');

    // 总目全量：YZSY_001 == L9 原行
    const mu = lines[YUZHAO_SHENYING_ZONG_MU_LINE - 1].replace(/　+/g, '').trim();
    expect(yuzhaoShenyingPassages[0].text).toBe(mu);
  });

  it('结构分布与关键章节锚', () => {
    const gk = yuzhaoShenyingPassages.filter((p) => p.chapter === '玉照神应真经·歌诀总纲');
    expect(gk).toHaveLength(50);
    // 总纲 4 句一组，全 50 组共 200 行诀
    gk.forEach((p) => expect(p.text.split('\n')).toHaveLength(4));
    expect(gk.map((p) => p.text.split('\n').length).reduce((a, b) => a + b, 0)).toBe(200);
    // 总纲首组/尾组锚
    expect(gk[0].text.split('\n')[0]).toBe('四阳俱立、定知难有阴尊。');
    expect(gk[49].text.split('\n')[3]).toBe('干伤定头目之灾、支损为四肢之患。');

    const zhu = yuzhaoShenyingPassages.filter((p) => p.chapter.startsWith('玉照神应真经注·节'));
    expect(zhu).toHaveLength(194);
    // 注解单元首节（节1-9 带全角数字节号行，数字行不入 text）
    expect(zhu[0].text.startsWith('阳俱立，定知难有阴尊。')).toBe(true);
    expect(zhu[0].text.split('\n').length).toBe(2);
    // 注行均为底本行（由锁1行级锚定覆盖），注解单元至少含诀行 1 行
    zhu.forEach((p) => expect(p.text.split('\n').length).toBeGreaterThanOrEqual(1));
    // 无注单元诚实保留（仅诀行）
    const verseOnly = zhu.filter((p) => p.text.split('\n').length === 1);
    expect(verseOnly.length).toBeGreaterThanOrEqual(1);
    // 关键注解锚：注解编号跳过总纲 gk#7（三犯月胎缺），故 丙戊丁甲=节7 / 魁罡=节8 / 尾节 干伤头面
    expect(zhu[6].text).toContain('丙戊丁甲时连戌亥，道士僧人。');
    expect(zhu[7].text).toContain('魁罡见其往来加临，狱官屠讼。');
  });

  it('无站点噪音污染 + direct import', () => {
    const BAD = ['daizhige', '殆知阁', '标题：', '最后修改', 'GitHub', '外部数据库', '首页 | 目录浏览'];
    yuzhaoShenyingPassages.forEach((p) => {
      BAD.forEach((b) => expect(p.text.includes(b)).toBe(false));
    });
    // direct import：不入 classics/index.ts loaders
    const idx = readFileSync(resolve(__dirname, '../../src/engine/classics/index.ts'), 'utf-8');
    expect(idx.includes('yuzhao_shenying_passages')).toBe(false);
    expect(idx.includes('yuzhaoShenyingPassages')).toBe(false);
  });
});
