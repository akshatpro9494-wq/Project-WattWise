import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';

export type NoticeTone = 'info' | 'success' | 'warning' | 'error';

interface InlineNoticeProps {
  tone: NoticeTone;
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

const TONE_STYLES: Record<
  NoticeTone,
  { container: string; iconColor: string; Icon: React.ComponentType<{ className?: string }> }
> = {
  info: {
    container: 'bg-[#F4F3EC] border-[#D8DED3] text-[#222925]',
    iconColor: 'text-[#193C31]',
    Icon: Info,
  },
  success: {
    container: 'bg-[#E2EBD6] border-[#648575] text-[#193C31]',
    iconColor: 'text-[#193C31]',
    Icon: CheckCircle2,
  },
  warning: {
    container: 'bg-[#FBF7EC] border-[#C9B37E] text-[#3B2F12]',
    iconColor: 'text-[#8A6116]',
    Icon: AlertTriangle,
  },
  error: {
    container: 'bg-[#FDF2F2] border-[#DFB4B4] text-[#5C1A1A]',
    iconColor: 'text-[#991B1B]',
    Icon: AlertCircle,
  },
};

export const InlineNotice: React.FC<InlineNoticeProps> = ({
  tone,
  title,
  children,
  action,
  className = '',
}) => {
  const { container, iconColor, Icon } = TONE_STYLES[tone];
  return (
    <div
      role={tone === 'error' || tone === 'warning' ? 'alert' : 'status'}
      className={`flex flex-col sm:flex-row sm:items-start justify-between gap-3 p-4 rounded-[8px] border text-sm leading-relaxed ${container} ${className}`}
    >
      <div className="flex items-start gap-3 min-w-0">
        <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} aria-hidden="true" />
        <div className="space-y-0.5 min-w-0">
          {title && <p className="font-semibold">{title}</p>}
          <div className="text-sm">{children}</div>
        </div>
      </div>
      {action && <div className="shrink-0 self-start">{action}</div>}
    </div>
  );
};

export const WorkspaceLoadingSkeleton: React.FC<{ title?: string }> = ({
  title = 'Loading workspace data…',
}) => {
  return (
    <div className="space-y-8" role="status" aria-live="polite" aria-label={title}>
      <div className="space-y-3">
        <div className="h-4 w-44 rounded bg-[#D8DED3]/70" />
        <div className="h-8 w-64 rounded bg-[#D8DED3]/70" />
        <div className="h-4 w-80 max-w-full rounded bg-[#D8DED3]/50" />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div className="bg-[#FFFFFF] border border-[#D8DED3] rounded-[10px] p-6 space-y-3">
          <div className="h-4 w-32 rounded bg-[#D8DED3]/60" />
          <div className="h-10 w-36 rounded bg-[#D8DED3]/70" />
          <div className="h-3 w-48 rounded bg-[#D8DED3]/50" />
        </div>
        <div className="bg-[#FFFFFF] border border-[#D8DED3] rounded-[10px] p-6 space-y-3">
          <div className="h-4 w-36 rounded bg-[#D8DED3]/60" />
          <div className="h-10 w-32 rounded bg-[#D8DED3]/70" />
          <div className="h-3 w-52 rounded bg-[#D8DED3]/50" />
        </div>
      </div>
      <div className="bg-[#FFFFFF] border border-[#D8DED3] rounded-[10px] p-6 space-y-4">
        <div className="h-5 w-52 rounded bg-[#D8DED3]/60" />
        <div className="h-56 w-full rounded bg-[#F4F3EC] border border-[#D8DED3]" />
      </div>
      <span className="sr-only">{title}</span>
    </div>
  );
};

interface EmptyStateCardProps {
  title: string;
  description: string;
  primaryAction?: React.ReactNode;
  secondaryAction?: React.ReactNode;
}

export const EmptyStateCard: React.FC<EmptyStateCardProps> = ({
  title,
  description,
  primaryAction,
  secondaryAction,
}) => {
  return (
    <div className="bg-[#FFFFFF] border border-[#D8DED3] rounded-[10px] p-8 sm:p-10 text-center max-w-xl mx-auto space-y-4">
      <h2 className="text-xl font-semibold text-[#193C31]">{title}</h2>
      <p className="text-sm text-[#586B60] leading-relaxed">{description}</p>
      {(primaryAction || secondaryAction) && (
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
          {primaryAction}
          {secondaryAction}
        </div>
      )}
    </div>
  );
};
