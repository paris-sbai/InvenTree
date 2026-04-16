/**
 * ShopFloorPanel.tsx
 * ──────────────────
 * Native Shop Floor MES panel for InvenTree Build Order detail pages.
 *
 * Dropped in as a standard InvenTree panel — no plugin JS overlay needed.
 * Swarmbotics maintains this component; InvenTree maintains everything else.
 *
 * What it shows:
 *   • Labor Timer   — start/stop time entries via TimeEntryAPI
 *   • Work Instructions — part.notes rendered server-side as safe HTML
 *   • Build Notes   — build.notes for run-specific instructions
 *   • Assembly Steps — BOM sub-assembly sequence
 *   • QC Checklist  — required tests with pass/fail + NCR escalation
 */
import { t } from '@lingui/core/macro';
import {
  Alert,
  Collapse,
  Divider,
  Group,
  Loader,
  Paper,
  Skeleton,
  Stack,
  Text,
  Title,
  UnstyledButton
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import {
  IconChevronDown,
  IconChevronUp,
  IconInfoCircle
} from '@tabler/icons-react';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { useApi } from '../../contexts/ApiContext';
import { LaborTimer } from './LaborTimer';
import { NCRModal } from './NCRModal';
import { QCChecklist } from './QCChecklist';

interface ShopFloorPanelProps {
  build: any;
  refreshBuild: () => void;
}

export function ShopFloorPanel({ build, refreshBuild: _refreshBuild }: ShopFloorPanelProps) {
  const api = useApi();
  const buildId: number = build.pk;

  const [ncrOpen, setNcrOpen] = useState(false);
  const [instructionsOpen, setInstructionsOpen] = useState(true);

  // ── Config (fetched once, shared across all shop floor panels) ───
  const { data: config, isLoading: configLoading } = useQuery({
    queryKey: ['swb-config'],
    queryFn: () =>
      api
        .get('/plugin/swarmbotics-core/api/config/')
        .then((r) => r.data),
    staleTime: 5 * 60 * 1000 // 5 min — config rarely changes mid-session
  });

  // ── Build steps + work instructions ─────────────────────────────
  const { data: steps, isLoading: stepsLoading } = useQuery({
    queryKey: ['swb-steps', buildId],
    queryFn: () =>
      api
        .get(`/plugin/swarmbotics-core/api/build/${buildId}/steps/`)
        .then((r) => r.data),
    enabled: !!buildId
  });

  // ── QC tests ─────────────────────────────────────────────────────
  const { data: qcData, isLoading: qcLoading } = useQuery({
    queryKey: ['swb-qc', buildId],
    queryFn: () =>
      api
        .get(`/plugin/swarmbotics-core/api/qc/${buildId}/`)
        .then((r) => r.data),
    enabled: !!buildId
  });

  const handleAllPassed = useCallback(() => {
    notifications.show({
      id: 'swb-qc-complete',
      title: t`QC Complete`,
      message: t`All required tests passed`,
      color: 'green'
    });
  }, []);

  if (configLoading || stepsLoading) {
    return <Skeleton h={400} animate />;
  }

  const requireTimer = config?.require_timer ?? false;
  const ncrEnabled = config?.ncr_enabled ?? true;

  return (
    <Stack gap='md' p='sm'>

      {/* ── Labor timer ─────────────────────────────────────── */}
      <LaborTimer
        buildId={buildId}
        requireTimer={requireTimer}
      />

      {/* ── Work instructions (from part.notes) ─────────────── */}
      {steps?.instructions_html ? (
        <Paper withBorder radius='sm' p='sm'>
          <UnstyledButton
            onClick={() => setInstructionsOpen((o) => !o)}
            style={{ width: '100%' }}
          >
            <Group justify='space-between'>
              <Title order={5}>{t`Work Instructions`}</Title>
              {instructionsOpen ? (
                <IconChevronUp size={16} />
              ) : (
                <IconChevronDown size={16} />
              )}
            </Group>
          </UnstyledButton>
          <Collapse in={instructionsOpen}>
            <Divider my='xs' />
            {/* Safe: HTML is sanitized server-side by InvenTree's clean_markdown() */}
            {/* eslint-disable-next-line react/no-danger */}
            <div dangerouslySetInnerHTML={{ __html: steps.instructions_html }} />
          </Collapse>
        </Paper>
      ) : null}

      {/* ── Run-specific build notes ─────────────────────────── */}
      {steps?.build_notes_html ? (
        <Alert color='yellow' icon={<IconInfoCircle />} title={t`Build Notes`}>
          {/* Safe: sanitized server-side */}
          {/* eslint-disable-next-line react/no-danger */}
          <div dangerouslySetInnerHTML={{ __html: steps.build_notes_html }} />
        </Alert>
      ) : null}

      {/* ── Assembly sub-steps ───────────────────────────────── */}
      {(steps?.steps ?? []).length > 0 ? (
        <Paper withBorder radius='sm' p='sm'>
          <Title order={5} mb='sm'>
            {t`Assembly Steps`}
          </Title>
          <Stack gap='xs'>
            {steps.steps.map((step: any) => (
              <Text key={step.step_number} size='sm'>
                <Text span fw={700}>
                  {step.step_number}.
                </Text>{' '}
                {step.title}{' '}
                <Text span c='dimmed'>
                  ×{step.quantity}
                </Text>
              </Text>
            ))}
          </Stack>
        </Paper>
      ) : null}

      {/* ── QC checklist ────────────────────────────────────── */}
      <Paper withBorder radius='sm' p='sm'>
        <Title order={5} mb='sm'>
          {t`Quality Checks`}
        </Title>
        {qcLoading ? (
          <Loader size='sm' />
        ) : (
          <QCChecklist
            buildId={buildId}
            tests={qcData?.tests ?? []}
            ncrEnabled={ncrEnabled}
            onFlagIssue={() => setNcrOpen(true)}
            onAllPassed={handleAllPassed}
          />
        )}
      </Paper>

      {/* ── NCR modal ───────────────────────────────────────── */}
      <NCRModal
        buildId={buildId}
        buildRef={build.reference ?? String(buildId)}
        opened={ncrOpen}
        onClose={() => setNcrOpen(false)}
        failureCategories={config?.qc_failure_categories ?? []}
      />

    </Stack>
  );
}
