import { describe, it, expect } from 'vitest';
import { resolveBaziStatus, buildCuiBaziHint } from '../../src/engine/fengshui/yang/cui_bazi_bridge';

describe('cui_bazi_bridge', () => {
  it('有八字推算结果 → available（直接调用既有结果校正方位）', () => {
    const st = resolveBaziStatus({ hasBazi: true, yongshen: '木' });
    expect(st.status).toBe('available');
    expect(st.yongshen).toBe('木');
    expect(st.hint).toContain('木');
    expect(st.hint).toContain('校正');
    expect(st.hint).toContain('东方');
  });

  it('有八字结果且带身强 → available 并透传 bodyStrength', () => {
    const st = resolveBaziStatus({ hasBazi: true, yongshen: '火', bodyStrength: '弱' });
    expect(st.status).toBe('available');
    expect(st.bodyStrength).toBe('弱');
  });

  it('无八字结果 → not_purchased（提示未推算需另购，不阻塞通用催动方法）', () => {
    const st = resolveBaziStatus({ hasBazi: false });
    expect(st.status).toBe('not_purchased');
    expect(st.hint).toContain('另购');
    expect(st.hint).toContain('通用催动方法可用');
  });

  it('声明有八字但无用神 → 提示用神待补全，不误示另购', () => {
    const st = resolveBaziStatus({ hasBazi: true });
    expect(st.status).toBe('not_purchased');
    expect(st.hint).toContain('待用神解析补全');
    expect(st.hint).not.toContain('另购');
  });

  it('buildCuiBaziHint 组装五行为主文案（含五行名与方位偏好）', () => {
    const h = buildCuiBaziHint('金');
    expect(h).toContain('金');
    expect(h).toContain('西方');
    expect(h.length).toBeGreaterThan(10);
  });

  it('buildCuiBaziHint 未知五行 → 通用兜底文案', () => {
    const h = buildCuiBaziHint('金木水火土五行之外');
    expect(h).toContain('按命卦');
  });
});
