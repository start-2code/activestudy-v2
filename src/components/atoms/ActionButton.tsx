import Button, { ButtonProps } from '@mui/material/Button';
import React from 'react';

export default function ActionButton(props: ButtonProps) {
  return <Button disableElevation size="small" color="primary" variant="contained" {...props} />;
}
