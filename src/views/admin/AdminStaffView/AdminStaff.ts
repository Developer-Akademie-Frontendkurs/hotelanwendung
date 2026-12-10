import AbstractView from '../../AbstractView';

export class AdminStaffView extends AbstractView {
    constructor() {
        super();
        this.setTitle('Mitarbeiterverwaltung – Karawanken Hof');
    }

    // eslint-disable-next-line @typescript-eslint/require-await
    async getHtml(): Promise<string> {
        return /*html*/ `
            <section class="flex flex-col gap-[14px] px-[22px] pt-[10px]">
                <h1 class="font-bold text-32">Mitarbeiterverwaltung</h1>
            </section>
        `;
    }
}
