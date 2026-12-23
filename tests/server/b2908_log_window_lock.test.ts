// B2908 锁：10-12 日志窗扫描（user_activity-20261012.jsonl 1235 行）
// 扫描结论：request×1097（400×1 ndwi 参数拒/502×2 ndwi 上游/404×7 ui_texts 未配置键设计内
// 404×1 dem-health 探针/401×2 B2902 诊断/400×1 auth/session 探针）、calc×52 0 失败、
// stay×67/geo×12/map×1/layout×6；真实用户 u_13738318316（湖北 112.83E）全链成功
// （map→fengshui/yin calc ok 11311ms→geo radius10），无任何 4xx/5xx。
// 发现：22:26-22:33Z ui_texts 404×6 间隔 76-120s——时间窗与 B2902 诊断探针吻合
// （每轮新开 Playwright context 无 HTTP 缓存，Cache-Control max-age=300 服务端已在位
// ——B1615）；真实浏览器 5min 缓存生效。dem/health 404=旧探针路径残留（B2902 前配方）。
// 结论：无用户可感问题；ndwi 502 上游 io.biodiversity.ro 不可达为已知外部状态（10-11 窗定谳）。
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';

const root = resolve(__dirname, '../..');

describe('B2908 10-12 日志窗扫描锁', () => {
  it('1.1 ui_texts 404 消费端优雅回退在位（services/ui_texts.ts 失败即内置默认）', () => {
    const s = readFileSync(resolve(root, 'src/services/ui_texts.ts'), 'utf-8');
    expect(s).toContain('if (!res.ok) {');
    expect(s).toContain('serverMap = null;');
    expect(s).toContain('serverLoaded = true;');
  });

  it('1.2 服务端未配置键带 Cache-Control max-age=300（B1615 防轮询噪音；B4023 起改 200+hasOverride:false）', () => {
    const s = readFileSync(resolve(root, 'server/routes/content.ts'), 'utf-8');
    expect(s).toContain("'ui_texts'");
    expect(s).toContain("res.set('Cache-Control', 'public, max-age=300')");
    // B4023 能力迁移：原断言 `content not set`（404）。语义改为
    // 「端点存在、key 合法、只是没有覆盖」⇒ 200 + hasOverride:false。
    // 防轮询噪音的**能力**（5min 缓存 + 消费端回退不变）在这里继续保持。
    expect(s).toContain('hasOverride: false');
  });

  it('1.3 useUiTexts 拉取失败静默保持快照（无用户可感影响）', () => {
    const s = readFileSync(resolve(root, 'src/hooks/useUiTexts.ts'), 'utf-8');
    expect(s).toContain('.catch(() => { /* 拉取失败静默：保持当前快照 */ })');
  });

  it('1.4 阴宅面板 calc 完成上报双轨口径在位（真实用户 11311ms 成功链的上报来源）', () => {
    const s = readFileSync(resolve(root, 'src/components/panels/FengshuiYinPanel.tsx'), 'utf-8');
    /**
     * B4228 迁移（**锁能力不锁字面量**）：面板不再写死打点，而是从计时器取实测 ms
     * （取不到就省略字段）。判据不变：**阴宅面板完成时必须有 calc 打点**，且带 engine/phase/ok。
     */
    expect(s).toContain("engine: 'yin', phase: 'done', ok: true");
    // 并且必须真的取用时（B4228：不写死、也不写假 0）
    expect(s).toContain('takeCalcMs(');
  });
});
