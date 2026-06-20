// Application State
let appState = {
  notes: [],
  searchQuery: "",
  activeCategory: "All",
  lastUpdated: "",
  selectedNote: null
};

// DOM Elements
const elements = {
  notesGrid: document.getElementById("notes-grid"),
  loadingSkeletons: document.getElementById("loading-skeletons"),
  emptyState: document.getElementById("empty-state"),
  searchInput: document.getElementById("search-input"),
  btnClearSearch: document.getElementById("btn-clear-search"),
  btnResetFilters: document.getElementById("btn-reset-filters"),
  categoryFilters: document.getElementById("category-filters"),
  btnRefresh: document.getElementById("btn-refresh"),
  refreshIconSpinner: document.getElementById("refresh-icon-spinner"),
  lastUpdatedTime: document.getElementById("last-updated-time"),
  resultsCount: document.getElementById("results-count"),
  
  // Modal Elements
  tweetModal: document.getElementById("tweet-modal"),
  tweetTextarea: document.getElementById("tweet-textarea"),
  tweetCharCount: document.getElementById("tweet-char-count"),
  btnCloseModal: document.getElementById("btn-close-modal"),
  btnCancelTweet: document.getElementById("btn-cancel-tweet"),
  btnPostTweet: document.getElementById("btn-post-tweet")
};

// Initialize Application
document.addEventListener("DOMContentLoaded", () => {
  setupEventListeners();
  fetchNotes();
});

// Event Listeners Setup
function setupEventListeners() {
  // Refresh Button
  elements.btnRefresh.addEventListener("click", () => {
    fetchNotes(true);
  });

  // Search Input
  elements.searchInput.addEventListener("input", (e) => {
    appState.searchQuery = e.target.value.trim().toLowerCase();
    toggleClearSearchButton();
    filterAndRenderNotes();
  });

  // Clear Search
  elements.btnClearSearch.addEventListener("click", () => {
    elements.searchInput.value = "";
    appState.searchQuery = "";
    toggleClearSearchButton();
    filterAndRenderNotes();
    elements.searchInput.focus();
  });

  // Reset Filters Empty State
  elements.btnResetFilters.addEventListener("click", resetAllFilters);

  // Category Filters (Event delegation)
  elements.categoryFilters.addEventListener("click", (e) => {
    const filterBtn = e.target.closest(".filter-tag");
    if (!filterBtn) return;
    
    // Update active class
    document.querySelectorAll(".filter-tag").forEach(btn => btn.classList.remove("active"));
    filterBtn.classList.add("active");
    
    appState.activeCategory = filterBtn.dataset.category;
    filterAndRenderNotes();
  });

  // Modal Close Events
  elements.btnCloseModal.addEventListener("click", closeTweetModal);
  elements.btnCancelTweet.addEventListener("click", closeTweetModal);
  elements.tweetModal.addEventListener("click", (e) => {
    if (e.target === elements.tweetModal) closeTweetModal();
  });

  // Tweet Input Listener for Char Limit
  elements.tweetTextarea.addEventListener("input", updateTweetCharCount);

  // Post Tweet Button
  elements.btnPostTweet.addEventListener("click", postTweetToTwitter);
}

// Fetch Notes from API
async function fetchNotes(forceRefresh = false) {
  setLoadingState(true);
  
  try {
    const url = `/api/notes?refresh=${forceRefresh}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error("Server returned an error status");
    
    const result = await response.json();
    if (!result.success) throw new Error(result.error || "Failed to fetch data");
    
    appState.notes = result.notes;
    appState.lastUpdated = result.last_updated;
    
    // Update synced time label
    elements.lastUpdatedTime.textContent = appState.lastUpdated;
    
    filterAndRenderNotes();
  } catch (error) {
    console.error("Error fetching release notes:", error);
    showErrorMessage(error.message);
  } finally {
    setLoadingState(false);
  }
}

// Toggle loading spinner and skeletons view
function setLoadingState(isLoading) {
  if (isLoading) {
    elements.refreshIconSpinner.classList.add("refreshing-spinner");
    elements.btnRefresh.disabled = true;
    elements.notesGrid.style.display = "none";
    elements.emptyState.style.display = "none";
    elements.loadingSkeletons.style.display = "grid";
  } else {
    elements.refreshIconSpinner.classList.remove("refreshing-spinner");
    elements.btnRefresh.disabled = false;
    elements.loadingSkeletons.style.display = "none";
  }
}

// Reset filters to defaults
function resetAllFilters() {
  elements.searchInput.value = "";
  appState.searchQuery = "";
  toggleClearSearchButton();
  
  document.querySelectorAll(".filter-tag").forEach(btn => btn.classList.remove("active"));
  document.getElementById("filter-all").classList.add("active");
  appState.activeCategory = "All";
  
  filterAndRenderNotes();
}

// Show/Hide search clear cross icon
function toggleClearSearchButton() {
  if (appState.searchQuery.length > 0) {
    elements.btnClearSearch.style.display = "flex";
  } else {
    elements.btnClearSearch.style.display = "none";
  }
}

// Filter notes locally and trigger render
function filterAndRenderNotes() {
  const filtered = appState.notes.filter(note => {
    // 1. Filter by Category
    const categoryMatches = (appState.activeCategory === "All") || 
      (note.category.toLowerCase() === appState.activeCategory.toLowerCase());
      
    // 2. Filter by Search Query
    const searchMatches = !appState.searchQuery || 
      note.content_text.toLowerCase().includes(appState.searchQuery) ||
      note.category.toLowerCase().includes(appState.searchQuery) ||
      note.date.toLowerCase().includes(appState.searchQuery);
      
    return categoryMatches && searchMatches;
  });
  
  renderNotes(filtered);
  updateResultsCountSummary(filtered.length);
}

// Render filtered notes grid
function renderNotes(notes) {
  elements.notesGrid.innerHTML = "";
  
  if (notes.length === 0) {
    elements.notesGrid.style.display = "none";
    elements.emptyState.style.display = "flex";
    return;
  }
  
  elements.emptyState.style.display = "none";
  elements.notesGrid.style.display = "grid";
  
  notes.forEach(note => {
    const card = document.createElement("article");
    card.className = "note-card card";
    card.id = note.id;
    
    const catClass = note.category.toLowerCase();
    
    card.innerHTML = `
      <div class="note-header">
        <span class="category-badge ${catClass}">${note.category}</span>
        <span class="note-date">${note.date}</span>
      </div>
      <div class="note-body">
        ${note.content_html}
      </div>
      <div class="note-footer">
        <button class="btn-card-tweet" title="Share this specific update on X">
          <i class="fa-brands fa-x-twitter"></i>
          <span>Tweet Update</span>
        </button>
        <a href="${note.link}" target="_blank" rel="noopener" class="card-link" title="Open official release notes page">
          <span>Docs</span>
          <i class="fa-solid fa-arrow-up-right-from-square"></i>
        </a>
      </div>
    `;
    
    // Attach event listener for Tweet button
    card.querySelector(".btn-card-tweet").addEventListener("click", () => {
      openTweetComposer(note);
    });
    
    elements.notesGrid.appendChild(card);
  });
}

// Update Results summary text
function updateResultsCountSummary(count) {
  let text = "";
  if (appState.notes.length === 0) {
    text = "No updates loaded.";
  } else if (count === appState.notes.length) {
    text = `Showing all ${count} updates.`;
  } else {
    text = `Found ${count} matching updates (filtered from ${appState.notes.length}).`;
  }
  elements.resultsCount.textContent = text;
}

// Tweet Composer Modal Logic
function openTweetComposer(note) {
  appState.selectedNote = note;
  
  // Format draft text
  const cleanSnippet = truncateText(note.content_text, 180);
  const draftText = `📢 BigQuery Update (${note.date} - #${note.category}):\n"${cleanSnippet}"\n\nRead more: ${note.link || 'https://cloud.google.com/bigquery/docs/release-notes'}`;
  
  elements.tweetTextarea.value = draftText;
  updateTweetCharCount();
  
  // Display Modal
  elements.tweetModal.style.display = "flex";
  elements.tweetTextarea.focus();
}

function closeTweetModal() {
  elements.tweetModal.style.display = "none";
  appState.selectedNote = null;
}

function updateTweetCharCount() {
  const currentLength = elements.tweetTextarea.value.length;
  elements.tweetCharCount.textContent = `${currentLength} / 280`;
  
  if (currentLength > 280) {
    elements.tweetCharCount.className = "char-count error";
    elements.btnPostTweet.disabled = true;
  } else if (currentLength > 240) {
    elements.tweetCharCount.className = "char-count warning";
    elements.btnPostTweet.disabled = false;
  } else {
    elements.tweetCharCount.className = "char-count";
    elements.btnPostTweet.disabled = false;
  }
}

function postTweetToTwitter() {
  const text = elements.tweetTextarea.value.trim();
  if (text.length === 0 || text.length > 280) return;
  
  const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
  window.open(twitterUrl, "_blank", "noopener,noreferrer");
  closeTweetModal();
}

// Helper: Truncate text nicely at word boundaries
function truncateText(text, maxLength) {
  if (text.length <= maxLength) return text;
  
  let truncated = text.substring(0, maxLength);
  // Cut at last space to avoid cutting in the middle of a word
  const lastSpace = truncated.lastIndexOf(" ");
  if (lastSpace > 0) {
    truncated = truncated.substring(0, lastSpace);
  }
  return truncated + "...";
}

// Error Toast Notification
function showErrorMessage(message) {
  // Simple clean toast creation
  const toast = document.createElement("div");
  toast.style.position = "fixed";
  toast.style.bottom = "24px";
  toast.style.right = "24px";
  toast.style.background = "#f43f5e";
  toast.style.color = "#ffffff";
  toast.style.padding = "16px 24px";
  toast.style.borderRadius = "8px";
  toast.style.boxShadow = "0 10px 25px rgba(0,0,0,0.5)";
  toast.style.zIndex = "2000";
  toast.style.display = "flex";
  toast.style.alignItems = "center";
  toast.style.gap = "12px";
  toast.style.fontSize = "14px";
  toast.style.fontWeight = "500";
  toast.style.fontFamily = "var(--font-sans)";
  toast.style.border = "1px solid rgba(255,255,255,0.2)";
  
  toast.innerHTML = `
    <i class="fa-solid fa-circle-exclamation"></i>
    <span>${message}</span>
  `;
  
  document.body.appendChild(toast);
  
  setTimeout(() => {
    toast.style.transition = "opacity 0.5s ease";
    toast.style.opacity = "0";
    setTimeout(() => toast.remove(), 500);
  }, 4000);
}
