// src/components/demo.FormComponents.tsx
import { useStore } from "@tanstack/react-form";

import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import * as ShadcnSelect from "#/components/ui/select";
import { Slider as ShadcnSlider } from "#/components/ui/slider";
import { Switch as ShadcnSwitch } from "#/components/ui/switch";
import { Textarea as ShadcnTextarea } from "#/components/ui/textarea";
import { useFieldContext, useFormContext } from "#/hooks/demo.form-context";

export function SubscribeButton({ label }: { label: string }) {
  const form = useFormContext();
  return (
    <form.Subscribe selector={state => state.isSubmitting}>
      {isSubmitting => (
        <Button
          className='bg-linear-to-r from-blue-500 to-purple-500 text-white hover:from-blue-600 hover:to-purple-600'
          disabled={isSubmitting}
          type='submit'
        >
          {isSubmitting ? (
            <span className='flex items-center gap-2'>
              <span className='h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent' />
              Processing...
            </span>
          ) : (
            label
          )}
        </Button>
      )}
    </form.Subscribe>
  );
}

function ErrorMessages({ errors }: { errors: Array<string | { message: string }> }) {
  return (
    <>
      {errors.map(error => (
        <div
          className='mt-1 text-red-500 text-sm dark:text-red-400'
          key={typeof error === "string" ? error : error.message}
        >
          {typeof error === "string" ? error : error.message}
        </div>
      ))}
    </>
  );
}

// Basic Text Field
export function TextField({
  label,
  placeholder,
  type = "text"
}: {
  label: string;
  placeholder?: string;
  type?: string;
}) {
  const field = useFieldContext<string>();
  const errors = useStore(field.store, state => state.meta.errors);

  return (
    <div className='space-y-2'>
      <Label className='font-medium text-gray-700 text-sm dark:text-gray-300'>{label}</Label>
      <Input
        className='w-full rounded-lg border-gray-300 focus:border-blue-500 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-800'
        onBlur={field.handleBlur}
        onChange={e => field.handleChange(e.target.value)}
        placeholder={placeholder}
        type={type}
        value={field.state.value}
      />
      {field.state.meta.isTouched && <ErrorMessages errors={errors} />}
    </div>
  );
}

// Text Area Component
export function TextArea({ label, rows = 3, placeholder }: { label: string; rows?: number; placeholder?: string }) {
  const field = useFieldContext<string>();
  const errors = useStore(field.store, state => state.meta.errors);

  return (
    <div className='space-y-2'>
      <Label className='font-medium text-gray-700 text-sm dark:text-gray-300'>{label}</Label>
      <ShadcnTextarea
        className='min-h-[80px] rounded-lg border-gray-300 focus:border-blue-500 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-800'
        id={label}
        onBlur={field.handleBlur}
        onChange={e => field.handleChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        value={field.state.value}
      />
      {field.state.meta.isTouched && <ErrorMessages errors={errors} />}
    </div>
  );
}

// Select Component
export function Select({
  label,
  values,
  placeholder
}: {
  label: string;
  values: Array<{ label: string; value: string }>;
  placeholder?: string;
}) {
  const field = useFieldContext<string>();
  const errors = useStore(field.store, state => state.meta.errors);

  return (
    <div className='space-y-2'>
      <Label className='font-medium text-gray-700 text-sm dark:text-gray-300'>{label}</Label>
      <ShadcnSelect.Select
        name={field.name}
        onValueChange={value => field.handleChange(value)}
        value={field.state.value}
      >
        <ShadcnSelect.SelectTrigger className='w-full rounded-lg border-gray-300 focus:border-blue-500 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-800'>
          <ShadcnSelect.SelectValue placeholder={placeholder || `Select ${label.toLowerCase()}`} />
        </ShadcnSelect.SelectTrigger>
        <ShadcnSelect.SelectContent className='bg-white dark:bg-gray-800'>
          <ShadcnSelect.SelectGroup>
            <ShadcnSelect.SelectLabel className='text-gray-700 dark:text-gray-300'>{label}</ShadcnSelect.SelectLabel>
            {values.map(value => (
              <ShadcnSelect.SelectItem
                className='text-gray-700 dark:text-gray-300'
                key={value.value}
                value={value.value}
              >
                {value.label}
              </ShadcnSelect.SelectItem>
            ))}
          </ShadcnSelect.SelectGroup>
        </ShadcnSelect.SelectContent>
      </ShadcnSelect.Select>
      {field.state.meta.isTouched && <ErrorMessages errors={errors} />}
    </div>
  );
}

// Slider Component for age/measurements
export function Slider({
  label,
  min = 0,
  max = 100,
  step = 1,
  unit = ""
}: {
  label: string;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}) {
  const field = useFieldContext<number>();
  const errors = useStore(field.store, state => state.meta.errors);

  return (
    <div className='space-y-2'>
      <div className='flex justify-between'>
        <Label className='font-medium text-gray-700 text-sm dark:text-gray-300'>{label}</Label>
        <span className='text-gray-500 text-sm'>
          {field.state.value} {unit}
        </span>
      </div>
      <ShadcnSlider
        className='py-4'
        id={label}
        max={max}
        min={min}
        onBlur={field.handleBlur}
        onValueChange={value => field.handleChange(value[0])}
        step={step}
        value={[field.state.value]}
      />
      {field.state.meta.isTouched && <ErrorMessages errors={errors} />}
    </div>
  );
}

// Switch Component
export function Switch({ label, description }: { label: string; description?: string }) {
  const field = useFieldContext<boolean>();
  const errors = useStore(field.store, state => state.meta.errors);

  return (
    <div className='space-y-2'>
      <div className='flex items-center justify-between'>
        <div className='space-y-0.5'>
          <Label className='font-medium text-gray-700 text-sm dark:text-gray-300'>{label}</Label>
          {description && <p className='text-gray-500 text-xs'>{description}</p>}
        </div>
        <ShadcnSwitch
          checked={field.state.value}
          id={label}
          onBlur={field.handleBlur}
          onCheckedChange={checked => field.handleChange(checked)}
        />
      </div>
      {field.state.meta.isTouched && <ErrorMessages errors={errors} />}
    </div>
  );
}

// Date Picker Component
export function DateField({ label, placeholder }: { label: string; placeholder?: string }) {
  const field = useFieldContext<string>();
  const errors = useStore(field.store, state => state.meta.errors);

  return (
    <div className='space-y-2'>
      <Label className='font-medium text-gray-700 text-sm dark:text-gray-300'>{label}</Label>
      <Input
        className='w-full rounded-lg border-gray-300 focus:border-blue-500 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-800'
        onBlur={field.handleBlur}
        onChange={e => field.handleChange(e.target.value)}
        placeholder={placeholder || "YYYY-MM-DD"}
        type='date'
        value={field.state.value}
      />
      {field.state.meta.isTouched && <ErrorMessages errors={errors} />}
    </div>
  );
}

// Number Field for medical values
export function NumberField({
  label,
  placeholder,
  min,
  max,
  step = 1,
  unit = ""
}: {
  label: string;
  placeholder?: string;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}) {
  const field = useFieldContext<number>();
  const errors = useStore(field.store, state => state.meta.errors);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value === "" ? 0 : Number(e.target.value);
    if (min !== undefined && value < min) return;
    if (max !== undefined && value > max) return;
    field.handleChange(value);
  };

  return (
    <div className='space-y-2'>
      <Label className='font-medium text-gray-700 text-sm dark:text-gray-300'>
        {label} {unit && <span className='text-gray-500 text-xs'>({unit})</span>}
      </Label>
      <Input
        className='w-full rounded-lg border-gray-300 focus:border-blue-500 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-800'
        max={max}
        min={min}
        onBlur={field.handleBlur}
        onChange={handleChange}
        placeholder={placeholder}
        step={step}
        type='number'
        value={field.state.value || ""}
      />
      {field.state.meta.isTouched && <ErrorMessages errors={errors} />}
    </div>
  );
}

// Radio Group Component
export function RadioGroup({ label, options }: { label: string; options: Array<{ label: string; value: string }> }) {
  const field = useFieldContext<string>();
  const errors = useStore(field.store, state => state.meta.errors);

  return (
    <div className='space-y-2'>
      <Label className='font-medium text-gray-700 text-sm dark:text-gray-300'>{label}</Label>
      <div className='flex flex-wrap gap-4'>
        {options.map(option => (
          <label
            className='flex items-center gap-2'
            key={option.value}
          >
            <input
              checked={field.state.value === option.value}
              className='h-4 w-4 text-blue-600 focus:ring-blue-500'
              name={field.name}
              onChange={() => field.handleChange(option.value)}
              type='radio'
              value={option.value}
            />
            <span className='text-gray-700 text-sm dark:text-gray-300'>{option.label}</span>
          </label>
        ))}
      </div>
      {field.state.meta.isTouched && <ErrorMessages errors={errors} />}
    </div>
  );
}

// Phone Number Field
export function PhoneField({ label, placeholder }: { label: string; placeholder?: string }) {
  const field = useFieldContext<string>();
  const errors = useStore(field.store, state => state.meta.errors);

  const formatPhoneNumber = (value: string) => {
    const cleaned = value.replace(/\D/g, "");
    const match = cleaned.match(/^(\d{3})(\d{3})(\d{4})$/);
    if (match) {
      return `(${match[1]}) ${match[2]}-${match[3]}`;
    }
    return value;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatPhoneNumber(e.target.value);
    field.handleChange(formatted);
  };

  return (
    <div className='space-y-2'>
      <Label className='font-medium text-gray-700 text-sm dark:text-gray-300'>{label}</Label>
      <Input
        className='w-full rounded-lg border-gray-300 focus:border-blue-500 focus:ring-blue-500 dark:border-gray-600 dark:bg-gray-800'
        onBlur={field.handleBlur}
        onChange={handleChange}
        placeholder={placeholder || "(555) 123-4567"}
        type='tel'
        value={field.state.value}
      />
      {field.state.meta.isTouched && <ErrorMessages errors={errors} />}
    </div>
  );
}
