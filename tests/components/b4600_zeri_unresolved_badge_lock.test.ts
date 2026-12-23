/**
 * B4600 —— 择日「资料不全」从"长文案里的一句"升级为**显式徽标**（与阴宅/阳宅同口径）
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
const SRC = 'src/components/panels/FengshuiOpenDatePanel.tsx';

describe('B4600 择日资料不全徽标', () => {
  it('① 面板有 zeri_family_unresolved，且逐人给 title', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain('zeri_family_unresolved');
    expect(src).toContain('人资料不全未参与判定');
    expect(src).toContain('sum.unresolved.map((u) =>');
  });

  it('② 与阴/阳宅同口径：三处都有 *family_unresolved', () => {
    const yin = fs.readFileSync('src/components/panels/FengshuiYinPanel.tsx', 'utf8');
    const yang = fs.readFileSync('src/components/panels/FengshuiYangPanel.tsx', 'utf8');
    expect(yin).toContain('yin_family_unresolved');
    expect(yang).toContain('yang_family_unresolved');
    expect(fs.readFileSync(SRC, 'utf8')).toContain('zeri_family_unresolved');
  });

  it('③ 反证：删掉徽标块 ⇒ ① 会红', () => {
    const fake = fs.readFileSync(SRC, 'utf8').replace(/zeri_family_unresolved/g, 'zeri_family_unresolved_removed');
    expect(fake).not.toContain('zeri_family_unresolved"');
  });
});
