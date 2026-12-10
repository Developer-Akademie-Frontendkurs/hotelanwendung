import { describe, expect, it } from 'vitest';
import { getInitials } from './initials';

describe('getInitials', () => {
    it('combines the first letters of first and last name', () => {
        expect(getInitials('Maria', 'Huber')).toBe('MH');
    });

    it('upper-cases and ignores surrounding whitespace', () => {
        expect(getInitials(' anna ', 'österreicher')).toBe('AÖ');
    });

    it('skips empty names', () => {
        expect(getInitials('', 'Huber')).toBe('H');
    });
});
