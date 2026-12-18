import { describe, expect, it } from 'vitest';
import { createHeaderRule } from '../profiles/factories';
import {
  canAppend,
  compileHeaders,
  isValidHeaderName,
  isValidHeaderValue,
  toModifyHeaderInfo,
} from './headers';

describe('isValidHeaderName', () => {
  it.each(['X-Debug', 'authorization', 'X_Custom.1', "x-!#$%&'*+^`|~"])('accepts %s', (name) => {
    expect(isValidHeaderName(name)).toBe(true);
  });

  it.each(['', 'X Debug', 'X-Debug:', 'Héader', 'X-(a)'])('rejects %j', (name) => {
    expect(isValidHeaderName(name)).toBe(false);
  });
});

describe('isValidHeaderValue', () => {
  it('accepts ordinary values, including tabs', () => {
    expect(isValidHeaderValue('Bearer abc.def')).toBe(true);
    expect(isValidHeaderValue('a\tb')).toBe(true);
  });

  it('rejects line breaks and other control characters', () => {
    expect(isValidHeaderValue('a\r\nX-Injected: 1')).toBe(false);
    expect(isValidHeaderValue('a\0b')).toBe(false);
  });
});

describe('canAppend', () => {
  it('allows appends to allowlisted request headers, case-insensitively', () => {
    expect(canAppend('Accept-Language', 'request')).toBe(true);
  });

  it('disallows appends to other request headers', () => {
    expect(canAppend('X-Custom', 'request')).toBe(false);
  });

  it('allows appends to any response header', () => {
    expect(canAppend('X-Custom', 'response')).toBe(true);
  });
});

describe('toModifyHeaderInfo', () => {
  it('sets a header to its value', () => {
    expect(
      toModifyHeaderInfo(createHeaderRule({ name: 'X-Debug', value: '1' }), 'request'),
    ).toEqual({ header: 'X-Debug', operation: 'set', value: '1' });
  });

  it('trims surrounding whitespace from the name', () => {
    expect(
      toModifyHeaderInfo(createHeaderRule({ name: '  X-Debug ', value: '1' }), 'request')?.header,
    ).toBe('X-Debug');
  });

  it('removes the header when the value is empty', () => {
    expect(toModifyHeaderInfo(createHeaderRule({ name: 'Cookie' }), 'request')).toEqual({
      header: 'Cookie',
      operation: 'remove',
    });
  });

  it('sends an empty value when sendEmptyValue is set', () => {
    expect(
      toModifyHeaderInfo(createHeaderRule({ name: 'X-Empty', sendEmptyValue: true }), 'request'),
    ).toEqual({ header: 'X-Empty', operation: 'set', value: '' });
  });

  it('appends when allowed', () => {
    expect(
      toModifyHeaderInfo(
        createHeaderRule({ name: 'Accept-Language', value: 'fr', append: true }),
        'request',
      )?.operation,
    ).toBe('append');
  });

  it('falls back to set when append is not allowed for the header', () => {
    expect(
      toModifyHeaderInfo(
        createHeaderRule({ name: 'X-Custom', value: '1', append: true }),
        'request',
      )?.operation,
    ).toBe('set');
  });

  it.each([
    ['disabled rows', { name: 'X-Debug', value: '1', enabled: false }],
    ['blank names', { name: '   ', value: '1' }],
    ['invalid names', { name: 'X Debug', value: '1' }],
    ['values with line breaks', { name: 'X-Debug', value: 'a\nb' }],
  ])('skips %s', (_label, overrides) => {
    expect(toModifyHeaderInfo(createHeaderRule(overrides), 'request')).toBeNull();
  });
});

describe('compileHeaders', () => {
  it('keeps the order of rows and drops skipped ones', () => {
    const result = compileHeaders(
      [
        createHeaderRule({ name: 'A', value: '1' }),
        createHeaderRule({ name: '' }),
        createHeaderRule({ name: 'B', value: '2' }),
      ],
      'request',
    );
    expect(result.map((h) => h.header)).toEqual(['A', 'B']);
  });

  it('lets the last row win when a header repeats, case-insensitively', () => {
    const result = compileHeaders(
      [
        createHeaderRule({ name: 'X-Env', value: 'staging' }),
        createHeaderRule({ name: 'Other', value: '1' }),
        createHeaderRule({ name: 'x-env', value: 'prod' }),
      ],
      'request',
    );
    expect(result).toEqual([
      { header: 'Other', operation: 'set', value: '1' },
      { header: 'x-env', operation: 'set', value: 'prod' },
    ]);
  });

  it('ignores a disabled duplicate', () => {
    const result = compileHeaders(
      [
        createHeaderRule({ name: 'X-Env', value: 'staging' }),
        createHeaderRule({ name: 'X-Env', value: 'prod', enabled: false }),
      ],
      'request',
    );
    expect(result).toEqual([{ header: 'X-Env', operation: 'set', value: 'staging' }]);
  });

  describe('Set-Cookie response rows', () => {
    const row = (value: string, append = true) =>
      createHeaderRule({ name: 'Set-Cookie', value, append });

    it('keeps every appending row, since each sets its own cookie', () => {
      const result = compileHeaders(
        [row('a=1'), createHeaderRule({ name: 'X-Other', value: '1' }), row('b=2')],
        'response',
      );
      expect(result).toEqual([
        { header: 'X-Other', operation: 'set', value: '1' },
        { header: 'Set-Cookie', operation: 'append', value: 'a=1' },
        { header: 'Set-Cookie', operation: 'append', value: 'b=2' },
      ]);
    });

    it('replaces the site’s cookies with all of them when a row replaces', () => {
      expect(compileHeaders([row('a=1'), row('b=2', false)], 'response')).toEqual([
        { header: 'Set-Cookie', operation: 'set', value: 'a=1' },
        { header: 'Set-Cookie', operation: 'append', value: 'b=2' },
      ]);
    });

    it('sets only the other rows’ cookies when a row removes the header', () => {
      expect(compileHeaders([row('a=1'), row(''), row('b=2')], 'response')).toEqual([
        { header: 'Set-Cookie', operation: 'set', value: 'a=1' },
        { header: 'Set-Cookie', operation: 'append', value: 'b=2' },
      ]);
      expect(compileHeaders([row(''), row('')], 'response')).toEqual([
        { header: 'Set-Cookie', operation: 'remove' },
      ]);
    });

    it('keeps a single row as it was', () => {
      expect(compileHeaders([row('a=1', false)], 'response')).toEqual([
        { header: 'Set-Cookie', operation: 'set', value: 'a=1' },
      ]);
    });

    it('still lets the last request row win', () => {
      expect(
        compileHeaders(
          [
            createHeaderRule({ name: 'Set-Cookie', value: 'a=1' }),
            createHeaderRule({ name: 'Set-Cookie', value: 'b=2' }),
          ],
          'request',
        ),
      ).toEqual([{ header: 'Set-Cookie', operation: 'set', value: 'b=2' }]);
    });
  });
});
