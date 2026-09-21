import dayjs from 'dayjs';
import stringify from 'fast-json-stable-stringify';
import { cloneDeep } from 'lodash';
import get from 'lodash/get';
import merge from 'lodash/merge';
import set from 'lodash/set';
import React from 'react';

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

export const normalizeComponentPages = (components: any): DraggableElement[][] => {
  if (!Array.isArray(components)) {
    return [[]];
  }

  return Array.from({ length: Math.max(components.length, 1) }, (_, pageIndex) =>
    Array.isArray(components[pageIndex]) ? components[pageIndex] : []
  );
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

  if (index === undefined) {
    const nextValue = [...oldValue, value];
    set(target, path, [...oldValue, value]);
    return nextValue.length - 1;
  }

  // used to add new option to checkbox-group and radio-group
  const finalValue = value ?? cloneDeep(oldValue[index]);

  const nextValue = [...oldValue.slice(0, index), finalValue, ...oldValue.slice(index)];
  set(target, path, nextValue);

  return index;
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

export function toNormalizedString(rawString: any = ''): string {
  if (Array.isArray(rawString)) {
    return rawString.map((item: any) => toNormalizedString(item)).join(' ');
  }

  return `${rawString}`
    .split(/[\n\s\t]+/)
    .map((word) => word.trim())
    .join(' ')
    .trim();
}

export function isEqualStringify(objA: any, objB: any) {
  if (objA === objB) {
    return true;
  }

  return stringify(objA) === stringify(objB);
}

export function mapPropsToChildren(children: any, props: any) {
  return Array.isArray(children)
    ? children.map((child) => {
        return React.isValidElement(child) ? React.cloneElement<any>(child, props) : child;
      })
    : React.isValidElement(children)
    ? React.cloneElement<any>(children, props)
    : children;
}
