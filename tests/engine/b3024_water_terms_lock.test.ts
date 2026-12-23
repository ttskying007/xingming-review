/**
 * B3024 锁：水法形名术语库增补（用户反馈阴宅水法缺口，两波共 44 词）
 *
 * 语料锚（用户反馈 2026-10-15，源自水法诸格讲义）：
 * - 第一波 12 词：板仓/鸣珂/瀑面/冲心/射胁/反跳/八字/淋头/漏腮/刑杀/裹头/斜撇
 *   +金城水释义补强（穴前水饶抱如束带=腰带水，主贵显）+冲心 aliases+=穿心水
 * - 第二波 31 词：天池/御街/水聚结/三阳/对朝/正朝/天心/极晕/真应/禄储（位置 10）
 *   江河/湖/平田/池塘/干流/溅泉/涌泉/汲泉/瀑布泉（类型 9）
 *   醴泉/冷泉/暖水/温泉/铁锈/泥浆/冷浆/臭秽（质量 8）
 *   横抱/烫胸/漏槽（形状 3）+暗拱+水之阴阳真性总纲
 * 诚实边界：义理转写 sourceVerification=paraphrased/inferred，不冒充古籍原文；
 * detectable=false 为主（仅知识展示，需人工判断）；「化阴化阳脉穴」未收录（挂账）。
 */
import { describe, it, expect } from 'vitest';
import { WATER_TERMS } from '../../src/engine/fengshui/knowledge/terms_water';
import { ALL_TERMS } from '../../src/engine/fengshui/knowledge/index';

const byId = (id: string) => WATER_TERMS.find((t) => t.id === id);
const allRelatedExist = () => {
  const ids = new Set(ALL_TERMS.map((t) => t.id));
  return WATER_TERMS.flatMap((t) => t.relatedTermIds.filter((r) => !ids.has(r)).map((r) => `${t.id}->${r}`));
};

describe('B3024 水法术语库增补（terms_water 12→56）', () => {
  it('第一波 12 词在位且判语锚点正确', () => {
    for (const id of ['water_bancang', 'water_mingke', 'water_pumian', 'water_chongxin', 'water_shecha', 'water_fantiao', 'water_bazi', 'water_lintou', 'water_lousai', 'water_xingsha', 'water_guotou', 'water_xiepie']) {
      expect(byId(id), id).toBeTruthy();
    }
    expect(byId('water_bancang')!.judgement).toContain('主富');
    expect(byId('water_mingke')!.judgement).toContain('主吉');
    expect(byId('water_pumian')!.judgement).toContain('乐山');
    expect(byId('water_chongxin')!.aliases).toContain('水破天心');
    expect(byId('water_chongxin')!.aliases).toContain('穿心水');
    expect(byId('water_shecha')!.definition).toContain('直来叫射');
    expect(byId('water_xingsha')!.judgement).toContain('平洋');
    expect(byId('water_guotou')!.aliases).toContain('割脚水');
  });
  it('第二波 31 词在位（位置 10+类型 9+质量 8+形状 3+暗拱+总纲）', () => {
    for (const id of ['water_tianchi', 'water_yujie', 'water_jujie', 'water_sanyang', 'water_duichao', 'water_zhengchao', 'water_tianxin', 'water_jiyun', 'water_zhenying', 'water_luchu', 'water_jianghe', 'water_hu', 'water_pingtian', 'water_chitang', 'water_ganliu', 'water_jianquan', 'water_yongquan', 'water_jiquan', 'water_pubu', 'water_liquan', 'water_lengquan', 'water_nuan', 'water_wenquan', 'water_tiexiu', 'water_nijiang', 'water_lengjiang', 'water_chouhui', 'water_hengbao', 'water_tangxiong', 'water_loucao', 'water_angong', 'water_yinzhen']) {
      expect(byId(id), id).toBeTruthy();
    }
  });
  it('金城水释义补强（束带/腰带水主贵显）', () => {
    const jc = byId('water_jincheng')!;
    expect(jc.definition).toContain('束带');
    expect(jc.judgement).toContain('贵显');
  });
  it('关键判语锚点（天池/御街/刑杀平洋分支/总纲三重合参）', () => {
    expect(byId('water_tianchi')!.definition).toContain('人工开凿');
    expect(byId('water_tianchi')!.judgement).toContain('气衰脉散');
    expect(byId('water_yujie')!.judgement).toContain('救贫');
    expect(byId('water_xingsha')!.definition).toContain('平静而缓');
    expect(byId('water_yinzhen')!.definition).toContain('有情');
    expect(byId('water_yinzhen')!.judgement).toContain('三重合参');
    expect(byId('water_angong')!.judgement).toContain('大地');
  });
  it('总数 56+引用完整（对 ALL_TERMS 全集）+无重复 id', () => {
    expect(WATER_TERMS.length).toBe(56);
    expect(allRelatedExist()).toEqual([]);
    const ids = WATER_TERMS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('B3025 化生脑词条（化阴化阳机制，山阳指迷 L128-129 锚）', async () => {
    const { XUE_TERMS } = await import('../../src/engine/fengshui/knowledge/terms_xue');
    const h = XUE_TERMS.find((t) => t.id === 'xue_huashengnao');
    expect(h).toBeTruthy();
    expect(h!.aliases).toContain('化阴化阳');
    expect(h!.definition).toContain('阴化阳');
    expect(h!.definition).toContain('阳化而为阴');
    expect(h!.definition).toContain('呼吸浮沉');
    expect(h!.judgement).toContain('阴煞未化');
    expect(h!.source).toContain('山阳指迷');
    expect(h!.sourceVerification).not.toBe('verified_original');
    expect(h!.detectable).toBe(false);
  });
  it('诚实边界：无 verified_original 冒充', () => {
    for (const t of WATER_TERMS) {
      expect(['verified_original', 'paraphrased', 'inferred', 'developer_note']).toContain(t.sourceVerification);
    }
    // 本批新增 43 词全部为义理转写，不得标记 verified_original
    const NEW_IDS = ['water_bancang', 'water_mingke', 'water_pumian', 'water_chongxin', 'water_shecha', 'water_fantiao', 'water_bazi', 'water_lintou', 'water_lousai', 'water_xingsha', 'water_guotou', 'water_xiepie', 'water_tianchi', 'water_yujie', 'water_jujie', 'water_sanyang', 'water_duichao', 'water_zhengchao', 'water_tianxin', 'water_jiyun', 'water_zhenying', 'water_luchu', 'water_jianghe', 'water_hu', 'water_pingtian', 'water_chitang', 'water_ganliu', 'water_jianquan', 'water_yongquan', 'water_jiquan', 'water_pubu', 'water_liquan', 'water_lengquan', 'water_nuan', 'water_wenquan', 'water_tiexiu', 'water_nijiang', 'water_lengjiang', 'water_chouhui', 'water_hengbao', 'water_tangxiong', 'water_loucao', 'water_angong'];
    for (const id of NEW_IDS) {
      expect(byId(id)!.sourceVerification, id).not.toBe('verified_original');
    }
  });
});
