/**
 * B297 对拍测试：《紫微斗数全书》三论补录
 *
 * 语料锚：docs/gj/txt/ziwei_doushu_quanshu.txt（ziweishuyuan 网页抓取，B153c 采集）
 * 「■ 第345篇 论格星数高下、论人命入格、论人性格何如？」【原文】区直录：
 *   - 论格星数高下：星数九等表 zw_ges_001-010（10 条）
 *   - 论人命入格：bulk zw_qs_095-098 同章已收四句（B293 同位不重录先例），仅补 bulk 未收二句 zw_rmg_001-002
 *   - 论人性格何如：zw_xg_001-004（4 条）
 * 共 16 新条。解释型总纲不挂 rule（红线 5）。
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect } from 'vitest';
import ziweiPassages from '../../src/engine/classics/ziwei_passages';
import { ziweiQuanshuBulk } from '../../src/engine/classics/ziwei_passages_bulk';

const CORPUS_PATH = join(process.cwd(), 'docs/gj/txt/ziwei_doushu_quanshu.txt');
const corpus = readFileSync(CORPUS_PATH, 'utf-8').replace(/\r/g, '');
/** 语料每等一行，多句合并条与语料比对前去换行归一 */
const corpusFlat = corpus.replace(/\n/g, '');

const GES_IDS = Array.from({ length: 10 }, (_, i) => `zw_ges_${String(i + 1).padStart(3, '0')}`);
const RMG_IDS = ['zw_rmg_001', 'zw_rmg_002'];
const XG_IDS = Array.from({ length: 4 }, (_, i) => `zw_xg_${String(i + 1).padStart(3, '0')}`);
const NEW_IDS = [...GES_IDS, ...RMG_IDS, ...XG_IDS];

function get(id: string) {
  const hit = ziweiPassages.find((p) => p.id === id);
  expect(hit, `id ${id} 应存在`).toBeDefined();
  return hit!;
}

describe('B297 三论补录对拍', () => {
  it('16 新条全部存在且 id 唯一', () => {
    const allIds = ziweiPassages.map((p) => p.id);
    expect(new Set(allIds).size).toBe(allIds.length);
    for (const id of NEW_IDS) expect(allIds.filter((x) => x === id).length).toBe(1);
  });

  it('语料直录校验：16 条 text 逐字见于语料【原文】区（多句合并条按去换行归一）', () => {
    for (const id of NEW_IDS) {
      const p = get(id);
      expect(corpusFlat.includes(p.text), `${id} 应直录于语料: ${p.text}`).toBe(true);
    }
  });

  it('语料上下文锚：第345篇标题存在且九等表位于第345篇与第346篇之间', () => {
    const s = corpusFlat.indexOf('■ 第345篇 论格星数高下、论人命入格、论人性格何如');
    const e = corpusFlat.indexOf('■ 第346篇');
    expect(s).toBeGreaterThan(0);
    expect(e).toBeGreaterThan(s);
    for (const id of [...GES_IDS, ...RMG_IDS, ...XG_IDS]) {
      const p = get(id);
      // 篇区内命中即可（语料存在前文重复段，first-occurrence 可能落界外）
      const pos = corpusFlat.indexOf(p.text, s);
      expect(pos, `${id} 应在第345篇区内命中: ${p.text}`).toBeGreaterThan(-1);
      expect(pos).toBeLessThan(e);
    }
  });

  it('章名断言：格星数/人命入格/人性格三组章名正确', () => {
    for (const id of GES_IDS) expect(get(id).chapter).toBe('论格星数高下');
    for (const id of RMG_IDS) expect(get(id).chapter).toBe('论人命入格');
    for (const id of XG_IDS) expect(get(id).chapter).toBe('论人性格何如');
  });

  it('九等表完整性：一至九等九档逐档见于语料与条文集', () => {
    const ranks = ['为第一人臣', '为第二，位至三公', '为第三，位至六卿', '为第四，位至监司', '为第五，位至县令', '为第六，异路前程贵显', '为第七，衣禄丰足', '为第八，衣食无亏', '为第九，辛苦奔波'];
    for (const r of ranks) expect(corpus.includes(r), `九等档「${r}」应见于语料`).toBe(true);
    const gesText = GES_IDS.map((id) => get(id).text).join('');
    for (const r of ranks) expect(gesText.includes(r), `九等档「${r}」应落入 zw_ges 条文`).toBe(true);
  });

  it('bulk 同位不重录：zw_qs_095-098 四句存在于 bulk 且未重复进入主库 zw_ 新条', () => {
    const bulkTargets = [
      '如命入格，庙旺聚吉，科权禄守，上上之命。',
      '不入庙加吉化，科权禄，上次之命。',
      '若居陷地又加杀化忌，为下格之命，不以入格而论也。',
      '又入格不化吉而化凶，只以本命吉凶多寡而断之。',
    ];
    for (const t of bulkTargets) {
      expect(ziweiQuanshuBulk.some((p) => p.text === t), `bulk 应含「${t}」`).toBe(true);
      // 主库 zw_ 段（非 bulk push 进来的）不得重录同文
      const mainHit = ziweiPassages.filter((p) => p.text === t && !ziweiQuanshuBulk.some((b) => b.id === p.id));
      expect(mainHit.length, `同位「${t}」不应重复录入主库 zw_ 段`).toBe(0);
    }
  });

  it('bulk 未收二句补录：语料六句入格章中恰有二句为主库新条', () => {
    const corpusBlock = '如命入格，庙旺聚吉，科权禄守，上上之命。\n不入庙，加吉化吉，科权禄，上次之命。\n不入庙，不加吉，为平常命。\n入庙，不加吉，平等。\n若居陷地，又加杀化忌，为下格之命，不以入格而论也。\n又入格，不化吉而化凶，只以本命吉凶多寡而断之。';
    expect(corpus.includes(corpusBlock)).toBe(true);
    expect(get('zw_rmg_001').text).toBe('不入庙，不加吉，为平常命。');
    expect(get('zw_rmg_002').text).toBe('入庙，不加吉，平等。');
  });

  it('新条均为 verified_original 且不挂 rule（红线 5）', () => {
    for (const id of NEW_IDS) {
      const p = get(id);
      expect(p.sourceVerification).toBe('verified_original');
      expect(p.system).toBe('ziwei');
      expect(p.rule).toBeUndefined();
    }
  });

  it('断句异文照录：bulk「不入庙加吉化」与语料「不入庙，加吉化吉」异文并存（B265 律）', () => {
    const bulk96 = ziweiQuanshuBulk.find((p) => p.id === 'zw_qs_096');
    expect(bulk96?.text).toBe('不入庙加吉化，科权禄，上次之命。');
    expect(corpus.includes('不入庙，加吉化吉，科权禄，上次之命。')).toBe(true);
  });

  it('关键目直证：紫府总起句/富比陶朱/上中下三等收束句', () => {
    expect(get('zw_ges_001').text).toBe('紫府与数相合何如？紫微南北斗中天帝主，天府乃南斗主。');
    expect(get('zw_ges_008').text).toContain('富比陶朱');
    expect(get('zw_ges_010').text).toBe('上中下三等，依理而断也，则上可以知祖宗之源流，而下可以知子孙之昌盛也。');
    expect(get('zw_xg_004').text).toBe('又看金木水火土，生克制化推祥。');
  });
});
