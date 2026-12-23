/**
 * B1448 《演禽通纂》（明·池本理 撰，演禽通纂三校本）语料锁
 * 管线：B1440/B1444/B1446/B1447 同模式——语料逐字锚定 + 元数据 + direct import。
 * 语料：docs/gj/txt/yanqin_tongzan.txt（三校本，768 行 / 30,192 字）
 * 结构：L9-12 凡例 / L13-306 卷上 58 标题节 / L308-758 卷下·鉴形赋 223 诀注单元 / L758 跋。
 * 实装 282 节全量覆盖（标题行由 chapter 承载，卷标记噪音登记跳过）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  yanqinTongzanPassages,
  YANQIN_TONGZAN_TOTAL,
  YANQIN_TONGZAN_JUANSHANG_SECTIONS,
  YANQIN_TONGZAN_JUANXIA_UNITS,
} from '../../src/engine/classics/yanqin_tongzan_passages';

const CORPUS_RAW = readFileSync(
  resolve(__dirname, '../../docs/gj/txt/yanqin_tongzan.txt'),
  'utf-8',
);
const CORPUS = CORPUS_RAW.replace(/\r\n/g, '\n');
const CORPUS_LINES = new Set(
  CORPUS.split('\n').map((l) => l.replace(/　+/g, '').trim()).filter((l) => l.length > 0),
);

const POLLUTION = ['daizhige', '殆知阁', '标题：', '最后修改', 'GitHub', '外部数据库'];

describe('B1448 演禽通纂语料锁', () => {
  it('282 节唯一 ID 与元数据', () => {
    expect(yanqinTongzanPassages).toHaveLength(282);
    expect(YANQIN_TONGZAN_TOTAL).toBe(282);
    expect(YANQIN_TONGZAN_JUANSHANG_SECTIONS).toBe(57);
    expect(YANQIN_TONGZAN_JUANXIA_UNITS).toBe(224);

    const ids = yanqinTongzanPassages.map((p) => p.id);
    expect(new Set(ids).size).toBe(282);
    ids.forEach((id, i) => expect(id).toBe(`YQTZ_${String(i + 1).padStart(3, '0')}`));

    yanqinTongzanPassages.forEach((p) => {
      expect(p.system).toBe('guolao');
      expect(p.source).toBe('演禽通纂');
      expect(p.sourceVerification).toBe('verified_original');
      expect(
        p.chapter === '演禽通纂·凡例' ||
          p.chapter.startsWith('演禽通纂·卷上·') ||
          p.chapter.startsWith('演禽通纂·卷下·'),
      ).toBe(true);
      expect(p.chapter.length).toBeGreaterThan('演禽通纂·'.length);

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
  });

  it('结构抽查：凡例/卷上/卷下/跋关键节', () => {
    const first = yanqinTongzanPassages[0];
    expect(first.chapter).toBe('演禽通纂·凡例');
    expect(first.text).toContain('凡例');

    // L13 卷首题行登记跳过；首节为三十六禽歌诀
    expect(yanqinTongzanPassages[1].chapter).toBe('演禽通纂·卷上·三十六禽歌诀');

    // L213 空标题节并入后节章名抽查
    expect(
      yanqinTongzanPassages.some((p) => p.chapter === '演禽通纂·卷上·大名论·角亢第一'),
    ).toBe(true);

    // 卷上起例/格局抽查
    expect(
      yanqinTongzanPassages.some((p) => p.chapter.includes('消息赋')),
    ).toBe(true);
    expect(
      yanqinTongzanPassages.some((p) => p.chapter.includes('璇玑论')),
    ).toBe(true);

    // 卷下鉴形赋单元：诀行含（ ）夹注，跋收尾
    const juanxia = yanqinTongzanPassages.filter((p) =>
      p.chapter.startsWith('演禽通纂·卷下·鉴形赋'),
    );
    expect(juanxia.length).toBe(224);
    expect(juanxia.some((p) => p.text.includes('（'))).toBe(true);

    const last = yanqinTongzanPassages[281];
    expect(last.chapter).toBe('演禽通纂·卷下·跋');
    expect(last.text).toContain('如鉴之视形');
  });

  it('语料零污染（页头页脚噪音行 L1-8/L760-768 不锚定）', () => {
    // 锚定区（L9-L758）不含污染标记词
    const anchored = CORPUS.split('\n').slice(8, 758).join('\n');
    POLLUTION.forEach((p) => expect(anchored.toLowerCase().includes(p.toLowerCase())).toBe(false));
    yanqinTongzanPassages.forEach((p) => {
      POLLUTION.forEach((w) => expect(p.text.includes(w)).toBe(false));
      POLLUTION.forEach((w) => expect(p.chapter.includes(w)).toBe(false));
    });
  });
});
