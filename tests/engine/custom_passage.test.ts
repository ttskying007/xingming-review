/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * R5 自定义条文管理测试：
 *  - validateCustomPassage：id 强制 custom_ 前缀、scoreDelta 硬 clamp ±10、
 *    feature_match 未知 token 拦截、id 查重
 *  - injectPassages：注入自定义条文后 executePassageRules 触发计分；
 *    resetInjectedPassages 回退静态库
 *  - buildKnownFeatureTokens：合并三层特征来源
 */

import { describe, it, expect, afterEach } from 'vitest';
import type { FengshuiPassage } from '../../src/engine/fengshui/passages/types';
import {
  validateCustomPassage,
  buildKnownFeatureTokens,
  validateFeatureTokens,
  MAX_SINGLE_DELTA,
} from '../../src/stores/customPassageStore';
import {
  injectPassages,
  resetInjectedPassages,
} from '../../src/engine/fengshui/passages/passage_provider';
import { executePassageRules } from '../../src/engine/fengshui/passage_rule_engine';
import { PRODUCED_TOKENS } from '../../src/engine/fengshui/feature_registry';

afterEach(() => {
  resetInjectedPassages();
});

describe('R5 validateCustomPassage 校验与归一化', () => {
  it('无 custom_ 前缀的 id 自动补前缀', () => {
    const p: FengshuiPassage = {
      id: 'abc', text: '测试条文', source: '自定义', sourceVerification: 'modern_composition',
    };
    const { normalized } = validateCustomPassage(p, new Set());
    expect(normalized.id.startsWith('custom_')).toBe(true);
  });

  it('scoreDelta 超出 ±10 被硬 clamp', () => {
    const p: FengshuiPassage = {
      id: 'custom_x', text: 't', source: 's', sourceVerification: 'verified_original',
      rule: {
        dimension: 'overall',
        condition: { type: 'always' },
        effect: { scoreDelta: 999, confidence: 1, aspect: 'x' },
        applicableTo: ['yang'],
      },
    };
    const { normalized } = validateCustomPassage(p, new Set());
    expect(normalized.rule!.effect.scoreDelta).toBe(MAX_SINGLE_DELTA);

    const neg = validateCustomPassage(
      { ...p, rule: { ...p.rule!, effect: { ...p.rule!.effect, scoreDelta: -50 } } },
      new Set(),
    );
    expect(neg.normalized.rule!.effect.scoreDelta).toBe(-MAX_SINGLE_DELTA);
  });

  it('feature_match 引用未知 token 报错', () => {
    const p: FengshuiPassage = {
      id: 'custom_f', text: 't', source: 's', sourceVerification: 'inferred',
      rule: {
        dimension: 'dragon',
        condition: { type: 'feature_match', features: ['flat_terrain', '__not_a_token__'] },
        effect: { scoreDelta: 3, confidence: 0.5, aspect: 'x' },
        applicableTo: ['yin'],
      },
    };
    const { ok, errors } = validateCustomPassage(p, new Set());
    expect(ok).toBe(false);
    expect(errors.some(e => e.includes('__not_a_token__'))).toBe(true);
  });

  it('已知 token 通过校验', () => {
    const known = PRODUCED_TOKENS[0].token;
    expect(validateFeatureTokens([known])).toEqual([]);
  });

  it('重复 id 报错', () => {
    const p: FengshuiPassage = {
      id: 'custom_dup', text: 't', source: 's', sourceVerification: 'modern_composition',
    };
    const { ok, errors } = validateCustomPassage(p, new Set(['custom_dup']));
    expect(ok).toBe(false);
    expect(errors.some(e => e.includes('重复'))).toBe(true);
  });

  it('空 text / 空 source 报错', () => {
    const { ok, errors } = validateCustomPassage(
      { id: 'custom_e', text: '  ', source: '', sourceVerification: 'modern_composition' },
      new Set(),
    );
    expect(ok).toBe(false);
    expect(errors.length).toBeGreaterThanOrEqual(2);
  });
});

describe('R5 注入自定义条文驱动计分', () => {
  const custom: FengshuiPassage = {
    id: 'custom_inject_test',
    text: '自定义无条件加分条文',
    source: '自定义',
    sourceVerification: 'verified_original',
    rule: {
      dimension: 'overall',
      condition: { type: 'always' },
      effect: { scoreDelta: 5, confidence: 1, aspect: '测试' },
      applicableTo: ['yang'],
    },
  };

  it('注入后 executePassageRules 产出该条证据并计分', () => {
    injectPassages([custom]);
    const evidences = executePassageRules({ type: 'yang', sitting: '子', facing: '午' });
    const hit = evidences.find(e => e.passageId === 'custom_inject_test');
    expect(hit).toBeTruthy();
    expect(hit!.scoreDelta).toBeCloseTo(5, 5); // verified_original 乘数 1.0
  });

  it('resetInjectedPassages 后回退静态库，不再含自定义条文', () => {
    injectPassages([custom]);
    resetInjectedPassages();
    const evidences = executePassageRules({ type: 'yang', sitting: '子', facing: '午' });
    expect(evidences.some(e => e.passageId === 'custom_inject_test')).toBe(false);
  });
});

describe('R5 buildKnownFeatureTokens', () => {
  it('包含 PRODUCED_TOKENS 全部 token', () => {
    const set = buildKnownFeatureTokens();
    for (const c of PRODUCED_TOKENS) {
      expect(set.has(c.token)).toBe(true);
    }
  });

  it('至少含平洋/派生/关键词桥三类特征', () => {
    const set = buildKnownFeatureTokens();
    expect(set.has('flat_terrain')).toBe(true);   // produced
    expect(set.has('jade_belt_water')).toBe(true); // derived
    expect(set.has('平洋')).toBe(true);            // bridge keyword
  });
});
