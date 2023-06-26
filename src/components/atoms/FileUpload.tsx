import { Box, Typography } from '@mui/material';
import Button from '@mui/material/Button';
import React, { useState } from 'react';
import { FileUploader } from 'react-drag-drop-files';

import useEndpoint from '../../hooks/useEndpoint';
import ErrorOrLoading from './ErrorOrLoading';

interface Props {
  onImagesReady?: (url: string) => void;
}

const fileTypes = ['PDF'];

export default function FileUpload({ onImagesReady }: Props) {
  const [file, setFile] = useState<null | File>(null);

  const { call, error, isLoading } = useEndpoint('/api/convert-pdf', {
    method: 'POST',
    onFetch: ({ data: url }) => {
      if (url && onImagesReady) {
        onImagesReady(url);
        setFile(null);
      }
    },
  });

  const uploadFile = () => {
    if (!file) {
      return;
    }

    const formData = new FormData();
    formData.append('file', file);

    call({ data: formData }).then();
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <FileUploader handleChange={setFile} name="file" types={fileTypes} multiple={false} />

      {file ? <Typography variant="body1">{file?.name}</Typography> : null}

      <ErrorOrLoading error={error} isLoading={isLoading} />

      <Button
        variant="contained"
        disableElevation
        disabled={!file || isLoading}
        onClick={uploadFile}
        sx={{ maxWidth: 508 }}
      >
        Upload file
      </Button>
    </Box>
  );
}
