import { useSyncExternalStore } from 'react';
import { OLD_HOSTS } from '../config';

export const isOldHost = () => typeof location !== 'undefined' && OLD_HOSTS.includes(location.hostname);

const noop = () => () => {};

/** True at a former address. The server render never shows the notice. */
export function useOldHost(): boolean {
  return useSyncExternalStore(noop, isOldHost, () => false);
}
