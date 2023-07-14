import { Box, Checkbox, FormGroup } from '@mui/material';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import AlphanumericEncoder from 'alphanumeric-encoder';
import clsx from 'clsx';
import get from 'lodash/get';
import { Resizable } from 're-resizable';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Draggable from 'react-draggable';
import { v4 as uuidv4 } from 'uuid';

import useRole from '../hooks/useRole';
import { ControlObject, DraggableGroupElement, ElementType, FormControlLabelElement, Settings } from '../types';

const alphanumericEncoder: AlphanumericEncoder = new AlphanumericEncoder();

const getControlTemplate = (controlType: ElementType): ((value: string) => FormControlLabelElement) => {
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

export const draggableRadioGroupTemplate = ({ x = 0.05, y = 0.05, defaultScore = 1 } = {}): DraggableGroupElement => ({
  type: 'Draggable',
  props: {
    element: 'Radio',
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

export const draggableCheckboxGroupTemplate = ({
  x = 0.05,
  y = 0.05,
  defaultScore = 1,
} = {}): DraggableGroupElement => ({
  type: 'Draggable',
  props: {
    element: 'Checkbox',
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

const Control = ({ control, ...props }: { control: ControlObject }) => {
  switch (control.type) {
    case 'Radio':
      return <Radio {...props} />;
    case 'Checkbox':
      return <Checkbox {...props} />;
    default:
      return <div {...props} />;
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
    });
  });
};

interface GetComponentMappingProps {
  settings: Settings;
  showStudentsScore: boolean;
  selectedComponentIndex: number;
  setSelectedComponentIndex?: (index: number) => void;
  setCoords?: (index: number, position: { x: number; y: number }) => void;
  setZoom?: (index: number, zoom: number) => void;
  markChecked?: (control: ControlObject, controlIndex: number, checked: boolean) => void;
  openModal?: () => void;
}

export const getComponentMapping = ({
  settings,
  showStudentsScore,
  selectedComponentIndex,
  setSelectedComponentIndex,
  setCoords,
  setZoom,
  markChecked,
  openModal,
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
    ...props
  }: any) => {
    const ref = useRef<any>();
    const { role } = useRole();
    const [width, setWidth] = useState<undefined | number>(undefined);
    const [height, setHeight] = useState<undefined | number>(undefined);

    const isCorrect = useMemo(() => {
      const correctAnswersObj: { [key: string]: boolean } = {};

      const groupElementProps = ['props'];
      const siblingsPath = [...groupElementProps, 'children'];

      get(children, siblingsPath)?.forEach((elem: any, i: number) => {
        const formControlLabelProps = get(children, [...siblingsPath, i, 'props']);
        correctAnswersObj[formControlLabelProps.value] = !!formControlLabelProps?.checked;
      });

      const studentAnswers = Object.keys(correctAnswersObj).filter((key) => correctAnswersObj[key]);

      return studentAnswers.sort().join(',').toLowerCase() === correctAnswers.sort().join(',').toLowerCase();
    }, [children, correctAnswers]);

    const onStop = (event: MouseEvent, { x, y }: any) => {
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
    };

    const style = useMemo(() => {
      return {
        position: 'absolute',
        left: `${position.x < 1 ? position.x * 100 : position.x < 0 ? 0 : position.x}%`,
        top: `${position.y < 1 ? position.y * 100 : position.y < 0 ? 0 : position.y}%`,
      };
    }, [position.x, position.y]);

    const onMouseOver = () => {
      setSelectedComponentIndex?.(propIndex);
    };

    return (
      <Draggable
        key={propKey}
        onStop={onStop}
        bounds="parent"
        disabled={role === 'student'}
        cancel="[class^=Resizable-]"
        position={{ x: 0, y: 0 }}
        scale={settings.zoom}
        {...props}
      >
        <div ref={ref} style={style as any} onMouseOver={onMouseOver} onDoubleClick={openModal}>
          {role === 'teacher' ? (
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
              size={{ width: 'auto', height: 'auto' }}
              onResize={(e, direction, ref, delta) => {
                const nextWidth = (width || parseInt(ref.style.width) || 100) + delta.width;
                const nextHeight = (height || parseInt(ref.style.height) || 100) + delta.height;

                setZoom && setZoom(propIndex, Math.min(nextWidth, nextHeight) / 100);
              }}
              onResizeStop={(e, direction, ref, delta) => {
                const nextWidth = (width || parseInt(ref.style.width) || 100) + delta.width;
                const nextHeight = (height || parseInt(ref.style.height) || 100) + delta.height;

                setWidth(nextWidth);
                setHeight(nextHeight);

                setZoom && setZoom(propIndex, Math.min(nextWidth, nextHeight) / 100);
              }}
            >
              <div
                style={{
                  ...(selectedComponentIndex === propIndex
                    ? { border: '2px dashed green' }
                    : { border: '2px dashed transparent' }),
                }}
              >
                {children}
              </div>
            </Resizable>
          ) : (
            <Box className="Resizable">
              <div
                style={{
                  border: !showStudentsScore
                    ? '2px dashed transparent'
                    : isCorrect
                    ? '2px dashed lightgreen'
                    : '2px dashed red',
                }}
              >
                {children}
              </div>
            </Box>
          )}
        </div>
      </Draggable>
    );
  },
  RadioGroup: ({ propKey, propIndex, _type, row, className, ...props }: any) => {
    return (
      <RadioGroup key={propKey} row={row} className={clsx(className, row ? 'Group-row' : 'Group-column')} {...props} />
    );
  },
  FormGroup: ({ propKey, propIndex, _type, row, className, ...props }: any) => {
    return (
      <FormGroup key={propKey} row={row} className={clsx(className, row ? 'Group-row' : 'Group-column')} {...props} />
    );
  },
  FormControlLabel: ({ propKey, propIndex, _type, control, ...props }: any) => (
    <FormControlLabel
      key={propKey}
      {...props}
      // checked={true}
      onChange={(e: any) => {
        markChecked && markChecked(control, propIndex, !!e?.target?.checked);
      }}
      control={<Control control={control} />}
    />
  ),
  // Radio: ({ propKey, propIndex, _type, ...props }: any) => (
  //   <Radio key={propKey} readOnly {...props} label={props.value} />
  // ),
  // Checkbox: ({ propKey, propIndex, _type, ...props }: any) => (
  //   <Checkbox key={propKey} readOnly disabled className="test-Checkbox-2" {...props} label={props.value} />
  // ),
  Box: ({ propKey, propIndex, _type, ...props }: any) => <Box key={propKey} {...props} />,
});
