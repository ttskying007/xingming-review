/**
 * B1442 《平沙玉尺辨伪总括歌》（清·姜垚）语料锁
 * 管线：B1438/B1440/B1441 同模式——语料逐字锚定（CRLF 归一化）+ 元数据 + 接线。
 * 语料：docs/gj/txt/pingsha_bianwei.txt（殆知阁底本）
 * 结构：L1-9 站点噪音头 / L10-49 正文 40 节（每节 32 字）/ L52-91 底本完整重复副本 /
 *       L92-100 页脚噪音（标题：/daizhige/GitHub）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  pingshaBianweiPassages,
  PINGSHA_BIANWEI_DUPLICATE_COPIES,
} from '../../src/engine/fengshui/passages/pingsha_bianwei';
import { allFengshuiPassages, fengshuiPassagesBySource } from '../../src/engine/fengshui/passages/index';

const CORPUS_RAW = readFileSync(
  resolve(__dirname, '../../docs/gj/txt/pingsha_bianwei.txt'),
  'utf-8',
);
const CORPUS = CORPUS_RAW.replace(/\r\n/g, '\n');

describe('B1442 平沙玉尺辨伪语料锁', () => {
  it('40 节逐字锚定与元数据', () => {
    expect(pingshaBianweiPassages).toHaveLength(40);

    const ids = pingshaBianweiPassages.map((p) => p.id);
    expect(new Set(ids).size).toBe(40);
    ids.forEach((id, i) => expect(id).toBe(`PSBW_${String(i + 1).padStart(3, '0')}`));

    pingshaBianweiPassages.forEach((p) => {
      expect(p.sourceVerification).toBe('verified_original');
      expect(p.school).toBe('xuankong');
      expect(p.chapter).toBe('平沙玉尺辨伪总括歌');
      expect(p.keywords.length).toBeGreaterThanOrEqual(1);
      p.keywords.forEach((k) => expect(p.text.includes(k)).toBe(true));
      expect(p.text).toHaveLength(32); // 每节七言四联句
      expect(CORPUS.includes(p.text)).toBe(true);
    });

    // 头尾锚
    expect(pingshaBianweiPassages[0].text.startsWith('万卷地书总失真')).toBe(true);
    expect(pingshaBianweiPassages[39].text.startsWith('由此家家无好坟')).toBe(true);
    expect(pingshaBianweiPassages[39].text.endsWith('免使苍生遭毒药。')).toBe(true);

    // 无头尾噪音污染
    const polluted = ['daizhige', '标题：', '殆知阁', '最后修改', 'GitHub', '外部数据库', '维基共享'];
    pingshaBianweiPassages.forEach((p) => {
      polluted.forEach((bad) => expect(p.text.includes(bad)).toBe(false));
    });
  });

  it('底本重复副本诚实登记与辨伪主题覆盖', () => {
    // 底本 L52-91 为正文完整重复副本（殆知阁伪迹），实装仅取唯一正文
    expect(PINGSHA_BIANWEI_DUPLICATE_COPIES).toBe(2);
    expect(CORPUS.split('万卷地书总失真').length - 1).toBe(2);

    const all = pingshaBianweiPassages.map((p) => p.text).join('');
    // 辨伪总纲与诸谬批判
    expect(all.includes('平沙玉尺最堪嗔')).toBe(true);
    expect(all.includes('直泻直奔名漏髓')).toBe(true);
    expect(all.includes('劝君莫听此胡言')).toBe(true);
    expect(all.includes('三吉六秀有何功')).toBe(true);
    expect(all.includes('安有长生及官旺')).toBe(true);
    expect(all.includes('堪笑三合及双山')).toBe(true);
    // 真诠正面立论
    expect(all.includes('阴阳指气不指方')).toBe(true);
    expect(all.includes('四水四卦逐元轮')).toBe(true);
    expect(all.includes('阴阳妙处全须逆')).toBe(true);
    // 公位分房之谬与收束
    expect(all.includes('世人信此争房分')).toBe(true);
    expect(all.includes('分房盖为分阳宅')).toBe(true);
    expect(all.includes('免使苍生遭毒药')).toBe(true);
    // 作者与传承锚（噪音头外正文内无「会稽姜垚」字样，标题行登记）
    expect(CORPUS.includes('会稽姜垚汝 撰')).toBe(true);
  });

  it('index.ts 接线：import / 聚合 / bySource', () => {
    expect(fengshuiPassagesBySource['平沙玉尺辨伪']).toBeDefined();
    expect(fengshuiPassagesBySource['平沙玉尺辨伪']).toHaveLength(40);
    const wired = allFengshuiPassages.filter((p) => p.id.startsWith('PSBW_'));
    expect(wired).toHaveLength(40);
  });
});
