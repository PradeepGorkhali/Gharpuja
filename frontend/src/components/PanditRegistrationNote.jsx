import React from 'react';
import { useI18n } from '../lib/i18n.jsx';

export function PanditRegistrationNote({ className }) {
  const { t } = useI18n();

  return (
    <p className={className}>
      {t.panditRegistrationIntro}{' '}
      <a
        href="tel:9849399509"
        className="font-semibold text-red-800 underline underline-offset-2"
      >
        9849399509
      </a>
      . {t.googleSignupNote}
    </p>
  );
}
