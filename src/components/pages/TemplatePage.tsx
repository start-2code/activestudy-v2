import {
  CardActionArea,
  Divider,
  FormControlLabel,
  MenuItem,
  Radio,
  RadioGroup,
  Select,
  TextField,
  Typography,
  useTheme,
} from '@mui/material';
import Card from '@mui/material/Card';
import Grid from '@mui/material/Unstable_Grid2';
import merge from 'lodash/merge';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import ReactFromJSON from 'react-from-json';
import { useParams } from 'react-router-dom';

import useEndpoint from '../../hooks/useEndpoint';
import { UploadsResponseData } from '../../types';
import { templateIdToDateString } from '../../utils/primitives';
import { getComponentMapping } from '../../utils/reactFromJSON.utils';
import AppTextField from '../atoms/AppTextField';
import ProgressLinear from '../atoms/ProgressLinear';

function getSlides(id: string, data: UploadsResponseData | null) {
  const uploads = data?.data;
  return uploads?.find(({ dir }) => dir.includes(id))?.files || [];
}

// <Draggable defaultPosition={{ x: 100, y: 100 }}>
//   <RadioGroup row name="row-radio-buttons-group" sx={{ position: 'absolute', left: 0, top: 0 }}>
//     <FormControlLabel value="female" control={<Radio />} label="Female" />
//     <FormControlLabel value="male" control={<Radio />} label="Male" />
//   </RadioGroup>
// </Draggable>

const radioTemplate = (value = '') => ({
  type: 'FormControlLabel',
  props: {
    value,
    control: {
      type: 'Radio',
    },
    label: value,
  },
});

const draggableRadioGroupTemplate = ({ x = 50, y = 50 } = { x: 50, y: 50 }) => ({
  type: 'Draggable',
  props: {
    position: { x, y },
    children: {
      type: 'RadioGroup',
      props: {
        row: true,
        name: `test-${Math.random()}`,
        children: [radioTemplate('A'), radioTemplate('B'), radioTemplate('C')],
      },
    },
  },
});

const defaultComponents: Record<string, any>[] = [
  // draggableRadioGroupTemplate({ x: 150, y: 350 }),
  // draggableRadioGroupTemplate({ x: 250, y: 450 }),
];

const mergeInArrayElement = (arr: any[], index: number, patch: Record<string, any>) => {
  return arr.map((item, i: number) => (i === index ? merge(item, patch) : item));
};

export default function TemplatePage() {
  const { id = '' } = useParams();
  const theme = useTheme();
  const [selectedSlide, setSelectedSlide] = useState<string>('');
  const [components, setComponents] = useState<Record<string, any>[]>(defaultComponents);
  const patchComponents = useCallback((index: number, patch: Record<string, any>) => {
    setComponents((prevComponents) => mergeInArrayElement(prevComponents, index, patch));
  }, []);
  const [selectedComponentIndex, setSelectedComponentIndex] = useState<number>(-1);

  const componentMapping = useMemo(() => {
    return getComponentMapping({
      selectedComponentIndex,
      setSelectedComponentIndex,
      setCoords: (index, { x, y }) => {
        patchComponents(index, {
          props: {
            position: { x, y },
          },
        });
      },
    });
  }, [patchComponents, selectedComponentIndex]);

  const { data, isLoading } = useEndpoint<UploadsResponseData>('/api/uploads', {
    callOnInit: true,
    onFetch: (_data) => {
      const firstSlide = getSlides(id, _data)?.[0];

      firstSlide && setSelectedSlide(firstSlide);
    },
  });
  const slides = getSlides(id, data);

  return (
    <Grid container spacing={2}>
      <Grid xs={12}>
        <h3>Template for {templateIdToDateString(id)}</h3>
      </Grid>

      <Grid xs={12}>
        <Divider />
      </Grid>

      {isLoading && (
        <Grid xs={12}>
          <ProgressLinear />
        </Grid>
      )}

      <Grid xs={2} gap={1} display="flex" flexDirection="column">
        {slides && slides.length
          ? slides.map((slide) => (
              <Card
                key={slide}
                style={slide === selectedSlide ? { border: `1px solid ${theme.palette.primary.main}` } : { padding: 1 }}
              >
                <CardActionArea onClick={() => setSelectedSlide(slide)}>
                  <img src={slide} width="100%" alt={slide} />
                </CardActionArea>
              </Card>
            ))
          : null}
      </Grid>

      <Grid xs={8} gap={2} display="flex" flexDirection="column">
        <div>
          <Card sx={{ display: 'inline-block' }}>
            <CardActionArea
              sx={{ p: 1 }}
              onClick={() => {
                const elem = draggableRadioGroupTemplate({ x: 10, y: 10 });

                setComponents((prevComponents) => [...prevComponents, elem]);
                setSelectedComponentIndex(components.length);
              }}
            >
              <RadioGroup name="example-name">
                <FormControlLabel control={<Radio readOnly />} label="A" />
              </RadioGroup>
            </CardActionArea>
          </Card>
        </div>

        {selectedSlide && (
          <Card sx={{ position: 'relative' }}>
            <img src={selectedSlide} width="100%" alt={selectedSlide} onClick={() => setSelectedComponentIndex(-1)} />

            <ReactFromJSON entry={components} mapping={componentMapping} />
          </Card>
        )}
      </Grid>

      <Grid xs={2} gap={2} display="flex" flexDirection="column">
        {selectedComponentIndex !== -1 && (
          <>
            <AppTextField
              label="x"
              type="number"
              value={components?.[selectedComponentIndex]?.props?.position?.x}
              onChange={(event) => {
                patchComponents(selectedComponentIndex, {
                  props: {
                    position: { x: parseInt(event?.target?.value) },
                  },
                });
              }}
            />
            <AppTextField
              label="y"
              type="number"
              value={components?.[selectedComponentIndex]?.props?.position?.y}
              onChange={(event) => {
                patchComponents(selectedComponentIndex, {
                  props: {
                    position: { y: parseInt(event?.target?.value) },
                  },
                });
              }}
            />

            <Divider />

            <AppTextField
              label="Quantity"
              type="number"
              value={components?.[selectedComponentIndex]?.props?.children?.props?.children.length}
              disabled={true}
              // onChange={(event) => {
              //   const nextQuantity = Math.min(10, parseInt(event.target.value));
              //   const elems = components?.[selectedComponentIndex]?.props?.children?.props?.children;
              //
              //
              //   if (nextQuantity > elems.length) {
              //     patchComponents(selectedComponentIndex, {
              //       props: {
              //         children: {
              //           props: {
              //             children: [
              //               ...elems,
              //               ...Array.from({ length: nextQuantity - elems.length }).map(() => radioTemplate('')),
              //             ],
              //           },
              //         },
              //       },
              //     });
              //   } else if (nextQuantity < elems.length) {
              //     patchComponents(selectedComponentIndex, {
              //       props: {
              //         children: {
              //           props: {
              //             children: [...elems.slice(0, nextQuantity)],
              //           },
              //         },
              //       },
              //     });
              //   }
              // }}
            />

            <TextField
              select
              label="Orientation"
              variant="outlined"
              size="small"
              value={components?.[selectedComponentIndex]?.props?.children?.props?.row ? 1 : 0}
              onChange={(event) => {
                patchComponents(selectedComponentIndex, {
                  props: {
                    children: {
                      props: {
                        row: !!event.target.value,
                      },
                    },
                  },
                });
              }}
            >
              <MenuItem value={1}>Row</MenuItem>
              <MenuItem value={0}>Column</MenuItem>
            </TextField>

            <Divider />

            <Typography>Labels</Typography>

            {components?.[selectedComponentIndex]?.props?.children?.props?.children?.map(
              (elem: Record<string, any>, i: number) => (
                <AppTextField
                  value={elem?.props?.value}
                  onChange={(event) => {
                    patchComponents(selectedComponentIndex, {
                      props: {
                        children: {
                          props: {
                            children: mergeInArrayElement(
                              components?.[selectedComponentIndex]?.props?.children?.props?.children,
                              i,
                              {
                                props: {
                                  label: event.target.value,
                                  value: event.target.value,
                                },
                              }
                            ),
                          },
                        },
                      },
                    });
                  }}
                />
              )
            )}
          </>
        )}
      </Grid>
    </Grid>
  );
}
