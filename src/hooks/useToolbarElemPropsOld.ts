import clone from 'lodash/clone';
import get from 'lodash/get';
import set from 'lodash/set';
import { useCallback, useState } from 'react';

import { forEachComponent, setWithAppend, setWithMerge, setWithRemove } from '../utils/primitives';

export default function useToolbarElemPropsOld<DefType = any>(defaultValue: DefType[][] = [[]]) {
  const [value, setValue] = useState<DefType[][]>(defaultValue);

  const getValue = useCallback(
    (path: string | any[]): any => {
      return get(value, path);
    },
    [value]
  );

  const patchValue = useCallback((path: string | any[], value: any) => {
    setValue((prevValue: any) => {
      setWithMerge(prevValue, path, value);
      return clone(prevValue);
    });
  }, []);

  const uncheckAll = useCallback(() => {
    setValue((prevValue: any) => {
      forEachComponent(prevValue, (component, selectedSlideIndex, selectedComponentIndex) => {
        const draggableElementProps = [selectedSlideIndex, selectedComponentIndex, 'props'];
        const groupElementProps = [...draggableElementProps, 'children', 'props'];
        const siblingsPath = [...groupElementProps, 'children'];

        get(prevValue, siblingsPath)?.forEach((elem: any, i: number) => {
          set(prevValue, [...siblingsPath, i, 'props', 'checked'], false);
        });
      });

      return clone(prevValue);
    });
  }, []);

  const addToArray = useCallback((path: string | any[], index?: number, value?: any) => {
    setValue((prevValue: any) => {
      setWithAppend(prevValue, path, index, value);
      return clone(prevValue);
    });
  }, []);

  const removeFromArray = useCallback((path: string | any[], index: number) => {
    setValue((prevValue: any) => {
      setWithRemove(prevValue, path, index);
      return clone(prevValue);
    });
  }, []);

  const getToolbarElemProps = useCallback(
    (
      path: string | any[],
      { preProcessor, postProcessor }: { preProcessor?: (value: any) => any; postProcessor?: (value: any) => any } = {}
    ) => {
      return {
        value: preProcessor ? preProcessor(get(value, path)) : get(value, path),
        onChange: (event: any) => {
          const value = event?.target?.value ?? event;

          patchValue(path, postProcessor ? postProcessor(value) : value);
        },
      };
    },
    [patchValue, value]
  );

  const getPercentToolbarElemProps = useCallback(
    (path: string | any[]) => {
      return {
        maxLength: 2,
        value: Math.round(((get(value, path) as unknown as number) ?? 0) * 100),
        onChange: (event: any) => {
          const value = event?.target?.value;
          patchValue(path, Math.max(0, Math.min(0.99, Math.round(parseInt(value)) / 100)));
        },
      };
    },
    [patchValue, value]
  );

  return {
    value,
    setValue,
    getValue,
    patchValue,
    addToArray,
    removeFromArray,
    getToolbarElemProps,
    getPercentToolbarElemProps,
    uncheckAll,
  };
}
