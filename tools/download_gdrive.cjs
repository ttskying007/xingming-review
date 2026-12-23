// 下载 CubiCasa5k 官方训练好的权重 model_best_val_loss_var.pkl（Google Drive）
// 来源: https://drive.google.com/file/d/1gRB7ez1e4H7a9Y09lLqRuna0luZO5VRK/view
const fs = require('fs');
const path = require('path');

const FILE_ID = '1gRB7ez1e4H7a9Y09lLqRuna0luZO5VRK';
const DEST = path.join(__dirname, '..', 'models', 'model_best_val_loss_var.pkl');

async function getConfirmToken() {
  // 先请求页面获取 confirm token（大文件需要）
  const res = await fetch(`https://drive.google.com/uc?export=download&id=${FILE_ID}`, {
    redirect: 'follow',
    headers: { 'User-Agent': 'Mozilla/5.0' },
  });
  const html = await res.text();
  const m = html.match(/name="confirm" value="([^"]+)"/);
  if (m) return m[1];
  // 无 confirm 说明文件小或可直接下载
  return null;
}

async function main() {
  fs.mkdirSync(path.dirname(DEST), { recursive: true });
  console.log('开始下载 CubiCasa5k 官方训练权重...');
  const confirm = await getConfirmToken();
  const url = confirm
    ? `https://drive.google.com/uc?export=download&id=${FILE_ID}&confirm=${confirm}`
    : `https://drive.google.com/uc?export=download&id=${FILE_ID}`;
  console.log('下载 URL:', url);
  const res = await fetch(url, {
    redirect: 'follow',
    headers: { 'User-Agent': 'Mozilla/5.0' },
  });
  if (!res.ok) { console.error('HTTP', res.status); process.exit(1); }
  const ct = res.headers.get('content-type') || '';
  const cd = res.headers.get('content-disposition') || '';
  console.log('Content-Type:', ct, '| Content-Disposition:', cd.slice(0, 120));
  const buf = Buffer.from(await res.arrayBuffer());
  // Google Drive 病毒扫描页会返回 html
  const head = buf.slice(0, 512).toString('utf8');
  if (head.includes('<html') || head.includes('Google Drive')) {
    console.error('下载被重定向到网页（可能需确认），前 512 字节:');
    console.error(head.slice(0, 300));
    process.exit(1);
  }
  fs.writeFileSync(DEST, buf);
  console.log('完成:', DEST, (buf.length / 1024 / 1024).toFixed(1), 'MB');
  console.log('文件头 hex:', buf.slice(0, 8).toString('hex'));
}

main().catch(e => { console.error('失败:', e.message); process.exit(1); });
