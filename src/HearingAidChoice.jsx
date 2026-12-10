export default function HearingAidChoice({ name, value, onChange, disabled }) {
  return (
    <fieldset className="checklist" disabled={disabled}>
      <legend className="field-label">Does {name} need a hearing aid or other hearing accommodation?</legend>
      <div className="segmented">
        {[true, false].map((answer) => (
          <button key={String(answer)} type="button" aria-pressed={value === answer} onClick={() => onChange(answer)}>
            {answer ? 'Yes' : 'No'}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
