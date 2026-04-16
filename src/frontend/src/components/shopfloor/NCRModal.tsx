/**
 * NCRModal.tsx
 * ────────────
 * Modal for flagging a quality issue (Non-Conformance Report) on a Build Order.
 * Routes via JSM (preferred) or falls back to direct Jira creation.
 */
import { t } from '@lingui/core/macro';
import { Button, Modal, Select, Stack, Textarea } from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useApi } from '../../contexts/ApiContext';

interface NCRModalProps {
  buildId: number;
  buildRef: string;
  opened: boolean;
  onClose: () => void;
  failureCategories: { value: string; label: string }[];
}

export function NCRModal({
  buildId,
  buildRef,
  opened,
  onClose,
  failureCategories: _failureCategories
}: NCRModalProps) {
  const api = useApi();
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState<string>('MEDIUM');

  const ncrMutation = useMutation({
    mutationFn: () =>
      api
        .post('/plugin/swarmbotics-core/api/ncr/', {
          build_id: buildId,
          description,
          severity
        })
        .then((r) => r.data),
    onSuccess: (data) => {
      notifications.show({
        title: t`NCR Created`,
        message: data.ticket_key
          ? `Ticket: ${data.ticket_key}`
          : t`Issue logged`,
        color: 'orange'
      });
      setDescription('');
      setSeverity('MEDIUM');
      onClose();
    },
    onError: () => {
      notifications.show({
        title: t`Error`,
        message: t`Failed to create NCR`,
        color: 'red'
      });
    }
  });

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={`${t`Flag Quality Issue`} — ${buildRef}`}
    >
      <Stack>
        <Select
          label={t`Severity`}
          data={[
            { value: 'HIGH', label: t`High` },
            { value: 'MEDIUM', label: t`Medium` },
            { value: 'LOW', label: t`Low` }
          ]}
          value={severity}
          onChange={(v) => setSeverity(v ?? 'MEDIUM')}
        />
        <Textarea
          label={t`Description`}
          description={t`Describe the defect or deviation`}
          placeholder={t`What happened?`}
          minRows={3}
          value={description}
          onChange={(e) => setDescription(e.currentTarget.value)}
          required
        />
        <Button
          color='orange'
          loading={ncrMutation.isPending}
          disabled={!description.trim()}
          onClick={() => ncrMutation.mutate()}
        >
          {t`Submit NCR`}
        </Button>
      </Stack>
    </Modal>
  );
}
