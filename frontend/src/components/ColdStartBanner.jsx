import { useEffect, useState } from 'react';
import { Loader2, Server } from 'lucide-react';
import { subscribeColdStart } from '../services/api';

export default function ColdStartBanner() {
  const [isColdStarting, setIsColdStarting] = useState(false);

  useEffect(() => {
    return subscribeColdStart(setIsColdStarting);
  }, []);

  if (!isColdStarting) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-amber-900"
    >
      <div className="mx-auto flex max-w-6xl items-center justify-center gap-2.5 text-sm font-medium">
        <Loader2 className="h-4 w-4 animate-spin text-amber-600" />
        <Server className="h-4 w-4 text-amber-700" />
        <span>
          Démarrage du serveur en cours (Cold Start)… Merci de patienter quelques secondes.
        </span>
      </div>
    </div>
  );
}
