import { Divider } from '@mui/material';
import Grid from '@mui/material/Unstable_Grid2';
import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import useEndpoint from '../../hooks/useEndpoint';
import usePageName from '../../hooks/usePageName';
import useRole from '../../hooks/useRole';
import { UploadsResponseData } from '../../types';
import { templateIdToDateString } from '../../utils/primitives';
import ErrorOrLoading from '../atoms/ErrorOrLoading';
import FileUpload from '../atoms/FileUpload';
import UploadsList from '../molecules/UploadsList';

export default function HomePage() {
  const { data, error, isLoading } = useEndpoint<UploadsResponseData>('/api/uploads', { callOnInit: true });
  const navigate = useNavigate();
  const { role } = useRole();

  const { setPageName } = usePageName();

  useEffect(() => {
    setPageName('Active Study');
  }, []);

  const uploads = data?.data;
  const dirsList = uploads?.map(({ dir, files }) => {
    return {
      label: templateIdToDateString(dir),
      url: dir,
      filesCount: files.length,
    };
  });

  return (
    <Grid container spacing={2} sx={{ pt: 3 }}>
      {role === 'teacher' ? (
        <>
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
        </>
      ) : null}

      <Grid xs={12}>
        <h3>{role === 'teacher' ? 'Uploads' : 'Assignments'}</h3>

        <ErrorOrLoading error={error} isLoading={isLoading} />

        {dirsList && <UploadsList list={dirsList} />}
      </Grid>
    </Grid>
  );
}
