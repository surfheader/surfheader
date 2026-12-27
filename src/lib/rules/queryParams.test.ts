import { describe, expect, it } from 'vitest';
import { createQueryParamRule } from '../profiles/factories';
import { compileQueryParams, getActiveQueryParams, getQueryParamProblem } from './queryParams';

const param = createQueryParamRule;

describe('getQueryParamProblem', () => {
  it('ignores blank rows', () => {
    expect(getQueryParamProblem(param())).toBeNull();
    expect(getQueryParamProblem(param({ operation: 'remove' }))).toBeNull();
  });

  it('needs a name once a value is entered', () => {
    expect(getQueryParamProblem(param({ value: '1' }))).toMatchObject({ field: 'name' });
  });

  it.each(['a b', 'a\tb', 'a\u0000b'])('rejects the name %j', (name) => {
    expect(getQueryParamProblem(param({ name }))).toMatchObject({ field: 'name' });
  });

  it.each(['a\nb', 'a\rb', 'a\u007fb'])('rejects the value %j', (value) => {
    expect(getQueryParamProblem(param({ name: 'q', value }))).toMatchObject({ field: 'value' });
  });

  it('allows characters the browser encodes, and an empty value', () => {
    expect(getQueryParamProblem(param({ name: 'filter[]', value: 'a b&c#d' }))).toBeNull();
    expect(getQueryParamProblem(param({ name: 'q', value: 'x=y' }))).toBeNull();
    expect(getQueryParamProblem(param({ name: 'flag' }))).toBeNull();
  });

  it("doesn't check the value of a row that removes", () => {
    expect(
      getQueryParamProblem(param({ name: 'q', value: 'a b', operation: 'remove' })),
    ).toBeNull();
  });
});

describe('getActiveQueryParams', () => {
  it('keeps enabled, named, valid rows', () => {
    const ok = param({ name: 'debug', value: '1' });
    const rows = [ok, param({ name: 'off', enabled: false }), param({ name: 'bad name' }), param()];
    expect(getActiveQueryParams(rows)).toEqual([ok]);
  });
});

describe('compileQueryParams', () => {
  it('returns null without active rows', () => {
    expect(compileQueryParams([])).toBeNull();
    expect(compileQueryParams([param({ name: 'x', enabled: false })])).toBeNull();
  });

  it('splits rows into params to set and params to remove', () => {
    expect(
      compileQueryParams([
        param({ name: ' debug ', value: '1' }),
        param({ name: 'utm_source', operation: 'remove' }),
        param({ name: 'lang', value: 'en', onlyIfPresent: true }),
      ]),
    ).toEqual({
      addOrReplaceParams: [
        { key: 'debug', value: '1' },
        { key: 'lang', value: 'en', replaceOnly: true },
      ],
      removeParams: ['utm_source'],
    });
  });

  it('omits empty lists', () => {
    expect(compileQueryParams([param({ name: 'a', operation: 'remove' })])).toEqual({
      removeParams: ['a'],
    });
    expect(compileQueryParams([param({ name: 'a', value: '' })])).toEqual({
      addOrReplaceParams: [{ key: 'a', value: '' }],
    });
  });

  it('lets the last row with a name win', () => {
    expect(
      compileQueryParams([
        param({ name: 'a', value: '1' }),
        param({ name: 'b', value: '2' }),
        param({ name: 'a', operation: 'remove' }),
      ]),
    ).toEqual({ addOrReplaceParams: [{ key: 'b', value: '2' }], removeParams: ['a'] });
  });
});
