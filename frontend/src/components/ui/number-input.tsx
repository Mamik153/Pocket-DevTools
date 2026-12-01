import * as React from "react";
import { Input, type InputProps } from "@/components/ui/input";

export function clampNumericValue(
  raw: number,
  min?: number,
  max?: number,
): number {
  let result = Number.isFinite(raw) ? raw : (min ?? 0);
  if (min !== undefined) result = Math.max(min, result);
  if (max !== undefined) result = Math.min(max, result);
  return result;
}

export interface NumberInputProps
  extends Omit<InputProps, "type" | "value" | "onChange"> {
  value: number;
  onValueChange: (value: number) => void;
  min?: number;
  max?: number;
  allowDecimal?: boolean;
  /** Value emitted while the input is temporarily cleared to "". Defaults to min ?? 0. */
  emptyValue?: number;
}

/**
 * Text-backed numeric input without browser up/down spinner buttons.
 * Lets users backspace all characters cleanly (including the last digit)
 * without snapping back until blur.
 */
export function NumberInput({
  value,
  onValueChange,
  min,
  max,
  allowDecimal = true,
  emptyValue,
  onBlur,
  onFocus,
  placeholder,
  ...props
}: NumberInputProps) {
  const inputRef = React.useRef<HTMLInputElement>(null);
  const isFocusedRef = React.useRef(false);
  const [textValue, setTextValue] = React.useState(() => String(value));

  React.useEffect(() => {
    if (isFocusedRef.current) return;
    setTextValue(String(value));
  }, [value]);

  const fallbackEmpty = emptyValue ?? min ?? 0;

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const nextText = event.target.value;
    const pattern = allowDecimal ? /^\d*\.?\d*$/ : /^\d*$/;
    if (!pattern.test(nextText)) return;

    setTextValue(nextText);

    if (nextText === "" || nextText === ".") {
      onValueChange(fallbackEmpty);
      return;
    }

    const parsed = allowDecimal ? Number.parseFloat(nextText) : Number.parseInt(nextText, 10);
    if (!Number.isFinite(parsed)) return;

    onValueChange(clampNumericValue(parsed, min, max));
  };

  const handleFocus = (event: React.FocusEvent<HTMLInputElement>) => {
    isFocusedRef.current = true;
    onFocus?.(event);
  };

  const handleBlur = (event: React.FocusEvent<HTMLInputElement>) => {
    isFocusedRef.current = false;
    if (textValue === "" || textValue === ".") {
      const clamped = clampNumericValue(fallbackEmpty, min, max);
      setTextValue(String(clamped));
      onValueChange(clamped);
    } else {
      const parsed = allowDecimal ? Number.parseFloat(textValue) : Number.parseInt(textValue, 10);
      const clamped = clampNumericValue(parsed, min, max);
      setTextValue(String(clamped));
      onValueChange(clamped);
    }
    onBlur?.(event);
  };

  return (
    <Input
      ref={inputRef}
      type="text"
      inputMode={allowDecimal ? "decimal" : "numeric"}
      value={textValue}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
      placeholder={placeholder ?? String(fallbackEmpty)}
      {...props}
    />
  );
}
