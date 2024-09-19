import Button, { ButtonProps } from '@mui/material/Button';
import React from 'react';

export default function MenuActionButton({ sx, ...props }: ButtonProps) {
  return (
    <Button
      disableElevation
      size="small"
      color="primary"
      sx={{
        color: 'rgba(0, 0, 0, 0.7)',
        minWidth: 12,
        fontSize: 14,
        letterSpacing: 0.5,
        textTransform: 'none',
        ...sx,
      }}
      {...props}
    />
  );
}
