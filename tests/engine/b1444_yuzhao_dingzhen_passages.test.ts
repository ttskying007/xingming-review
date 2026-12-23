/**
 * B1444 《玉照定真经》（旧题晋·郭璞撰/张颙注）语料锁
 * 管线：B1440/B1443 同模式——语料逐字锚定 + 元数据 + direct import。
 * 语料：docs/gj/txt/yuzhao_dingzhen.txt（殆知阁四库本）
 * 结构：L1-7 站点噪音头 / L8-14 四库提要前置（跳过登记）/ L15+L16 连续正文（换行截断拼接）/
 *       L17-25 页脚噪音。正文 15,527 字切 259 节「诀句+【注】」单元。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  yuzhaoDingzhenPassages,
  YUZHAO_DINGZHEN_FRONT_MATTER_LINES,
  YUZHAO_DINGZHEN_BODY_LINE_JOIN,
} from '../../src/engine/classics/yuzhao_dingzhen_passages';

const CORPUS_RAW = readFileSync(
  resolve(__dirname, '../../docs/gj/txt/yuzhao_dingzhen.txt'),
  'utf-8',
);
const CORPUS = CORPUS_RAW.replace(/\r\n/g, '\n');
const lines = CORPUS.split('\n');
// L15+L16 拼接正文（YZDZ_BODY_LINE_JOIN=2 登记）
const BODY = lines[14] + lines[15];

describe('B1444 玉照定真经语料锁', () => {
  it('259 节逐字锚定与元数据', () => {
    expect(yuzhaoDingzhenPassages).toHaveLength(259);
    expect(YUZHAO_DINGZHEN_FRONT_MATTER_LINES).toBe(7);
    expect(YUZHAO_DINGZHEN_BODY_LINE_JOIN).toBe(2);

    const ids = yuzhaoDingzhenPassages.map((p) => p.id);
    expect(new Set(ids).size).toBe(259);
    ids.forEach((id, i) => expect(id).toBe(`YZDZ_${String(i + 1).padStart(3, '0')}`));

    // 全节拼接 == 拼接正文（逐字全量覆盖，无遗漏无改动）
    expect(yuzhaoDingzhenPassages.map((p) => p.text).join('')).toBe(BODY);

    yuzhaoDingzhenPassages.forEach((p) => {
      expect(p.system).toBe('bazi');
      expect(p.source).toBe('玉照定真经');
      expect(p.chapter).toBe('玉照定真经·张颙注');
      expect(p.sourceVerification).toBe('verified_original');
      expect(p.keywords.length).toBeGreaterThanOrEqual(1);
      p.keywords.forEach((k) => expect(p.text.includes(k)).toBe(true));
      expect(p.text.includes('【')).toBe(true); // 每节含张颙注
      expect(p.text.length).toBeGreaterThanOrEqual(13);
    });

    // 首尾锚
    expect(yuzhaoDingzhenPassages[0].text.startsWith('卦逢生气天德合世世长年【注云')).toBe(true);
    expect(yuzhaoDingzhenPassages[258].text.endsWith('谨须照下细推呈')).toBe(true);

    // 无噪音污染（页脚/前置四库馆臣案语不入正文）
    const polluted = ['daizhige', '标题：', '殆知阁', '最后修改', 'GitHub', '钦定四库全书', '纪昀'];
    yuzhaoDingzhenPassages.forEach((p) => {
      polluted.forEach((bad) => expect(p.text.includes(bad)).toBe(false));
    });
  });

  it('命理主题覆盖：吉凶诀/疾病诀/六亲诀/干神将星', () => {
    const all = yuzhaoDingzhenPassages.map((p) => p.text).join('');
    // 开篇长生诀
    expect(all.includes('卦逢生气天德合')).toBe(true);
    // 疾病诀（经典段）
    expect(all.includes('丙丁亥子投于江水沟河')).toBe(true);
    expect(all.includes('水土同来寅夘平生隔气风痰')).toBe(true);
    // 六亲/门户诀
    expect(all.includes('月胎嵗合祖立他门')).toBe(true);
    expect(all.includes('甲乙壬癸全逢女作烟花之色')).toBe(true);
    // 干神（十二天将）诀
    expect(all.includes('青龙与六合逢金男女尊人之祸')).toBe(true);
    expect(all.includes('太阴失路平生妇女之忧')).toBe(true);
    // 僧道诀
    expect(all.includes('丙戊丁甲时运戌亥道士僧人')).toBe(true);
  });

  it('OCR 异体诚实保留与 direct import 登记', () => {
    const all = yuzhaoDingzhenPassages.map((p) => p.text).join('');
    // 底本 OCR 异体字原貌保留（夘=卯/尅=克/嵗=岁/隂=阴/顔=颜），不修字
    expect(all.includes('夘')).toBe(true);
    expect(all.includes('尅')).toBe(true);
    expect(all.includes('嵗')).toBe(true);
    expect(all.includes('隂')).toBe(true);
    // direct import 管线：source 一致
    expect(yuzhaoDingzhenPassages.every((p) => p.source === '玉照定真经')).toBe(true);
    // 四库提要前置行在语料中存在（登记依据）
    expect(CORPUS.includes('旧本题晋郭璞撰张颙注')).toBe(true);
  });
});
