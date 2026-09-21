import { Box, Button, ButtonGroup } from '@mui/material';
import React, { useEffect, useRef } from 'react';

interface Props {
  value?: string;
  tabIndex: number;
  width?: number | string;
  height?: number | string;
  readOnly?: boolean;
  onChange?: (value: string) => void;
  onFocus?: () => void;
  onKeyDown?: (event: KeyboardEvent) => boolean | void;
}

const toolbarActions = [
  { command: 'bold', label: 'B', title: 'Bold' },
  { command: 'italic', label: 'I', title: 'Italic' },
  { command: 'underline', label: 'U', title: 'Underline' },
  { command: 'insertUnorderedList', label: '• List', title: 'Bulleted list' },
  { command: 'insertOrderedList', label: '1. List', title: 'Numbered list' },
];

export default function RichTextEditor({
  value = '',
  tabIndex,
  width = 320,
  height = 180,
  readOnly = false,
  onChange,
  onFocus,
}: Props) {
  const editableRef = useRef<HTMLDivElement>(null);
  const isDirtyRef = useRef(false);

  useEffect(() => {
    const editable = editableRef.current;
    if (editable && editable.innerHTML !== value && document.activeElement !== editable) {
      editable.innerHTML = value || '';
    }
  }, [value]);

  const applyFormat = (command: string) => {
    editableRef.current?.focus();
    document.execCommand(command);
    isDirtyRef.current = true;
  };

  return (
    <Box
      data-rich-text-editor
      data-activity-focusable
      data-tab-order={tabIndex}
      sx={{
        width,
        height,
        minWidth: 220,
        minHeight: 120,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        border: '1px solid rgba(0, 0, 0, 0.23)',
        borderRadius: 1,
        backgroundColor: '#fff',
      }}
    >
      {!readOnly ? (
        <ButtonGroup
          size="small"
          aria-label="Text formatting"
          sx={{ p: 0.5, borderBottom: '1px solid rgba(0, 0, 0, 0.12)', flexWrap: 'wrap' }}
        >
          {toolbarActions.map(({ command, label, title }) => (
            <Button
              key={command}
              title={title}
              tabIndex={-1}
              onMouseDown={(event) => {
                event.preventDefault();
                applyFormat(command);
              }}
              sx={{ minWidth: 34, textTransform: 'none' }}
            >
              {label}
            </Button>
          ))}
        </ButtonGroup>
      ) : null}
      <Box
        ref={editableRef}
        data-activity-rich-text="true"
        contentEditable={!readOnly}
        suppressContentEditableWarning
        tabIndex={readOnly ? -1 : tabIndex}
        role="textbox"
        aria-multiline="true"
        onFocus={onFocus}
        onInput={() => {
          isDirtyRef.current = true;
        }}
        onBlur={(event) => {
          if (isDirtyRef.current) {
            onChange?.(event.currentTarget.innerHTML);
            isDirtyRef.current = false;
          }
        }}
        sx={{
          flex: 1,
          minHeight: 0,
          overflow: 'auto',
          p: 1,
          outline: 'none',
          fontFamily: 'Arial, sans-serif',
          fontSize: 14,
          '&:focus': { boxShadow: 'inset 0 0 0 2px #1976d2' },
          '& p': { my: 0.5 },
        }}
      />
    </Box>
  );
}