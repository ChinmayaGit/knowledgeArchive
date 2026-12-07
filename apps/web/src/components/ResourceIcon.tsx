import { FileText, FolderGit2, Globe, ImageIcon, Lightbulb, MessageSquare, Music, Paperclip, PlayCircle, Shapes, StickyNote, type LucideIcon } from 'lucide-react';
import { typeLabel } from '@knowledge-archive/shared';

const ICONS: Record<string, LucideIcon> = {
  website: Globe,
  video: PlayCircle,
  repo: FolderGit2,
  article: FileText,
  post: MessageSquare,
  note: StickyNote,
  idea: Lightbulb,
  image: ImageIcon,
  file: Paperclip,
  music: Music,
};

export { typeLabel };

/** Built-in types have their own icon; custom types share a neutral one. */
export function ResourceIcon({ type, size = 16, className }: { type: string; size?: number; className?: string }) {
  const Icon = ICONS[type] ?? Shapes;
  return <Icon size={size} className={className} strokeWidth={1.75} />;
}
