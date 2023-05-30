import clone from 'lodash/clone';
import get from 'lodash/get';
import { useCallback, useState } from 'react';

import { setWithAppend, setWithMerge, setWithRemove } from '../utils/primitives';

export default function useToolbarElemProps<DefType = any>(defaultComponents: DefType) {
  const [value, setValue] = useState<DefType>(defaultComponents);

  const getValue = useCallback(
    (path: string | any[]) => {
      return get(value, path);
    },
    [value]
  );

  const patchValue = useCallback((path: string | any[], value: any) => {
    setValue((prevComponents: any) => {
      setWithMerge(prevComponents, path, value);
      return clone(prevComponents);
    });
  }, []);

  const addToArray = useCallback((path: string | any[], index: number) => {
    setValue((prevComponents: any) => {
      setWithAppend(prevComponents, path, index);
      return clone(prevComponents);
    });
  }, []);

  const removeFromArray = useCallback((path: string | any[], index: number) => {
    setValue((prevComponents: any) => {
      setWithRemove(prevComponents, path, index);
      return clone(prevComponents);
    });
  }, []);

  const getToolbarElemProps = useCallback(
    (path: string | any[], postProcessor?: (value: any) => any) => {
      return {
        value: get(value, path),
        onChange: (event: any) => {
          const value = event?.target?.value;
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
