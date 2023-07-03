import { useCallback, useMemo, useState } from 'react';

export default function useObjectState<DType = Record<string, any>>(defaultValue: DType) {
  const [value, setValue] = useState<DType>(defaultValue);
  const patchValue = useCallback((patchValue: DType) => {
    setValue((prevValue: DType) => {
      return {
        ...prevValue,
        ...patchValue,
      };
    });
  }, []);

  return useMemo(() => {
    return { value, setValue, patchValue };
  }, [value, setValue, patchValue]);
}
