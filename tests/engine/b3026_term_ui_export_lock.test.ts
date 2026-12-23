/**
 * B3026 锁：水法/穴法新词条 UI 出口链（knowledge/index 聚合器→getTermById→searchTerms）
 *
 * 背景：B3024/B3025 新增 44+1 词条后，实机探针验证 dev 页面内动态 import
 * knowledge/index 全命中（getTermById 45/45+searchTerms 御街/化生脑/水破天心）。
 * 本锁防聚合器回归：新增分类文件被 index.ts 漏拼、TERM_INDEX 漏建、搜索路由断链。
 * 聚合总数 125（water 56+xue 5+dragon+sand+bazhai+xuankong+liunian+form 69）。
 */
import { describe, it, expect } from 'vitest';
import { ALL_TERMS, TERMS_BY_CATEGORY, getTermById, searchTerms } from '../../src/engine/fengshui/knowledge/index';
import { WATER_TERMS } from '../../src/engine/fengshui/knowledge/terms_water';
import { XUE_TERMS } from '../../src/engine/fengshui/knowledge/terms_xue';

describe('B3026 术语 UI 出口链锁', () => {
  it('聚合器总数与分类分组一致（water 56/xue 5）', () => {
    expect(WATER_TERMS.length).toBe(56);
    expect(XUE_TERMS.length).toBe(5);
    expect(TERMS_BY_CATEGORY.water.length).toBe(56);
    expect(TERMS_BY_CATEGORY.xue.length).toBe(5);
    expect(ALL_TERMS.length).toBe(125);
  });
  it('getTermById 全量命中（新词条逐 id）', () => {
    const NEW_IDS = ['water_bancang', 'water_mingke', 'water_pumian', 'water_chongxin', 'water_shecha', 'water_fantiao', 'water_bazi', 'water_lintou', 'water_lousai', 'water_xingsha', 'water_guotou', 'water_xiepie', 'water_tianchi', 'water_yujie', 'water_jujie', 'water_sanyang', 'water_duichao', 'water_zhengchao', 'water_tianxin', 'water_jiyun', 'water_zhenying', 'water_luchu', 'water_jianghe', 'water_hu', 'water_pingtian', 'water_chitang', 'water_ganliu', 'water_jianquan', 'water_yongquan', 'water_jiquan', 'water_pubu', 'water_liquan', 'water_lengquan', 'water_nuan', 'water_wenquan', 'water_tiexiu', 'water_nijiang', 'water_lengjiang', 'water_chouhui', 'water_hengbao', 'water_tangxiong', 'water_loucao', 'water_angong', 'water_yinzhen', 'xue_huashengnao'];
    for (const id of NEW_IDS) {
      expect(getTermById(id), id).toBeTruthy();
    }
  });
  it('searchTerms 三面路由（名称/别名/定义）', () => {
    expect(searchTerms('御街').map((t) => t.id)).toContain('water_yujie');
    expect(searchTerms('化生脑').map((t) => t.id)).toContain('xue_huashengnao');
    const tc = searchTerms('水破天心').map((t) => t.id);
    expect(tc).toContain('water_chongxin');
    expect(tc).toContain('water_tianxin');
    expect(searchTerms('割脚水').map((t) => t.id)).toContain('water_guotou');
  });
  it('弹卡数据完整性：新词条 definition/judgement/source 非空', () => {
    for (const id of ['water_bancang', 'water_tianchi', 'water_yinzhen', 'xue_huashengnao']) {
      const t = getTermById(id)!;
      expect(t.definition.length).toBeGreaterThan(10);
      expect(t.judgement.length).toBeGreaterThan(6);
      expect(t.source.length).toBeGreaterThan(2);
    }
  });
});
