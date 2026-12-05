'use client';

import type { CSSProperties, ReactNode } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

type FilterSelectProps = {
  param: string;
  defaultValue?: string;
  className?: string;
  style?: CSSProperties;
  name?: string;
  /** Values that remove the filter instead of setting it. */
  emptyValues?: string[];
  /** Clear the page number when the filter changes. */
  resetPage?: boolean;
  /** Accessible name for the select control. */
  label?: string;
  children: ReactNode;
};

export default function FilterSelect({
  param,
  defaultValue,
  className,
  style,
  name,
  emptyValues = ['All', ''],
  resetPage = true,
  label,
  children,
}: FilterSelectProps) {
  const router = useRouter();
  const searchParams = useSearchParams();

  const handleChange = (value: string) => {
    const query = new URLSearchParams(searchParams.toString());
    if (emptyValues.includes(value)) {
      query.delete(param);
    } else {
      query.set(param, value);
    }
    if (resetPage) query.delete('page');
    const qs = query.toString();
    router.push(qs ? `?${qs}` : '?');
  };

  return (
    <select
      name={name}
      defaultValue={defaultValue}
      onChange={(event) => handleChange(event.target.value)}
      className={className}
      style={style}
      aria-label={label}
    >
      {children}
    </select>
  );
}
