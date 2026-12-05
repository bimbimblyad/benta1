'use client';

import { useRouter, useSearchParams } from 'next/navigation';

type PriceFilterInputProps = {
  param: string;
  defaultValue?: string | number;
  placeholder?: string;
  className?: string;
  /** Amount in pesos is converted to centavos before it is written to the URL. */
  multiplier?: number;
};

export default function PriceFilterInput({
  param,
  defaultValue,
  placeholder,
  className,
  multiplier = 100,
}: PriceFilterInputProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const handleChange = (value: string) => {
    const query = new URLSearchParams(searchParams.toString());
    if (value === '') {
      query.delete(param);
    } else {
      query.set(param, String(parseInt(value, 10) * multiplier));
    }
    query.delete('page');
    const qs = query.toString();
    router.push(qs ? `?${qs}` : '?');
  };

  return (
    <input
      type="number"
      min="0"
      step="1"
      placeholder={placeholder}
      defaultValue={defaultValue}
      onChange={(event) => handleChange(event.target.value)}
      className={className}
    />
  );
}
