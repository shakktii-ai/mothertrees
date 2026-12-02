'use client';

import { useState } from 'react';
import { Download, Share, PlusSquare, X, Smartphone } from 'lucide-react';
import { usePwa } from '@/components/PwaProvider';
import { useLang } from '@/i18n/LanguageContext';

export default function PwaInstallButton({ fullWidth = false }) {
  const { canInstall, showIosInstallHint, promptInstall } = usePwa();
  const { lang } = useLang();
  const [iosModalOpen, setIosModalOpen] = useState(false);

  if (!canInstall && !showIosInstallHint) return null;

  const handleClick = () => {
    if (canInstall) {
      promptInstall();
    } else if (showIosInstallHint) {
      setIosModalOpen(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-forest-700 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-forest-800 ${
          fullWidth ? 'w-full' : ''
        }`}
      >
        <Download className="h-3.5 w-3.5" />
        <span>
          {lang === 'mr' ? 'अ‍ॅप इन्स्टॉल करा' : showIosInstallHint ? 'Install on iPhone' : 'Install App'}
        </span>
      </button>

      {iosModalOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/40 p-4 sm:items-center">
          <div className="card w-full max-w-sm space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-slate-900">
                <Smartphone className="h-5 w-5 text-forest-700" />
                <span>
                  {lang === 'mr' ? 'iPhone / iPad वर अ‍ॅप इन्स्टॉल करा' : 'Install on iPhone / iPad'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIosModalOpen(false)}
                className="rounded-lg border border-slate-200 p-1.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="space-y-3 text-sm text-slate-700">
              <li className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-forest-100 text-xs font-bold text-forest-800">
                  1
                </span>
                <span>
                  {lang === 'mr' ? 'Safari मधील ' : 'Tap the '}
                  <Share className="mx-1 inline h-4 w-4 text-sky-600" />
                  <b>{lang === 'mr' ? 'Share बटण दाबा' : 'Share button'}</b>
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-forest-100 text-xs font-bold text-forest-800">
                  2
                </span>
                <span>
                  <PlusSquare className="mr-1 inline h-4 w-4 text-forest-700" />
                  <b>{lang === 'mr' ? '"Add to Home Screen" निवडा' : 'Tap "Add to Home Screen"'}</b>
                </span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setIosModalOpen(false)}
              className="btn-primary w-full"
            >
              {lang === 'mr' ? 'समजले' : 'Got it'}
            </button>
          </div>
        </div>
      )}
    </>
  );
}
