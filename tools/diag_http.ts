import { readFileSync } from 'fs';

async function main() {
  const base = 'http://localhost:3000/api/fengshui/floorplan';

  // 1. 官方样本 → 200 + 房间
  const good = readFileSync('tools/test_floorplan_real.png').toString('base64');
  let r = await fetch(`${base}/ai-recognize`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image: good }),
  });
  const goodBody = await r.json() as any;
  console.log('官方样本:', r.status, '| 房间', goodBody.result.floorPlan.rooms.length, '| 门', goodBody.result.doors.length, '| 窗', goodBody.result.windows.length, '| 墙', goodBody.result.walls.length, '| 诊断', goodBody.result.diagnosis.verdict, '| 置信度', goodBody.result.confidence.toFixed(3));

  // 2. 深色图 → 422 + 可读提示
  const dark = readFileSync('GcuHm8cbcAAdZ7L.jpg').toString('base64');
  r = await fetch(`${base}/ai-recognize`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image: dark }),
  });
  const darkBody = await r.json() as any;
  console.log('深色图:', r.status, '| fallback:', darkBody.fallback, '| 提示:', darkBody.error);

  // 3. 效果图 → 422 + 可读提示
  const render = readFileSync('HLBz_KaaYAEQ_gB.jpg').toString('base64');
  r = await fetch(`${base}/ai-recognize`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image: render }),
  });
  const renderBody = await r.json() as any;
  console.log('效果图:', r.status, '| fallback:', renderBody.fallback, '| 提示:', renderBody.error);

  // 4. 白底灰图 → 200（AI 结果差但可回退 CV，不拒绝）
  const gray = readFileSync('FyjQvXlaAAEssM7.jpg').toString('base64');
  r = await fetch(`${base}/ai-recognize`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image: gray }),
  });
  const grayBody = await r.json() as any;
  console.log('白底灰图:', r.status, '| 房间', grayBody.result.floorPlan.rooms.length, '| 诊断', grayBody.result.diagnosis.verdict);
}
main().catch((e) => { console.error('FAIL', e); process.exit(1); });
