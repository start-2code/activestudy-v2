import { Divider } from '@mui/material';
import Button from '@mui/material/Button';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import { MouseEvent, useState } from 'react';

interface Props {
  label: any;
  startIcon?: any;
  items?: (
    | {
        label: string;
        onClick: () => void;
        icon?: any;
        disabled?: boolean;
      }
    | '---'
  )[];
}

export default function MenuButton({ label, startIcon, items = [] }: Props) {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);
  const onClick = (event: MouseEvent<HTMLButtonElement>) => {
    setAnchorEl(event.currentTarget);
  };
  const onClose = () => {
    setAnchorEl(null);
  };

  return (
    <div>
      <Button
        disableElevation
        size="small"
        aria-haspopup="true"
        aria-expanded={open ? 'true' : undefined}
        onClick={onClick}
        startIcon={startIcon}
        sx={{ color: 'rgba(0, 0, 0, 0.7)', minWidth: 12, fontSize: 14, letterSpacing: 0.5, textTransform: 'none' }}
      >
        {label}
      </Button>
      <Menu anchorEl={anchorEl} open={open} onClose={onClose} elevation={2}>
        {items.map((item) =>
          item === '---' ? (
            <Divider sx={{ marginTop: '4px !important', marginBottom: '4px !important' }} />
          ) : (
            <MenuItem
              key={item.label}
              disabled={item.disabled}
              onClick={() => {
                item?.onClick?.();
                onClose();
              }}
            >
              {item.icon ? <ListItemIcon>{item.icon}</ListItemIcon> : null}
              <ListItemText>{item?.label}</ListItemText>
            </MenuItem>
          )
        )}
      </Menu>
    </div>
  );
}
