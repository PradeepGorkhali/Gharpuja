import React, { useState } from 'react';
import { LogIn, Mail, X } from 'lucide-react';
import {
  signInWithEmailAndPassword,
  signInWithGoogle,
} from '../lib/firebase.js';
import { useI18n } from '../lib/i18n.jsx';
import { PanditRegistrationNote } from './PanditRegistrationNote.jsx';

function getAuthErrorMessage(error, t, method) {
  switch (error?.code) {
    case 'auth/invalid-email':
      return t.authInvalidEmail;
    case 'auth/invalid-credential':
    case 'auth/user-not-found':
    case 'auth/wrong-password':
      return t.authInvalidCredentials;
    case 'auth/user-disabled':
      return t.authAccountDisabled;
    case 'auth/too-many-requests':
      return t.authTooManyRequests;
    case 'auth/operation-not-allowed':
      return method === 'email' ? t.authEmailSignInUnavailable : t.authSignInFailed;
    case 'auth/popup-blocked':
      return t.authPopupBlocked;
    default:
      return t.authSignInFailed;
  }
}

export function SignInModal({ open, onClose }) {
  const { t } = useI18n();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleEmailSignIn = async (event) => {
    event.preventDefault();
    setBusy(true);
    setErrorMessage('');
    try {
      await signInWithEmailAndPassword(email.trim(), password);
      onClose();
    } catch (error) {
      setErrorMessage(getAuthErrorMessage(error, t, 'email'));
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setErrorMessage('');
    try {
      await signInWithGoogle();
      onClose();
    } catch (error) {
      if (error?.code !== 'auth/popup-closed-by-user') {
        setErrorMessage(getAuthErrorMessage(error, t, 'google'));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] bg-red-950/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="sign-in-title"
        className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-2xl border-2 border-amber-300 shadow-2xl overflow-hidden"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="px-5 py-4 bg-[#FFF8EB] border-b border-amber-200 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 id="sign-in-title" className="font-display text-lg font-semibold text-red-950">
              {t.signInTitle}
            </h2>
            <PanditRegistrationNote className="mt-1 text-xs leading-relaxed text-stone-700" />
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-red-900 hover:bg-amber-200/60"
            aria-label={t.close}
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <form onSubmit={handleEmailSignIn} className="space-y-3">
            <label className="block">
              <span className="block text-xs font-semibold text-red-950 mb-1">
                {t.emailAddress}
              </span>
              <span className="relative block">
                <Mail className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
                <input
                  type="email"
                  autoComplete="username"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="w-full pl-9 pr-3 py-2.5 border border-amber-300 rounded-xl text-sm min-h-[44px]"
                />
              </span>
            </label>

            <label className="block">
              <span className="block text-xs font-semibold text-red-950 mb-1">
                {t.passwordLabel}
              </span>
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="w-full px-3 py-2.5 border border-amber-300 rounded-xl text-sm min-h-[44px]"
              />
            </label>

            {errorMessage && (
              <p role="alert" className="text-sm text-red-800 bg-red-50 border border-red-200 rounded-xl px-3 py-2">
                {errorMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full inline-flex items-center justify-center gap-2 py-3 bg-red-800 text-amber-50 font-semibold text-sm rounded-xl hover:bg-red-900 disabled:opacity-60 min-h-[46px]"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>{busy ? t.loading : t.signInWithEmail}</span>
            </button>
          </form>

          <div className="flex items-center gap-3 text-xs text-stone-500">
            <span className="h-px flex-1 bg-amber-200" />
            <span>{t.orContinueWith}</span>
            <span className="h-px flex-1 bg-amber-200" />
          </div>

          <button
            type="button"
            onClick={() => void handleGoogleSignIn()}
            disabled={busy}
            className="w-full py-3 bg-white border border-amber-300 text-red-950 font-semibold text-sm rounded-xl hover:bg-amber-50 disabled:opacity-60 min-h-[46px]"
          >
            {t.continueWithGoogle}
          </button>
        </div>
      </section>
    </div>
  );
}
