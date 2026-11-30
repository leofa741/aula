'use client';

import { typeLabel, type AnswerResponse, type PublicQuestion } from '@/app/lib/diagConfig';
import { card } from './ui';

type Props = {
  q: PublicQuestion;
  chosen: string | null;
  feedback: AnswerResponse | null;
  disabled?: boolean;
  onChoose: (optionId: string) => void;
};

export default function QuestionCard({ q, chosen, feedback, disabled, onChoose }: Props) {
  return (
    <div className={`${card} p-6 sm:p-8`}>
      <div className="mb-4 flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-full border border-violet-500/30 bg-violet-500/10 px-2.5 py-0.5 text-violet-300">
          {typeLabel(q.type)}
        </span>
        <span className="text-slate-500">{q.topic}</span>
      </div>

      <h2 className="text-lg font-semibold leading-snug text-white">{q.prompt}</h2>

      {q.code && (
        <pre
          className="mt-4 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-[13px] leading-relaxed text-slate-200"
          tabIndex={0}
        >
          <code>{q.code}</code>
        </pre>
      )}

      <div className="mt-5 grid gap-3" role="radiogroup" aria-label="Opciones de respuesta">
        {q.options.map((o) => {
          const isChosen = chosen === o.id;
          const isCorrect = feedback?.correctId === o.id;
          const isWrong = feedback && isChosen && !feedback.correct;

          let style = 'border-slate-700/60 bg-slate-800/40 hover:border-violet-500/50 hover:bg-slate-800/80';
          if (!feedback && isChosen) style = 'border-violet-500 bg-violet-500/10';
          if (feedback && isCorrect) style = 'border-emerald-500/60 bg-emerald-500/10';
          if (isWrong) style = 'border-rose-500/60 bg-rose-500/10';
          if (feedback && !isCorrect && !isWrong) style = 'border-slate-800 bg-slate-900/40 opacity-60';

          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={isChosen}
              disabled={disabled || !!feedback}
              onClick={() => onChoose(o.id)}
              className={`flex w-full items-start gap-3 rounded-xl border px-4 py-3 text-left text-sm text-slate-100 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 ${style}`}
            >
              <span
                className={`mt-0.5 h-4 w-4 shrink-0 rounded-full border-2 ${isChosen ? 'border-violet-400 bg-violet-400' : 'border-slate-500'
                  }`}
                aria-hidden="true"
              />
              <span className="flex-1">{o.text}</span>
              {feedback && isCorrect && <span className="text-xs font-medium text-emerald-300">Correcta</span>}
              {isWrong && <span className="text-xs font-medium text-rose-300">Tu respuesta</span>}
            </button>
          );
        })}
      </div>

      {feedback && (
        <div
          role="status"
          className={`mt-5 rounded-xl border p-4 text-sm ${feedback.correct
              ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-100'
              : 'border-amber-500/30 bg-amber-500/5 text-amber-100'
            }`}
        >
          <p className="font-semibold">{feedback.correct ? '¡Bien!' : 'No pasa nada, así se aprende.'}</p>
          {feedback.explanation && <p className="mt-1 text-slate-300">{feedback.explanation}</p>}
        </div>
      )}
    </div>
  );
}
