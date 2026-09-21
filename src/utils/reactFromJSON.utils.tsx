import { Box, Checkbox, FormControl, FormGroup, MenuItem, Select, Stack, TextField } from '@mui/material';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import AlphanumericEncoder from 'alphanumeric-encoder';
import clsx from 'clsx';
import get from 'lodash/get';
import { Resizable, ResizeCallback } from 're-resizable';
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import Draggable from 'react-draggable';
import { v4 as uuidv4 } from 'uuid';

import RichTextEditor from '../components/atoms/RichTextEditor';
import useRole from '../hooks/useRole';
import { ControlObject, ControlType, DraggableElement, FormControlLabelElement, Settings } from '../types';
import { isEqualStringify, mapPropsToChildren, toNormalizedString } from './primitives';

const alphanumericEncoder: AlphanumericEncoder = new AlphanumericEncoder();

const getControlTemplate = (controlType: ControlType): ((value: string) => FormControlLabelElement) => {
  return (value = '') => ({
    type: 'FormControlLabel',
    props: {
      sx: { zoom: 1 },
      label: value,
      value,
      control: {
        type: controlType,
      },
    },
  });
};

const radioTemplate = getControlTemplate('Radio');
const checkboxTemplate = getControlTemplate('Checkbox');

export const draggableRadioGroupTemplate = ({ x = 0.05, y = 0.05, defaultScore = 1 } = {}): DraggableElement => ({
  type: 'Draggable',
  props: {
    score: defaultScore,
    correctAnswers: [],
    position: { x, y },
    children: {
      type: 'RadioGroup',
      props: {
        row: false,
        name: uuidv4(),
        children: [radioTemplate('A'), radioTemplate('B'), radioTemplate('C')],
        sx: { pl: 1, pt: 1, pr: 1, pb: 1, gap: 1, backgroundColor: '#00000000' },
      },
    },
  },
});

export const draggableCheckboxGroupTemplate = ({ x = 0.1, y = 0.05, defaultScore = 1 } = {}): DraggableElement => ({
  type: 'Draggable',
  props: {
    score: defaultScore,
    correctAnswers: [],
    position: { x, y },
    children: {
      type: 'FormGroup',
      props: {
        row: false,
        name: uuidv4(),
        children: [checkboxTemplate('A'), checkboxTemplate('B'), checkboxTemplate('C')],
        sx: { pl: 1, pt: 1, pr: 1, pb: 1, gap: 1, backgroundColor: '#00000000' },
      },
    },
  },
});

export const draggableTextAreaTemplate = ({ x = 0.05, y = 0.1, defaultScore = 1 } = {}): DraggableElement => ({
  type: 'Draggable',
  props: {
    score: defaultScore,
    correctAnswers: ['Type your answer here'],
    position: { x, y },
    children: {
      type: 'TextField',
      props: {
        name: uuidv4(),
        value: '',
        sx: { zoom: 1, pl: 1, pt: 1, pr: 1, pb: 1, backgroundColor: '#ffffffff' },
      },
    },
  },
});

export const draggableSelectTemplate = ({ x = 0.05, y = 0.05, defaultScore = 1 } = {}): DraggableElement => ({
  type: 'Draggable',
  props: {
    score: defaultScore,
    correctAnswers: [],
    position: { x, y },
    children: {
      type: 'FormControl',
      props: {
        fullWidth: true,
        children: {
          type: 'Select',
          props: {
            name: uuidv4(),
            value: '',
            children: [
              { type: 'MenuItem', props: { value: 'A', children: 'Option A' } },
              { type: 'MenuItem', props: { value: 'B', children: 'Option B' } },
              { type: 'MenuItem', props: { value: 'C', children: 'Option C' } }
            ],
            sx: { width: 220, pl: 1, pt: 1, pr: 1, pb: 1, backgroundColor: '#ffffffff' }
          }
        }
      }
    }
  }
});

export const draggableDoubleTextAreaTemplate = ({ x = 0.1, y = 0.1, defaultScore = 1 } = {}): DraggableElement => ({
  type: 'Draggable',
  props: {
    score: defaultScore,
    correctAnswers: ['Text 1', 'Text 2'],
    position: { x, y },
    children: {
      type: 'DoubleTextField',
      props: {
        name: uuidv4(),
        value: ['', ''],
        sx: { zoom: 1, pl: 1, pt: 1, pr: 1, pb: 1, backgroundColor: '#ffffffff' },
      },
    },
  },
});

export const draggableRichTextTemplate = ({ x = 0.05, y = 0.1 } = {}): DraggableElement => ({
  type: 'Draggable',
  props: {
    score: 0,
    correctAnswers: [],
    ungraded: true,
    position: { x, y },
    children: {
      type: 'RichTextField',
      props: {
        name: uuidv4(),
        value: '',
        sx: { width: 320, height: 180, backgroundColor: '#ffffffff' },
      },
    },
  },
});

const Control = ({
  control,
  disabled,
  tabIndex,
  ...props
}: {
  control: ControlObject;
  disabled?: boolean;
  tabIndex: number;
  [key: string]: any;
}) => {
  switch (control.type) {
    case 'Radio':
      return <Radio disabled={disabled} tabIndex={tabIndex} {...props} />;
    case 'Checkbox':
      return <Checkbox disabled={disabled} tabIndex={tabIndex} {...props} />;
    default:
      return null;
  }
};

export const reassignControlValues = ({
  getValue,
  patchValue,
  parentPath,
}: {
  getValue: (path: any) => any;
  patchValue: (path: any, value: any) => any;
  parentPath: any[];
}) => {
  getValue(parentPath).forEach((elem: any, j: number) => {
    const prevLabel = getValue([...parentPath, j, 'props', 'label']);
    const value = alphanumericEncoder.encode(j + 1);

    patchValue([...parentPath, j, 'props'], {
      ...(prevLabel && prevLabel !== value ? { label: value } : {}),
      value: value,
      checked: false,
    });
  });
};

interface GetComponentMappingProps {
  renderType: 'mini' | 'full';
  settings: Settings;
  showStudentsScore: boolean;
  selectedComponentIndex: number;
  setSelectedComponentIndex?: (index: number) => void;
  resizedComponentIndex: number;
  setResizedComponentIndex?: (index: number) => void;
  setCoords?: (index: number, position: { x: number; y: number }) => void;
  setTextValue?: (index: number, value: any) => void;
  setZoom?: (index: number, zoom: number) => void;
  setDims?: (index: number, { width, height }: { width: number | 'auto'; height: number | 'auto' }) => void;
  markChecked?: (control: ControlObject, controlIndex: number, checked: boolean, componentIndex: number) => void;
  openModal?: () => void;
  onRichTextKeyDown?: (event: KeyboardEvent) => void;
}

export const getComponentMapping = ({
  renderType,
  settings,
  showStudentsScore,
  selectedComponentIndex,
  setSelectedComponentIndex,
  resizedComponentIndex,
  setResizedComponentIndex,
  setCoords,
  setTextValue,
  setZoom,
  setDims,
  markChecked,
  openModal,
  onRichTextKeyDown,
}: GetComponentMappingProps) => ({
  Draggable: ({
    propKey,
    propIndex,
    _type,
    element,
    children,
    position,
    score,
    correctAnswers = [],
    ungraded = false,
    tabIndex,
    ...props
  }: any) => {
    const elemIndex = propIndex; // index of the element in the array
    const ref = useRef<any>();
    const id = useId();
    const { role } = useRole();

    const boxDims = useRef<any>({ initWidth: undefined, initHeight: undefined, width: undefined, height: undefined });

    const siblingsPath = useMemo(() => {
      return ['props', 'children'];
    }, []);

    const siblingsList = useMemo(() => {
      return get(children, siblingsPath);
    }, [children, siblingsPath]);

    const isCorrect = useMemo(() => {
      if (!Array.isArray(siblingsList)) {
        const textAreaValue = get(children, ['props', 'value']);

        return toNormalizedString(textAreaValue) === toNormalizedString(correctAnswers);
      }

      const currentAnswersObj: { [key: string]: boolean } = {};

      siblingsList?.forEach((elem: any) => {
        const formControlLabelProps = get(elem, ['props']);
        currentAnswersObj[formControlLabelProps.value] = !!formControlLabelProps?.checked;
      });

      const studentAnswers = Object.keys(currentAnswersObj).filter((key) => currentAnswersObj[key]);

      return studentAnswers.sort().join(',').toLowerCase() === correctAnswers.sort().join(',').toLowerCase();
    }, [children, correctAnswers, siblingsList]);

    const onDragStart = () => {
      setResizedComponentIndex?.(propIndex);
    };

    const onDragStop = (event: MouseEvent, { x, y }: any) => {
      const parent = ref.current.parentNode;

      const prevPosition = {
        x: position.x > 1 ? position.x / 100 : position.x < 0 ? 0 : position.x,
        y: position.y > 1 ? position.y / 100 : position.y < 0 ? 0 : position.y,
      };

      const coords = {
        x: Math.round((prevPosition.x + x / parent.offsetWidth) * 1000) / 1000,
        y: Math.round((prevPosition.y + y / parent.offsetHeight) * 1000) / 1000,
      };

      setCoords?.(propIndex, coords);
      setResizedComponentIndex?.(-1);
    };

    const style = useMemo(() => {
      return {
        position: 'absolute',
        left: `${position.x < 1 ? position.x * 100 : position.x < 0 ? 0 : position.x}%`,
        top: `${position.y < 1 ? position.y * 100 : position.y < 0 ? 0 : position.y}%`,
      };
    }, [position.x, position.y]);

    const onMouseOver = () => {
      if (role === 'teacher' && [propIndex, -1].includes(resizedComponentIndex)) {
        setSelectedComponentIndex?.(propIndex);
      }
    };

    const onResize = useCallback(
      ((e, direction, ref, delta) => {
        if (e.type === 'mousemove' && !boxDims.current.initWidth) {
          setResizedComponentIndex?.(propIndex);
          boxDims.current.initWidth = ref.offsetWidth;
          boxDims.current.initHeight = ref.offsetHeight;
        }

        const nextWidth = boxDims.current.initWidth + delta.width;
        const nextHeight = boxDims.current.initHeight + delta.height;

        if (siblingsList) {
          setZoom?.(propIndex, Math.min(nextWidth, nextHeight) / 100);
        } else {
          setDims?.(propIndex, { width: nextWidth - 4, height: nextHeight - 4 });
        }

        if (e.type === 'mouseup') {
          boxDims.current.initWidth = undefined;
          boxDims.current.initHeight = undefined;
          setResizedComponentIndex?.(-1);
        }
      }) as ResizeCallback,
      []
    );

    const teacherBorderStyle = useMemo(() => {
      return {
        ...(selectedComponentIndex === propIndex
          ? { border: '2px dashed green' }
          : { border: '2px dashed transparent' }),
      };
    }, [propIndex]);

    const studentBorderStyle = {
      border:
        !showStudentsScore || ungraded
          ? '2px dashed transparent'
          : isCorrect
          ? '2px dashed lightgreen'
          : '2px dashed red',
    };

    const mappedChildren = useMemo(
      () => mapPropsToChildren(children, { elemIndex, tabIndex }),
      [children, elemIndex, tabIndex]
    );

    return (
      <Draggable
        key={propKey}
        onStart={onDragStart}
        onStop={onDragStop}
        bounds="parent"
        disabled={renderType === 'mini' || role === 'student' || ![propIndex, -1].includes(resizedComponentIndex)}
        cancel={`[class^=Resizable-]`}
        position={{ x: 0, y: 0 }}
        scale={settings.zoom}
        defaultClassName="Draggable"
        {...props}
      >
        <Box
          ref={ref}
          sx={{
            pointerEvents: renderType === 'mini' ? 'none' : undefined,
          }}
          style={style as any}
          onMouseOver={onMouseOver}
          onDoubleClick={() => {
            setSelectedComponentIndex?.(propIndex);
            openModal?.();
          }}
          className={id}
        >
          {role === 'teacher' && [propIndex, -1].includes(resizedComponentIndex) ? (
            <Resizable
              className="Resizable"
              handleClasses={{
                top: 'Resizable-top',
                right: 'Resizable-right',
                bottom: 'Resizable-bottom',
                left: 'Resizable-left',
                topRight: 'Resizable-topRight',
                bottomRight: 'Resizable-bottomRight',
                bottomLeft: 'Resizable-bottomLeft',
                topLeft: 'Resizable-topLeft',
              }}
              scale={settings.zoom}
              size={{ width: 'auto', height: 'auto' }}
              onResize={onResize}
              onResizeStop={onResize}
            >
              <Box sx={teacherBorderStyle}>{mappedChildren}</Box>
            </Resizable>
          ) : (
            <Box className="FakeResizable">
              <Box sx={studentBorderStyle}>{mappedChildren}</Box>
            </Box>
          )}
        </Box>
      </Draggable>
    );
  },
  RadioGroup: ({ elemIndex, tabIndex, propKey, propIndex, _type, row, className, children, ...props }: any) => {
    const mappedChildren = useMemo(
      () => mapPropsToChildren(children, { elemIndex, tabIndex }),
      [children, elemIndex, tabIndex]
    );

    return (
      <RadioGroup
        key={propKey}
        row={row}
        className={clsx(className, row ? 'Group-row' : 'Group-column')}
        children={mappedChildren}
        {...props}
      />
    );
  },
  FormGroup: ({ elemIndex, tabIndex, propKey, propIndex, _type, row, className, children, ...props }: any) => {
    const mappedChildren = useMemo(
      () => mapPropsToChildren(children, { elemIndex, tabIndex }),
      [children, elemIndex, tabIndex]
    );

    return (
      <FormGroup
        key={propKey}
        row={row}
        className={clsx(className, row ? 'Group-row' : 'Group-column')}
        children={mappedChildren}
        {...props}
      />
    );
  },
  FormControl: ({ elemIndex, tabIndex, propKey, children, ...props }: any) => {
    const mappedChildren = useMemo(
      () => mapPropsToChildren(children, { elemIndex, tabIndex }),
      [children, elemIndex, tabIndex]
    );

    return (
      <FormControl key={propKey} {...props}>
        {mappedChildren}
      </FormControl>
    );
  },
  FormControlLabel: ({ elemIndex, tabIndex, propKey, propIndex, _type, control, ...props }: any) => {
    const { role } = useRole();

    return (
      <FormControlLabel
        key={propKey}
        {...props}
        onFocus={() => role === 'teacher' && setSelectedComponentIndex?.(elemIndex)}
        onChange={(e: any) => markChecked?.(control, propIndex, !!e?.target?.checked, elemIndex)}
        control={<Control control={control} disabled={renderType === 'mini'} tabIndex={tabIndex} />}
      />
    );
  },
  Select: ({
    elemIndex,
    tabIndex,
    propKey,
    propIndex,
    _type,
    className,
    sx: { backgroundColor, pl, pr, pt, pb, ...sx },
    children,
    value,
    ...props
  }: any) => {
    const { role } = useRole();
    const mappedChildren = useMemo(
      () => mapPropsToChildren(children, { elemIndex, tabIndex }),
      [children, elemIndex, tabIndex]
    );

    return (
      <Select
        key={propKey}
        fullWidth
        disabled={renderType === 'mini'}
        className={clsx(className)}
        sx={{ width: sx.width ?? 220, backgroundColor, pl, pr, pt, pb, ...sx }}
        {...props}
        value={value ?? ''}
        SelectDisplayProps={{ tabIndex }}
        onFocus={() => role === 'teacher' && setSelectedComponentIndex?.(elemIndex)}
        onChange={(e: any) => setTextValue?.(elemIndex, e.target.value)}
      >
        {mappedChildren}
      </Select>
    );
  },
  MenuItem: ({
    elemIndex,
    tabIndex,
    propKey,
    propIndex,
    _type,
    className,
    children,
    ...props
  }: any) => {
    return (
      <MenuItem
        key={propKey}
        className={clsx(className)}
        {...props}
      >
        {children}
      </MenuItem>
    );
  },
  TextField: ({
    elemIndex,
    tabIndex,
    propKey,
    propIndex,
    _type,
    className,
    sx: { backgroundColor, pl, pr, pt, pb, ...sx },
    value,
    ...props
  }: any) => {
    const { role } = useRole();
    const [inputValue, setInputValue] = useState(value ?? '');

    useEffect(() => {
      setInputValue(value ?? '');
    }, [value]);

    const inputProps = useMemo(() => {
      return { sx: { width: '100%', height: '100% !important' }, tabIndex };
    }, [tabIndex]);

    const InputProps = useMemo(() => {
      return { sx: { width: '100%', height: '100%', pl, pr, pt, pb, backgroundColor } };
    }, [backgroundColor, pb, pl, pr, pt]);

    const finalSx = useMemo(() => {
      return {
        ...sx,
        pointerEvents: renderType === 'mini' ? 'none' : undefined,
      };
    }, [sx]);

    return (
      <TextField
        key={propKey}
        multiline
        fullWidth
        disabled={renderType === 'mini'}
        className={clsx(className)}
        inputProps={inputProps}
        InputProps={InputProps}
        sx={finalSx}
        value={inputValue}
        {...props}
        onFocus={() => role === 'teacher' && setSelectedComponentIndex?.(elemIndex)}
        onChange={(e: any) => setInputValue(e.target.value)}
        onBlur={() => {
          if (inputValue !== (value ?? '')) {
            setTextValue?.(elemIndex, inputValue);
          }
        }}
      />
    );
  },
  RichTextField: ({
    elemIndex,
    tabIndex,
    propKey,
    sx: { width, height, ...sx },
    value,
  }: any) => {
    const { role } = useRole();

    if (renderType === 'mini') {
      const plainText = `${value || ''}`.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
      return (
        <Box
          key={propKey}
          sx={{
            width,
            height,
            overflow: 'hidden',
            p: 1,
            backgroundColor: '#fff',
            color: '#333',
            fontSize: 14,
            ...sx,
          }}
        >
          {plainText || 'Free-form response'}
        </Box>
      );
    }

    return (
      <RichTextEditor
        key={propKey}
        value={value || ''}
        tabIndex={tabIndex}
        width={width}
        height={height}
        onFocus={() => role === 'teacher' && setSelectedComponentIndex?.(elemIndex)}
        onChange={(content) => setTextValue?.(elemIndex, content)}
        onKeyDown={onRichTextKeyDown}
      />
    );
  },
  DoubleTextField: ({
    elemIndex,
    tabIndex,
    propKey,
    propIndex,
    _type,
    className,
    sx: { backgroundColor, pl, pr, pt, pb, width, height, ...sx },
    value,
    ...props
  }: any) => {
    const { role } = useRole();
    const ref = useRef<any>();
    const [inputValues, setInputValues] = useState<string[]>(value);

    useEffect(() => {
      if (!isEqualStringify(value, inputValues)) {
        setInputValues(value);
      }
    }, [value]);

    const inputProps = useMemo(() => {
      return { sx: { width: '100%', height: '100% !important' }, tabIndex };
    }, [tabIndex]);

    const InputProps = useMemo(() => {
      return { sx: { width: '100%', height: '100%', pl, pr, pt, pb, backgroundColor } };
    }, [backgroundColor, pb, pl, pr, pt]);

    const stackSx = useMemo(() => {
      return { width, height, pointerEvents: (renderType === 'mini' ? 'none' : undefined) as any };
    }, [height, width]);

    const textFieldXs = useMemo(() => {
      return {
        width: '100%',
        height: '50%',
        ...sx,
      };
    }, [sx]);

    return (
      <Stack
        ref={ref}
        direction="column"
        spacing={0}
        gap={pt + pb === 0 ? 0 : 1}
        sx={stackSx}
        onBlur={(event) => {
          if (
            !event.currentTarget.contains(event.relatedTarget as Node | null) &&
            !isEqualStringify(value, inputValues)
          ) {
            setTextValue?.(elemIndex, inputValues);
          }
        }}
      >
        {[0, 1].map((item) => (
          <TextField
            key={`${propKey}-${item}`}
            multiline
            fullWidth
            disabled={renderType === 'mini'}
            className={clsx(className)}
            inputProps={inputProps}
            InputProps={InputProps}
            sx={textFieldXs}
            value={inputValues[item] || ''}
            onFocus={() => role === 'teacher' && setSelectedComponentIndex?.(elemIndex)}
            onChange={(e: any) => {
              setInputValues((prevInputValues) => {
                const nextInputValues = [...prevInputValues];

                nextInputValues[item] = e.target.value;

                return nextInputValues;
              });
            }}
            {...props}
          />
        ))}
      </Stack>
    );
  },
});
