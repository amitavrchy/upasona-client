import { ShellFrame } from '@/components/shell-frame';

export default function AppLayout({ children }: LayoutProps<'/'>) {
  return <ShellFrame>{children}</ShellFrame>;
}
