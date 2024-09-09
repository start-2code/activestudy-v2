import { TextField } from '@mui/material';
import { OutlinedTextFieldProps, TextFieldVariants } from '@mui/material/TextField/TextField';
import React from 'react';

interface Props extends Omit<OutlinedTextFieldProps, 'variant'> {
  variant?: TextFieldVariants;
  maxLength?: number;
}

export default function AppTextField(props: Props) {
  return (
    <TextField
      // @ts-ignore
      variant="outlined"
      size="small"
      fullWidth
      {...props}
      InputLabelProps={{
        shrink: true,
        ...props?.InputLabelProps,
      }}
    />
  );
}
