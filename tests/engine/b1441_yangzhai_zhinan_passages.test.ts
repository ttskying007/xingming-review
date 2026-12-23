/**
 * B1441 《阳宅指南》（明末清初·蒋大鸿）语料锁
 * 管线：B1438/B1440 同模式——语料逐字锚定（CRLF 归一化）+ 元数据 + 接线。
 * 语料：docs/gj/txt/yangzhai_zhinan.txt（殆知阁底本）
 * 结构：L1-8 站点噪音头 / L9 主歌诀 4988 字（48 节，全角双空格分隔）/ L10 天元歌标题 /
 *       L11-21 天元歌·第四 11 节 / L22-31 页脚噪音（标题：/daizhige/GitHub）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { yangzhaiZhinanPassages } from '../../src/engine/fengshui/passages/yangzhai_zhinan';
import { allFengshuiPassages, fengshuiPassagesBySource } from '../../src/engine/fengshui/passages/index';

const CORPUS_RAW = readFileSync(
  resolve(__dirname, '../../docs/gj/txt/yangzhai_zhinan.txt'),
  'utf-8',
);
const CORPUS = CORPUS_RAW.replace(/\r\n/g, '\n');

describe('B1441 阳宅指南语料锁', () => {
  it('59 条（48 歌诀 + 11 天元歌）逐字锚定与元数据', () => {
    expect(yangzhaiZhinanPassages).toHaveLength(59);

    // ID 连续唯一
    const ids = yangzhaiZhinanPassages.map((p) => p.id);
    expect(new Set(ids).size).toBe(59);
    ids.forEach((id, i) => expect(id).toBe(`YZZN_${String(i + 1).padStart(3, '0')}`));

    // 章节分布：001-048 阳宅指南 / 049-059 天元歌·第四
    yangzhaiZhinanPassages.forEach((p, i) => {
      expect(p.sourceVerification).toBe('verified_original');
      expect(p.school).toBe('xuankong');
      expect(p.chapter.length).toBeGreaterThan(0);
      expect(p.keywords.length).toBeGreaterThanOrEqual(1);
      // keywords 均为 text 子串（防臆造词）
      p.keywords.forEach((k) => expect(p.text.includes(k)).toBe(true));
      // 逐字锚定（L9 正文或 L11-21 天元歌均含该条全文）
      expect(CORPUS.includes(p.text)).toBe(true);
      expect(i < 48 ? p.chapter : p.chapter).toBeTruthy();
    });
    yangzhaiZhinanPassages.slice(0, 48).forEach((p) => expect(p.chapter).toBe('阳宅指南'));
    yangzhaiZhinanPassages.slice(48).forEach((p) => expect(p.chapter).toBe('天元歌·第四'));

    // 头尾锚
    expect(yangzhaiZhinanPassages[0].text.startsWith('第一要诀看宅命')).toBe(true);
    expect(yangzhaiZhinanPassages[47].text).toBe('入宅依此论衰旺，此诀分房是的传。');
    expect(yangzhaiZhinanPassages[48].text.startsWith('人生最重是阳基')).toBe(true);
    expect(yangzhaiZhinanPassages[58].text.startsWith('阴居荫骨及儿孙')).toBe(true);

    // 无头尾噪音污染
    const polluted = ['daizhige', '标题：', '殆知阁', '最后修改', 'GitHub', '外部数据库'];
    yangzhaiZhinanPassages.forEach((p) => {
      polluted.forEach((bad) => expect(p.text.includes(bad)).toBe(false));
    });

    // 天元歌标题行在语料中存在（章节锚）
    expect(CORPUS.includes('蒋大鸿《天元歌、第四》论阳宅')).toBe(true);
  });

  it('关键主题覆盖：五要诀/门路分房/双龙格/天元歌总纲', () => {
    const all = yangzhaiZhinanPassages.map((p) => p.text).join('');
    // 第一至第五要诀
    expect(CORPUS.includes('第一要诀看宅命')).toBe(true);
    expect(CORPUS.includes('第二要诀看宅体')).toBe(true);
    expect(CORPUS.includes('第三要诀看生向')).toBe(true);
    expect(CORPUS.includes('第四要诀辅粥星')).toBe(true); // 底本原貌（辅弼之 OCR 变体），逐字保留
    expect(CORPUS.includes('第五开门引路诀')).toBe(true);
    // 门路/水法主题
    expect(all.includes('路在生方致百福')).toBe(true);
    expect(all.includes('我为指出双龙格')).toBe(true);
    expect(all.includes('四水归朝会四龙')).toBe(true);
    expect(all.includes('若然地是匹偶形')).toBe(true);
    // 天元歌总纲与收束
    expect(all.includes('人生最重是阳基，却与坟莹福力齐')).toBe(true);
    expect(all.includes('阴居荫骨及儿孙，阳宅氛氤及此身')).toBe(true);
    // 八宅批判段（游年/大士传流）
    expect(all.includes('天医福德莫安排')).toBe(true);
  });

  it('index.ts 接线：import / 聚合 / bySource', () => {
    expect(fengshuiPassagesBySource['阳宅指南']).toBeDefined();
    expect(fengshuiPassagesBySource['阳宅指南']).toHaveLength(59);
    const wired = allFengshuiPassages.filter((p) => p.id.startsWith('YZZN_'));
    expect(wired).toHaveLength(59);
  });
});
