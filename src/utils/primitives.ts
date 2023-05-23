import dayjs from 'dayjs';

export const templateIdToDateString = (templateId: string) => {
  const timestamp =
    templateId
      .split(/[/_]/gi)
      .map((str) => parseInt(str, 10))
      .find((num) => isFinite(num)) || Date.now();

  return dayjs(timestamp).format('DD MMM, YYYY, hh:mm a');
};
