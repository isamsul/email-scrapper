import { FormSelect } from '@/components/ui/form-select';
import { EXPORT_STATUS_OPTIONS } from './export-params';

/** Whether an email was in an earlier download: any (the default), not yet, or already. */
export function ExportStatusFilter({ value }: { value?: string }) {
  return (
    <div className="w-44">
      <label htmlFor="exported" className="sr-only">
        Export status
      </label>
      <FormSelect
        autoSubmit
        id="exported"
        name="exported"
        defaultValue={value ?? ''}
        options={EXPORT_STATUS_OPTIONS}
      />
    </div>
  );
}
