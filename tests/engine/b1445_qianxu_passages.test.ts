/**
 * B1445 《潜虚》（宋·司马光）+《潜虚发微论》（宋·张敦实）语料锁
 * 管线：B1440/B1443/B1444 同模式——语料逐字锚定 + 元数据 + direct import。
 * 语料：docs/gj/txt/qianxu.txt（1,074 字 6 节）/ qianxu_falun.txt（4,805 字 9 论）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { qianxuPassages } from '../../src/engine/classics/qianxu_passages';
import { qianxuFalunPassages } from '../../src/engine/classics/qianxu_falun_passages';

const stripNl = (s: string) => s.replace(/\r\n/g, '\n');

const QX_BODY = stripNl(
  readFileSync(resolve(__dirname, '../../docs/gj/txt/qianxu.txt'), 'utf-8'),
).split('\n')[4];
const FL_BODY = stripNl(
  readFileSync(resolve(__dirname, '../../docs/gj/txt/qianxu_falun.txt'), 'utf-8'),
).split('\n')[4];

describe('B1445 潜虚/发微论语料锁', () => {
  it('潜虚 6 节逐字锚定（全节拼接==正文）', () => {
    expect(qianxuPassages).toHaveLength(6);
    const ids = qianxuPassages.map((p) => p.id);
    ids.forEach((id, i) => expect(id).toBe(`QX_${String(i + 1).padStart(3, '0')}`));
    // 全节拼接 == 底本正文（无遗漏无改动）
    expect(qianxuPassages.map((p) => p.text).join('')).toBe(QX_BODY);

    const chaps = qianxuPassages.map((p) => p.chapter);
    expect(chaps).toEqual(['总序', '气图', '体图', '性图', '名图', '命图']);

    qianxuPassages.forEach((p) => {
      expect(p.system).toBe('huangji');
      expect(p.source).toBe('潜虚');
      expect(p.sourceVerification).toBe('verified_original');
      expect(p.keywords.length).toBeGreaterThanOrEqual(1);
      p.keywords.forEach((k) => expect(p.text.includes(k)).toBe(true));
    });

    // 章节锚：除总序外各节以「X图●」开头；气图节仅存标题（底本原貌）
    expect(qianxuPassages[0].text.startsWith('万物皆祖于虚')).toBe(true);
    expect(qianxuPassages[1].text).toBe('气图●　　');
    [1, 2, 3, 4, 5].forEach((i) => {
      expect(qianxuPassages[i].text.startsWith(`${chaps[i]}●`)).toBe(true);
    });
    // 诚实登记：OCR 缺字 ? 原样保留
    expect(QX_BODY.includes('正顺?坠之大谊也')).toBe(true);
    expect(qianxuPassages.map((p) => p.text).join('')).toContain('正顺?坠之大谊也');
  });

  it('发微论 9 节逐字锚定（全节拼接==正文）', () => {
    expect(qianxuFalunPassages).toHaveLength(9);
    const ids = qianxuFalunPassages.map((p) => p.id);
    ids.forEach((id, i) => expect(id).toBe(`QXFL_${String(i + 1).padStart(3, '0')}`));
    expect(qianxuFalunPassages.map((p) => p.text).join('')).toBe(FL_BODY);

    const chaps = qianxuFalunPassages.map((p) => p.chapter);
    expect(chaps).toEqual([
      '总论', '元以准易虚以拟元论', '气论', '体论', '性论', '名论', '变论', '行论', '蓍论',
    ]);

    qianxuFalunPassages.forEach((p) => {
      expect(p.system).toBe('huangji');
      expect(p.source).toBe('潜虚发微论');
      expect(p.sourceVerification).toBe('verified_original');
      expect(p.keywords.length).toBeGreaterThanOrEqual(1);
      p.keywords.forEach((k) => expect(p.text.includes(k)).toBe(true));
    });

    // 首尾锚
    expect(qianxuFalunPassages[0].text.startsWith('潜虚总论　　有物混成先天地生')).toBe(true);
    expect(qianxuFalunPassages[8].text.startsWith('　　蓍论')).toBe(true);
    // 主题锚：蓍法虚七十五用七十/律吕变论
    expect(FL_BODY.includes('虚数七十有五其用七十分二')).toBe(true);
  });

  it('无噪音污染与 direct import 登记', () => {
    [qianxuPassages, qianxuFalunPassages].forEach((ps) => {
      ps.forEach((p) => {
        ['daizhige', '标题：', '殆知阁', '最后修改', 'GitHub'].forEach((bad) =>
          expect(p.text.includes(bad)).toBe(false),
        );
      });
    });
    expect(qianxuPassages.every((p) => p.source === '潜虚')).toBe(true);
    expect(qianxuFalunPassages.every((p) => p.source === '潜虚发微论')).toBe(true);
  });
});
