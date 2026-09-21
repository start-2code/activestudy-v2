import assert from 'node:assert/strict';
import test from 'node:test';

import sharp from 'sharp';

import { buildCompletedActivityImages, createOverlaySvg, createResultEmailRaw } from './resultEmail.js';

const result = {
  score: 2,
  total_score: 3,
  answers: [
    { pageIndex: 0, componentIndex: 0, answer: 'First answer' },
    { pageIndex: 0, componentIndex: 1, answer: ['A', 'C'] },
  ],
  completed_at: '2026-09-21T10:00:00.000Z',
};

test('overlays completion status on each original activity page', async () => {
  const source = await sharp({
    create: { width: 800, height: 1000, channels: 4, background: 'white' },
  })
    .png()
    .toBuffer();

  const completed = await buildCompletedActivityImages({
    sourceImages: [{ name: 'page-1.png', data: source }],
    components: [[
      {
        props: {
          position: { x: 0.1, y: 0.1 },
          correctAnswers: ['A'],
          children: {
            props: {
              children: [
                { props: { value: 'A', label: 'A' } },
                { props: { value: 'B', label: 'B' } },
              ],
            },
          },
        },
      },
    ]],
    result,
    studentName: 'Ada Student',
  });
  const metadata = await sharp(completed[0].data).metadata();

  assert.equal(completed[0].mimeType, 'image/png');
  assert.equal(metadata.width, 800);
  assert.equal(metadata.height, 1000);
});

test('creates a Gmail message with image attachments and result summary', () => {
  const raw = createResultEmailRaw({
    recipient: 'student@example.com',
    activityId: 'Fractions',
    studentName: 'Ada Student',
    result,
    images: [{ name: 'page-1-completed.png', mimeType: 'image/png', data: Buffer.from('example image') }],
  });

  assert.match(raw, /To: student@example\.com/);
  assert.match(raw, /Score: 2 \/ 3 \(67%\)/);
  assert.match(raw, /Content-Type: image\/png/);
  assert.match(raw, /Green marks indicate correct answers/);
  assert.match(raw, /Content-Disposition: attachment/);
});

test('shows submitted and correct answers for an incorrect response', () => {
  const overlay = createOverlaySvg({
    width: 800,
    height: 1000,
    pageComponents: [{
      props: {
        position: { x: 0.1, y: 0.1 },
        correctAnswers: ['Expected response'],
        children: { type: 'TextField', props: { value: '' } },
      },
    }],
    answers: [{ pageIndex: 0, componentIndex: 0, answer: 'Submitted response' }],
    pageIndex: 0,
    result: { score: 0, total_score: 1 },
    studentName: 'Ada Student',
  }).toString('utf8');

  assert.match(overlay, /Your answer: Submitted response/);
  assert.match(overlay, /Correct answer: Expected response/);
  assert.match(overlay, /Incorrect/);
});

test('shows an ungraded rich-text response without a correctness marker', () => {
  const overlay = createOverlaySvg({
    width: 800,
    height: 1000,
    pageComponents: [{
      props: {
        position: { x: 0.1, y: 0.1 },
        ungraded: true,
        correctAnswers: [],
        children: { type: 'RichTextField', props: { value: '' } },
      },
    }],
    answers: [{ pageIndex: 0, componentIndex: 0, answer: '<p><strong>Thoughtful</strong> response</p>' }],
    pageIndex: 0,
    result: { score: 0, total_score: 0 },
    studentName: 'Ada Student',
  }).toString('utf8');

  assert.match(overlay, />Response</);
  assert.match(overlay, /Response: Thoughtful response/);
  assert.doesNotMatch(overlay, /Correct|Incorrect/);
});

test('keeps paragraph and list-item separation in an emailed rich-text response', () => {
  const overlay = createOverlaySvg({
    width: 800,
    height: 1000,
    pageComponents: [{
      props: {
        position: { x: 0.1, y: 0.1 },
        ungraded: true,
        correctAnswers: [],
        children: { type: 'RichTextField', props: { value: '' } },
      },
    }],
    answers: [{
      pageIndex: 0,
      componentIndex: 0,
      answer: '<p>First paragraph</p><p>Second paragraph</p><ul><li>First item</li><li>Second item</li></ul>',
    }],
    pageIndex: 0,
    result: { score: 0, total_score: 0 },
    studentName: 'Ada Student',
  }).toString('utf8');

  const visibleText = overlay.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  assert.match(visibleText, /First paragraph Second paragraph/);
  assert.match(visibleText, /First item Second item/);
  assert.doesNotMatch(visibleText, /paragraphSecond|itemSecond/);
});