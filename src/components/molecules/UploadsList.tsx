import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import FolderIcon from '@mui/icons-material/Folder';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  IconButton,
  ListItemButton,
} from '@mui/material';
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
  const [pendingDelete, setPendingDelete] = useState<{ label: string; url: string } | null>(null);

  useEffect(() => {
    setVisibleList(list);
  }, [list]);

  const handleDelete = async () => {
    if (!onDelete || !pendingDelete) {
      return;
    }

    const { url } = pendingDelete;
    setDeletingUrl(url);
    setPendingDelete(null);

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
                  setPendingDelete({ label, url });
              }}
            >
              <DeleteOutlineIcon />
            </IconButton>
          ) : null}
        </ListItem>
      ))}

      <Dialog
        open={pendingDelete !== null}
        onClose={() => {
          if (!isDeleting && !deletingUrl) {
            setPendingDelete(null);
          }
        }}
        aria-labelledby="delete-upload-dialog-title"
        aria-describedby="delete-upload-dialog-description"
      >
        <DialogTitle id="delete-upload-dialog-title">Delete upload?</DialogTitle>
        <DialogContent>
          <DialogContentText id="delete-upload-dialog-description">
            {pendingDelete
              ? `Delete ${pendingDelete.label}? This will remove the PDF and its pages.`
              : ''}
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPendingDelete(null)} disabled={isDeleting || deletingUrl !== null}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              handleDelete().catch(() => undefined);
            }}
            color="error"
            variant="contained"
            disabled={isDeleting || deletingUrl !== null}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </List>
  );
}
