import os
import re
import time
import requests
import xml.etree.ElementTree as ET
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

# In-memory cache for feed data
# Caches data for 10 minutes (600 seconds)
FEED_CACHE = {
    "data": None,
    "last_updated": 0,
    "error": None
}
CACHE_DURATION_SECS = 600

def clean_html_tags(html):
    """Strip HTML tags and clean up spaces to make plain text for tweets/search."""
    # Convert <p>, <li>, etc. to spaces or newlines to maintain readability
    text = re.sub(r'</?(p|li|br|h3|h4)[^>]*>', ' ', html)
    # Strip all other HTML tags
    text = re.sub(r'<[^>]+>', '', text)
    # Replace HTML entities
    text = text.replace('&nbsp;', ' ').replace('&lt;', '<').replace('&gt;', '>').replace('&amp;', '&').replace('&quot;', '"')
    # Clean up whitespace
    text = re.sub(r'\s+', ' ', text).strip()
    return text

def fetch_and_parse_feed(force_refresh=False):
    """Fetch and parse the RSS Atom feed, caching the results."""
    current_time = time.time()
    
    if not force_refresh and FEED_CACHE["data"] is not None and (current_time - FEED_CACHE["last_updated"]) < CACHE_DURATION_SECS:
        return FEED_CACHE["data"], FEED_CACHE["error"]
        
    try:
        response = requests.get(FEED_URL, timeout=15)
        response.raise_for_status()
        
        # Atom feed namespace mapping
        ns = {'atom': 'http://www.w3.org/2005/Atom'}
        root = ET.fromstring(response.content)
        
        entries = []
        # Find all <entry> tags under the Atom namespace
        for index, entry_node in enumerate(root.findall('atom:entry', ns)):
            title_node = entry_node.find('atom:title', ns)
            date_str = title_node.text.strip() if title_node is not None else "Unknown Date"
            
            updated_node = entry_node.find('atom:updated', ns)
            updated_str = updated_node.text.strip() if updated_node is not None else ""
            
            link_node = entry_node.find('atom:link[@rel="alternate"]', ns)
            if link_node is None:
                link_node = entry_node.find('atom:link', ns)
            link_href = link_node.attrib.get('href', '') if link_node is not None else ""
            
            content_node = entry_node.find('atom:content', ns)
            html_content = content_node.text if content_node is not None else ""
            
            if not html_content:
                continue
                
            # Split the content html by <h3> to separate different updates in the same day entry
            parts = re.split(r'<h3>(.*?)</h3>', html_content)
            
            if len(parts) <= 1:
                # No <h3> tags, treat the whole content as one update
                clean_text = clean_html_tags(html_content)
                entries.append({
                    "id": f"note-{index}-0",
                    "date": date_str,
                    "updated": updated_str,
                    "link": link_href,
                    "category": "Announcement",
                    "content_html": html_content,
                    "content_text": clean_text
                })
            else:
                # parts[0] is content before the first <h3> (usually empty or formatting)
                # Then parts[1] is category, parts[2] is content, parts[3] is category, etc.
                sub_index = 0
                for i in range(1, len(parts), 2):
                    category = parts[i].strip()
                    content_html = parts[i+1].strip()
                    clean_text = clean_html_tags(content_html)
                    
                    entries.append({
                        "id": f"note-{index}-{sub_index}",
                        "date": date_str,
                        "updated": updated_str,
                        "link": link_href,
                        "category": category,
                        "content_html": f"<h3>{category}</h3>\n{content_html}",
                        "content_text": clean_text
                    })
                    sub_index += 1
                    
        FEED_CACHE["data"] = entries
        FEED_CACHE["last_updated"] = current_time
        FEED_CACHE["error"] = None
        return entries, None
        
    except Exception as e:
        error_msg = f"Failed to fetch or parse feed: {str(e)}"
        # Keep old data if request failed
        if FEED_CACHE["data"] is not None:
            return FEED_CACHE["data"], error_msg
        
        FEED_CACHE["error"] = error_msg
        return None, error_msg

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/notes', methods=['GET'])
def get_notes():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    data, error = fetch_and_parse_feed(force_refresh=force_refresh)
    
    if error and data is None:
        return jsonify({"success": False, "error": error}), 500
        
    return jsonify({
        "success": True,
        "notes": data,
        "last_updated": time.strftime('%Y-%m-%d %H:%M:%S', time.localtime(FEED_CACHE["last_updated"])),
        "warning": error  # non-fatal error (e.g. read from cache on network failure)
    })

if __name__ == '__main__':
    # Initialize cache on start
    fetch_and_parse_feed(force_refresh=True)
    app.run(host='0.0.0.0', port=5000, debug=True)
