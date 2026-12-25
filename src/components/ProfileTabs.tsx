import { useState } from 'react';
import type { OpenTabsState } from '@/hooks/useOpenTabs';
import type { ProfileListKey, ProfilePatch } from '@/lib/profiles/operations';
import { REQUEST_METHODS } from '@/lib/profiles/requestMethods';
import { RESOURCE_TYPES } from '@/lib/profiles/resourceTypes';
import type { Profile } from '@/lib/profiles/types';
import { getActiveCookies } from '@/lib/rules/cookies';
import { getActiveInitiators } from '@/lib/rules/initiators';
import { getActivePatterns } from '@/lib/rules/urlFilters';
import { RESPONSE_HEADER_PRESETS, applyPreset, isPresetApplied } from '@/lib/rules/presets';
import { getActiveQueryParams } from '@/lib/rules/queryParams';
import { getActiveRedirects } from '@/lib/rules/redirects';
import { getActiveSetCookies } from '@/lib/rules/setCookies';
import ChipFilter from './ChipFilter';
import CookieEditor from './CookieEditor';
import HeaderEditor from './HeaderEditor';
import HeaderPresetMenu from './HeaderPresetMenu';
import InitiatorFilterEditor from './InitiatorFilterEditor';
import QueryParamEditor from './QueryParamEditor';
import RedirectEditor from './RedirectEditor';
import SetCookieEditor from './SetCookieEditor';
import TabFilter from './TabFilter';
import TimeLimit from './TimeLimit';
import UrlFilterEditor from './UrlFilterEditor';

export interface ProfileTabsProps {
  profile: Profile;
  openTabs: OpenTabsState;
  /** Asks the browser for tab group access. Called from a click. */
  onRequestGroupAccess: () => Promise<boolean>;
  onEditList: <K extends ProfileListKey>(key: K, edit: (rows: Profile[K]) => Profile[K]) => void;
  onChange: (patch: ProfilePatch) => void;
}

/**
 * Lists with their own tab. Initiator filters live on the Filters tab, cookies
 * to set on the Cookies tab, and query parameters on the URL tab.
 */
type TabKey = Exclude<ProfileListKey, 'initiatorFilters' | 'setCookies' | 'queryParams'>;

const TABS: { key: TabKey; label: string }[] = [
  { key: 'requestHeaders', label: 'Request' },
  { key: 'responseHeaders', label: 'Response' },
  { key: 'cookies', label: 'Cookies' },
  { key: 'redirects', label: 'URL' },
  { key: 'urlFilters', label: 'Filters' },
];

function activeCount(profile: Profile, key: TabKey): number {
  if (key === 'urlFilters') {
    return (
      getActivePatterns(profile.urlFilters, 'include').length +
      getActivePatterns(profile.urlFilters, 'exclude').length +
      getActiveInitiators(profile.initiatorFilters, 'include').length +
      getActiveInitiators(profile.initiatorFilters, 'exclude').length +
      (profile.resourceTypes.length > 0 ? 1 : 0) +
      (profile.requestMethods.length > 0 ? 1 : 0) +
      (profile.tabIds !== null ? 1 : 0) +
      (profile.activeUntil !== null ? 1 : 0)
    );
  }
  if (key === 'redirects') {
    return (
      getActiveRedirects(profile.redirects).length +
      getActiveQueryParams(profile.queryParams).length
    );
  }
  if (key === 'cookies') {
    return (
      getActiveCookies(profile.cookies).length + getActiveSetCookies(profile.setCookies).length
    );
  }
  return profile[key].filter((r) => r.enabled && r.name.trim() !== '').length;
}

/** Tabbed editor for a profile's headers, cookies, URL changes, and filters. */
export default function ProfileTabs({
  profile,
  openTabs,
  onRequestGroupAccess,
  onEditList,
  onChange,
}: ProfileTabsProps) {
  const [activeKey, setActiveKey] = useState<TabKey>('requestHeaders');

  return (
    <section className="relative flex min-h-0 flex-1 flex-col">
      <div
        role="tablist"
        aria-label="Profile sections"
        className="flex gap-3 border-b border-slate-200 px-4 dark:border-slate-800"
      >
        {TABS.map((tab) => {
          const selected = tab.key === activeKey;
          const count = activeCount(profile, tab.key);
          return (
            <button
              key={tab.key}
              type="button"
              role="tab"
              id={`${tab.key}-tab`}
              aria-selected={selected}
              aria-controls={`${tab.key}-panel`}
              onClick={() => setActiveKey(tab.key)}
              className={`-mb-px border-b-2 py-2 text-xs whitespace-nowrap font-medium transition-colors focus-visible:outline-2 focus-visible:outline-sky-500 ${
                selected
                  ? 'border-sky-500 text-slate-900 dark:text-slate-100'
                  : 'border-transparent text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              {tab.label}
              {count > 0 && (
                <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id={`${activeKey}-panel`}
        aria-labelledby={`${activeKey}-tab`}
        className="min-h-0 flex-1 overflow-y-auto px-3 py-2"
      >
        {activeKey === 'urlFilters' ? (
          <div className="space-y-5">
            <UrlFilterEditor
              filters={profile.urlFilters}
              onEdit={(edit) => onEditList('urlFilters', edit)}
            />
            <InitiatorFilterEditor
              filters={profile.initiatorFilters}
              onEdit={(edit) => onEditList('initiatorFilters', edit)}
            />
            <ChipFilter
              title="Request types"
              options={RESOURCE_TYPES}
              value={profile.resourceTypes}
              onChange={(resourceTypes) => onChange({ resourceTypes })}
              allHint="Applies to every type of request. Pick types to limit it."
              someHint="Only applies to the selected types of request."
            />
            <ChipFilter
              title="Request methods"
              options={REQUEST_METHODS}
              value={profile.requestMethods}
              onChange={(requestMethods) => onChange({ requestMethods })}
              allHint="Applies to every request method. Pick methods to limit it."
              someHint="Only applies to requests with the selected methods."
            />
            <TabFilter
              tabIds={profile.tabIds}
              windowIds={profile.windowIds}
              tabGroups={profile.tabGroups}
              openTabs={openTabs}
              onRequestGroupAccess={onRequestGroupAccess}
              onChange={onChange}
            />
            <TimeLimit
              value={profile.activeUntil}
              onChange={(activeUntil) => onChange({ activeUntil })}
            />
          </div>
        ) : activeKey === 'cookies' ? (
          <div className="space-y-5">
            <CookieEditor
              cookies={profile.cookies}
              onEdit={(edit) => onEditList('cookies', edit)}
            />
            <SetCookieEditor
              cookies={profile.setCookies}
              onEdit={(edit) => onEditList('setCookies', edit)}
            />
          </div>
        ) : activeKey === 'redirects' ? (
          <div className="space-y-5">
            <RedirectEditor
              redirects={profile.redirects}
              onEdit={(edit) => onEditList('redirects', edit)}
            />
            <QueryParamEditor
              params={profile.queryParams}
              onEdit={(edit) => onEditList('queryParams', edit)}
            />
          </div>
        ) : (
          <HeaderEditor
            key={activeKey}
            rules={profile[activeKey]}
            direction={activeKey === 'requestHeaders' ? 'request' : 'response'}
            onEdit={(edit) => onEditList(activeKey, edit)}
            actions={
              activeKey === 'responseHeaders' && (
                <HeaderPresetMenu
                  presets={RESPONSE_HEADER_PRESETS}
                  isApplied={(preset) => isPresetApplied(profile.responseHeaders, preset)}
                  onApply={(preset) =>
                    onEditList('responseHeaders', (rules) => applyPreset(rules, preset))
                  }
                />
              )
            }
          />
        )}
      </div>
    </section>
  );
}
