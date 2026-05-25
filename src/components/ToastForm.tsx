'use client';

import { FormEvent, useTransition, useState } from 'react';
import Toast from './Toast';

export default function ToastForm({
  action,
  message = 'Uloženo',
  children,
  ...props
}: {
  action: (formData: FormData) => Promise<void>;
  message?: string;
  children: React.ReactNode;
  [key: string]: unknown;
}) {
  const [pending, startTransition] = useTransition();
  const [visible, setVisible] = useState(false);

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      await action(formData);
      setVisible(true);
      setTimeout(() => setVisible(false), 2000);
    });
  }

  return (
    <>
      <form onSubmit={handleSubmit} {...props}>
        {children}
      </form>
      {visible && <Toast message={message} />}
    </>
  );
}
