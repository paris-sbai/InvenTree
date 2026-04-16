/**
 * LaborTimer.tsx
 * ──────────────
 * Start / stop labor time tracking for a Build Order.
 * Posts to the Swarmbotics plugin's TimeEntryAPI.
 */
import { t } from '@lingui/core/macro';
import { Badge, Button, Group, Paper, Text } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconPlayerPlay, IconPlayerStop } from '@tabler/icons-react';
import { useEffect, useRef, useState } from 'react';
import { useApi } from '../../contexts/ApiContext';

interface LaborTimerProps {
  buildId: number;
  requireTimer: boolean;
  onTimerChange?: (running: boolean) => void;
}

export function LaborTimer({
  buildId,
  requireTimer,
  onTimerChange
}: LaborTimerProps) {
  const api = useApi();
  const [running, setRunning] = useState(false);
  const [entryId, setEntryId] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState(0); // seconds since last start
  const [loading, setLoading] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Tick the elapsed counter while the timer is running
  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(
        () => setElapsed((s) => s + 1),
        1000
      );
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [running]);

  // Notify parent whenever running state changes (e.g. to gate QC completion)
  useEffect(() => {
    onTimerChange?.(running);
  }, [running, onTimerChange]);

  const formatElapsed = (s: number) => {
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const sec = s % 60;
    return h > 0
      ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
      : `${m}:${String(sec).padStart(2, '0')}`;
  };

  const handleStart = async () => {
    setLoading(true);
    try {
      const resp = await api.post(
        '/plugin/swarmbotics-core/api/time-entry/',
        { build_id: buildId, action: 'start', activity_type: 'ASSEMBLY' }
      );
      setEntryId(resp.data.entry_id);
      setElapsed(0);
      setRunning(true);
    } catch {
      notifications.show({
        title: t`Error`,
        message: t`Failed to start timer`,
        color: 'red'
      });
    } finally {
      setLoading(false);
    }
  };

  const handleStop = async () => {
    if (!entryId) return;
    setLoading(true);
    try {
      await api.post('/plugin/swarmbotics-core/api/time-entry/', {
        build_id: buildId,
        action: 'stop',
        entry_id: entryId
      });
      setRunning(false);
      setEntryId(null);
      notifications.show({
        title: t`Time logged`,
        message: `${formatElapsed(elapsed)} recorded`,
        color: 'green'
      });
    } catch {
      notifications.show({
        title: t`Error`,
        message: t`Failed to stop timer`,
        color: 'red'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Paper withBorder p='sm' radius='sm'>
      <Group justify='space-between' align='center'>
        <Group gap='sm'>
          <Text fw={600}>{t`Labor Timer`}</Text>
          {requireTimer && !running && (
            <Badge color='red' variant='light' size='sm'>
              {t`Required`}
            </Badge>
          )}
        </Group>
        <Group gap='sm'>
          {running && (
            <Text ff='monospace' fw={700} c='teal' size='lg'>
              {formatElapsed(elapsed)}
            </Text>
          )}
          {running ? (
            <Button
              size='xs'
              leftSection={<IconPlayerStop size={14} />}
              loading={loading}
              onClick={handleStop}
              color='red'
            >
              {t`Stop`}
            </Button>
          ) : (
            <Button
              size='xs'
              leftSection={<IconPlayerPlay size={14} />}
              loading={loading}
              onClick={handleStart}
              color='teal'
            >
              {t`Start`}
            </Button>
          )}
        </Group>
      </Group>
    </Paper>
  );
}
