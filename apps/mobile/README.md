# Mobile app

## Development

From the repository root, install the workspace dependencies and start the API
as described in the root [README](../../README.md). Then start the mobile app:

```bash
pnpm dev:mobile
```

Scan the QR code with Expo Go. The phone and computer must be on the same
network. The app defaults to `http://localhost:3000` for the API, which works
in a simulator but not on a physical phone. For a phone, set
`EXPO_PUBLIC_API_URL` to an API address reachable from the phone, such as your
computer's LAN IP:

```bash
EXPO_PUBLIC_API_URL=http://192.168.1.10:3000 pnpm dev:mobile
```

For a network-separated device, start the tunnel instead:

```bash
pnpm --filter ./apps/mobile start:tunnel
```

## Build

The package build script exports the Android JavaScript bundle and assets; it
does not produce an installable APK:

```bash
pnpm --filter ./apps/mobile build
```

To create installable Android or iOS builds, use EAS Build. Sign in once, then
run the command from `apps/mobile`:

```bash
cd apps/mobile
pnpm dlx eas-cli@latest login
pnpm dlx eas-cli@latest build --platform android --profile preview
```

The `preview` profile produces an installable Android APK for internal
distribution. For a store build, use the `production` profile:

```bash
pnpm dlx eas-cli@latest build --platform android --profile production
pnpm dlx eas-cli@latest build --platform ios --profile production
```

Production builds require the corresponding Google Play or Apple Developer
account and signing credentials. Set `EXPO_PUBLIC_API_URL` in the EAS
environment used by the build so the installed app can reach your deployed
API. To build a development client instead, use
the `development` profile. This is useful when the app needs native modules
not included in Expo Go:

```bash
pnpm dlx eas-cli@latest build --platform android --profile development
```

## Localization

The app supports English (`en`) and Dari (`fa`) and applies the selected direction immediately.
On Android and iOS, the choice and authentication tokens are stored with Expo Secure Store.
On web, they use tab-scoped `sessionStorage` for local testing and are cleared when the tab closes.
Browser storage is not encrypted and should not be used for production authentication.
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
