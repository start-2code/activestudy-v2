import { cloneDeep } from 'lodash';
import get from 'lodash/get';
import set from 'lodash/set';
import { createContext, Dispatch, SetStateAction, useCallback, useContext, useMemo, useState } from 'react';
import { useHotkeys } from 'react-hotkeys-hook';

import { DraggableElement } from '../types';
import {
  forEachComponent,
  isEqualStringify,
  normalizeComponentPages,
  setWithAppend,
  setWithMerge,
  setWithRemove,
  toNormalizedString,
} from '../utils/primitives';
import useRole from './useRole';

interface ToolbarElemPropsContextType {
  value: DraggableElement[][];
  setValue: Dispatch<SetStateAction<DraggableElement[][]>>;
  getValue: (path: string | any[]) => any;
  getValueAsync: (path: string | any[]) => Promise<any>;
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
  setTabIndex: (componentIndex: number, tabIndex: number) => void;
  resizedComponentIndex: number;
  setResizedComponentIndex: Dispatch<SetStateAction<number>>;
  totalScore: number;
  currentScore: number;
  copySelected: () => void;
  paste: () => void;
  removeSelected: () => void;
}

const ToolbarElemPropsContext = createContext<ToolbarElemPropsContextType>({
  value: [] as any[],
  setValue: () => {},
  getValue: () => {},
  getValueAsync: async () => {},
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
  setTabIndex: () => {},
  resizedComponentIndex: -1,
  setResizedComponentIndex: () => {},
  totalScore: 0,
  currentScore: 0,
  copySelected: () => {},
  paste: () => {},
  removeSelected: () => {},
});

const defaultValue: DraggableElement[][] = [[]];

const assignMissingTabIndexes = (components: DraggableElement[][]) => {
  const usedIndexes = new Set<number>();
  let nextIndex = 1;

  components.forEach((page) => {
    (page || []).forEach((component) => {
      const tabIndex = component?.props?.tabIndex;
      if (typeof tabIndex === 'number' && Number.isInteger(tabIndex) && tabIndex > 0) {
        usedIndexes.add(tabIndex);
        nextIndex = Math.max(nextIndex, tabIndex + 1);
      }
    });
  });

  components.forEach((page) => {
    (page || []).forEach((component) => {
      const tabIndex = component?.props?.tabIndex;
      if (typeof tabIndex !== 'number' || !Number.isInteger(tabIndex) || tabIndex < 1) {
        while (usedIndexes.has(nextIndex)) {
          nextIndex++;
        }
        component.props.tabIndex = nextIndex;
        usedIndexes.add(nextIndex);
        nextIndex++;
      }
    });
  });

  return components;
};

export const ToolbarElemPropsProvider = ({ children }: { children: any }) => {
  const { role } = useRole();
  const [value, _setValue] = useState<DraggableElement[][]>(defaultValue);

  const setValue = useCallback((valueOrCb: SetStateAction<DraggableElement[][]>) => {
    _setValue((prevValue) => {
      const nextValue = typeof valueOrCb === 'function' ? valueOrCb(prevValue) : valueOrCb;

      const nextValueReIndexed = cloneDeep(normalizeComponentPages(nextValue));

      assignMissingTabIndexes(nextValueReIndexed);

      if (!isEqualStringify(nextValueReIndexed, nextValue)) {
        return nextValueReIndexed;
      }

      return nextValue;
    });
  }, []);

  const [selectedSlideIndex, setSelectedSlideIndex] = useState<number>(0);
  const [selectedComponentIndex, setSelectedComponentIndex] = useState<number>(-1);
  const [resizedComponentIndex, setResizedComponentIndex] = useState<number>(-1);
  const [copiedComponent, setCopiedComponent] = useState<DraggableElement | null>(null);

  const setTabIndex = useCallback(
    (componentIndex: number, requestedTabIndex: number) => {
      setValue((prevValue) => {
        const nextValue = cloneDeep(prevValue);
        const flattened = nextValue
          .flatMap((page, pageIndex) =>
            (page || []).map((component, pageComponentIndex) => ({
              component,
              pageIndex,
              pageComponentIndex,
            }))
          )
          .sort((first, second) => (first.component.props.tabIndex || 0) - (second.component.props.tabIndex || 0));
        const selected = flattened.findIndex(
          ({ pageIndex, pageComponentIndex }) =>
            pageIndex === selectedSlideIndex && pageComponentIndex === componentIndex
        );

        if (selected === -1) {
          return prevValue;
        }

        const nextPosition = Math.max(0, Math.min(flattened.length - 1, Math.round(requestedTabIndex) - 1));
        const [selectedComponent] = flattened.splice(selected, 1);
        flattened.splice(nextPosition, 0, selectedComponent);

        flattened.forEach(({ component }, index) => {
          component.props.tabIndex = index + 1;
        });

        return nextValue;
      });
    },
    [selectedSlideIndex, setValue]
  );

  const getValue = useCallback(
    (path: string | any[]): any => {
      return get(value, path);
    },
    [value]
  );

  const getValueAsync = useCallback((path: string | any[]): any => {
    return new Promise((resolve) => {
      _setValue((prevValue) => {
        if (path?.length === 0) {
          resolve(prevValue);
        } else {
          resolve(get(prevValue, path));
        }

        return prevValue;
      });
    });
  }, []);

  const patchValue = useCallback((path: string | any[], value: any) => {
    setValue((prevValue: any) => {
      if (isEqualStringify(get(prevValue, path), value)) {
        // do nothing if value already matches
        return prevValue;
      }

      const nextValue = cloneDeep(prevValue);
      setWithMerge(nextValue, path, value);

      return nextValue;
    });
  }, []);

  const uncheckAll = useCallback(() => {
    setValue((prevValue: any) => {
      const nextValue = cloneDeep(prevValue);

      forEachComponent(prevValue, (component, selectedSlideIndex, selectedComponentIndex) => {
        const draggableElementProps = [selectedSlideIndex, selectedComponentIndex, 'props'];
        const subElementTypePath = [...draggableElementProps, 'children', 'type'];
        const subElementType = get(nextValue, subElementTypePath);
        const subElementPropsPath = [...draggableElementProps, 'children', 'props'];
        const siblingsPath = [...subElementPropsPath, 'children'];

        const siblingsList = get(nextValue, siblingsPath);

        if (!Array.isArray(siblingsList)) {
          set(nextValue, [...subElementPropsPath, 'value'], subElementType === 'DoubleTextField' ? ['', ''] : '');
          return;
        }

        siblingsList?.forEach((elem: any, i: number) => {
          set(nextValue, [...siblingsPath, i, 'props', 'checked'], false);
        });
      });

      return nextValue;
    });
  }, []);

  const setScore = useCallback((score: number) => {
    setValue((prevValue: any) => {
      forEachComponent(prevValue, (component, selectedSlideIndex, selectedComponentIndex) => {
        set(prevValue, [selectedSlideIndex, selectedComponentIndex, 'props', 'score'], score);
      });

      return cloneDeep(prevValue);
    });
  }, []);

  const addToArray = useCallback((path: string | any[], index?: number, value?: any) => {
    setValue((prevValue: any) => {
      const nextValue = cloneDeep(prevValue);

      setWithAppend(nextValue, path, index, value);

      return nextValue;
    });
  }, []);

  const removeFromArray = useCallback((path: string | any[], index: number) => {
    setValue((prevValue: any) => {
      const nextValue = cloneDeep(prevValue);

      setWithRemove(nextValue, path, index);

      return nextValue;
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
      (value || []).reduce((pageAcc: number, componentPage: DraggableElement[]) => {
        const result = (componentPage || []).reduce((acc: number, component: DraggableElement) => {
          if (component?.props?.ungraded) {
            return acc;
          }
          return acc + (component?.props?.score ?? 1);
        }, 0);

        return pageAcc + result;
      }, 0),
    [value]
  );

  const currentScore = useMemo(() => {
    let _currentScore = 0;

    forEachComponent(value, (component, selectedSlideIndex, selectedComponentIndex) => {
      if (component?.props?.ungraded) {
        return;
      }
      const correctAnswersObj: { [key: string]: boolean } = {};

      const draggableElementProps = [selectedSlideIndex, selectedComponentIndex, 'props'];
      const groupElementProps = [...draggableElementProps, 'children', 'props'];
      const siblingsPath = [...groupElementProps, 'children'];
      const textAreaValuePath = [...groupElementProps, 'value'];
      const siblingsList = getValue(siblingsPath);
      const correctAnswers = getValue([...draggableElementProps, 'correctAnswers']) || [];

      if (!Array.isArray(siblingsList)) {
        const textAreaValue = getValue(textAreaValuePath);
        if (toNormalizedString(textAreaValue) === toNormalizedString(correctAnswers)) {
          _currentScore += getValue([...draggableElementProps, 'score']) ?? 1;
        }
        return;
      }

      siblingsList?.forEach((elem: any, i: number) => {
        const formControlLabelProps = getValue([...siblingsPath, i, 'props']);
        correctAnswersObj[formControlLabelProps.value] = !!formControlLabelProps?.checked;
      });

      const studentAnswers = Object.keys(correctAnswersObj).filter((key) => correctAnswersObj[key]);

      if (studentAnswers.sort().join(',').toLowerCase() === correctAnswers.sort().join(',').toLowerCase()) {
        _currentScore += getValue([...draggableElementProps, 'score']) ?? 1;
      }
    });

    return _currentScore;
  }, [getValue, value]);

  const copySelected = useCallback(() => {
    if (selectedComponentIndex > -1 && selectedComponentIndex > -1) {
      const component = get(value, [selectedSlideIndex, selectedComponentIndex]);

      const nextCopiedComponent = cloneDeep(component);

      setCopiedComponent(nextCopiedComponent);
    }
  }, [selectedComponentIndex, selectedSlideIndex, value]);
  // bind OS relative cmd/ctrl + C shortcut
  useHotkeys('mod+C', copySelected, { enableOnFormTags: true });

  const paste = useCallback(() => {
    if (!copiedComponent) {
      return;
    }

    const shiftedComponent = cloneDeep(copiedComponent);

    shiftedComponent.props.position = {
      x: shiftedComponent.props.position.x + 0.05,
      y: shiftedComponent.props.position.y + 0.02,
    };

    addToArray([selectedSlideIndex], undefined, shiftedComponent);

    setCopiedComponent(cloneDeep(shiftedComponent));
  }, [addToArray, copiedComponent, selectedSlideIndex]);
  // bind OS relative cmd/ctrl + V shortcut
  useHotkeys('mod+V', paste);

  const removeSelected = useCallback(() => {
    if (role === 'teacher') {
      removeFromArray([selectedSlideIndex], selectedComponentIndex);
    }
  }, [removeFromArray, role, selectedComponentIndex, selectedSlideIndex]);
  // bind OS relative cmd/ctrl + D shortcut
  useHotkeys('mod+D', removeSelected, { enableOnFormTags: true });

  const toPrevPage = useCallback(async () => {
    const allSlides = await getValueAsync([]);
    const nextSelectedSlideIndex = selectedSlideIndex - 1 === -1 ? allSlides.length - 1 : selectedSlideIndex - 1;

    setSelectedSlideIndex(nextSelectedSlideIndex);
  }, [getValueAsync, selectedSlideIndex]);
  useHotkeys('Alt+Z', toPrevPage, { enableOnFormTags: true });

  const toNextPage = useCallback(async () => {
    const allSlides = await getValueAsync([]);
    const nextSelectedSlideIndex = selectedSlideIndex + 1 > allSlides.length - 1 ? 0 : selectedSlideIndex + 1;

    setSelectedSlideIndex(nextSelectedSlideIndex);
  }, [getValueAsync, selectedSlideIndex]);
  useHotkeys('Alt+X', toNextPage, { enableOnFormTags: true });

  const returnValue = useMemo(() => {
    return {
      value,
      setValue,
      getValue,
      getValueAsync,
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
      setTabIndex,
      resizedComponentIndex,
      setResizedComponentIndex,
      totalScore,
      currentScore,
      copySelected,
      paste,
      removeSelected,
    };
  }, [
    value,
    setValue,
    getValue,
    getValueAsync,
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
    setTabIndex,
    resizedComponentIndex,
    setResizedComponentIndex,
    totalScore,
    currentScore,
    copySelected,
    paste,
    removeSelected,
  ]);

  return <ToolbarElemPropsContext.Provider value={returnValue}>{children}</ToolbarElemPropsContext.Provider>;
};

export default function useToolbarElemProps() {
  return useContext(ToolbarElemPropsContext);
}
