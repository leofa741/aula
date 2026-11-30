'use client';

import { STATUS_LABEL, STATUS_STYLE, type AttemptResult } from '@/app/lib/diagConfig';

export default function ResultMap({ result }: { result: AttemptResult }) {
  return (
    <ul className="space-y-4">
      {result.topics.map((t) => {
        const st = STATUS_STYLE[t.status];
        return (
          <li key={t.topic}>
            <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
              <span className="font-medium text-white">{t.topic}</span>
              <span className={`rounded-full px-2.5 py-0.5 text-xs ${st.chip}`}>
                {STATUS_LABEL[t.status]} · {t.score}%
              </span>
            </div>
            <div
              className="h-2 overflow-hidden rounded-full bg-slate-800"
              role="img"
              aria-label={`${t.topic}: ${t.score}% (${STATUS_LABEL[t.status]})`}
            >
              <div className={`h-full rounded-full ${st.bar}`} style={{ width: `${Math.max(t.score, 4)}%` }} />
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {t.correct} de {t.total} {t.total === 1 ? 'correcta' : 'correctas'}
            </p>
          </li>
        );
      })}
    </ul>
  );
}
