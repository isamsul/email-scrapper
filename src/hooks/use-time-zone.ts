'use client';

import { useSyncExternalStore } from 'react';

const never = () => () => undefined;
const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** The browser's time zone (`Asia/Dhaka`); empty on the server and during hydration. */
export const useTimeZone = (): string => useSyncExternalStore(never, zone, () => '');
