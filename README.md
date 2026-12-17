# Schlieplich 🏡

Unsere Haushalts-App (PWA) für zwei: Einkauf, To-Dos, Putzplan, bald Inventar.

## Aufbau
- **Frontend:** statische Dateien, kein Build, läuft auf GitHub Pages
- **Backend:** Supabase-Projekt `putzplan` (gleicher Login wie Schönes Schrubben)
- `?demo` an die URL hängen = Demo-Modus mit Beispieldaten im Browser

## Module
| Modul | Tabellen | Status |
|---|---|---|
| Einkauf | `shop_items`, `shop_staples`, `shop_catalog` | ✅ v1 |
| To-Dos | `todos` | ✅ v1 |
| Putzen | Schönes Schrubben (`rooms`, `tasks`, …) | verlinkt |
| Inventar | `inv_places`, `inv_items`, Bucket `inventar`, RPC `inv_search` | Datenbank fertig, UI folgt |

Alle Tabellen: Zugriff nur für Mitglieder (`is_member()`), Live-Sync über Supabase Realtime.
