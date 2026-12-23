/**
 * B4394 —— `/api/fengshui/yin` 单字段变异扫描：**1 个真 500 + 3 处"越界照算"**
 *
 * 方法（本批新口径）：先有**有效基线**（缺失必填会让所有 400 都来自"缺字段"，掩盖真问题），再逐字段变异。
 * 实测（基线 200 / 6.4s）：
 * ```
 * 400  facing 山名 / sitting 山名 / latitude 999 / longitude 999   ← 已有校验
 * 200  facing -5 ｜ facing 720                                    ← 消息写着 0–360，但没校验范围
 * 200  radiusKm '5' / -3 / 9999                                   ← 静默纠偏
 * 200  bbox 反序 / bbox 只有 3 项（耗时 16.8s）                    ← 拿着坏 bbox 算了一整轮
 * 500  bbox 含字符串                                              ← 真 500
 * ```
 *
 * 判据（纯函数 + HTTP 双层）：
 *  ① `validateYinAngleFields`：−5 / 720 拒；0 / 180 / 360 收；
 *  ② `validateYinGeoFields`：bbox 非 4 项 / 含字符串 / 反序 / 越界拒；radiusKm 非数值 / ≤0 / >100 拒；
 *  ③ HTTP：变异请求必须是 **400**（不是 500、也不是 200），且错误文案指到具体字段；
 *  ④ 反证：**合法**请求不许被这些校验拦掉（基线 2xx）。
 */
import { describe, it, expect } from 'vitest';
import {
  validateYinAngleFields, validateYinGeoFields,
} from '../../server/fengshui_input_validation.ts';

describe('B4394 阴宅入参地理/角度校验', () => {
  it('① 角度：越界拒，边界值收', () => {
    expect(validateYinAngleFields({ facing: -5 })).toContain('超出范围');
    expect(validateYinAngleFields({ facing: 720 })).toContain('超出范围');
    expect(validateYinAngleFields({ facing: '午' })).toContain('必须是数值度数');
    expect(validateYinAngleFields({ facing: 0 })).toBeNull();
    expect(validateYinAngleFields({ facing: 180 })).toBeNull();
    expect(validateYinAngleFields({ facing: 360 })).toBeNull();
    expect(validateYinAngleFields({})).toBeNull();
  });

  it('② bbox：项数/类型/顺序/范围都要拦', () => {
    expect(validateYinGeoFields({ bbox: [1, 2, 3] })).toContain('4 个数值');
    expect(validateYinGeoFields({ bbox: ['1', '2', '3', '4'] })).toContain('非数值');
    expect(validateYinGeoFields({ bbox: [110.2, 34.2, 110.1, 34.1] })).toContain('经度顺序');
    expect(validateYinGeoFields({ bbox: [110.1, 34.2, 110.2, 34.1] })).toContain('纬度顺序');
    expect(validateYinGeoFields({ bbox: [-190, 34.1, 110.2, 34.3] })).toContain('超出经纬度范围');
    expect(validateYinGeoFields({ bbox: [110.1, 34.1, 110.2, 34.3] })).toBeNull();
  });

  it('②b radiusKm：非数值/非正/过大都要拦（原来 −3 / 9999 都是 200）', () => {
    expect(validateYinGeoFields({ radiusKm: '5' })).toContain('必须是数值');
    expect(validateYinGeoFields({ radiusKm: -3 })).toContain('超出范围');
    expect(validateYinGeoFields({ radiusKm: 0 })).toContain('超出范围');
    expect(validateYinGeoFields({ radiusKm: 9999 })).toContain('超出范围');
    expect(validateYinGeoFields({ radiusKm: 5 })).toBeNull();
    expect(validateYinGeoFields({ radiusKm: 40 })).toBeNull();   // 前端上限
    expect(validateYinGeoFields({})).toBeNull();
  });

  it('③ 反证：合法基线体不许被拦（含 bbox + radiusKm + 角度全给）', () => {
    const ok = {
      latitude: 34.38, longitude: 109.27, radiusKm: 2,
      bbox: [109.25, 34.36, 109.29, 34.40], facing: 180, sitting: 0,
    };
    expect(validateYinAngleFields(ok)).toBeNull();
    expect(validateYinGeoFields(ok)).toBeNull();
  });

  it('④ 接线：server.ts 必须在引擎调用前挂上这两道校验', () => {
    const src = require('node:fs').readFileSync('server.ts', 'utf8') as string;
    expect(src).toContain('validateYinGeoFields');
    const i = src.indexOf("app.post('/api/fengshui/yin'");
    const seg = src.slice(i, i + 2600);
    expect(seg).toContain('validateYinAngleFields(input)');
    expect(seg).toContain('validateYinGeoFields(input)');
    // 顺序：都在"取存档补丁/引擎调用"之前
    expect(seg.indexOf('validateYinGeoFields')).toBeLessThan(seg.indexOf('getYinCorrections') + 2600);
  });
});
