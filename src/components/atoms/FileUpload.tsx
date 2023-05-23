import { Box, Typography } from '@mui/material';
import Button from '@mui/material/Button';
import Grid from '@mui/material/Unstable_Grid2';
import React, { useEffect, useState } from 'react';
import { FileUploader } from 'react-drag-drop-files';

interface Props {
  onImagesReady?: (url: string) => void;
}

const fileTypes = ['PDF'];

export default function FileUpload({ onImagesReady }: Props) {
  const [file, setFile] = useState<null | File>(null);

  const uploadFile = () => {
    if (!file) {
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    fetch('/api/convert-pdf', {
      method: 'POST',
      body: formData,
    })
      .then((res) => res.json())
      .then(({ data: url }) => {
        if (url && onImagesReady) {
          onImagesReady(url);
          setFile(null);
        }
      })
      .catch((err) => console.error(err));
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <FileUploader handleChange={setFile} name="file" types={fileTypes} multiple={false} />

      {file ? <Typography variant="body1">{file?.name}</Typography> : null}

      <Button variant="contained" disableElevation disabled={!file} onClick={uploadFile}>
        Upload file
      </Button>
    </Box>
  );
}
