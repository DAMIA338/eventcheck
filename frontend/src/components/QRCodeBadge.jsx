import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { Check, Copy } from 'lucide-react';

export default function QRCodeBadge({ token, disabled = false }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API may be blocked in non-HTTPS environments.
    }
  };

  return (
    <div className="flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-white p-3">
      <div className={disabled ? 'opacity-40 grayscale' : ''}>
        <QRCodeSVG value={token} size={112} level="M" includeMargin />
      </div>
      <button
        type="button"
        onClick={handleCopy}
        title="Copier le code du billet"
        className="inline-flex max-w-[180px] items-center gap-1.5 rounded-md bg-slate-100 px-2 py-1 font-mono text-[11px] text-slate-700 transition hover:bg-slate-200"
      >
        <span className="truncate">{token}</span>
        {copied ? (
          <Check className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
        ) : (
          <Copy className="h-3.5 w-3.5 shrink-0 text-slate-500" />
        )}
      </button>
    </div>
  );
}
