import clone from 'lodash/clone';
import get from 'lodash/get';
import set from 'lodash/set';
import { createContext, Dispatch, SetStateAction, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { DraggableGroupElement } from '../types';
import { forEachComponent, setWithAppend, setWithMerge, setWithRemove } from '../utils/primitives';

interface ToolbarElemPropsContextType {
  value: DraggableGroupElement[][];
  setValue: Dispatch<SetStateAction<DraggableGroupElement[][]>>;
  getValue: (path: string | any[]) => any;
  patchValue: (path: string | any[], value: any) => void;
  addToArray: (path: string | any[], index?: number, value?: any) => void;
  removeFromArray: (path: string | any[], index: number) => void;
  getToolbarElemProps: (
    path: string | any[],
    opts?: {
      preProcessor?: (value: any) => any;
      postProcessor?: (value: any) => any;
    }
  ) => {
    value: any;
    onChange: (event: any) => void;
  };
  getPercentToolbarElemProps: (path: string | any[]) => {
    maxLength: number;
    value: number;
    onChange: (event: any) => void;
  };
  uncheckAll: () => void;
  setScore: (score: number) => void;
  selectedSlideIndex: number;
  setSelectedSlideIndex: Dispatch<SetStateAction<number>>;
  selectedComponentIndex: number;
  setSelectedComponentIndex: Dispatch<SetStateAction<number>>;
  totalScore: number;
  currentScore: number;
}

const ToolbarElemPropsContext = createContext<ToolbarElemPropsContextType>({
  value: [] as any[],
  setValue: () => {},
  getValue: () => {},
  patchValue: () => {},
  addToArray: () => {},
  removeFromArray: () => {},
  getToolbarElemProps: () => ({ value: null, onChange: () => {} }),
  getPercentToolbarElemProps: () => ({ maxLength: 2, value: 0, onChange: () => {} }),
  uncheckAll: () => {},
  setScore: () => {},
  selectedSlideIndex: 0,
  setSelectedSlideIndex: () => {},
  selectedComponentIndex: -1,
  setSelectedComponentIndex: () => {},
  totalScore: 0,
  currentScore: 0,
});

const defaultValue: DraggableGroupElement[][] = [[]];

export const ToolbarElemPropsProvider = ({ children }: { children: any }) => {
  const [value, setValue] = useState<DraggableGroupElement[][]>(defaultValue);

  const [selectedSlideIndex, setSelectedSlideIndex] = useState<number>(0);
  const [selectedComponentIndex, setSelectedComponentIndex] = useState<number>(-1);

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

  const setScore = useCallback((score: number) => {
    setValue((prevValue: any) => {
      forEachComponent(prevValue, (component, selectedSlideIndex, selectedComponentIndex) => {
        set(prevValue, [selectedSlideIndex, selectedComponentIndex, 'props', 'score'], score);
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

  const totalScore = useMemo(
    () =>
      (value || []).reduce((pageAcc: number, componentPage: DraggableGroupElement[]) => {
        const result = (componentPage || []).reduce((acc: number, component: DraggableGroupElement) => {
          return acc + (component?.props?.score ?? 1);
        }, 0);

        return pageAcc + result;
      }, 0),
    [value]
  );

  const currentScore = useMemo(() => {
    let _currentScore = 0;

    forEachComponent(value, (component, selectedSlideIndex, selectedComponentIndex) => {
      const correctAnswersObj: { [key: string]: boolean } = {};

      const draggableElementProps = [selectedSlideIndex, selectedComponentIndex, 'props'];
      const groupElementProps = [...draggableElementProps, 'children', 'props'];
      const siblingsPath = [...groupElementProps, 'children'];

      getValue(siblingsPath)?.forEach((elem: any, i: number) => {
        const formControlLabelProps = getValue([...siblingsPath, i, 'props']);
        correctAnswersObj[formControlLabelProps.value] = !!formControlLabelProps?.checked;
      });

      const studentAnswers = Object.keys(correctAnswersObj).filter((key) => correctAnswersObj[key]);

      const correctAnswers = getValue([...draggableElementProps, 'correctAnswers']) || [];

      if (studentAnswers.sort().join(',').toLowerCase() === correctAnswers.sort().join(',').toLowerCase()) {
        _currentScore += getValue([...draggableElementProps, 'score']) ?? 1;
      }
    });

    return _currentScore;
  }, [getValue, value]);

  const returnValue = useMemo(() => {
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
      setScore,
      selectedSlideIndex,
      setSelectedSlideIndex,
      selectedComponentIndex,
      setSelectedComponentIndex,
      totalScore,
      currentScore,
    };
  }, [
    value,
    setValue,
    getValue,
    patchValue,
    addToArray,
    removeFromArray,
    getToolbarElemProps,
    getPercentToolbarElemProps,
    uncheckAll,
    setScore,
    selectedSlideIndex,
    setSelectedSlideIndex,
    selectedComponentIndex,
    setSelectedComponentIndex,
    totalScore,
    currentScore,
  ]);

  return <ToolbarElemPropsContext.Provider value={returnValue}>{children}</ToolbarElemPropsContext.Provider>;
};

export default function useToolbarElemProps() {
  return useContext(ToolbarElemPropsContext);
}
