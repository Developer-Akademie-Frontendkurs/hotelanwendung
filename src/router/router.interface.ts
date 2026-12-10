import { HeaderConfig } from '../views/LayoutViews/header.types';

export type Params = Record<string, string>;

export type ViewInstance = {
    setTitle: (title: string) => void;
    onInit: () => Promise<void>;
    getHtml: () => Promise<string>;
    afterRender: () => Promise<void>;
    destroy: () => void;
};

/**
 * - `title` is shown in the admin header.
 * - `layout: 'blank'` renders the view without header/navigation (e.g. the login page).
 * - `requiresStaff` redirects to `/admin/login` unless a staff member is signed in.
 * - `requiresAdmin` additionally redirects non-admins to the dashboard.
 */
type RouteOptions = {
    header?: HeaderConfig;
    title?: string;
    layout?: 'blank';
    requiresStaff?: boolean;
    requiresAdmin?: boolean;
};

export type StaticRoute = RouteOptions & {
    path: string;
    kind: 'static';
    view: new () => ViewInstance;
};

export type DynamicRoute = RouteOptions & {
    path: string;
    kind: 'dynamic';
    view: new (params: Params) => ViewInstance;
};

/** Forwards to `to` without adding a history entry. */
export type RedirectRoute = {
    path: string;
    kind: 'redirect';
    to: string;
};

export type ViewRoute = StaticRoute | DynamicRoute;

export type Route = ViewRoute | RedirectRoute;

export interface Match {
    route: Route;
    result: RegExpMatchArray | null;
}
