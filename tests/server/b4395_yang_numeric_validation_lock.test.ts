/**
 * B4395 —— 阳宅数值字段：坏值以前**一路 200**（阴宅同款洞早在 B3713 就修了，阳宅没修）
 *
 * 方法同 B4394：**先 200 基线**（249ms），再单字段变异。实测：
 * ```
 * 200  latitude 999 ｜ longitude '120'          ← 坐标校验只加在阴宅两条路由上
 * 200  buildYear 1200 / 99999                   ← 玄空"运"由建年推 ⇒ 坏年份也算出一个运
 * 200  floor -2 / 9999                          ← 楼层五行取尾数 ⇒ 同样静默给结论
 * 200  ownerBirthYear '1990'（字符串）/ 3000     ← 命卦的根（B4076 同类）
 * 200  gender 'x'                               ← 命卦另一根
 * ```
 * 判据：
 *  ① 纯函数：三类越界/类型错都拒，**缺省放行**（不替用户填值）；
 *  ② HTTP：变异请求 400 且文案指到字段；③ **反证**：基线（含合法 floor/buildYear/ownerBirthYear/gender）不许被拦；
 *  ④ 接线：`server.ts` 的 `/api/fengshui/yang` 在 `analyzeYangHouse` 之前挂上坐标与数值校验。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { validateYangNumericFields } from '../../server/fengshui_input_validation.ts';

const NOW = 2026;

describe('B4395 阳宅数值字段校验', () => {
  it('① floor：非整数/越界拒，负数（地下室）收，缺省放行', () => {
    expect(validateYangNumericFields({ floor: '3' }, NOW)).toContain('必须是数值');
    expect(validateYangNumericFields({ floor: 2.5 }, NOW)).toContain('超出范围');
    expect(validateYangNumericFields({ floor: 9999 }, NOW)).toContain('超出范围');
    expect(validateYangNumericFields({ floor: -2 }, NOW)).toBeNull();
    expect(validateYangNumericFields({ floor: 3 }, NOW)).toBeNull();
    expect(validateYangNumericFields({}, NOW)).toBeNull();
  });

  it('② buildYear / ownerBirthYear：字符串与越界都拒', () => {
    expect(validateYangNumericFields({ buildYear: '2010' }, NOW)).toContain('不要传字符串');
    expect(validateYangNumericFields({ buildYear: 1200 }, NOW)).toContain('超出范围');
    expect(validateYangNumericFields({ buildYear: 99999 }, NOW)).toContain('超出范围');
    expect(validateYangNumericFields({ buildYear: 2010 }, NOW)).toBeNull();
    expect(validateYangNumericFields({ ownerBirthYear: '1990' }, NOW)).toContain('不要传字符串');
    expect(validateYangNumericFields({ ownerBirthYear: 1800 }, NOW)).toContain('超出范围');
    expect(validateYangNumericFields({ ownerBirthYear: 3000 }, NOW)).toContain('超出范围');
    expect(validateYangNumericFields({ ownerBirthYear: 1990 }, NOW)).toBeNull();
  });

  it('③ gender：只收 male/female（或 男/女），其余拒', () => {
    expect(validateYangNumericFields({ gender: 'x' }, NOW)).toContain('gender');
    expect(validateYangNumericFields({ gender: 'male' }, NOW)).toBeNull();
    expect(validateYangNumericFields({ gender: '女' }, NOW)).toBeNull();
    expect(validateYangNumericFields({ gender: '' }, NOW)).toBeNull();   // 空串 = 未提供
  });

  it('④ 反证：合法基线体不许被拦', () => {
    const ok = { sitting: '坎', facing: '离', latitude: 30.28, longitude: 120.15, floor: 3, buildYear: 2010, ownerBirthYear: 1990, gender: 'female' };
    expect(validateYangNumericFields(ok, NOW)).toBeNull();
  });

  it('⑤ 接线：/api/fengshui/yang 在 analyzeYangHouse 之前校验坐标与数值', () => {
    const src = fs.readFileSync('server.ts', 'utf8');
    const i = src.indexOf("app.post('/api/fengshui/yang'");
    expect(i).toBeGreaterThan(0);
    const seg = src.slice(i, i + 2400);
    expect(seg).toContain('validateCoordinates');
    expect(seg).toContain('validateYangNumericFields');
    expect(seg.indexOf('validateYangNumericFields')).toBeLessThan(seg.indexOf('analyzeYangHouse'));
  });
  it('⑥ moveInYear / floors / 生日各段：同一类"会改变结论"的数值字段', () => {
    expect(validateYangNumericFields({ moveInYear: 99999 }, NOW)).toContain('moveInYear');
    expect(validateYangNumericFields({ moveInYear: '2020' }, NOW)).toContain('不要传字符串');
    expect(validateYangNumericFields({ moveInYear: 2020 }, NOW)).toBeNull();
    expect(validateYangNumericFields({ floors: 0 }, NOW)).toContain('floors');
    expect(validateYangNumericFields({ floorCount: 999 }, NOW)).toContain('floorCount');
    expect(validateYangNumericFields({ ownerBirthMonth: 13 }, NOW)).toContain('ownerBirthMonth');
    expect(validateYangNumericFields({ ownerBirthDay: 32 }, NOW)).toContain('ownerBirthDay');
    expect(validateYangNumericFields({ ownerBirthHour: 24 }, NOW)).toContain('ownerBirthHour');
    expect(validateYangNumericFields({ ownerBirthMonth: 6, ownerBirthDay: 15, ownerBirthHour: 10, floors: 18, floorCount: 18 }, NOW)).toBeNull();
  });
});
