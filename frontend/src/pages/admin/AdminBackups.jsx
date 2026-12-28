import { useState } from 'react';
import { DatabaseBackup, Download, RotateCcw, Trash2, Plus, Images, ShieldCheck, Clock } from 'lucide-react';
import { saveAs } from 'file-saver';
import { formatDistanceToNow } from 'date-fns';
import { Badge, notifyError, notifySuccess } from '@okjt/ui';
import { AdminPageHero, AdminRecordTable, AdminSummaryCards, EmptyState, useAdminAction, useRowSelection } from '@okjt/dashboard';
import Page from '../../components/admin/Page';
import { useBackups } from '../../hooks/useApiHooks';
import { backupService } from '../../services/api';
import { formatDayTime } from '@okjt/ui/helpers';

const LABELS = {
  manual: { text: 'Manual', tone: 'ok' },
  scheduled: { text: 'Nightly', tone: 'info' },
  'pre-restore': { text: 'Before restore', tone: 'wait' },
  'pre-merge': { text: 'Before merge', tone: 'wait' },
  'pre-import': { text: 'Before import', tone: 'wait' },
};
const typeOf = (backup) => LABELS[backup.label] || { text: backup.label || 'Backup', tone: 'neutral' };
const ago = (backup) => formatDistanceToNow(new Date(backup.created_at), { addSuffix: true });

const formatSize = (bytes) => (!bytes ? '0 KB' : bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

export default function AdminBackups() {
  const { data: backups = [], isLoading, refetch } = useBackups();
  const [downloading, setDownloading] = useState(null);
  // Owner-only operations; each refreshes the list afterwards (also on failure).
  const ownerOp = { role: 'owner', error: 'Backup action failed', onSuccess: () => refetch(), onError: () => refetch() };

  const createBackup = useAdminAction((includeUploads) => backupService.create(includeUploads), {
    ...ownerOp,
    key: () => 'create',
    success: (_, includeUploads) => (includeUploads ? 'Backup with photos created' : 'Backup created'),
  });
  const create = createBackup.run;

  // Test-restores the backup into a throwaway database; the real data is untouched.
  const verifyBackup = useAdminAction(async (backup) => (await backupService.verify(backup.name)).data, {
    ...ownerOp,
    key: (backup) => `verify:${backup.name}`,
    onSuccess: (result) => {
      const records = result.tables.reduce((sum, t) => sum + t.restored, 0);
      if (result.ok) {
        notifySuccess(`Backup verified: ${result.tables.length} tables and ${records} records restore correctly.`);
      } else {
        const bad = result.tables.filter((t) => !t.ok).map((t) => `${t.table} (${t.restored}/${t.expected})`);
        notifyError(`Backup verification failed — incomplete tables: ${bad.join(', ')}`);
      }
      refetch();
    },
  });
  const verify = verifyBackup.run;

  // Reading a backup isn't a change, so it doesn't need the action helper.
  const download = async (backup) => {
    setDownloading(backup.name);
    try {
      const res = await backupService.download(backup.name);
      saveAs(res.data, backup.name);
    } catch (err) {
      notifyError(err, 'Download failed');
    }
    setDownloading(null);
  };

  const restoreBackup = useAdminAction((backup) => backupService.restore(backup.name), {
    ...ownerOp,
    key: (backup) => backup.name,
    confirm: (backup) => ({
      title: 'Restore this backup?',
      message: `All guests, RSVPs, settings and other data will be replaced with the copy from ${formatDayTime(backup.created_at)}. A safety backup of the current data is taken first, so this can be undone.`,
      confirmLabel: 'Restore',
      tone: 'danger',
      requireText: 'RESTORE',
    }),
    success: (res) => `Restored ${res.data?.restored_rows ?? 0} records. Reloading…`,
    onSuccess: () => setTimeout(() => window.location.reload(), 1200),
  });
  const restore = restoreBackup.run;

  const deleteBackup = useAdminAction((backup) => backupService.delete(backup.name), {
    ...ownerOp,
    key: (backup) => backup.name,
    confirm: (backup) => `Delete backup ${backup.name}?`,
    success: 'Backup deleted',
  });
  const remove = deleteBackup.run;

  // One backup operation at a time.
  const busy = createBackup.pending ? 'create'
    : [verifyBackup, restoreBackup, deleteBackup].some((op) => op.pending) || downloading ? 'row' : null;
  const isWorking = (backup) => downloading === backup.name || restoreBackup.isPending(backup.name)
    || deleteBackup.isPending(backup.name) || verifyBackup.isPending(`verify:${backup.name}`);

  const pick = useRowSelection(backups, (backup) => ({
    label: formatDayTime(backup.created_at),
    actions: [
      // Test-restores it into a throwaway database.
      { id: 'verify', label: isWorking(backup) && verifyBackup.pending ? 'Verifying…' : 'Verify', icon: ShieldCheck, onClick: () => verify(backup), disabled: !!busy },
      { id: 'download', label: 'Download', icon: Download, readOnly: true, onClick: () => download(backup), disabled: !!busy },
      { id: 'restore', label: 'Restore', icon: RotateCcw, variant: 'secondary', onClick: () => restore(backup), disabled: !!busy },
      { id: 'delete', label: 'Delete', icon: Trash2, variant: 'danger', onClick: () => remove(backup), disabled: !!busy },
    ],
  }), { rowId: (backup) => backup.name });

  const latest = backups[0];
  const nightly = backups.find((b) => b.label === 'scheduled');
  const totalSize = backups.reduce((sum, b) => sum + (b.size || 0), 0);

  return (
    <Page
      title="Stored backups"
      card={{ flush: backups.length > 0 }}
      selection={pick.selection}
      hero={
        <AdminPageHero
          title="Backups"
          description="Copies of your wedding’s data. Naoa also takes one nightly, and before every restore, merge or import."
          breadcrumb={[{ label: 'Dashboard', path: '/admin/dashboard' }, { label: 'Settings', path: '/admin/dashboard/settings' }, { label: 'Backups' }]}
        />
      }
      summary={
        <AdminSummaryCards
          columns={3}
          cards={[
            {
              label: 'Latest backup',
              value: latest ? formatDistanceToNow(new Date(latest.created_at), { addSuffix: true }) : 'None yet',
              icon: ShieldCheck,
              color: latest ? '#6B8E5A' : '#C0756B',
              hint: latest ? `${latest.rows} records` : 'Create one now',
            },
            {
              label: 'Last nightly backup',
              value: nightly ? formatDistanceToNow(new Date(nightly.created_at), { addSuffix: true }) : 'Not run yet',
              icon: Clock,
              color: '#7D8FA6',
              hint: nightly ? 'Keeps the last 14' : 'Needs the server cron job',
            },
            { label: 'Stored backups', value: backups.length, icon: DatabaseBackup, color: '#A67B5B', hint: formatSize(totalSize) },
          ]}
        />
      }
      actions={[
        { id: 'create', label: busy === 'create' ? 'Backing up…' : 'Back Up Now', icon: Plus, variant: 'secondary', onClick: () => create(false), disabled: !!busy },
        { id: 'create-uploads', label: 'Back Up incl. Photos', icon: Images, onClick: () => create(true), disabled: !!busy },
      ]}
    >
      {isLoading ? (
        <EmptyState loading />
      ) : (
        <AdminRecordTable
          {...pick.table}
          label="Stored backups"
          rows={backups}
          detailTitle={(backup) => formatDayTime(backup.created_at)}
          empty={<EmptyState icon={DatabaseBackup} message="No backups yet" action={{ label: 'Back up now', onClick: () => create(false) }} />}
          columns={[
            { id: 'created', label: 'Created', primary: true, render: (b) => formatDayTime(b.created_at), detail: ago },
            { id: 'type', label: 'Type', width: '10rem', phone: true, render: (b) => <Badge tone={typeOf(b).tone}>{typeOf(b).text}</Badge> },
            { id: 'contents', label: 'Contents', render: (b) => `${b.rows} records in ${b.tables} tables${b.includes_uploads ? ' + photos' : ''}` },
            { id: 'size', label: 'Size', width: '6rem', align: 'right', render: (b) => formatSize(b.size) },
            { id: 'name', label: 'File', detailOnly: true },
          ]}
        />
      )}
    </Page>
  );
}
