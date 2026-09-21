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

const extractAnswer = (component) => {
  const childProps = component?.props?.children?.props || {};
  if (Array.isArray(childProps.children)) {
    return childProps.children
      .filter((child) => child?.props?.checked)
      .map((child) => child?.props?.value);
  }
  return childProps.value ?? '';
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
      const answer = extractAnswer(submittedComponent);
      const usesOptions = Array.isArray(component?.props?.children?.props?.children);

      totalScore += Number.isFinite(points) ? points : 0;
      answers.push({ pageIndex, componentIndex, answer });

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