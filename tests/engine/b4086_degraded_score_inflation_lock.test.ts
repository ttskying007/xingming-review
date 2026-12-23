/**
 * B4086 — **降级会把分数抬高**（"缺数据给吉"的聚合层实例）
 *
 * 实测（47 名墓连跑）：
 *   · 取数降级 **28/47** 时 `median 86`
 *   · 自适应等待冷却后降级降到 **10/47** 时 `median **84**`
 * ⇒ 降级反而分数更高：路冲/反弓/形煞这些**扣分判据**依赖 OSM，缺失就不扣。
 *
 * 处置：降级告警必须明说"**本次综合分可能偏高**"——
 * 只说"外源未参与评分"不够，用户看到 86 分不会想到"这分数是因为没扣分"。
 *
 * B4211 迁移说明（**锁能力，不锁位置**）：B4211 之后这段文案由
 * `src/engine/fengshui/yin/osm_degradation_notice.ts` 的 `describeOsmDegradation()` 生成
 * （原因：部分失败时主语要说对，引擎与面板必须同一口径）。因此本锁从"扫引擎源码字符串"
 * 改为"调纯函数断言输出内容"，**判据强度不降**（全失败场景仍必须含全部四个要素）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { describeOsmDegradation } from '../../src/engine/fengshui/yin/osm_degradation_notice.ts';

const SRC = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
/** 全失败场景的告警文本（B4086 当初就是为这一场景标定的） */
const ALL_FAIL_NOTE = describeOsmDegradation('全部', true).note;

describe('B4086 降级分数偏高告警', () => {
  it('锁1：降级告警含"可能偏高"字样', () => {
    expect(ALL_FAIL_NOTE).toContain('本次综合分可能偏高');
  });

  it('锁2：告警解释原因（形煞类扣分项未参与）', () => {
    expect(ALL_FAIL_NOTE).toContain('形煞类扣分项未参与');
  });

  it('锁3：告警给出可执行动作（重新分析后再定案）', () => {
    expect(ALL_FAIL_NOTE).toContain('重新分析再定案');
  });

  it('锁4：留痕含实测数字（28/47 → 86 vs 10/47 → 84）', () => {
    // 标定依据留在引擎注释里（改口径时先看它为什么这么写）
    expect(SRC).toContain('28/47');
    expect(SRC).toContain('median 86');
    expect(SRC).toContain('median 84');
  });

  it('锁5（反证）：仅**请求失败**才发此告警（合法空结果不误报）', () => {
    // 未降级 / 旧报告字段缺失 ⇒ 一句话都不许有
    for (const v of [false, undefined, null] as const) {
      expect(describeOsmDegradation('全部', v).note).toBe('');
    }
    // 真降级 ⇒ 必须有告警（否则锁5 变成"永远不响"）
    expect(ALL_FAIL_NOTE.length).toBeGreaterThan(40);
  });

  it('锁6：引擎接线仍只在失败分支内调用（不能无条件下发）', () => {
    const guard = SRC.lastIndexOf('if (osmFetchFailed) {', SRC.indexOf('describeOsmDegradation(osmFailDetail, true).note'));
    expect(guard).toBeGreaterThan(-1);
    const seg = SRC.slice(guard, SRC.indexOf('describeOsmDegradation(osmFailDetail, true).note', guard));
    expect(seg.length).toBeLessThan(2000);
  });
});
