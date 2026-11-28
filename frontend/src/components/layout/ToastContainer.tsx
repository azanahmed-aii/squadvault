import { AlertCircle, CheckCircle2, ExternalLink, Info, Loader2, X } from 'lucide-react';
import { AVALANCHE_FUJI } from '../../config/network';
import { useWallet } from '../../hooks/useWallet';
import { TxStatus } from '../../types/squadvault';

const STATUS_STYLE: Record<TxStatus, string> = {
  pending: 'border-blue-500/40 bg-vault-900 text-blue-200',
  confirmed: 'border-emerald-500/40 bg-vault-900 text-emerald-200',
  error: 'border-rose-500/40 bg-vault-900 text-rose-200',
  info: 'border-vault-border bg-vault-900 text-slate-200',
};

function StatusIcon({ status }: { status: TxStatus }) {
  switch (status) {
    case 'pending':
      return <Loader2 className="h-4 w-4 shrink-0 animate-spin text-blue-400" />;
    case 'confirmed':
      return <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />;
    case 'error':
      return <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />;
    case 'info':
      return <Info className="h-4 w-4 shrink-0 text-slate-400" />;
  }
}

export function ToastContainer() {
  const { notifications, dismissNotification } = useWallet();

  if (notifications.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0">
      {notifications.map((note) => (
        <div
          key={note.id}
          className={`flex items-start gap-3 rounded-xl border p-3.5 shadow-xl backdrop-blur-md ${STATUS_STYLE[note.status]}`}
        >
          <div className="mt-0.5">
            <StatusIcon status={note.status} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold">{note.title}</p>
            <p className="mt-0.5 text-xs text-slate-400 break-words">{note.message}</p>
            {note.txHash && (
              <a
                href={`${AVALANCHE_FUJI.explorerUrl}/tx/${note.txHash}`}
                target="_blank"
                rel="noreferrer"
                className="mt-1.5 inline-flex items-center gap-1 font-mono text-[11px] text-blue-400 hover:underline"
              >
                View on Snowtrace <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
          <button
            onClick={() => dismissNotification(note.id)}
            className="rounded p-1 text-slate-500 hover:bg-vault-800 hover:text-slate-200"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}
