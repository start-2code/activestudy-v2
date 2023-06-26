import { Box, Checkbox, FormGroup } from '@mui/material';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import AlphanumericEncoder from 'alphanumeric-encoder';
import clsx from 'clsx';
import { Resizable } from 're-resizable';
import React, { useState } from 'react';
import Draggable from 'react-draggable';
import { v4 as uuidv4 } from 'uuid';

import useRole from '../hooks/useRole';

const alphanumericEncoder: AlphanumericEncoder = new AlphanumericEncoder();

const getControlTemplate = (controlType = '') => {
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

export const draggableRadioGroupTemplate = ({ x = 50, y = 50 } = { x: 50, y: 50 }) => ({
  type: 'Draggable',
  props: {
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

export const draggableCheckboxGroupTemplate = ({ x = 50, y = 50 } = { x: 50, y: 50 }) => ({
  type: 'Draggable',
  props: {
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

interface ControlObject {
  type: 'Radio' | 'Checkbox';
}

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

export const getComponentMapping = ({
  selectedComponentIndex,
  setSelectedComponentIndex,
  setCoords,
  setZoom,
  markChecked,
  openModal,
}: {
  selectedComponentIndex: number;
  setSelectedComponentIndex?: (index: number) => void;
  setCoords?: (index: number, position: { x: number; y: number }) => void;
  setZoom?: (index: number, zoom: number) => void;
  markChecked?: (control: ControlObject, controlIndex: number, checked: boolean) => void;
  openModal?: () => void;
}) => ({
  Draggable: ({ propKey, propIndex, _type, children, ...props }: any) => {
    const { role } = useRole();
    const [width, setWidth] = useState<undefined | number>(undefined);
    const [height, setHeight] = useState<undefined | number>(undefined);

    const onStop = (event: MouseEvent, { x, y }: any) => {
      setCoords && setCoords(propIndex, { x, y });
    };

    const onMouseOver = () => {
      role === 'teacher' && setSelectedComponentIndex && setSelectedComponentIndex(propIndex);
    };

    return (
      <Draggable
        key={propKey}
        onStop={onStop}
        bounds="parent"
        disabled={role === 'student'}
        cancel="[class^=Resizable-]"
        {...props}
      >
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
          }}
          onMouseOver={onMouseOver}
          onDoubleClick={openModal}
        >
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
              <div style={{ border: '2px dashed transparent' }}>{children}</div>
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
