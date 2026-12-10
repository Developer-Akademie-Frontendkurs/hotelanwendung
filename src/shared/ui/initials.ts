/** First letter of first and last name, upper-cased (e.g. "Maria Huber" → "MH"). */
export function getInitials(firstName: string, lastName: string): string {
    return [firstName, lastName]
        .map((name: string): string => name.trim().charAt(0))
        .join('')
        .toLocaleUpperCase('de-AT');
}
