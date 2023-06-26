import { TextField, TextFieldProps } from '@mui/material';
import React from 'react';

export default function AppTextField(props: TextFieldProps) {
  return (
    <TextField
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
