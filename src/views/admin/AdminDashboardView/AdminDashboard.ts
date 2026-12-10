import AbstractView from '../../AbstractView';

export class AdminDashboardView extends AbstractView {
    constructor() {
        super();
        this.setTitle('Dashboard – Karawanken Hof');
    }

    // eslint-disable-next-line @typescript-eslint/require-await
    async getHtml(): Promise<string> {
        return /*html*/ `
            <section class="flex flex-col gap-[14px] px-[22px] pt-[10px]">
                <h1 class="font-bold text-32">Dashboard</h1>
                <p class="text-20 leading-[1.04]">Willkommen zurück. Favoritisiere Funktionen um sie Deinem Dashboard hinzuzufügen.</p>
            </section>
        `;
    }
}
