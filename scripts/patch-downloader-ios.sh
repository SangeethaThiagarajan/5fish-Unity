#!/bin/bash
# Patches @capgo/capacitor-downloader iOS Swift code to:
# 1. Store and use the destination path (instead of hardcoded Documents/<id>)
# 2. Report progress as 0-100 percentage (not 0-1 fraction)
# 3. Create parent directories and handle existing files on completion
# 4. Call AppDelegate background completion handler
#
# Applied via postinstall in package.json

PLUGIN_SWIFT="node_modules/@capgo/capacitor-downloader/ios/Sources/CapacitorDownloaderPlugin/CapacitorDownloaderPlugin.swift"

if [ ! -f "$PLUGIN_SWIFT" ]; then
  echo "capacitor-downloader iOS plugin not found, skipping patches"
  exit 0
fi

# 1. Add destinations dictionary and UIKit import
if ! grep -q "private var destinations" "$PLUGIN_SWIFT"; then
  sed -i '' 's/private var tasks: \[String: URLSessionDownloadTask\] = \[:\]/private var tasks: [String: URLSessionDownloadTask] = [:]\
    private var destinations: [String: String] = [:]/' "$PLUGIN_SWIFT"
  echo "Patched: added destinations dictionary"
fi

if ! grep -q "import UIKit" "$PLUGIN_SWIFT"; then
  sed -i '' '1s/^/import UIKit\n/' "$PLUGIN_SWIFT"
  echo "Patched: added UIKit import"
fi

# 2. Store destination in download() method
if ! grep -q 'destinations\[id\] = destination' "$PLUGIN_SWIFT"; then
  sed -i '' '/let task = session.downloadTask(with: request)/i\
\        destinations[id] = destination\
' "$PLUGIN_SWIFT"
  echo "Patched: store destination path on download"
fi

# 3. Clean up destinations on stop
if ! grep -q 'destinations.removeValue' "$PLUGIN_SWIFT"; then
  sed -i '' '/tasks.removeValue(forKey: id)/a\
\        destinations.removeValue(forKey: id)
' "$PLUGIN_SWIFT"
  echo "Patched: clean up destinations on stop/complete"
fi

# 4. Replace didFinishDownloadingTo to use stored destination
cat > /tmp/patch_downloader_finish.py << 'PYEOF'
import sys, re
content = open(sys.argv[1]).read()

old_pattern = r'''    public func urlSession\(_ session: URLSession, downloadTask: URLSessionDownloadTask, didFinishDownloadingTo location: URL\) \{
        guard let id = tasks\.first\(where: \{ \$0\.value == downloadTask \}\)\?\.key,
              let destinationURL = FileManager\.default\.urls\(for: \.documentDirectory, in: \.userDomainMask\)\.first\?\.appendingPathComponent\(id\) else \{
            return
        \}

        do \{
            try FileManager\.default\.moveItem\(at: location, to: destinationURL\)
            notifyListeners\("downloadCompleted", data: \["id": id\]\)
        \} catch \{
            notifyListeners\("downloadFailed", data: \["id": id, "error": error\.localizedDescription\]\)
        \}
    \}'''

new_text = '''    public func urlSession(_ session: URLSession, downloadTask: URLSessionDownloadTask, didFinishDownloadingTo location: URL) {
        guard let id = tasks.first(where: { $0.value == downloadTask })?.key else {
            return
        }

        let destinationURL: URL
        if let dest = destinations[id] {
            destinationURL = URL(fileURLWithPath: dest)
        } else {
            guard let fallback = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first?.appendingPathComponent(id) else {
                notifyListeners("downloadFailed", data: ["id": id, "error": "No destination path"])
                return
            }
            destinationURL = fallback
        }

        do {
            let parentDir = destinationURL.deletingLastPathComponent()
            try FileManager.default.createDirectory(at: parentDir, withIntermediateDirectories: true)
            if FileManager.default.fileExists(atPath: destinationURL.path) {
                try FileManager.default.removeItem(at: destinationURL)
            }
            try FileManager.default.moveItem(at: location, to: destinationURL)
            destinations.removeValue(forKey: id)
            notifyListeners("downloadCompleted", data: ["id": id])
        } catch {
            destinations.removeValue(forKey: id)
            notifyListeners("downloadFailed", data: ["id": id, "error": error.localizedDescription])
        }
    }'''

if re.search(old_pattern, content):
    content = re.sub(old_pattern, new_text, content)
    open(sys.argv[1], 'w').write(content)
    print("Patched: didFinishDownloadingTo uses stored destination")
else:
    # Check if already patched
    if 'destinations[id]' in content and 'deletingLastPathComponent' in content:
        print("didFinishDownloadingTo already patched")
    else:
        print("WARNING: Could not find didFinishDownloadingTo to patch")
PYEOF
python3 /tmp/patch_downloader_finish.py "$PLUGIN_SWIFT"
rm -f /tmp/patch_downloader_finish.py

# 5. Fix progress to report 0-100 instead of 0-1
if grep -q 'let progress = Float(totalBytesWritten) / Float(totalBytesExpectedToWrite)$' "$PLUGIN_SWIFT"; then
  sed -i '' 's|let progress = Float(totalBytesWritten) / Float(totalBytesExpectedToWrite)$|let progress = Float(totalBytesWritten) / Float(totalBytesExpectedToWrite) * 100.0|' "$PLUGIN_SWIFT"
  echo "Patched: progress reports 0-100 percentage"
elif grep -q '100.0' "$PLUGIN_SWIFT"; then
  echo "Progress already reports 0-100"
fi

# 6. Add urlSessionDidFinishEvents for background completion handler
if ! grep -q "urlSessionDidFinishEvents" "$PLUGIN_SWIFT"; then
  sed -i '' '/getPluginVersion/i\
\    public func urlSessionDidFinishEvents(forBackgroundURLSession session: URLSession) {\
\        DispatchQueue.main.async {\
\            if let appDelegate = UIApplication.shared.delegate as? AppDelegate {\
\                appDelegate.backgroundCompletionHandler?()\
\                appDelegate.backgroundCompletionHandler = nil\
\            }\
\        }\
\    }\
' "$PLUGIN_SWIFT"
  echo "Patched: added urlSessionDidFinishEvents background handler"
fi

echo "capacitor-downloader iOS patches complete"
