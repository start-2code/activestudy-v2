import { Checkbox } from '@mui/material';
import FormControlLabel from '@mui/material/FormControlLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import React, { useEffect } from 'react';
import Draggable from 'react-draggable';

const Control = ({ control, ...props }: { control: any }) => {
  switch (control?.type) {
    case 'Radio':
      return <Radio {...props} />;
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

    const onStart = () => {
      setSelectedComponentIndex && setSelectedComponentIndex(propIndex);
    };

    return (
      <Draggable key={propKey} onStart={onStart} onStop={onStop} {...props}>
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            ...(selectedComponentIndex === propIndex ? { border: '2px dashed green' } : { padding: '2px' }),
          }}
        >
          {children}
        </div>
      </Draggable>
    );
  },
  RadioGroup: ({ propKey, propIndex, _type, ...props }: any) => <RadioGroup key={propKey} {...props} />,
  FormControlLabel: ({ propKey, propIndex, _type, control, ...props }: any) => (
    <FormControlLabel key={propKey} {...props} control={<Control control={control} />} />
  ),
  Radio: ({ propKey, propIndex, _type, ...props }: any) => <Radio key={propKey} {...props} />,
  Checkbox: ({ propKey, propIndex, _type, ...props }: any) => <Checkbox key={propKey} {...props} />,
});
