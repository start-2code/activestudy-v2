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

test('preserves sanitized rich text without grading it', () => {
  const configuration = [
    [
      {
        props: {
          score: 0,
          ungraded: true,
          correctAnswers: [],
          children: { type: 'RichTextField', props: { value: '' } },
        },
      },
      {
        props: {
          score: 2,
          correctAnswers: ['Yes'],
          children: { type: 'TextField', props: { value: '' } },
        },
      },
    ],
  ];
  const submission = [
    [
      {
        props: {
          children: {
            type: 'RichTextField',
            props: { value: '<p><strong>My response</strong><script>alert(1)</script></p>' },
          },
        },
      },
      {
        props: {
          children: { type: 'TextField', props: { value: 'Yes' } },
        },
      },
    ],
  ];

  const result = calculateStudentResult(configuration, submission);
  assert.equal(result.score, 2);
  assert.equal(result.totalScore, 2);
  assert.deepEqual(result.answers[0], {
    pageIndex: 0,
    componentIndex: 0,
    answer: '<p><strong>My response</strong></p>',
    ungraded: true,
  });
});

test('extracts a selected value from a nested select control', () => {
  const configuration = [[{
    props: {
      score: 1,
      correctAnswers: ['B'],
      children: {
        type: 'FormControl',
        props: {
          children: {
            type: 'Select',
            props: {
              value: '',
              children: [
                { props: { value: 'A' } },
                { props: { value: 'B' } },
              ],
            },
          },
        },
      },
    },
  }]];
  const submission = [[{
    props: {
      children: {
        type: 'FormControl',
        props: {
          children: {
            type: 'Select',
            props: { value: 'B' },
          },
        },
      },
    },
  }]];

  const result = calculateStudentResult(configuration, submission);
  assert.equal(result.score, 1);
  assert.equal(result.totalScore, 1);
  assert.equal(result.answers[0].answer, 'B');
});