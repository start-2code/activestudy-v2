import Dialog from '@mui/material/Dialog';
import { DialogProps } from '@mui/material/Dialog/Dialog';
import Paper, { PaperProps } from '@mui/material/Paper';
import Draggable from 'react-draggable';

function PaperComponent(props: PaperProps) {
  return (
    <Draggable handle=".MuiDialogTitle-root" cancel=".MuiDialogContent-root">
      <Paper {...props} />
    </Draggable>
  );
}

export default function DraggableDialog({ sx, ...props }: DialogProps) {
  return (
    <Dialog
      PaperComponent={PaperComponent}
      sx={{
        '& .MuiDialogTitle-root': {
          cursor: 'move',
        },
        ...sx,
      }}
      {...props}
    />
  );
}
