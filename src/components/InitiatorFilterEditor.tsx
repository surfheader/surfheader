import { useState } from 'react';
import { createUrlFilter } from '@/lib/profiles/factories';
import { addRow, removeRow, updateRow } from '@/lib/profiles/rows';
import type { UrlFilter, UrlFilterType } from '@/lib/profiles/types';
import { isValidInitiatorDomain } from '@/lib/rules/initiators';
import PatternFilterSection from './PatternFilterSection';

export interface InitiatorFilterEditorProps {
  filters: UrlFilter[];
  onEdit: (edit: (filters: UrlFilter[]) => UrlFilter[]) => void;
}

const INVALID_MESSAGE =
  'Not a domain (no scheme, port, or path, e.g. app.example.com): filter is ignored';

/** Limits a profile to requests made by certain sites, or skips requests from them. */
export default function InitiatorFilterEditor({ filters, onEdit }: InitiatorFilterEditorProps) {
  const [focusFilterId, setFocusFilterId] = useState<string | null>(null);

  const add = (type: UrlFilterType) => {
    const filter = createUrlFilter(type);
    onEdit((list) => addRow(list, filter));
    setFocusFilterId(filter.id);
  };
  const change = (id: string, patch: Partial<UrlFilter>) =>
    onEdit((list) => updateRow(list, id, patch));
  const remove = (id: string) => onEdit((list) => removeRow(list, id));

  const shared = {
    inputLabel: 'Site domain',
    placeholder: 'app.example.com',
    isValid: isValidInitiatorDomain,
    invalidMessage: INVALID_MESSAGE,
    focusFilterId,
    onChange: change,
    onRemove: remove,
  };

  return (
    <div className="space-y-5">
      <PatternFilterSection
        {...shared}
        title="Only requests from"
        description="Limit the profile to requests that pages on these sites make, including their subdomains. With none, requests from any site match. Pages you open yourself don't come from a site, so they never match."
        kindLabel="site"
        addLabel="+ Add site"
        filters={filters.filter((f) => f.type === 'include')}
        onAdd={() => add('include')}
      />
      <PatternFilterSection
        {...shared}
        title="Never requests from"
        description="Skip requests that pages on these sites make, including their subdomains. Other profiles still apply to them."
        kindLabel="excluded site"
        addLabel="+ Add excluded site"
        filters={filters.filter((f) => f.type === 'exclude')}
        onAdd={() => add('exclude')}
      />
    </div>
  );
}
