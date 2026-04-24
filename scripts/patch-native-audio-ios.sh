#!/bin/bash
# Patches @capgo/native-audio iOS Swift code to add:
# 1. Skip next/previous lock screen controls (MPRemoteCommandCenter)
# 2. setCurrentTime override for RemoteAudioAsset (streaming seek)
# 3. Now playing info update on readyToPlay (duration available immediately)
# 4. Elapsed time update on playback state change (pause shows correct time)
# 5. Internal access for showNotification, currentlyPlayingAssetId, updateNowPlayingInfo
#
# Applied via postinstall in package.json

PLUGIN_DIR="node_modules/@capgo/native-audio/ios/Sources/NativeAudioPlugin"

if [ ! -d "$PLUGIN_DIR" ]; then
  echo "iOS native-audio plugin not found, skipping iOS patches"
  exit 0
fi

PLUGIN_SWIFT="$PLUGIN_DIR/Plugin.swift"
REMOTE_SWIFT="$PLUGIN_DIR/RemoteAudioAsset.swift"

# --- Plugin.swift patches ---

# 1. Make showNotification internal (for RemoteAudioAsset access)
if grep -q "private var showNotification" "$PLUGIN_SWIFT"; then
  sed -i '' 's/private var showNotification/var showNotification/' "$PLUGIN_SWIFT"
  echo "Patched: showNotification → internal"
fi

# 2. Make currentlyPlayingAssetId internal
if grep -q "private var currentlyPlayingAssetId" "$PLUGIN_SWIFT"; then
  sed -i '' 's/private var currentlyPlayingAssetId/var currentlyPlayingAssetId/' "$PLUGIN_SWIFT"
  echo "Patched: currentlyPlayingAssetId → internal"
fi

# 3. Make updateNowPlayingInfo internal
if grep -q "private func updateNowPlayingInfo(audioId:" "$PLUGIN_SWIFT"; then
  sed -i '' 's/private func updateNowPlayingInfo(audioId:/func updateNowPlayingInfo(audioId:/' "$PLUGIN_SWIFT"
  echo "Patched: updateNowPlayingInfo → internal"
fi

# 4. Add next/previous track commands to setupRemoteCommandCenter
if ! grep -q "nextTrackCommand" "$PLUGIN_SWIFT"; then
  sed -i '' '/\/\/ Toggle play\/pause command/i\
\        // Next track command\
\        commandCenter.nextTrackCommand.isEnabled = true\
\        commandCenter.nextTrackCommand.addTarget { [weak self] _ in\
\            self?.notifyListeners("remoteCommand", data: ["command": "nextTrack"])\
\            return .success\
\        }\
\
\        // Previous track command\
\        commandCenter.previousTrackCommand.isEnabled = true\
\        commandCenter.previousTrackCommand.addTarget { [weak self] _ in\
\            self?.notifyListeners("remoteCommand", data: ["command": "previousTrack"])\
\            return .success\
\        }\
' "$PLUGIN_SWIFT"
  echo "Patched: added nextTrack/previousTrack remote commands"
fi

# 5. Fix updatePlaybackState to include elapsed time (avoid audioQueue.sync deadlock)
if ! grep -q "avoid reentrant sync deadlock" "$PLUGIN_SWIFT"; then
  cat > /tmp/patch_playback_state.py << 'PYEOF'
import sys
content = open(sys.argv[1]).read()
old = '''    private func updatePlaybackState(isPlaying: Bool) {
        DispatchQueue.main.async {
            var nowPlayingInfo = MPNowPlayingInfoCenter.default().nowPlayingInfo ?? [String: Any]()
            nowPlayingInfo[MPNowPlayingInfoPropertyPlaybackRate] = isPlaying ? 1.0 : 0.0
            MPNowPlayingInfoCenter.default().nowPlayingInfo = nowPlayingInfo
        }
    }'''
new = '''    private func updatePlaybackState(isPlaying: Bool) {
        // Read current time while we may already be on audioQueue (avoid reentrant sync deadlock)
        let elapsedTime: TimeInterval? = {
            if let assetId = currentlyPlayingAssetId,
               let asset = audioList[assetId] as? AudioAsset {
                return asset.getCurrentTime()
            }
            return nil
        }()

        DispatchQueue.main.async {
            var nowPlayingInfo = MPNowPlayingInfoCenter.default().nowPlayingInfo ?? [String: Any]()
            if let elapsed = elapsedTime {
                nowPlayingInfo[MPNowPlayingInfoPropertyElapsedPlaybackTime] = elapsed
            }
            nowPlayingInfo[MPNowPlayingInfoPropertyPlaybackRate] = isPlaying ? 1.0 : 0.0
            MPNowPlayingInfoCenter.default().nowPlayingInfo = nowPlayingInfo
        }
    }'''
if old in content:
    content = content.replace(old, new)
    open(sys.argv[1], 'w').write(content)
    print("Patched: updatePlaybackState with elapsed time (deadlock-safe)")
else:
    print("updatePlaybackState already patched or not found")
PYEOF
  python3 /tmp/patch_playback_state.py "$PLUGIN_SWIFT"
  rm -f /tmp/patch_playback_state.py
fi

# --- RemoteAudioAsset.swift patches ---

# 6. Add setCurrentTime override for streaming seek
if ! grep -q "override func setCurrentTime" "$REMOTE_SWIFT"; then
  sed -i '' '/override func getCurrentTime/i\
\    override func setCurrentTime(time: TimeInterval) {\
\        owner?.executeOnAudioQueue { [weak self] in\
\            guard let self else { return }\
\            guard !players.isEmpty \&\& playIndex < players.count else { return }\
\            let player = players[playIndex]\
\            let cmTime = CMTimeMakeWithSeconds(max(time, 0), preferredTimescale: 1000)\
\            player.seek(to: cmTime)\
\        }\
\    }\
' "$REMOTE_SWIFT"
  echo "Patched: added setCurrentTime override for RemoteAudioAsset"
fi

# 7. Update now playing info when readyToPlay (duration available)
if ! grep -q "owner.updateNowPlayingInfo" "$REMOTE_SWIFT"; then
  sed -i '' '/self.duration = item.duration.seconds/a\
\                            // Update now playing info once duration is available\
\                            if let owner = self.owner, owner.showNotification, owner.currentlyPlayingAssetId == self.assetId {\
\                                owner.updateNowPlayingInfo(audioId: self.assetId, audioAsset: self)\
\                            }
' "$REMOTE_SWIFT"
  echo "Patched: added updateNowPlayingInfo on readyToPlay"
fi

echo "native-audio iOS patches complete"
