import assert from 'node:assert/strict';
import test from 'node:test';

import { calculateStudentResult } from './studentResults.js';

test('calculates text and choice answers on the server', () => {
  const configuration = [
    [
      {
        props: {
          score: 2,
          correctAnswers: ['London'],
          children: { props: { value: '' } },
        },
      },
      {
        props: {
          score: 3,
          correctAnswers: ['A', 'C'],
          children: {
            props: {
              children: [
                { props: { value: 'A', checked: false } },
                { props: { value: 'B', checked: false } },
                { props: { value: 'C', checked: false } },
              ],
            },
          },
        },
      },
    ],
  ];
  const submission = [
    [
      {
        props: {
          children: { props: { value: '  London ' } },
        },
      },
      {
        props: {
          children: {
            props: {
              children: [
                { props: { value: 'A', checked: true } },
                { props: { value: 'B', checked: false } },
                { props: { value: 'C', checked: true } },
              ],
            },
          },
        },
      },
    ],
  ];

  const result = calculateStudentResult(configuration, submission);
  assert.equal(result.score, 5);
  assert.equal(result.totalScore, 5);
  assert.deepEqual(result.answers, [
    { pageIndex: 0, componentIndex: 0, answer: '  London ' },
    { pageIndex: 0, componentIndex: 1, answer: ['A', 'C'] },
  ]);
});

test('does not trust a score supplied by the submission', () => {
  const configuration = [
    [
      {
        props: {
          score: 4,
          correctAnswers: ['correct'],
          children: { props: { value: '' } },
        },
      },
    ],
  ];
  const submission = [
    [
      {
        props: {
          score: 999,
          children: { props: { value: 'wrong' } },
        },
      },
    ],
  ];

  const result = calculateStudentResult(configuration, submission);
  assert.equal(result.score, 0);
  assert.equal(result.totalScore, 4);
});