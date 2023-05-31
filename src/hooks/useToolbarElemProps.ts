import clone from 'lodash/clone';
import get from 'lodash/get';
import { useCallback, useState } from 'react';

import { setWithAppend, setWithMerge, setWithRemove } from '../utils/primitives';

export default function useToolbarElemProps<DefType = any>(defaultValue: DefType[][] = [[]], pageIndex: number) {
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

  return {
    value,
    setValue,
    getValue,
    patchValue,
    addToArray,
    removeFromArray,
    getToolbarElemProps,
  };
}
