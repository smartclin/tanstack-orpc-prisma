// src/hooks/demo.form.ts
import { createFormHook } from "@tanstack/react-form";

import {
  DateField,
  NumberField,
  PhoneField,
  RadioGroup,
  Select,
  Slider,
  SubscribeButton,
  Switch,
  TextArea,
  TextField
} from "#/components/demo.FormComponents";

import { fieldContext, formContext } from "./demo.form-context";

export const { useAppForm } = createFormHook({
  fieldComponents: {
    TextField,
    TextArea,
    Select,
    Slider,
    Switch,
    DateField,
    NumberField,
    RadioGroup,
    PhoneField
  },
  formComponents: {
    SubscribeButton
  },
  fieldContext,
  formContext
});
