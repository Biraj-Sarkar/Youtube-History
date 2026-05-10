document.addEventListener('DOMContentLoaded', function() {
  const applyBtn = document.getElementById('applyFilter');
  const clearBtn = document.getElementById('clearFilter');
  const dateFilter = document.getElementById('dateFilter');

  // Apply filter
  applyBtn.addEventListener('click', applyFilters);
  clearBtn.addEventListener('click', clearFilters);

  // Load and display stats
  loadStats();

  async function applyFilters() {
    const filters = {
      date: dateFilter.value,
      videoType: document.querySelector('input[name="videoType"]:checked').value
    };

    // Send message to content script on history page
    const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
    
    if (tab.url.includes('youtube.com/feed/history')) {
      chrome.tabs.sendMessage(tab.id, {action: 'applyFilters', filters});
    } else {
      chrome.tabs.create({url: 'https://www.youtube.com/feed/history'});
    }
  }

  async function clearFilters() {
    dateFilter.value = 'all';
    document.querySelector('input[name="videoType"][value="all"]').checked = true;

    const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
    if (tab.url.includes('youtube.com/feed/history')) {
      chrome.tabs.sendMessage(tab.id, {action: 'clearFilters'});
    }
  }

  async function loadStats() {
    const stats = await chrome.storage.local.get(['historyStats']);
    const data = stats.historyStats || {total: 0, long: 0, shorts: 0};
    
    document.getElementById('totalCount').textContent = data.total || 0;
    document.getElementById('longCount').textContent = data.long || 0;
    document.getElementById('shortsCount').textContent = data.shorts || 0;
  }
});