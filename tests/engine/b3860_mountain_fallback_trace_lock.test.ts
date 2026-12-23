/**
 * B3860 — 山名/门山兜底统一留痕（B3858/B3859 普查第三批）
 *
 * 这一批处理的是**参与判定**的兜底：
 * - `nianshantou.ts`：坐向阴阳 `MOUNTAIN_YINYANG[..] || '阳'`（净阴净阳规则）
 * - `luantou.ts`：方位 `MOUNTAIN_DIR[..] || '北'`（峦头坐向，两处）
 * - `shop_front_design.ts`：门山五行 `MOUNTAIN_ELEMENT[..] ?? '土'`（门主灶生克）
 * 与前三批不同：这次把痕迹**收进一个模块**（`mountain_fallback_trace.ts`），避免每批各加一个数组越加越散。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { mountainFallbackTraces, traceMountainFallback } from '../../src/engine/fengshui/yang/mountain_fallback_trace';

const NIANS = fs.readFileSync('src/engine/fengshui/yang/nianshantou.ts', 'utf8');
const LUAN = fs.readFileSync('src/engine/fengshui/yang/luantou.ts', 'utf8');
const SHOP = fs.readFileSync('src/engine/fengshui/yang/shop_front_design.ts', 'utf8');

// B3894：闸门在这里只是"确认现在全绿"的手段，**不许改写 tracking 里的主证据** ——
// 普查证据写到本测试自己的目录（`AUDIT_EVIDENCE_FILE`），否则每次跑测试工作区都脏。
const ISO_b3860 = 'tests/fixtures/_audit_b3860';
fs.mkdirSync(ISO_b3860, { recursive: true });
const ENV_b3860 = { ...process.env, AUDIT_EVIDENCE_FILE: `${ISO_b3860}/census.json` };

describe('B3860 山名兜底统一留痕', () => {
  it('锁1：三处都改成 `?? traceMountainFallback(...)`（不再静默）', () => {
    expect(NIANS).toContain("MOUNTAIN_YINYANG[sitting] ?? traceMountainFallback('yinyang', sitting, '阳')");
    expect(NIANS).toContain("MOUNTAIN_YINYANG[facing] ?? traceMountainFallback('yinyang', facing, '阳')");
    expect(LUAN).toContain("MOUNTAIN_DIR[sitting] ?? traceMountainFallback('dir', sitting, '北')");
    expect(LUAN).toContain("MOUNTAIN_DIR[facing] ?? traceMountainFallback('dir', facing, '南')");
    expect(SHOP).toContain("MOUNTAIN_ELEMENT[doorMountain] ?? traceMountainFallback('element', doorMountain, '土')");
  });

  it('锁2：记录函数本身——记 kind/key/fallback，且**上限 50 条**（长跑进程不无限增长）', () => {
    mountainFallbackTraces.length = 0;
    expect(traceMountainFallback('dir', '甲', '北')).toBe('北'); // 返回兜底值（调用点表达式不变）
    expect(mountainFallbackTraces).toEqual([{ kind: 'dir', key: '甲', fallback: '北' }]);
    for (let i = 0; i < 60; i++) traceMountainFallback('yinyang', `k${i}`, '阳');
    expect(mountainFallbackTraces.length).toBe(50);
    expect(mountainFallbackTraces[mountainFallbackTraces.length - 1].key).toBe('k59'); // 保留最近的
    mountainFallbackTraces.length = 0;
  });

  it('锁3：闸门族名含阴阳/方位/五行，且当前通过（`--gate` exit 0）', () => {
    const gate = fs.readFileSync('scripts/audit_fengshui_silent_fallbacks.mjs', 'utf8');
    expect(gate).toContain('MOUNTAIN_YINYANG|MOUNTAIN_DIR|MOUNTAIN_ELEMENT');
    execFileSync(process.execPath, ['scripts/audit_fengshui_silent_fallbacks.mjs', '--gate'], { stdio: 'ignore', env: ENV_b3860 });
  });

  it('锁4：白名单新增两张是"展示占位/显式哨兵"，不是把判定表白掉', () => {
    const wl = fs.readFileSync('scripts/lib/silent_fallback_whitelist.mjs', 'utf8');
    expect(wl).toContain('GUA_DIR: ');
    expect(wl).toContain('DIRECTION_MAP: ');
    expect(wl).toContain('?? -1');
    // 本批处理的判定类表必须"留痕优先"，不许靠白名单糊过去
    for (const t of ['MOUNTAIN_YINYANG', 'MOUNTAIN_DIR', 'MOUNTAIN_ELEMENT']) {
      expect(wl).not.toContain(`${t}:`);
    }
    // MOUNTAIN_TO_GUA 允许留在白名单，但理由必须**写实**（点明哪些调用点已留痕）
    const line = wl.split(String.fromCharCode(10)).find((l) => l.trim().startsWith('MOUNTAIN_TO_GUA:'));
    expect(line).toBeTruthy();
    expect(line).toContain('已全部留痕');
    expect(line).toContain('normalizeSitting');
  });
});
