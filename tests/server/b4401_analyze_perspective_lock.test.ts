/**
 * B4401 —— `/api/analyze` 的 `timeZone` / `gender`：一个 500、一个静默 200
 *
 * 实测（变异扫描，基线 200/8.0s）：
 * ```
 * 500  timeZone:'Mars/Base'  → 「完整分析失败：服务暂时异常」traceId Ek4da01
 * 200  gender:'x'            → 按"非 female"分支算出完整份报告（女命/男命相关段静默不生效）
 * ```
 * 判据：纯函数逐条 + 接线（在 `parseBirthParams` 之前）+ 变异扫描已覆盖 `/api/analyze`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { validateBirthPerspective } from '../../server/birth_input_validation.ts';

describe('B4401 timeZone / gender 校验', () => {
  it('① timeZone：非法 IANA 名拒，合法名收，缺省放行', () => {
    expect(validateBirthPerspective({ timeZone: 'Mars/Base' })).toContain('不是合法 IANA 时区名');
    expect(validateBirthPerspective({ timeZone: 123 })).toContain('必须是字符串');
    expect(validateBirthPerspective({ timeZone: 'Asia/Shanghai' })).toBeNull();
    expect(validateBirthPerspective({ timeZone: 'UTC' })).toBeNull();
    expect(validateBirthPerspective({})).toBeNull();
  });

  it('② gender：白名单（male/female/男/女），其余拒', () => {
    expect(validateBirthPerspective({ gender: 'x' })).toContain('gender 只能是');
    expect(validateBirthPerspective({ gender: 'male' })).toBeNull();
    expect(validateBirthPerspective({ gender: '女' })).toBeNull();
    expect(validateBirthPerspective({ gender: '' })).toBeNull();   // 空串=未提供
    expect(validateBirthPerspective({ gender: 1 })).toContain('必须是字符串');
  });

  it('③ 反证：合法基线体（两个字段都对）不许被拦', () => {
    expect(validateBirthPerspective({ timeZone: 'Asia/Shanghai', gender: 'female' })).toBeNull();
  });

  it('④ 接线：`readBirthParams` 里在 `parseBirthParams` 之前调用', () => {
    const src = fs.readFileSync('server.ts', 'utf8');
    const i = src.indexOf('validateBirthPerspective(body ?? {})');
    expect(i).toBeGreaterThan(0);
    const j = src.indexOf('parseBirthParams({', i);
    expect(j).toBeGreaterThan(i);
  });

  it('⑤ 变异扫描已覆盖 /api/analyze（否则这类洞只能靠人想起来）', () => {
    const sweep = fs.readFileSync('scripts/probe_b4397_endpoint_mutation_sweep.mjs', 'utf8');
    expect(sweep).toContain("path: '/api/analyze',");
    expect(sweep).toContain('timeZone 乱值（原 500）');
    expect(sweep).toContain("timeZone: 'Mars/Base'");
  });
});
