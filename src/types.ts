import { SxProps } from '@mui/system/styleFunctionSx';

export type Role = 'teacher' | 'student';

export interface Config {
  disable_teacher?: boolean;
}

export interface ResponseData {
  success: boolean;
  data?: any;
  error?: string;
}

export interface StudentAnswer {
  pageIndex: number;
  componentIndex: number;
  answer: string | string[];
  ungraded?: boolean;
}

export interface StudentActivityResult {
  user_id: string;
  student_name: string;
  score: number;
  total_score: number;
  answers: StudentAnswer[];
  completed_at: string;
  updated_at: string;
}

export interface ActivityResultsResponseData {
  success: boolean;
  data: StudentActivityResult[];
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

export type ElementType = 'Radio' | 'Checkbox' | 'FreeText';

export type ControlType = 'Radio' | 'Checkbox';

export interface ControlObject {
  type: ControlType;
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

export interface RadioGroupSubType {
  type: 'RadioGroup';
  props: {
    name: string;
    row: boolean;
    sx: SxProps;
    children?: FormControlLabelElement[];
  };
}

export interface FormGroupSubType {
  type: 'FormGroup';
  props: {
    name: string;
    row: boolean;
    sx: SxProps;
    children?: FormControlLabelElement[];
  };
}

export interface TextFieldSubType {
  type: 'TextField';
  props: {
    name: string;
    label?: string;
    value?: string;
    sx: SxProps;
  };
}

export interface DoubleTextFieldSubType {
  type: 'DoubleTextField';
  props: {
    name: string;
    label?: string;
    value?: string[];
    sx: SxProps;
  };
}

export interface RichTextFieldSubType {
  type: 'RichTextField';
  props: {
    name: string;
    value?: string;
    sx: SxProps & {
      width?: number | string;
      height?: number | string;
    };
  };
}

export interface MenuItemSubType {
  type: 'MenuItem';
  props: {
    value: string;
    children: string;
  };
}

export interface SelectSubType {
  type: 'Select';
  props: {
    name: string;
    value?: string;
    sx: SxProps;
    children?: MenuItemSubType[];
  };
}

export interface FormControlSubType {
  type: 'FormControl';
  props: {
    fullWidth?: boolean;
    children?: SelectSubType;
  };
}

export interface DraggableElement {
  type: 'Draggable';
  props: {
    tabIndex?: number;
    score: number;
    correctAnswers: string[];
    ungraded?: boolean;
    position: { x: number; y: number };
    children?:
      | RadioGroupSubType
      | FormGroupSubType
      | TextFieldSubType
      | DoubleTextFieldSubType
      | RichTextFieldSubType
      | FormControlSubType;
  };
}
