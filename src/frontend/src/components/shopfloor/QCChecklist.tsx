/**
 * QCChecklist.tsx
 * ───────────────
 * Renders required QC tests for a Build Order with pass / fail checkboxes.
 * Results are stored in build.metadata via QCResultAPI during production
 * (before output StockItems exist).
 */
import { t } from '@lingui/core/macro';
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  Group,
  Paper,
  Stack,
  Text
} from '@mantine/core';
import { notifications } from '@mantine/notifications';
import { IconAlertTriangle, IconCircleCheck } from '@tabler/icons-react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { useApi } from '../../contexts/ApiContext';

interface QCTest {
  key: string;
  name: string;
  required: boolean;
  passed: boolean;
}

interface QCChecklistProps {
  buildId: number;
  tests: QCTest[];
  ncrEnabled: boolean;
  onFlagIssue: () => void;
  onAllPassed: () => void;
}

export function QCChecklist({
  buildId,
  tests,
  ncrEnabled,
  onFlagIssue,
  onAllPassed
}: QCChecklistProps) {
  const api = useApi();
  const queryClient = useQueryClient();

  const resultMutation = useMutation({
    mutationFn: ({
      test_key,
      result
    }: {
      test_key: string;
      result: boolean;
    }) =>
      api
        .post(`/plugin/swarmbotics-core/api/qc/${buildId}/result/`, {
          test_key,
          result
        })
        .then((r) => r.data),
    onSuccess: () => {
      // Refetch QC status so the UI reflects the saved result
      queryClient.invalidateQueries({ queryKey: ['swb-qc', buildId] });
    },
    onError: () => {
      notifications.show({
        title: t`Error`,
        message: t`Failed to save QC result`,
        color: 'red'
      });
    }
  });

  const requiredTests = tests.filter((test) => test.required);
  const allRequiredPassed =
    requiredTests.length > 0 && requiredTests.every((test) => test.passed);

  // Fire onAllPassed exactly once when all required tests transition to passed
  const prevAllPassed = useRef(false);
  useEffect(() => {
    if (allRequiredPassed && !prevAllPassed.current) {
      onAllPassed();
    }
    prevAllPassed.current = allRequiredPassed;
  }, [allRequiredPassed, onAllPassed]);

  if (tests.length === 0) {
    return (
      <Text c='dimmed' size='sm'>
        {t`No QC tests defined for this part.`}
      </Text>
    );
  }

  return (
    <Stack gap='xs'>
      {allRequiredPassed && (
        <Alert
          color='green'
          icon={<IconCircleCheck />}
          title={t`All required QC tests passed`}
        />
      )}

      {tests.map((test) => (
        <Paper key={test.key} withBorder p='xs' radius='sm'>
          <Group justify='space-between' align='center' wrap='nowrap'>
            <Group gap='xs' align='center'>
              <Checkbox
                checked={test.passed}
                onChange={(e) =>
                  resultMutation.mutate({
                    test_key: test.key,
                    result: e.currentTarget.checked
                  })
                }
                disabled={resultMutation.isPending}
              />
              <Text size='sm' fw={test.required ? 600 : 400}>
                {test.name}
              </Text>
              {test.required && (
                <Badge size='xs' color='blue' variant='light'>
                  {t`Required`}
                </Badge>
              )}
            </Group>
            {test.passed && (
              <Badge color='green' size='xs'>
                {t`Pass`}
              </Badge>
            )}
          </Group>
        </Paper>
      ))}

      {ncrEnabled && (
        <Button
          variant='light'
          color='orange'
          leftSection={<IconAlertTriangle size={14} />}
          size='xs'
          onClick={onFlagIssue}
          style={{ alignSelf: 'flex-start' }}
        >
          {t`Flag Quality Issue`}
        </Button>
      )}
    </Stack>
  );
}
