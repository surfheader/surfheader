import { describe, expect, it } from 'vitest';
import { createUrlFilter } from '../profiles/factories';
import { getActiveInitiators, toInitiatorDomain } from './initiators';

describe('toInitiatorDomain', () => {
  it.each([
    ['app.example.com', 'app.example.com'],
    ['  App.Example.COM. ', 'app.example.com'],
    ['localhost', 'localhost'],
    ['127.0.0.1', '127.0.0.1'],
    ['bücher.de', 'xn--bcher-kva.de'],
  ])('accepts %j as %j', (input, expected) => {
    expect(toInitiatorDomain(input)).toBe(expected);
  });

  it.each([
    '',
    'https://app.example.com',
    'app.example.com/path',
    'localhost:3000',
    '*.example.com',
    'has space.com',
    '-bad.com',
    'a..b',
  ])('rejects %j', (input) => {
    expect(toInitiatorDomain(input)).toBeNull();
  });
});

describe('getActiveInitiators', () => {
  it('keeps enabled, valid domains of one type without duplicates', () => {
    const filters = [
      createUrlFilter('include', { pattern: 'App.example.com' }),
      createUrlFilter('include', { pattern: 'app.example.com' }),
      createUrlFilter('include', { pattern: 'off.example.com', enabled: false }),
      createUrlFilter('include', { pattern: 'https://bad' }),
      createUrlFilter('exclude', { pattern: 'ads.example.com' }),
    ];
    expect(getActiveInitiators(filters, 'include')).toEqual(['app.example.com']);
    expect(getActiveInitiators(filters, 'exclude')).toEqual(['ads.example.com']);
  });
});
