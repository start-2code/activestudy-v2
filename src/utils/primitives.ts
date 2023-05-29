import dayjs from 'dayjs';
import cloneDeep from 'lodash/cloneDeep';
import get from 'lodash/get';
import merge from 'lodash/merge';
import set from 'lodash/set';

export const isObject = (value: any): boolean => !!value && typeof value === 'object';

export const templateIdToDateString = (templateId: string) => {
  const timestamp =
    templateId
      .split(/[/_]/gi)
      .map((str) => parseInt(str, 10))
      .find((num) => isFinite(num)) || Date.now();

  return dayjs(timestamp).format('DD MMM, YYYY, hh:mm a');
};

export const mergeInArrayElement = (arr: any[], index: number, patch: Record<string, any>) => {
  return arr.map((item, i: number) => (i === index ? merge(item, patch) : item));
};

export const setWithMerge = (target: any, path: string | string[], value: any) => {
  const oldValue = get(target, path);
  const finalValue = isObject(oldValue) && isObject(value) ? merge(oldValue, value) : value;
  set(target, path, finalValue);
};

export const setWithAppend = (target: any, path: string | string[], index: number) => {
  const oldValue = get(target, path);

  if (!Array.isArray(oldValue)) {
    throw new Error(
      `Cannot append to an element that is not an array. Trying to append to: ${JSON.stringify(oldValue)}`
    );
  }

  const nextItem = cloneDeep(oldValue[index]);

  set(target, path, [...oldValue.slice(0, index), nextItem, ...oldValue.slice(index)]);
};

export const setWithRemove = (target: any, path: string | string[], index: any) => {
  const oldValue = get(target, path);

  if (!Array.isArray(oldValue)) {
    throw new Error(
      `Cannot remove from an element that is not an array. Trying to remove from: ${JSON.stringify(oldValue)}`
    );
  }

  set(
    target,
    path,
    oldValue.filter((item, i) => i !== index)
  );
};
