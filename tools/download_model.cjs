// 下载 CubiCasa5k 官方预训练权重 model_1427.pth
// 来源: https://github.com/cubicasa/cubicasa5k/blob/master/floortrans/models/model_1427.pth
// 注意: 仓库默认分支是 master（main 分支不存在，raw.githubusercontent 会 404）
const fs = require('fs');
const path = require('path');

const URL = 'https://raw.githubusercontent.com/cubicasa/cubicasa5k/master/floortrans/models/model_1427.pth';
const DEST = path.join(__dirname, '..', 'models', 'model_1427.pth');

async function main() {
  fs.mkdirSync(path.dirname(DEST), { recursive: true });
  console.log('下载中:', URL);
  const res = await fetch(URL, { headers: { 'User-Agent': 'node' } });
  if (!res.ok) { console.error('HTTP', res.status); process.exit(1); }
  const buf = Buffer.from(await res.arrayBuffer());
  fs.writeFileSync(DEST, buf);
  console.log('完成:', DEST, (buf.length / 1024 / 1024).toFixed(1), 'MB');
  // 校验文件头（torch save 是 zip 格式 或 pickle）
  const head = buf.slice(0, 8).toString('hex');
  console.log('文件头:', head, head.startsWith('504b') ? '(ZIP/torch 新格式)' : '(pickle/torch 旧格式)');
}

main().catch(e => { console.error('失败:', e.message); process.exit(1); });
