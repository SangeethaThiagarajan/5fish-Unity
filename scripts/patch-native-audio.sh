#!/bin/bash
# Patches @capacitor-community/native-audio to support HTTP/HTTPS streaming URLs
# Applied via postinstall in package.json

AUDIO_DIR="node_modules/@capacitor-community/native-audio/android/src/main/java/com/getcapacitor/community/audio"

if [ ! -d "$AUDIO_DIR" ]; then
  exit 0
fi

# Patch AudioDispatcher.java - add URL constructor
if ! grep -q "public AudioDispatcher(String url" "$AUDIO_DIR/AudioDispatcher.java"; then
  sed -i '/mediaPlayer.prepare();$/,/^    }$/{
    /^    }$/a\
\
    public AudioDispatcher(String url, float volume) throws Exception {\
        mediaState = INVALID;\
        mediaPlayer = new MediaPlayer();\
        mediaPlayer.setOnCompletionListener(this);\
        mediaPlayer.setOnPreparedListener(this);\
        mediaPlayer.setDataSource(url);\
        mediaPlayer.setOnSeekCompleteListener(this);\
        mediaPlayer.setAudioAttributes(\
            new AudioAttributes.Builder()\
                .setUsage(AudioAttributes.USAGE_MEDIA)\
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)\
                .build()\
        );\
        mediaPlayer.setVolume(volume, volume);\
        mediaPlayer.prepareAsync();\
        mediaState = PENDING_PLAY;\
    }
  }' "$AUDIO_DIR/AudioDispatcher.java"
  echo "Patched AudioDispatcher.java"
fi

# Patch AudioAsset.java - add URL constructor
if ! grep -q "AudioAsset(NativeAudio owner, String assetId, String url" "$AUDIO_DIR/AudioAsset.java"; then
  sed -i '/if (audioChannelNum == 1) audioDispatcher.setOwner(this);$/,/^    }$/{
    /^    }$/a\
\
    AudioAsset(NativeAudio owner, String assetId, String url, float volume)\
        throws Exception {\
        audioList = new ArrayList<>();\
        this.owner = owner;\
        this.assetId = assetId;\
        AudioDispatcher audioDispatcher = new AudioDispatcher(url, volume);\
        audioList.add(audioDispatcher);\
        audioDispatcher.setOwner(this);\
    }
  }' "$AUDIO_DIR/AudioAsset.java"
  echo "Patched AudioAsset.java"
fi

# Patch NativeAudio.java - detect HTTP URLs and use URL constructor
if ! grep -q "fullPath.startsWith(\"http" "$AUDIO_DIR/NativeAudio.java"; then
  sed -i 's|String fullPath = assetPath;.*|String fullPath = assetPath;\
\
                AudioAsset asset;\
                if (fullPath.startsWith("http://") || fullPath.startsWith("https://")) {\
                    asset = new AudioAsset(this, audioId, fullPath, (float) volume);\
                    audioAssetList.put(audioId, asset);\
                    JSObject httpStatus = new JSObject();\
                    httpStatus.put("STATUS", "OK");\
                    call.resolve(httpStatus);\
                    return;\
                }|' "$AUDIO_DIR/NativeAudio.java"
  echo "Patched NativeAudio.java"
fi

echo "native-audio HTTP streaming patch complete"
