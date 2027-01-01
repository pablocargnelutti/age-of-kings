import { useState } from 'react';
import { demolish } from '../../api/buildingApi.ts';
import { getGameProblem } from '../../api/gameProblems.ts';
import { Icon } from '../shared/Icon.tsx';
import { GAME_PROBLEMS } from '../shared/problemTexts.ts';

export interface DemolishButtonProps {
  buildingId: string;
  isFinished: boolean;
  onDemolished: () => void;
}

/** Asks for confirmation before it demolishes, because the building does not come back. */
export function DemolishButton({ buildingId, isFinished, onDemolished }: DemolishButtonProps) {
  const [step, setStep] = useState<'idle' | 'asking' | 'waiting'>('idle');
  const [problem, setProblem] = useState<string>();
  const action = isFinished ? 'Demolish' : 'Cancel construction';

  const confirm = async () => {
    setStep('waiting');
    setProblem(undefined);
    try {
      await demolish(buildingId);
      onDemolished();
    } catch (error) {
      console.error(error);
      const cause = getGameProblem(error);
      // It was demolished from another window.
      if (cause === 'buildingNotFound') return onDemolished();
      setProblem(GAME_PROBLEMS[cause ?? 'noAnswer']);
      setStep('asking');
    }
  };

  if (step === 'idle') {
    return (
      <button type="button" className="button is-risky" onClick={() => setStep('asking')}>
        <Icon name="demolish" />
        {action}
      </button>
    );
  }
  return (
    <div className="confirm">
      <p role="alert">{problem ?? (isFinished ? 'It will be gone for good.' : 'What is already built will be lost.')}</p>
      <div className="actions">
        <button type="button" className="button is-danger" disabled={step === 'waiting'} onClick={() => void confirm()}>
          {action}
        </button>
        <button type="button" className="button" disabled={step === 'waiting'} onClick={() => setStep('idle')}>
          Keep it
        </button>
      </div>
    </div>
  );
}
