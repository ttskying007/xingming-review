import { describe, it, expect } from 'vitest';
import {
  CUI_PURPOSES, METHOD_BANK, listCuiMethods, evaluateCuiMethod, currentYunStar,
} from '../../src/engine/fengshui/yang/remedy_cui_methods';

describe('remedy_cui_methods 数据引擎', () => {
  it('CUI_PURPOSES 覆盖 10 个用户指定分类', () => {
    const names = CUI_PURPOSES.map(p => p.id);
    ['催文昌', '催婚', '催官', '催财', '催贵', '催子', '催丁', '祛病', '化解官司', '催旺桃花']
      .forEach(id => expect(names).toContain(id));
  });

  it('每类方法 ≥3 条、手段覆盖 ≥9 种、detail 含 ≥2 派、数据一致性', () => {
    const MEANS_POOL = ['摆件', '安床', '安桌', '寻吉', '寻贵人', '天德', '禄马', '文昌', '十二建除', '天喜红鸾', '五鬼运财', '镇煞'];
    const LEVELS = ['大吉', '吉', '平', '小凶', '凶'];
    const purposeIds = new Set(CUI_PURPOSES.map(p => p.id));
    // 全库 id 唯一性（整库断言一次，避免多 purpose 方法跨类误报）
    const allIds = METHOD_BANK.map(m => m.id);
    expect(new Set(allIds).size, '全库 id 唯一').toBe(allIds.length);
    for (const p of CUI_PURPOSES) {
      const methods = METHOD_BANK.filter(m => m.purposes.includes(p.id));
      expect(methods.length, `${p.id} 方法数`).toBeGreaterThanOrEqual(10);
      const means = new Set(methods.map(m => m.means));
      expect(means.size, `${p.id} 手段种类`).toBeGreaterThanOrEqual(9);
      const seenIds = new Set<string>();
      for (const m of methods) {
        expect(MEANS_POOL, `${p.id}/${m.name} 手段`).toContain(m.means);
        expect(LEVELS, `${p.id}/${m.name} 吉凶等级`).toContain(m.assessment.level);
        expect(m.taboos.length, `${p.id}/${m.name} 禁忌`).toBeGreaterThanOrEqual(2);
        expect(m.citations.length, `${p.id}/${m.name} 出处`).toBeGreaterThanOrEqual(1);
        const sectCount = (m.detail.match(/（[^）]*派[^）]*）/g) ?? []).length;
        expect(sectCount, `${p.id}/${m.name} 派别差异`).toBeGreaterThanOrEqual(2);
        expect(m.assessment.grade).toBeGreaterThanOrEqual(1);
        expect(m.assessment.grade).toBeLessThanOrEqual(9);
        for (const pid of m.purposes) expect(purposeIds, `${p.id}/${m.name} 目的引用`).toContain(pid);
        expect(seenIds.has(m.id), `类内 id 重复 ${m.id}`).toBe(false);
        seenIds.add(m.id);
      }
      // 每类至少 2 条带八字联动条件（baziHooks）
      const hooked = methods.filter(m => (m.baziHooks ?? []).length > 0);
      expect(hooked.length, `${p.id} 八字联动条数`).toBeGreaterThanOrEqual(2);
    }
  });

  it('listCuiMethods 过滤、evaluateCuiMethod 输出吉凶+元运+坐山+八字联动', () => {
    const methods = listCuiMethods('催财');
    expect(methods.length).toBeGreaterThanOrEqual(10);
    const first = methods[0];
    const ev = evaluateCuiMethod(first.id, { year: 2026, zuoshan: '子' });
    expect(ev.analysis.split('\n')[0]).toContain(methods[0].name);
    expect(ev.analysis.length).toBeGreaterThan(20);
    expect(ev.analysis, '元运参考行（2026 属九运）').toContain('九运');
    expect(ev.analysis, '坐山条件行').toContain('坐山 子');
    const evBazi = evaluateCuiMethod(first.id, { year: 2026, hasBazi: true });
    expect(evBazi.analysis).not.toContain('未接入');
    expect(() => evaluateCuiMethod('no_such_id', { year: 2026 })).toThrow(/no_such_id/);
  });

  it('currentYunStar 负年份安全（I1 修复）', () => {
    expect(currentYunStar(1844).yun).toBe(9); // 临界负年份：旧实现 year≤1844 时 yun 为 0/负
    expect(currentYunStar(1844).name).toBeDefined(); // name 非 undefined
    expect(currentYunStar(2023).yun).toBe(8);
    expect(currentYunStar(0).yun).toBe(6); // 更远负年份：0 年属六运区间 [-16, 3]
  });
});

describe('T7 化煞催动方法扩展', () => {
  it('CUI_PURPOSES 新增 化煞 分类', () => {
    expect(CUI_PURPOSES.some(p => p.id === '化煞')).toBe(true);
  });

  it('listCuiMethods 对化煞至少返回 3 条', () => {
    expect(listCuiMethods('化煞').length).toBeGreaterThanOrEqual(3);
  });
});
