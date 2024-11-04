import ModeEditIcon from '@mui/icons-material/ModeEdit';
import { Box, DialogActions, DialogContent, IconButton } from '@mui/material';
import Button from '@mui/material/Button';
import React, { useState } from 'react';

import useConfig from '../../hooks/useConfig';
import useEndpoint from '../../hooks/useEndpoint';
import usePageName from '../../hooks/usePageName';
import { ResponseData } from '../../types';
import AppTextField from '../atoms/AppTextField';
import ErrorOrLoading from '../atoms/ErrorOrLoading';
import DraggableDialog from './DraggableDialog';

export default function EditableActivityName() {
  const { pageName, isPageNameEditable } = usePageName();
  const [isDialogOpen, setIsDialogOpen] = useState<boolean>(false);
  const [nextPageName, setNextPageName] = useState<string>(pageName);
  const config = useConfig();

  const renamePage = useEndpoint<ResponseData>('', { method: 'POST' });

  const onPageRename = () => {
    if (!pageName || !nextPageName || pageName === nextPageName) {
      return;
    }

    renamePage.call({ url: `/api/uploads/${pageName}`, data: { nextId: nextPageName } }).then(() => {
      setIsDialogOpen(false);
      window.location.href = `/uploads/${nextPageName}`;
    });
  };

  return (
    <>
      {isPageNameEditable && config && !config?.disable_teacher ? (
        <>
          <IconButton
            size="small"
            sx={{ ml: 1 }}
            onClick={() => {
              setIsDialogOpen(true);
              setNextPageName(pageName);
            }}
          >
            <ModeEditIcon fontSize="inherit" />
          </IconButton>

          <DraggableDialog title="Edit activity name" open={isDialogOpen} onClose={() => setIsDialogOpen(false)}>
            <DialogContent sx={{ overflow: 'visible' }}>
              <Box gap={2} display="flex" flexDirection="column" sx={{ height: 'auto', pt: 3 }}>
                <AppTextField
                  label="Activity Name"
                  value={nextPageName}
                  disabled={renamePage.isLoading}
                  maxLength={50}
                  onChange={(event) => setNextPageName(event?.target?.value)}
                />

                <ErrorOrLoading error={renamePage.error} isLoading={renamePage.isLoading} />
              </Box>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
              <Button onClick={() => setIsDialogOpen(false)}>Cancel</Button>
              <Button
                color="primary"
                variant="contained"
                disableElevation
                disabled={
                  renamePage.isLoading ||
                  pageName === nextPageName ||
                  !nextPageName.trim() ||
                  nextPageName.trim().length > 50
                }
                onClick={() => {
                  onPageRename();
                }}
              >
                Save
              </Button>
            </DialogActions>
          </DraggableDialog>
        </>
      ) : null}
    </>
  );
}
