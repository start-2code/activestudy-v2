import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import FolderIcon from '@mui/icons-material/Folder';
import { IconButton, ListItemButton } from '@mui/material';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import { useEffect, useState } from 'react';
import { NavLink } from 'react-router-dom';

interface Props {
  list: {
    label: string;
    url: string;
    filesCount: number;
  }[];
  canDelete?: boolean;
  isDeleting?: boolean;
  onDelete?: (url: string) => Promise<void>;
}

export default function UploadsList({ list, canDelete = false, isDeleting = false, onDelete }: Props) {
  const [visibleList, setVisibleList] = useState(list);
  const [deletingUrl, setDeletingUrl] = useState<string | null>(null);

  useEffect(() => {
    setVisibleList(list);
  }, [list]);

  const handleDelete = async (url: string, label: string) => {
    if (!onDelete || !window.confirm(`Delete ${label}? This will remove the PDF and its pages.`)) {
      return;
    }

    setDeletingUrl(url);

    try {
      await onDelete(url);
      setVisibleList((currentList) => currentList.filter((item) => item.url !== url));
    } finally {
      setDeletingUrl(null);
    }
  };

  return (
    <List>
      {visibleList.map(({ label, url, filesCount }) => (
        <ListItem key={url} sx={{ p: 0 }}>
          <NavLink to={url}>
            <ListItemButton>
              <ListItemIcon>
                <FolderIcon />
              </ListItemIcon>
              <ListItemText primary={`${label}, ${filesCount} page(s)`} />
            </ListItemButton>
          </NavLink>
          {canDelete ? (
            <IconButton
              edge="end"
              aria-label={`Delete ${label}`}
              title="Delete upload"
              disabled={isDeleting || deletingUrl !== null}
              onClick={(event) => {
                event.preventDefault();
                event.stopPropagation();
                handleDelete(url, label).catch(() => undefined);
              }}
            >
              <DeleteOutlineIcon />
            </IconButton>
          ) : null}
        </ListItem>
      ))}
    </List>
  );
}
