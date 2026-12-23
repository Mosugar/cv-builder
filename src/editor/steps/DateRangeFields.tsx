import { rangeError } from '../../cv/checks';
import type { DateRange } from '../../cv/types';
import { useI18n } from '../../i18n';
import { Checkbox, DateField } from '../fields';

export function DateRangeFields({
  value,
  onChange,
  currentLabel,
}: {
  value: DateRange;
  onChange: (patch: Partial<DateRange>) => void;
  currentLabel: string;
}) {
  const { t } = useI18n();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <DateField legend={t.fields.start} value={value.start} onChange={(start) => onChange({ start })} />
      <DateField
        legend={t.fields.end}
        value={value.end}
        onChange={(end) => onChange({ end })}
        disabled={value.current}
        extraError={rangeError(value)}
      >
        <div className="mt-2">
          <Checkbox label={currentLabel} checked={value.current} onChange={(current) => onChange({ current })} />
        </div>
      </DateField>
    </div>
  );
}
