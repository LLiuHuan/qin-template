import { afterEach, describe, expect, it, vi } from 'vitest';

import { sanitizeFilename, saveBlob } from '@/utils/common';

describe('sanitizeFilename', () => {
  it('把路径分隔符与保留字符替换为下划线', () => {
    expect(sanitizeFilename('审计/报告\\2024:01*02?.xlsx')).toBe(
      '审计_报告_2024_01_02_.xlsx',
    );
  });

  it('覆盖 Windows 全部保留字符', () => {
    expect(sanitizeFilename('a<b>c"d|e?f*g:h')).toBe('a_b_c_d_e_f_g_h');
  });

  it('去掉控制字符（含换行与制表符）', () => {
    expect(sanitizeFilename('bad\u0000name\n\t.txt')).toBe('badname.txt');
  });

  it('保留中文、空格与常见点号', () => {
    expect(sanitizeFilename('审计报告 2024.01.pdf')).toBe(
      '审计报告 2024.01.pdf',
    );
  });

  it('修剪首尾空白', () => {
    expect(sanitizeFilename('  report.xlsx  ')).toBe('report.xlsx');
  });

  it.each(['', '   ', '\u0000\u0007', '\n\t'])(
    '清洗后为空时回落到 download：%s',
    (input) => {
      expect(sanitizeFilename(input)).toBe('download');
    },
  );

  it('路径穿越片段不会保留分隔符', () => {
    expect(sanitizeFilename('../../etc/passwd')).toBe('.._.._etc_passwd');
  });
});

interface FakeLink {
  href: string;
  download: string;
  style: Record<string, string>;
  click: () => void;
  remove: () => void;
}

describe('saveBlob', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('挂载临时 a 元素触发下载，并在下一个宏任务才撤销 object URL', () => {
    vi.useFakeTimers();
    const click = vi.fn();
    const remove = vi.fn();
    const link: FakeLink = {
      href: '',
      download: '',
      style: {},
      click,
      remove,
    };
    const append = vi.fn();
    vi.stubGlobal('document', {
      createElement: () => link,
      body: { append },
    });
    const revoke = vi.spyOn(URL, 'revokeObjectURL');

    saveBlob(new Blob(['license']), 'licenses/2024?.csv');

    expect(link.download).toBe('licenses_2024_.csv');
    expect(link.href.startsWith('blob:')).toBe(true);
    expect(append).toHaveBeenCalledWith(link);
    expect(click).toHaveBeenCalledTimes(1);
    expect(remove).toHaveBeenCalledTimes(1);
    // 关键回归点：点击当拍不能撤销，否则 Safari/Firefox 可能拿不到数据。
    expect(revoke).not.toHaveBeenCalled();

    vi.runAllTimers();

    expect(revoke).toHaveBeenCalledTimes(1);
    expect(revoke).toHaveBeenCalledWith(link.href);
  });

  it('click 抛错时仍然清理 DOM 与 object URL', () => {
    vi.useFakeTimers();
    const remove = vi.fn();
    const link: FakeLink = {
      href: '',
      download: '',
      style: {},
      click: () => {
        throw new Error('click failed');
      },
      remove,
    };
    vi.stubGlobal('document', {
      createElement: () => link,
      body: { append: vi.fn() },
    });
    const revoke = vi.spyOn(URL, 'revokeObjectURL');

    expect(() => saveBlob(new Blob(['x']), 'x.bin')).toThrow('click failed');
    expect(remove).toHaveBeenCalledTimes(1);

    vi.runAllTimers();

    expect(revoke).toHaveBeenCalledTimes(1);
  });
});
