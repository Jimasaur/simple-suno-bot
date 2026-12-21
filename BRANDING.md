# JT 16 in simple-suno-bot

The operator needs to check activity, change the prompt or voice and see the latest tracks without scrolling past seasonal artwork. Saving a setting and clearing logs should be easy to distinguish.

## What changed

Replaced the holiday layout with a compact night view. The connected J and short title identify the tool. **Save settings**, **Refresh logs**, **Clear logs** and **Reset metrics** are visible. The destructive controls retain confirmation prompts. Empty lists explain what is missing. When settings cannot be loaded, the page offers a retry before editing.

## Keep it consistent

Keep [the admin page](clean_export/public/index.html) and [its styles](clean_export/public/admin.css) with [the local kit](clean_export/public/jt16/components/jt16.css). Keep track titles, URLs and log lines escaped. The admin API, polling interval, Discord handling and playback stay unchanged.

Use the JT 16 1.1 stylesheet and local webfonts. Keep both IBM Plex license files with the fonts. Use JT Circuit for short labels, Plex Sans for legible reading and Plex Mono for IDs and time. Start at 28 px for desktop controls, 24 px for row actions and 36 px for touch. Let long labels wrap and keep focus visible.

## Check the main task

Use test data for the admin endpoints. Change the voice and prompt, save once, refresh logs and cancel a clear operation. Check long titles, empty lists and a failed save. Check keyboard access, 320 × 568 and laptop width.
