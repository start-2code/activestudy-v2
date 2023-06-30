import AddBoxIcon from '@mui/icons-material/AddBox';
import IndeterminateCheckBoxIcon from '@mui/icons-material/IndeterminateCheckBox';
import RemoveIcon from '@mui/icons-material/Remove';
import { DialogTitle } from '@mui/material';
import Dialog from '@mui/material/Dialog';
import { DialogProps } from '@mui/material/Dialog/Dialog';
import IconButton from '@mui/material/IconButton';
import Paper, { PaperProps } from '@mui/material/Paper';
import React, { useState } from 'react';
import Draggable from 'react-draggable';

function PaperComponent(props: PaperProps) {
  return (
    <Draggable handle=".MuiDialogTitle-root" cancel=".MuiDialogContent-root">
      <Paper {...props} />
    </Draggable>
  );
}

interface Props extends DialogProps {
  title: string;
}

export default function DraggableDialog({ title, sx, children, ...props }: Props) {
  const [isMinimized, setIsMinimized] = useState(false);

  return (
    <Dialog
      fullWidth
      maxWidth="sm"
      PaperComponent={PaperComponent}
      sx={{
        '& .MuiDialogTitle-root': {
          cursor: 'move',
        },
        ...sx,
      }}
      {...props}
    >
      <DialogTitle display="flex" alignItems="center" sx={{ p: 1, backgroundColor: '#0c1d41', color: 'white' }}>
        <IconButton sx={{ mr: 1, color: 'white' }} onClick={() => setIsMinimized((prevValue) => !prevValue)}>
          {isMinimized ? <AddBoxIcon /> : <IndeterminateCheckBoxIcon />}
        </IconButton>
        <span>{title}</span>
      </DialogTitle>
      {isMinimized ? null : children}
    </Dialog>
  );
}
