/**
 * B1007 永久测试：七政「恩用仇难体平」角色配色**单一来源**（B640 类）
 *
 * 由来（枚举对拍审计）：引擎 role 合法值共 **6** 个
 *   （`"恩" | "用" | "仇" | "难" | "体" | "平"`，见 `qizheng_liunian_engine.ts`），
 * 但两个消费面板各持一份映射，且**不一致**：
 *   · `QizhengLiunianPanel.ROLE_STYLES`：6 键齐全 + `|| ROLE_STYLES["平"]` 兜底 ✓
 *   · `QizhengPanel.EYCN_STYLES`：**缺「平」**且**无兜底** ✗
 *     ⇒ 以「平」为键时 className 拼出 `...undefined`（徽章无样式）；当前仅因该处遍历
 *       固定 5 标签而未暴露，属**潜在缺口**（引擎已把「平」列为合法值）。
 *
 * 现口径：抽出 `src/constants/qizheng_role_styles.ts` 为**唯一映射**，
 * 两面板改用 `roleStyle()`（**未知值回退「平」**），并锁定不再出现本地重复映射。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  QIZHENG_ROLES,
  QIZHENG_ROLE_STYLES,
  roleStyle,
} from '../../src/constants/qizheng_role_styles.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

describe('B1007 七政角色配色单一来源', () => {
  it('角色全集与引擎类型定义一致（6 个，含「平」）', () => {
    expect([...QIZHENG_ROLES]).toEqual(['体', '恩', '用', '仇', '难', '平']);
    const eng = read('src/engine/qizheng/qizheng_liunian_engine.ts');
    expect(eng).toContain('"恩" | "用" | "仇" | "难" | "体" | "平"');
  });

  it('每个角色均有样式（无 undefined；原 EYCN_STYLES 缺「平」的直接反例）', () => {
    for (const r of QIZHENG_ROLES) {
      const style = QIZHENG_ROLE_STYLES[r];
      expect(style, `角色 ${r} 应有样式`).toBeTruthy();
      expect(style).not.toContain('undefined');
      expect(roleStyle(r)).toBe(style);
    }
    // 「平」为原缺口键
    expect(QIZHENG_ROLE_STYLES['平']).toContain('slate');
  });

  it('未知/空值兜底为「平」样式，绝不返回 undefined', () => {
    for (const bad of ['', '喜', '忌', undefined, null, 'xx']) {
      expect(roleStyle(bad as string), String(bad)).toBe(QIZHENG_ROLE_STYLES['平']);
      expect(roleStyle(bad as string)).not.toContain('undefined');
    }
  });

  it('两面板均改用共享映射，本地重复映射已移除（防双源漂移）', () => {
    const a = read('src/components/visualizations/QizhengLiunianPanel.tsx');
    const b = read('src/components/panels/QizhengPanel.tsx');
    for (const [name, src] of [['QizhengLiunianPanel', a], ['QizhengPanel', b]] as const) {
      expect(src, `${name} 应导入共享映射`).toContain("from '../../constants/qizheng_role_styles.ts'");
      expect(src, `${name} 应使用 roleStyle()`).toContain('roleStyle(');
      expect(src, `${name} 不得再定义本地 ROLE_STYLES/EYCN_STYLES`).not.toMatch(
        /const (ROLE_STYLES|EYCN_STYLES): Record<string, string> = \{/,
      );
      expect(src, `${name} 不得再直接以映射下标取样式`).not.toMatch(/(ROLE_STYLES|EYCN_STYLES)\[/);
    }
  });

  it('样式不再内含未定义拼接（className 模板安全）', () => {
    const a = read('src/components/visualizations/QizhengLiunianPanel.tsx');
    expect(a).not.toContain('ROLE_STYLES[s.role] || ROLE_STYLES["平"]');
    const c = read('src/constants/qizheng_role_styles.ts');
    expect(c).toContain('export function roleStyle');
  });
});
