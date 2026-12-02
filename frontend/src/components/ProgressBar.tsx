type ProgressBarProps = {
  step: 1 | 2;
};

export default function ProgressBar({ step }: ProgressBarProps) {
  return (
    <ol aria-label="Assessment progress">
      <li aria-current={step === 1 ? 'step' : undefined}>Your Information</li>
      <li aria-current={step === 2 ? 'step' : undefined}>Assessment</li>
    </ol>
  );
}
