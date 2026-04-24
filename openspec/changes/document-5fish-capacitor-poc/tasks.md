## 1. Per-capability review

For each capability, read the spec alongside the relevant source. Confirm every requirement is true of the running POC; flag any that are aspirational and move them to "Deferred / Partially Implemented" in the proposal.

- [ ] 1.1 Review `5fish-capacitor-shell` spec against `.5fish/nuxt.config.ts`, `capacitor.config.ts`, `mobile-fetch-proxy.client.ts`, `deep-links.client.ts`, and the Android manifest. Verify all 10 requirements.
- [ ] 1.2 Review `5fish-offline-search` spec against `modules/gap-search/` changes and `.5fish/config/gapSearch.config.ts`. Verify all 7 requirements.
- [ ] 1.3 Review `5fish-offline-content` spec against `.5fish/scripts/bundle-thumbnails.js` and `.5fish/app/composables/useThumbUrl.ts`. Verify all 6 requirements.
- [ ] 1.4 Review `5fish-offline-downloads` spec against `.5fish/app/composables/useTrackDownload.ts`. Verify all 9 requirements; confirm Wi-Fi-only gap is accurately represented.
- [ ] 1.5 Review `5fish-audio-playback` spec against `.5fish/app/composables/useNowPlaying.ts` and the mini-player wiring in `.5fish/app/layouts/gap.vue`. Verify all 10 requirements.
- [ ] 1.6 Review `5fish-content-integrations` spec against `.5fish/app/composables/useJesusFilm.ts` and `useBible.ts`. Verify all 10 requirements, including the LUMO one.

## 2. Behavioural spot-checks against the running app

Pick one representative scenario per capability and run it on a physical device (or emulator) to confirm the spec's user-visible claims hold. These are the scenarios most likely to catch a retroactive-spec error.

- [ ] 2.1 Fresh install + airplane mode on a real Android device: home renders, regions browse, search works. (Covers offline-search REQ 1, offline-content REQ 1, capacitor-shell REQ 10.)
- [ ] 2.2 Download a program, force-kill the app, relaunch: program is still listed as downloaded and plays offline. (Covers offline-downloads REQ 3, REQ 5.)
- [ ] 2.3 Start playback, navigate to library + search + home: mini-player remains visible on every screen and controls still work. (Covers audio-playback REQ 2, REQ 10.)
- [ ] 2.4 Play a Bible chapter with timecodes (DBL edition), watch verse-sync: active verse highlights and scrolls. (Covers content-integrations REQ 7.)
- [ ] 2.5 Open a `fivefish://deeplink/LANGUAGE/{id}` URL from another app: 5fish launches directly on that language page. (Covers capacitor-shell REQ 6.)
- [ ] 2.6 Open the app, start a download, background the app immediately, wait for completion, return to foreground: download is reflected as complete without manual refresh. (Covers offline-downloads REQ 4.)

## 3. Design-doc review

- [ ] 3.1 Read `design.md` end-to-end and confirm each Decision is accurate against the current code (the previous audit found one oversell and one duplicate plugin — treat this as a second pass to catch anything else).
- [ ] 3.2 Confirm every "Deferred / Partially Implemented" entry in `proposal.md` corresponds to a real gap in the code, and that nothing that *is* a gap has been omitted from that list.
- [ ] 3.3 Confirm the Open Questions in `design.md` are still open (none have been silently resolved).

## 4. Cross-capability consistency

- [ ] 4.1 Check that no requirement contradicts another across capabilities (e.g. offline-downloads REQ 2 and audio-playback REQ 9 both describe downloaded-vs-stream playback — confirm they agree).
- [ ] 4.2 Check that terminology is consistent across specs ("datasource", "track", "chapter", "edition", "passage" should mean the same thing everywhere).

## 5. Archive

- [ ] 5.1 Run `openspec validate document-5fish-capacitor-poc` and confirm it passes.
- [ ] 5.2 Have at least one human reviewer (ideally someone who worked on the POC but is not the author of this change) read the proposal, the capability they know best, and the corresponding design decisions. Capture any disagreements.
- [ ] 5.3 Once all above tasks are checked, run `openspec archive document-5fish-capacitor-poc` to promote the capability specs from `openspec/changes/` to `openspec/specs/` as the new baseline.
