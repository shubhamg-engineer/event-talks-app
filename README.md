# event-talks-app

A premium, interactive web dashboard built with **Python Flask** and **Vanilla HTML/JS/CSS** to fetch, segment, filter, and tweet the latest Google Cloud **BigQuery Release Notes**.

## Features

- **Segmented Updates**: Parses the Atom RSS feed and splits compound daily entries into individual, category-categorized cards.
- **Modern Glassmorphic UI**: Beautiful slate dark theme with glow badges, interactive card hover animations, and custom scrollbars.
- **Skeletons Loading Screen**: Ghost card structures animate while data is being fetched or synced.
- **Snappy Client-Side Filters**: Instant local search matching keywords, categories, or dates, combined with filter tags for Features, Announcements, Issues, Breaking Changes, and general updates.
- **Interactive Tweet Composer**: Open a modular dialog to preview, edit, and post updates to X (Twitter) within the 280-character limit.

## Getting Started

1. Install dependencies:
   ```bash
   pip install flask requests
   ```

2. Run the application:
   ```bash
   python app.py
   ```

3. Open your browser and navigate to `http://localhost:5000`.
