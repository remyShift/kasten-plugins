import { expect, it } from 'vitest';
import { plainText, textParts } from './text-parts';

it.each([
  ['Work', [{ text: 'Work' }]],
  ['[[Portfolio]]', [{ text: 'Portfolio', target: 'Portfolio' }]],
  [
    'Fix [[Projects/Site#Todo|the site]] now',
    [{ text: 'Fix ' }, { text: 'the site', target: 'Projects/Site#Todo' }, { text: ' now' }],
  ],
  ['[[]] stays text', [{ text: '[[]] stays text' }]],
])('reads %s', (text, parts) => {
  expect(textParts(text)).toEqual(parts);
});

it('gives the text as it reads aloud', () => {
  expect(plainText('Fix [[Projects/Site|the site]] now')).toBe('Fix the site now');
});
