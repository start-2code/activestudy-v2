import { ReplitConnectors } from '@replit/connectors-sdk';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

const GMAIL_CONNECTOR = 'google-mail';
const MAX_LINE_LENGTH = 88;

const toPrintableText = (value) =>
  `${value ?? ''}`
    .replace(/[^\x20-\x7E\n]/g, '?')
    .trim();

const formatAnswer = (answer) => {
  if (Array.isArray(answer)) {
    return answer.length ? answer.join(', ') : 'No answer';
  }
  return answer === '' || answer === null || answer === undefined ? 'No answer' : `${answer}`;
};

const wrapText = (text, maxLength = MAX_LINE_LENGTH) => {
  const words = toPrintableText(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let currentLine = '';

  for (const word of words) {
    if (!currentLine) {
      currentLine = word;
    } else if (`${currentLine} ${word}`.length <= maxLength) {
      currentLine = `${currentLine} ${word}`;
    } else {
      lines.push(currentLine);
      currentLine = word;
    }
  }

  if (currentLine) {
    lines.push(currentLine);
  }
  return lines.length ? lines : [''];
};

export const buildCompletedActivityPdf = async ({
  sourcePdf,
  activityId,
  studentName,
  result,
}) => {
  const document = await PDFDocument.load(sourcePdf);
  const regularFont = await document.embedFont(StandardFonts.Helvetica);
  const boldFont = await document.embedFont(StandardFonts.HelveticaBold);
  const completedAt = new Date(result.completed_at || Date.now()).toLocaleString('en-GB', {
    timeZone: 'UTC',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const scorePercent =
    result.total_score > 0 ? Math.round((result.score / result.total_score) * 100) : 0;
  let page;
  let y;

  const addPage = () => {
    page = document.addPage([612, 792]);
    y = 748;
  };
  const drawLine = (text, { bold = false, size = 11, color = rgb(0.1, 0.1, 0.1) } = {}) => {
    if (y < 54) {
      addPage();
    }
    page.drawText(toPrintableText(text), {
      x: 48,
      y,
      size,
      font: bold ? boldFont : regularFont,
      color,
    });
    y -= size + 8;
  };

  addPage();
  drawLine('Completed activity result', { bold: true, size: 20, color: rgb(0.1, 0.25, 0.55) });
  y -= 8;
  drawLine(`Activity: ${activityId}`, { bold: true });
  drawLine(`Student: ${studentName}`);
  drawLine(`Completed: ${completedAt} UTC`);
  drawLine(`Score: ${result.score} / ${result.total_score} (${scorePercent}%)`, { bold: true });
  y -= 12;
  drawLine('Submitted answers', { bold: true, size: 15 });

  for (const answer of result.answers || []) {
    const heading = `Page ${answer.pageIndex + 1}, question ${answer.componentIndex + 1}`;
    drawLine(heading, { bold: true });
    for (const line of wrapText(formatAnswer(answer.answer))) {
      drawLine(`  ${line}`);
    }
    y -= 6;
  }

  return Buffer.from(await document.save());
};

const encodeHeader = (value) => {
  const text = `${value ?? ''}`.replace(/[\r\n]+/g, ' ').trim();
  return /^[\x20-\x7E]*$/.test(text)
    ? text
    : `=?UTF-8?B?${Buffer.from(text, 'utf8').toString('base64')}?=`;
};

const wrapBase64 = (buffer) => buffer.toString('base64').match(/.{1,76}/g)?.join('\r\n') || '';

export const createResultEmailRaw = ({
  recipient,
  activityId,
  studentName,
  result,
  pdf,
}) => {
  const boundary = `activestudy_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const scorePercent =
    result.total_score > 0 ? Math.round((result.score / result.total_score) * 100) : 0;
  const subject = `ActiveStudy result: ${activityId} - ${studentName}`;
  const fileName = `${toPrintableText(activityId).replace(/[^a-zA-Z0-9_-]+/g, '-') || 'activity'}-completed.pdf`;
  const summary = [
    `Activity: ${activityId}`,
    `Student: ${studentName}`,
    `Score: ${result.score} / ${result.total_score} (${scorePercent}%)`,
    '',
    'The completed activity and submitted answers are attached as a PDF.',
  ].join('\r\n');

  return [
    `To: ${recipient}`,
    `Subject: ${encodeHeader(subject)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    summary,
    '',
    `--${boundary}`,
    `Content-Type: application/pdf; name="${fileName}"`,
    'Content-Transfer-Encoding: base64',
    `Content-Disposition: attachment; filename="${fileName}"`,
    '',
    wrapBase64(pdf),
    '',
    `--${boundary}--`,
    '',
  ].join('\r\n');
};

export const sendResultEmail = async (email) => {
  const connectors = new ReplitConnectors();
  const rawMessage = createResultEmailRaw(email);
  const response = await connectors.proxy(GMAIL_CONNECTOR, '/gmail/v1/users/me/messages/send', {
    method: 'POST',
    body: {
      raw: Buffer.from(rawMessage, 'utf8').toString('base64url'),
    },
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Gmail send failed (${response.status})${details ? `: ${details.slice(0, 300)}` : ''}`);
  }

  return response.json();
};