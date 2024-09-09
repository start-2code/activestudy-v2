import dayjs from 'dayjs';
import cloneDeep from 'lodash/cloneDeep';
import get from 'lodash/get';
import merge from 'lodash/merge';
import set from 'lodash/set';

import { DraggableElement } from '../types';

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
  const finalValue = isObject(oldValue) && !Array.isArray(oldValue) && isObject(value) ? merge(oldValue, value) : value;
  set(target, path, finalValue);
};

export const setWithAppend = (target: any, path: string | string[], index?: number, value?: any) => {
  let oldValue = get(target, path);

  if (oldValue === undefined || oldValue === null) {
    oldValue = [];
    set(target, path, oldValue);
  }

  if (!Array.isArray(oldValue)) {
    throw new Error(
      `Cannot append to an element that is not an array. Trying to append to: ${JSON.stringify(oldValue)}`
    );
  }

  const finalIndex = index === undefined ? oldValue.length - 1 : index;
  const nextItem = value !== undefined ? value : cloneDeep(oldValue[finalIndex]);

  set(target, path, [...oldValue.slice(0, finalIndex), nextItem, ...oldValue.slice(finalIndex)]);

  return finalIndex + 1;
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

export const forEachComponent = (
  components: DraggableElement[][],
  callback: (component: DraggableElement, selectedSlideIndex: number, selectedComponentIndex: number) => any
) => {
  components?.forEach((componentPage, selectedSlideIndex) => {
    componentPage?.forEach((component, selectedComponentIndex) => {
      callback(component, selectedSlideIndex, selectedComponentIndex);
    });
  });
};

export function toNormalizedString(rawString: string = '') {
  return `${rawString}`
    .split(/[\n\s\t]+/)
    .map((word) => word.trim())
    .join(' ')
    .trim();
}
