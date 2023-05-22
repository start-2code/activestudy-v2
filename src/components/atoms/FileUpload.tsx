import { Box, Typography } from '@mui/material';
import Button from '@mui/material/Button';
import Grid from '@mui/material/Unstable_Grid2';
import React, { useEffect, useState } from 'react';
import { FileUploader } from 'react-drag-drop-files';

interface Props {
  onChange?: (file: File) => void;
  onImagesReady?: (images: string[]) => void;
}

const fileTypes = ['PDF'];

export default function FileUpload({ onChange, onImagesReady }: Props) {
  const [file, setFile] = useState<null | File>(null);

  useEffect(() => {
    if (file && onChange) {
      onChange(file);
    }
  }, [file]);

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
      .then(({ images }) => {
        if (images && onImagesReady) {
          onImagesReady(images);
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
