import React, { useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { ApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';

interface SettingsModalProps {
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export function SettingsModal({ onClose, onNotify }: SettingsModalProps) {
  const { user, mode, switchMode, updateProfile, deleteAccount } = useAuth();

  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  // Backend PUT /api/users/me validates UserRequestDto (@NotBlank @Size(min=8) password)
  const [passwordConfirm, setPasswordConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteText, setDeleteText] = useState('');
  const [deleting, setDeleting] = useState(false);

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2 || name.trim().length > 100) {
      setError('Name must be between 2 and 100 characters.');
      return;
    }
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    if (passwordConfirm.length < 8) {
      setError(
        'Enter your current password (at least 8 characters) as required by the profile update endpoint.'
      );
      return;
    }

    setSaving(true);
    try {
      const { requiresRelogin } = await updateProfile({
        name: name.trim(),
        email: email.trim(),
        password: passwordConfirm,
      });
      if (requiresRelogin) {
        onClose();
      } else {
        onNotify('Profile updated.');
        onClose();
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to update profile.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteText !== 'DELETE') return;
    setDeleting(true);
    setError(null);
    try {
      await deleteAccount();
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Unable to delete account.'
      );
      setDeleting(false);
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="settings-title">
      <div className="modal-card">
        <div className="modal-header">
          <h3 id="settings-title">Account &amp; Connection</h3>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label="Close settings"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {error && <div className="banner banner-error">{error}</div>}

          <section className="settings-section">
            <h4>Backend Mode</h4>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
                Currently using{' '}
                <strong>
                  {mode === 'live' ? 'Live Spring Boot API (:8080)' : 'Local Demo Mode'}
                </strong>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => {
                  switchMode(mode === 'live' ? 'demo' : 'live');
                  onClose();
                }}
              >
                Switch to {mode === 'live' ? 'Demo' : 'Live'}
              </button>
            </div>
          </section>

          <form className="settings-section" onSubmit={handleSave}>
            <h4>Profile Details</h4>
            <div>
              <label className="field-label" htmlFor="settings-name">
                Full Name
              </label>
              <input
                id="settings-name"
                className="input"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div>
              <label className="field-label" htmlFor="settings-email">
                Email Address
              </label>
              <input
                id="settings-email"
                className="input"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              {mode === 'live' && email.trim().toLowerCase() !== user.email.toLowerCase() && (
                <div style={{ fontSize: '0.75rem', color: 'var(--warning)', marginTop: 4 }}>
                  Changing your email requires signing in again to refresh your JWT.
                </div>
              )}
            </div>

            <div>
              <label className="field-label" htmlFor="settings-password">
                Confirm Password{' '}
                <span style={{ color: 'var(--text-muted)' }}>(min 8 chars, required by API)</span>
              </label>
              <input
                id="settings-password"
                className="input"
                type="password"
                placeholder="Enter password to confirm"
                value={passwordConfirm}
                onChange={(e) => setPasswordConfirm(e.target.value)}
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn btn-ghost" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>

          <section className="settings-section">
            <h4>Danger Zone</h4>
            <div className="danger-zone">
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                <AlertTriangle size={18} style={{ color: 'var(--danger)', flexShrink: 0, marginTop: 2 }} />
                <div style={{ fontSize: '0.82rem', color: 'var(--text-primary)' }}>
                  Permanently delete your account (<code>DELETE /api/users/me</code>).
                  This action cannot be undone.
                </div>
              </div>

              {!confirmDelete ? (
                <button
                  type="button"
                  className="btn btn-danger-soft"
                  style={{ justifySelf: 'start' }}
                  onClick={() => setConfirmDelete(true)}
                >
                  Delete Account...
                </button>
              ) : (
                <div style={{ display: 'grid', gap: 8 }}>
                  <input
                    className="input"
                    type="text"
                    placeholder='Type "DELETE" to confirm'
                    value={deleteText}
                    onChange={(e) => setDeleteText(e.target.value)}
                  />
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-danger"
                      disabled={deleteText !== 'DELETE' || deleting}
                      onClick={() => void handleDeleteAccount()}
                    >
                      {deleting ? 'Deleting...' : 'Confirm Permanent Deletion'}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => {
                        setConfirmDelete(false);
                        setDeleteText('');
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
