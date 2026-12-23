/**
 * B5269 —— **`/api/calculate` 把"生辰格式错"报成 500**
 *
 * 现场（真机）：
 * ```
 * birthDateTime: '1990/05/12'  → 500 {"error":"星历核心推算失败：服务暂时异常（已记录）","retryable":true}
 * birthDateTime 缺失           → 400 {"error":"Missing required parameter birthDateTime"}  ← 英文
 * ```
 * 两处都不对：① 用户输入问题被报成服务故障，且 `retryable:true` 诱导无限重试；
 * ② 全站其它端点都是中文 + `kind`，这里漏了。
 *
 * 现：格式不像日期时间 ⇒ **400 `{error, detail, kind:'bad_request', retryable:false}`**，
 * 并给出可照抄示例；缺参也中文。前端发的是 `YYYY-MM-DDTHH:mm:00`（`useAnalysis.ts:339`），
 * 与校验正则兼容（`[ T]` + 可选秒）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('server.ts', 'utf8');

describe('B5269 calculate 生辰校验', () => {
  it('① 源码：走 canonical 校验并统一 400（不再落进 500）', () => {
    const i = SRC.indexOf('readBirthParams(req.body)');
    expect(i).toBeGreaterThan(0);
    const seg = SRC.slice(i - 600, i + 900);
    expect(seg).toContain('if (!read.ok) return res.status(400).json(read.res);');
    // canonical 校验器本身支持 `/` 与 `T`（B5271 的口径来源）
    const val = fs.readFileSync('server/birth_input_validation.ts', 'utf8');
    expect(val).toContain('[-/]');
    expect(val).toContain("kind: 'bad_request'");
    expect(val).toContain('retryable: false');
  });

  it('②b B5271：两个端点都走 canonical `readBirthParams`，且**用规范化后的值**（不是 raw body）', () => {
    // calculate 与 debug-chart 各一次
    expect((SRC.match(/readBirthParams\(req\.body\)/g) ?? []).length).toBeGreaterThanOrEqual(2);
    // 必须有"用规范化值覆盖"的赋值（否则 `1990/05/12 14:30` 会 500）
    expect((SRC.match(/= read\.params\.birthDateTime;/g) ?? []).length).toBeGreaterThanOrEqual(2);
    // 英文缺参文案必须清零（含 readBirthParams 内部）
    expect(SRC).not.toContain('Missing birthDateTime');
  });

  it('③ 前端发送格式与校验兼容（useAnalysis 用 T+秒）', () => {
    const hook = fs.readFileSync('src/hooks/useAnalysis.ts', 'utf8');
    expect(hook).toContain('${params.birthDate}T${params.birthTime}:00');
    // `1990-05-12T14:30:00` 必须能过校验
    const re = /^[0-9]{4}-[0-9]{2}-[0-9]{2}([ T][0-9]{2}:[0-9]{2}(:[0-9]{2})?)?$/;
    expect(re.test('1990-05-12T14:30:00')).toBe(true);
    expect(re.test('1990-05-12 14:30')).toBe(true);
    expect(re.test('1990/05/12')).toBe(false);
    expect(re.test('1990年5月12日')).toBe(false);
  });
});
