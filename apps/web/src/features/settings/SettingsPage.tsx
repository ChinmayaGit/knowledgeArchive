import { useState } from 'react';
import { Eraser, FolderTree, HardDrive, Moon, Sparkles, Sun, Trash2 } from 'lucide-react';
import { Button, Card } from '../../components/ui';
import { addDefaultCategories, eraseAllData, removeSampleData, resetToSampleData } from '../../lib/seed';
import { useUI } from '../../lib/store';
import { SyncSettings } from '../sync/SyncSettings';
import type { Knowledge } from '../../lib/useKnowledge';

export function SettingsPage({ k }: { k: Knowledge }) {
  const { theme, toggleTheme } = useUI();
  const [note, setNote] = useState('');
  const removeSamples = async () => {
    const res = await removeSampleData();
    setNote(res.resources || res.categories
      ? `Removed ${res.resources} sample item${res.resources === 1 ? '' : 's'} and ${res.categories} unused default categor${res.categories === 1 ? 'y' : 'ies'}. Everything you entered was kept.`
      : 'Nothing to remove. Everything here is yours.');
  };
  const restoreDefaults = async () => {
    const n = await addDefaultCategories();
    setNote(n ? `Added ${n} default categor${n === 1 ? 'y' : 'ies'}.` : 'All default categories are already there.');
  };
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Settings</h1>
      <Card className="divide-y divide-line">
        <div className="flex items-center justify-between gap-4 p-5">
          <div>
            <p className="text-sm font-medium">Appearance</p>
            <p className="text-xs text-muted">{theme === 'dark' ? 'Dark' : 'Light'} theme</p>
          </div>
          <Button variant="outline" size="sm" onClick={toggleTheme}>
            {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />} Switch to {theme === 'dark' ? 'light' : 'dark'}
          </Button>
        </div>
        <SyncSettings />
        <div className="flex items-center gap-3 p-5">
          <HardDrive size={18} className="text-muted" />
          <p className="text-xs text-muted">
            On this device: {k.resources.length} items, {k.categories.length} categories, {k.connections.length} connections. Everything is saved here first and works offline.
          </p>
        </div>
        <div className="flex items-center justify-between gap-4 p-5">
          <div>
            <p className="text-sm font-medium">Add default categories</p>
            <p className="text-xs text-muted">Optional starter set: Technology, Career, Finance, Personal, Lifestyle, Creative and their subcategories. Adds only the ones you don't have.</p>
          </div>
          <Button variant="outline" size="sm" onClick={restoreDefaults}>
            <FolderTree size={14} /> Add
          </Button>
        </div>
        <div className="flex items-center justify-between gap-4 p-5">
          <div>
            <p className="text-sm font-medium">Remove sample data</p>
            <p className="text-xs text-muted">Deletes the example items and the default categories you haven't used. Everything you entered stays.</p>
            {note && <p role="status" className="mt-1.5 text-xs text-accent">{note}</p>}
          </div>
          <Button variant="outline" size="sm" onClick={removeSamples}>
            <Eraser size={14} /> Remove samples
          </Button>
        </div>
        <div className="flex items-center justify-between gap-4 p-5">
          <div>
            <p className="text-sm font-medium">Load sample library</p>
            <p className="text-xs text-muted">Replaces everything on this device with example categories and items, to try things out.</p>
          </div>
          <Button variant="outline" size="sm" onClick={() => confirm('Replace all local data with the sample library? Your own entries will be erased.') && resetToSampleData().then(() => setNote(''))}>
            <Sparkles size={14} /> Load samples
          </Button>
        </div>
        <div className="flex items-center justify-between gap-4 p-5">
          <div>
            <p className="text-sm font-medium">Erase everything</p>
            <p className="text-xs text-muted">Deletes every saved item and category. This cannot be undone.</p>
          </div>
          <Button variant="danger" size="sm" onClick={() => confirm('Erase all saved items and categories? If sync is on, they are erased on your other devices too. This cannot be undone.') && eraseAllData().then(() => setNote(''))}>
            <Trash2 size={14} /> Erase
          </Button>
        </div>
      </Card>
    </div>
  );
}
