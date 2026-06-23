import * as React from "react";
import { useFormContext } from "react-hook-form";
import { FormFieldContext, FormItemContext, FormFieldContextValue, FormItemContextValue } from "./form-context";

export const useFormField = () => {
  const fieldContext = React.useContext(FormFieldContext) as FormFieldContextValue | null;
  const itemContext = React.useContext(FormItemContext) as FormItemContextValue | null;
  const { getFieldState, formState } = useFormContext();

  if (!fieldContext) {
    throw new Error("useFormField should be used within <FormField>");
  }

  if (!itemContext) {
    throw new Error("useFormField should be used within a <FormItem>");
  }

  const fieldState = getFieldState(fieldContext.name as unknown as string, formState);
  const { id } = itemContext;

  return {
    id,
    name: fieldContext.name,
    formItemId: `${id}-form-item`,
    formDescriptionId: `${id}-form-item-description`,
    formMessageId: `${id}-form-item-message`,
    ...fieldState,
  };
};
