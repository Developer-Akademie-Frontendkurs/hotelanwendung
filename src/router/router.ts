import { Match, Params, Route, ViewInstance, ViewRoute } from './router.interface';
import { AdminLayout } from '../views/LayoutViews/AdminLayout';
import { MainLayout } from '../views/LayoutViews/MainLayout';
import { homeHeader, MainHeader } from '../views/LayoutViews/MainHeader';
import { isAdminSignedIn, isStaffSignedIn } from '../shared/services/auth.service';
import { NAVIGATE_EVENT } from './navigation';

const LOGIN_PATH = '/admin/login';
const DASHBOARD_PATH = '/admin/dashboard';

export class Router {
    private readonly routes: Route[];
    private readonly layoutWrapper: HTMLElement | null;
    private currentLayout: ViewInstance | null = null;
    private currentView: ViewInstance | null = null;

    constructor(routes: Route[], layoutWrapper: HTMLElement | null) {
        this.routes = routes;
        this.layoutWrapper = layoutWrapper;
    }

    async init(): Promise<void> {
        window.addEventListener('popstate', (): void => {
            void this.render();
        });
        document.addEventListener('click', (event: MouseEvent): void => {
            void this.handleLinkClick(event);
        });
        window.addEventListener(NAVIGATE_EVENT, (event: Event): void => {
            if (event instanceof CustomEvent && typeof event.detail === 'string') {
                void this.navigateTo(event.detail);
            }
        });

        await this.render();
    }

    private pathToRegex: (path: string) => RegExp = (path: string): RegExp => new RegExp('^' + path.replace(/\//g, '\\/').replace(/:\w+/g, '([^/]+)') + '$');

    getParams: (match: Match) => Params = (match: Match): Params => {
        const values: string[] = match.result?.slice(1) || [];
        const keys: string[] = Array.from(match.route.path.matchAll(/:(\w+)/g)).map((result: RegExpMatchArray) => result[1] || '');

        console.log(
            'match Array: ',
            Array.from(match.route.path.matchAll(/:(\w+)/g)).map((result: RegExpMatchArray) => result[1]),
        );

        return Object.fromEntries(
            keys.map((key: string, i: number): [string, string] => {
                return [key, values[i] || ''];
            }),
        );
    };

    async navigateTo(path: string): Promise<void> {
        if (window.location.pathname === path) return;
        history.pushState(null, '', path);
        await this.render();
        // A new page starts at the top; back/forward (popstate) keeps the browser's position.
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    }

    async render(): Promise<void> {
        const locationPath: string = window.location.pathname;

        // Erst umleiten, dann rendern: `navigateTo` rendert selbst – ginge es danach hier
        // weiter, entstünde dieselbe Seite ein zweites Mal, und die erste View bliebe ohne
        // `destroy()` am Leben.
        if (locationPath.length > 1 && locationPath.endsWith('/')) {
            const correctedLocationPath = locationPath.slice(0, -1);
            console.log('corrected path: ', correctedLocationPath);
            await this.navigateTo(correctedLocationPath);
            return;
        }

        const potentialMatches: Match[] = this.getPotentialMatches(locationPath);
        let match: Match | undefined = potentialMatches.find((match: Match): boolean => match.result !== null);

        if (!match) {
            const fallbackRoute: Route | undefined = this.routes[0];
            if (!fallbackRoute) {
                throw new Error('Fehler beim Laden!');
            }
            match = {
                route: fallbackRoute,
                result: [locationPath],
            };
        }

        const route: Route = match.route;
        if (route.kind === 'redirect') {
            await this.redirectTo(route.to);
            return;
        }

        if ((route.requiresStaff || route.requiresAdmin) && !(await this.checkAccess(isStaffSignedIn))) {
            await this.redirectTo(LOGIN_PATH);
            return;
        }

        if (route.requiresAdmin && !(await this.checkAccess(isAdminSignedIn))) {
            await this.redirectTo(DASHBOARD_PATH);
            return;
        }

        this.teardown();
        await this.getBaseLayout(locationPath, route);

        const contentContainer: HTMLElement | null = document.getElementById('content');
        if (!contentContainer) {
            throw new Error('Fehler beim Laden der Seite');
        }

        const view: ViewInstance = route.kind === 'dynamic' ? new route.view(this.getParams(match)) : new route.view();
        // Schon vor `onInit` merken: Navigiert der Gast weiter, während die View noch lädt,
        // muss auch sie abgeräumt werden.
        this.currentView = view;
        await view.onInit();
        contentContainer.innerHTML = await view.getHtml();
        await view.afterRender();
    }

    private async getBaseLayout(locationPath: string, route: ViewRoute): Promise<void> {
        if (!this.layoutWrapper) {
            throw new Error('Fehler beim Laden der Seite');
        }

        if (route.layout === 'blank') {
            this.layoutWrapper.innerHTML = /*html*/ `<div id="content"></div>`;
        } else if (locationPath.startsWith('/admin')) {
            const layout: AdminLayout = new AdminLayout(locationPath, route.title ?? '');
            this.layoutWrapper.innerHTML = await layout.getHtml();
            this.currentLayout = layout;
            await layout.afterRender();
        } else {
            const header: MainHeader = new MainHeader(route.header ?? homeHeader);
            const headerHtml: string = await header.getHtml();
            this.layoutWrapper.innerHTML = await new MainLayout(headerHtml).getHtml();
            this.currentLayout = header;
            await header.afterRender();
        }
    }

    /** Replaces the current history entry, so "back" doesn't lead into the redirect again. */
    private async redirectTo(path: string): Promise<void> {
        history.replaceState(null, '', path);
        await this.render();
    }

    private async checkAccess(check: () => Promise<boolean>): Promise<boolean> {
        try {
            return await check();
        } catch (error: unknown) {
            console.error(error);
            return false;
        }
    }

    /**
     * Räumt Header/Layout und View der bisherigen Seite ab, bevor die neue entsteht.
     *
     * Erst der Header, dann die View: Setzt die View dabei Zustand zurück (BookingView),
     * erreicht die Benachrichtigung so keinen Header mehr, der gleich ersetzt wird.
     */
    private teardown(): void {
        this.currentLayout?.destroy();
        this.currentLayout = null;
        this.currentView?.destroy();
        this.currentView = null;
    }

    private getPotentialMatches(locationPath: string): Match[] {
        return this.routes.map((route: Route): Match => {
            return {
                route,
                result: locationPath.match(this.pathToRegex(route.path)),
            };
        });
    }

    private async handleLinkClick(event: MouseEvent): Promise<void> {
        if (!(event.target instanceof Element)) return;
        // `closest` statt `matches`: Ein Klick auf ein Kind des Links (z. B. das Logo-`<img>`)
        // soll ebenfalls über den Router laufen statt die Seite neu zu laden.
        const link = event.target.closest('a[data-link]');
        if (!(link instanceof HTMLAnchorElement)) return;

        event.preventDefault();
        await this.navigateTo(link.href);
    }
}
