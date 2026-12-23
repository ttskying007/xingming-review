/**
 * B3716 锁：**提交前拦一次**（空日期/空时间/年份越界），提示语面向用户而不是格式说明
 *
 * 由来：服务端 B3711 起对出生时间严格校验（非法即 400 + 技术性 detail）。
 * 用户把时间框清空时前端会拼出 `1996-06-22T:00` 直接发出 → 用户读到的是
 * 「出生时间不合法…（期望格式 YYYY-MM-DD HH:mm）」，而他只是**忘了选时间**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { guardBirthInput, MIN_BIRTH_YEAR, MAX_BIRTH_YEAR } from '../../src/utils/birth_input_guard.ts';

describe('B3716 出生信息提交前校验', () => {
  it('锁1：正常输入通过（含 `HH:mm` 与 `HH:mm:ss` 两种 input type=time 输出）', () => {
    expect(guardBirthInput({ birthDate: '1996-06-22', birthTime: '12:00' }).ok).toBe(true);
    expect(guardBirthInput({ birthDate: '1996-06-22', birthTime: '08:30:00' }).ok).toBe(true);
  });

  it('锁2：空时间 → 提示"请选择出生时间"并指向时间框（不是格式说明）', () => {
    const r = guardBirthInput({ birthDate: '1996-06-22', birthTime: '' });
    expect(r.ok).toBe(false);
    expect(r.message).toContain('请选择出生时间');
    expect(r.focusId).toBe('birth_time_input');
    expect(r.message).not.toContain('期望格式');
  });

  it('锁3：空日期 / 越界年份 / 时分越界都要拦，且指向对应输入框', () => {
    expect(guardBirthInput({ birthDate: '', birthTime: '12:00' }).focusId).toBe('birth_date_input');
    expect(guardBirthInput({ birthDate: '1000-01-01', birthTime: '12:00' }).ok).toBe(false);
    expect(guardBirthInput({ birthDate: '2200-01-01', birthTime: '12:00' }).ok).toBe(false);
    expect(guardBirthInput({ birthDate: '1996-06-22', birthTime: '25:00' }).ok).toBe(false);
    expect(guardBirthInput({ birthDate: '1996-06-22', birthTime: '12:99' }).ok).toBe(false);
  });

  it('锁4：年份区间与服务端一致（1857–2100，别各写一套）', () => {
    expect(MIN_BIRTH_YEAR).toBe(1857);
    expect(MAX_BIRTH_YEAR).toBe(2100);
    const serverSrc = fs.readFileSync(path.join(process.cwd(), 'server', 'birth_input_validation.ts'), 'utf8');
    expect(serverSrc).toContain('export const MIN_YEAR = 1857');
    expect(serverSrc).toContain('export const MAX_YEAR = 2100');
  });

  it('锁4b：**入参提示走独立通道**（不能复用"致命中断"错误横幅）', () => {
    const hook = fs.readFileSync(path.join(process.cwd(), 'src', 'hooks', 'useAnalysis.ts'), 'utf8');
    expect(hook).toContain('inputHint');
    expect(hook).toContain('setInputHint(guard.message');
    // 守卫分支里不许再写 errorStatus（否则界面显示「星野推算发生致命中断」）
    const guardBlock = hook.slice(hook.indexOf('const guard = guardBirthInput'), hook.indexOf('abortRef.current = false'));
    // 允许 `setErrorStatus('')` 清掉陈旧错误，但不许把**提示文案**塞进错误通道
    expect(guardBlock).not.toContain('setErrorStatus(guard');
    // App 渲染的是琥珀色提示块，而不是错误横幅
    const app = fs.readFileSync(path.join(process.cwd(), 'src', 'App.tsx'), 'utf8');
    expect(app).toContain('{inputHint &&');
    // 提示块紧跟在 inputHint 之后，不能是红色错误横幅
    const hintBlock = app.slice(app.indexOf('{inputHint &&'), app.indexOf('{inputHint &&') + 260);
    expect(hintBlock).not.toContain('bg-red-950/40');
  });

  it('锁5：已接线到 triggerAnalysis，且**不当作信任边界**（服务端仍独立校验）', () => {
    const hook = fs.readFileSync(path.join(process.cwd(), 'src', 'hooks', 'useAnalysis.ts'), 'utf8');
    expect(hook).toContain('guardBirthInput({ birthDate: params.birthDate, birthTime: params.birthTime })');
    expect(hook).toContain('setInputHint(guard.message');
    // 前端校验不能替代服务端：服务端必须仍有 readBirthParams 校验
    const server = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');
    expect(server).toContain('validateBirthDateTime(raw)');
  });
});
