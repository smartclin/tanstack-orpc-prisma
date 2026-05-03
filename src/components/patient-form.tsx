// components/patient-form.tsx
import { useForm } from "@tanstack/react-form";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import { PatientSchema } from "#/schemas/zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { orpc } from "../orpc/client";
import type { Gender } from "../types/prisma";

export function PatientForm({ onSuccess }: { onSuccess: () => void }) {
  const queryClient = useQueryClient();

  // oRPC Mutation hook
  const mutation = useMutation({
    ...orpc.patient.create.mutationOptions(),
    onError: error => {
      console.error("Failed to create patient:", error);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["patients"] });
      onSuccess();
    }
  });

  const form = useForm({
    defaultValues: {
      firstName: "",
      lastName: "",
      gender: "MALE" as Gender,
      dateOfBirth: new Date(),
      parentName: "",
      parentPhone: "",
      parentEmail: ""
    },
    onSubmit: async ({ value }) => {
      mutation.mutate(value);
    }
  });

  return (
    <form
      className='grid gap-4 py-4'
      onSubmit={e => {
        e.preventDefault();
        e.stopPropagation();
        form.handleSubmit();
      }}
    >
      <div className='grid grid-cols-2 gap-4'>
        {/* Medical ID */}
        <form.Field
          name='parentPhone'
          validators={{
            onChange: ({ value }) => {
              const result = PatientSchema.shape.emergencyContactNumber.safeParse(value);
              if (!result.success) return result.error.issues[0]?.message;
              return undefined;
            }
          }}
        >
          {field => (
            <div className='flex flex-col gap-2'>
              <Label>Medical ID</Label>
              <Input
                className='border-stone-200'
                onChange={e => field.handleChange(e.target.value)}
                value={field.state.value}
              />
              {field.state.meta.errors.length > 0 && (
                <p className='text-red-500 text-xs'>{field.state.meta.errors.join(", ")}</p>
              )}
            </div>
          )}
        </form.Field>
      </div>

      <div className='grid grid-cols-2 gap-4'>
        {/* Name Fields */}
        <form.Field
          name='firstName'
          validators={{ onChange: PatientSchema.shape.firstName }}
        >
          {field => (
            <div className='flex flex-col gap-2'>
              <Label>First Name</Label>
              <Input
                onChange={e => field.handleChange(e.target.value)}
                value={field.state.value}
              />
              {field.state.meta.errors.length > 0 && (
                <p className='text-red-500 text-xs'>{field.state.meta.errors.join(", ")}</p>
              )}
            </div>
          )}
        </form.Field>
        <form.Field
          name='lastName'
          validators={{ onChange: PatientSchema.shape.lastName }}
        >
          {field => (
            <div className='flex flex-col gap-2'>
              <Label>Last Name</Label>
              <Input
                onChange={e => field.handleChange(e.target.value)}
                value={field.state.value}
              />
              {field.state.meta.errors.length > 0 && (
                <p className='text-red-500 text-xs'>{field.state.meta.errors.join(", ")}</p>
              )}
            </div>
          )}
        </form.Field>
      </div>

      <Button
        className='mt-4 bg-stone-900 text-stone-50 hover:bg-stone-800'
        disabled={mutation.isPending}
        type='submit'
      >
        {mutation.isPending ? "Saving Record..." : "Register Patient"}
      </Button>
    </form>
  );
}
