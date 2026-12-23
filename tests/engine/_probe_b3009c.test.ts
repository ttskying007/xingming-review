import { describe, it } from 'vitest';
import { writeFileSync } from 'node:fs';
import { calcShensha } from '../../src/engine/bazi/shensha_calc';
// B3372：探针批（重扫描/大网格），默认跳过；PROBE_SCAN=1 手动运行。
const RUN_PROBE = process.env.PROBE_SCAN === '1';
(RUN_PROBE ? describe : describe.skip)('probe3', () => {
  it('x127 r1 full', () => {
    const r1 = calcShensha({ yearGan:'丙', yearZhi:'子', monthGan:'丙', monthZhi:'寅', dayGan:'甲', dayZhi:'辰', hourGan:'壬', hourZhi:'申', gender:'male' } as any);
    writeFileSync('docs/evidence/_tmp_b3009c_out.txt', JSON.stringify({
      x127: r1.find(x=>x.id==='x127') ?? null,
      count: r1.length,
      dimSet: [...new Set(r1.map(x=>x.dim))].join(','),
    }, null, 2));
  });
});
