/**
 * B1431 永久测试：《青乌经》殆知阁底本补遗（方向⑥·古籍条文未收录，B1418 清单承接）
 *
 * 比对审计：主体已由 qingwu_zangjing.ts（青乌先生葬经 QWZJ_001-016，堪舆集成本）覆盖，
 * 本批补殆知阁底本缺失 4 段（议论总纲/虾蟆老蚌/折藕贯丝/公侯诸地品目）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { qingwuJingSuppPassages, QINGWU_JING_SUPP_ANCHORS } from '../../src/engine/fengshui/passages/qingwu_jing_supp.ts';
import { allFengshuiPassages } from '../../src/engine/fengshui/passages/index.ts';
import { qingwuZangjingPassages } from '../../src/engine/fengshui/passages/qingwu_zangjing.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf-8');
const strip = (s: string) => s.replace(/\s+/g, '');

// 殆知阁底本全文（去空白归一）
const body = strip(read('docs/gj/txt/qingwu_jing.txt'));

describe('B1431 青乌经补遗接通', () => {
  it('锁1：4 段逐字命中殆知阁底本 + 互补不重复（不在 QWZJ 任何条文中）', () => {
    expect(qingwuJingSuppPassages).toHaveLength(4);
    const qzTexts = qingwuZangjingPassages.map(p => strip(p.text));
    for (const p of qingwuJingSuppPassages) {
      expect(p.text.length).toBeGreaterThanOrEqual(19);
      // 逐字 in-body（防臆造）
      expect(body.includes(strip(p.text))).toBe(true);
      // 互补：补遗段首 10 字不得出现在 QWZJ 任何条文（真实缺口，非重复收录）
      const head = strip(p.text).slice(0, 10);
      for (const qz of qzTexts) expect(qz.includes(head)).toBe(false);
    }
    // 边界锚定
    expect(qingwuJingSuppPassages[0].text.startsWith('无其始也')).toBe(true);
    expect(qingwuJingSuppPassages[0].text.endsWith('理无越斯')).toBe(true);
    expect(qingwuJingSuppPassages[1].text.startsWith('虾蟆老蚌')).toBe(true);
    expect(qingwuJingSuppPassages[3].text.startsWith('公侯之地')).toBe(true);
    expect(qingwuJingSuppPassages[3].text.endsWith('神灵所主')).toBe(true);
    // 关键主题
    expect(qingwuJingSuppPassages[1].text).toContain('隐隐隆隆');
    expect(qingwuJingSuppPassages[2].text).toContain('障空补缺');
    expect(qingwuJingSuppPassages[3].text).toContain('捍门高峙');
    expect(qingwuJingSuppPassages[3].text).toContain('文笔插耳');
    expect(qingwuJingSuppPassages[3].text).toContain('乱如散钱');
  });

  it('锁2：防伪锚点唯一 + ID 唯一 + 元数据（chapter/school/verified_original）', () => {
    expect(QINGWU_JING_SUPP_ANCHORS).toHaveLength(4);
    for (const a of QINGWU_JING_SUPP_ANCHORS) expect(body.split(a)).toHaveLength(2);
    const ids = qingwuJingSuppPassages.map(p => p.id);
    expect(ids).toEqual(['QWJ_001', 'QWJ_002', 'QWJ_003', 'QWJ_004']);
    const chapters = qingwuJingSuppPassages.map(p => p.chapter);
    expect(chapters).toEqual(['上篇', '上篇', '下篇', '下篇']);
    for (const p of qingwuJingSuppPassages) {
      expect(p.sourceVerification).toBe('verified_original');
      expect(p.school).toBe('luantou');
      // B1431 时代为纯语料口径；B1450 红线后改为：至少 1 条挂规则（QWJ_002 平洋探源），其余仍纯语料
      const ruled = qingwuJingSuppPassages.filter(q => q.rule);
      expect(ruled.length).toBeGreaterThanOrEqual(1);
      expect(ruled.every(q => q.rule!.condition && q.rule!.effect)).toBe(true);
    }
  });

  it('锁3：index 四处接线 + bySource 直查 + 全池计数', () => {
    const src = read('src/engine/fengshui/passages/index.ts');
    expect(src).toContain("import { qingwuJingSuppPassages } from './qingwu_jing_supp'");
    expect(src).toContain('...qingwuJingSuppPassages');
    expect(src).toContain("'青乌经': qingwuJingSuppPassages");
    expect(src).toContain('qingwuJingSuppPassages,');
    const bySource = allFengshuiPassages.filter(p => p.source === '青乌经');
    expect(bySource).toHaveLength(4);
    // 主体仍完整：青乌先生葬经 16 条未被破坏
    const qz = allFengshuiPassages.filter(p => p.source === '青乌先生葬经');
    expect(qz.length).toBe(16);
  });
});
