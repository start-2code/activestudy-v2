import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  List,
  ListItem,
  ListItemText,
  TextField,
} from '@mui/material';
import { useEffect, useState } from 'react';

import useEndpoint from '../../hooks/useEndpoint';

interface Student {
  id: string;
  name: string;
  email: string | null;
}

interface Assignment {
  studentId: string;
  dueAt: string | null;
  status: 'not_started' | 'in_progress' | 'completed';
  score: number | null;
  totalScore: number | null;
}

interface Props {
  activityId: string | null;
  students: Student[];
  onClose: () => void;
}

const statusLabel = (assignment?: Assignment) => {
  if (!assignment) return 'Not assigned';
  if (assignment.status === 'completed') {
    return `Completed${assignment.score !== null ? ` · ${assignment.score}/${assignment.totalScore}` : ''}`;
  }
  return assignment.status === 'in_progress' ? 'In progress' : 'Not started';
};

export default function AssignmentDialog({ activityId, students, onClose }: Props) {
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [dueAt, setDueAt] = useState('');
  const [message, setMessage] = useState<{ severity: 'success' | 'warning'; text: string } | null>(null);
  const assignments = useEndpoint<{ success: boolean; data: Assignment[] }>('', {});
  const saveAssignments = useEndpoint('', { method: 'POST' });

  useEffect(() => {
    if (!activityId) return;
    setMessage(null);
    assignments
      .call({ url: `/api/assignments/${encodeURIComponent(activityId)}` })
      .then((response) => {
        const rows: Assignment[] = response?.data || [];
        setSelectedStudentIds(rows.map(({ studentId }) => studentId));
        setDueAt(rows[0]?.dueAt ? rows[0].dueAt.slice(0, 10) : '');
      })
      .catch(() => undefined);
    // useEndpoint returns a new wrapper object on each render; activityId is the intended trigger.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activityId]);

  const rowsByStudentId = new Map(
    (assignments.data?.data || []).map((assignment) => [assignment.studentId, assignment])
  );

  const handleSave = async () => {
    if (!activityId) return;
    const response = await saveAssignments.call({
      url: `/api/assignments/${encodeURIComponent(activityId)}`,
      data: {
        studentIds: selectedStudentIds,
        dueAt: dueAt ? new Date(`${dueAt}T23:59:59`).toISOString() : null,
      },
    });
    setMessage({
      severity: response?.warning ? 'warning' : 'success',
      text:
        response?.warning ||
        `Assigned to ${response?.data?.assignedCount || 0} student(s); ${response?.data?.emailsSent || 0} email(s) sent.`,
    });
    await assignments.call({ url: `/api/assignments/${encodeURIComponent(activityId)}` });
  };

  return (
    <Dialog open={Boolean(activityId)} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Assign {activityId}</DialogTitle>
      <DialogContent>
        {assignments.error || saveAssignments.error ? (
          <Alert severity="error" sx={{ mb: 2 }}>
            {(assignments.error || saveAssignments.error)?.toString()}
          </Alert>
        ) : null}
        {message ? (
          <Alert severity={message.severity} sx={{ mb: 2 }}>
            {message.text}
          </Alert>
        ) : null}
        <TextField
          label="Due date"
          type="date"
          value={dueAt}
          onChange={(event) => setDueAt(event.target.value)}
          InputLabelProps={{ shrink: true }}
          fullWidth
          margin="normal"
        />
        <List>
          {students.map((student) => (
            <ListItem key={student.id} disablePadding secondaryAction={statusLabel(rowsByStudentId.get(student.id))}>
              <FormControlLabel
                sx={{ width: '100%', m: 0 }}
                control={
                  <Checkbox
                    checked={selectedStudentIds.includes(student.id)}
                    onChange={(event) =>
                      setSelectedStudentIds((current) =>
                        event.target.checked
                          ? [...current, student.id]
                          : current.filter((studentId) => studentId !== student.id)
                      )
                    }
                  />
                }
                label={
                  <ListItemText
                    primary={student.name}
                    secondary={student.email || 'No verified email address'}
                  />
                }
              />
            </ListItem>
          ))}
          {!students.length ? <ListItem>No registered student accounts found.</ListItem> : null}
        </List>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button
          variant="contained"
          onClick={() => handleSave().catch(() => undefined)}
          disabled={saveAssignments.isLoading || assignments.isLoading}
        >
          Save and notify students
        </Button>
      </DialogActions>
    </Dialog>
  );
}