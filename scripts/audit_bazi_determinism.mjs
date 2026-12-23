#!/usr/bin/env node
/**
 * B5637 —— 八字确定性审计（用户："八维分数两次分析结果不一样"）。
 *
 * 做法：同一输入连跑两次 `compileFullReport`，逐叶比较（忽略时间戳/耗时类字段），
 * 并把用户点名的"八维"单独列出来。**引擎层若不稳定，这张表会直接指到具体字段。**
 *
 * 用法：npx tsx scripts/audit_bazi_determinism.mjs [--birth ...] [--gender 女] [--json] [--gate]
 */
const argv = process.argv.slice(2);
const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 && argv[i + 1] ? argv[i + 1] : d; };
const birth = opt('--birth', '2000-01-01T12:00:00');
const gender = opt('--gender', '女');
const asJson = argv.includes('--json');

const { compileFullReport } = await import('../src/engine/processor.ts');
const args = [birth, 116.4, 39.9, {}, 'Asia/Shanghai', gender, '未婚'];
const a = compileFullReport(...args);
const b = compileFullReport(...args);

/** 忽略：时间戳/耗时/自增 id/随机种子类字段（它们本来就该变） */
const IGNORE = /(^|\.)(generatedTime|timestamp|compiledAt|ms|durationMs|elapsed|perf|auditTrace|buildId|id|seed|random|requestId|timing)$/i;

function diff(av, bv, path, out) {
  if (out.length > 200) return;
  if (IGNORE.test(path)) return;
  if (av === bv) return;
  const ta = typeof av, tb = typeof bv;
  if (av && bv && ta === 'object' && tb === 'object' && !Array.isArray(av) !== !Array.isArray(bv) === false) {
    if (Array.isArray(av) && Array.isArray(bv)) {
      if (av.length !== bv.length) { out.push({ path, a: `len=${av.length}`, b: `len=${bv.length}` }); return; }
      for (let i = 0; i < Math.min(av.length, 60); i++) diff(av[i], bv[i], `${path}[${i}]`, out);
      return;
    }
    const keys = new Set([...Object.keys(av ?? {}), ...Object.keys(bv ?? {})]);
    for (const k of keys) diff(av?.[k], bv?.[k], path ? `${path}.${k}` : k, out);
    return;
  }
  if (Number.isNaN(av) && Number.isNaN(bv)) return;
  out.push({ path, a: av, b: bv });
}
const diffs = [];
diff(a, b, '', diffs);

const dims = ['character', 'marriage', 'career', 'wealth', 'health', 'family', 'education', 'work'];
const dimScores = (r) => Object.fromEntries(dims.map((d) => [d, r.comprehensiveBaziReport?.lifeAnalysis?.[d]?.score ?? null]));
const result = {
  birth, gender,
  determinismOk: diffs.length === 0,
  diffs: diffs.slice(0, 30),
  scores: {
    bazi: [a.baziScoring?.score, b.baziScoring?.score],
    synthesis: [a.synthesisScore, b.synthesisScore],
    dayunEqual: JSON.stringify(a.baziScoring?.dayunScores) === JSON.stringify(b.baziScoring?.dayunScores),
    dimsA: dimScores(a), dimsB: dimScores(b),
  },
};
if (asJson) console.log(JSON.stringify(result, null, 1));
else {
  console.log(`八字确定性：${birth} ${gender}`);
  console.log(`  两次一致：${result.determinismOk ? '是' : `否（${diffs.length} 处差异）`}`);
  for (const d of result.diffs) console.log(`  ✗ ${d.path}: ${JSON.stringify(d.a)} ≠ ${JSON.stringify(d.b)}`);
  console.log(`  八字总分 ${result.scores.bazi.join(' / ')}｜综合 ${result.scores.synthesis.join(' / ')}｜大运一致=${result.scores.dayunEqual}`);
  console.log(`  八维 A=${JSON.stringify(result.scores.dimsA)}`);
  console.log(`  八维 B=${JSON.stringify(result.scores.dimsB)}`);
}
process.exit(diffs.length > 0 ? 1 : 0);
