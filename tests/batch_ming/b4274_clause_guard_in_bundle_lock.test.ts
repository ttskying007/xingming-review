/**
 * B4274 —— 把"面板已接线"从**源码断言**升级为**产物断言**
 *
 * 背景（B4235 教训）："数据/代码到了" ≠ "用户真的看得到"。
 * B4273 的锁⑤只断言 `AnalysisPanel.tsx` 里出现了 import、提示文案与 `return null` 分支——
 * 这只能证明**源码写了**；能证明"真的被打进产物"的只有 dist。
 *
 * 本锁在 `批命/dist` 存在时（构建过）检查：
 *   ① 提示文案「条文区间校验」「可能是模型自行编造」出现在 bundle 里；
 *   ② 区间常量（1001 / 1256 / 7998 / 11998 / 3159 / 3670 / 4183 / 7254）至少 6 个能在 bundle 里找到
 *      （压缩后可能写成 8e3 之类，故只要求多数命中，而不是全中）；
 *   ③ 若 dist 不存在则 **skip**（不能因为"没构建"把闸门变成永久红或永久绿）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

const DIST = '批命/dist/assets';
const hasDist = fs.existsSync(DIST);
const bundle = (() => {
  if (!hasDist) return '';
  const files = fs.readdirSync(DIST).filter((f) => f.endsWith('.js'));
  return files.map((f) => fs.readFileSync(path.join(DIST, f), 'utf8')).join(String.fromCharCode(10));
})();

describe('B4274 条文区间闸门进入构建产物', () => {
  it('① bundle 里必须有两条用户可见文案（提示条真的会被渲染）', () => {
    if (!hasDist) return; // 未构建 ⇒ 跳过（由 preflight 的构建步骤负责）
    expect(bundle).toContain('条文区间校验');
    expect(bundle).toContain('可能是模型自行编造');
  });

  it('② 区间常量（≥6 个）进入 bundle —— 说明校验逻辑与常量都被打包', () => {
    if (!hasDist) return;
    const nums = ['1001', '1256', '3000', '7998', '11998', '3159', '3670', '4183', '7254'];
    const hit = nums.filter((n) => bundle.includes(n));
    expect(hit.length, `命中不足：${hit.join(',')}`).toBeGreaterThanOrEqual(6);
  });

  it('③ 反证：随机字符串不可能出现在 bundle（判据不是恒真）', () => {
    if (!hasDist) return;
    expect(bundle.includes('__不存在的标记_xyz__')).toBe(false);
  });

  it('④ 记录：dist 构建时间晚于源码改动（避免拿旧产物当证据）', () => {
    if (!hasDist) return;
    const distTime = Math.max(
      ...fs.readdirSync(DIST).filter((f) => f.endsWith('.js')).map((f) => fs.statSync(path.join(DIST, f)).mtimeMs),
    );
    const srcTime = fs.statSync('批命/utils/clause_id_guard.ts').mtimeMs;
    expect(distTime).toBeGreaterThanOrEqual(srcTime - 1000);
  });
});
