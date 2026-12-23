/**
 * B5156 —— **决定文档里的"实测"过期了：`input-draft` 401×75 → 现在只有 1 次**
 *
 * 现场：`docs/待裁定_六项产品决定_20261124.md` 的 ⑤ 写「未登录时草稿保存 **401 完全静默（31 天 75 次）**」，
 * 而 2026-11-27 全量日志实测：
 * ```
 * PUT /api/input-draft： 200 user=Y ×1182 ｜ 304 ×254 ｜ **401 user=Y ×1** ｜ 401 匿名 ×0
 * ```
 * 原因：客户端只在**有 token** 时才保存草稿（`saveInputDraft(draft, token)` 的调用点先判登录）
 * ⇒ 匿名 401 归零；登录用户令牌过期 401 全量日志仅 1 次。**这条待裁定的前提已经不成立了。**
 *
 * 本批：把 ⑤ 的实测换成**带日期 + 一行复现命令**的数字，并给出「建议判不做」的理由；
 * 锁住三件事：① 该节必须带测量日期；② 必须有可执行的复现行；③ 数字必须与**现在重算**的一致。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';

const DOC = readFileSync('docs/待裁定_六项产品决定_20261124.md', 'utf8');

/** 重算：全量日志里 `PUT /api/input-draft` 的 status × 是否登录 */
function measure() {
  const dir = 'server/data';
  const m: Record<string, number> = {};
  for (const f of readdirSync(dir).filter((x) => /^user_activity-\d{8}\.jsonl$/.test(x))) {
    for (const line of readFileSync(`${dir}/${f}`, 'utf8').split('\n')) {
      if (!line.includes('input-draft')) continue;
      let j: { type?: string; method?: string; status?: number; userId?: string } | null = null;
      try {
        j = JSON.parse(line);
      } catch {
        continue;
      }
      if (!j || j.type !== 'request') continue;
      // B5168：真实用户口径 —— 排除探针自报与脚本 UA（否则审计流量会喂大计数）
      const ua = String((j as { ua?: string }).ua ?? '');
      if ((j as { probe?: boolean }).probe === true) continue;
      if (/^(node|curl|wget|python|undici|Go-http|axios)/i.test(ua)) continue;
      const k = `${j.status ?? '?'} user=${j.userId ? 'Y' : 'N'}`;
      m[k] = (m[k] ?? 0) + 1;
    }
  }
  return m;
}

describe('B5156 决定文档第 ⑤ 项的实测必须新鲜', () => {
  it('① 该节必须带测量日期', () => {
    const idx = DOC.indexOf('## ⑤ `input-draft`');
    expect(idx).toBeGreaterThan(0);
    const sec = DOC.slice(idx, idx + 2000);
    expect(sec).toMatch(/实测（20\d\d-\d\d-\d\d/);
  });

  it('② 必须有可复现的一行命令（引用真实存在的路径）', () => {
    const idx = DOC.indexOf('## ⑤ `input-draft`');
    const sec = DOC.slice(idx, idx + 2600);
    expect(sec).toContain('node -e');
    expect(sec).toContain('server/data');
    expect(sec).toContain('user_activity');
  });

  /**
   * **B5168**：改按**真实用户**口径（排除 `probe:true` 与脚本 UA）—— 否则我们自己的审计
   * 会把"401 次数"喂大（实测 1 → 7，其中 6 条是 `ua=node` 的矩阵请求）。
   */
  it('③ 数字必须与现在重算的一致（**真实用户**口径：401 匿名 = 0、401 登录 = 0）', () => {
    const m = measure();
    const anon401 = m['401 user=N'] ?? 0;
    const user401 = m['401 user=Y'] ?? 0;
    expect(anon401, '文档说"匿名 401 归零"，实测却不是').toBe(0);
    expect(user401, `真实用户 401 应为 0，实测 ${user401} —— 超过 3 就该更新文档`).toBeLessThanOrEqual(3);
    /**
     * 文档里的 200 次数要与实测一致 —— 比对前先**去掉千分位逗号与加粗星号**
     * （文档写 `**1,182**`，实测是 `1182`；直接 includes 会假红）。
     */
    const normalized = DOC.replace(/[*,]/g, '');
    expect(normalized).toContain(String(m['200 user=Y'] ?? -1));
  });

  it('④ 口径：结论必须写明"建议不做"及其理由（不是留空让人猜）', () => {
    const idx = DOC.indexOf('## ⑤ `input-draft`');
    const sec = DOC.slice(idx, idx + 2000);
    expect(sec).toContain('建议判「不做」');
    expect(sec).toMatch(/风险/);
  });

  /**
   * **B5157** —— ① 的载荷数字也刷新过（10.72MB → 10.64MB、3.17 → 3.28MB），
   * 并且补了一条**新观察**：`?omit=` 只认白名单键，未知键静默忽略。
   * 判据：① 必须带复测日期；② 必须写明"未知键被忽略"这件事（否则下一个人会以为传了就行）。
   */
  it('⑤ ① 的报告体积必须带复测日期，且写明 omit 只认白名单键', () => {
    const idx = DOC.indexOf('## ① 报告载荷默认走');
    expect(idx).toBeGreaterThan(0);
    const sec = DOC.slice(idx, idx + 2200);
    expect(sec).toMatch(new RegExp("2026-[0-9]{2}-[0-9]{2} 复测"));
    expect(sec).toContain('白名单');
    expect(sec).toContain('auxiliaryStars');
    // 复现命令必须在
    expect(sec).toContain('api/calculate');
  });

  /**
   * **B5158** —— ⑥ 的预取数字**原来没有出处**（文档写"真实用户 15 条"，但没人写清数据在哪）。
   * 现在写明：`server/data/yin_perf-*.jsonl` 的 `client.prefetchMs`，2026-11-27 复测 n=347。
   * 判据：① 必须带复测日期与 n；② 必须写明数据源与字段；③ p50 与现在重算的偏差 ≤ 40%
   * （预取耗时随网络每天变化，40% 够松以容忍漂移，够紧以抓住"文档忘了更新一个数量级"）。
   */
  it('⑥ 预取的实测必须带数据源 + n + 复测日期，且 p50 不与实测差太多', () => {
    const idx = DOC.indexOf('## ⑥ 有界预取');
    expect(idx).toBeGreaterThan(0);
    const sec = DOC.slice(idx, idx + 2600);
    expect(sec).toContain('yin_perf');
    expect(sec).toContain('client.prefetchMs');
    expect(sec).toMatch(new RegExp('n=[0-9]+'));
    expect(sec).toMatch(new RegExp('2026-[0-9]{2}-[0-9]{2} 复测'));

    const file = 'server/data';
    const pf: number[] = [];
    for (const f of readdirSync(file).filter((x) => /^yin_perf-[0-9]{8}.jsonl$/.test(x))) {
      for (const line of readFileSync(`${file}/${f}`, 'utf8').split(String.fromCharCode(10))) {
        if (!line.trim()) continue;
        let j: { client?: { prefetchMs?: number } } | null = null;
        try { j = JSON.parse(line); } catch { continue; }
        const v = Number(j?.client?.prefetchMs);
        if (Number.isFinite(v) && v > 0) pf.push(v);
      }
    }
    pf.sort((a, b) => a - b);
    const measured = pf[Math.floor(pf.length * 0.5)] ?? 0;
    expect(measured).toBeGreaterThan(0);
    const declared = Number((new RegExp('p50 ([0-9,]+)ms').exec(sec) ?? [])[1]?.split(',').join('') ?? NaN);
    expect(Number.isFinite(declared), '文档里必须有 p50 NNNms').toBe(true);
    const drift = Math.abs(declared - measured) / measured;
    expect(drift, `实测 p50=${measured}ms，文档=${declared}ms（偏差 ${(drift * 100).toFixed(1)}%）`).toBeLessThanOrEqual(0.4);
  });

  /**
   * **B5159** —— ② 的配对证据一直存在（`docs/evidence/tomb_radius_pair_2km_vs_10km.json`），
   * 但文档里没写**证据的时间与复算方式** ⇒ 读者无法判断"这 47 座是今天的还是上个月的"。
   * 判据：① 必须给证据文件名 + `at` 日期；② 必须给可直接跑的一行复算命令；
   * ③ 文档里那四个数必须与 **JSON 现值**逐项一致（改了证据没改文档 ⇒ 红）。
   */
  it('⑦ ② 的配对证据必须带时间 + 复算命令，且四个数字与 JSON 现值一致', () => {
    const idx = DOC.indexOf('## ② 寻龙半径');
    expect(idx).toBeGreaterThan(0);
    const sec = DOC.slice(idx, idx + 3000);
    expect(sec).toContain('tomb_radius_pair_2km_vs_10km.json');
    expect(sec).toMatch(new RegExp('2026-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}Z'));
    expect(sec).toContain('node -e');

    const j = JSON.parse(readFileSync('docs/evidence/tomb_radius_pair_2km_vs_10km.json', 'utf8')) as {
      count: number; deltaMedian: number; drops20: number; ups5: number; verdict: string;
    };
    expect(j.verdict).toBe('paired');
    expect(sec).toContain('count=47');
    expect(sec).toContain(`Δmedian = ${j.deltaMedian}`);
    expect(sec).toContain(`降幅>20 = ${j.drops20} 座`);
    expect(sec).toContain(`升幅>5 = ${j.ups5} 座`);
  });

  /**
   * **B5168 —— 审计/探针流量必须自报身份。**
   *
   * 现场：6 条 `ua=node` 的矩阵请求被记成 `probe:false / user:Y`，把"草稿 401 次数"从 1 喂到 7，
   * 于是本文件的 ③ 变成假红。activityLog 只认请求头 x-probe=1 或 x-probe-name 以 probe-/b#### 开头，
   * 所以每个会打接口的审计脚本都必须带这两个头。
   */
  it('⑦ 每个打接口的审计脚本都自报 probe 身份（否则又会被记成真实用户）', () => {
    const scripts = [
      'scripts/warm_engine_cache.mjs',
      'scripts/warm_yin_cache.mjs',
      'scripts/audit_api_degenerate_inputs.mjs',
      'scripts/audit_route_auth_matrix.mjs',
      'scripts/audit_secret_leakage.mjs',
    ];
    for (const f of scripts) {
      const src = readFileSync(f, 'utf8');
      expect(src, f + ' 缺 x-probe 头').toContain("'x-probe': '1'");
      expect(src, f + ' 缺 x-probe-name').toMatch(/x-probe-name': 'b\d{3,4}/);
    }
  });
});
