import { SxProps } from '@mui/system/styleFunctionSx';
import { v4 as uuidv4 } from 'uuid';

export type Role = 'teacher' | 'student';

export interface ResponseData {
  success: boolean;
  data?: any;
  error?: string;
}

export interface UploadsResponseData {
  data: {
    dir: string;
    files: string[];
  }[];
}

export interface Settings {
  zoom?: number;
  defaultScore?: number;
}

export type ElementType = 'Radio' | 'Checkbox';
export type ElementGroupType = 'RadioGroup' | 'FormGroup';

export interface ControlObject {
  type: ElementType;
}

export interface FormControlLabelElement {
  type: 'FormControlLabel';
  props: {
    sx: SxProps;
    label: string;
    value: string;
    control: ControlObject;
  };
}

export interface DraggableGroupElement {
  type: 'Draggable';
  props: {
    element: ElementType;
    score: number;
    correctAnswers: string[];
    position: { x: number; y: number };
    children: {
      type: ElementGroupType;
      props: {
        row: false;
        name: string;
        children: FormControlLabelElement[];
        sx: SxProps;
      };
    };
  };
}
