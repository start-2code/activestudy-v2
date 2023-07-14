import CheckIcon from '@mui/icons-material/Check';
import { Box } from '@mui/material';
import { NestedDropdown } from 'mui-nested-menu';
import React from 'react';

import useToolbarElemProps from '../../hooks/useToolbarElemProps';
import { Role, Settings } from '../../types';

interface Props {
  children?: any;
  role: Role;
  settings: Settings;
  patchSettings: (patchValue: Settings) => void;
  isLoading: boolean;
}

const incrementedNumbers = Array.from({ length: 11 }).map((_, i) => i);

export default function PrimaryToolbar({ children, role, settings, patchSettings, isLoading }: Props) {
  const {
    value: components,
    addToArray,
    selectedSlideIndex,
    setSelectedComponentIndex,
    setScore,
  } = useToolbarElemProps();

  return (
    <Box
      display="flex"
      flexDirection="row"
      gap={1}
      justifyContent="start"
      alignItems="center"
      sx={{ mx: -1, px: 1, py: 0.5, backgroundColor: '#f7f7f7', flex: '1 1 auto', borderBottom: '1px solid #e4e4e4' }}
      className="PrimaryToolbar"
    >
      <>
        {/*<MenuButton label="File" items={[]} />*/}

        {/*<MenuButton label="View" items={[]} />*/}

        {/*<MenuButton label="Edit" items={[]} />*/}

        {/*<MenuButton label="Slide" items={[]} />*/}

        {/*<MenuButton label="Format" items={[]} />*/}

        {role === 'teacher' ? (
          <NestedDropdown
            MenuProps={{ elevation: 2 }}
            ButtonProps={{
              disableElevation: true,
              size: 'small',
              sx: {
                color: 'rgba(0, 0, 0, 0.7)',
                minWidth: 12,
                fontSize: 14,
                letterSpacing: 0.5,
                textTransform: 'none',
              },
            }}
            menuItemsData={{
              label: 'Settings',
              items: [
                {
                  label: 'Set Default Score',
                  items: incrementedNumbers.map((num) => ({
                    label: num ? num.toString() : 'Do Not Score',
                    callback: () => {
                      patchSettings({ defaultScore: num });
                    },
                    leftIcon: <CheckIcon sx={{ fill: settings.defaultScore === num ? undefined : 'transparent' }} />,
                    rightIcon: <CheckIcon sx={{ fill: 'transparent' }} />,
                  })),
                },
                {
                  label: 'Update All Scores',
                  items: incrementedNumbers.map((num) => ({
                    label: num ? num.toString() : 'Do Not Score',
                    callback: () => setScore(num),
                    leftIcon: <CheckIcon sx={{ fill: 'transparent' }} />,
                    rightIcon: <CheckIcon sx={{ fill: 'transparent' }} />,
                  })),
                },
              ],
            }}
          />
        ) : null}

        {/*<MenuButton*/}
        {/*  label="Settings"*/}
        {/*  items={[*/}
        {/*    {*/}
        {/*      label: 'Set Default Score',*/}
        {/*      onClick: () => {},*/}
        {/*      disabled: isLoading,*/}
        {/*    },*/}
        {/*    '---',*/}
        {/*    {*/}
        {/*      label: 'Update All Scores',*/}
        {/*      onClick: () => {},*/}
        {/*      disabled: isLoading,*/}
        {/*    },*/}
        {/*  ]}*/}
        {/*/>*/}

        <Box sx={{ flex: '1 1 auto' }} />

        {children}
      </>
    </Box>
  );
}
