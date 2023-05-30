import { Box, Checkbox, FormGroup } from '@mui/material';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import clsx from 'clsx';
import React, { useEffect } from 'react';
import Draggable from 'react-draggable';

export const radioTemplate = (value = '') => ({
  type: 'FormControlLabel',
  props: {
    value,
    control: {
      type: 'Radio',
    },
  },
});

export const checkboxTemplate = (value = '') => ({
  type: 'FormControlLabel',
  props: {
    value,
    control: {
      type: 'Checkbox',
    },
  },
});

export const draggableRadioGroupTemplate = ({ x = 50, y = 50 } = { x: 50, y: 50 }) => ({
  type: 'Draggable',
  props: {
    position: { x, y },
    children: {
      type: 'RadioGroup',
      props: {
        row: false,
        name: `test-${Math.random()}`,
        children: [radioTemplate('A'), radioTemplate('B'), radioTemplate('C')],
        sx: { pl: 1, pt: 1, pr: 1, pb: 1, gap: 0 },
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
        name: `test-${Math.random()}`,
        children: [checkboxTemplate('A'), checkboxTemplate('B'), checkboxTemplate('C')],
        sx: { pl: 1, pt: 1, pr: 1, pb: 1, gap: 0 },
      },
    },
  },
});

const Control = ({ control, ...props }: { control: any }) => {
  switch (control?.type) {
    case 'Radio':
      return <Radio {...props} />;
    case 'Checkbox':
      return <Checkbox {...props} />;
    default:
      return <div {...props} />;
  }
};

export const getComponentMapping = ({
  selectedComponentIndex,
  setSelectedComponentIndex,
  setCoords,
}: {
  selectedComponentIndex: number;
  setSelectedComponentIndex?: (index: number) => void;
  setCoords?: (index: number, position: { x: number; y: number }) => void;
}) => ({
  Draggable: ({ propKey, propIndex, _type, children, ...props }: any) => {
    const onStop = (event: MouseEvent, { x, y }: any) => {
      setCoords && setCoords(propIndex, { x, y });
    };

    const onMouseOver = () => {
      setSelectedComponentIndex && setSelectedComponentIndex(propIndex);
    };

    return (
      <Draggable key={propKey} onStop={onStop} bounds="parent" {...props}>
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            ...(selectedComponentIndex === propIndex ? { border: '2px dashed green' } : { padding: '2px' }),
          }}
          onMouseOver={onMouseOver}
        >
          {children}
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
    <FormControlLabel key={propKey} {...props} label={props.value} control={<Control control={control} />} />
  ),
  Radio: ({ propKey, propIndex, _type, ...props }: any) => <Radio key={propKey} {...props} label={props.value} />,
  Checkbox: ({ propKey, propIndex, _type, ...props }: any) => <Checkbox key={propKey} {...props} label={props.value} />,
  Box: ({ propKey, propIndex, _type, ...props }: any) => <Box key={propKey} {...props} />,
});
