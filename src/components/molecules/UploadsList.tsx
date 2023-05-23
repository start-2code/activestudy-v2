import FolderIcon from '@mui/icons-material/Folder';
import { ListItemButton } from '@mui/material';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import { NavLink } from 'react-router-dom';

interface Props {
  list: {
    label: string;
    url: string;
    filesCount: number;
  }[];
}

export default function UploadsList({ list }: Props) {
  return (
    <List>
      {list.map(({ label, url, filesCount }) => (
        <ListItem key={url} sx={{ p: 0 }}>
          <NavLink to={url}>
            <ListItemButton>
              <ListItemIcon>
                <FolderIcon />
              </ListItemIcon>
              <ListItemText primary={`${label}, ${filesCount} file(s)`} />
            </ListItemButton>
          </NavLink>
        </ListItem>
      ))}
    </List>
  );
}
