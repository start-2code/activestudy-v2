import assert from 'node:assert/strict';
import test from 'node:test';

import { PDFDocument } from 'pdf-lib';

import { buildCompletedActivityPdf, createResultEmailRaw } from './resultEmail.js';

const result = {
  score: 2,
  total_score: 3,
  answers: [
    { pageIndex: 0, componentIndex: 0, answer: 'First answer' },
    { pageIndex: 0, componentIndex: 1, answer: ['A', 'C'] },
  ],
  completed_at: '2026-09-21T10:00:00.000Z',
};

test('appends a completion summary to the original activity PDF', async () => {
  const source = await PDFDocument.create();
  source.addPage([612, 792]);

  const completed = await buildCompletedActivityPdf({
    sourcePdf: await source.save(),
    activityId: 'Fractions',
    studentName: 'Ada Student',
    result,
  });
  const parsed = await PDFDocument.load(completed);

  assert.equal(parsed.getPageCount(), 2);
});

test('creates a Gmail message with a PDF attachment and result summary', () => {
  const raw = createResultEmailRaw({
    recipient: 'student@example.com',
    activityId: 'Fractions',
    studentName: 'Ada Student',
    result,
    pdf: Buffer.from('example pdf'),
  });

  assert.match(raw, /To: student@example\.com/);
  assert.match(raw, /Score: 2 \/ 3 \(67%\)/);
  assert.match(raw, /Content-Type: application\/pdf/);
  assert.match(raw, /Content-Disposition: attachment/);
});