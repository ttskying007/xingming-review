/**
 * B3711 锁：**出生时间先校验，再进引擎**
 *
 * 由来（B3709 扫描第二轮：字段存在但值非法）：
 *   analyze / ziwei / bazi / qizheng 对 `birthDateTime:"bad"` 全回 **500 `Invalid time value`**；
 *   更糟的是 `"2024-13-45 99:99"` 回 **200** —— 有路径按字符串截取（`split('-')`）而非 Date 解析，
 *   于是"13 月 45 日"能算出一整份报告。**给出一份基于不存在日期的命盘，比报错危险得多。**
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { validateBirthDateTime, describeBirthInputProblem, MIN_YEAR, MAX_YEAR } from '../../server/birth_input_validation.ts';

const serverSrc = () => fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');

describe('B3711 出生时间校验', () => {
  it('锁1：真日历校验（闰年 / 大小月 / 时分边界）', () => {
    expect(validateBirthDateTime('2024-02-29 10:00').ok).toBe(true);   // 闰年
    expect(validateBirthDateTime('2023-02-29 10:00').ok).toBe(false);  // 平年
    expect(validateBirthDateTime('2024-02-30 10:00').ok).toBe(false);
    expect(validateBirthDateTime('2024-04-31 10:00').ok).toBe(false);
    expect(validateBirthDateTime('2024-01-31 10:00').ok).toBe(true);
    expect(validateBirthDateTime('2024-06-15 24:00').ok).toBe(false);  // 时 0–23
    expect(validateBirthDateTime('2024-06-15 23:60').ok).toBe(false);  // 分 0–59
  });

  it('锁2：**"2024-13-45 99:99" 必须被拒**（这是本批最关键的一条）', () => {
    const v = validateBirthDateTime('2024-13-45 99:99');
    expect(v.ok).toBe(false);
    expect(v.reason).toBeTruthy();
  });

  it('锁3：格式不支持/年份超范围/非字符串都要拒绝，且原因可读', () => {
    for (const bad of ['not-a-date', '', '1990-05-20 08:30:00.000Z', '1850-01-01 00:00', '2101-01-01 00:00', '1857-01-25 12:00', 12345 as unknown as string, null, undefined]) {
      const v = validateBirthDateTime(bad as unknown);
      expect(v.ok).toBe(false);
    }
    const p = describeBirthInputProblem('2024-02-30 10:00');
    expect(p.kind).toBe('bad_request');
    expect(p.retryable).toBe(false);
    expect(p.error).toContain('出生时间不合法');
    expect(p.detail).toContain('29 天');
  });

  it('锁4：接受常见写法并**规范化**（1990/5/20 8:30 → 1990-05-20 08:30，可省略时分）', () => {
    expect(validateBirthDateTime('1990/5/20 8:30').normalized).toBe('1990-05-20 08:30');
    expect(validateBirthDateTime('1990-05-20 08:30').normalized).toBe('1990-05-20 08:30');
    expect(validateBirthDateTime('1990-05-20').normalized).toBe('1990-05-20 00:00');
    expect(validateBirthDateTime('1990-05-20T08:30').ok).toBe(true);
  });

  it('锁4b：年份区间**对齐引擎能力**（1857–2100，不是拍脑袋的 1900）', () => {
    // 引擎农历查表基准 1857-01-26 / 数据表到 2100；首版写 1900 会误拒 1857–1899 的古例
    expect(MIN_YEAR).toBe(1857);
    expect(MAX_YEAR).toBe(2100);
    expect(validateBirthDateTime('1857-01-25 12:00').ok).toBe(false);   // 早一天都不行（会抛 RangeError）
    expect(validateBirthDateTime('1857-01-26 00:00').ok).toBe(true);
    expect(validateBirthDateTime('1860-03-10 10:00').ok).toBe(true);    // 清代古例
    expect(validateBirthDateTime('1899-12-31 23:59').ok).toBe(true);
    expect(validateBirthDateTime('2100-12-31 23:59').ok).toBe(true);
    expect(validateBirthDateTime('2101-01-01 00:00').ok).toBe(false);
  });

  it('锁5：7 个分析入口都走 readBirthParams（没有一个漏掉）', () => {
    const s = serverSrc();
    expect(s).toContain('function readBirthParams');
    expect(s).toContain('validateBirthDateTime(raw)');
    // 旧写法（只判缺失）不许再出现在分析入口
    expect(s).not.toContain('if (!params) return res.status(400).json({ error: "Missing birthDateTime" })');
    const hits = s.match(/const parsed = readBirthParams\(req\.body\);/g) ?? [];
    expect(hits.length).toBe(7);
  });

  it('锁6：规范化后的时间参与缓存键（同一时刻的不同写法不重复计算）', () => {
    const s = serverSrc();
    expect(s).toContain('parseBirthParams({ ...body, birthDateTime: v.normalized })');
  });
});
