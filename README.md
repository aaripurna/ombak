# Ombak

Tide highs and lows for a stretch of coast, as an Android app (Tauri 2 + SvelteKit).
Port of `tide_lows.rb`: Open-Meteo Marine for sea level, Open-Meteo Forecast for sunrise and sunset.

## Develop

```sh
bun install
bun run tauri android dev        # live reload on an emulator or phone
bun run check                    # type check
```

Code lives in `src/lib/`: `tides.js` (fetching and tide maths), `state.svelte.js` (settings, cached data),
`update.svelte.js` (update check), and the screens `Today`, `Week`, `Spot`.

## Web version

The app also runs as a plain web page. To serve it under a path, set `OMBAK_BASE` when building:

```sh
OMBAK_BASE=/tools/ombak bun run build    # static files in build/
```

Leave it unset for Android.

It opens without internet after the first visit (`src/service-worker.js`), and can be added to a phone's
home screen. Serve it over HTTPS, at the path with a slash at the end.

Every release also includes `ombak-web.tar.gz`, the same build with the placeholder path
`/__OMBAK_BASE__`. To host it, unpack it and replace the placeholder in all text files with your path.

## Release

Push a version tag. GitHub Actions builds a signed APK and publishes it as a release:

```sh
git tag v0.2.0
git push origin v0.2.0
```

The version comes from the tag (it overwrites `version` in `src-tauri/tauri.conf.json` during the build).
Installed apps check the latest release every few hours and show an "Update available" card; tapping
Download fetches the APK and Android asks to install it. Android never installs silently outside the Play Store.

The update check reads `api.github.com/repos/<owner>/<repo>/releases/latest` without a token, so the
repository must be **public** (or publish releases to a separate public repository).

Run the workflow by hand (Actions → Release Android → Run workflow) to get a test APK as an artifact
without publishing a release.

### Signing key (one-time setup)

Every release must be signed with the same key, or phones refuse to update over the installed app.
Add three repository secrets (Settings → Secrets and variables → Actions):

| Secret | Value |
| --- | --- |
| `ANDROID_KEY_BASE64` | `base64 -i ~/.ombak-signing/ombak-upload.jks` |
| `ANDROID_KEY_PASSWORD` | contents of `~/.ombak-signing/password.txt` |
| `ANDROID_KEY_ALIAS` | `ombak` |

Back up `~/.ombak-signing/` somewhere safe (a password manager). If the key is lost, existing installs
can't be updated; users would have to uninstall and reinstall.

Local release builds read `src-tauri/gen/android/keystore.properties` (git-ignored):

```
storeFile=/Users/you/.ombak-signing/ombak-upload.jks
password=...
keyAlias=ombak
```

## App icon

Put your artwork in `app-icon/` and list it in `app-icon/manifest.json`, then:

```sh
bun run tauri icon app-icon/manifest.json
```
