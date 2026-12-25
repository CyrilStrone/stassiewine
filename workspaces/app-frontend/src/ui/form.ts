import { useCallback, useMemo, useState } from 'react';

type Errors = Record<string, string | null | undefined>;
type Values = Record<string, any>;

interface UseFormOptions {
  mode?: string;
  initialValues: Values;
  validate?: Record<string, (value: any, values: Values) => string | null | undefined>;
}

function getIn(values: Values, path: string) {
  if (!path.includes('.')) return values[path];
  return path.split('.').reduce((acc, key) => (acc == null ? undefined : acc[key]), values as any);
}

function setIn(values: Values, path: string, value: any): Values {
  if (!path.includes('.')) return { ...values, [path]: value };
  const [head, ...rest] = path.split('.');
  return { ...values, [head]: setIn(values[head] ?? {}, rest.join('.'), value) };
}

export function useForm<T extends Values = Values>(options: UseFormOptions) {
  const [values, setValuesState] = useState<T>(() => ({ ...options.initialValues }) as T);
  const [initialValues, setInitialValues] = useState<T>(() => ({ ...options.initialValues }) as T);
  const [errors, setErrors] = useState<Errors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const setValues = useCallback((next: T) => {
    setValuesState({ ...next } as T);
  }, []);

  const reset = useCallback(() => {
    setValuesState({ ...initialValues } as T);
    setErrors({});
    setTouched({});
  }, [initialValues]);

  const resetDirty = useCallback(() => {
    setInitialValues({ ...values } as T);
  }, [values]);

  const clearErrors = useCallback(() => setErrors({}), []);
  const clearFieldError = useCallback((path: string) => {
    setErrors((current) => ({ ...current, [path]: null }));
  }, []);

  const setFieldError = useCallback((path: string, error: string | null | undefined) => {
    setErrors((current) => ({ ...current, [path]: error }));
  }, []);

  const setFieldValue = useCallback((path: string, value: any) => {
    setValuesState((current) => setIn(current, path, value) as T);
  }, []);

  const validate = useCallback(
    (overrideValues?: Values) => {
      const vals = overrideValues ?? values;
      const nextErrors: Errors = {};
      for (const [path, validator] of Object.entries(options.validate ?? {})) {
        const error = validator(getIn(vals, path), vals);
        if (error) nextErrors[path] = error;
      }
      setErrors((current) => ({ ...current, ...nextErrors }));
      return { hasErrors: Object.values(nextErrors).some(Boolean), errors: nextErrors };
    },
    [options.validate, values],
  );

  const validateField = useCallback(
    (path: string) => {
      const validator = options.validate?.[path];
      if (!validator) return null;
      const error = validator(getIn(values, path), values);
      setErrors((current) => ({ ...current, [path]: error }));
      return error ?? null;
    },
    [options.validate, values],
  );

  const getInputProps = useCallback(
    (path: string, opts?: { type?: string }) => {
      const type = opts?.type ?? 'input';
      if (type === 'checkbox') {
        return {
          name: path,
          checked: Boolean(getIn(values, path)),
          error: errors[path] ?? undefined,
          onChange: (event: any) => {
            const checked = event?.currentTarget ? event.currentTarget.checked : Boolean(event);
            setFieldValue(path, checked);
          },
        };
      }
      return {
        name: path,
        value: getIn(values, path) ?? '',
        error: errors[path] ?? undefined,
        onChange: (arg: any) => {
          let next = arg;
          if (arg && typeof arg === 'object' && arg.currentTarget) next = arg.currentTarget.value;
          setFieldValue(path, next);
        },
        onBlur: () => {
          setTouched((current) => ({ ...current, [path]: true }));
          validateField(path);
        },
      };
    },
    [errors, values, setFieldValue, validateField],
  );

  const isDirty = useCallback(() => JSON.stringify(values) !== JSON.stringify(initialValues), [values, initialValues]);

  return useMemo(
    () => ({
      values,
      errors,
      touched,
      initialValues,
      setValues,
      setFieldValue,
      setFieldError,
      setErrors,
      clearErrors,
      clearFieldError,
      reset,
      resetDirty,
      validate,
      validateField,
      getInputProps,
      isDirty,
      key: (path: string) => `${path}-${String(getIn(values, path) ?? '')}`,
    }),
    [
      values,
      errors,
      touched,
      initialValues,
      setValues,
      setFieldValue,
      setFieldError,
      clearErrors,
      clearFieldError,
      reset,
      resetDirty,
      validate,
      validateField,
      getInputProps,
      isDirty,
    ],
  );
}
