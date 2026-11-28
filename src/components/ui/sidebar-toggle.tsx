import { PanelLeftClose, PanelLeftOpen, PanelTopClose, PanelTopOpen } from 'lucide-react';
import { useIsPhoneViewport, useSidebarStore } from '@/app/layout';
import { useTranslation } from '@/app/language';
import { Button } from './button';

export function SidebarToggle({ phoneTopIcons = false }: { phoneTopIcons?: boolean }) {
  const t = useTranslation();
  const visible = useSidebarStore((state) => state.visible);
  const toggle = useSidebarStore((state) => state.toggle);
  const isPhoneViewport = useIsPhoneViewport();
  const useTopIcons = phoneTopIcons && isPhoneViewport;
  const label = visible ? t('Hide sidebar') : t('Show sidebar');
  const Icon = useTopIcons
    ? visible
      ? PanelTopClose
      : PanelTopOpen
    : visible
      ? PanelLeftClose
      : PanelLeftOpen;
  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={label}
      title={label}
      aria-controls="app-sidebar"
      aria-expanded={visible}
      onClick={toggle}
    >
      <Icon size={18} aria-hidden="true" />
    </Button>
  );
}
