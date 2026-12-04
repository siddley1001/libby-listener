# Libby Listener

Listen to the open Libby ebook with an installed voice. The controls appear inside Libby’s **Read From Here** mode. The extension runs in the Libby reader only and uses local speech synthesis.

![Preview of the Libby Listener dock with sample text](docs/player-preview.png)

[See the settings preview](docs/settings-preview.png). The screenshots use sample text and simulated playback.

## Set up in Chrome

1. Download and unzip `Libby-Listener-1.5.0.zip` from the [repository’s Downloads folder](downloads/Libby-Listener-1.5.0.zip), or choose **Code → Download ZIP** above.
2. Open `chrome://extensions`. Turn on **Developer mode** if it’s off, choose **Load unpacked**, and select the **Libby-Listener** folder containing `manifest.json`.
3. Reload your Libby ebook. Enter **Read From Here** mode. If the control isn’t visible, use Tab until **Read From Here** has focus, then press Enter.
4. Use the player beneath Libby’s header, above the independently scrolling book text. Playback starts at 1.3×. Change the speed in the main row, or open **Settings** for the voice, click-to-read, and word-highlighting controls. **Play** switches to **Pause** during narration. **Stop** ends playback, and the position slider jumps between paragraphs.
5. At the end of a part, select **Next Part** in Libby and press **Play** again.

The voice menu lists voices Chrome reports as local. You can add a higher-quality system voice under **System Settings → Accessibility → Read & Speak → System voice → Manage Voices**. The settings label may be **Spoken Content** on older macOS versions. Reload Libby after the voice downloads. This uses Chrome’s Web Speech interface, so the voice list depends on what Chrome exposes on your Mac.

To apply an update to an existing unpacked installation after you finish listening, click its **Reload** button in Chrome’s extension manager, then reload the Libby tab.

To uninstall, remove **Libby Listener** from `chrome://extensions`.

[Changelog](CHANGELOG.md) · Independent project, not affiliated with Libby or OverDrive.
