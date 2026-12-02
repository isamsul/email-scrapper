import { Download } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import type { CategoryDto } from '@/modules/categories/categories.types';

interface ExportFormProps {
  categories: CategoryDto[];
  lists?: string;
}

/**
 * The export options as a plain GET form to the CSV endpoint: the browser downloads the streamed file
 * itself (a navigation, not a client-side API call), so it works for any size and without JavaScript.
 */
export function ExportForm({ categories, lists }: ExportFormProps) {
  return (
    <form action="/api/v1/exports/csv" method="get" className="grid gap-5">
      {lists ? (
        <>
          <input type="hidden" name="lists" value={lists} />
          <p className="text-sm text-muted-foreground">
            Exporting the selected list{lists.includes(',') ? 's' : ''}.
          </p>
        </>
      ) : (
        <FormField
          id="categoryId"
          label="Category"
          hint="Every list of the category, in alphabetical order."
          required
        >
          <NativeSelect
            id="categoryId"
            name="categoryId"
            required
            defaultValue={categories.find((c) => c.listCount > 0)?.id}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id} disabled={c.listCount === 0}>
                {c.name} ({c.listCount} lists)
              </option>
            ))}
          </NativeSelect>
        </FormField>
      )}
      <div className="flex items-start gap-3">
        <Checkbox id="unique" name="unique" value="1" defaultChecked={!lists} />
        <div className="grid gap-1">
          <Label htmlFor="unique">Each email once</Label>
          <p className="text-xs text-muted-foreground">
            When lists overlap, keep the first row of each address.
          </p>
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="include"
          label="Only domain endings"
          hint="Comma-separated, e.g. .au, .nz (.gov does not match .gov.au)"
        >
          <Input id="include" name="include" placeholder=".com.au, .nz" />
        </FormField>
        <FormField id="exclude" label="Leave out domain endings" hint="e.g. .gov, .edu">
          <Input id="exclude" name="exclude" placeholder=".gov, .edu" />
        </FormField>
      </div>
      <div className="flex items-start gap-3">
        <Checkbox id="generic" name="generic" value="1" />
        <div className="grid gap-1">
          <Label htmlFor="generic">Also keep generic endings</Label>
          <p className="text-xs text-muted-foreground">
            .com, .org, .io … (any ending that is not a country), together with the endings above.
          </p>
        </div>
      </div>
      <div>
        <Button type="submit" size="lg">
          <Download aria-hidden /> Download CSV
        </Button>
      </div>
    </form>
  );
}
