// Only run on YouTube history page
if (window.location.href.includes('youtube.com/feed/history')) {
  let originalVideos = [];
  let filteredVideos = [];
  const STYLE_ID = 'yhf-shorts-layout-style';

  // Observe DOM changes (YouTube is dynamic)
  const observer = new MutationObserver(handlePageChanges);
  observer.observe(document.body, {
    childList: true,
    subtree: true
  });

  // Listen for messages from popup
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.action === 'applyFilters') {
      applyFilters(message.filters);
    } else if (message.action === 'clearFilters') {
      clearFilters();
    }
  });

  function handlePageChanges() {
    collectVideos();
    applyShortsListLayout();
  }

  function injectStyleOnce() {
    if (document.getElementById(STYLE_ID)) {
      return;
    }

    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      ytd-reel-shelf-renderer#contents,
      ytd-reel-shelf-renderer #contents,
      ytd-reel-shelf-renderer #items,
      ytd-rich-shelf-renderer #contents {
        display: flex !important;
        flex-direction: column !important;
        gap: 12px !important;
      }

      ytd-reel-shelf-renderer ytd-reel-item-renderer,
      ytd-reel-shelf-renderer ytd-rich-item-renderer,
      ytd-rich-shelf-renderer ytd-reel-item-renderer,
      ytd-rich-shelf-renderer ytd-rich-item-renderer {
        width: 100% !important;
        max-width: 100% !important;
      }

      ytd-reel-shelf-renderer {
        width: 100% !important;
      }

      ytd-reel-shelf-renderer #right-arrow,
      ytd-reel-shelf-renderer #left-arrow,
      ytd-reel-shelf-renderer tp-yt-paper-icon-button,
      ytd-reel-shelf-renderer yt-icon-button {
        display: none !important;
      }
    `;

    document.head.appendChild(style);
  }

  function applyShortsListLayout() {
    injectStyleOnce();

    document.querySelectorAll('ytd-reel-shelf-renderer, ytd-rich-shelf-renderer').forEach((shelf) => {
      shelf.style.width = '100%';
      shelf.style.display = 'block';
      shelf.style.overflow = 'visible';
    });
  }

  function collectVideos() {
    // YouTube history video selectors
    const videoElements = document.querySelectorAll('ytd-history-entry-renderer, ytd-rich-item-renderer');
    
    originalVideos = Array.from(videoElements).map(el => ({
      element: el,
      title: el.querySelector('yt-formatted-string')?.textContent || '',
      duration: getDuration(el),
      date: getDate(el),
      isShort: isShortVideo(el),
      url: el.querySelector('a')?.href || ''
    })).filter(v => v.title && v.duration);

    updateStats();
  }

  function getDuration(element) {
    const durationEl = element.querySelector('[class*="duration"], [class*="time"]');
    return durationEl ? durationEl.textContent.trim() : '';
  }

  function getDate(element) {
    const dateEl = element.querySelector('[class*="metadata"] yt-formatted-string');
    return dateEl ? dateEl.textContent.trim() : '';
  }

  function isShortVideo(element) {
    const duration = getDuration(element).toLowerCase();
    const title = element.querySelector('yt-formatted-string')?.textContent.toLowerCase() || '';
    
    // Check for Shorts indicators
    return duration.includes('shorts') || 
           duration.includes('#shorts') || 
           title.includes('shorts') ||
           duration === '' || // Many shorts don't show duration
           duration.length < 5; // Very short durations
  }

  function parseDate(dateStr) {
    // Parse YouTube date formats like "2 hours ago", "3 days ago", etc.
    const now = new Date();
    if (dateStr.includes('hour')) {
      return new Date(now.getTime() - parseInt(dateStr) * 60 * 60 * 1000);
    } else if (dateStr.includes('day')) {
      return new Date(now.getTime() - parseInt(dateStr) * 24 * 60 * 60 * 1000);
    }
    // Add more parsing logic as needed
    return now;
  }

  function matchesDateFilter(video, dateFilter) {
    const videoDate = parseDate(video.date);
    const now = new Date();

    switch (dateFilter) {
      case 'today':
        return videoDate.toDateString() === now.toDateString();
      case 'week':
        return (now - videoDate) <= 7 * 24 * 60 * 60 * 1000;
      case 'month':
        return (now - videoDate) <= 30 * 24 * 60 * 60 * 1000;
      default:
        return true;
    }
  }

  function applyFilters(filters) {
    filteredVideos = originalVideos.filter(video => {
      const dateMatch = matchesDateFilter(video, filters.date);
      const typeMatch = filters.videoType === 'all' || 
                       (filters.videoType === 'long' && !video.isShort) ||
                       (filters.videoType === 'shorts' && video.isShort);
      
      return dateMatch && typeMatch;
    });

    renderFilteredVideos();
  }

  function renderFilteredVideos() {
    // Hide all original videos
    originalVideos.forEach(video => {
      video.element.style.display = 'none';
    });

    // Show filtered videos with Shorts styling
    filteredVideos.forEach(video => {
      video.element.style.display = 'block';
      
      // Style shorts vertically like mobile
      if (video.isShort) {
        video.element.style.cssText += `
          border-radius: 12px;
          margin: 8px 0;
          background: #f1f1f1;
          padding: 12px;
          display: flex !important;
          flex-direction: column;
        `;
      }
    });
  }

  function clearFilters() {
    originalVideos.forEach(video => {
      video.element.style.display = 'block';
      video.element.style.cssText = ''; // Reset styles
    });
  }

  function updateStats() {
    const stats = {
      total: originalVideos.length,
      long: originalVideos.filter(v => !v.isShort).length,
      shorts: originalVideos.filter(v => v.isShort).length
    };
    
    chrome.storage.local.set({historyStats: stats});
  }

  // Initial load
  setTimeout(collectVideos, 2000);
  setTimeout(applyShortsListLayout, 2000);
}
