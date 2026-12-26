import React, { useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { Button, Card, Textarea } from './Primitives';
import { ROLES } from '@/domain/permissions';

export function CommentsPanel({ recordType, recordId }: { recordType: string; recordId: string }) {
  const comments = useAppStore((s) =>
    s.db.comments.filter((c) => c.recordType === recordType && c.recordId === recordId)
  );
  const addComment = useAppStore((s) => s.addComment);
  const [text, setText] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    const res = addComment(recordType, recordId, text);
    if (res.ok) setText('');
  };

  return (
    <Card className="p-4">
      <div className="flex items-center gap-2 mb-3">
        <MessageSquare className="w-4 h-4 text-[var(--olive)]" />
        <h3 className="text-sm font-semibold font-sans text-[var(--text)]">Notes & Comments ({comments.length})</h3>
      </div>
      <form onSubmit={handleSubmit} className="space-y-2 mb-4 no-print">
        <Textarea
          rows={2}
          placeholder="Add an internal observation or review note..."
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <div className="flex justify-end">
          <Button type="submit" size="sm" variant="secondary" disabled={!text.trim()}>
            <Send className="w-3.5 h-3.5" />
            Post Note
          </Button>
        </div>
      </form>
      <div className="space-y-2.5 max-h-60 overflow-y-auto">
        {comments.length === 0 ? (
          <p className="text-xs text-[var(--text-muted)]">No notes recorded yet.</p>
        ) : (
          comments.map((c) => (
            <div key={c.id} className="p-2.5 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border)]">
              <div className="flex items-center justify-between gap-2 text-[11px] mb-1">
                <span className="font-medium text-[var(--text)]">
                  {c.author} <span className="text-[var(--text-muted)]">· {ROLES[c.role]?.label ?? c.role}</span>
                </span>
                <span className="text-[var(--text-muted)]">{new Date(c.createdAt).toLocaleString('en-IN')}</span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] whitespace-pre-wrap">{c.text}</p>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
