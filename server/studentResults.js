import sanitizeHtml from 'sanitize-html';

const normalizeText = (value = '') => {
  if (Array.isArray(value)) {
    return value.map((item) => normalizeText(item)).join(' ');
  }
  return `${value}`
    .split(/[\n\s\t]+/)
    .map((word) => word.trim())
    .join(' ')
    .trim();
};

const getAnswerProps = (component) => {
  let child = component?.props?.children;
  while (child?.props?.children && !Array.isArray(child.props.children) && typeof child.props.children === 'object') {
    child = child.props.children;
  }
  return child?.props || component?.props?.children?.props || {};
};

const sanitizeRichText = (value) =>
  sanitizeHtml(`${value ?? ''}`, {
    allowedTags: ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 'ul', 'ol', 'li', 'a'],
    allowedAttributes: { a: ['href', 'target', 'rel'] },
    allowedSchemes: ['http', 'https', 'mailto'],
    transformTags: {
      a: sanitizeHtml.simpleTransform('a', { rel: 'noopener noreferrer' }),
    },
  });

const extractAnswer = (component, { richText = false } = {}) => {
  const childProps = getAnswerProps(component);
  if (Array.isArray(childProps.children)) {
    return childProps.children
      .filter((child) => child?.props?.checked)
      .map((child) => child?.props?.value);
  }
  const value = childProps.value ?? '';
  return richText ? sanitizeRichText(value) : value;
};

export const calculateStudentResult = (configuration, submission) => {
  let score = 0;
  let totalScore = 0;
  const answers = [];

  (configuration || []).forEach((page, pageIndex) => {
    (page || []).forEach((component, componentIndex) => {
      const points = Number(component?.props?.score ?? 1);
      const correctAnswers = component?.props?.correctAnswers || [];
      const submittedComponent = submission?.[pageIndex]?.[componentIndex];
      const ungraded = component?.props?.ungraded === true;
      const richText = component?.props?.children?.type === 'RichTextField';
      const answer = extractAnswer(submittedComponent, { richText });
      const controlType = component?.props?.children?.type;
      const usesOptions = controlType === 'RadioGroup' || controlType === 'FormGroup';

      answers.push({ pageIndex, componentIndex, answer, ...(ungraded ? { ungraded: true } : {}) });
      if (ungraded) {
        return;
      }

      totalScore += Number.isFinite(points) ? points : 0;
      if (usesOptions) {
        const actual = [...(Array.isArray(answer) ? answer : [])].sort().join(',').toLowerCase();
        const expected = [...correctAnswers].sort().join(',').toLowerCase();
        if (actual === expected) {
          score += Number.isFinite(points) ? points : 0;
        }
      } else if (normalizeText(answer) === normalizeText(correctAnswers)) {
        score += Number.isFinite(points) ? points : 0;
      }
    });
  });

  return { score, totalScore, answers };
};