import AbstractView from '../../AbstractView';
import logo from '../../../assets/img/logo.svg';
import mainHeaderBg from '../../../assets/img/main-header-bg.jpg';
import { isStaffSignedIn, signInStaff, type SignInRejection, type SignInResult } from '../../../shared/services/auth.service';
import { navigate } from '../../../router/navigation';

const DASHBOARD_PATH = '/admin/dashboard';

const REJECTION_MESSAGES: Record<SignInRejection, string> = {
    'invalid-credentials': 'E-Mail oder Passwort ist falsch.',
    'not-staff': 'Dieses Konto hat keinen Zugang zum Verwaltungsbereich.',
};

const FIELD_CLASSES =
    'w-full min-w-0 rounded-[0.3125rem] border-[0.5px] border-purple-haze bg-purple-haze-light/45 p-2 font-antic-didone text-18 456:text-20 leading-tight text-purple-haze-dark placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-purple-haze/40';

export class AdminLoginView extends AbstractView {
    private isDestroyed = false;

    constructor() {
        super();
        this.setTitle('Anmelden – Karawanken Hof');
    }

    // eslint-disable-next-line @typescript-eslint/require-await
    async getHtml(): Promise<string> {
        return /*html*/ `
            <main class="min-h-screen flex items-center justify-center px-4 py-12 bg-cover bg-center" style="background-image: url('${mainHeaderBg}')">
                <section class="w-full max-w-110 flex flex-col items-center gap-y-8 rounded-2xl bg-eggshell/90 backdrop-blur-sm shadow-pic px-6 456:px-10 py-10">
                    <a href="/" data-link><img src="${logo}" alt="Karawanken Hof Logo" class="h-16 w-auto"></a>

                    <div class="flex flex-col items-center gap-y-2 text-center">
                        <h1 class="font-playfair-display font-semibold text-28 576:text-32 text-purple-haze">Anmelden</h1>
                        <p class="font-antic-didone text-18 text-purple-haze-dark">Verwaltungsbereich für Mitarbeitende</p>
                    </div>

                    <form id="login-form" class="w-full flex flex-col gap-y-5" novalidate>
                        <div class="flex flex-col gap-y-1">
                            <label for="login-email" class="font-playfair-display font-medium text-16 leading-tight text-purple-haze">E-Mail</label>
                            <input id="login-email" name="email" type="email" autocomplete="username" required placeholder="name@karawanken-hof.at" class="${FIELD_CLASSES}">
                        </div>
                        <div class="flex flex-col gap-y-1">
                            <label for="login-password" class="font-playfair-display font-medium text-16 leading-tight text-purple-haze">Passwort</label>
                            <input id="login-password" name="password" type="password" autocomplete="current-password" required class="${FIELD_CLASSES}">
                        </div>

                        <p id="login-error" role="alert" class="min-h-6 font-lato text-16 text-red-700"></p>

                        <button
                            id="login-submit"
                            type="submit"
                            class="bg-purple-haze py-2 px-3 rounded-2xl font-lato text-white text-20 font-semibold opacity-85 hover:opacity-100 disabled:opacity-50 disabled:cursor-wait"
                        >
                            Anmelden
                        </button>
                    </form>

                    <a href="/" data-link class="font-lato text-16 text-purple-haze hover:underline">Zurück zur Startseite</a>
                </section>
            </main>
        `;
    }

    async afterRender(): Promise<void> {
        document.getElementById('login-form')?.addEventListener('submit', (event: SubmitEvent): void => {
            event.preventDefault();
            void this.handleSubmit();
        });

        // Already signed in: skip the form.
        if ((await isStaffSignedIn().catch((): boolean => false)) && !this.isDestroyed) {
            navigate(DASHBOARD_PATH);
        }
    }

    destroy(): void {
        this.isDestroyed = true;
    }

    private async handleSubmit(): Promise<void> {
        const form = document.getElementById('login-form');
        const submitButton = document.getElementById('login-submit');
        if (!(form instanceof HTMLFormElement) || !(submitButton instanceof HTMLButtonElement)) return;

        const email = form.elements.namedItem('email');
        const password = form.elements.namedItem('password');
        if (!(email instanceof HTMLInputElement) || !(password instanceof HTMLInputElement)) return;

        await this.signIn(email.value.trim(), password.value, submitButton);
    }

    private async signIn(email: string, password: string, submitButton: HTMLButtonElement): Promise<void> {
        if (!email || !password) {
            this.showError('Bitte E-Mail und Passwort eingeben.');
            return;
        }

        this.showError('');
        submitButton.disabled = true;

        let result: SignInResult;
        try {
            result = await signInStaff(email, password);
        } catch (error: unknown) {
            console.error(error);
            if (!this.isDestroyed) {
                submitButton.disabled = false;
                this.showError('Anmeldung gerade nicht möglich. Bitte später erneut versuchen.');
            }
            return;
        }

        if (this.isDestroyed) return;

        if (result.ok) {
            navigate(DASHBOARD_PATH);
            return;
        }

        submitButton.disabled = false;
        this.showError(REJECTION_MESSAGES[result.reason]);
    }

    private showError(message: string): void {
        const errorElement = document.getElementById('login-error');
        if (errorElement) errorElement.textContent = message;
    }
}
