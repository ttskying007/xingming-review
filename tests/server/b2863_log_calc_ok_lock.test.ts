// B2863 锁：10-11 日志窗扫描 + 面板侧 calc 完成上报口径统一
// 扫描结论：3740 行（200×3358/304×132/401×9 扫描器/400×15 ndwi 上游/502×3 copernicus 15:27）；
// calc 165 条 0 失败；缺口=面板侧完成回调（engine yin×35/store-layout×8）缺 ok+phase 字段——
// 与 analysis_gateway 侧（phase:'done'+ok+ms）双轨口径不一致，本批三面板统一补齐。
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'fs';

describe('B2863 日志扫描与 calc 口径统一锁', () => {
  it('1.1 阴宅面板完成上报带 ok+phase（口径统一）', () => {
    const s = readFileSync('src/components/panels/FengshuiYinPanel.tsx', 'utf-8');
    /**
     * B4228 迁移（**锁能力不锁字面量**）：面板不再写死打点，而是从计时器取实测 ms
     * （取不到就省略字段）。判据不变：**阴宅面板完成时必须有 calc 打点**，且带 engine/phase/ok。
     */
    expect(s).toContain("engine: 'yin', phase: 'done', ok: true");
    // 并且必须真的取用时（B4228：不写死、也不写假 0）
    expect(s).toContain('takeCalcMs(');
  });

  it('1.2 阳宅面板完成上报带 ok+phase', () => {
    const s = readFileSync('src/components/panels/FengshuiYangPanel.tsx', 'utf-8');
    expect(s).toContain("reportActivity('calc', { engine: 'yang', phase: 'done', ok: true,");
  });

  it('1.3 门店布局面板完成上报带 ok+phase', () => {
    const s = readFileSync('src/components/panels/FengshuiStoreLayoutPanel.tsx', 'utf-8');
    expect(s).toContain("reportActivity('calc', { engine: 'store-layout', phase: 'done', ok: true,");
  });

  it('1.4 gateway 侧 error/done 双相上报未回退（对偶基准）', () => {
    const s = readFileSync('src/services/analysis_gateway.ts', 'utf-8');
    expect(s).toContain("phase: 'error'");
    expect(s).toContain("phase: 'done'");
    expect(s).toContain('endpointToEngine(url), ok: false');
  });

  it('1.5 扫描证据文件在盘（docs/_b2863_logscan.txt）', () => {
    expect(existsSync('docs/_b2863_logscan.txt')).toBe(true);
  });
});
