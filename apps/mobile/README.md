# Mobile app

## Localization

The app supports English (`en`) and Dari (`fa`) and applies the selected direction immediately.
The choice is persisted with Expo Secure Store.

## Date and calendar assumptions

No date or calendar UI is implemented yet. Before adding date-specific screens, product
requirements must decide whether to use the Gregorian or Solar Hijri calendar and whether
dates should be sent to the API as ISO 8601 values or localized display strings. Date UI must
not be added using locale or device-calendar assumptions alone.

## Source layout

- `src/app/` contains Expo Router routes and thin route wrappers.
- `src/features/` contains feature APIs and screen implementations.
- `src/components/` contains shared React Native UI primitives.
- `src/providers/` contains authentication and localization providers.
- `src/theme/` contains the shared visual tokens.
- `src/lib/` contains infrastructure clients and storage helpers.
