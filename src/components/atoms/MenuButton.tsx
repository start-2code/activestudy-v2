import Button from '@mui/material/Button';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import { MouseEvent, useState } from 'react';

interface Props {
  label: any;
  startIcon?: any;
  items?: {
    label: string;
    onClick: () => void;
    icon?: any;
    disabled?: boolean;
  }[];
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
        sx={{ color: 'rgba(0, 0, 0, 0.87)', minWidth: 12 }}
      >
        {label}
      </Button>
      <Menu anchorEl={anchorEl} open={open} onClose={onClose}>
        {items.map((item) => (
          <MenuItem
            key={item.label}
            disabled={item.disabled}
            onClick={() => {
              item.onClick();
              onClose();
            }}
          >
            {item.icon ? <ListItemIcon>{item.icon}</ListItemIcon> : null}
            <ListItemText>{item.label}</ListItemText>
          </MenuItem>
        ))}
      </Menu>
    </div>
  );
}
