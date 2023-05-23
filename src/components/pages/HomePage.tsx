import { Divider } from '@mui/material';
import Card from '@mui/material/Card';
import Grid from '@mui/material/Unstable_Grid2';
import dayjs from 'dayjs';
import React, { useEffect, useState } from 'react';
import { redirect, useNavigate } from 'react-router-dom';

import useEndpoint from '../../hooks/useEndpoint';
import { UploadsResponseData } from '../../types';
import { templateIdToDateString } from '../../utils/primitives';
import FileUpload from '../atoms/FileUpload';
import ProgressLinear from '../atoms/ProgressLinear';
import UploadsList from '../molecules/UploadsList';

export default function HomePage() {
  const { data, isLoading } = useEndpoint<UploadsResponseData>('/api/uploads', { callOnInit: true });
  const navigate = useNavigate();

  const uploads = data?.data;
  const dirsList = uploads?.map(({ dir, files }) => {
    return {
      label: templateIdToDateString(dir),
      url: dir,
      filesCount: files.length,
    };
  });

  return (
    <Grid container spacing={2}>
      <Grid xs={12}>
        <FileUpload
          onImagesReady={(url) => {
            navigate(url);
          }}
        />
      </Grid>

      <Grid xs={12}>
        <Divider />
      </Grid>

      <Grid xs={12}>
        <h3>Uploads</h3>
        {isLoading && <ProgressLinear />}
        {dirsList && <UploadsList list={dirsList} />}
      </Grid>
    </Grid>
  );
}
