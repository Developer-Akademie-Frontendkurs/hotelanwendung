[← Vorheriger Commit](010_2026-12-02_personal-sieht-feine-verfuegbarkeit.md) · [↑ Branch-Übersicht](../015_2026-11-25_staff-roles.md) · [📓 Index](../000_index.md)

# feat(types): add staff members and roles types with relationships

- **Commit:** `5c02653`
- **Datum:** 2026-12-02
- **Autor:** Oliver Jung

## Worum geht es?

Das Frontend verwendet einen **typisierten** Supabase-Client: `createClient<Database>(…)`. Der Typ `Database` wird nicht von Hand geschrieben, sondern mit `pnpm db:types` aus der lokalen Datenbank generiert. Nach jeder Migration müssen die Typen neu erzeugt werden – sonst kennt TypeScript die neuen Tabellen und Funktionen nicht.

```text
 src/shared/types/database.types.ts | 40 ++++++++++++++++++++++++++++++++++++++
 1 file changed, 40 insertions(+)
```

## Die Änderungen im Detail

Datei: `src/shared/types/database.types.ts` (generiert, nicht von Hand ändern)

Die generierte Datei ist nicht schön formatiert – sie ist von ESLint und Prettier ausgenommen. Inhaltlich entspricht der neue Abschnitt für `staff_members` diesem Typ (hier lesbar formatiert):

```ts
staff_members: {
    Row: {
        created_at: string;
        email: string;
        first_name: string;
        id: string;
        is_active: boolean;
        last_name: string;
        role: string;
        updated_at: string;
    };
    Insert: {
        created_at?: string;
        email: string;
        first_name: string;
        id: string;
        is_active?: boolean;
        last_name: string;
        role: string;
        updated_at?: string;
    };
    Update: {
        created_at?: string;
        email?: string;
        // … alle Felder optional
    };
    Relationships: [
        {
            foreignKeyName: 'staff_members_role_fkey';
            columns: ['role'];
            isOneToOne: false;
            referencedRelation: 'staff_roles';
            referencedColumns: ['code'];
        },
    ];
};
```

### Drei Varianten pro Tabelle

| Variante | Wofür                   | Regel                                                                   |
| -------- | ----------------------- | ----------------------------------------------------------------------- |
| `Row`    | Ergebnis eines `select` | alle Spalten vorhanden                                                  |
| `Insert` | Daten für ein `insert`  | Spalten mit `default` (`is_active`, `created_at` …) sind optional (`?`) |
| `Update` | Daten für ein `update`  | alles optional – man ändert nur, was man mitschickt                     |

Interessant ist `email` im `Insert`-Typ: Sie ist **Pflicht**, obwohl der Trigger den Wert sowieso überschreibt. Der Generator kennt nur `not null` ohne `default` – von Triggern weiß er nichts. Deshalb schicken Seed und Fixtures `email: ''`.

### Beziehungen

Der Eintrag unter `Relationships` stammt aus dem Fremdschlüssel `role → staff_roles(code)`. Damit kann der Client verschachtelte Abfragen typsicher auflösen, z. B.:

```ts
const { data } = await supabase.from('staff_members').select('first_name, staff_roles(label)');
// TypeScript kennt über Relationships den Typ von data[].staff_roles.label
```

Der Fremdschlüssel auf `auth.users` taucht nicht auf – das Schema `auth` ist nicht Teil der generierten Typen.

### Neue Funktionen

```diff
 "current_customer_id":
+{ Args: Record<PropertyKey, never>; Returns: string
+                           },
+"current_staff_member_id":
 { Args: Record<PropertyKey, never>; Returns: string
                            },
```

```diff
+"is_admin":
+{ Args: Record<PropertyKey, never>; Returns: boolean
+                           },
```

`Args: Record<PropertyKey, never>` bedeutet „keine Argumente". Damit ist `supabase.rpc('is_admin')` jetzt typsicher aufrufbar, und der Rückgabewert ist als `boolean` bekannt.

Beachte: `current_staff_member_id` liefert laut Typ `string` – in Wahrheit kann die Funktion auch `null` zurückgeben. Das ist eine bekannte Schwäche des Generators: Rückgaben von Funktionen werden **nie als nullbar** beschrieben. Wer die Funktion im Frontend nutzt, muss das selbst berücksichtigen.

`is_staff` stand schon vorher in der Datei (als die Funktion noch `false` lieferte) – ihre Signatur hat sich nicht geändert.

## Was wurde erreicht?

Frontend und Tests kennen die neuen Tabellen und Funktionen mit korrekten Typen. `pnpm build` (das per `tsc` den Typ-Check ausführt) läuft fehlerfrei durch.

---

[📓 Index](../000_index.md) · [↑ Branch-Übersicht](../015_2026-11-25_staff-roles.md) · [Nächster Commit →](012_2026-12-02_doku-phase-11-umgesetzt.md)
