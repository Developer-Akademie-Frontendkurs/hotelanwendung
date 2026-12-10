/**
 * Lets views navigate without a reference to the router: the router listens for this event.
 */

export const NAVIGATE_EVENT = 'app:navigate';

export function navigate(path: string): void {
    window.dispatchEvent(new CustomEvent<string>(NAVIGATE_EVENT, { detail: path }));
}
