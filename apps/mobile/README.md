# Mobile app

## Localization

The app supports English (`en`) and Dari (`fa`) and applies the selected direction immediately.
The choice is persisted with Expo Secure Store.

## Dates and calendars

Dates display using the Solar Hijri calendar in Dari and Gregorian calendar in English.
Date and time values are sent to the API as ISO 8601 timestamps. The native date picker
follows the device's system locale; displayed session dates follow the app's selected language.

## Source layout

- `src/app/` contains Expo Router routes and thin route wrappers.
- `src/features/` contains feature APIs and screen implementations.
- `src/components/` contains shared React Native UI primitives.
- `src/providers/` contains authentication and localization providers.
- `src/theme/` contains the shared visual tokens.
- `src/lib/` contains infrastructure clients and storage helpers.
