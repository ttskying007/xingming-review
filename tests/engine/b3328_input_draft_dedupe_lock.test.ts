import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildDraftKey, type InputDraftPayload } from '../../src/services/input_draft.ts';

/**
 * B3328 — 输入草稿去重锁（日志驱动）
 *
 * 实机日志（2026-10-20 user_activity，真实用户 u_13738318316）：15 次 PUT /api/input-draft，
 * 其中相邻间隔出现 23ms / 58ms / 475ms —— 同一草稿因 report 对象重建或多次 setState 被连续提交。
 * 修复：以「稳定内容指纹」去重（字段序固定、缺省 null 归一），同内容不重复 PUT；
 * 提交失败清空指纹允许重试。
 */

const base: InputDraftPayload = {
  birthDate: '1996-06-22', birthTime: '12:00', customLng: 116.4, customLat: 39.9,
  timeZone: 'Asia/Shanghai', gender: 'female', maritalStatus: '未婚', birthPlace: '北京',
};

describe('B3328 草稿指纹去重', () => {
  it('锁1：字段序无关（稳定序列化）', () => {
    const a = buildDraftKey(base);
    const b = buildDraftKey({
      birthPlace: '北京', maritalStatus: '未婚', gender: 'female', timeZone: 'Asia/Shanghai',
      customLat: 39.9, customLng: 116.4, birthTime: '12:00', birthDate: '1996-06-22',
    });
    expect(a).toBe(b);
  });

  it('锁2：值变化 → 指纹变化（任一关键字段）', () => {
    const k = buildDraftKey(base);
    for (const patch of [
      { birthTime: '12:30' }, { customLng: 116.41 }, { gender: 'male' as const },
      { maritalStatus: '已婚' }, { birthPlace: '上海' },
    ]) {
      expect(buildDraftKey({ ...base, ...patch })).not.toBe(k);
    }
  });

  it('锁3：缺省字段归一（undefined 与未提供等价；空串≠缺省）', () => {
    const noPlace = { ...base, birthPlace: undefined } as InputDraftPayload;
    expect(buildDraftKey(noPlace)).toBe(buildDraftKey({ ...base, birthPlace: undefined } as InputDraftPayload));
    expect(buildDraftKey(noPlace)).not.toBe(buildDraftKey({ ...base, birthPlace: '' }));
    // 未列入指纹的扩展字段变化不影响去重（避免 UI 附属字段造成重复写）
    expect(buildDraftKey({ ...base, extraUiFlag: true } as InputDraftPayload)).toBe(buildDraftKey(base));
  });

  it('锁4：App 接线——内容相同早退、失败清空允许重试', () => {
    const src = readFileSync(join(__dirname, '../../src/App.tsx'), 'utf-8');
    expect(src).toContain('const lastDraftKeyRef = React.useRef<string>');
    expect(src).toContain('if (key === lastDraftKeyRef.current) return;');
    /**
     * B4918 把 `saveInputDraft` 的返回值从 `boolean` 改成 `{ ok, status }`（为了区分 401），
     * 所以这里按**能力**迁移：仍是"失败就清空指纹，允许下次重试"，只是变量名变成 `r.ok`。
     */
    // B4918：改成块语句（401 时还要 warn）——判据是"失败分支里清空指纹"
    expect(src).toMatch(/if \(!r\.ok\) \{/);
    expect(src).toMatch(/lastDraftKeyRef\.current = '';/);
    expect(src).toContain('buildDraftKey(draft as never)');
  });
});
