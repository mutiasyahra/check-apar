'use client';

import { ChecklistItem } from './ChecklistItem';
import { CHECKLIST_ITEMS } from '@/lib/constants';

interface ChecklistProps {
  answers: Record<string, string>;
  onChange: (id: string, value: string) => void;
}

export function Checklist({ answers, onChange }: ChecklistProps) {
  return (
    <div className="space-y-3">
      {CHECKLIST_ITEMS.map((item, index) => (
        <ChecklistItem
          key={item.id}
          item={item}
          index={index + 1}
          value={answers[item.id] || ''}
          onChange={(value) => onChange(item.id, value)}
        />
      ))}
    </div>
  );
}

export { CHECKLIST_ITEMS };
