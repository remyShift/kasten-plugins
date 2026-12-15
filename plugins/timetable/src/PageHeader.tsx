import type { ReactNode } from 'react';
import { usePlugin } from './context';

export function PageHeader({ children }: { children?: ReactNode }) {
  const { kasten } = usePlugin();
  return (
    <header className="flex flex-wrap items-center gap-3">
      <h1 className="mr-auto font-grotesk text-32 leading-none font-bold tracking-tighter wrap-anywhere">
        {kasten.init.settings.tabLabel}
      </h1>
      {children}
    </header>
  );
}
