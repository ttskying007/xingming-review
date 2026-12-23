/**
 * B1446 《看命一掌金》（唐·一行禅师撰，明·胡氏文会堂校本）语料锁
 * 管线：B1440/B1443/B1444 同模式——语料逐字锚定 + 元数据 + direct import。
 * 语料：docs/gj/txt/ming_yizhang_jin.txt（殆知阁续藏经本，549 行 / 9,516 字）
 * 结构：L6-42 旧版短篇（序+十识+偈）/ L45-112 新刻十二星 / L114-175 论十二月生 /
 *       L177-200 三十日轮该星 / L202-249 论十二时吉凶 / L251-535 时初中末（35 单元+总注）/
 *       L537-541 五命得病忌日 / L542-545 论十二时歌。93 节行级全量覆盖。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  yizhangJinPassages,
  YIZHANG_JIN_TITLE_META_LINES,
} from '../../src/engine/classics/yizhang_jin_passages';

const CORPUS_RAW = readFileSync(
  resolve(__dirname, '../../docs/gj/txt/ming_yizhang_jin.txt'),
  'utf-8',
);
const CORPUS = CORPUS_RAW.replace(/\r\n/g, '\n');
const CORPUS_LINES = new Set(
  CORPUS.split('\n').map((l) => l.replace(/　+/g, '').trim()).filter((l) => l.length > 0),
);

describe('B1446 看命一掌金语料锁', () => {
  it('93 节逐字锚定与元数据', () => {
    expect(yizhangJinPassages).toHaveLength(93);
    expect(YIZHANG_JIN_TITLE_META_LINES).toBe(3);

    const ids = yizhangJinPassages.map((p) => p.id);
    expect(new Set(ids).size).toBe(93);
    ids.forEach((id, i) => expect(id).toBe(`YZJ_${String(i + 1).padStart(3, '0')}`));

    yizhangJinPassages.forEach((p) => {
      expect(p.system).toBe('bazi');
      expect(p.source).toBe('看命一掌金');
      expect(p.sourceVerification).toBe('verified_original');
      expect(p.chapter.startsWith('看命一掌金·')).toBe(true);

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
    expect(yizhangJinPassages[0].text.startsWith('唐一行禅师云')).toBe(true);
    expect(yizhangJinPassages[0].chapter).toBe('看命一掌金·旧版序');
    expect(yizhangJinPassages[92].text.startsWith('子午卯酉四字高')).toBe(true);
    expect(yizhangJinPassages[92].chapter).toBe('看命一掌金·论十二时歌');
  });

  it('结构分布与关键章节锚', () => {
    const ch = (n: number) => yizhangJinPassages[n - 1].chapter;
    const countByPrefix = (prefix: string) =>
      yizhangJinPassages.filter((p) => p.chapter.startsWith(`看命一掌金·${prefix}`)).length;

    // 旧版十识
    expect(countByPrefix('通天识')).toBe(1);
    expect(countByPrefix('佛法识')).toBe(1);
    expect(ch(1)).toBe('看命一掌金·旧版序');
    expect(ch(2)).toBe('看命一掌金·通天识');
    expect(ch(11)).toBe('看命一掌金·佛法识');
    expect(ch(12)).toBe('看命一掌金·经云偈');
    // 新刻六道十二星（十二星各 1 + 总论）
    const starNames = ['佛道天贵星', '鬼道天厄星', '人道天权星', '畜道天破星', '修罗道天奸星', '仙道天文星', '佛道天福星', '鬼道天驿星', '人道天孤星', '畜道天刃星', '修罗道天艺星', '仙道天寿星'];
    starNames.forEach((s) => expect(countByPrefix(s)).toBe(1));
    expect(ch(13)).toBe('看命一掌金·佛道天贵星');
    expect(ch(24)).toBe('看命一掌金·仙道天寿星');
    expect(ch(25)).toBe('看命一掌金·十二星总论');
    // 论十二月生 12
    expect(countByPrefix('正月生')).toBe(1);
    expect(countByPrefix('十二月生')).toBe(1);
    expect(ch(26)).toBe('看命一掌金·正月生');
    expect(ch(37)).toBe('看命一掌金·十二月生');
    // 三十日轮该星 6
    expect(countByPrefix('三十日轮该星·')).toBe(6);
    expect(ch(38)).toBe('看命一掌金·三十日轮该星·太阳星');
    expect(ch(43)).toBe('看命一掌金·三十日轮该星·太乙星');
    // 论十二时吉凶 12
    expect(countByPrefix('十二时吉凶·')).toBe(12);
    expect(ch(44)).toBe('看命一掌金·十二时吉凶·子时');
    expect(ch(55)).toBe('看命一掌金·十二时吉凶·亥时');
    // 论十二时初中末 35 单元 + 总注
    expect(countByPrefix('时初中末·')).toBe(36);
    expect(ch(56)).toBe('看命一掌金·时初中末·子初');
    expect(ch(90)).toBe('看命一掌金·时初中末·亥末');
    expect(ch(91)).toBe('看命一掌金·时初中末·总注');
    expect(ch(92)).toBe('看命一掌金·推人五命得病忌日');
    expect(ch(93)).toBe('看命一掌金·论十二时歌');

    // 初中末单元：断语首字与章名一致
    yizhangJinPassages.filter((p) => p.chapter.startsWith('看命一掌金·时初中末·') && !p.chapter.endsWith('总注')).forEach((p) => {
      const sub = p.chapter.slice(-1);
      expect(['初', '中', '末']).toContain(sub);
      expect(p.text.startsWith(sub)).toBe(true);
    });
    // 十二星单元：每节含断语行（「此星」或七言歌诀）且为两行结构
    starNames.forEach((s) => {
      const p = yizhangJinPassages.find((q) => q.chapter === `看命一掌金·${s}`);
      expect(p).toBeDefined();
      expect(p!.text.split('\n').length).toBe(2);
      expect(p!.text).toContain('此星');
    });
    // 十识单元：两行支表（子(…)…/午(…)…）
    ['通天识', '福禄识', '成就识'].forEach((s) => {
      const p = yizhangJinPassages.find((q) => q.chapter === `看命一掌金·${s}`);
      expect(p!.text.split('\n').length).toBe(2);
      expect(p!.text).toContain('子(');
    });
  });

  it('无站点噪音污染 + direct import', () => {
    const BAD = ['daizhige', '殆知阁', '标题：', '最后修改', 'GitHub', '外部数据库'];
    yizhangJinPassages.forEach((p) => {
      BAD.forEach((b) => expect(p.text.includes(b)).toBe(false));
      expect(p.text.includes('看命一掌金(终)')).toBe(false);
    });
    // direct import：不入 classics/index.ts loaders
    const idx = readFileSync(resolve(__dirname, '../../src/engine/classics/index.ts'), 'utf-8');
    expect(idx.includes('yizhang_jin_passages')).toBe(false);
    expect(idx.includes('yizhangJinPassages')).toBe(false);
  });
});
