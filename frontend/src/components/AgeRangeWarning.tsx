import { AlertTriangle } from 'lucide-react';
import './AgeRangeWarning.css';

// Verified against the original dataset and shared training partition.
const trainingAgeRange = { min: 18, max: 24 };

export function isOutsideTrainingAge(age: number) {
  return Number.isInteger(age) && age >= 1 && age <= 120 &&
    (age < trainingAgeRange.min || age > trainingAgeRange.max);
}

export default function AgeRangeWarning({ age }: { age: number }) {
  if (!isOutsideTrainingAge(age)) return null;

  return (
    <div className="age-range-warning" role="status">
      <AlertTriangle size={18} aria-hidden="true" />
      <div>
        <strong>Outside the training age range</strong>
        <p>Our models were trained on students aged {trainingAgeRange.min}–{trainingAgeRange.max}. Predictions outside this age range may be less reliable.</p>
      </div>
    </div>
  );
}
