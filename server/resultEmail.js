import { ReplitConnectors } from '@replit/connectors-sdk';
import sanitizeHtml from 'sanitize-html';
import sharp from 'sharp';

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

const richTextToPlainText = (value) =>
  sanitizeHtml(
    `${value ?? ''}`.replace(/<\/?(?:p|div|h[1-6]|li|ul|ol|blockquote|br)\b[^>]*>/gi, ' '),
    { allowedTags: [], allowedAttributes: {} },
  )
    .replace(/\s+/g, ' ')
    .trim();

const normalizeAnswer = (value) =>
  formatAnswer(value)
    .toLowerCase()
    .replace(/[\n\s\t]+/g, ' ')
    .trim();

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

const escapeXml = (value) =>
  toPrintableText(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');

const normalizePosition = (value) => {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) {
    return 0;
  }
  return Math.max(0, Math.min(1, numericValue > 1 ? numericValue / 100 : numericValue));
};

const getSubmittedAnswer = (answers, pageIndex, componentIndex) =>
  answers.find((answer) => answer.pageIndex === pageIndex && answer.componentIndex === componentIndex)?.answer;

const getComponentAnswerDetails = (component, answer) => {
  const children = component?.props?.children;
  const options = Array.isArray(children?.props?.children) ? children.props.children : null;
  const correctAnswers = component?.props?.correctAnswers || [];
  const ungraded = component?.props?.ungraded === true;

  if (ungraded) {
    return {
      correct: null,
      label: richTextToPlainText(answer) || 'No response',
      expectedLabel: '',
      options: [],
      ungraded: true,
    };
  }

  if (options) {
    const selectedAnswers = Array.isArray(answer) ? answer : [];
    const correct = selectedAnswers.length > 0 &&
      selectedAnswers.length === correctAnswers.length &&
      selectedAnswers.every((value) =>
        correctAnswers.some((correctAnswer) => normalizeAnswer(correctAnswer) === normalizeAnswer(value)),
      );
    return {
      correct,
      label: selectedAnswers.length ? selectedAnswers.join(', ') : 'No answer',
      expectedLabel: formatAnswer(correctAnswers),
      options: options.map((option) => {
        const value = option?.props?.value ?? '';
        const selected = selectedAnswers.some((selectedAnswer) => normalizeAnswer(selectedAnswer) === normalizeAnswer(value));
        const expected = correctAnswers.some((correctAnswer) => normalizeAnswer(correctAnswer) === normalizeAnswer(value));
        return { label: option?.props?.label ?? value, selected, expected };
      }),
    };
  }

  const expected = normalizeAnswer(correctAnswers);
  const actual = normalizeAnswer(answer);
  return {
    correct: actual === expected,
    label: formatAnswer(answer),
    expectedLabel: formatAnswer(correctAnswers),
    options: [],
    ungraded: false,
  };
};

export const createOverlaySvg = ({ width, height, pageComponents, answers, pageIndex, result, studentName }) => {
  const componentOverlays = [];
  for (const [componentIndex, component] of (pageComponents || []).entries()) {
    const answer = getSubmittedAnswer(answers, pageIndex, componentIndex);
    const details = getComponentAnswerDetails(component, answer);
    const x = normalizePosition(component?.props?.position?.x) * width;
    const y = normalizePosition(component?.props?.position?.y) * height;
    const color = details.ungraded ? '#3f4b5b' : details.correct ? '#147a35' : '#b42318';
    const background = details.ungraded ? '#f3f4f6' : details.correct ? '#e8f5e9' : '#ffebe9';
    const symbol = details.ungraded ? 'Response' : details.correct ? '✓ Correct' : '✗ Incorrect';
    const answerPrefix = details.ungraded ? 'Response: ' : details.correct ? 'Answer: ' : 'Your answer: ';
    const lines = wrapText(`${answerPrefix}${details.label}`, 34).slice(0, details.ungraded ? 4 : 2);
    const expectedLines =
      !details.ungraded && !details.correct
        ? wrapText(`Correct answer: ${details.expectedLabel}`, 34).slice(0, 2)
        : [];
    const optionLines = details.options.map((option) => {
      const optionColor = option.expected ? '#147a35' : option.selected ? '#b42318' : '#6b7280';
      const optionSymbol = option.expected ? '✓' : option.selected ? '✗' : '○';
      return { text: `${optionSymbol} ${option.label}`, color: optionColor };
    });
    const badgeWidth = Math.min(300, Math.max(190, width - x - 12));
    const badgeHeight = 34 + (lines.length + expectedLines.length) * 18 + optionLines.length * 16 + 8;
    const badgeX = Math.min(x, width - badgeWidth - 8);
    const badgeY = Math.min(y, height - badgeHeight - 8);
    const expectedStartY = badgeY + 40 + lines.length * 18;
    const optionsStartY = expectedStartY + expectedLines.length * 18;

    componentOverlays.push(`
      <rect x="${badgeX}" y="${badgeY}" width="${badgeWidth}" height="${badgeHeight}" rx="6"
        fill="${background}" fill-opacity="0.94" stroke="${color}" stroke-width="2"/>
      <text x="${badgeX + 10}" y="${badgeY + 20}" font-family="Arial, sans-serif"
        font-size="16" font-weight="700" fill="${color}">${symbol}</text>
      ${lines
        .map(
          (line, lineIndex) =>
            `<text x="${badgeX + 10}" y="${badgeY + 40 + lineIndex * 18}" font-family="Arial, sans-serif" font-size="14" fill="#202020">${escapeXml(line)}</text>`,
        )
        .join('')}
      ${expectedLines
        .map(
          (line, lineIndex) =>
            `<text x="${badgeX + 10}" y="${expectedStartY + lineIndex * 18}" font-family="Arial, sans-serif" font-size="14" font-weight="700" fill="#147a35">${escapeXml(line)}</text>`,
        )
        .join('')}
      ${optionLines
        .map(
          (option, optionIndex) =>
            `<text x="${badgeX + 10}" y="${optionsStartY + 16 + optionIndex * 16}" font-family="Arial, sans-serif" font-size="12" fill="${option.color}">${escapeXml(option.text)}</text>`,
        )
        .join('')}
    `);
  }

  const scorePercent = result.total_score > 0 ? Math.round((result.score / result.total_score) * 100) : 0;
  const header = pageIndex === 0
    ? `<rect x="12" y="12" width="360" height="54" rx="6" fill="#ffffff" fill-opacity="0.95" stroke="#244c8f" stroke-width="2"/>
       <text x="24" y="34" font-family="Arial, sans-serif" font-size="16" font-weight="700" fill="#244c8f">${escapeXml(studentName)}</text>
       <text x="24" y="54" font-family="Arial, sans-serif" font-size="14" fill="#202020">Score: ${result.score} / ${result.total_score} (${scorePercent}%)</text>`
    : '';

  return Buffer.from(`
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      ${header}
      ${componentOverlays.join('')}
    </svg>
  `);
};

export const buildCompletedActivityImages = async ({
  sourceImages,
  components,
  result,
  studentName,
}) =>
  Promise.all(
    sourceImages.map(async (sourceImage, pageIndex) => {
      const source = sharp(sourceImage.data);
      const metadata = await source.metadata();
      const width = metadata.width || 1200;
      const height = metadata.height || 1600;
      const overlay = createOverlaySvg({
        width,
        height,
        pageComponents: components?.[pageIndex],
        answers: result.answers || [],
        pageIndex,
        result,
        studentName,
      });

      return {
        name: sourceImage.name.replace(/\.[^.]+$/, '') + '-completed.png',
        mimeType: 'image/png',
        data: await source.composite([{ input: overlay }]).png().toBuffer(),
      };
    }),
  );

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
  images,
}) => {
  const boundary = `activestudy_${Date.now()}_${Math.random().toString(36).slice(2)}`;
  const scorePercent = result.total_score > 0 ? Math.round((result.score / result.total_score) * 100) : 0;
  const subject = `ActiveStudy result: ${activityId} - ${studentName}`;
  const summary = [
    `Activity: ${activityId}`,
    `Student: ${studentName}`,
    `Score: ${result.score} / ${result.total_score} (${scorePercent}%)`,
    '',
    'The completed form images are attached. Green marks indicate correct answers, red marks indicate incorrect answers, and ungraded responses are shown in grey.',
  ].join('\r\n');
  const parts = [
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
  ];

  for (const image of images) {
    const fileName = `${toPrintableText(image.name).replace(/[^a-zA-Z0-9_.-]+/g, '-') || 'completed-page.png'}`;
    parts.push(
      `--${boundary}`,
      `Content-Type: ${image.mimeType}; name="${fileName}"`,
      'Content-Transfer-Encoding: base64',
      `Content-Disposition: attachment; filename="${fileName}"`,
      '',
      wrapBase64(image.data),
      '',
    );
  }

  parts.push(`--${boundary}--`, '');
  return parts.join('\r\n');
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

export const sendAssignmentEmail = async ({
  recipient,
  studentName,
  activityId,
  activityUrl,
  dueAt,
}) => {
  const dueLine = dueAt
    ? `Due: ${new Date(dueAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}`
    : 'Due: No due date';
  const rawMessage = [
    `To: ${recipient}`,
    `Subject: ${encodeHeader(`ActiveStudy assignment: ${activityId}`)}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    `Hello ${toPrintableText(studentName)},`,
    '',
    `You have been assigned the ActiveStudy activity "${toPrintableText(activityId)}".`,
    dueLine,
    '',
    `Open assignment: ${activityUrl}`,
    '',
  ].join('\r\n');
  const connectors = new ReplitConnectors();
  const response = await connectors.proxy(GMAIL_CONNECTOR, '/gmail/v1/users/me/messages/send', {
    method: 'POST',
    body: { raw: Buffer.from(rawMessage, 'utf8').toString('base64url') },
  });

  if (!response.ok) {
    const details = await response.text();
    throw new Error(`Gmail assignment send failed (${response.status})${details ? `: ${details.slice(0, 300)}` : ''}`);
  }
  return response.json();
};