/**
 * roundtable 圆桌会议类型与 JSON 提取测试
 */
import { describe, it, expect } from 'vitest';
import {
  extractJsonObject, extractJsonArray,
  strField, numField, boolField, arrField,
} from '../../src/engine/roundtable/extract_json';
import { ROUNDTABLE_TOPIC_LABELS } from '../../src/engine/roundtable/types';

describe('extractJsonObject', () => {
  it('裸 JSON 解析', () => {
    expect(extractJsonObject('{"a":1}')).toEqual({ a: 1 });
  });

  it('```json 围栏解析', () => {
    expect(extractJsonObject('```json\n{"a":1}\n```')).toEqual({ a: 1 });
  });

  it('前后杂文容忍', () => {
    expect(extractJsonObject('分析：\n```json\n{"a":1}\n```\n以上')).toEqual({ a: 1 });
  });

  it('空/非法返回 null', () => {
    expect(extractJsonObject('')).toBeNull();
    expect(extractJsonObject('纯文字')).toBeNull();
    expect(extractJsonObject('{bad}')).toBeNull();
  });
});

describe('extractJsonArray', () => {
  it('数组解析', () => {
    expect(extractJsonArray('[{"a":1},{"b":2}]')).toEqual([{ a: 1 }, { b: 2 }]);
  });

  it('围栏解析', () => {
    expect(extractJsonArray('```json\n[1,2]\n```')).toEqual([1, 2]);
  });

  it('对象返回 null（非数组）', () => {
    expect(extractJsonArray('{"a":1}')).toBeNull();
  });
});

describe('字段安全读取', () => {
  it('strField 容忍缺省/非字符串', () => {
    expect(strField({ a: 'x' }, 'a')).toBe('x');
    expect(strField({ a: 5 }, 'a', 'd')).toBe('d');
    expect(strField(null, 'a', 'd')).toBe('d');
  });

  it('numField clamp 范围', () => {
    expect(numField({ a: 5 }, 'a', 0)).toBe(5);
    expect(numField({ a: 5 }, 'a', 0, 0, 3)).toBe(3);
    expect(numField({ a: 'x' }, 'a', 9)).toBe(9);
    expect(numField({ a: Infinity }, 'a', 9)).toBe(9);
  });

  it('boolField / arrField', () => {
    expect(boolField({ a: true }, 'a')).toBe(true);
    expect(boolField({ a: 'yes' }, 'a')).toBe(false);
    expect(arrField({ a: [{ x: 1 }, 'bad', null] }, 'a')).toEqual([{ x: 1 }]);
    expect(arrField({}, 'a')).toEqual([]);
  });
});

describe('ROUNDTABLE_TOPIC_LABELS', () => {
  it('全部 10 主题有中文标签', () => {
    expect(Object.keys(ROUNDTABLE_TOPIC_LABELS).length).toBe(10);
    expect(ROUNDTABLE_TOPIC_LABELS.marriage).toBe('婚姻');
    expect(ROUNDTABLE_TOPIC_LABELS['job-change']).toBe('换工作');
    expect(ROUNDTABLE_TOPIC_LABELS.overall).toBe('综合运势');
  });
});

describe('专家注册表（≥9 体系 + 派别翻倍）', async () => {
  const { ROUNDTABLE_EXPERTS, getExpert } = await import('../../src/engine/roundtable/expert_registry');
  const { buildHostSystemPrompt, buildChallengePrompt } = await import('../../src/engine/roundtable/host_prompt');

  it('专家数 ≥9（用户要求至少 9 体系，派别翻倍更多）', () => {
    expect(ROUNDTABLE_EXPERTS.length).toBeGreaterThanOrEqual(9);
  });

  it('9 大体系全覆盖', () => {
    const systems = new Set(ROUNDTABLE_EXPERTS.map(e => e.system));
    for (const s of ['八字', '紫微', '七政四余', '铁板神数', '邵子神数', '皇极经世', '大定数', '奇门遁甲', '六爻']) {
      expect(systems.has(s), `缺少体系 ${s}`).toBe(true);
    }
  });

  it('八字/紫微/七政/奇门有派别专家（翻倍）', () => {
    const bySystem = (s: string) => ROUNDTABLE_EXPERTS.filter(e => e.system === s);
    expect(bySystem('八字').length).toBeGreaterThanOrEqual(3); // 子平/旺衰/盲派
    expect(bySystem('紫微').length).toBeGreaterThanOrEqual(3); // 三合/飞星/四化
    expect(bySystem('七政四余').length).toBeGreaterThanOrEqual(2); // 果老/琴堂
    expect(bySystem('奇门遁甲').length).toBeGreaterThanOrEqual(2); // 转盘/飞盘
  });

  it('每专家含拒绝同质化要求（立场鲜明）', () => {
    for (const e of ROUNDTABLE_EXPERTS) {
      expect(e.prompt).toContain('旗帜鲜明');
      expect(e.prompt).toContain('禁止');
    }
  });

  it('getExpert 按 ID 查询', () => {
    expect(getExpert('bazi-ziping')?.title).toBe('子平先生');
    expect(getExpert('不存在')?.id).toBeUndefined();
  });

  it('主持人提示词：明确目标 + 控场 + 主题清单', () => {
    const p = buildHostSystemPrompt({ topics: ['marriage', 'career', 'overall'], knownEventsCount: 3, mode: 'deep' });
    expect(p).toContain('婚姻');
    expect(p).toContain('控场');
    expect(p).toContain('深度模式');
    expect(p).toContain('3 条重要事件');
  });

  it('主持人提示词：无事件时提醒补充', () => {
    const p = buildHostSystemPrompt({ topics: ['overall'], knownEventsCount: 0, mode: 'quick' });
    expect(p).toContain('快速模式');
    expect(p).toContain('提醒用户补充事件');
  });

  it('质询提示词：包含分歧点清单', () => {
    const p = buildChallengePrompt({
      expert: { id: 'bazi-ziping', title: '子平先生' },
      challenges: [{ from: '紫微三合派', to: 'bazi-ziping', point: '婚姻应期应以夫妻宫红鸾为主' }],
    });
    expect(p).toContain('子平先生');
    expect(p).toContain('婚姻应期应以夫妻宫红鸾为主');
    expect(p).toContain('同意或反驳');
  });
});
