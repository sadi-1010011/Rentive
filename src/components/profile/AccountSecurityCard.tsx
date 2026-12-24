import React, { useState } from 'react';
import { AlertTriangle, Download, Eye, Lock, Trash2 } from 'lucide-react';
import { profileApi } from '@/api';
import { Button, Card, CardContent, Input, Modal } from '@/components/ui';
import { toast } from '@/hooks/useToast';
import { DEMO_READ_ONLY_MESSAGE } from '@/lib/demoSession';
import { supabase } from '@/lib/supabase';
import { useAppStore } from '@/store/useAppStore';
import { getErrorMessage } from '@/types/api';

interface AccountSecurityCardProps {
  onAccountDeleted?: () => void;
}

export function AccountSecurityCard({ onAccountDeleted }: AccountSecurityCardProps) {
  const { user } = useAppStore();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);

  const [exportingFormat, setExportingFormat] = useState<'json' | 'csv' | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);

  const handleExport = async (format: 'json' | 'csv') => {
    setExportingFormat(format);
    try {
      const blob = await profileApi.exportData(format);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `rentive-export-${new Date().toISOString().slice(0, 10)}.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      toast.success(`Workspace exported as ${format.toUpperCase()}.`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to export workspace data.'));
    } finally {
      setExportingFormat(null);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match.');
      return;
    }

    setUpdatingPassword(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      setConfirmPassword('');
      toast.success('Password updated successfully.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to update password.'));
    } finally {
      setUpdatingPassword(false);
    }
  };

  const handleDeleteAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (deleteConfirmText !== 'DELETE') return;

    setDeleting(true);
    try {
      await profileApi.deleteAccount('DELETE');
      toast.success('Your account and workspace data have been deleted.');
      setShowDeleteModal(false);
      await supabase.auth.signOut().catch(() => {});
      onAccountDeleted?.();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to delete account. Please try again.'));
    } finally {
      setDeleting(false);
    }
  };

  if (user?.isDemo) {
    return (
      <Card>
        <CardContent className="flex items-start gap-3 p-4 md:p-5">
          <div className="bg-brand-tint text-brand-accent flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
            <Eye className="h-4.5 w-4.5" />
          </div>
          <div>
            <h3 className="text-ink text-sm font-bold">Security Settings Disabled in Demo</h3>
            <p className="text-ink-muted mt-0.5 text-xs">{DEMO_READ_ONLY_MESSAGE}</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4 md:space-y-6">
      {/* Password Change */}
      <Card>
        <CardContent className="space-y-4 p-4 md:p-5">
          <div className="border-edge flex items-center gap-2 border-b pb-2">
            <Lock className="text-brand h-4.5 w-4.5" />
            <h3 className="text-ink-subtle text-xs font-bold tracking-widest uppercase">
              Security &amp; Password
            </h3>
          </div>
          <form onSubmit={handlePasswordChange} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Input
                label="New Password"
                type="password"
                placeholder="At least 6 characters"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <Input
                label="Confirm New Password"
                type="password"
                placeholder="Re-enter new password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
            <div className="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
              <p className="text-ink-muted text-[11px]">
                If you sign in with Google or GitHub, setting a password enables email sign-in too.
              </p>
              <Button
                type="submit"
                variant="secondary"
                loading={updatingPassword}
                className="w-full shrink-0 sm:w-auto"
              >
                Update Password
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Workspace Data Export */}
      <Card>
        <CardContent className="flex flex-col items-start justify-between gap-4 p-4 sm:flex-row sm:items-center md:p-5">
          <div className="flex items-start gap-3">
            <div className="bg-brand-tint text-brand flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
              <Download className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-ink text-sm font-bold">Export Workspace Data</h3>
              <p className="text-ink-muted mt-0.5 text-xs">
                Download your assets, customers, bookings, payment ledger, and invoice metadata as
                JSON or CSV. Excludes credentials and share tokens.
              </p>
            </div>
          </div>
          <div className="flex w-full shrink-0 gap-2 sm:w-auto">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={exportingFormat === 'json'}
              disabled={exportingFormat !== null}
              icon={<Download className="h-3.5 w-3.5" />}
              onClick={() => void handleExport('json')}
              className="flex-1 sm:flex-none"
            >
              Export JSON
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={exportingFormat === 'csv'}
              disabled={exportingFormat !== null}
              icon={<Download className="h-3.5 w-3.5" />}
              onClick={() => void handleExport('csv')}
              className="flex-1 sm:flex-none"
            >
              Export CSV
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Danger Zone: Permanent Account Deletion (App Store & Play Store Requirement) */}
      <Card className="border-danger/25">
        <CardContent className="flex flex-col items-start justify-between gap-4 p-4 sm:flex-row sm:items-center md:p-5">
          <div className="flex items-start gap-3">
            <div className="bg-danger/10 text-danger flex h-9 w-9 shrink-0 items-center justify-center rounded-xl">
              <AlertTriangle className="h-4.5 w-4.5" />
            </div>
            <div>
              <h3 className="text-ink text-sm font-bold">Delete Account &amp; Data</h3>
              <p className="text-ink-muted mt-0.5 text-xs">
                Permanently remove your workspace, inventory, bookings, customers, and account. This
                action cannot be undone.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="danger"
            icon={<Trash2 className="h-4 w-4" />}
            onClick={() => setShowDeleteModal(true)}
            className="w-full shrink-0 sm:w-auto"
          >
            Delete Account
          </Button>
        </CardContent>
      </Card>

      <Modal
        isOpen={showDeleteModal}
        onClose={() => {
          setShowDeleteModal(false);
          setDeleteConfirmText('');
        }}
        title="Permanently Delete Account?"
        size="md"
      >
        <form onSubmit={handleDeleteAccount} className="space-y-4">
          <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs leading-relaxed text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
            This will permanently delete all assets, categories, bookings, customers, maintenance
            logs, notifications, and your Rentive login credentials. You will not be able to recover
            this data.
          </div>

          <Input
            label="Type DELETE to confirm"
            type="text"
            required
            placeholder="DELETE"
            value={deleteConfirmText}
            onChange={(e) => setDeleteConfirmText(e.target.value)}
          />

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setShowDeleteModal(false);
                setDeleteConfirmText('');
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              loading={deleting}
              disabled={deleteConfirmText !== 'DELETE'}
            >
              Permanently Delete
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
