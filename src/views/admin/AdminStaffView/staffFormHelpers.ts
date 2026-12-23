/** DOM helpers shared by the create and edit dialog of the staff management. */

export type StaffFormFields<Field extends string> = {
    /** Form field `name` per input field. */
    names: Readonly<Record<Field, string>>;
    errorTexts: Readonly<Record<Field, string>>;
};

/** Marks exactly `invalidFields`, clears all others and focuses the first invalid one. */
export function showErrors<Field extends string>(
    form: HTMLFormElement,
    fields: StaffFormFields<Field>,
    invalidFields: readonly Field[],
    formMessage: string,
    overrides: Partial<Record<Field, string>> = {},
): void {
    for (const [field, name] of Object.entries(fields.names) as [Field, string][]) {
        const element = form.elements.namedItem(name);
        if (!(element instanceof HTMLElement)) continue;
        setFieldError(element, invalidFields.includes(field) ? (overrides[field] ?? fields.errorTexts[field]) : null);
    }

    const formError = form.querySelector('[data-form-error]');
    if (formError) formError.textContent = formMessage;

    form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
}

export function setFieldError(field: HTMLElement, message: string | null): void {
    const errorElement = document.getElementById(`${field.id}-error`);
    if (errorElement) errorElement.textContent = message ?? '';
    if (message === null) {
        field.removeAttribute('aria-invalid');
    } else {
        field.setAttribute('aria-invalid', 'true');
    }
}

export function setSubmitting(form: HTMLFormElement, isSubmitting: boolean, labels: { idle: string; busy: string }): void {
    const submitButton = form.querySelector<HTMLButtonElement>('button[type="submit"]');
    if (!submitButton) return;
    submitButton.disabled = isSubmitting;
    submitButton.textContent = isSubmitting ? labels.busy : labels.idle;
}
