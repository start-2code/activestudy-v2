import AddBoxIcon from '@mui/icons-material/AddBox';
import CheckIcon from '@mui/icons-material/Check';
import CheckBoxIcon from '@mui/icons-material/CheckBox';
import MenuIcon from '@mui/icons-material/Menu';
import NotesIcon from '@mui/icons-material/Notes';
import RadioButtonCheckedIcon from '@mui/icons-material/RadioButtonChecked';
import TextFieldsIcon from '@mui/icons-material/TextFields';
import TitleIcon from '@mui/icons-material/Title';
import ZoomInIcon from '@mui/icons-material/ZoomIn';
import ZoomOutIcon from '@mui/icons-material/ZoomOut';
import { Box, Divider, Stack } from '@mui/material';
import React from 'react';

import useToolbarElemProps from '../../hooks/useToolbarElemProps';
import { Role, Settings } from '../../types';
import {
  draggableCheckboxGroupTemplate,
  draggableDoubleTextAreaTemplate,
  draggableRadioGroupTemplate,
  draggableRichTextTemplate,
  draggableSelectTemplate,
  draggableTextAreaTemplate,
} from '../../utils/reactFromJSON.utils';
import MenuButton from '../atoms/MenuButton';

interface Props {
  children?: any;
  role: Role;
  settings: Settings;
  patchSettings: (patchValue: Settings) => void;
  isLoading: boolean;
}

export default function SecondaryToolbar({ children, role, settings, patchSettings, isLoading }: Props) {
  const { value: components, addToArray, selectedSlideIndex, setSelectedComponentIndex } = useToolbarElemProps();

  return (
    <Box
      display="flex"
      flexDirection="row"
      gap={1}
      justifyContent="start"
      alignItems="center"
      sx={{ mx: -1, px: 1, py: 0.5, backgroundColor: '#f7f7f7', flex: '1 1 auto', gap: 1 }}
    >
      <>
        <MenuButton
          label={
            <Stack direction="row" spacing={1}>
              <ZoomInIcon />
              {settings.zoom !== 1 ? <Box>({Math.round((settings.zoom || 1) * 100)}%)</Box> : null}
            </Stack>
          }
          items={[
            {
              icon: <ZoomInIcon />,
              label: 'Zoom In',
              onClick: () => {
                patchSettings({ zoom: Math.round(Math.min(4, (settings.zoom || 1) + 0.1) * 10) / 10 });
              },
              disabled: isLoading,
            },
            {
              icon: <ZoomOutIcon />,
              label: 'Zoom Out',
              onClick: () => {
                patchSettings({ zoom: Math.round(Math.max(0.2, (settings.zoom || 1) - 0.1) * 10) / 10 });
              },
              disabled: isLoading,
            },
            {
              icon: <CheckIcon sx={{ fill: settings.zoom === 0.5 ? undefined : 'transparent' }} />,
              label: '50%',
              onClick: () => {
                patchSettings({ zoom: 0.5 });
              },
              disabled: isLoading,
            },
            {
              icon: <CheckIcon sx={{ fill: settings.zoom === 1 ? undefined : 'transparent' }} />,
              label: '100%',
              onClick: () => {
                patchSettings({ zoom: 1 });
              },
              disabled: isLoading,
            },
            {
              icon: <CheckIcon sx={{ fill: settings.zoom === 2 ? undefined : 'transparent' }} />,
              label: '200%',
              onClick: () => {
                patchSettings({ zoom: 2 });
              },
              disabled: isLoading,
            },
            {
              icon: <CheckIcon sx={{ fill: settings.zoom === 3 ? undefined : 'transparent' }} />,
              label: '300%',
              onClick: () => {
                patchSettings({ zoom: 3 });
              },
              disabled: isLoading,
            },
          ]}
        />

        {role === 'teacher' ? (
          <>
            <Divider orientation="vertical" variant="middle" flexItem />

            <MenuButton
              startIcon={<AddBoxIcon />}
              label="Insert"
              items={[
                {
                  icon: <CheckBoxIcon />,
                  label: 'Checkbox / Multiselect',
                  onClick: () => {
                    addToArray(
                      [selectedSlideIndex],
                      undefined,
                      draggableCheckboxGroupTemplate({ defaultScore: settings?.defaultScore })
                    );
                    setSelectedComponentIndex(components?.[selectedSlideIndex]?.length);
                  },
                  disabled: isLoading,
                },
                {
                  icon: <RadioButtonCheckedIcon />,
                  label: 'Multiple Choice',
                  onClick: () => {
                    addToArray(
                      [selectedSlideIndex],
                      undefined,
                      draggableRadioGroupTemplate({ defaultScore: settings?.defaultScore })
                    );
                    setSelectedComponentIndex(components?.[selectedSlideIndex]?.length);
                  },
                  disabled: isLoading,
                },
                {
                  icon: <TitleIcon />,
                  label: 'Text Area',
                  onClick: () => {
                    addToArray(
                      [selectedSlideIndex],
                      undefined,
                      draggableTextAreaTemplate({ defaultScore: settings?.defaultScore })
                    );
                    setSelectedComponentIndex(components?.[selectedSlideIndex]?.length);
                  },
                  disabled: isLoading,
                },
                {
                  icon: <NotesIcon />,
                  label: 'Free-form rich text (ungraded)',
                  onClick: () => {
                    addToArray([selectedSlideIndex], undefined, draggableRichTextTemplate());
                    setSelectedComponentIndex(components?.[selectedSlideIndex]?.length);
                  },
                  disabled: isLoading,
                },
                {
                  icon: <TextFieldsIcon />,
                  label: 'Double Text Area',
                  onClick: () => {
                    addToArray(
                      [selectedSlideIndex],
                      undefined,
                      draggableDoubleTextAreaTemplate({ defaultScore: settings?.defaultScore })
                    );
                    setSelectedComponentIndex(components?.[selectedSlideIndex]?.length);
                  },
                  disabled: isLoading,
                },
                {
                  icon: <MenuIcon />,
                  label: 'Select Menu',
                  onClick: () => {
                    addToArray(
                      [selectedSlideIndex],
                      undefined,
                      draggableSelectTemplate({ defaultScore: settings?.defaultScore })
                    );
                    setSelectedComponentIndex(components?.[selectedSlideIndex]?.length);
                  },
                  disabled: isLoading,
                },
              ]}
            />
          </>
        ) : null}

        <Box sx={{ flex: '1 1 auto' }} />

        {children}
      </>
    </Box>
  );
}