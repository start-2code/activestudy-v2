import { Divider } from '@mui/material';
import Grid from '@mui/material/Unstable_Grid2';
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

import useEndpoint from '../../hooks/useEndpoint';
import useRole from '../../hooks/useRole';
import { UploadsResponseData } from '../../types';
import { templateIdToDateString } from '../../utils/primitives';
import ErrorOrLoading from '../atoms/ErrorOrLoading';
import FileUpload from '../atoms/FileUpload';
import AssignmentDialog from '../molecules/AssignmentDialog';
import UploadsList from '../molecules/UploadsList';

interface Student {
  id: string;
  name: string;
  email: string | null;
}

export default function HomePage() {
  const { data, error, isLoading, call: fetchUploads } = useEndpoint<UploadsResponseData>('/api/uploads', {
    callOnInit: true,
  });
  const navigate = useNavigate();
  const { role } = useRole();
  const [assignmentActivityId, setAssignmentActivityId] = useState<string | null>(null);
  const students = useEndpoint<{ success: boolean; data: Student[] }>('/api/students');
  const {
    call: deleteUpload,
    error: deleteError,
    isLoading: isDeleting,
  } = useEndpoint('/api/uploads', {
    method: 'DELETE',
  });

  const uploads = data?.data;

  useEffect(() => {
    if (role === 'teacher') {
      students.call().catch(() => undefined);
    }
    // useEndpoint returns a new wrapper object on each render; role is the intended trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role]);
  const dirsList = uploads?.map(({ dir, files }) => {
    return {
      label: `${dir}, ${templateIdToDateString(dir)}`,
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

        <ErrorOrLoading
          error={error || deleteError || students.error}
          isLoading={isLoading || isDeleting || students.isLoading}
        />

        {dirsList ? (
          <UploadsList
            list={dirsList}
            canDelete={role === 'teacher'}
            onAssign={(url) => setAssignmentActivityId(url.split('/').pop() || null)}
            isDeleting={isDeleting}
            onDelete={async (url) => {
              const id = url.split('/').pop();

              if (!id) {
                throw new Error('Upload ID is missing');
              }

              await deleteUpload({ url: `/api/uploads/${encodeURIComponent(id)}` });
              await fetchUploads();
            }}
          />
        ) : null}
      </Grid>
      {role === 'teacher' ? (
        <AssignmentDialog
          activityId={assignmentActivityId}
          students={students.data?.data || []}
          onClose={() => setAssignmentActivityId(null)}
        />
      ) : null}
    </Grid>
  );
}
