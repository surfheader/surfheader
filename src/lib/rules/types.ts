/**
 * Structural subset of the `declarativeNetRequest` rule types this extension
 * produces. Kept as plain string unions (rather than the browser typings'
 * enums) so the compiler stays a pure, browser-free module.
 */

import type { RequestMethod } from '../profiles/requestMethods';
import type { ResourceType } from '../profiles/resourceTypes';

export type { RequestMethod, ResourceType };

export type HeaderOperation = 'set' | 'append' | 'remove';

export interface ModifyHeaderInfo {
  header: string;
  operation: HeaderOperation;
  value?: string;
}

export interface QueryKeyValue {
  key: string;
  value: string;
  /** Only replace the parameter if the URL already has it. */
  replaceOnly?: boolean;
}

export interface QueryTransform {
  addOrReplaceParams?: QueryKeyValue[];
  removeParams?: string[];
}

export interface UrlTransform {
  queryTransform: QueryTransform;
}

export interface DnrRule {
  id: number;
  priority: number;
  action:
    | {
        type: 'modifyHeaders';
        requestHeaders?: ModifyHeaderInfo[];
        responseHeaders?: ModifyHeaderInfo[];
      }
    | { type: 'redirect'; redirect: { regexSubstitution: string } | { transform: UrlTransform } }
    | { type: 'allow' };
  condition: {
    resourceTypes: ResourceType[];
    /** Only requests with these methods; omitted means every method. */
    requestMethods?: RequestMethod[];
    /** Only requests made by these domains (and their subdomains). */
    initiatorDomains?: string[];
    /** Never requests made by these domains (and their subdomains). */
    excludedInitiatorDomains?: string[];
    /** Wildcard pattern matched anywhere in the URL. */
    urlFilter?: string;
    /** RE2 regular expression matched against the URL. */
    regexFilter?: string;
    /** Only requests from these tabs (session rules only). */
    tabIds?: number[];
  };
}
