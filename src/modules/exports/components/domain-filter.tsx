import { SlidersHorizontal } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Disclosure } from '@/components/ui/disclosure';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

interface DomainFilterProps {
  include?: string;
  exclude?: string;
  generic: boolean;
}

/**
 * The domain-ending filters in a popover of the filter form: only these endings, leave these out, and also keep
 * generic ones. Apply submits the form (the popover closes with the click). The count badge says how many are set.
 */
export function DomainFilter({ include, exclude, generic }: DomainFilterProps) {
  const active = [include, exclude, generic].filter(Boolean).length;
  return (
    <Disclosure
      className="relative"
      summaryLabel={active ? `Domain endings, ${active} set` : 'Domain endings'}
      summaryClassName={`${buttonVariants({ variant: 'outline' })} list-none [&::-webkit-details-marker]:hidden cursor-pointer`}
      summary={
        <>
          <SlidersHorizontal aria-hidden /> Domain endings
          {active > 0 && <Badge tone="primary">{active}</Badge>}
        </>
      }
    >
      <div
        key={`${include}|${exclude}|${generic}`} // the fields start over when the URL's values change (Clear)
        className="absolute left-0 z-30 mt-2 grid w-80 max-w-[calc(100vw-2.5rem)] gap-4 rounded-lg border bg-surface-raised p-4 shadow-md motion-safe:animate-scale-in sm:right-0 sm:left-auto"
      >
        <FormField
          id="include"
          label="Only domain endings"
          hint="e.g. .au, .nz (.gov does not match .gov.au)"
        >
          <Input id="include" name="include" defaultValue={include} placeholder=".com.au, .nz" />
        </FormField>
        <FormField id="exclude" label="Leave out domain endings" hint="e.g. .gov, .edu">
          <Input id="exclude" name="exclude" defaultValue={exclude} placeholder=".gov, .edu" />
        </FormField>
        <div className="flex items-start gap-3">
          <Checkbox id="generic" name="generic" value="1" defaultChecked={generic} />
          <div className="grid gap-1">
            <Label htmlFor="generic">Also keep generic endings</Label>
            <p className="text-xs text-muted-foreground">
              .com, .org, .io … (any ending that is not a country), together with the endings above.
            </p>
          </div>
        </div>
        <Button type="submit" size="sm" className="justify-self-end">
          Apply
        </Button>
      </div>
    </Disclosure>
  );
}
